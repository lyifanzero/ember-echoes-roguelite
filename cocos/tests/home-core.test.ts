import { FURNITURE, FURNITURE_RECIPES, HOME_PET_ANIMATIONS, HOME_TROPHIES, LOOT, TAILWAKE_HABITAT, findHomePetAnimation, findHomePetReaction } from '../assets/scripts/content/content-registry';
import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import type { GameCommand } from '../assets/scripts/core/contracts/commands';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import { parseSave } from '../assets/scripts/core/profile/SaveMigration';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { FurnitureInventory } from '../assets/scripts/core/home/FurnitureInventory';
import { buildHomeActivityGraph, homeFurniturePointId } from '../assets/scripts/core/home/HomeActivityGraph';
import { buildHomeFurnitureSelectionDetails, findHomeTrophyDisplayTarget, formatHomeTrophyDate } from '../assets/scripts/core/home/HomeFurnitureDetails';
import { listHomePetSpriteFrameKeys, resolveHomePetAnimation } from '../assets/scripts/core/home/HomePetAnimation';
import { PetHomeAgent } from '../assets/scripts/core/home/PetHomeAgent';
import { buildHomeSceneFrame, nearestWallAnchor, projectGridCell, projectRoomPoint, projectWallAnchor, unprojectFloorCell } from '../assets/scripts/core/home/HomeSceneProjection';
import { buildHomeSceneHitRegions, hitTestHomeScene } from '../assets/scripts/core/home/HomeSceneInteraction';
import { buildHomeSceneButtons } from '../assets/scripts/presentation/home/HomeSceneInput';
import { HomeScreenState } from '../assets/scripts/presentation/home/HomeScreenState';
import { RoomModel, type RoomPlacement } from '../assets/scripts/core/home/RoomModel';
import { TrophyCollection } from '../assets/scripts/core/home/TrophyCollection';
import { resolveHomeTrophyVisual } from '../assets/scripts/core/home/HomeTrophyVisual';
import type { HomeRuntimeSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function floorPlacement(instanceId: string, furnitureId: RoomPlacement['furnitureId'], x: number, y: number): RoomPlacement {
  return {
    instanceId,
    furnitureId,
    roomId: 'tailwake-habitat',
    layer: 'floor',
    x,
    y,
    rotation: 0,
    anchorId: null,
    displayItemId: null,
  };
}

{
  const inventory = new FurnitureInventory();
  const benchId = inventory.unlock('crew-bench');
  const tableId = inventory.unlock('star-map-table');
  const frameId = inventory.unlock('archive-frame');
  const lanternId = inventory.unlock('signal-lantern');
  assert(benchId && tableId && frameId && lanternId, 'all H1 test furniture must create durable inventory instances');
  assert(inventory.assign(benchId, 'tailwake-habitat'), 'an available furniture instance should be assignable once');
  assert(!inventory.assign(benchId, 'tailwake-habitat'), 'the same furniture instance cannot be assigned twice');
  assert(inventory.release(benchId) && inventory.available('crew-bench').length === 1, 'withdrawing furniture should return the exact instance to inventory');

  const room = new RoomModel(TAILWAKE_HABITAT);
  assert(room.beginEdit(), 'room editing should begin from the committed layout');
  assert(room.place(floorPlacement(benchId, 'crew-bench', 1, 1)).ok, 'legal floor furniture should snap to the room grid');
  const overlap = room.place(floorPlacement(tableId, 'star-map-table', 2, 1));
  assert(!overlap.ok && overlap.reason === 'overlap', 'overlapping floor footprints must be rejected before commit');
  const outside = room.place(floorPlacement(tableId, 'star-map-table', 11, 5));
  assert(!outside.ok && outside.reason === 'out-of-bounds', 'furniture extending beyond the room grid must be rejected');
  const wrongWallLayer = room.place(floorPlacement(frameId, 'archive-frame', 5, 2));
  assert(!wrongWallLayer.ok && wrongWallLayer.reason === 'wrong-layer', 'wall furniture cannot be placed on the floor grid');
  assert(room.place({ ...floorPlacement(frameId, 'archive-frame', 0, 0), layer: 'wall', anchorId: 'wall-left' }).ok, 'wall furniture should snap to a declared wall anchor');
  const occupiedAnchor = room.place({ ...floorPlacement(lanternId, 'signal-lantern', 0, 0), layer: 'wall', anchorId: 'wall-left' });
  assert(!occupiedAnchor.ok && occupiedAnchor.reason === 'overlap', 'one wall anchor cannot hold two furniture instances');
  assert(room.place(floorPlacement(tableId, 'star-map-table', 5, 1)).ok, 'a non-overlapping floor placement should remain legal');
  assert(room.commit(), 'a fully legal draft should commit atomically');
  const committed = JSON.stringify(room.snapshot().committedPlacements);

  assert(room.beginEdit(), 'a committed room should be editable again');
  assert(room.move(benchId, 8, 1).ok, 'existing floor furniture should move within a draft');
  assert(room.rotate(benchId).ok, 'floor furniture should rotate around its grid footprint');
  assert(room.withdraw(frameId), 'wall furniture should be withdrawable during editing');
  assert(room.cancel(), 'cancel should discard the complete draft');
  assert(JSON.stringify(room.snapshot().committedPlacements) === committed, 'cancel must restore the last legal committed layout');

  assert(room.beginEdit() && room.move(benchId, 8, 1).ok && room.rotate(benchId).ok && room.withdraw(frameId) && room.commit(), 'move, rotate, withdraw and commit should form one atomic edit transaction');
  const restored = new RoomModel(TAILWAKE_HABITAT, room.snapshot().committedPlacements);
  assert(JSON.stringify(restored.snapshot().placements) === JSON.stringify(room.snapshot().committedPlacements), 'committed room placements should restore without transient edit state');
  const activityGraph = buildHomeActivityGraph(TAILWAKE_HABITAT, restored.snapshot().committedPlacements, FURNITURE);
  assert(activityGraph.furniturePoints.length === 2 && new Set(activityGraph.furniturePoints.map((point) => point.id)).size === 2, 'each committed interactive furniture instance must generate one distinct activity point');
  assert(activityGraph.furniturePoints.every((point) => point.links.includes('habitat-center')), 'instance activity points must remain connected to the room hub in the H1 graph');
}

{
  const storage = new MemoryStorage();
  storage.setItem(LocalSaveAdapter.key, JSON.stringify({
    version: 4,
    profile: {
      cargoStored: 0,
      placedFurniture: [],
      ownedFurniture: ['crew-bench', 'memorial-lamp'],
      home: {
        furnitureInstances: [],
        rooms: [],
        trophyRecords: [{ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 42, visualVariant: 'warm-core' }],
        trophyDisplays: [],
      },
    },
    settings: { audioEnabled: true },
  }));
  const adapter = new LocalSaveAdapter(storage);
  const coordinator = new GameCoordinator(adapter);
  const beforeTitle = JSON.stringify(coordinator.snapshot().home);
  coordinator.dispatch({ type: 'home.edit-begin' });
  assert(JSON.stringify(coordinator.snapshot().home) === beforeTitle, 'H1 commands outside the home screen must not mutate room state');
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const furniture = coordinator.snapshot().home.furnitureInstances;
  const bench = furniture.find((item) => item.furnitureId === 'crew-bench');
  const lamp = furniture.find((item) => item.furnitureId === 'memorial-lamp');
  const starMap = furniture.find((item) => item.furnitureId === 'star-map-table');
  assert(bench && lamp && starMap, 'legacy and starter furniture ownership should migrate into durable H1 instances');

  coordinator.dispatch({ type: 'home.edit-begin' });
  coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null });
  coordinator.dispatch({ type: 'home.furniture-place', instanceId: lamp.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null });
  coordinator.dispatch({ type: 'home.furniture-place', instanceId: starMap.instanceId, x: 7, y: 1, layer: 'floor', anchorId: null });
  assert(coordinator.snapshot().home.interactions.every((interaction) => !interaction.available), 'draft furniture must not become usable before the layout transaction commits');
  assert(buildHomeSceneHitRegions(coordinator.snapshot().home, TAILWAKE_HABITAT, FURNITURE, { left: -430, bottom: -142, width: 650, height: 260 }, 'side').length === 0, 'edit mode must not expose browse-only room hit regions');
  coordinator.dispatch({ type: 'home.furniture-move', instanceId: lamp.instanceId, x: 1, y: 1, anchorId: null });
  assert(coordinator.snapshot().home.editFeedback?.accepted === false && coordinator.snapshot().home.editFeedback?.reason === 'overlap', 'rejected editor actions should expose a factual reason without mutating the draft');
  coordinator.dispatch({ type: 'home.edit-commit' });
  assert(coordinator.snapshot().home.mode === 'browse' && coordinator.snapshot().home.rooms[0].placements.length === 3, 'public home commands should commit a legal three-furniture layout');
  const placedIds = new Set(coordinator.snapshot().home.rooms[0].placements.map((item) => item.instanceId));
  assert(coordinator.snapshot().home.furnitureInstances.filter((item) => placedIds.has(item.instanceId)).every((item) => item.assignedRoomId === 'tailwake-habitat'), 'layout commit should atomically assign every placed furniture instance');
  const availableInteractions = coordinator.snapshot().home.interactions.filter((interaction) => interaction.available);
  const benchInteraction = availableInteractions.find((interaction) => interaction.furnitureInstanceId === bench.instanceId);
  const lampInteraction = availableInteractions.find((interaction) => interaction.furnitureInstanceId === lamp.instanceId);
  const starMapInteraction = availableInteractions.find((interaction) => interaction.furnitureInstanceId === starMap.instanceId);
  assert(benchInteraction?.pointId === homeFurniturePointId(bench.instanceId) && benchInteraction.interaction === 'sleep', 'committed bench instance must expose its own stable sleep action');
  assert(lampInteraction?.pointId === homeFurniturePointId(lamp.instanceId) && lampInteraction.interaction === 'observe', 'the expedition memorial must expose a real observation point for resident memories');
  assert(starMapInteraction?.pointId === homeFurniturePointId(starMap.instanceId) && starMapInteraction.interaction === 'observe', 'committed star-map instance must expose its own stable observe action');
  const originalStarPoint = coordinator.snapshot().home.activityPoints.find((point) => point.furnitureInstanceId === starMap.instanceId);
  assert(originalStarPoint, 'a committed interactive furniture instance must publish a projectable runtime activity point');

  coordinator.dispatch({ type: 'home.edit-begin' });
  coordinator.dispatch({ type: 'home.furniture-move', instanceId: starMap.instanceId, x: 9, y: 1, anchorId: null });
  const draftStarPoint = coordinator.snapshot().home.activityPoints.find((point) => point.furnitureInstanceId === starMap.instanceId);
  assert(draftStarPoint?.x === originalStarPoint.x && draftStarPoint.y === originalStarPoint.y, 'draft movement must not move the live pet destination before commit');
  coordinator.dispatch({ type: 'home.edit-cancel' });
  const cancelledStarPoint = coordinator.snapshot().home.activityPoints.find((point) => point.furnitureInstanceId === starMap.instanceId);
  assert(cancelledStarPoint?.x === originalStarPoint.x && cancelledStarPoint.y === originalStarPoint.y, 'cancelling an edit must preserve the committed interaction position');
  coordinator.dispatch({ type: 'home.edit-begin' });
  coordinator.dispatch({ type: 'home.furniture-move', instanceId: starMap.instanceId, x: 9, y: 1, anchorId: null });
  coordinator.dispatch({ type: 'home.edit-commit' });
  const movedStarPoint = coordinator.snapshot().home.activityPoints.find((point) => point.furnitureInstanceId === starMap.instanceId);
  assert(movedStarPoint?.id === originalStarPoint.id && (movedStarPoint.x !== originalStarPoint.x || movedStarPoint.y !== originalStarPoint.y), 'committing a move must keep the instance-based point id while moving its runtime coordinates');

  const viewport = { left: -430, bottom: -142, width: 650, height: 260 };
  const idleHitRegions = buildHomeSceneHitRegions(coordinator.snapshot().home, TAILWAKE_HABITAT, FURNITURE, viewport, 'side');
  const petHit = idleHitRegions.find((hit) => hit.kind === 'pet');
  const benchHit = idleHitRegions.find((hit) => hit.kind === 'furniture' && hit.furnitureInstanceId === bench.instanceId);
  const lampHit = idleHitRegions.find((hit) => hit.kind === 'furniture' && hit.furnitureInstanceId === lamp.instanceId);
  assert(benchHit?.kind === 'furniture' && lampHit?.kind === 'furniture', 'each projected furniture instance must publish a furniture hit target');
  assert(petHit?.canReact && benchHit?.pointId === benchInteraction.pointId && benchHit.canDirect, 'browse hit regions must expose the live pet and the exact interactive furniture instance');
  assert(lampHit?.pointId === lampInteraction.pointId && lampHit.canDirect, 'the expedition memorial must be directly visitable instead of acting as a display-only prop');
  assert(hitTestHomeScene(idleHitRegions, petHit.x, petHit.y)?.kind === 'pet', 'the moving pet hit target must take priority over furniture behind it');
  assert(hitTestHomeScene(idleHitRegions, viewport.left - 20, viewport.bottom - 20) === null, 'room hit testing must reject points outside every projected target');
  const sceneCommands: GameCommand[] = [];
  const selectedSceneFurniture: string[] = [];
  const sceneSyncs: boolean[] = [];
  const idleSceneButtons = buildHomeSceneButtons(coordinator.snapshot().home, 'life', 'side', {
    selectFurniture: (instanceId) => selectedSceneFurniture.push(instanceId),
    dispatch: (command) => sceneCommands.push(command),
    syncScreen: () => { sceneSyncs.push(true); },
  });
  const benchButton = idleSceneButtons.find((button) => button.x === benchHit.x && button.y === benchHit.y);
  const lampButton = idleSceneButtons.find((button) => button.x === lampHit.x && button.y === lampHit.y);
  const petButton = idleSceneButtons.find((button) => button.x === petHit.x && button.y === petHit.y);
  assert(benchButton && lampButton && petButton, 'every core scene hit must map to one runtime input button');
  benchButton.action();
  assert(selectedSceneFurniture[0] === bench.instanceId && sceneCommands[0]?.type === 'home.pet-use' && sceneCommands[0].pointId === benchInteraction.pointId, 'clicking interactive furniture must select the exact instance and dispatch its authoritative use point');
  sceneCommands.length = 0;
  selectedSceneFurniture.length = 0;
  lampButton.action();
  assert(selectedSceneFurniture[0] === lamp.instanceId && sceneCommands[0]?.type === 'home.pet-use' && sceneCommands[0].pointId === lampInteraction.pointId, 'clicking the memorial must select it and direct the focused pet to its authoritative observation point');
  sceneCommands.length = 0;
  selectedSceneFurniture.length = 0;
  petButton.action();
  const scenePetSelect = sceneCommands.find((command): command is Extract<GameCommand, { type: 'home.pet-select' }> => command.type === 'home.pet-select');
  const scenePetReact = sceneCommands.find((command): command is Extract<GameCommand, { type: 'home.pet-react' }> => command.type === 'home.pet-react');
  assert(sceneCommands.map((command) => command.type).join(',') === 'home.pet-select,home.pet-react' && scenePetSelect?.petId === petHit.petId, 'clicking a live pet must first make that exact resident the visible furniture-command focus');
  assert(scenePetReact?.petId === petHit.petId && selectedSceneFurniture.length === 0 && Number(sceneSyncs.length) === 3, 'the same pet click must then dispatch its cooldown-controlled reaction and refresh presentation feedback');
  assert(buildHomeSceneButtons(coordinator.snapshot().home, 'workshop', 'side', { selectFurniture: () => {}, dispatch: () => {}, syncScreen: () => {} }).length === 0, 'the workshop panel must disable browse-scene buttons so recipe controls cannot be pierced');
  assert(buildHomeSceneButtons(coordinator.snapshot().home, 'styles', 'side', { selectFurniture: () => {}, dispatch: () => {}, syncScreen: () => {} }).length === 0, 'the style-book panel must disable browse-scene buttons so shell cards cannot click through to pets or furniture');

  coordinator.dispatch({ type: 'home.pet-use', pointId: benchInteraction.pointId });
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.25 });
  const walkingHome = coordinator.snapshot().home;
  assert(walkingHome.pet.state === 'walk' && walkingHome.pet.stateProgress > 0 && walkingHome.pet.stateProgress < 1, 'home ticks should expose continuous pet movement progress to the renderer');
  assert(walkingHome.pet.targetPointId === 'habitat-center' && walkingHome.pet.destinationPointId === benchInteraction.pointId, 'furniture direction must expose the next graph waypoint separately from the final destination');
  const busyHitRegions = buildHomeSceneHitRegions(walkingHome, TAILWAKE_HABITAT, FURNITURE, viewport, 'side');
  const focusedBusyHit = busyHitRegions.find((hit) => hit.kind === 'pet' && hit.petId === walkingHome.focusedPetId);
  assert(focusedBusyHit?.kind === 'pet' && !focusedBusyHit.canReact && busyHitRegions.filter((hit) => hit.kind === 'furniture').every((hit) => !hit.canDirect), 'walking must keep all pet targets visible while preventing reaction or replacement direction commands for the walking focus pet');
  const busyCommands: GameCommand[] = [];
  const busySelections: string[] = [];
  const busyButtons = buildHomeSceneButtons(walkingHome, 'life', 'side', {
    selectFurniture: (instanceId) => busySelections.push(instanceId),
    dispatch: (command) => busyCommands.push(command),
    syncScreen: () => {},
  });
  const busyPetButton = busyButtons.find((button) => button.x === focusedBusyHit.x && button.y === focusedBusyHit.y);
  assert(busyPetButton, 'a walking pet must retain a selectable scene target even while it cannot play another reaction');
  busyPetButton.action();
  const busyPetSelect = busyCommands.find((command): command is Extract<GameCommand, { type: 'home.pet-select' }> => command.type === 'home.pet-select');
  assert(busyCommands.length === 1 && busyPetSelect?.petId === walkingHome.focusedPetId, 'a busy pet click must preserve focus selection without emitting a false reaction command');
  busyCommands.length = 0;
  const busyBenchHit = busyHitRegions.find((hit) => hit.kind === 'furniture' && hit.furnitureInstanceId === bench.instanceId);
  assert(busyBenchHit?.kind === 'furniture', 'busy-state test must retain a selectable bench target');
  busyButtons.find((button) => button.x === busyBenchHit.x && button.y === busyBenchHit.y)?.action();
  assert(busySelections[0] === bench.instanceId && busyCommands.length === 0, 'clicking furniture while the pet walks may update selection but must not replace the active route');
  const sideFrame = buildHomeSceneFrame(walkingHome, TAILWAKE_HABITAT, FURNITURE, viewport, 'side');
  const topDownFrame = buildHomeSceneFrame(walkingHome, TAILWAKE_HABITAT, FURNITURE, viewport, 'top-down');
  assert(sideFrame.placements.length === 3 && topDownFrame.placements.length === 3, 'both experimental views should project the same authoritative room layout');
  assert(sideFrame.pet.x !== topDownFrame.pet.x || sideFrame.pet.y !== topDownFrame.pet.y, 'view projection may change presentation coordinates without changing home state');
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 1 });
  assert(coordinator.snapshot().home.pet.pointId === 'habitat-center' && coordinator.snapshot().home.pet.targetPointId === benchInteraction.pointId, 'pet must visit the connected center waypoint before approaching the bench');
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.75 });
  assert(coordinator.snapshot().home.pet.state === 'sleep', 'a committed interactive bench should make its pet activity point reachable');
  coordinator.dispatch({ type: 'home.pet-use', pointId: starMapInteraction.pointId });
  assert(coordinator.snapshot().home.pet.targetPointId === 'habitat-center' && coordinator.snapshot().home.pet.destinationPointId === starMapInteraction.pointId, 'bench-to-table direction must route back through the center waypoint');
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.75 });
  assert(coordinator.snapshot().home.pet.pointId === 'habitat-center' && coordinator.snapshot().home.pet.targetPointId === starMapInteraction.pointId, 'second route segment must start only after the center waypoint is reached');
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.75 });
  assert(coordinator.snapshot().home.pet.state === 'observe', 'a committed star-map table should provide a second, distinct pet interaction');
  const starFrame = buildHomeSceneFrame(coordinator.snapshot().home, TAILWAKE_HABITAT, FURNITURE, viewport, 'top-down');
  const projectedStarPoint = projectRoomPoint(TAILWAKE_HABITAT, viewport, 'top-down', movedStarPoint.x, movedStarPoint.y);
  assert(Math.abs(starFrame.pet.x - projectedStarPoint.x) < 0.001 && Math.abs(starFrame.pet.y - projectedStarPoint.y) < 0.001, 'pet rendering must resolve the moved instance point from the runtime snapshot instead of the static room template');
  const observationRemainingBeforeReaction = coordinator.snapshot().home.pet.stateRemaining;
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.pet-react' });
  const interactionEvents = coordinator.consumeEvents();
  assert(interactionEvents.filter((event) => event.type === 'home.pet-reacted').length === 1, 'a public pet click should emit exactly one reaction event');
  const firstReaction = coordinator.snapshot().home.pet;
  assert(firstReaction.state === 'react' && firstReaction.reactionCount === 1 && firstReaction.reactionContext === 'observe' && firstReaction.reactionText === '你也看到那道光了吗？', 'touching the observing cat must expose its authored observation response through the home snapshot');
  coordinator.dispatch({ type: 'home.pet-react' });
  assert(coordinator.snapshot().home.pet.reactionCount === 1 && coordinator.consumeEvents().length === 0, 'clicks during reaction cooldown must not advance or replace the current bubble');
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.8 });
  assert(coordinator.snapshot().home.pet.state === 'observe' && coordinator.snapshot().home.pet.reactionText === null, 'the reaction bubble must disappear while the prior furniture observation resumes');
  assert(Math.abs(coordinator.snapshot().home.pet.stateRemaining - observationRemainingBeforeReaction) < 0.0001, 'the contextual reaction must pause instead of restart or consume the observation timer');

  const preferredDisplayTarget = findHomeTrophyDisplayTarget(coordinator.snapshot().home, FURNITURE, lamp.instanceId);
  assert(preferredDisplayTarget?.furnitureInstanceId === lamp.instanceId && preferredDisplayTarget.slotIndex === 0, 'an eligible selected display instance must receive the next trophy in its first free slot');
  coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: lamp.instanceId, slotIndex: 0 });
  assert(coordinator.snapshot().home.trophyDisplays.length === 1, 'an unlocked Boss trophy should attach to a committed display furniture instance');
  const lampDetails = buildHomeFurnitureSelectionDetails(coordinator.snapshot().home, FURNITURE, lamp.instanceId, HOME_TROPHIES);
  assert(lampDetails?.description === '记录第一次成功撤离的暖色灯具。' && lampDetails.occupiedSlots === 1 && lampDetails.displaySlots === 1, 'selected furniture details must join the committed instance to its definition and exact display capacity');
  assert(lampDetails.slots[0]?.sourceLabel === 'Boss' && lampDetails.slots[0]?.sourceId === 'boss' && lampDetails.slots[0]?.unlockedDate === '1970-01-01', 'display details must expose the trophy source and a deterministic UTC unlock date');
  assert(lampDetails.slots[0]?.trophyName === '余烬看守核心' && lampDetails.secondaryText.includes('余烬看守核心'), 'known collectibles must use their player-facing content name instead of leaking an internal trophy ID');
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.trophy-displayed' && event.trophyId === 'warden-core'), 'a successful public display command must emit the exact trophy placement fact');
  coordinator.dispatch({ type: 'home.trophy-remove', furnitureInstanceId: lamp.instanceId, slotIndex: 0 });
  assert(coordinator.snapshot().home.trophyRecords.length === 1 && coordinator.snapshot().home.trophyDisplays.length === 0, 'taking a trophy down through the public command must preserve its permanent collection record');
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.trophy-removed' && event.trophyId === 'warden-core' && event.furnitureInstanceId === lamp.instanceId && event.slotIndex === 0), 'successful removal must emit the exact trophy, committed furniture instance and slot');
  const removedReload = new GameCoordinator(adapter);
  removedReload.dispatch({ type: 'screen.open', screen: 'home' });
  assert(removedReload.snapshot().home.trophyRecords.length === 1 && removedReload.snapshot().home.trophyDisplays.length === 0, 'taking a display down must persist across a full coordinator reload without deleting the unlock');
  coordinator.dispatch({ type: 'home.trophy-remove', furnitureInstanceId: lamp.instanceId, slotIndex: 0 });
  assert(coordinator.consumeEvents().length === 0 && coordinator.snapshot().home.trophyDisplays.length === 0, 'removing an empty slot must be a no-op with no false success event');
  coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: lamp.instanceId, slotIndex: 0 });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.edit-begin' });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.pet-use', pointId: starMapInteraction.pointId });
  assert(!coordinator.consumeEvents().some((event) => event.type === 'home.pet-directed'), 'editing mode must reject pet-use commands so draft furniture never drives live behavior');
  coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 8, y: 1, anchorId: null });
  coordinator.dispatch({ type: 'home.edit-cancel' });
  assert(coordinator.snapshot().home.draftPlacements.find((item) => item.instanceId === bench.instanceId)?.x === 1, 'cancel through the public command boundary should restore the committed position');

  const restored = new GameCoordinator(adapter);
  restored.dispatch({ type: 'screen.open', screen: 'home' });
  assert(restored.snapshot().home.rooms[0].placements.length === 3, 'committed H1 layout should survive save and reload');
  assert(restored.snapshot().home.interactions.filter((interaction) => interaction.available).length === 3, 'all three committed pet interactions should survive save and reload');
  const restoredStarPoint = restored.snapshot().home.activityPoints.find((point) => point.furnitureInstanceId === starMap.instanceId);
  assert(restoredStarPoint?.id === movedStarPoint.id && restoredStarPoint.x === movedStarPoint.x && restoredStarPoint.y === movedStarPoint.y, 'the committed instance-relative interaction point must survive save and reload exactly');
  assert(restored.snapshot().home.pet.reactionCount === 0 && restored.snapshot().home.pet.reactionText === null, 'short reaction dialogue must remain runtime-only instead of leaking into ProfileSave');
  assert(restored.snapshot().home.trophyRecords.length === 1 && restored.snapshot().home.trophyDisplays.length === 1, 'trophy unlock and display reference should survive save and reload');
  restored.dispatch({ type: 'home.edit-begin' });
  restored.dispatch({ type: 'home.furniture-withdraw', instanceId: lamp.instanceId });
  restored.dispatch({ type: 'home.edit-commit' });
  assert(restored.snapshot().home.trophyRecords.length === 1 && restored.snapshot().home.trophyDisplays.length === 0, 'withdrawing display furniture should detach its display reference without deleting the trophy unlock');
}

