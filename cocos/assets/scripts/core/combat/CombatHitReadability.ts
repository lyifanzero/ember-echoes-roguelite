import type { AudioCueId, EnemyId } from '../contracts/ids';

export type CombatHitTier = 'light' | 'heavy' | 'lethal';
export type CombatHitColorToken = 'spark' | 'heavy' | 'kill';

export interface CombatHitFact {
  damage: number;
  lethal: boolean;
  enemyKind: EnemyId;
}

export interface CombatHitPresentation {
  tier: CombatHitTier;
  radius: number;
  durationSeconds: number;
  lineWidth: number;
  ringCount: number;
  rayCount: number;
  colorToken: CombatHitColorToken;
  audioCueId: AudioCueId;
}

/** Translates one applied-damage fact without reading the enemy after it may have been released. */
export function resolveCombatHitPresentation(hit: Readonly<CombatHitFact>): CombatHitPresentation {
  if (hit.lethal) {
    const hierarchyScale = hit.enemyKind === 'boss' ? 1.65 : hit.enemyKind === 'elite' ? 1.3 : 1;
    return {
      tier: 'lethal',
      radius: 24 * hierarchyScale,
      durationSeconds: 0.4 + (hierarchyScale - 1) * 0.16,
      lineWidth: hit.enemyKind === 'boss' ? 5 : 4,
      ringCount: hit.enemyKind === 'boss' ? 3 : 2,
      rayCount: hit.enemyKind === 'boss' ? 12 : 8,
      colorToken: 'kill',
      audioCueId: 'combat.enemy-kill',
    };
  }
  if (Number.isFinite(hit.damage) && hit.damage >= 18) {
    return {
      tier: 'heavy',
      radius: 14,
      durationSeconds: 0.22,
      lineWidth: 3,
      ringCount: 1,
      rayCount: 6,
      colorToken: 'heavy',
      audioCueId: 'combat.enemy-heavy-hit',
    };
  }
  return {
    tier: 'light',
    radius: 9,
    durationSeconds: 0.14,
    lineWidth: 2,
    ringCount: 1,
    rayCount: 4,
    colorToken: 'spark',
    audioCueId: 'combat.enemy-hit',
  };
}
