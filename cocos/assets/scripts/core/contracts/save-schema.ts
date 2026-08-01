import type { AchievementId, CargoId, DifficultyId, EquipmentId, FurnitureId, HomeSlotId, PetId } from './ids';

export interface ProfileSave {
  cargoStored: number;
  placedFurniture: { slotId: HomeSlotId; furnitureId: FurnitureId }[];
  ownedFurniture?: FurnitureId[];
  cargoInventory?: { id: CargoId; quantity: number }[];
  unlockedPets?: PetId[];
  unlockedEquipment?: EquipmentId[];
  achievements?: AchievementId[];
  difficultyCompletions?: DifficultyId[];
  research?: ResearchSave;
}

export interface ResearchSave {
  runsCompleted: number;
  weaponsSeen: EquipmentId[];
  petsCompleted: PetId[];
  discoveredCargo: CargoId[];
}

export interface SettingsSave {
  audioEnabled: boolean;
  musicVolume?: number;
  sfxVolume?: number;
}

export interface SaveEnvelope {
  version: number;
  profile: ProfileSave;
  settings: SettingsSave;
}
