import { findLoot } from '../../content/loot';
import type { RouteDefinition } from '../contracts/content-schema';
import type { CargoId } from '../contracts/ids';
import type { CargoHoldSnapshot } from '../contracts/snapshots';

export interface ResolvedRouteSalvage {
  cargoId: CargoId;
  cargoName: string;
  quantity: number;
}

export interface RouteCargoCapacityPreview {
  offeredQuantity: number;
  fitQuantity: number;
  blockedQuantity: number;
  slotsPerItem: number;
  remainingRiskSlots: number;
}

export function resolveRouteSalvage(route: RouteDefinition, extraQuantity = 0): ResolvedRouteSalvage {
  const cargo = findLoot(route.clearCargoId);
  return {
    cargoId: cargo.id,
    cargoName: cargo.name,
    quantity: 1 + nonNegativeInteger(route.clearCargoBonus) + nonNegativeInteger(extraQuantity),
  };
}

export function resolveRouteCargoCapacityPreview(
  cargoHold: CargoHoldSnapshot,
  salvage: ResolvedRouteSalvage,
): RouteCargoCapacityPreview {
  const capacity = nonNegativeInteger(cargoHold.capacity);
  const usedRiskSlots = Math.min(capacity, nonNegativeInteger(cargoHold.usedRiskSlots));
  const remainingRiskSlots = Math.max(0, capacity - usedRiskSlots);
  const slotsPerItem = Math.max(1, nonNegativeInteger(findLoot(salvage.cargoId).slots));
  const offeredQuantity = nonNegativeInteger(salvage.quantity);
  const fitQuantity = Math.min(offeredQuantity, Math.floor(remainingRiskSlots / slotsPerItem));
  return {
    offeredQuantity,
    fitQuantity,
    blockedQuantity: offeredQuantity - fitQuantity,
    slotsPerItem,
    remainingRiskSlots,
  };
}

function nonNegativeInteger(value: number | undefined): number {
  return Math.max(0, Math.floor(value ?? 0));
}
