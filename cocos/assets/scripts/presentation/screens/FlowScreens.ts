import { Color } from 'cc';
import {
  ACTIVE_EXPEDITION,
  FURNITURE,
  HOME_TROPHIES,
  HOME_ROOM_STYLES,
  EQUIPMENT_UNLOCKS,
  ROUTES,
  UPGRADES,
  WEAPON_PROGRESSIONS,
  findEquipment,
  findEnemy,
  findPet,
  findRoute,
  type RouteId,
} from '../../content/content-registry';
import { findLoot } from '../../content/loot';
import type { CargoId } from '../../core/contracts/ids';
import type { PendingRewardSnapshot } from '../../core/contracts/snapshots';
import { PALETTE, type UiRenderContext } from '../UiKit';
import { describeDamageRecord, describeDominantThreat } from '../DamageLabels';
import { formatReplayDiagnostics } from '../../core/run/ReplayDiagnostics';
import { resolveEquipmentContributionShares } from '../../core/run/EquipmentContribution';
import { resolveEnemyPresentation } from '../../core/combat/EnemyReadability';
import { resolveCombatObjective } from '../../core/combat/CombatObjective';
import { resolveRouteCargoCapacityPreview, resolveRouteSalvage } from '../../core/run/RouteSalvage';
import { resolveRunOutcomePresentation } from '../../core/run/RunOutcomeFeedback';
import { resolveCargoProtectionGuidancePresentation, resolveCargoRewardFeedbackPresentation } from '../../core/run/CargoRewardFeedback';
import { resolveEquipmentRewardFeedbackPresentation } from '../../core/run/EquipmentRewardFeedback';
import { resolveSkillRewardFeedbackPresentation } from '../../core/run/SkillRewardFeedback';
import { resolveTrackedRecipeDecisionPreview } from '../../core/run/ExpeditionCraftingPreview';
import { resolveDefeatReview } from '../../core/run/DefeatReview';
import { MIN_TOUCH_TARGET_HEIGHT, resolveVerticalTouchCenter } from '../../core/ui/TouchTarget';
import { resolvePauseStageLabel } from '../../core/run/CombatPause';
import { orderHomeTrophyRecords } from '../../core/home/HomeTrophyCatalog';
import { findCraftingMaterialGoalForRoute } from '../../core/home/HomeCraftingGuidance';
import { resolveBuildReviewRows } from '../../core/run/BuildReview';
import { resolveTextRows } from '../../core/ui/TextRows';
import { resolveCenteredColumnX } from '../../core/ui/SelectionLayout';
import { resolveSettlementRewardQueue } from '../../core/run/SettlementRewardQueue';
import { PAUSE_REVIEW_LAYOUT, RESULT_REVIEW_LAYOUT, SETTLEMENT_REVIEW_LAYOUT } from '../../core/ui/ReviewScreenLayout';
import { nextAudioVolume } from '../../core/AudioSettings';
import {
  CARGO_REWARD_LAYOUT,
  EQUIPMENT_DETAIL_LAYOUT,
  ROUTE_DECISION_LAYOUT,
  SKILL_DECISION_LAYOUT,
  resolveCargoReplacementButtonY,
  resolveEquipmentDetailButtonY,
  resolveSkillDecisionCardY,
} from '../../core/ui/DecisionCardLayout';
import {
  resolveSkillChoicePreview,
  type SkillChoicePreview,
  type SkillChoicePreviewChange,
} from '../../core/run/SkillResolver';

function formatCompactNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

function formatSkillPreviewChange(change: SkillChoicePreviewChange): string {
  const percent = (value: number) => `${formatCompactNumber(value * 100)}%`;
  if (change.stat === 'max-hp') return `生命 ${formatCompactNumber(change.before)}→${formatCompactNumber(change.after)}`;
  if (change.stat === 'move-speed') return `移速 ${formatCompactNumber(change.before)}→${formatCompactNumber(change.after)}`;
  if (change.stat === 'damage') return `全伤 ${percent(change.before)}→${percent(change.after)}`;
  if (change.stat === 'fire-rate') return `攻速 ${percent(change.before)}→${percent(change.after)}`;
  if (change.stat === 'damage-reduction') return `减伤 ${percent(change.before)}→${percent(change.after)}`;
  if (change.stat === 'equipment-damage') return `联动伤害 ${percent(change.before)}→${percent(change.after)}`;
  if (change.stat === 'heal-on-kill') return `击杀恢复 ${formatCompactNumber(change.before)}→${formatCompactNumber(change.after)}`;
  if (change.stat === 'low-health-threshold') return `低血线 ${percent(change.before)}→${percent(change.after)}`;
  return `低血伤害 ${percent(change.before)}→${percent(change.after)}`;
}

function formatSkillPreview(preview: SkillChoicePreview | null): string {
  if (!preview) return '实际变化无法解析';
  const changes = preview.changes.filter((change, index, all) => {
    if (change.stat !== 'equipment-damage') return true;
    return all.findIndex((candidate) => candidate.stat === 'equipment-damage'
      && candidate.before === change.before
      && candidate.after === change.after) === index;
  });
  return changes.map(formatSkillPreviewChange).join(' · ');
}

