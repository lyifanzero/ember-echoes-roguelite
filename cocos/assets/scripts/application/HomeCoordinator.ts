import { FURNITURE, FURNITURE_RECIPES, ROUTES, TAILWAKE_HABITAT, findHomeFurnitureReaction, findHomePetFurniturePreference, findHomePetReaction, findHomeReturnGreeting, findHomeSocialReaction, findHomeTrophyReaction, homePetFurniturePreferenceWeight } from '../content/content-registry';
import type { HomeCommand } from '../core/contracts/commands';
import type { GameEvent, RunResult } from '../core/contracts/events';
import type { FurnitureInstanceId, PetId, RoomPointId, TrophyId } from '../core/contracts/ids';
import type { HomePetRuntimeSnapshot, HomeRuntimeSnapshot } from '../core/contracts/snapshots';
import { buildHomeActivityGraph, homeFurniturePointId, type HomeActivityGraph } from '../core/home/HomeActivityGraph';
import { PetHomeAgent } from '../core/home/PetHomeAgent';
import { resolveHomeAtmosphere } from '../core/home/HomeAtmosphere';
import { resolveNextCraftingMaterialGoal } from '../core/home/HomeCraftingGuidance';
import type { PlacementFailure } from '../core/home/RoomModel';
import type { ProfileState } from '../core/profile/ProfileState';

export interface HomeDispatchResult {
  changed: boolean;
  persist: boolean;
}

interface ActiveHomeSocialPair {
  petIds: readonly [PetId, PetId];
  pointIds: readonly [RoomPointId, RoomPointId];
  together: boolean;
}

interface ActiveTrophyMemory {
  trophyId: TrophyId;
  furnitureInstanceId: FurnitureInstanceId;
  pointId: RoomPointId;
  reached: boolean;
}

interface ActiveReturnGreeting {
  petId: PetId;
  outcome: RunResult;
  remainingSeconds: number;
}

const RETURN_GREETING_SECONDS = 3.6;

export class HomeCoordinator {
  private readonly events: GameEvent[] = [];
  private runtimeGraph: HomeActivityGraph;
  private readonly petAgents = new Map<PetId, PetHomeAgent>();
  private focusedPetId: PetId;
  private editFeedback: HomeRuntimeSnapshot['editFeedback'] = null;
  private placementPreview: HomeRuntimeSnapshot['placementPreview'] = null;
  private editFeedbackSequence = 0;
  private activeSocialPair: ActiveHomeSocialPair | null = null;
  private socialCooldownRemaining = 5;
  private socialPairCursor = 0;
  private readonly activeTrophyMemories = new Map<PetId, ActiveTrophyMemory>();
  private activeReturnGreeting: ActiveReturnGreeting | null = null;

  public constructor(private readonly profile: ProfileState, petId: PetId = 'cat-scout') {
    this.runtimeGraph = buildHomeActivityGraph(TAILWAKE_HABITAT, this.profile.homeRoom.snapshot().committedPlacements, FURNITURE);
    this.focusedPetId = this.profile.unlockedPets.includes(petId) ? petId : this.profile.unlockedPets[0] ?? 'cat-scout';
    this.syncPetAgents();
  }

  public setPet(petId: PetId): void {
    if (!this.profile.unlockedPets.includes(petId)) return;
    this.focusedPetId = petId;
    this.syncPetAgents();
  }

  public beginReturnGreeting(outcome: RunResult): void {
    this.syncPetAgents();
    this.activeReturnGreeting = {
      petId: this.focusedPetId,
      outcome,
      remainingSeconds: RETURN_GREETING_SECONDS,
    };
  }

  public clearReturnGreeting(): boolean {
    const changed = this.activeReturnGreeting !== null;
    this.activeReturnGreeting = null;
    return changed;
  }

