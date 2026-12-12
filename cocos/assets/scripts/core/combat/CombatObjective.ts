import type { GameModeId } from '../contracts/ids';
import type { CombatSnapshot } from '../contracts/snapshots';
import { resolveBossPhasePresentation } from './BossPhase';

export interface CombatObjectiveStatus {
  kind: 'survive' | 'boss';
  urgency: 'normal' | 'closing' | 'critical' | 'resolved';
  title: string;
  detail: string;
  progress: number;
  remainingSeconds: number;
  targetHp: number | null;
  targetMaxHp: number | null;
}

export const BOSS_OBJECTIVE_CRITICAL_SECONDS = 15;
export const SURVIVAL_OBJECTIVE_CLOSING_SECONDS = 8;

export function resolveCombatObjective(combat: CombatSnapshot, mode: GameModeId): CombatObjectiveStatus {
  const remainingSeconds = Math.max(0, combat.durationSeconds - combat.stats.elapsed);
  const bossEnemy = combat.enemies.find((enemy) => enemy.kind === 'boss');
  if (combat.boss) {
    const phase = resolveBossPhasePresentation(combat.boss.phase);
    if (combat.boss.phase === 'defeated') {
      return {
        kind: 'boss',
        urgency: 'resolved',
        title: `击破余烬看守 · ${phase.label}`,
        detail: '核心已熄灭 · 战斗结算中',
        progress: 1,
        remainingSeconds,
        targetHp: 0,
        targetMaxHp: null,
      };
    }
    const targetHp = Math.max(0, bossEnemy?.hp ?? 0);
    const targetMaxHp = Math.max(1, bossEnemy?.maxHp ?? 1);
    const healthRatio = Math.max(0, Math.min(1, targetHp / targetMaxHp));
    const critical = remainingSeconds <= BOSS_OBJECTIVE_CRITICAL_SECONDS;
    return {
      kind: 'boss',
      urgency: critical ? 'critical' : 'normal',
      title: `击破余烬看守 · ${phase.label}`,
      detail: critical
        ? `HP ${Math.ceil(targetHp)} / ${Math.ceil(targetMaxHp)} · 最后 ${remainingSeconds.toFixed(1)}s，未击破即失败`
        : `HP ${Math.ceil(targetHp)} / ${Math.ceil(targetMaxHp)} · 剩余 ${remainingSeconds.toFixed(1)}s，超时失败`,
      progress: 1 - healthRatio,
      remainingSeconds,
      targetHp,
      targetMaxHp,
    };
  }

  const elite = combat.enemies.find((enemy) => enemy.kind === 'elite');
  const title = mode === 'endless' ? '无尽协议 · 坚持生存' : '生存至区域稳定';
  const resolved = remainingSeconds <= 0;
  const closing = !resolved && remainingSeconds <= SURVIVAL_OBJECTIVE_CLOSING_SECONDS;
  const detail = resolved
    ? '区域已稳定 · 战斗结算中'
    : closing
      ? elite
        ? `区域将在 ${remainingSeconds.toFixed(1)}s 后稳定 · 精英仍是额外奖励目标`
        : `区域将在 ${remainingSeconds.toFixed(1)}s 后稳定 · 保持存活`
      : elite
        ? `剩余 ${remainingSeconds.toFixed(1)}s · 精英为额外奖励目标 HP ${Math.ceil(elite.hp)}/${Math.ceil(elite.maxHp)}`
        : `剩余 ${remainingSeconds.toFixed(1)}s · 存活到计时结束即完成`;
  return {
    kind: 'survive',
    urgency: resolved ? 'resolved' : closing ? 'closing' : 'normal',
    title,
    detail,
    progress: Math.max(0, Math.min(1, combat.stats.elapsed / Math.max(0.001, combat.durationSeconds))),
    remainingSeconds,
    targetHp: elite?.hp ?? null,
    targetMaxHp: elite?.maxHp ?? null,
  };
}
