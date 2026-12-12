import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE } from '../assets/scripts/content/content-registry';
import { resolveHomeTrophyActionTargets } from '../assets/scripts/core/home/HomeFurnitureDetails';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
assert(profile.unlockFurniture('relay-console'), 'slot-selection fixture requires one concrete two-slot relay');
assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 1, visualVariant: 'warm-core' }), 'fixture requires collectible A');
assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 2, visualVariant: 'return-badge' }), 'fixture requires collectible B');
assert(profile.unlockTrophy({ id: 'companion-medal', sourceType: 'achievement', sourceId: 'pet-victory', unlockedAt: 3, visualVariant: 'companion-badge' }), 'fixture requires collectible C');

const coordinator = new HomeCoordinator(profile, 'cat-scout');
const relay = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'relay-console');
assert(relay, 'unlocking the relay must allocate one stable furniture instance');
assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed, 'the relay must enter the public edit transaction');
assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: relay.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null }).changed, 'the relay must be placed at one legal floor coordinate');
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'the two-slot relay must become an active committed display');
assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: relay.instanceId, slotIndex: 0 }).changed, 'slot 1 must accept collectible A');
assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'return-beacon', furnitureInstanceId: relay.instanceId, slotIndex: 1 }).changed, 'slot 2 must accept collectible B independently');
coordinator.consumeEvents();

let home = coordinator.snapshot();
let targets = resolveHomeTrophyActionTargets(home, FURNITURE, relay.instanceId, 1);
assert(targets.displayTarget === null && targets.replacementTarget?.slotIndex === 1 && targets.replacementTarget.replacedTrophyId === 'return-beacon' && targets.removableSlotIndex === 1, 'selecting slot 2 must target its exact occupant instead of falling back to the first slot');
assert(coordinator.dispatch({ type: 'home.trophy-replace', trophyId: 'companion-medal', furnitureInstanceId: relay.instanceId, slotIndex: targets.replacementTarget.slotIndex }).changed, 'the public replacement transaction must accept the exact selected slot');
const replacementEvents = coordinator.consumeEvents();
assert(replacementEvents.some((event) => event.type === 'home.trophy-replaced'
  && event.trophyId === 'companion-medal'
  && event.replacedTrophyId === 'return-beacon'
  && event.furnitureInstanceId === relay.instanceId
  && event.slotIndex === 1), 'slot 2 replacement must emit the exact old and new collectible identities');
home = coordinator.snapshot();
assert(home.trophyDisplays.some((display) => display.furnitureInstanceId === relay.instanceId && display.slotIndex === 0 && display.trophyId === 'warden-core'), 'replacing slot 2 must leave slot 1 untouched');
assert(home.trophyDisplays.some((display) => display.furnitureInstanceId === relay.instanceId && display.slotIndex === 1 && display.trophyId === 'companion-medal'), 'slot 2 must expose the new collectible');
targets = resolveHomeTrophyActionTargets(home, FURNITURE, relay.instanceId, 0);
assert(targets.replacementTarget?.slotIndex === 0 && targets.replacementTarget.replacedTrophyId === 'warden-core', 'selecting slot 1 after slot 2 must resolve slot 1 rather than preserve an automatic first-full target');

const reloadedProfile = new ProfileState(profile.toSave());
const reloaded = new HomeCoordinator(reloadedProfile, reloadedProfile.homeResidentPetId);
home = reloaded.snapshot();
assert(home.trophyDisplays.some((display) => display.slotIndex === 0 && display.trophyId === 'warden-core')
  && home.trophyDisplays.some((display) => display.slotIndex === 1 && display.trophyId === 'companion-medal'), 'both exact relay slots must survive ProfileSave reload');
assert(reloaded.dispatch({ type: 'home.trophy-remove', furnitureInstanceId: relay.instanceId, slotIndex: 1 }).changed, 'the selected slot removal command must remove slot 2 explicitly');
home = reloaded.snapshot();
targets = resolveHomeTrophyActionTargets(home, FURNITURE, relay.instanceId, 1);
assert(targets.displayTarget?.slotIndex === 1 && targets.replacementTarget === null && targets.removableSlotIndex === null, 'an explicitly selected empty slot 2 must become the display target even while slot 1 remains occupied');
assert(home.trophyDisplays.length === 1 && home.trophyDisplays[0]?.slotIndex === 0 && home.trophyDisplays[0]?.trophyId === 'warden-core', 'removing slot 2 must preserve slot 1 and every permanent collection record');

console.log('Cocos H2 trophy slot-selection test passed: multi-slot selection, exact replacement/removal, persistence and empty-slot targeting are deterministic.');
