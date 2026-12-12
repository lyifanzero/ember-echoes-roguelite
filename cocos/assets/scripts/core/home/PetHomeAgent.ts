import { SeededRandom } from '../math';
import type { HomeFurnitureInteraction, HomePetAnimationState, HomePetReactionContext, RoomTemplateDefinition } from '../contracts/content-schema';
import type { FurnitureId, PetId, RoomPointId } from '../contracts/ids';

export type PetHomeState = HomePetAnimationState;
export type PetFacing = 'left' | 'right' | 'up' | 'down';
export type PetHomeIntent = 'autonomous' | 'furniture' | 'social';
export type PetHomeSocialPhase = 'travel' | 'waiting' | 'together';
export type HomeFurniturePreferenceWeight = (furnitureId: FurnitureId) => number;

export interface PetHomeSnapshot {
  petId: PetId;
  state: PetHomeState;
  pointId: RoomPointId;
  targetPointId: RoomPointId | null;
  destinationPointId: RoomPointId | null;
  intent: PetHomeIntent;
  socialPartnerPetId: PetId | null;
  socialPhase: PetHomeSocialPhase | null;
  facing: PetFacing;
  stateRemaining: number;
  reactionCooldown: number;
  reactionCount: number;
  reactionContext: HomePetReactionContext;
  transitions: number;
  stateProgress: number;
  stateElapsed: number;
}

export class PetHomeAgent {
  private readonly random: SeededRandom;
  private state: PetHomeState = 'idle';
  private pointId: RoomPointId;
  private targetPointId: RoomPointId | null = null;
  private destinationPointId: RoomPointId | null = null;
  private route: RoomPointId[] = [];
  private intent: PetHomeIntent = 'autonomous';
  private socialPartnerPetId: PetId | null = null;
  private socialPhase: PetHomeSocialPhase | null = null;
  private facing: PetFacing = 'right';
  private stateRemaining = 0;
  private stateDuration = 0;
  private reactionCooldown = 0;
  private reactionCount = 0;
  private reactionContext: HomePetReactionContext = 'idle';
  private resumedActivity: {
    state: HomeFurnitureInteraction;
    duration: number;
    remaining: number;
  } | null = null;
  private transitions = 0;

  public constructor(
    public readonly petId: PetId,
    private room: RoomTemplateDefinition,
    seed: number,
    initialPointId?: RoomPointId,
    private readonly furniturePreferenceWeight: HomeFurniturePreferenceWeight = () => 1,
  ) {
    this.random = new SeededRandom(seed);
    this.pointId = initialPointId && room.activityPoints.some((point) => point.id === initialPointId) ? initialPointId : room.entrancePointId;
    this.resetIdleTimer();
  }

  public setRoom(room: RoomTemplateDefinition): void {
    this.room = room;
    const validIds = new Set(room.activityPoints.map((point) => point.id));
    if (!validIds.has(this.pointId)) {
      this.pointId = validIds.has(room.entrancePointId) ? room.entrancePointId : room.activityPoints[0]?.id ?? room.entrancePointId;
      this.fallbackToIdle();
      return;
    }
    if ((this.targetPointId && !validIds.has(this.targetPointId))
      || (this.destinationPointId && !validIds.has(this.destinationPointId))
      || this.route.some((pointId) => !validIds.has(pointId))) {
      this.fallbackToIdle();
    }
  }

  public update(
    deltaSeconds: number,
    accessiblePointIds: ReadonlySet<RoomPointId>,
    traversablePointIds: ReadonlySet<RoomPointId> = accessiblePointIds,
  ): void {
    if (deltaSeconds <= 0) return;
    this.reactionCooldown = Math.max(0, this.reactionCooldown - deltaSeconds);
    this.stateRemaining -= deltaSeconds;
    const reservedDestination = this.destinationPointId ?? this.targetPointId;
    if (this.state === 'walk' && reservedDestination && !accessiblePointIds.has(reservedDestination)) {
      this.fallbackToIdle();
      return;
    }
    if (this.stateRemaining > 0) return;
    if (this.state === 'idle') {
      const current = this.room.activityPoints.find((point) => point.id === this.pointId);
      const candidates = (current?.links ?? [])
        .filter((id) => accessiblePointIds.has(id))
        .map((id) => this.room.activityPoints.find((point) => point.id === id))
        .filter((point): point is NonNullable<typeof point> => point !== undefined && point.purpose !== 'social');
      if (candidates.length === 0) {
        this.resetIdleTimer();
        return;
      }
      const target = this.selectAutonomousTarget(candidates);
      this.startWalk(target.id);
      return;
    }
    if (this.state === 'walk') {
      this.arrive();
      return;
    }
    if (this.state === 'react' && this.resumedActivity) {
      const activity = this.resumedActivity;
      this.resumedActivity = null;
      this.transition(activity.state);
      this.stateDuration = activity.duration;
      this.stateRemaining = activity.remaining;
      return;
    }
    this.fallbackToIdle();
  }

