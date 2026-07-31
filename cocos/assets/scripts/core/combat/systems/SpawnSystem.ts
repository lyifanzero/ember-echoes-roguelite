import { A0_CONTRACT } from '../../../content/content-registry';
import type { CombatWorld } from '../CombatWorld';

export class SpawnSystem {
  public static primeInitialEnemies(world: CombatWorld): void {
    if (!world.autoSpawn) return;
    if (world.boss) {
      world.spawnAtEdge('boss');
      return;
    }
    for (let index = 0; index < A0_CONTRACT.initialEnemies; index++) {
      world.spawnAtEdge(index % 4 === 3 ? 'charger' : 'scavenger');
    }
  }

  public static update(world: CombatWorld, dt: number): void {
    if (!world.autoSpawn || world.stats.elapsed >= world.durationSeconds) {
      return;
    }
    if (!world.eliteSpawned && world.stats.elapsed >= world.eliteEverySeconds) {
      world.spawnAtEdge('elite');
      world.eliteSpawned = true;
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
    const isDefaultPool = world.enemyKinds.length === 2
      && world.enemyKinds[0] === 'scavenger'
      && world.enemyKinds[1] === 'charger';
    if (isDefaultPool) {
      const chargerChance = 0.08 + progress * 0.2;
      world.spawnAtEdge(world.random.next() < chargerChance ? 'charger' : 'scavenger');
      return;
    }
    const kind = world.enemyKinds[Math.floor(world.random.next() * world.enemyKinds.length)] ?? 'scavenger';
    world.spawnAtEdge(kind);
  }
}
