import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import type { CombatEquipmentInstance, CombatEvent, EquipmentEffectKind } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function instance(equipmentId: CombatEquipmentInstance['equipmentId'], instanceId: number, specialization: 'a' | 'b'): CombatEquipmentInstance {
  return { equipmentId, instanceId, level: 3, specialization, overclocked: false };
}

function effects(simulation: CombatSimulation, kind: EquipmentEffectKind): Extract<CombatEvent, { type: 'equipment-effect' }>[] {
  return simulation.consumeEvents().filter((event): event is Extract<CombatEvent, { type: 'equipment-effect' }> => event.type === 'equipment-effect' && event.effect === kind);
}

{
  const focused = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('pulse-coil', 201, 'a')] });
  const wide = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('pulse-coil', 202, 'b')] });
  focused.spawnEnemy('juggernaut', 90, 0);
  wide.spawnEnemy('juggernaut', 90, 0);
  for (let frame = 0; frame < 12; frame++) {
    focused.update(0.05, { x: 0, y: 0 });
    wide.update(0.05, { x: 0, y: 0 });
  }
  const focusedPulse = effects(focused, 'pulse-wave')[0];
  const widePulse = effects(wide, 'pulse-wave')[0];
  assert(focusedPulse?.equipmentInstanceId === 201 && widePulse?.equipmentInstanceId === 202, 'pulse feedback must preserve the firing equipment instance');
  assert(focusedPulse.radius < widePulse.radius && focusedPulse.radius > 100 && widePulse.radius > 180, 'pulse feedback radius must match the real A/B combat radius');
}

{
  const sprayer = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('forge-sprayer', 211, 'b')] });
  sprayer.spawnEnemy('juggernaut', 100, 0);
  sprayer.update(0.01, { x: 0, y: 0 });
  const cone = effects(sprayer, 'flame-cone')[0];
  const length = Math.sqrt((cone.targetX - cone.x) ** 2 + (cone.targetY - cone.y) ** 2);
  assert(cone.equipmentInstanceId === 211 && cone.radius > 0.8 && length > 210, 'flame feedback must expose the real widened cone and effective range');
}

{
  const arc = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('arc-coil', 221, 'a')] });
  arc.spawnEnemy('juggernaut', 80, 0);
  arc.update(0.01, { x: 0, y: 0 });
  const discharge = effects(arc, 'arc-discharge')[0];
  assert(discharge.equipmentInstanceId === 221 && discharge.targetX !== discharge.x, 'arc feedback must connect the owner to a real first target');
}

{
  const fracture = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('rift-railgun', 231, 'b')] });
  fracture.spawnEnemy('juggernaut', 150, 0);
  fracture.spawnEnemy('juggernaut', 165, 15);
  for (let frame = 0; frame < 20; frame++) fracture.update(0.05, { x: 0, y: 0 });
  const blast = effects(fracture, 'fracture-blast')[0];
  assert(blast.equipmentInstanceId === 231 && blast.radius === 80, 'fracture feedback must originate from collision with the exact gameplay blast radius');
}

{
  const idle = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('pulse-coil', 241, 'b')] });
  for (let frame = 0; frame < 20; frame++) idle.update(0.05, { x: 0, y: 0 });
  assert(effects(idle, 'pulse-wave').length === 0, 'equipment feedback must not play when no gameplay effect occurred');
}

console.log('Cocos equipment effect feedback test passed: pulse radius, flame cone, arc target and fracture blast are emitted only from real gameplay effects.');
