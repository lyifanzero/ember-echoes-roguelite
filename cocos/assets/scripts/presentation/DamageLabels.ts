import type { EnemyId } from '../core/contracts/ids';
import type { DamageSourceTotal, PlayerDamageRecord, PlayerDamageSource } from '../core/types';

const ENEMY_LABELS: Record<EnemyId, string> = {
  scavenger: '追猎兽',
  charger: '冲锋兽',
  ranger: '远射兽',
  juggernaut: '重装兽',
  support: '支援兽',
  elite: '精英守卫',
  boss: '核心 Boss',
};

export function describeDamageSource(source: Pick<PlayerDamageSource, 'kind' | 'enemyKind'>): string {
  if (source.kind === 'boss-aimed-shot') return 'Boss 锁定射击';
  if (source.kind === 'boss-radial-burst') return 'Boss 环形爆发';
  if (source.kind === 'charger-dash') return '冲锋兽突进';
  if (source.kind === 'juggernaut-slam') return '重装兽震地';
  if (source.kind === 'enemy-projectile') return `${enemyLabel(source.enemyKind)}弹幕`;
  if (source.kind === 'contact') return `${enemyLabel(source.enemyKind)}近身碰撞`;
  return '环境伤害';
}

export function describeDamageRecord(record: PlayerDamageRecord): string {
  return `${describeDamageSource(record)} · ${Math.round(record.amount)} 伤害`;
}

export function describeDominantThreat(source: DamageSourceTotal): string {
  return `${describeDamageSource(source)} · 累计 ${Math.round(source.damage)} / ${source.hits} 次`;
}

function enemyLabel(enemyKind: EnemyId | null): string {
  return enemyKind ? ENEMY_LABELS[enemyKind] : '未知敌人';
}
