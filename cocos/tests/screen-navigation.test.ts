import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { canOpenMenuScreen, type MenuScreenTarget } from '../assets/scripts/core/run/ScreenNavigation';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import type { RunScreen } from '../assets/scripts/core/run/RunState';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const sources: readonly RunScreen[] = ['title', 'home', 'pet-select', 'loadout', 'combat', 'pause', 'settlement', 'route', 'result'];
const targets: readonly MenuScreenTarget[] = ['title', 'home', 'pet-select'];
const expected: Readonly<Record<RunScreen, readonly MenuScreenTarget[]>> = {
  title: ['title', 'home', 'pet-select'],
  home: ['title', 'home', 'pet-select'],
  'pet-select': ['pet-select'],
  loadout: ['pet-select'],
  combat: [],
  pause: [],
  settlement: [],
  route: [],
  result: ['home', 'pet-select'],
};

for (const source of sources) {
  for (const target of targets) {
    assert(
      canOpenMenuScreen(source, target) === expected[source].includes(target),
      `navigation graph mismatch: ${source} -> ${target}`,
    );
  }
}

function assertMenuJumpRejected(coordinator: GameCoordinator, label: string): void {
  const before = JSON.stringify(coordinator.snapshot());
  for (const target of targets) {
    coordinator.dispatch({ type: 'screen.open', screen: target });
    assert(JSON.stringify(coordinator.snapshot()) === before, `${label} must reject screen.open(${target}) without changing any state`);
    assert(coordinator.consumeEvents().length === 0, `${label} rejection must not emit events`);
  }
}

const active = new GameCoordinator(new LocalSaveAdapter(null));
active.dispatch({ type: 'screen.open', screen: 'pet-select' });
active.dispatch({ type: 'pet.select', petId: 'cat-scout' });
active.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
active.dispatch({ type: 'loadout.toggle', equipmentId: 'star-ring-blade' });
active.dispatch({ type: 'run.start' });
active.consumeEvents();
assert(active.snapshot().screen === 'combat' && active.snapshot().combat !== null, 'navigation fixture must start a live battle');
assertMenuJumpRejected(active, 'combat');

active.dispatch({ type: 'combat.pause' });
active.consumeEvents();
assert(active.snapshot().screen === 'pause', 'navigation fixture must enter the explicit pause page');
assertMenuJumpRejected(active, 'pause');

active.dispatch({ type: 'combat.resume' });
active.consumeEvents();
active.dispatch({ type: 'run.skip-stage' });
active.consumeEvents();
assert(active.snapshot().screen === 'settlement', 'navigation fixture must enter settlement after combat');
assertMenuJumpRejected(active, 'settlement');

const routeSession = new RunSession();
routeSession.screen = 'route';
assertMenuJumpRejected(new GameCoordinator(new LocalSaveAdapter(null), routeSession), 'route');

const fromResult = new RunSession();
fromResult.screen = 'result';
fromResult.runState.outcome = 'victory';
const resultCoordinator = new GameCoordinator(new LocalSaveAdapter(null), fromResult);
resultCoordinator.dispatch({ type: 'screen.open', screen: 'title' });
assert(resultCoordinator.snapshot().screen === 'result', 'result page must reject a generic title jump and preserve its terminal review');
resultCoordinator.dispatch({ type: 'screen.open', screen: 'home' });
assert(resultCoordinator.snapshot().screen === 'home', 'result page must retain its explicit home action');

console.log('Cocos screen navigation test passed: the explicit menu graph preserves preparation returns and rejects combat, pause, settlement and route bypasses atomically.');