export function renderCombatPause(context: UiRenderContext): void {
  const { run, build, combat, currentRouteBriefing, mode, settings } = context.snapshot;
  const pet = findPet(build.selectedPet);
  const route = findRoute(run.route);
  const remaining = combat ? Math.max(0, combat.durationSeconds - combat.stats.elapsed) : 0;
  const objective = combat ? resolveCombatObjective(combat, mode) : null;
  const stageLabel = resolvePauseStageLabel(mode, run.stage, run.finalStage);
  const salvage = currentRouteBriefing?.salvage;
  const criticalActive = build.stats.lowHealthThreshold > 0
    && (combat?.player.hp ?? build.stats.maxHp) / Math.max(1, combat?.player.maxHp ?? build.stats.maxHp) <= build.stats.lowHealthThreshold;
  const buildReview = resolveBuildReviewRows(
    build.equipmentSlots,
    build.upgrades,
    (equipmentId) => findEquipment(equipmentId).name,
    (upgradeId) => UPGRADES.find((skill) => skill.id === upgradeId)?.name ?? upgradeId,
    criticalActive ? ['critical-capacitor'] : [],
  );
  const skillStats = `生命 ${formatCompactNumber(build.stats.maxHp)} · 移速 ${formatCompactNumber(build.stats.moveSpeed)} · 全伤 ${formatCompactNumber(build.stats.damageMultiplier * 100)}% · 攻速 ${formatCompactNumber(build.stats.fireRateMultiplier * 100)}% · 减伤 ${formatCompactNumber(build.stats.damageReduction * 100)}%`;
  const behaviorItems = [
    build.stats.healOnKill > 0 ? `击杀恢复 ${formatCompactNumber(build.stats.healOnKill)}` : '',
    build.stats.lowHealthThreshold > 0 ? `低血≤${formatCompactNumber(build.stats.lowHealthThreshold * 100)}% 时伤害 ×${formatCompactNumber(build.stats.lowHealthDamageMultiplier)}` : '',
  ].filter(Boolean);
  const equippedIds = new Set(build.equipmentSlots.filter((slot): slot is NonNullable<typeof slot> => slot !== null).map((slot) => slot.equipmentId));
  const equipmentBonusRows = resolveTextRows(
    build.stats.equipmentDamageMultipliers
      .filter((entry) => equippedIds.has(entry.equipmentId))
      .map((entry) => `${findEquipment(entry.equipmentId).name} ${formatCompactNumber(entry.multiplier * 100)}%`),
    3,
  );

  context.addSectionTitle(
    mode === 'endless' ? 'ENDLESS PAUSED · TIME FROZEN' : 'EXPEDITION PAUSED · TIME FROZEN',
    mode === 'endless' ? '无尽协议已暂停' : '远征已暂停',
    '战斗时间、敌人、弹丸与掉落寿命均停止推进；继续后从同一帧恢复。',
  );
  context.drawPanel(0, PAUSE_REVIEW_LAYOUT.panelCenterY, 720, PAUSE_REVIEW_LAYOUT.panelHeight, PALETTE.cyan, PALETTE.panelCool);
  context.addText(stageLabel, -300, 72, 12, 180, 22, PALETTE.cyanSoft, 'left');
  context.addText(route.name, -300, 36, 24, 300, 32, PALETTE.ink, 'left');
  context.addText(
    objective ? `${objective.title}  ·  ${objective.detail}` : `剩余 ${remaining.toFixed(1)} 秒`,
    -300,
    2,
    13,
    300,
    32,
    objective?.urgency === 'resolved'
      ? PALETTE.green
      : objective?.urgency === 'critical'
        ? PALETTE.danger
        : objective?.urgency === 'closing'
          ? PALETTE.cyanSoft
          : PALETTE.emberBright,
    'left',
  );
  context.addText(
    salvage ? `稳定回收：${salvage.cargoName} ×${salvage.quantity}` : route.reward,
    -300,
    -32,
    11,
    300,
    22,
    PALETTE.green,
    'left',
  );
  context.addText(`${pet.name}  ·  HP ${Math.ceil(combat?.player.hp ?? 0)} / ${combat?.player.maxHp ?? build.stats.maxHp}`, 50, 72, 16, 270, 26, PALETTE.ink, 'left');
  context.addText(`普通舱 ${run.cargoHold.usedRiskSlots}/${run.cargoHold.capacity}  ·  安全槽 ${run.cargoHold.usedSecureSlots}/${run.cargoHold.secureCapacity}`, 50, 36, 11, 270, 24, PALETTE.muted, 'left');
  context.addText(`本关击败 ${combat?.stats.kills ?? 0}  ·  已用时 ${(combat?.stats.elapsed ?? 0).toFixed(1)} 秒`, 50, 2, 11, 270, 24, PALETTE.muted, 'left');
  context.addText('战斗、拾取与回放输入均已冻结', 50, -32, 10, 270, 22, PALETTE.cyanSoft, 'left');
  buildReview.equipmentRows.forEach((row, index) => {
    context.addText(`${index === 0 ? '外置装备 · ' : ''}${row}`, 0, PAUSE_REVIEW_LAYOUT.equipmentRowY[index] ?? PAUSE_REVIEW_LAYOUT.equipmentRowY[1], 9, 650, 16, PALETTE.cyanSoft, 'center');
  });
  buildReview.skillRows.forEach((row, index) => {
    context.addText(`${index === 0 ? '完整技能 · ' : ''}${row}`, 0, PAUSE_REVIEW_LAYOUT.skillRowY[index] ?? PAUSE_REVIEW_LAYOUT.skillRowY[1], 9, 650, 16, PALETTE.cyanSoft, 'center');
  });
  context.addText(`当前实值 · ${skillStats}`, 0, PAUSE_REVIEW_LAYOUT.statsY, 9, 650, 18, PALETTE.ink, 'center');
  context.addText(`行为效果 · ${behaviorItems.join(' · ') || '无'}`, 0, PAUSE_REVIEW_LAYOUT.behaviorY, 9, 650, 18, PALETTE.green, 'center');
  equipmentBonusRows.forEach((row, index) => {
    context.addText(`${index === 0 ? '装备联动 · ' : ''}${row}`, 0, PAUSE_REVIEW_LAYOUT.equipmentBonusRowY[index] ?? PAUSE_REVIEW_LAYOUT.equipmentBonusRowY[1], 9, 650, 16, PALETTE.green, 'center');
  });
  context.addButton('继续战斗 · Esc', PAUSE_REVIEW_LAYOUT.actionX[0], PAUSE_REVIEW_LAYOUT.actionY, PAUSE_REVIEW_LAYOUT.actionWidth, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'combat.resume' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton(`总音频 · ${settings.audioEnabled ? '开启' : '静音'}`, PAUSE_REVIEW_LAYOUT.actionX[1], PAUSE_REVIEW_LAYOUT.actionY, PAUSE_REVIEW_LAYOUT.actionWidth, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'settings.audio-enabled', enabled: !settings.audioEnabled });
    context.syncScreen(true);
  }, settings.audioEnabled ? 'secondary' : 'ghost');
  context.addButton(`音乐 · ${Math.round(settings.musicVolume * 100)}%`, PAUSE_REVIEW_LAYOUT.actionX[2], PAUSE_REVIEW_LAYOUT.actionY, PAUSE_REVIEW_LAYOUT.actionWidth, MIN_TOUCH_TARGET_HEIGHT, settings.audioEnabled, () => {
    context.dispatch({ type: 'settings.music-volume', volume: nextAudioVolume(settings.musicVolume) });
    context.syncScreen(true);
  }, 'ghost');
  context.addButton(`音效 · ${Math.round(settings.sfxVolume * 100)}%`, PAUSE_REVIEW_LAYOUT.actionX[3], PAUSE_REVIEW_LAYOUT.actionY, PAUSE_REVIEW_LAYOUT.actionWidth, MIN_TOUCH_TARGET_HEIGHT, settings.audioEnabled, () => {
    context.dispatch({ type: 'settings.sfx-volume', volume: nextAudioVolume(settings.sfxVolume) });
    context.syncScreen(true);
  }, 'ghost');
}

