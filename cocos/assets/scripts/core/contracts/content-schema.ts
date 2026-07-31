import type { AchievementId, CargoId, DifficultyId, EnemyId, EquipmentId, FurnitureId, HomeSlotId, PetId, RouteId, UpgradeId } from './ids';

export type EnemyBehavior = 'chaser' | 'charger' | 'ranger' | 'juggernaut' | 'support' | 'elite' | 'boss';
export type WeaponLevel = 1 | 2 | 3 | 4 | 5;
export type WeaponSpecialization = 'a' | 'b';

export interface PetDefinition {
  id: PetId;
  name: string;
  role: string;
  description: string;
  advantage: string;
  limitation: string;
  maxHp: number;
  moveSpeed: number;
  precision: number;
  damageMultiplier: number;
  damageReduction: number;
  luck: number;
  advantages: readonly [string, string];
  rule: string;
  builds: readonly [string, string];
  unlockHint: string;
}

export interface EquipmentDefinition {
  id: EquipmentId;
  name: string;
  category: '攻击武器' | '防御模块' | '部署装置';
  attackLanguage: string;
  description: string;
  tradeoff: string;
}

export interface CombatWeaponDefinition extends EquipmentDefinition {
  readonly kind: 'repeater' | 'orbit-blade' | 'twin-arc' | 'pulse-coil' | 'shield' | 'sentry' | 'railgun' | 'shotgun' | 'sprayer' | 'arc-coil';
  readonly levelCap?: WeaponLevel;
  readonly specializations?: readonly { id: WeaponSpecialization; name: string; benefit: string; cost: string }[];
  readonly overclock?: { name: string; benefit: string; cost: string };
}

export interface EnemyDefinition {
  id: EnemyId;
  name: string;
  behavior: EnemyBehavior;
  maxHp: number;
  radius: number;
  speed: number;
  contactDamage: number;
  preferredRange?: number;
  attackInterval?: number;
  projectileSpeed?: number;
  projectileDamage?: number;
  projectileLife?: number;
  summonInterval?: number;
  summonKind?: EnemyId;
  elite?: boolean;
  boss?: boolean;
  phaseThresholds?: readonly number[];
  dashSpeed?: number;
  triggerDistance?: number;
  windupSeconds?: number;
  dashSeconds?: number;
  recoverSeconds?: number;
}

export interface RouteDefinition {
  id: RouteId;
  name: string;
  risk: string;
  description: string;
  reward: string;
  enemyHealthMultiplier: number;
  enemySpeedMultiplier: number;
  spawnRateMultiplier: number;
  ecology?: string;
  rule?: string;
  rewardTier?: number;
  canExtract?: boolean;
}

export interface CargoDefinition {
  id: CargoId;
  name: string;
  rarity: 'common' | 'rare' | 'unique' | 'relic';
  slots: 1 | 2;
  stackable: boolean;
  purpose: 'furniture' | 'unlock' | 'display' | 'research';
}

export interface StageDefinition {
  stage: number;
  name: string;
  ecology: string;
  rule: string;
  enemyKinds: readonly EnemyId[];
  durationSeconds: number;
  eliteChance: number;
  canExtract: boolean;
  boss: boolean;
  difficulty: DifficultyId;
}

export interface AchievementDefinition {
  id: AchievementId;
  name: string;
  description: string;
  reward: PetId | EquipmentId | CargoId | null;
}

export interface DifficultyDefinition {
  id: DifficultyId;
  name: string;
  enemyHealthMultiplier: number;
  enemySpeedMultiplier: number;
  spawnRateMultiplier: number;
  description: string;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  benefit: string;
  cost: string;
}

export interface WeaponProgressionDefinition {
  equipmentId: EquipmentId;
  levelBenefits: readonly string[];
  specializations: readonly { id: 'a' | 'b'; name: string; benefit: string; cost: string }[];
  overclock: { name: string; benefit: string; cost: string };
}

export interface ArenaDefinition {
  width: number;
  height: number;
  margin: number;
}

export interface StageContractDefinition {
  durationSeconds: number;
  initialEnemies: number;
  enemyCapacity: number;
  projectileCapacity: number;
  spawnIntervalStart: number;
  spawnIntervalFloor: number;
}

export interface FurnitureDefinition {
  id: FurnitureId;
  name: string;
  slotId: HomeSlotId;
  description: string;
}
