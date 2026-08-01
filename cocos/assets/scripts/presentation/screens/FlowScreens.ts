import { Color } from 'cc';
import {
  ROUTES,
  UPGRADES,
  findEquipment,
  findPet,
  type RouteId,
  type UpgradeId,
} from '../../content/content-registry';
import { findLoot } from '../../content/loot';
import type { CargoId } from '../../core/contracts/ids';
import { PALETTE, type UiRenderContext } from '../UiKit';

export function renderSettlement(context: UiRenderContext): void {
  const { run, build } = context.snapshot;
  const record = run.records[run.records.length - 1];
  const pet = findPet(build.selectedPet);
  context.addSectionTitle('STAGE CLEAR · REFIT', `第 ${run.stage} 关完成 · 关末整备`, '先查看完整构筑与带出物资，再选择一次带代价的强化。');
  context.drawPanel(-300, -30, 300, 322, PALETTE.line, PALETTE.panel);
  context.addText('当前构筑', -420, 92, 13, 230, 22, PALETTE.emberBright, 'left');
  context.addText(pet.name, -420, 58, 21, 230, 28, PALETTE.ink, 'left');
  context.addText(`击败 ${record?.kills ?? 0}   承伤 ${record?.damageTaken ?? 0}`, -420, 22, 13, 230, 24, PALETTE.muted, 'left');
  context.addText('外置装备', -420, -18, 11, 230, 20, PALETTE.cyanSoft, 'left');
  build.equipmentSlots.filter((slot): slot is NonNullable<typeof slot> => slot !== null).forEach((slot, index) => {
    const item = findEquipment(slot.equipmentId);
    context.addText(`${index + 1}. ${item.name} · LV.${slot.level}${slot.specialization ? ` · 专精${slot.specialization.toUpperCase()}` : ''}${slot.overclocked ? ' · 超频' : ''}`, -414, -48 - index * 28, 13, 240, 22, PALETTE.ink, 'left');
  });
  context.addText('本关回收', -420, -116, 11, 230, 20, PALETTE.green, 'left');
  context.addText(record?.cargo ?? '密封物资箱 ×1', -414, -144, 14, 240, 24, PALETTE.ink, 'left');
  context.addText(`货舱合计 ${run.cargoCount}`, -414, -174, 12, 230, 22, PALETTE.muted, 'left');
  context.addText(`属性来源 ${build.stats.sources.length} 项 · 等级 ${run.level} · 技能点 ${run.skillPoints}`, 160, 132, 11, 540, 20, PALETTE.cyanSoft, 'center');
  const hasPendingReward = run.pendingRewards.length > 0;
  const upgradeCardHeight = hasPendingReward ? 62 : 82;
  const upgradeStartY = hasPendingReward ? 25 : 78;
  const upgradeStep = hasPendingReward ? 73 : 98;
  renderPendingReward(context);
  UPGRADES.forEach((upgrade, index) => {
    const y = upgradeStartY - index * upgradeStep;
    const chosen = context.upgradeAppliedThisSettlement && build.upgrades[build.upgrades.length - 1] === upgrade.id;
    context.drawPanel(160, y, 540, upgradeCardHeight, chosen ? PALETTE.ember : PALETTE.lineCool, chosen ? new Color(52, 33, 24, 250) : PALETTE.panelCool);
    context.addText(upgrade.name, -86, y + 20, 17, 190, 24, PALETTE.ink, 'left');
    context.addText(upgrade.benefit, 105, y + 20, 12, 160, 22, PALETTE.green, 'left');
    context.addText(upgrade.cost, 280, y + 20, 12, 150, 22, PALETTE.danger, 'left');
    context.addText(upgrade.description, -86, y - 18, 11, 460, 22, PALETTE.muted, 'left');
    context.addClickRegion(160, y, 540, upgradeCardHeight, context.snapshot.run.pendingRewards.length === 0 && !context.upgradeAppliedThisSettlement, () => chooseUpgrade(context, upgrade.id));
  });
  const extractionStage = run.stage === 3 || run.stage === 6 || run.stage === 10;
  const finalStage = run.stage === 10;
  const canAdvance = context.upgradeAppliedThisSettlement && run.pendingRewards.length === 0;
  if (finalStage) {
    context.addButton('完成最终结算', 165, -210, 250, 46, canAdvance, () => {
      context.dispatch({ type: 'settlement.continue' });
      context.syncScreen(true);
    }, 'primary');
  } else if (extractionStage) {
    context.addButton('完成撤离结算', 35, -210, 220, 46, canAdvance, () => {
      context.dispatch({ type: 'run.extract' });
      context.syncScreen(true);
    }, 'primary');
    context.addButton('继续深入', 295, -210, 220, 46, canAdvance, () => {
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

function renderPendingReward(context: UiRenderContext): void {
  const reward = context.snapshot.run.pendingRewards[0];
  if (!reward) return;
  const title = reward.kind === 'experience-level-up' ? '升级：选择一项技能' : reward.kind === 'equipment-chest' ? '装备箱：选择一件装备' : '密封物资箱：选择一件物资';
  context.addText(title, 160, 110, 13, 540, 20, PALETTE.emberBright, 'center');
  reward.choices.forEach((choice, index) => {
    const label = reward.kind === 'experience-level-up'
      ? UPGRADES.find((upgrade) => upgrade.id === choice)?.name ?? choice
      : reward.kind === 'equipment-chest'
        ? findEquipment(choice).name
        : findLoot(choice as CargoId).name;
    context.addButton(label, 20 + index * 145, 78, 132, 30, true, () => {
      if (reward.kind === 'experience-level-up') context.dispatch({ type: 'skill.choose', skillId: choice });
      if (reward.kind === 'equipment-chest') context.dispatch({ type: 'equipment.acquire', rewardId: reward.id, equipmentId: choice });
      if (reward.kind === 'sealed-cargo') context.dispatch({ type: 'cargo.choose', rewardId: reward.id, cargoId: choice });
      context.syncScreen(true);
    }, index === 0 ? 'primary' : 'secondary');
  });
}

export function renderRoute(context: UiRenderContext): void {
  context.addSectionTitle('REGION SCAN · THREE CHOICES', `第 ${context.snapshot.run.stage + 1} 关降落区域`, '三张区域卡共享物资池；差异来自敌人生态、战斗规则与风险收益。');
  const routeChoices = context.snapshot.run.routeChoices.length > 0
    ? context.snapshot.run.routeChoices
    : ROUTES.filter((route) => route.id !== 'boss-core').slice(0, 3).map((route) => route.id);
  routeChoices.map((id) => ROUTES.find((route) => route.id === id)).filter((route): route is typeof ROUTES[number] => Boolean(route)).forEach((route, index) => {
    const x = -300 + index * 300;
    const color = index === 0 ? PALETTE.ember : index === 1 ? PALETTE.violet : PALETTE.cyan;
    context.drawPanel(x, -2, 270, 302, color, PALETTE.panelCool);
    context.addText(route.risk, x, 110, 11, 210, 20, color, 'center');
    context.addText(route.name, x, 76, 21, 230, 30, PALETTE.ink, 'center');
    context.addText(route.description, x, 22, 13, 220, 62, PALETTE.muted, 'center');
    context.addText(route.reward, x, -44, 12, 230, 28, PALETTE.emberBright, 'center');
    context.addText('所有区域都可能掉落密封物资箱', x, -84, 10, 220, 26, PALETTE.green, 'center');
    context.addButton('选择降落坐标', x, -122, 210, 40, true, () => chooseRoute(context, route.id), index === 0 ? 'primary' : 'secondary');
  });
  context.addText('路线种子已记录 · 无免费刷新 · 第 3/6/10 关可撤离或继续', 0, -224, 12, 650, 22, PALETTE.muted, 'center');
}

export function renderResult(context: UiRenderContext): void {
  const { run, build } = context.snapshot;
  const totalKills = run.records.reduce((sum, record) => sum + record.kills, 0);
  const totalDamage = run.records.reduce((sum, record) => sum + record.damageTaken, 0);
  context.addSectionTitle(
    run.victory ? 'EXTRACTION COMPLETE' : 'EXPEDITION LOST',
    run.victory ? '尾迹号收到返航信标' : '开拓员失去联络',
    run.victory ? '战斗构筑全部重置；带出物资进入家园仓库，不形成永久伤害。' : '战败只结算已保护的记录，本局战斗属性不会带入下一局。',
  );
  context.drawPanel(0, 0, 700, 280, run.victory ? PALETTE.ember : PALETTE.danger, PALETTE.panel);
  const stats = [
    ['完成关卡', `${run.records.length}`],
    ['累计击败', `${totalKills}`],
    ['累计承伤', `${totalDamage}`],
    ['带回物资', `${run.cargoCount}`],
  ];
  stats.forEach(([label, value], index) => {
    const x = -255 + index * 170;
    context.addText(value, x, 48, 32, 130, 38, PALETTE.ink, 'center');
    context.addText(label, x, 12, 11, 130, 20, PALETTE.muted, 'center');
  });
  context.addText('本局构筑', -300, -48, 11, 180, 20, PALETTE.emberBright, 'left');
  const buildText = [
    findPet(build.selectedPet).name,
    ...build.selectedEquipment.map((id) => findEquipment(id).name),
    ...build.upgrades.map((id) => UPGRADES.find((upgrade) => upgrade.id === id)?.name ?? id),
  ].join('  ·  ');
  context.addText(buildText, 0, -84, 13, 610, 54, PALETTE.ink, 'center');
  context.addButton('返回尾迹号', -120, -196, 210, 48, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'home' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('重新研究构筑', 130, -196, 210, 48, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'secondary');
}

function chooseUpgrade(context: UiRenderContext, upgradeId: UpgradeId): void {
  if (context.upgradeAppliedThisSettlement) return;
  context.dispatch({ type: 'upgrade.choose', upgradeId });
  context.syncScreen(true);
}

function chooseRoute(context: UiRenderContext, routeId: RouteId): void {
  context.dispatch({ type: 'route.choose', routeId });
  context.syncScreen(true);
}
