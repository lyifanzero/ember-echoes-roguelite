import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { resolveEquipmentRewardFeedbackPresentation } from '../assets/scripts/core/run/EquipmentRewardFeedback';
import type { EquipmentId, RewardId } from '../assets/scripts/core/contracts/ids';
import type { EquipmentOffer } from '../assets/scripts/core/run/LootResolver';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function offer(id: string, choices: readonly EquipmentId[]): EquipmentOffer {
  return { offerId: id as RewardId, choices, elite: true };
}

function createCoordinator(session: RunSession): GameCoordinator {
  session.screen = 'settlement';
  return new GameCoordinator(new LocalSaveAdapter(null), session);
}

{
  const session = new RunSession();
  const coordinator = createCoordinator(session);
  const addedOffer = offer('equipment-feedback-added', ['crystal-shield']);
  session.queueEquipmentReward(addedOffer);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId: addedOffer.offerId, equipmentId: 'crystal-shield' });
  const addedEvent = coordinator.consumeEvents().find((event) => event.type === 'equipment.reward-resolved');
  assert(addedEvent?.type === 'equipment.reward-resolved'
    && addedEvent.feedback.action === 'added'
    && addedEvent.feedback.slotIndex === 0
    && addedEvent.feedback.level === 1,
  'installing equipment must publish the exact slot and level');
  const addedState = coordinator.snapshot().settlementRewardFeedback;
  assert(addedState?.kind === 'equipment' && addedState.feedback.action === 'added', 'settlement must retain exactly one factual equipment confirmation');
  assert(resolveEquipmentRewardFeedbackPresentation(addedState.feedback).text.includes('槽 1 装入 炽晶护盾 L1'), 'settlement must retain a factual install confirmation');

  const calibrationOffer = offer('equipment-feedback-calibrated', ['crystal-shield']);
  session.queueEquipmentReward(calibrationOffer);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId: calibrationOffer.offerId, equipmentId: 'crystal-shield' });
  const calibrationEvent = coordinator.consumeEvents().find((event) => event.type === 'equipment.reward-resolved');
  assert(calibrationEvent?.type === 'equipment.reward-resolved'
    && calibrationEvent.feedback.action === 'calibrated'
    && calibrationEvent.feedback.fromLevel === 1
    && calibrationEvent.feedback.toLevel === 2,
  'automatic duplicate calibration must publish exact before and after levels');
}

{
  const session = new RunSession();
  for (const equipmentId of ['ember-repeater', 'star-ring-blade', 'twin-arc', 'pulse-coil', 'crystal-shield', 'sentry-node'] as const) {
    assert(session.runState.equipmentLoadout.acquire(equipmentId) === 'added', 'replacement feedback fixture must fill all six slots');
  }
  const coordinator = createCoordinator(session);
  const replacementOffer = offer('equipment-feedback-replaced', ['rift-railgun']);
  session.queueEquipmentReward(replacementOffer);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId: replacementOffer.offerId, equipmentId: 'rift-railgun' });
  assert(coordinator.consumeEvents().length === 0, 'entering equipment replacement must not publish a false resolution');
  coordinator.dispatch({ type: 'equipment.reward-replace', rewardId: replacementOffer.offerId, equipmentId: 'rift-railgun', slotIndex: 0 });
  const replacementEvent = coordinator.consumeEvents().find((event) => event.type === 'equipment.reward-resolved');
  assert(replacementEvent?.type === 'equipment.reward-resolved'
    && replacementEvent.feedback.action === 'replaced'
    && replacementEvent.feedback.replacedEquipmentId === 'ember-repeater'
    && replacementEvent.feedback.replacedLevel === 1
    && replacementEvent.feedback.equipmentId === 'rift-railgun',
  'replacement must publish both removed and installed equipment identities');
  const replacementState = coordinator.snapshot().settlementRewardFeedback;
  assert(replacementState?.kind === 'equipment' && replacementState.feedback.action === 'replaced'
    && resolveEquipmentRewardFeedbackPresentation(replacementState.feedback).text.includes('移除 余烬连弩 L1，换入 裂隙轨道枪 L1'),
  'replacement confirmation must state the exact loss and gain');

  const abandonOffer = offer('equipment-feedback-abandoned', ['slag-shotgun', 'forge-sprayer']);
  session.queueEquipmentReward(abandonOffer);
  coordinator.dispatch({ type: 'equipment.reward-abandon', rewardId: abandonOffer.offerId });
  const abandonEvents = coordinator.consumeEvents();
  const abandonEvent = abandonEvents.find((event) => event.type === 'equipment.reward-resolved');
  assert(abandonEvent?.type === 'equipment.reward-resolved'
    && abandonEvent.feedback.action === 'abandoned'
    && abandonEvent.feedback.candidateEquipmentIds.join(',') === 'slag-shotgun,forge-sprayer',
  'abandon must publish the exact forgone candidates');
  assert(!abandonEvents.some((event) => event.type === 'equipment.changed'), 'abandon must not pretend that the existing six slots changed');
  const abandonState = coordinator.snapshot().settlementRewardFeedback;
  assert(abandonState?.kind === 'equipment' && abandonState.feedback.action === 'abandoned'
    && resolveEquipmentRewardFeedbackPresentation(abandonState.feedback).text.includes('现有六格未改变'),
  'abandon confirmation must guarantee that the current build was preserved');
}

