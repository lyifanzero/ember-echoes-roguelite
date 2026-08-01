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
  context.addText('远征流程验证 · 关末整备 · 可撤离或继续', -366, 12, 13, 290, 24, PALETTE.muted, 'left');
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
  context.addText('Cocos A1 流程验证版 · 键鼠 / 全屏触控', 0, -235, 12, 780, 22, PALETTE.muted, 'center');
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
  const placement = context.snapshot.profile.placedFurniture.find((item) => item.slotId === 'habitat-slot-1');
  context.addText(cargoStored > 0 ? `已带回密封物资 ×${cargoStored}` : '尚未带回远征物资', 0, 42, 14, 320, 24, cargoStored > 0 ? PALETTE.green : PALETTE.muted, 'center');
  context.addText(placement ? `已摆放 ${placement.furnitureId}` : '点击槽位放置纪念灯', 198, -52, 11, 180, 20, placement ? PALETTE.green : PALETTE.muted, 'center');
  context.addClickRegion(98, -72, 205, 76, true, () => {
    if (placement) context.dispatch({ type: 'home.remove', slotId: 'habitat-slot-1' });
    else if (cargoStored > 0) context.dispatch({ type: 'home.place', furnitureId: 'memorial-lamp', slotId: 'habitat-slot-1' });
    context.syncScreen(true);
  });
  context.addText(cargoStored > 0 ? '远征纪念家具已登记，可在固定槽位替换' : '完成一次成功撤离后，这里会出现第一件纪念家具', 0, -114, 13, 620, 24, PALETTE.muted, 'center');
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
  PETS.slice(0, 3).forEach((pet, index) => {
    const column = index % 4;
    const row = Math.floor(index / 4);
    const x = -330 + column * 220;
    const y = 58 - row * 170;
    const color = index % 3 === 0 ? PALETTE.ember : index % 3 === 1 ? PALETTE.cyan : PALETTE.green;
    context.drawPanel(x, y, 202, 148, color, PALETTE.panelCool);
    context.drawPetPortrait(x - 66, y + 34, pet.id, 23);
    context.addText(pet.role, x + 25, y + 43, 10, 118, 18, color, 'center');
    context.addText(pet.name, x + 18, y + 15, 15, 150, 22, PALETTE.ink, 'center');
    context.addText(pet.advantages[0], x + 18, y - 16, 10, 160, 18, PALETTE.green, 'center');
    context.addText(pet.limitation, x + 18, y - 38, 10, 160, 18, PALETTE.danger, 'center');
    const unlocked = context.snapshot.profile.unlockedPets?.includes(pet.id) ?? index < 3;
    context.addText(unlocked ? '已解锁' : '研究档案解锁', x + 18, y - 53, 9, 160, 16, unlocked ? PALETTE.green : PALETTE.muted, 'center');
    context.addButton('配置装备', x, y - 75, 150, 28, unlocked, () => choosePet(context, pet.id), index === 0 ? 'primary' : 'secondary');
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
  EQUIPMENT.slice(0, 6).forEach((item, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = -300 + column * 300;
    const y = 84 - row * 82;
    const selected = build.selectedEquipment.includes(item.id);
    const unlocked = context.snapshot.profile.unlockedEquipment?.includes(item.id) ?? index < 6;
    const categoryColor = item.category === '攻击武器' ? PALETTE.ember : item.category === '防御模块' ? PALETTE.green : PALETTE.cyan;
    context.drawPanel(x, y, 270, 68, selected ? categoryColor : PALETTE.lineCool, selected ? new Color(50, 33, 24, 248) : PALETTE.panelCool);
    context.addText(item.category, x - 112, y + 22, 9, 100, 16, categoryColor, 'left');
    context.addText(item.name, x - 112, y + 1, 14, 210, 20, PALETTE.ink, 'left');
    context.addText(item.attackLanguage, x - 112, y - 20, 9, 220, 16, PALETTE.cyanSoft, 'left');
    context.addText(!unlocked ? '未解锁' : selected ? '已装配' : '点击装配', x + 94, y + 22, 9, 72, 18, selected ? categoryColor : PALETTE.muted, 'center');
    context.addClickRegion(x, y, 270, 68, unlocked, () => toggleEquipment(context, item.id));
  });
  const slotText = Array.from({ length: 6 }, (_, index) => {
    const id = build.selectedEquipment[index];
    return id ? `${index + 1} ${findEquipment(id).name}` : `${index + 1} 空槽`;
  }).join('   ');
  context.addText(`外置装备槽  ${slotText}`, 0, -202, 11, 850, 26, PALETTE.muted, 'center');
  context.addButton(`确认出发  ${build.selectedEquipment.length}/2`, 0, -246, 230, 40, build.selectedEquipment.length === 2, () => {
    context.dispatch({ type: 'run.start' });
    context.syncScreen(true);
  }, 'primary');
  context.addButton('返回角色选择', -390, -246, 140, 34, true, () => {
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
