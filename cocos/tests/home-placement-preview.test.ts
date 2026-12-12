import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { TAILWAKE_HABITAT } from '../assets/scripts/content/content-registry';
import { RoomModel, type RoomPlacement } from '../assets/scripts/core/home/RoomModel';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { formatHomeEditFeedback } from '../assets/scripts/presentation/home/HomeEditFeedback';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function placement(instanceId: string, furnitureId: RoomPlacement['furnitureId'], x: number, y: number): RoomPlacement {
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

const room = new RoomModel(TAILWAKE_HABITAT);
assert(room.beginEdit(), 'preview rule fixture must open one draft');
const benchPreview = room.previewPlace(placement('bench-preview', 'crew-bench', 1, 1));
assert(benchPreview.valid && benchPreview.reason === null, 'a legal floor preview must use the same accepted geometry as placement');
assert(room.snapshot().placements.length === 0 && room.snapshot().undoDepth === 0, 'previewing a legal placement must not mutate the draft or undo history');
assert(room.place(placement('bench-preview', 'crew-bench', 1, 1)).ok, 'fixture bench must become a real draft placement');
const overlap = room.previewPlace(placement('table-preview', 'star-map-table', 2, 1));
assert(!overlap.valid && overlap.reason === 'overlap', 'preview must report the same footprint collision before drop');
const outside = room.previewPlace(placement('table-preview', 'star-map-table', 11, 5));
assert(!outside.valid && outside.reason === 'out-of-bounds', 'preview must report the same room boundary failure before drop');
const wall = room.previewPlace({ ...placement('frame-preview', 'archive-frame', 0, 0), layer: 'wall', anchorId: 'wall-left' });
assert(wall.valid && wall.placement.x === 2 && wall.placement.y === 5, 'wall preview must normalize to the real declared anchor coordinates');
const missingAnchor = room.previewPlace({ ...placement('frame-preview', 'archive-frame', 0, 0), layer: 'wall', anchorId: null });
assert(!missingAnchor.valid && missingAnchor.reason === 'invalid-anchor', 'wall preview away from an anchor must be explicitly invalid');
const movePreview = room.previewMove('bench-preview', 6, 2);
assert(movePreview?.valid && movePreview.placement.x === 6 && movePreview.placement.y === 2, 'move preview must expose the legal candidate position');
assert(room.snapshot().placements.find((item) => item.instanceId === 'bench-preview')?.x === 1 && room.snapshot().undoDepth === 1, 'move preview must not alter the existing draft or create another checkpoint');

const profile = new ProfileState();
assert(profile.unlockFurniture('archive-frame'), 'public preview fixture requires one wall furniture instance');
const coordinator = new HomeCoordinator(profile, 'cat-scout');
const bench = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'crew-bench');
const table = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'star-map-table');
const frame = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'archive-frame');
assert(bench && table && frame, 'public preview fixture requires concrete floor and wall identities');
assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed, 'public preview fixture must enter edit mode');
assert(coordinator.snapshot().editFeedback && formatHomeEditFeedback(coordinator.snapshot().editFeedback!) === '布局操作已接受', 'edit entry must use the shared dynamic status formatter');
coordinator.consumeEvents();
const firstPreview = coordinator.dispatch({ type: 'home.furniture-preview', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null, moving: false });
let home = coordinator.snapshot();
assert(firstPreview.changed && !firstPreview.persist && home.placementPreview?.valid && home.placementPreview.placement.instanceId === bench.instanceId, 'public preview must publish one legal ghost without requesting persistence');
assert(home.editFeedback === null, 'starting a drag preview must clear stale edit feedback so only one dynamic status remains');
assert(home.draftPlacements.length === 0 && home.editHistory.depth === 0 && coordinator.consumeEvents().length === 0, 'preview must not mutate layout state, history or public events');
assert(!coordinator.dispatch({ type: 'home.furniture-preview', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null, moving: false }).changed, 'repeating the same pointer cell must not report another preview change');
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null }).changed, 'drop after a legal preview must still use the existing placement command');
assert(coordinator.snapshot().placementPreview === null && coordinator.snapshot().editHistory.depth === 1, 'actual drop must clear the ghost and create exactly one real undo checkpoint');