export function renderSettlement(context: UiRenderContext): void {
  const { run, build } = context.snapshot;
  const rewardQueue = resolveSettlementRewardQueue(run.pendingRewards);
  const record = run.records[run.records.length - 1];
  const pet = findPet(build.selectedPet);
  const contributionShares = resolveEquipmentContributionShares(record?.equipmentContributions ?? []);
  const totalEffectiveDamage = contributionShares.reduce((sum, contribution) => sum + contribution.damage, 0);
  context.addSectionTitle('STAGE CLEAR · REFIT', `第 ${run.stage} 关完成 · 关末整备`, rewardQueue.statusText);
  context.drawPanel(-300, SETTLEMENT_REVIEW_LAYOUT.panelCenterY, 300, SETTLEMENT_REVIEW_LAYOUT.panelHeight, PALETTE.line, PALETTE.panel);
  context.addText('当前构筑', -420, 92, 13, 230, 22, PALETTE.emberBright, 'left');
  context.addText(pet.name, -420, 58, 21, 230, 28, PALETTE.ink, 'left');
  context.addText(`击败 ${record?.kills ?? 0}   承伤 ${record?.damageTaken ?? 0}`, -420, 22, 13, 230, 24, PALETTE.muted, 'left');
  context.addText(`外置装备 · 本关有效伤害 ${Math.round(totalEffectiveDamage)}`, -420, -18, 11, 230, 20, PALETTE.cyanSoft, 'left');
  build.equipmentSlots.filter((slot): slot is NonNullable<typeof slot> => slot !== null).forEach((slot, index) => {
    const item = findEquipment(slot.equipmentId);
    const contribution = contributionShares.find((entry) => entry.equipmentInstanceId === slot.instanceId);
    const contributionText = slot.equipmentId === 'crystal-shield'
      ? contribution && contribution.preventedDamage > 0
        ? `挡${Math.round(contribution.preventedDamage)} ${contribution.mitigatedHits}次`
        : '防护模块 · 未触发'
      : contribution
        ? `伤${Math.round(contribution.damage)} ${Math.round(contribution.share * 100)}%`
        : '未输出';
    const x = index % 2 === 0 ? -432 : -292;
    const y = SETTLEMENT_REVIEW_LAYOUT.equipmentRowY[Math.floor(index / 2)] ?? SETTLEMENT_REVIEW_LAYOUT.equipmentRowY[2];
    context.addText(`${slot.slotIndex + 1}. ${item.name} L${slot.level}${slot.specialization ? slot.specialization.toUpperCase() : ''}${slot.overclocked ? '★' : ''}\n${contributionText}`, x, y, 9, 132, 30, contribution?.rank === 1 ? PALETTE.emberBright : PALETTE.ink, 'left');
  });
  context.addText('本关回收', -420, SETTLEMENT_REVIEW_LAYOUT.salvageTitleY, 11, 230, 20, PALETTE.green, 'left');
  context.addText(record?.cargo ?? '密封物资箱 ×1', -414, SETTLEMENT_REVIEW_LAYOUT.salvageY, 13, 240, 22, PALETTE.ink, 'left');
  context.addText(`货舱合计 ${run.cargoCount}`, -414, SETTLEMENT_REVIEW_LAYOUT.cargoTotalY, 12, 230, 22, PALETTE.muted, 'left');
  const rewardFeedback = context.snapshot.settlementRewardFeedback;
  const settlementFeedback = rewardFeedback?.kind === 'skill'
    ? resolveSkillRewardFeedbackPresentation(rewardFeedback.feedback)
    : rewardFeedback?.kind === 'equipment'
      ? resolveEquipmentRewardFeedbackPresentation(rewardFeedback.feedback)
      : rewardFeedback?.kind === 'cargo'
        ? resolveCargoRewardFeedbackPresentation(rewardFeedback.feedback)
        : null;
  context.addText(
    settlementFeedback?.text ?? `属性来源 ${build.stats.sources.length} 项 · 等级 ${run.level} · 技能点 ${run.skillPoints}`,
    160,
    132,
    11,
    540,
    20,
    settlementFeedback?.tone === 'positive' ? PALETTE.green : PALETTE.cyanSoft,
    'center',
  );
  const canAdvance = run.pendingRewards.length === 0;
  const showExtractionDecision = run.extractionDecision.checkpoint && canAdvance;
  renderPendingReward(context);
  if (showExtractionDecision) renderExtractionDecision(context);
  if (!showExtractionDecision && canAdvance) {
    context.drawPanel(160, 16, 540, 154, PALETTE.green, new Color(27, 45, 38, 248));
    context.addText('整备完成', 160, 54, 22, 500, 30, PALETTE.green, 'center');
    context.addText(
      build.upgrades.length > 0 ? `本次远征已获得 ${build.upgrades.length} 项经验技能` : '本关没有新的经验技能，构筑保持不变',
      160,
      12,
      13,
      490,
      24,
      PALETTE.ink,
      'center',
    );
    context.addText('可继续下一片区域；经验、装备与货舱不会共用奖励入口。', 160, -28, 11, 490, 22, PALETTE.muted, 'center');
  }
  const extractionStage = run.extractionDecision.checkpoint;
  const finalStage = run.stage >= run.finalStage;
  if (finalStage) {
    context.addButton('完成最终结算', 165, -210, 250, 46, canAdvance, () => {
      context.dispatch({ type: 'settlement.continue' });
      context.syncScreen(true);
    }, 'primary');
  } else if (extractionStage) {
    context.addButton('现在撤离 · 全部带回', 35, -210, 220, 46, canAdvance && run.canExtract, () => {
      context.dispatch({ type: 'run.extract' });
      context.syncScreen(true);
    }, 'primary');
    context.addButton('继续深入 · 挑战 Boss', 295, -210, 220, 46, canAdvance, () => {
      context.dispatch({ type: 'settlement.continue' });
      context.syncScreen(true);
    }, 'secondary');
  } else {
    context.addButton('选择下一片区域', 165, -210, 250, 46, canAdvance, () => {
      context.dispatch({ type: 'settlement.continue' });
      context.syncScreen(true);
    }, 'primary');
  }
}

