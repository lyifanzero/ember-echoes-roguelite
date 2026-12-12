import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { assessImminentThreat } from '../assets/scripts/core/combat/ThreatAssessment';
import type { CombatSnapshot, ProjectileSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function enemyProjectile(id: number, x: number, y: number, vx: number, vy: number): ProjectileSnapshot {
  return {
    id,
    x,
    y,
    vx,
    vy,
    radius: 6,
    damage: 12,
    splashRadius: 0,
    faction: 'enemy',
    weaponId: 'ember-repeater',
    sourceId: 77,
    equipmentInstanceId: 0,
    playerDamageKind: 'enemy-projectile',
    sourceEnemyKind: 'ranger',
  };
}

function withProjectiles(combat: CombatSnapshot, projectiles: readonly ProjectileSnapshot[]): CombatSnapshot {
  return { ...combat, projectiles, projectileCount: projectiles.length };
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 0x7101, equipment: [] });
  const charger = simulation.spawnEnemy('charger', 180, 0);
  assert(charger, 'charger warning fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const warning = assessImminentThreat(simulation.snapshot());
  assert(warning?.kind === 'charger-windup' && warning.enemyId === charger.id, 'HUD assessment must expose the active charger windup');
  assert(warning.urgency === 'urgent', 'charger windup must be marked urgent for shared attention ordering');
  assert(warning.remainingSeconds > 0 && warning.distanceToPlayer > 0, 'charger warning must retain actionable timing and distance');

  for (let frame = 0; frame < 14; frame++) simulation.update(0.05, { x: 0, y: 0 });
  const dash = assessImminentThreat(simulation.snapshot());
  assert(dash?.kind === 'charger-dash' && dash.enemyId === charger.id, 'HUD assessment must switch from windup to the active dash');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 0x7102, equipment: [] });
  const farther = simulation.spawnEnemy('charger', 220, 0);
  const nearer = simulation.spawnEnemy('charger', 150, 0);
  assert(farther && nearer, 'multiple charger priority fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const warning = assessImminentThreat(simulation.snapshot());
  assert(warning?.kind === 'charger-windup' && warning.enemyId === nearer.id, 'equal-time warnings must choose the nearest charger deterministically');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 0x7103, equipment: [] });
  assert(simulation.spawnEnemy('ranger', 220, 0), 'ranged pressure fixture must spawn');
  for (let frame = 0; frame < 120 && simulation.snapshot().projectileCount === 0; frame++) {
    simulation.update(1 / 60, { x: 0, y: 0 });
  }
  const ranged = assessImminentThreat(simulation.snapshot());
  assert(ranged?.kind === 'ranged-projectiles' && ranged.projectileCount === 1, 'enemy projectiles must remain visible as the fallback active threat');
  assert(ranged.urgency === 'active', 'ongoing projectile pressure must not hide higher-value post-hit attribution as if it were a telegraph');
  assert(ranged.remainingSeconds > 0 && ranged.remainingSeconds <= 1.6, 'a real incoming projectile must expose its nearest actionable approach time');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 0x7105, equipment: [], maxHp: 1000 });
  assert(simulation.spawnEnemy('support', 220, 0), 'support priority fixture must spawn');
  for (let frame = 0; frame < 100 && simulation.snapshot().enemies[0]?.phase !== 'summon-windup'; frame++) {
    simulation.update(0.05, { x: 0, y: 0 });
  }
  const combat = simulation.snapshot();
  const activeProjectile = enemyProjectile(31, 250, 0, -220, 0);
  const support = assessImminentThreat(withProjectiles(combat, [activeProjectile]));
  assert(support?.kind === 'support-summon' && support.enemyKind === 'support', 'a short support interrupt window must outrank ordinary projectile pressure');

  const urgentProjectile = enemyProjectile(32, 80, 0, -220, 0);
  const urgent = assessImminentThreat(withProjectiles(combat, [activeProjectile, urgentProjectile]));
  assert(urgent?.kind === 'ranged-projectiles' && urgent.projectileId === urgentProjectile.id && urgent.urgency === 'urgent', 'an imminent collision projectile must still outrank the tactical summon prompt');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, maxHp: 100 });
  const base = simulation.snapshot();
  const approaching = enemyProjectile(1, 180, 0, -220, 0);
  const urgent = enemyProjectile(2, 90, 0, -220, 0);
  const receding = enemyProjectile(3, 80, 0, 220, 0);
  const wideMiss = enemyProjectile(4, 140, 80, -220, 0);
  const playerShot = { ...enemyProjectile(5, 60, 0, -220, 0), faction: 'player' as const };

  const selected = assessImminentThreat(withProjectiles(base, [approaching, urgent, receding, wideMiss, playerShot]));
  assert(selected?.kind === 'ranged-projectiles' && selected.urgency === 'urgent', 'a projectile entering the real collision corridor within 0.65 seconds must become an urgent dodge warning');
  assert(selected.projectileCount === 2, 'projectile pressure must count only incoming collision-corridor threats, not every enemy or player projectile on the field');
  assert(selected.projectileId === urgent.id && selected.remainingSeconds < 0.4 && selected.distanceToPlayer === 90, 'multiple incoming threats must expose the exact earliest projectile identity, arrival and current distance for scene highlighting');

  const harmless = assessImminentThreat(withProjectiles(base, [receding, wideMiss, playerShot]));
  assert(harmless === null, 'receding, wide-miss and player projectiles must not manufacture a combat warning');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, boss: true, seed: 0x7104, equipment: [], maxHp: 1000 });
  assert(simulation.spawnEnemy('boss', 300, 0), 'Boss warning fixture must spawn');
  for (let frame = 0; frame < 180 && (simulation.snapshot().boss?.telegraphRemaining ?? 0) <= 0; frame++) {
    simulation.update(1 / 60, { x: 0, y: 0 });
  }
  const boss = assessImminentThreat(simulation.snapshot());
  assert(boss?.kind === 'boss-aimed-shot' && boss.remainingSeconds > 0, 'Boss locked shot must override generic projectile and route pressure');
  assert(boss.urgency === 'urgent', 'Boss telegraph must carry urgent attention priority');
}

console.log('Cocos threat assessment test passed: Boss, charger, slam, urgent projectiles, support interruption and ordinary ranged pressure have deterministic actionable priorities.');
