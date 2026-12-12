import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import { findRoute } from '../assets/scripts/content/content-registry';
import type { RouteId } from '../assets/scripts/core/contracts/ids';
import type { PendingRewardSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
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

function runRealCombat(coordinator: GameCoordinator): { elapsed: number; minimumHp: number; eliteEntries: number } {
  const initial = coordinator.snapshot().combat;
  assert(initial, 'normal combat must be active before advancing time');
  const duration = initial.durationSeconds;
  let minimumHp = initial.player.hp;
  let elapsed = 0;
  let eliteEntries = 0;
  const step = 0.05;
  while (coordinator.snapshot().screen === 'combat' && elapsed <= duration + 1) {
    const player = coordinator.snapshot().combat?.player;
    assert(player, 'combat player must remain available while the stage is active');
    const angle = elapsed * 0.55;
    const target = { x: Math.cos(angle) * 260, y: Math.sin(angle) * 160 };
    const movement = { x: target.x - player.x, y: target.y - player.y };
    coordinator.dispatch({ type: 'combat.move', ...movement });
    coordinator.dispatch({ type: 'combat.tick', deltaSeconds: step });
    collectNearbyDrops(coordinator);
    eliteEntries += coordinator.consumeEvents().filter((event) => event.type === 'elite.entered').length;
    minimumHp = Math.min(minimumHp, coordinator.snapshot().combat?.player.hp ?? minimumHp);
    elapsed += step;
  }
  assert(coordinator.snapshot().screen !== 'combat', `stage should resolve through real combat within ${duration + 1}s`);
  return { elapsed, minimumHp, eliteEntries };
}

function resolveReward(coordinator: GameCoordinator, reward: PendingRewardSnapshot): void {
  if (reward.kind === 'experience-level-up') {
    coordinator.dispatch({ type: 'skill.choose', rewardId: reward.id, skillId: reward.choices[0] });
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
    coordinator.dispatch({
      type: 'equipment.reward-replace',
      rewardId: pending.id,
      equipmentId: pending.selectedEquipmentId,
      slotIndex: 5,
    });
  } else if (pending.resolution === 'specialize' && pending.selectedEquipmentId && pending.targetInstanceId !== null) {
    coordinator.dispatch({
      type: 'equipment.reward-specialize',
      rewardId: pending.id,
      equipmentId: pending.selectedEquipmentId,
      instanceId: pending.targetInstanceId,
      specialization: 'a',
    });
  } else if (pending.resolution === 'overclock' && pending.selectedEquipmentId && pending.targetInstanceId !== null) {
    coordinator.dispatch({
      type: 'equipment.reward-overclock',
      rewardId: pending.id,
      equipmentId: pending.selectedEquipmentId,
      instanceId: pending.targetInstanceId,
      enabled: false,
    });
  } else if (pending.resolution === 'maxed') {
    coordinator.dispatch({ type: 'equipment.reward-abandon', rewardId: pending.id });
  }
}

function resolveSettlement(coordinator: GameCoordinator): void {
  let guard = 0;
  while (coordinator.snapshot().run.pendingRewards.length > 0 && guard < 12) {
    resolveReward(coordinator, coordinator.snapshot().run.pendingRewards[0]);
    guard += 1;
  }
  assert(coordinator.snapshot().run.pendingRewards.length === 0, 'normal settlement must resolve every pending reward through public commands');
}

function chooseSafestRoute(coordinator: GameCoordinator): RouteId {
  const routeSnapshot = coordinator.snapshot();
  const choices = routeSnapshot.run.routeChoices;
  assert(choices.length > 0, 'normal continuation must expose a route choice');
  assert(routeSnapshot.screen === 'route', 'candidate route previews must only be published on the route screen');
  assert(routeSnapshot.routeDecisionPreviews.length === choices.length, 'route screen must publish one preview for every authoritative choice');
  assert(routeSnapshot.routeDecisionPreviews.every((preview, index) => preview.routeId === choices[index]), 'route previews must preserve the authoritative candidate order');
  const routeId = [...choices].sort((left, right) => {
    const leftRoute = findRoute(left);
    const rightRoute = findRoute(right);
    return leftRoute.enemyHealthMultiplier * leftRoute.enemySpeedMultiplier * leftRoute.spawnRateMultiplier
      - rightRoute.enemyHealthMultiplier * rightRoute.enemySpeedMultiplier * rightRoute.spawnRateMultiplier;
  })[0];
  coordinator.dispatch({ type: 'route.choose', routeId });
  const combatSnapshot = coordinator.snapshot();
  assert(combatSnapshot.screen === 'combat', 'choosing a legal route must start the next combat');
  assert(combatSnapshot.routeDecisionPreviews.length === 0, 'stale candidate previews must disappear after landing');
  assert(combatSnapshot.currentRouteBriefing?.routeId === routeId && combatSnapshot.currentRouteBriefing.stage === combatSnapshot.run.stage, 'combat briefing must retain the chosen route against the current combat stage');
  assert(combatSnapshot.currentRouteBriefing.salvage.quantity > 0, 'combat briefing must retain a factual stable salvage outcome');
  return routeId;
}

const storage = new MemoryStorage();
const coordinator = new GameCoordinator(new LocalSaveAdapter(storage));
coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
coordinator.dispatch({ type: 'pet.select', petId: 'dog-warden' });
coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'crystal-shield' });
coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
coordinator.dispatch({ type: 'run.start' });
assert(coordinator.snapshot().screen === 'combat', 'normal expedition must start through the public loadout commands');
assert(coordinator.snapshot().currentRouteBriefing?.routeId === 'quiet-crater', 'the first combat must retain its fixed route briefing');
assert(coordinator.snapshot().currentRouteBriefing?.salvage.cargoId === findRoute('quiet-crater').clearCargoId && coordinator.snapshot().currentRouteBriefing?.salvage.quantity === 1, 'the first combat briefing must expose the same stable salvage used by settlement');
assert(coordinator.snapshot().currentRouteBriefing?.eliteArrivalSeconds === null, 'the first combat briefing must not invent an elite absent from the stage contract');
const startingBuild = coordinator.snapshot().build;