{
  const relayPet: HomeRuntimeSnapshot['pet'] = {
    petId: 'cat-scout', state: 'idle', pointId: 'habitat-center', targetPointId: null, destinationPointId: null,
    intent: 'autonomous', socialPartnerPetId: null, socialPhase: null,
    favoriteFurnitureIds: ['archive-frame', 'star-map-table', 'signal-lantern'],
    facing: 'right', stateRemaining: 1, reactionCooldown: 0, reactionCount: 0, reactionContext: 'idle', reactionText: null, returnText: null, socialText: null, activityText: null,
    transitions: 0, stateProgress: 0, stateElapsed: 0,
  };
  const relaySnapshot: HomeRuntimeSnapshot = {
    mode: 'browse',
    activeRoomId: 'tailwake-habitat',
    furnitureInstances: [{ instanceId: 'relay-console-test', furnitureId: 'relay-console', assignedRoomId: 'tailwake-habitat' }],
    rooms: [{ roomId: 'tailwake-habitat', placements: [floorPlacement('relay-console-test', 'relay-console', 2, 2)] }],
    activeLayoutId: 'habitat-life',
    activeRoomStyleId: 'tailwake-standard',
    layoutSlots: [{
      layoutId: 'habitat-life',
      name: '生活布局',
      description: '测试布局',
      roomId: 'tailwake-habitat',
      placements: [floorPlacement('relay-console-test', 'relay-console', 2, 2)],
    }],
    trophyRecords: [
      { id: 'relay-signal', sourceType: 'expedition', sourceId: 'crashed-relay', unlockedAt: Date.UTC(2026, 7, 24), visualVariant: 'signal' },
      { id: 'relay-badge', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: Date.UTC(2026, 7, 25), visualVariant: 'badge' },
    ],
    trophyDisplays: [{ furnitureInstanceId: 'relay-console-test', slotIndex: 0, trophyId: 'relay-signal' }],
    draftPlacements: [floorPlacement('relay-console-test', 'relay-console', 2, 2)],
    editFeedback: null,
    editHistory: { canUndo: false, depth: 0, canRedo: false, redoDepth: 0, dirty: false },
    placementPreview: null,
    workshop: { trackedFurnitureId: null, recipes: [] },
    roomStyles: [{ id: 'tailwake-standard', name: '尾迹原生舱装', description: '测试舱装', unlockHint: '默认拥有', unlocked: true }],
    atmosphere: { tier: 'lived-in', name: '初有生活', summary: '测试氛围', warmth: 1, comfort: 1, memory: 0, activity: 1 },
    activityPoints: [],
    interactions: [],
    focusedPetId: relayPet.petId,
    pets: [relayPet],
    pet: relayPet,
  };
  const target = findHomeTrophyDisplayTarget(relaySnapshot, FURNITURE, 'relay-console-test');
  assert(target?.furnitureInstanceId === 'relay-console-test' && target.slotIndex === 1, 'a two-slot display must use its remaining second slot instead of treating the whole furniture instance as occupied');
  const details = buildHomeFurnitureSelectionDetails(relaySnapshot, FURNITURE, 'relay-console-test');
  assert(details?.slots.length === 2 && details.occupiedSlots === 1 && details.slots[1]?.trophyId === null, 'selection details must preserve occupied and empty slots independently on multi-slot furniture');
  assert(details.secondaryText.includes('槽1 relay-signal') && details.secondaryText.includes('槽2 空'), 'the browse summary must make each occupied and empty display slot visible instead of showing only the first trophy');
  assert(formatHomeTrophyDate(Number.NaN) === '时间未知', 'invalid trophy timestamps must degrade to a stable user-facing value');
}

