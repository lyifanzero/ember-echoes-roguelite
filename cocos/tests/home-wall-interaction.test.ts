import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, findHomeFurnitureReaction } from '../assets/scripts/content/content-registry';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
assert(profile.unlockFurniture('archive-frame'), 'wall interaction fixture requires one archive frame instance');
assert(profile.unlockFurniture('signal-lantern'), 'wall interaction fixture requires one signal lantern instance');
assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 42, visualVariant: 'warm-core' }), 'wall display fixture requires one earned trophy');

const coordinator = new HomeCoordinator(profile, 'cat-scout');
const frame = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'archive-frame');
const lantern = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'signal-lantern');
assert(frame && lantern, 'unlocked wall furniture must retain two concrete instance identities');

coordinator.dispatch({ type: 'home.edit-begin' });
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: frame.instanceId, x: 0, y: 0, layer: 'wall', anchorId: 'wall-left' }).changed, 'archive frame must snap to the declared left wall anchor');
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: lantern.instanceId, x: 0, y: 0, layer: 'wall', anchorId: 'wall-right' }).changed, 'signal lantern must snap to the declared right wall anchor');
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'two wall placements must commit through the public layout transaction');

let home = coordinator.snapshot();
const frameInteraction = home.interactions.find((item) => item.furnitureInstanceId === frame.instanceId);
const lanternInteraction = home.interactions.find((item) => item.furnitureInstanceId === lantern.instanceId);
assert(frameInteraction?.interaction === 'observe' && frameInteraction.status === 'free', 'a committed archive frame must publish one free observation destination');
assert(lanternInteraction?.interaction === 'observe' && lanternInteraction.status === 'free', 'a committed signal lantern must publish one free observation destination');
const framePoint = home.activityPoints.find((point) => point.id === frameInteraction.pointId);
const lanternPoint = home.activityPoints.find((point) => point.id === lanternInteraction.pointId);
assert(framePoint && framePoint.x === 2 && framePoint.y < 5, 'left wall viewing point must stand inside the room beneath its real anchor');
assert(lanternPoint && lanternPoint.x === 10 && lanternPoint.y < 5, 'right wall viewing point must stand inside the room beneath its real anchor');

assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: frame.instanceId, slotIndex: 0 }).changed, 'a wall display must accept a permanently earned trophy');
home = coordinator.snapshot();
assert(home.pets.find((pet) => pet.petId === 'cat-scout')?.destinationPointId === frameInteraction.pointId, 'wall trophy display must route the focused pet to the derived viewing point');
for (let step = 0; step < 50 && coordinator.snapshot().pets.find((pet) => pet.petId === 'cat-scout')?.activityText !== '第三关的余烬，终于安静了。'; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
home = coordinator.snapshot();
const rememberingCat = home.pets.find((pet) => pet.petId === 'cat-scout');
assert(rememberingCat?.state === 'observe' && rememberingCat.pointId === frameInteraction.pointId, 'wall trophy memory must wait for actual arrival at the viewing point');
assert(rememberingCat.activityText === '第三关的余烬，终于安静了。', 'wall trophy visit must reuse the exact pet-and-trophy memory content');

assert(coordinator.dispatch({ type: 'home.pet-use', petId: 'rabbit-scavenger', pointId: lanternInteraction.pointId }).changed, 'another resident must be able to reserve the independent wall lantern destination');
for (let step = 0; step < 50 && coordinator.snapshot().pets.find((pet) => pet.petId === 'rabbit-scavenger')?.activityText !== '它一闪，我就知道大家都回来了。'; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
home = coordinator.snapshot();
const observingRabbit = home.pets.find((pet) => pet.petId === 'rabbit-scavenger');
assert(observingRabbit?.state === 'observe' && observingRabbit.pointId === lanternInteraction.pointId, 'wall furniture instruction must complete through normal graph travel');
assert(observingRabbit.activityText === findHomeFurnitureReaction('rabbit-scavenger', 'signal-lantern'), 'wall furniture arrival must use the exact pet-and-furniture line');
assert(FURNITURE.every((item) => item.interaction !== null), 'all nine current furniture definitions must now have one honest pet interaction');

console.log('Cocos H2 wall interaction test passed: wall viewing points, reservations, furniture dialogue and trophy memories are factual.');
