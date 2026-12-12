import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { RunSession } from '../assets/scripts/core/RunSession';
import { resolveEquipmentContributionShares } from '../assets/scripts/core/run/EquipmentContribution';
import { formatReplayDiagnostics } from '../assets/scripts/core/run/ReplayDiagnostics';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function run(simulation: CombatSimulation, seconds: number): void {
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.02) simulation.update(0.02, { x: 0, y: 0 });
}

{
  const simulation = new CombatSimulation({
    autoSpawn: false,
    seed: 0x7101,
    enemyHealthMultiplier: 12,
    equipmentInstances: [
      { instanceId: 101, equipmentId: 'ember-repeater', level: 1, specialization: null, overclocked: false },
      { instanceId: 202, equipmentId: 'ember-repeater', level: 1, specialization: null, overclocked: false },
    ],
  });
  simulation.spawnEnemy('boss', 150, 0);
  run(simulation, 3);
  const contributions = simulation.snapshot().stats.equipmentContributions;
  const first = contributions.find((item) => item.equipmentInstanceId === 101);
  const second = contributions.find((item) => item.equipmentInstanceId === 202);
  assert(first && second && first.equipmentId === 'ember-repeater' && second.equipmentId === 'ember-repeater', 'duplicate equipment must retain two distinct instance identities in combat statistics');
  assert(first.damage > 0 && second.damage > 0 && first.hits > 0 && second.hits > 0, 'both duplicate emitters must receive only their own factual impacts');
  const total = contributions.reduce((sum, item) => sum + item.damage, 0);
  assert(Math.abs(total - simulation.stats.damageDealt) < 0.001, 'per-instance effective damage must sum to the authoritative combat total');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: false,
    seed: 0x7102,
    enemyHealthMultiplier: 20,
    equipmentInstances: [
      { instanceId: 303, equipmentId: 'pulse-coil', level: 1, specialization: null, overclocked: false },
      { instanceId: 404, equipmentId: 'star-ring-blade', level: 1, specialization: null, overclocked: false },
    ],
  });
  simulation.spawnEnemy('boss', 108, 0);
  run(simulation, 4);
  const contributions = simulation.snapshot().stats.equipmentContributions;
  assert((contributions.find((item) => item.equipmentInstanceId === 303)?.damage ?? 0) > 0, 'direct pulse damage must be attributed without relying on a projectile');
  assert((contributions.find((item) => item.equipmentInstanceId === 404)?.damage ?? 0) > 0, 'orbit contact damage must retain the owning equipment instance');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: false,
    equipmentInstances: [{ instanceId: 505, equipmentId: 'ember-repeater', level: 1, specialization: null, overclocked: false }],
  });
  const enemy = simulation.spawnEnemy('scavenger', 0, 0);
  assert(enemy, 'overkill fixture requires one enemy');
  const maximumHealth = enemy.maxHp;
  simulation.damageEnemy(enemy.id, 9999, 'ember-repeater');
  const contribution = simulation.snapshot().stats.equipmentContributions.find((item) => item.equipmentInstanceId === 505);
  assert(simulation.stats.damageDealt === maximumHealth && contribution?.damage === maximumHealth, 'effective output must count actual health removed instead of inflating overkill damage');
  assert(contribution.kills === 1 && contribution.hits === 1, 'the final effective impact must own exactly one hit and one kill');

  const session = new RunSession();
  session.selectPet('cat-scout');
  session.toggleEquipment('ember-repeater');
  session.toggleEquipment('star-ring-blade');
  assert(session.startRun(0x7103), 'stage record fixture must start through the public run contract');
  session.finishCombat(simulation.stats, true);
  const stageContribution = session.runState.records[0]?.equipmentContributions[0];
  assert(stageContribution?.equipmentInstanceId === 505 && stageContribution.damage === maximumHealth, 'stage records must retain the combat core contribution without presentation-layer reconstruction');
  assert(formatReplayDiagnostics(session.runState.snapshot()).includes(`505/ember-repeater/${maximumHealth}/1/1/0/0`), 'replay diagnostics must serialize both offensive and defensive contribution fields with stable ordering');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: false,
    maxHp: 100,
    damageReduction: 0.1,
    equipmentInstances: [
      { instanceId: 606, equipmentId: 'crystal-shield', level: 1, specialization: null, overclocked: false },
    ],
  });
  simulation.damagePlayer(50);
  const shield = simulation.snapshot().stats.equipmentContributions.find((item) => item.equipmentInstanceId === 606);
  assert(shield && Math.abs(shield.preventedDamage - 10) < 0.001, 'shield prevention must equal the effective health-loss difference with and without the equipment reduction');
  assert(shield.mitigatedHits === 1 && shield.damage === 0, 'a shield must record one factual mitigation without pretending to deal damage');
  simulation.damagePlayer(50);
  assert(simulation.snapshot().stats.equipmentContributions.find((item) => item.equipmentInstanceId === 606)?.mitigatedHits === 1, 'invulnerability must not create a fake second shield mitigation');
}

{
  const simulation = new CombatSimulation({
    autoSpawn: false,
    maxHp: 100,
    petId: 'dog-warden',
    damageReduction: 0.1,
    equipmentInstances: [
      { instanceId: 707, equipmentId: 'crystal-shield', level: 1, specialization: null, overclocked: false },
    ],
  });
  simulation.player.repairEnergy = 100;
  simulation.damagePlayer(50);
  const shield = simulation.snapshot().stats.equipmentContributions.find((item) => item.equipmentInstanceId === 707);
  assert(shield && Math.abs(shield.preventedDamage - 32.75) < 0.001, 'shield prevention must include dog overdrive because that direct synergy cannot occur after removing the shield');
}

{
  const summary = resolveEquipmentContributionShares([
    { equipmentInstanceId: 2, equipmentId: 'twin-arc', damage: 30, hits: 3, kills: 1, preventedDamage: 0, mitigatedHits: 0 },
    { equipmentInstanceId: 1, equipmentId: 'ember-repeater', damage: 70, hits: 7, kills: 2, preventedDamage: 0, mitigatedHits: 0 },
    { equipmentInstanceId: 3, equipmentId: 'crystal-shield', damage: 0, hits: 0, kills: 0, preventedDamage: 24, mitigatedHits: 3 },
  ]);
  assert(summary.map((item) => item.equipmentInstanceId).join(',') === '1,2,3', 'settlement contribution ranking must be deterministic and place zero-output modules last');
  assert(summary[0].rank === 1 && Math.abs(summary[0].share - 0.7) < 0.0001 && Math.abs(summary[1].share - 0.3) < 0.0001, 'settlement shares must use the same total effective damage');
  assert(summary[2].share === 0 && summary[2].preventedDamage === 24 && summary[2].mitigatedHits === 3, 'a defensive module must retain factual prevention without entering offensive share');
}

console.log('Cocos equipment contribution test passed: effective damage, factual shield prevention, duplicate instances, stage records and settlement shares are factual.');
