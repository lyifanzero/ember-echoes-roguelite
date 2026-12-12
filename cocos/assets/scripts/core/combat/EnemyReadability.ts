import type { EnemyBehavior } from '../contracts/content-schema';
import type { EnemyId } from '../contracts/ids';

export type EnemySilhouette =
  | 'chaser-jaw'
  | 'charger-lance'
  | 'ranger-tripod'
  | 'juggernaut-block'
  | 'support-antenna'
  | 'elite-crown'
  | 'boss-multi-core';

export type EnemyColorToken = 'rust' | 'charge' | 'ranged' | 'armored' | 'support' | 'elite' | 'boss';

export interface EnemyPresentation {
  kind: EnemyId;
  label: string;
  role: EnemyBehavior;
  silhouette: EnemySilhouette;
  colorToken: EnemyColorToken;
  cue: string;
  hierarchy: 'normal' | 'elite' | 'boss';
  briefingPriority: number;
}

const PRESENTATIONS: Readonly<Record<EnemyId, EnemyPresentation>> = Object.freeze({
  scavenger: Object.freeze({ kind: 'scavenger', label: '追击拾荒兽', role: 'chaser', silhouette: 'chaser-jaw', colorToken: 'rust', cue: '持续贴近，保持走位', hierarchy: 'normal', briefingPriority: 100 }),
  charger: Object.freeze({ kind: 'charger', label: '冲锋预警兽', role: 'charger', silhouette: 'charger-lance', colorToken: 'charge', cue: '蓄力后沿锁定线突进', hierarchy: 'normal', briefingPriority: 500 }),
  ranger: Object.freeze({ kind: 'ranger', label: '远射兽', role: 'ranger', silhouette: 'ranger-tripod', colorToken: 'ranged', cue: '保持距离并发射敌弹', hierarchy: 'normal', briefingPriority: 300 }),
  juggernaut: Object.freeze({ kind: 'juggernaut', label: '重装震地兽', role: 'juggernaut', silhouette: 'juggernaut-block', colorToken: 'armored', cue: '红圈蓄力时离开，恢复期回身输出', hierarchy: 'normal', briefingPriority: 200 }),
  support: Object.freeze({ kind: 'support', label: '召唤支援兽', role: 'support', silhouette: 'support-antenna', colorToken: 'support', cue: '紫色召唤环完成前优先击破', hierarchy: 'normal', briefingPriority: 400 }),
  elite: Object.freeze({ kind: 'elite', label: '精英裂隙守卫', role: 'elite', silhouette: 'elite-crown', colorToken: 'elite', cue: '冲锋与远射复合威胁', hierarchy: 'elite', briefingPriority: 600 }),
  boss: Object.freeze({ kind: 'boss', label: '余烬看守', role: 'boss', silhouette: 'boss-multi-core', colorToken: 'boss', cue: '观察锁定射击与环形爆发', hierarchy: 'boss', briefingPriority: 700 }),
});

export function resolveEnemyPresentation(kind: EnemyId): EnemyPresentation {
  return PRESENTATIONS[kind];
}
