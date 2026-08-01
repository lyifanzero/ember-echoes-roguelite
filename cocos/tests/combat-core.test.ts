import { EMBER_REPEATER } from '../assets/scripts/content/content-registry';
import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import type { EquipmentId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function approximatelyEqual(actual: number, expected: number, tolerance = 0.0001): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

function deterministicSummary(seed: number, equipment: EquipmentId[]) {
  const simulation = new CombatSimulation({ seed, equipment });
  for (let frame = 0; frame < 360; frame++) {
    const angle = frame < 120 ? 0 : frame < 240 ? Math.PI / 2 : Math.PI;
    simulation.update(1 / 60, { x: Math.cos(angle), y: Math.sin(angle) });
  }
  const eventCount = simulation.consumeEvents().length;
  return {
    seed,
    equipment,
    elapsed: Number(simulation.stats.elapsed.toFixed(4)),
    kills: simulation.stats.kills,
    shotsFired: simulation.stats.shotsFired,
    hits: simulation.stats.hits,
    damageDealt: Number(simulation.stats.damageDealt.toFixed(3)),
    damageTaken: Number(simulation.stats.damageTaken.toFixed(3)),
    hp: Number(simulation.player.hp.toFixed(3)),
    enemies: simulation.enemyCount,
    projectiles: simulation.projectileCount,
    eventCount,
  };
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 1 });
  simulation.spawnEnemy('scavenger', 200, 0);
  simulation.update(0.01, { x: 0, y: 0 });
  let projectileVelocityX = Number.NaN;
  let projectileVelocityY = Number.NaN;
  simulation.visitProjectiles((projectile) => {
    projectileVelocityX = projectile.vx;
    projectileVelocityY = projectile.vy;
  });
  assert(Number.isFinite(projectileVelocityX), 'auto-targeting should fire when an enemy is in range');
  assert(projectileVelocityX > 0, 'the projectile should travel toward the target');
  assert(approximatelyEqual(projectileVelocityY, 0), 'precision must not add angular spread');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 8 });
  for (let index = 0; index < 100; index++) {
    const damage = simulation.sampleRepeaterDamage();
    assert(damage <= EMBER_REPEATER.damageMax, 'damage roll must not exceed the weapon maximum');
    assert(damage >= 16.2, 'cat precision should raise the damage floor instead of changing aim');
  }
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, enemyCapacity: 2 });
  assert(simulation.spawnEnemy('scavenger', 100, 100), 'first pooled enemy should spawn');
  assert(simulation.spawnEnemy('charger', -100, 100), 'second pooled enemy should spawn');
  assert(simulation.spawnEnemy('scavenger', 0, -100) === null, 'fixed pool must reject overflow');
  assert(simulation.enemyCount === 2, 'pool count should remain capped');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, enemyCapacity: 1, projectileCapacity: 1 });
  assert(simulation.spawnEnemy('scavenger', 40, 0), 'bounded performance fixture should acquire its enemy slot');
  assert(simulation.spawnEnemy('charger', 80, 0) === null, 'enemy pool should reject over-capacity spawns');
  const performance = simulation.snapshot().performance;
  assert(performance.peakEnemyCount === 1 && performance.enemyPoolRejections === 1, 'combat snapshot should expose enemy pool peak and rejection metrics');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 4 });
  const scavenger = simulation.spawnEnemy('scavenger', 180, 40);
  const charger = simulation.spawnEnemy('charger', -180, -40);
  assert(scavenger && charger, 'both enemy archetypes should spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  assert(scavenger.phase === 'approach', 'scavenger should remain a continuous chaser');
  assert(charger.phase === 'windup', 'charger should telegraph before dashing');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 2 });
  simulation.spawnEnemy('scavenger', 110, 0);
  for (let frame = 0; frame < 240; frame++) {
    simulation.update(1 / 60, { x: 0, y: 0 });
  }
  assert(simulation.stats.shotsFired > 0, 'repeater should fire during combat');
  assert(simulation.stats.hits > 0, 'auto-targeted projectiles should hit');
  assert(simulation.stats.kills === 1, 'the combined loadout should kill the test enemy');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: false,
    seed: 3,
    equipment: ['sentry-node'],
  });
  simulation.spawnEnemy('scavenger', 120, 0);
  for (let frame = 0; frame < 180; frame++) {
    simulation.update(1 / 60, { x: 0, y: 0 });
  }
  let turretCount = 0;
  simulation.visitTurrets(() => turretCount++);
  assert(turretCount > 0, 'sentry equipment should deploy a visible fixed turret');
  assert(simulation.stats.shotsFired > 0, 'the deployed turret should independently auto-target enemies');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: false,
    equipment: ['twin-arc'],
  });
  simulation.spawnEnemy('charger', 220, 0);
  simulation.update(0.01, { x: 0, y: 0 });
  assert(simulation.projectileCount === 2, 'twin arc should fire two physical projectiles');
}

{
  const actual = JSON.stringify([
    deterministicSummary(0xa100123, ['ember-repeater', 'star-ring-blade']),
    deterministicSummary(0xa100456, ['twin-arc', 'pulse-coil']),
    deterministicSummary(0xa100789, ['sentry-node', 'crystal-shield']),
  ]);
  const expected = JSON.stringify([
    {
      seed: 0xa100123,
      equipment: ['ember-repeater', 'star-ring-blade'],
      elapsed: 6,
      kills: 5,
      shotsFired: 16,
      hits: 16,
      damageDealt: 285.199,
      damageTaken: 12,
      hp: 88,
      enemies: 5,
      projectiles: 0,
      eventCount: 39,
    },
    {
      seed: 0xa100456,
      equipment: ['twin-arc', 'pulse-coil'],
      elapsed: 6,
      kills: 4,
      shotsFired: 16,
      hits: 13,
      damageDealt: 200,
      damageTaken: 24,
      hp: 76,
      enemies: 6,
      projectiles: 3,
      eventCount: 40,
    },
    {
      seed: 0xa100789,
      equipment: ['sentry-node', 'crystal-shield'],
      elapsed: 6,
      kills: 1,
      shotsFired: 7,
      hits: 6,
      damageDealt: 54,
      damageTaken: 6,
      hp: 94,
      enemies: 9,
      projectiles: 1,
      eventCount: 15,
    },
  ]);
  assert(actual === expected, 'fixed seed combat summaries must remain equivalent after system splitting');
}

console.log('Cocos combat core test passed: targeting, precision, pools, enemies, four attacks and deployment.');
