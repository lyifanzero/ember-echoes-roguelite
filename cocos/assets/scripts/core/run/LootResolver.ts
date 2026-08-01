import { LOOT } from '../../content/loot';
import { EQUIPMENT } from '../../content/content-registry';
import { SeededRandom } from '../math';
import type { CargoId, EquipmentId, RewardId } from '../contracts/ids';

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

  public static resolveEquipment(seed: number, stage: number, elite = false): EquipmentOffer {
    const random = new SeededRandom(seed + stage * 613 + (elite ? 947 : 0));
    const pool = EQUIPMENT.slice(0, 6);
    const first = pool[Math.floor(random.next() * pool.length)] ?? pool[0];
    const secondPool = pool.filter((item) => item.id !== first.id);
    const second = secondPool[Math.floor(random.next() * secondPool.length)] ?? pool[1];
    return {
      offerId: `equipment-${seed}-${stage}-${elite ? 'elite' : 'common'}` as RewardId,
      choices: [first.id, second.id],
      elite,
    };
  }
}
