import type { FurnitureDefinition, RoomTemplateDefinition } from '../contracts/content-schema';
import type { PetId, WallAnchorId } from '../contracts/ids';
import type { HomePetRuntimeSnapshot, HomePlacementSnapshot, HomeRuntimeSnapshot } from '../contracts/snapshots';

export type HomeViewMode = 'side' | 'top-down';

export interface HomeViewport {
  left: number;
  bottom: number;
  width: number;
  height: number;
}

export const HOME_VIEWPORT: Readonly<HomeViewport> = Object.freeze({
  left: -430,
  bottom: -142,
  width: 650,
  height: 260,
});

export const HOME_WALL_ANCHOR_TOUCH_WIDTH = 72;
export const HOME_WALL_ANCHOR_TOUCH_HEIGHT = 60;

const SIDE_FLOOR_BOTTOM = 16;
const SIDE_FLOOR_DEPTH = 64;

export interface ProjectedRoomPoint {
  x: number;
  y: number;
  scale: number;
  depth: number;
}

export interface ProjectedWallAnchor {
  id: WallAnchorId;
  x: number;
  y: number;
}

export interface HomePlacementPointerTarget {
  onSurface: boolean;
  x: number;
  y: number;
  anchorId: WallAnchorId | null;
}

export interface ProjectedFurniture {
  placement: HomePlacementSnapshot;
  definition: FurnitureDefinition;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
}

export interface HomeSceneFrame {
  mode: HomeViewMode;
  placements: readonly ProjectedFurniture[];
  pets: readonly ProjectedHomePet[];
  pet: ProjectedHomePet;
}

export interface ProjectedHomePet extends ProjectedRoomPoint {
  petId: PetId;
  state: HomePetRuntimeSnapshot['state'];
  stateProgress: number;
}

export function projectRoomPoint(
  room: RoomTemplateDefinition,
  viewport: HomeViewport,
  mode: HomeViewMode,
  gridX: number,
  gridY: number,
): ProjectedRoomPoint {
  const xRatio = gridX / room.gridWidth;
  const yRatio = gridY / room.gridHeight;
  if (mode === 'top-down') {
    return {
      x: viewport.left + 18 + xRatio * (viewport.width - 36),
      y: viewport.bottom + 18 + yRatio * (viewport.height - 36),
      scale: 0.9 + yRatio * 0.1,
      depth: yRatio,
    };
  }
  return {
    x: viewport.left + 18 + xRatio * (viewport.width - 36) + (yRatio - 0.5) * 18,
    y: viewport.bottom + SIDE_FLOOR_BOTTOM + yRatio * SIDE_FLOOR_DEPTH,
    scale: 0.88 + yRatio * 0.12,
    depth: yRatio,
  };
}

export function projectGridCell(
  room: RoomTemplateDefinition,
  viewport: HomeViewport,
  mode: HomeViewMode,
  x: number,
  y: number,
): ProjectedRoomPoint {
  return projectRoomPoint(room, viewport, mode, x + 0.5, y + 0.5);
}

export function unprojectFloorCell(
  room: RoomTemplateDefinition,
  viewport: HomeViewport,
  mode: HomeViewMode,
  screenX: number,
  screenY: number,
): { x: number; y: number } | null {
  let yRatio: number;
  let xRatio: number;
  if (mode === 'top-down') {
    yRatio = (screenY - viewport.bottom - 18) / (viewport.height - 36);
    xRatio = (screenX - viewport.left - 18) / (viewport.width - 36);
  } else {
    yRatio = (screenY - viewport.bottom - SIDE_FLOOR_BOTTOM) / SIDE_FLOOR_DEPTH;
    xRatio = (screenX - viewport.left - 18 - (yRatio - 0.5) * 18) / (viewport.width - 36);
  }
  if (xRatio < 0 || xRatio >= 1 || yRatio < 0 || yRatio >= 1) return null;
  return {
    x: Math.min(room.gridWidth - 1, Math.floor(xRatio * room.gridWidth)),
    y: Math.min(room.gridHeight - 1, Math.floor(yRatio * room.gridHeight)),
  };
}

