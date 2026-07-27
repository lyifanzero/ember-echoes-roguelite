export type PetId = 'cat-scout' | 'dog-warden' | 'rabbit-scavenger';
export type EquipmentId =
  | 'ember-repeater'
  | 'star-ring-blade'
  | 'twin-arc'
  | 'pulse-coil'
  | 'crystal-shield'
  | 'sentry-node';
export type RouteId = 'salvage-field' | 'rift-storm' | 'quiet-crater';
export type UpgradeId = 'volatile-core' | 'rapid-servos' | 'reinforced-suit';

export interface PetDefinition {
  id: PetId;
  name: string;
  role: string;
  description: string;
  advantage: string;
  limitation: string;
  maxHp: number;
  moveSpeed: number;
  precision: number;
  damageMultiplier: number;
  damageReduction: number;
  luck: number;
}

export interface EquipmentDefinition {
  id: EquipmentId;
  name: string;
  category: '攻击武器' | '防御模块' | '部署装置';
  attackLanguage: string;
  description: string;
  tradeoff: string;
}

export interface RouteDefinition {
  id: RouteId;
  name: string;
  risk: string;
  description: string;
  reward: string;
  enemyHealthMultiplier: number;
  enemySpeedMultiplier: number;
  spawnRateMultiplier: number;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  benefit: string;
  cost: string;
}

export const PETS: readonly PetDefinition[] = Object.freeze([
  {
    id: 'cat-scout',
    name: '猫 · 瞭望员',
    role: '精准侦察',
    description: '稳定命中弱点，适合单发与远程武器。',
    advantage: '精准 82% · 伤害 +8%',
    limitation: '最大生命 -12',
    maxHp: 88,
    moveSpeed: 218,
    precision: 0.82,
    damageMultiplier: 1.08,
    damageReduction: 0,
    luck: 0.04,
  },
  {
    id: 'dog-warden',
    name: '犬 · 舱外卫士',
    role: '工程守护',
    description: '能承受更高压力，适合护盾与部署构筑。',
    advantage: '最大生命 +28 · 减伤 12%',
    limitation: '移动速度 -8%',
    maxHp: 128,
    moveSpeed: 193,
    precision: 0.68,
    damageMultiplier: 0.96,
    damageReduction: 0.12,
    luck: 0.02,
  },
  {
    id: 'rabbit-scavenger',
    name: '兔 · 拾荒航手',
    role: '幸运机动',
    description: '更容易发现密封物资箱，以机动换取容错。',
    advantage: '移动 +14% · 幸运 +22%',
    limitation: '最大生命 -20',
    maxHp: 80,
    moveSpeed: 240,
    precision: 0.7,
    damageMultiplier: 1,
    damageReduction: 0,
    luck: 0.22,
  },
]);

export const EQUIPMENT: readonly EquipmentDefinition[] = Object.freeze([
  {
    id: 'ember-repeater',
    name: '余烬连弩',
    category: '攻击武器',
    attackLanguage: '自动锁敌 · 稳定单射',
    description: '精确朝最近敌人射击；精准只改变伤害下限。',
    tradeoff: '稳定，但清群较慢',
  },
  {
    id: 'star-ring-blade',
    name: '星环刃',
    category: '攻击武器',
    attackLanguage: '实体环绕 · 近距切割',
    description: '两枚实体刃围绕宠物旋转，接触敌人时持续造成伤害。',
    tradeoff: '伤害直接，但需要贴近风险',
  },
  {
    id: 'twin-arc',
    name: '双弧短铳',
    category: '攻击武器',
    attackLanguage: '双发齐射 · 目标压制',
    description: '从身体两侧同时射出精准弹丸，适合对抗厚血目标。',
    tradeoff: '爆发更高，攻击间隔更长',
  },
  {
    id: 'pulse-coil',
    name: '脉冲线圈',
    category: '攻击武器',
    attackLanguage: '周期脉冲 · 近身清场',
    description: '周期释放扩散电弧，对身边多个敌人同时造成伤害。',
    tradeoff: '清群优秀，对远处目标无效',
  },
  {
    id: 'crystal-shield',
    name: '炽晶护盾',
    category: '防御模块',
    attackLanguage: '外置护盾 · 伤害缓冲',
    description: '占用一个外置装备槽，降低受到的接触伤害。',
    tradeoff: '生存提高，但少一件攻击武器',
  },
  {
    id: 'sentry-node',
    name: '折叠自动炮塔',
    category: '部署装置',
    attackLanguage: '定点部署 · 区域控制',
    description: '定时在当前位置展开炮塔，独立锁定附近目标。',
    tradeoff: '阵地战强，频繁转场时收益下降',
  },
]);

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

export function findPet(id: PetId): PetDefinition {
  return PETS.find((pet) => pet.id === id) ?? PETS[0];
}

export function findEquipment(id: EquipmentId): EquipmentDefinition {
  return EQUIPMENT.find((item) => item.id === id) ?? EQUIPMENT[0];
}

export function findRoute(id: RouteId): RouteDefinition {
  return ROUTES.find((route) => route.id === id) ?? ROUTES[0];
}

