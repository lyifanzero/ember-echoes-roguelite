import type { EquipmentId } from '../core/contracts/ids';

export interface EquipmentUnlockDefinition {
  equipmentId: EquipmentId;
  requiredSuccessfulReturns: number;
  title: string;
  description: string;
}

export const EQUIPMENT_UNLOCKS: readonly EquipmentUnlockDefinition[] = Object.freeze([
  { equipmentId: 'rift-railgun', requiredSuccessfulReturns: 1, title: '裂隙重炮研究', description: '完成第一次成功返航后解锁。' },
  { equipmentId: 'slag-shotgun', requiredSuccessfulReturns: 2, title: '近距破阵研究', description: '累计两次成功返航后解锁。' },
  { equipmentId: 'forge-sprayer', requiredSuccessfulReturns: 3, title: '熔炉压力研究', description: '累计三次成功返航后解锁。' },
  { equipmentId: 'arc-coil', requiredSuccessfulReturns: 4, title: '电弧网络研究', description: '累计四次成功返航后解锁。' },
]);

export function resolveEquipmentUnlocks(runsCompleted: number): EquipmentId[] {
  return EQUIPMENT_UNLOCKS
    .filter((definition) => runsCompleted >= definition.requiredSuccessfulReturns)
    .map((definition) => definition.equipmentId);
}

export function findNextEquipmentUnlock(runsCompleted: number, unlocked: readonly EquipmentId[]): EquipmentUnlockDefinition | null {
  return EQUIPMENT_UNLOCKS.find((definition) => !unlocked.includes(definition.equipmentId) && definition.requiredSuccessfulReturns > runsCompleted) ?? null;
}
