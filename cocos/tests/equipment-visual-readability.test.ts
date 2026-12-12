import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { equipmentVisualKey, resolveEquipmentVisual } from '../assets/scripts/core/combat/EquipmentVisualReadability';
import type { CombatEquipmentInstance } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const equipmentIds = [
  'ember-repeater',
  'twin-arc',
  'star-ring-blade',
  'pulse-coil',
  'crystal-shield',
  'sentry-node',
] as const;

for (const equipmentId of equipmentIds) {
  const base = equipmentVisualKey({ equipmentId, specialization: null, overclocked: false });
  const branchA = equipmentVisualKey({ equipmentId, specialization: 'a', overclocked: false });
  const branchB = equipmentVisualKey({ equipmentId, specialization: 'b', overclocked: false });
  const overclock = equipmentVisualKey({ equipmentId, specialization: 'a', overclocked: true });
  assert(base && branchA && branchB && overclock, `${equipmentId} must have a complete visual contract`);
  assert(new Set([base, branchA, branchB, overclock]).size === 4, `${equipmentId} base, A, B and overclock must remain visually distinct`);
  assert(resolveEquipmentVisual({ equipmentId, specialization: 'a', overclocked: false })?.branchShape === 'focus-diamond', `${equipmentId} A must use the shared focus language`);
  assert(resolveEquipmentVisual({ equipmentId, specialization: 'b', overclocked: false })?.branchShape === 'spread-fork', `${equipmentId} B must use the shared coverage language`);
  assert(resolveEquipmentVisual({ equipmentId, specialization: 'b', overclocked: true })?.colorToken === 'overclock', `${equipmentId} overclock must override branch color with a danger signal`);
}
assert(new Set(equipmentIds.map((equipmentId) => resolveEquipmentVisual({ equipmentId, specialization: null, overclocked: false })?.identityShape)).size === 6, 'the six A1 equipment identities must use six different persistent silhouettes');

function instance(equipmentId: CombatEquipmentInstance['equipmentId'], instanceId: number, specialization: 'a' | 'b', overclocked: boolean): CombatEquipmentInstance {
  return { equipmentId, instanceId, level: 5, specialization, overclocked };
}

{
  const rings = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('star-ring-blade', 71, 'b', true)] });
  const blades = rings.snapshot().orbitBlades;
  assert(blades.length === 3, 'star-ring B visual fixture must expose its real three-blade behavior');
  assert(blades.every((blade) => blade.equipmentInstanceId === 71 && blade.specialization === 'b' && blade.overclocked), 'orbit snapshots must preserve instance, branch and overclock for rendering');
}

{
  const sentry = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('sentry-node', 81, 'a', true)] });
  for (let frame = 0; frame < 20; frame++) sentry.update(0.05, { x: 0, y: 0 });
  const turret = sentry.snapshot().turrets[0];
  assert(turret?.equipmentInstanceId === 81 && turret.specialization === 'a' && turret.overclocked, 'turret snapshots must preserve their owner branch and overclock for rendering');
}

console.log('Cocos equipment visual readability test passed: six identities, A/B language, overclock danger state and runtime instance metadata are explicit.');