{
  const trophies = new TrophyCollection();
  assert(!trophies.display('warden-core', 'memorial-lamp-1', 0, 1), 'an unearned trophy cannot be attached to a display');
  assert(trophies.unlock({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 42, visualVariant: 'warm-core' }), 'Boss victory should unlock one durable trophy record');
  assert(!trophies.unlock({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 43, visualVariant: 'duplicate' }), 'the same trophy record cannot unlock twice');
  assert(trophies.display('warden-core', 'memorial-lamp-1', 0, 1), 'an unlocked trophy should attach to a legal display slot');
  assert(!trophies.display('warden-core', 'relay-console-1', 0, 2), 'one trophy cannot appear in two display slots simultaneously');
  assert(trophies.unlock({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 43, visualVariant: 'return-badge' }), 'rotation requires a second permanent trophy record');
  assert(!trophies.display('return-beacon', 'memorial-lamp-1', 0, 1), 'ordinary display must reject an occupied slot instead of silently replacing its collectible');
  assert(trophies.replaceDisplay('return-beacon', 'memorial-lamp-1', 0, 1) === 'warden-core', 'explicit replacement must return the exact collectible rotated out of the slot');
  assert(trophies.replaceDisplay('warden-core', 'memorial-lamp-1', 0, 1) === 'return-beacon', 'the rotated-out record must remain owned and available for a later swap back');
  assert(trophies.replaceDisplay('warden-core', 'memorial-lamp-1', 0, 1) === null, 'a collectible already displayed in the target slot cannot replace itself');
  assert(trophies.removeDisplay('memorial-lamp-1', 0), 'display removal should detach only the layout reference');
  const snapshot = trophies.snapshot();
  assert(snapshot.records.length === 2 && snapshot.displays.length === 0, 'removing a display must preserve every permanent trophy unlock');
}

