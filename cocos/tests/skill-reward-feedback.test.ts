import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { resolveSkillRewardFeedbackPresentation } from '../assets/scripts/core/run/SkillRewardFeedback';
import type { RewardId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function queueSkillReward(session: RunSession, id: string): RewardId {
  const rewardId = id as RewardId;
  session.runState.pendingRewards.push({ id: rewardId, kind: 'experience-level-up', choices: ['volatile-core'] });
  return rewardId;
}

const session = new RunSession();
session.screen = 'settlement';
const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
const initialStats = coordinator.snapshot().build.stats;

const firstRewardId = queueSkillReward(session, 'skill-feedback-first');
coordinator.dispatch({ type: 'skill.choose', rewardId: firstRewardId, skillId: 'rapid-servos' });
assert(coordinator.consumeEvents().length === 0, 'a skill outside the frozen reward candidates must publish no false result');
assert(coordinator.snapshot().settlementRewardFeedback === null && session.pendingRewards.length === 1, 'an invalid skill choice must preserve both the reward and empty feedback state');

coordinator.dispatch({ type: 'skill.choose', rewardId: firstRewardId, skillId: 'volatile-core' });
const firstEvents = coordinator.consumeEvents();
const chosenEvent = firstEvents.find((event) => event.type === 'skill.chosen');
const firstResolution = firstEvents.find((event) => event.type === 'skill.reward-resolved');
assert(chosenEvent?.type === 'skill.chosen' && chosenEvent.stacks === 1, 'skill.chosen must report the resulting skill stack instead of the unrelated expedition level');
assert(firstResolution?.type === 'skill.reward-resolved'
  && firstResolution.feedback.currentStacks === 0
  && firstResolution.feedback.nextStacks === 1
  && firstResolution.feedback.changes.some((change) => change.stat === 'damage'
    && change.before === initialStats.damageMultiplier
    && Math.abs(change.after - initialStats.damageMultiplier * 1.18) < 0.000001)
  && firstResolution.feedback.changes.some((change) => change.stat === 'max-hp'
    && change.before === initialStats.maxHp
    && change.after === initialStats.maxHp - 10),
'skill resolution must freeze the authoritative pre-choice stack and actual stat changes');
const firstState = coordinator.snapshot().settlementRewardFeedback;
assert(firstState?.kind === 'skill', 'settlement snapshot must retain exactly one resolved skill fact after its reward card disappears');
const firstFeedback = firstState.feedback;
const firstText = resolveSkillRewardFeedbackPresentation(firstFeedback).text;
assert(firstText.includes('不稳定弹芯 0→1层') && firstText.includes('全伤') && firstText.includes('生命'), 'skill confirmation must state identity, stack and both benefit and cost');

const firstResolvedStats = coordinator.snapshot().build.stats;

const secondRewardId = queueSkillReward(session, 'skill-feedback-second');
coordinator.dispatch({ type: 'skill.choose', rewardId: secondRewardId, skillId: 'volatile-core' });
const secondEvents = coordinator.consumeEvents();
const secondChosen = secondEvents.find((event) => event.type === 'skill.chosen');
assert(secondChosen?.type === 'skill.chosen' && secondChosen.stacks === 2 && session.level === 1, 'repeated skill confirmation must remain independent from expedition level');
const secondState = coordinator.snapshot().settlementRewardFeedback;
assert(secondState?.kind === 'skill' && secondState.feedback.currentStacks === 1 && secondState.feedback.nextStacks === 2, 'repeat selection must confirm the accumulated layer rather than replay a first-layer result');
const secondFeedback = secondState.feedback;
const secondText = resolveSkillRewardFeedbackPresentation(secondFeedback).text;
const secondDamage = secondFeedback.changes.find((change) => change.stat === 'damage');
const secondHealth = secondFeedback.changes.find((change) => change.stat === 'max-hp');
assert(secondText.includes('1→2层')
  && secondDamage?.before === firstResolvedStats.damageMultiplier
  && Math.abs((secondDamage?.after ?? 0) - firstResolvedStats.damageMultiplier * 1.18) < 0.000001
  && secondHealth?.before === firstResolvedStats.maxHp
  && secondHealth.after === firstResolvedStats.maxHp - 10,
'repeat confirmation must derive from the current factual build');

const boundedText = resolveSkillRewardFeedbackPresentation({
  skillId: 'field-command-link',
  currentStacks: 0,
  nextStacks: 1,
  relatedEquipmentIds: ['crystal-shield', 'sentry-node'],
  changes: [
    { stat: 'damage-reduction', before: 0, after: 0.05 },
    { stat: 'fire-rate', before: 1, after: 0.94 },
    { stat: 'equipment-damage', equipmentId: 'sentry-node', before: 1, after: 1.18 },
  ],
}).text;
assert(boundedText.includes('减伤 0%→5%') && boundedText.includes('攻速 100%→94%') && boundedText.includes('另1项') && !boundedText.includes('哨戒节点'), 'dense skill confirmation must stay bounded while explicitly reporting hidden factual changes');

session.queueEquipmentReward({ offerId: 'skill-feedback-cleared' as RewardId, choices: ['crystal-shield'], elite: true });
coordinator.dispatch({ type: 'equipment.reward-abandon', rewardId: 'skill-feedback-cleared' as RewardId });
coordinator.consumeEvents();
const latestState = coordinator.snapshot().settlementRewardFeedback;
assert(latestState?.kind === 'equipment' && latestState.feedback.action === 'abandoned', 'a newer settlement reward fact must replace the previous skill confirmation in the single owner field');

coordinator.dispatch({ type: 'settlement.continue' });
assert(coordinator.snapshot().screen === 'route', 'resolved settlement must leave through the legal continue gate');
assert(coordinator.snapshot().settlementRewardFeedback === null, 'continuing from settlement must clear all reward confirmation state');

console.log('Cocos skill reward feedback test passed: candidate validation, factual stacks, actual changes, repeated layers, latest-result ownership and lifecycle are deterministic.');
