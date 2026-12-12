import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { resolveCargoRewardFeedbackPresentation } from '../assets/scripts/core/run/CargoRewardFeedback';
import type { CargoId, RewardId } from '../assets/scripts/core/contracts/ids';
import type { LootOffer } from '../assets/scripts/core/run/LootResolver';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function cargoOffer(id: string, choices: readonly CargoId[]): LootOffer {
  return { offerId: id as RewardId, cargoId: choices[0], choices, sealed: true };
}

const session = new RunSession();
session.screen = 'settlement';
for (let index = 0; index < 6; index++) assert(session.runState.cargoHold.add('recovered-parts') !== 'full', 'feedback fixture must begin with a full six-unit risk stack');
session.runState.cargoCount = 6;
const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);

const replacementOffer = cargoOffer('cargo-feedback-replace', ['display-relic']);
session.queueCargoReward(replacementOffer, true);
coordinator.dispatch({ type: 'cargo.choose', rewardId: replacementOffer.offerId, cargoId: 'display-relic' });
assert(coordinator.consumeEvents().length === 0, 'entering replacement selection must not publish a false resolution event');
coordinator.dispatch({ type: 'cargo.replace', rewardId: replacementOffer.offerId, cargoId: 'display-relic', slotIndex: 0 });
const replacementEvents = coordinator.consumeEvents();
const replacementEvent = replacementEvents.find((event) => event.type === 'cargo.reward-resolved');
assert(replacementEvent?.type === 'cargo.reward-resolved'
  && replacementEvent.action === 'replaced'
  && replacementEvent.cargoId === 'display-relic'
  && replacementEvent.removedCargoId === 'recovered-parts'
  && replacementEvent.removedQuantity === 2,
'replacement must publish the exact added and removed cargo fact');
assert(replacementEvents.some((event) => event.type === 'cargo.changed'), 'a successful replacement must still publish the generic cargo mutation fact');
const replacementState = coordinator.snapshot().settlementRewardFeedback;
assert(replacementState?.kind === 'cargo' && replacementState.feedback.action === 'replaced', 'the settlement snapshot must retain exactly one last cargo resolution after the pending reward disappears');
const replacementFeedback = replacementState.feedback;
const replacementText = resolveCargoRewardFeedbackPresentation(replacementFeedback).text;
assert(replacementText.includes('回收零件×2') && replacementText.includes('陈列遗物×1'), 'replacement confirmation text must name both sides and the exact quantities');

const abandonOffer = cargoOffer('cargo-feedback-abandon', ['signal-memory', 'blueprint-chip']);
session.queueCargoReward(abandonOffer, true);
coordinator.dispatch({ type: 'cargo.reward-abandon', rewardId: abandonOffer.offerId });
const abandonEvents = coordinator.consumeEvents();
const abandonEvent = abandonEvents.find((event) => event.type === 'cargo.reward-resolved');
assert(abandonEvent?.type === 'cargo.reward-resolved'
  && abandonEvent.action === 'abandoned'
  && abandonEvent.selectedCargoId === null
  && abandonEvent.candidateCargoIds.join(',') === 'signal-memory,blueprint-chip',
'abandon must publish the unopened box candidates without pretending cargo changed');
assert(!abandonEvents.some((event) => event.type === 'cargo.changed'), 'abandon must not publish a cargo mutation event');
const abandonState = coordinator.snapshot().settlementRewardFeedback;
assert(abandonState?.kind === 'cargo' && abandonState.feedback.action === 'abandoned', 'the settlement snapshot must retain explicit abandon confirmation');
const abandonFeedback = abandonState.feedback;
const abandonText = resolveCargoRewardFeedbackPresentation(abandonFeedback).text;
assert(abandonText.includes('信号记忆') && abandonText.includes('蓝图芯片') && abandonText.includes('原货舱未改变'), 'abandon confirmation must name the forgone candidates and guarantee the existing hold was preserved');

coordinator.dispatch({ type: 'settlement.continue' });
assert(coordinator.snapshot().screen === 'route', 'resolved settlement must leave through the legal continue gate');
assert(coordinator.snapshot().settlementRewardFeedback === null, 'continuing from settlement must clear stale cargo confirmation');

console.log('Cocos cargo reward feedback test passed: structured add/remove facts, stable settlement confirmation, truthful abandon and lifecycle reset are deterministic.');
