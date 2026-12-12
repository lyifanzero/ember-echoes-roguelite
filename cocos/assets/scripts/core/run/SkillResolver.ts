import { EQUIPMENT, UPGRADES } from '../../content/content-registry';
import type { EquipmentFamily, SkillOfferRole } from '../contracts/content-schema';
import type { BuildSnapshot, BuildStatSourceSnapshot } from '../contracts/snapshots';
import type { EquipmentId, SkillId } from '../contracts/ids';
import { deriveSeed, SeededRandom } from '../math';
import { resolveEquipmentTuning } from '../combat/EquipmentSpecialization';

export interface ResolvedSkillEffects {
  maxHpFlat: number;
  moveSpeedMultiplier: number;
  damageMultiplier: number;
  fireRateMultiplier: number;
  damageReductionFlat: number;
  equipmentDamageMultipliers: Partial<Record<EquipmentId, number>>;
  healOnKill: number;
  lowHealthThreshold: number;
  lowHealthDamageMultiplier: number;
  sources: BuildStatSourceSnapshot[];
}

export interface SkillChoiceSlot {
  role: SkillOfferRole;
  skillId: SkillId;
}

export type SkillChoicePreviewStat =
  | 'max-hp'
  | 'move-speed'
  | 'damage'
  | 'fire-rate'
  | 'damage-reduction'
  | 'equipment-damage'
  | 'heal-on-kill'
  | 'low-health-threshold'
  | 'low-health-damage';

export interface SkillChoicePreviewChange {
  stat: SkillChoicePreviewStat;
  before: number;
  after: number;
  equipmentId?: EquipmentId;
}

export interface SkillChoicePreview {
  skillId: SkillId;
  currentStacks: number;
  nextStacks: number;
  relatedEquipmentIds: readonly EquipmentId[];
  changes: readonly SkillChoicePreviewChange[];
}

export interface SkillDisplayEntry {
  skillId: SkillId;
  stacks: number;
  latest: boolean;
  active: boolean;
}

export interface CombatSkillDisplay {
  visible: readonly SkillDisplayEntry[];
  all: readonly SkillDisplayEntry[];
  hiddenCount: number;
}

export function resolveCombatSkillDisplay(
  skillIds: readonly SkillId[],
  activeSkillIds: readonly SkillId[],
  visibleLimit = 2,
): CombatSkillDisplay {
  const counts = new Map<SkillId, number>();
  const lastIndexes = new Map<SkillId, number>();
  skillIds.forEach((skillId, index) => {
    counts.set(skillId, (counts.get(skillId) ?? 0) + 1);
    lastIndexes.set(skillId, index);
  });
  const active = new Set(activeSkillIds);
  const all = [...counts.entries()]
    .map(([skillId, stacks]) => ({
      skillId,
      stacks,
      latest: lastIndexes.get(skillId) === skillIds.length - 1,
      active: active.has(skillId),
    }))
    .sort((left, right) => Number(right.active) - Number(left.active)
      || Number(right.latest) - Number(left.latest)
      || (lastIndexes.get(right.skillId) ?? 0) - (lastIndexes.get(left.skillId) ?? 0));
  const limit = Math.max(0, Math.floor(visibleLimit));
  return {
    visible: all.slice(0, limit),
    all,
    hiddenCount: Math.max(0, all.length - limit),
  };
}

export function equipmentFamiliesFor(equipmentIds: readonly EquipmentId[]): Set<EquipmentFamily> {
  const families = new Set<EquipmentFamily>();
  for (const equipmentId of equipmentIds) {
    const definition = EQUIPMENT.find((item) => item.id === equipmentId);
    for (const family of definition?.families ?? []) families.add(family);
  }
  return families;
}

