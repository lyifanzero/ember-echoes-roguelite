import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { ACTIVE_EXPEDITION, findPetLoadoutGuidance, resolvePetLoadoutCoverage } from '../assets/scripts/content/content-registry';
import type { EquipmentId, PetId } from '../assets/scripts/core/contracts/ids';
import type { CombatSnapshot } from '../assets/scripts/core/contracts/snapshots';
import { RunSession } from '../assets/scripts/core/run/RunSession';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

type Coverage = 'full' | 'partial' | 'inactive';

interface LoadoutFixture {
  petId: PetId;
  coverage: Coverage;
  equipment: readonly [EquipmentId, EquipmentId];
  movementRate: number;
  buildSeed: number;
  combatSeed: number;
}

interface SampleResult {
  petId: PetId;
  coverage: Coverage;
  seed: number;
  survived: boolean;
  minimumHp: number;
  kills: number;
  damageDealt: number;
  damageTaken: number;
  ruleReadyMoments: number;
  ruleTriggers: number;
  peakRuleCharge: number;
}

const stageOne = ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === 1)!;
assert(stageOne, 'pet loadout matrix requires the starter combat stage');

const fixtures: readonly LoadoutFixture[] = [
  { petId: 'cat-scout', coverage: 'full', equipment: ['ember-repeater', 'twin-arc'], movementRate: 0.55, buildSeed: 0xc410, combatSeed: 0xc411 },
  { petId: 'cat-scout', coverage: 'partial', equipment: ['ember-repeater', 'crystal-shield'], movementRate: 0.55, buildSeed: 0xc420, combatSeed: 0xc421 },
  { petId: 'cat-scout', coverage: 'inactive', equipment: ['pulse-coil', 'sentry-node'], movementRate: 0.55, buildSeed: 0xc430, combatSeed: 0xc431 },
  { petId: 'dog-warden', coverage: 'full', equipment: ['crystal-shield', 'sentry-node'], movementRate: 0.48, buildSeed: 0xd610, combatSeed: 0xd611 },
  { petId: 'dog-warden', coverage: 'partial', equipment: ['sentry-node', 'ember-repeater'], movementRate: 0.48, buildSeed: 0xd620, combatSeed: 0xd621 },
  { petId: 'dog-warden', coverage: 'inactive', equipment: ['ember-repeater', 'twin-arc'], movementRate: 0.48, buildSeed: 0xd630, combatSeed: 0xd631 },
  { petId: 'rabbit-scavenger', coverage: 'full', equipment: ['ember-repeater', 'twin-arc'], movementRate: 0.68, buildSeed: 0xb710, combatSeed: 0xb711 },
  { petId: 'rabbit-scavenger', coverage: 'partial', equipment: ['ember-repeater', 'crystal-shield'], movementRate: 0.68, buildSeed: 0xb720, combatSeed: 0xb721 },
  { petId: 'rabbit-scavenger', coverage: 'inactive', equipment: ['pulse-coil', 'sentry-node'], movementRate: 0.68, buildSeed: 0xb730, combatSeed: 0xb731 },
];

