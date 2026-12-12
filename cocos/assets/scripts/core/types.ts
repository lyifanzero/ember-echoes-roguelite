import type { DropId, DropKind, EnemyId, EnemyPhase, EquipmentId, PetId, SkillId } from './contracts/ids';

export interface Vec2Value {
  x: number;
  y: number;
}

export interface InputState extends Vec2Value {}

export type EnemyKind = EnemyId;
export type EnemySpawnEdge = 'none' | 'top' | 'right' | 'bottom' | 'left';
export type ProjectileFaction = 'player' | 'enemy';
export type PetRuleEffect = 'hunter-lock' | 'repair-overdrive' | 'rhythm-repeat';
export type BossAttackPattern = 'none' | 'aimed-shot' | 'radial-burst';
export type EnemyTelegraphKind = 'charger-windup' | 'juggernaut-slam' | 'support-summon';
export type PlayerDamageKind = 'contact' | 'charger-dash' | 'juggernaut-slam' | 'enemy-projectile' | 'boss-aimed-shot' | 'boss-radial-burst' | 'environment';
export type EquipmentEffectKind = 'pulse-wave' | 'flame-cone' | 'arc-discharge' | 'fracture-blast';

export interface PlayerDamageSource extends Vec2Value {
  kind: PlayerDamageKind;
  enemyId: number | null;
  enemyKind: EnemyKind | null;
}

export interface PlayerDamageRecord extends PlayerDamageSource {
  amount: number;
  atElapsed: number;
}

export interface DamageSourceTotal {
  kind: PlayerDamageKind;
  enemyKind: EnemyKind | null;
  damage: number;
  hits: number;
}

export interface PlayerState extends Vec2Value {
  radius: number;
  hp: number;
  maxHp: number;
  invulnerability: number;
  petRuleMeter: number;
  repairEnergy: number;
}

export interface EnemyState extends Vec2Value {
  active: boolean;
  arenaBounded: boolean;
  id: number;
  kind: EnemyKind;
  phase: EnemyPhase;
  radius: number;
  hp: number;
  maxHp: number;
  spawnEdge: EnemySpawnEdge;
  spawnRevealRemaining: number;
  speed: number;
  contactDamage: number;
  contactCooldown: number;
  phaseTimer: number;
  vx: number;
  vy: number;
  orbitHitCooldown: number;
  orbitHitCooldowns: Record<number, number>;
  attackCooldown: number;
  summonCooldown: number;
  summonCount: number;
  phaseIndex: number;
  telegraphRemaining: number;
  telegraphDuration: number;
  bossAttackPattern: BossAttackPattern;
  bossAttackSequence: number;
  telegraphTargetX: number;
  telegraphTargetY: number;
  telegraphRadius: number;
}

export interface ProjectileState extends Vec2Value {
  active: boolean;
  id: number;
  weaponId: EquipmentId;
  sourceId: number;
  equipmentInstanceId: number;
  faction: ProjectileFaction;
  playerDamageKind: PlayerDamageKind | null;
  sourceEnemyKind: EnemyKind | null;
  pierceRemaining: number;
  hitEnemyIds: number[];
  radius: number;
  vx: number;
  vy: number;
  damage: number;
  splashRadius: number;
  splashDamageMultiplier: number;
  remainingLife: number;
}

export interface CombatStats {
  elapsed: number;
  kills: number;
  shotsFired: number;
  hits: number;
  damageDealt: number;
  damageTaken: number;
  equipmentContributions?: EquipmentContribution[];
}

export interface EquipmentContribution {
  equipmentInstanceId: number;
  equipmentId: EquipmentId;
  damage: number;
  hits: number;
  kills: number;
  preventedDamage: number;
  mitigatedHits: number;
}

export interface EquipmentDefenseSource {
  equipmentInstanceId: number;
  equipmentId: EquipmentId;
  damageReduction: number;
}

export interface TurretState extends Vec2Value {
  id: number;
  equipmentInstanceId: number;
  cooldown: number;
  remainingLife: number;
}

export interface DropState extends Vec2Value {
  id: DropId;
  kind: DropKind;
  amount: number;
  remainingLife: number;
}

export type CombatEvent =
  | { type: 'shot'; x: number; y: number; weaponId: EquipmentId; sourceId: number; faction: ProjectileFaction }
  | { type: 'hit'; x: number; y: number; damage: number; lethal: boolean; enemyId: number; enemyKind: EnemyKind; weaponId: EquipmentId; sourceId: number }
  | { type: 'enemy-killed'; x: number; y: number; enemyId: number; enemyKind: EnemyKind; weaponId: EquipmentId; sourceId: number }
  | { type: 'elite-spawned'; x: number; y: number; enemyId: number }
  | { type: 'elite-killed'; x: number; y: number; enemyId: number; enemyKind: EnemyKind; sourceId: number; chestId: string }
  | { type: 'boss-phase-changed'; x: number; y: number; enemyId: number; enemyKind: EnemyKind; phase: number }
  | { type: 'boss-attack-telegraphed'; x: number; y: number; enemyId: number; pattern: Exclude<BossAttackPattern, 'none'>; duration: number }
  | { type: 'enemy-attack-telegraphed'; x: number; y: number; enemyId: number; enemyKind: EnemyKind; kind: EnemyTelegraphKind; duration: number }
  | { type: 'pet-rule-ready'; petId: PetId }
  | { type: 'pet-rule-triggered'; petId: PetId; effect: PetRuleEffect; equipmentId: EquipmentId }
  | { type: 'skill-triggered'; skillId: SkillId; effect: 'kill-repair' | 'critical-enter'; amount: number; x: number; y: number }
  | { type: 'player-hit'; damage: number; source: PlayerDamageSource }
  | { type: 'drop-spawned'; dropId: DropId; dropKind: DropKind; x: number; y: number }
  | { type: 'drop-collected'; dropId: DropId; dropKind: DropKind; amount: number }
  | { type: 'equipment-effect'; effect: EquipmentEffectKind; equipmentId: EquipmentId; equipmentInstanceId: number; x: number; y: number; targetX: number; targetY: number; radius: number };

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
  damageReductionWithoutEquipment?: number;
  equipmentDefenseSources?: EquipmentDefenseSource[];
  equipmentDamageMultipliers?: Partial<Record<EquipmentId, number>>;
  healOnKill?: number;
  lowHealthThreshold?: number;
  lowHealthDamageMultiplier?: number;
  equipment?: EquipmentId[];
  enemyHealthMultiplier?: number;
  enemySpeedMultiplier?: number;
  spawnRateMultiplier?: number;
  experienceMultiplier?: number;
  healingChanceMultiplier?: number;
  enemyKinds?: EnemyKind[];
  eliteEverySeconds?: number;
  boss?: boolean;
  equipmentProgression?: Partial<Record<EquipmentId, EquipmentProgression>>;
  equipmentInstances?: CombatEquipmentInstance[];
  equipmentStatsResolved?: boolean;
  petId?: PetId;
}

export interface EquipmentProgression {
  level: 1 | 2 | 3 | 4 | 5;
  specialization: 'a' | 'b' | null;
  overclocked: boolean;
}

export interface CombatEquipmentInstance extends EquipmentProgression {
  instanceId: number;
  equipmentId: EquipmentId;
}
