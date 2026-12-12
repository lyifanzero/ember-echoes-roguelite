import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import type { EquipmentId, PetId } from '../assets/scripts/core/contracts/ids';
import type { CombatEvent } from '../assets/scripts/core/types';
import { findPet } from '../assets/scripts/content/content-registry';
import { resolveCombatObjective } from '../assets/scripts/core/combat/CombatObjective';
import { resolveBossPhaseFromIndex, resolveBossPhasePresentation } from '../assets/scripts/core/combat/BossPhase';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function advance(
  simulation: CombatSimulation,
  seconds: number,
  movement: { x: number; y: number } = { x: 0, y: 0 },
): CombatEvent[] {
  const events: CombatEvent[] = [];
  const frames = Math.ceil(seconds / 0.02);
  for (let frame = 0; frame < frames; frame++) {
    simulation.update(0.02, movement);
    events.push(...simulation.consumeEvents());
  }
  return events;
}

function createBossFixture(equipment: EquipmentId[], petId: PetId = 'cat-scout'): { simulation: CombatSimulation; bossId: number } {
  const pet = findPet(petId);
  const simulation = new CombatSimulation({
    autoSpawn: false,
    boss: true,
    seed: 0xb0550001,
    maxHp: 1000,
    projectileCapacity: 160,
    equipment,
    petId,
    moveSpeed: pet.moveSpeed,
    precision: pet.precision,
    damageMultiplier: pet.damageMultiplier,
    damageReduction: Math.min(0.55, pet.damageReduction + (equipment.includes('crystal-shield') ? 0.2 : 0)),
  });
  const boss = simulation.spawnEnemy('boss', 300, 0);
  assert(boss, 'fixed Boss fixture should spawn exactly one Boss');
  return { simulation, bossId: boss.id };
}

assert(resolveBossPhaseFromIndex(-1) === 'phase-one' && resolveBossPhaseFromIndex(0) === 'phase-one', 'damaged phase indices must safely resolve to the opening phase');
assert(resolveBossPhaseFromIndex(1) === 'phase-two' && resolveBossPhaseFromIndex(2) === 'phase-three' && resolveBossPhaseFromIndex(99) === 'phase-three', 'the two content thresholds must resolve to exactly three bounded Boss phases');
assert(resolveBossPhasePresentation('phase-three').label === '三阶段' && resolveBossPhasePresentation('phase-three').status === '临界', 'the final Boss phase must have authored player-facing language');
const phaseLanguage = (['phase-one', 'phase-two', 'phase-three', 'defeated'] as const).map((phase) => resolveBossPhasePresentation(phase));
assert(phaseLanguage.map((phase) => phase.label).join(',') === '一阶段,二阶段,三阶段,已击破', 'all Boss phases must expose distinct Chinese labels in progression order');
assert(phaseLanguage.every((phase) => phase.status.length > 0 && phase.cue.length > 0 && !phase.label.includes('phase-')), 'Boss HUD language must provide a status and action cue without leaking internal enum names');

{
  const simulation = new CombatSimulation({
    autoSpawn: true,
    boss: true,
    enemyKinds: ['boss'],
    seed: 0xb0550000,
    maxHp: 1000,
    equipment: ['crystal-shield'],
  });
  advance(simulation, 5);
  const spawnedBosses = simulation.snapshot().enemies.filter((enemy) => enemy.kind === 'boss');
  assert(spawnedBosses.length === 1, 'a real auto-spawn Boss stage must contain exactly one Boss');
  assert(
    Math.abs(spawnedBosses[0].x) <= 480 - spawnedBosses[0].radius - 12
      && Math.abs(spawnedBosses[0].y) <= 270 - spawnedBosses[0].radius - 12,
    'large Boss geometry should spawn fully inside the visible arena border',
  );
  assert(simulation.damageEnemy(spawnedBosses[0].id, 99999), 'the single auto-spawned Boss should accept lethal damage');
  advance(simulation, 5);
  assert(simulation.snapshot().enemies.every((enemy) => enemy.kind !== 'boss'), 'a defeated Boss must not respawn during the same stage');
}

