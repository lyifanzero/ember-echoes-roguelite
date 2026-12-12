import type { FurnitureInstanceId, TrophyId } from '../contracts/ids';

export type TrophySourceType = 'boss' | 'achievement' | 'expedition' | 'research';

export interface TrophyRecord {
  id: TrophyId;
  sourceType: TrophySourceType;
  sourceId: string;
  unlockedAt: number;
  visualVariant: string;
}

export interface TrophyDisplayReference {
  furnitureInstanceId: FurnitureInstanceId;
  slotIndex: number;
  trophyId: TrophyId;
}

export class TrophyCollection {
  private readonly records: TrophyRecord[] = [];
  private readonly displays: TrophyDisplayReference[] = [];

  public constructor(records: readonly TrophyRecord[] = [], displays: readonly TrophyDisplayReference[] = []) {
    for (const record of records) this.unlock(record);
    for (const display of displays) {
      if (this.records.some((record) => record.id === display.trophyId) && !this.displays.some((item) => item.trophyId === display.trophyId)) {
        this.displays.push({ ...display });
      }
    }
  }

  public unlock(record: TrophyRecord): boolean {
    if (!record.id || !record.sourceId || !Number.isFinite(record.unlockedAt) || this.records.some((item) => item.id === record.id)) return false;
    this.records.push({ ...record, unlockedAt: Math.max(0, record.unlockedAt) });
    return true;
  }

  public display(trophyId: TrophyId, furnitureInstanceId: FurnitureInstanceId, slotIndex: number, capacity: number): boolean {
    if (!this.records.some((record) => record.id === trophyId)) return false;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= capacity) return false;
    if (this.displays.some((display) => display.trophyId === trophyId)) return false;
    if (this.displays.some((display) => display.furnitureInstanceId === furnitureInstanceId && display.slotIndex === slotIndex)) return false;
    this.displays.push({ furnitureInstanceId, slotIndex, trophyId });
    return true;
  }

  public replaceDisplay(trophyId: TrophyId, furnitureInstanceId: FurnitureInstanceId, slotIndex: number, capacity: number): TrophyId | null {
    if (!this.records.some((record) => record.id === trophyId)) return null;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= capacity) return null;
    if (this.displays.some((display) => display.trophyId === trophyId)) return null;
    const occupied = this.displays.findIndex((display) => display.furnitureInstanceId === furnitureInstanceId && display.slotIndex === slotIndex);
    if (occupied < 0) return null;
    const replacedTrophyId = this.displays[occupied].trophyId;
    this.displays[occupied] = { furnitureInstanceId, slotIndex, trophyId };
    return replacedTrophyId;
  }

  public removeDisplay(furnitureInstanceId: FurnitureInstanceId, slotIndex: number): boolean {
    const index = this.displays.findIndex((display) => display.furnitureInstanceId === furnitureInstanceId && display.slotIndex === slotIndex);
    if (index < 0) return false;
    this.displays.splice(index, 1);
    return true;
  }

  public removeFurnitureDisplays(furnitureInstanceId: FurnitureInstanceId): number {
    let removed = 0;
    for (let index = this.displays.length - 1; index >= 0; index--) {
      if (this.displays[index].furnitureInstanceId !== furnitureInstanceId) continue;
      this.displays.splice(index, 1);
      removed += 1;
    }
    return removed;
  }

  public snapshot(): { records: readonly TrophyRecord[]; displays: readonly TrophyDisplayReference[] } {
    return {
      records: this.records.map((record) => ({ ...record })),
      displays: this.displays.map((display) => ({ ...display })),
    };
  }
}
