import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { HOME_RETURN_GREETINGS, findHomeReturnGreeting } from '../assets/scripts/content/content-registry';
import type { RunResult } from '../assets/scripts/core/contracts/events';
import type { PetId } from '../assets/scripts/core/contracts/ids';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const pets: readonly PetId[] = ['cat-scout', 'dog-warden', 'rabbit-scavenger'];
const outcomes: readonly RunResult[] = ['victory', 'extracted', 'defeat'];

for (const petId of pets) {
  const lines = outcomes.map((outcome) => HOME_RETURN_GREETINGS[petId]?.[outcome]);
  assert(lines.every((line) => typeof line === 'string' && line.length > 0), `${petId} must own a greeting for every terminal run outcome`);
  assert(new Set(lines).size === outcomes.length, `${petId} must distinguish victory, extraction and defeat in its return dialogue`);
  for (const outcome of outcomes) {
    assert(findHomeReturnGreeting(petId, outcome) === HOME_RETURN_GREETINGS[petId]?.[outcome], `${petId} ${outcome} must resolve through the authored content registry`);
  }
}

for (const [index, outcome] of outcomes.entries()) {
  const profile = new ProfileState();
  const petId = pets[index];
  assert(profile.setHomeResidentPet(petId) || profile.homeResidentPetId === petId, `${petId} must be available as the greeting fixture resident`);
  const session = new RunSession(undefined, profile);
  session.runState.screen = 'result';
  session.runState.outcome = outcome;
  const coordinator = new GameCoordinator(new LocalSaveAdapter(), session);

  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const home = coordinator.snapshot().home;
  const speaker = home.pets.find((pet) => pet.returnText !== null);
  assert(home.focusedPetId === petId && speaker?.petId === petId, `${outcome} return must greet through the current resident instead of an unrelated pet`);
  assert(speaker.returnText === findHomeReturnGreeting(petId, outcome), `${outcome} result-to-home navigation must expose the exact authored greeting`);
  assert(home.pets.filter((pet) => pet.returnText !== null).length === 1, 'only one focused resident may own the return greeting bubble');

  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 3.61 });
  assert(coordinator.snapshot().home.pets.every((pet) => pet.returnText === null), 'the session-only return greeting must expire after its short presentation window');
}

const directHome = new GameCoordinator();
directHome.dispatch({ type: 'screen.open', screen: 'home' });
assert(directHome.snapshot().home.pets.every((pet) => pet.returnText === null), 'opening home from the title must not fabricate a completed expedition greeting');

const rerouteSession = new RunSession();
rerouteSession.runState.screen = 'result';
rerouteSession.runState.outcome = 'victory';
const rerouted = new GameCoordinator(new LocalSaveAdapter(), rerouteSession);
rerouted.dispatch({ type: 'screen.open', screen: 'pet-select' });
rerouted.dispatch({ type: 'screen.open', screen: 'home' });
assert(rerouted.snapshot().home.pets.every((pet) => pet.returnText === null), 'choosing a new build from results must not defer the old greeting until a later home visit');

const homeCoordinator = new HomeCoordinator(new ProfileState(), 'cat-scout');
homeCoordinator.beginReturnGreeting('extracted');
assert(homeCoordinator.snapshot().pet.returnText !== null, 'the home application boundary must expose a requested return greeting');
assert(homeCoordinator.dispatch({ type: 'home.pet-react', petId: 'cat-scout' }).changed, 'the focused pet must accept a direct touch during a return greeting');
const afterTouch = homeCoordinator.snapshot().pet;
assert(afterTouch.returnText === null && afterTouch.reactionText !== null, 'direct pet interaction must permanently replace rather than temporarily hide the old return greeting');

console.log('Cocos H2 return greeting test passed: nine authored lines, result-only routing, timed expiry and direct-interaction priority are deterministic.');
