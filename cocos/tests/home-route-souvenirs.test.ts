import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { HOME_TROPHIES, PETS, ROUTES, findHomeTrophiesForRoute, findHomeTrophyReaction } from '../assets/scripts/content/content-registry';
import { resolveHomeTrophyVisual } from '../assets/scripts/core/home/HomeTrophyVisual';
import { orderHomeTrophyRecords } from '../assets/scripts/core/home/HomeTrophyCatalog';
import { RunSession } from '../assets/scripts/core/RunSession';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import type { EquipmentId, RouteId } from '../assets/scripts/core/contracts/ids';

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
  assert(coordinator.snapshot().screen === 'combat', 'route-souvenir fixture must start a normal expedition through public setup commands');
  coordinator.consumeEvents();
}

const ordinaryRoutes = ROUTES.filter((route): route is typeof route & { id: Exclude<RouteId, 'boss-core'> } => route.id !== 'boss-core');
const routeTrophies = HOME_TROPHIES.filter((trophy) => trophy.unlock.kind === 'route-return');
assert(routeTrophies.length === ordinaryRoutes.length && routeTrophies.length === 11, 'each of the eleven ordinary routes must own exactly one collectible definition');
assert(new Set(routeTrophies.map((trophy) => trophy.id)).size === routeTrophies.length, 'route souvenir ids must remain unique');
assert(new Set(routeTrophies.map((trophy) => trophy.visualVariant)).size === routeTrophies.length, 'route souvenirs must not collapse to one generic visual variant');
const priorityFixture = [routeTrophies[0], HOME_TROPHIES.find((trophy) => trophy.id === 'warden-core'), routeTrophies[1]]
  .filter((trophy): trophy is NonNullable<typeof trophy> => Boolean(trophy))
  .map((trophy, index) => ({ id: trophy.id, sourceType: trophy.sourceType, sourceId: trophy.sourceId, unlockedAt: index, visualVariant: trophy.visualVariant }));
assert(orderHomeTrophyRecords(priorityFixture, HOME_TROPHIES)[0]?.id === 'warden-core', 'Boss and milestone collectibles must remain ahead of route souvenirs in result and arrival guidance');

for (const route of ordinaryRoutes) {
  const trophies = findHomeTrophiesForRoute(route.id);
  assert(trophies.length === 1, `${route.id} must resolve to exactly one route-return collectible`);
  const trophy = trophies[0];
  assert(trophy.sourceType === 'expedition' && trophy.sourceId === route.id, `${route.id} collectible must retain its actual expedition route source`);
  assert(trophy.unlockHint.includes(route.name) && trophy.unlockHint.includes('成功返航'), `${route.id} lock hint must state both the route and return requirement`);
  const visual = resolveHomeTrophyVisual({ sourceType: trophy.sourceType, visualVariant: trophy.visualVariant });
  assert(visual.shape === 'signal' && visual.signalGlyph === route.sceneTheme, `${route.id} collectible must resolve its own room-visible route glyph`);
  const reactions = PETS.slice(0, 3).map((pet) => findHomeTrophyReaction(pet.id, trophy.id));
  assert(new Set(reactions).size === 3 && reactions.every((line) => !line.includes('这件纪念品记着')), `${route.id} collectible must have three authored identity memories instead of the generic fallback`);
}

{
  const storage = new MemoryStorage();
  const save = new LocalSaveAdapter(storage);
  const earnedAt = 864_200_000;
  const coordinator = new GameCoordinator(save, undefined, { now: () => earnedAt });
  startExpedition(coordinator);
  coordinator.dispatch({ type: 'run.skip-stage' });
  assert(coordinator.snapshot().run.records[0]?.routeId === 'quiet-crater', 'the first cleared stage record must freeze its actual route identity');
  coordinator.dispatch({ type: 'settlement.continue' });
  const secondRouteId = coordinator.snapshot().run.routeChoices.find((routeId) => routeId !== 'quiet-crater') ?? coordinator.snapshot().run.routeChoices[0];
  assert(secondRouteId, 'route-souvenir fixture must expose a legal second-stage route');
  coordinator.dispatch({ type: 'route.choose', routeId: secondRouteId });
  coordinator.dispatch({ type: 'run.skip-stage' });
  assert(coordinator.snapshot().run.records[1]?.routeId === secondRouteId, 'the second cleared stage record must retain the chosen route rather than the later Boss route');
  coordinator.dispatch({ type: 'run.extract' });
  const extracted = coordinator.snapshot();
  const events = coordinator.consumeEvents();
  const expectedRoutes = new Set<RouteId>(['quiet-crater', secondRouteId]);
  for (const routeId of expectedRoutes) {
    const trophy = findHomeTrophiesForRoute(routeId)[0];
    assert(trophy && extracted.home.trophyRecords.some((record) => record.id === trophy.id && record.sourceId === routeId && record.unlockedAt === earnedAt), `${routeId} must unlock its dated souvenir on successful extraction`);
    assert(events.filter((event) => event.type === 'home.trophy-unlocked' && event.trophyId === trophy.id).length === 1, `${routeId} must emit one factual unlock event`);
  }
  assert(!extracted.home.trophyRecords.some((record) => record.id === 'route-boss-core'), 'the dedicated Boss collectible must not be replaced by a generic route souvenir');
  coordinator.dispatch({ type: 'run.extract' });
  assert(coordinator.consumeEvents().length === 0, 'repeating extraction from the result page must not duplicate route souvenirs or events');
  const restored = new GameCoordinator(save);
  assert([...expectedRoutes].every((routeId) => restored.snapshot().home.trophyRecords.some((record) => record.sourceType === 'expedition' && record.sourceId === routeId)), 'all returned-route souvenirs must survive a full coordinator reload');
}

{
  const failed = new RunSession();
  failed.selectPet('cat-scout');
  failed.toggleEquipment('ember-repeater');
  failed.toggleEquipment('star-ring-blade');
  assert(failed.startRun(0x77110022), 'failed route fixture must start through the public run contract');
  failed.finishCombat({ elapsed: 12, kills: 1, shotsFired: 3, hits: 1, damageDealt: 10, damageTaken: 128 }, false);
  assert(failed.records[0]?.outcome === 'defeat' && failed.records[0].routeId === 'quiet-crater', 'a failed run must retain route evidence without claiming a clear');
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), failed, { now: () => 123 });
  assert(!coordinator.snapshot().home.trophyRecords.some((record) => record.sourceType === 'expedition'), 'a defeated route record must not unlock a return souvenir without a successful return transaction');
}

console.log('Cocos H2 route souvenir test passed: eleven route identities, return-only unlocks, authored pet memories, distinct glyphs, deduplication and reload are factual.');