assert(coordinator.dispatch({ type: 'home.furniture-preview', instanceId: table.instanceId, x: 2, y: 1, layer: 'floor', anchorId: null, moving: false }).changed, 'moving to an overlapping preview cell must update the ghost');
home = coordinator.snapshot();
assert(home.placementPreview?.valid === false && home.placementPreview.reason === 'overlap' && home.draftPlacements.length === 1 && home.editHistory.depth === 1, 'invalid overlap preview must publish its reason without touching the accepted draft');
assert(coordinator.dispatch({ type: 'home.furniture-preview-clear' }).changed && coordinator.snapshot().placementPreview === null, 'drag cancellation must clear the runtime ghost');
assert(!coordinator.dispatch({ type: 'home.furniture-preview-clear' }).changed, 'clearing an absent preview must be an idempotent no-op');

assert(coordinator.dispatch({ type: 'home.furniture-preview', instanceId: frame.instanceId, x: 0, y: 0, layer: 'wall', anchorId: null, moving: false }).changed, 'wall movement away from an anchor must still publish invalid feedback');
assert(coordinator.snapshot().placementPreview?.reason === 'invalid-anchor', 'wall ghost must expose the exact missing-anchor reason');
assert(coordinator.dispatch({ type: 'home.furniture-preview', instanceId: frame.instanceId, x: 2, y: 5, layer: 'wall', anchorId: 'wall-left', moving: false }).changed, 'wall movement onto a declared anchor must update to a legal preview');
assert(coordinator.snapshot().placementPreview?.valid && coordinator.snapshot().placementPreview?.placement.anchorId === 'wall-left', 'legal wall preview must retain its concrete anchor identity');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed && coordinator.snapshot().placementPreview === null, 'undo must clear any active ghost before restoring the prior draft');
assert(coordinator.snapshot().draftPlacements.length === 0, 'undo after preview and one real placement must restore only the real opening draft');

const historyBeforeRejectedDrop = coordinator.snapshot().editHistory.depth;
assert(!coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: -1, y: -1, layer: 'floor', anchorId: null }).changed, 'dropping a floor item outside the placement surface must be rejected');
home = coordinator.snapshot();
assert(home.editFeedback?.accepted === false && home.editFeedback.reason === 'out-of-bounds', 'a rejected outside floor drop must publish visible boundary feedback');
assert(home.draftPlacements.length === 0 && home.editHistory.depth === historyBeforeRejectedDrop, 'a rejected outside floor drop must not mutate the draft or history');
assert(!coordinator.dispatch({ type: 'home.furniture-place', instanceId: frame.instanceId, x: 0, y: 0, layer: 'wall', anchorId: null }).changed, 'dropping a wall item outside every anchor must be rejected');
home = coordinator.snapshot();
assert(home.editFeedback?.accepted === false && home.editFeedback.reason === 'invalid-anchor', 'a rejected outside wall drop must publish visible anchor feedback');
assert(home.editFeedback && formatHomeEditFeedback(home.editFeedback) === '无法执行：请选择有效墙面锚点', 'the shared dynamic status formatter must expose the exact rejected wall-drop reason');
assert(home.draftPlacements.length === 0 && home.editHistory.depth === historyBeforeRejectedDrop, 'a rejected outside wall drop must not mutate the draft or history');

assert(coordinator.dispatch({ type: 'home.furniture-preview', instanceId: bench.instanceId, x: 3, y: 1, layer: 'floor', anchorId: null, moving: false }).changed, 'cancel fixture must create one runtime ghost');
assert(coordinator.snapshot().editFeedback === null && coordinator.snapshot().placementPreview?.valid, 'a new preview after rejection must replace, not overlap with, the previous final status');
assert(coordinator.dispatch({ type: 'home.edit-cancel' }).changed && coordinator.snapshot().placementPreview === null, 'cancel must clear preview together with the draft');
const reloaded = new HomeCoordinator(new ProfileState(profile.toSave()), 'cat-scout').snapshot();
assert(reloaded.placementPreview === null && reloaded.draftPlacements.length === reloaded.rooms[0]?.placements.length, 'preview must never enter ProfileSave or reappear after reload');

console.log('Cocos H2 placement preview test passed: shared validation, floor/wall ghosts, zero mutation, lifecycle cleanup and save isolation are factual.');