function runSample(fixture: LoadoutFixture, seed: number): SampleResult {
  const coverage = resolvePetLoadoutCoverage(fixture.petId, fixture.equipment);
  assert(coverage.coverage === fixture.coverage, `${fixture.petId} ${fixture.equipment.join('+')} must resolve as ${fixture.coverage}`);
  const session = new RunSession();
  assert(session.selectPet(fixture.petId), `matrix must select unlocked pet ${fixture.petId}`);
  assert(session.toggleEquipment(fixture.equipment[0]) && session.toggleEquipment(fixture.equipment[1]), `matrix must equip ${fixture.petId} through the loadout contract`);
  assert(session.startRun(fixture.buildSeed), `matrix must start ${fixture.petId} ${fixture.coverage} through the run contract`);
  session.runState.stage = stageOne.stage;
  session.runState.route = 'quiet-crater';
  const simulation = new CombatSimulation(session.getCombatOptions(seed));
  let minimumHp = simulation.snapshot().player.hp;
  let ruleReadyMoments = 0;
  let ruleTriggers = 0;
  let peakRuleCharge = 0;
  for (let elapsed = 0; elapsed < stageOne.durationSeconds && simulation.player.hp > 0; elapsed += 0.05) {
    const before = simulation.snapshot();
    simulation.update(0.05, chooseReadableDodge(before, elapsed, fixture.movementRate));
    const events = simulation.consumeEvents();
    ruleReadyMoments += events.filter((event) => event.type === 'pet-rule-ready').length;
    ruleTriggers += events.filter((event) => event.type === 'pet-rule-triggered').length;
    collectNearbyHealing(simulation);
    minimumHp = Math.min(minimumHp, simulation.snapshot().player.hp);
    const player = simulation.snapshot().player;
    peakRuleCharge = Math.max(peakRuleCharge, player.petRuleMeter, player.repairEnergy);
  }
  const final = simulation.snapshot();
  return {
    petId: fixture.petId,
    coverage: fixture.coverage,
    seed,
    survived: final.player.hp > 0,
    minimumHp,
    kills: final.stats.kills,
    damageDealt: final.stats.damageDealt,
    damageTaken: final.stats.damageTaken,
    ruleReadyMoments,
    ruleTriggers,
    peakRuleCharge,
  };
}

function collectNearbyHealing(simulation: CombatSimulation): void {
  const snapshot = simulation.snapshot();
  for (const drop of snapshot.drops) {
    const dx = drop.x - snapshot.player.x;
    const dy = drop.y - snapshot.player.y;
    if (dx * dx + dy * dy > 112 * 112) continue;
    const collected = simulation.collectDrop(drop.id);
    if (collected?.kind === 'healing') simulation.healPlayer(collected.amount);
  }
}

function chooseReadableDodge(combat: CombatSnapshot, elapsed: number, movementRate: number): { x: number; y: number } {
  const angle = elapsed * movementRate;
  const target = { x: Math.cos(angle) * 260, y: Math.sin(angle) * 160 };
  let x = target.x - combat.player.x;
  let y = target.y - combat.player.y;
  for (const enemy of combat.enemies) {
    const dx = combat.player.x - enemy.x;
    const dy = combat.player.y - enemy.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const avoidanceRange = enemy.kind === 'elite' ? 250 : 185;
    if (distance <= 0 || distance >= avoidanceRange) continue;
    const pressure = ((avoidanceRange - distance) / avoidanceRange) * 12;
    x += dx * pressure;
    y += dy * pressure;
  }
  for (const projectile of combat.projectiles) {
    if (projectile.faction !== 'enemy') continue;
    const dx = combat.player.x - projectile.x;
    const dy = combat.player.y - projectile.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= 0 || distance >= 135) continue;
    const pressure = ((135 - distance) / 135) * 18;
    x += dx * pressure;
    y += dy * pressure;
  }
  const charger = combat.enemies
    .filter((enemy) => enemy.kind === 'charger' && (enemy.phase === 'windup' || enemy.phase === 'dash'))
    .sort((left, right) => distanceSquared(left, combat.player) - distanceSquared(right, combat.player))[0];
  if (charger && distanceSquared(charger, combat.player) <= 330 * 330) {
    const awayX = combat.player.x - charger.x;
    const awayY = combat.player.y - charger.y;
    if (charger.phase === 'windup') {
      const perpendicular = { x: -awayY, y: awayX };
      const direction = perpendicular.x * x + perpendicular.y * y >= 0 ? 1 : -1;
      x = perpendicular.x * direction;
      y = perpendicular.y * direction;
    } else {
      x = awayX;
      y = awayY;
    }
  }
  return { x, y };
}

function distanceSquared(left: { x: number; y: number }, right: { x: number; y: number }): number {
  const dx = left.x - right.x;
  const dy = left.y - right.y;
  return dx * dx + dy * dy;
}

function average(samples: readonly SampleResult[], selector: (sample: SampleResult) => number): number {
  return samples.reduce((sum, sample) => sum + selector(sample), 0) / samples.length;
}

