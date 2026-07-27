import type { ArenaDefinition, StageContractDefinition } from '../core/contracts/content-schema';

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

