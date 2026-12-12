import { EQUIPMENT } from '../../content/content-registry';
import type { EquipmentId, EquipmentSource } from '../contracts/ids';
import type { EquipmentSlotSnapshot } from '../contracts/snapshots';
import type { WeaponLevel, WeaponSpecialization } from '../contracts/content-schema';

export interface EquipmentInstance {
  instanceId: number;
  equipmentId: EquipmentId;
  level: WeaponLevel;
  specialization: WeaponSpecialization | null;
  overclocked: boolean;
  source: EquipmentSource;
}

export type EquipmentAcquireResult = 'added' | 'merged' | 'requires-specialization' | 'full' | 'rejected';
export type EquipmentAcquireOutcome = 'added' | 'merged' | 'requires-specialization' | 'full' | 'maxed' | 'rejected';

export interface EquipmentAcquirePreview {
  equipmentId: EquipmentId;
  outcome: EquipmentAcquireOutcome;
  targetSlotIndex: number | null;
  targetInstanceId: number | null;
  targetLevel: WeaponLevel | null;
}

export class EquipmentLoadout {
  public static readonly slotCount = 6;
  private readonly slots: Array<EquipmentInstance | null> = Array.from({ length: EquipmentLoadout.slotCount }, () => null);
  private nextInstanceId = 1;

  public static fromIds(ids: readonly EquipmentId[]): EquipmentLoadout {
    const loadout = new EquipmentLoadout();
    loadout.resetFromIds(ids);
    return loadout;
  }

  public resetFromIds(ids: readonly EquipmentId[], source: EquipmentSource = 'starter'): void {
    this.slots.fill(null);
    this.nextInstanceId = 1;
    for (const id of ids) this.acquire(id, source);
  }

  public get instances(): readonly (EquipmentInstance | null)[] {
    return this.slots.map((slot) => slot ? { ...slot } : null);
  }

  public get ids(): EquipmentId[] {
    return this.slots.flatMap((slot) => slot ? [slot.equipmentId] : []);
  }

  public snapshot(): readonly (EquipmentSlotSnapshot | null)[] {
    return this.slots.map((slot, slotIndex) => slot ? {
      slotIndex,
      instanceId: slot.instanceId,
      equipmentId: slot.equipmentId,
      level: slot.level,
      specialization: slot.specialization,
      overclocked: slot.overclocked,
      source: slot.source,
    } : null);
  }

  public acquire(equipmentId: EquipmentId, source: EquipmentSource = 'reward'): EquipmentAcquireResult {
    const definition = EQUIPMENT.find((item) => item.id === equipmentId);
    if (!definition) return 'rejected';
    const existing = this.slots.find((slot) => slot?.equipmentId === equipmentId) ?? null;
    const unique = definition.category !== '攻击武器';
    if (existing && unique) return this.mergeExisting(existing);
    const emptyIndex = this.slots.findIndex((slot) => slot === null);
    if (emptyIndex < 0) {
      return existing ? this.mergeExisting(existing) : 'full';
    }
    this.slots[emptyIndex] = {
      instanceId: this.nextInstanceId++,
      equipmentId,
      level: 1,
      specialization: null,
      overclocked: false,
      source,
    };
    return 'added';
  }

  public previewAcquire(equipmentId: EquipmentId): EquipmentAcquirePreview {
    const definition = EQUIPMENT.find((item) => item.id === equipmentId);
    if (!definition) return { equipmentId, outcome: 'rejected', targetSlotIndex: null, targetInstanceId: null, targetLevel: null };
    const existingIndex = this.slots.findIndex((slot) => slot?.equipmentId === equipmentId);
    const existing = existingIndex >= 0 ? this.slots[existingIndex] : null;
    const unique = definition.category !== '攻击武器';
    if (existing && unique) return this.previewMerge(equipmentId, existingIndex, existing);
    const emptyIndex = this.slots.findIndex((slot) => slot === null);
    if (emptyIndex >= 0) return { equipmentId, outcome: 'added', targetSlotIndex: emptyIndex, targetInstanceId: null, targetLevel: null };
    if (existing) return this.previewMerge(equipmentId, existingIndex, existing);
    return { equipmentId, outcome: 'full', targetSlotIndex: null, targetInstanceId: null, targetLevel: null };
  }

  public tryAdd(equipmentId: EquipmentId): boolean {
    const result = this.acquire(equipmentId);
    return result === 'added' || result === 'merged';
  }

  public merge(instanceId: number): EquipmentAcquireResult {
    const instance = this.find(instanceId);
    return instance ? this.mergeInstance(instance) : 'rejected';
  }

  public chooseSpecialization(instanceId: number, specialization: WeaponSpecialization): boolean {
    const instance = this.find(instanceId);
    if (!instance || instance.level < 3 || instance.specialization !== null) return false;
    instance.specialization = specialization;
    return true;
  }

  public completeLevelFiveChoice(instanceId: number, enabled: boolean): boolean {
    const instance = this.find(instanceId);
    if (!instance || instance.level !== 4 || instance.specialization === null) return false;
    instance.level = 5;
    instance.overclocked = enabled;
    return true;
  }

  public replace(slotIndex: number, equipmentId: EquipmentId): boolean {
    if (slotIndex < 0 || slotIndex >= this.slots.length) return false;
    const definition = EQUIPMENT.find((item) => item.id === equipmentId);
    if (!definition) return false;
    if (this.slots[slotIndex]?.equipmentId === equipmentId) return false;
    const unique = definition.category !== '攻击武器';
    if (unique && this.slots.some((slot, index) => index !== slotIndex && slot?.equipmentId === equipmentId)) return false;
    this.slots[slotIndex] = {
      instanceId: this.nextInstanceId++,
      equipmentId,
      level: 1,
      specialization: null,
      overclocked: false,
      source: 'replacement',
    };
    return true;
  }

  public remove(instanceId: number): boolean {
    const index = this.slots.findIndex((slot) => slot?.instanceId === instanceId);
    if (index < 0) return false;
    this.slots[index] = null;
    return true;
  }

  private mergeExisting(instance: EquipmentInstance): EquipmentAcquireResult {
    if (instance.level >= 3 && instance.specialization === null) return 'requires-specialization';
    return this.mergeInstance(instance);
  }

  private previewMerge(equipmentId: EquipmentId, slotIndex: number, instance: EquipmentInstance): EquipmentAcquirePreview {
    const outcome: EquipmentAcquireOutcome = instance.level >= 5
      ? 'maxed'
      : instance.level >= 3 && instance.specialization === null
        ? 'requires-specialization'
        : 'merged';
    return {
      equipmentId,
      outcome,
      targetSlotIndex: slotIndex,
      targetInstanceId: instance.instanceId,
      targetLevel: instance.level,
    };
  }

  private mergeInstance(instance: EquipmentInstance): EquipmentAcquireResult {
    if (instance.level >= 3 && instance.specialization === null) return 'requires-specialization';
    if (instance.level >= 5) return 'rejected';
    instance.level = (instance.level + 1) as WeaponLevel;
    return 'merged';
  }

  private find(instanceId: number): EquipmentInstance | null {
    return this.slots.find((slot) => slot?.instanceId === instanceId) ?? null;
  }
}
