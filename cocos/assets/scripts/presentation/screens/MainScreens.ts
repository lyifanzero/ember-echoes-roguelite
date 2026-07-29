import { Color } from 'cc';
import {
  EQUIPMENT,
  PETS,
  findEquipment,
  findPet,
  type EquipmentId,
  type PetId,
} from '../../content/content-registry';
import { PALETTE, type UiRenderContext } from '../UiKit';

export function renderTitle(context: UiRenderContext): void {
  context.addText('ORIGINAL PET SURVIVOR ROGUELITE', -420, 220, 12, 480, 24, PALETTE.emberBright, 'left');
  context.addText('余火回响', -420, 176, 50, 520, 60, PALETTE.ink, 'left');
  context.addText('温暖的尾迹号在等你返航。先选择这次开拓行动的协议。', -418, 126, 16, 720, 30, PALETTE.muted, 'left');
  context.drawPanel(-220, 15, 350, 126, context.snapshot.mode === 'expedition' ? PALETTE.ember : PALETTE.line, PALETTE.panel);
  context.addText('远征模式', -366, 46, 24, 270, 32, PALETTE.ink, 'left');
  context.addText('3 关纵向切片 · 局间整备 · 路线风险', -366, 12, 13, 290, 24, PALETTE.muted, 'left');
  context.addText('推荐', -62, 51, 11, 70, 20, PALETTE.emberBright, 'center');
  context.addClickRegion(-220, 15, 350, 126, true, () => {
    context.dispatch({ type: 'mode.select', modeId: 'expedition' });
    context.syncScreen(true);
  });
  context.drawPanel(220, 15, 350, 126, context.snapshot.mode === 'endless' ? PALETTE.cyan : PALETTE.line, PALETTE.panelCool);
  context.addText('无尽模式', 74, 46, 24, 270, 32, PALETTE.ink, 'left');
  context.addText('180 秒生存 · 持续增压 · 挑战纪录', 74, 12, 13, 290, 24, PALETTE.muted, 'left');
  context.addText('经典', 378, 51, 11, 70, 20, PALETTE.cyanSoft, 'center');
  context.addClickRegion(220, 15, 350, 126, true, () => {
    context.dispatch({ type: 'mode.select', modeId: 'endless' });
    context.syncScreen(true);
  });
  context.addButton('进入远征整备', 0, -105, 250, 52, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('查看尾迹号居住舱', 0, -172, 250, 42, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'home' });
    context.syncScreen(true);
  }, 'secondary');
  context.addText('当前构建：A1 纵向切片 · 键鼠 / 全屏触控 · N 可跳过战斗用于流程测试', 0, -235, 12, 780, 22, PALETTE.muted, 'center');
}

export function renderHome(context: UiRenderContext): void {
  context.addSectionTitle('TAILWAKE HABITAT', '尾迹号 · 居住舱', '固定家具槽位展示远征成果；家园不会阻塞下一局。');
  context.drawPanel(0, -5, 760, 290, PALETTE.line, new Color(25, 22, 20, 250));
  const graphics = context.worldGraphics;
  graphics.strokeColor = new Color(105, 88, 72, 220);
  graphics.lineWidth = 5;
  graphics.moveTo(-330, -94);
  graphics.lineTo(-330, 86);
  graphics.lineTo(330, 86);
  graphics.lineTo(330, -94);
  graphics.stroke();
  graphics.fillColor = new Color(55, 45, 38, 255);
  graphics.rect(-305, -72, 190, 76);
  graphics.fill();
  graphics.fillColor = new Color(72, 58, 47, 255);
  graphics.rect(98, -72, 205, 76);
  graphics.fill();
  graphics.fillColor = new Color(251, 146, 60, 70);
  graphics.circle(0, 22, 58);
  graphics.fill();
  graphics.strokeColor = PALETTE.ember;
  graphics.lineWidth = 3;
  graphics.circle(0, 22, 30);
  graphics.stroke();
  context.addText('休息舱', -210, -22, 18, 150, 26, PALETTE.ink, 'center');
  context.addText('固定槽位 1', 198, -22, 18, 160, 26, PALETTE.ink, 'center');
  const cargoStored = context.snapshot.profile.cargoStored;
  context.addText(cargoStored > 0 ? `已带回密封物资 ×${cargoStored}` : '尚未带回远征物资', 0, 42, 14, 320, 24, cargoStored > 0 ? PALETTE.green : PALETTE.muted, 'center');
  context.addText(cargoStored > 0 ? '拾荒纪念灯已登记，可在后续版本放入槽位' : '完成一次三关远征后，这里会出现第一件纪念家具', 0, -114, 13, 620, 24, PALETTE.muted, 'center');
  context.addButton('前往远征终端', -120, -218, 220, 48, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('返回主菜单', 135, -218, 180, 48, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'title' });
    context.syncScreen(true);
  }, 'secondary');
}