function renderExtractionDecision(context: UiRenderContext): void {
  const { run } = context.snapshot;
  const decision = run.extractionDecision;
  const homeProgress = context.snapshot.expeditionHomeProgress;
  const nextStage = ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === decision.nextStage);
  const securedItems = run.cargoHold.items.filter((item) => item.secure);
  const protectionGuidance = resolveCargoProtectionGuidancePresentation(run.cargoHold);
  const summarizeItems = (items: typeof run.cargoHold.items): string => {
    const quantities = new Map<CargoId, number>();
    for (const item of items) quantities.set(item.id, (quantities.get(item.id) ?? 0) + item.quantity);
    const entries = [...quantities.entries()];
    const visible = entries.slice(0, 2).map(([id, quantity]) => `${findLoot(id).name}×${quantity}`).join('、');
    const hidden = entries.length > 2 ? `、另 ${entries.length - 2} 类` : '';
    return visible ? `${visible}${hidden}` : '无';
  };
  const itemNames = summarizeItems(run.cargoHold.items);
  const securedNames = summarizeItems(securedItems);
  const extractFurniture = homeProgress.newlyCraftableOnExtraction
    .map((id) => FURNITURE.find((item) => item.id === id)?.name ?? id)
    .join('、');
  const bossFurniture = homeProgress.newlyCraftableOnBossVictory
    .map((id) => FURNITURE.find((item) => item.id === id)?.name ?? id)
    .join('、');
  const bossCargoName = findLoot(homeProgress.bossReward.cargoId).name;
  const boss = findEnemy('boss');
  const trackedPreview = resolveTrackedRecipeDecisionPreview(context.snapshot.trackedRecipeProgress, homeProgress);
  const trackedFurnitureName = trackedPreview
    ? FURNITURE.find((item) => item.id === trackedPreview.furnitureId)?.name ?? trackedPreview.furnitureId
    : '';
  const trackedCargoName = trackedPreview?.extraction.cargoId ? findLoot(trackedPreview.extraction.cargoId).name : '';
  const bossTrackedCargoName = trackedPreview?.boss.cargoId ? findLoot(trackedPreview.boss.cargoId).name : '';
  const bossNextCargoName = trackedPreview?.boss.nextCargoId ? findLoot(trackedPreview.boss.nextCargoId).name : '';
  const extractImpact = extractFurniture ? `返航可新制：${extractFurniture}` : '返航：材料入库，暂无新配方';
  const bossImpact = homeProgress.bossReward.blockedByCapacity
    ? '风险舱已满 · 核心无法装入'
    : `${bossCargoName}×${homeProgress.bossReward.quantity}${bossFurniture ? ` → 可新制${bossFurniture}` : ' · 继续积累'}`;
  const extractTracked = !trackedPreview
    ? '家园目标：未追踪配方'
    : trackedPreview.extraction.status === 'ready'
      ? `追踪 ${trackedFurnitureName}：返航即可制作`
      : `追踪 ${trackedFurnitureName}：返航仍缺${trackedCargoName}×${trackedPreview.extraction.remaining}`;
  const bossTracked = !trackedPreview
    ? '家园目标：未追踪配方'
    : trackedPreview.boss.status === 'already-ready'
      ? `追踪 ${trackedFurnitureName}：已满足，不必为材料冒险`
      : trackedPreview.boss.status === 'completed'
        ? `追踪 ${trackedFurnitureName}：胜利补齐整张配方`
        : trackedPreview.boss.status === 'progressed'
          ? trackedPreview.boss.remaining > 0
            ? `追踪 ${trackedFurnitureName}：${bossTrackedCargoName}缺口降至×${trackedPreview.boss.remaining}`
            : trackedPreview.boss.nextCargoId
              ? `追踪 ${trackedFurnitureName}：已补${bossTrackedCargoName}，仍缺${bossNextCargoName}×${trackedPreview.boss.nextRemaining}`
              : `追踪 ${trackedFurnitureName}：胜利推进${bossTrackedCargoName}`
          : trackedPreview.boss.status === 'blocked'
            ? `追踪 ${trackedFurnitureName}：${bossTrackedCargoName}可推进，但风险舱已满`
            : `追踪 ${trackedFurnitureName}：Boss 核心与当前配方无关`;

  context.addText('EXTRACTION DECISION · 撤离风险确认', 160, 106, 13, 540, 22, PALETTE.emberBright, 'center');
  context.drawPanel(25, 28, 245, 148, PALETTE.green, new Color(27, 45, 38, 248));
  context.addText('现在撤离', 25, 78, 18, 210, 24, PALETTE.green, 'center');
  context.addText(`全部带回 ${decision.extractQuantity} 件`, 25, 52, 14, 210, 22, PALETTE.ink, 'center');
  context.addText(`物资：${itemNames}`, 25, 28, 10, 218, 20, PALETTE.muted, 'center');
  context.addText(extractImpact, 25, 6, 10, 218, 20, PALETTE.green, 'center');
  context.addText(extractTracked, 25, -18, 9, 218, 22, PALETTE.cyanSoft, 'center');

  context.drawPanel(295, 28, 245, 148, PALETTE.danger, new Color(49, 28, 31, 248));
  context.addText(`继续：${nextStage?.name ?? `第 ${decision.nextStage ?? '?'} 关`}${nextStage?.boss ? ' · Boss' : ''}`, 295, 78, 16, 220, 24, PALETTE.danger, 'center');
  context.addText(`胜利全带回 · 失败损失 ${decision.atRiskQuantity} 件`, 295, 53, 11, 220, 20, PALETTE.ink, 'center');
  context.addText(`${nextStage?.durationSeconds ?? 0} 秒击破 · 生命 ${boss.maxHp} · 锁定射击 / ${boss.burstProjectileCount ?? 0} 向环爆`, 295, 31, 9, 225, 20, PALETTE.emberBright, 'center');
  context.addText(`安全保留 ${decision.securedQuantity} 件：${securedNames}`, 295, 10, 9, 220, 20, PALETTE.muted, 'center');
  context.addText(bossImpact, 295, -10, 9, 220, 20, PALETTE.green, 'center');
  context.addText(bossTracked, 295, -30, 9, 220, 20, PALETTE.cyanSoft, 'center');

  context.addText(
    protectionGuidance.statusText,
    160,
    -58,
    11,
    520,
    20,
    PALETTE.cyanSoft,
    'center',
  );
  protectionGuidance.candidates.slice(0, 6).forEach((candidate, buttonIndex) => {
    const x = -5 + (buttonIndex % 3) * 165;
    const y = resolveVerticalTouchCenter(-87, Math.floor(buttonIndex / 3));
    context.addButton(candidate.label, x, y, 152, MIN_TOUCH_TARGET_HEIGHT, candidate.enabled, () => {
      context.dispatch({ type: 'cargo.protect', slotIndex: candidate.slotIndex });
      context.syncScreen(true);
    }, candidate.enabled ? 'secondary' : 'ghost');
  });
}

function renderPendingReward(context: UiRenderContext): void {
  const reward = context.snapshot.run.pendingRewards[0];
  if (!reward) return;
  if (reward.kind === 'equipment-chest') {
    renderEquipmentReward(context, reward);
    return;
  }
  if (reward.kind === 'experience-level-up') {
    context.addText('经验升级：从本次候选中选择一项技能', 160, 110, 13, 540, 20, PALETTE.emberBright, 'center');
    reward.choices.forEach((choice, index) => {
      const upgrade = UPGRADES.find((entry) => entry.id === choice);
      const preview = resolveSkillChoicePreview(choice, context.snapshot.build);
      const roleLabel = upgrade?.role === 'general'
        ? '通用保底'
        : upgrade?.role === 'equipment-synergy'
          ? '当前装备联动'
          : '新方向';
      const relatedEquipment = preview?.relatedEquipmentIds.map((equipmentId) => findEquipment(equipmentId).name).join('、') ?? '';
      const targetLabel = relatedEquipment ? `${roleLabel}：${relatedEquipment}` : roleLabel;
      const y = resolveSkillDecisionCardY(index);
      context.drawPanel(160, y, 540, SKILL_DECISION_LAYOUT.cardHeight, PALETTE.lineCool, PALETTE.panelCool);
      context.addText(`${upgrade?.name ?? choice} · ${preview?.currentStacks ?? 0}→${preview?.nextStacks ?? 1} 层`, -82, y + SKILL_DECISION_LAYOUT.titleOffsetY, 15, 505, 20, PALETTE.ink, 'left');
      context.addText(targetLabel, -82, y + SKILL_DECISION_LAYOUT.targetOffsetY, 10, 505, 18, PALETTE.cyanSoft, 'left');
      context.addText(`实际：${formatSkillPreview(preview)}`, -82, y + SKILL_DECISION_LAYOUT.actualOffsetY, 9, 505, 18, PALETTE.green, 'left');
      context.addText(`收益 ${upgrade?.benefit ?? ''} ｜代价 ${upgrade?.cost ?? ''}`, -82, y + SKILL_DECISION_LAYOUT.tradeoffOffsetY, 9, 505, 18, PALETTE.muted, 'left');
      context.addClickRegion(160, y, 540, SKILL_DECISION_LAYOUT.cardHeight, true, () => {
        context.dispatch({ type: 'skill.choose', rewardId: reward.id, skillId: choice });
        context.syncScreen(true);
      });
    });
    return;
  }
  renderCargoReward(context, reward);
}

