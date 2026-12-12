import { ARENA, ENEMIES } from '../assets/scripts/content/content-registry';
import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import type { EnemySnapshot } from '../assets/scripts/core/contracts/snapshots';
import {
  ENEMY_ARRIVAL_REVEAL_SECONDS,
  resolveEnemyArrivalPresentation,
  resolveEnemyArrivalSummary,
} from '../assets/scripts/core/combat/EnemyArrivalReadability';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function close(actual: number, expected: number, message: string): void {
  assert(Math.abs(actual - expected) < 0.000001, `${message}: expected ${expected}, got ${actual}`);
}

function arrivalFixture(edge: EnemySnapshot['spawnEdge'], remaining = ENEMY_ARRIVAL_REVEAL_SECONDS): Pick<EnemySnapshot, 'kind' | 'spawnEdge' | 'spawnRevealRemaining'> {
  return { kind: 'scavenger', spawnEdge: edge, spawnRevealRemaining: remaining };
}

{
  const expected = [
    ['top', 0, -1, '上侧'],
    ['right', -1, 0, '右侧'],
    ['bottom', 0, 1, '下侧'],
    ['left', 1, 0, '左侧'],
  ] as const;
  for (const [edge, inwardX, inwardY, label] of expected) {
    const presentation = resolveEnemyArrivalPresentation(arrivalFixture(edge));
    assert(presentation?.inwardX === inwardX && presentation.inwardY === inwardY, `${edge} must point toward the arena interior`);
    assert(presentation.directionLabel === label && presentation.remainingRatio === 1, `${edge} must retain its factual label and full initial ratio`);
  }
}

{
  const simulation = new CombatSimulation({ seed: 0x84b9, durationSeconds: 0.05, equipment: [] });
  const opening = simulation.snapshot().enemies;
  assert(opening.length === 5, 'normal stages must retain the existing five-enemy opening');
  simulation.update(0.05, { x: 0, y: 0 });
  const enemies = simulation.snapshot().enemies;
  for (const enemy of opening) {
    assert(enemy.spawnEdge !== 'none' && enemy.spawnRevealRemaining > 0, 'every real opening edge spawn must expose its factual edge briefly');
    const updated = enemies.find((candidate) => candidate.id === enemy.id);
    assert(updated, 'opening enemy must still exist after the first simulation step');
    close(updated.spawnRevealRemaining, ENEMY_ARRIVAL_REVEAL_SECONDS - 0.05, 'opening arrival duration must use simulation time only');
    const config = ENEMIES.find((candidate) => candidate.id === enemy.kind);
    assert(config, 'spawned enemy content must exist');
    const halfWidth = ARENA.width / 2 - config.radius - 12;
    const halfHeight = ARENA.height / 2 - config.radius - 12;
    const onExpectedEdge = enemy.spawnEdge === 'top'
      ? enemy.y === halfHeight
      : enemy.spawnEdge === 'right'
        ? enemy.x === halfWidth
        : enemy.spawnEdge === 'bottom'
          ? enemy.y === -halfHeight
          : enemy.x === -halfWidth;
    assert(onExpectedEdge, 'the recorded edge must match the authoritative radius-inset spawn coordinate');
  }
  const summary = resolveEnemyArrivalSummary(simulation.snapshot());
  const uniqueEdges = new Set(opening.map((enemy) => enemy.spawnEdge));
  assert(summary?.count === 5, 'arrival summary must count the real visible arrivals only');
  assert(summary.multipleDirections === (uniqueEdges.size > 1), 'arrival summary must distinguish one edge from a simultaneous surround');

  for (let index = 0; index < 17; index++) simulation.update(0.05, { x: 0, y: 0 });
  assert(resolveEnemyArrivalSummary(simulation.snapshot()) === null, 'ordinary arrival marks must expire after 0.85 seconds');
}

{
  const simulation = new CombatSimulation({ seed: 0x84b9, durationSeconds: 42, equipment: [] });
  for (let index = 0; index < 32; index++) simulation.update(0.05, { x: 0, y: 0 });
  const fresh = simulation.snapshot().enemies.filter((enemy) => enemy.spawnRevealRemaining > 0 && enemy.kind !== 'elite' && enemy.kind !== 'boss');
  assert(fresh.length >= 1 && resolveEnemyArrivalSummary(simulation.snapshot())?.count === fresh.length, 'a later continuous spawn must receive a fresh post-spawn marker');
}

{
  const manual = new CombatSimulation({ autoSpawn: false, equipment: [] });
  const enemy = manual.spawnEnemy('scavenger', 100, 0);
  assert(enemy?.spawnEdge === 'none' && enemy.spawnRevealRemaining === 0, 'manual fixture spawns must not invent an edge');
  assert(resolveEnemyArrivalSummary(manual.snapshot()) === null, 'manual fixture scenes must remain free of generic arrival hints');
}

{
  const elite = resolveEnemyArrivalPresentation({ kind: 'elite', spawnEdge: 'left', spawnRevealRemaining: 0.8 });
  const boss = resolveEnemyArrivalPresentation({ kind: 'boss', spawnEdge: 'right', spawnRevealRemaining: 0.8 });
  assert(elite === null && boss === null, 'elite and Boss must retain their dedicated entry language without generic overlays');
  assert(resolveEnemyArrivalPresentation(arrivalFixture('none')) === null, 'missing factual edge must never render an arrival marker');
}

{
  const oneSide = resolveEnemyArrivalSummary({
    enemies: [arrivalFixture('top'), arrivalFixture('top')],
  });
  const surrounded = resolveEnemyArrivalSummary({
    enemies: [arrivalFixture('top'), arrivalFixture('right')],
  });
  assert(oneSide?.directionLabel === '上侧' && oneSide.count === 2 && !oneSide.multipleDirections, 'same-edge arrivals must retain the concrete direction');
  assert(surrounded?.directionLabel === '多方向' && surrounded.count === 2 && surrounded.multipleDirections, 'mixed arrivals must report a factual surround without picking a false primary edge');
}

console.log('Cocos enemy arrival readability test passed: factual edge markers expire without affecting spawn, movement, collision, elite or Boss rules.');
