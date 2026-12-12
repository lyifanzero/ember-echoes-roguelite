import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';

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

function savedCoordinator(profile: Record<string, unknown>): { coordinator: GameCoordinator; storage: MemoryStorage } {
  const storage = new MemoryStorage();
  storage.setItem(LocalSaveAdapter.key, JSON.stringify({
    version: 6,
    profile: { cargoStored: 0, placedFurniture: [], ...profile },
    settings: { audioEnabled: true, musicVolume: 1, sfxVolume: 1 },
  }));
  return { coordinator: new GameCoordinator(new LocalSaveAdapter(storage)), storage };
}

{
  const { coordinator, storage } = savedCoordinator({});
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  coordinator.dispatch({ type: 'home.recipe-track', furnitureId: 'orbit-yarn' });
  let snapshot = coordinator.snapshot();
  assert(snapshot.profile.trackedFurnitureRecipeId === 'orbit-yarn' && snapshot.home.workshop.trackedFurnitureId === 'orbit-yarn', 'the public home command must expose one shared tracked recipe in profile and home snapshots');
  assert(snapshot.trackedRecipeProgress?.furnitureId === 'orbit-yarn' && snapshot.trackedRecipeProgress.nextMaterialGoal?.cargoId === 'habitat-textile' && snapshot.trackedRecipeProgress.nextMaterialGoal.remaining === 2, 'an empty profile must derive the first exact toy material deficit');
  assert(snapshot.trackedRecipeProgress.materialGoals.map((goal) => `${goal.cargoId}:${goal.remaining}`).join(',') === 'habitat-textile:2,circuit-core:1', 'tracking must expose every simultaneous material deficit in recipe order instead of hiding later useful rewards');
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.recipe-tracked' && event.furnitureId === 'orbit-yarn'), 'accepted tracking must emit one factual event');
  const persisted = JSON.parse(storage.getItem(LocalSaveAdapter.key) ?? '{}') as { version?: number; profile?: { trackedFurnitureRecipeId?: string | null } };
  assert(persisted.version === 8 && persisted.profile?.trackedFurnitureRecipeId === 'orbit-yarn', 'tracking must remain intact when the profile persists through the v8 envelope');

  const reloaded = new GameCoordinator(new LocalSaveAdapter(storage));
  assert(reloaded.snapshot().profile.trackedFurnitureRecipeId === 'orbit-yarn', 'the tracked recipe must survive a complete coordinator reload');
  reloaded.dispatch({ type: 'screen.open', screen: 'home' });
  reloaded.dispatch({ type: 'home.recipe-track', furnitureId: null });
  snapshot = reloaded.snapshot();
  assert(snapshot.profile.trackedFurnitureRecipeId === null && snapshot.trackedRecipeProgress === null, 'explicit untracking must clear both permanent and derived state');
}

{
  const { coordinator } = savedCoordinator({ trackedFurnitureRecipeId: 'memorial-lamp' });
  assert(coordinator.snapshot().profile.trackedFurnitureRecipeId === null, 'migration must discard a furniture id that has no workshop recipe');
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.recipe-track', furnitureId: 'memorial-lamp' });
  assert(coordinator.snapshot().profile.trackedFurnitureRecipeId === null && !coordinator.consumeEvents().some((event) => event.type === 'home.recipe-tracked'), 'the public command must reject non-recipe furniture without a fake event');
}

{
  const { coordinator, storage } = savedCoordinator({
    cargoStored: 4,
    trackedFurnitureRecipeId: 'orbit-yarn',
    cargoInventory: [{ id: 'habitat-textile', quantity: 2 }, { id: 'circuit-core', quantity: 1 }],
  });
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  assert(coordinator.snapshot().trackedRecipeProgress?.nextMaterialGoal === null, 'a tracked recipe with all stored materials must report that its goal is complete');
  coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'orbit-yarn' });
  const events = coordinator.consumeEvents();
  assert(events.some((event) => event.type === 'home.furniture-crafted' && event.furnitureId === 'orbit-yarn'), 'tracked crafting must still emit the normal furniture fact');
  assert(events.some((event) => event.type === 'home.recipe-tracked' && event.furnitureId === null), 'successful tracked crafting must emit its automatic tracking cleanup');
  assert(coordinator.snapshot().profile.trackedFurnitureRecipeId === null, 'successful crafting must clear the durable target atomically');
  const reloaded = new GameCoordinator(new LocalSaveAdapter(storage));
  assert(reloaded.snapshot().profile.trackedFurnitureRecipeId === null && reloaded.snapshot().home.furnitureInstances.some((item) => item.furnitureId === 'orbit-yarn'), 'crafted furniture and cleared tracking must survive reload together');
}

{
  const { coordinator } = savedCoordinator({
    cargoStored: 1,
    trackedFurnitureRecipeId: 'orbit-yarn',
    cargoInventory: [{ id: 'habitat-textile', quantity: 1 }],
  });
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
  coordinator.dispatch({ type: 'pet.select', petId: 'cat-scout' });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'star-ring-blade' });
  coordinator.dispatch({ type: 'run.start' });
  coordinator.dispatch({ type: 'run.skip-stage' });
  coordinator.dispatch({ type: 'settlement.continue' });
  const stageTwo = coordinator.snapshot();
  assert(stageTwo.screen === 'route' && stageTwo.trackedRecipeProgress?.nextMaterialGoal?.cargoId === 'circuit-core', 'stored plus carried stage-one textile must dynamically advance the tracked goal to the Boss core');
  assert(stageTwo.trackedRecipeProgress.nextMaterialGoal.routeIds.join(',') === 'boss-core', 'the advanced target must name only the fixed Boss source rather than a handwritten route guess');
  assert(stageTwo.trackedRecipeProgress.materialGoals.length === 1 && stageTwo.trackedRecipeProgress.materialGoals[0]?.cargoId === 'circuit-core', 'all-material tracking must remove a satisfied textile goal while preserving the remaining core goal');
}

console.log('Cocos home recipe tracking test passed: v7 tracking survives v8, public tracking, dynamic carried progress, automatic craft cleanup and reload are factual.');
