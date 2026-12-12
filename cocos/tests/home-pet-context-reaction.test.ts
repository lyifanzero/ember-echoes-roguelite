import { HOME_PET_CONTEXT_REACTIONS, findHomePetReaction } from '../assets/scripts/content/content-registry';
import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import type { HomeFurnitureInteraction, HomePetReactionContext, RoomTemplateDefinition } from '../assets/scripts/core/contracts/content-schema';
import type { PetId, RoomPointId } from '../assets/scripts/core/contracts/ids';
import { PetHomeAgent } from '../assets/scripts/core/home/PetHomeAgent';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const room: RoomTemplateDefinition = {
  id: 'tailwake-habitat',
  name: '情境互动测试舱',
  gridWidth: 12,
  gridHeight: 6,
  entrancePointId: 'context-hub',
  wallAnchors: [],
  activityPoints: [
    { id: 'context-hub', x: 6, y: 2, kind: 'idle', links: ['context-sleep', 'context-observe', 'context-play', 'context-listen', 'context-social'] },
    { id: 'context-sleep', x: 2, y: 2, kind: 'sleep', furnitureId: 'crew-bench', links: ['context-hub'] },
    { id: 'context-observe', x: 4, y: 4, kind: 'observe', furnitureId: 'star-map-table', links: ['context-hub'] },
    { id: 'context-play', x: 8, y: 2, kind: 'play', furnitureId: 'orbit-yarn', links: ['context-hub'] },
    { id: 'context-listen', x: 10, y: 4, kind: 'listen', furnitureId: 'relay-console', links: ['context-hub'] },
    { id: 'context-social', x: 6, y: 4, kind: 'observe', purpose: 'social', links: ['context-hub'] },
  ],
};

const allPoints = new Set(room.activityPoints.map((point) => point.id));
const pets: readonly PetId[] = ['cat-scout', 'dog-warden', 'rabbit-scavenger'];
const activities: readonly { state: HomeFurnitureInteraction; pointId: RoomPointId }[] = [
  { state: 'sleep', pointId: 'context-sleep' },
  { state: 'observe', pointId: 'context-observe' },
  { state: 'play', pointId: 'context-play' },
  { state: 'listen', pointId: 'context-listen' },
];

for (const petId of pets) {
  const contexts: readonly Exclude<HomePetReactionContext, 'idle'>[] = ['sleep', 'observe', 'play', 'listen', 'social'];
  for (const context of contexts) {
    const choices = HOME_PET_CONTEXT_REACTIONS[petId]?.[context];
    assert(choices?.length === 2 && new Set(choices).size === 2, `${petId} must own two distinct ${context} touch lines`);
    assert(findHomePetReaction(petId, 1, context) === choices[0] && findHomePetReaction(petId, 3, context) === choices[0], `${petId} ${context} touch lines must rotate deterministically without saved dialogue state`);
  }

  for (const activity of activities) {
    const agent = new PetHomeAgent(petId, room, 0x2100 + activities.indexOf(activity), room.entrancePointId);
    assert(agent.requestUse(activity.pointId, allPoints, allPoints), `${petId} must accept the ${activity.state} furniture route`);
    for (let step = 0; step < 30 && agent.snapshot().state === 'walk'; step++) agent.update(0.2, allPoints, allPoints);
    assert(agent.snapshot().state === activity.state, `${petId} must reach ${activity.state} before the touch interaction`);
    agent.update(0.4, allPoints, allPoints);
    const beforeTouch = agent.snapshot();
    assert(agent.react(), `${petId} must accept one touch while ${activity.state}`);
    const reacting = agent.snapshot();
    assert(reacting.state === 'react' && reacting.reactionContext === activity.state, `${petId} must retain ${activity.state} as the reaction dialogue context`);
    assert(reacting.intent === 'furniture' && reacting.pointId === activity.pointId, 'touching a pet at furniture must preserve endpoint ownership during the short response');
    agent.update(0.8, allPoints, allPoints);
    const resumed = agent.snapshot();
    assert(resumed.state === activity.state && resumed.intent === 'furniture' && resumed.pointId === activity.pointId, `${petId} must resume ${activity.state} at the same furniture after responding`);
    assert(Math.abs(resumed.stateRemaining - beforeTouch.stateRemaining) < 0.0001 && Math.abs(resumed.stateElapsed - beforeTouch.stateElapsed) < 0.0001, 'the response must pause rather than restart or consume the furniture activity timer');
    assert(!agent.react(), 'the normal reaction cooldown must still reject an immediate second touch after activity resumes');
  }

  const socialAgent = new PetHomeAgent(petId, room, 0x3100, 'context-social');
  const partnerPetId: PetId = petId === 'cat-scout' ? 'dog-warden' : 'cat-scout';
  assert(socialAgent.requestSocial('context-social', partnerPetId, allPoints, allPoints), `${petId} must enter a social wait at the dedicated point`);
  assert(socialAgent.beginSocial(partnerPetId, 'right'), `${petId} must begin the paired social phase before the touch test`);
  assert(socialAgent.react(), `${petId} must accept a touch during social conversation`);
  assert(socialAgent.snapshot().reactionContext === 'social', `${petId} must expose a social-specific touch line`);
  socialAgent.update(0.8, allPoints, allPoints);
  assert(socialAgent.snapshot().state === 'idle' && socialAgent.snapshot().intent === 'autonomous', 'direct player touch may end social conversation instead of resuming a stale pair');
}

