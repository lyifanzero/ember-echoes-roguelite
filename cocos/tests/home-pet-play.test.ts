import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, findHomePetAnimation } from '../assets/scripts/content/content-registry';
import type { PetId } from '../assets/scripts/core/contracts/ids';
import { buildHomeFurnitureSelectionDetails } from '../assets/scripts/core/home/HomeFurnitureDetails';
import { resolveHomePetAnimation } from '../assets/scripts/core/home/HomePetAnimation';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const fixtures: readonly { petId: PetId; line: string }[] = [
  { petId: 'cat-scout', line: '抓到你了——等等，它又绕回来了。' },
  { petId: 'dog-warden', line: '巡航轨迹确认！再来一圈！' },
  { petId: 'rabbit-scavenger', line: '它会沿着看不见的星轨跑。' },
];

for (const fixture of fixtures) {
  const profile = new ProfileState();
  profile.depositItems([
    { id: 'habitat-textile', quantity: 2 },
    { id: 'circuit-core', quantity: 1 },
  ]);
  const coordinator = new HomeCoordinator(profile, fixture.petId);
  const recipeBefore = coordinator.snapshot().workshop.recipes.find((recipe) => recipe.furnitureId === 'orbit-yarn');
  assert(recipeBefore?.craftable && recipeBefore.costs.every((cost) => cost.available >= cost.quantity), `${fixture.petId} fixture must expose the toy recipe only when both real expedition materials are present`);
  assert(coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'orbit-yarn' }).changed, `${fixture.petId} must craft one durable toy through the public home command`);
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.furniture-crafted' && event.furnitureId === 'orbit-yarn'), 'toy crafting must emit one exact furniture fact');
  assert(!coordinator.snapshot().workshop.recipes.find((recipe) => recipe.furnitureId === 'orbit-yarn')?.craftable, 'crafting must consume the exact textile and circuit-core costs atomically');

  const toy = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'orbit-yarn');
  assert(toy, 'successful crafting must create one concrete orbit-yarn furniture instance');
  coordinator.dispatch({ type: 'home.edit-begin' });
  assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: toy.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null }).changed, 'the crafted toy must enter the transactional room draft');
  assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'the toy placement must become live only after commit');

  const home = coordinator.snapshot();
  const interaction = home.interactions.find((item) => item.furnitureInstanceId === toy.instanceId);
  assert(interaction?.available && interaction.interaction === 'play' && interaction.status === 'free', 'the committed toy must publish one free, instance-specific play endpoint');
  const details = buildHomeFurnitureSelectionDetails(home, FURNITURE, toy.instanceId);
  assert(details?.interactionLabel === '可指派宠物玩耍' && details.primaryText.includes('轨道'), 'furniture details must describe the toy and its play action without a generic observe label');
  assert(home.atmosphere.comfort === 2 && home.atmosphere.activity === 1, 'the toy may add descriptive comfort and activity but no hidden production state');

  assert(coordinator.dispatch({ type: 'home.pet-use', petId: fixture.petId, pointId: interaction.pointId }).changed, `${fixture.petId} must reserve the exact toy endpoint`);
  const otherPetId = fixtures.find((candidate) => candidate.petId !== fixture.petId)!.petId;
  assert(!coordinator.dispatch({ type: 'home.pet-use', petId: otherPetId, pointId: interaction.pointId }).changed, 'another resident must not steal a reserved play endpoint');
  let arrived = false;
  for (let step = 0; step < 50; step++) {
    coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
    const pet = coordinator.snapshot().pets.find((candidate) => candidate.petId === fixture.petId);
    if (pet?.state === 'play') {
      arrived = true;
      assert(pet.pointId === interaction.pointId && pet.intent === 'furniture', 'play may begin only after real route arrival at the reserved toy');
      assert(pet.activityText === fixture.line, `${fixture.petId} must expose its own toy line during the play state`);
      const pose = resolveHomePetAnimation(findHomePetAnimation(fixture.petId), pet.state, pet.facing, pet.stateProgress, pet.stateElapsed);
      assert(pose.resolvedState === 'play' && pose.spriteFrameKey.includes('/play/'), 'the live play state must drive the dedicated animation contract rather than reuse observe');
      break;
    }
  }
  assert(arrived, `${fixture.petId} must reach and play with the toy within the bounded route time`);

  for (let step = 0; step < 30 && coordinator.snapshot().pets.find((pet) => pet.petId === fixture.petId)?.state === 'play'; step++) {
    coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
  }
  const finished = coordinator.snapshot().pets.find((pet) => pet.petId === fixture.petId);
  assert(finished?.state !== 'play' && finished?.activityText !== fixture.line, 'the play animation and bubble must end together instead of becoming a permanent room status');

  const reloadedProfile = new ProfileState(profile.toSave());
  const reloaded = new HomeCoordinator(reloadedProfile, fixture.petId).snapshot();
  assert(reloaded.rooms[0]?.placements.some((placement) => placement.instanceId === toy.instanceId && placement.furnitureId === 'orbit-yarn'), 'the crafted toy and committed placement must survive a full ProfileSave reload');
  assert(reloaded.pets.every((pet) => pet.state !== 'play' && pet.activityText !== fixture.line), 'play state, reservation and dialogue must remain runtime-only across reload');
}

console.log('Cocos H2 pet play test passed: real-material crafting, routed exclusive play, three identity lines, dedicated animation and save isolation.');
