import type { UpgradeDefinition } from '../core/contracts/content-schema';

export const UPGRADES: readonly UpgradeDefinition[] = Object.freeze([
  {
    id: 'volatile-core',
    name: '不稳定弹芯',
    description: '把安全余量换成更强的武器输出。',
    benefit: '所有伤害 +18%',
    cost: '最大生命 -10',
  },
  {
    id: 'rapid-servos',
    name: '过载伺服',
    description: '加快武器循环，但沉重结构会拖慢脚步。',
    benefit: '攻击速度 +16%',
    cost: '移动速度 -7%',
  },
  {
    id: 'reinforced-suit',
    name: '加固舱外服',
    description: '用火力预算换取继续深入的容错。',
    benefit: '减伤 +12% · 最大生命 +8',
    cost: '所有伤害 -8%',
  },
]);

