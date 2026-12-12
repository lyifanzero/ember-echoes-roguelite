export const DESIGN_HALF_HEIGHT = 270;
export const DESIGN_HALF_WIDTH = 480;

export const PAUSE_REVIEW_LAYOUT = Object.freeze({
  panelCenterY: -67,
  panelHeight: 394,
  equipmentRowY: [-62, -80] as const,
  skillRowY: [-102, -120] as const,
  statsY: -142,
  behaviorY: -162,
  equipmentBonusRowY: [-182, -200] as const,
  actionY: -240,
  actionX: [-303, -101, 101, 303] as const,
  actionWidth: 190,
});

export const SETTLEMENT_REVIEW_LAYOUT = Object.freeze({
  panelCenterY: -36,
  panelHeight: 332,
  equipmentRowY: [-48, -80, -112] as const,
  salvageTitleY: -144,
  salvageY: -167,
  cargoTotalY: -190,
});

export const RESULT_REVIEW_LAYOUT = Object.freeze({
  panelCenterY: -17,
  panelHeight: 294,
  buildTitleY: -32,
  equipmentRowY: [-52, -70] as const,
  skillRowY: [-92, -110] as const,
  feedbackY: -140,
  feedbackHeight: 40,
  actionY: -196,
  actionHeight: 48,
});
