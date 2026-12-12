import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';
import { findRoute } from '../assets/scripts/content/content-registry';
import type { EquipmentId, PetId, UpgradeId } from '../assets/scripts/core/contracts/ids';
import type { GameEvent } from '../assets/scripts/core/contracts/events';
import type { PendingRewardSnapshot } from '../assets/scripts/core/contracts/snapshots';
import type { CombatSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

interface PetRunFixture {
  petId: PetId;
  equipment: readonly [EquipmentId, EquipmentId];
  movementRate: number;
  upgradeId: UpgradeId;
}

interface PetRunResult {
  petId: PetId;
  elapsed: number[];
  minimumHp: number[];
  ruleReadyMoments: number;
  ruleTriggers: number;
}

function collectNearbyDrops(coordinator: GameCoordinator): void {
  const combat = coordinator.snapshot().combat;
  if (!combat) return;
  for (const drop of combat.drops) {
    const dx = drop.x - combat.player.x;
    const dy = drop.y - combat.player.y;
    if (dx * dx + dy * dy <= 112 * 112) coordinator.dispatch({ type: 'combat.collect', dropId: drop.id });
  }
}

function runCombat(coordinator: GameCoordinator, movementRate: number): { elapsed: number; minimumHp: number; events: GameEvent[] } {
  const initial = coordinator.snapshot().combat;
  assert(initial, 'pet expedition stage must begin with a live combat snapshot');
  let elapsed = 0;
  let minimumHp = initial.player.hp;
  const events: GameEvent[] = [];
  while (coordinator.snapshot().screen === 'combat' && elapsed <= initial.durationSeconds + 1) {
    const player = coordinator.snapshot().combat?.player;
    assert(player, 'player should exist while a three-pet stage remains in combat');
    const movement = chooseReadableDodge(coordinator.snapshot().combat!, elapsed, movementRate);
    coordinator.dispatch({ type: 'combat.move', ...movement });
    coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 0.05 });
    collectNearbyDrops(coordinator);
    events.push(...coordinator.consumeEvents());
    minimumHp = Math.min(minimumHp, coordinator.snapshot().combat?.player.hp ?? minimumHp);
    elapsed += 0.05;
  }
  assert(coordinator.snapshot().screen !== 'combat', `stage must resolve without run.skip-stage (elapsed=${elapsed.toFixed(1)})`);
  return { elapsed, minimumHp, events };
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
    const avoidanceRange = enemy.kind === 'elite' || enemy.kind === 'boss' ? 250 : 185;
    if (distance <= 0 || distance >= avoidanceRange) continue;
    const pressure = ((avoidanceRange - distance) / avoidanceRange) * 12;
    x += dx * pressure;
    y += dy * pressure;
  }
  const charger = combat.enemies
    .filter((enemy) => enemy.kind === 'charger' && (enemy.phase === 'windup' || enemy.phase === 'dash'))
    .sort((left, right) => distanceSquared(left, combat.player) - distanceSquared(right, combat.player))[0];
  if (charger && distanceSquared(charger, combat.player) <= 330 * 330) {
    const fromChargerX = combat.player.x - charger.x;
    const fromChargerY = combat.player.y - charger.y;
    if (charger.phase === 'windup') {
      const perpendicularA = { x: -fromChargerY, y: fromChargerX };
      const direction = perpendicularA.x * x + perpendicularA.y * y >= 0 ? 1 : -1;
      x = perpendicularA.x * direction;
      y = perpendicularA.y * direction;
    } else {
      x = fromChargerX;
      y = fromChargerY;
    }
  }
  if (combat.boss?.attackPattern === 'aimed-shot' && combat.boss.telegraphRemaining > 0) {
    const boss = combat.enemies.find((enemy) => enemy.kind === 'boss');
    if (boss) {
      const fromBossX = combat.player.x - boss.x;
      const fromBossY = combat.player.y - boss.y;
      const perpendicularA = { x: -fromBossY, y: fromBossX };
      const direction = perpendicularA.x * x + perpendicularA.y * y >= 0 ? 1 : -1;
      x = perpendicularA.x * direction;
      y = perpendicularA.y * direction;
    }
  }
  return { x, y };
}

