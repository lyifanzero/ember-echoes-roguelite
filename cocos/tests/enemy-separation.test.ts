import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import {
  ENEMY_STACK_PIP_LIMIT,
  ENEMY_STACK_VISIBILITY_RATIO,
  resolveEnemyStackPresentations,
} from '../assets/scripts/core/combat/systems/EnemySeparationSystem';
import type { EnemySnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

type StackFact = Pick<EnemySnapshot, 'id' | 'kind' | 'phase' | 'x' | 'y' | 'radius' | 'telegraphRemaining'>;

function fixture(id: number, x: number, y: number, overrides: Partial<StackFact> = {}): StackFact {
  return { id, kind: 'scavenger', phase: 'approach', x, y, radius: 15, telegraphRemaining: 0, ...overrides };
}

{
  const stacked = resolveEnemyStackPresentations([fixture(1, 20, 30), fixture(2, 20, 30)]);
  assert(stacked.length === 1 && stacked[0].count === 2 && stacked[0].visiblePips === 1, 'two collapsed bodies must produce one factual extra-layer pip');
  assert(stacked[0].anchorEnemyId === 1 && stacked[0].x === 20 && stacked[0].y === 30, 'equal bodies must use the stable lower id as the visual anchor');
}

{
  const threshold = 15 * ENEMY_STACK_VISIBILITY_RATIO;
  assert(resolveEnemyStackPresentations([fixture(1, 0, 0), fixture(2, threshold, 0)]).length === 1, 'visibility threshold must include its exact boundary');
  assert(resolveEnemyStackPresentations([fixture(1, 0, 0), fixture(2, threshold + 0.01, 0)]).length === 0, 'already distinguishable centers must not receive a false stack marker');
}

{
  const transitive = resolveEnemyStackPresentations([
    fixture(3, 0, 0),
    fixture(2, 12, 0),
    fixture(1, 24, 0, { radius: 28, kind: 'juggernaut' }),
  ]);
  assert(transitive.length === 1 && transitive[0].count === 3, 'connected hidden bodies must be presented as one cluster');
  assert(transitive[0].anchorEnemyId === 1 && transitive[0].radius === 28, 'largest body must anchor the marker so pips remain outside every silhouette');
}

{
  const excluded = resolveEnemyStackPresentations([
    fixture(1, 0, 0, { kind: 'elite' }),
    fixture(2, 0, 0, { kind: 'boss', phase: 'phase-two' }),
    fixture(3, 0, 0, { kind: 'charger', phase: 'windup', telegraphRemaining: 0.4 }),
    fixture(4, 0, 0, { kind: 'charger', phase: 'dash' }),
    fixture(5, 0, 0, { kind: 'juggernaut', phase: 'slam-windup', telegraphRemaining: 0.5 }),
  ]);
  assert(excluded.length === 0, 'elite, Boss and authored danger states must not acquire a competing generic stack mark');
}

{
  const crowded = Array.from({ length: 8 }, (_, index) => fixture(index + 1, 0, 0));
  const [presentation] = resolveEnemyStackPresentations(crowded);
  assert(presentation.count === 8 && presentation.visiblePips === ENEMY_STACK_PIP_LIMIT && presentation.overflow, 'large stacks must cap pips while retaining their factual total and overflow flag');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [] });
  const first = simulation.spawnEnemy('scavenger', 180, 40);
  const second = simulation.spawnEnemy('scavenger', 180, 40);
  assert(first && second, 'real overlap fixture must create both enemies');
  simulation.update(0.05, { x: 0, y: 0 });
  const enemies = simulation.snapshot().enemies;
  assert(enemies[0].x === enemies[1].x && enemies[0].y === enemies[1].y, 'readability analysis must not alter authoritative movement coordinates');
  assert(resolveEnemyStackPresentations(enemies).length === 1, 'real unchanged overlap must remain visible to the presentation resolver');
}

console.log('Cocos enemy stack readability test passed: hidden body layers are factual, bounded and presentation-only.');
