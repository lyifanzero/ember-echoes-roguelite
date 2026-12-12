import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, HOME_TROPHIES } from '../assets/scripts/content/content-registry';
import type { GameEvent } from '../assets/scripts/core/contracts/events';
import { HomeActionFeedbackTracker, resolveHomeActionFeedback } from '../assets/scripts/core/home/HomeActionFeedback';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 1, visualVariant: 'return-badge' }), 'feedback fixture requires one earned collectible');
assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 2, visualVariant: 'warm-core' }), 'replacement feedback fixture requires a second earned collectible');
const coordinator = new HomeCoordinator(profile, 'cat-scout');
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'feedback fixture must activate its real display layout');
const furniture = coordinator.snapshot().rooms[0]?.placements.find((placement) => FURNITURE.some((definition) => definition.id === placement.furnitureId && definition.displaySlots > 0));
assert(furniture, 'feedback fixture must expose one real display furniture instance');

assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'return-beacon', furnitureInstanceId: furniture.instanceId, slotIndex: 0 }).changed, 'feedback fixture display must use the public command');
let event = coordinator.consumeEvents().find((candidate) => candidate.type === 'home.trophy-displayed');
assert(event, 'a successful display must emit its factual feedback source event');
let notice = resolveHomeActionFeedback(event, coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
assert(notice?.title === '收藏已陈列' && notice.detail.includes('返航信标') && notice.detail.includes('槽1') && notice.detail.includes('宠物会前往回忆'), 'display feedback must name the exact collectible, slot and observable pet follow-up');

assert(coordinator.dispatch({ type: 'home.trophy-replace', trophyId: 'warden-core', furnitureInstanceId: furniture.instanceId, slotIndex: 0 }).changed, 'feedback fixture replacement must use the public command');
event = coordinator.consumeEvents().find((candidate) => candidate.type === 'home.trophy-replaced');
assert(event, 'a successful replacement must emit its factual feedback source event');
notice = resolveHomeActionFeedback(event, coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
assert(notice?.title === '展位已更换' && notice.detail.includes('余烬看守核心替换返航信标') && notice.detail.includes('槽1'), 'replacement feedback must name both collectibles and the exact target slot');

assert(coordinator.dispatch({ type: 'home.room-style-select', styleId: 'warden-ember' }).changed, 'feedback fixture style change must use the trophy-unlocked public command');
event = coordinator.consumeEvents().find((candidate) => candidate.type === 'home.room-style-selected');
assert(event, 'a successful room-style selection must emit its factual feedback source event');
notice = resolveHomeActionFeedback(event, coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
assert(notice?.title === '舱装已启用' && notice.detail.includes('看守余烬') && notice.detail.includes('外观已更新'), 'room-style feedback must name the authoritative selected shell and its cosmetic effect');

const tracker = new HomeActionFeedbackTracker();
tracker.handleEvent(event, coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
const initial = tracker.peek();
assert(initial?.remainingSeconds === initial?.durationSeconds, 'a newly accepted home notice must expose its full authored duration');
assert(tracker.update(1)?.remainingSeconds === (initial?.durationSeconds ?? 0) - 1, 'home feedback lifetime must advance only through the explicit presentation clock');
assert(tracker.update(10) === null && tracker.peek() === null, 'expired home feedback must disappear instead of becoming permanent home noise');
tracker.handleEvent(event, coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
tracker.reset();
assert(tracker.peek() === null, 'leaving home must be able to clear the session-only feedback immediately');

const unrelated: GameEvent = { type: 'home.pet-reacted', petId: 'cat-scout' };
assert(resolveHomeActionFeedback(unrelated, coordinator.snapshot(), FURNITURE, HOME_TROPHIES) === null, 'ordinary pet animation events must not create redundant action receipts');

console.log('Cocos H2 home action feedback test passed: displays, replacement and room styles produce factual session-only receipts.');