  public dispatch(command: HomeCommand): HomeDispatchResult {
    if (command.type === 'home.edit-begin') {
      this.placementPreview = null;
      const changed = this.profile.homeRoom.beginEdit();
      if (changed) {
        this.cancelActiveSocialPair();
        this.activeTrophyMemories.clear();
        this.clearReturnGreeting();
      }
      this.recordEditFeedback('begin', changed, changed ? null : 'already-editing');
      if (changed) this.events.push({ type: 'home.layout-changed', action: 'begin' });
      return { changed, persist: false };
    }
    if (command.type === 'home.edit-cancel') {
      this.placementPreview = null;
      const changed = this.profile.homeRoom.cancel();
      this.recordEditFeedback('cancel', changed, changed ? null : 'not-editing');
      if (changed) this.events.push({ type: 'home.layout-changed', action: 'cancel' });
      return { changed, persist: false };
    }
    if (command.type === 'home.edit-undo') {
      this.placementPreview = null;
      const changed = this.profile.homeRoom.undo();
      this.recordEditFeedback('undo', changed, changed ? null : 'nothing-to-undo');
      if (changed) this.events.push({ type: 'home.layout-changed', action: 'undo' });
      return { changed, persist: false };
    }
    if (command.type === 'home.edit-redo') {
      this.placementPreview = null;
      const changed = this.profile.homeRoom.redo();
      this.recordEditFeedback('redo', changed, changed ? null : 'nothing-to-redo');
      if (changed) this.events.push({ type: 'home.layout-changed', action: 'redo' });
      return { changed, persist: false };
    }
    if (command.type === 'home.layout-switch') {
      if (this.profile.homeRoom.snapshot().editing) return { changed: false, persist: false };
      const changed = this.profile.switchHomeLayout(command.layoutId);
      if (changed) {
        this.refreshRuntimeGraph();
        this.clearReturnGreeting();
        this.events.push({ type: 'home.layout-switched', layoutId: command.layoutId });
      }
      return { changed, persist: changed };
    }
    if (command.type === 'home.room-style-select') {
      if (this.profile.homeRoom.snapshot().editing) return { changed: false, persist: false };
      const changed = this.profile.selectHomeRoomStyle(command.styleId);
      if (changed) this.events.push({ type: 'home.room-style-selected', styleId: command.styleId });
      return { changed, persist: changed };
    }
    if (command.type === 'home.edit-commit') return this.commitLayout();
    if (command.type === 'home.furniture-preview-clear') {
      const changed = this.placementPreview !== null;
      this.placementPreview = null;
      return { changed, persist: false };
    }
    if (command.type === 'home.furniture-preview') {
      const clearedFeedback = this.editFeedback !== null;
      this.editFeedback = null;
      const room = this.profile.homeRoom.snapshot();
      const instance = this.profile.homeInventory.snapshot().find((item) => item.instanceId === command.instanceId);
      if (!room.editing || !instance || (instance.assignedRoomId !== null && instance.assignedRoomId !== TAILWAKE_HABITAT.id)) {
        const clearedPreview = this.placementPreview !== null;
        this.placementPreview = null;
        return { changed: clearedFeedback || clearedPreview, persist: false };
      }
      const preview = command.moving
        ? this.profile.homeRoom.previewMove(command.instanceId, command.x, command.y, command.anchorId)
        : this.profile.homeRoom.previewPlace({
          instanceId: instance.instanceId,
          furnitureId: instance.furnitureId,
          roomId: TAILWAKE_HABITAT.id,
          layer: command.layer,
          x: command.x,
          y: command.y,
          rotation: 0,
          anchorId: command.anchorId,
          displayItemId: null,
        });
      if (!preview) {
        const clearedPreview = this.placementPreview !== null;
        this.placementPreview = null;
        return { changed: clearedFeedback || clearedPreview, persist: false };
      }
      const next: NonNullable<HomeRuntimeSnapshot['placementPreview']> = {
        moving: command.moving,
        valid: preview.valid,
        reason: preview.reason,
        placement: preview.placement,
      };
      const changed = clearedFeedback || !samePlacementPreview(this.placementPreview, next);
      this.placementPreview = next;
      return { changed, persist: false };
    }
    if (command.type === 'home.furniture-place') {
      this.placementPreview = null;
      const instance = this.profile.homeInventory.snapshot().find((item) => item.instanceId === command.instanceId);
      if (!instance || (instance.assignedRoomId !== null && instance.assignedRoomId !== TAILWAKE_HABITAT.id)) {
        this.recordEditFeedback('place', false, 'inventory-conflict');
        return { changed: false, persist: false };
      }
      const result = this.profile.homeRoom.place({
        instanceId: instance.instanceId,
        furnitureId: instance.furnitureId,
        roomId: TAILWAKE_HABITAT.id,
        layer: command.layer,
        x: command.x,
        y: command.y,
        rotation: 0,
        anchorId: command.anchorId,
        displayItemId: null,
      });
      if ('reason' in result) this.recordEditFeedback('place', false, result.reason);
      else this.recordEditFeedback('place', true, null);
      if (result.ok && result.changed) this.events.push({ type: 'home.layout-changed', action: 'place', instanceId: instance.instanceId });
      return { changed: result.ok && result.changed, persist: false };
    }
    if (command.type === 'home.furniture-move') {
      this.placementPreview = null;
      const result = this.profile.homeRoom.move(command.instanceId, command.x, command.y, command.anchorId);
      if ('reason' in result) this.recordEditFeedback('move', false, result.reason);
      else this.recordEditFeedback('move', true, null);
      if (result.ok && result.changed) this.events.push({ type: 'home.layout-changed', action: 'move', instanceId: command.instanceId });
      return { changed: result.ok && result.changed, persist: false };
    }
    if (command.type === 'home.furniture-rotate') {
      this.placementPreview = null;
      const result = this.profile.homeRoom.rotate(command.instanceId);
      if ('reason' in result) this.recordEditFeedback('rotate', false, result.reason);
      else this.recordEditFeedback('rotate', true, null);
      if (result.ok && result.changed) this.events.push({ type: 'home.layout-changed', action: 'rotate', instanceId: command.instanceId });
      return { changed: result.ok && result.changed, persist: false };
    }
    if (command.type === 'home.furniture-withdraw') {
      this.placementPreview = null;
      const changed = this.profile.homeRoom.withdraw(command.instanceId);
      this.recordEditFeedback('withdraw', changed, changed ? null : 'missing-instance');
      if (changed) this.events.push({ type: 'home.layout-changed', action: 'withdraw', instanceId: command.instanceId });
      return { changed, persist: false };
    }
    if (command.type === 'home.furniture-craft') {
      const clearedTrackedRecipe = this.profile.trackedFurnitureRecipeId === command.furnitureId;
      const instanceId = this.profile.craftFurniture(command.furnitureId);
      if (!instanceId) return { changed: false, persist: false };
      this.events.push({ type: 'home.furniture-crafted', furnitureId: command.furnitureId, instanceId });
      if (clearedTrackedRecipe) this.events.push({ type: 'home.recipe-tracked', furnitureId: null });
      return { changed: true, persist: true };
    }
    if (command.type === 'home.recipe-track') {
      const changed = this.profile.trackFurnitureRecipe(command.furnitureId);
      if (changed) this.events.push({ type: 'home.recipe-tracked', furnitureId: command.furnitureId });
      return { changed, persist: changed };
    }
    if (command.type === 'home.trophy-display') {
      const placement = this.profile.homeRoom.snapshot().committedPlacements.find((item) => item.instanceId === command.furnitureInstanceId);
      const definition = placement ? FURNITURE.find((item) => item.id === placement.furnitureId) : undefined;
      const changed = Boolean(definition && this.profile.trophyCollection.display(command.trophyId, command.furnitureInstanceId, command.slotIndex, definition.displaySlots));
      if (changed) {
        this.events.push({ type: 'home.trophy-displayed', trophyId: command.trophyId, furnitureInstanceId: command.furnitureInstanceId, slotIndex: command.slotIndex });
        this.directPetToTrophyMemory(command.trophyId, command.furnitureInstanceId);
      }
      return { changed, persist: changed };
    }
    if (command.type === 'home.trophy-replace') {
      const placement = this.profile.homeRoom.snapshot().committedPlacements.find((item) => item.instanceId === command.furnitureInstanceId);
      const definition = placement ? FURNITURE.find((item) => item.id === placement.furnitureId) : undefined;
      const replacedTrophyId = definition
        ? this.profile.trophyCollection.replaceDisplay(command.trophyId, command.furnitureInstanceId, command.slotIndex, definition.displaySlots)
        : null;
      if (!replacedTrophyId) return { changed: false, persist: false };
      this.clearTrophyMemoriesForFurniture(command.furnitureInstanceId);
      this.events.push({
        type: 'home.trophy-replaced',
        trophyId: command.trophyId,
        replacedTrophyId,
        furnitureInstanceId: command.furnitureInstanceId,
        slotIndex: command.slotIndex,
      });
      this.directPetToTrophyMemory(command.trophyId, command.furnitureInstanceId);
      return { changed: true, persist: true };
    }
    if (command.type === 'home.trophy-remove') {
      const committed = this.profile.homeRoom.snapshot().committedPlacements.some((item) => item.instanceId === command.furnitureInstanceId);
      const display = committed
        ? this.profile.trophyCollection.snapshot().displays.find((item) => item.furnitureInstanceId === command.furnitureInstanceId && item.slotIndex === command.slotIndex)
        : undefined;
      if (!display) return { changed: false, persist: false };
      const changed = this.profile.trophyCollection.removeDisplay(command.furnitureInstanceId, command.slotIndex);
      if (changed) {
        this.clearTrophyMemoriesForFurniture(command.furnitureInstanceId);
        this.events.push({ type: 'home.trophy-removed', trophyId: display.trophyId, furnitureInstanceId: command.furnitureInstanceId, slotIndex: command.slotIndex });
      }
      return { changed, persist: changed };
    }
    if (command.type === 'home.pet-select') {
      const changed = this.profile.setHomeResidentPet(command.petId);
      if (changed) {
        this.setPet(command.petId);
        this.clearReturnGreeting();
        this.events.push({ type: 'home.pet-selected', petId: command.petId });
      }
      return { changed, persist: changed };
    }
    if (command.type === 'home.pet-react') {
      if (this.profile.homeRoom.snapshot().editing) return { changed: false, persist: false };
      const agent = this.resolvePetAgent(command.petId);
      const socialPartnerPetId = agent?.snapshot().socialPartnerPetId ?? null;
      const clearedGreeting = this.clearReturnGreeting();
      const changed = agent?.react() ?? false;
      if (changed && socialPartnerPetId) this.cancelActiveSocialPair();
      if (changed && agent) {
        this.clearReturnGreeting();
        this.activeTrophyMemories.delete(agent.petId);
        this.events.push({ type: 'home.pet-reacted', petId: agent.petId });
      }
      return { changed: changed || clearedGreeting, persist: false };
    }
    if (command.type === 'home.pet-use') {
      if (this.profile.homeRoom.snapshot().editing) return { changed: false, persist: false };
      const agent = this.resolvePetAgent(command.petId);
      const socialPartnerPetId = agent?.snapshot().socialPartnerPetId ?? null;
      const changed = agent?.requestUse(command.pointId, this.accessiblePoints(agent), this.allPoints()) ?? false;
      if (socialPartnerPetId && agent?.snapshot().intent !== 'social') this.cancelActiveSocialPair();
      if (changed && agent) {
        this.clearReturnGreeting();
        this.activeTrophyMemories.delete(agent.petId);
        this.events.push({ type: 'home.pet-directed', petId: agent.petId, pointId: command.pointId });
      }
      return { changed, persist: false };
    }
    if (command.type === 'home.tick') {
      let changed = false;
      const browsing = !this.profile.homeRoom.snapshot().editing;
      if (browsing && this.activeReturnGreeting) {
        this.activeReturnGreeting.remainingSeconds = Math.max(0, this.activeReturnGreeting.remainingSeconds - Math.max(0, command.deltaSeconds));
        if (this.activeReturnGreeting.remainingSeconds === 0) {
          this.clearReturnGreeting();
          changed = true;
        }
      }
      if (browsing && !this.activeSocialPair) {
        this.socialCooldownRemaining = Math.max(0, this.socialCooldownRemaining - command.deltaSeconds);
      }
      for (const agent of this.petAgents.values()) {
        const before = agent.snapshot().transitions;
        agent.update(command.deltaSeconds, this.accessiblePoints(agent), this.allPoints());
        changed = changed || agent.snapshot().transitions !== before;
      }
      changed = this.reconcileTrophyMemories() || changed;
      changed = this.advanceSocialPair(browsing) || changed;
      return { changed, persist: false };
    }
    return { changed: false, persist: false };
  }