{
  const storage = new MemoryStorage();
  storage.setItem(LocalSaveAdapter.key, JSON.stringify({
    version: 4,
    profile: {
      cargoStored: 0,
      placedFurniture: [],
      unlockedPets: ['cat-scout', 'dog-warden'],
      home: { furnitureInstances: [], rooms: [], trophyRecords: [], trophyDisplays: [] },
    },
    settings: { audioEnabled: true },
  }));
  const coordinator = new GameCoordinator(new LocalSaveAdapter(storage));
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  assert(coordinator.snapshot().profile.homeResidentPetId === 'cat-scout' && coordinator.snapshot().home.pet.petId === 'cat-scout', 'legacy saves must safely choose the first unlocked pet as their H1 resident');
  coordinator.dispatch({ type: 'home.pet-select', petId: 'fox-scholar' });
  assert(coordinator.snapshot().home.pet.petId === 'cat-scout' && coordinator.consumeEvents().length === 0, 'the home resident command must reject locked pets without a false event');
  coordinator.dispatch({ type: 'home.pet-select', petId: 'dog-warden' });
  assert(coordinator.snapshot().profile.homeResidentPetId === 'dog-warden' && coordinator.snapshot().home.pet.petId === 'dog-warden', 'selecting an unlocked resident must update profile truth and the live home agent together');
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.pet-selected' && event.petId === 'dog-warden'), 'resident changes must emit the exact selected pet fact');
  coordinator.dispatch({ type: 'home.pet-react' });
  assert(coordinator.snapshot().home.pet.reactionText === '设备都检查好了！', 'the switched resident must use its own interaction dialogue immediately');
  const restored = new GameCoordinator(new LocalSaveAdapter(storage));
  restored.dispatch({ type: 'screen.open', screen: 'home' });
  assert(restored.snapshot().profile.homeResidentPetId === 'dog-warden' && restored.snapshot().home.pet.petId === 'dog-warden', 'the selected home resident must survive a full current-version save reload');
}

