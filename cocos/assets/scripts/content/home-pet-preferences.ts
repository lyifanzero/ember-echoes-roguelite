import type { FurnitureId, PetId } from '../core/contracts/ids';

export interface HomePetFurniturePreferenceDefinition {
  petId: PetId;
  furnitureWeights: readonly { furnitureId: FurnitureId; weight: number }[];
}

export const HOME_PET_FURNITURE_PREFERENCES: readonly HomePetFurniturePreferenceDefinition[] = Object.freeze([
  Object.freeze({
    petId: 'cat-scout',
    furnitureWeights: Object.freeze([
      Object.freeze({ furnitureId: 'archive-frame', weight: 7 }),
      Object.freeze({ furnitureId: 'star-map-table', weight: 5 }),
      Object.freeze({ furnitureId: 'signal-lantern', weight: 3 }),
    ]),
  }),
  Object.freeze({
    petId: 'dog-warden',
    furnitureWeights: Object.freeze([
      Object.freeze({ furnitureId: 'crew-bench', weight: 7 }),
      Object.freeze({ furnitureId: 'relay-console', weight: 5 }),
      Object.freeze({ furnitureId: 'memorial-lamp', weight: 3 }),
    ]),
  }),
  Object.freeze({
    petId: 'rabbit-scavenger',
    furnitureWeights: Object.freeze([
      Object.freeze({ furnitureId: 'orbit-yarn', weight: 8 }),
      Object.freeze({ furnitureId: 'salvage-cabinet', weight: 5 }),
      Object.freeze({ furnitureId: 'reactor-vase', weight: 3 }),
    ]),
  }),
]);

export function findHomePetFurniturePreference(petId: PetId): HomePetFurniturePreferenceDefinition | null {
  return HOME_PET_FURNITURE_PREFERENCES.find((preference) => preference.petId === petId) ?? null;
}

export function homePetFurniturePreferenceWeight(petId: PetId, furnitureId: FurnitureId): number {
  return findHomePetFurniturePreference(petId)?.furnitureWeights.find((item) => item.furnitureId === furnitureId)?.weight ?? 1;
}
