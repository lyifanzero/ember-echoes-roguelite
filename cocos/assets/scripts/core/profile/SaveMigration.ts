import type { HomeLayoutId } from '../contracts/ids';
import type { HomeSave, SaveEnvelope } from '../contracts/save-schema';
import { PETS } from '../../content/pets';
import { FURNITURE_RECIPES } from '../../content/home-crafting';
import { HOME_ROOM_STYLES } from '../../content/room-styles';
import { resolveAudioSettings } from '../AudioSettings';

export const CURRENT_SAVE_VERSION = 8;

const HOME_LAYOUT_IDS: readonly HomeLayoutId[] = ['habitat-life', 'habitat-gallery'];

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
  const settings = resolveAudioSettings(candidate.settings ?? {});
  return {
    version: CURRENT_SAVE_VERSION,
    profile: {
      cargoStored: typeof profile.cargoStored === 'number' && Number.isFinite(profile.cargoStored) ? Math.max(0, profile.cargoStored) : 0,
      runsStarted: typeof profile.runsStarted === 'number' && Number.isFinite(profile.runsStarted) ? Math.max(0, Math.floor(profile.runsStarted)) : 0,
      placedFurniture: Array.isArray(profile.placedFurniture) ? profile.placedFurniture as SaveEnvelope['profile']['placedFurniture'] : [],
      ownedFurniture: Array.isArray(profile.ownedFurniture) ? profile.ownedFurniture as SaveEnvelope['profile']['ownedFurniture'] : undefined,
      trackedFurnitureRecipeId: FURNITURE_RECIPES.some((recipe) => recipe.furnitureId === profile.trackedFurnitureRecipeId)
        ? profile.trackedFurnitureRecipeId as SaveEnvelope['profile']['trackedFurnitureRecipeId']
        : null,
      cargoInventory: Array.isArray(profile.cargoInventory) ? profile.cargoInventory as SaveEnvelope['profile']['cargoInventory'] : [],
      unlockedPets: Array.isArray(profile.unlockedPets) ? profile.unlockedPets as SaveEnvelope['profile']['unlockedPets'] : undefined,
      homeResidentPetId: PETS.some((pet) => pet.id === profile.homeResidentPetId) ? profile.homeResidentPetId as SaveEnvelope['profile']['homeResidentPetId'] : undefined,
      unlockedEquipment: Array.isArray(profile.unlockedEquipment) ? profile.unlockedEquipment as SaveEnvelope['profile']['unlockedEquipment'] : undefined,
      achievements: Array.isArray(profile.achievements) ? profile.achievements as SaveEnvelope['profile']['achievements'] : undefined,
      difficultyCompletions: Array.isArray(profile.difficultyCompletions) ? profile.difficultyCompletions as SaveEnvelope['profile']['difficultyCompletions'] : undefined,
      research: profile.research && typeof profile.research === 'object' ? profile.research as SaveEnvelope['profile']['research'] : undefined,
      home: migrateHome(profile.home),
    },
    settings,
  };
}

function migrateHome(input: unknown): HomeSave | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const home = input as Record<string, unknown>;
  const rooms = Array.isArray(home.rooms)
    ? home.rooms.filter((room): room is Record<string, unknown> => Boolean(room) && typeof room === 'object').map((room) => ({
      roomId: room.roomId as HomeSave['rooms'][number]['roomId'],
      placements: Array.isArray(room.placements)
        ? room.placements.filter((placement): placement is HomeSave['rooms'][number]['placements'][number] => Boolean(placement) && typeof placement === 'object')
        : [],
    }))
    : [];
  const layoutSlots = Array.isArray(home.layoutSlots)
    ? home.layoutSlots
      .filter((slot): slot is Record<string, unknown> => Boolean(slot) && typeof slot === 'object' && HOME_LAYOUT_IDS.includes(slot.layoutId as HomeLayoutId))
      .map((slot) => ({
        layoutId: slot.layoutId as HomeLayoutId,
        roomId: slot.roomId as HomeSave['rooms'][number]['roomId'],
        placements: Array.isArray(slot.placements)
          ? slot.placements.filter((placement): placement is HomeSave['rooms'][number]['placements'][number] => Boolean(placement) && typeof placement === 'object')
          : [],
      }))
    : undefined;
  return {
    furnitureInstances: Array.isArray(home.furnitureInstances)
      ? home.furnitureInstances.filter((item): item is HomeSave['furnitureInstances'][number] => Boolean(item) && typeof item === 'object')
      : [],
    rooms,
    activeLayoutId: HOME_LAYOUT_IDS.includes(home.activeLayoutId as HomeLayoutId) ? home.activeLayoutId as HomeLayoutId : undefined,
    activeRoomStyleId: HOME_ROOM_STYLES.some((style) => style.id === home.activeRoomStyleId)
      ? home.activeRoomStyleId as HomeSave['activeRoomStyleId']
      : undefined,
    layoutSlots,
    trophyRecords: Array.isArray(home.trophyRecords)
      ? home.trophyRecords.filter((item): item is HomeSave['trophyRecords'][number] => Boolean(item) && typeof item === 'object')
      : [],
    trophyDisplays: Array.isArray(home.trophyDisplays)
      ? home.trophyDisplays.filter((item): item is HomeSave['trophyDisplays'][number] => Boolean(item) && typeof item === 'object')
      : [],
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
