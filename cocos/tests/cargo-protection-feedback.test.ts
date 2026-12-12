import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { resolveCargoProtectionGuidancePresentation, resolveCargoRewardFeedbackPresentation } from '../assets/scripts/core/run/CargoRewardFeedback';
import type { RewardId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const session = new RunSession();
session.screen = 'settlement';
session.runState.stage = 2;
for (let index = 0; index < 6; index++) assert(session.runState.cargoHold.add('recovered-parts') !== 'full', 'protection fixture must fill a six-unit risk stack');
session.runState.cargoCount = 6;
const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
const before = coordinator.snapshot();
assert(before.run.cargoHold.usedRiskSlots === 6 && before.run.cargoHold.usedSecureSlots === 0, 'protection fixture must begin fully at risk');
assert(before.expeditionHomeProgress.bossReward.blockedByCapacity, 'a full risk hold must initially block the one-slot Boss reward');
const beforeGuidance = resolveCargoProtectionGuidancePresentation(before.run.cargoHold);
assert(beforeGuidance.statusText.includes('安全槽剩余 1 格') && beforeGuidance.candidates.every((candidate) => candidate.enabled), 'one-slot risk cargo must expose an actionable protection instruction');

coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
const events = coordinator.consumeEvents();
const protectedEvent = events.find((event) => event.type === 'cargo.protected');
assert(protectedEvent?.type === 'cargo.protected'
  && protectedEvent.feedback.cargoId === 'recovered-parts'
  && protectedEvent.feedback.quantity === 1
  && protectedEvent.feedback.freedRiskSlots === 1
  && protectedEvent.feedback.remainingSecureSlots === 0,
'successful protection must publish the exact item, unit count, freed risk space and remaining secure space');
assert(events.some((event) => event.type === 'cargo.changed'), 'successful protection must also publish the generic cargo mutation fact');
const after = coordinator.snapshot();
assert(after.run.cargoHold.usedRiskSlots === 5 && after.run.cargoHold.usedSecureSlots === 1, 'protecting one stacked unit must move exactly one slot from risk to secure capacity');
assert(after.run.extractionDecision.atRiskQuantity === 5 && after.run.extractionDecision.securedQuantity === 1, 'extraction loss summary must recompute from the protected cargo state');
assert(!after.expeditionHomeProgress.bossReward.blockedByCapacity, 'freeing one risk slot must immediately unblock the one-slot Boss reward preview');
const feedbackState = after.settlementRewardFeedback;
assert(feedbackState?.kind === 'cargo' && feedbackState.feedback.action === 'protected', 'the single settlement feedback owner must retain the protection fact');
const feedbackText = resolveCargoRewardFeedbackPresentation(feedbackState.feedback).text;
assert(feedbackText.includes('已保护 回收零件×1') && feedbackText.includes('释放风险舱1格') && feedbackText.includes('安全槽剩余0格'), 'protection confirmation must translate every decision-relevant fact');
const fullGuidance = resolveCargoProtectionGuidancePresentation(after.run.cargoHold);
assert(fullGuidance.statusText.includes('安全槽已满') && fullGuidance.candidates.every((candidate) => !candidate.enabled && candidate.label.includes('安全槽已满')), 'full secure capacity must explain every disabled risk item instead of inviting another click');

const stableCargo = JSON.stringify(after.run.cargoHold);
coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
assert(coordinator.consumeEvents().length === 0, 'a full secure slot must reject another risk item without a false event');
coordinator.dispatch({ type: 'cargo.protect', slotIndex: 1 });
assert(coordinator.consumeEvents().length === 0, 'an already secure item must reject repeated protection without a false event');
assert(JSON.stringify(coordinator.snapshot().run.cargoHold) === stableCargo, 'rejected protection attempts must leave the hold byte-for-byte unchanged');
const retainedFeedback = coordinator.snapshot().settlementRewardFeedback;
assert(retainedFeedback?.kind === 'cargo' && retainedFeedback.feedback.action === 'protected',
'rejected attempts must not erase or replace the last successful confirmation');

{
  const oversizedSession = new RunSession();
  oversizedSession.screen = 'settlement';
  assert(oversizedSession.runState.cargoHold.add('display-relic') === 'added', 'oversized fixture must contain a two-slot relic');
  const oversized = new GameCoordinator(new LocalSaveAdapter(null), oversizedSession);
  const oversizedGuidance = resolveCargoProtectionGuidancePresentation(oversized.snapshot().run.cargoHold);
  assert(oversizedGuidance.statusText.includes('至少需要 2 格') && oversizedGuidance.candidates[0]?.label.includes('需2格 · 仅余1格'), 'oversized cargo must explain its slot requirement before the rejected command');
  oversized.dispatch({ type: 'cargo.protect', slotIndex: 0 });
  assert(oversized.consumeEvents().length === 0 && oversized.snapshot().settlementRewardFeedback === null, 'a two-slot item must not enter the one-slot secure hold or publish success');
}

{
  const blockedSession = new RunSession();
  blockedSession.screen = 'settlement';
  assert(blockedSession.runState.cargoHold.add('recovered-parts') === 'added', 'pending-reward fixture must contain protectable cargo');
  blockedSession.runState.pendingRewards.push({ id: 'protect-blocked' as RewardId, kind: 'experience-level-up', choices: ['volatile-core'] });
  const blocked = new GameCoordinator(new LocalSaveAdapter(null), blockedSession);
  blocked.dispatch({ type: 'cargo.protect', slotIndex: 0 });
  assert(blocked.consumeEvents().length === 0 && !blocked.snapshot().run.cargoHold.items[0]?.secure, 'pending rewards must continue to block protection atomically');
}

coordinator.dispatch({ type: 'settlement.continue' });
assert(coordinator.snapshot().screen === 'route', 'resolved settlement must leave through the legal continue gate');
assert(coordinator.snapshot().settlementRewardFeedback === null, 'continuing from settlement must clear stale protection confirmation');

console.log('Cocos cargo protection feedback test passed: exact stack split, capacity, extraction risk, Boss preview, rejection boundaries and lifecycle are deterministic.');
