import type { RouteDefinition, StageDefinition } from '../contracts/content-schema';
import type { EnemyId } from '../contracts/ids';

export interface ResolvedRouteEffects {
  enemyKinds: readonly EnemyId[];
  experienceMultiplier: number;
  healingChanceMultiplier: number;
  eliteEverySeconds: number;
  clearCargoBonus: number;
}

export function resolveRouteEffects(route: RouteDefinition, stage: StageDefinition): ResolvedRouteEffects {
  const encounterKinds = stage.enemyKinds.filter((kind) => kind === 'elite' || kind === 'boss');
  if (stage.boss) {
    return {
      enemyKinds: ['boss'],
      experienceMultiplier: positive(route.experienceMultiplier, 1),
      healingChanceMultiplier: positive(route.healingChanceMultiplier, 1),
      eliteEverySeconds: Number.POSITIVE_INFINITY,
      clearCargoBonus: nonNegativeInteger(route.clearCargoBonus),
    };
  }
  const baseWaveKinds = stage.enemyKinds.filter((kind) => kind !== 'elite' && kind !== 'boss');
  const weights = new Map<EnemyId, number>(baseWaveKinds.map((kind) => [kind, 1]));
  for (const [kind, weight] of Object.entries(route.enemyKindWeights ?? {}) as [EnemyId, number][]) {
    const resolvedWeight = nonNegativeInteger(weight);
    if (resolvedWeight > 0) weights.set(kind, resolvedWeight);
    else weights.delete(kind);
  }
  const waveKinds = [...weights.entries()].flatMap(([kind, weight]) => Array.from({ length: weight }, () => kind));
  const baseEliteTime = stage.eliteChance > 0
    ? stage.durationSeconds * (1 - stage.eliteChance)
    : Number.POSITIVE_INFINITY;
  return {
    enemyKinds: [...(waveKinds.length > 0 ? waveKinds : ['scavenger'] as const), ...encounterKinds],
    experienceMultiplier: positive(route.experienceMultiplier, 1),
    healingChanceMultiplier: positive(route.healingChanceMultiplier, 1),
    eliteEverySeconds: baseEliteTime * positive(route.eliteTimingMultiplier, 1),
    clearCargoBonus: nonNegativeInteger(route.clearCargoBonus),
  };
}

function positive(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function nonNegativeInteger(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