function distanceSquared(left: { x: number; y: number }, right: { x: number; y: number }): number {
  const dx = left.x - right.x;
  const dy = left.y - right.y;
  return dx * dx + dy * dy;
}

function resolveReward(coordinator: GameCoordinator, reward: PendingRewardSnapshot, preferredUpgradeId?: UpgradeId): void {
  if (reward.kind === 'experience-level-up') {
    const skillId = preferredUpgradeId && reward.choices.includes(preferredUpgradeId) ? preferredUpgradeId : reward.choices[0];
    coordinator.dispatch({ type: 'skill.choose', rewardId: reward.id, skillId });
    return;
  }
  if (reward.kind === 'sealed-cargo') {
    coordinator.dispatch({ type: 'cargo.choose', rewardId: reward.id, cargoId: reward.choices[0] });
    return;
  }
  coordinator.dispatch({ type: 'equipment.acquire', rewardId: reward.id, equipmentId: reward.choices[0] });
  const pending = coordinator.snapshot().run.pendingRewards[0];
  if (pending?.kind !== 'equipment-chest' || pending.id !== reward.id) return;
  if (pending.resolution === 'replace' && pending.selectedEquipmentId) {
    coordinator.dispatch({ type: 'equipment.reward-replace', rewardId: pending.id, equipmentId: pending.selectedEquipmentId, slotIndex: 5 });
  } else if (pending.resolution === 'specialize' && pending.selectedEquipmentId && pending.targetInstanceId !== null) {
    coordinator.dispatch({
      type: 'equipment.reward-specialize',
      rewardId: pending.id,
      equipmentId: pending.selectedEquipmentId,
      instanceId: pending.targetInstanceId,
      specialization: 'a',
    });
  } else if (pending.resolution === 'overclock' && pending.selectedEquipmentId && pending.targetInstanceId !== null) {
    coordinator.dispatch({ type: 'equipment.reward-overclock', rewardId: pending.id, equipmentId: pending.selectedEquipmentId, instanceId: pending.targetInstanceId, enabled: false });
  } else if (pending.resolution === 'maxed') {
    coordinator.dispatch({ type: 'equipment.reward-abandon', rewardId: pending.id });
  }
}

function resolveSettlement(coordinator: GameCoordinator, upgradeId: UpgradeId): void {
  let guard = 0;
  while (coordinator.snapshot().run.pendingRewards.length > 0 && guard < 12) {
    resolveReward(coordinator, coordinator.snapshot().run.pendingRewards[0], upgradeId);
    guard += 1;
  }
  assert(
    coordinator.snapshot().run.pendingRewards.length === 0,
    `three-pet settlement should resolve all rewards through public commands: ${JSON.stringify(coordinator.snapshot().run.pendingRewards)}`,
  );
}

function continueThroughSafestRoute(coordinator: GameCoordinator): void {
  coordinator.dispatch({ type: 'settlement.continue' });
  const choices = coordinator.snapshot().run.routeChoices;
  assert(choices.length > 0, 'continuing a pet run should expose a legal route');
  const routeId = [...choices].sort((left, right) => {
    const leftRoute = findRoute(left);
    const rightRoute = findRoute(right);
    return leftRoute.enemyHealthMultiplier * leftRoute.enemySpeedMultiplier * leftRoute.spawnRateMultiplier
      - rightRoute.enemyHealthMultiplier * rightRoute.enemySpeedMultiplier * rightRoute.spawnRateMultiplier;
  })[0];
  coordinator.dispatch({ type: 'route.choose', routeId });
  assert(coordinator.snapshot().screen === 'combat', 'safest offered route should start the next real combat');
}

