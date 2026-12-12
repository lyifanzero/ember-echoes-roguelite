import { FURNITURE } from '../../content/content-registry';
import type { FurnitureId, FurnitureInstanceId, RoomId } from '../contracts/ids';

export interface FurnitureInstance {
  instanceId: FurnitureInstanceId;
  furnitureId: FurnitureId;
  assignedRoomId: RoomId | null;
}

export class FurnitureInventory {
  private readonly items: FurnitureInstance[] = [];
  private nextSerial = 1;

  public constructor(initial: readonly FurnitureInstance[] = []) {
    for (const item of initial) {
      if (!FURNITURE.some((definition) => definition.id === item.furnitureId)) continue;
      if (this.items.some((existing) => existing.instanceId === item.instanceId)) continue;
      this.items.push({ ...item });
      const suffix = Number(item.instanceId.split('-').pop());
      if (Number.isFinite(suffix)) this.nextSerial = Math.max(this.nextSerial, suffix + 1);
    }
  }

  public unlock(furnitureId: FurnitureId): FurnitureInstanceId | null {
    if (!FURNITURE.some((item) => item.id === furnitureId)) return null;
    const instanceId = `${furnitureId}-${this.nextSerial++}`;
    this.items.push({ instanceId, furnitureId, assignedRoomId: null });
    return instanceId;
  }

  public assign(instanceId: FurnitureInstanceId, roomId: RoomId): boolean {
    const item = this.items.find((candidate) => candidate.instanceId === instanceId);
    if (!item || item.assignedRoomId !== null) return false;
    item.assignedRoomId = roomId;
    return true;
  }

  public release(instanceId: FurnitureInstanceId): boolean {
    const item = this.items.find((candidate) => candidate.instanceId === instanceId);
    if (!item || item.assignedRoomId === null) return false;
    item.assignedRoomId = null;
    return true;
  }

  public owns(instanceId: FurnitureInstanceId): boolean {
    return this.items.some((item) => item.instanceId === instanceId);
  }

  public available(furnitureId?: FurnitureId): readonly FurnitureInstance[] {
    return this.items.filter((item) => item.assignedRoomId === null && (!furnitureId || item.furnitureId === furnitureId)).map((item) => ({ ...item }));
  }

  public snapshot(): readonly FurnitureInstance[] {
    return this.items.map((item) => ({ ...item }));
  }
}
