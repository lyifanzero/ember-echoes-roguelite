import type { FurnitureRecipeDefinition, RouteDefinition } from '../contracts/content-schema';
import type { CargoId, RouteId } from '../contracts/ids';

export interface HomeCraftingMaterialGoal {
  cargoId: CargoId;
  remaining: number;
  routeIds: readonly RouteId[];
}

export function resolveCraftingMaterialGoals(
  recipe: FurnitureRecipeDefinition,
  storedCargo: readonly { id: CargoId; quantity: number }[],
  routes: readonly RouteDefinition[],
): readonly HomeCraftingMaterialGoal[] {
  return recipe.costs.flatMap((cost) => {
    const available = storedCargo.reduce((sum, item) => sum + (item.id === cost.cargoId ? item.quantity : 0), 0);
    if (available >= cost.quantity) return [];
    return [{
      cargoId: cost.cargoId,
      remaining: cost.quantity - available,
      routeIds: routes.filter((route) => route.clearCargoId === cost.cargoId).map((route) => route.id),
    }];
  });
}

export function resolveNextCraftingMaterialGoal(
  recipe: FurnitureRecipeDefinition,
  storedCargo: readonly { id: CargoId; quantity: number }[],
  routes: readonly RouteDefinition[],
): HomeCraftingMaterialGoal | null {
  return resolveCraftingMaterialGoals(recipe, storedCargo, routes)[0] ?? null;
}

export function findCraftingMaterialGoalForRoute(
  goals: readonly HomeCraftingMaterialGoal[],
  routeId: RouteId,
): HomeCraftingMaterialGoal | null {
  return goals.find((goal) => goal.routeIds.includes(routeId)) ?? null;
}
