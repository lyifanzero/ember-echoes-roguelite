import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import type { EnemySnapshot } from '../assets/scripts/core/contracts/snapshots';
import { resolveTelegraphReadability } from '../assets/scripts/core/combat/TelegraphReadability';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function enemySnapshot(simulation: CombatSimulation, enemyId: number): EnemySnapshot {
  const enemy = simulation.snapshot().enemies.find((candidate) => candidate.id === enemyId);
  assert(enemy, `enemy ${enemyId} must remain present in its warning fixture`);
  return enemy;
}

function assertCountdownAdvances(
  simulation: CombatSimulation,
  enemyId: number,
  expectedDuration: number,
  label: string,
): void {
  const opening = enemySnapshot(simulation, enemyId);
  const openingVisual = resolveTelegraphReadability(opening);
  assert(openingVisual, `${label} must expose a visual countdown while its gameplay warning is active`);
  assert(Math.abs(opening.telegraphDuration - expectedDuration) < 0.000001, `${label} must retain its authoritative total warning duration`);
  simulation.update(Math.min(0.16, expectedDuration / 3), { x: 0, y: 0 });
  const later = enemySnapshot(simulation, enemyId);
  const laterVisual = resolveTelegraphReadability(later);
  assert(laterVisual, `${label} countdown must remain available before impact`);
  assert(later.telegraphDuration === opening.telegraphDuration, `${label} total duration must stay fixed while remaining time decreases`);
  assert(later.telegraphRemaining < opening.telegraphRemaining, `${label} remaining time must come from the live gameplay timer`);
  assert(laterVisual.remainingRatio < openingVisual.remainingRatio, `${label} battlefield ring must contract monotonically`);
  assert(laterVisual.completionRatio > openingVisual.completionRatio, `${label} visual urgency must rise monotonically`);
}

{
  const invalid = resolveTelegraphReadability({ telegraphRemaining: 0, telegraphDuration: 0.8 });
  assert(invalid === null, 'inactive warnings must not leave a visual countdown behind');
  const clamped = resolveTelegraphReadability({ telegraphRemaining: 2, telegraphDuration: 1 });
  assert(clamped?.remainingRatio === 1 && clamped.completionRatio === 0 && clamped.countdownScale === 1, 'oversized input must clamp to a full countdown instead of expanding the marker');
}

for (const fixture of [
  { kind: 'charger' as const, duration: 0.68 },
  { kind: 'elite' as const, duration: 0.72 },
]) {
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const enemy = simulation.spawnEnemy(fixture.kind, 180, 0);
  assert(enemy, `${fixture.kind} readability fixture must spawn`);
  simulation.update(0.05, { x: 0, y: 0 });
  const opening = enemySnapshot(simulation, enemy.id);
  const target = { x: opening.telegraphTargetX, y: opening.telegraphTargetY };
  assertCountdownAdvances(simulation, enemy.id, fixture.duration, `${fixture.kind} charge`);
  const later = enemySnapshot(simulation, enemy.id);
  assert(later.telegraphTargetX === target.x && later.telegraphTargetY === target.y, `${fixture.kind} countdown must not move its locked dash target`);
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const enemy = simulation.spawnEnemy('juggernaut', 100, 0);
  assert(enemy, 'juggernaut readability fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const opening = enemySnapshot(simulation, enemy.id);
  const boundary = opening.telegraphRadius;
  assertCountdownAdvances(simulation, enemy.id, 0.9, 'juggernaut slam');
  assert(enemySnapshot(simulation, enemy.id).telegraphRadius === boundary, 'slam countdown must not alter the factual damage boundary');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const enemy = simulation.spawnEnemy('support', 220, 0);
  assert(enemy, 'support readability fixture must spawn');
  for (let elapsed = 0; elapsed < 4.65; elapsed += 0.05) simulation.update(0.05, { x: 0, y: 0 });
  const opening = enemySnapshot(simulation, enemy.id);
  const target = { x: opening.telegraphTargetX, y: opening.telegraphTargetY };
  assertCountdownAdvances(simulation, enemy.id, 0.8, 'support summon');
  const later = enemySnapshot(simulation, enemy.id);
  assert(later.telegraphTargetX === target.x && later.telegraphTargetY === target.y, 'summon countdown must not move its frozen spawn point');
}

for (const fixture of [
  { sequence: 1, pattern: 'aimed-shot' as const, duration: 0.58 },
  { sequence: 0, pattern: 'radial-burst' as const, duration: 0.82 },
]) {
  const simulation = new CombatSimulation({ autoSpawn: false, boss: true, equipment: [], maxHp: 1000 });
  const enemy = simulation.spawnEnemy('boss', 300, 0);
  assert(enemy, `Boss ${fixture.pattern} readability fixture must spawn`);
  enemy.phaseIndex = 1;
  enemy.bossAttackSequence = fixture.sequence;
  enemy.attackCooldown = 0;
  simulation.update(0.05, { x: 0, y: 0 });
  const opening = enemySnapshot(simulation, enemy.id);
  assert(opening.bossAttackPattern === fixture.pattern, `Boss must enter the requested ${fixture.pattern} warning`);
  const target = { x: opening.telegraphTargetX, y: opening.telegraphTargetY };
  assertCountdownAdvances(simulation, enemy.id, fixture.duration, `Boss ${fixture.pattern}`);
  const later = enemySnapshot(simulation, enemy.id);
  assert(later.telegraphTargetX === target.x && later.telegraphTargetY === target.y, `Boss ${fixture.pattern} countdown must not retarget during warning`);
}

console.log('Cocos telegraph readability test passed: five warning families share authoritative timing, monotonic battlefield countdowns and fixed targets or damage boundaries.');
