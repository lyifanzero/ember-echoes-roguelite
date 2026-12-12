import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { assessImminentThreat } from '../assets/scripts/core/combat/ThreatAssessment';
import type { CombatEvent } from '../assets/scripts/core/types';
import { describeDamageSource } from '../assets/scripts/presentation/DamageLabels';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function runSlam(escape: boolean): {
  damageTaken: number;
  events: CombatEvent[];
  lockedCenter: { x: number; y: number };
  centerDuringWindup: { x: number; y: number };
  phaseAfterImpact: string | undefined;
} {
  const simulation = new CombatSimulation({ autoSpawn: false, seed: escape ? 0x5a12 : 0x5a11, equipment: [], maxHp: 1000 });
  const juggernaut = simulation.spawnEnemy('juggernaut', 100, 0);
  assert(juggernaut, 'juggernaut slam fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const warning = simulation.snapshot().enemies.find((enemy) => enemy.id === juggernaut.id);
  assert(warning?.phase === 'slam-windup', 'nearby juggernaut must enter a distinct slam windup before dealing area damage');
  assert(warning.telegraphRemaining > 0.8 && warning.telegraphRadius === 118, 'slam warning must expose its factual time and damage radius');
  const attention = assessImminentThreat(simulation.snapshot());
  assert(attention?.kind === 'juggernaut-slam' && attention.enemyId === juggernaut.id, 'shared threat assessment must select the active juggernaut warning');
  const lockedCenter = { x: warning.telegraphTargetX, y: warning.telegraphTargetY };
  const events: CombatEvent[] = [...simulation.consumeEvents()];
  let centerDuringWindup = lockedCenter;
  for (let frame = 0; frame < 20; frame++) {
    simulation.update(0.05, escape ? { x: 0, y: 1 } : { x: 0, y: 0 });
    events.push(...simulation.consumeEvents());
    if (frame === 7) {
      const current = simulation.snapshot().enemies.find((enemy) => enemy.id === juggernaut.id);
      assert(current?.phase === 'slam-windup', 'slam fixture must sample the center during the readable warning window');
      centerDuringWindup = { x: current.telegraphTargetX, y: current.telegraphTargetY };
    }
  }
  return {
    damageTaken: simulation.stats.damageTaken,
    events,
    lockedCenter,
    centerDuringWindup,
    phaseAfterImpact: simulation.snapshot().enemies.find((enemy) => enemy.id === juggernaut.id)?.phase,
  };
}

const standing = runSlam(false);
const escaped = runSlam(true);
assert(standing.damageTaken > 0, 'standing inside the locked red circle must take juggernaut slam damage');
assert(standing.events.some((event) => event.type === 'player-hit' && event.source.kind === 'juggernaut-slam' && event.source.enemyKind === 'juggernaut'), 'slam damage must retain a dedicated factual source instead of becoming contact damage');
const slamHit = standing.events.find((event) => event.type === 'player-hit' && event.source.kind === 'juggernaut-slam');
assert(slamHit?.type === 'player-hit' && describeDamageSource(slamHit.source) === '重装兽震地', 'player-facing damage text must translate the same dedicated slam source');
assert(escaped.damageTaken === 0, 'leaving the red circle during windup must fully avoid the slam');
assert(escaped.lockedCenter.x === escaped.centerDuringWindup.x && escaped.lockedCenter.y === escaped.centerDuringWindup.y, 'juggernaut and telegraph center must remain frozen while the player escapes');
assert(standing.phaseAfterImpact === 'slam-recover' && escaped.phaseAfterImpact === 'slam-recover', 'slam impact must enter a non-moving punish window before another approach');

console.log('Cocos juggernaut scenario test passed: fixed red-circle warning, standstill hit, full escape, dedicated attribution and recovery are factual.');