export function homeFloorTouchBounds(viewport: HomeViewport, mode: HomeViewMode): Readonly<{ x: number; y: number; width: number; height: number }> {
  if (mode === 'side') {
    return {
      x: viewport.left + viewport.width / 2,
      y: viewport.bottom + SIDE_FLOOR_BOTTOM + SIDE_FLOOR_DEPTH / 2,
      width: viewport.width - 16,
      height: SIDE_FLOOR_DEPTH,
    };
  }
  return {
    x: viewport.left + viewport.width / 2,
    y: viewport.bottom + viewport.height / 2,
    width: viewport.width - 36,
    height: viewport.height - 36,
  };
}

export function projectWallAnchor(
  room: RoomTemplateDefinition,
  viewport: HomeViewport,
  mode: HomeViewMode,
  anchorId: WallAnchorId,
): ProjectedWallAnchor | null {
  const anchor = room.wallAnchors.find((item) => item.id === anchorId);
  if (!anchor) return null;
  const horizontal = projectRoomPoint(room, viewport, 'top-down', anchor.x, anchor.y);
  return {
    id: anchor.id,
    x: horizontal.x,
    y: viewport.bottom + viewport.height * 0.68 + (mode === 'side' ? (anchor.y / room.gridHeight) * 18 : 0),
  };
}

export function nearestWallAnchor(
  room: RoomTemplateDefinition,
  viewport: HomeViewport,
  mode: HomeViewMode,
  screenX: number,
  screenY: number,
  touchWidth = HOME_WALL_ANCHOR_TOUCH_WIDTH,
  touchHeight = HOME_WALL_ANCHOR_TOUCH_HEIGHT,
): WallAnchorId | null {
  let closest: { id: WallAnchorId; distanceSquared: number } | null = null;
  for (const anchor of room.wallAnchors) {
    const point = projectWallAnchor(room, viewport, mode, anchor.id);
    if (!point) continue;
    const dx = screenX - point.x;
    const dy = screenY - point.y;
    const distanceSquared = dx * dx + dy * dy;
    if (Math.abs(dx) <= touchWidth / 2
      && Math.abs(dy) <= touchHeight / 2
      && (!closest || distanceSquared < closest.distanceSquared)) {
      closest = { id: anchor.id, distanceSquared };
    }
  }
  return closest?.id ?? null;
}

export function resolveHomePlacementPointerTarget(
  room: RoomTemplateDefinition,
  viewport: HomeViewport,
  mode: HomeViewMode,
  layer: 'floor' | 'wall',
  screenX: number,
  screenY: number,
): HomePlacementPointerTarget {
  if (layer === 'floor') {
    const cell = unprojectFloorCell(room, viewport, mode, screenX, screenY);
    return cell
      ? { onSurface: true, x: cell.x, y: cell.y, anchorId: null }
      : { onSurface: false, x: -1, y: -1, anchorId: null };
  }
  const anchorId = nearestWallAnchor(room, viewport, mode, screenX, screenY);
  const anchor = anchorId ? room.wallAnchors.find((item) => item.id === anchorId) : undefined;
  return anchor
    ? { onSurface: true, x: anchor.x, y: anchor.y, anchorId: anchor.id }
    : { onSurface: false, x: 0, y: 0, anchorId: null };
}

export function buildHomeSceneFrame(
  home: HomeRuntimeSnapshot,
  room: RoomTemplateDefinition,
  furniture: readonly FurnitureDefinition[],
  viewport: HomeViewport,
  mode: HomeViewMode,
): HomeSceneFrame {
  const placements = home.draftPlacements
    .map((placement) => projectHomeFurniture(placement, room, furniture, viewport, mode))
    .filter((item): item is ProjectedFurniture => item !== null)
    .sort((left, right) => left.depth - right.depth || left.x - right.x);
  const projectedPets = home.pets.map((pet) => projectPet(pet, home, room, viewport, mode))
    .sort((left, right) => left.depth - right.depth || left.x - right.x);
  const pets = separateProjectedPets(projectedPets);
  const focusedPet = pets.find((pet) => pet.petId === home.focusedPetId) ?? pets[0];
  if (!focusedPet) throw new Error('Home scene requires at least one resident pet.');

  return {
    mode,
    placements,
    pets,
    pet: focusedPet,
  };
}

