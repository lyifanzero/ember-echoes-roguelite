import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import { parseSave } from '../assets/scripts/core/profile/SaveMigration';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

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

const migrated = parseSave(JSON.stringify({
  version: 5,
  profile: {
    cargoStored: 0,
    placedFurniture: [],
    ownedFurniture: ['crew-bench', 'star-map-table'],
    home: {
      furnitureInstances: [
        { instanceId: 'crew-bench-1', furnitureId: 'crew-bench', assignedRoomId: 'tailwake-habitat' },
        { instanceId: 'star-map-table-2', furnitureId: 'star-map-table', assignedRoomId: null },
      ],
      rooms: [{
        roomId: 'tailwake-habitat',
        placements: [{
          instanceId: 'crew-bench-1', furnitureId: 'crew-bench', roomId: 'tailwake-habitat', layer: 'floor',
          x: 1, y: 1, rotation: 0, anchorId: null, displayItemId: null,
        }],
      }],
      trophyRecords: [],
      trophyDisplays: [],
    },
  },
  settings: { audioEnabled: true },
}));
assert(migrated.version === 8, 'a legacy v5 home save must migrate through the v6 layout-slot and v7 recipe-tracking shapes into the current v8 envelope');
const legacyProfile = new ProfileState(migrated.profile);
const legacyHome = legacyProfile.snapshot().home;
assert(legacyHome.activeLayoutId === 'habitat-life' && legacyHome.layoutSlots.length === 2, 'legacy rooms must become the active life slot plus one gallery slot');
assert(legacyHome.layoutSlots.find((slot) => slot.layoutId === 'habitat-life')?.placements[0]?.instanceId === 'crew-bench-1', 'v5 committed placement identity and coordinates must survive in the life slot');
assert(legacyHome.layoutSlots.find((slot) => slot.layoutId === 'habitat-gallery')?.placements.length === 2, 'the missing second legacy slot must receive a valid starter-furniture gallery preset');

const profile = new ProfileState();
assert(profile.unlockFurniture('memorial-lamp'), 'layout test requires one display furniture instance');
const coordinator = new HomeCoordinator(profile, profile.homeResidentPetId);
assert(coordinator.snapshot().layoutSlots.length === 2 && coordinator.snapshot().activeLayoutId === 'habitat-life', 'fresh H2 home must expose two named layout slots with life active');
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).persist, 'switching to the alternate layout must request immediate persistence');
assert(coordinator.snapshot().draftPlacements.length === 2 && coordinator.consumeEvents().some((event) => event.type === 'home.layout-switched' && event.layoutId === 'habitat-gallery'), 'switching layouts must activate the gallery placements and emit one exact fact');
assert(!coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed && coordinator.consumeEvents().length === 0, 'switching to the already active slot must be an event-free no-op');

coordinator.dispatch({ type: 'home.edit-begin' });
assert(!coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-life' }).changed, 'layout switching must be rejected while an edit transaction is open');
coordinator.dispatch({ type: 'home.edit-cancel' });
coordinator.consumeEvents();
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-life' }).changed, 'cancel must restore the ability to switch layout slots');

const inventory = profile.homeInventory.snapshot();
const bench = inventory.find((item) => item.furnitureId === 'crew-bench');
const starMap = inventory.find((item) => item.furnitureId === 'star-map-table');
const lamp = inventory.find((item) => item.furnitureId === 'memorial-lamp');
assert(bench && starMap && lamp, 'life layout test requires the three exact owned instances');
coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: bench.instanceId, x: 1, y: 1, layer: 'floor', anchorId: null });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: starMap.instanceId, x: 6, y: 1, layer: 'floor', anchorId: null });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: lamp.instanceId, x: 10, y: 4, layer: 'floor', anchorId: null });
assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'life-slot furniture changes must commit atomically');
profile.unlockTrophy({ id: 'layout-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 42, visualVariant: 'warm-core' });
coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'layout-core', furnitureInstanceId: lamp.instanceId, slotIndex: 0 });
assert(coordinator.snapshot().trophyDisplays.some((display) => display.trophyId === 'layout-core'), 'the active life layout must accept a trophy on its display furniture');

coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' });
assert(coordinator.snapshot().draftPlacements.length === 2 && profile.homeInventory.snapshot().find((item) => item.instanceId === lamp.instanceId)?.assignedRoomId === null, 'inactive-only furniture must return to runtime inventory when the gallery slot activates');
assert(coordinator.snapshot().trophyDisplays.some((display) => display.trophyId === 'layout-core'), 'layout switching must preserve trophy-to-furniture references instead of treating the switch as manual withdrawal');
coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-move', instanceId: bench.instanceId, x: 7, y: 1, anchorId: null });
coordinator.dispatch({ type: 'home.edit-commit' });
coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-life' });
assert(coordinator.snapshot().draftPlacements.find((placement) => placement.instanceId === bench.instanceId)?.x === 1, 'returning to life must restore that slot own bench coordinate');
assert(profile.homeInventory.snapshot().find((item) => item.instanceId === lamp.instanceId)?.assignedRoomId === 'tailwake-habitat', 'returning to life must reassign its inactive-only lamp instance');
assert(coordinator.snapshot().trophyDisplays.some((display) => display.trophyId === 'layout-core'), 'the preserved trophy reference must become visible again with its furniture');
coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' });
assert(coordinator.snapshot().draftPlacements.find((placement) => placement.instanceId === bench.instanceId)?.x === 7, 'gallery edits must remain independent from life-slot coordinates');

const reloadedProfile = new ProfileState(profile.toSave());
const reloaded = new HomeCoordinator(reloadedProfile, reloadedProfile.homeResidentPetId);
assert(reloaded.snapshot().activeLayoutId === 'habitat-gallery' && reloaded.snapshot().draftPlacements.find((placement) => placement.instanceId === bench.instanceId)?.x === 7, 'v8 reload must restore the active slot and its latest committed placements');
reloaded.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-life' });
assert(reloaded.snapshot().draftPlacements.find((placement) => placement.instanceId === bench.instanceId)?.x === 1 && reloaded.snapshot().trophyDisplays.some((display) => display.trophyId === 'layout-core'), 'v8 reload must retain the inactive life slot and trophy reference');

const storage = new MemoryStorage();
const app = new GameCoordinator(new LocalSaveAdapter(storage));
app.dispatch({ type: 'screen.open', screen: 'home' });
app.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' });
const persisted = JSON.parse(storage.getItem(LocalSaveAdapter.key) ?? '{}');
assert(persisted.version === 8 && persisted.profile?.home?.activeLayoutId === 'habitat-gallery' && persisted.profile?.home?.layoutSlots?.length === 2, 'the public app command must immediately persist the v8 profile and both layout slots');

console.log('Cocos H2 layout-slot test passed: v5 migration, two presets, transactional switching, independent edits, trophy preservation and v8 reload.');
