import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { resolveCombatTargetPresentation } from '../assets/scripts/core/combat/CombatTargetReadability';
import type { CombatEvent } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function advance(simulation: CombatSimulation, seconds: number): void {
  for (let elapsed = 0; elapsed < seconds - 0.0001; elapsed += 0.05) {
    simulation.update(Math.min(0.05, seconds - elapsed), { x: 0, y: 0 });
  }
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, petId: 'dog-warden', equipment: ['ember-repeater'] });
  const far = simulation.spawnEnemy('juggernaut', 170, 0);
  const near = simulation.spawnEnemy('juggernaut', 80, 0);
  assert(far && near, 'nearest-target fixture must spawn both enemies');
  simulation.update(0.05, { x: 0, y: 0 });
  const snapshot = simulation.snapshot();
  assert(snapshot.primaryTarget?.enemyId === near.id && snapshot.primaryTarget.mode === 'weapon-target', 'a successful player-owned shot must expose its factual nearest primary target');
  assert(snapshot.primaryTarget.equipmentId === 'ember-repeater' && snapshot.primaryTarget.focusProgress === null, 'ordinary targeting must retain the firing equipment without inventing hunter progress');
  const presentation = resolveCombatTargetPresentation(snapshot);
  assert(presentation?.enemy.id === near.id && presentation.colorToken === 'weapon', 'renderer-facing target presentation must resolve the same enemy instead of selecting again');
}

{
  const rejected = new CombatSimulation({ autoSpawn: false, petId: 'dog-warden', equipment: ['ember-repeater'], projectileCapacity: 0 });
  assert(rejected.spawnEnemy('juggernaut', 80, 0), 'rejected-shot fixture must spawn its enemy');
  rejected.update(0.05, { x: 0, y: 0 });
  assert(rejected.snapshot().primaryTarget === null, 'a projectile-pool rejection must not promise a target that no player attack actually reached');
}

for (const equipment of [['pulse-coil'], ['sentry-node']] as const) {
  const simulation = new CombatSimulation({ autoSpawn: false, petId: 'dog-warden', equipment: [...equipment] });
  assert(simulation.spawnEnemy('juggernaut', 80, 0), `${equipment[0]} fixture must spawn its enemy`);
  advance(simulation, 0.4);
  assert(simulation.snapshot().primaryTarget === null, `${equipment[0]} must not masquerade as a player-owned single-target lock`);
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, petId: 'cat-scout', equipment: ['ember-repeater'] });
  const target = simulation.spawnEnemy('juggernaut', 100, 0);
  assert(target, 'hunter-lock fixture must spawn its target');
  advance(simulation, 0.45);
  const snapshot = simulation.snapshot();
  assert(snapshot.primaryTarget?.enemyId === target.id && snapshot.primaryTarget.mode === 'hunter-lock', 'cat targeting must expose the real persistent hunter-lock identity');
  assert((snapshot.primaryTarget.focusProgress ?? 0) > 0 && (snapshot.primaryTarget.focusProgress ?? 0) < 1, 'hunter marker must use the real in-progress pet meter');
  const presentation = resolveCombatTargetPresentation(snapshot);
  assert(presentation?.colorToken === 'hunter' && presentation.focusProgress === snapshot.primaryTarget.focusProgress, 'hunter reticle and progress arc must consume the same snapshot fact');
  assert(simulation.damageEnemy(target.id, 9999), 'hunter target must be defeatable through the normal damage path');
  assert(simulation.snapshot().primaryTarget === null, 'target death must clear both weapon focus and hunter lock immediately');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, petId: 'dog-warden', equipment: ['rift-railgun'] });
  assert(simulation.spawnEnemy('juggernaut', 500, 0), 'slow-weapon lifetime fixture must spawn its target');
  simulation.update(0.05, { x: 0, y: 0 });
  assert(simulation.snapshot().primaryTarget?.equipmentId === 'rift-railgun', 'a successful slow shot must briefly expose its actual target');
  advance(simulation, 1.3);
  assert(simulation.snapshot().primaryTarget === null, 'ordinary target feedback must expire instead of claiming a continuous lock between slow attacks');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, petId: 'dog-warden', equipment: ['arc-coil'], damageMultiplier: 100 });
  const target = simulation.spawnEnemy('scavenger', 80, 0);
  assert(target, 'instant-chain fixture must spawn its target');
  simulation.update(0.05, { x: 0, y: 0 });
  const events: readonly CombatEvent[] = simulation.consumeEvents();
  const arc = events.find((event): event is Extract<CombatEvent, { type: 'equipment-effect' }> => event.type === 'equipment-effect' && event.effect === 'arc-discharge');
  assert(arc && arc.targetX === target.x && arc.targetY === target.y, 'instant chain feedback must retain the first target coordinates even when that enemy is released by the hit');
  assert(simulation.snapshot().primaryTarget === null, 'an instant attack that kills its main target must not restore a stale reticle afterward');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: ['ember-repeater'] });
  const snapshot = simulation.snapshot();
  const invalid = { ...snapshot, primaryTarget: { enemyId: 999999, mode: 'weapon-target' as const, equipmentId: 'ember-repeater' as const, focusProgress: null } };
  assert(resolveCombatTargetPresentation(invalid) === null, 'a stale or missing enemy identity must fail closed without a phantom marker');
}

console.log('Cocos combat target readability test passed: real player shots, hunter focus, exclusions, expiry, death and released-target coordinates are deterministic.');