function separateProjectedPets(pets: readonly ProjectedHomePet[]): ProjectedHomePet[] {
  return pets.map((pet) => {
    const cluster = pets.filter((candidate) => {
      const dx = candidate.x - pet.x;
      const dy = candidate.y - pet.y;
      return dx * dx + dy * dy < 18 * 18;
    });
    if (cluster.length < 2) return pet;
    const clusterIndex = cluster.findIndex((candidate) => candidate.petId === pet.petId);
    return {
      ...pet,
      x: pet.x + (clusterIndex - (cluster.length - 1) / 2) * 20,
    };
  });
}

function projectPet(
  pet: HomePetRuntimeSnapshot,
  home: HomeRuntimeSnapshot,
  room: RoomTemplateDefinition,
  viewport: HomeViewport,
  mode: HomeViewMode,
): ProjectedHomePet {
  const current = home.activityPoints.find((point) => point.id === pet.pointId)
    ?? home.activityPoints.find((point) => point.id === room.entrancePointId)
    ?? home.activityPoints[0];
  const target = pet.targetPointId
    ? home.activityPoints.find((point) => point.id === pet.targetPointId)
    : undefined;
  const walking = pet.state === 'walk' && target;
  const progress = walking ? smoothstep(pet.stateProgress) : 0;
  const gridX = current ? current.x + ((target?.x ?? current.x) - current.x) * progress : 0;
  const gridY = current ? current.y + ((target?.y ?? current.y) - current.y) * progress : 0;
  const projected = projectRoomPoint(room, viewport, mode, gridX, gridY);
  return {
    ...projected,
    petId: pet.petId,
    state: pet.state,
    stateProgress: pet.stateProgress,
  };
}

export function projectHomeFurniture(
  placement: HomePlacementSnapshot,
  room: RoomTemplateDefinition,
  furniture: readonly FurnitureDefinition[],
  viewport: HomeViewport,
  mode: HomeViewMode,
): ProjectedFurniture | null {
  const definition = furniture.find((item) => item.id === placement.furnitureId);
  if (!definition) return null;
  const rotated = placement.rotation === 90 || placement.rotation === 270;
  const footprintWidth = rotated ? definition.footprint.height : definition.footprint.width;
  const footprintHeight = rotated ? definition.footprint.width : definition.footprint.height;
  if (placement.layer === 'wall') {
    const anchor = room.wallAnchors.find((item) => item.id === placement.anchorId);
    if (!anchor) return null;
    const center = projectWallAnchor(room, viewport, mode, anchor.id);
    if (!center) return null;
    return {
      placement,
      definition,
      x: center.x,
      y: center.y,
      width: Math.max(30, (viewport.width - 36) / room.gridWidth * footprintWidth),
      height: 32,
      depth: -1,
    };
  }
  const center = projectRoomPoint(room, viewport, mode, placement.x + footprintWidth / 2, placement.y + footprintHeight / 2);
  const cellWidth = (viewport.width - 36) / room.gridWidth;
  const topDownCellHeight = (viewport.height - 36) / room.gridHeight;
  return {
    placement,
    definition,
    x: center.x,
    y: center.y,
    width: Math.max(24, cellWidth * footprintWidth - 4),
    height: mode === 'top-down' ? Math.max(24, topDownCellHeight * footprintHeight - 4) : 30 + footprintHeight * 7,
    depth: center.depth,
  };
}

function smoothstep(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  return clamped * clamped * (3 - 2 * clamped);
}
