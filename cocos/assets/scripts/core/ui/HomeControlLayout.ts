import { MIN_TOUCH_TARGET_HEIGHT, resolveVerticalTouchCenter } from './TouchTarget';

export const HOME_SIDE_PANEL_CENTER_Y = -54;
export const HOME_SIDE_PANEL_HEIGHT = 400;
export const HOME_CONTROL_FIRST_ROW_Y = -16;
export const HOME_CONTROL_ROW_COUNT = 5;
export const HOME_RESIDENT_CONTROL_Y = 36;
export const HOME_TWO_COLUMN_X = [306, 394] as const;
export const HOME_TWO_COLUMN_WIDTH = 80;
export const HOME_THREE_COLUMN_X = [292, 350, 408] as const;
export const HOME_THREE_COLUMN_WIDTH = 50;
export const HOME_EDIT_COMMIT_X = [281, 327, 373, 419] as const;
export const HOME_EDIT_COMMIT_WIDTH = 38;
export const HOME_SELECTED_SLOT_TOUCH_Y = 88;
export const HOME_SELECTED_FOLLOWUP_TOUCH_Y = 36;

export function resolveHomeControlRowY(index: number): number {
  return resolveVerticalTouchCenter(HOME_CONTROL_FIRST_ROW_Y, index);
}

export function resolveHomeEditInventoryPosition(index: number): { x: number; y: number } {
  const normalizedIndex = Math.max(0, Math.floor(index));
  return {
    x: HOME_TWO_COLUMN_X[normalizedIndex % HOME_TWO_COLUMN_X.length],
    y: resolveHomeControlRowY(Math.floor(normalizedIndex / HOME_TWO_COLUMN_X.length)),
  };
}

export function buildHomeControlRowTargets(): ReadonlyArray<{ x: number; y: number; width: number; height: number }> {
  return Array.from({ length: HOME_CONTROL_ROW_COUNT }, (_, index) => ({
    x: 350,
    y: resolveHomeControlRowY(index),
    width: 168,
    height: MIN_TOUCH_TARGET_HEIGHT,
  }));
}
