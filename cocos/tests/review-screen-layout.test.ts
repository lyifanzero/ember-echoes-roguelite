import { MIN_TOUCH_TARGET_HEIGHT, touchTargetsOverlap } from '../assets/scripts/core/ui/TouchTarget';
import { DESIGN_HALF_HEIGHT, DESIGN_HALF_WIDTH, PAUSE_REVIEW_LAYOUT, RESULT_REVIEW_LAYOUT, SETTLEMENT_REVIEW_LAYOUT } from '../assets/scripts/core/ui/ReviewScreenLayout';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function verticalBox(y: number, height: number) {
  return { x: 0, y, width: 650, height };
}

const pauseTop = PAUSE_REVIEW_LAYOUT.panelCenterY + PAUSE_REVIEW_LAYOUT.panelHeight / 2;
const pauseBottom = PAUSE_REVIEW_LAYOUT.panelCenterY - PAUSE_REVIEW_LAYOUT.panelHeight / 2;
assert(pauseTop <= 130, 'pause panel must remain below the section subtitle');
assert(pauseBottom >= -DESIGN_HALF_HEIGHT, 'pause panel must remain inside the 540p design canvas');
const pauseAction = { x: PAUSE_REVIEW_LAYOUT.actionX[0], y: PAUSE_REVIEW_LAYOUT.actionY, width: PAUSE_REVIEW_LAYOUT.actionWidth, height: MIN_TOUCH_TARGET_HEIGHT };
assert(pauseAction.y - pauseAction.height / 2 >= -DESIGN_HALF_HEIGHT, 'pause resume action must remain fully visible');
const finalBonus = verticalBox(PAUSE_REVIEW_LAYOUT.equipmentBonusRowY[1], 16);
assert(!touchTargetsOverlap(finalBonus, pauseAction), 'the longest two-line equipment bonus must not overlap the resume action');
const pauseActions = PAUSE_REVIEW_LAYOUT.actionX.map((x) => ({ x, y: PAUSE_REVIEW_LAYOUT.actionY, width: PAUSE_REVIEW_LAYOUT.actionWidth, height: MIN_TOUCH_TARGET_HEIGHT }));
assert(pauseActions[0].x - pauseActions[0].width / 2 >= -DESIGN_HALF_WIDTH, 'the pause action row must remain inside the left design edge');
assert(pauseActions[pauseActions.length - 1].x + pauseActions[pauseActions.length - 1].width / 2 <= DESIGN_HALF_WIDTH, 'the pause action row must remain inside the right design edge');
for (let index = 1; index < pauseActions.length; index++) {
  assert(!touchTargetsOverlap(pauseActions[index - 1], pauseActions[index]), `pause actions ${index} and ${index + 1} must remain independently touchable`);
}

const orderedPauseRows = [
  ...PAUSE_REVIEW_LAYOUT.equipmentRowY,
  ...PAUSE_REVIEW_LAYOUT.skillRowY,
  PAUSE_REVIEW_LAYOUT.statsY,
  PAUSE_REVIEW_LAYOUT.behaviorY,
  ...PAUSE_REVIEW_LAYOUT.equipmentBonusRowY,
];
for (let index = 1; index < orderedPauseRows.length; index++) {
  assert(orderedPauseRows[index - 1] > orderedPauseRows[index], 'pause review rows must remain in strict visual order');
}

const settlementBottom = SETTLEMENT_REVIEW_LAYOUT.panelCenterY - SETTLEMENT_REVIEW_LAYOUT.panelHeight / 2;
assert(settlementBottom >= -DESIGN_HALF_HEIGHT, 'settlement build panel must remain inside the design canvas');
for (let index = 1; index < SETTLEMENT_REVIEW_LAYOUT.equipmentRowY.length; index++) {
  assert(!touchTargetsOverlap(verticalBox(SETTLEMENT_REVIEW_LAYOUT.equipmentRowY[index - 1], 30), verticalBox(SETTLEMENT_REVIEW_LAYOUT.equipmentRowY[index], 30)), 'two-line settlement equipment rows must not overlap');
}
assert(!touchTargetsOverlap(verticalBox(SETTLEMENT_REVIEW_LAYOUT.equipmentRowY[2], 30), verticalBox(SETTLEMENT_REVIEW_LAYOUT.salvageTitleY, 20)), 'the sixth equipment slot must not overlap the salvage heading');

const resultFeedback = verticalBox(RESULT_REVIEW_LAYOUT.feedbackY, RESULT_REVIEW_LAYOUT.feedbackHeight);
const resultActions = verticalBox(RESULT_REVIEW_LAYOUT.actionY, RESULT_REVIEW_LAYOUT.actionHeight);
assert(!touchTargetsOverlap(verticalBox(RESULT_REVIEW_LAYOUT.skillRowY[1], 16), resultFeedback), 'the maximum second result skill row must not overlap the two-line defeat review');
assert(!touchTargetsOverlap(resultFeedback, resultActions), 'the two-line defeat review must not overlap result actions');
const resultBottom = RESULT_REVIEW_LAYOUT.panelCenterY - RESULT_REVIEW_LAYOUT.panelHeight / 2;
assert(resultBottom >= -DESIGN_HALF_HEIGHT, 'result build panel must remain inside the design canvas');
assert(RESULT_REVIEW_LAYOUT.feedbackY - RESULT_REVIEW_LAYOUT.feedbackHeight / 2 >= resultBottom, 'the full defeat review must remain inside the result panel');

console.log('Cocos review screen layout test passed: maximum pause, settlement and result summaries remain ordered, visible and non-overlapping.');