function renderCargoReward(
  context: UiRenderContext,
  reward: Extract<PendingRewardSnapshot, { kind: 'sealed-cargo' }>,
): void {
  const selected = reward.selectedCargoId ? findLoot(reward.selectedCargoId) : null;
  context.addText(
    reward.resolution === 'replace' && selected ? `密封物资箱：为「${selected.name}」腾出风险舱空间` : '密封物资箱：选择一件物资',
    160,
    110,
    13,
    540,
    20,
    PALETTE.emberBright,
    'center',
  );
  reward.choices.forEach((choice, index) => {
    const definition = findLoot(choice);
    const preview = reward.previews.find((item) => item.cargoId === choice);
    const outcome = preview?.outcome === 'stacked'
      ? '可堆叠'
      : preview?.outcome === 'added'
        ? `可装入 · ${definition.slots}格`
        : `需替换 · ${definition.slots}格`;
    const x = 160 + resolveCenteredColumnX(index, reward.choices.length, 152, 13);
    context.addButton(`${definition.name}\n${outcome}`, x, CARGO_REWARD_LAYOUT.candidateY, 152, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      context.dispatch({ type: 'cargo.choose', rewardId: reward.id, cargoId: choice });
      context.syncScreen(true);
    }, reward.selectedCargoId === choice ? 'primary' : preview?.outcome === 'full' ? 'ghost' : index === 0 ? 'primary' : 'secondary');
  });

  if (reward.resolution === 'replace' && selected) {
    const riskReplacements = reward.replacementPreviews.filter((item) => !item.secure);
    context.addText('替换只移除腾出所需格数的最少数量；安全槽不会被替换。', 160, CARGO_REWARD_LAYOUT.statusY, 10, 520, 18, PALETTE.danger, 'center');
    riskReplacements.forEach((replacement, index) => {
      const current = findLoot(replacement.cargoId);
      const row = Math.floor(index / 3);
      const x = -5 + (index % 3) * 165;
      const label = replacement.canReplace
        ? `移除 ${current.name}×${replacement.removedQuantity}\n换入 ${selected.name}`
        : `${current.name}×${replacement.quantity}\n释放空间仍不足`;
      context.addButton(label, x, resolveCargoReplacementButtonY(row), 152, MIN_TOUCH_TARGET_HEIGHT, replacement.canReplace, () => {
        context.dispatch({ type: 'cargo.replace', rewardId: reward.id, cargoId: selected.id, slotIndex: replacement.slotIndex });
        context.syncScreen(true);
      }, replacement.canReplace ? 'secondary' : 'ghost');
    });
  } else {
    const freeRiskSlots = Math.max(0, context.snapshot.run.cargoHold.capacity - context.snapshot.run.cargoHold.usedRiskSlots);
    context.addText(`风险货舱剩余 ${freeRiskSlots} 格 · 候选卡已标明实际槽宽`, 160, CARGO_REWARD_LAYOUT.statusY, 10, 520, 18, PALETTE.cyanSoft, 'center');
  }

  context.addButton('放弃本次密封物资箱', 160, CARGO_REWARD_LAYOUT.abandonY, 230, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'cargo.reward-abandon', rewardId: reward.id });
    context.syncScreen(true);
  }, 'secondary');
}