const stageOne = runRealCombat(coordinator);
assert(coordinator.snapshot().run.stage === 1 && coordinator.snapshot().screen === 'settlement', 'real stage one survival must enter settlement');
assert(stageOne.eliteEntries === 0, 'first-stage combat must not fabricate a planned elite arrival');
const firstSettlement = coordinator.snapshot();
const firstSkillRewards = firstSettlement.run.pendingRewards.filter((reward) => reward.kind === 'experience-level-up');
assert((firstSettlement.run.records[0]?.kills ?? 0) > 0, 'the first real combat must kill enemies before it can produce experience growth');
assert(firstSkillRewards.length > 0 && firstSettlement.run.skillPoints === firstSkillRewards.length, 'collected kill experience must become one derived skill point per pending level-up reward');
resolveSettlement(coordinator);
const firstRefit = coordinator.snapshot().build;
assert(firstRefit.upgrades.length === firstSkillRewards.length, 'resolving the first refit must apply exactly the earned experience skills and no free stage-clear upgrade');
assert(firstRefit.stats.sources.some((source) => source.source === 'skill'), 'an earned skill must produce a visible build-stat source');
assert(JSON.stringify(firstRefit.stats) !== JSON.stringify(startingBuild.stats), 'the earned skill must change the build before the next combat');
coordinator.dispatch({ type: 'settlement.continue' });
chooseSafestRoute(coordinator);
assert(coordinator.snapshot().build.upgrades.length === firstRefit.upgrades.length, 'earned skills must survive the route transition into stage two');
assert(Math.abs((coordinator.snapshot().combat?.player.maxHp ?? 0) - coordinator.snapshot().build.stats.maxHp) < 0.001, 'stage two combat must initialize from the post-refit build stats');

const stageTwo = runRealCombat(coordinator);
assert(
  coordinator.snapshot().run.stage === 2 && coordinator.snapshot().screen === 'settlement',
  `real stage two survival must enter the extraction checkpoint (screen=${coordinator.snapshot().screen}, elapsed=${stageTwo.elapsed.toFixed(1)}, minHp=${stageTwo.minimumHp.toFixed(1)}, route=${coordinator.snapshot().run.route})`,
);
assert(stageTwo.eliteEntries === 1, 'second-stage public flow must publish exactly one successful planned elite arrival');
resolveSettlement(coordinator);
const decision = coordinator.snapshot().run.extractionDecision;
assert(decision.checkpoint && decision.nextStage === 3, 'normal second settlement must expose the Boss risk decision');
if (decision.atRiskQuantity > 0) coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
coordinator.dispatch({ type: 'settlement.continue' });
chooseSafestRoute(coordinator);

