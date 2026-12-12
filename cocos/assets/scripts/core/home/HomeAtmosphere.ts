import type { FurnitureDefinition } from '../contracts/content-schema';
import type { FurnitureInstanceId, TrophyId } from '../contracts/ids';
import type { HomeAtmosphereSnapshot, HomePlacementSnapshot } from '../contracts/snapshots';

export function resolveHomeAtmosphere(
  placements: readonly HomePlacementSnapshot[],
  furniture: readonly FurnitureDefinition[],
  trophyDisplays: readonly { furnitureInstanceId: FurnitureInstanceId; slotIndex: number; trophyId: TrophyId }[],
): HomeAtmosphereSnapshot {
  const definitions = placements
    .map((placement) => furniture.find((item) => item.id === placement.furnitureId))
    .filter((definition): definition is FurnitureDefinition => Boolean(definition));
  const activeInstances = new Set(placements.map((placement) => placement.instanceId));
  const displayedMemories = trophyDisplays.filter((display) => activeInstances.has(display.furnitureInstanceId)).length;
  const warmth = definitions.reduce((total, definition) => total + 1 + (definition.category === 'decoration' ? 2 : definition.layer === 'wall' ? 1 : 0), 0);
  const comfort = definitions.reduce((total, definition) => total + (definition.interaction === 'sleep' ? 3 : definition.interaction === 'play' || definition.interaction === 'listen' ? 2 : definition.interaction === 'observe' ? 1 : 0), 0);
  const memory = displayedMemories * 3;
  const activity = definitions.filter((definition) => definition.interaction !== null).length;
  const score = warmth + comfort + memory;
  if (score === 0) return { tier: 'bare', name: '待布置舱室', summary: '空间安静而空旷，等待第一次生活痕迹。', warmth, comfort, memory, activity };
  if (score <= 4) return { tier: 'lived-in', name: '初有生活', summary: '家具开始留下使用痕迹，舱室不再只是过道。', warmth, comfort, memory, activity };
  if (score <= 8) return { tier: 'warm', name: '温暖居所', summary: '休息、观察与暖光已经形成稳定的生活角落。', warmth, comfort, memory, activity };
  return { tier: 'story-rich', name: '满载故事', summary: '远征记录与居民日常共同填满了这间舱室。', warmth, comfort, memory, activity };
}