function completeRun(fixture: PetRunFixture): PetRunResult {
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null));
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
  coordinator.dispatch({ type: 'pet.select', petId: fixture.petId });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: fixture.equipment[0] });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: fixture.equipment[1] });
  coordinator.dispatch({ type: 'run.start' });
  assert(coordinator.snapshot().screen === 'combat', `${fixture.petId} should start through the normal loadout contract`);
  const stages: Array<{ elapsed: number; minimumHp: number; events: GameEvent[] }> = [];
  stages.push(runCombat(coordinator, fixture.movementRate));
  assert(coordinator.snapshot().screen === 'settlement', `${fixture.petId} should survive stage one`);
  resolveSettlement(coordinator, fixture.upgradeId);
  continueThroughSafestRoute(coordinator);
  stages.push(runCombat(coordinator, fixture.movementRate));
  assert(
    coordinator.snapshot().screen === 'settlement',
    `${fixture.petId} should survive stage two (minHp=${stages[1].minimumHp.toFixed(1)}, report=${JSON.stringify(coordinator.snapshot().run.records[coordinator.snapshot().run.records.length - 1])})`,
  );
  resolveSettlement(coordinator, fixture.upgradeId);
  const checkpoint = coordinator.snapshot().run.extractionDecision;
  assert(checkpoint.checkpoint && checkpoint.nextStage === 3, `${fixture.petId} should reach the stage-two extraction decision`);
  if (checkpoint.atRiskQuantity > 0) coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
  continueThroughSafestRoute(coordinator);
  stages.push(runCombat(coordinator, fixture.movementRate));
  assert(coordinator.snapshot().screen === 'settlement', `${fixture.petId} should defeat the Boss (minHp=${stages[2].minimumHp.toFixed(1)})`);
  resolveSettlement(coordinator, fixture.upgradeId);
  coordinator.dispatch({ type: 'settlement.continue' });
  const result = coordinator.snapshot();
  assert(result.screen === 'result' && result.run.outcome === 'victory', `${fixture.petId} should defeat the Boss through real combat`);
  assert(result.run.records.length === 3 && result.run.records.every((record) => record.outcome === 'cleared'), `${fixture.petId} should retain three cleared combat reports`);
  assert(result.profile.cargoStored === result.run.cargoCount && result.profile.cargoStored > 0, `${fixture.petId} should commit carried cargo exactly once`);
  assert(result.profile.homeResidentPetId === fixture.petId && result.home.pet.petId === fixture.petId, `${fixture.petId} should become the visible home resident after returning from a successful expedition`);
  const events = stages.flatMap((stage) => stage.events);
  return {
    petId: fixture.petId,
    elapsed: stages.map((stage) => stage.elapsed),
    minimumHp: stages.map((stage) => stage.minimumHp),
    ruleReadyMoments: events.filter((event) => event.type === 'pet.rule-ready' && event.petId === fixture.petId).length,
    ruleTriggers: events.filter((event) => event.type === 'pet.rule-triggered' && event.petId === fixture.petId).length,
  };
}

const results = [
  completeRun({ petId: 'cat-scout', equipment: ['ember-repeater', 'crystal-shield'], movementRate: 0.55, upgradeId: 'reinforced-suit' }),
  completeRun({ petId: 'dog-warden', equipment: ['crystal-shield', 'ember-repeater'], movementRate: 0.48, upgradeId: 'rapid-servos' }),
  completeRun({ petId: 'rabbit-scavenger', equipment: ['ember-repeater', 'twin-arc'], movementRate: 0.68, upgradeId: 'reinforced-suit' }),
];

for (const result of results) {
  assert(result.ruleReadyMoments > 0, `${result.petId} should publish its defining rule readiness through the normal coordinator event boundary`);
  assert(result.ruleTriggers > 0, `${result.petId} should trigger its defining rule during a normal three-stage run`);
}
assert(results.every((result) => result.minimumHp.every((hp) => hp > 0)), 'all three A1 pets should remain alive in the fixed normal-flow baseline');

console.log(`Cocos three-pet expedition flow test passed: ${results.map((result) => `${result.petId} ${result.elapsed.map((value) => value.toFixed(1)).join('/')}s minHP ${result.minimumHp.map((value) => value.toFixed(1)).join('/')} ready ${result.ruleReadyMoments} triggers ${result.ruleTriggers}`).join(' | ')}.`);
