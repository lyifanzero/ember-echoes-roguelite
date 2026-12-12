import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { resolveCombatAttention } from '../assets/scripts/core/combat/CombatAttention';
import type { CombatSnapshot, ProjectileSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function withRecentDamage(combat: CombatSnapshot, amount = 12, ageSeconds = 0): CombatSnapshot {
  return {
    ...combat,
    player: { ...combat.player, hp: Math.max(1, combat.player.hp - amount) },
    lastDamage: {
      kind: 'enemy-projectile',
      enemyId: 77,
      enemyKind: 'ranger',
      x: combat.player.x + 100,
      y: combat.player.y,
      amount,
      atElapsed: combat.stats.elapsed - ageSeconds,
    },
  };
}

function withUrgentProjectile(combat: CombatSnapshot): CombatSnapshot {
  const projectile: ProjectileSnapshot = {
    id: 901,
    x: combat.player.x + 80,
    y: combat.player.y,
    vx: -220,
    vy: 0,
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
  return { ...combat, projectiles: [projectile], projectileCount: 1 };
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, maxHp: 100 });
  assert(resolveCombatAttention(simulation.snapshot()) === null, 'an empty safe battle must not manufacture an attention item');
  simulation.damagePlayer(20);
  const attention = resolveCombatAttention(simulation.snapshot());
  assert(attention?.kind === 'damage' && attention.damage.radial, 'real damage without a live attack warning must remain visible and factual');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, maxHp: 1000, equipment: [] });
  assert(simulation.spawnEnemy('support', 220, 0), 'support attention fixture must spawn');
  for (let frame = 0; frame < 100 && simulation.snapshot().enemies[0]?.phase !== 'summon-windup'; frame++) {
    simulation.update(0.05, { x: 0, y: 0 });
  }
  const attention = resolveCombatAttention(withRecentDamage(simulation.snapshot()));
  assert(attention?.kind === 'threat' && attention.threat.kind === 'support-summon', 'the short support interrupt window must override past damage attribution');
  assert(attention.threat.urgency === 'urgent', 'support interruption must retain a visible deadline instead of behaving like persistent route pressure');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, boss: true, seed: 0x8101, equipment: [], maxHp: 1000 });
  assert(simulation.spawnEnemy('boss', 300, 0), 'Boss attention fixture must spawn');
  for (let frame = 0; frame < 180 && (simulation.snapshot().boss?.telegraphRemaining ?? 0) <= 0; frame++) {
    simulation.update(1 / 60, { x: 0, y: 0 });
  }
  const attention = resolveCombatAttention(withRecentDamage(simulation.snapshot()));
  assert(attention?.kind === 'threat' && attention.threat.kind === 'boss-aimed-shot', 'a Boss telegraph must override recent damage attribution');
  assert(attention.threat.urgency === 'urgent', 'Boss telegraphs must explicitly carry urgent attention priority');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 0x8102, equipment: [] });
  assert(simulation.spawnEnemy('charger', 180, 0), 'charger attention fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const windup = resolveCombatAttention(withRecentDamage(simulation.snapshot()));
  assert(windup?.kind === 'threat' && windup.threat.kind === 'charger-windup', 'a dodgeable charger windup must override recent damage');
  for (let frame = 0; frame < 14; frame++) simulation.update(0.05, { x: 0, y: 0 });
  const dash = resolveCombatAttention(withRecentDamage(simulation.snapshot()));
  assert(dash?.kind === 'threat' && dash.threat.kind === 'charger-dash', 'an active charger dash must retain urgent priority over damage');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 0x8103, equipment: [] });
  assert(simulation.spawnEnemy('ranger', 220, 0), 'ranged attention fixture must spawn');
  for (let frame = 0; frame < 120 && simulation.snapshot().projectileCount === 0; frame++) {
    simulation.update(1 / 60, { x: 0, y: 0 });
  }
  const combat = simulation.snapshot();
  const damageFirst = resolveCombatAttention(withRecentDamage(combat));
  assert(damageFirst?.kind === 'damage', 'recent damage must remain readable over generic ongoing projectile pressure');
  const expiredDamage = resolveCombatAttention(withRecentDamage(combat, 12, 2));
  assert(expiredDamage?.kind === 'threat' && expiredDamage.threat.kind === 'ranged-projectiles', 'generic projectile pressure must return when damage feedback expires');
  assert(expiredDamage.threat.urgency === 'active', 'generic projectile pressure must remain active rather than masquerading as a telegraphed urgent attack');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, maxHp: 100 });
  const attention = resolveCombatAttention(withRecentDamage(withUrgentProjectile(simulation.snapshot())));
  assert(attention?.kind === 'threat' && attention.threat.kind === 'ranged-projectiles', 'an imminent collision-corridor projectile must override stale post-hit attribution before the next avoidable hit');
  assert(attention.threat.urgency === 'urgent' && attention.threat.projectileId === 901 && attention.threat.remainingSeconds < 0.35, 'urgent projectile attention must retain the exact scene marker identity and factual arrival window');
}

console.log('Cocos combat attention test passed: urgent dodge and support deadlines outrank damage, while damage outranks generic projectile pressure.');
