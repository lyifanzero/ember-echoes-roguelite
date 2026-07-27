import type { EquipmentId, FurnitureId, GameModeId, HomeSlotId, PetId, RouteId, UpgradeId } from './ids';

export interface RunSave {
  mode: GameModeId;
  selectedPet: PetId;
  selectedEquipment: EquipmentId[];
  upgrades: UpgradeId[];
  stage: number;
  route: RouteId;
  cargoCount: number;
}

export interface ProfileSave {
  cargoStored: number;
  placedFurniture: { slotId: HomeSlotId; furnitureId: FurnitureId }[];
}

export interface SettingsSave {
  audioEnabled: boolean;
}

export interface SaveEnvelope {
  version: number;
  profile: ProfileSave;
  settings: SettingsSave;
  activeRun?: RunSave;
}

