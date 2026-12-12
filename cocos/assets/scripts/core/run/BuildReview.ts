import type { EquipmentId, UpgradeId } from '../contracts/ids';
import type { EquipmentSlotSnapshot } from '../contracts/snapshots';
import { formatCombatLoadoutRows } from '../combat/CombatLoadoutReadability';
import { resolveTextRows } from '../ui/TextRows';
import { resolveCombatSkillDisplay } from './SkillResolver';

export interface BuildReviewRows {
  equipmentRows: readonly [string, string];
  skillRows: readonly string[];
}

export function resolveBuildReviewRows(
  equipmentSlots: readonly (EquipmentSlotSnapshot | null)[],
  upgrades: readonly UpgradeId[],
  equipmentNameOf: (equipmentId: EquipmentId) => string,
  upgradeNameOf: (upgradeId: UpgradeId) => string,
  activeUpgradeIds: readonly UpgradeId[] = [],
): BuildReviewRows {
  const equipmentRows = formatCombatLoadoutRows(equipmentSlots, equipmentNameOf);
  const skillLabels = resolveCombatSkillDisplay(upgrades, activeUpgradeIds, Number.MAX_SAFE_INTEGER).all
    .map((entry) => `${upgradeNameOf(entry.skillId)}×${entry.stacks}${entry.active ? '［激活］' : ''}`);
  return {
    equipmentRows,
    skillRows: resolveTextRows(skillLabels, 4),
  };
}
