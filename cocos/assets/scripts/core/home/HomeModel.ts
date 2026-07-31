import { FURNITURE } from '../../content/content-registry';
import type { FurnitureId, HomeSlotId } from '../contracts/ids';

export interface FurniturePlacement {
  slotId: HomeSlotId;
  furnitureId: FurnitureId;
}

export interface ResidentDisplay {
  id: string;
  name: string;
  body: 'light' | 'medium' | 'heavy';
  accent: string;
}

export class HomeModel {
  public readonly placements: FurniturePlacement[] = [];
  public readonly residents: readonly ResidentDisplay[] = Object.freeze([
    { id: 'cat-scout', name: '瞭望员', body: 'light', accent: '#d7f4ff' },
    { id: 'dog-warden', name: '舱外卫士', body: 'heavy', accent: '#ffc58d' },
    { id: 'rabbit-scavenger', name: '拾荒航手', body: 'light', accent: '#e9d4ff' },
  ]);

  public place(furnitureId: FurnitureId, slotId: HomeSlotId): boolean {
    const furniture = FURNITURE.find((item) => item.id === furnitureId);
    if (!furniture || furniture.slotId !== slotId) return false;
    const existing = this.placements.find((placement) => placement.slotId === slotId);
    if (existing) existing.furnitureId = furnitureId;
    else this.placements.push({ slotId, furnitureId });
    return true;
  }

  public remove(slotId: HomeSlotId): boolean {
    const index = this.placements.findIndex((placement) => placement.slotId === slotId);
    if (index < 0) return false;
    this.placements.splice(index, 1);
    return true;
  }

  public snapshot(): readonly FurniturePlacement[] {
    return this.placements.map((placement) => ({ ...placement }));
  }
}
