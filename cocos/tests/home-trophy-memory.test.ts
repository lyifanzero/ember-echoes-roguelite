import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
assert(profile.unlockFurniture('memorial-lamp'), 'trophy-memory test requires one concrete memorial-lamp instance');
assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 42, visualVariant: 'warm-core' }), 'Boss trophy must unlock once');
assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 43, visualVariant: 'return-badge' }), 'extraction trophy must unlock once');

const coordinator = new HomeCoordinator(profile, 'cat-scout');
const inventory = profile.homeInventory.snapshot();
const lamp = inventory.find((item) => item.furnitureId === 'memorial-lamp');
const bench = inventory.find((item) => item.furnitureId === 'crew-bench');
assert(lamp && bench, 'starter home plus unlocked memorial must expose both concrete instances');

coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: lamp.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null });
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'memory room layout must commit through the public transaction');

const lampPoint = coordinator.snapshot().interactions.find((item) => item.furnitureInstanceId === lamp.instanceId)?.pointId;
const benchPoint = coordinator.snapshot().interactions.find((item) => item.furnitureInstanceId === bench.instanceId)?.pointId;
assert(lampPoint && benchPoint, 'both committed furniture instances must publish real activity endpoints');

const displayResult = coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: lamp.instanceId, slotIndex: 0 });
assert(displayResult.changed && displayResult.persist, 'displaying an earned trophy must remain a durable profile mutation');
let home = coordinator.snapshot();
const directedCat = home.pets.find((pet) => pet.petId === 'cat-scout');
assert(directedCat?.destinationPointId === lampPoint, 'a successful display must route the focused available pet to the exact memorial instance');
assert(!coordinator.dispatch({ type: 'home.pet-use', petId: 'dog-warden', pointId: lampPoint }).changed, 'another resident must not steal a trophy-memory destination already reserved by the cat');

for (let step = 0; step < 40 && coordinator.snapshot().pets.find((pet) => pet.petId === 'cat-scout')?.activityText !== '第三关的余烬，终于安静了。'; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
home = coordinator.snapshot();
const rememberingCat = home.pets.find((pet) => pet.petId === 'cat-scout');
assert(rememberingCat?.state === 'observe' && rememberingCat.pointId === lampPoint, 'the memory bubble must wait for actual path arrival instead of appearing at display time');
assert(rememberingCat.activityText === '第三关的余烬，终于安静了。', 'the arrived cat must use the exact pet-and-trophy Boss memory line');
assert(home.pets.filter((pet) => pet.activityText === '第三关的余烬，终于安静了。').length === 1, 'one trophy placement must belong to exactly one resident reaction');

for (let step = 0; step < 30 && coordinator.snapshot().pets.find((pet) => pet.petId === 'cat-scout')?.activityText === '第三关的余烬，终于安静了。'; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
assert(coordinator.snapshot().pets.find((pet) => pet.petId === 'cat-scout')?.activityText !== '第三关的余烬，终于安静了。', 'the trophy-specific bubble must end with the one observation visit');

assert(coordinator.dispatch({ type: 'home.pet-use', petId: 'cat-scout', pointId: benchPoint }).changed, 'the cat must be able to leave the memorial for another furniture action');
for (let step = 0; step < 20 && coordinator.snapshot().pets.find((pet) => pet.petId === 'cat-scout')?.pointId === lampPoint; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
assert(coordinator.dispatch({ type: 'home.pet-use', petId: 'dog-warden', pointId: lampPoint }).changed, 'the freed memorial must accept another resident');
for (let step = 0; step < 40 && coordinator.snapshot().pets.find((pet) => pet.petId === 'dog-warden')?.pointId !== lampPoint; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
for (let step = 0; step < 20 && coordinator.snapshot().pets.find((pet) => pet.petId === 'cat-scout')?.state === 'walk'; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
assert(coordinator.dispatch({ type: 'home.pet-react', petId: 'cat-scout' }).changed, 'the focused cat must enter a short busy reaction before the fallback invitation');
assert(!coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'return-beacon', furnitureInstanceId: lamp.instanceId, slotIndex: 0 }).changed, 'ordinary display must never silently overwrite an occupied trophy slot');
assert(coordinator.dispatch({ type: 'home.trophy-replace', trophyId: 'return-beacon', furnitureInstanceId: lamp.instanceId, slotIndex: 0 }).changed, 'a second earned trophy may replace an occupied slot only through the explicit rotation command');
home = coordinator.snapshot();
assert(home.focusedPetId === 'cat-scout' && home.pets.find((pet) => pet.petId === 'dog-warden')?.activityText === '撤离航标完好，回家的路记住了。', 'a busy focused cat must make the already-arrived dog the honest fallback visitor with its own extraction memory');
assert(home.trophyDisplays.length === 1 && home.trophyDisplays[0]?.trophyId === 'return-beacon', 'slot replacement must keep one exact durable display reference');

assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'switching to the alternate saved layout must remain available during the memory session');
home = coordinator.snapshot();
assert(home.pets.every((pet) => pet.activityText !== '撤离航标完好，回家的路记住了。'), 'leaving the memorial layout must clear its transient pet memory immediately');
assert(home.trophyDisplays[0]?.trophyId === 'return-beacon', 'layout switching must not erase the permanent trophy display reference');

const reloadedProfile = new ProfileState(profile.toSave());
const reloaded = new HomeCoordinator(reloadedProfile, reloadedProfile.homeResidentPetId).snapshot();
assert(reloaded.trophyDisplays.length === 1 && reloaded.trophyDisplays[0]?.trophyId === 'return-beacon', 'the selected trophy must survive a full profile save and reload');
assert(reloaded.pets.every((pet) => pet.activityText !== '撤离航标完好，回家的路记住了。'), 'session-only trophy dialogue must never leak into ProfileSave');

console.log('Cocos H2 trophy memory test passed: durable displays trigger one honest, routed, pet-specific and session-only memory visit.');
