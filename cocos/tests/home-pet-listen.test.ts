import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, findHomePetAnimation } from '../assets/scripts/content/content-registry';
import type { PetId } from '../assets/scripts/core/contracts/ids';
import { buildHomeFurnitureSelectionDetails } from '../assets/scripts/core/home/HomeFurnitureDetails';
import { resolveHomePetAnimation } from '../assets/scripts/core/home/HomePetAnimation';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const fixtures: readonly { petId: PetId; line: string; memoryLine: string }[] = [
  { petId: 'cat-scout', line: '远方还有一段微弱信号。', memoryLine: '第三关的余烬，终于安静了。' },
  { petId: 'dog-warden', line: '通讯链路稳定。', memoryLine: 'Boss 核心已封存，房间安全。' },
  { petId: 'rabbit-scavenger', line: '有人在敲同一个频率。', memoryLine: '它现在像一颗不会烫人的小太阳。' },
];

for (const fixture of fixtures) {
  const profile = new ProfileState();
  profile.depositItems([
    { id: 'blueprint-chip', quantity: 1 },
    { id: 'circuit-core', quantity: 1 },
  ]);
  const coordinator = new HomeCoordinator(profile, fixture.petId);
  const recipeBefore = coordinator.snapshot().workshop.recipes.find((recipe) => recipe.furnitureId === 'relay-console');
  assert(recipeBefore?.craftable && recipeBefore.costs.every((cost) => cost.available >= cost.quantity), `${fixture.petId} fixture must expose the relay recipe only with both real expedition materials`);
  assert(coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'relay-console' }).changed, `${fixture.petId} must craft one durable relay through the public home command`);
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.furniture-crafted' && event.furnitureId === 'relay-console'), 'relay crafting must emit one exact furniture fact');
  assert(!coordinator.snapshot().workshop.recipes.find((recipe) => recipe.furnitureId === 'relay-console')?.craftable, 'relay crafting must consume the blueprint and circuit core atomically');

  const relay = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'relay-console');
  assert(relay, 'successful crafting must create one concrete relay-console instance');
  coordinator.dispatch({ type: 'home.edit-begin' });
  assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: relay.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null }).changed, 'the crafted relay must enter the transactional room draft');
  assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'the relay interaction may become live only after layout commit');

  const home = coordinator.snapshot();
  const interaction = home.interactions.find((item) => item.furnitureInstanceId === relay.instanceId);
  assert(interaction?.available && interaction.interaction === 'listen' && interaction.status === 'free', 'the committed relay must publish one free, instance-specific listen endpoint');
  const details = buildHomeFurnitureSelectionDetails(home, FURNITURE, relay.instanceId);
  assert(details?.interactionLabel === '可指派宠物监听' && details.primaryText.includes('微弱频道'), 'relay details must describe listening without falling back to generic observation');
  assert(home.atmosphere.comfort === 2 && home.atmosphere.activity === 1, 'listening may enrich descriptive atmosphere but must not create a production state');

  assert(coordinator.dispatch({ type: 'home.pet-use', petId: fixture.petId, pointId: interaction.pointId }).changed, `${fixture.petId} must reserve the exact relay endpoint`);
  const otherPetId = fixtures.find((candidate) => candidate.petId !== fixture.petId)!.petId;
  assert(!coordinator.dispatch({ type: 'home.pet-use', petId: otherPetId, pointId: interaction.pointId }).changed, 'another resident must not steal a reserved listen endpoint');
  let arrived = false;
  for (let step = 0; step < 50; step++) {
    coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
    const pet = coordinator.snapshot().pets.find((candidate) => candidate.petId === fixture.petId);
    if (pet?.state !== 'listen') continue;
    arrived = true;
    assert(pet.pointId === interaction.pointId && pet.intent === 'furniture', 'listening may begin only after real route arrival at the reserved relay');
    assert(pet.activityText === fixture.line, `${fixture.petId} must expose its own relay line during listening`);
    const pose = resolveHomePetAnimation(findHomePetAnimation(fixture.petId), pet.state, pet.facing, pet.stateProgress, pet.stateElapsed);
    assert(pose.resolvedState === 'listen' && pose.spriteFrameKey.includes('/listen/'), 'the live listen state must drive its dedicated animation contract');
    break;
  }
  assert(arrived, `${fixture.petId} must reach and listen to the relay within the bounded route time`);

  for (let step = 0; step < 30 && coordinator.snapshot().pets.find((pet) => pet.petId === fixture.petId)?.state === 'listen'; step++) {
    coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
  }
  assert(coordinator.snapshot().pets.find((pet) => pet.petId === fixture.petId)?.state !== 'listen', 'the listen animation must end instead of becoming a permanent room status');

  assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 42, visualVariant: 'warm-core' }), 'relay memory fixture requires one earned Boss trophy');
  assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: relay.instanceId, slotIndex: 0 }).changed, 'displaying a trophy on the relay must use the public command and start one memory visit');
  let memoryReached = false;
  for (let step = 0; step < 50; step++) {
    coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
    const pet = coordinator.snapshot().pets.find((candidate) => candidate.petId === fixture.petId);
    if (pet?.state !== 'listen') continue;
    memoryReached = true;
    assert(pet.activityText === fixture.memoryLine, 'relay listening must preserve the displayed trophy memory line instead of replacing it with generic furniture text');
    break;
  }
  assert(memoryReached, `${fixture.petId} must reach the relay through the trophy-memory route`);

  const reloadedProfile = new ProfileState(profile.toSave());
  const reloaded = new HomeCoordinator(reloadedProfile, fixture.petId).snapshot();
  assert(reloaded.rooms[0]?.placements.some((placement) => placement.instanceId === relay.instanceId && placement.furnitureId === 'relay-console'), 'the crafted relay and committed placement must survive a full ProfileSave reload');
  assert(reloaded.trophyDisplays.some((display) => display.furnitureInstanceId === relay.instanceId && display.trophyId === 'warden-core'), 'the durable trophy display must survive reload');
  assert(reloaded.pets.every((pet) => pet.state !== 'listen' && pet.activityText !== fixture.line && pet.activityText !== fixture.memoryLine), 'listen state, reservation and dialogue must remain runtime-only across reload');
}

console.log('Cocos H2 pet listen test passed: real-material relay crafting, routed exclusive listening, three identity lines, trophy memories, dedicated animation and save isolation.');
