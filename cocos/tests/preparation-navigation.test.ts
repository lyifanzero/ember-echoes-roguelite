import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const fromTitle = new GameCoordinator();
assert(fromTitle.snapshot().screen === 'title' && fromTitle.snapshot().preparationReturnScreen === 'title', 'a fresh session must default preparation cancellation to the title');
fromTitle.dispatch({ type: 'screen.open', screen: 'pet-select' });
assert(fromTitle.snapshot().screen === 'pet-select' && fromTitle.snapshot().preparationReturnScreen === 'title', 'opening preparation from title must freeze the title as its return target');
fromTitle.dispatch({ type: 'screen.back-preparation' });
assert(fromTitle.snapshot().screen === 'title', 'preparation cancellation from a title-origin flow must return to title');

const fromHome = new GameCoordinator();
fromHome.dispatch({ type: 'screen.open', screen: 'home' });
const committedBeforePreparation = JSON.stringify(fromHome.snapshot().home.rooms[0]?.placements ?? []);
const bench = fromHome.snapshot().home.furnitureInstances.find((instance) => instance.furnitureId === 'crew-bench');
assert(bench, 'the home-origin navigation fixture requires the starter crew bench');
fromHome.dispatch({ type: 'home.edit-begin' });
fromHome.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null });
assert(fromHome.snapshot().home.editHistory.dirty, 'the home-origin fixture must contain a real unsaved layout change before departure');
fromHome.dispatch({ type: 'screen.open', screen: 'pet-select' });
assert(fromHome.snapshot().preparationReturnScreen === 'home', 'opening the expedition terminal from home must preserve home as the cancellation target');
fromHome.dispatch({ type: 'pet.select', petId: 'dog-warden' });
assert(fromHome.snapshot().screen === 'loadout', 'selecting a pet must still enter the normal second preparation step');
fromHome.dispatch({ type: 'screen.open', screen: 'pet-select' });
assert(fromHome.snapshot().preparationReturnScreen === 'home', 'returning from loadout to pet selection must not overwrite the original home source');
fromHome.dispatch({ type: 'screen.back-preparation' });
assert(fromHome.snapshot().screen === 'home', 'cancelling the two-step preparation flow must restore the originating home screen');
assert(fromHome.snapshot().home.mode === 'browse' && JSON.stringify(fromHome.snapshot().home.rooms[0]?.placements ?? []) === committedBeforePreparation, 'returning from preparation must restore the committed home instead of resurrecting the abandoned edit draft');
assert(fromHome.snapshot().home.pets.every((pet) => pet.returnText === null), 'preparation cancellation must not masquerade as a completed-expedition return greeting');

const resultSession = new RunSession();
resultSession.runState.screen = 'result';
resultSession.runState.outcome = 'extracted';
const fromResult = new GameCoordinator(new LocalSaveAdapter(), resultSession);
const completedResultBuild = JSON.stringify(fromResult.snapshot().build);
fromResult.dispatch({ type: 'screen.open', screen: 'pet-select' });
assert(fromResult.snapshot().preparationReturnScreen === 'result', 'choosing to research a new build from results must preserve the result page as its return target');
fromResult.dispatch({ type: 'pet.select', petId: 'dog-warden' });
assert(fromResult.snapshot().screen === 'loadout' && fromResult.snapshot().build.selectedPet === 'dog-warden', 'the next-run loadout must immediately use the newly drafted pet');
fromResult.dispatch({ type: 'screen.open', screen: 'pet-select' });
fromResult.dispatch({ type: 'screen.back-preparation' });
assert(fromResult.snapshot().screen === 'result' && fromResult.snapshot().run.outcome === 'extracted', 'cancelling result-origin preparation must restore the same terminal result without changing its outcome');
assert(JSON.stringify(fromResult.snapshot().build) === completedResultBuild && fromResult.snapshot().build.selectedPet === 'cat-scout', 'the restored result must use its frozen completed-run build instead of the next-run pet draft');

const invalidBack = new GameCoordinator();
const beforeInvalidBack = JSON.stringify(invalidBack.snapshot());
invalidBack.dispatch({ type: 'screen.back-preparation' });
assert(JSON.stringify(invalidBack.snapshot()) === beforeInvalidBack, 'the preparation back command must be a no-op outside pet selection');

console.log('Cocos preparation navigation test passed: title, home and result origins survive loadout round-trips without stale greetings or out-of-scope back navigation.');
