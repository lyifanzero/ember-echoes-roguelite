import type { CombatWeaponDefinition, EquipmentDefinition } from '../core/contracts/content-schema';

export const EQUIPMENT: readonly EquipmentDefinition[] = Object.freeze([
  {
    id: 'ember-repeater',
    name: '余烬连弩',
    category: '攻击武器',
    attackLanguage: '自动锁敌 · 稳定单射',
    description: '精确朝最近敌人射击；精准只改变伤害下限。',
    tradeoff: '稳定，但清群较慢',
    families: ['precision'],
  },
  {
    id: 'star-ring-blade',
    name: '星环刃',
    category: '攻击武器',
    attackLanguage: '实体环绕 · 近距切割',
    description: '两枚实体刃围绕宠物旋转，接触敌人时持续造成伤害。',
    tradeoff: '伤害直接，但需要贴近风险',
    families: ['close-area'],
  },
  {
    id: 'twin-arc',
    name: '双弧短铳',
    category: '攻击武器',
    attackLanguage: '双发齐射 · 目标压制',
    description: '从身体两侧同时射出精准弹丸，适合对抗厚血目标。',
    tradeoff: '爆发更高，攻击间隔更长',
    families: ['precision'],
  },
  {
    id: 'pulse-coil',
    name: '脉冲线圈',
    category: '攻击武器',
    attackLanguage: '周期脉冲 · 近身清场',
    description: '周期释放扩散电弧，对身边多个敌人同时造成伤害。',
    tradeoff: '清群优秀，对远处目标无效',
    families: ['close-area'],
  },
  {
    id: 'crystal-shield',
    name: '炽晶护盾',
    category: '防御模块',
    attackLanguage: '外置护盾 · 伤害缓冲',
    description: '占用一个外置装备槽，降低受到的接触伤害。',
    tradeoff: '生存提高，但少一件攻击武器',
    families: ['defense'],
  },
  {
    id: 'sentry-node',
    name: '折叠自动炮塔',
    category: '部署装置',
    attackLanguage: '定点部署 · 区域控制',
    description: '定时在当前位置展开炮塔，独立锁定附近目标。',
    tradeoff: '阵地战强，频繁转场时收益下降',
    families: ['deployment'],
  },
  {
    id: 'rift-railgun',
    name: '裂隙轨道枪',
    category: '攻击武器',
    attackLanguage: '超远程贯穿 · 重炮充能',
    description: '自动锁定高威胁目标并贯穿沿途敌人。',
    tradeoff: '充能慢，害怕侧翼包围',
    families: ['precision'],
  },
  {
    id: 'slag-shotgun',
    name: '铸渣霰弹器',
    category: '攻击武器',
    attackLanguage: '近距离爆发 · 扇面清群',
    description: '向最近目标方向发射扇面弹丸。',
    tradeoff: '距离增加后效率快速下降',
    families: ['close-area'],
  },
  {
    id: 'forge-sprayer',
    name: '熔炉喷射器',
    category: '攻击武器',
    attackLanguage: '短程持续 · 火焰压制',
    description: '持续追踪近处敌群，维持站位即可输出。',
    tradeoff: '瞬间爆发和远程处理较弱',
    families: ['close-area'],
  },
  {
    id: 'arc-coil',
    name: '电弧线圈',
    category: '攻击武器',
    attackLanguage: '连锁电弧 · 密集清场',
    description: '从最近目标开始在附近敌人间跳跃。',
    tradeoff: '附近目标不足时浪费跃迁次数',
    families: ['close-area'],
  },
]);

export const EMBER_REPEATER: CombatWeaponDefinition & {
  attackInterval: number;
  projectileSpeed: number;
  projectileLife: number;
  projectileRadius: number;
  range: number;
  damageMin: number;
  damageMax: number;
} = Object.freeze({
  ...EQUIPMENT[0],
  kind: 'repeater',
  attackInterval: 0.38,
  projectileSpeed: 660,
  projectileLife: 1.35,
  projectileRadius: 5,
  range: 620,
  damageMin: 10,
  damageMax: 18,
});

export const STAR_RING_BLADE: CombatWeaponDefinition & {
  bladeCount: number;
  radius: number;
  bladeRadius: number;
  angularSpeed: number;
  damage: number;
  repeatHitInterval: number;
} = Object.freeze({
  ...EQUIPMENT[1],
  kind: 'orbit-blade',
  bladeCount: 2,
  radius: 76,
  bladeRadius: 12,
  angularSpeed: 3.4,
  damage: 9,
  repeatHitInterval: 0.32,
});

export const TWIN_ARC: CombatWeaponDefinition & {
  attackInterval: number;
  projectileSpeed: number;
  projectileLife: number;
  projectileRadius: number;
  range: number;
  damage: number;
  muzzleOffset: number;
} = Object.freeze({
  ...EQUIPMENT[2],
  kind: 'twin-arc',
  attackInterval: 0.82,
  projectileSpeed: 590,
  projectileLife: 1.25,
  projectileRadius: 5,
  range: 560,
  damage: 12,
  muzzleOffset: 11,
});

export const PULSE_COIL: CombatWeaponDefinition & {
  attackInterval: number;
  radius: number;
  damage: number;
} = Object.freeze({
  ...EQUIPMENT[3],
  kind: 'pulse-coil',
  attackInterval: 2.8,
  radius: 150,
  damage: 22,
});

export const SENTRY_NODE: CombatWeaponDefinition & {
  deployInterval: number;
  lifetime: number;
  maximumCount: number;
  attackInterval: number;
  range: number;
  projectileSpeed: number;
  damage: number;
} = Object.freeze({
  ...EQUIPMENT[5],
  kind: 'sentry',
  deployInterval: 12,
  lifetime: 18,
  maximumCount: 2,
  attackInterval: 0.72,
  range: 340,
  projectileSpeed: 520,
  damage: 9,
});

export const RIFT_RAILGUN: CombatWeaponDefinition & {
  kind: 'railgun'; attackInterval: number; projectileSpeed: number; projectileLife: number;
  projectileRadius: number; range: number; damage: number; pierce: number;
} = Object.freeze({
  ...EQUIPMENT[6], kind: 'railgun', attackInterval: 2.1, projectileSpeed: 820,
  projectileLife: 1.5, projectileRadius: 7, range: 760, damage: 42, pierce: 3,
});

export const SLAG_SHOTGUN: CombatWeaponDefinition & {
  kind: 'shotgun'; attackInterval: number; projectileSpeed: number; projectileLife: number;
  projectileRadius: number; range: number; damage: number; pelletCount: number; spread: number;
} = Object.freeze({
  ...EQUIPMENT[7], kind: 'shotgun', attackInterval: 1.05, projectileSpeed: 530,
  projectileLife: 0.72, projectileRadius: 4, range: 300, damage: 7, pelletCount: 5, spread: 0.22,
});

export const FORGE_SPRAYER: CombatWeaponDefinition & {
  kind: 'sprayer'; attackInterval: number; range: number; damage: number; cone: number;
} = Object.freeze({
  ...EQUIPMENT[8], kind: 'sprayer', attackInterval: 0.16, range: 190, damage: 3.5, cone: 0.5,
});

export const ARC_COIL: CombatWeaponDefinition & {
  kind: 'arc-coil'; attackInterval: number; range: number; damage: number; jumps: number; falloff: number;
} = Object.freeze({
  ...EQUIPMENT[9], kind: 'arc-coil', attackInterval: 1.4, range: 230, damage: 18, jumps: 4, falloff: 0.72,
});