  public consumeEvents(): GameEvent[] {
    return this.events.splice(0, this.events.length);
  }

  public snapshot(): HomeRuntimeSnapshot {
    const room = this.profile.homeRoom.snapshot();
    const trophies = this.profile.trophyCollection.snapshot();
    const furnitureInstances = this.profile.homeInventory.snapshot();
    const storedCargo = this.profile.storedCargo;
    this.syncPetAgents();
    const pets = [...this.petAgents.values()].map((agent) => this.petSnapshot(agent));
    const pet = pets.find((candidate) => candidate.petId === this.focusedPetId) ?? pets[0];
    if (!pet) throw new Error('HomeCoordinator requires at least one resident pet.');
    return {
      mode: room.editing ? 'edit' : 'browse',
      activeRoomId: TAILWAKE_HABITAT.id,
      draftPlacements: room.placements,
      editFeedback: this.editFeedback,
      editHistory: {
        canUndo: room.canUndo,
        depth: room.undoDepth,
        canRedo: room.canRedo,
        redoDepth: room.redoDepth,
        dirty: room.dirty,
      },
      placementPreview: this.placementPreview,
      workshop: {
        trackedFurnitureId: this.profile.trackedFurnitureRecipeId,
        recipes: FURNITURE_RECIPES.map((recipe) => ({
          furnitureId: recipe.furnitureId,
          costs: recipe.costs.map((cost) => ({
            cargoId: cost.cargoId,
            quantity: cost.quantity,
            available: storedCargo.find((item) => item.id === cost.cargoId)?.quantity ?? 0,
          })),
          craftable: recipe.costs.every((cost) => (storedCargo.find((item) => item.id === cost.cargoId)?.quantity ?? 0) >= cost.quantity),
          ownedCount: furnitureInstances.filter((item) => item.furnitureId === recipe.furnitureId).length,
          unlockHint: recipe.unlockHint,
          nextMaterialGoal: resolveNextCraftingMaterialGoal(recipe, storedCargo, ROUTES),
        })),
      },
      atmosphere: resolveHomeAtmosphere(room.committedPlacements, FURNITURE, trophies.displays),
      furnitureInstances,
      rooms: [{ roomId: TAILWAKE_HABITAT.id, placements: room.committedPlacements }],
      activeLayoutId: this.profile.homeLayouts.activeLayoutId,
      activeRoomStyleId: this.profile.homeRoomStyleId,
      layoutSlots: this.profile.homeLayoutSnapshot(),
      roomStyles: this.profile.homeRoomStyleOptions(),
      trophyRecords: trophies.records,
      trophyDisplays: trophies.displays,
      activityPoints: this.runtimeGraph.room.activityPoints.map((point) => {
        const furniturePoint = this.runtimeGraph.furniturePoints.find((candidate) => candidate.id === point.id);
        return {
          id: point.id,
          x: point.x,
          y: point.y,
          kind: point.kind,
          furnitureId: furniturePoint?.furnitureId ?? null,
          furnitureInstanceId: furniturePoint?.furnitureInstanceId ?? null,
        };
      }),
      interactions: furnitureInstances.flatMap((instance) => {
        const definition = FURNITURE.find((item) => item.id === instance.furnitureId);
        if (!definition?.interaction) return [];
        const pointId = homeFurniturePointId(instance.instanceId);
        const available = this.runtimeGraph.furniturePoints.some((point) => point.id === pointId);
        const occupant = pets.find((candidate) => candidate.pointId === pointId);
        const reservation = pets.find((candidate) => candidate.targetPointId === pointId || candidate.destinationPointId === pointId);
        return [{
          pointId,
          furnitureInstanceId: instance.instanceId,
          furnitureId: instance.furnitureId,
          interaction: definition.interaction,
          available,
          status: !available ? 'unavailable' as const : occupant ? 'occupied' as const : reservation ? 'reserved' as const : 'free' as const,
          petId: occupant?.petId ?? reservation?.petId ?? null,
        }];
      }),
      focusedPetId: pet.petId,
      pets,
      pet,
    };
  }

