import { FURNITURE } from '../../content/content-registry';
import type { RoomTemplateDefinition } from '../contracts/content-schema';
import type { FurnitureId, FurnitureInstanceId, RoomId, TrophyId, WallAnchorId } from '../contracts/ids';

export type RoomLayer = 'floor' | 'wall';
export type RoomRotation = 0 | 90 | 180 | 270;
export type PlacementFailure = 'not-editing' | 'unknown-furniture' | 'wrong-room' | 'wrong-layer' | 'out-of-bounds' | 'overlap' | 'invalid-anchor' | 'unsupported-rotation' | 'missing-instance';

export interface RoomPlacement {
  instanceId: FurnitureInstanceId;
  furnitureId: FurnitureId;
  roomId: RoomId;
  layer: RoomLayer;
  x: number;
  y: number;
  rotation: RoomRotation;
  anchorId: WallAnchorId | null;
  displayItemId: TrophyId | null;
}

export type PlacementResult = { ok: true; changed: boolean; placement: RoomPlacement } | { ok: false; reason: PlacementFailure };
export interface PlacementPreviewResult {
  valid: boolean;
  reason: PlacementFailure | null;
  placement: RoomPlacement;
}

export interface RoomModelSnapshot {
  roomId: RoomId;
  editing: boolean;
  dirty: boolean;
  canUndo: boolean;
  undoDepth: number;
  canRedo: boolean;
  redoDepth: number;
  placements: readonly RoomPlacement[];
  committedPlacements: readonly RoomPlacement[];
}

export class RoomModel {
  private static readonly MAX_HISTORY_DEPTH = 64;
  private committed: RoomPlacement[] = [];
  private draft: RoomPlacement[] | null = null;
  private readonly undoHistory: RoomPlacement[][] = [];
  private readonly redoHistory: RoomPlacement[][] = [];

  public constructor(public readonly template: RoomTemplateDefinition, initial: readonly RoomPlacement[] = []) {
    for (const placement of initial) {
      const candidate = this.normalize(placement);
      if (candidate && this.validate(candidate, this.committed).ok) this.committed.push(candidate);
    }
  }

  public get editing(): boolean {
    return this.draft !== null;
  }

  public beginEdit(): boolean {
    if (this.draft) return false;
    this.draft = this.clone(this.committed);
    this.clearHistory();
    return true;
  }

  public place(placement: RoomPlacement): PlacementResult {
    const preview = this.previewPlace(placement);
    if (!preview.valid) return { ok: false, reason: preview.reason ?? 'unknown-furniture' };
    this.rememberDraft();
    this.draft!.push(preview.placement);
    return { ok: true, changed: true, placement: { ...preview.placement } };
  }

  public move(instanceId: FurnitureInstanceId, x: number, y: number, anchorId: WallAnchorId | null = null): PlacementResult {
    if (!this.draft) return { ok: false, reason: 'not-editing' };
    const index = this.draft.findIndex((item) => item.instanceId === instanceId);
    if (index < 0) return { ok: false, reason: 'missing-instance' };
    const preview = this.previewMove(instanceId, x, y, anchorId);
    if (!preview) return { ok: false, reason: 'missing-instance' };
    if (!preview.valid) return { ok: false, reason: preview.reason ?? 'unknown-furniture' };
    if (this.samePlacement(preview.placement, this.draft[index])) return { ok: true, changed: false, placement: { ...preview.placement } };
    this.rememberDraft();
    this.draft[index] = preview.placement;
    return { ok: true, changed: true, placement: { ...preview.placement } };
  }

  public previewPlace(placement: RoomPlacement): PlacementPreviewResult {
    const normalized = this.normalize(placement);
    const candidate = normalized ?? { ...placement };
    if (!this.draft) return { valid: false, reason: 'not-editing', placement: candidate };
    if (!normalized) return { valid: false, reason: 'unknown-furniture', placement: candidate };
    if (this.draft.some((item) => item.instanceId === placement.instanceId)) return { valid: false, reason: 'overlap', placement: candidate };
    const result = this.validate(candidate, this.draft);
    if (result.ok === false) return { valid: false, reason: result.reason, placement: candidate };
    return { valid: true, reason: null, placement: candidate };
  }