export function resolveSkillChoiceSlots(
  runSeed: number,
  level: number,
  equipmentIds: readonly EquipmentId[],
  selectedSkills: readonly SkillId[],
): readonly SkillChoiceSlot[] {
  const random = new SeededRandom(deriveSeed(runSeed, level, 'upgrade'));
  const equippedFamilies = equipmentFamiliesFor(equipmentIds);
  const general = UPGRADES.filter((skill) => skill.role === 'general');
  const synergy = UPGRADES.filter((skill) => skill.role === 'equipment-synergy'
    && skill.synergyFamilies?.some((family) => equippedFamilies.has(family)));
  const directions = UPGRADES.filter((skill) => skill.role === 'new-direction');
  const unseenDirections = directions.filter((skill) => !selectedSkills.includes(skill.id));
  const chosen = new Set<SkillId>();
  const take = (pool: typeof UPGRADES): SkillId => {
    const available = pool.filter((skill) => !chosen.has(skill.id));
    const candidates = available.length > 0 ? available : pool;
    const selected = candidates[Math.floor(random.next() * candidates.length)] ?? UPGRADES[0];
    chosen.add(selected.id);
    return selected.id;
  };
  return [
    { role: 'general', skillId: take(general) },
    { role: 'equipment-synergy', skillId: take(synergy.length > 0 ? synergy : general) },
    { role: 'new-direction', skillId: take(unseenDirections.length > 0 ? unseenDirections : directions) },
  ];
}

export function resolveSkillEffects(skillIds: readonly SkillId[], equipmentIds: readonly EquipmentId[]): ResolvedSkillEffects {
  const result: ResolvedSkillEffects = {
    maxHpFlat: 0,
    moveSpeedMultiplier: 1,
    damageMultiplier: 1,
    fireRateMultiplier: 1,
    damageReductionFlat: 0,
    equipmentDamageMultipliers: {},
    healOnKill: 0,
    lowHealthThreshold: 0,
    lowHealthDamageMultiplier: 1,
    sources: [],
  };
  for (const skillId of skillIds) {
    const skill = UPGRADES.find((item) => item.id === skillId);
    if (!skill) continue;
    const effect = skill.effects;
    if (effect.maxHpFlat) {
      result.maxHpFlat += effect.maxHpFlat;
      result.sources.push({ stat: 'max-hp', source: 'skill', sourceId: skillId, value: effect.maxHpFlat });
    }
    if (effect.moveSpeedMultiplier) {
      result.moveSpeedMultiplier *= effect.moveSpeedMultiplier;
      result.sources.push({ stat: 'move-speed', source: 'skill', sourceId: skillId, value: effect.moveSpeedMultiplier - 1 });
    }
    if (effect.damageMultiplier) {
      result.damageMultiplier *= effect.damageMultiplier;
      result.sources.push({ stat: 'damage', source: 'skill', sourceId: skillId, value: effect.damageMultiplier - 1 });
    }
    if (effect.fireRateMultiplier) {
      result.fireRateMultiplier *= effect.fireRateMultiplier;
      result.sources.push({ stat: 'fire-rate', source: 'skill', sourceId: skillId, value: effect.fireRateMultiplier - 1 });
    }
    if (effect.damageReductionFlat) {
      result.damageReductionFlat += effect.damageReductionFlat;
      result.sources.push({ stat: 'damage-reduction', source: 'skill', sourceId: skillId, value: effect.damageReductionFlat });
    }
    if (effect.equipmentDamageMultiplier && skill.synergyFamilies) {
      const damageFamilies = skill.equipmentDamageFamilies ?? skill.synergyFamilies;
      for (const equipmentId of equipmentIds) {
        const equipment = EQUIPMENT.find((item) => item.id === equipmentId);
        if (!equipment?.families.some((family) => damageFamilies.includes(family))) continue;
        result.equipmentDamageMultipliers[equipmentId] = (result.equipmentDamageMultipliers[equipmentId] ?? 1) * effect.equipmentDamageMultiplier;
      }
      result.sources.push({ stat: 'equipment-damage', source: 'skill', sourceId: skillId, value: effect.equipmentDamageMultiplier - 1 });
    }
    if (effect.healOnKill) {
      result.healOnKill += effect.healOnKill;
      result.sources.push({ stat: 'heal-on-kill', source: 'skill', sourceId: skillId, value: effect.healOnKill });
    }
    if (effect.lowHealthDamageMultiplier) {
      result.lowHealthThreshold = Math.max(result.lowHealthThreshold, effect.lowHealthThreshold ?? 0);
      result.lowHealthDamageMultiplier *= effect.lowHealthDamageMultiplier;
      result.sources.push({ stat: 'low-health-damage', source: 'skill', sourceId: skillId, value: effect.lowHealthDamageMultiplier - 1 });
    }
  }
  return result;
}

