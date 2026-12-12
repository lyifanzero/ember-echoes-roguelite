import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import { HomeScreenState } from '../assets/scripts/presentation/home/HomeScreenState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();
  public writes = 0;

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.writes += 1;
    this.values.set(key, value);
  }
}

const storage = new MemoryStorage();
const coordinator = new GameCoordinator(new LocalSaveAdapter(storage));
coordinator.dispatch({ type: 'screen.open', screen: 'home' });
const bench = coordinator.snapshot().home.furnitureInstances.find((item) => item.furnitureId === 'crew-bench');
const table = coordinator.snapshot().home.furnitureInstances.find((item) => item.furnitureId === 'star-map-table');
assert(bench && table, 'navigation fixture requires the two starter furniture instances');

coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null });
coordinator.dispatch({ type: 'home.edit-commit' });
coordinator.consumeEvents();
const committedSave = storage.getItem(LocalSaveAdapter.key);
const writesAfterCommit = storage.writes;
assert(committedSave && coordinator.snapshot().home.rooms[0]?.placements.find((item) => item.instanceId === bench.instanceId)?.x === 1, 'fixture must persist one committed bench before testing abandonment');

coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 4, y: 2, anchorId: null });
coordinator.dispatch({ type: 'home.furniture-preview', instanceId: table.instanceId, x: 7, y: 1, layer: 'floor', anchorId: null, moving: false });
let home = coordinator.snapshot().home;
assert(home.mode === 'edit' && home.editHistory.depth === 1 && home.placementPreview?.valid, 'dirty navigation fixture must contain one changed draft and one runtime preview');
assert(home.draftPlacements.find((item) => item.instanceId === bench.instanceId)?.x === 4, 'dirty navigation fixture must visibly differ from the committed layout');

coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
let snapshot = coordinator.snapshot();
home = snapshot.home;
assert(snapshot.screen === 'pet-select', 'leaving through the expedition terminal must still open pet selection immediately');
assert(home.mode === 'browse' && home.editHistory.depth === 0 && home.editHistory.redoDepth === 0 && home.placementPreview === null, 'leaving home must close the edit transaction, both history directions and runtime preview atomically');
assert(home.draftPlacements.find((item) => item.instanceId === bench.instanceId)?.x === 1 && home.rooms[0]?.placements.find((item) => item.instanceId === bench.instanceId)?.x === 1, 'leaving home must restore the last committed furniture coordinates');
assert(storage.writes === writesAfterCommit && storage.getItem(LocalSaveAdapter.key) === committedSave, 'abandoning a draft must not request persistence or rewrite the last committed save');
assert(coordinator.consumeEvents().some((event) => event.type === 'home.layout-changed' && event.action === 'cancel'), 'automatic abandonment must emit the same factual cancel event as the explicit editor action');

coordinator.dispatch({ type: 'screen.back-preparation' });
assert(coordinator.snapshot().home.mode === 'browse', 'returning home after expedition navigation must never resurrect the abandoned editor');
coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 5, y: 2, anchorId: null });
coordinator.dispatch({ type: 'home.edit-undo' });
assert(coordinator.snapshot().home.draftPlacements.find((item) => item.instanceId === bench.instanceId)?.x === 1 && coordinator.snapshot().home.editHistory.depth === 0, 'the top-level game router must forward editor undo instead of silently dropping the UI command');
coordinator.dispatch({ type: 'home.edit-redo' });
assert(coordinator.snapshot().home.draftPlacements.find((item) => item.instanceId === bench.instanceId)?.x === 5 && coordinator.snapshot().home.editHistory.redoDepth === 0, 'the top-level game router must also forward editor redo instead of silently dropping the UI command');
coordinator.dispatch({ type: 'home.edit-undo' });
coordinator.dispatch({ type: 'screen.open', screen: 'home' });
assert(coordinator.snapshot().home.mode === 'edit', 'opening the already active home screen is not an exit and must not discard the current transaction');
coordinator.dispatch({ type: 'home.edit-cancel' });
coordinator.consumeEvents();

coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'screen.open', screen: 'title' });
assert(coordinator.snapshot().screen === 'title' && coordinator.snapshot().home.mode === 'browse', 'main-menu and Escape-style title navigation must also close even an unchanged editor transaction');
assert(coordinator.consumeEvents().some((event) => event.type === 'home.layout-changed' && event.action === 'cancel'), 'unchanged transaction exit must still report the accepted lifecycle cancellation');

const screenState = new HomeScreenState();
screenState.viewMode = 'top-down';
screenState.panelMode = 'collection';
screenState.workshopPage = 2;
screenState.editInventoryPage = 3;
screenState.collectionPage = 4;
screenState.setSelection(bench.instanceId);
screenState.setTrophySelection('first-return-beacon');
screenState.resetForExit();
assert(String(screenState.panelMode) === 'life' && screenState.workshopPage === 0 && screenState.editInventoryPage === 0 && screenState.collectionPage === 0, 'leaving home must reset temporary subpanels and pagination');
assert(screenState.selectedInstanceId === null && screenState.selectedTrophyId === null, 'leaving home must clear temporary furniture and trophy selections');
assert(screenState.viewMode === 'top-down', 'leaving home may preserve the player view preference because it carries no draft or save state');

console.log('Cocos H2 edit navigation test passed: immediate exit, automatic cancellation, exact restore, save isolation, factual event and UI-state cleanup are deterministic.');
