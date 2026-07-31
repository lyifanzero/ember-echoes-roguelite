import { LOOT } from '../../content/loot';
import { SeededRandom } from '../math';
import type { CargoId } from '../contracts/ids';

export interface LootOffer {
  offerId: string;
  cargoId: CargoId;
  choices: readonly CargoId[];
  sealed: true;
}

export class LootResolver {
  public static resolveSealedCargo(seed: number, stage: number, luck = 0, elite = false): LootOffer {
    const random = new SeededRandom(seed + stage * 1013 + (elite ? 701 : 0));
    const weighted = LOOT.filter((item) => elite || item.rarity !== 'relic');
    const first = weighted[Math.floor(random.next() * weighted.length)] ?? LOOT[0];
    if (!elite) {
      return { offerId: `cargo-${seed}-${stage}`, cargoId: first.id, choices: [first.id], sealed: true };
    }
    const secondPool = weighted.filter((item) => item.id !== first.id);
    const second = secondPool[Math.floor(random.next() * secondPool.length)] ?? LOOT[1];
    const luckyChoice = luck >= 0.2 && random.next() < luck ? LOOT.find((item) => item.rarity === 'relic') : undefined;
    const choices = luckyChoice ? [first.id, luckyChoice.id] : [first.id, second.id];
    return { offerId: `elite-cargo-${seed}-${stage}`, cargoId: choices[0], choices, sealed: true };
  }
}