function renderEquipmentReward(
  context: UiRenderContext,
  reward: Extract<PendingRewardSnapshot, { kind: 'equipment-chest' }>,
): void {
  const title = reward.resolution === 'replace'
    ? '装备箱：六格已满，选择要替换的装备'
    : reward.resolution === 'specialize'
      ? '装备箱：先确定专精，再完成合并'
      : reward.resolution === 'overclock'
        ? '装备箱：选择稳定版或风险超频'
      : reward.resolution === 'maxed'
        ? '装备箱：该装备已满级，请改选或放弃'
        : '装备箱：选择一件装备';
  context.addText(title, 160, 110, 13, 540, 20, PALETTE.emberBright, 'center');
  reward.choices.forEach((equipmentId, index) => {
    const preview = reward.previews.find((item) => item.equipmentId === equipmentId);
    const outcome = preview?.outcome === 'added'
      ? '新增至空槽'
      : preview?.outcome === 'merged'
        ? `合并至 LV.${Math.min(5, (preview.targetLevel ?? 1) + 1)}`
        : preview?.outcome === 'requires-specialization'
          ? '需要选择专精'
          : preview?.outcome === 'full'
            ? '六格已满'
            : preview?.outcome === 'maxed'
              ? '已满级'
              : '不可用';
    const selected = reward.selectedEquipmentId === equipmentId;
    context.addButton(`${findEquipment(equipmentId).name} · ${outcome}`, 30 + index * 260, 78, 240, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      context.dispatch({ type: 'equipment.acquire', rewardId: reward.id, equipmentId });
      context.syncScreen(true);
    }, selected ? 'primary' : 'secondary');
    if (reward.resolution === 'choose') {
      const definition = findEquipment(equipmentId);
      const progression = WEAPON_PROGRESSIONS.find((item) => item.equipmentId === equipmentId);
      const candidateDetail = preview?.outcome === 'added'
        ? `${definition.attackLanguage} · ${definition.tradeoff}`
        : preview?.outcome === 'merged' && preview.targetLevel !== null
          ? preview.targetLevel === 4
            ? `槽 ${(preview.targetSlotIndex ?? 0) + 1} · L4→L5 后选择稳定/超频`
            : `槽 ${(preview.targetSlotIndex ?? 0) + 1} · ${progression?.levelBenefits[preview.targetLevel] ?? '提高装备校准等级'}`
          : preview?.outcome === 'requires-specialization'
            ? `槽 ${(preview.targetSlotIndex ?? 0) + 1} · 先选择 A/B 行为分支`
            : definition.attackLanguage;
      context.addText(candidateDetail, 30 + index * 260, 47, 9, 232, 18, PALETTE.muted, 'center');
      const calibrationTargets = context.snapshot.build.equipmentSlots
        .filter((slot): slot is NonNullable<typeof slot> => slot?.equipmentId === equipmentId && slot.level < 5)
        .slice(0, 2);
      calibrationTargets.forEach((slot, targetIndex) => {
        const needsBranch = slot.level >= 3 && slot.specialization === null;
        const nextBenefit = progression?.levelBenefits[slot.level] ?? '提高装备校准等级';
        const label = needsBranch
          ? `校准槽 ${slot.slotIndex + 1}\n先选专精`
          : slot.level === 4
            ? `校准槽 ${slot.slotIndex + 1}\n进入 L5 双选`
            : `槽 ${slot.slotIndex + 1} · L${slot.level}→L${slot.level + 1}\n${nextBenefit}`;
        context.addButton(label, 30 + index * 260, resolveEquipmentDetailButtonY(targetIndex), 240, EQUIPMENT_DETAIL_LAYOUT.buttonHeight, true, () => {
          context.dispatch({ type: 'equipment.reward-calibrate', rewardId: reward.id, equipmentId, instanceId: slot.instanceId });
          context.syncScreen(true);
        }, 'ghost');
      });
    }
  });

  if (reward.resolution === 'replace' && reward.selectedEquipmentId) {
    context.addText('替换会失去该格原装备；只有点击具体槽位后才会提交。', 160, 48, 11, 520, 20, PALETTE.danger, 'center');
    context.snapshot.build.equipmentSlots.forEach((slot, slotIndex) => {
      if (!slot) return;
      const x = -5 + (slotIndex % 3) * 165;
      const y = resolveEquipmentDetailButtonY(Math.floor(slotIndex / 3));
      const state = `L${slot.level}${slot.specialization ? slot.specialization.toUpperCase() : ''}${slot.overclocked ? '★' : ''}`;
      context.addButton(`${slotIndex + 1}. ${findEquipment(slot.equipmentId).name}\n${state}`, x, y, 152, EQUIPMENT_DETAIL_LAYOUT.buttonHeight, true, () => {
        context.dispatch({ type: 'equipment.reward-replace', rewardId: reward.id, equipmentId: reward.selectedEquipmentId!, slotIndex });
        context.syncScreen(true);
      }, 'secondary');
    });
  } else if (reward.resolution === 'specialize' && reward.selectedEquipmentId && reward.targetInstanceId !== null) {
    const target = context.snapshot.build.equipmentSlots.find((slot) => slot?.instanceId === reward.targetInstanceId);
    const progression = WEAPON_PROGRESSIONS.find((item) => item.equipmentId === reward.selectedEquipmentId);
    const branchA = progression?.specializations.find((item) => item.id === 'a');
    const branchB = progression?.specializations.find((item) => item.id === 'b');
    context.addText(`${target ? findEquipment(target.equipmentId).name : findEquipment(reward.selectedEquipmentId).name} 已到 LV.3，专精后将合并至 LV.4。`, 160, 45, 12, 500, 22, PALETTE.cyanSoft, 'center');
    context.addButton(`A · ${branchA?.name ?? '专精 A'}`, 45, 10, 220, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      context.dispatch({ type: 'equipment.reward-specialize', rewardId: reward.id, equipmentId: reward.selectedEquipmentId!, instanceId: reward.targetInstanceId!, specialization: 'a' });
      context.syncScreen(true);
    }, 'primary');
    context.addButton(`B · ${branchB?.name ?? '专精 B'}`, 275, 10, 220, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      context.dispatch({ type: 'equipment.reward-specialize', rewardId: reward.id, equipmentId: reward.selectedEquipmentId!, instanceId: reward.targetInstanceId!, specialization: 'b' });
      context.syncScreen(true);
    }, 'secondary');
    context.addText(`${branchA?.benefit ?? ''}\n代价：${branchA?.cost ?? '无'}`, 45, -42, 9, 210, 36, PALETTE.muted, 'center');
    context.addText(`${branchB?.benefit ?? ''}\n代价：${branchB?.cost ?? '无'}`, 275, -42, 9, 210, 36, PALETTE.muted, 'center');
  } else if (reward.resolution === 'overclock' && reward.selectedEquipmentId && reward.targetInstanceId !== null) {
    const target = context.snapshot.build.equipmentSlots.find((slot) => slot?.instanceId === reward.targetInstanceId);
    const progression = WEAPON_PROGRESSIONS.find((item) => item.equipmentId === reward.selectedEquipmentId);
    context.addText(`${target ? findEquipment(target.equipmentId).name : findEquipment(reward.selectedEquipmentId).name} · 槽 ${(target?.slotIndex ?? 0) + 1} · L4→L5`, 160, 45, 12, 500, 22, PALETTE.cyanSoft, 'center');
    context.addButton('保留稳定版 L5', 45, 10, 220, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      context.dispatch({ type: 'equipment.reward-overclock', rewardId: reward.id, equipmentId: reward.selectedEquipmentId!, instanceId: reward.targetInstanceId!, enabled: false });
      context.syncScreen(true);
    }, 'secondary');
    context.addButton(`启用 · ${progression?.overclock.name ?? '风险超频'}`, 275, 10, 220, MIN_TOUCH_TARGET_HEIGHT, true, () => {
      context.dispatch({ type: 'equipment.reward-overclock', rewardId: reward.id, equipmentId: reward.selectedEquipmentId!, instanceId: reward.targetInstanceId!, enabled: true });
      context.syncScreen(true);
    }, 'primary');
    context.addText('保留现有专精与校准\n不增加额外收益或代价', 45, -42, 9, 210, 36, PALETTE.muted, 'center');
    context.addText(`${progression?.overclock.benefit ?? ''}\n代价：${progression?.overclock.cost ?? '无'}`, 275, -42, 9, 210, 36, PALETTE.danger, 'center');
  } else if (reward.resolution === 'maxed') {
    context.addText('满级装备不能继续合并。选择另一个候选，或明确放弃本次装备箱。', 160, 30, 11, 500, 24, PALETTE.muted, 'center');
  }

  context.addButton('放弃本次装备箱', 160, EQUIPMENT_DETAIL_LAYOUT.abandonY, 220, MIN_TOUCH_TARGET_HEIGHT, true, () => {
    context.dispatch({ type: 'equipment.reward-abandon', rewardId: reward.id });
    context.syncScreen(true);
  }, 'secondary');
}

