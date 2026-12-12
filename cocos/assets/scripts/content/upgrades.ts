import type { UpgradeDefinition, WeaponProgressionDefinition } from '../core/contracts/content-schema';

export const UPGRADES: readonly UpgradeDefinition[] = Object.freeze([
  {
    id: 'volatile-core',
    name: '不稳定弹芯',
    description: '把安全余量换成更强的武器输出。',
    benefit: '所有伤害 +18%',
    cost: '最大生命 -10',
    role: 'general',
    effects: { damageMultiplier: 1.18, maxHpFlat: -10 },
  },
  {
    id: 'rapid-servos',
    name: '过载伺服',
    description: '加快武器循环，但沉重结构会拖慢脚步。',
    benefit: '攻击速度 +16%',
    cost: '移动速度 -7%',
    role: 'general',
    effects: { fireRateMultiplier: 1.16, moveSpeedMultiplier: 0.93 },
  },
  {
    id: 'reinforced-suit',
    name: '加固舱外服',
    description: '用火力预算换取继续深入的容错。',
    benefit: '减伤 +12% · 最大生命 +12',
    cost: '所有伤害 -8%',
    role: 'general',
    effects: { damageReductionFlat: 0.12, maxHpFlat: 12, damageMultiplier: 0.92 },
  },
  {
    id: 'hunter-synchronizer',
    name: '猎杀同步器',
    description: '把火控集中到精准弹道家族，强化远程单体处理。',
    benefit: '精准家族伤害 +22%',
    cost: '最大生命 -6',
    role: 'equipment-synergy',
    synergyFamilies: ['precision'],
    effects: { equipmentDamageMultiplier: 1.22, maxHpFlat: -6 },
  },
  {
    id: 'proximity-inductor',
    name: '近域感应环',
    description: '扩大贴身装备的功率预算，以机动余量换清场强度。',
    benefit: '近域家族伤害 +18%',
    cost: '移动速度 -5%',
    role: 'equipment-synergy',
    synergyFamilies: ['close-area'],
    effects: { equipmentDamageMultiplier: 1.18, moveSpeedMultiplier: 0.95 },
  },
  {
    id: 'field-command-link',
    name: '阵地指挥链',
    description: '把护盾与部署装置接入同一防线协议。',
    benefit: '减伤 +5% · 阵地家族伤害 +18%',
    cost: '全局攻击速度 -6%',
    role: 'equipment-synergy',
    synergyFamilies: ['defense', 'deployment'],
    equipmentDamageFamilies: ['deployment'],
    effects: { equipmentDamageMultiplier: 1.18, damageReductionFlat: 0.05, fireRateMultiplier: 0.94 },
  },
  {
    id: 'salvage-repair-loop',
    name: '残骸维修回路',
    description: '每次击败敌人都回收少量结构完整度。',
    benefit: '每次击杀恢复 1.5 生命',
    cost: '最大生命 -5',
    role: 'new-direction',
    effects: { healOnKill: 1.5, maxHpFlat: -5 },
  },
  {
    id: 'critical-capacitor',
    name: '临界电容',
    description: '生命低于 40% 时释放储备功率，形成危险反打窗口。',
    benefit: '低生命时所有伤害 +30%',
    cost: '常态所有伤害 -5%',
    role: 'new-direction',
    effects: { lowHealthThreshold: 0.4, lowHealthDamageMultiplier: 1.3, damageMultiplier: 0.95 },
  },
]);

