import { MIN_TOUCH_TARGET_HEIGHT, touchTargetsOverlap } from '../assets/scripts/core/ui/TouchTarget';
import {
  CARGO_REWARD_LAYOUT,
  EQUIPMENT_DETAIL_LAYOUT,
  ROUTE_DECISION_LAYOUT,
  SKILL_DECISION_LAYOUT,
  resolveCargoReplacementButtonY,
  resolveEquipmentDetailButtonY,
  resolveSkillDecisionCardY,
} from '../assets/scripts/core/ui/DecisionCardLayout';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function box(x: number, y: number, width: number, height: number) {
  return { x, y, width, height };
}

const skillCards = Array.from({ length: 3 }, (_, index) => box(160, resolveSkillDecisionCardY(index), 540, SKILL_DECISION_LAYOUT.cardHeight));
for (let index = 1; index < skillCards.length; index++) {
  assert(!touchTargetsOverlap(skillCards[index - 1], skillCards[index]), `skill decision cards ${index} and ${index + 1} must not overlap`);
}
const settlementAction = box(165, -210, 250, 46);
assert(!touchTargetsOverlap(skillCards[2], settlementAction), 'the third expanded skill card must not overlap the settlement action');
const skillOffsets = [SKILL_DECISION_LAYOUT.titleOffsetY, SKILL_DECISION_LAYOUT.targetOffsetY, SKILL_DECISION_LAYOUT.actualOffsetY, SKILL_DECISION_LAYOUT.tradeoffOffsetY];
for (let index = 1; index < skillOffsets.length; index++) {
  assert(skillOffsets[index - 1] > skillOffsets[index], 'skill title, target, actual value and tradeoff rows must remain ordered');
}

const detailButtons = Array.from({ length: 2 }, (_, index) => box(30, resolveEquipmentDetailButtonY(index), 240, EQUIPMENT_DETAIL_LAYOUT.buttonHeight));
assert(!touchTargetsOverlap(detailButtons[0], detailButtons[1]), 'two multiline calibration buttons must retain an explicit gap');
const abandon = box(160, EQUIPMENT_DETAIL_LAYOUT.abandonY, 220, MIN_TOUCH_TARGET_HEIGHT);
assert(!touchTargetsOverlap(detailButtons[1], abandon), 'the second multiline calibration row must not overlap abandoning the chest');
const replacementLeft = box(-5, resolveEquipmentDetailButtonY(0), 152, EQUIPMENT_DETAIL_LAYOUT.buttonHeight);
const replacementMiddle = box(160, resolveEquipmentDetailButtonY(0), 152, EQUIPMENT_DETAIL_LAYOUT.buttonHeight);
assert(!touchTargetsOverlap(replacementLeft, replacementMiddle), 'replacement slots must remain independently touchable in three columns');

const cargoCandidates = [-5, 160, 325].map((x) => box(x, CARGO_REWARD_LAYOUT.candidateY, 152, MIN_TOUCH_TARGET_HEIGHT));
assert(!touchTargetsOverlap(cargoCandidates[0], cargoCandidates[1]) && !touchTargetsOverlap(cargoCandidates[1], cargoCandidates[2]), 'sealed cargo candidates must remain independently touchable');
const cargoReplacementRows = [0, 1].map((row) => box(160, resolveCargoReplacementButtonY(row), 482, MIN_TOUCH_TARGET_HEIGHT));
assert(!touchTargetsOverlap(cargoReplacementRows[0], cargoReplacementRows[1]), 'two sealed cargo replacement rows must retain the shared 8px gap');
const cargoAbandon = box(160, CARGO_REWARD_LAYOUT.abandonY, 220, MIN_TOUCH_TARGET_HEIGHT);
assert(!touchTargetsOverlap(cargoReplacementRows[1], cargoAbandon), 'sealed cargo replacement must not overlap the explicit abandon action');
assert(!touchTargetsOverlap(cargoAbandon, settlementAction), 'sealed cargo abandon must remain separate from the disabled settlement continuation');

const routeCardBottom = ROUTE_DECISION_LAYOUT.cardCenterY - ROUTE_DECISION_LAYOUT.cardHeight / 2;
const routeAction = box(0, ROUTE_DECISION_LAYOUT.actionY, 210, MIN_TOUCH_TARGET_HEIGHT);
assert(routeAction.y - routeAction.height / 2 >= routeCardBottom, 'route action must remain fully inside its card');

console.log('Cocos decision card layout test passed: skill information rows, multiline equipment actions and route cards are bounded and non-overlapping.');
