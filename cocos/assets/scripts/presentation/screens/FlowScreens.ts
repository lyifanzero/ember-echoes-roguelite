import { Color } from 'cc';
import {
  ROUTES,
  UPGRADES,
  findEquipment,
  findPet,
  type RouteId,
  type UpgradeId,
} from '../../content/content-registry';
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
  build.selectedEquipment.forEach((id, index) => {
    const item = findEquipment(id);
    context.addText(`${index + 1}. ${item.name} · LV.1`, -414, -48 - index * 28, 13, 240, 22, PALETTE.ink, 'left');
  });
  context.addText('本关回收', -420, -116, 11, 230, 20, PALETTE.green, 'left');
  context.addText(record?.cargo ?? '密封物资箱 ×1', -414, -144, 14, 240, 24, PALETTE.ink, 'left');
  context.addText(`货舱合计 ${run.cargoCount}`, -414, -174, 12, 230, 22, PALETTE.muted, 'left');
  UPGRADES.forEach((upgrade, index) => {
    const y = 78 - index * 98;
    const chosen = context.upgradeAppliedThisSettlement && build.upgrades[build.upgrades.length - 1] === upgrade.id;
    context.drawPanel(160, y, 540, 82, chosen ? PALETTE.ember : PALETTE.lineCool, chosen ? new Color(52, 33, 24, 250) : PALETTE.panelCool);
    context.addText(upgrade.name, -86, y + 20, 17, 190, 24, PALETTE.ink, 'left');
    context.addText(upgrade.benefit, 105, y + 20, 12, 160, 22, PALETTE.green, 'left');
    context.addText(upgrade.cost, 280, y + 20, 12, 150, 22, PALETTE.danger, 'left');
    context.addText(upgrade.description, -86, y - 18, 11, 460, 22, PALETTE.muted, 'left');
    context.addClickRegion(160, y, 540, 82, !context.upgradeAppliedThisSettlement, () => chooseUpgrade(context, upgrade.id));
  });
  const extractionStage = run.stage === 3 || run.stage === 6 || run.stage === 10;
  const finalStage = run.stage === 10;
  if (finalStage) {
    context.addButton('完成最终结算', 165, -210, 250, 46, context.upgradeAppliedThisSettlement, () => {
      context.dispatch({ type: 'settlement.continue' });
      context.syncScreen(true);
    }, 'primary');
  } else if (extractionStage) {
    context.addButton('完成撤离结算', 35, -210, 220, 46, context.upgradeAppliedThisSettlement, () => {
      context.dispatch({ type: 'run.extract' });
      context.syncScreen(true);
    }, 'primary');
    context.addButton('继续深入', 295, -210, 220, 46, context.upgradeAppliedThisSettlement, () => {
      context.dispatch({ type: 'settlement.continue' });
      context.syncScreen(true);
    }, 'secondary');
  } else {
    context.addButton('选择下一片区域', 165, -210, 250, 46, context.upgradeAppliedThisSettlement, () => {
      context.dispatch({ type: 'settlement.continue' });
      context.syncScreen(true);
    }, 'primary');
  }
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
