import type { FurnitureDefinition } from '../contracts/content-schema';
import type { FurnitureId, FurnitureInstanceId, HomeLayoutId, RoomPointId } from '../contracts/ids';
import type { HomeRuntimeSnapshot } from '../contracts/snapshots';

export type HomeFurnitureJourneyKind = 'place' | 'save' | 'switch-layout' | 'interact' | 'active' | 'unavailable';
export type HomeFurnitureJourneyAction = 'edit' | 'commit' | 'layout' | 'use' | null;

export interface HomeFurnitureJourney {
  kind: HomeFurnitureJourneyKind;
  action: HomeFurnitureJourneyAction;
  title: string;
  detail: string;
  instanceId: FurnitureInstanceId;
  furnitureId: FurnitureId;
  layoutId: HomeLayoutId | null;
  pointId: RoomPointId | null;
}

export function resolveHomeFurnitureJourney(
  home: HomeRuntimeSnapshot,
  furnitureDefinitions: readonly FurnitureDefinition[],
  instanceId: FurnitureInstanceId | null,
): HomeFurnitureJourney | null {
  if (!instanceId) return null;
  const instance = home.furnitureInstances.find((candidate) => candidate.instanceId === instanceId);
  if (!instance) return null;
  const definition = furnitureDefinitions.find((candidate) => candidate.id === instance.furnitureId);
  const name = definition?.name ?? instance.furnitureId;

  if (home.mode === 'edit') {
    const drafted = home.draftPlacements.some((placement) => placement.instanceId === instanceId);
    if (drafted) {
      return createJourney('save', home.editHistory.dirty ? 'commit' : null, `保存${name}`, '已放入布局草稿 · 保存后宠物才能实际使用', instance, null, null);
    }
    return createJourney('place', null, `摆放${name}`, definition?.layer === 'wall' ? '已定位到新家具 · 拖到房间墙面锚点' : '已定位到新家具 · 拖到房间地面网格', instance, null, null);
  }

  const activeLayout = home.layoutSlots.find((layout) => layout.layoutId === home.activeLayoutId);
  const activePlacement = activeLayout?.placements.find((placement) => placement.instanceId === instanceId);
  if (!activePlacement) {
    const storedLayout = home.layoutSlots.find((layout) => layout.placements.some((placement) => placement.instanceId === instanceId));
    if (storedLayout) {
      return createJourney('switch-layout', 'layout', `${name}在${storedLayout.name}`, '点击切换到它所在的布局，再让宠物体验', instance, storedLayout.layoutId, null);
    }
    return createJourney('place', 'edit', `${name}制作完成`, '点击进入编辑并定位到这件新家具', instance, null, null);
  }

  const interaction = home.interactions.find((candidate) => candidate.furnitureInstanceId === instanceId);
  if (!interaction || !interaction.available || interaction.status === 'unavailable') {
    return createJourney('unavailable', null, `${name}已摆放`, '当前没有可达互动点 · 调整周围布局后再试', instance, null, interaction?.pointId ?? null);
  }
  if (interaction.status === 'reserved' || interaction.status === 'occupied') {
    return createJourney(
      'active',
      null,
      `${name}正在被体验`,
      interaction.status === 'reserved' ? '宠物正在沿房间路径前往' : '宠物已抵达并正在互动',
      instance,
      null,
      interaction.pointId,
    );
  }
  const actionName = interaction.interaction === 'sleep'
    ? '休息'
    : interaction.interaction === 'play'
      ? '玩耍'
      : interaction.interaction === 'listen' ? '监听' : '观察';
  return createJourney('interact', 'use', `${name}已经就位`, `点击让当前焦点宠物前往${actionName}`, instance, null, interaction.pointId);
}

function createJourney(
  kind: HomeFurnitureJourneyKind,
  action: HomeFurnitureJourneyAction,
  title: string,
  detail: string,
  instance: HomeRuntimeSnapshot['furnitureInstances'][number],
  layoutId: HomeLayoutId | null,
  pointId: RoomPointId | null,
): HomeFurnitureJourney {
  return {
    kind,
    action,
    title,
    detail,
    instanceId: instance.instanceId,
    furnitureId: instance.furnitureId,
    layoutId,
    pointId,
  };
}
