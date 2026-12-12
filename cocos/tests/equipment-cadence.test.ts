import { EQUIPMENT, WEAPON_PROGRESSIONS, resolveEquipmentUnlocks } from '../assets/scripts/content/content-registry';
import { EquipmentLoadout } from '../assets/scripts/core/run/EquipmentLoadout';
import { LootResolver } from '../assets/scripts/core/run/LootResolver';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import type { EquipmentId, RewardId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(resolveEquipmentUnlocks(0).length === 0, 'new profiles must keep the four expansion weapons locked');
assert(JSON.stringify(resolveEquipmentUnlocks(1)) === JSON.stringify(['rift-railgun']), 'the first successful return must unlock the railgun only');
assert(JSON.stringify(resolveEquipmentUnlocks(4)) === JSON.stringify(['rift-railgun', 'slag-shotgun', 'forge-sprayer', 'arc-coil']), 'four successful returns must complete horizontal weapon research');
assert(WEAPON_PROGRESSIONS.length === EQUIPMENT.length, 'every equipment candidate must have one progression definition for reward readability');
for (const progression of WEAPON_PROGRESSIONS) {
  assert(progression.levelBenefits.length === 5, `${progression.equipmentId} must describe every calibration level`);
  assert(progression.specializations.length === 2 && progression.specializations.every((branch) => branch.name && branch.benefit && branch.cost), `${progression.equipmentId} must expose two named specialization tradeoffs`);
  assert(Boolean(progression.overclock.name && progression.overclock.benefit && progression.overclock.cost), `${progression.equipmentId} must expose one named risk-overclock tradeoff`);
}

{
  const locked = LootResolver.resolveEquipment(11, 8, true, {
    unlockedEquipment: EQUIPMENT.slice(0, 6).map((item) => item.id),
    equipmentSlots: [
      { equipmentId: 'ember-repeater', level: 1, specialization: null, overclocked: false },
      { equipmentId: 'star-ring-blade', level: 1, specialization: null, overclocked: false },
    ],
    seenEquipment: [],
  });
  assert(locked.choices.every((id) => EQUIPMENT.slice(0, 6).some((item) => item.id === id)), 'locked expansion weapons must never leak into equipment offers');
}

{
  const offer = LootResolver.resolveEquipment(12, 4, true, {
    unlockedEquipment: EQUIPMENT.map((item) => item.id),
    equipmentSlots: [
      { equipmentId: 'ember-repeater', level: 2, specialization: null, overclocked: false },
      { equipmentId: 'star-ring-blade', level: 1, specialization: null, overclocked: false },
    ],
    seenEquipment: EQUIPMENT.slice(0, 6).map((item) => item.id),
  });
  assert(!['ember-repeater', 'star-ring-blade'].includes(offer.choices[0]), 'an elite offer with empty slots must guarantee one discovery candidate');
  assert(offer.choices[1] === 'ember-repeater', 'the second elite candidate must continue the highest-level calibratable item');
}

{
  const run = new RunSession();
  run.toggleEquipment('ember-repeater');
  run.toggleEquipment('star-ring-blade');
  assert(run.startRun(701), 'calibration fixture must start a legal run');
  run.screen = 'settlement';
  const target = run.equipmentInstances.find((slot) => slot?.equipmentId === 'ember-repeater');
  assert(target, 'starter repeater must expose an instance target');
  const targetLevel = () => Number(run.equipmentInstances.find((slot) => slot?.instanceId === target.instanceId)?.level ?? 0);
  const reward = (index: number) => `calibration-${index}` as RewardId;
  run.queueEquipmentReward({ offerId: reward(1), choices: ['ember-repeater'], elite: true });
  assert(run.calibrateEquipmentReward(reward(1), 'ember-repeater', target.instanceId) === 'resolved', 'first duplicate must be explicitly usable as calibration before slots are full');
  assert(run.equipmentInstances.filter(Boolean).length === 2 && targetLevel() === 2, 'calibration must raise level without occupying an empty slot');
  run.queueEquipmentReward({ offerId: reward(2), choices: ['ember-repeater'], elite: true });
  assert(run.calibrateEquipmentReward(reward(2), 'ember-repeater', target.instanceId) === 'resolved' && targetLevel() === 3, 'second calibration must reach the specialization threshold');
  run.queueEquipmentReward({ offerId: reward(3), choices: ['ember-repeater'], elite: true });
  assert(run.calibrateEquipmentReward(reward(3), 'ember-repeater', target.instanceId) === 'needs-resolution', 'third calibration must pause atomically for A/B specialization');
  assert(run.specializeEquipmentReward(reward(3), 'ember-repeater', target.instanceId, 'a') && targetLevel() === 4, 'specialization must consume that calibration and reach level four');
  run.queueEquipmentReward({ offerId: reward(4), choices: ['ember-repeater'], elite: true });
  assert(run.calibrateEquipmentReward(reward(4), 'ember-repeater', target.instanceId) === 'needs-resolution' && targetLevel() === 4, 'the fourth focused calibration must pause before level five instead of silently choosing an overclock state');
  const overclockReward = run.runState.pendingRewards[0];
  assert(overclockReward?.kind === 'equipment-chest' && overclockReward.resolution === 'overclock' && overclockReward.targetInstanceId === target.instanceId, 'level-five calibration must expose one explicit stable-versus-overclock reward state');
  assert(!run.resolveEquipmentOverclockReward(reward(4), 'ember-repeater', target.instanceId + 1, true) && targetLevel() === 4, 'an invalid overclock target must leave both level and reward unchanged');
  assert(run.resolveEquipmentOverclockReward(reward(4), 'ember-repeater', target.instanceId, true) && targetLevel() === 5, 'the explicit risk choice must atomically reach level five');
  assert(run.equipmentInstances.find((slot) => slot?.instanceId === target.instanceId)?.overclocked === true, 'choosing risk overclock must persist the enabled state on the same instance');

  run.queueEquipmentReward({ offerId: reward(5), choices: ['star-ring-blade'], elite: true });
  assert(run.chooseEquipmentReward(reward(5), 'star-ring-blade') === 'resolved', 'installing another attack copy must remain a distinct valid choice');
  assert(run.equipmentInstances.filter(Boolean).length === 3, 'install intent must occupy an empty slot instead of silently calibrating');
}

function slotsOf(loadout: EquipmentLoadout) {
  return loadout.instances
    .filter((slot): slot is NonNullable<typeof slot> => slot !== null)
    .map((slot) => ({ equipmentId: slot.equipmentId, level: slot.level, specialization: slot.specialization, overclocked: slot.overclocked }));
}

for (let seed = 1; seed <= 120; seed++) {
  const loadout = EquipmentLoadout.fromIds(['ember-repeater', 'star-ring-blade']);
  for (let stage = 3; stage <= 6; stage++) {
    const offer = LootResolver.resolveEquipment(seed * 100 + stage, stage, true, {
      unlockedEquipment: EQUIPMENT.map((item) => item.id),
      equipmentSlots: slotsOf(loadout),
      seenEquipment: EQUIPMENT.slice(0, 6).map((item) => item.id),
    });
    const calibrationId = offer.choices.find((id) => loadout.ids.includes(id));
    assert(calibrationId, 'elite cadence must always preserve a focused calibration option beside discovery');
    const target = loadout.instances
      .filter((slot): slot is NonNullable<typeof slot> => slot?.equipmentId === calibrationId)
      .sort((left, right) => right.level - left.level)[0];
    assert(target, 'calibration choice must resolve to a concrete equipment instance');
    if (target.level === 3 && target.specialization === null) loadout.chooseSpecialization(target.instanceId, 'a');
    assert(loadout.merge(target.instanceId) === 'merged', 'focused ten-stage cadence must consume each selected calibration');
  }
  assert(loadout.instances.some((slot) => slot?.level === 5), `seed ${seed} must make one intentional overclock path reachable by stage six`);
}

console.log('Cocos equipment cadence test passed: four-return unlocks, discovery/calibration offers, atomic level-five choices and 120 seeded overclock paths are explicit.');