export function renderPetSelect(context: UiRenderContext): void {
  context.addSectionTitle('STEP 01 · OPERATOR', '选择宠物开拓员', '每个宠物都有固定优势、限制与规则入口；外观装扮不提供永久属性。');
  PETS.forEach((pet, index) => {
    const x = -300 + index * 300;
    context.drawPanel(x, -10, 260, 300, index === 0 ? PALETTE.ember : index === 1 ? PALETTE.cyan : PALETTE.green, PALETTE.panelCool);
    context.drawPetPortrait(x, 72, pet.id, 34);
    context.addText(pet.role, x, 118, 11, 210, 18, index === 0 ? PALETTE.emberBright : index === 1 ? PALETTE.cyanSoft : PALETTE.green, 'center');
    context.addText(pet.name, x, 26, 22, 220, 30, PALETTE.ink, 'center');
    context.addText(pet.description, x, -18, 13, 210, 48, PALETTE.muted, 'center');
    context.addText(`优势  ${pet.advantage}`, x, -72, 12, 216, 24, PALETTE.green, 'center');
    context.addText(`限制  ${pet.limitation}`, x, -106, 12, 216, 24, PALETTE.danger, 'center');
    context.addButton('选择并配置装备', x, -145, 206, 38, true, () => choosePet(context, pet.id), index === 0 ? 'primary' : 'secondary');
  });
  context.addButton('返回', -392, -226, 120, 38, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'title' });
    context.syncScreen(true);
  }, 'ghost');
}

export function renderLoadout(context: UiRenderContext): void {
  const build = context.snapshot.build;
  const pet = findPet(build.selectedPet);
  context.addSectionTitle('STEP 02 · EXTERNAL LOADOUT', `${pet.name} · 选择初始装备`, '首局选择 2 件；攻击、防御与部署装置共同占用六格外置装备预算。');
  EQUIPMENT.forEach((item, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = -300 + column * 300;
    const y = 72 - row * 150;
    const selected = build.selectedEquipment.includes(item.id);
    const categoryColor = item.category === '攻击武器' ? PALETTE.ember : item.category === '防御模块' ? PALETTE.green : PALETTE.cyan;
    context.drawPanel(x, y, 270, 128, selected ? categoryColor : PALETTE.lineCool, selected ? new Color(50, 33, 24, 248) : PALETTE.panelCool);
    context.addText(item.category, x - 112, y + 42, 10, 100, 18, categoryColor, 'left');
    context.addText(item.name, x - 112, y + 16, 18, 210, 24, PALETTE.ink, 'left');
    context.addText(item.attackLanguage, x - 112, y - 12, 11, 220, 20, PALETTE.cyanSoft, 'left');
    context.addText(item.tradeoff, x - 112, y - 38, 11, 220, 20, selected ? PALETTE.emberBright : PALETTE.muted, 'left');
    context.addText(selected ? '已装配' : '点击装配', x + 94, y + 42, 10, 72, 18, selected ? categoryColor : PALETTE.muted, 'center');
    context.addClickRegion(x, y, 270, 128, true, () => toggleEquipment(context, item.id));
  });
  const slotText = Array.from({ length: 6 }, (_, index) => {
    const id = build.selectedEquipment[index];
    return id ? `${index + 1} ${findEquipment(id).name}` : `${index + 1} 空槽`;
  }).join('   ');
  context.addText(`外置装备槽  ${slotText}`, 0, -164, 12, 850, 26, PALETTE.muted, 'center');
  context.addButton(`确认出发  ${build.selectedEquipment.length}/2`, 0, -218, 230, 48, build.selectedEquipment.length === 2, () => {
    context.dispatch({ type: 'run.start' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('返回角色选择', -390, -218, 140, 38, true, () => {
    context.dispatch({ type: 'screen.open', screen: 'pet-select' });
    context.syncScreen(true);
  }, 'ghost');
}

function choosePet(context: UiRenderContext, petId: PetId): void {
  context.dispatch({ type: 'pet.select', petId });
  context.syncScreen(true);
}

function toggleEquipment(context: UiRenderContext, equipmentId: EquipmentId): void {
  context.dispatch({ type: 'loadout.toggle', equipmentId });
  context.syncScreen(true);
}