{
  const { simulation, bossId } = createBossFixture(['crystal-shield']);
  const opening = advance(simulation, 1.7);
  const aimedWarning = opening.find((event) => event.type === 'boss-attack-telegraphed');
  assert(aimedWarning?.type === 'boss-attack-telegraphed' && aimedWarning.pattern === 'aimed-shot', 'phase one should announce a locked aimed shot before firing');
  const warningSnapshot = simulation.snapshot();
  assert(warningSnapshot.boss?.attackPattern === 'aimed-shot' && warningSnapshot.boss.telegraphRemaining > 0, 'Boss snapshot should expose the active aimed warning to HUD and renderer');
  const openingObjective = resolveCombatObjective(warningSnapshot, 'expedition');
  assert(openingObjective.kind === 'boss' && openingObjective.urgency === 'normal' && openingObjective.targetHp === openingObjective.targetMaxHp && openingObjective.detail.includes('超时失败'), 'Boss objective feedback must expose full HP and state that the stage deadline is a failure condition');
  const aimedFire = advance(simulation, 0.7);
  assert(aimedFire.some((event) => event.type === 'shot' && event.faction === 'enemy'), 'aimed warning should resolve into an enemy projectile');

  assert(simulation.damageEnemy(bossId, 500), 'fixed fixture should allow deterministic phase damage');
  const phaseChange = advance(simulation, 0.02);
  assert(phaseChange.some((event) => event.type === 'boss-phase-changed' && event.phase === 2), 'crossing 66% health should announce phase two');
  assert(phaseChange.some((event) => event.type === 'boss-attack-telegraphed' && event.pattern === 'radial-burst'), 'phase two should immediately announce a different radial attack language');
  const burstWarning = simulation.snapshot();
  const damagedObjective = resolveCombatObjective(burstWarning, 'expedition');
  assert(damagedObjective.progress > openingObjective.progress && damagedObjective.title.includes('二阶段') && damagedObjective.targetHp === (openingObjective.targetHp ?? 0) - 500, 'Boss objective progress must follow authoritative damage and phase state instead of the elapsed timer');
  assert(burstWarning.boss?.attackPattern === 'radial-burst' && burstWarning.boss.telegraphRemaining > 0, 'radial warning should remain observable for rendering');
  const burstFire = advance(simulation, 0.9);
  const burstShots = burstFire.filter((event) => event.type === 'shot' && event.faction === 'enemy');
  assert(burstShots.length === 10, 'radial burst should emit the bounded ten-projectile pattern defined by Boss content');
  const enemyProjectiles = simulation.snapshot().projectiles.filter((projectile) => projectile.faction === 'enemy');
  assert(enemyProjectiles.some((projectile) => projectile.playerDamageKind === 'boss-radial-burst' && projectile.sourceEnemyKind === 'boss'), 'Boss radial projectiles must carry their attack pattern and source into collision resolution');
  assert(
    enemyProjectiles.some((projectile) => projectile.vx > 0) && enemyProjectiles.some((projectile) => projectile.vx < 0)
      && enemyProjectiles.some((projectile) => projectile.vy > 0) && enemyProjectiles.some((projectile) => projectile.vy < 0),
    'radial burst should cover multiple directions instead of masquerading as another aimed shot',
  );

  assert(simulation.damageEnemy(bossId, 350), 'fixed fixture should allow crossing the 33% final-phase threshold');
  const finalPhaseChange = advance(simulation, 0.02);
  assert(finalPhaseChange.some((event) => event.type === 'boss-phase-changed' && event.phase === 3), 'crossing 33% health should announce phase three exactly as defined by the second threshold');
  const finalPhase = simulation.snapshot();
  const finalPhaseObjective = resolveCombatObjective(finalPhase, 'expedition');
  assert(finalPhase.boss?.phase === 'phase-three' && finalPhase.enemies.find((enemy) => enemy.id === bossId)?.phase === 'phase-three', 'Boss and enemy snapshots must agree on the authoritative third phase');
  assert(finalPhaseObjective.title.includes('三阶段'), 'the objective must identify the final phase instead of collapsing it into phase two');
  const criticalObjective = resolveCombatObjective({
    ...finalPhase,
    stats: { ...finalPhase.stats, elapsed: finalPhase.durationSeconds - 10 },
  }, 'expedition');
  assert(criticalObjective.urgency === 'critical' && criticalObjective.detail.includes('最后 10.0s') && criticalObjective.detail.includes('未击破即失败'), 'the final Boss deadline must become an explicit failure window instead of sharing ordinary objective language');

  assert(simulation.damageEnemy(bossId, 99999), 'fixed fixture should allow a deterministic Boss defeat');
  const defeated = simulation.snapshot();
  const defeatedObjective = resolveCombatObjective(defeated, 'expedition');
  assert(defeated.boss?.phase === 'defeated' && defeatedObjective.title.includes('已击破'), 'the post-kill snapshot must report defeated instead of reverting to phase one after the Boss entity is released');
  assert(defeatedObjective.urgency === 'resolved' && defeatedObjective.progress === 1 && defeatedObjective.targetHp === 0 && defeatedObjective.targetMaxHp === null && defeatedObjective.detail === '核心已熄灭 · 战斗结算中', 'a released Boss must expose a resolved objective without inventing HP 0/1 or repeating an obsolete timeout warning');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, durationSeconds: 40, equipment: ['crystal-shield'] });
  advance(simulation, 10);
  const survival = resolveCombatObjective(simulation.snapshot(), 'expedition');
  assert(survival.kind === 'survive' && survival.urgency === 'normal' && Math.abs(survival.progress - 0.25) < 0.001 && survival.detail.includes('存活到计时结束即完成'), 'ordinary stages must present elapsed survival progress and the real completion rule');
  const elite = simulation.spawnEnemy('elite', 200, 0);
  assert(elite, 'objective fixture must create one optional elite');
  const eliteObjective = resolveCombatObjective(simulation.snapshot(), 'expedition');
  assert(eliteObjective.kind === 'survive' && eliteObjective.detail.includes('额外奖励目标') && eliteObjective.targetHp === elite.hp, 'an elite in a survival stage must be described as an optional reward target rather than a false clear requirement');
  const survivalSnapshot = simulation.snapshot();
  const closing = resolveCombatObjective({
    ...survivalSnapshot,
    stats: { ...survivalSnapshot.stats, elapsed: survivalSnapshot.durationSeconds - 7 },
  }, 'expedition');
  assert(closing.urgency === 'closing' && closing.detail.includes('区域将在 7.0s 后稳定') && closing.detail.includes('额外奖励目标'), 'a survival stage must frame its final seconds as approaching success while keeping the elite optional');
  const resolved = resolveCombatObjective({
    ...survivalSnapshot,
    stats: { ...survivalSnapshot.stats, elapsed: survivalSnapshot.durationSeconds },
  }, 'expedition');
  assert(resolved.urgency === 'resolved' && resolved.progress === 1 && resolved.detail === '区域已稳定 · 战斗结算中', 'a completed survival timer must stop advertising an unfinished survival instruction');
}

