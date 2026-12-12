export type PointerSource = 'touch' | 'mouse';

export type PointerCompletion =
  | 'ignore'
  | 'release-movement'
  | 'cancel-drag'
  | 'tap-drag'
  | 'drop-drag';

export interface PointerCompletionInput {
  ownerSource: PointerSource | null;
  ownerTouchId: number | null;
  eventSource: PointerSource;
  eventTouchId: number | null;
  cancelled: boolean;
  dragActive: boolean;
  dragged: boolean;
}

/**
 * Resolves pointer completion without depending on Cocos events. Only the pointer
 * that captured the gesture may finish it, and cancellation can never become a
 * tap or drop.
 */
export function resolvePointerCompletion(input: PointerCompletionInput): PointerCompletion {
  if (input.ownerSource !== input.eventSource) return 'ignore';
  if (input.eventSource === 'touch' && input.ownerTouchId !== input.eventTouchId) return 'ignore';
  if (!input.dragActive) return 'release-movement';
  if (input.cancelled) return 'cancel-drag';
  return input.dragged ? 'drop-drag' : 'tap-drag';
}
