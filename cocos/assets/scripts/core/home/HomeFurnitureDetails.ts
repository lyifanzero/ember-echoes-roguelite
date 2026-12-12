import type { FurnitureDefinition } from '../contracts/content-schema';
import type { FurnitureInstanceId, TrophyId } from '../contracts/ids';
import type { HomeRuntimeSnapshot } from '../contracts/snapshots';

export interface HomeTrophySlotDetails {
  slotIndex: number;
  trophyId: TrophyId | null;
  trophyName: string | null;
  sourceType: HomeRuntimeSnapshot['trophyRecords'][number]['sourceType'] | null;
  sourceId: string | null;
  sourceLabel: string | null;
  unlockedAt: number | null;
  unlockedDate: string | null;
}

export interface HomeFurnitureSelectionDetails {
  instanceId: FurnitureInstanceId;
  furnitureId: FurnitureDefinition['id'];
  name: string;
  description: string;
  categoryLabel: string;
  interactionLabel: string | null;
  displaySlots: number;
  occupiedSlots: number;
  slots: readonly HomeTrophySlotDetails[];
  primaryText: string;
  secondaryText: string;
}

export interface HomeTrophyDisplayTarget {
  furnitureInstanceId: FurnitureInstanceId;
  furnitureName: string;
  slotIndex: number;
}

export interface HomeTrophyReplacementTarget extends HomeTrophyDisplayTarget {
  replacedTrophyId: TrophyId;
}

export interface HomeTrophyActionTargets {
  displayTarget: HomeTrophyDisplayTarget | null;
  replacementTarget: HomeTrophyReplacementTarget | null;
  removableSlotIndex: number | null;
}

const SOURCE_LABELS: Readonly<Record<HomeRuntimeSnapshot['trophyRecords'][number]['sourceType'], string>> = Object.freeze({
  boss: 'Boss',
  achievement: '成就',
  expedition: '远征',
  research: '研究',
});

const CATEGORY_LABELS: Readonly<Record<FurnitureDefinition['category'], string>> = Object.freeze({
  decoration: '装饰家具',
  display: '展示家具',
  'pet-interactive': '宠物互动家具',
});

export function formatHomeTrophyDate(unlockedAt: number): string {
  if (!Number.isFinite(unlockedAt) || unlockedAt < 0) return '时间未知';
  try {
    return new Date(unlockedAt).toISOString().slice(0, 10);
  } catch {
    return '时间未知';
  }
}

export function buildHomeFurnitureSelectionDetails(
  home: HomeRuntimeSnapshot,
  definitions: readonly FurnitureDefinition[],
  selectedInstanceId: FurnitureInstanceId | null,
  trophyDefinitions: readonly { id: TrophyId; name: string }[] = [],
): HomeFurnitureSelectionDetails | null {
  if (!selectedInstanceId) return null;
  const room = home.rooms.find((item) => item.roomId === home.activeRoomId);
  const placement = room?.placements.find((item) => item.instanceId === selectedInstanceId);
  if (!placement) return null;
  const instance = home.furnitureInstances.find((item) => item.instanceId === selectedInstanceId);
  const definition = definitions.find((item) => item.id === (instance?.furnitureId ?? placement.furnitureId));
  if (!definition) return null;

  const slots = Array.from({ length: Math.max(0, definition.displaySlots) }, (_, slotIndex): HomeTrophySlotDetails => {
    const display = home.trophyDisplays.find((item) => item.furnitureInstanceId === selectedInstanceId && item.slotIndex === slotIndex);
    const trophy = display ? home.trophyRecords.find((item) => item.id === display.trophyId) : undefined;
    const trophyDefinition = trophy ? trophyDefinitions.find((item) => item.id === trophy.id) : undefined;
    return {
      slotIndex,
      trophyId: trophy?.id ?? null,
      trophyName: trophyDefinition?.name ?? trophy?.id ?? null,
      sourceType: trophy?.sourceType ?? null,
      sourceId: trophy?.sourceId ?? null,
      sourceLabel: trophy ? SOURCE_LABELS[trophy.sourceType] : null,
      unlockedAt: trophy?.unlockedAt ?? null,
      unlockedDate: trophy ? formatHomeTrophyDate(trophy.unlockedAt) : null,
    };
  });
  const occupiedSlots = slots.filter((slot) => slot.trophyId !== null).length;
  const interactionLabel = definition.interaction === 'sleep'
    ? '可指派宠物休息'
    : definition.interaction === 'observe'
      ? '可指派宠物观察'
      : definition.interaction === 'play'
        ? '可指派宠物玩耍'
        : definition.interaction === 'listen' ? '可指派宠物监听' : null;
  const slotSummary = definition.displaySlots > 0 ? `展示槽 ${occupiedSlots}/${definition.displaySlots}` : '无展示槽';
  const secondaryText = slots.length > 0
    ? slots.map((slot) => slot.trophyId
      ? `槽${slot.slotIndex + 1} ${slot.trophyName} · ${slot.sourceLabel} ${slot.sourceId} · ${slot.unlockedDate}`
      : `槽${slot.slotIndex + 1} 空`).join(' ｜ ')
    : CATEGORY_LABELS[definition.category];

  return {
    instanceId: selectedInstanceId,
    furnitureId: definition.id,
    name: definition.name,
    description: definition.description,
    categoryLabel: CATEGORY_LABELS[definition.category],
    interactionLabel,
    displaySlots: definition.displaySlots,
    occupiedSlots,
    slots,
    primaryText: [definition.description, slotSummary, interactionLabel].filter(Boolean).join(' · '),
    secondaryText,
  };
}

