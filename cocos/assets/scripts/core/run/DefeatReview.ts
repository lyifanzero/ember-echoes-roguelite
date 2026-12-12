import type { StageRecordSnapshot } from '../contracts/snapshots';
import type { PlayerDamageSource } from '../types';

type DamageIdentity = Pick<PlayerDamageSource, 'kind' | 'enemyKind'>;

export interface DefeatReview {
  primaryAction: string;
  secondaryAction: string | null;
  securedCargoRetained: number;
  riskCargoLost: number;
}

export function resolveDefeatReview(record: StageRecordSnapshot): DefeatReview {
  const primarySource = record.dominantThreat ?? record.finalHit;
  const secondarySource = primarySource && record.finalHit && sourceKey(primarySource) !== sourceKey(record.finalHit)
    ? record.finalHit
    : null;
  return {
    primaryAction: primarySource ? actionForDamage(primarySource) : '下一局先观察第一波受伤来源，再决定站位或构筑调整。',
    secondaryAction: secondarySource ? actionForDamage(secondarySource) : null,
    securedCargoRetained: nonNegativeInteger(record.securedCargoRetained),
    riskCargoLost: nonNegativeInteger(record.riskCargoLost),
  };
}

function actionForDamage(source: DamageIdentity): string {
  if (source.kind === 'boss-aimed-shot') return '锁定线出现后持续横移，预警结束前不要折返。';
  if (source.kind === 'boss-radial-burst') return '与核心拉开距离，从相邻弹道间隙穿过。';
  if (source.kind === 'charger-dash') return '等冲锋方向锁定后横向闪开，再回身输出。';
  if (source.kind === 'juggernaut-slam') return '重装兽红圈出现后立即离开，利用它的恢复期回身输出。';
  if (source.kind === 'enemy-projectile') return source.enemyKind === 'support'
    ? '优先清理支援兽，并绕敌群侧向移动。'
    : '保持侧向移动，优先削减远射弹幕来源。';
  if (source.kind === 'contact') return source.enemyKind === 'juggernaut'
    ? '不要贴近重装兽，保留绕行空间并用远程输出。'
    : '避免被近身包围，保持移动并先清理贴身敌群。';
  return '避开持续危险区域，并始终保留一条移动出口。';
}

function sourceKey(source: DamageIdentity): string {
  return `${source.kind}:${source.enemyKind ?? 'none'}`;
}

function nonNegativeInteger(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