const profile = new ProfileState();
const coordinator = new HomeCoordinator(profile, 'dog-warden');
const bench = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'crew-bench');
assert(bench, 'the public contextual-reaction fixture requires the starter crew bench instance');
coordinator.dispatch({ type: 'home.edit-begin' });
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null }).changed, 'the fixture bench must enter the normal room draft');
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'the fixture bench must become a live interaction through the normal commit transaction');
const benchInteraction = coordinator.snapshot().interactions.find((item) => item.furnitureInstanceId === bench.instanceId);
assert(benchInteraction, 'the committed starter bench must publish an authoritative sleep endpoint');
assert(coordinator.dispatch({ type: 'home.pet-use', petId: 'dog-warden', pointId: benchInteraction.pointId }).changed, 'the public pet-use command must route the dog to the bench');
for (let step = 0; step < 40 && coordinator.snapshot().pets.find((pet) => pet.petId === 'dog-warden')?.state !== 'sleep'; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.4 });
const sleepingBeforeTouch = coordinator.snapshot().pets.find((pet) => pet.petId === 'dog-warden');
assert(sleepingBeforeTouch?.state === 'sleep', 'the dog must be visibly sleeping before the public touch command');
coordinator.consumeEvents();
assert(coordinator.dispatch({ type: 'home.pet-react', petId: 'dog-warden' }).changed, 'the public touch command must accept the sleeping dog interaction');
const publicReaction = coordinator.snapshot();
const reactingDog = publicReaction.pets.find((pet) => pet.petId === 'dog-warden');
assert(reactingDog?.reactionContext === 'sleep' && reactingDog.reactionText === '巡检暂停，摸摸批准。', 'the application snapshot must expose the authored dog sleep response instead of a generic idle line');
assert(publicReaction.interactions.find((item) => item.pointId === benchInteraction.pointId)?.status === 'occupied', 'the bench must remain visibly owned while the dog gives its short response');
assert(coordinator.consumeEvents().some((event) => event.type === 'home.pet-reacted' && event.petId === 'dog-warden'), 'the contextual response must retain the existing exact public reaction event');
coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.8 });
const resumedDog = coordinator.snapshot().pets.find((pet) => pet.petId === 'dog-warden');
assert(resumedDog?.state === 'sleep' && resumedDog.activityText === '守备间歇，休息一下。', 'the application chain must restore the prior furniture animation and authored activity line after responding');
assert(Math.abs((resumedDog?.stateRemaining ?? 0) - sleepingBeforeTouch.stateRemaining) < 0.0001, 'the application chain must preserve the remaining sleep timer rather than restarting the furniture use');

console.log('Cocos H2 contextual pet reaction test passed: 30 identity lines, activity pause/resume, cooldown and social interruption are deterministic.');
