import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { resolveEquipmentTuning } from '../assets/scripts/core/combat/EquipmentSpecialization';
import { equipmentVisualKey, resolveEquipmentVisual } from '../assets/scripts/core/combat/EquipmentVisualReadability';
import type { CombatEquipmentInstance, ProjectileState } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function instance(equipmentId: CombatEquipmentInstance['equipmentId'], instanceId: number, specialization: 'a' | 'b', overclocked = false): CombatEquipmentInstance {
  return { equipmentId, instanceId, level: 5, specialization, overclocked };
}

{
  const needle = resolveEquipmentTuning(instance('rift-railgun', 101, 'a'));
  const fracture = resolveEquipmentTuning(instance('rift-railgun', 102, 'b'));
  assert(needle.damageMultiplier > fracture.damageMultiplier && needle.pierceBonus > fracture.pierceBonus, 'railgun A must own the narrow high-damage piercing role');
  assert(fracture.splashRadius === 80 && fracture.splashDamageMultiplier === 0.55, 'railgun B must own a concrete bounded fracture explosion');

  const simulation = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('rift-railgun', 102, 'b')] });
  simulation.spawnEnemy('juggernaut', 180, 0);
  simulation.spawnEnemy('juggernaut', 190, 18);
  simulation.update(0.01, { x: 0, y: 0 });
  const projectiles: Array<Readonly<ProjectileState>> = [];
  simulation.visitProjectiles((item) => { projectiles.push(item); });
  const projectile = projectiles[0];
  assert(projectile?.splashRadius === 80 && projectile.equipmentInstanceId === 102, 'railgun B projectile must carry its fracture behavior and instance identity');
  for (let frame = 0; frame < 20; frame++) simulation.update(0.05, { x: 0, y: 0 });
  assert(simulation.stats.hits >= 2, 'railgun fracture impact must damage a nearby second target in the real collision system');
}

{
  const focus = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('slag-shotgun', 111, 'a')] });
  const spread = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('slag-shotgun', 112, 'b')] });
  focus.spawnEnemy('juggernaut', 180, 0);
  spread.spawnEnemy('juggernaut', 180, 0);
  focus.update(0.01, { x: 0, y: 0 });
  spread.update(0.01, { x: 0, y: 0 });
  assert(focus.projectileCount === 3 && spread.projectileCount === 9, 'shotgun branches must produce the promised three-pellet focus versus nine-pellet coverage');
  let focusPierce = 0;
  focus.visitProjectiles((projectile) => { focusPierce = Math.max(focusPierce, projectile.pierceRemaining); });
  assert(focusPierce === 1, 'focused shotgun pellets must carry one real pierce budget');
}

{
  const cutting = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('forge-sprayer', 121, 'a')] });
  const wildfire = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('forge-sprayer', 122, 'b')] });
  for (const simulation of [cutting, wildfire]) {
    simulation.spawnEnemy('juggernaut', 100, 0);
    simulation.spawnEnemy('juggernaut', Math.cos(0.65) * 150, Math.sin(0.65) * 150);
    simulation.update(0.01, { x: 0, y: 0 });
  }
  const cuttingHits = cutting.consumeEvents().filter((event) => event.type === 'hit').length;
  const wildfireHits = wildfire.consumeEvents().filter((event) => event.type === 'hit').length;
  assert(cuttingHits === 1 && wildfireHits === 2, 'sprayer A/B must be observable as a narrow cutting stream versus a wide wildfire cone');
}

{
  const grounded = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('arc-coil', 131, 'a')] });
  const grid = new CombatSimulation({ autoSpawn: false, equipmentInstances: [instance('arc-coil', 132, 'b')] });
  for (let index = 0; index < 6; index++) {
    grounded.spawnEnemy('juggernaut', 80 + index * 24, 0);
    grid.spawnEnemy('juggernaut', 80 + index * 24, 0);
  }
  grounded.update(0.01, { x: 0, y: 0 });
  grid.update(0.01, { x: 0, y: 0 });
  const groundedHits = grounded.consumeEvents().filter((event) => event.type === 'hit').length;
  const gridHits = grid.consumeEvents().filter((event) => event.type === 'hit').length;
  assert(groundedHits === 2 && gridHits === 6, 'arc branches must be observable as two strong jumps versus expanded multi-target chaining');
}

{
  const ids = ['rift-railgun', 'slag-shotgun', 'forge-sprayer', 'arc-coil'] as const;
  const identityShapes = ids.map((equipmentId) => resolveEquipmentVisual({ equipmentId, specialization: null, overclocked: false })?.identityShape);
  assert(new Set(identityShapes).size === 4, 'four expansion weapons must add four distinct persistent silhouettes');
  for (const equipmentId of ids) {
    const states = [
      equipmentVisualKey({ equipmentId, specialization: null, overclocked: false }),
      equipmentVisualKey({ equipmentId, specialization: 'a', overclocked: false }),
      equipmentVisualKey({ equipmentId, specialization: 'b', overclocked: false }),
      equipmentVisualKey({ equipmentId, specialization: 'a', overclocked: true }),
    ];
    assert(new Set(states).size === 4, `${equipmentId} must expose distinct base, A, B and overclock visuals`);
  }
}

console.log('Cocos expansion weapon specialization test passed: rail fracture, shotgun coverage, sprayer cone, arc jumps and four visual identities are factual.');
