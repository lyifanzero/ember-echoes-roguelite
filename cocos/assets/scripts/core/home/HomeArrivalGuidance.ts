import type { FurnitureDefinition, HomeTrophyDefinition } from '../contracts/content-schema';
import type { FurnitureId, FurnitureInstanceId, HomeLayoutId, HomeRoomStyleId, TrophyId } from '../contracts/ids';
import type { HomeRuntimeSnapshot } from '../contracts/snapshots';
import { findHomeTrophyDisplayTarget, findHomeTrophyReplacementTarget } from './HomeFurnitureDetails';
import { orderHomeTrophyRecords } from './HomeTrophyCatalog';

export type HomeArrivalGuidanceKind = 'trophy' | 'selected-trophy' | 'display-layout' | 'display-space' | 'craftable' | 'tracked-recipe' | 'room-style';
export type HomeArrivalGuidanceAction = 'collection' | 'display' | 'replace' | 'layout' | 'edit' | 'workshop' | 'styles';

export interface HomeArrivalGuidance {
  kind: HomeArrivalGuidanceKind;
  action: HomeArrivalGuidanceAction;
  title: string;
  detail: string;
  trophyId: TrophyId | null;
  furnitureId: FurnitureId | null;
  roomStyleId: HomeRoomStyleId | null;
  layoutId: HomeLayoutId | null;
  furnitureInstanceId?: FurnitureInstanceId | null;
  slotIndex?: number | null;
}

export function resolveHomeArrivalGuidance(
  home: HomeRuntimeSnapshot,
  furnitureDefinitions: readonly FurnitureDefinition[],
  trophyDefinitions: readonly HomeTrophyDefinition[],
  explicitlySelectedTrophyId: TrophyId | null = null,
): HomeArrivalGuidance | null {
  const displayedIds = new Set(home.trophyDisplays.map((display) => display.trophyId));
  const pendingTrophies = orderHomeTrophyRecords(home.trophyRecords, trophyDefinitions).filter((record) => !displayedIds.has(record.id));
  const explicitlySelectedTrophy = explicitlySelectedTrophyId
    ? pendingTrophies.find((record) => record.id === explicitlySelectedTrophyId)
    : undefined;
  if (explicitlySelectedTrophy) {
    const trophyName = trophyDefinitions.find((definition) => definition.id === explicitlySelectedTrophy.id)?.name ?? explicitlySelectedTrophy.id;
    const displayTarget = findHomeTrophyDisplayTarget(home, furnitureDefinitions, null);
    if (displayTarget) {
      return {
        kind: 'selected-trophy',
        action: 'display',
        title: `${trophyName}已选择`,
        detail: `点击陈列到${displayTarget.furnitureName} · 槽${displayTarget.slotIndex + 1}`,
        trophyId: explicitlySelectedTrophy.id,
        furnitureId: null,
        roomStyleId: null,
        layoutId: null,
        furnitureInstanceId: displayTarget.furnitureInstanceId,
        slotIndex: displayTarget.slotIndex,
      };
    }
    const replacementTarget = findHomeTrophyReplacementTarget(home, furnitureDefinitions, null);
    if (replacementTarget) {
      return {
        kind: 'selected-trophy',
        action: 'replace',
        title: `${trophyName}已选择`,
        detail: `展位已满 · 点击替换${replacementTarget.furnitureName} · 槽${replacementTarget.slotIndex + 1}`,
        trophyId: explicitlySelectedTrophy.id,
        furnitureId: null,
        roomStyleId: null,
        layoutId: null,
        furnitureInstanceId: replacementTarget.furnitureInstanceId,
        slotIndex: replacementTarget.slotIndex,
      };
    }
  }
  const pendingTrophy = pendingTrophies[0];
  if (pendingTrophy) {
    const trophyName = trophyDefinitions.find((definition) => definition.id === pendingTrophy.id)?.name ?? pendingTrophy.id;
    const displayTarget = findHomeTrophyDisplayTarget(home, furnitureDefinitions, null);
    if (displayTarget) {
      return {
        kind: 'trophy',
        action: 'collection',
        title: `${trophyName}待陈列`,
        detail: `${pendingTrophies.length} 件收藏尚未展示 · 点击打开收藏册`,
        trophyId: pendingTrophy.id,
        furnitureId: null,
        roomStyleId: null,
        layoutId: null,
      };
    }
    const displayLayout = home.layoutSlots.find((slot) => slot.layoutId !== home.activeLayoutId && slot.placements.some((placement) => {
      const definition = furnitureDefinitions.find((item) => item.id === placement.furnitureId);
      if (!definition || definition.displaySlots <= 0) return false;
      return Array.from({ length: definition.displaySlots }, (_, index) => index).some(
        (slotIndex) => !home.trophyDisplays.some((display) => display.furnitureInstanceId === placement.instanceId && display.slotIndex === slotIndex),
      );
    }));
    if (displayLayout) {
      return {
        kind: 'display-layout',
        action: 'layout',
        title: `${trophyName}等待陈列`,
        detail: `点击切换到${displayLayout.name}的空展示槽`,
        trophyId: pendingTrophy.id,
        furnitureId: null,
        roomStyleId: null,
        layoutId: displayLayout.layoutId,
      };
    }
    if (home.trophyDisplays.length === 0) {
      return {
        kind: 'display-space',
        action: 'edit',
        title: `${trophyName}需要陈列位`,
        detail: '点击进入编辑，摆放带空展示槽的家具',
        trophyId: pendingTrophy.id,
        furnitureId: null,
        roomStyleId: null,
        layoutId: null,
      };
    }
  }

  const craftable = home.workshop.recipes.find((recipe) => recipe.craftable);
  if (craftable) {
    const furnitureName = furnitureDefinitions.find((definition) => definition.id === craftable.furnitureId)?.name ?? craftable.furnitureId;
    const craftableCount = home.workshop.recipes.filter((recipe) => recipe.craftable).length;
    return {
      kind: 'craftable',
      action: 'workshop',
      title: `${furnitureName}材料已齐`,
      detail: `${craftableCount} 项家具可制作 · 点击直达配方`,
      trophyId: null,
      furnitureId: craftable.furnitureId,
      roomStyleId: null,
      layoutId: null,
    };
  }

  const tracked = home.workshop.trackedFurnitureId
    ? home.workshop.recipes.find((recipe) => recipe.furnitureId === home.workshop.trackedFurnitureId)
    : undefined;
  if (tracked) {
    const furnitureName = furnitureDefinitions.find((definition) => definition.id === tracked.furnitureId)?.name ?? tracked.furnitureId;
    const remaining = tracked.nextMaterialGoal?.remaining ?? 0;
    return {
      kind: 'tracked-recipe',
      action: 'workshop',
      title: `继续追踪${furnitureName}`,
      detail: remaining > 0 ? `当前材料还缺 ${remaining} 件 · 点击查看来源` : '材料状态已更新 · 点击查看配方',
      trophyId: null,
      furnitureId: tracked.furnitureId,
      roomStyleId: null,
      layoutId: null,
    };
  }

  const alternativeStyle = home.activeRoomStyleId === 'tailwake-standard'
    ? home.roomStyles.find((style) => style.unlocked && style.id !== home.activeRoomStyleId)
    : undefined;
  if (alternativeStyle) {
    return {
      kind: 'room-style',
      action: 'styles',
      title: `${alternativeStyle.name}可启用`,
      detail: '里程碑舱装已解锁 · 点击打开舱装册',
      trophyId: null,
      furnitureId: null,
      roomStyleId: alternativeStyle.id,
      layoutId: null,
    };
  }

  return null;
}
