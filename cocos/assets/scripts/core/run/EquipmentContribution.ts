import type { EquipmentContribution } from '../types';

export interface EquipmentContributionShare extends EquipmentContribution {
  share: number;
  rank: number;
}

export function resolveEquipmentContributionShares(
  contributions: readonly EquipmentContribution[],
): readonly EquipmentContributionShare[] {
  const totalDamage = contributions.reduce((sum, contribution) => sum + Math.max(0, contribution.damage), 0);
  return contributions
    .map((contribution) => ({
      ...contribution,
      damage: Math.max(0, contribution.damage),
      hits: Math.max(0, Math.floor(contribution.hits)),
      kills: Math.max(0, Math.floor(contribution.kills)),
      preventedDamage: Math.max(0, contribution.preventedDamage),
      mitigatedHits: Math.max(0, Math.floor(contribution.mitigatedHits)),
    }))
    .sort((left, right) => right.damage - left.damage || right.kills - left.kills || right.hits - left.hits || left.equipmentInstanceId - right.equipmentInstanceId)
    .map((contribution, index) => ({
      ...contribution,
      share: totalDamage > 0 ? contribution.damage / totalDamage : 0,
      rank: index + 1,
    }));
}
