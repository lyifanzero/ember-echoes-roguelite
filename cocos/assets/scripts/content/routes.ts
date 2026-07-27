import type { RouteDefinition } from '../core/contracts/content-schema';

export const ROUTES: readonly RouteDefinition[] = Object.freeze([
  {
    id: 'salvage-field',
    name: '坠毁补给带',
    risk: '高密度',
    description: '敌群刷新更快，密封物资箱的品质倾向提高。',
    reward: '物资 +1 · 敌群 +18%',
    enemyHealthMultiplier: 1,
    enemySpeedMultiplier: 1,
    spawnRateMultiplier: 1.18,
  },
  {
    id: 'rift-storm',
    name: '裂隙风暴眼',
    risk: '高韧性',
    description: '敌人受到异常辐射而强化，关末额外获得升级收益。',
    reward: '强化收益 +20% · 敌人生命 +22%',
    enemyHealthMultiplier: 1.22,
    enemySpeedMultiplier: 1.04,
    spawnRateMultiplier: 1,
  },
  {
    id: 'quiet-crater',
    name: '寂静陨坑',
    risk: '低威胁',
    description: '敌群规模较小，适合保住当前货舱并稳健深入。',
    reward: '刷新 -14% · 普通物资',
    enemyHealthMultiplier: 0.96,
    enemySpeedMultiplier: 0.96,
    spawnRateMultiplier: 0.86,
  },
]);