{
  const screenState = new HomeScreenState();
  screenState.setSelection('temporary-furniture');
  assert(screenState.resolveDisplaySlotSelection(2, 1) === 1, 'a multi-slot furniture selection must default to the requested first empty slot');
  assert(screenState.selectNextDisplaySlot(2) === 0, 'the explicit display-slot selector must wrap from slot 2 back to slot 1');
  screenState.setDisplaySlotSelection('temporary-furniture', 1);
  assert(screenState.resolveDisplaySlotSelection(2) === 1, 'an explicit display-slot choice must remain stable while the same furniture stays selected');
  screenState.setSelection('other-furniture');
  assert(screenState.selectedDisplaySlotIndex === null, 'selecting another furniture instance must not leak the previous instance slot choice');
  screenState.setDisplaySlotSelection('temporary-furniture', 1);
  screenState.openEditAt(['other-furniture', 'temporary-furniture'], 'temporary-furniture', 1);
  assert(screenState.selectedDisplaySlotIndex === null, 'opening an edit journey at a furniture instance must clear browse-only slot selection');
  screenState.resetEditInventory();
  screenState.setTrophySelection('warden-core');
  screenState.openRoomStyles();
  assert(screenState.panelMode === 'styles' && screenState.selectedInstanceId === null && screenState.selectedTrophyId === null, 'opening the room style book must isolate its cards from stale furniture and trophy selection');
  screenState.closeRoomStyles();
  assert(String(screenState.panelMode) === 'life', 'closing the room style book must return to the normal life panel');
  assert(screenState.resolveTrophySelection(['return-beacon', 'companion-medal', 'warden-core']) === 'return-beacon', 'the first available collectible must become the stable default selection');
  assert(screenState.selectNextTrophy(['return-beacon', 'companion-medal', 'warden-core']) === 'companion-medal', 'the collection selector must advance in authoritative record order');
  assert(screenState.selectNextTrophy(['return-beacon', 'companion-medal', 'warden-core']) === 'warden-core' && screenState.selectNextTrophy(['return-beacon', 'companion-medal', 'warden-core']) === 'return-beacon', 'collection selection must wrap without inventing another item');
  screenState.setTrophySelection('warden-core');
  assert(screenState.resolveTrophySelection(['companion-medal']) === 'companion-medal', 'displaying or otherwise removing the selected collectible must fall forward to the next available record');
  screenState.clearTrophySelection();
  assert(screenState.resolveTrophySelection([]) === null, 'an empty pending collection must clear stale UI selection');
  const inventoryIds = ['crew-bench-1', 'star-map-table-2', 'memorial-lamp-3', 'relay-console-4', 'salvage-cabinet-5', 'reactor-vase-6', 'archive-frame-7', 'signal-lantern-8', 'orbit-yarn-9'];
  assert(screenState.resolveEditInventoryPage(inventoryIds).instanceIds.join(',') === inventoryIds.slice(0, 4).join(','), 'the edit inventory must begin with the first four stable furniture instances');
  screenState.nextEditInventoryPage(3);
  assert(screenState.resolveEditInventoryPage(inventoryIds).instanceIds.join(',') === inventoryIds.slice(4, 8).join(','), 'the edit inventory next-page action must expose the middle four instances');
  screenState.nextEditInventoryPage(3);
  assert(screenState.resolveEditInventoryPage(inventoryIds).instanceIds[0] === 'orbit-yarn-9', 'a ninth crafted toy must remain reachable on the final edit-inventory page');
  screenState.nextEditInventoryPage(3);
  assert(screenState.resolveEditInventoryPage(inventoryIds).page === 0, 'edit inventory paging must wrap without losing or duplicating instance identities');
}

