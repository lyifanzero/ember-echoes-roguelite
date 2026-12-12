import type { CargoId, RewardId } from '../assets/scripts/core/contracts/ids';
import type { LootOffer } from '../assets/scripts/core/run/LootResolver';
import { CargoHold } from '../assets/scripts/core/run/CargoHold';
import { RunSession } from '../assets/scripts/core/run/RunSession';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function cargoOffer(id: string, choices: readonly CargoId[]): LootOffer {
  return {
    offerId: id as RewardId,
    cargoId: choices[0],
    choices,
    sealed: true,
  };
}

{
  const hold = new CargoHold(6, 1);
  for (let index = 0; index < 6; index++) assert(hold.add('recovered-parts') !== 'full', 'replacement fixture must fill one six-unit stack');
  const preview = hold.previewReplace(0, 'display-relic');
  assert(preview.result !== 'full' && preview.removedQuantity === 2 && preview.freedSlots === 2, 'a two-slot reward must remove only the two one-slot units required at full capacity');
  assert(hold.replace(0, 'display-relic') !== 'full', 'the matching minimum replacement must succeed atomically');
  const contents = hold.contents;
  assert(contents.find((item) => item.id === 'recovered-parts')?.quantity === 4, 'minimum replacement must preserve the other four stacked materials');
  assert(contents.find((item) => item.id === 'display-relic')?.quantity === 1 && hold.usedSlots === 6, 'minimum replacement must add exactly one chosen two-slot reward and retain full legal capacity');
  assert(hold.secureCurrentItem(0), 'secure-boundary fixture must protect one remaining stack unit');
  const secureIndex = hold.contents.findIndex((item) => item.secure);
  assert(secureIndex >= 0 && hold.previewReplace(secureIndex, 'blueprint-chip').result === 'full', 'protected cargo must never become a reward replacement target');
}

{
  const run = new RunSession();
  run.screen = 'combat';
  for (let index = 0; index < 6; index++) assert(run.runState.cargoHold.add('recovered-parts') !== 'full', 'reward state fixture must fill the risk hold');
  run.runState.cargoCount = 6;
  const offer = cargoOffer('cargo-resolution', ['display-relic', 'blueprint-chip']);
  run.queueCargoReward(offer, true);

  let reward = run.runState.snapshot().pendingRewards[0];
  assert(reward?.kind === 'sealed-cargo', 'queued cargo reward must expose the sealed-cargo state machine');
  assert(reward.resolution === 'choose' && reward.selectedCargoId === null, 'new cargo reward must begin in candidate selection');
  assert(reward.previews.every((preview) => preview.outcome === 'full'), 'full risk hold must mark every one-slot and two-slot candidate as requiring replacement');

  const fullChoice = run.resolveCargoRewardChoice(offer.offerId, 'display-relic');
  assert(fullChoice.status === 'needs-resolution', 'choosing a full candidate must enter replacement instead of silently resolving');
  reward = run.runState.snapshot().pendingRewards[0];
  assert(reward?.kind === 'sealed-cargo' && reward.resolution === 'replace' && reward.selectedCargoId === 'display-relic', 'failed direct add must retain the exact selected cargo identity');
  const stackReplacement = reward.replacementPreviews.find((preview) => preview.slotIndex === 0);
  assert(stackReplacement?.canReplace && stackReplacement.removedQuantity === 2 && stackReplacement.freedSlots === 2, 'replacement preview must state the exact minimum stack loss before confirmation');
  assert(!run.chooseCargo(offer.offerId, 'blueprint-chip', 0), 'replacement command must reject a cargo identity different from the selected candidate');
  const replacement = run.resolveCargoRewardChoice(offer.offerId, 'display-relic', 0);
  assert(replacement.status === 'resolved'
    && replacement.action === 'replaced'
    && replacement.removedCargoId === 'recovered-parts'
    && replacement.removedQuantity === 2,
  'successful replacement must return the exact removed cargo fact');
  assert(run.pendingRewards.length === 0, 'successful replacement must remove exactly one pending reward');
  assert(run.runState.cargoHold.contents.find((item) => item.id === 'recovered-parts')?.quantity === 4, 'public reward replacement must remove only the previewed two units');
  assert(run.runState.cargoHold.contents.some((item) => item.id === 'display-relic'), 'public reward replacement must add the chosen cargo');

  const cargoBeforeAbandon = JSON.stringify(run.runState.cargoHold.snapshot());
  const abandonedOffer = cargoOffer('cargo-abandon', ['signal-memory']);
  run.queueCargoReward(abandonedOffer, true);
  const abandon = run.resolveCargoRewardAbandon(abandonedOffer.offerId);
  assert(abandon.status === 'resolved'
    && abandon.selectedCargoId === null
    && abandon.candidateCargoIds.join(',') === 'signal-memory',
  'an explicit cargo abandon action must return the exact abandoned candidate fact');
  assert(run.pendingRewards.length === 0 && JSON.stringify(run.runState.cargoHold.snapshot()) === cargoBeforeAbandon, 'abandoning must clear only the reward and leave existing cargo byte-for-byte unchanged');
  assert(!run.abandonCargoReward(abandonedOffer.offerId), 'repeating cargo abandon must be an idempotent rejection');
}

console.log('Cocos sealed cargo reward test passed: capacity previews, explicit replacement, minimum stack loss, secure isolation and abandon prevent settlement softlocks.');
