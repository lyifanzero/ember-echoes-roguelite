import type { FurnitureId, HomeSlotId } from './ids';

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
}
