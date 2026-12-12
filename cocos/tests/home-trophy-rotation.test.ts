import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE } from '../assets/scripts/content/content-registry';
import { findHomeTrophyDisplayTarget, findHomeTrophyReplacementTarget } from '../assets/scripts/core/home/HomeFurnitureDetails';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 1, visualVariant: 'warm-core' }), 'rotation fixture requires its first permanent collectible');
assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 2, visualVariant: 'return-badge' }), 'rotation fixture requires its second permanent collectible');
const coordinator = new HomeCoordinator(profile, 'cat-scout');
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'rotation fixture must activate its saved gallery layout');

let home = coordinator.snapshot();
const displayTarget = findHomeTrophyDisplayTarget(home, FURNITURE, null);
assert(displayTarget, 'the starter gallery must expose one real empty display slot');
assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: displayTarget.furnitureInstanceId, slotIndex: displayTarget.slotIndex }).changed, 'first collectible must use the empty-slot display transaction');
coordinator.consumeEvents();

home = coordinator.snapshot();
assert(findHomeTrophyDisplayTarget(home, FURNITURE, displayTarget.furnitureInstanceId) === null, 'a full one-slot gallery must not advertise a false empty target');
const replacementTarget = findHomeTrophyReplacementTarget(home, FURNITURE, displayTarget.furnitureInstanceId);
assert(replacementTarget?.furnitureInstanceId === displayTarget.furnitureInstanceId && replacementTarget.slotIndex === displayTarget.slotIndex && replacementTarget.replacedTrophyId === 'warden-core', 'replacement targeting must name the selected occupied slot and exact outgoing collectible');

assert(!coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'return-beacon', furnitureInstanceId: displayTarget.furnitureInstanceId, slotIndex: displayTarget.slotIndex }).changed, 'the public empty-slot command must reject silent replacement');
assert(!coordinator.dispatch({ type: 'home.trophy-replace', trophyId: 'missing-trophy', furnitureInstanceId: displayTarget.furnitureInstanceId, slotIndex: displayTarget.slotIndex }).changed, 'replacement must reject a locked collectible');
assert(!coordinator.dispatch({ type: 'home.trophy-replace', trophyId: 'return-beacon', furnitureInstanceId: displayTarget.furnitureInstanceId, slotIndex: 99 }).changed, 'replacement must reject an out-of-capacity slot');
assert(coordinator.consumeEvents().length === 0, 'rejected rotation commands must emit no false success event');

const result = coordinator.dispatch({ type: 'home.trophy-replace', trophyId: 'return-beacon', furnitureInstanceId: displayTarget.furnitureInstanceId, slotIndex: displayTarget.slotIndex });
assert(result.changed && result.persist, 'a legal rotation must be one durable public transaction');
const events = coordinator.consumeEvents();
assert(events.some((event) => event.type === 'home.trophy-replaced'
  && event.trophyId === 'return-beacon'
  && event.replacedTrophyId === 'warden-core'
  && event.furnitureInstanceId === displayTarget.furnitureInstanceId
  && event.slotIndex === displayTarget.slotIndex), 'rotation must emit one exact old/new slot fact');
home = coordinator.snapshot();
assert(home.trophyRecords.some((record) => record.id === 'warden-core') && home.trophyRecords.some((record) => record.id === 'return-beacon'), 'rotation must preserve both permanent collection records');
assert(home.trophyDisplays.length === 1 && home.trophyDisplays[0]?.trophyId === 'return-beacon', 'rotation must keep display capacity stable while swapping the visible collectible');

const reloadedProfile = new ProfileState(profile.toSave());
let reloaded = new HomeCoordinator(reloadedProfile, reloadedProfile.homeResidentPetId);
home = reloaded.snapshot();
assert(home.trophyRecords.length === 2 && home.trophyDisplays.length === 1 && home.trophyDisplays[0]?.trophyId === 'return-beacon', 'the rotated display and outgoing permanent record must survive save and reload');
assert(reloaded.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-life' }).changed, 'cross-layout rejection fixture must leave the gallery');
assert(!reloaded.dispatch({ type: 'home.trophy-replace', trophyId: 'warden-core', furnitureInstanceId: displayTarget.furnitureInstanceId, slotIndex: displayTarget.slotIndex }).changed, 'an inactive-layout display must not be mutable through a hidden furniture reference');
assert(reloaded.consumeEvents().filter((event) => event.type === 'home.trophy-replaced').length === 0, 'cross-layout rejection must not fabricate a replacement event');

console.log('Cocos H2 trophy rotation test passed: finite slots, explicit replacement, exact events, layout boundaries and durable records are deterministic.');
