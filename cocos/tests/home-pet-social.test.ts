import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import type { PetId } from '../assets/scripts/core/contracts/ids';
import type { HomePetRuntimeSnapshot, HomeRuntimeSnapshot } from '../assets/scripts/core/contracts/snapshots';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function tickUntilTogether(coordinator: HomeCoordinator, maximumTicks = 1200): { tick: number; home: HomeRuntimeSnapshot; pair: readonly [HomePetRuntimeSnapshot, HomePetRuntimeSnapshot] } {
  for (let tick = 1; tick <= maximumTicks; tick++) {
    coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.1 });
    const home = coordinator.snapshot();
    const together = home.pets.filter((pet) => pet.socialPhase === 'together');
    if (together.length === 2) return { tick, home, pair: [together[0], together[1]] };
  }
  throw new Error('deterministic home runtime did not produce a completed pet rendezvous');
}

function firstSocialSignature(): string {
  const profile = new ProfileState();
  const result = tickUntilTogether(new HomeCoordinator(profile, profile.homeResidentPetId));
  return JSON.stringify({
    tick: result.tick,
    pets: result.pair.map((pet) => pet.petId),
    points: result.pair.map((pet) => pet.pointId),
    lines: result.pair.map((pet) => pet.socialText),
  });
}

assert(firstSocialSignature() === firstSocialSignature(), 'the same profile and fixed tick stream must reproduce the first social pair, timing, rendezvous points and lines');

const profile = new ProfileState();
const coordinator = new HomeCoordinator(profile, profile.homeResidentPetId);
const bench = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'crew-bench');
assert(bench, 'the social priority fixture requires the starter crew bench');
assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed, 'the social fixture must enter the public layout transaction');
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null }).changed, 'the social fixture bench must be placed legally');
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'the social fixture bench must become a live interaction endpoint');

const meeting = tickUntilTogether(coordinator);
const [first, second] = meeting.pair;
assert(first.state === 'observe' && second.state === 'observe', 'social companionship must reuse the formal observe animation state instead of inventing an unsupported clip');
assert(first.pointId !== second.pointId && first.pointId.startsWith('habitat-social-') && second.pointId.startsWith('habitat-social-'), 'the pair must occupy two distinct dedicated rendezvous points');
assert(first.socialPartnerPetId === second.petId && second.socialPartnerPetId === first.petId, 'both agents must publish one mutual partner identity');
assert(Boolean(first.socialText) && Boolean(second.socialText) && first.socialText !== second.socialText, 'both residents must expose their own identity-specific social line only after meeting');
const firstPoint = meeting.home.activityPoints.find((point) => point.id === first.pointId);
const secondPoint = meeting.home.activityPoints.find((point) => point.id === second.pointId);
assert(firstPoint && secondPoint, 'both social points must be present in the authoritative room graph');
assert(firstPoint.x < secondPoint.x ? first.facing === 'right' && second.facing === 'left' : first.facing === 'left' && second.facing === 'right', 'the two residents must face one another after both arrive');

const participantIds = new Set<PetId>([first.petId, second.petId]);
const thirdBefore = meeting.home.pets.find((pet) => !participantIds.has(pet.petId));
assert(thirdBefore && thirdBefore.intent === 'autonomous' && thirdBefore.socialPartnerPetId === null && thirdBefore.socialText === null, 'the third resident must remain outside the pair');
const freeBench = meeting.home.interactions.find((interaction) => interaction.furnitureInstanceId === bench.instanceId && interaction.status === 'free');
assert(freeBench, 'the committed bench must remain free while the other two pets socialize');
assert(coordinator.dispatch({ type: 'home.pet-use', petId: first.petId, pointId: freeBench.pointId }).changed, 'a player furniture instruction must take priority over an active social pose');
const redirected = coordinator.snapshot();
const directedPet = redirected.pets.find((pet) => pet.petId === first.petId);
const formerPartner = redirected.pets.find((pet) => pet.petId === second.petId);
const thirdAfter = redirected.pets.find((pet) => pet.petId === thirdBefore.petId);
assert(directedPet?.intent === 'furniture' && directedPet.destinationPointId === freeBench.pointId, 'the directed participant must immediately own a real route to the furniture endpoint');
assert(formerPartner?.intent === 'autonomous' && formerPartner.socialPartnerPetId === null, 'redirecting one participant must release the former partner instead of leaving it waiting');
assert(redirected.pets.every((pet) => pet.socialText === null), 'both social bubbles must disappear as soon as the pair is interrupted');
assert(thirdAfter?.pointId === thirdBefore.pointId && thirdAfter.state === thirdBefore.state && thirdAfter.transitions === thirdBefore.transitions, 'cancelling the pair must not mutate the third resident');

let usedBench = false;
for (let tick = 0; tick < 120; tick++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.1 });
  const pet = coordinator.snapshot().pets.find((candidate) => candidate.petId === first.petId);
  if (pet?.pointId === freeBench.pointId && pet.state === 'sleep' && pet.intent === 'furniture') {
    usedBench = true;
    break;
  }
}
assert(usedBench, 'the player-directed furniture route must finish without being pre-empted by a new autonomous social invitation');

const nextMeeting = tickUntilTogether(coordinator, 1800);
const otherLayoutId = nextMeeting.home.activeLayoutId === 'habitat-life' ? 'habitat-gallery' : 'habitat-life';
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: otherLayoutId }).changed, 'the fixture must switch to the other committed layout');
const switched = coordinator.snapshot();
assert(switched.pets.every((pet) => pet.intent !== 'social' && pet.socialPartnerPetId === null && pet.socialPhase === null && pet.socialText === null), 'layout switching must atomically clear all transient social routes and dialogue');

console.log('Cocos H2 pet social test passed: deterministic rendezvous, mutual facing/dialogue, player priority, third-pet isolation and layout cleanup.');