  private commitLayout(): HomeDispatchResult {
    this.placementPreview = null;
    const openingSnapshot = this.profile.homeRoom.snapshot();
    const draft = openingSnapshot.placements;
    const dirty = openingSnapshot.dirty;
    for (const placement of draft) {
      const item = this.profile.homeInventory.snapshot().find((candidate) => candidate.instanceId === placement.instanceId);
      if (!item || item.furnitureId !== placement.furnitureId || (item.assignedRoomId !== null && item.assignedRoomId !== TAILWAKE_HABITAT.id)) {
        this.recordEditFeedback('commit', false, 'inventory-conflict');
        return { changed: false, persist: false };
      }
    }
    if (!this.profile.homeRoom.commit()) {
      this.recordEditFeedback('commit', false, 'invalid-layout');
      return { changed: false, persist: false };
    }
    if (dirty) {
      const committedIds = new Set(this.profile.homeRoom.snapshot().committedPlacements.map((placement) => placement.instanceId));
      for (const item of this.profile.homeInventory.snapshot()) {
        if (item.assignedRoomId === TAILWAKE_HABITAT.id && !committedIds.has(item.instanceId)) {
          this.profile.homeInventory.release(item.instanceId);
          this.profile.trophyCollection.removeFurnitureDisplays(item.instanceId);
        }
      }
      for (const instanceId of committedIds) {
        const item = this.profile.homeInventory.snapshot().find((candidate) => candidate.instanceId === instanceId);
        if (item?.assignedRoomId === null) this.profile.homeInventory.assign(instanceId, TAILWAKE_HABITAT.id);
      }
      this.profile.saveActiveHomeLayout();
      this.refreshRuntimeGraph();
    }
    this.events.push({ type: 'home.layout-changed', action: 'commit' });
    this.recordEditFeedback('commit', true, null);
    return { changed: true, persist: dirty };
  }

