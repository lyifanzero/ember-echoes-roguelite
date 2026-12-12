import type { AchievementId, CargoId, DifficultyId, EquipmentId, FurnitureId, FurnitureInstanceId, HomeLayoutId, HomeRoomStyleId, HomeSlotId, PetId, RoomId, TrophyId, WallAnchorId } from './ids';

export interface HomePlacementSave {
  instanceId: FurnitureInstanceId;
  furnitureId: FurnitureId;
  roomId: RoomId;
  layer: 'floor' | 'wall';
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  anchorId: WallAnchorId | null;
  displayItemId: TrophyId | null;
}

export interface HomeSave {
  furnitureInstances: { instanceId: FurnitureInstanceId; furnitureId: FurnitureId; assignedRoomId: RoomId | null }[];
  rooms: { roomId: RoomId; placements: HomePlacementSave[] }[];
  activeLayoutId?: HomeLayoutId;
  activeRoomStyleId?: HomeRoomStyleId;
  layoutSlots?: { layoutId: HomeLayoutId; roomId: RoomId; placements: HomePlacementSave[] }[];
  trophyRecords: { id: TrophyId; sourceType: 'boss' | 'achievement' | 'expedition' | 'research'; sourceId: string; unlockedAt: number; visualVariant: string }[];
  trophyDisplays: { furnitureInstanceId: FurnitureInstanceId; slotIndex: number; trophyId: TrophyId }[];
}

export interface ProfileSave {
  cargoStored: number;
  runsStarted?: number;
  placedFurniture: { slotId: HomeSlotId; furnitureId: FurnitureId }[];
  ownedFurniture?: FurnitureId[];
  trackedFurnitureRecipeId?: FurnitureId | null;
  cargoInventory?: { id: CargoId; quantity: number }[];
  unlockedPets?: PetId[];
  homeResidentPetId?: PetId;
  unlockedEquipment?: EquipmentId[];
  achievements?: AchievementId[];
  difficultyCompletions?: DifficultyId[];
  research?: ResearchSave;
  home?: HomeSave;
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
