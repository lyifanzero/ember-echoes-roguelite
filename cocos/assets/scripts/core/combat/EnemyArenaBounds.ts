import { ARENA } from '../../content/content-registry';
import { clamp } from '../math';
import type { EnemyKind, Vec2Value } from '../types';

export const ENEMY_ARENA_EDGE_PADDING = 12;

export interface EnemyArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Chargers intentionally own a brief boundary-crossing dash and return loop. */
export function shouldEnemyRemainArenaBounded(kind: EnemyKind): boolean {
  return kind !== 'charger' && kind !== 'elite';
}

export function resolveEnemyArenaBounds(radius: number): EnemyArenaBounds {
  const safeRadius = Number.isFinite(radius) ? Math.max(0, radius) : 0;
  const halfWidth = Math.max(0, ARENA.width / 2 - safeRadius - ENEMY_ARENA_EDGE_PADDING);
  const halfHeight = Math.max(0, ARENA.height / 2 - safeRadius - ENEMY_ARENA_EDGE_PADDING);
  return { minX: -halfWidth, maxX: halfWidth, minY: -halfHeight, maxY: halfHeight };
}

/** Keeps the complete enemy body inside the authored arena without changing velocity or timing. */
export function clampEnemyPosition(position: Readonly<Vec2Value>, radius: number): Vec2Value {
  const bounds = resolveEnemyArenaBounds(radius);
  return {
    x: clamp(Number.isFinite(position.x) ? position.x : 0, bounds.minX, bounds.maxX),
    y: clamp(Number.isFinite(position.y) ? position.y : 0, bounds.minY, bounds.maxY),
  };
}

export function isEnemyAtArenaBoundary(position: Readonly<Vec2Value>, radius: number, epsilon = 0.001): boolean {
  const bounds = resolveEnemyArenaBounds(radius);
  return Math.abs(position.x - bounds.minX) <= epsilon
    || Math.abs(position.x - bounds.maxX) <= epsilon
    || Math.abs(position.y - bounds.minY) <= epsilon
    || Math.abs(position.y - bounds.maxY) <= epsilon;
}

export function isEnemyInsideArena(position: Readonly<Vec2Value>, radius: number, epsilon = 0.001): boolean {
  const bounds = resolveEnemyArenaBounds(radius);
  return position.x >= bounds.minX - epsilon
    && position.x <= bounds.maxX + epsilon
    && position.y >= bounds.minY - epsilon
    && position.y <= bounds.maxY + epsilon;
}