{
  const boss = resolveHomeTrophyVisual({ sourceType: 'boss', visualVariant: 'warm-core' });
  const achievement = resolveHomeTrophyVisual({ sourceType: 'achievement', visualVariant: 'badge' });
  const expedition = resolveHomeTrophyVisual({ sourceType: 'expedition', visualVariant: 'signal' });
  const research = resolveHomeTrophyVisual({ sourceType: 'research', visualVariant: '' });
  assert(boss.shape === 'core' && achievement.shape === 'star' && expedition.shape === 'signal' && research.shape === 'crystal', 'each trophy source must resolve to a distinguishable procedural room silhouette');
  assert(new Set([boss.identity, achievement.identity, expedition.identity, research.identity]).size === 4, 'trophy visual identities must retain source and variant for stable debugging');
  assert(resolveHomeTrophyVisual({ sourceType: 'research', visualVariant: 'boss-core-replica' }).shape === 'core', 'an explicit visual variant must override the source fallback silhouette');
  assert(resolveHomeTrophyVisual(null).shape === 'empty', 'a slot with no valid trophy record must render as empty instead of fabricating a collectible');
}

{
  const storage = new MemoryStorage();
  storage.setItem(LocalSaveAdapter.key, JSON.stringify({
    version: 4,
    profile: {
      cargoStored: 4,
      placedFurniture: [],
      ownedFurniture: [],
      cargoInventory: [{ id: 'blueprint-chip', quantity: 2 }, { id: 'circuit-core', quantity: 2 }],
      home: { furnitureInstances: [], rooms: [], trophyRecords: [], trophyDisplays: [] },
    },
    settings: { audioEnabled: true },
  }));
  const adapter = new LocalSaveAdapter(storage);
  const coordinator = new GameCoordinator(adapter);
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const recipe = coordinator.snapshot().home.workshop.recipes.find((item) => item.furnitureId === 'relay-console');
  assert(recipe?.craftable && recipe.ownedCount === 0, 'a recipe with all stored materials should be exposed as craftable through the home snapshot');
  coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'relay-console' });
  coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'relay-console' });
  coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'relay-console' });
  const crafted = coordinator.snapshot().home.furnitureInstances.filter((item) => item.furnitureId === 'relay-console');
  assert(crafted.length === 2 && new Set(crafted.map((item) => item.instanceId)).size === 2, 'repeat crafting should create separate durable furniture instances');
  assert(coordinator.snapshot().profile.cargoStored === 0 && !coordinator.snapshot().profile.cargoInventory?.some((item) => item.id === 'blueprint-chip' || item.id === 'circuit-core'), 'successful crafting should consume exact material quantities and remove empty stacks');
  assert(coordinator.consumeEvents().filter((event) => event.type === 'home.furniture-crafted').length === 2, 'only successful atomic crafting transactions should emit furniture-crafted events');
  const restored = new GameCoordinator(adapter);
  restored.dispatch({ type: 'screen.open', screen: 'home' });
  assert(restored.snapshot().home.workshop.recipes.find((item) => item.furnitureId === 'relay-console')?.ownedCount === 2, 'crafted furniture instances should survive save and reload');
}

