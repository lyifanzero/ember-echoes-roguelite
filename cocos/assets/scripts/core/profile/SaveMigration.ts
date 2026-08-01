import type { SaveEnvelope } from '../contracts/save-schema';

export const CURRENT_SAVE_VERSION = 2;

export function defaultSave(): SaveEnvelope {
  return {
    version: CURRENT_SAVE_VERSION,
    profile: { cargoStored: 0, placedFurniture: [] },
    settings: { audioEnabled: true, musicVolume: 1, sfxVolume: 1 },
  };
}

export function migrateSave(input: unknown): SaveEnvelope {
  if (!input || typeof input !== 'object') return defaultSave();
  const candidate = input as { profile?: Record<string, unknown>; settings?: Record<string, unknown> };
  const profile = candidate.profile ?? {};
  const settings = candidate.settings ?? {};
  return {
    version: CURRENT_SAVE_VERSION,
    profile: {
      cargoStored: typeof profile.cargoStored === 'number' && Number.isFinite(profile.cargoStored) ? Math.max(0, profile.cargoStored) : 0,
      placedFurniture: Array.isArray(profile.placedFurniture) ? profile.placedFurniture as SaveEnvelope['profile']['placedFurniture'] : [],
      ownedFurniture: Array.isArray(profile.ownedFurniture) ? profile.ownedFurniture as SaveEnvelope['profile']['ownedFurniture'] : undefined,
      cargoInventory: Array.isArray(profile.cargoInventory) ? profile.cargoInventory as SaveEnvelope['profile']['cargoInventory'] : [],
      unlockedPets: Array.isArray(profile.unlockedPets) ? profile.unlockedPets as SaveEnvelope['profile']['unlockedPets'] : undefined,
      unlockedEquipment: Array.isArray(profile.unlockedEquipment) ? profile.unlockedEquipment as SaveEnvelope['profile']['unlockedEquipment'] : undefined,
      achievements: Array.isArray(profile.achievements) ? profile.achievements as SaveEnvelope['profile']['achievements'] : undefined,
      difficultyCompletions: Array.isArray(profile.difficultyCompletions) ? profile.difficultyCompletions as SaveEnvelope['profile']['difficultyCompletions'] : undefined,
      research: profile.research && typeof profile.research === 'object' ? profile.research as SaveEnvelope['profile']['research'] : undefined,
    },
    settings: {
      audioEnabled: typeof settings.audioEnabled === 'boolean' ? settings.audioEnabled : true,
      musicVolume: typeof settings.musicVolume === 'number' ? Math.max(0, Math.min(1, settings.musicVolume)) : 1,
      sfxVolume: typeof settings.sfxVolume === 'number' ? Math.max(0, Math.min(1, settings.sfxVolume)) : 1,
    },
  };
}

export function parseSave(raw: string | null): SaveEnvelope {
  if (!raw) return defaultSave();
  try {
    return migrateSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}