const seedOffsets = [0, 0x121, 0x2b7] as const;
const results = fixtures.flatMap((fixture) => seedOffsets.map((offset) => runSample(fixture, fixture.combatSeed + offset)));

for (const fixture of fixtures) {
  const samples = results.filter((result) => result.petId === fixture.petId && result.coverage === fixture.coverage);
  assert(samples.length === seedOffsets.length, `${fixture.petId} ${fixture.coverage} must retain all deterministic samples`);
  assert(samples.every((sample) => sample.kills > 0), `${fixture.petId} ${fixture.coverage} must remain an interactive combat build: ${JSON.stringify(samples)}`);
  assert(samples.every((sample) => sample.damageDealt > 0), `${fixture.petId} ${fixture.coverage} must produce combat output: ${JSON.stringify(samples)}`);
  assert(samples.every((sample) => sample.survived), `${fixture.petId} ${fixture.coverage} must complete every low-pressure starter sample: ${JSON.stringify(samples)}`);
  if (fixture.coverage === 'inactive') {
    assert(samples.every((sample) => sample.ruleReadyMoments === 0), `${fixture.petId} inactive equipment must never advertise a ready rule with no valid outlet: ${JSON.stringify(samples)}`);
    assert(samples.every((sample) => sample.ruleTriggers === 0), `${fixture.petId} inactive equipment must never emit false pet-rule feedback: ${JSON.stringify(samples)}`);
    assert(average(samples, (sample) => sample.kills) >= 10, `${fixture.petId} inactive equipment must remain playable rather than being hard-disabled by pet identity: ${JSON.stringify(samples)}`);
  } else {
    assert(samples.some((sample) => sample.ruleTriggers > 0), `${fixture.petId} ${fixture.coverage} equipment must make its defining rule reachable across normal starter seeds: ${JSON.stringify(samples)}`);
  }
}

for (const petId of ['cat-scout', 'dog-warden', 'rabbit-scavenger'] as const) {
  const recommended = findPetLoadoutGuidance(petId)?.recommendedEquipmentIds;
  assert(recommended, `${petId} must declare a recommended starter pair`);
  const fixture = fixtures.find((candidate) => candidate.petId === petId && candidate.equipment[0] === recommended[0] && candidate.equipment[1] === recommended[1]);
  assert(fixture, `${petId} recommendation must be represented by the deterministic balance matrix`);
  const samples = results.filter((result) => result.petId === petId && result.coverage === fixture.coverage);
  assert(samples.every((sample) => sample.survived), `${petId} recommended starter pair must complete every low-pressure starter sample: ${JSON.stringify(samples)}`);
  assert(average(samples, (sample) => sample.kills) >= 30, `${petId} recommended starter pair must clear waves rather than merely outlast them: ${JSON.stringify(samples)}`);
  assert(samples.every((sample) => sample.ruleReadyMoments > 0), `${petId} recommended starter pair must visibly reach rule readiness in every starter sample: ${JSON.stringify(samples)}`);
}

const summary = fixtures.map((fixture) => {
  const samples = results.filter((result) => result.petId === fixture.petId && result.coverage === fixture.coverage);
  return `${fixture.petId.split('-')[0]}-${fixture.coverage}[survive ${samples.filter((sample) => sample.survived).length}/${samples.length}, minHP ${average(samples, (sample) => sample.minimumHp).toFixed(1)}, kills ${average(samples, (sample) => sample.kills).toFixed(1)}, dmg ${average(samples, (sample) => sample.damageDealt).toFixed(0)}, taken ${average(samples, (sample) => sample.damageTaken).toFixed(1)}, ready ${average(samples, (sample) => sample.ruleReadyMoments).toFixed(1)}, rules ${average(samples, (sample) => sample.ruleTriggers).toFixed(1)}, peak ${average(samples, (sample) => sample.peakRuleCharge).toFixed(0)}]`;
}).join(' ');

console.log(`Cocos pet loadout balance matrix passed: ${summary}.`);
