import type { EnemyId, EquipmentId, FurnitureId, HomeSlotId, PetId, RouteId, UpgradeId } from './ids';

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
  readonly kind: 'repeater' | 'orbit-blade' | 'twin-arc' | 'pulse-coil' | 'shield' | 'sentry';
}

export interface EnemyDefinition {
  id: EnemyId;
  name: string;
  maxHp: number;
  radius: number;
  speed: number;
  contactDamage: number;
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
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  benefit: string;
  cost: string;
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

