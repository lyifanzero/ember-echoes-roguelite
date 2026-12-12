import type { FurnitureDefinition, HomeFurnitureInteraction, RoomActivityPointDefinition, RoomTemplateDefinition } from '../contracts/content-schema';
import type { FurnitureId, FurnitureInstanceId, RoomPointId } from '../contracts/ids';
import type { RoomPlacement } from './RoomModel';

export interface FurnitureActivityPoint extends RoomActivityPointDefinition {
  kind: HomeFurnitureInteraction;
  furnitureId: FurnitureId;
  furnitureInstanceId: FurnitureInstanceId;
}

export interface HomeActivityGraph {
  room: RoomTemplateDefinition;
  furniturePoints: readonly FurnitureActivityPoint[];
}

export function homeFurniturePointId(instanceId: FurnitureInstanceId): RoomPointId {
  return `furniture:${instanceId}`;
}

export function buildHomeActivityGraph(
  template: RoomTemplateDefinition,
  placements: readonly RoomPlacement[],
  furniture: readonly FurnitureDefinition[],
): HomeActivityGraph {
  const basePoints = template.activityPoints
    .filter((point) => !point.furnitureId)
    .map((point) => ({ ...point, links: [...point.links] }));
  const hub = selectHub(basePoints, template);
  const furniturePoints = placements.flatMap((placement): FurnitureActivityPoint[] => {
    const definition = furniture.find((candidate) => candidate.id === placement.furnitureId);
    if (!definition?.interaction || !hub) return [];
    if (placement.layer === 'wall' && definition.interaction !== 'observe') return [];
    const point = placement.layer === 'wall'
      ? wallInteractionPosition(placement, template, hub)
      : floorInteractionPosition(placement, definition, template, hub);
    if (!point) return [];
    return [{
      id: homeFurniturePointId(placement.instanceId),
      x: point.x,
      y: point.y,
      kind: definition.interaction,
      links: [hub.id],
      furnitureId: definition.id,
      furnitureInstanceId: placement.instanceId,
    }];
  });
  const dynamicIds = furniturePoints.map((point) => point.id);
  const activityPoints: RoomActivityPointDefinition[] = basePoints.map((point) => point.id === hub?.id
    ? { ...point, links: unique([...point.links, ...dynamicIds]) }
    : point);
  activityPoints.push(...furniturePoints);
  return {
    room: {
      ...template,
      wallAnchors: template.wallAnchors.map((anchor) => ({ ...anchor })),
      activityPoints,
    },
    furniturePoints,
  };
}

function selectHub(
  points: readonly RoomActivityPointDefinition[],
  room: RoomTemplateDefinition,
): RoomActivityPointDefinition | undefined {
  const centerX = room.gridWidth / 2;
  const centerY = room.gridHeight / 2;
  return [...points].sort((left, right) => {
    const linkDifference = right.links.length - left.links.length;
    if (linkDifference !== 0) return linkDifference;
    return distanceSquared(left.x, left.y, centerX, centerY) - distanceSquared(right.x, right.y, centerX, centerY);
  })[0];
}

function floorInteractionPosition(
  placement: RoomPlacement,
  definition: FurnitureDefinition,
  room: RoomTemplateDefinition,
  hub: RoomActivityPointDefinition,
): { x: number; y: number } {
  const rotated = placement.rotation === 90 || placement.rotation === 270;
  const width = rotated ? definition.footprint.height : definition.footprint.width;
  const height = rotated ? definition.footprint.width : definition.footprint.height;
  const clearance = 0.35;
  const candidates = [
    { x: placement.x - clearance, y: placement.y + height / 2 },
    { x: placement.x + width + clearance, y: placement.y + height / 2 },
    { x: placement.x + width / 2, y: placement.y - clearance },
    { x: placement.x + width / 2, y: placement.y + height + clearance },
  ].filter((point) => point.x >= 0.15 && point.x <= room.gridWidth - 0.15 && point.y >= 0.15 && point.y <= room.gridHeight - 0.15);
  const closest = candidates.sort((left, right) => (
    distanceSquared(left.x, left.y, hub.x, hub.y) - distanceSquared(right.x, right.y, hub.x, hub.y)
  ))[0];
  if (closest) return closest;
  return {
    x: clamp(placement.x + width / 2, 0.15, room.gridWidth - 0.15),
    y: clamp(placement.y + height / 2, 0.15, room.gridHeight - 0.15),
  };
}

function wallInteractionPosition(
  placement: RoomPlacement,
  room: RoomTemplateDefinition,
  hub: RoomActivityPointDefinition,
): { x: number; y: number } | null {
  const anchor = placement.anchorId ? room.wallAnchors.find((candidate) => candidate.id === placement.anchorId) : undefined;
  if (!anchor) return null;
  const viewingDistance = 1.15;
  const candidates = [
    { x: anchor.x + viewingDistance, y: anchor.y, wallDistance: anchor.x },
    { x: anchor.x - viewingDistance, y: anchor.y, wallDistance: room.gridWidth - anchor.x },
    { x: anchor.x, y: anchor.y + viewingDistance, wallDistance: anchor.y },
    { x: anchor.x, y: anchor.y - viewingDistance, wallDistance: room.gridHeight - anchor.y },
  ]
    .filter((point) => point.x >= 0.15 && point.x <= room.gridWidth - 0.15 && point.y >= 0.15 && point.y <= room.gridHeight - 0.15)
    .sort((left, right) => (
      left.wallDistance - right.wallDistance
      || distanceSquared(left.x, left.y, hub.x, hub.y) - distanceSquared(right.x, right.y, hub.x, hub.y)
      || left.y - right.y
      || left.x - right.x
    ));
  return candidates[0] ? { x: candidates[0].x, y: candidates[0].y } : null;
}

function unique(ids: readonly RoomPointId[]): RoomPointId[] {
  return [...new Set(ids)];
}

function distanceSquared(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return dx * dx + dy * dy;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
