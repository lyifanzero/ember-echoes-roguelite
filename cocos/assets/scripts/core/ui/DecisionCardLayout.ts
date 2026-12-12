export const SKILL_DECISION_LAYOUT = Object.freeze({
  firstCardY: 48,
  cardStep: 94,
  cardHeight: 84,
  titleOffsetY: 27,
  targetOffsetY: 8,
  actualOffsetY: -11,
  tradeoffOffsetY: -31,
});

export const EQUIPMENT_DETAIL_LAYOUT = Object.freeze({
  firstButtonY: 10,
  buttonStep: 58,
  buttonHeight: 50,
  abandonY: -108,
});

export const CARGO_REWARD_LAYOUT = Object.freeze({
  candidateY: 85,
  statusY: 45,
  firstReplacementY: 10,
  replacementStep: 52,
  abandonY: -105,
});

export const ROUTE_DECISION_LAYOUT = Object.freeze({
  cardCenterY: -25,
  cardHeight: 260,
  actionY: -125,
});

export function resolveSkillDecisionCardY(index: number): number {
  return SKILL_DECISION_LAYOUT.firstCardY - Math.max(0, Math.floor(index)) * SKILL_DECISION_LAYOUT.cardStep;
}

export function resolveEquipmentDetailButtonY(index: number): number {
  return EQUIPMENT_DETAIL_LAYOUT.firstButtonY - Math.max(0, Math.floor(index)) * EQUIPMENT_DETAIL_LAYOUT.buttonStep;
}

export function resolveCargoReplacementButtonY(index: number): number {
  return CARGO_REWARD_LAYOUT.firstReplacementY - Math.max(0, Math.floor(index)) * CARGO_REWARD_LAYOUT.replacementStep;
}
