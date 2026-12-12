import {
  MIN_TOUCH_TARGET_HEIGHT,
  TOUCH_TARGET_VERTICAL_GAP,
  TOUCH_TARGET_VERTICAL_STEP,
  resolveVerticalTouchCenter,
  touchTargetsOverlap,
} from '../assets/scripts/core/ui/TouchTarget';
import {
  HOME_CONTROL_ROW_COUNT,
  HOME_EDIT_COMMIT_WIDTH,
  HOME_EDIT_COMMIT_X,
  HOME_RESIDENT_CONTROL_Y,
  HOME_SELECTED_FOLLOWUP_TOUCH_Y,
  HOME_SELECTED_SLOT_TOUCH_Y,
  HOME_SIDE_PANEL_CENTER_Y,
  HOME_SIDE_PANEL_HEIGHT,
  HOME_THREE_COLUMN_WIDTH,
  HOME_THREE_COLUMN_X,
  HOME_TWO_COLUMN_WIDTH,
  HOME_TWO_COLUMN_X,
  buildHomeControlRowTargets,
  resolveHomeEditInventoryPosition,
} from '../assets/scripts/core/ui/HomeControlLayout';
import { resolveCenteredColumnX } from '../assets/scripts/core/ui/SelectionLayout';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(MIN_TOUCH_TARGET_HEIGHT === 44, 'mobile flow controls must preserve the frozen 44px minimum');
assert(TOUCH_TARGET_VERTICAL_STEP === MIN_TOUCH_TARGET_HEIGHT + TOUCH_TARGET_VERTICAL_GAP, 'vertical repetition must include an explicit non-overlap gap');

const first = { x: 0, y: resolveVerticalTouchCenter(14, 0), width: 240, height: MIN_TOUCH_TARGET_HEIGHT };
const second = { x: 0, y: resolveVerticalTouchCenter(14, 1), width: 240, height: MIN_TOUCH_TARGET_HEIGHT };
assert(first.y - second.y === 52, 'two calibration targets must use the shared 52px center step');
assert(!touchTargetsOverlap(first, second), 'adjacent calibration targets must not compete for the same touch point');

const extractionFirst = { x: 0, y: resolveVerticalTouchCenter(-87, 0), width: 152, height: MIN_TOUCH_TARGET_HEIGHT };
const extractionSecond = { x: 0, y: resolveVerticalTouchCenter(-87, 1), width: 152, height: MIN_TOUCH_TARGET_HEIGHT };
assert(!touchTargetsOverlap(extractionFirst, extractionSecond), 'two extraction protection rows must remain independently touchable');
assert(touchTargetsOverlap(first, { ...first, y: first.y - 20 }), 'the overlap detector must expose layouts that place 44px targets too close');

