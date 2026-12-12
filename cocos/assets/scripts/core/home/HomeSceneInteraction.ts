import type { FurnitureDefinition, RoomTemplateDefinition } from '../contracts/content-schema';
import type { FurnitureInstanceId, PetId, RoomPointId } from '../contracts/ids';
import type { HomeRuntimeSnapshot } from '../contracts/snapshots';
import { buildHomeSceneFrame, type HomeViewMode, type HomeViewport } from './HomeSceneProjection';
import { canFocusedPetUseHomeInteraction } from './HomeInteractionShortcuts';

export type HomeSceneHitRegion = PetSceneHitRegion | FurnitureSceneHitRegion;

export interface PetSceneHitRegion {
  kind: 'pet';
  petId: PetId;
  x: number;
  y: number;
  width: number;
  height: number;
  canReact: boolean;
}

export interface FurnitureSceneHitRegion {
  kind: 'furniture';
  x: number;
  y: number;
  width: number;
  height: number;
  furnitureInstanceId: FurnitureInstanceId;
  pointId: RoomPointId | null;
  canDirect: boolean;
}

export function buildHomeSceneHitRegions(
  home: HomeRuntimeSnapshot,
  room: RoomTemplateDefinition,
  furniture: readonly FurnitureDefinition[],
  viewport: HomeViewport,
  viewMode: HomeViewMode,
): readonly HomeSceneHitRegion[] {
  if (home.mode !== 'browse') return [];
  const frame = buildHomeSceneFrame(home, room, furniture, viewport, viewMode);
  const regions: HomeSceneHitRegion[] = frame.placements.map((projected): FurnitureSceneHitRegion => {
    const interaction = home.interactions.find((candidate) => (
      candidate.furnitureInstanceId === projected.placement.instanceId && candidate.available
    ));
    return {
      kind: 'furniture',
      x: projected.x,
      y: projected.y,
      width: Math.max(48, projected.width),
      height: Math.max(48, projected.height),
      furnitureInstanceId: projected.placement.instanceId,
      pointId: interaction?.pointId ?? null,
      canDirect: Boolean(interaction && canFocusedPetUseHomeInteraction(home, interaction)),
    };
  });
  for (const projected of frame.pets) {
    const pet = home.pets.find((candidate) => candidate.petId === projected.petId);
    if (!pet) continue;
    const busy = pet.state === 'walk' || pet.state === 'react';
    regions.push({
      kind: 'pet',
      petId: pet.petId,
      x: projected.x,
      y: projected.y,
      width: 58,
      height: 58,
      canReact: !busy && pet.reactionCooldown <= 0,
    });
  }
  return regions;
}

export function hitTestHomeScene(
  regions: readonly HomeSceneHitRegion[],
  x: number,
  y: number,
): HomeSceneHitRegion | null {
  for (let index = regions.length - 1; index >= 0; index--) {
    const region = regions[index];
    if (Math.abs(x - region.x) <= region.width / 2 && Math.abs(y - region.y) <= region.height / 2) return region;
  }
  return null;
}
