import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import {
  PET_LOADOUT_GUIDANCE,
  findPetLoadoutGuidance,
  resolvePetLoadoutCoverage,
  supportsPetRuleEquipment,
} from '../assets/scripts/content/content-registry';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(PET_LOADOUT_GUIDANCE.length === 3 && new Set(PET_LOADOUT_GUIDANCE.map((entry) => entry.petId)).size === 3, 'the A1 selection contract must cover exactly the three playable starter pets');
for (const entry of PET_LOADOUT_GUIDANCE) {
  assert(entry.trigger.length > 0 && entry.payoff.length > 0 && entry.tradeoff.length > 0, `${entry.petId} must expose trigger, payoff and failure cost before combat`);
  assert(entry.recommendedEquipmentIds.length === 2, `${entry.petId} must offer one complete two-item starter suggestion`);
  assert(entry.recommendedEquipmentIds.some((equipmentId) => supportsPetRuleEquipment(entry.petId, equipmentId)), `${entry.petId} recommendation must include at least one equipment item that really activates its rule`);
}

assert(JSON.stringify(findPetLoadoutGuidance('cat-scout')?.supportedEquipmentIds) === JSON.stringify(['ember-repeater', 'twin-arc', 'rift-railgun']), 'cat UI support must match the three weapons checked by live hunter lock');
assert(JSON.stringify(findPetLoadoutGuidance('rabbit-scavenger')?.supportedEquipmentIds) === JSON.stringify(['ember-repeater', 'twin-arc', 'rift-railgun']), 'rabbit UI support must match the three weapons eligible for rhythm repeat');
assert(JSON.stringify(findPetLoadoutGuidance('dog-warden')?.supportedEquipmentIds) === JSON.stringify(['crystal-shield', 'sentry-node']), 'dog UI support must include only the two systems that build and spend repair energy');

assert(resolvePetLoadoutCoverage('cat-scout', []).coverage === 'empty', 'an empty loadout must remain distinct from an incompatible chosen loadout');
const inactive = resolvePetLoadoutCoverage('cat-scout', ['star-ring-blade', 'pulse-coil']);
assert(inactive.coverage === 'inactive' && inactive.supportedCount === 0 && inactive.selectedCount === 2, 'two non-rule weapons must warn that cat lock has no connected payoff');
const partial = resolvePetLoadoutCoverage('dog-warden', ['sentry-node', 'ember-repeater']);
assert(partial.coverage === 'partial' && partial.supportedCount === 1, 'the recommended dog baseline must honestly show one rule-linked and one neutral item');
assert(JSON.stringify(findPetLoadoutGuidance('dog-warden')?.recommendedEquipmentIds) === JSON.stringify(['sentry-node', 'ember-repeater']), 'dog recommendation must pair its readable sentry rule outlet with enough mobile damage to finish normal waves');
const full = resolvePetLoadoutCoverage('rabbit-scavenger', ['ember-repeater', 'twin-arc']);
assert(full.coverage === 'full' && full.supportedCount === 2, 'the rabbit precision baseline must show two live rhythm-repeat outlets');
assert(resolvePetLoadoutCoverage('rabbit-scavenger', ['ember-repeater', 'ember-repeater']).selectedCount === 1, 'coverage analysis must not inflate duplicate IDs even if a damaged caller supplies them');

const cat = new CombatSimulation({ autoSpawn: false, seed: 8401, petId: 'cat-scout', equipment: ['ember-repeater', 'pulse-coil'] });
cat.spawnEnemy('elite', 420, 0);
for (let frame = 0; frame < 70; frame++) cat.update(0.05, { x: 0, y: 0 });
const catEvents = cat.consumeEvents().filter((event) => event.type === 'pet-rule-triggered');
assert(catEvents.some((event) => event.equipmentId === 'ember-repeater'), 'a UI-marked cat weapon must produce the real hunter-lock event');
assert(catEvents.every((event) => event.equipmentId !== 'pulse-coil'), 'an unmarked cat weapon must not be advertised through a false live trigger');

const rabbit = new CombatSimulation({ autoSpawn: false, seed: 8402, petId: 'rabbit-scavenger', equipment: ['ember-repeater', 'star-ring-blade'] });
for (let segment = 0; segment < 6; segment++) {
  for (let frame = 0; frame < 18; frame++) rabbit.update(0.05, { x: segment % 2 === 0 ? 1 : -1, y: 0 });
}
assert(rabbit.snapshot().player.petRuleReady, 'rabbit fixture must fill rhythm through the same effective movement shown on the selection card');
rabbit.spawnEnemy('elite', 420, 0);
rabbit.update(0.05, { x: 1, y: 0 });
const rabbitEvents = rabbit.consumeEvents().filter((event) => event.type === 'pet-rule-triggered');
assert(rabbitEvents.some((event) => event.equipmentId === 'ember-repeater'), 'a UI-marked rabbit weapon must consume rhythm through a real repeated round');
assert(rabbitEvents.every((event) => event.equipmentId !== 'star-ring-blade'), 'orbit blades must remain unmarked because they do not consume the rabbit rhythm rule');

const inactiveRabbit = new CombatSimulation({ autoSpawn: false, seed: 8403, petId: 'rabbit-scavenger', equipment: ['star-ring-blade', 'pulse-coil'] });
for (let segment = 0; segment < 6; segment++) {
  for (let frame = 0; frame < 18; frame++) inactiveRabbit.update(0.05, { x: segment % 2 === 0 ? 1 : -1, y: 0 });
}
assert(inactiveRabbit.snapshot().player.petRuleMeter === 100, 'inactive rabbit movement may still fill the factual rhythm meter');
assert(!inactiveRabbit.snapshot().player.petRuleReady, 'a full meter without a supported equipment outlet must not claim that the rule is ready');
assert(inactiveRabbit.consumeEvents().every((event) => event.type !== 'pet-rule-ready'), 'inactive equipment must not emit a false readiness pulse');

console.log('Cocos A1 pet loadout guidance test passed: trigger, payoff, cost, recommendations and live rule-linked equipment share one factual contract.');
