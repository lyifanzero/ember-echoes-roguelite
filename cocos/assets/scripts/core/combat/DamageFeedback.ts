import type { CombatSnapshot } from '../contracts/snapshots';

export const DAMAGE_FEEDBACK_LIFETIME_SECONDS = 1.6;

export type DamageFeedbackSeverity = 'normal' | 'heavy' | 'critical';
export type DamageDirectionLabel = '当前位置' | '右侧' | '右上' | '上方' | '左上' | '左侧' | '左下' | '下方' | '右下';

export interface DamageFeedbackSnapshot {
  ageSeconds: number;
  opacity: number;
  severity: DamageFeedbackSeverity;
  radial: boolean;
  directionX: number;
  directionY: number;
  directionLabel: DamageDirectionLabel;
}

export function resolveDamageFeedback(
  combat: Pick<CombatSnapshot, 'player' | 'stats' | 'lastDamage'>,
): DamageFeedbackSnapshot | null {
  const damage = combat.lastDamage;
  if (!damage) return null;
  const ageSeconds = combat.stats.elapsed - damage.atElapsed;
  if (ageSeconds < 0 || ageSeconds > DAMAGE_FEEDBACK_LIFETIME_SECONDS) return null;

  const dx = damage.x - combat.player.x;
  const dy = damage.y - combat.player.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const radial = distance < 4;
  const directionX = radial ? 0 : dx / distance;
  const directionY = radial ? 0 : dy / distance;
  const healthRatio = combat.player.hp / Math.max(1, combat.player.maxHp);
  const damageRatio = damage.amount / Math.max(1, combat.player.maxHp);
  const severity: DamageFeedbackSeverity = healthRatio <= 0.25 || damageRatio >= 0.3
    ? 'critical'
    : healthRatio <= 0.5 || damageRatio >= 0.15
      ? 'heavy'
      : 'normal';

  return {
    ageSeconds,
    opacity: Math.max(0, 1 - ageSeconds / DAMAGE_FEEDBACK_LIFETIME_SECONDS),
    severity,
    radial,
    directionX,
    directionY,
    directionLabel: radial ? '当前位置' : resolveDirectionLabel(directionX, directionY),
  };
}

function resolveDirectionLabel(x: number, y: number): Exclude<DamageDirectionLabel, '当前位置'> {
  const sector = Math.round(Math.atan2(y, x) / (Math.PI / 4));
  if (sector === 0) return '右侧';
  if (sector === 1) return '右上';
  if (sector === 2) return '上方';
  if (sector === 3) return '左上';
  if (sector === 4 || sector === -4) return '左侧';
  if (sector === -3) return '左下';
  if (sector === -2) return '下方';
  return '右下';
}
