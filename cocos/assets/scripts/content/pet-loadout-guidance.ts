import type { EquipmentId, PetId } from '../core/contracts/ids';

export interface PetLoadoutGuidanceDefinition {
  petId: PetId;
  trigger: string;
  payoff: string;
  tradeoff: string;
  supportedEquipmentIds: readonly EquipmentId[];
  recommendedEquipmentIds: readonly [EquipmentId, EquipmentId];
}

export type PetLoadoutCoverage = 'empty' | 'inactive' | 'partial' | 'full';

export interface PetLoadoutCoverageSnapshot {
  coverage: PetLoadoutCoverage;
  selectedCount: number;
  supportedCount: number;
  supportedSelectedIds: readonly EquipmentId[];
}

export const PET_LOADOUT_GUIDANCE: readonly PetLoadoutGuidanceDefinition[] = Object.freeze([
  {
    petId: 'cat-scout',
    trigger: '同一目标持续锁定约 2.4 秒',
    payoff: '连弩、双铳、轨道枪伤害 +25%',
    tradeoff: '换目标失去进度 · 最大生命 -12',
    supportedEquipmentIds: Object.freeze(['ember-repeater', 'twin-arc', 'rift-railgun'] as const),
    recommendedEquipmentIds: Object.freeze(['ember-repeater', 'twin-arc'] as const),
  },
  {
    petId: 'dog-warden',
    trigger: '护盾吸收或炮塔命中累计 4 次',
    payoff: '强化下一次护盾承伤或炮塔射击',
    tradeoff: '无护盾/炮塔不能蓄能 · 移动 -8%',
    supportedEquipmentIds: Object.freeze(['crystal-shield', 'sentry-node'] as const),
    recommendedEquipmentIds: Object.freeze(['sentry-node', 'ember-repeater'] as const),
  },
  {
    petId: 'rabbit-scavenger',
    trigger: '持续有效移动约 3.2 秒',
    payoff: '下一轮连弩、双铳或轨道枪重复攻击',
    tradeoff: '受击清空节拍 · 最大生命 -20',
    supportedEquipmentIds: Object.freeze(['ember-repeater', 'twin-arc', 'rift-railgun'] as const),
    recommendedEquipmentIds: Object.freeze(['ember-repeater', 'twin-arc'] as const),
  },
]);

export function findPetLoadoutGuidance(petId: PetId): PetLoadoutGuidanceDefinition | null {
  return PET_LOADOUT_GUIDANCE.find((definition) => definition.petId === petId) ?? null;
}

export function supportsPetRuleEquipment(petId: PetId, equipmentId: EquipmentId): boolean {
  return findPetLoadoutGuidance(petId)?.supportedEquipmentIds.includes(equipmentId) ?? false;
}

export function resolvePetLoadoutCoverage(petId: PetId, selectedEquipmentIds: readonly EquipmentId[]): PetLoadoutCoverageSnapshot {
  const uniqueSelected = [...new Set(selectedEquipmentIds)];
  const supportedSelectedIds = uniqueSelected.filter((equipmentId) => supportsPetRuleEquipment(petId, equipmentId));
  return {
    coverage: uniqueSelected.length === 0
      ? 'empty'
      : supportedSelectedIds.length === 0
        ? 'inactive'
        : supportedSelectedIds.length === uniqueSelected.length
          ? 'full'
          : 'partial',
    selectedCount: uniqueSelected.length,
    supportedCount: supportedSelectedIds.length,
    supportedSelectedIds,
  };
}
