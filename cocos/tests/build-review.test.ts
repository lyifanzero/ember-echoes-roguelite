import { resolveBuildReviewRows } from '../assets/scripts/core/run/BuildReview';
import type { EquipmentSlotSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const slots: readonly (EquipmentSlotSnapshot | null)[] = [
  { instanceId: 1, slotIndex: 0, equipmentId: 'ember-repeater', level: 2, specialization: null, overclocked: false, source: 'starter' },
  { instanceId: 2, slotIndex: 1, equipmentId: 'crystal-shield', level: 1, specialization: null, overclocked: false, source: 'starter' },
  { instanceId: 3, slotIndex: 2, equipmentId: 'sentry-node', level: 5, specialization: 'b', overclocked: true, source: 'reward' },
  null,
  null,
  null,
];

const names = new Map([
  ['ember-repeater', '余烬连弩'],
  ['crystal-shield', '炽晶护盾'],
  ['sentry-node', '折叠自动炮塔'],
  ['volatile-core', '不稳定弹芯'],
  ['critical-capacitor', '临界电容'],
]);
const review = resolveBuildReviewRows(
  slots,
  ['volatile-core', 'critical-capacitor', 'volatile-core'],
  (id) => names.get(id) ?? id,
  (id) => names.get(id) ?? id,
  ['critical-capacitor'],
);

assert(review.equipmentRows.length === 2, 'a six-slot build review must always have two stable equipment rows');
assert(review.equipmentRows[0].includes('3 折叠自动炮塔 L5B★'), 'the build review must include equipment acquired after the initial two-item loadout');
assert(review.equipmentRows[1].includes('4 空槽') && review.equipmentRows[1].includes('6 空槽'), 'the second review row must preserve slot identity instead of collapsing empties');
assert(review.skillRows.length === 1, 'two unique skills must fit in one bounded review row');
assert(review.skillRows[0].includes('不稳定弹芯×2'), 'repeated skills must aggregate into a factual stack count');
assert(review.skillRows[0].includes('临界电容×1［激活］'), 'active behavior skills must retain their pause-state marker');

const eightSkills = resolveBuildReviewRows(
  slots,
  ['volatile-core', 'rapid-servos', 'reinforced-suit', 'hunter-synchronizer', 'proximity-inductor', 'field-command-link', 'salvage-repair-loop', 'critical-capacitor'],
  (id) => names.get(id) ?? id,
  (id) => id,
);
assert(eightSkills.skillRows.length === 2, 'the complete current eight-skill pool must be bounded to two rows');
assert(eightSkills.skillRows.every((row) => row.split(' · ').length <= 4), 'each skill review row must contain at most four entries');

console.log('Cocos build review test passed: authoritative six slots, empty positions, stacked skills and bounded rows are factual.');