export const WEAPON_PROGRESSIONS: readonly WeaponProgressionDefinition[] = Object.freeze([
  {
    equipmentId: 'ember-repeater',
    levelBenefits: ['获得稳定追踪单射', '伤害 +10% · 射速 +4%', '选择猎杀弩臂或分叉弩匣', '伤害 +10% · 射速 +4%', '可启用红线索敌超频'],
    specializations: [
      { id: 'a', name: '猎杀弩臂', benefit: '单发伤害 +35%', cost: '射速 -18%' },
      { id: 'b', name: '分叉弩匣', benefit: '额外攻击另一目标，造成本次 60% 伤害', cost: '主弹伤害 -15%' },
    ],
    overclock: { name: '红线索敌', benefit: '射速 +35%', cost: '单发伤害 -12%' },
  },
  {
    equipmentId: 'twin-arc',
    levelBenefits: ['获得双侧精准齐射', '双侧弹丸伤害提高', '选择交叉火控或侧翼警戒', '深化已选专精', '选择全向齐射超频或稳定满级'],
    specializations: [
      { id: 'a', name: '交叉火控', benefit: '两发集中同一目标且伤害 +25%', cost: '射速 -10%' },
      { id: 'b', name: '侧翼警戒', benefit: '两发优先攻击不同目标', cost: '每发伤害 -18%' },
    ],
    overclock: { name: '全向齐射', benefit: '每轮增加两发弹丸', cost: '攻击间隔 +30%' },
  },
  {
    equipmentId: 'star-ring-blade',
    levelBenefits: ['获得两枚实体环刃', '环刃伤害提高', '选择贴身绞盘或彗尾外环', '深化已选专精', '选择离心失控超频或稳定满级'],
    specializations: [
      { id: 'a', name: '贴身绞盘', benefit: '伤害 +15% · 转速 +35%', cost: '环绕半径 -26%' },
      { id: 'b', name: '彗尾外环', benefit: '环绕半径 +32% · 增加一枚环刃', cost: '单次伤害 -20%' },
    ],
    overclock: { name: '离心失控', benefit: '伤害 +25% · 命中间隔 -22% · 转速 +20%', cost: '环绕半径 -10%' },
  },
  {
    equipmentId: 'pulse-coil',
    levelBenefits: ['获得周期脉冲', '脉冲伤害提高', '选择内爆聚焦或星落阵列', '深化已选专精', '选择回声脉冲超频或稳定满级'],
    specializations: [
      { id: 'a', name: '内爆聚焦', benefit: '脉冲伤害 +45%', cost: '半径 -27% · 充能 +20%' },
      { id: 'b', name: '星落阵列', benefit: '脉冲半径 +23%', cost: '伤害 -22%' },
    ],
    overclock: { name: '回声脉冲', benefit: '0.34 秒后追加一次 55% 伤害脉冲', cost: '充能 +32%' },
  },
  {
    equipmentId: 'crystal-shield',
    levelBenefits: ['获得 20% 伤害减免', '伤害减免 +2%', '选择堡垒晶格或轻量晶格', '伤害减免 +2%', '可启用临界护盾超频'],
    specializations: [
      { id: 'a', name: '堡垒晶格', benefit: '在当前校准上额外获得 10% 伤害减免', cost: '移动速度 -8%' },
      { id: 'b', name: '轻量晶格', benefit: '移动速度 +8%', cost: '当前伤害减免 -4%' },
    ],
    overclock: { name: '临界护盾', benefit: '额外获得 8% 伤害减免', cost: '最大生命 -12%' },
  },
  {
    equipmentId: 'rift-railgun',
    levelBenefits: ['获得贯穿重炮', '伤害 +10% · 充能速度 +4%', '选择针点核心或断层炮口', '伤害 +10% · 充能速度 +4%', '可启用奇点电容超频'],
    specializations: [
      { id: 'a', name: '针点核心', benefit: '伤害 +40% · 射程 +10% · 贯穿 +2', cost: '弹体半径 -25% · 充能 +25%' },
      { id: 'b', name: '断层炮口', benefit: '每次命中产生 80 半径、55% 伤害的裂隙爆炸', cost: '直击伤害 -20% · 贯穿 -1' },
    ],
    overclock: { name: '奇点电容', benefit: '伤害 +20% · 弹速 +25%', cost: '充能 +40%' },
  },
  {
    equipmentId: 'slag-shotgun',
    levelBenefits: ['获得近程扇面弹丸', '伤害 +10% · 射速 +4%', '选择收束枪口或破阵弹鼓', '伤害 +10% · 射速 +4%', '可启用循环倾泻超频'],
    specializations: [
      { id: 'a', name: '收束枪口', benefit: '单丸伤害 +60% · 贯穿 +1 · 射程 +10%', cost: '减少两枚弹丸 · 扇面 -45%' },
      { id: 'b', name: '破阵弹鼓', benefit: '增加四枚弹丸 · 扇面 +55%', cost: '单丸伤害 -35% · 射程 -18%' },
    ],
    overclock: { name: '循环倾泻', benefit: '增加五枚弹丸 · 单丸伤害 +25%', cost: '装填时间 +80%' },
  },
  {
    equipmentId: 'forge-sprayer',
    levelBenefits: ['获得持续火焰喷射', '伤害 +10% · 射速 +4%', '选择切割焰流或野火阀门', '伤害 +10% · 射速 +4%', '可启用压力红区超频'],
    specializations: [
      { id: 'a', name: '切割焰流', benefit: '伤害 +35% · 射程 +45%', cost: '扇面 -45% · 循环 +12%' },
      { id: 'b', name: '野火阀门', benefit: '扇面 +65% · 射程 +15% · 射速 +15%', cost: '直接伤害 -30%' },
    ],
    overclock: { name: '压力红区', benefit: '伤害 +50% · 射程 +30%', cost: '喷射循环 +60%' },
  },
  {
    equipmentId: 'arc-coil',
    levelBenefits: ['获得连锁电弧', '伤害 +10% · 射速 +4%', '选择接地回路或电网扩张', '伤害 +10% · 射速 +4%', '可启用风暴线圈超频'],
    specializations: [
      { id: 'a', name: '接地回路', benefit: '初始伤害 +40% · 跃迁保留 90% 伤害', cost: '跃迁 -2 · 连锁距离 -22%' },
      { id: 'b', name: '电网扩张', benefit: '跃迁 +3 · 连锁距离 +25%', cost: '初始伤害 -20% · 每跳仅保留 58%' },
    ],
    overclock: { name: '风暴线圈', benefit: '射速 +35% · 跃迁 +2', cost: '初始伤害 -15%' },
  },
  {
    equipmentId: 'sentry-node',
    levelBenefits: ['获得自动炮塔', '炮塔伤害提高', '选择锚定平台或前线节点', '深化已选专精', '选择危险控制区超频或稳定满级'],
    specializations: [
      { id: 'a', name: '锚定平台', benefit: '单塔伤害/射程 +35% · 寿命 +65%', cost: '仅保留一座 · 部署间隔 +45%' },
      { id: 'b', name: '前线节点', benefit: '最多三座 · 部署间隔 -58%', cost: '伤害 -30% · 射程 -22% · 寿命 -38%' },
    ],
    overclock: { name: '危险控制区', benefit: '炮塔射速 +50%', cost: '炮塔寿命 -30%' },
  },
]);