  private recordEditFeedback(
    action: NonNullable<HomeRuntimeSnapshot['editFeedback']>['action'],
    accepted: boolean,
    reason: PlacementFailure | 'already-editing' | 'inventory-conflict' | 'invalid-layout' | 'missing-instance' | 'nothing-to-undo' | 'nothing-to-redo' | null,
  ): void {
    this.editFeedbackSequence += 1;
    this.editFeedback = { sequence: this.editFeedbackSequence, action, accepted, reason };
  }

  private accessiblePoints(agent: PetHomeAgent | undefined): ReadonlySet<RoomPointId> {
    const accessible = new Set(this.allPoints());
    if (!agent) return accessible;
    for (const other of this.petAgents.values()) {
      if (other === agent) continue;
      const snapshot = other.snapshot();
      accessible.delete(snapshot.pointId);
      if (snapshot.targetPointId) accessible.delete(snapshot.targetPointId);
      if (snapshot.destinationPointId) accessible.delete(snapshot.destinationPointId);
    }
    accessible.add(agent.snapshot().pointId);
    return accessible;
  }

  private allPoints(): ReadonlySet<RoomPointId> {
    return new Set(this.runtimeGraph.room.activityPoints.map((point) => point.id));
  }

  private refreshRuntimeGraph(): void {
    this.cancelActiveSocialPair();
    this.runtimeGraph = buildHomeActivityGraph(TAILWAKE_HABITAT, this.profile.homeRoom.snapshot().committedPlacements, FURNITURE);
    for (const agent of this.petAgents.values()) agent.setRoom(this.runtimeGraph.room);
    this.reconcileTrophyMemories();
  }

