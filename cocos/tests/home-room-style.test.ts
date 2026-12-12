import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { HOME_ROOM_STYLES, HOME_TROPHIES } from '../assets/scripts/content/content-registry';
import type { HomeRoomStyleId, TrophyId } from '../assets/scripts/core/contracts/ids';
import { buildHomeRoomStyleOptions, resolveHomeRoomStyleId } from '../assets/scripts/core/home/HomeRoomStyle';
import { migrateSave } from '../assets/scripts/core/profile/SaveMigration';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import { buildHomeRoomStyleCards } from '../assets/scripts/presentation/home/HomeScreenState';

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

function trophyRecord(id: TrophyId): { id: TrophyId; sourceType: 'achievement' | 'boss'; sourceId: string; unlockedAt: number; visualVariant: string } {
  return {
    id,
    sourceType: id === 'warden-core' ? 'boss' : 'achievement',
    sourceId: id,
    unlockedAt: 100,
    visualVariant: id,
  };
}

function savedCoordinator(trophies: readonly TrophyId[], styleId?: string): { coordinator: GameCoordinator; storage: MemoryStorage } {
  const storage = new MemoryStorage();
  storage.setItem(LocalSaveAdapter.key, JSON.stringify({
    version: 7,
    profile: {
      cargoStored: 0,
      placedFurniture: [],
      home: {
        furnitureInstances: [],
        rooms: [],
        activeRoomStyleId: styleId,
        trophyRecords: trophies.map(trophyRecord),
        trophyDisplays: [],
      },
    },
    settings: { audioEnabled: true, musicVolume: 1, sfxVolume: 1 },
  }));
  return { coordinator: new GameCoordinator(new LocalSaveAdapter(storage)), storage };
}

{
  assert(HOME_ROOM_STYLES.length === 4, 'the H2 room shell slice must ship one default and three milestone styles');
  assert(new Set(HOME_ROOM_STYLES.map((style) => style.id)).size === HOME_ROOM_STYLES.length, 'room style ids must remain unique');
  assert(new Set(HOME_ROOM_STYLES.map((style) => style.visual.motif)).size === HOME_ROOM_STYLES.length, 'each room style must have a distinct structural motif rather than a color-only swap');
  assert(new Set(HOME_ROOM_STYLES.map((style) => style.visual.shell.join(','))).size === HOME_ROOM_STYLES.length, 'each room style must have a distinct shell palette');
  const trophyUnlocks = HOME_ROOM_STYLES.flatMap((style) => style.unlock.kind === 'trophy' ? [style.unlock.trophyId] : []);
  assert(trophyUnlocks.length === 3 && trophyUnlocks.every((id) => HOME_TROPHIES.some((trophy) => trophy.id === id)), 'every milestone room style must reference a real home trophy');
  assert(HOME_ROOM_STYLES.filter((style) => style.unlock.kind === 'default').length === 1, 'room styles require exactly one stable fallback');
}

{
  const migrated = migrateSave({ version: 7, profile: { cargoStored: 0, placedFurniture: [] }, settings: { audioEnabled: true } });
  assert(migrated.version === 8, 'a v7 save must migrate into the v8 room-style envelope');
  const { coordinator } = savedCoordinator([], 'warden-ember');
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const snapshot = coordinator.snapshot().home;
  assert(snapshot.activeRoomStyleId === 'tailwake-standard', 'a saved but unearned room style must fall back to the default shell');
  assert(snapshot.roomStyles.filter((style) => style.unlocked).map((style) => style.id).join(',') === 'tailwake-standard', 'a new profile must expose only the default room style as unlocked');
  const lockedCards = buildHomeRoomStyleCards(snapshot.roomStyles, snapshot.activeRoomStyleId);
  assert(lockedCards.filter((card) => card.state === 'locked').length === 3 && lockedCards.filter((card) => card.state === 'locked').every((card) => !card.enabled && card.detail.length > 0), 'the style book must expose all three factual unlock hints without making locked cards clickable');
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.room-style-select', styleId: 'warden-ember' });
  assert(coordinator.snapshot().home.activeRoomStyleId === 'tailwake-standard', 'the public command must reject a locked style');
  assert(!coordinator.consumeEvents().some((event) => event.type === 'home.room-style-selected'), 'a rejected style selection must not emit a fake event');
}

{
  const trophyIds: TrophyId[] = ['return-beacon', 'companion-medal', 'warden-core'];
  const records = trophyIds.map(trophyRecord);
  const options = buildHomeRoomStyleOptions(HOME_ROOM_STYLES, records);
  assert(options.every((style) => style.unlocked), 'earning all three home trophies must unlock all room styles');
  const cards = buildHomeRoomStyleCards(options, 'return-signal');
  assert(cards.find((card) => card.id === 'return-signal')?.state === 'selected' && !cards.find((card) => card.id === 'return-signal')?.enabled, 'the style book must mark the current shell as selected and non-actionable');
  assert(cards.filter((card) => card.state === 'available').length === 3 && cards.filter((card) => card.state === 'available').every((card) => card.enabled && card.detail === '点击启用'), 'every other earned shell must be directly selectable instead of requiring cyclic navigation');
  assert(resolveHomeRoomStyleId('companion-constellation', HOME_ROOM_STYLES, records) === 'companion-constellation', 'an earned requested style must survive domain validation');

  const { coordinator, storage } = savedCoordinator(trophyIds, 'return-signal');
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.edit-begin' });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.room-style-select', styleId: 'companion-constellation' });
  assert(coordinator.snapshot().home.activeRoomStyleId === 'return-signal', 'room shell selection must not mutate the live background during a layout edit transaction');
  assert(!coordinator.consumeEvents().some((event) => event.type === 'home.room-style-selected'), 'an edit-time style request must not emit a fake selection event');
  coordinator.dispatch({ type: 'home.edit-cancel' });
  coordinator.consumeEvents();
  coordinator.dispatch({ type: 'home.room-style-select', styleId: 'companion-constellation' });
  const snapshot = coordinator.snapshot().home;
  assert(snapshot.activeRoomStyleId === 'companion-constellation', 'the public home command must select an earned room style');
  assert(snapshot.atmosphere.tier === 'bare', 'room style selection must not fabricate furniture atmosphere or progression stats');
  assert(coordinator.consumeEvents().some((event) => event.type === 'home.room-style-selected' && event.styleId === 'companion-constellation'), 'an accepted selection must emit one factual event');
  const persisted = JSON.parse(storage.getItem(LocalSaveAdapter.key) ?? '{}') as { version?: number; profile?: { home?: { activeRoomStyleId?: HomeRoomStyleId } } };
  assert(persisted.version === 8 && persisted.profile?.home?.activeRoomStyleId === 'companion-constellation', 'selection must persist immediately through the v8 envelope');
  const reloaded = new GameCoordinator(new LocalSaveAdapter(storage));
  assert(reloaded.snapshot().home.activeRoomStyleId === 'companion-constellation', 'the selected room style must survive a complete coordinator reload');
  reloaded.dispatch({ type: 'screen.open', screen: 'home' });
  reloaded.consumeEvents();
  reloaded.dispatch({ type: 'home.room-style-select', styleId: 'companion-constellation' });
  assert(!reloaded.consumeEvents().some((event) => event.type === 'home.room-style-selected'), 'selecting the current style again must remain idempotent');
}

console.log('Cocos H2 room-style test passed: four distinct shells, trophy-gated unlocks, v8 migration, public selection and reload are factual.');
