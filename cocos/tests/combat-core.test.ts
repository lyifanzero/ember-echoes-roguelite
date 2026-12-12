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
  const simulation = new CombatSimulation({ autoSpawn: false });
  assert(simulation.snapshot().eliteEncounter.state === 'not-planned' && simulation.snapshot().eliteEncounter.arrivalSeconds === null, 'a stage without an elite schedule must expose an explicit not-planned encounter state');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: true,
    seed: 0xe11e0001,
    maxHp: 10000,
    equipment: [],
    durationSeconds: 24,
    enemyKinds: ['scavenger', 'charger', 'ranger', 'elite'],
    eliteEverySeconds: 6,
  });
  assert(simulation.snapshot().eliteEncounter.state === 'scheduled' && simulation.snapshot().eliteEncounter.arrivalSeconds === 6, 'an elite-enabled stage must expose its factual schedule before arrival');
  const eliteIds = new Set<number>();
  for (let frame = 0; frame < 480; frame++) {
    simulation.update(0.05, { x: 1, y: 0 });
    for (const enemy of simulation.snapshot().enemies) {
      if (enemy.kind === 'elite') eliteIds.add(enemy.id);
    }
  }
  assert(eliteIds.size === 1, `elite-enabled stages should schedule exactly one elite instead of leaking it into ordinary waves (seen=${eliteIds.size})`);
  assert(['active', 'resolved'].includes(simulation.snapshot().eliteEncounter.state), 'a successfully spawned elite must leave the scheduled state');
  assert(simulation.snapshot().enemies.every((enemy) => enemy.kind !== 'boss'), 'Boss ids must never leak into an ordinary wave pool');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: true,
    seed: 0xe11e0002,
    maxHp: 1000,
    equipment: [],
    enemyCapacity: 1,
    durationSeconds: 5,
    enemyKinds: ['scavenger', 'elite'],
    eliteEverySeconds: 0.01,
  });
  const initialEnemy = simulation.snapshot().enemies[0];
  assert(initialEnemy?.kind === 'scavenger', 'retry fixture should begin with a full ordinary enemy pool');
  simulation.update(0.05, { x: 0, y: 0 });
  assert(simulation.snapshot().enemies.every((enemy) => enemy.kind !== 'elite'), 'full pool should reject the first elite attempt');
  assert(simulation.snapshot().eliteEncounter.state === 'scheduled', 'a rejected elite spawn must remain scheduled instead of falsely reporting arrival');
  assert(!simulation.consumeEvents().some((event) => event.type === 'elite-spawned'), 'a rejected pool acquire must not publish a false elite arrival');
  assert(simulation.damageEnemy(initialEnemy.id, 9999), 'retry fixture should free the occupied pool slot');
  simulation.consumeEvents();
  simulation.update(0.05, { x: 0, y: 0 });
  const elite = simulation.snapshot().enemies.find((enemy) => enemy.kind === 'elite');
  assert(elite && simulation.snapshot().eliteEncounter.state === 'active', 'failed elite acquire must retry once capacity becomes available and then report the active encounter');
  const arrivalEvents = simulation.consumeEvents().filter((event) => event.type === 'elite-spawned');
  assert(arrivalEvents.length === 1 && arrivalEvents[0]?.enemyId === elite.id, 'successful retry must publish exactly one arrival fact for the acquired elite entity');
  simulation.update(0.05, { x: 0, y: 0 });
  assert(!simulation.consumeEvents().some((event) => event.type === 'elite-spawned'), 'an active planned elite must never publish a second arrival fact');
  assert(simulation.damageEnemy(elite.id, 9999), 'elite lifecycle fixture must be able to resolve the spawned elite');
  assert(simulation.snapshot().eliteEncounter.state === 'resolved' && !simulation.snapshot().elitePresent, 'defeating the scheduled elite must retain a resolved state after its body leaves the battlefield');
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
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 44, equipment: [] });
  const scavenger = simulation.spawnEnemy('scavenger', 0, 0);
  assert(scavenger, 'contact attribution fixture should spawn its attacker');
  simulation.update(0.01, { x: 0, y: 0 });
  const contact = simulation.consumeEvents().find((event) => event.type === 'player-hit');
  assert(contact?.type === 'player-hit', 'enemy contact should produce a player-hit event');
  assert(contact.source.kind === 'contact' && contact.source.enemyKind === 'scavenger' && contact.source.enemyId === scavenger.id, 'contact damage must retain the exact attacker in the core event');
  const contactSnapshot = simulation.snapshot();
  assert(contactSnapshot.lastDamage?.kind === 'contact' && contactSnapshot.damageSources[0]?.enemyKind === 'scavenger', 'combat snapshot should retain recent and accumulated contact attribution');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 45, equipment: [], maxHp: 1000 });
  const ranger = simulation.spawnEnemy('ranger', 150, 0);
  assert(ranger, 'projectile attribution fixture should spawn its attacker');
  const events = [];
  for (let frame = 0; frame < 180; frame++) {
    simulation.update(1 / 60, { x: 0, y: 0 });
    events.push(...simulation.consumeEvents());
  }
  const projectileHit = events.find((event) => event.type === 'player-hit');
  assert(projectileHit?.type === 'player-hit', 'enemy projectile should eventually hit the stationary player');
  assert(projectileHit.source.kind === 'enemy-projectile' && projectileHit.source.enemyKind === 'ranger' && projectileHit.source.enemyId === ranger.id, 'projectile damage must retain the firing enemy after leaving its body');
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
      kills: 6,
      shotsFired: 16,
      hits: 16,
      damageDealt: 240,
      damageTaken: 12,
      hp: 88,
      enemies: 4,
      projectiles: 0,
      eventCount: 42,
    },
    {
      seed: 0xa100456,
      equipment: ['twin-arc', 'pulse-coil'],
      elapsed: 6,
      kills: 4,
      shotsFired: 16,
      hits: 13,
      damageDealt: 196,
      damageTaken: 24,
      hp: 76,
      enemies: 6,
      projectiles: 3,
      eventCount: 43,
    },
    {
      seed: 0xa100789,
      equipment: ['sentry-node', 'crystal-shield'],
      elapsed: 6,
      kills: 0,
      shotsFired: 7,
      hits: 7,
      damageDealt: 63,
      damageTaken: 6,
      hp: 94,
      enemies: 10,
      projectiles: 0,
      eventCount: 17,
    },
  ]);
  assert(actual === expected, `fixed seed combat summaries must preserve gameplay values and count the new telegraph facts exactly\nactual=${actual}\nexpected=${expected}`);
}

console.log('Cocos combat core test passed: targeting, precision, pools, enemies, four attacks and deployment.');