export function findHomeTrophyDisplayTarget(
  home: HomeRuntimeSnapshot,
  definitions: readonly FurnitureDefinition[],
  preferredInstanceId: FurnitureInstanceId | null,
): HomeTrophyDisplayTarget | null {
  const room = home.rooms.find((item) => item.roomId === home.activeRoomId);
  if (!room) return null;
  const candidates = room.placements.flatMap((placement) => {
    const definition = definitions.find((item) => item.id === placement.furnitureId);
    if (!definition || definition.displaySlots <= 0) return [];
    const slotIndex = Array.from({ length: definition.displaySlots }, (_, index) => index)
      .find((index) => !home.trophyDisplays.some((display) => display.furnitureInstanceId === placement.instanceId && display.slotIndex === index));
    return slotIndex === undefined ? [] : [{ furnitureInstanceId: placement.instanceId, furnitureName: definition.name, slotIndex }];
  });
  return candidates.find((candidate) => candidate.furnitureInstanceId === preferredInstanceId) ?? candidates[0] ?? null;
}

export function findHomeTrophyReplacementTarget(
  home: HomeRuntimeSnapshot,
  definitions: readonly FurnitureDefinition[],
  preferredInstanceId: FurnitureInstanceId | null,
): HomeTrophyReplacementTarget | null {
  const room = home.rooms.find((item) => item.roomId === home.activeRoomId);
  if (!room) return null;
  const candidates = room.placements.flatMap((placement) => {
    const definition = definitions.find((item) => item.id === placement.furnitureId);
    if (!definition || definition.displaySlots <= 0) return [];
    return Array.from({ length: definition.displaySlots }, (_, slotIndex) => {
      const display = home.trophyDisplays.find((candidate) => candidate.furnitureInstanceId === placement.instanceId && candidate.slotIndex === slotIndex);
      return display ? ({
        furnitureInstanceId: placement.instanceId,
        furnitureName: definition.name,
        slotIndex,
        replacedTrophyId: display.trophyId,
      }) : null;
    }).filter((candidate): candidate is HomeTrophyReplacementTarget => candidate !== null);
  });
  return candidates.find((candidate) => candidate.furnitureInstanceId === preferredInstanceId) ?? candidates[0] ?? null;
}

export function resolveHomeTrophyActionTargets(
  home: HomeRuntimeSnapshot,
  definitions: readonly FurnitureDefinition[],
  selectedInstanceId: FurnitureInstanceId | null,
  selectedSlotIndex: number | null,
): HomeTrophyActionTargets {
  const room = home.rooms.find((item) => item.roomId === home.activeRoomId);
  const placement = selectedInstanceId ? room?.placements.find((item) => item.instanceId === selectedInstanceId) : undefined;
  const definition = placement ? definitions.find((item) => item.id === placement.furnitureId) : undefined;
  const exactSlot = definition && selectedSlotIndex !== null && Number.isInteger(selectedSlotIndex)
    && selectedSlotIndex >= 0 && selectedSlotIndex < definition.displaySlots
    ? selectedSlotIndex
    : null;
  if (placement && definition && exactSlot !== null) {
    const display = home.trophyDisplays.find((item) => item.furnitureInstanceId === placement.instanceId && item.slotIndex === exactSlot);
    return {
      displayTarget: display ? null : { furnitureInstanceId: placement.instanceId, furnitureName: definition.name, slotIndex: exactSlot },
      replacementTarget: display ? {
        furnitureInstanceId: placement.instanceId,
        furnitureName: definition.name,
        slotIndex: exactSlot,
        replacedTrophyId: display.trophyId,
      } : null,
      removableSlotIndex: display ? exactSlot : null,
    };
  }
  const displayTarget = findHomeTrophyDisplayTarget(home, definitions, selectedInstanceId);
  return {
    displayTarget,
    replacementTarget: displayTarget ? null : findHomeTrophyReplacementTarget(home, definitions, selectedInstanceId),
    removableSlotIndex: null,
  };
}
