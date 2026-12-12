import type { PetId } from '../contracts/ids';

/**
 * Cycles only through residents that are currently present in the room.
 * Unlocked pets outside the three-agent home roster must not silently replace
 * a visible resident when the player presses the life-panel focus button.
 */
export function resolveNextHomeResidentPetId(
  residentPetIds: readonly PetId[],
  focusedPetId: PetId,
): PetId | null {
  const uniqueResidents = residentPetIds.filter((petId, index) => residentPetIds.indexOf(petId) === index);
  if (uniqueResidents.length <= 1) return null;
  const focusedIndex = uniqueResidents.indexOf(focusedPetId);
  if (focusedIndex < 0) return uniqueResidents[0];
  return uniqueResidents[(focusedIndex + 1) % uniqueResidents.length];
}