  public previewMove(instanceId: FurnitureInstanceId, x: number, y: number, anchorId: WallAnchorId | null = null): PlacementPreviewResult | null {
    if (!this.draft) return null;
    const index = this.draft.findIndex((item) => item.instanceId === instanceId);
    if (index < 0) return null;
    const requested = { ...this.draft[index], x, y, anchorId };
    const normalized = this.normalize(requested);
    const candidate = normalized ?? requested;
    if (!normalized) return { valid: false, reason: 'unknown-furniture', placement: candidate };
    const others = this.draft.filter((_, placementIndex) => placementIndex !== index);
    const result = this.validate(candidate, others);
    if (result.ok === false) return { valid: false, reason: result.reason, placement: candidate };
    return { valid: true, reason: null, placement: candidate };
  }

  public rotate(instanceId: FurnitureInstanceId): PlacementResult {
    if (!this.draft) return { ok: false, reason: 'not-editing' };
    const index = this.draft.findIndex((item) => item.instanceId === instanceId);
    if (index < 0) return { ok: false, reason: 'missing-instance' };
    const placement = this.draft[index];
    const rotation = ((placement.rotation + 90) % 360) as RoomRotation;
    const candidate = { ...placement, rotation };
    const others = this.draft.filter((_, placementIndex) => placementIndex !== index);
    const result = this.validate(candidate, others);
    if (!result.ok) return result;
    this.rememberDraft();
    this.draft[index] = candidate;
    return { ok: true, changed: true, placement: { ...candidate } };
  }

  public withdraw(instanceId: FurnitureInstanceId): boolean {
    if (!this.draft) return false;
    const index = this.draft.findIndex((item) => item.instanceId === instanceId);
    if (index < 0) return false;
    this.rememberDraft();
    this.draft.splice(index, 1);
    return true;
  }

  public undo(): boolean {
    if (!this.draft || this.undoHistory.length === 0) return false;
    this.pushHistory(this.redoHistory, this.draft);
    this.draft = this.clone(this.undoHistory.pop()!);
    return true;
  }

  public redo(): boolean {
    if (!this.draft || this.redoHistory.length === 0) return false;
    this.pushHistory(this.undoHistory, this.draft);
    this.draft = this.clone(this.redoHistory.pop()!);
    return true;
  }

  public commit(): boolean {
    if (!this.draft) return false;
    for (let index = 0; index < this.draft.length; index++) {
      const others = this.draft.filter((_, placementIndex) => placementIndex !== index);
      if (!this.validate(this.draft[index], others).ok) return false;
    }
    this.committed = this.clone(this.draft);
    this.draft = null;
    this.clearHistory();
    return true;
  }

  public cancel(): boolean {
    if (!this.draft) return false;
    this.draft = null;
    this.clearHistory();
    return true;
  }

  public snapshot(): RoomModelSnapshot {
    return {
      roomId: this.template.id,
      editing: this.editing,
      dirty: this.draft !== null && !this.samePlacements(this.draft, this.committed),
      canUndo: this.editing && this.undoHistory.length > 0,
      undoDepth: this.editing ? this.undoHistory.length : 0,
      canRedo: this.editing && this.redoHistory.length > 0,
      redoDepth: this.editing ? this.redoHistory.length : 0,
      placements: this.clone(this.draft ?? this.committed),
      committedPlacements: this.clone(this.committed),
    };
  }

  private normalize(placement: RoomPlacement): RoomPlacement | null {
    const definition = FURNITURE.find((item) => item.id === placement.furnitureId);
    if (!definition) return null;
    if (definition.layer === 'wall' && placement.anchorId) {
      const anchor = this.template.wallAnchors.find((item) => item.id === placement.anchorId);
      if (anchor) return { ...placement, x: anchor.x, y: anchor.y };
    }
    return { ...placement };
  }

