import type { FurnitureRecipeDefinition } from '../contracts/content-schema';
import type { CargoId, FurnitureId, RouteId } from '../contracts/ids';
import type { CargoHoldSnapshot, ExpeditionHomeProgressSnapshot } from '../contracts/snapshots';

interface CargoQuantity {
  id: CargoId;
  quantity: number;
}

export interface TrackedRecipeProgressInput {
  furnitureId: FurnitureId;
  materialGoals?: readonly { cargoId: CargoId; remaining: number; routeIds: readonly RouteId[] }[];
  nextMaterialGoal: { cargoId: CargoId; remaining: number; routeIds: readonly RouteId[] } | null;
}

export interface TrackedRecipeDecisionPreview {
  furnitureId: FurnitureId;
  extraction: {
    status: 'ready' | 'missing';
    cargoId: CargoId | null;
    remaining: number;
  };
  boss: {
    status: 'already-ready' | 'completed' | 'progressed' | 'blocked' | 'unchanged';
    cargoId: CargoId | null;
    remaining: number;
    nextCargoId: CargoId | null;
    nextRemaining: number;
  };
}

export function resolveTrackedRecipeDecisionPreview(
  tracked: TrackedRecipeProgressInput | null,
  homeProgress: ExpeditionHomeProgressSnapshot,
): TrackedRecipeDecisionPreview | null {
  if (!tracked) return null;
  const goal = tracked.nextMaterialGoal;
  const materialGoals = tracked.materialGoals ?? (goal ? [goal] : []);
  if (!goal) {
    return {
      furnitureId: tracked.furnitureId,
      extraction: { status: 'ready', cargoId: null, remaining: 0 },
      boss: { status: 'already-ready', cargoId: null, remaining: 0, nextCargoId: null, nextRemaining: 0 },
    };
  }
  let bossStatus: TrackedRecipeDecisionPreview['boss']['status'] = 'unchanged';
  const bossGoal = materialGoals.find((candidate) => candidate.cargoId === homeProgress.bossReward.cargoId);
  let bossRemaining = bossGoal?.remaining ?? goal.remaining;
  if (homeProgress.newlyCraftableOnBossVictory.includes(tracked.furnitureId)) {
    bossStatus = 'completed';
    bossRemaining = 0;
  } else if (bossGoal) {
    if (homeProgress.bossReward.blockedByCapacity) {
      bossStatus = 'blocked';
    } else if (homeProgress.bossReward.quantity > 0) {
      bossRemaining = Math.max(0, bossGoal.remaining - homeProgress.bossReward.quantity);
      bossStatus = 'progressed';
    }
  }
  const remainingAfterBoss = materialGoals
    .map((candidate) => candidate.cargoId === homeProgress.bossReward.cargoId && !homeProgress.bossReward.blockedByCapacity
      ? { ...candidate, remaining: Math.max(0, candidate.remaining - homeProgress.bossReward.quantity) }
      : candidate)
    .filter((candidate) => candidate.remaining > 0);
  const nextGoal = remainingAfterBoss[0] ?? null;
  return {
    furnitureId: tracked.furnitureId,
    extraction: { status: 'missing', cargoId: goal.cargoId, remaining: goal.remaining },
    boss: {
      status: bossStatus,
      cargoId: bossGoal?.cargoId ?? (bossStatus === 'completed' ? homeProgress.bossReward.cargoId : goal.cargoId),
      remaining: bossRemaining,
      nextCargoId: nextGoal?.cargoId ?? null,
      nextRemaining: nextGoal?.remaining ?? 0,
    },
  };
}

export function resolveExpeditionCraftingPreview(
  storedCargo: readonly CargoQuantity[],
  cargoHold: CargoHoldSnapshot,
  recipes: readonly FurnitureRecipeDefinition[],
  bossReward: { cargoId: CargoId; quantity: number; slots: 1 | 2 },
): ExpeditionHomeProgressSnapshot {
  const extractedInventory = mergeCargo(storedCargo, cargoHold.items);
  const bossCapacity = Math.max(0, cargoHold.capacity - cargoHold.usedRiskSlots);
  const bossRewardQuantity = Math.min(
    Math.max(0, Math.floor(bossReward.quantity)),
    Math.floor(bossCapacity / bossReward.slots),
  );
  const victoryInventory = mergeCargo(
    extractedInventory,
    bossRewardQuantity > 0 ? [{ id: bossReward.cargoId, quantity: bossRewardQuantity }] : [],
  );
  const alreadyCraftable = craftableFurniture(storedCargo, recipes);
  const extractCraftable = craftableFurniture(extractedInventory, recipes);
  const victoryCraftable = craftableFurniture(victoryInventory, recipes);

  return {
    newlyCraftableOnExtraction: difference(extractCraftable, alreadyCraftable),
    newlyCraftableOnBossVictory: difference(victoryCraftable, extractCraftable),
    bossReward: {
      cargoId: bossReward.cargoId,
      quantity: bossRewardQuantity,
      blockedByCapacity: bossReward.quantity > 0 && bossRewardQuantity === 0,
    },
  };
}

function mergeCargo(
  left: readonly CargoQuantity[],
  right: readonly CargoQuantity[],
): CargoQuantity[] {
  const merged = new Map<CargoId, number>();
  for (const item of [...left, ...right]) {
    merged.set(item.id, (merged.get(item.id) ?? 0) + Math.max(0, Math.floor(item.quantity)));
  }
  return [...merged.entries()].map(([id, quantity]) => ({ id, quantity }));
}

function craftableFurniture(
  inventory: readonly CargoQuantity[],
  recipes: readonly FurnitureRecipeDefinition[],
): FurnitureId[] {
  return recipes
    .filter((recipe) => recipe.costs.every((cost) => (inventory.find((item) => item.id === cost.cargoId)?.quantity ?? 0) >= cost.quantity))
    .map((recipe) => recipe.furnitureId);
}

function difference(next: readonly FurnitureId[], previous: readonly FurnitureId[]): FurnitureId[] {
  const previousIds = new Set(previous);
  return next.filter((id) => !previousIds.has(id));
}
