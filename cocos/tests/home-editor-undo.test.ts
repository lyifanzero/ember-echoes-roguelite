import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
const coordinator = new HomeCoordinator(profile, 'cat-scout');
const bench = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'crew-bench');
const starMap = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'star-map-table');
assert(bench && starMap, 'undo fixture requires the two real starter furniture instances');

assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed, 'undo fixture must open the public edit transaction');
assert(coordinator.snapshot().editHistory.depth === 0 && !coordinator.snapshot().editHistory.canUndo && coordinator.snapshot().editHistory.redoDepth === 0 && !coordinator.snapshot().editHistory.canRedo, 'a fresh draft must not inherit either history direction from an earlier session');
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null }).changed, 'first legal placement must mutate the draft');
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: starMap.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null }).changed, 'second legal placement must mutate the draft');
assert(coordinator.snapshot().editHistory.depth === 2, 'each accepted draft mutation must add exactly one undo checkpoint');
assert(!coordinator.dispatch({ type: 'home.furniture-move', instanceId: starMap.instanceId, x: 1, y: 1, anchorId: null }).changed, 'an overlapping move must remain rejected');
assert(coordinator.snapshot().editHistory.depth === 2, 'a rejected move must not consume an undo checkpoint');
coordinator.consumeEvents();
assert(!coordinator.dispatch({ type: 'home.furniture-move', instanceId: starMap.instanceId, x: 5, y: 1, anchorId: null }).changed, 'dropping a furniture instance onto its current cell must be a no-op');
assert(coordinator.snapshot().editHistory.depth === 2 && coordinator.consumeEvents().length === 0, 'a no-op drop must not create history or a false layout event');

assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'the first public undo must restore the draft before the star map was placed');
let home = coordinator.snapshot();
assert(home.draftPlacements.some((item) => item.instanceId === bench.instanceId) && !home.draftPlacements.some((item) => item.instanceId === starMap.instanceId), 'first undo must remove only the most recent successful placement');
assert(home.editHistory.depth === 1 && home.editHistory.redoDepth === 1 && home.editHistory.canRedo && home.editFeedback?.action === 'undo' && home.editFeedback.accepted, 'successful undo must expose both history directions and accepted feedback');
assert(coordinator.consumeEvents().some((event) => event.type === 'home.layout-changed' && event.action === 'undo'), 'successful undo must emit one public layout fact');
assert(!coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 1, y: 1, anchorId: null }).changed, 'a no-op while redo is available must remain a no-op');
assert(!coordinator.dispatch({ type: 'home.furniture-move', instanceId: starMap.instanceId, x: 1, y: 1, anchorId: null }).changed, 'an illegal mutation while redo is available must remain rejected');
assert(coordinator.dispatch({ type: 'home.furniture-preview', instanceId: starMap.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null, moving: false }).changed, 'a runtime preview may coexist with redo history');
assert(coordinator.snapshot().editHistory.redoDepth === 1 && coordinator.snapshot().placementPreview?.valid && coordinator.snapshot().editFeedback === null, 'preview must preserve redo history while replacing stale mutation feedback in the single dynamic status channel');
assert(coordinator.dispatch({ type: 'home.edit-redo' }).changed, 'public redo must restore the placement just removed by undo');
home = coordinator.snapshot();
assert(home.draftPlacements.some((item) => item.instanceId === starMap.instanceId) && home.editHistory.depth === 2 && home.editHistory.redoDepth === 0 && home.placementPreview === null, 'redo must restore the exact later draft, clear its preview and return its checkpoint to undo history');
assert(home.editFeedback?.action === 'redo' && home.editFeedback.accepted, 'successful redo must expose accepted feedback');
assert(coordinator.consumeEvents().some((event) => event.type === 'home.layout-changed' && event.action === 'redo'), 'successful redo must emit one public layout fact');
assert(!coordinator.dispatch({ type: 'home.edit-redo' }).changed && coordinator.snapshot().editFeedback?.reason === 'nothing-to-redo', 'redo at the latest boundary must be a factual no-op');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'undo after redo must return to the same earlier draft');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'the second undo must restore the empty opening draft');
home = coordinator.snapshot();
assert(home.draftPlacements.length === 0 && home.editHistory.depth === 0 && !home.editHistory.canUndo && home.editHistory.redoDepth === 2, 'repeated undo must stop exactly at the transaction opening snapshot while retaining the redo branch');
assert(!coordinator.dispatch({ type: 'home.edit-undo' }).changed && coordinator.snapshot().editFeedback?.reason === 'nothing-to-undo', 'undo at the opening boundary must be a factual no-op');

assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null }).changed, 'baseline bench must be placeable again after undo');
assert(coordinator.snapshot().editHistory.redoDepth === 0 && !coordinator.snapshot().editHistory.canRedo, 'a new successful mutation after undo must discard the abandoned redo branch');
assert(!coordinator.dispatch({ type: 'home.edit-redo' }).changed, 'discarded redo history must not be recoverable');
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: starMap.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null }).changed, 'baseline star map must be placeable again after undo');
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'baseline layout must commit through the existing save boundary');
assert(coordinator.snapshot().editHistory.depth === 0 && !coordinator.snapshot().editHistory.canUndo && coordinator.snapshot().editHistory.redoDepth === 0 && !coordinator.snapshot().editHistory.canRedo, 'commit must discard both draft histories instead of leaking them into browse mode');

assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 86_400_000, visualVariant: 'return-badge' }), 'undo display fixture requires one earned collectible');
assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'return-beacon', furnitureInstanceId: starMap.instanceId, slotIndex: 0 }).changed, 'the baseline display must use the public durable command');
assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed, 'move/rotate/withdraw fixture must open a new draft');
assert(coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 1, y: 3, anchorId: null }).changed, 'legal move must add one undo checkpoint');
assert(coordinator.dispatch({ type: 'home.furniture-rotate', instanceId: bench.instanceId }).changed, 'legal rotation must add a second undo checkpoint');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'undo after rotation must restore the moved unrotated state');
home = coordinator.snapshot();
let draftBench = home.draftPlacements.find((item) => item.instanceId === bench.instanceId);
assert(draftBench?.x === 1 && draftBench.y === 3 && draftBench.rotation === 0, 'rotation undo must preserve the prior move exactly');
assert(coordinator.dispatch({ type: 'home.edit-redo' }).changed, 'redo after rotation undo must restore the exact rotated state');
draftBench = coordinator.snapshot().draftPlacements.find((item) => item.instanceId === bench.instanceId);
assert(draftBench?.x === 1 && draftBench.y === 3 && draftBench.rotation === 90, 'rotation redo must restore coordinates and orientation together');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'undo must remain symmetric after redoing a rotation');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'undo after the restored rotation must restore the committed bench position');
draftBench = coordinator.snapshot().draftPlacements.find((item) => item.instanceId === bench.instanceId);
assert(draftBench?.x === 1 && draftBench.y === 1 && draftBench.rotation === 0, 'move undo must restore exact committed coordinates and rotation');

assert(coordinator.dispatch({ type: 'home.furniture-withdraw', instanceId: starMap.instanceId }).changed, 'withdraw must be an undoable draft operation');
assert(!coordinator.snapshot().draftPlacements.some((item) => item.instanceId === starMap.instanceId), 'withdraw must remove the display furniture from the draft only');
assert(coordinator.snapshot().trophyDisplays.some((display) => display.trophyId === 'return-beacon'), 'draft withdrawal must not prematurely remove a durable trophy display reference');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'undo must restore the withdrawn display furniture');
assert(coordinator.snapshot().draftPlacements.some((item) => item.instanceId === starMap.instanceId) && coordinator.snapshot().trophyDisplays.some((display) => display.trophyId === 'return-beacon'), 'withdraw undo must restore the draft instance without duplicating or removing its trophy reference');
assert(coordinator.dispatch({ type: 'home.edit-redo' }).changed, 'redo must withdraw the display furniture again without mutating the durable trophy reference');
assert(!coordinator.snapshot().draftPlacements.some((item) => item.instanceId === starMap.instanceId) && coordinator.snapshot().trophyDisplays.some((display) => display.trophyId === 'return-beacon'), 'withdraw redo must remain draft-only');
assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'a final undo must restore the display furniture for commit');
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'the restored draft must remain committable');

const reloaded = new HomeCoordinator(new ProfileState(profile.toSave()), 'cat-scout').snapshot();
assert(reloaded.rooms[0]?.placements.some((item) => item.instanceId === starMap.instanceId) && reloaded.trophyDisplays.some((display) => display.trophyId === 'return-beacon'), 'reload must preserve only the committed restored layout and durable display');
assert(reloaded.editHistory.depth === 0 && !reloaded.editHistory.canUndo && reloaded.editHistory.redoDepth === 0 && !reloaded.editHistory.canRedo, 'editor history in either direction must never enter ProfileSave');

assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed, 'cancel fixture must open another draft');
for (let index = 0; index < 70; index++) {
  const x = index % 2 === 0 ? 2 : 1;
  assert(coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x, y: 1, anchorId: null }).changed, 'bounded-history fixture requires each alternating move to change the draft');
}
assert(coordinator.snapshot().editHistory.depth === 64, 'long edit sessions must retain at most the latest 64 checkpoints');
for (let index = 0; index < 64; index++) assert(coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'bounded-history fixture must undo each retained checkpoint');
assert(coordinator.snapshot().editHistory.depth === 0 && coordinator.snapshot().editHistory.redoDepth === 64, 'redo history must use the same 64-checkpoint bound');
assert(coordinator.dispatch({ type: 'home.edit-cancel' }).changed, 'cancel must discard the entire long draft');
assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed && coordinator.snapshot().editHistory.depth === 0 && coordinator.snapshot().editHistory.redoDepth === 0, 'a new transaction after cancel must start with empty bidirectional history');
assert(!coordinator.dispatch({ type: 'home.edit-undo' }).changed, 'cancelled history must not be recoverable in a later transaction');
assert(!coordinator.dispatch({ type: 'home.edit-redo' }).changed, 'cancelled redo history must not be recoverable in a later transaction');

console.log('Cocos H2 editor history test passed: undo/redo symmetry, branch clearing, exact restoration, trophy isolation, 64-step bounds, commit, cancel and reload are factual.');