{
  const accessible = new Set(['habitat-entrance', 'habitat-center', 'habitat-window']);
  const first = new PetHomeAgent('cat-scout', TAILWAKE_HABITAT, 0x1234);
  const second = new PetHomeAgent('cat-scout', TAILWAKE_HABITAT, 0x1234);
  const observedStates = new Set<string>();
  for (let step = 0; step < 160; step++) {
    first.update(0.25, accessible);
    second.update(0.25, accessible);
    observedStates.add(first.snapshot().state);
  }
  assert(JSON.stringify(first.snapshot()) === JSON.stringify(second.snapshot()), 'the same home behavior seed and accessible points must produce the same state summary');
  assert(observedStates.has('idle') && observedStates.has('walk') && observedStates.has('observe'), 'a reachable room graph should produce idle, walk and observe behavior');

  const benchPointId = homeFurniturePointId('bench-fixture');
  const interactionRoom = buildHomeActivityGraph(TAILWAKE_HABITAT, [floorPlacement('bench-fixture', 'crew-bench', 1, 1)], FURNITURE).room;
  const withBench = new Set(interactionRoom.activityPoints.map((point) => point.id));
  const pet = new PetHomeAgent('cat-scout', interactionRoom, 0x7777);
  assert(pet.snapshot().stateElapsed === 0, 'a newly entered home state must expose zero state-local animation time');
  assert(pet.requestUse(benchPointId, withBench), 'an accessible interactive furniture point should accept a use request');
  assert(pet.snapshot().targetPointId === 'habitat-center' && pet.snapshot().destinationPointId === benchPointId, 'directed furniture use must begin with the first connected waypoint');
  assert(!pet.react() && !pet.requestUse('habitat-window', withBench), 'walking pets must reject click reactions and replacement directions instead of snapping to an endpoint');
  pet.update(1.25, withBench);
  assert(pet.snapshot().pointId === 'habitat-center' && pet.snapshot().targetPointId === benchPointId, 'first route segment must complete at the center before the bench segment starts');
  pet.update(0.75, withBench);
  assert(pet.snapshot().state === 'sleep', 'arriving at the bench point should enter the shared sleep state');
  assert(pet.react(), 'the first pet click should interrupt the current state with one reaction');
  assert(pet.snapshot().reactionCount === 1 && pet.snapshot().stateElapsed === 0, 'an accepted click should advance the reaction sequence once and restart the reaction clip at frame zero');
  assert(!pet.react(), 'repeated clicks during the reaction cooldown must not stack animations');
  assert(pet.snapshot().reactionCount === 1, 'a rejected repeated click must not advance dialogue');
  pet.update(0.8, withBench);
  assert(!pet.react(), 'reaction cooldown should remain active after the animation ends');
  pet.update(1.3, withBench);
  assert(pet.react(), 'pet interaction should become available again after cooldown');
  assert(pet.snapshot().reactionCount === 2, 'the next accepted click should advance to the next deterministic line');
  assert(findHomePetReaction('cat-scout', 1) !== findHomePetReaction('cat-scout', 2), 'successive accepted clicks should rotate through pet-specific lines');
  assert(findHomePetReaction('cat-scout', 4) === findHomePetReaction('cat-scout', 1), 'dialogue rotation must wrap deterministically without persistent state');

  const unreachable = new PetHomeAgent('cat-scout', interactionRoom, 0x9999);
  assert(!unreachable.requestUse(benchPointId, accessible), 'an unreachable furniture interaction must be rejected');
  assert(unreachable.snapshot().state === 'idle' && unreachable.snapshot().targetPointId === null, 'an unreachable request must safely fall back to idle without a stuck target');
  const disconnected = new PetHomeAgent('cat-scout', interactionRoom, 0x9998);
  assert(!disconnected.requestUse(benchPointId, new Set(['habitat-entrance', benchPointId])), 'an accessible destination without a connected route must still be rejected');
  const invalidated = new PetHomeAgent('cat-scout', interactionRoom, 0x9997);
  assert(invalidated.requestUse(benchPointId, withBench), 'path invalidation fixture must begin with a valid route');
  invalidated.update(0.1, accessible);
  assert(invalidated.snapshot().state === 'idle' && invalidated.snapshot().targetPointId === null && invalidated.snapshot().destinationPointId === null, 'removing a queued furniture point must clear the complete route without leaving a stuck destination');
  const withdrawn = new PetHomeAgent('cat-scout', interactionRoom, 0x9996);
  assert(withdrawn.requestUse(benchPointId, withBench), 'withdrawal fixture must begin with a valid furniture route');
  withdrawn.setRoom(TAILWAKE_HABITAT);
  assert(withdrawn.snapshot().state === 'idle' && withdrawn.snapshot().targetPointId === null && withdrawn.snapshot().destinationPointId === null, 'rebuilding the room after furniture withdrawal must invalidate the route safely');
}

