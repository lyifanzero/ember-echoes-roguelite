import type { PendingRewardSnapshot } from '../contracts/snapshots';

export type SettlementRewardQueueKind = PendingRewardSnapshot['kind'];

export interface SettlementRewardQueueSnapshot {
  total: number;
  currentKind: SettlementRewardQueueKind | null;
  experienceCount: number;
  equipmentCount: number;
  cargoCount: number;
  statusText: string;
}

const REWARD_LABELS: Readonly<Record<SettlementRewardQueueKind, string>> = Object.freeze({
  'experience-level-up': '经验技能',
  'equipment-chest': '装备箱',
  'sealed-cargo': '密封物资',
});

export function resolveSettlementRewardQueue(rewards: readonly PendingRewardSnapshot[]): SettlementRewardQueueSnapshot {
  const experienceCount = rewards.filter((reward) => reward.kind === 'experience-level-up').length;
  const equipmentCount = rewards.filter((reward) => reward.kind === 'equipment-chest').length;
  const cargoCount = rewards.filter((reward) => reward.kind === 'sealed-cargo').length;
  const currentKind = rewards[0]?.kind ?? null;
  const queueParts = [
    experienceCount > 0 ? `技能×${experienceCount}` : null,
    equipmentCount > 0 ? `装备×${equipmentCount}` : null,
    cargoCount > 0 ? `货物×${cargoCount}` : null,
  ].filter((part): part is string => part !== null);
  return {
    total: rewards.length,
    currentKind,
    experienceCount,
    equipmentCount,
    cargoCount,
    statusText: currentKind
      ? `待处理 ${rewards.length} 项 · 当前：${REWARD_LABELS[currentKind]} · 队列：${queueParts.join(' / ')}`
      : '本关奖励已全部处理，可以继续下一步。',
  };
}
