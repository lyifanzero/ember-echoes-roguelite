import type { EnemyId, EquipmentId } from './contracts/ids';

export interface Vec2Value {
  x: number;
  y: number;
}

export interface InputState extends Vec2Value {}

export type EnemyKind = EnemyId;
export type EnemyPhase = 'approach' | 'windup' | 'dash' | 'recover' | 'ranged' | 'support' | 'phase-one' | 'phase-two' | 'defeated';
export type ProjectileFaction = 'player' | 'enemy';

export interface PlayerState extends Vec2Value {
  radius: number;
  hp: number;
  maxHp: number;
  invulnerability: number;
}

export interface EnemyState extends Vec2Value {
  active: boolean;
  id: number;
  kind: EnemyKind;
  phase: EnemyPhase;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  contactDamage: number;
  contactCooldown: number;
  phaseTimer: number;
  vx: number;
  vy: number;
  orbitHitCooldown: number;
  attackCooldown: number;
  summonCooldown: number;
  phaseIndex: number;
  telegraphRemaining: number;
}

export interface ProjectileState extends Vec2Value {
  active: boolean;
  id: number;
  weaponId: EquipmentId;
  sourceId: number;
  faction: ProjectileFaction;
  pierceRemaining: number;
  hitEnemyIds: number[];
  radius: number;
  vx: number;
  vy: number;
  damage: number;
  remainingLife: number;
}

export interface CombatStats {
  elapsed: number;
  kills: number;
  shotsFired: number;
  hits: number;
  damageDealt: number;
  damageTaken: number;
}

export interface TurretState extends Vec2Value {
  id: number;
  cooldown: number;
  remainingLife: number;
}

export type CombatEvent =
  | { type: 'shot'; x: number; y: number; weaponId: EquipmentId; sourceId: number; faction: ProjectileFaction }
  | { type: 'hit'; x: number; y: number; damage: number; enemyId: number; enemyKind: EnemyKind; weaponId: EquipmentId; sourceId: number }
  | { type: 'enemy-killed'; x: number; y: number; enemyId: number; enemyKind: EnemyKind; weaponId: EquipmentId; sourceId: number }
  | { type: 'elite-killed'; x: number; y: number; enemyId: number; enemyKind: EnemyKind; sourceId: number; chestId: string }
  | { type: 'boss-phase-changed'; x: number; y: number; enemyId: number; enemyKind: EnemyKind; phase: number }
  | { type: 'player-hit'; damage: number };

export interface CombatOptions {
  autoSpawn?: boolean;
  seed?: number;
  enemyCapacity?: number;
  projectileCapacity?: number;
  durationSeconds?: number;
  maxHp?: number;
  moveSpeed?: number;
  precision?: number;
  damageMultiplier?: number;
  fireRateMultiplier?: number;
  damageReduction?: number;
  equipment?: EquipmentId[];
  enemyHealthMultiplier?: number;
  enemySpeedMultiplier?: number;
  spawnRateMultiplier?: number;
  enemyKinds?: EnemyKind[];
  eliteEverySeconds?: number;
  boss?: boolean;
}