  public react(): boolean {
    if (this.reactionCooldown > 0 || this.state === 'react' || this.state === 'walk') return false;
    const currentPoint = this.room.activityPoints.find((point) => point.id === this.pointId);
    const activityState = isFurnitureInteraction(this.state) ? this.state : null;
    const resumable = this.intent !== 'social'
      && activityState !== null
      && currentPoint?.kind === activityState;
    this.reactionContext = this.intent === 'social'
      ? 'social'
      : isFurnitureInteraction(this.state) ? this.state : 'idle';
    this.resumedActivity = resumable && activityState ? {
      state: activityState,
      duration: this.stateDuration,
      remaining: Math.max(0.05, this.stateRemaining),
    } : null;
    if (!resumable) this.clearIntent();
    this.reactionCount += 1;
    this.transition('react');
    this.targetPointId = null;
    this.destinationPointId = null;
    this.route.length = 0;
    this.setTimer(0.8);
    this.reactionCooldown = 2;
    return true;
  }

  public requestUse(
    pointId: RoomPointId,
    accessiblePointIds: ReadonlySet<RoomPointId>,
    traversablePointIds: ReadonlySet<RoomPointId> = accessiblePointIds,
  ): boolean {
    const point = this.room.activityPoints.find((candidate) => candidate.id === pointId);
    if ((this.state === 'walk' && this.intent !== 'social') || this.state === 'react') return false;
    if (!point || !accessiblePointIds.has(pointId) || !isFurnitureInteraction(point.kind)) {
      if (this.intent !== 'social') this.fallbackToIdle();
      return false;
    }
    if (this.intent === 'furniture'
      && pointId === this.pointId
      && this.targetPointId === null
      && this.destinationPointId === null
      && this.state === point.kind) return false;
    if (this.intent === 'social') this.fallbackToIdle();
    this.intent = 'furniture';
    if (pointId === this.pointId) {
      this.enterPointState(point.kind);
      return true;
    }
    const path = this.findPath(this.pointId, pointId, traversablePointIds);
    if (!path || path.length < 2) {
      this.fallbackToIdle();
      return false;
    }
    this.destinationPointId = pointId;
    this.route = path.slice(1);
    this.startNextRouteSegment();
    return true;
  }

  public requestSocial(
    pointId: RoomPointId,
    partnerPetId: PetId,
    accessiblePointIds: ReadonlySet<RoomPointId>,
    traversablePointIds: ReadonlySet<RoomPointId> = accessiblePointIds,
  ): boolean {
    const point = this.room.activityPoints.find((candidate) => candidate.id === pointId);
    if (partnerPetId === this.petId || this.intent !== 'autonomous' || this.state === 'walk' || this.state === 'react') return false;
    if (!point || point.purpose !== 'social' || point.kind !== 'observe' || !accessiblePointIds.has(pointId)) return false;
    const path = pointId === this.pointId ? [this.pointId] : this.findPath(this.pointId, pointId, traversablePointIds);
    if (!path) return false;
    this.intent = 'social';
    this.socialPartnerPetId = partnerPetId;
    this.socialPhase = path.length < 2 ? 'waiting' : 'travel';
    if (path.length < 2) {
      this.transition('observe');
      this.setTimer(8);
      return true;
    }
    this.destinationPointId = pointId;
    this.route = path.slice(1);
    this.startNextRouteSegment();
    return true;
  }

  public beginSocial(partnerPetId: PetId, facing: PetFacing, durationSeconds = 3.6): boolean {
    if (this.intent !== 'social' || this.socialPartnerPetId !== partnerPetId || this.socialPhase !== 'waiting' || this.state !== 'observe') return false;
    this.socialPhase = 'together';
    this.facing = facing;
    this.setTimer(durationSeconds);
    return true;
  }

  public cancelSocial(): boolean {
    if (this.intent !== 'social') return false;
    this.fallbackToIdle();
    return true;
  }

  public snapshot(): PetHomeSnapshot {
    return {
      petId: this.petId,
      state: this.state,
      pointId: this.pointId,
      targetPointId: this.targetPointId,
      destinationPointId: this.destinationPointId,
      intent: this.intent,
      socialPartnerPetId: this.socialPartnerPetId,
      socialPhase: this.socialPhase,
      facing: this.facing,
      stateRemaining: Math.max(0, this.stateRemaining),
      reactionCooldown: this.reactionCooldown,
      reactionCount: this.reactionCount,
      reactionContext: this.reactionContext,
      transitions: this.transitions,
      stateProgress: this.stateDuration <= 0 ? 1 : Math.max(0, Math.min(1, 1 - this.stateRemaining / this.stateDuration)),
      stateElapsed: Math.max(0, Math.min(this.stateDuration, this.stateDuration - this.stateRemaining)),
    };
  }

