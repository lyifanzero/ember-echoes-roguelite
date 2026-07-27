import {
  Color,
  EventKeyboard,
  EventMouse,
  EventTouch,
  Graphics,
  input,
  Input,
  KeyCode,
  Label,
  Node,
  profiler,
  ResolutionPolicy,
  UITransform,
  view,
} from 'cc';
import { ARENA, STAR_RING_BLADE } from '../content/content-registry';
import {
  EQUIPMENT,
  PETS,
  ROUTES,
  UPGRADES,
  findEquipment,
  findPet,
  findRoute,
  type EquipmentId,
  type PetId,
  type RouteId,
  type UpgradeId,
} from '../content/content-registry';
import { GameCoordinator } from '../application/GameCoordinator';
import type { GameCommand } from '../core/contracts/commands';
import type { GameEvent } from '../core/contracts/events';
import type {
  AppSnapshot,
  EnemySnapshot,
  ProjectileSnapshot,
  RunSnapshot,
  TurretSnapshot,
} from '../core/contracts/snapshots';
import type { GameModeId } from '../core/contracts/ids';
import type { InputState, Vec2Value } from '../core/types';

const PALETTE = Object.freeze({
  background: new Color(11, 11, 12, 255),
  arena: new Color(19, 17, 16, 255),
  panel: new Color(30, 26, 24, 248),
  panelCool: new Color(15, 23, 36, 244),
  line: new Color(91, 78, 68, 210),
  lineCool: new Color(54, 78, 91, 220),
  ink: new Color(247, 240, 231, 255),
  muted: new Color(167, 155, 144, 255),
  ember: new Color(251, 146, 60, 255),
  emberBright: new Color(253, 186, 116, 255),
  cyan: new Color(34, 211, 238, 255),
  cyanSoft: new Color(165, 243, 252, 255),
  danger: new Color(251, 113, 133, 255),
  green: new Color(110, 231, 183, 255),
  violet: new Color(192, 132, 252, 255),
});

interface ImpactFx extends Vec2Value {
  life: number;
  maxLife: number;
  radius: number;
  color: Color;
}

interface ButtonRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  enabled: boolean;
  action: () => void;
}

export class CocosGameAdapter {
  private readonly coordinator = new GameCoordinator();
  private snapshot: AppSnapshot = this.coordinator.snapshot();
  private worldGraphics: Graphics | null = null;
  private uiRoot: Node | null = null;
  private hudMain: Label | null = null;
  private hudWeapons: Label | null = null;
  private hudHint: Label | null = null;
  private lastScreen: RunSnapshot['screen'] | null = null;
  private readonly buttons: ButtonRegion[] = [];
  private readonly heldKeys = new Set<KeyCode>();
  private readonly impacts: ImpactFx[] = [];
  private touchId: number | null = null;
  private pointerSource: 'touch' | 'mouse' | null = null;
  private touchOrigin: Vec2Value = { x: 0, y: 0 };
  private touchCurrent: Vec2Value = { x: 0, y: 0 };
  private touchInput: InputState = { x: 0, y: 0 };

  public constructor(private readonly node: Node) {}