function measureBuild(equipment: EquipmentId[], petId: PetId, movement: { x: number; y: number }): { damage: number; taken: number } {
  const { simulation } = createBossFixture(equipment, petId);
  advance(simulation, 8, movement);
  return { damage: simulation.stats.damageDealt, taken: simulation.stats.damageTaken };
}

{
  const singleTarget = measureBuild(['ember-repeater', 'rift-railgun'], 'cat-scout', { x: 0, y: 0 });
  const crowdControl = measureBuild(['pulse-coil', 'arc-coil'], 'cat-scout', { x: 0, y: 0 });
  assert(singleTarget.damage > crowdControl.damage, 'fixed Boss scenario should reveal the crowd build single-target damage shortfall');

  const exposed = measureBuild(['ember-repeater'], 'cat-scout', { x: 0, y: 0 });
  const survival = measureBuild(['crystal-shield', 'sentry-node'], 'dog-warden', { x: 0, y: 0 });
  assert(survival.taken < exposed.taken, `fixed Boss scenario should prove that the survival build reduces incoming pressure (${survival.taken} < ${exposed.taken})`);

  const mobile = measureBuild(['ember-repeater', 'twin-arc'], 'rabbit-scavenger', { x: 0, y: 1 });
  assert(mobile.taken < exposed.taken, `continuous movement should beat standing still against locked aimed warnings (${mobile.taken} < ${exposed.taken})`);
}

console.log('Cocos Boss scenario test passed: aimed and radial warnings, phase change, and representative build tradeoffs.');