export function renderRoute(context: UiRenderContext): void {
  const routeChoices = context.snapshot.run.routeChoices.length > 0
    ? context.snapshot.run.routeChoices
    : ROUTES.filter((route) => route.id !== 'boss-core').slice(0, 3).map((route) => route.id);
  const routeDefinitions = routeChoices.map((id) => ROUTES.find((route) => route.id === id)).filter((route): route is typeof ROUTES[number] => Boolean(route));
  const fixedBossRoute = routeDefinitions.length === 1 && routeDefinitions[0]?.id === 'boss-core';
  const trackedRecipe = context.snapshot.trackedRecipeProgress;
  const trackedFurnitureName = trackedRecipe ? FURNITURE.find((item) => item.id === trackedRecipe.furnitureId)?.name ?? trackedRecipe.furnitureId : '';
  const trackedGoals = trackedRecipe?.materialGoals ?? [];
  const trackedGoalSummary = trackedGoals.map((goal) => `${findLoot(goal.cargoId).name}×${goal.remaining}`).join('、');
  const routeCargoPreviews = new Map(routeDefinitions.map((route) => {
    const salvage = resolveRouteSalvage(route);
    return [route.id, { salvage, capacity: resolveRouteCargoCapacityPreview(context.snapshot.run.cargoHold, salvage) }] as const;
  }));
  const matchingTrackedGoals = trackedGoals.filter((goal) => routeDefinitions.some((route) => goal.routeIds.includes(route.id)));
  const offeredTrackedGoals = trackedGoals.filter((goal) => routeDefinitions.some((route) => (
    goal.routeIds.includes(route.id) && (routeCargoPreviews.get(route.id)?.capacity.fitQuantity ?? 0) > 0
  )));
  const routeSubtitle = trackedRecipe
    ? trackedGoals.length > 0
      ? offeredTrackedGoals.length > 0
        ? `已追踪「${trackedFurnitureName}」：还缺 ${trackedGoalSummary}，星标路线均会推进配方。`
        : matchingTrackedGoals.length > 0
          ? `已追踪「${trackedFurnitureName}」：候选含所需材料，但风险货舱没有可用空间；卡片会标明无法装入。`
        : trackedGoals.some((goal) => goal.routeIds.includes('boss-core'))
          ? `已追踪「${trackedFurnitureName}」：还缺 ${trackedGoalSummary}；当前候选无对应普通材料，电路核心由第三关 Boss 稳定回收。`
          : `已追踪「${trackedFurnitureName}」：还缺 ${trackedGoalSummary}；当前三条路线均不产出所缺材料，可按风险与其他收益选择。`
      : `已追踪「${trackedFurnitureName}」：携带与库存材料已齐，可优先安全返航制作。`
    : '先看战斗风险，再为想做的家具选择稳定回收物；精英密封箱仍提供额外随机奖励。';
  context.addSectionTitle(
    fixedBossRoute ? 'FINAL DESCENT · LOCKED ROUTE' : 'REGION SCAN · THREE CHOICES',
    `第 ${context.snapshot.run.stage + 1} 关降落区域`,
    fixedBossRoute
      ? (routeCargoPreviews.get('boss-core')?.capacity.fitQuantity ?? 0) > 0
        ? '最终目标已锁定：击破监守者并带回家园设备所需的电路核心。'
        : '最终目标已锁定：击破监守者；风险货舱已满，当前无法装入电路核心。'
      : routeSubtitle,
  );
  const firstX = -((routeDefinitions.length - 1) * 300) / 2;
  routeDefinitions.forEach((route, index) => {
    const x = firstX + index * 300;
    const decisionPreview = context.snapshot.routeDecisionPreviews.find((preview) => preview.routeId === route.id);
    const routeCargo = routeCargoPreviews.get(route.id)!;
    const salvage = routeCargo.salvage;
    const capacity = routeCargo.capacity;
    const matchedTrackedGoal = findCraftingMaterialGoalForRoute(trackedGoals, route.id);
    const matchesTrackedGoal = Boolean(matchedTrackedGoal && capacity.fitQuantity > 0);
    const blocksTrackedGoal = Boolean(matchedTrackedGoal && capacity.fitQuantity === 0);
    const pressureTier = decisionPreview?.pressureTier ?? 'medium';
    const pressure = pressureTier === 'low' ? '低压' : pressureTier === 'medium' ? '中压' : '高压';
    const color = pressureTier === 'low' ? PALETTE.green : pressureTier === 'medium' ? PALETTE.ember : PALETTE.danger;
    const dominantEnemies = [...(decisionPreview?.waveComposition ?? [])]
      .sort((left, right) => right.share - left.share || resolveEnemyPresentation(right.enemyId).briefingPriority - resolveEnemyPresentation(left.enemyId).briefingPriority)
      .slice(0, 2);
    const threatText = dominantEnemies.length > 0
      ? dominantEnemies.map((enemy) => `${resolveEnemyPresentation(enemy.enemyId).label}${Math.round(enemy.share * 100)}%`).join(' / ')
      : '敌群扫描待同步';
    const eliteText = route.id === 'boss-core'
      ? '固定目标 · 单一余烬看守'
      : decisionPreview?.eliteArrivalSeconds !== null && decisionPreview?.eliteArrivalSeconds !== undefined
        ? `计划精英 · 约 ${Math.round(decisionPreview.eliteArrivalSeconds)} 秒到场`
        : '本关无计划精英';
    context.drawPanel(x, ROUTE_DECISION_LAYOUT.cardCenterY, 270, ROUTE_DECISION_LAYOUT.cardHeight, matchesTrackedGoal ? PALETTE.green : blocksTrackedGoal ? PALETTE.danger : color, PALETTE.panelCool);
    context.addText(`${pressure} · ${route.risk}`, x, 78, 11, 210, 20, color, 'center');
    context.addText(route.name, x, 48, 21, 230, 30, PALETTE.ink, 'center');
    context.addText(route.description, x, 12, 11, 224, 36, PALETTE.muted, 'center');
    context.addText(`后续波次：${threatText}`, x, -18, 9, 230, 18, PALETTE.cyanSoft, 'center');
    context.addText(eliteText, x, -36, 9, 230, 18, PALETTE.muted, 'center');
    context.addText(route.reward, x, -58, 11, 230, 22, PALETTE.emberBright, 'center');
    const trackedSalvageQuantity = matchedTrackedGoal ? Math.min(matchedTrackedGoal.remaining, capacity.fitQuantity) : 0;
    const cargoText = capacity.blockedQuantity === 0
      ? matchesTrackedGoal
        ? `★配方推进 ×${trackedSalvageQuantity} · ${salvage.cargoName}装入 ${capacity.fitQuantity}/${capacity.offeredQuantity}`
        : `稳定回收：${salvage.cargoName} ×${capacity.fitQuantity}`
      : capacity.fitQuantity > 0
        ? `${matchesTrackedGoal ? `★配方推进 ×${trackedSalvageQuantity}` : '空间有限'} · ${salvage.cargoName}装入 ${capacity.fitQuantity}/${capacity.offeredQuantity}`
        : `${blocksTrackedGoal ? '配方受阻' : '货舱已满'}：${salvage.cargoName} ×${capacity.offeredQuantity} 无法装入`;
    context.addText(cargoText, x, -82, 10, 230, 20, capacity.fitQuantity === 0 ? PALETTE.danger : matchesTrackedGoal ? PALETTE.emberBright : capacity.blockedQuantity > 0 ? PALETTE.ember : PALETTE.green, 'center');
    context.addButton(matchesTrackedGoal ? '选择目标路线' : '选择降落坐标', x, ROUTE_DECISION_LAYOUT.actionY, 210, MIN_TOUCH_TARGET_HEIGHT, true, () => chooseRoute(context, route.id), matchesTrackedGoal || pressureTier === 'low' ? 'primary' : 'secondary');
  });
  context.addText(`路线种子已记录 · 无免费刷新 · 第 ${context.snapshot.run.extractionStages.join('/')} 关可撤离或继续`, 0, -224, 12, 650, 22, PALETTE.muted, 'center');
}

