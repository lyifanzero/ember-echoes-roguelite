import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, TAILWAKE_HABITAT } from '../assets/scripts/content/content-registry';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { buildHomeSceneHitRegions } from '../assets/scripts/core/home/HomeSceneInteraction';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
const coordinator = new HomeCoordinator(profile, profile.homeResidentPetId);
const initial = coordinator.snapshot();
assert(initial.pets.length === 3, 'a new habitat must run the three basic resident pets at the same time');
assert(new Set(initial.pets.map((pet) => pet.petId)).size === 3, 'each resident must have an independent runtime identity');
assert(new Set(initial.pets.map((pet) => pet.pointId)).size === 3, 'resident pets must enter through distinct spawn activity points');
assert(initial.focusedPetId === 'cat-scout' && initial.pet === initial.pets.find((pet) => pet.petId === 'cat-scout'), 'the legacy pet alias must resolve to the persisted focus pet');

coordinator.dispatch({ type: 'home.pet-react', petId: 'dog-warden' });
coordinator.dispatch({ type: 'home.pet-react', petId: 'rabbit-scavenger' });
const reacted = coordinator.snapshot();
assert(reacted.pets.find((pet) => pet.petId === 'dog-warden')?.reactionCount === 1, 'clicking the dog must advance only the dog reaction state');
assert(reacted.pets.find((pet) => pet.petId === 'rabbit-scavenger')?.reactionCount === 1, 'different pets must be able to react concurrently');
assert(reacted.pets.find((pet) => pet.petId === 'cat-scout')?.reactionCount === 0, 'targeted reactions must not leak into the focus pet');
const reactionEvents = coordinator.consumeEvents().filter((event) => event.type === 'home.pet-reacted');
assert(reactionEvents.length === 2 && reactionEvents.some((event) => event.petId === 'dog-warden') && reactionEvents.some((event) => event.petId === 'rabbit-scavenger'), 'multi-pet reactions must emit the exact two actor identities');

coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.8 });
const bench = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'crew-bench');
assert(bench, 'the starter habitat profile must contain one crew bench instance');
coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null });
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'the multi-pet test bench must commit through the public layout transaction');
const benchPoint = coordinator.snapshot().interactions.find((interaction) => interaction.furnitureInstanceId === bench.instanceId)?.pointId;
assert(benchPoint, 'committing an interactive bench must publish one runtime destination');

assert(coordinator.dispatch({ type: 'home.pet-use', petId: 'dog-warden', pointId: benchPoint }).changed, 'one explicit resident must be able to reserve a free furniture destination');
assert(!coordinator.dispatch({ type: 'home.pet-use', petId: 'cat-scout', pointId: benchPoint }).changed, 'a second resident must not steal an already reserved furniture destination');
const reserved = coordinator.snapshot();
assert(reserved.pets.find((pet) => pet.petId === 'dog-warden')?.destinationPointId === benchPoint, 'the furniture reservation must remain owned by the directed dog');
assert(reserved.pets.find((pet) => pet.petId === 'cat-scout')?.destinationPointId === null, 'a rejected reservation must leave the other pet route unchanged');

coordinator.dispatch({ type: 'home.pet-select', petId: 'dog-warden' });
const focused = coordinator.snapshot();
assert(focused.focusedPetId === 'dog-warden' && focused.pet.petId === 'dog-warden' && focused.pets.length === 3, 'changing focus must preserve the three live agents and retarget the compatibility alias');
assert(focused.pets.find((pet) => pet.petId === 'dog-warden')?.reactionCount === 1, 'changing focus must not recreate or erase the selected agent runtime state');

const reloadedProfile = new ProfileState(profile.toSave());
const reloaded = new HomeCoordinator(reloadedProfile, reloadedProfile.homeResidentPetId).snapshot();
assert(reloaded.focusedPetId === 'dog-warden' && reloaded.pet.petId === 'dog-warden' && reloaded.pets.length === 3, 'the current save must restore the focus and rebuild the three-pet runtime roster');
assert(reloaded.pets.every((pet) => pet.reactionCount === 0 && pet.reactionText === null), 'temporary multi-pet reactions must remain outside permanent profile data');

const hitRegions = buildHomeSceneHitRegions(focused, TAILWAKE_HABITAT, FURNITURE, { left: -430, bottom: -142, width: 650, height: 260 }, 'side');
const petHits = hitRegions.filter((region) => region.kind === 'pet');
assert(petHits.length === 3 && new Set(petHits.map((region) => region.petId)).size === 3, 'the browse scene must expose an independently routed click target for every resident');

const transitionsBefore = new Map(focused.pets.map((pet) => [pet.petId, pet.transitions]));
for (let step = 0; step < 80; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
  const home = coordinator.snapshot();
  const furnitureOwners = new Map<string, string>();
  for (const pet of home.pets) {
    const claims = new Set([pet.pointId, pet.targetPointId, pet.destinationPointId]
      .filter((pointId): pointId is string => typeof pointId === 'string' && pointId.startsWith('furniture:')));
    for (const pointId of claims) {
      const owner = furnitureOwners.get(pointId);
      assert(!owner || owner === pet.petId, 'no frame may assign one furniture activity point to two resident agents');
      furnitureOwners.set(pointId, pet.petId);
    }
  }
}
const advanced = coordinator.snapshot();
assert(advanced.pets.every((pet) => pet.transitions > (transitionsBefore.get(pet.petId) ?? -1)), 'all three residents must advance their own state machines during shared home ticks');

console.log('Cocos H2 multi-pet home test passed: three independent agents, focus compatibility, exact clicks and exclusive furniture reservations.');