const homeRows = buildHomeControlRowTargets();
assert(homeRows.length === HOME_CONTROL_ROW_COUNT, 'home controls must expose all five deterministic rows');
for (let index = 1; index < homeRows.length; index++) {
  assert(!touchTargetsOverlap(homeRows[index - 1], homeRows[index]), `home rows ${index} and ${index + 1} must not overlap`);
}
for (let index = 0; index < 4; index++) {
  const position = resolveHomeEditInventoryPosition(index);
  const target = { ...position, width: HOME_TWO_COLUMN_WIDTH, height: MIN_TOUCH_TARGET_HEIGHT };
  for (let comparison = index + 1; comparison < 4; comparison++) {
    const otherPosition = resolveHomeEditInventoryPosition(comparison);
    const other = { ...otherPosition, width: HOME_TWO_COLUMN_WIDTH, height: MIN_TOUCH_TARGET_HEIGHT };
    assert(!touchTargetsOverlap(target, other), `home inventory targets ${index + 1} and ${comparison + 1} must not overlap`);
  }
}
const residentControlTargets = HOME_TWO_COLUMN_X.map((x) => ({ x, y: HOME_RESIDENT_CONTROL_Y, width: HOME_TWO_COLUMN_WIDTH, height: MIN_TOUCH_TARGET_HEIGHT }));
assert(!touchTargetsOverlap(residentControlTargets[0], residentControlTargets[1]), 'view and resident-focus controls must remain independently touchable');
for (const target of residentControlTargets) {
  assert(!touchTargetsOverlap(target, homeRows[0]), 'resident controls must not compete with the first life-panel action row');
}
const commitTargets = HOME_EDIT_COMMIT_X.map((x) => ({ x, y: homeRows[4].y, width: HOME_EDIT_COMMIT_WIDTH, height: MIN_TOUCH_TARGET_HEIGHT }));
for (let index = 1; index < commitTargets.length; index++) {
  assert(!touchTargetsOverlap(commitTargets[index - 1], commitTargets[index]), `home commit controls ${index} and ${index + 1} must remain independent`);
}
const collectionTargets = HOME_THREE_COLUMN_X.map((x) => ({ x, y: homeRows[3].y, width: HOME_THREE_COLUMN_WIDTH, height: MIN_TOUCH_TARGET_HEIGHT }));
for (let index = 1; index < collectionTargets.length; index++) {
  assert(!touchTargetsOverlap(collectionTargets[index - 1], collectionTargets[index]), `home collection controls ${index} and ${index + 1} must remain independent`);
}
const panelTop = HOME_SIDE_PANEL_CENTER_Y + HOME_SIDE_PANEL_HEIGHT / 2;
const panelBottom = HOME_SIDE_PANEL_CENTER_Y - HOME_SIDE_PANEL_HEIGHT / 2;
assert(homeRows[0].y + MIN_TOUCH_TARGET_HEIGHT / 2 <= panelTop, 'the first home row must remain inside the side panel');
assert(HOME_RESIDENT_CONTROL_Y + MIN_TOUCH_TARGET_HEIGHT / 2 <= panelTop, 'resident controls must remain inside the side panel');
assert(homeRows[homeRows.length - 1].y - MIN_TOUCH_TARGET_HEIGHT / 2 >= panelBottom, 'the final home row must remain inside the side panel');

const selectedSlotTarget = { x: -105, y: HOME_SELECTED_SLOT_TOUCH_Y, width: 520, height: MIN_TOUCH_TARGET_HEIGHT };
const selectedSlotFollowupTarget = { x: -105, y: HOME_SELECTED_FOLLOWUP_TOUCH_Y, width: 520, height: MIN_TOUCH_TARGET_HEIGHT };
assert(HOME_SELECTED_SLOT_TOUCH_Y - HOME_SELECTED_FOLLOWUP_TOUCH_Y === 52, 'the explicit display-slot selector and its contextual follow-up must use the shared 52px center step');
assert(!touchTargetsOverlap(selectedSlotTarget, selectedSlotFollowupTarget), 'the display-slot selector must not compete with return guidance or new-furniture guidance');

const petCardCenters = Array.from({ length: 3 }, (_, index) => resolveCenteredColumnX(index, 3, 202, 18));
assert(petCardCenters.join(',') === '-220,0,220', 'three pet cards must be centered as one balanced group');
assert(petCardCenters.reduce((sum, x) => sum + x, 0) === 0, 'centered selection columns must have no horizontal bias');
for (let index = 1; index < petCardCenters.length; index++) {
  const previous = { x: petCardCenters[index - 1], y: 0, width: 202, height: 236 };
  const current = { x: petCardCenters[index], y: 0, width: 202, height: 236 };
  assert(!touchTargetsOverlap(previous, current), `pet cards ${index} and ${index + 1} must not overlap`);
}
assert(resolveCenteredColumnX(0, 1, 202, 18) === 0, 'a single future selection card must remain centered');

console.log('Cocos touch target layout test passed: 44px minimum, shared spacing, home grids and non-overlap are deterministic.');