export function resolveSkillChoicePreview(
  skillId: SkillId,
  build: BuildSnapshot,
): SkillChoicePreview | null {
  const skill = UPGRADES.find((item) => item.id === skillId);
  if (!skill) return null;
  const equipmentIds = build.equipmentSlots
    .filter((slot): slot is NonNullable<typeof slot> => slot !== null)
    .map((slot) => slot.equipmentId);
  const currentStacks = build.upgrades.filter((chosenId) => chosenId === skillId).length;
  const relatedEquipmentIds = [...new Set(equipmentIds.filter((equipmentId) => {
    const equipment = EQUIPMENT.find((item) => item.id === equipmentId);
    return equipment?.families.some((family) => skill.synergyFamilies?.includes(family)) ?? false;
  }))];
  const changes: SkillChoicePreviewChange[] = [];
  const effect = skill.effects;
  if (effect.maxHpFlat) {
    const maxHpEquipmentMultiplier = build.equipmentSlots.reduce((multiplier, slot) => (
      slot ? multiplier * resolveEquipmentTuning(slot).maxHpMultiplier : multiplier
    ), 1);
    changes.push({
      stat: 'max-hp',
      before: build.stats.maxHp,
      after: build.stats.maxHp + effect.maxHpFlat * maxHpEquipmentMultiplier,
    });
  }
  if (effect.moveSpeedMultiplier) {
    changes.push({ stat: 'move-speed', before: build.stats.moveSpeed, after: build.stats.moveSpeed * effect.moveSpeedMultiplier });
  }
  if (effect.damageMultiplier) {
    changes.push({ stat: 'damage', before: build.stats.damageMultiplier, after: build.stats.damageMultiplier * effect.damageMultiplier });
  }
  if (effect.fireRateMultiplier) {
    changes.push({ stat: 'fire-rate', before: build.stats.fireRateMultiplier, after: build.stats.fireRateMultiplier * effect.fireRateMultiplier });
  }
  if (effect.damageReductionFlat) {
    changes.push({
      stat: 'damage-reduction',
      before: build.stats.damageReduction,
      after: Math.min(0.55, build.stats.damageReduction + effect.damageReductionFlat),
    });
  }
  if (effect.equipmentDamageMultiplier) {
    const damageFamilies = skill.equipmentDamageFamilies ?? skill.synergyFamilies ?? [];
    for (const equipmentId of [...new Set(equipmentIds)]) {
      const equipment = EQUIPMENT.find((item) => item.id === equipmentId);
      if (!equipment?.families.some((family) => damageFamilies.includes(family))) continue;
      const before = build.stats.equipmentDamageMultipliers.find((entry) => entry.equipmentId === equipmentId)?.multiplier ?? 1;
      changes.push({ stat: 'equipment-damage', equipmentId, before, after: before * effect.equipmentDamageMultiplier });
    }
  }
  if (effect.healOnKill) {
    changes.push({ stat: 'heal-on-kill', before: build.stats.healOnKill, after: build.stats.healOnKill + effect.healOnKill });
  }
  if (effect.lowHealthThreshold) {
    changes.push({
      stat: 'low-health-threshold',
      before: build.stats.lowHealthThreshold,
      after: Math.max(build.stats.lowHealthThreshold, effect.lowHealthThreshold),
    });
  }
  if (effect.lowHealthDamageMultiplier) {
    changes.push({
      stat: 'low-health-damage',
      before: build.stats.lowHealthDamageMultiplier,
      after: build.stats.lowHealthDamageMultiplier * effect.lowHealthDamageMultiplier,
    });
  }
  return {
    skillId,
    currentStacks,
    nextStacks: currentStacks + 1,
    relatedEquipmentIds,
    changes,
  };
}
