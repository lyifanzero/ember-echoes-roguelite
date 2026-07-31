import type { UpgradeDefinition, WeaponProgressionDefinition } from '../core/contracts/content-schema';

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

export const WEAPON_PROGRESSIONS: readonly WeaponProgressionDefinition[] = Object.freeze([
  {
    equipmentId: 'ember-repeater',
    levelBenefits: ['获得稳定追踪单射', '射击间隔缩短', '选择猎杀弩臂或分叉弩匣', '深化已选专精', '选择红线索敌超频或稳定满级'],
    specializations: [
      { id: 'a', name: '猎杀弩臂', benefit: '连续命中同一目标积累弱点引爆', cost: '换目标会失去进度' },
      { id: 'b', name: '分叉弩匣', benefit: '每轮额外锁定另一名敌人', cost: '单发威力降低' },
    ],
    overclock: { name: '红线索敌', benefit: '持续锁定逐步加快射击', cost: '目标死亡后重新校准' },
  },
  {
    equipmentId: 'twin-arc',
    levelBenefits: ['获得双侧精准齐射', '双侧弹丸伤害提高', '选择交叉火控或侧翼警戒', '深化已选专精', '选择全向齐射超频或稳定满级'],
    specializations: [
      { id: 'a', name: '交叉火控', benefit: '两门侧炮允许夹击同一目标', cost: '转向和换目标变慢' },
      { id: 'b', name: '侧翼警戒', benefit: '增加射击方向并优先不同目标', cost: '每门炮威力降低' },
    ],
    overclock: { name: '全向齐射', benefit: '每数轮发动一次全区域弹幕', cost: '齐射后所有侧炮停机散热' },
  },
  {
    equipmentId: 'star-ring-blade',
    levelBenefits: ['获得两枚实体环刃', '环刃伤害提高', '选择贴身绞盘或彗尾外环', '深化已选专精', '选择离心失控超频或稳定满级'],
    specializations: [
      { id: 'a', name: '贴身绞盘', benefit: '缩小半径并提高转速', cost: '必须更靠近敌群' },
      { id: 'b', name: '彗尾外环', benefit: '扩大半径并增加环刃数量', cost: '单次伤害降低' },
    ],
    overclock: { name: '离心失控', benefit: '移动积累离心值并强化环刃', cost: '停下后收益迅速衰减' },
  },
  {
    equipmentId: 'pulse-coil',
    levelBenefits: ['获得周期脉冲', '脉冲伤害提高', '选择内爆聚焦或星落阵列', '深化已选专精', '选择回声脉冲超频或稳定满级'],
    specializations: [
      { id: 'a', name: '内爆聚焦', benefit: '减少目标数并重复打击高威胁目标', cost: '充能更久' },
      { id: 'b', name: '星落阵列', benefit: '增加锁定数并产生余波', cost: '单目标伤害降低' },
    ],
    overclock: { name: '回声脉冲', benefit: '延迟后重复本轮脉冲', cost: '结束后进入更长充能期' },
  },
  {
    equipmentId: 'rift-railgun',
    levelBenefits: ['获得贯穿重炮', '充能伤害提高', '选择针点核心或断层炮口', '深化已选专精', '选择奇点电容超频或稳定满级'],
    specializations: [
      { id: 'a', name: '针点核心', benefit: '优先高威胁目标并提高贯穿伤害', cost: '弹道更窄且充能延长' },
      { id: 'b', name: '断层炮口', benefit: '贯穿终点产生裂隙爆炸', cost: '直击伤害降低' },
    ],
    overclock: { name: '奇点电容', benefit: '满充能射击留下持续裂隙', cost: '蓄力时移动变慢' },
  },
  {
    equipmentId: 'slag-shotgun',
    levelBenefits: ['获得近程扇面弹丸', '弹丸伤害提高', '选择收束枪口或破阵弹鼓', '深化已选专精', '选择循环倾泻超频或稳定满级'],
    specializations: [
      { id: 'a', name: '收束枪口', benefit: '减少弹丸并获得近距贯穿', cost: '横向覆盖变窄' },
      { id: 'b', name: '破阵弹鼓', benefit: '扩大扇面并强化击退', cost: '距离衰减更快' },
    ],
    overclock: { name: '循环倾泻', benefit: '连续快速打出三轮霰弹', cost: '结束后长装填' },
  },
  {
    equipmentId: 'forge-sprayer',
    levelBenefits: ['获得持续火焰喷射', '灼烧伤害提高', '选择切割焰流或野火阀门', '深化已选专精', '选择压力红区超频或稳定满级'],
    specializations: [
      { id: 'a', name: '切割焰流', benefit: '变成长而窄的火舌并强化灼烧', cost: '转向追踪变慢' },
      { id: 'b', name: '野火阀门', benefit: '移动时留下短时燃烧区', cost: '直接命中伤害降低' },
    ],
    overclock: { name: '压力红区', benefit: '持续喷射逐渐提高射程与威力', cost: '过热会停机' },
  },
  {
    equipmentId: 'arc-coil',
    levelBenefits: ['获得连锁电弧', '电弧伤害提高', '选择接地回路或电网扩张', '深化已选专精', '选择风暴线圈超频或稳定满级'],
    specializations: [
      { id: 'a', name: '接地回路', benefit: '未使用跃迁折返主目标', cost: '最大连锁距离缩短' },
      { id: 'b', name: '电网扩张', benefit: '增加跃迁次数并标记受电敌人', cost: '每次跃迁衰减更明显' },
    ],
    overclock: { name: '风暴线圈', benefit: '附近敌人越多充能越快', cost: '单一目标时充能更慢' },
  },
  {
    equipmentId: 'sentry-node',
    levelBenefits: ['获得自动炮塔', '炮塔伤害提高', '选择锚定平台或前线节点', '深化已选专精', '选择危险控制区超频或稳定满级'],
    specializations: [
      { id: 'a', name: '锚定平台', benefit: '保留一座长寿命高射程炮塔', cost: '部署冷却显著延长' },
      { id: 'b', name: '前线节点', benefit: '允许多座短寿命轻炮塔', cost: '单座射程和威力降低' },
    ],
    overclock: { name: '危险控制区', benefit: '留在控制圈内时炮塔高速开火', cost: '离开后炮塔加速损耗' },
  },
]);
