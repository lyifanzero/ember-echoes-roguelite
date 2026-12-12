import { resolvePointerCompletion } from '../assets/scripts/core/ui/PointerRelease';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const touchDrag = {
  ownerSource: 'touch' as const,
  ownerTouchId: 7,
  eventSource: 'touch' as const,
  eventTouchId: 7,
  dragActive: true,
};

assert(resolvePointerCompletion({ ...touchDrag, cancelled: false, dragged: false }) === 'tap-drag', 'a normal owned touch release without movement must remain a tap');
assert(resolvePointerCompletion({ ...touchDrag, cancelled: false, dragged: true }) === 'drop-drag', 'a normal owned dragged touch release must remain a drop');
assert(resolvePointerCompletion({ ...touchDrag, cancelled: true, dragged: false }) === 'cancel-drag', 'a cancelled touch must never activate a pending tap');
assert(resolvePointerCompletion({ ...touchDrag, cancelled: true, dragged: true }) === 'cancel-drag', 'a cancelled dragged touch must never commit a drop');
assert(resolvePointerCompletion({ ...touchDrag, eventTouchId: 8, cancelled: false, dragged: true }) === 'ignore', 'a second finger must not finish the first finger gesture');
assert(resolvePointerCompletion({ ...touchDrag, eventSource: 'mouse', eventTouchId: null, cancelled: false, dragged: true }) === 'ignore', 'synthetic mouse release must not steal an active touch gesture');
assert(resolvePointerCompletion({ ...touchDrag, dragActive: false, cancelled: true, dragged: false }) === 'release-movement', 'cancelling owned combat movement must release it and return movement to zero');
assert(resolvePointerCompletion({ ownerSource: null, ownerTouchId: null, eventSource: 'touch', eventTouchId: 7, cancelled: true, dragActive: false, dragged: false }) === 'ignore', 'a cancellation without pointer ownership must have no side effects');
assert(resolvePointerCompletion({ ownerSource: 'mouse', ownerTouchId: null, eventSource: 'mouse', eventTouchId: null, cancelled: false, dragActive: true, dragged: true }) === 'drop-drag', 'owned desktop drag release must retain the same drop semantics');

console.log('Cocos pointer release test passed: touch cancel, gesture ownership, multi-finger isolation and mouse parity are deterministic.');
