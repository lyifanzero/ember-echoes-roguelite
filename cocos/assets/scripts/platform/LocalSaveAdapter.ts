import { CURRENT_SAVE_VERSION, defaultSave, parseSave } from '../core/profile/SaveMigration';
import type { ProfileSave, SaveEnvelope, SettingsSave } from '../core/contracts/save-schema';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class LocalSaveAdapter {
  public static readonly key = 'ember-echoes-save';
  private readonly storage: KeyValueStorage | null;

  public constructor(storage?: KeyValueStorage | null) {
    this.storage = storage ?? LocalSaveAdapter.detectStorage();
  }

  public load(): SaveEnvelope {
    if (!this.storage) return defaultSave();
    return parseSave(this.storage.getItem(LocalSaveAdapter.key));
  }

  public save(profile: ProfileSave, settings: SettingsSave): boolean {
    if (!this.storage) return false;
    try {
      const envelope: SaveEnvelope = { version: CURRENT_SAVE_VERSION, profile, settings };
      this.storage.setItem(LocalSaveAdapter.key, JSON.stringify(envelope));
      return true;
    } catch {
      return false;
    }
  }

  private static detectStorage(): KeyValueStorage | null {
    const candidate = (globalThis as { localStorage?: KeyValueStorage }).localStorage;
    return candidate ?? null;
  }
}
