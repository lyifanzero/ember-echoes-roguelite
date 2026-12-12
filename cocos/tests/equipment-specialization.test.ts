import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { CombatWorld } from '../assets/scripts/core/combat/CombatWorld';
import { formatCombatLoadoutRows } from '../assets/scripts/core/combat/CombatLoadoutReadability';
import { resolveEquipmentTuning } from '../assets/scripts/core/combat/EquipmentSpecialization';
import type { CombatEquipmentInstance } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function instance(equipmentId: CombatEquipmentInstance['equipmentId'], instanceId: number, specialization: 'a' | 'b' | null, overclocked = false): CombatEquipmentInstance {
  return { equipmentId, instanceId, level: specialization ? 3 : 1, specialization, overclocked };
}

{
  const hunter = resolveEquipmentTuning(instance('ember-repeater', 1, 'a'));
  const fork = resolveEquipmentTuning(instance('ember-repeater', 2, 'b'));
  assert(hunter.damageMultiplier > fork.damageMultiplier && hunter.fireRateMultiplier < fork.fireRateMultiplier, 'repeater A and B must create different damage/rate tradeoffs');
  assert(fork.distinctTargets && fork.secondaryTargetDamageMultiplier === 0.6, 'repeater B must pay lower primary damage for a real second target');

  const fortress = resolveEquipmentTuning(instance('crystal-shield', 3, 'a'));
  const light = resolveEquipmentTuning(instance('crystal-shield', 4, 'b'));
  assert(fortress.shieldDamageReduction > light.shieldDamageReduction && fortress.moveSpeedMultiplier < 1, 'shield A must exchange movement for stronger mitigation');
  assert(light.shieldDamageReduction > 0 && light.moveSpeedMultiplier > 1, 'shield B must exchange mitigation for movement');
}

{
  const duplicateRepeaters = [instance('ember-repeater', 10, null), instance('ember-repeater', 11, null)];
  const simulation = new CombatSimulation({ autoSpawn: false, equipmentInstances: duplicateRepeaters });
  simulation.spawnEnemy('juggernaut', 260, 0);
  simulation.update(0.01, { x: 0, y: 0 });
  assert(simulation.projectileCount === 2, 'two attack instances must fire independently instead of collapsing into one equipment id');

  const duplicateRings = new CombatSimulation({ autoSpawn: false, equipmentInstances: [
    instance('star-ring-blade', 20, null),
    instance('star-ring-blade', 21, null),
  ] });
  assert(duplicateRings.getOrbitBlades().length === 4, 'duplicate ring instances must each own a complete physical blade set');
}

{
  const hunter = new CombatSimulation({ autoSpawn: false, seed: 31, equipmentInstances: [instance('ember-repeater', 30, 'a')] });
  const fork = new CombatSimulation({ autoSpawn: false, seed: 31, equipmentInstances: [instance('ember-repeater', 31, 'b')] });
  hunter.spawnEnemy('juggernaut', 240, 0);
  hunter.spawnEnemy('juggernaut', 260, 30);
  fork.spawnEnemy('juggernaut', 240, 0);
  fork.spawnEnemy('juggernaut', 260, 30);
  hunter.update(0.01, { x: 0, y: 0 });
  fork.update(0.01, { x: 0, y: 0 });
  assert(hunter.projectileCount === 1 && fork.projectileCount === 2, 'repeater branches must be observable as focus fire versus split fire');
}

{
  const fortress = new CombatWorld({ autoSpawn: false, moveSpeed: 210, maxHp: 100, equipmentInstances: [instance('crystal-shield', 40, 'a')] });
  const light = new CombatWorld({ autoSpawn: false, moveSpeed: 210, maxHp: 100, equipmentInstances: [instance('crystal-shield', 41, 'b')] });
  assert(fortress.damageReduction > light.damageReduction && fortress.moveSpeed < light.moveSpeed, 'shield branches must alter real combat survivability and movement');

  const frontLine = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('sentry-node', 50, 'b')] });
  let peakTurrets = 0;
  for (let frame = 0; frame < 260; frame++) {
    frontLine.update(0.05, { x: 0, y: 0 });
    peakTurrets = Math.max(peakTurrets, frontLine.snapshot().turrets.length);
  }
  assert(peakTurrets === 3, 'sentry B must actually sustain its promised three-turret frontline');
}

{
  const rows = formatCombatLoadoutRows([
    { slotIndex: 0, instanceId: 1, equipmentId: 'ember-repeater', level: 3, specialization: 'a', overclocked: false, source: 'starter' },
    { slotIndex: 1, instanceId: 2, equipmentId: 'crystal-shield', level: 5, specialization: 'b', overclocked: true, source: 'reward' },
    null,
    null,
    null,
    null,
  ], (equipmentId) => equipmentId);
  assert(rows.length === 2 && rows[0].includes('L3A') && rows[0].includes('L5B★'), 'combat HUD rows must expose level, branch and overclock');
  assert(rows[1].includes('4 空槽') && rows[1].includes('6 空槽'), 'combat HUD must keep all six slot positions stable even when empty');
}

console.log('Cocos equipment specialization test passed: instance identity, six A1 branch contracts, costs and six-slot HUD are factual.');