  private startWalk(targetPointId: RoomPointId): void {
    const current = this.room.activityPoints.find((point) => point.id === this.pointId);
    const target = this.room.activityPoints.find((point) => point.id === targetPointId);
    if (!current || !target) {
      this.fallbackToIdle();
      return;
    }
    const dx = target.x - current.x;
    const dy = target.y - current.y;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'up' : 'down');
    this.targetPointId = targetPointId;
    this.transition('walk');
    this.setTimer(Math.max(0.45, Math.sqrt(dx * dx + dy * dy) * 0.24));
  }

  private arrive(): void {
    if (!this.targetPointId) {
      this.fallbackToIdle();
      return;
    }
    const target = this.room.activityPoints.find((point) => point.id === this.targetPointId);
    if (!target) {
      this.fallbackToIdle();
      return;
    }
    this.pointId = target.id;
    this.targetPointId = null;
    if (this.route.length > 0) {
      this.startNextRouteSegment();
      return;
    }
    this.destinationPointId = null;
    if (this.intent === 'social') {
      this.socialPhase = 'waiting';
      this.transition('observe');
      this.setTimer(8);
      return;
    }
    this.enterPointState(target.kind);
  }

  private enterPointState(kind: 'idle' | HomeFurnitureInteraction): void {
    if (kind === 'sleep') {
      this.transition('sleep');
      this.setTimer(2.8 + this.random.next() * 1.4);
    } else if (kind === 'observe') {
      this.transition('observe');
      this.setTimer(1.8 + this.random.next() * 1.2);
    } else if (kind === 'play') {
      this.transition('play');
      this.setTimer(2.4 + this.random.next() * 1.2);
    } else if (kind === 'listen') {
      this.transition('listen');
      this.setTimer(2.6 + this.random.next() * 1.2);
    } else {
      this.transition('idle');
      this.resetIdleTimer();
    }
  }

  private fallbackToIdle(): void {
    this.targetPointId = null;
    this.destinationPointId = null;
    this.route.length = 0;
    this.resumedActivity = null;
    this.reactionContext = 'idle';
    this.clearIntent();
    if (this.state !== 'idle') this.transition('idle');
    this.resetIdleTimer();
  }

  private clearIntent(): void {
    this.intent = 'autonomous';
    this.socialPartnerPetId = null;
    this.socialPhase = null;
  }

  private transition(next: PetHomeState): void {
    if (this.state !== next) this.transitions += 1;
    this.state = next;
  }

  private resetIdleTimer(): void {
    this.setTimer(1.2 + this.random.next() * 1.8);
  }

  private selectAutonomousTarget(
    candidates: readonly RoomTemplateDefinition['activityPoints'][number][],
  ): RoomTemplateDefinition['activityPoints'][number] {
    const weights = candidates.map((point) => {
      if (!point.furnitureId) return 1;
      const declared = this.furniturePreferenceWeight(point.furnitureId);
      return Number.isFinite(declared) ? Math.max(1, declared) : 1;
    });
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = this.random.next() * total;
    for (let index = 0; index < candidates.length; index++) {
      roll -= weights[index];
      if (roll < 0) return candidates[index];
    }
    return candidates[candidates.length - 1];
  }

  private setTimer(seconds: number): void {
    this.stateDuration = Math.max(0, seconds);
    this.stateRemaining = this.stateDuration;
  }

  private startNextRouteSegment(): void {
    const next = this.route.shift();
    if (!next) {
      this.fallbackToIdle();
      return;
    }
    this.startWalk(next);
  }

  private findPath(startId: RoomPointId, destinationId: RoomPointId, accessiblePointIds: ReadonlySet<RoomPointId>): RoomPointId[] | null {
    const queue: RoomPointId[] = [startId];
    const previous = new Map<RoomPointId, RoomPointId | null>([[startId, null]]);
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      if (currentId === destinationId) break;
      const current = this.room.activityPoints.find((point) => point.id === currentId);
      for (const neighborId of current?.links ?? []) {
        if (!accessiblePointIds.has(neighborId) || previous.has(neighborId)) continue;
        previous.set(neighborId, currentId);
        queue.push(neighborId);
      }
    }
    if (!previous.has(destinationId)) return null;
    const path: RoomPointId[] = [];
    let cursor: RoomPointId | null = destinationId;
    while (cursor !== null) {
      path.push(cursor);
      cursor = previous.get(cursor) ?? null;
    }
    path.reverse();
    return path;
  }
}

function isFurnitureInteraction(kind: RoomTemplateDefinition['activityPoints'][number]['kind']): kind is HomeFurnitureInteraction {
  return kind === 'sleep' || kind === 'observe' || kind === 'play' || kind === 'listen';
}
