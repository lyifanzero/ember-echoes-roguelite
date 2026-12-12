import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { EQUIPMENT, UPGRADES } from '../assets/scripts/content/content-registry';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { equipmentFamiliesFor, resolveSkillChoiceSlots, resolveSkillEffects } from '../assets/scripts/core/run/SkillResolver';
import type { EquipmentId, SkillId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const starterEquipment = EQUIPMENT.slice(0, 6).map((item) => item.id);
for (let left = 0; left < starterEquipment.length; left++) {
  for (let right = left + 1; right < starterEquipment.length; right++) {
    const loadout = [starterEquipment[left], starterEquipment[right]] as const;
    const equippedFamilies = equipmentFamiliesFor(loadout);
    for (let level = 2; level <= 6; level++) {
      const first = resolveSkillChoiceSlots(0x51aa77, level, loadout, []);
      const second = resolveSkillChoiceSlots(0x51aa77, level, loadout, []);
      assert(JSON.stringify(first) === JSON.stringify(second), 'same run seed, level and loadout must reproduce the same three skill slots');
      assert(first.length === 3 && new Set(first.map((slot) => slot.skillId)).size === 3, 'every level-up must expose three distinct skill candidates');
      assert(first.map((slot) => slot.role).join(',') === 'general,equipment-synergy,new-direction', 'candidate order must preserve the three semantic slots');
      const synergy = UPGRADES.find((skill) => skill.id === first[1].skillId);
      assert(synergy?.role === 'equipment-synergy', 'the middle candidate must be an explicit equipment-synergy skill');
      assert(synergy.synergyFamilies?.some((family) => equippedFamilies.has(family)), 'the synergy candidate must intersect the actual equipped families');
    }
  }
}

const firstDirections = resolveSkillChoiceSlots(0x8811, 2, ['ember-repeater', 'crystal-shield'], []);
const firstDirection = firstDirections[2].skillId;
const nextDirections = resolveSkillChoiceSlots(0x8811, 3, ['ember-repeater', 'crystal-shield'], [firstDirection]);
assert(nextDirections[2].skillId !== firstDirection, 'new-direction slot must prefer an unseen direction while one remains');

const precisionEffects = resolveSkillEffects(['hunter-synchronizer'], ['ember-repeater', 'star-ring-blade']);
assert(precisionEffects.equipmentDamageMultipliers['ember-repeater'] === 1.22, 'precision synergy must affect a precision-family weapon');
assert(precisionEffects.equipmentDamageMultipliers['star-ring-blade'] === undefined, 'precision synergy must not leak into a close-area weapon');
const closeEffects = resolveSkillEffects(['proximity-inductor'], ['ember-repeater', 'star-ring-blade']);
assert(closeEffects.equipmentDamageMultipliers['star-ring-blade'] === 1.18 && closeEffects.equipmentDamageMultipliers['ember-repeater'] === undefined, 'close-area synergy must resolve from explicit families rather than attack category');
const stackedRepair = resolveSkillEffects(['salvage-repair-loop', 'salvage-repair-loop'], ['ember-repeater']);
assert(stackedRepair.healOnKill === 3 && stackedRepair.maxHpFlat === -10, 'repeated repair-loop choices must stack both benefit and cost once per layer');

const baselineSynergy = new CombatSimulation({ autoSpawn: false, seed: 0x1010, equipment: ['ember-repeater'], precision: 0.8 });
const boostedSynergy = new CombatSimulation({
  autoSpawn: false,
  seed: 0x1010,
  equipment: ['ember-repeater'],
  precision: 0.8,
  equipmentDamageMultipliers: { 'ember-repeater': 1.22 },
});
const baselineDamage = baselineSynergy.sampleRepeaterDamage();
const boostedDamage = boostedSynergy.sampleRepeaterDamage();
assert(Math.abs(boostedDamage / baselineDamage - 1.22) < 0.0001, 'resolved equipment synergy must change real weapon damage by its factual multiplier');

const normalHealth = new CombatSimulation({ autoSpawn: false, seed: 0x2020, equipment: ['ember-repeater'], precision: 0.8, damageMultiplier: 0.95 });
const criticalHealth = new CombatSimulation({
  autoSpawn: false,
  seed: 0x2020,
  equipment: ['ember-repeater'],
  precision: 0.8,
  damageMultiplier: 0.95,
  lowHealthThreshold: 0.4,
  lowHealthDamageMultiplier: 1.3,
  maxHp: 100,
});
criticalHealth.damagePlayer(61);
assert(criticalHealth.player.hp === 39, 'critical-capacitor scenario must enter its real below-40-percent window');
assert(Math.abs(criticalHealth.sampleRepeaterDamage() / normalHealth.sampleRepeaterDamage() - 1.3) < 0.0001, 'critical capacitor must amplify real weapon damage only inside its low-health window');

const repairCombat = new CombatSimulation({ autoSpawn: false, seed: 0x3030, equipment: ['ember-repeater'], maxHp: 100, healOnKill: 1.5 });
repairCombat.damagePlayer(10);
const repairTarget = repairCombat.spawnEnemy('scavenger', 20, 0);
assert(repairTarget, 'repair-loop scenario must spawn a real enemy');
repairCombat.consumeEvents();
repairCombat.damageEnemy(repairTarget.id, repairTarget.maxHp + 1);
const repairEvents = repairCombat.consumeEvents();
assert(repairCombat.player.hp === 91.5, 'repair loop must restore the configured amount on a real kill without exceeding max HP');
assert(repairEvents.some((event) => event.type === 'skill-triggered' && event.skillId === 'salvage-repair-loop' && event.amount === 1.5), 'repair loop must emit a factual trigger event for presentation');

const session = new RunSession();
session.selectPet('cat-scout');
session.toggleEquipment('ember-repeater');
session.toggleEquipment('crystal-shield');
assert(session.startRun(0x5151), 'integrated skill reward scenario must start through the loadout contract');
assert(session.gainExperience(105).length === 1, 'integrated skill reward scenario must earn exactly one level');
const reward = session.pendingRewards[0];
assert(reward?.kind === 'experience-level-up', 'earned experience must create one pending skill reward');
const roles = reward.choices.map((skillId) => UPGRADES.find((skill) => skill.id === skillId)?.role);
assert(roles.join(',') === 'general,equipment-synergy,new-direction', 'RunSession must preserve the semantic slot order in its public reward snapshot');
const integratedSynergy = UPGRADES.find((skill) => skill.id === reward.choices[1]);
assert(integratedSynergy?.synergyFamilies?.some((family) => equipmentFamiliesFor(session.equipmentInstances.filter((item): item is NonNullable<typeof item> => item !== null).map((item) => item.equipmentId)).has(family)), 'public reward synergy must match the current instance loadout');

const burstSession = new RunSession();
burstSession.selectPet('cat-scout');
burstSession.toggleEquipment('ember-repeater');
burstSession.toggleEquipment('crystal-shield');
assert(burstSession.startRun(0x7171), 'burst level-up scenario must start through the loadout contract');
assert(burstSession.gainExperience(300).length === 2, 'one large experience pickup must preserve both overflow levels');
const burstRewards = burstSession.pendingRewards.filter((pending) => pending.kind === 'experience-level-up');
assert(burstRewards.length === 2, 'overflow experience must create one independently resolvable reward per level');
assert(burstRewards[0].choices[2] !== burstRewards[1].choices[2], 'simultaneously pending new-direction slots must avoid repeating an already offered direction while another remains');

const allSkillIds = new Set(UPGRADES.map((skill) => skill.id as SkillId));
assert(allSkillIds.size === UPGRADES.length && UPGRADES.length === 8, 'A1 skill content must contain eight unique data-driven skills');
assert(EQUIPMENT.every((item) => item.families.length > 0), 'every equipment definition must declare at least one explicit family');

console.log('Cocos skill progression test passed: three semantic slots, explicit equipment families, stacking, real synergy, critical output and kill repair are factual.');
