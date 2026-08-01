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
  run.finishCombat(makeStats(12), true);
  assert(run.screen === 'settlement', 'surviving a stage should open settlement');
  assert(run.cargoCount >= 1, 'a cleared stage should award sealed cargo');
  run.applyUpgrade('volatile-core');
  const afterUpgrade = run.getCombatOptions(1);
  assert((afterUpgrade.damageMultiplier ?? 0) > (beforeUpgrade.damageMultiplier ?? 0), 'volatile core should raise damage');
  assert((afterUpgrade.maxHp ?? 0) < (beforeUpgrade.maxHp ?? 0), 'volatile core should also lower max HP');
  run.continueFromSettlement();
  assert(String(run.screen) === 'route', 'the first settlement should lead to route choice');
  run.chooseRoute('rift-storm');
  assert(run.stage === 2 && String(run.screen) === 'combat', 'route selection should advance the expedition');
  const riskyRoute = run.getCombatOptions(2);
  assert((riskyRoute.enemyHealthMultiplier ?? 0) > 1.2, 'rift route should increase enemy health');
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
  assert(run.chooseSkill('volatile-core'), 'skill selection should consume the pending level-up reward');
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

console.log('Cocos run session test passed: modes, pets, loadout, tradeoffs, routes and cargo.');
