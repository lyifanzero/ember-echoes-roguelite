import type { AchievementId, CargoId, DifficultyId, EnemyId, EquipmentId, FurnitureId, HomeSlotId, PetId, RoomId, RoomPointId, RouteId, TrophyId, UpgradeId, WallAnchorId } from './ids';

export type EnemyBehavior = 'chaser' | 'charger' | 'ranger' | 'juggernaut' | 'support' | 'elite' | 'boss';
export type WeaponLevel = 1 | 2 | 3 | 4 | 5;
export type WeaponSpecialization = 'a' | 'b';
export type EquipmentFamily = 'precision' | 'close-area' | 'defense' | 'deployment';
export type SkillOfferRole = 'general' | 'equipment-synergy' | 'new-direction';
export type RouteSceneTheme =
  | 'scrap-lanes'
  | 'rift-veins'
  | 'crater-rings'
  | 'growth-cells'
  | 'relay-traces'
  | 'reactor-leaks'
  | 'ash-strata'
  | 'ice-fractures'
  | 'dock-bays'
  | 'canyon-strata'
  | 'signal-rings'
  | 'boss-concentric';
export type HomeFurnitureInteraction = 'sleep' | 'observe' | 'play' | 'listen';
export type HomePetAnimationState = 'idle' | 'walk' | 'sleep' | 'observe' | 'play' | 'listen' | 'react';
export type HomePetReactionContext = 'idle' | 'sleep' | 'observe' | 'play' | 'listen' | 'social';

export interface HomePetAnimationClipDefinition {
  state: HomePetAnimationState;
  frameCount: number;
  framesPerSecond: number;
  playback: 'loop' | 'once';
  directionMode: 'three-row-mirror' | 'none';
}

export interface HomePetAnimationSetDefinition {
  petId: PetId;
  source: 'procedural-placeholder' | 'sprite-atlas';
  atlasKey: string;
  frameWidth: number;
  frameHeight: number;
  anchorX: number;
  anchorY: number;
  renderScale: number;
  clips: readonly HomePetAnimationClipDefinition[];
}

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
  families: readonly EquipmentFamily[];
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
  summonWindupSeconds?: number;
  summonLimit?: number;
  summonKind?: EnemyId;
  slamRange?: number;
  slamDamage?: number;
  slamWindupSeconds?: number;
  slamRecoverSeconds?: number;
  slamCooldownSeconds?: number;
  elite?: boolean;
  boss?: boolean;
  phaseThresholds?: readonly number[];
  aimedTelegraphSeconds?: number;
  burstTelegraphSeconds?: number;
  burstProjectileCount?: number;
  burstDamageMultiplier?: number;
  dashSpeed?: number;
  triggerDistance?: number;
  windupSeconds?: number;
  dashSeconds?: number;
  recoverSeconds?: number;
}

export interface RouteDefinition {
  id: RouteId;
  name: string;
  sceneTheme: RouteSceneTheme;
  risk: string;
  description: string;
  reward: string;
  clearCargoId: CargoId;
  enemyHealthMultiplier: number;
  enemySpeedMultiplier: number;
  spawnRateMultiplier: number;
  enemyKindWeights?: Readonly<Partial<Record<EnemyId, number>>>;
  experienceMultiplier?: number;
  healingChanceMultiplier?: number;
  eliteTimingMultiplier?: number;
  clearCargoBonus?: number;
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

export interface ExpeditionDefinition {
  id: 'a1-three-stage' | 'full-ten-stage';
  name: string;
  stages: readonly StageDefinition[];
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
  role: SkillOfferRole;
  synergyFamilies?: readonly EquipmentFamily[];
  equipmentDamageFamilies?: readonly EquipmentFamily[];
  effects: Readonly<{
    maxHpFlat?: number;
    moveSpeedMultiplier?: number;
    damageMultiplier?: number;
    fireRateMultiplier?: number;
    damageReductionFlat?: number;
    equipmentDamageMultiplier?: number;
    healOnKill?: number;
    lowHealthThreshold?: number;
    lowHealthDamageMultiplier?: number;
  }>;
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
  layer: 'floor' | 'wall';
  category: 'decoration' | 'display' | 'pet-interactive';
  footprint: { width: number; height: number };
  displaySlots: number;
  interaction: HomeFurnitureInteraction | null;
}

export interface FurnitureRecipeDefinition {
  furnitureId: FurnitureId;
  costs: readonly { cargoId: CargoId; quantity: number }[];
  unlockHint: string;
}

export interface HomeTrophyDefinition {
  id: TrophyId;
  name: string;
  description: string;
  unlockHint: string;
  sourceType: 'boss' | 'achievement' | 'expedition' | 'research';
  sourceId: string;
  visualVariant: string;
  unlock:
    | { kind: 'boss-victory' }
    | { kind: 'achievement'; achievementId: AchievementId }
    | { kind: 'route-return'; routeId: RouteId };
}

export interface RoomActivityPointDefinition {
  id: RoomPointId;
  x: number;
  y: number;
  kind: 'idle' | HomeFurnitureInteraction;
  links: readonly RoomPointId[];
  purpose?: 'general' | 'social';
  furnitureId?: FurnitureId;
}

export interface RoomTemplateDefinition {
  id: RoomId;
  name: string;
  gridWidth: number;
  gridHeight: number;
  entrancePointId: RoomPointId;
  wallAnchors: readonly { id: WallAnchorId; x: number; y: number }[];
  activityPoints: readonly RoomActivityPointDefinition[];
}

export interface HomeRoomStyleDefinition {
  id: import('./ids').HomeRoomStyleId;
  name: string;
  description: string;
  unlockHint: string;
  unlock: { kind: 'default' } | { kind: 'trophy'; trophyId: TrophyId };
  visual: Readonly<{
    shell: readonly [number, number, number, number];
    floor: readonly [number, number, number, number];
    line: readonly [number, number, number, number];
    accent: readonly [number, number, number, number];
    motif: 'bulkhead' | 'signal' | 'constellation' | 'core';
  }>;
}
