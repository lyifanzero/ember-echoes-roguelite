import type { RouteDefinition, StageDefinition } from '../contracts/content-schema';
import type { EnemyId, RouteId } from '../contracts/ids';
import { resolveRouteEffects } from './RouteEffects';

export type RoutePressureTier = 'low' | 'medium' | 'high';

export interface RouteEnemyShare {
  enemyId: EnemyId;
  weight: number;
  share: number;
}

export interface RouteChoicePreview {
  routeId: RouteId;
  pressureTier: RoutePressureTier;
  pressureScore: number;
  waveComposition: readonly RouteEnemyShare[];
  eliteArrivalSeconds: number | null;
}

export function resolveRoutePressure(route: RouteDefinition): { tier: RoutePressureTier; score: number } {
  const score = route.enemyHealthMultiplier * route.enemySpeedMultiplier * route.spawnRateMultiplier;
  return {
    tier: score <= 0.96 ? 'low' : score <= 1.12 ? 'medium' : 'high',
    score,
  };
}

export function resolveRouteChoicePreview(route: RouteDefinition, stage: StageDefinition): RouteChoicePreview {
  const pressure = resolveRoutePressure(route);
  const effects = resolveRouteEffects(route, stage);
  const counts = new Map<EnemyId, number>();
  for (const enemyId of effects.enemyKinds) {
    if (enemyId === 'elite') continue;
    counts.set(enemyId, (counts.get(enemyId) ?? 0) + 1);
  }
  const totalWeight = [...counts.values()].reduce((sum, weight) => sum + weight, 0);
  const waveComposition = [...counts.entries()].map(([enemyId, weight]) => ({
    enemyId,
    weight,
    share: totalWeight > 0 ? weight / totalWeight : 0,
  }));
  const hasPlannedElite = effects.enemyKinds.includes('elite') && Number.isFinite(effects.eliteEverySeconds);
  return {
    routeId: route.id,
    pressureTier: pressure.tier,
    pressureScore: pressure.score,
    waveComposition,
    eliteArrivalSeconds: hasPlannedElite ? effects.eliteEverySeconds : null,
  };
}
