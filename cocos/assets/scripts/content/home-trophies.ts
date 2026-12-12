import type { AchievementId, RouteId } from '../core/contracts/ids';
import type { HomeTrophyDefinition } from '../core/contracts/content-schema';
import { ROUTES } from './routes';

const MILESTONE_TROPHIES: readonly HomeTrophyDefinition[] = Object.freeze([
  {
    id: 'return-beacon',
    name: '首次返航航标',
    description: '记录第一次在第二关选择安全撤离并带回物资。',
    unlockHint: '在第二关检查点首次主动撤离',
    sourceType: 'achievement',
    sourceId: 'first-extraction',
    visualVariant: 'return-badge',
    unlock: { kind: 'achievement', achievementId: 'first-extraction' },
  },
  {
    id: 'companion-medal',
    name: '并肩远征徽章',
    description: '记录第一次与宠物伙伴完成三场远征。',
    unlockHint: '首次与任意宠物完成三场远征',
    sourceType: 'achievement',
    sourceId: 'pet-victory',
    visualVariant: 'companion-badge',
    unlock: { kind: 'achievement', achievementId: 'pet-victory' },
  },
  {
    id: 'warden-core',
    name: '余烬看守核心',
    description: '从第三关 Boss 余烬看守体内回收的稳定核心。',
    unlockHint: '击败第三关 Boss 余烬看守',
    sourceType: 'boss',
    sourceId: 'boss',
    visualVariant: 'warm-core',
    unlock: { kind: 'boss-victory' },
  },
]);

const ROUTE_SOUVENIRS: readonly {
  routeId: Exclude<RouteId, 'boss-core'>;
  name: string;
  description: string;
}[] = Object.freeze([
  { routeId: 'salvage-field', name: '补给带压印牌', description: '从坠毁货箱外壳截下的编号牌，边缘还留着回收机械的划痕。' },
  { routeId: 'rift-storm', name: '裂隙风暴瓶', description: '封存在透明隔离瓶里的微弱裂隙辉光，已经不会继续扩散。' },
  { routeId: 'quiet-crater', name: '寂静陨坑石', description: '来自失压居住舱附近的轻质陨石，敲击时几乎没有回声。' },
  { routeId: 'abandoned-greenhouse', name: '温室孢光片', description: '废弃温室中仍会随暖光舒展的干燥孢片。' },
  { routeId: 'crashed-relay', name: '断讯阵列线圈', description: '从坠毁通讯阵列拆下的接收线圈，偶尔会重放一小段旧频率。' },
  { routeId: 'leaking-reactor', name: '泄漏堆芯封签', description: '完成反应堆碎晶封存后留下的安全封签，记录着当时的温度。' },
  { routeId: 'ash-dunes', name: '灰烬层标本', description: '压在两片薄晶之间的灰烬地层，颜色随观察角度缓慢变化。' },
  { routeId: 'frozen-yard', name: '冻结船坞冰棱', description: '从船坞合金夹层取出的永冻冰棱，在居住舱里仍保持清澈。' },
  { routeId: 'silent-dock', name: '寂静船坞泊签', description: '一枚已经停用的航泊标签，保存着最后一次离港编号。' },
  { routeId: 'red-canyon', name: '赤红峡谷岩纹', description: '沿峡谷断层取下的红色岩片，纹路像一条缩小的撤离路线。' },
  { routeId: 'signal-spire', name: '尖塔回声片', description: '从信号尖塔截获并固化的回声薄片，靠近通讯设备时会轻微发亮。' },
]);

const ROUTE_TROPHIES: readonly HomeTrophyDefinition[] = Object.freeze(ROUTE_SOUVENIRS.map((souvenir): HomeTrophyDefinition => {
  const route = ROUTES.find((candidate) => candidate.id === souvenir.routeId);
  if (!route) throw new Error(`Missing route definition for home souvenir ${souvenir.routeId}`);
  return {
    id: `route-${souvenir.routeId}`,
    name: souvenir.name,
    description: souvenir.description,
    unlockHint: `完成${route.name}并成功返航`,
    sourceType: 'expedition',
    sourceId: souvenir.routeId,
    visualVariant: `route-${route.sceneTheme}`,
    unlock: { kind: 'route-return', routeId: souvenir.routeId },
  };
}));

export const HOME_TROPHIES: readonly HomeTrophyDefinition[] = Object.freeze([
  ...MILESTONE_TROPHIES,
  ...ROUTE_TROPHIES,
]);

export function findHomeTrophiesForAchievement(achievementId: AchievementId): readonly HomeTrophyDefinition[] {
  return HOME_TROPHIES.filter((trophy) => trophy.unlock.kind === 'achievement' && trophy.unlock.achievementId === achievementId);
}

export function findHomeTrophiesForRoute(routeId: RouteId): readonly HomeTrophyDefinition[] {
  return HOME_TROPHIES.filter((trophy) => trophy.unlock.kind === 'route-return' && trophy.unlock.routeId === routeId);
}

export function findHomeTrophy(id: string): HomeTrophyDefinition | undefined {
  return HOME_TROPHIES.find((trophy) => trophy.id === id);
}