{
  const requiredStates = new Set(['idle', 'walk', 'sleep', 'observe', 'play', 'listen', 'react']);
  assert(HOME_PET_ANIMATIONS.length === 3 && new Set(HOME_PET_ANIMATIONS.map((set) => set.petId)).size === 3, 'the three A1 pets must each own one home animation resource contract');
  assert(HOME_PET_ANIMATIONS.every((set) => set.source === 'procedural-placeholder'
    && set.frameWidth === 96
    && set.frameHeight === 96
    && set.anchorX >= 0 && set.anchorX <= 1
    && set.anchorY >= 0 && set.anchorY <= 1
    && set.clips.length === requiredStates.size
    && set.clips.every((clip) => requiredStates.has(clip.state) && clip.frameCount > 0 && clip.framesPerSecond > 0)), 'every A1 animation set must declare valid frame geometry, anchors, five base clips and the play/listen furniture-specific clips');
  assert(new Set(HOME_PET_ANIMATIONS.map((set) => set.atlasKey)).size === HOME_PET_ANIMATIONS.length, 'each pet animation contract must reserve a unique atlas key');

  const catAnimation = findHomePetAnimation('cat-scout');
  const catFrameKeys = listHomePetSpriteFrameKeys(catAnimation);
  assert(catFrameKeys.length === 120 && new Set(catFrameKeys).size === 120 && catFrameKeys.every((key) => key.startsWith(`${catAnimation.atlasKey}/`)), 'the cat atlas manifest must enumerate all 120 unique required frames under one resource key before runtime may switch renderers');
  assert(catFrameKeys.includes(`${catAnimation.atlasKey}/sleep/neutral/frame-05`) && catFrameKeys.includes(`${catAnimation.atlasKey}/walk/side/frame-07`), 'the atlas manifest must include directionless sleep and the final mirrored-side walk frame');
  const walkRight = resolveHomePetAnimation(catAnimation, 'walk', 'right', 0.25, 0.25);
  const walkLeft = resolveHomePetAnimation(catAnimation, 'walk', 'left', 0.25, 0.25);
  assert(walkRight.resolvedState === 'walk' && walkRight.frameIndex === 2 && walkRight.spriteFrameKey.includes('/atlas/walk/side/frame-02'), 'walking animation must advance from state-local elapsed time using the declared FPS and stable atlas/frame key');
  assert(!walkRight.flipX && walkLeft.flipX && walkLeft.spriteFrameKey === walkRight.spriteFrameKey, 'left movement must mirror the shared side row instead of requiring a duplicate atlas row');
  const walkRestarted = resolveHomePetAnimation(catAnimation, 'walk', 'right', 0, 0);
  assert(walkRestarted.frameIndex === 0, 'entering a new state must start its loop at frame zero instead of inheriting page uptime');

  const sleep = resolveHomePetAnimation(catAnimation, 'sleep', 'up', 0.5, 0.5);
  assert(sleep.direction === 'neutral' && sleep.eyesClosed && sleep.scaleX > sleep.scaleY && sleep.spriteFrameKey.includes('/sleep/neutral/'), 'sleep must use a directionless, closed-eye flattened pose and matching atlas row');
  const observeUp = resolveHomePetAnimation(catAnimation, 'observe', 'up', 0.5, 0.5);
  assert(observeUp.direction === 'up' && observeUp.spriteFrameKey.includes('/observe/up/'), 'directional observation must select its explicit up row');
  const playSide = resolveHomePetAnimation(catAnimation, 'play', 'right', 0.5, 0.5);
  assert(playSide.resolvedState === 'play' && playSide.spriteFrameKey.includes('/play/side/') && playSide.offsetY > 0 && Math.abs(playSide.lean) > 0, 'play must own a directional clip and a visibly distinct bouncing procedural pose');
  const listenSide = resolveHomePetAnimation(catAnimation, 'listen', 'left', 0.5, 0.5);
  assert(listenSide.resolvedState === 'listen' && listenSide.flipX && listenSide.spriteFrameKey.includes('/listen/side/') && Math.abs(listenSide.lean) > 0, 'listen must own a mirrored directional clip and a visibly distinct attentive procedural pose');

  const reactMiddle = resolveHomePetAnimation(catAnimation, 'react', 'down', 0.5, 99);
  const reactEnd = resolveHomePetAnimation(catAnimation, 'react', 'down', 1, 0);
  assert(reactMiddle.frameIndex === 3 && reactMiddle.pulse > 0.9 && reactEnd.frameIndex === reactEnd.frameCount - 1, 'one-shot reaction animation must follow state progress and hold its final frame regardless of elapsed page time');

  const missingSleep = resolveHomePetAnimation({ ...catAnimation, clips: catAnimation.clips.filter((clip) => clip.state === 'idle') }, 'sleep', 'right', 0.5, 0.5);
  assert(missingSleep.requestedState === 'sleep' && missingSleep.resolvedState === 'idle' && missingSleep.spriteFrameKey.includes('/idle/'), 'a missing formal clip must fall back to idle explicitly instead of freezing the pet');
  const missingPlay = resolveHomePetAnimation({ ...catAnimation, clips: catAnimation.clips.filter((clip) => clip.state === 'idle' || clip.state === 'observe') }, 'play', 'right', 0.5, 0.5);
  assert(missingPlay.requestedState === 'play' && missingPlay.resolvedState === 'observe', 'a missing furniture-specific play clip must explicitly fall back to the supported observe pose instead of pretending the asset exists');
  const missingListen = resolveHomePetAnimation({ ...catAnimation, clips: catAnimation.clips.filter((clip) => clip.state === 'idle' || clip.state === 'observe') }, 'listen', 'right', 0.5, 0.5);
  assert(missingListen.requestedState === 'listen' && missingListen.resolvedState === 'observe', 'a missing furniture-specific listen clip must explicitly fall back to observe instead of pretending the asset exists');
  const futurePet = findHomePetAnimation('hamster-barrage');
  assert(futurePet.petId === 'hamster-barrage' && futurePet.atlasKey.endsWith('/hamster-barrage/atlas'), 'future playable pets must receive a safe procedural contract without impersonating an A1 pet atlas');
}

assert(FURNITURE.filter((item) => item.category === 'pet-interactive').length >= 2, 'H1 content must include at least two pet-interactive furniture definitions');
assert(FURNITURE_RECIPES.length === 6 && FURNITURE_RECIPES.every((recipe) => FURNITURE.some((item) => item.id === recipe.furnitureId) && recipe.costs.every((cost) => LOOT.some((item) => item.id === cost.cargoId) && cost.quantity > 0)), 'every non-starter H1/H2 recipe should reference real furniture and obtainable cargo');
assert(new Set(['cat-scout', 'dog-warden', 'rabbit-scavenger'].map((petId) => findHomePetReaction(petId as 'cat-scout' | 'dog-warden' | 'rabbit-scavenger', 1))).size === 3, 'all three A1 pets must have a distinct first home reaction');

{
  const viewport = { left: -430, bottom: -142, width: 650, height: 260 };
  for (const mode of ['side', 'top-down'] as const) {
    for (const cell of [{ x: 0, y: 0 }, { x: 5, y: 2 }, { x: 11, y: 5 }]) {
      const point = projectGridCell(TAILWAKE_HABITAT, viewport, mode, cell.x, cell.y);
      const restored = unprojectFloorCell(TAILWAKE_HABITAT, viewport, mode, point.x, point.y);
      assert(restored?.x === cell.x && restored.y === cell.y, `${mode} projection should round-trip floor cell ${cell.x},${cell.y}`);
    }
  }
  assert(unprojectFloorCell(TAILWAKE_HABITAT, viewport, 'top-down', viewport.left - 5, viewport.bottom - 5) === null, 'drag drops outside the room projection should be rejected');
  const anchor = TAILWAKE_HABITAT.wallAnchors[1];
  const anchorPoint = projectWallAnchor(TAILWAKE_HABITAT, viewport, 'top-down', anchor.id);
  assert(anchorPoint && nearestWallAnchor(TAILWAKE_HABITAT, viewport, 'top-down', anchorPoint.x, anchorPoint.y) === anchor.id, 'wall furniture drops should snap to the nearest declared anchor');
}

{
  const migrated = parseSave(JSON.stringify({
    version: 2,
    profile: {
      cargoStored: 0,
      placedFurniture: [],
      home: {
        furnitureInstances: [null],
        rooms: [null, { roomId: 'tailwake-habitat', placements: [null] }],
        trophyRecords: [null],
        trophyDisplays: [null],
      },
    },
    settings: { audioEnabled: true },
  }));
  const safeProfile = new ProfileState(migrated.profile);
  assert(safeProfile.snapshot().home.rooms[0].placements.length === 0, 'malformed H1 arrays should migrate to an empty safe layout instead of crashing profile load');
}

console.log('Cocos H1 home core test passed: transactional layout, direct scene hits, routed interactions, state-local pet animation and runtime dialogue.');
