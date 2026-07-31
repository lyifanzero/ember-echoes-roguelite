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

  public snapshot(): CargoHoldSnapshot {
    return {
      capacity: this.capacity,
      secureCapacity: this.secureCapacity,
      usedSlots: this.usedSlots,
      usedSecureSlots: this.usedSecureSlots,
      items: this.contents,
    };
  }

  public add(id: CargoId, secure = false): CargoAddResult {
    const definition = findLoot(id);
    const same = definition.stackable
      ? this.items.find((item) => item.id === id && item.secure === secure)
      : undefined;
    const limit = secure ? this.secureCapacity : this.capacity;
    if (same && this.canFit(same.slots, limit, secure)) {
      same.quantity += 1;
      return 'stacked';
    }
    if (!this.canFit(definition.slots, limit, secure)) return 'full';
    this.items.push({ id, quantity: 1, slots: definition.slots, secure });
    return 'added';
  }

  public replace(index: number, id: CargoId, secure = false): CargoAddResult {
    if (index < 0 || index >= this.items.length) return 'full';
    const definition = findLoot(id);
    const limit = secure ? this.secureCapacity : this.capacity;
    const previous = this.items[index];
    this.items.splice(index, 1);
    if (!this.canFit(definition.slots, limit, secure)) {
      this.items.splice(index, 0, previous);
      return 'full';
    }
    this.items.splice(index, 0, { id, quantity: 1, slots: definition.slots, secure });
    return 'added';
  }

  public secureCurrentItem(index: number): boolean {
    const item = this.items[index];
    if (!item || item.secure) return false;
    if (this.usedSecureSlots + item.slots * item.quantity > this.secureCapacity) return false;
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
