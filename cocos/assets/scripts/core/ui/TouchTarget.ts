export const MIN_TOUCH_TARGET_HEIGHT = 44;
export const TOUCH_TARGET_VERTICAL_GAP = 8;
export const TOUCH_TARGET_VERTICAL_STEP = MIN_TOUCH_TARGET_HEIGHT + TOUCH_TARGET_VERTICAL_GAP;

export interface TouchTargetBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function resolveVerticalTouchCenter(firstY: number, index: number): number {
  return firstY - Math.max(0, Math.floor(index)) * TOUCH_TARGET_VERTICAL_STEP;
}

export function touchTargetsOverlap(left: TouchTargetBox, right: TouchTargetBox): boolean {
  return Math.abs(left.x - right.x) * 2 < left.width + right.width
    && Math.abs(left.y - right.y) * 2 < left.height + right.height;
}