  private syncPetAgents(): void {
    const residents = [
      this.focusedPetId,
      ...this.profile.unlockedPets.filter((petId) => petId !== this.focusedPetId),
    ].slice(0, 3);
    const residentSet = new Set(residents);
    for (const petId of this.petAgents.keys()) {
      if (!residentSet.has(petId)) this.petAgents.delete(petId);
    }
    const basePoints = this.runtimeGraph.room.activityPoints.filter((point) => !point.furnitureId && point.purpose !== 'social');
    const preferredSpawnIds = ['habitat-entrance', 'habitat-nook', 'habitat-hearth'];
    const spawnPoints = [
      ...preferredSpawnIds.flatMap((pointId) => basePoints.filter((point) => point.id === pointId)),
      ...basePoints.filter((point) => !preferredSpawnIds.includes(point.id)),
    ];
    residents.forEach((petId, index) => {
      if (this.petAgents.has(petId)) return;
      const occupied = new Set([...this.petAgents.values()].map((agent) => agent.snapshot().pointId));
      const spawnPoint = spawnPoints.find((point) => !occupied.has(point.id))?.id
        ?? spawnPoints[index]?.id
        ?? this.runtimeGraph.room.entrancePointId;
      this.petAgents.set(petId, new PetHomeAgent(
        petId,
        this.runtimeGraph.room,
        homePetSeed(petId),
        spawnPoint,
        (furnitureId) => homePetFurniturePreferenceWeight(petId, furnitureId),
      ));
    });
    if (!this.petAgents.has(this.focusedPetId)) this.focusedPetId = residents[0] ?? 'cat-scout';
  }

  private resolvePetAgent(petId?: PetId): PetHomeAgent | undefined {
    return this.petAgents.get(petId ?? this.focusedPetId);
  }

  private petSnapshot(agent: PetHomeAgent): HomePetRuntimeSnapshot {
    const pet = agent.snapshot();
    const furniturePoint = this.runtimeGraph.furniturePoints.find((point) => point.id === pet.pointId);
    const trophyMemory = this.activeTrophyMemories.get(pet.petId);
    const trophyMemoryText = trophyMemory?.reached
      && trophyMemory.pointId === pet.pointId
      && (pet.state === 'sleep' || pet.state === 'observe' || pet.state === 'listen')
      ? findHomeTrophyReaction(pet.petId, trophyMemory.trophyId)
      : null;
    return {
      ...pet,
      favoriteFurnitureIds: findHomePetFurniturePreference(pet.petId)?.furnitureWeights.map((item) => item.furnitureId) ?? [],
      reactionText: pet.state === 'react' ? findHomePetReaction(pet.petId, pet.reactionCount, pet.reactionContext) : null,
      returnText: this.activeReturnGreeting?.petId === pet.petId
        ? findHomeReturnGreeting(pet.petId, this.activeReturnGreeting.outcome)
        : null,
      socialText: pet.socialPhase === 'together' && pet.socialPartnerPetId
        ? findHomeSocialReaction(pet.petId, pet.socialPartnerPetId)
        : null,
      activityText: trophyMemoryText ?? (furniturePoint && (pet.state === 'sleep' || pet.state === 'observe' || pet.state === 'play' || pet.state === 'listen')
        ? findHomeFurnitureReaction(pet.petId, furniturePoint.furnitureId)
        : null),
    };
  }

