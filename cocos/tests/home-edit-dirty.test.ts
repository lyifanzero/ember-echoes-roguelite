import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { TAILWAKE_HABITAT } from '../assets/scripts/content/content-registry';
import type { RoomPlacement } from '../assets/scripts/core/home/RoomModel';
import { RoomModel } from '../assets/scripts/core/home/RoomModel';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function benchPlacement(x: number, y: number): RoomPlacement {
  return {
    instanceId: 'dirty-bench',
    furnitureId: 'crew-bench',
    roomId: 'tailwake-habitat',
    layer: 'floor',
    x,
    y,
    rotation: 0,
    anchorId: null,
    displayItemId: null,
  };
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

const room = new RoomModel(TAILWAKE_HABITAT, [benchPlacement(1, 1)]);
assert(room.beginEdit() && !room.snapshot().dirty, 'opening a draft must not report a layout change before any mutation');
assert(room.move('dirty-bench', 4, 2).ok && room.snapshot().dirty && room.snapshot().undoDepth === 1, 'moving away from the committed position must mark the draft dirty');
assert(room.move('dirty-bench', 1, 1).ok && !room.snapshot().dirty && room.snapshot().undoDepth === 2, 'moving exactly back must clear dirty while preserving the two-step undo history');
assert(room.undo() && room.snapshot().dirty && room.snapshot().undoDepth === 1, 'undoing the return move must make the draft different again');
assert(room.redo() && !room.snapshot().dirty && room.snapshot().undoDepth === 2 && room.snapshot().redoDepth === 0, 'redoing the return move must restore the exact clean draft without conflating history with dirty state');
assert(room.undo() && room.snapshot().dirty && room.snapshot().redoDepth === 1, 'undo after redo must remain symmetric and dirty again');
assert(room.undo() && !room.snapshot().dirty && room.snapshot().undoDepth === 0, 'undoing to the transaction opening snapshot must restore a clean draft');

const storage = new MemoryStorage();
const coordinator = new GameCoordinator(new LocalSaveAdapter(storage));
coordinator.dispatch({ type: 'screen.open', screen: 'home' });
const bench = coordinator.snapshot().home.furnitureInstances.find((item) => item.furnitureId === 'crew-bench');
assert(bench, 'public dirty fixture requires the starter bench');
coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null });
coordinator.dispatch({ type: 'home.edit-commit' });
coordinator.consumeEvents();
const writesAfterBaseline = storage.writes;
const baselineSave = storage.getItem(LocalSaveAdapter.key);
assert(writesAfterBaseline === 1 && baselineSave, 'baseline committed layout must produce one durable save');

coordinator.dispatch({ type: 'home.edit-begin' });
assert(!coordinator.snapshot().home.editHistory.dirty && coordinator.snapshot().home.editHistory.depth === 0, 'a fresh public edit must expose clean state independently from history');
const cleanCommit = coordinator.snapshot().screen === 'home' && (() => {
  coordinator.dispatch({ type: 'home.edit-commit' });
  return coordinator.snapshot().home;
})();
assert(cleanCommit && cleanCommit.mode === 'browse' && storage.writes === writesAfterBaseline, 'finishing a clean edit must close the editor without rewriting an identical save');
assert(coordinator.consumeEvents().some((event) => event.type === 'home.layout-changed' && event.action === 'commit'), 'clean completion must remain an accepted editor lifecycle event');

coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 4, y: 2, anchorId: null });
coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 1, y: 1, anchorId: null });
let home = coordinator.snapshot().home;
assert(!home.editHistory.dirty && home.editHistory.depth === 2, 'net-zero public edits must retain undo history without claiming unsaved layout data');
coordinator.dispatch({ type: 'home.edit-commit' });
assert(storage.writes === writesAfterBaseline && storage.getItem(LocalSaveAdapter.key) === baselineSave, 'net-zero completion must not rewrite the save byte-for-byte');
coordinator.consumeEvents();

coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 4, y: 2, anchorId: null });
home = coordinator.snapshot().home;
assert(home.editHistory.dirty && home.editHistory.depth === 1, 'a real public layout difference must expose dirty state');
coordinator.dispatch({ type: 'home.edit-commit' });
assert(storage.writes === writesAfterBaseline + 1 && storage.getItem(LocalSaveAdapter.key) !== baselineSave, 'a real layout difference must still persist exactly once');
assert(coordinator.snapshot().home.rooms[0]?.placements.find((item) => item.instanceId === bench.instanceId)?.x === 4, 'dirty completion must retain the changed committed coordinate');

console.log('Cocos H2 edit dirty test passed: exact draft comparison, net-zero history, clean completion and one-write dirty persistence are factual.');
