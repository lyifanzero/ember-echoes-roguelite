import type { ArenaDefinition, ExpeditionDefinition, StageContractDefinition, StageDefinition } from '../core/contracts/content-schema';

export const ARENA: Readonly<ArenaDefinition> = Object.freeze({
  width: 960,
  height: 540,
  margin: 32,
});

export const A0_CONTRACT: Readonly<StageContractDefinition> = Object.freeze({
  durationSeconds: 180,
  initialEnemies: 5,
  enemyCapacity: 160,
  projectileCapacity: 256,
  spawnIntervalStart: 1.5,
  spawnIntervalFloor: 0.55,
});

export const A1_EXPEDITION_STAGES: readonly StageDefinition[] = Object.freeze([
  { stage: 1, name: '初次着陆', ecology: 'flora', rule: 'open', enemyKinds: ['scavenger', 'charger'], durationSeconds: 42, eliteChance: 0, canExtract: false, boss: false, difficulty: 'standard' },
  { stage: 2, name: '裂隙回收站', ecology: 'machine', rule: 'obstacles', enemyKinds: ['scavenger', 'charger', 'ranger', 'elite'], durationSeconds: 52, eliteChance: 0.3, canExtract: true, boss: false, difficulty: 'standard' },
  { stage: 3, name: '监守者核心', ecology: 'boss', rule: 'boss', enemyKinds: ['boss'], durationSeconds: 96, eliteChance: 0, canExtract: false, boss: true, difficulty: 'veteran' },
]);

export const FULL_EXPEDITION_STAGES: readonly StageDefinition[] = Object.freeze([
  { stage: 1, name: '初次着陆', ecology: 'flora', rule: 'open', enemyKinds: ['scavenger', 'charger'], durationSeconds: 42, eliteChance: 0, canExtract: false, boss: false, difficulty: 'standard' },
  { stage: 2, name: '裂隙边缘', ecology: 'machine', rule: 'obstacles', enemyKinds: ['scavenger', 'charger', 'ranger'], durationSeconds: 48, eliteChance: 0, canExtract: false, boss: false, difficulty: 'standard' },
  { stage: 3, name: '失控回收站', ecology: 'reactor', rule: 'hazard', enemyKinds: ['scavenger', 'charger', 'ranger', 'support'], durationSeconds: 54, eliteChance: 0.12, canExtract: true, boss: false, difficulty: 'standard' },
  { stage: 4, name: '温室深处', ecology: 'flora', rule: 'open', enemyKinds: ['scavenger', 'ranger', 'juggernaut'], durationSeconds: 58, eliteChance: 0.16, canExtract: false, boss: false, difficulty: 'veteran' },
  { stage: 5, name: '冻结船坞', ecology: 'machine', rule: 'slow', enemyKinds: ['charger', 'ranger', 'juggernaut', 'support'], durationSeconds: 62, eliteChance: 0.2, canExtract: false, boss: false, difficulty: 'veteran' },
  { stage: 6, name: '通讯阵列', ecology: 'relay', rule: 'support', enemyKinds: ['ranger', 'support', 'juggernaut'], durationSeconds: 66, eliteChance: 0.25, canExtract: true, boss: false, difficulty: 'veteran' },
  { stage: 7, name: '灰烬峡谷', ecology: 'waste', rule: 'narrow', enemyKinds: ['charger', 'juggernaut', 'ranger', 'support'], durationSeconds: 70, eliteChance: 0.3, canExtract: false, boss: false, difficulty: 'brutal' },
  { stage: 8, name: '红线矿坑', ecology: 'reactor', rule: 'hazard', enemyKinds: ['scavenger', 'charger', 'juggernaut', 'elite'], durationSeconds: 74, eliteChance: 0.34, canExtract: false, boss: false, difficulty: 'brutal' },
  { stage: 9, name: '监守外环', ecology: 'relay', rule: 'open', enemyKinds: ['ranger', 'support', 'juggernaut', 'elite'], durationSeconds: 78, eliteChance: 0.4, canExtract: false, boss: false, difficulty: 'nightmare' },
  { stage: 10, name: '监守核心', ecology: 'boss', rule: 'boss', enemyKinds: ['boss'], durationSeconds: 96, eliteChance: 0, canExtract: true, boss: true, difficulty: 'nightmare' },
]);

export const A1_EXPEDITION: Readonly<ExpeditionDefinition> = Object.freeze({
  id: 'a1-three-stage',
  name: 'A1 三战远征',
  stages: A1_EXPEDITION_STAGES,
});

export const FULL_EXPEDITION: Readonly<ExpeditionDefinition> = Object.freeze({
  id: 'full-ten-stage',
  name: '完整十关远征',
  stages: FULL_EXPEDITION_STAGES,
});

// The playable client uses the A1 contract until the vertical slice passes validation.
export const ACTIVE_EXPEDITION = A1_EXPEDITION;
