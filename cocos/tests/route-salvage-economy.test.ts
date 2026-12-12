import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { FURNITURE_RECIPES, LOOT, ROUTES } from '../assets/scripts/content/content-registry';
import { RouteGenerator } from '../assets/scripts/core/run/RouteGenerator';
import { resolveRouteCargoCapacityPreview, resolveRouteSalvage } from '../assets/scripts/core/run/RouteSalvage';
import { CargoHold } from '../assets/scripts/core/run/CargoHold';
import { findCraftingMaterialGoalForRoute, resolveCraftingMaterialGoals } from '../assets/scripts/core/home/HomeCraftingGuidance';
import { deriveSeed } from '../assets/scripts/core/math';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import type { CargoId, EquipmentId, RouteId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function startExpedition(coordinator: GameCoordinator): void {
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
  coordinator.dispatch({ type: 'pet.select', petId: 'cat-scout' });
  const selected = coordinator.snapshot().build.selectedEquipment;
  for (const equipmentId of ['ember-repeater', 'star-ring-blade'] as readonly EquipmentId[]) {
    if (!selected.includes(equipmentId)) coordinator.dispatch({ type: 'loadout.toggle', equipmentId });
  }
  coordinator.dispatch({ type: 'run.start' });
  assert(coordinator.snapshot().screen === 'combat' && coordinator.snapshot().run.stage === 1, 'economy fixture must begin a normal three-stage expedition');
}

function clearCurrentStage(coordinator: GameCoordinator): void {
  coordinator.dispatch({ type: 'run.skip-stage' });
  assert(coordinator.snapshot().screen === 'settlement', 'a cleared economy fixture stage must enter settlement');
}

function continueThroughRoute(coordinator: GameCoordinator): RouteId {
  coordinator.dispatch({ type: 'settlement.continue' });
  const routeId = coordinator.snapshot().run.routeChoices[0];
  assert(routeId, 'continuing an economy fixture must expose a route');
  coordinator.dispatch({ type: 'route.choose', routeId });
  assert(coordinator.snapshot().screen === 'combat', 'choosing the offered economy route must enter combat');
  return routeId;
}

function finishVictory(coordinator: GameCoordinator): void {
  startExpedition(coordinator);
  clearCurrentStage(coordinator);
  continueThroughRoute(coordinator);
  clearCurrentStage(coordinator);
  const bossRoute = continueThroughRoute(coordinator);
  assert(bossRoute === 'boss-core', 'the third economy stage must remain the fixed Boss route');
  clearCurrentStage(coordinator);
  coordinator.dispatch({ type: 'settlement.continue' });
  assert(coordinator.snapshot().screen === 'result' && coordinator.snapshot().run.outcome === 'victory', 'the economy fixture must finish through the normal victory settlement');
}

const lootIds = new Set(LOOT.map((item) => item.id));
const routeSources = new Map<CargoId, RouteId[]>();
for (const route of ROUTES) {
  assert(lootIds.has(route.clearCargoId), `route ${route.id} must point to a real cargo definition`);
  const sources = routeSources.get(route.clearCargoId) ?? [];
  sources.push(route.id);
  routeSources.set(route.clearCargoId, sources);
}

for (const recipe of FURNITURE_RECIPES) {
  for (const cost of recipe.costs) {
    assert(routeSources.has(cost.cargoId), `recipe ${recipe.furnitureId} material ${cost.cargoId} must have at least one deterministic route source`);
  }
}

const cabinetRecipe = FURNITURE_RECIPES.find((recipe) => recipe.furnitureId === 'salvage-cabinet');
assert(cabinetRecipe, 'multi-material route guidance fixture requires the salvage cabinet recipe');
const cabinetGoals = resolveCraftingMaterialGoals(cabinetRecipe, [], ROUTES);
assert(cabinetGoals.map((goal) => `${goal.cargoId}:${goal.remaining}`).join(',') === 'recovered-parts:2,alloy-scrap:1', 'a fresh multi-material recipe must expose all deficits in authored order');
assert(findCraftingMaterialGoalForRoute(cabinetGoals, 'frozen-yard')?.cargoId === 'alloy-scrap', 'a route that advances the second deficit must receive tracked guidance even while the first deficit is still open');
assert(findCraftingMaterialGoalForRoute(cabinetGoals, 'signal-spire') === null, 'an unrelated route must not receive a false recipe-progress marker');

const salvageField = resolveRouteSalvage(ROUTES.find((route) => route.id === 'salvage-field')!);
assert(salvageField.cargoId === 'recovered-parts' && salvageField.quantity === 2, 'the high-density salvage route must pay its explicit two-part clear reward');
const bossSalvage = resolveRouteSalvage(ROUTES.find((route) => route.id === 'boss-core')!);
assert(bossSalvage.cargoId === 'circuit-core' && bossSalvage.quantity === 1, 'Boss victory must guarantee one home crafting core');

{
  const emptyHold = new CargoHold(6, 1);
  const emptyPreview = resolveRouteCargoCapacityPreview(emptyHold.snapshot(), salvageField);
  assert(emptyPreview.fitQuantity === 2 && emptyPreview.blockedQuantity === 0 && emptyPreview.remainingRiskSlots === 6, 'an empty risk hold must honestly preview the complete two-part route reward');

  for (let index = 0; index < 5; index++) assert(emptyHold.add('recovered-parts') !== 'full', 'partial-capacity fixture must fill five one-slot risk units');
  const partialPreview = resolveRouteCargoCapacityPreview(emptyHold.snapshot(), salvageField);
  assert(partialPreview.fitQuantity === 1 && partialPreview.blockedQuantity === 1 && partialPreview.remainingRiskSlots === 1, 'one remaining risk slot must preview only one of a two-part route reward');
  assert(emptyHold.add('alloy-scrap') !== 'full', 'full-capacity fixture must consume the final risk slot');
  const fullPreview = resolveRouteCargoCapacityPreview(emptyHold.snapshot(), salvageField);
  assert(fullPreview.fitQuantity === 0 && fullPreview.blockedQuantity === 2 && fullPreview.remainingRiskSlots === 0, 'a full risk hold must not promise any route material or tracked-recipe progress');

  const narrowHold = new CargoHold(6, 1);
  for (let index = 0; index < 5; index++) assert(narrowHold.add('recovered-parts') !== 'full', 'two-slot fixture must retain exactly one risk slot');
  const reactorSalvage = resolveRouteSalvage(ROUTES.find((route) => route.id === 'leaking-reactor')!);
  const twoSlotPreview = resolveRouteCargoCapacityPreview(narrowHold.snapshot(), reactorSalvage);
  assert(twoSlotPreview.slotsPerItem === 2 && twoSlotPreview.fitQuantity === 0 && twoSlotPreview.blockedQuantity === 1, 'a two-slot relic must be shown as blocked when only one risk slot remains');

  assert(narrowHold.secureCurrentItem(0), 'moving one stacked unit to the secure partition must succeed in the real cargo model');
  const afterProtection = resolveRouteCargoCapacityPreview(narrowHold.snapshot(), salvageField);
  assert(afterProtection.remainingRiskSlots === 2 && afterProtection.fitQuantity === 2, 'secure cargo must stop consuming risk capacity and immediately restore truthful route room');
}

const offeredRoutes = new Set<RouteId>();
for (let seed = 1; seed <= 128; seed++) {
  const routeSeed = deriveSeed(0x454d4245, seed, 'route');
  const choices = new RouteGenerator(routeSeed).choicesForStage(2);
  assert(choices.length === 3, `stage-two seed ${seed} must expose exactly three routes`);
  assert(new Set(choices.map((route) => route.clearCargoId)).size === 3, `stage-two seed ${seed} must not waste a choice on a duplicate deterministic material`);
  for (const choice of choices) offeredRoutes.add(choice.id);
}
const nonBossRoutes = ROUTES.filter((route) => route.id !== 'boss-core');
assert(nonBossRoutes.every((route) => offeredRoutes.has(route.id)), 'the bounded 128-seed audit must prove every non-Boss material route can appear in normal play');

{
  const storage = new MemoryStorage();
  const coordinator = new GameCoordinator(new LocalSaveAdapter(storage));
  startExpedition(coordinator);
  clearCurrentStage(coordinator);
  continueThroughRoute(coordinator);
  clearCurrentStage(coordinator);
  coordinator.dispatch({ type: 'run.extract' });
  const extracted = coordinator.snapshot();
  assert(extracted.run.outcome === 'extracted', 'stage two must still support the recommended early extraction decision');
  assert(extracted.profile.cargoInventory?.some((item) => item.id === 'habitat-textile'), 'early extraction must bank the stage-one textile as visible home progress');
  assert(!extracted.profile.cargoInventory?.some((item) => item.id === 'circuit-core'), 'early extraction must not fabricate the Boss-only crafting core');
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const recipe = coordinator.snapshot().home.workshop.recipes.find((item) => item.furnitureId === 'orbit-yarn');
  assert(recipe && !recipe.craftable, 'one early extraction must show toy progress without making the Boss-gated recipe craftable');
  const storedTextile = extracted.profile.cargoInventory?.find((item) => item.id === 'habitat-textile')?.quantity ?? 0;
  if (storedTextile >= 2) {
    assert(recipe.nextMaterialGoal?.cargoId === 'circuit-core' && recipe.nextMaterialGoal.routeIds.join(',') === 'boss-core', 'enough textile must advance the workshop guidance to the exact Boss-core goal');
  } else {
    assert(recipe.nextMaterialGoal?.cargoId === 'habitat-textile' && recipe.nextMaterialGoal.remaining === 1 && recipe.nextMaterialGoal.routeIds.includes('quiet-crater'), 'partial textile progress must point to an exact textile route source');
  }
}

{
  const storage = new MemoryStorage();
  const save = new LocalSaveAdapter(storage);
  const coordinator = new GameCoordinator(save);
  finishVictory(coordinator);
  finishVictory(coordinator);
  const inventory = coordinator.snapshot().profile.cargoInventory ?? [];
  assert((inventory.find((item) => item.id === 'habitat-textile')?.quantity ?? 0) >= 2, 'two victories must guarantee the two stage-one textiles required by the pet toy');
  assert((inventory.find((item) => item.id === 'circuit-core')?.quantity ?? 0) >= 2, 'two victories must guarantee Boss cores independently of random elite cargo');
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const recipe = coordinator.snapshot().home.workshop.recipes.find((item) => item.furnitureId === 'orbit-yarn');
  assert(recipe?.craftable && recipe.nextMaterialGoal === null, 'the normal two-victory loop must make the orbit-yarn recipe craftable and clear its route guidance without test-only material deposits');
  coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'orbit-yarn' });
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.furniture-crafted' && event.furnitureId === 'orbit-yarn'), 'normal-route materials must craft the toy through the public home transaction');
  const craftedId = coordinator.snapshot().home.furnitureInstances.find((item) => item.furnitureId === 'orbit-yarn')?.instanceId;
  assert(craftedId, 'normal-route crafting must create a concrete toy instance');
  const reloaded = new GameCoordinator(save);
  assert(reloaded.snapshot().home.furnitureInstances.some((item) => item.instanceId === craftedId), 'the normally acquired and crafted toy must survive a complete save reload');
}

console.log('Cocos route salvage economy test passed: explicit route materials, diverse offers, extraction progress, two-victory toy crafting and reload.');
