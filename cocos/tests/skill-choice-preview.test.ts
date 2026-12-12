import { RunSession } from '../assets/scripts/core/run/RunSession';
import { resolveSkillChoicePreview } from '../assets/scripts/core/run/SkillResolver';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function buildWithEquipment(left: 'ember-repeater' | 'crystal-shield' | 'sentry-node', right: 'ember-repeater' | 'crystal-shield' | 'sentry-node') {
  const session = new RunSession();
  session.selectPet('dog-warden');
  session.toggleEquipment(left);
  session.toggleEquipment(right);
  return session.buildSnapshot();
}

const shieldBuild = buildWithEquipment('ember-repeater', 'crystal-shield');
const volatilePreview = resolveSkillChoicePreview('volatile-core', shieldBuild);
assert(volatilePreview, 'a known skill must produce a choice preview');
assert(volatilePreview.currentStacks === 0 && volatilePreview.nextStacks === 1, 'preview must expose the factual next stack');
const volatileDamage = volatilePreview.changes.find((change) => change.stat === 'damage');
const volatileHealth = volatilePreview.changes.find((change) => change.stat === 'max-hp');
assert(volatileDamage && Math.abs(volatileDamage.after / volatileDamage.before - 1.18) < 0.0001, 'damage preview must use the same multiplier as combat resolution');
assert(volatileHealth && Math.abs(volatileHealth.after - (volatileHealth.before - 10)) < 0.0001, 'max-health preview must show the real post-choice value');

const stackedBuild = {
  ...shieldBuild,
  upgrades: ['volatile-core'] as const,
  stats: {
    ...shieldBuild.stats,
    maxHp: shieldBuild.stats.maxHp - 10,
    damageMultiplier: shieldBuild.stats.damageMultiplier * 1.18,
  },
};
const stackedPreview = resolveSkillChoicePreview('volatile-core', stackedBuild);
assert(stackedPreview?.currentStacks === 1 && stackedPreview.nextStacks === 2, 'repeated choices must preview the next layer rather than repeat a first-layer label');
const stackedDamage = stackedPreview.changes.find((change) => change.stat === 'damage');
assert(stackedDamage && Math.abs(stackedDamage.after - shieldBuild.stats.damageMultiplier * 1.18 * 1.18) < 0.0001, 'stacked preview must compound from the current factual build value');

const shieldCommand = resolveSkillChoicePreview('field-command-link', shieldBuild);
assert(shieldCommand?.relatedEquipmentIds.join(',') === 'crystal-shield', 'field command must name the shield that made the offer relevant');
assert(!shieldCommand.changes.some((change) => change.stat === 'equipment-damage'), 'a non-attacking shield must not receive a fake equipment-damage preview');
assert(shieldCommand.changes.some((change) => change.stat === 'damage-reduction'), 'shield-linked field command must still preview its factual defense gain');

const defensiveLineBuild = buildWithEquipment('crystal-shield', 'sentry-node');
const defensiveLineCommand = resolveSkillChoicePreview('field-command-link', defensiveLineBuild);
assert(defensiveLineCommand?.relatedEquipmentIds.join(',') === 'crystal-shield,sentry-node', 'preview must name every equipped item that satisfies the skill theme');
const commandDamage = defensiveLineCommand.changes.filter((change) => change.stat === 'equipment-damage');
assert(commandDamage.length === 1 && commandDamage[0].equipmentId === 'sentry-node', 'field-command damage must target the real attacking deployment and never the shield');
assert(Math.abs(commandDamage[0].after / commandDamage[0].before - 1.18) < 0.0001, 'deployment damage preview must match the resolver multiplier');

console.log('Cocos skill choice preview test passed: actual before/after values, stacking and exact equipment targets are factual.');
