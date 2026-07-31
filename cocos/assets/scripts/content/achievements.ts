import type { AchievementDefinition, DifficultyDefinition } from '../core/contracts/content-schema';

export const ACHIEVEMENTS: readonly AchievementDefinition[] = Object.freeze([
  { id: 'first-extraction', name: '带货返航', description: '完成一次成功撤离。', reward: null },
  { id: 'pet-victory', name: '角色档案', description: '使用不同宠物完成远征。', reward: null },
  { id: 'no-damage', name: '无伤穿越', description: '不受伤完成一关。', reward: 'blueprint-chip' },
  { id: 'single-weapon', name: '单件方案', description: '只携带一类攻击武器完成一关。', reward: null },
  { id: 'elite-low-health', name: '临界反击', description: '低生命击败精英。', reward: 'hedgehog-ravager' },
  { id: 'four-weapon-types', name: '四种语言', description: '使用四类不同攻击语言完成远征。', reward: null },
  { id: 'brutal-clear', name: '残酷航线', description: '完成残酷难度远征。', reward: null },
  { id: 'nightmare-clear', name: '噩梦档案', description: '完成噩梦难度远征。', reward: 'fox-scholar' },
]);

export const DIFFICULTIES: readonly DifficultyDefinition[] = Object.freeze([
  { id: 'standard', name: '标准', enemyHealthMultiplier: 1, enemySpeedMultiplier: 1, spawnRateMultiplier: 1, description: '基础远征规则。' },
  { id: 'veteran', name: '老兵', enemyHealthMultiplier: 1.16, enemySpeedMultiplier: 1.05, spawnRateMultiplier: 1.08, description: '敌人更耐久，刷新更紧密。' },
  { id: 'brutal', name: '残酷', enemyHealthMultiplier: 1.32, enemySpeedMultiplier: 1.1, spawnRateMultiplier: 1.16, description: '精英节奏和风险奖励同时提高。' },
  { id: 'nightmare', name: '噩梦', enemyHealthMultiplier: 1.5, enemySpeedMultiplier: 1.16, spawnRateMultiplier: 1.24, description: '最高风险的研究档案挑战。' },
]);
