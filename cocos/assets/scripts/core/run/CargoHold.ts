import { findLoot } from '../../content/loot';
import type { CargoId } from '../contracts/ids';
import type { CargoHoldSnapshot } from '../contracts/snapshots';

export interface CargoItem {
  id: CargoId;
  quantity: number;
  slots: 1 | 2;
  secure: boolean;
}

export type CargoAddResult = 'added' | 'stacked' | 'full';

export interface CargoReplacementPreview {
  result: CargoAddResult;
  removedQuantity: number;
  freedSlots: number;
}

export class CargoHold {
  public readonly capacity: number;
  public readonly secureCapacity: number;
  private readonly items: CargoItem[] = [];

  public constructor(capacity = 6, secureCapacity = 1) {
    this.capacity = capacity;
    this.secureCapacity = secureCapacity;
  }

  public get contents(): readonly CargoItem[] {
    return this.items.map((item) => ({ ...item }));
  }

  public get usedSlots(): number {
    return this.items.reduce((sum, item) => sum + item.slots * item.quantity, 0);
  }

  public get usedSecureSlots(): number {
    return this.items.reduce((sum, item) => sum + (item.secure ? item.slots * item.quantity : 0), 0);
  }

  public get usedRiskSlots(): number {
    return this.usedSlots - this.usedSecureSlots;
  }

  public snapshot(): CargoHoldSnapshot {
    return {
      capacity: this.capacity,
      secureCapacity: this.secureCapacity,
      usedSlots: this.usedSlots,
      usedRiskSlots: this.usedRiskSlots,
      usedSecureSlots: this.usedSecureSlots,
      items: this.contents,
    };
  }

  public add(id: CargoId, secure = false): CargoAddResult {
    const definition = findLoot(id);
    const same = definition.stackable
      ? this.items.find((item) => item.id === id && item.secure === secure)
      : undefined;
    const preview = this.previewAdd(id, secure);
    if (preview === 'full') return 'full';
    if (same) {
      same.quantity += 1;
      return 'stacked';
    }
    this.items.push({ id, quantity: 1, slots: definition.slots, secure });
    return 'added';
  }

  public previewAdd(id: CargoId, secure = false): CargoAddResult {
    const definition = findLoot(id);
    const same = definition.stackable
      ? this.items.find((item) => item.id === id && item.secure === secure)
      : undefined;
    const limit = secure ? this.secureCapacity : this.capacity;
    if (!this.canFit(definition.slots, limit, secure)) return 'full';
    return same ? 'stacked' : 'added';
  }

  public replace(index: number, id: CargoId, secure = false): CargoAddResult {
    const preview = this.previewReplace(index, id, secure);
    if (preview.result === 'full') return 'full';
    const previous = this.items[index];
    if (preview.removedQuantity >= previous.quantity) this.items.splice(index, 1);
    else previous.quantity -= preview.removedQuantity;
    return this.add(id, secure);
  }

  public previewReplace(index: number, id: CargoId, secure = false): CargoReplacementPreview {
    const previous = this.items[index];
    if (!previous || previous.secure || secure) return { result: 'full', removedQuantity: 0, freedSlots: 0 };
    const definition = findLoot(id);
    const remainingRiskSlots = Math.max(0, this.capacity - this.usedRiskSlots);
    const requiredSlots = Math.max(0, definition.slots - remainingRiskSlots);
    const removedQuantity = Math.ceil(requiredSlots / previous.slots);
    if (removedQuantity <= 0) return { result: this.previewAdd(id), removedQuantity: 0, freedSlots: 0 };
    if (removedQuantity > previous.quantity) return { result: 'full', removedQuantity: 0, freedSlots: 0 };
    const same = definition.stackable && this.items.some((item, itemIndex) => (
      item.id === id && !item.secure && (itemIndex !== index || item.quantity > removedQuantity)
    ));
    return {
      result: same ? 'stacked' : 'added',
      removedQuantity,
      freedSlots: removedQuantity * previous.slots,
    };
  }

  public secureCurrentItem(index: number): boolean {
    const item = this.items[index];
    if (!item || item.secure) return false;
    if (this.usedSecureSlots + item.slots > this.secureCapacity) return false;
    if (item.quantity > 1) {
      item.quantity -= 1;
      this.items.splice(index + 1, 0, { ...item, quantity: 1, secure: true });
      return true;
    }
    item.secure = true;
    return true;
  }

  public onDefeat(): CargoItem[] {
    const retained = this.items.filter((item) => item.secure).map((item) => ({ ...item }));
    this.items.length = 0;
    this.items.push(...retained);
    return retained;
  }

  public onSuccessfulExtraction(): CargoItem[] {
    const extracted = this.items.map((item) => ({ ...item }));
    this.items.length = 0;
    return extracted;
  }

  public clear(): void {
    this.items.length = 0;
  }

  private canFit(slots: number, limit: number, secure: boolean): boolean {
    const used = secure ? this.usedSecureSlots : this.usedSlots - this.usedSecureSlots;
    return used + slots <= limit;
  }
}
