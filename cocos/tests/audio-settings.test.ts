import { AudioDirector } from '../assets/scripts/audio/AudioDirector';
import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { AUDIO_VOLUME_STEPS, nextAudioVolume, resolveAudioSettings } from '../assets/scripts/core/AudioSettings';
import { migrateSave } from '../assets/scripts/core/profile/SaveMigration';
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

assert(AUDIO_VOLUME_STEPS.join(',') === '1,0.75,0.5,0.25,0', 'the title volume control must use five predictable descending steps');
assert(nextAudioVolume(1) === 0.75 && nextAudioVolume(0.75) === 0.5 && nextAudioVolume(0) === 1, 'volume cycling must descend and wrap without a hidden state');
assert(nextAudioVolume(0.6) === 0.5, 'an imported arbitrary legacy volume must enter the next lower visible step');
assert(JSON.stringify(resolveAudioSettings()) === JSON.stringify({ audioEnabled: true, musicVolume: 1, sfxVolume: 1 }), 'missing settings must resolve to audible defaults');
assert(resolveAudioSettings({ audioEnabled: false, musicVolume: Number.NaN, sfxVolume: Number.POSITIVE_INFINITY }).musicVolume === 1, 'non-finite volume values must fall back instead of leaking NaN into audio gain');

const migrated = migrateSave({
  version: 8,
  profile: { cargoStored: 0, placedFurniture: [] },
  settings: { audioEnabled: false, musicVolume: Number.NaN, sfxVolume: -2 },
});
assert(!migrated.settings.audioEnabled && migrated.settings.musicVolume === 1 && migrated.settings.sfxVolume === 0, 'save migration must normalize mute, non-finite volume and bounds through the same settings rule');

const storage = new MemoryStorage();
storage.setItem(LocalSaveAdapter.key, JSON.stringify({
  version: 8,
  profile: { cargoStored: 0, placedFurniture: [] },
  settings: { audioEnabled: false, musicVolume: 0.6, sfxVolume: 0.2 },
}));
const coordinator = new GameCoordinator(new LocalSaveAdapter(storage));
assert(!coordinator.snapshot().settings.audioEnabled && coordinator.snapshot().settings.musicVolume === 0.6 && coordinator.snapshot().settings.sfxVolume === 0.2, 'the application snapshot must expose the exact loaded audio settings');
coordinator.dispatch({ type: 'settings.audio-enabled', enabled: true });
coordinator.dispatch({ type: 'settings.music-volume', volume: 0.35 });
coordinator.dispatch({ type: 'settings.sfx-volume', volume: -2 });
const changed = coordinator.snapshot().settings;
assert(changed.audioEnabled && changed.musicVolume === 0.35 && changed.sfxVolume === 0, 'public settings commands must update and clamp the single application truth');
changed.musicVolume = 1;
assert(coordinator.snapshot().settings.musicVolume === 0.35, 'settings snapshots must be cloned instead of exposing mutable coordinator state');
coordinator.dispatch({ type: 'settings.music-volume', volume: Number.NaN });
assert(coordinator.snapshot().settings.musicVolume === 0.35, 'an invalid runtime volume command must preserve the current value');
coordinator.dispatch({ type: 'screen.open', screen: 'home' });
coordinator.dispatch({ type: 'home.recipe-track', furnitureId: 'relay-console' });
const saved = JSON.parse(storage.getItem(LocalSaveAdapter.key) ?? '{}') as { settings?: { audioEnabled?: boolean; musicVolume?: number; sfxVolume?: number } };
assert(saved.settings?.audioEnabled === true && saved.settings.musicVolume === 0.35 && saved.settings.sfxVolume === 0, 'later profile persistence must retain player audio settings instead of restoring hard-coded defaults');
const restored = new GameCoordinator(new LocalSaveAdapter(storage));
assert(JSON.stringify(restored.snapshot().settings) === JSON.stringify({ audioEnabled: true, musicVolume: 0.35, sfxVolume: 0 }), 'audio settings must survive a full coordinator rebuild');

let plays = 0;
const source = { clip: {}, volume: 1, play: () => { plays += 1; } };
const audio = new AudioDirector();
audio.attach(source);
audio.setSettings({ audioEnabled: true, musicVolume: 0.25, sfxVolume: 0.5 });
audio.setPage('title');
assert(audio.music.volume === 0.25 && audio.sfx.volume === 0.5 && audio.ui.volume === 0.5 && Number(source.volume) === 0.25 && Number(plays) === 1, 'music and shared UI/SFX buses must apply their configured gain to the actual source');
audio.update(1);
assert(audio.request('ui.confirm') && Number(source.volume) === 0.5 && Number(plays) === 2, 'UI cues must use SFX volume rather than music volume');
audio.setSettings({ audioEnabled: true, musicVolume: 0.25, sfxVolume: 0.5 });
assert(Number(source.volume) === 0.5, 'reapplying an unchanged snapshot each frame must not overwrite the gain of an active SFX cue with music volume');
audio.setSettings({ audioEnabled: true, musicVolume: 0, sfxVolume: 0.5 });
audio.setPage('combat');
assert(audio.music.activeCount === 0, 'zero music volume must suppress music requests without muting SFX');
audio.update(1);
assert(audio.request('combat.player-hit'), 'SFX must remain audible when only music is zero');
audio.setSettings({ audioEnabled: false, musicVolume: 1, sfxVolume: 1 });
assert(source.volume === 0 && !audio.request('combat.player-hit'), 'global mute must silence the actual source and reject all buses');

console.log('Cocos audio settings test passed: normalization, title steps, command persistence, reload and real bus gain share one truth.');
