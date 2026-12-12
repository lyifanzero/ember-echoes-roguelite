import { A0_CONTRACT } from '../../../content/content-registry';
import type { CombatWorld } from '../CombatWorld';
import { resolveSpawnInterval } from '../SpawnPressure';

export class SpawnSystem {
  public static primeInitialEnemies(world: CombatWorld): void {
    if (!world.autoSpawn) return;
    if (world.boss) {
      world.spawnAtEdge('boss');
      return;
    }
    const waveKinds = this.waveKinds(world);
    const defaultPool = this.isDefaultPool(waveKinds);
    const signatureKinds = waveKinds.filter((kind) => kind !== 'scavenger' && kind !== 'charger');
    for (let index = 0; index < A0_CONTRACT.initialEnemies; index++) {
      const kind = defaultPool
        ? index % 4 === 3 ? 'charger' : 'scavenger'
        : index === 0 && signatureKinds.length > 0
          ? signatureKinds[Math.floor(world.random.next() * signatureKinds.length)] ?? 'ranger'
          : index % 4 === 0 && waveKinds.includes('charger')
            ? 'charger'
            : waveKinds.includes('scavenger') ? 'scavenger' : waveKinds[0] ?? 'scavenger';
      world.spawnAtEdge(kind);
    }
  }

  public static update(world: CombatWorld, dt: number): void {
    if (!world.autoSpawn || world.stats.elapsed >= world.durationSeconds) {
      return;
    }
    // Boss stages are primed once in the constructor. Normal wave spawning must
    // stay disabled for the whole stage, including after the Boss is defeated.
    if (world.boss) return;
    if (!world.eliteSpawned && world.stats.elapsed >= world.eliteEverySeconds) {
      const elite = world.spawnAtEdge('elite');
      world.eliteSpawned = elite !== null;
      if (elite) world.events.push({ type: 'elite-spawned', enemyId: elite.id, x: elite.x, y: elite.y });
    }
    world.spawnCooldown -= dt;
    if (world.spawnCooldown > 0) {
      return;
    }
    const progress = world.stats.elapsed / world.durationSeconds;
    world.spawnCooldown = resolveSpawnInterval(progress, world.spawnRateMultiplier);
    // Elite and Boss ids describe encounter eligibility, not ordinary wave
    // members. They are spawned only by their dedicated encounter rules.
    world.spawnAtEdge(this.pickWaveKind(world, this.waveKinds(world), progress));
  }

  private static waveKinds(world: CombatWorld) {
    return world.enemyKinds.filter((kind) => kind !== 'elite' && kind !== 'boss');
  }

  private static isDefaultPool(waveKinds: readonly string[]): boolean {
    return waveKinds.length === 2 && waveKinds[0] === 'scavenger' && waveKinds[1] === 'charger';
  }

  private static pickWaveKind(world: CombatWorld, waveKinds: readonly typeof world.enemyKinds[number][], progress: number) {
    if (this.isDefaultPool(waveKinds)) {
      const chargerChance = 0.08 + progress * 0.2;
      return world.random.next() < chargerChance ? 'charger' as const : 'scavenger' as const;
    }
    return waveKinds[Math.floor(world.random.next() * waveKinds.length)] ?? 'scavenger';
  }
}