{
  const session = new RunSession();
  assert(session.runState.equipmentLoadout.acquire('crystal-shield') === 'added', 'specialization fixture must install one unique module');
  const target = session.runState.equipmentLoadout.instances[0];
  assert(target && session.runState.equipmentLoadout.merge(target.instanceId) === 'merged' && session.runState.equipmentLoadout.merge(target.instanceId) === 'merged', 'specialization fixture must reach level three');
  const coordinator = createCoordinator(session);
  const specializeOffer = offer('equipment-feedback-specialized', ['crystal-shield']);
  session.queueEquipmentReward(specializeOffer);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId: specializeOffer.offerId, equipmentId: 'crystal-shield' });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'equipment.reward-specialize', rewardId: specializeOffer.offerId, equipmentId: 'crystal-shield', instanceId: target.instanceId, specialization: 'b' });
  const specializeEvent = coordinator.consumeEvents().find((event) => event.type === 'equipment.reward-resolved');
  assert(specializeEvent?.type === 'equipment.reward-resolved'
    && specializeEvent.feedback.action === 'specialized'
    && specializeEvent.feedback.specialization === 'b'
    && specializeEvent.feedback.level === 4,
  'specialization must publish the chosen branch and resulting level');

  const levelFiveOffer = offer('equipment-feedback-level-five', ['crystal-shield']);
  session.queueEquipmentReward(levelFiveOffer);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId: levelFiveOffer.offerId, equipmentId: 'crystal-shield' });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'equipment.reward-overclock', rewardId: levelFiveOffer.offerId, equipmentId: 'crystal-shield', instanceId: target.instanceId, enabled: true });
  const levelFiveEvent = coordinator.consumeEvents().find((event) => event.type === 'equipment.reward-resolved');
  assert(levelFiveEvent?.type === 'equipment.reward-resolved'
    && levelFiveEvent.feedback.action === 'overclocked'
    && levelFiveEvent.feedback.level === 5,
  'level-five choice must distinguish risk overclock from the stable branch');
  const levelFiveState = coordinator.snapshot().settlementRewardFeedback;
  assert(levelFiveState?.kind === 'equipment' && levelFiveState.feedback.action === 'overclocked' && resolveEquipmentRewardFeedbackPresentation(levelFiveState.feedback).text.includes('L5 风险超频'), 'level-five confirmation must retain the chosen risk state');

  coordinator.dispatch({ type: 'settlement.continue' });
  assert(coordinator.snapshot().screen === 'route', 'resolved settlement must leave through the legal continue gate');
  assert(coordinator.snapshot().settlementRewardFeedback === null, 'continuing from settlement must clear stale equipment confirmation');
}

console.log('Cocos equipment reward feedback test passed: install, calibration, replacement, specialization, level-five choice, abandon and lifecycle facts are deterministic.');
