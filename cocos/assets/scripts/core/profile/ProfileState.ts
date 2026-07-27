import type { FurnitureId, HomeSlotId } from '../contracts/ids';
import type { ProfileSave } from '../contracts/save-schema';
import type { ProfileSnapshot } from '../contracts/snapshots';

export class ProfileState {
  public cargoStored = 0;
  public readonly placedFurniture: { slotId: HomeSlotId; furnitureId: FurnitureId }[] = [];

  public depositCargo(amount: number): void {
    this.cargoStored += amount;
  }

  public placeFurniture(furnitureId: FurnitureId, slotId: HomeSlotId): void {
    const existing = this.placedFurniture.find((placement) => placement.slotId === slotId);
    if (existing) {
      existing.furnitureId = furnitureId;
    } else {
      this.placedFurniture.push({ slotId, furnitureId });
    }
  }

  public snapshot(): ProfileSnapshot {
    return {
      cargoStored: this.cargoStored,
      placedFurniture: this.placedFurniture.map((placement) => ({ ...placement })),
    };
  }

  public toSave(): ProfileSave {
    return {
      cargoStored: this.cargoStored,
      placedFurniture: this.placedFurniture.map((placement) => ({ ...placement })),
    };
  }
}

