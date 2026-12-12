import type { EnemySnapshot } from '../contracts/snapshots';
import type { EnemySpawnEdge } from '../types';
import { clamp } from '../math';

export const ENEMY_ARRIVAL_REVEAL_SECONDS = 0.85;

const EDGE_LABELS: Record<Exclude<EnemySpawnEdge, 'none'>, string> = {
  top: '上侧',
  right: '右侧',
  bottom: '下侧',
  left: '左侧',
};

const INWARD_DIRECTIONS: Record<Exclude<EnemySpawnEdge, 'none'>, Readonly<{ x: number; y: number }>> = {
  top: { x: 0, y: -1 },
  right: { x: -1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: 1, y: 0 },
};

export interface EnemyArrivalPresentation {
  edge: Exclude<EnemySpawnEdge, 'none'>;
  directionLabel: string;
  inwardX: number;
  inwardY: number;
  remainingRatio: number;
}

export interface EnemyArrivalSummary {
  count: number;
  directionLabel: string;
  multipleDirections: boolean;
}

type EnemyArrivalFact = Readonly<Pick<EnemySnapshot, 'kind' | 'spawnEdge' | 'spawnRevealRemaining'>>;

/** Presentation-only arrival fact. Elite and Boss entries retain their dedicated visual language. */
export function resolveEnemyArrivalPresentation(enemy: EnemyArrivalFact): EnemyArrivalPresentation | null {
  if (enemy.kind === 'elite'
    || enemy.kind === 'boss'
    || enemy.spawnEdge === 'none'
    || !Number.isFinite(enemy.spawnRevealRemaining)
    || enemy.spawnRevealRemaining <= 0) {
    return null;
  }
  const direction = INWARD_DIRECTIONS[enemy.spawnEdge];
  return {
    edge: enemy.spawnEdge,
    directionLabel: EDGE_LABELS[enemy.spawnEdge],
    inwardX: direction.x,
    inwardY: direction.y,
    remainingRatio: clamp(enemy.spawnRevealRemaining / ENEMY_ARRIVAL_REVEAL_SECONDS, 0, 1),
  };
}

export function resolveEnemyArrivalSummary(combat: Readonly<{ enemies: readonly EnemyArrivalFact[] }>): EnemyArrivalSummary | null {
  const arrivals = combat.enemies
    .map((enemy) => resolveEnemyArrivalPresentation(enemy))
    .filter((arrival): arrival is EnemyArrivalPresentation => arrival !== null);
  if (arrivals.length === 0) return null;
  const firstEdge = arrivals[0].edge;
  const multipleDirections = arrivals.some((arrival) => arrival.edge !== firstEdge);
  return {
    count: arrivals.length,
    directionLabel: multipleDirections ? '多方向' : arrivals[0].directionLabel,
    multipleDirections,
  };
}
