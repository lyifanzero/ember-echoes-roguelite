import { resolveCombatSkillDisplay } from '../assets/scripts/core/run/SkillResolver';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const display = resolveCombatSkillDisplay(
  ['volatile-core', 'rapid-servos', 'volatile-core', 'critical-capacitor', 'salvage-repair-loop'],
  ['critical-capacitor'],
  2,
);
assert(display.all.length === 4 && display.hiddenCount === 2, 'duplicate layers must aggregate while overflow reports unique hidden skills');
assert(display.visible[0].skillId === 'critical-capacitor' && display.visible[0].active, 'an active threshold skill must lead the combat HUD');
assert(display.visible[1].skillId === 'salvage-repair-loop' && display.visible[1].latest, 'the most recently chosen skill must remain visible for next-stage verification');
assert(display.all.find((entry) => entry.skillId === 'volatile-core')?.stacks === 2, 'the full pause list must preserve exact stacked layers');
assert(display.all.some((entry) => entry.skillId === 'rapid-servos'), 'HUD compression must not remove skills from the full pause list');

const empty = resolveCombatSkillDisplay([], [], 2);
assert(empty.visible.length === 0 && empty.all.length === 0 && empty.hiddenCount === 0, 'an empty build must remain an explicit empty display');
const hidden = resolveCombatSkillDisplay(['volatile-core'], [], -1);
assert(hidden.visible.length === 0 && hidden.hiddenCount === 1, 'invalid negative limits must clamp safely without losing the full list');

console.log('Cocos skill HUD readability test passed: active/latest priority, stack aggregation, overflow and full pause inventory are deterministic.');