  private directPetToTrophyMemory(trophyId: TrophyId, furnitureInstanceId: FurnitureInstanceId): boolean {
    this.clearTrophyMemoriesForFurniture(furnitureInstanceId);
    const pointId = homeFurniturePointId(furnitureInstanceId);
    if (!this.runtimeGraph.furniturePoints.some((point) => point.id === pointId)) return false;
    const candidates = [
      this.petAgents.get(this.focusedPetId),
      ...[...this.petAgents.values()].filter((agent) => agent.petId !== this.focusedPetId),
    ].filter((agent): agent is PetHomeAgent => Boolean(agent));
    for (const agent of candidates) {
      const before = agent.snapshot();
      const accessible = this.accessiblePoints(agent);
      if (before.state === 'walk' || before.state === 'react' || !accessible.has(pointId)) continue;
      if (before.intent === 'furniture' && before.pointId !== pointId) continue;
      const alreadyUsingMemoryPoint = before.intent === 'furniture'
        && before.pointId === pointId
        && before.targetPointId === null
        && before.destinationPointId === null
        && (before.state === 'sleep' || before.state === 'observe' || before.state === 'listen');
      if (alreadyUsingMemoryPoint) {
        this.activeTrophyMemories.set(agent.petId, {
          trophyId,
          furnitureInstanceId,
          pointId,
          reached: true,
        });
        return true;
      }
      if (!agent.requestUse(pointId, accessible, this.allPoints())) continue;
      if (before.socialPartnerPetId && agent.snapshot().intent !== 'social') this.cancelActiveSocialPair();
      const after = agent.snapshot();
      this.activeTrophyMemories.set(agent.petId, {
        trophyId,
        furnitureInstanceId,
        pointId,
        reached: after.pointId === pointId && (after.state === 'sleep' || after.state === 'observe' || after.state === 'listen'),
      });
      return true;
    }
    return false;
  }

  private reconcileTrophyMemories(): boolean {
    let changed = false;
    const validPointIds = new Set(this.runtimeGraph.furniturePoints.map((point) => point.id));
    for (const [petId, memory] of this.activeTrophyMemories) {
      const pet = this.petAgents.get(petId)?.snapshot();
      if (!pet || !validPointIds.has(memory.pointId)) {
        this.activeTrophyMemories.delete(petId);
        changed = true;
        continue;
      }
      const usingMemoryPoint = pet.pointId === memory.pointId && (pet.state === 'sleep' || pet.state === 'observe' || pet.state === 'listen');
      if (!memory.reached && usingMemoryPoint) {
        memory.reached = true;
        changed = true;
        continue;
      }
      const stillTravelling = pet.destinationPointId === memory.pointId;
      if ((!memory.reached && !stillTravelling) || (memory.reached && !usingMemoryPoint)) {
        this.activeTrophyMemories.delete(petId);
        changed = true;
      }
    }
    return changed;
  }

  private clearTrophyMemoriesForFurniture(furnitureInstanceId: FurnitureInstanceId): void {
    for (const [petId, memory] of this.activeTrophyMemories) {
      if (memory.furnitureInstanceId === furnitureInstanceId) this.activeTrophyMemories.delete(petId);
    }
  }