  private validate(candidate: RoomPlacement, others: readonly RoomPlacement[]): PlacementResult {
    const definition = FURNITURE.find((item) => item.id === candidate.furnitureId);
    if (!definition) return { ok: false, reason: 'unknown-furniture' };
    if (candidate.roomId !== this.template.id) return { ok: false, reason: 'wrong-room' };
    if (candidate.layer !== definition.layer) return { ok: false, reason: 'wrong-layer' };
    if (candidate.layer === 'wall') {
      if (!candidate.anchorId || !this.template.wallAnchors.some((anchor) => anchor.id === candidate.anchorId)) return { ok: false, reason: 'invalid-anchor' };
      if (candidate.rotation !== 0) return { ok: false, reason: 'unsupported-rotation' };
      if (others.some((placement) => placement.layer === 'wall' && placement.anchorId === candidate.anchorId)) return { ok: false, reason: 'overlap' };
      return { ok: true, changed: true, placement: { ...candidate } };
    }
    if (candidate.anchorId !== null || !Number.isInteger(candidate.x) || !Number.isInteger(candidate.y)) return { ok: false, reason: 'wrong-layer' };
    const footprint = this.footprint(definition.footprint, candidate.rotation);
    if (candidate.x < 0 || candidate.y < 0 || candidate.x + footprint.width > this.template.gridWidth || candidate.y + footprint.height > this.template.gridHeight) {
      return { ok: false, reason: 'out-of-bounds' };
    }
    if (others.some((placement) => placement.layer === 'floor' && this.overlaps(candidate, placement))) return { ok: false, reason: 'overlap' };
    return { ok: true, changed: true, placement: { ...candidate } };
  }

  private overlaps(left: RoomPlacement, right: RoomPlacement): boolean {
    const leftDefinition = FURNITURE.find((item) => item.id === left.furnitureId)!;
    const rightDefinition = FURNITURE.find((item) => item.id === right.furnitureId)!;
    const leftSize = this.footprint(leftDefinition.footprint, left.rotation);
    const rightSize = this.footprint(rightDefinition.footprint, right.rotation);
    return left.x < right.x + rightSize.width
      && left.x + leftSize.width > right.x
      && left.y < right.y + rightSize.height
      && left.y + leftSize.height > right.y;
  }

  private footprint(size: { width: number; height: number }, rotation: RoomRotation): { width: number; height: number } {
    return rotation === 90 || rotation === 270 ? { width: size.height, height: size.width } : size;
  }

  private rememberDraft(): void {
    if (!this.draft) return;
    this.pushHistory(this.undoHistory, this.draft);
    this.redoHistory.length = 0;
  }

  private pushHistory(history: RoomPlacement[][], placements: readonly RoomPlacement[]): void {
    history.push(this.clone(placements));
    if (history.length > RoomModel.MAX_HISTORY_DEPTH) history.shift();
  }

  private clearHistory(): void {
    this.undoHistory.length = 0;
    this.redoHistory.length = 0;
  }

  private samePlacement(left: RoomPlacement, right: RoomPlacement): boolean {
    return left.instanceId === right.instanceId
      && left.furnitureId === right.furnitureId
      && left.roomId === right.roomId
      && left.layer === right.layer
      && left.x === right.x
      && left.y === right.y
      && left.rotation === right.rotation
      && left.anchorId === right.anchorId
      && left.displayItemId === right.displayItemId;
  }

  private samePlacements(left: readonly RoomPlacement[], right: readonly RoomPlacement[]): boolean {
    return left.length === right.length && left.every((placement, index) => this.samePlacement(placement, right[index]));
  }

  private clone(placements: readonly RoomPlacement[]): RoomPlacement[] {
    return placements.map((placement) => ({ ...placement }));
  }
}