export function renderResult(context: UiRenderContext): void {
  const { run, build } = context.snapshot;
  const outcome = resolveRunOutcomePresentation(run.outcome);
  const successful = outcome.successful;
  const totalKills = run.records.reduce((sum, record) => sum + record.kills, 0);
  const totalDamage = run.records.reduce((sum, record) => sum + record.damageTaken, 0);
  const clearedStages = run.records.filter((record) => record.outcome === 'cleared').length;
  context.addSectionTitle(
    outcome.eyebrow,
    outcome.title,
    outcome.subtitle,
  );
  const resultBuildReview = resolveBuildReviewRows(
    build.equipmentSlots,
    build.upgrades,
    (equipmentId) => findEquipment(equipmentId).name,
    (upgradeId) => UPGRADES.find((skill) => skill.id === upgradeId)?.name ?? upgradeId,
  );
  context.drawPanel(0, RESULT_REVIEW_LAYOUT.panelCenterY, 700, RESULT_REVIEW_LAYOUT.panelHeight, successful ? PALETTE.ember : PALETTE.danger, PALETTE.panel);
  const stats = [
    ['完成关卡', `${clearedStages}`],
    ['累计击败', `${totalKills}`],
    ['累计承伤', `${totalDamage}`],
    ['带回物资', `${run.cargoCount}`],
  ];
  stats.forEach(([label, value], index) => {
    const x = -255 + index * 170;
    context.addText(value, x, 48, 32, 130, 38, PALETTE.ink, 'center');
    context.addText(label, x, 12, 11, 130, 20, PALETTE.muted, 'center');
  });
  context.addText(`本局构筑 · ${findPet(build.selectedPet).name}`, 0, RESULT_REVIEW_LAYOUT.buildTitleY, 11, 620, 18, PALETTE.emberBright, 'center');
  resultBuildReview.equipmentRows.forEach((row, index) => {
    context.addText(`${index === 0 ? '外置装备 · ' : ''}${row}`, 0, RESULT_REVIEW_LAYOUT.equipmentRowY[index] ?? RESULT_REVIEW_LAYOUT.equipmentRowY[1], 9, 620, 16, PALETTE.ink, 'center');
  });
  resultBuildReview.skillRows.forEach((row, index) => {
    context.addText(`${index === 0 ? '局内技能 · ' : ''}${row}`, 0, RESULT_REVIEW_LAYOUT.skillRowY[index] ?? RESULT_REVIEW_LAYOUT.skillRowY[1], 9, 620, 16, PALETTE.cyanSoft, 'center');
  });
  const finalRecord = run.records[run.records.length - 1];
  if (run.outcome === 'defeat' && finalRecord) {
    const finalHit = finalRecord.finalHit ? describeDamageRecord(finalRecord.finalHit) : '未记录到致命来源';
    const dominant = finalRecord.dominantThreat ? describeDominantThreat(finalRecord.dominantThreat) : '本场无有效承伤记录';
    const defeatReview = resolveDefeatReview(finalRecord);
    const cargoResult = defeatReview.riskCargoLost > 0
      ? `货舱保全 ${defeatReview.securedCargoRetained} 件 · 风险损失 ${defeatReview.riskCargoLost} 件`
      : `货舱保全 ${defeatReview.securedCargoRetained} 件 · 无风险物资损失`;
    const actions = [defeatReview.primaryAction, defeatReview.secondaryAction].filter(Boolean).join(' 同时注意：');
    context.addText(
      `致命来源：${finalHit}    主要威胁：${dominant}\n${cargoResult} · 下局调整：${actions}`,
      0,
      RESULT_REVIEW_LAYOUT.feedbackY,
      9,
      630,
      RESULT_REVIEW_LAYOUT.feedbackHeight,
      PALETTE.danger,
      'center',
    );
  }
  if (successful) {
    const researchRuns = context.snapshot.profile.research?.runsCompleted ?? 0;
    const unlockedEquipment = context.snapshot.profile.unlockedEquipment ?? [];
    const returnSummary = context.snapshot.successfulReturnSummary?.outcome === run.outcome
      ? context.snapshot.successfulReturnSummary
      : null;
    const newlyUnlockedEquipment = returnSummary?.equipmentIds ?? [];
    const nextUnlock = EQUIPMENT_UNLOCKS.find((definition) => !unlockedEquipment.includes(definition.equipmentId));
    const newTrophies = orderHomeTrophyRecords(
      context.snapshot.home.trophyRecords.filter((record) => returnSummary?.trophyIds.includes(record.id)),
      HOME_TROPHIES,
    )
      .map((record) => {
        const trophyName = HOME_TROPHIES.find((definition) => definition.id === record.id)?.name ?? record.id;
        const roomStyle = HOME_ROOM_STYLES.find((style) => style.unlock.kind === 'trophy' && style.unlock.trophyId === record.id);
        return roomStyle ? `${trophyName} / 舱装·${roomStyle.name}` : trophyName;
      });
    const newTrophySummary = `${newTrophies.slice(0, 3).join(' · ')}${newTrophies.length > 3 ? ` · 另 ${newTrophies.length - 3} 件` : ''}`;
    const researchLine = newlyUnlockedEquipment.length > 0
      ? `本次研究解锁：${newlyUnlockedEquipment.map((equipmentId) => findEquipment(equipmentId).name).join(' · ')}${nextUnlock ? ` · 下一项还需 ${Math.max(0, nextUnlock.requiredSuccessfulReturns - researchRuns)} 次返航` : ' · 装备研究完成'}`
      : nextUnlock
        ? `研究进度：下一项 ${findEquipment(nextUnlock.equipmentId).name} · 还需 ${Math.max(0, nextUnlock.requiredSuccessfulReturns - researchRuns)} 次成功返航`
        : '研究进度：全部装备研究已完成';
    const trophyLine = newTrophies.length > 0
      ? `本次新收藏：${newTrophySummary}`
      : '本次没有新增收藏 · 已有成果保持不变';
    context.addText(
      `${researchLine}\n${trophyLine}`,
      0,
      RESULT_REVIEW_LAYOUT.feedbackY,
      9,
      630,
      RESULT_REVIEW_LAYOUT.feedbackHeight,
      newTrophies.length > 0 ? PALETTE.emberBright : PALETTE.cyanSoft,
      'center',
    );
  }
  context.addButton('返回尾迹号', -240, RESULT_REVIEW_LAYOUT.actionY, 210, RESULT_REVIEW_LAYOUT.actionHeight, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'home' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('重新研究构筑', 0, RESULT_REVIEW_LAYOUT.actionY, 210, RESULT_REVIEW_LAYOUT.actionHeight, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'secondary');
  context.addButton(
    context.diagnosticCopyState === 'copying' ? '正在复制…' : '复制复现摘要',
    240,
    RESULT_REVIEW_LAYOUT.actionY,
    210,
    RESULT_REVIEW_LAYOUT.actionHeight,
    context.diagnosticCopyState !== 'copying',
    () => context.copyDiagnostics(formatReplayDiagnostics(run)),
    'ghost',
  );
  const copyFeedback = context.diagnosticCopyState === 'copied'
    ? '已复制：可直接粘贴到缺陷报告'
    : context.diagnosticCopyState === 'failed'
      ? '复制失败：当前平台未提供剪贴板权限'
      : '摘要包含种子、输入摘要、构筑与逐关结果';
  context.addText(
    copyFeedback,
    240,
    -240,
    10,
    240,
    18,
    context.diagnosticCopyState === 'failed' ? PALETTE.danger : context.diagnosticCopyState === 'copied' ? PALETTE.green : PALETTE.muted,
    'center',
  );
}

function chooseRoute(context: UiRenderContext, routeId: RouteId): void {
  context.dispatch({ type: 'route.choose', routeId });
  context.syncScreen(true);
}
