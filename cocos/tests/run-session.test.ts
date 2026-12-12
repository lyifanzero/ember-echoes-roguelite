import { RunSession } from '../assets/scripts/core/RunSession';
import { LootResolver } from '../assets/scripts/core/run/LootResolver';
import type { CombatStats } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function makeStats(kills: number): CombatStats {
  return {
    elapsed: 45,
    kills,
    shotsFired: 20,
    hits: 16,
    damageDealt: 200,
    damageTaken: 12,
  };
}

{
  const run = new RunSession();
  run.openPetSelection();
  run.selectPet('rabbit-scavenger');
  assert(run.screen === 'loadout', 'pet selection should advance to loadout');
  assert(run.toggleEquipment('ember-repeater'), 'first equipment should be selectable');
  assert(run.toggleEquipment('sentry-node'), 'second equipment should be selectable');
  assert(!run.toggleEquipment('crystal-shield'), 'starting loadout should reject a third item');
  assert(run.startRun(), 'two selected items should allow the run to start');
  assert(String(run.screen) === 'combat', 'starting a run should enter combat');
}

{
  const run = new RunSession();
  run.selectPet('cat-scout');
  run.toggleEquipment('ember-repeater');
  run.toggleEquipment('star-ring-blade');
  run.startRun();
  const beforeUpgrade = run.getCombatOptions(1);
  assert(run.gainExperience(105).length === 1, 'the representative skill must be earned from combat experience');
  run.finishCombat(makeStats(12), true);
  assert(run.screen === 'settlement', 'surviving a stage should open settlement');
  assert(run.cargoCount >= 1, 'a cleared stage should award sealed cargo');
  const skillReward = run.pendingRewards.find((reward) => reward.kind === 'experience-level-up');
  assert(skillReward?.kind === 'experience-level-up', 'level-up should expose a skill reward at settlement');
  assert(run.chooseSkill(skillReward.id, 'volatile-core'), 'the chosen skill must come from its pending experience reward');
  const afterUpgrade = run.getCombatOptions(1);
  assert((afterUpgrade.damageMultiplier ?? 0) > (beforeUpgrade.damageMultiplier ?? 0), 'volatile core should raise damage');
  assert((afterUpgrade.maxHp ?? 0) < (beforeUpgrade.maxHp ?? 0), 'volatile core should also lower max HP');
  run.continueFromSettlement();
  assert(String(run.screen) === 'route', 'the first settlement should lead to route choice');
  const offeredRoute = run.runState.routeChoices[0];
  assert(offeredRoute !== undefined && run.chooseRoute(offeredRoute), 'one of the offered routes should be selectable');
  assert(run.stage === 2 && String(run.screen) === 'combat', 'route selection should advance the expedition');
  const selectedRoute = run.getCombatOptions(2);
  assert((selectedRoute.enemyHealthMultiplier ?? 0) > 0, 'selected route should contribute valid combat multipliers');
}

{
  const run = new RunSession();
  run.selectPet('cat-scout');
  run.toggleEquipment('ember-repeater');
  run.toggleEquipment('star-ring-blade');
  run.startRun();
  assert(run.gainExperience(105).length === 1, 'experience should produce one deterministic level-up');
  assert(run.level === 2 && run.skillPoints === 1 && run.pendingRewards.length === 1, 'level-up should expose a separate skill reward');
  run.finishCombat(makeStats(10), true);
  run.continueFromSettlement();
  assert(run.screen === 'settlement', 'settlement continue must wait for pending skill selection');
  const pendingSkill = run.pendingRewards[0];
  assert(pendingSkill?.kind === 'experience-level-up', 'the pending reward should identify the level-up being resolved');
  const beforeRejectedChoice = JSON.stringify(run.runState.snapshot());
  assert(!run.chooseSkill('missing-reward' as import('../assets/scripts/core/contracts/ids').RewardId, 'volatile-core'), 'skill selection should reject an unrelated reward id');
  assert(JSON.stringify(run.runState.snapshot()) === beforeRejectedChoice, 'a rejected skill command must have no side effects');
  assert(run.chooseSkill(pendingSkill.id, 'volatile-core'), 'skill selection should consume the matching pending level-up reward');
  assert(!run.chooseSkill(pendingSkill.id, 'volatile-core'), 'the same level-up reward cannot be consumed twice');
  run.continueFromSettlement();
  assert(String(run.screen) === 'route', 'settlement should continue after the pending skill is resolved');
}

{
  const run = new RunSession();
  run.selectPet('cat-scout');
  run.toggleEquipment('ember-repeater');
  run.toggleEquipment('star-ring-blade');
  run.startRun();
  const offer = LootResolver.resolveSealedCargo(77, 1, 0, true);
  run.queueCargoReward(offer, true);
  assert(run.pendingRewards.length === 1, 'sealed cargo should remain pending until the player chooses it');
  assert(run.chooseCargo(offer.offerId, offer.choices[0]), 'chosen sealed cargo should enter the run cargo hold');
  assert(run.cargoCount === 1 && run.runState.snapshot().pendingRewards.length === 0, 'resolved cargo should update the transient run state only');
}

{
  const run = new RunSession();
  run.selectMode('endless');
  run.selectPet('dog-warden');
  run.toggleEquipment('crystal-shield');
  run.toggleEquipment('sentry-node');
  run.startRun();
  const options = run.getCombatOptions(7);
  assert(options.durationSeconds === 180, 'endless mode should retain the 180 second survival contract');
  assert((options.damageReduction ?? 0) >= 0.3, 'dog and shield should combine their defensive budget');
}

