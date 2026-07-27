import type { EnemyDefinition } from '../core/contracts/content-schema';

export const ENEMIES: readonly EnemyDefinition[] = Object.freeze([
  {
    id: 'scavenger',
    name: '持续追逐拾荒兽',
    maxHp: 34,
    radius: 15,
    speed: 72,
    contactDamage: 6,
  },
  {
    id: 'charger',
    name: '冲锋预警兽',
    maxHp: 70,
    radius: 21,
    speed: 46,
    dashSpeed: 330,
    contactDamage: 12,
    triggerDistance: 250,
    windupSeconds: 0.68,
    dashSeconds: 0.42,
    recoverSeconds: 0.82,
  },
]);

