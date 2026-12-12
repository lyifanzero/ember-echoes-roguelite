import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { ACTIVE_EXPEDITION, ROUTES } from '../assets/scripts/content/content-registry';
import type { EquipmentId, PetId, UpgradeId } from '../assets/scripts/core/contracts/ids';
import type { CombatSnapshot } from '../assets/scripts/core/contracts/snapshots';
import { RunSession } from '../assets/scripts/core/run/RunSession';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

interface BuildFixture {
  petId: PetId;
  equipment: readonly [EquipmentId, EquipmentId];
  upgradeId: UpgradeId;
  movementRate: number;
  buildSeed: number;
  combatSeed: number;
}

interface MatrixResult {
  routeId: string;
  petId: PetId;
  survived: boolean;
  minimumHp: number;
  kills: number;
  peakEnemyCount: number;
  seed: number;
  damageBreakdown: string;
}

const stageTwo = ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === 2)!;
assert(stageTwo, 'route balance matrix requires the A1 route-choice stage');

const builds: readonly BuildFixture[] = [
  { petId: 'cat-scout', equipment: ['ember-repeater', 'crystal-shield'], upgradeId: 'reinforced-suit', movementRate: 0.55, buildSeed: 0x7a00, combatSeed: 0x7a11 },
  { petId: 'dog-warden', equipment: ['crystal-shield', 'ember-repeater'], upgradeId: 'rapid-servos', movementRate: 0.48, buildSeed: 0x7a21, combatSeed: 0x7a36 },
  { petId: 'rabbit-scavenger', equipment: ['ember-repeater', 'twin-arc'], upgradeId: 'reinforced-suit', movementRate: 0.68, buildSeed: 0x7a41, combatSeed: 0x7a5b },
];

function runRoute(routeId: typeof ROUTES[number]['id'], build: BuildFixture, seed: number): MatrixResult {
  const session = new RunSession();
  assert(session.selectPet(build.petId), `matrix must select unlocked pet ${build.petId}`);
  assert(session.toggleEquipment(build.equipment[0]) && session.toggleEquipment(build.equipment[1]), `matrix must equip ${build.petId} through the loadout contract`);
  assert(session.startRun(build.buildSeed), `matrix must start the fixed representative ${build.petId} build`);
  assert(session.gainExperience(105).length === 1, `matrix must earn the representative ${build.petId} skill through experience`);
  session.finishCombat({ elapsed: 45, kills: 10, shotsFired: 20, hits: 16, damageDealt: 200, damageTaken: 12 }, true);
  const skillReward = session.pendingRewards.find((reward) => reward.kind === 'experience-level-up');
  assert(skillReward?.kind === 'experience-level-up', `matrix must earn a representative ${build.petId} skill reward`);
  const skillPriority: readonly UpgradeId[] = [
    build.upgradeId,
    'reinforced-suit',
    'field-command-link',
    'salvage-repair-loop',
    'hunter-synchronizer',
    'proximity-inductor',
    'rapid-servos',
    'critical-capacitor',
    'volatile-core',
  ];
  const offeredSkill = skillPriority.find((skillId) => skillReward.choices.includes(skillId)) ?? skillReward.choices[0];
  assert(session.chooseSkill(skillReward.id, offeredSkill), `matrix must choose the representative ${build.petId} skill through its real candidates`);
  session.runState.stage = stageTwo.stage;
  session.runState.route = routeId;
  const simulation = new CombatSimulation(session.getCombatOptions(seed));
  let minimumHp = simulation.snapshot().player.hp;
  for (let elapsed = 0; elapsed < stageTwo.durationSeconds && simulation.player.hp > 0; elapsed += 0.05) {
    const snapshot = simulation.snapshot();
    simulation.update(0.05, chooseReadableDodge(snapshot, elapsed, build.movementRate));
    for (const drop of simulation.snapshot().drops) {
      const player = simulation.snapshot().player;
      const dx = drop.x - player.x;
      const dy = drop.y - player.y;
      if (dx * dx + dy * dy > 112 * 112) continue;
      const collected = simulation.collectDrop(drop.id);
      if (collected?.kind === 'healing') simulation.healPlayer(collected.amount);
    }
    minimumHp = Math.min(minimumHp, simulation.snapshot().player.hp);
  }
  const final = simulation.snapshot();
  return {
    routeId,
    petId: build.petId,
    survived: final.player.hp > 0,
    minimumHp,
    kills: final.stats.kills,
    peakEnemyCount: final.performance.peakEnemyCount,
    seed,
    damageBreakdown: final.damageSources.map((source) => `${source.kind}:${source.enemyKind ?? 'none'}=${Math.round(source.damage)}/${source.hits}`).join(','),
  };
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
  const slam = combat.enemies
    .filter((enemy) => enemy.kind === 'juggernaut' && enemy.phase === 'slam-windup')
    .sort((left, right) => left.telegraphRemaining - right.telegraphRemaining || left.id - right.id)[0];
  if (slam && !charger) {
    const awayX = combat.player.x - slam.telegraphTargetX;
    const awayY = combat.player.y - slam.telegraphTargetY;
    const escapeRadius = slam.telegraphRadius;
    if (awayX * awayX + awayY * awayY <= escapeRadius * escapeRadius) {
      x = awayX || 1;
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

const routes = ROUTES.filter((route) => route.id !== 'boss-core');
const seedOffsets = [0, 0x121, 0x2b7] as const;
const results = routes.flatMap((route) => builds.flatMap((build) => seedOffsets.map((offset) => runRoute(route.id, build, build.combatSeed + offset))));
const matrixSummary = routes.map((route) => {
  const row = results.filter((result) => result.routeId === route.id);
  return `${route.id}[${builds.map((build) => {
    const samples = row.filter((result) => result.petId === build.petId);
    return `${build.petId.split('-')[0]}:${samples.filter((result) => result.survived).length}/${samples.length}`;
  }).join(',')}]`;
}).join(' ');
for (const route of routes) {
  const row = results.filter((result) => result.routeId === route.id);
  assert(row.every((result) => result.kills > 0), `route ${route.id} must remain interactable rather than becoming pure running with zero kills`);
  for (const build of builds) {
    const samples = row.filter((result) => result.petId === build.petId);
    assert(samples.some((result) => result.survived), `route ${route.id} must not hard-block representative ${build.petId}: ${JSON.stringify(samples)}`);
  }
}
for (const build of builds) {
  const column = results.filter((result) => result.petId === build.petId);
  const viableRoutes = routes.filter((route) => column.filter((result) => result.routeId === route.id && result.survived).length >= 1).length;
  assert(viableRoutes === routes.length, `${build.petId} must have at least one surviving sample on all ${routes.length} route languages, got ${viableRoutes}: ${JSON.stringify(column)}`);
}

console.log(`Cocos route balance matrix passed: ${matrixSummary}.`);