  private advanceSocialPair(browsing: boolean): boolean {
    if (!browsing) return false;
    if (this.activeSocialPair) {
      const [leftId, rightId] = this.activeSocialPair.petIds;
      const leftAgent = this.petAgents.get(leftId);
      const rightAgent = this.petAgents.get(rightId);
      const left = leftAgent?.snapshot();
      const right = rightAgent?.snapshot();
      const mutual = left?.intent === 'social'
        && right?.intent === 'social'
        && left.socialPartnerPetId === rightId
        && right.socialPartnerPetId === leftId;
      if (!leftAgent || !rightAgent || !left || !right || !mutual) {
        this.cancelActiveSocialPair();
        return true;
      }
      if (!this.activeSocialPair.together && left.socialPhase === 'waiting' && right.socialPhase === 'waiting') {
        const leftPoint = this.runtimeGraph.room.activityPoints.find((point) => point.id === left.pointId);
        const rightPoint = this.runtimeGraph.room.activityPoints.find((point) => point.id === right.pointId);
        if (!leftPoint || !rightPoint) {
          this.cancelActiveSocialPair();
          return true;
        }
        const leftStarted = leftAgent.beginSocial(rightId, facingToward(leftPoint.x, leftPoint.y, rightPoint.x, rightPoint.y));
        const rightStarted = rightAgent.beginSocial(leftId, facingToward(rightPoint.x, rightPoint.y, leftPoint.x, leftPoint.y));
        if (!leftStarted || !rightStarted) {
          this.cancelActiveSocialPair();
          return true;
        }
        this.activeSocialPair = { ...this.activeSocialPair, together: true };
        return true;
      }
      if (this.activeSocialPair.together && (left.socialPhase !== 'together' || right.socialPhase !== 'together')) {
        this.cancelActiveSocialPair();
        return true;
      }
      return false;
    }
    if (this.socialCooldownRemaining > 0) return false;
    return this.startSocialPair();
  }

  private startSocialPair(): boolean {
    const socialPoints = this.runtimeGraph.room.activityPoints
      .filter((point) => point.purpose === 'social')
      .sort((left, right) => left.x - right.x || left.y - right.y);
    if (socialPoints.length < 2) return false;
    const roster = [...this.petAgents.keys()];
    if (roster.length < 2) return false;
    const pairIndexes = roster.length === 2
      ? [[0, 1] as const]
      : [[0, 1] as const, [1, 2] as const, [2, 0] as const];
    for (let offset = 0; offset < pairIndexes.length; offset++) {
      const pairIndex = (this.socialPairCursor + offset) % pairIndexes.length;
      const [leftIndex, rightIndex] = pairIndexes[pairIndex];
      const leftAgent = this.petAgents.get(roster[leftIndex]);
      const rightAgent = this.petAgents.get(roster[rightIndex]);
      if (!leftAgent || !rightAgent) continue;
      const left = leftAgent.snapshot();
      const right = rightAgent.snapshot();
      const leftAvailable = left.intent === 'autonomous' && left.state !== 'walk' && left.state !== 'react';
      const rightAvailable = right.intent === 'autonomous' && right.state !== 'walk' && right.state !== 'react';
      if (!leftAvailable || !rightAvailable) continue;
      const allPoints = this.allPoints();
      if (!leftAgent.requestSocial(socialPoints[0].id, right.petId, this.accessiblePoints(leftAgent), allPoints)) continue;
      if (!rightAgent.requestSocial(socialPoints[1].id, left.petId, this.accessiblePoints(rightAgent), allPoints)) {
        leftAgent.cancelSocial();
        continue;
      }
      this.activeSocialPair = {
        petIds: [left.petId, right.petId],
        pointIds: [socialPoints[0].id, socialPoints[1].id],
        together: false,
      };
      this.socialPairCursor = (pairIndex + 1) % pairIndexes.length;
      return true;
    }
    return false;
  }

  private cancelActiveSocialPair(): void {
    if (this.activeSocialPair) {
      for (const petId of this.activeSocialPair.petIds) this.petAgents.get(petId)?.cancelSocial();
    }
    this.activeSocialPair = null;
    this.socialCooldownRemaining = 8;
  }
}

function samePlacementPreview(
  left: HomeRuntimeSnapshot['placementPreview'],
  right: NonNullable<HomeRuntimeSnapshot['placementPreview']>,
): boolean {
  if (!left || left.moving !== right.moving || left.valid !== right.valid || left.reason !== right.reason) return false;
  const a = left.placement;
  const b = right.placement;
  return a.instanceId === b.instanceId
    && a.furnitureId === b.furnitureId
    && a.roomId === b.roomId
    && a.layer === b.layer
    && a.x === b.x
    && a.y === b.y
    && a.rotation === b.rotation
    && a.anchorId === b.anchorId
    && a.displayItemId === b.displayItemId;
}

function homePetSeed(petId: PetId): number {
  let seed = 0x484f4d45;
  for (let index = 0; index < petId.length; index++) seed = Math.imul(seed ^ petId.charCodeAt(index), 0x01000193) >>> 0;
  return seed || 0x5eeda0;
}

function facingToward(fromX: number, fromY: number, toX: number, toY: number): 'left' | 'right' | 'up' | 'down' {
  const dx = toX - fromX;
  const dy = toY - fromY;
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'up' : 'down');
}
