import type { FurnitureDefinition, HomeTrophyDefinition } from '../contracts/content-schema';
import type { GameEvent } from '../contracts/events';
import type { HomeRuntimeSnapshot } from '../contracts/snapshots';

export type HomeActionFeedbackTone = 'craft' | 'memory' | 'style';

export interface HomeActionFeedbackNotice {
  title: string;
  detail: string;
  tone: HomeActionFeedbackTone;
  durationSeconds: number;
  remainingSeconds: number;
}

export class HomeActionFeedbackTracker {
  private current: HomeActionFeedbackNotice | null = null;

  public handleEvent(
    event: GameEvent,
    home: HomeRuntimeSnapshot,
    furnitureDefinitions: readonly FurnitureDefinition[],
    trophyDefinitions: readonly HomeTrophyDefinition[],
  ): void {
    const notice = resolveHomeActionFeedback(event, home, furnitureDefinitions, trophyDefinitions);
    if (notice) this.current = notice;
  }

  public update(deltaSeconds: number): HomeActionFeedbackNotice | null {
    if (!this.current) return null;
    this.current.remainingSeconds = Math.max(0, this.current.remainingSeconds - Math.max(0, deltaSeconds));
    if (this.current.remainingSeconds <= 0) {
      this.current = null;
      return null;
    }
    return { ...this.current };
  }

  public peek(): HomeActionFeedbackNotice | null {
    return this.current ? { ...this.current } : null;
  }

  public reset(): void {
    this.current = null;
  }
}

export function resolveHomeActionFeedback(
  event: GameEvent,
  home: HomeRuntimeSnapshot,
  furnitureDefinitions: readonly FurnitureDefinition[],
  trophyDefinitions: readonly HomeTrophyDefinition[],
): HomeActionFeedbackNotice | null {
  if (event.type === 'home.furniture-crafted') {
    const furnitureName = furnitureDefinitions.find((definition) => definition.id === event.furnitureId)?.name ?? event.furnitureId;
    return createNotice('家具制作完成', `${furnitureName}已进入库存 · 可继续摆放与互动`, 'craft', 2.5);
  }
  if (event.type === 'home.room-style-selected') {
    const styleName = home.roomStyles.find((style) => style.id === event.styleId)?.name ?? event.styleId;
    return createNotice('舱装已启用', `${styleName} · 房间外观已更新`, 'style', 2.4);
  }
  if (event.type !== 'home.trophy-displayed' && event.type !== 'home.trophy-replaced' && event.type !== 'home.trophy-removed') return null;

  const trophyName = trophyDefinitions.find((definition) => definition.id === event.trophyId)?.name ?? event.trophyId;
  const instance = home.furnitureInstances.find((candidate) => candidate.instanceId === event.furnitureInstanceId);
  const furnitureName = furnitureDefinitions.find((definition) => definition.id === instance?.furnitureId)?.name ?? '展示家具';
  const slotLabel = `${furnitureName} · 槽${event.slotIndex + 1}`;
  if (event.type === 'home.trophy-displayed') {
    return createNotice('收藏已陈列', `${trophyName} → ${slotLabel} · 宠物会前往回忆`, 'memory', 3);
  }
  if (event.type === 'home.trophy-replaced') {
    const replacedName = trophyDefinitions.find((definition) => definition.id === event.replacedTrophyId)?.name ?? event.replacedTrophyId;
    return createNotice('展位已更换', `${trophyName}替换${replacedName} · ${slotLabel}`, 'memory', 3);
  }
  return createNotice('收藏已收回', `${trophyName}已离开${slotLabel} · 永久收藏仍保留`, 'memory', 2.5);
}

function createNotice(title: string, detail: string, tone: HomeActionFeedbackTone, durationSeconds: number): HomeActionFeedbackNotice {
  return { title, detail, tone, durationSeconds, remainingSeconds: durationSeconds };
}