const bossStage = runRealCombat(coordinator);
assert(coordinator.snapshot().run.stage === 3 && coordinator.snapshot().screen === 'settlement', 'real Boss defeat must enter final settlement instead of timing out or killing the player');
assert(bossStage.eliteEntries === 0, 'Boss stage must not fabricate a separate elite arrival');
resolveSettlement(coordinator);
coordinator.dispatch({ type: 'settlement.continue' });
const result = coordinator.snapshot();
assert(result.profile.unlockedEquipment?.includes('rift-railgun'), 'the first successful full return must visibly unlock the railgun research line');
assert(result.screen === 'result' && result.run.outcome === 'victory', 'three real combats must end in expedition victory without run.skip-stage');
assert(result.profile.cargoStored === result.run.cargoCount && result.profile.cargoStored > 0, 'Boss victory must commit all carried cargo exactly once');
assert(result.run.records.length === 3, 'normal victory must retain one record for each of the three combats');
assert(result.run.records.every((record) => record.equipmentContributions.some((contribution) => contribution.damage > 0)), 'every real combat record must retain at least one factual equipment output contribution');
assert(result.run.records.every((record) => new Set(record.equipmentContributions.map((contribution) => contribution.equipmentInstanceId)).size === record.equipmentContributions.length), 'normal stage records must preserve unique slot instances instead of merging duplicate equipment ids');
assert(result.run.records.some((record) => record.equipmentContributions.some((contribution) => contribution.equipmentId === 'crystal-shield' && contribution.preventedDamage > 0)), 'a normal shield run must retain at least one factual equipment prevention result');
assert(result.run.records.every((record) => record.performance.peakEnemyCount > 0 && record.performance.peakProjectileCount > 0), 'every normal combat must freeze its real entity peaks before the coordinator releases the simulation');
assert(result.run.records.every((record) => record.performance.enemyPoolRejections >= 0 && record.performance.projectilePoolRejections >= 0), 'normal stage records must expose bounded pool pressure rather than missing or negative diagnostics');

coordinator.dispatch({ type: 'screen.open', screen: 'home' });
const homeAfterVictory = coordinator.snapshot().home;
const memorialLamp = homeAfterVictory.furnitureInstances.find((item) => item.furnitureId === 'memorial-lamp');
assert(memorialLamp, 'a successful cargo return must unlock one durable memorial-lamp instance');
assert(homeAfterVictory.trophyRecords.some((item) => item.id === 'warden-core'), 'Boss victory must unlock the warden-core trophy before entering home');
assert(homeAfterVictory.trophyRecords.some((item) => item.id === 'companion-medal' && item.sourceId === 'pet-victory'), 'the first real three-combat victory must also unlock its achievement display collectible');
assert(homeAfterVictory.roomStyles.find((style) => style.id === 'warden-ember')?.unlocked === true, 'the real Boss trophy must unlock the warden room shell without a separate progression flag');
assert(homeAfterVictory.roomStyles.find((style) => style.id === 'companion-constellation')?.unlocked === true, 'the real pet-victory trophy must unlock the companion room shell');
coordinator.dispatch({ type: 'home.room-style-select', styleId: 'warden-ember' });
assert(coordinator.snapshot().home.activeRoomStyleId === 'warden-ember', 'the newly earned Boss shell must be selectable through the public home command');

coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({
  type: 'home.furniture-place',
  instanceId: memorialLamp.instanceId,
  x: 5,
  y: 1,
  layer: 'floor',
  anchorId: null,
});
assert(coordinator.snapshot().home.editFeedback?.accepted === true, 'the returned memorial lamp must be placeable through the public home editor');
coordinator.dispatch({ type: 'home.edit-commit' });
coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: memorialLamp.instanceId, slotIndex: 0 });
assert(coordinator.snapshot().home.trophyDisplays.length === 1, 'the earned Boss trophy must attach to the placed memorial lamp');

const restored = new GameCoordinator(new LocalSaveAdapter(storage));
assert(restored.snapshot().profile.cargoStored === result.profile.cargoStored, 'returned cargo must survive a full coordinator reload');
assert(restored.snapshot().home.rooms[0]?.placements.some((item) => item.instanceId === memorialLamp.instanceId), 'committed memorial-lamp placement must survive a full coordinator reload');
assert(restored.snapshot().home.trophyDisplays.some((item) => item.furnitureInstanceId === memorialLamp.instanceId && item.trophyId === 'warden-core'), 'Boss trophy display must survive a full coordinator reload');
assert(restored.snapshot().home.trophyRecords.some((item) => item.id === 'companion-medal'), 'the real-flow achievement collectible must survive a full coordinator reload beside the Boss trophy');
assert(restored.snapshot().home.activeRoomStyleId === 'warden-ember', 'the room shell selected after a real Boss victory must survive the same full reload');

restored.dispatch({ type: 'screen.open', screen: 'pet-select' });
restored.dispatch({ type: 'pet.select', petId: 'dog-warden' });
restored.dispatch({ type: 'loadout.toggle', equipmentId: 'crystal-shield' });
restored.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
restored.dispatch({ type: 'run.start' });
assert(restored.snapshot().screen === 'combat', 'the player must be able to start another expedition directly after restoring the decorated home');
assert(restored.snapshot().profile.runsStarted === 2, 'the restarted expedition must allocate and persist the next run sequence exactly once');

console.log(
  `Cocos normal expedition flow test passed: three real combats, extraction checkpoint, Boss victory, decorated home reload and next expedition (${stageOne.elapsed.toFixed(1)}s/${stageTwo.elapsed.toFixed(1)}s/${bossStage.elapsed.toFixed(1)}s, min HP ${stageOne.minimumHp.toFixed(1)}/${stageTwo.minimumHp.toFixed(1)}/${bossStage.minimumHp.toFixed(1)}).`,
);
