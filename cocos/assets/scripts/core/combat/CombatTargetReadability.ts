import type { CombatSnapshot, EnemySnapshot } from '../contracts/snapshots';
import { clamp } from '../math';

export interface CombatTargetPresentation {
  enemy: Readonly<EnemySnapshot>;
  mode: 'weapon-target' | 'hunter-lock';
  focusProgress: number | null;
  radiusPadding: number;
  bracketLength: number;
  colorToken: 'weapon' | 'hunter';
}

/** Resolves the one target already selected by combat; it never performs target selection. */
export function resolveCombatTargetPresentation(combat: Readonly<CombatSnapshot>): CombatTargetPresentation | null {
  if (!combat.primaryTarget) return null;
  const enemy = combat.enemies.find((candidate) => candidate.id === combat.primaryTarget?.enemyId);
  if (!enemy) return null;
  const hunter = combat.primaryTarget.mode === 'hunter-lock';
  return {
    enemy,
    mode: combat.primaryTarget.mode,
    focusProgress: hunter ? clamp(combat.primaryTarget.focusProgress ?? 0, 0, 1) : null,
    radiusPadding: hunter ? 14 : 11,
    bracketLength: hunter ? 10 : 8,
    colorToken: hunter ? 'hunter' : 'weapon',
  };
}
