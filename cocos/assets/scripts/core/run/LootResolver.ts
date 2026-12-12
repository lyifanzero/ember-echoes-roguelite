import { LOOT } from '../../content/loot';
import { EQUIPMENT } from '../../content/content-registry';
import { SeededRandom } from '../math';
import type { CargoId, EquipmentId, RewardId } from '../contracts/ids';
import type { EquipmentProgression } from '../types';

export interface LootOffer {
  offerId: RewardId;
  cargoId: CargoId;
  choices: readonly CargoId[];
  sealed: true;
}

export interface EquipmentOffer {
  offerId: RewardId;
  choices: readonly EquipmentId[];
  elite: boolean;
}

export interface EquipmentLootContext {
  unlockedEquipment: readonly EquipmentId[];
  equipmentSlots: readonly (EquipmentProgression & { equipmentId: EquipmentId })[];
  seenEquipment: readonly EquipmentId[];
}

export class LootResolver {
  public static resolveSealedCargo(seed: number, stage: number, luck = 0, elite = false): LootOffer {
    const random = new SeededRandom(seed + stage * 1013 + (elite ? 701 : 0));
    const weighted = LOOT.filter((item) => elite || item.rarity !== 'relic');
    const first = weighted[Math.floor(random.next() * weighted.length)] ?? LOOT[0];
    if (!elite) {
      return { offerId: `cargo-${seed}-${stage}` as RewardId, cargoId: first.id, choices: [first.id], sealed: true };
    }
    const secondPool = weighted.filter((item) => item.id !== first.id);
    const second = secondPool[Math.floor(random.next() * secondPool.length)] ?? LOOT[1];
    const luckyChoice = luck >= 0.2 && random.next() < luck ? LOOT.find((item) => item.rarity === 'relic') : undefined;
    const choices = luckyChoice ? [first.id, luckyChoice.id] : [first.id, second.id];
    return { offerId: `elite-cargo-${seed}-${stage}` as RewardId, cargoId: choices[0], choices, sealed: true };
  }

  public static resolveEquipment(seed: number, stage: number, elite = false, context?: EquipmentLootContext): EquipmentOffer {
    const random = new SeededRandom(seed + stage * 613 + (elite ? 947 : 0));
    const unlocked = context?.unlockedEquipment ?? EQUIPMENT.slice(0, 6).map((item) => item.id);
    const pool = EQUIPMENT.map((item) => item.id).filter((id) => unlocked.includes(id));
    const slots = context?.equipmentSlots ?? [];
    const equippedIds = new Set(slots.map((slot) => slot.equipmentId));
    const full = slots.length >= 6;
    const discoveryPool = full ? [] : pool.filter((id) => !equippedIds.has(id));
    const calibratable = slots.filter((slot) => slot.level < 5);
    const highestLevel = calibratable.reduce((level, slot) => Math.max(level, slot.level), 0);
    const calibrationPool = [...new Set(calibratable.filter((slot) => slot.level === highestLevel).map((slot) => slot.equipmentId))];
    const firstPool = elite && discoveryPool.length > 0
      ? discoveryPool
      : elite && calibrationPool.length > 0
        ? calibrationPool
        : pool;
    const firstId = this.pickEquipment(firstPool, stage, context?.seenEquipment ?? [], random) ?? pool[0] ?? EQUIPMENT[0].id;
    const preferredSecond = elite ? calibrationPool.filter((id) => id !== firstId) : [];
    const secondPool = (preferredSecond.length > 0 ? preferredSecond : pool.filter((id) => id !== firstId));
    const secondId = this.pickEquipment(secondPool, stage, context?.seenEquipment ?? [], random) ?? pool.find((id) => id !== firstId) ?? firstId;
    return {
      offerId: `equipment-${seed}-${stage}-${elite ? 'elite' : 'common'}` as RewardId,
      choices: firstId === secondId ? [firstId] : [firstId, secondId],
      elite,
    };
  }

  private static pickEquipment(pool: readonly EquipmentId[], stage: number, seen: readonly EquipmentId[], random: SeededRandom): EquipmentId | null {
    if (pool.length === 0) return null;
    const introductionStage: Partial<Record<EquipmentId, number>> = {
      'rift-railgun': 3,
      'slag-shotgun': 4,
      'forge-sprayer': 6,
      'arc-coil': 7,
    };
    const weights = pool.map((id) => {
      const introduction = introductionStage[id];
      const stageWeight = introduction === undefined ? 1 : stage >= introduction ? 1.6 : 0.45;
      const discoveryWeight = seen.includes(id) ? 1 : 3;
      return stageWeight * discoveryWeight;
    });
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = random.next() * total;
    for (let index = 0; index < pool.length; index++) {
      roll -= weights[index];
      if (roll <= 0) return pool[index];
    }
    return pool[pool.length - 1];
  }
}
