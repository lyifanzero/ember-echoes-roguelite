import { resolveDefeatReview } from '../assets/scripts/core/run/DefeatReview';
import type { StageRecordSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function record(overrides: Partial<StageRecordSnapshot> = {}): StageRecordSnapshot {
  return {
    stage: 3,
    routeId: 'boss-core',
    kills: 8,
    damageTaken: 120,
    cargo: '战败，未回收新物资',
    outcome: 'defeat',
    dominantThreat: { kind: 'boss-radial-burst', enemyKind: 'boss', damage: 72, hits: 5 },
    finalHit: { kind: 'boss-aimed-shot', enemyId: 9, enemyKind: 'boss', x: 0, y: 0, amount: 24, atElapsed: 30 },
    equipmentContributions: [],
    performance: { peakEnemyCount: 12, peakProjectileCount: 28, enemyPoolRejections: 0, projectilePoolRejections: 0 },
    securedCargoRetained: 1,
    riskCargoLost: 2,
    ...overrides,
  };
}

const bossReview = resolveDefeatReview(record());
assert(bossReview.primaryAction.includes('拉开距离') && bossReview.primaryAction.includes('弹道间隙'), 'dominant radial pressure must produce a concrete spacing and gap-crossing adjustment');
assert(bossReview.secondaryAction?.includes('持续横移') && bossReview.secondaryAction.includes('不要折返'), 'a different fatal aimed shot must add a second concrete warning without replacing the dominant-pressure advice');
assert(bossReview.securedCargoRetained === 1 && bossReview.riskCargoLost === 2, 'defeat review must preserve the exact cargo consequence frozen by the run report');

const supportReview = resolveDefeatReview(record({
  dominantThreat: { kind: 'enemy-projectile', enemyKind: 'support', damage: 60, hits: 6 },
  finalHit: { kind: 'enemy-projectile', enemyId: 4, enemyKind: 'support', x: 0, y: 0, amount: 10, atElapsed: 20 },
}));
assert(supportReview.primaryAction.includes('优先清理支援兽') && supportReview.secondaryAction === null, 'matching dominant and fatal support fire must produce one deduplicated target-priority action');

const slamReview = resolveDefeatReview(record({
  dominantThreat: { kind: 'juggernaut-slam', enemyKind: 'juggernaut', damage: 42, hits: 3 },
  finalHit: { kind: 'juggernaut-slam', enemyId: 6, enemyKind: 'juggernaut', x: 40, y: 20, amount: 14, atElapsed: 18 },
}));
assert(slamReview.primaryAction.includes('离开') && slamReview.primaryAction.includes('恢复期') && slamReview.secondaryAction === null, 'matching juggernaut slam pressure must recommend the telegraphed escape and punish window once');

const unknownReview = resolveDefeatReview(record({
  dominantThreat: null,
  finalHit: null,
  securedCargoRetained: Number.NaN,
  riskCargoLost: -5,
}));
assert(unknownReview.primaryAction.includes('观察第一波受伤来源') && unknownReview.secondaryAction === null, 'missing attribution must degrade to an honest observation action instead of guessing a cause');
assert(unknownReview.securedCargoRetained === 0 && unknownReview.riskCargoLost === 0, 'invalid cargo diagnostics must normalize safely for presentation');

console.log('Cocos defeat review test passed: dominant/final threat advice, deduplication, fallback and exact cargo consequences are deterministic.');
