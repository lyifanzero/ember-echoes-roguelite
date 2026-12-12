import { resolveHomeEditHistoryShortcut } from '../assets/scripts/core/home/HomeEditShortcut';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(resolveHomeEditHistoryShortcut({ editing: true, control: true, shift: false, repeated: false, key: 'z' }) === 'undo', 'Ctrl+Z must resolve to undo inside the home editor');
assert(resolveHomeEditHistoryShortcut({ editing: true, control: true, shift: false, repeated: false, key: 'y' }) === 'redo', 'Ctrl+Y must resolve to redo inside the home editor');
assert(resolveHomeEditHistoryShortcut({ editing: true, control: true, shift: true, repeated: false, key: 'z' }) === 'redo', 'Ctrl+Shift+Z must provide the alternate redo convention');
assert(resolveHomeEditHistoryShortcut({ editing: true, control: false, shift: false, repeated: false, key: 'z' }) === null, 'plain Z must remain inert instead of becoming a hidden editor command');
assert(resolveHomeEditHistoryShortcut({ editing: false, control: true, shift: false, repeated: false, key: 'z' }) === null, 'Ctrl+Z outside edit mode must not mutate the home draft');
assert(resolveHomeEditHistoryShortcut({ editing: true, control: true, shift: false, repeated: false, key: 'other' }) === null, 'unrelated control chords must remain available to the platform');
assert(resolveHomeEditHistoryShortcut({ editing: true, control: true, shift: false, repeated: true, key: 'z' }) === null, 'held-key repeat must not consume multiple history entries from one press');

console.log('Cocos H2 edit shortcut test passed: Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z are edit-scoped without hidden plain-key commands.');
