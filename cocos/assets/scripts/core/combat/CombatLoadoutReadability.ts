import type { EquipmentSlotSnapshot } from '../contracts/snapshots';

export function formatCombatEquipmentSlot(
  slot: EquipmentSlotSnapshot | null,
  slotIndex: number,
  nameOf: (equipmentId: EquipmentSlotSnapshot['equipmentId']) => string,
): string {
  const number = slotIndex + 1;
  if (!slot) return `${number} 空槽`;
  const branch = slot.specialization ? slot.specialization.toUpperCase() : '';
  const overclock = slot.overclocked ? '★' : '';
  return `${number} ${nameOf(slot.equipmentId)} L${slot.level}${branch}${overclock}`;
}

export function formatCombatLoadoutRows(
  slots: readonly (EquipmentSlotSnapshot | null)[],
  nameOf: (equipmentId: EquipmentSlotSnapshot['equipmentId']) => string,
): readonly [string, string] {
  const normalized = Array.from({ length: 6 }, (_, index) => slots[index] ?? null);
  const labels = normalized.map((slot, index) => formatCombatEquipmentSlot(slot, index, nameOf));
  return [labels.slice(0, 3).join('  ｜  '), labels.slice(3, 6).join('  ｜  ')];
}