{
  const run = new RunSession();
  run.selectPet('cat-scout');
  run.toggleEquipment('ember-repeater');
  run.toggleEquipment('star-ring-blade');
  run.startRun();
  run.finishCombat(makeStats(3), false, {
    damageSources: [{ kind: 'boss-radial-burst', enemyKind: 'boss', damage: 64, hits: 4 }],
    lastDamage: { kind: 'boss-aimed-shot', enemyId: 91, enemyKind: 'boss', x: 0, y: 0, amount: 18, atElapsed: 45 },
    performance: { peakEnemyCount: 19.9, peakProjectileCount: 84.7, enemyPoolRejections: 2.9, projectilePoolRejections: -4 },
  });
  const defeatRecord = run.runState.snapshot().records[0];
  assert(run.screen === 'result' && defeatRecord?.outcome === 'defeat', 'a failed combat should still produce one visible stage report');
  assert(run.runState.snapshot().outcome === 'defeat', 'failed combat should expose an explicit defeat outcome');
  assert(defeatRecord.dominantThreat?.kind === 'boss-radial-burst' && defeatRecord.finalHit?.kind === 'boss-aimed-shot', 'defeat report should distinguish accumulated pressure from the final hit');
  assert(defeatRecord.performance.peakEnemyCount === 19 && defeatRecord.performance.peakProjectileCount === 84 && defeatRecord.performance.enemyPoolRejections === 2 && defeatRecord.performance.projectilePoolRejections === 0, 'stage performance must freeze bounded integer metrics before the combat simulation is released');
  assert(defeatRecord.securedCargoRetained === 0 && defeatRecord.riskCargoLost === 0, 'a first-stage defeat with an empty hold must report zero retained and lost cargo instead of inventing a loss');
  defeatRecord.performance.peakEnemyCount = 999;
  assert(run.runState.snapshot().records[0].performance.peakEnemyCount === 19, 'public snapshots must clone frozen performance metrics instead of exposing mutable run-state references');
}

{
  const first = new RunSession();
  const second = new RunSession();
  for (const run of [first, second]) {
    run.selectPet('cat-scout');
    run.toggleEquipment('ember-repeater');
    run.toggleEquipment('star-ring-blade');
    assert(run.startRun(0x1234abcd), 'fixed-seed replay setup should start');
    run.prepareCombatStage();
  }

  const initialReplay = first.runState.snapshot().replay;
  assert(initialReplay.runSeed === 0x1234abcd, 'replay summary should retain the public run seed');
  assert(initialReplay.combatSeed !== initialReplay.lootSeed && initialReplay.lootSeed !== initialReplay.upgradeSeed, 'gameplay systems should use distinct random streams');

  first.nextLootRollSeed();
  first.nextLootRollSeed();
  assert(first.gainExperience(105).length === 1 && second.gainExperience(105).length === 1, 'both fixed-seed runs should level identically');
  const firstReward = first.pendingRewards[0];
  const secondReward = second.pendingRewards[0];
  assert(firstReward?.kind === 'experience-level-up' && secondReward?.kind === 'experience-level-up', 'fixed-seed runs should expose upgrade offers');
  assert(JSON.stringify(firstReward.choices) === JSON.stringify(secondReward.choices), 'consuming loot randomness must not change upgrade choices');
  first.finishCombat(makeStats(10), true);
  second.finishCombat(makeStats(10), true);
  assert(first.chooseSkill(firstReward.id, firstReward.choices[0]) && second.chooseSkill(secondReward.id, secondReward.choices[0]), 'matching upgrade rewards should resolve normally');
  assert(JSON.stringify(first.runState.snapshot().replay.upgrades) === JSON.stringify(second.runState.snapshot().replay.upgrades), 'matching level-up choices must remain identical in replay diagnostics');

  first.continueFromSettlement();
  second.continueFromSettlement();
  assert(first.runState.routeSeed === second.runState.routeSeed, 'loot rolls must not change the derived route seed');
  assert(JSON.stringify(first.runState.routeChoices) === JSON.stringify(second.runState.routeChoices), 'loot rolls must not change fixed-seed route choices');
  assert(first.runState.snapshot().replay.lootRolls === 2 && second.runState.snapshot().replay.lootRolls === 0, 'replay summary should expose how many loot rolls were consumed');
}

{
  const run = new RunSession();
  run.selectPet('cat-scout');
  run.toggleEquipment('ember-repeater');
  run.toggleEquipment('star-ring-blade');
  run.startRun();
  const cargoOffer = LootResolver.resolveSealedCargo(0x5511, 1, 0, true);
  run.queueCargoReward(cargoOffer, true);
  run.queueEquipmentReward({
    offerId: 'ordered-equipment' as import('../assets/scripts/core/contracts/ids').RewardId,
    choices: ['pulse-coil', 'crystal-shield'],
    elite: true,
  });
  run.gainExperience(105);
  run.finishCombat(makeStats(10), true);
  assert(
    run.pendingRewards.map((reward) => reward.kind).join(',') === 'experience-level-up,equipment-chest,sealed-cargo',
    'settlement must expose earned skills before equipment and cargo regardless of collection order',
  );
}

console.log('Cocos run session test passed: modes, pets, loadout, deterministic streams, routes and cargo.');
