import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import type { EnemyId } from '../assets/scripts/core/contracts/ids';
import type { CombatEvent } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function runCharge(kind: Extract<EnemyId, 'charger' | 'elite'>, sidestep: boolean): {
  damageTaken: number;
  events: CombatEvent[];
  lockedTarget: { x: number; y: number };
  targetAfterMovement: { x: number; y: number };
} {
  const simulation = new CombatSimulation({ autoSpawn: false, seed: kind === 'elite' ? 0xc4a602 : 0xc4a601, equipment: [], maxHp: 1000 });
  const enemy = simulation.spawnEnemy(kind, kind === 'elite' ? 255 : 245, 0);
  assert(enemy, `${kind} fixture must spawn`);
  simulation.update(0.05, { x: 0, y: 0 });
  const warning = simulation.snapshot().enemies.find((item) => item.id === enemy.id);
  assert(warning?.phase === 'windup', `${kind} must enter windup before charging`);
  const lockedTarget = { x: warning.telegraphTargetX, y: warning.telegraphTargetY };
  const events: CombatEvent[] = [...simulation.consumeEvents()];
  let targetAfterMovement = lockedTarget;
  for (let frame = 0; frame < 70; frame++) {
    simulation.update(0.02, sidestep ? { x: 0, y: 1 } : { x: 0, y: 0 });
    events.push(...simulation.consumeEvents());
    if (frame === 12) {
      const current = simulation.snapshot().enemies.find((item) => item.id === enemy.id);
      assert(current?.phase === 'windup', 'target stability sample must occur during windup');
      targetAfterMovement = { x: current.telegraphTargetX, y: current.telegraphTargetY };
    }
  }
  return { damageTaken: simulation.stats.damageTaken, events, lockedTarget, targetAfterMovement };
}

{
  const standing = runCharge('charger', false);
  const sidestep = runCharge('charger', true);
  assert(standing.damageTaken > 0, 'standing on the locked charger route must take damage');
  assert(sidestep.damageTaken < standing.damageTaken, `moving sideways during windup must reduce charger damage (${sidestep.damageTaken} < ${standing.damageTaken})`);
  assert(
    sidestep.lockedTarget.x === sidestep.targetAfterMovement.x && sidestep.lockedTarget.y === sidestep.targetAfterMovement.y,
    'charger telegraph target must remain fixed while the player moves during windup',
  );
  assert(standing.events.some((event) => event.type === 'player-hit' && event.source.kind === 'charger-dash'), 'charger collision during dash must retain charger-dash attribution');
}

{
  const elite = runCharge('elite', false);
  assert(elite.events.some((event) => event.type === 'player-hit' && event.source.kind === 'charger-dash' && event.source.enemyKind === 'elite'), 'elite dash collision must use charger-dash attribution instead of generic contact');
}

console.log('Cocos charger scenario test passed: charge routes lock at windup, sidestepping works, and charger/elite dash attribution is factual.');
