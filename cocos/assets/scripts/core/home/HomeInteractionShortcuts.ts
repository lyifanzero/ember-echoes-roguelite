import type { FurnitureInstanceId } from '../contracts/ids';
import type { HomeRuntimeSnapshot } from '../contracts/snapshots';

export type HomeInteractionShortcut = HomeRuntimeSnapshot['interactions'][number];

export function canFocusedPetUseHomeInteraction(
  home: HomeRuntimeSnapshot,
  interaction: HomeInteractionShortcut,
): boolean {
  if (home.mode !== 'browse' || !interaction.available || interaction.status !== 'free') return false;
  const focusedPet = home.pets.find((pet) => pet.petId === home.focusedPetId) ?? home.pet;
  return focusedPet.state !== 'walk' && focusedPet.state !== 'react';
}

/**
 * Keeps the small life-panel shortcut list controllable as the room gains more furniture.
 * The scene-selected instance is always surfaced first; otherwise immediately usable
 * interactions precede reservations/occupants while original snapshot order is stable.
 */
export function resolveHomeInteractionShortcuts(
  interactions: readonly HomeInteractionShortcut[],
  selectedInstanceId: FurnitureInstanceId | null,
  limit = 2,
): readonly HomeInteractionShortcut[] {
  const safeLimit = Math.max(0, Math.floor(limit));
  if (safeLimit === 0) return [];
  return interactions
    .map((interaction, index) => ({ interaction, index }))
    .filter(({ interaction }) => interaction.available && interaction.status !== 'unavailable')
    .sort((left, right) => {
      const leftSelected = left.interaction.furnitureInstanceId === selectedInstanceId ? 0 : 1;
      const rightSelected = right.interaction.furnitureInstanceId === selectedInstanceId ? 0 : 1;
      if (leftSelected !== rightSelected) return leftSelected - rightSelected;
      const leftBusy = left.interaction.status === 'free' ? 0 : 1;
      const rightBusy = right.interaction.status === 'free' ? 0 : 1;
      if (leftBusy !== rightBusy) return leftBusy - rightBusy;
      return left.index - right.index;
    })
    .slice(0, safeLimit)
    .map(({ interaction }) => interaction);
}
