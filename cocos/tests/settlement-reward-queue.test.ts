import type { PendingRewardSnapshot } from '../assets/scripts/core/contracts/snapshots';
import type { RewardId } from '../assets/scripts/core/contracts/ids';
import { resolveSettlementRewardQueue } from '../assets/scripts/core/run/SettlementRewardQueue';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const skillReward: PendingRewardSnapshot = {
  id: 'skill-level-2' as RewardId,
  kind: 'experience-level-up',
  choices: ['volatile-core', 'hunter-synchronizer', 'salvage-repair-loop'],
};
const equipmentReward: PendingRewardSnapshot = {
  id: 'equipment-queue-test' as RewardId,
  kind: 'equipment-chest',
  choices: ['ember-repeater', 'star-ring-blade'],
  elite: true,
  selectedEquipmentId: null,
  resolution: 'choose',
  targetInstanceId: null,
  previews: [],
};
const cargoReward: PendingRewardSnapshot = {
  id: 'cargo-queue-test' as RewardId,
  kind: 'sealed-cargo',
  choices: ['recovered-parts', 'circuit-core'],
  elite: true,
  selectedCargoId: null,
  resolution: 'choose',
  previews: [],
  replacementPreviews: [],
};

const empty = resolveSettlementRewardQueue([]);
assert(empty.total === 0 && empty.currentKind === null, 'an empty settlement queue must expose no fabricated current reward');
assert(empty.statusText.includes('全部处理') && empty.statusText.includes('继续'), 'an empty queue must explicitly explain that progression is available');

const mixedRewards: readonly PendingRewardSnapshot[] = [skillReward, { ...skillReward, id: 'skill-level-3' as RewardId }, equipmentReward, cargoReward];
const mixed = resolveSettlementRewardQueue(mixedRewards);
assert(mixed.total === 4 && mixed.currentKind === 'experience-level-up', 'the queue summary must preserve the actual first pending reward');
assert(mixed.experienceCount === 2 && mixed.equipmentCount === 1 && mixed.cargoCount === 1, 'the queue summary must count each reward family without merging or omitting entries');
assert(mixed.statusText === '待处理 4 项 · 当前：经验技能 · 队列：技能×2 / 装备×1 / 货物×1', 'the player-facing queue copy must expose the exact current item and remaining composition');

const afterSkill = resolveSettlementRewardQueue(mixedRewards.slice(1));
assert(afterSkill.total === 3 && afterSkill.experienceCount === 1 && afterSkill.currentKind === 'experience-level-up', 'resolving one of several skill rewards must decrement rather than hide the remaining skill queue');

const cargoOnly = resolveSettlementRewardQueue([cargoReward]);
assert(cargoOnly.currentKind === 'sealed-cargo' && cargoOnly.statusText.includes('当前：密封物资') && !cargoOnly.statusText.includes('装备×'), 'a cargo-only queue must not advertise reward families that are no longer pending');

console.log('Cocos settlement reward queue test passed: current item, exact family counts, sequential decrement and empty completion are factual.');