  public onLoad(): void {
    profiler.hideStats();
    view.setDesignResolutionSize(ARENA.width, ARENA.height, ResolutionPolicy.SHOW_ALL);
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.on(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.on(Input.EventType.MOUSE_UP, this.onMouseUp, this);
  }

  public start(): void {
    this.createPresentation();
    this.refreshSnapshot();
    this.syncScreen(true);
  }

  public update(deltaTime: number): void {
    this.refreshSnapshot();
    this.syncScreen();
    if (this.snapshot.screen !== 'combat' || !this.snapshot.combat) return;
    const movement = this.readMovement();
    this.dispatch({ type: 'combat.move', x: movement.x, y: movement.y });
    this.dispatch({ type: 'combat.tick', deltaSeconds: deltaTime });
    this.consumeGameEvents();
    this.updateImpacts(deltaTime);
    this.refreshSnapshot();
    this.drawCombatFrame();
    this.updateCombatHud();
    this.syncScreen();
  }

  public onDestroy(): void {
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
  }

  private createPresentation(): void {
    const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    transform.setContentSize(ARENA.width, ARENA.height);
    const world = new Node('A1 World');
    world.layer = this.node.layer;
    world.addComponent(UITransform).setContentSize(ARENA.width, ARENA.height);
    this.worldGraphics = world.addComponent(Graphics);
    this.node.addChild(world);
    this.uiRoot = new Node('A1 UI');
    this.uiRoot.layer = this.node.layer;
    this.uiRoot.addComponent(UITransform).setContentSize(ARENA.width, ARENA.height);
    this.node.addChild(this.uiRoot);
  }

  private syncScreen(force = false): void {
    this.refreshSnapshot();
    if (!force && this.lastScreen === this.snapshot.screen) return;
    this.lastScreen = this.snapshot.screen;
    this.buttons.length = 0;
    this.clearUi();
    if (this.snapshot.screen === 'combat') {
      this.impacts.length = 0;
      this.renderCombatUi();
      return;
    }
    this.endPointer();
    this.drawMenuBackdrop();
    if (this.snapshot.screen === 'title') this.renderTitle();
    if (this.snapshot.screen === 'home') this.renderHome();
    if (this.snapshot.screen === 'pet-select') this.renderPetSelect();
    if (this.snapshot.screen === 'loadout') this.renderLoadout();
    if (this.snapshot.screen === 'settlement') this.renderSettlement();
    if (this.snapshot.screen === 'route') this.renderRoute();
    if (this.snapshot.screen === 'result') this.renderResult();
  }

  private clearUi(): void {
    if (!this.uiRoot) return;
    for (const child of [...this.uiRoot.children]) child.destroy();
    this.hudMain = null;
    this.hudWeapons = null;
    this.hudHint = null;
  }

  private dispatch(command: GameCommand): void {
    this.coordinator.dispatch(command);
    this.refreshSnapshot();
  }

  private refreshSnapshot(): void {
    this.snapshot = this.coordinator.snapshot();
  }

  private renderTitle(): void {
    this.addText('ORIGINAL PET SURVIVOR ROGUELITE', -420, 220, 12, 480, 24, PALETTE.emberBright, 'left');
    this.addText('余火回响', -420, 176, 50, 520, 60, PALETTE.ink, 'left');
    this.addText('温暖的尾迹号在等你返航。先选择这次开拓行动的协议。', -418, 126, 16, 720, 30, PALETTE.muted, 'left');
    this.drawPanel(-220, 15, 350, 126, this.snapshot.mode === 'expedition' ? PALETTE.ember : PALETTE.line, PALETTE.panel);
    this.addText('远征模式', -366, 46, 24, 270, 32, PALETTE.ink, 'left');
    this.addText('3 关纵向切片 · 局间整备 · 路线风险', -366, 12, 13, 290, 24, PALETTE.muted, 'left');
    this.addText('推荐', -62, 51, 11, 70, 20, PALETTE.emberBright, 'center');
    this.addClickRegion(-220, 15, 350, 126, true, () => this.selectMode('expedition'));
    this.drawPanel(220, 15, 350, 126, this.snapshot.mode === 'endless' ? PALETTE.cyan : PALETTE.line, PALETTE.panelCool);
    this.addText('无尽模式', 74, 46, 24, 270, 32, PALETTE.ink, 'left');
    this.addText('180 秒生存 · 持续增压 · 挑战纪录', 74, 12, 13, 290, 24, PALETTE.muted, 'left');
    this.addText('经典', 378, 51, 11, 70, 20, PALETTE.cyanSoft, 'center');
    this.addClickRegion(220, 15, 350, 126, true, () => this.selectMode('endless'));
    this.addButton('进入远征整备', 0, -105, 250, 52, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'pet-select' });
      this.syncScreen(true);
    }, 'primary');
    this.addButton('查看尾迹号居住舱', 0, -172, 250, 42, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'home' });
      this.syncScreen(true);
    }, 'secondary');
    this.addText('当前构建：A1 纵向切片 · 键鼠 / 全屏触控 · N 可跳过战斗用于流程测试', 0, -235, 12, 780, 22, PALETTE.muted, 'center');
  }

  private renderHome(): void {
    this.addSectionTitle('TAILWAKE HABITAT', '尾迹号 · 居住舱', '固定家具槽位展示远征成果；家园不会阻塞下一局。');
    this.drawPanel(0, -5, 760, 290, PALETTE.line, new Color(25, 22, 20, 250));
    const graphics = this.worldGraphics;
    if (graphics) {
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
    }
    this.addText('休息舱', -210, -22, 18, 150, 26, PALETTE.ink, 'center');
    this.addText('固定槽位 1', 198, -22, 18, 160, 26, PALETTE.ink, 'center');
    const cargoStored = this.snapshot.profile.cargoStored;
    this.addText(cargoStored > 0 ? `已带回密封物资 ×${cargoStored}` : '尚未带回远征物资', 0, 42, 14, 320, 24, cargoStored > 0 ? PALETTE.green : PALETTE.muted, 'center');
    this.addText(cargoStored > 0 ? '拾荒纪念灯已登记，可在后续版本放入槽位' : '完成一次三关远征后，这里会出现第一件纪念家具', 0, -114, 13, 620, 24, PALETTE.muted, 'center');
    this.addButton('前往远征终端', -120, -218, 220, 48, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'pet-select' });
      this.syncScreen(true);
    }, 'primary');
    this.addButton('返回主菜单', 135, -218, 180, 48, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'title' });
      this.syncScreen(true);
    }, 'secondary');
  }

  private renderPetSelect(): void {
    this.addSectionTitle('STEP 01 · OPERATOR', '选择宠物开拓员', '每个宠物都有固定优势、限制与规则入口；外观装扮不提供永久属性。');
    PETS.forEach((pet, index) => {
      const x = -300 + index * 300;
      this.drawPanel(x, -10, 260, 300, index === 0 ? PALETTE.ember : index === 1 ? PALETTE.cyan : PALETTE.green, PALETTE.panelCool);
      this.drawPetPortrait(x, 72, pet.id, 34);
      this.addText(pet.role, x, 118, 11, 210, 18, index === 0 ? PALETTE.emberBright : index === 1 ? PALETTE.cyanSoft : PALETTE.green, 'center');
      this.addText(pet.name, x, 26, 22, 220, 30, PALETTE.ink, 'center');
      this.addText(pet.description, x, -18, 13, 210, 48, PALETTE.muted, 'center');
      this.addText(`优势  ${pet.advantage}`, x, -72, 12, 216, 24, PALETTE.green, 'center');
      this.addText(`限制  ${pet.limitation}`, x, -106, 12, 216, 24, PALETTE.danger, 'center');
      this.addButton('选择并配置装备', x, -145, 206, 38, true, () => this.choosePet(pet.id), index === 0 ? 'primary' : 'secondary');
    });
    this.addButton('返回', -392, -226, 120, 38, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'title' });
      this.syncScreen(true);
    }, 'ghost');
  }

  private renderLoadout(): void {
    const build = this.snapshot.build;
    const pet = findPet(build.selectedPet);
    this.addSectionTitle('STEP 02 · EXTERNAL LOADOUT', `${pet.name} · 选择初始装备`, '首局选择 2 件；攻击、防御与部署装置共同占用六格外置装备预算。');
    EQUIPMENT.forEach((item, index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      const x = -300 + column * 300;
      const y = 72 - row * 150;
      const selected = build.selectedEquipment.includes(item.id);
      const categoryColor = item.category === '攻击武器' ? PALETTE.ember : item.category === '防御模块' ? PALETTE.green : PALETTE.cyan;
      this.drawPanel(x, y, 270, 128, selected ? categoryColor : PALETTE.lineCool, selected ? new Color(50, 33, 24, 248) : PALETTE.panelCool);
      this.addText(item.category, x - 112, y + 42, 10, 100, 18, categoryColor, 'left');
      this.addText(item.name, x - 112, y + 16, 18, 210, 24, PALETTE.ink, 'left');
      this.addText(item.attackLanguage, x - 112, y - 12, 11, 220, 20, PALETTE.cyanSoft, 'left');
      this.addText(item.tradeoff, x - 112, y - 38, 11, 220, 20, selected ? PALETTE.emberBright : PALETTE.muted, 'left');
      this.addText(selected ? '已装配' : '点击装配', x + 94, y + 42, 10, 72, 18, selected ? categoryColor : PALETTE.muted, 'center');
      this.addClickRegion(x, y, 270, 128, true, () => this.toggleEquipment(item.id));
    });
    const slotText = Array.from({ length: 6 }, (_, index) => {
      const id = build.selectedEquipment[index];
      return id ? `${index + 1} ${findEquipment(id).name}` : `${index + 1} 空槽`;
    }).join('   ');
    this.addText(`外置装备槽  ${slotText}`, 0, -164, 12, 850, 26, PALETTE.muted, 'center');
    this.addButton(`确认出发  ${build.selectedEquipment.length}/2`, 0, -218, 230, 48, build.selectedEquipment.length === 2, () => {
      this.dispatch({ type: 'run.start' });
      this.syncScreen(true);
    }, 'primary');
    this.addButton('返回角色选择', -390, -218, 140, 38, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'pet-select' });
      this.syncScreen(true);
    }, 'ghost');
  }

  private renderCombatUi(): void {
    this.hudMain = this.addText('', -438, 248, 15, 430, 72, PALETTE.ink, 'left');
    this.hudWeapons = this.addText('', -438, 170, 12, 480, 54, PALETTE.muted, 'left');
    this.hudHint = this.addText('WASD / 方向键移动 · 手机任意位置拖动 · N 跳过本关（流程测试）', 0, -254, 11, 760, 20, PALETTE.muted, 'center');
  }

  private renderSettlement(): void {
    const { run, build } = this.snapshot;
    const record = run.records[run.records.length - 1];
    const pet = findPet(build.selectedPet);
    this.addSectionTitle('STAGE CLEAR · REFIT', `第 ${run.stage} 关完成 · 关末整备`, '先查看完整构筑与带出物资，再选择一次带代价的强化。');
    this.drawPanel(-300, -30, 300, 322, PALETTE.line, PALETTE.panel);
    this.addText('当前构筑', -420, 92, 13, 230, 22, PALETTE.emberBright, 'left');
    this.addText(pet.name, -420, 58, 21, 230, 28, PALETTE.ink, 'left');
    this.addText(`击败 ${record?.kills ?? 0}   承伤 ${record?.damageTaken ?? 0}`, -420, 22, 13, 230, 24, PALETTE.muted, 'left');
    this.addText('外置装备', -420, -18, 11, 230, 20, PALETTE.cyanSoft, 'left');
    build.selectedEquipment.forEach((id, index) => {
      const item = findEquipment(id);
      this.addText(`${index + 1}. ${item.name} · LV.1`, -414, -48 - index * 28, 13, 240, 22, PALETTE.ink, 'left');
    });
    this.addText('本关回收', -420, -116, 11, 230, 20, PALETTE.green, 'left');
    this.addText(record?.cargo ?? '密封物资箱 ×1', -414, -144, 14, 240, 24, PALETTE.ink, 'left');
    this.addText(`货舱合计 ${run.cargoCount}`, -414, -174, 12, 230, 22, PALETTE.muted, 'left');
    UPGRADES.forEach((upgrade, index) => {
      const y = 78 - index * 98;
      const chosen = this.coordinator.upgradeAppliedThisSettlement && build.upgrades[build.upgrades.length - 1] === upgrade.id;
      this.drawPanel(160, y, 540, 82, chosen ? PALETTE.ember : PALETTE.lineCool, chosen ? new Color(52, 33, 24, 250) : PALETTE.panelCool);
      this.addText(upgrade.name, -86, y + 20, 17, 190, 24, PALETTE.ink, 'left');
      this.addText(upgrade.benefit, 105, y + 20, 12, 160, 22, PALETTE.green, 'left');
      this.addText(upgrade.cost, 280, y + 20, 12, 150, 22, PALETTE.danger, 'left');
      this.addText(upgrade.description, -86, y - 18, 11, 460, 22, PALETTE.muted, 'left');
      this.addClickRegion(160, y, 540, 82, !this.coordinator.upgradeAppliedThisSettlement, () => this.chooseUpgrade(upgrade.id));
    });
    this.addButton(run.stage >= 3 ? '完成撤离结算' : '选择下一片区域', 165, -210, 250, 46, this.coordinator.upgradeAppliedThisSettlement, () => {
      this.dispatch({ type: 'settlement.continue' });
      this.syncScreen(true);
    }, 'primary');
  }

  private renderRoute(): void {
    this.addSectionTitle('REGION SCAN · THREE CHOICES', `第 ${this.snapshot.run.stage + 1} 关降落区域`, '三张区域卡共享物资池；差异来自敌人生态、战斗规则与风险收益。');
    ROUTES.forEach((route, index) => {
      const x = -300 + index * 300;
      const color = index === 0 ? PALETTE.ember : index === 1 ? PALETTE.violet : PALETTE.cyan;
      this.drawPanel(x, -2, 270, 302, color, PALETTE.panelCool);
      this.addText(route.risk, x, 110, 11, 210, 20, color, 'center');
      this.addText(route.name, x, 76, 21, 230, 30, PALETTE.ink, 'center');
      this.addText(route.description, x, 22, 13, 220, 62, PALETTE.muted, 'center');
      this.addText(route.reward, x, -44, 12, 230, 28, PALETTE.emberBright, 'center');
      this.addText('所有区域都可能掉落密封物资箱', x, -84, 10, 220, 26, PALETTE.green, 'center');
      this.addButton('选择降落坐标', x, -122, 210, 40, true, () => this.chooseRoute(route.id), index === 0 ? 'primary' : 'secondary');
    });
    this.addText('路线种子已记录 · 无免费刷新 · 第 3 关后统一撤离', 0, -224, 12, 650, 22, PALETTE.muted, 'center');
  }

  private renderResult(): void {
    const { run, build } = this.snapshot;
    const totalKills = run.records.reduce((sum, record) => sum + record.kills, 0);
    const totalDamage = run.records.reduce((sum, record) => sum + record.damageTaken, 0);
    this.addSectionTitle(
      run.victory ? 'EXTRACTION COMPLETE' : 'EXPEDITION LOST',
      run.victory ? '尾迹号收到返航信标' : '开拓员失去联络',
      run.victory ? '战斗构筑全部重置；带出物资进入家园仓库，不形成永久伤害。' : '战败只结算已保护的记录，本局战斗属性不会带入下一局。',
    );
    this.drawPanel(0, 0, 700, 280, run.victory ? PALETTE.ember : PALETTE.danger, PALETTE.panel);
    const stats = [
      ['完成关卡', `${run.records.length}`],
      ['累计击败', `${totalKills}`],
      ['累计承伤', `${totalDamage}`],
      ['带回物资', `${run.cargoCount}`],
    ];
    stats.forEach(([label, value], index) => {
      const x = -255 + index * 170;
      this.addText(value, x, 48, 32, 130, 38, PALETTE.ink, 'center');
      this.addText(label, x, 12, 11, 130, 20, PALETTE.muted, 'center');
    });
    this.addText('本局构筑', -300, -48, 11, 180, 20, PALETTE.emberBright, 'left');
    const buildText = [
      findPet(build.selectedPet).name,
      ...build.selectedEquipment.map((id) => findEquipment(id).name),
      ...build.upgrades.map((id) => UPGRADES.find((upgrade) => upgrade.id === id)?.name ?? id),
    ].join('  ·  ');
    this.addText(buildText, 0, -84, 13, 610, 54, PALETTE.ink, 'center');
    this.addButton('返回尾迹号', -120, -196, 210, 48, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'home' });
      this.syncScreen(true);
    }, 'primary');
    this.addButton('重新研究构筑', 130, -196, 210, 48, true, () => {
      this.dispatch({ type: 'screen.open', screen: 'pet-select' });
      this.syncScreen(true);
    }, 'secondary');
  }

  private selectMode(mode: GameModeId): void {
    this.dispatch({ type: 'mode.select', modeId: mode });
    this.syncScreen(true);
  }

  private choosePet(id: PetId): void {
    this.dispatch({ type: 'pet.select', petId: id });
    this.syncScreen(true);
  }

  private toggleEquipment(id: EquipmentId): void {
    this.dispatch({ type: 'loadout.toggle', equipmentId: id });
    this.syncScreen(true);
  }

  private chooseUpgrade(id: UpgradeId): void {
    if (this.coordinator.upgradeAppliedThisSettlement) return;
    this.dispatch({ type: 'upgrade.choose', upgradeId: id });
    this.syncScreen(true);
  }

  private chooseRoute(id: RouteId): void {
    this.dispatch({ type: 'route.choose', routeId: id });
    this.syncScreen(true);
  }

  private addSectionTitle(eyebrow: string, title: string, subtitle: string): void {
    this.addText(eyebrow, -420, 226, 11, 720, 22, PALETTE.emberBright, 'left');
    this.addText(title, -420, 188, 34, 760, 42, PALETTE.ink, 'left');
    this.addText(subtitle, -418, 150, 13, 800, 28, PALETTE.muted, 'left');
  }

  private addText(
    text: string,
    x: number,
    y: number,
    fontSize: number,
    width: number,
    height: number,
    color: Color,
    align: 'left' | 'center' | 'right',
  ): Label {
    if (!this.uiRoot) throw new Error('UI root is not ready.');
    const node = new Node(`Label ${text.slice(0, 12)}`);
    node.layer = this.node.layer;
    node.setPosition(x, y);
    const transform = node.addComponent(UITransform);
    transform.setContentSize(width, height);
    transform.setAnchorPoint(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0.5);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 5;
    label.color = color;
    label.enableWrapText = true;
    label.horizontalAlign = align === 'left' ? Label.HorizontalAlign.LEFT : align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    this.uiRoot.addChild(node);
    return label;
  }

  private addButton(
    text: string,
    x: number,
    y: number,
    width: number,
    height: number,
    enabled: boolean,
    action: () => void,
    style: 'primary' | 'secondary' | 'ghost',
  ): void {
    const graphics = this.worldGraphics;
    if (!graphics) return;
    const fill = !enabled
      ? new Color(45, 44, 43, 240)
      : style === 'primary'
        ? new Color(194, 65, 12, 255)
        : style === 'secondary'
          ? new Color(15, 61, 74, 248)
          : new Color(22, 22, 24, 220);
    const stroke = !enabled ? new Color(77, 74, 72, 200) : style === 'primary' ? PALETTE.ember : style === 'secondary' ? PALETTE.cyan : PALETTE.line;
    graphics.fillColor = fill;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.fill();
    graphics.strokeColor = stroke;
    graphics.lineWidth = 2;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.stroke();
    this.addText(text, x, y, 14, width - 12, height - 8, enabled ? PALETTE.ink : PALETTE.muted, 'center');
    this.addClickRegion(x, y, width, height, enabled, action);
  }

  private addClickRegion(x: number, y: number, width: number, height: number, enabled: boolean, action: () => void): void {
    this.buttons.push({ x, y, width, height, enabled, action });
  }

  private drawPanel(x: number, y: number, width: number, height: number, stroke: Color, fill: Color): void {
    const graphics = this.worldGraphics;
    if (!graphics) return;
    graphics.fillColor = fill;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.fill();
    graphics.strokeColor = stroke;
    graphics.lineWidth = 2;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.stroke();
    graphics.fillColor = new Color(stroke.r, stroke.g, stroke.b, 75);
    graphics.rect(x - width / 2, y + height / 2 - 5, width, 5);
    graphics.fill();
  }

  private drawMenuBackdrop(): void {
    const graphics = this.worldGraphics;
    if (!graphics) return;
    graphics.clear();
    graphics.fillColor = PALETTE.background;
    graphics.rect(-ARENA.width / 2, -ARENA.height / 2, ARENA.width, ARENA.height);
    graphics.fill();
    graphics.fillColor = new Color(194, 65, 12, 22);
    graphics.circle(230, 270, 330);
    graphics.fill();
    graphics.fillColor = new Color(8, 145, 178, 13);
    graphics.circle(-440, -260, 290);
    graphics.fill();
    graphics.strokeColor = new Color(255, 255, 255, 10);
    graphics.lineWidth = 1;
    for (let x = -ARENA.width / 2; x <= ARENA.width / 2; x += 32) {
      graphics.moveTo(x, -ARENA.height / 2);
      graphics.lineTo(x, ARENA.height / 2);
    }
    for (let y = -ARENA.height / 2; y <= ARENA.height / 2; y += 32) {
      graphics.moveTo(-ARENA.width / 2, y);
      graphics.lineTo(ARENA.width / 2, y);
    }
    graphics.stroke();
    graphics.strokeColor = new Color(190, 169, 144, 45);
    graphics.lineWidth = 1;
    graphics.rect(-ARENA.width / 2 + 10, -ARENA.height / 2 + 10, ARENA.width - 20, ARENA.height - 20);
    graphics.stroke();
  }

  private drawCombatFrame(): void {
    const graphics = this.worldGraphics;
    const combat = this.snapshot.combat;
    if (!graphics || !combat) return;
    graphics.clear();
    this.drawArena(graphics);
    combat.turrets.forEach((turret) => this.drawTurret(graphics, turret));
    combat.enemies.forEach((enemy) => this.drawEnemy(graphics, enemy));
    combat.projectiles.forEach((projectile) => this.drawProjectile(graphics, projectile));
    this.drawOrbitBlades(graphics);
    this.drawPlayer(graphics);
    this.drawImpacts(graphics);
    this.drawCombatPanels(graphics);
    this.drawTouchJoystick(graphics);
  }

  private drawArena(graphics: Graphics): void {
    graphics.fillColor = PALETTE.arena;
    graphics.rect(-ARENA.width / 2, -ARENA.height / 2, ARENA.width, ARENA.height);
    graphics.fill();
    const route = findRoute(this.snapshot.run.route);
    const routeColor = route.id === 'salvage-field' ? PALETTE.ember : route.id === 'rift-storm' ? PALETTE.violet : PALETTE.cyan;
    graphics.strokeColor = new Color(routeColor.r, routeColor.g, routeColor.b, 32);
    graphics.lineWidth = 1;
    for (let x = -440; x <= 440; x += 80) {
      graphics.moveTo(x, -250);
      graphics.lineTo(x, 250);
    }
    for (let y = -230; y <= 230; y += 80) {
      graphics.moveTo(-460, y);
      graphics.lineTo(460, y);
    }
    graphics.stroke();
    graphics.fillColor = new Color(routeColor.r, routeColor.g, routeColor.b, 18);
    graphics.circle(-270, 80, 70);
    graphics.circle(310, -110, 92);
    graphics.fill();
    graphics.strokeColor = new Color(routeColor.r, routeColor.g, routeColor.b, 135);
    graphics.lineWidth = 2;
    graphics.rect(-ARENA.width / 2 + 10, -ARENA.height / 2 + 10, ARENA.width - 20, ARENA.height - 20);
    graphics.stroke();
  }

  private drawPlayer(graphics: Graphics): void {
    const combat = this.snapshot.combat;
    if (!combat) return;
    const player = combat.player;
    const pet = findPet(this.snapshot.build.selectedPet);
    const flashing = player.invulnerability > 0 && Math.floor(player.invulnerability * 18) % 2 === 0;
    const bodyColor = pet.id === 'cat-scout' ? PALETTE.emberBright : pet.id === 'dog-warden' ? PALETTE.cyanSoft : PALETTE.green;
    graphics.fillColor = flashing ? new Color(255, 255, 255, 230) : new Color(bodyColor.r, bodyColor.g, bodyColor.b, 255);
    graphics.circle(player.x, player.y, player.radius + 2);
    graphics.fill();
    graphics.fillColor = new Color(35, 42, 47, 255);
    graphics.rect(player.x - 15, player.y - 16, 30, 12);
    graphics.fill();
    this.drawPetFeatures(graphics, player.x, player.y, pet.id, bodyColor);
    if (this.snapshot.build.selectedEquipment.includes('ember-repeater')) {
      graphics.strokeColor = PALETTE.cyanSoft;
      graphics.lineWidth = 6;
      graphics.moveTo(player.x + 13, player.y - 4);
      graphics.lineTo(player.x + 31, player.y - 4);
      graphics.stroke();
    }
    if (this.snapshot.build.selectedEquipment.includes('twin-arc')) {
      graphics.strokeColor = new Color(96, 165, 250, 255);
      graphics.lineWidth = 5;
      graphics.moveTo(player.x - 13, player.y + 2);
      graphics.lineTo(player.x - 30, player.y + 2);
      graphics.moveTo(player.x + 13, player.y + 2);
      graphics.lineTo(player.x + 30, player.y + 2);
      graphics.stroke();
    }
    if (this.snapshot.build.selectedEquipment.includes('crystal-shield')) {
      graphics.strokeColor = new Color(110, 231, 183, 200);
      graphics.lineWidth = 4;
      graphics.arc(player.x, player.y, 35, -0.9, 0.9, true);
      graphics.stroke();
    }
    if (this.snapshot.build.selectedEquipment.includes('pulse-coil')) {
      graphics.strokeColor = new Color(196, 181, 253, 150);
      graphics.lineWidth = 2;
      graphics.circle(player.x, player.y, 29);
      graphics.stroke();
    }
  }

  private drawPetPortrait(x: number, y: number, petId: PetId, radius: number): void {
    const graphics = this.worldGraphics;
    if (!graphics) return;
    const color = petId === 'cat-scout' ? PALETTE.emberBright : petId === 'dog-warden' ? PALETTE.cyanSoft : PALETTE.green;
    graphics.fillColor = new Color(15, 23, 36, 255);
    graphics.circle(x, y, radius + 13);
    graphics.fill();
    graphics.strokeColor = color;
    graphics.lineWidth = 3;
    graphics.circle(x, y, radius + 13);
    graphics.stroke();
    graphics.fillColor = color;
    graphics.circle(x, y, radius);
    graphics.fill();
    this.drawPetFeatures(graphics, x, y, petId, color);
  }

  private drawPetFeatures(graphics: Graphics, x: number, y: number, petId: PetId, color: Color): void {
    graphics.fillColor = color;
    if (petId === 'cat-scout') {
      graphics.moveTo(x - 16, y + 12);
      graphics.lineTo(x - 11, y + 32);
      graphics.lineTo(x - 3, y + 15);
      graphics.close();
      graphics.moveTo(x + 16, y + 12);
      graphics.lineTo(x + 11, y + 32);
      graphics.lineTo(x + 3, y + 15);
      graphics.close();
      graphics.fill();
    } else if (petId === 'dog-warden') {
      graphics.rect(x - 24, y + 5, 10, 24);
      graphics.rect(x + 14, y + 5, 10, 24);
      graphics.fill();
    } else {
      graphics.ellipse(x - 10, y + 27, 8, 23);
      graphics.ellipse(x + 10, y + 27, 8, 23);
      graphics.fill();
    }
    graphics.fillColor = new Color(28, 37, 43, 255);
    graphics.circle(x - 6, y + 4, 2.5);
    graphics.circle(x + 6, y + 4, 2.5);
    graphics.fill();
  }

  private drawEnemy(graphics: Graphics, enemy: Readonly<EnemySnapshot>): void {
    if (enemy.kind === 'charger') {
      graphics.fillColor = enemy.phase === 'dash' ? new Color(255, 45, 85, 255) : new Color(161, 72, 197, 255);
      graphics.moveTo(enemy.x, enemy.y + enemy.radius);
      graphics.lineTo(enemy.x + enemy.radius, enemy.y);
      graphics.lineTo(enemy.x, enemy.y - enemy.radius);
      graphics.lineTo(enemy.x - enemy.radius, enemy.y);
      graphics.close();
      graphics.fill();
      if (enemy.phase === 'windup') {
        graphics.strokeColor = new Color(255, 45, 85, 245);
        graphics.lineWidth = 4;
        graphics.circle(enemy.x, enemy.y, enemy.radius + 14);
        graphics.stroke();
      }
    } else {
      graphics.fillColor = new Color(202, 93, 43, 255);
      graphics.circle(enemy.x, enemy.y, enemy.radius);
      graphics.fill();
      graphics.strokeColor = new Color(255, 181, 111, 220);
      graphics.lineWidth = 2;
      graphics.moveTo(enemy.x - 8, enemy.y);
      graphics.lineTo(enemy.x + 8, enemy.y);
      graphics.stroke();
    }
    const healthRatio = Math.max(0, enemy.hp / enemy.maxHp);
    graphics.fillColor = new Color(42, 30, 35, 230);
    graphics.rect(enemy.x - enemy.radius, enemy.y + enemy.radius + 8, enemy.radius * 2, 4);
    graphics.fill();
    graphics.fillColor = PALETTE.danger;
    graphics.rect(enemy.x - enemy.radius, enemy.y + enemy.radius + 8, enemy.radius * 2 * healthRatio, 4);
    graphics.fill();
  }

  private drawProjectile(graphics: Graphics, projectile: Readonly<ProjectileSnapshot>): void {
    graphics.strokeColor = new Color(34, 211, 238, 210);
    graphics.lineWidth = 3;
    const speed = Math.sqrt(projectile.vx * projectile.vx + projectile.vy * projectile.vy) || 1;
    graphics.moveTo(projectile.x, projectile.y);
    graphics.lineTo(projectile.x - (projectile.vx / speed) * 13, projectile.y - (projectile.vy / speed) * 13);
    graphics.stroke();
    graphics.fillColor = new Color(235, 255, 255, 255);
    graphics.circle(projectile.x, projectile.y, projectile.radius);
    graphics.fill();
  }

  private drawOrbitBlades(graphics: Graphics): void {
    const combat = this.snapshot.combat;
    if (!combat) return;
    graphics.fillColor = new Color(255, 218, 98, 255);
    for (const blade of combat.orbitBlades) {
      graphics.moveTo(blade.x, blade.y + STAR_RING_BLADE.bladeRadius);
      graphics.lineTo(blade.x + 8, blade.y - 8);
      graphics.lineTo(blade.x, blade.y - 3);
      graphics.lineTo(blade.x - 8, blade.y - 8);
      graphics.close();
      graphics.fill();
      graphics.strokeColor = new Color(255, 247, 190, 190);
      graphics.lineWidth = 2;
      graphics.circle(blade.x, blade.y, STAR_RING_BLADE.bladeRadius + 4);
      graphics.stroke();
    }
  }

  private drawTurret(graphics: Graphics, turret: Readonly<TurretSnapshot>): void {
    graphics.fillColor = new Color(30, 64, 75, 255);
    graphics.rect(turret.x - 15, turret.y - 10, 30, 20);
    graphics.fill();
    graphics.strokeColor = PALETTE.cyan;
    graphics.lineWidth = 3;
    graphics.moveTo(turret.x, turret.y + 6);
    graphics.lineTo(turret.x + 22, turret.y + 14);
    graphics.moveTo(turret.x - 11, turret.y - 10);
    graphics.lineTo(turret.x - 18, turret.y - 18);
    graphics.moveTo(turret.x + 11, turret.y - 10);
    graphics.lineTo(turret.x + 18, turret.y - 18);
    graphics.stroke();
  }

  private drawImpacts(graphics: Graphics): void {
    for (const impact of this.impacts) {
      const progress = 1 - impact.life / impact.maxLife;
      graphics.strokeColor = impact.color;
      graphics.lineWidth = 3;
      graphics.circle(impact.x, impact.y, impact.radius * (0.6 + progress));
      graphics.stroke();
    }
  }

  private drawCombatPanels(graphics: Graphics): void {
    graphics.fillColor = new Color(8, 12, 21, 205);
    graphics.rect(-456, 178, 430, 78);
    graphics.fill();
    graphics.strokeColor = PALETTE.line;
    graphics.lineWidth = 1;
    graphics.rect(-456, 178, 430, 78);
    graphics.stroke();
    graphics.fillColor = new Color(8, 12, 21, 190);
    graphics.rect(130, 206, 326, 50);
    graphics.fill();
    graphics.strokeColor = PALETTE.lineCool;
    graphics.rect(130, 206, 326, 50);
    graphics.stroke();
    const combat = this.snapshot.combat;
    if (!combat) return;
    const ratio = combat.player.hp / combat.player.maxHp;
    graphics.fillColor = new Color(45, 20, 27, 230);
    graphics.rect(-438, 188, 260, 7);
    graphics.fill();
    graphics.fillColor = PALETTE.danger;
    graphics.rect(-438, 188, 260 * ratio, 7);
    graphics.fill();
  }

  private drawTouchJoystick(graphics: Graphics): void {
    if (this.pointerSource === null || this.snapshot.screen !== 'combat') return;
    const visibleOrigin = this.screenToArena(this.touchOrigin);
    const visibleCurrent = this.screenToArena(this.touchCurrent);
    graphics.strokeColor = new Color(34, 211, 238, 155);
    graphics.lineWidth = 3;
    graphics.circle(visibleOrigin.x, visibleOrigin.y, 38);
    graphics.stroke();
    graphics.fillColor = new Color(34, 211, 238, 125);
    graphics.circle(visibleCurrent.x, visibleCurrent.y, 15);
    graphics.fill();
  }

  private updateCombatHud(): void {
    const combat = this.snapshot.combat;
    if (!combat || !this.hudMain || !this.hudWeapons || !this.hudHint) return;
    const stats = combat.stats;
    const remaining = Math.max(0, combat.durationSeconds - stats.elapsed);
    const accuracy = stats.shotsFired > 0 ? Math.round((stats.hits / stats.shotsFired) * 100) : 0;
    const route = findRoute(this.snapshot.run.route);
    this.hudMain.string = [
      `${findPet(this.snapshot.build.selectedPet).name}    HP ${Math.ceil(combat.player.hp)} / ${combat.player.maxHp}`,
      `${this.snapshot.mode === 'endless' ? '无尽协议' : `远征 ${this.snapshot.run.stage}/3`}    ${remaining.toFixed(1)}s    击败 ${stats.kills}    命中 ${accuracy}%`,
    ].join('\n');
    this.hudWeapons.string = `外置装备  ${this.snapshot.build.selectedEquipment.map((id) => findEquipment(id).name).join('  ·  ')}`;
    this.hudHint.string = `区域异变：${route.name} · ${route.reward}    |    WASD / 全屏拖动移动`;
  }

  private readMovement(): InputState {
    let x = this.touchInput.x;
    let y = this.touchInput.y;
    if (this.heldKeys.has(KeyCode.KEY_A) || this.heldKeys.has(KeyCode.ARROW_LEFT)) x -= 1;
    if (this.heldKeys.has(KeyCode.KEY_D) || this.heldKeys.has(KeyCode.ARROW_RIGHT)) x += 1;
    if (this.heldKeys.has(KeyCode.KEY_S) || this.heldKeys.has(KeyCode.ARROW_DOWN)) y -= 1;
    if (this.heldKeys.has(KeyCode.KEY_W) || this.heldKeys.has(KeyCode.ARROW_UP)) y += 1;
    return { x, y };
  }

  private onKeyDown(event: EventKeyboard): void {
    if (event.keyCode === KeyCode.KEY_R && this.snapshot.screen === 'combat') {
      this.dispatch({ type: 'run.restart-stage' });
      return;
    }
    if (event.keyCode === KeyCode.KEY_N && this.snapshot.screen === 'combat' && this.snapshot.combat) {
      this.dispatch({ type: 'run.skip-stage' });
      this.syncScreen(true);
      return;
    }
    if (event.keyCode === KeyCode.ESCAPE && this.snapshot.screen !== 'combat') {
      this.dispatch({ type: 'screen.open', screen: 'title' });
      this.syncScreen(true);
      return;
    }
    this.heldKeys.add(event.keyCode);
  }

  private onKeyUp(event: EventKeyboard): void {
    this.heldKeys.delete(event.keyCode);
  }

  private onTouchStart(event: EventTouch): void {
    if (this.pointerSource !== null) return;
    const location = event.getUILocation();
    if (this.snapshot.screen !== 'combat') {
      this.handleUiClick(this.screenToArena(location));
      return;
    }
    this.pointerSource = 'touch';
    this.touchId = event.getID();
    this.beginPointer(location.x, location.y);
  }

  private onTouchMove(event: EventTouch): void {
    if (event.getID() !== this.touchId) return;
    const location = event.getUILocation();
    this.movePointer(location.x, location.y);
  }

  private onTouchEnd(event: EventTouch): void {
    if (this.pointerSource !== 'touch' || event.getID() !== this.touchId) return;
    this.touchId = null;
    this.endPointer();
  }

  private onMouseDown(event: EventMouse): void {
    if (this.pointerSource !== null || event.getButton() !== EventMouse.BUTTON_LEFT) return;
    const location = event.getUILocation();
    if (this.snapshot.screen !== 'combat') {
      this.handleUiClick(this.screenToArena(location));
      return;
    }
    this.pointerSource = 'mouse';
    this.beginPointer(location.x, location.y);
  }

  private onMouseMove(event: EventMouse): void {
    if (this.pointerSource !== 'mouse') return;
    const location = event.getUILocation();
    this.movePointer(location.x, location.y);
  }

  private onMouseUp(event: EventMouse): void {
    if (this.pointerSource === 'mouse' && event.getButton() === EventMouse.BUTTON_LEFT) this.endPointer();
  }

  private handleUiClick(position: Vec2Value): void {
    for (let index = this.buttons.length - 1; index >= 0; index--) {
      const button = this.buttons[index];
      if (
        button.enabled
        && Math.abs(position.x - button.x) <= button.width / 2
        && Math.abs(position.y - button.y) <= button.height / 2
      ) {
        button.action();
        return;
      }
    }
  }

  private beginPointer(x: number, y: number): void {
    this.touchOrigin = { x, y };
    this.touchCurrent = { x, y };
    this.touchInput = { x: 0, y: 0 };
  }

  private movePointer(x: number, y: number): void {
    this.touchCurrent = { x, y };
    const dx = x - this.touchOrigin.x;
    const dy = y - this.touchOrigin.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    const deadZone = 8;
    const maximum = 72;
    if (length <= deadZone) {
      this.touchInput = { x: 0, y: 0 };
      return;
    }
    const strength = Math.min(1, (length - deadZone) / (maximum - deadZone));
    this.touchInput = { x: (dx / length) * strength, y: (dy / length) * strength };
  }

  private endPointer(): void {
    this.pointerSource = null;
    this.touchInput = { x: 0, y: 0 };
  }

  private screenToArena(position: Vec2Value): Vec2Value {
    const visibleSize = view.getVisibleSize();
    return {
      x: position.x - visibleSize.width / 2,
      y: position.y - visibleSize.height / 2,
    };
  }

  private consumeGameEvents(): void {
    for (const event of this.coordinator.consumeEvents()) this.addImpactForEvent(event);
  }

  private addImpactForEvent(event: GameEvent): void {
    if (event.type === 'weapon.fired') {
      return;
    }
    if (event.type === 'combat.hit') {
      this.impacts.push({ x: event.x, y: event.y, life: 0.16, maxLife: 0.16, radius: 8, color: new Color(255, 244, 160, 230) });
    } else if (event.type === 'enemy.killed') {
      this.impacts.push({ x: event.x, y: event.y, life: 0.34, maxLife: 0.34, radius: 18, color: PALETTE.ember });
    } else if (event.type === 'player.damaged' && this.snapshot.combat) {
      this.impacts.push({ x: this.snapshot.combat.player.x, y: this.snapshot.combat.player.y, life: 0.3, maxLife: 0.3, radius: 28, color: PALETTE.danger });
    }
  }

  private updateImpacts(deltaTime: number): void {
    for (let index = this.impacts.length - 1; index >= 0; index--) {
      this.impacts[index].life -= deltaTime;
      if (this.impacts[index].life <= 0) this.impacts.splice(index, 1);
    }
  }
}
