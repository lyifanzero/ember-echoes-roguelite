import type { FurnitureDefinition, HomeTrophyDefinition } from '../contracts/content-schema';
import type { FurnitureInstanceId, TrophyId } from '../contracts/ids';
import type { HomeRuntimeSnapshot } from '../contracts/snapshots';
import { formatHomeTrophyDate } from './HomeFurnitureDetails';

export type HomeTrophyCatalogState = 'locked' | 'available' | 'displayed';

export interface HomeTrophyCatalogCard {
  id: TrophyId;
  name: string;
  description: string;
  state: HomeTrophyCatalogState;
  detail: string;
  unlockedDate: string | null;
  furnitureInstanceId: FurnitureInstanceId | null;
  slotIndex: number | null;
}

export function orderHomeTrophyRecords(
  records: HomeRuntimeSnapshot['trophyRecords'],
  definitions: readonly HomeTrophyDefinition[],
): HomeRuntimeSnapshot['trophyRecords'] {
  const priority = new Map(definitions.map((definition, index) => [definition.id, index]));
  const originalOrder = new Map(records.map((record, index) => [record.id, index]));
  return [...records].sort((left, right) => {
    const leftPriority = priority.get(left.id) ?? Number.MAX_SAFE_INTEGER;
    const rightPriority = priority.get(right.id) ?? Number.MAX_SAFE_INTEGER;
    return leftPriority - rightPriority
      || (originalOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (originalOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER);
  });
}

export function buildHomeTrophyCatalog(
  home: HomeRuntimeSnapshot,
  definitions: readonly HomeTrophyDefinition[],
  furniture: readonly FurnitureDefinition[],
): readonly HomeTrophyCatalogCard[] {
  const knownIds = new Set(definitions.map((definition) => definition.id));
  const entries: Array<{ id: TrophyId; definition: HomeTrophyDefinition | null }> = [
    ...definitions.map((definition) => ({ id: definition.id, definition })),
    ...home.trophyRecords
      .filter((record) => !knownIds.has(record.id))
      .map((record) => ({ id: record.id, definition: null })),
  ];
  return entries.map(({ id, definition }) => {
    const record = home.trophyRecords.find((candidate) => candidate.id === id);
    const display = home.trophyDisplays.find((candidate) => candidate.trophyId === id);
    const name = definition?.name ?? id;
    const description = definition?.description ?? '旧版本保存的远征收藏。';
    if (!record) {
      return {
        id,
        name,
        description,
        state: 'locked' as const,
        detail: `未获得 · ${definition?.unlockHint ?? '完成对应远征里程碑'}`,
        unlockedDate: null,
        furnitureInstanceId: null,
        slotIndex: null,
      };
    }
    const unlockedDate = formatHomeTrophyDate(record.unlockedAt);
    if (!display) {
      return {
        id,
        name,
        description,
        state: 'available' as const,
        detail: `待陈列 · 获得于 ${unlockedDate} · 点击选择`,
        unlockedDate,
        furnitureInstanceId: null,
        slotIndex: null,
      };
    }
    const instance = home.furnitureInstances.find((candidate) => candidate.instanceId === display.furnitureInstanceId);
    const furnitureName = furniture.find((candidate) => candidate.id === instance?.furnitureId)?.name ?? '未知展示家具';
    const layoutNames = home.layoutSlots
      .filter((slot) => slot.placements.some((placement) => placement.instanceId === display.furnitureInstanceId))
      .map((slot) => slot.name);
    const location = layoutNames.length > 0 ? layoutNames.join('/') : '家具未摆放';
    return {
      id,
      name,
      description,
      state: 'displayed' as const,
      detail: `已陈列 · ${furnitureName} 槽${display.slotIndex + 1} · ${location} · 点击取下`,
      unlockedDate,
      furnitureInstanceId: display.furnitureInstanceId,
      slotIndex: display.slotIndex,
    };
  });
}
