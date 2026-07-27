import { A0_CONTRACT } from '../../../content/content-registry';
import type { CombatWorld } from '../CombatWorld';

export class SpawnSystem {
  public static primeInitialEnemies(world: CombatWorld): void {
    if (!world.autoSpawn) return;
    for (let index = 0; index < A0_CONTRACT.initialEnemies; index++) {
      world.spawnAtEdge(index % 4 === 3 ? 'charger' : 'scavenger');
    }
  }

  public static update(world: CombatWorld, dt: number): void {
    if (!world.autoSpawn || world.stats.elapsed >= world.durationSeconds) {
      return;
    }
    world.spawnCooldown -= dt;
    if (world.spawnCooldown > 0) {
      return;
    }
    const progress = world.stats.elapsed / world.durationSeconds;
    world.spawnCooldown = Math.max(
      A0_CONTRACT.spawnIntervalFloor,
      A0_CONTRACT.spawnIntervalStart * (1 - progress * 0.72),
    ) / world.spawnRateMultiplier;
    const chargerChance = 0.08 + progress * 0.2;
    world.spawnAtEdge(world.random.next() < chargerChance ? 'charger' : 'scavenger');
  }
}

