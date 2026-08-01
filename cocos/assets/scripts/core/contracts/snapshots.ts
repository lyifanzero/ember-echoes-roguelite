import type { AchievementId, BossPhase, CargoId, DifficultyId, DropId, DropKind, EnemyId, EnemyPhase, EquipmentId, EquipmentSource, FurnitureId, GameModeId, HomeSlotId, PetId, RewardId, RouteId, SkillId, UpgradeId } from './ids';
import type { ProjectileFaction } from '../types';

export interface Vec2Snapshot {
  x: number;
  y: number;
}

export interface PlayerSnapshot extends Vec2Snapshot {
  radius: number;
  hp: number;
  maxHp: number;
  invulnerability: number;
  petRuleMeter: number;
  repairEnergy: number;
}

export interface EnemySnapshot extends Vec2Snapshot {
  id: number;
  kind: EnemyId;
  phase: EnemyPhase;
  radius: number;
  hp: number;
  maxHp: number;
  telegraphRemaining: number;
}

export interface ProjectileSnapshot extends Vec2Snapshot {
  id: number;
  faction: ProjectileFaction;
  radius: number;
  vx: number;
  vy: number;
}

export interface TurretSnapshot extends Vec2Snapshot {
  id: number;
  remainingLife: number;
}

export interface CombatStatsSnapshot {
  elapsed: number;
  kills: number;
  shotsFired: number;
  hits: number;
  damageDealt: number;
  damageTaken: number;
}

export interface CombatPerformanceSnapshot {
  peakEnemyCount: number;
  peakProjectileCount: number;
  enemyPoolRejections: number;
  projectilePoolRejections: number;
}

export interface CombatSnapshot {
  player: PlayerSnapshot;
  enemies: readonly EnemySnapshot[];
  projectiles: readonly ProjectileSnapshot[];
  turrets: readonly TurretSnapshot[];
  orbitBlades: readonly Vec2Snapshot[];
  stats: CombatStatsSnapshot;
  durationSeconds: number;
  enemyCount: number;
  projectileCount: number;
  equipment: readonly EquipmentId[];
  drops: readonly DropSnapshot[];
  boss: BossSnapshot | null;
  elitePresent: boolean;
  performance: CombatPerformanceSnapshot;
}

export interface DropSnapshot extends Vec2Snapshot {
  id: DropId;
  kind: DropKind;
  remainingLife: number;
}

export interface BossSnapshot {
  phase: BossPhase;
  telegraphRemaining: number;
}

export interface EquipmentSlotSnapshot {
  slotIndex: number;
  instanceId: number;
  equipmentId: EquipmentId;
  level: 1 | 2 | 3 | 4 | 5;
  specialization: 'a' | 'b' | null;
  overclocked: boolean;
  source: EquipmentSource;
}

export interface BuildStatSourceSnapshot {
  stat: 'max-hp' | 'move-speed' | 'precision' | 'damage' | 'fire-rate' | 'damage-reduction' | 'luck';
  source: 'pet' | 'upgrade' | 'equipment' | 'skill';
  sourceId: PetId | UpgradeId | EquipmentId | SkillId;
  value: number;
}

export interface BuildStatsSnapshot {
  maxHp: number;
  moveSpeed: number;
  precision: number;
  damageMultiplier: number;
  fireRateMultiplier: number;
  damageReduction: number;
  luck: number;
  sources: readonly BuildStatSourceSnapshot[];
}

export interface BuildSnapshot {
  selectedPet: PetId;
  selectedEquipment: readonly EquipmentId[];
  upgrades: readonly UpgradeId[];
  equipmentSlots: readonly (EquipmentSlotSnapshot | null)[];
  stats: BuildStatsSnapshot;
}

export interface StageRecordSnapshot {
  stage: number;
  kills: number;
  damageTaken: number;
  cargo: string;
}

export interface RunSnapshot {
  screen: 'title' | 'home' | 'pet-select' | 'loadout' | 'combat' | 'settlement' | 'route' | 'result';
  mode: GameModeId;
  difficulty: DifficultyId;
  stage: number;
  route: RouteId;
  routeChoices: readonly RouteId[];
  routeSeed: number;
  cargoCount: number;
  cargoHold: CargoHoldSnapshot;
  experience: number;
  experienceToNextLevel: number;
  level: number;
  skillPoints: number;
  pendingRewards: readonly PendingRewardSnapshot[];
  canExtract: boolean;
  cargoCommitted: boolean;
  victory: boolean;
  records: readonly StageRecordSnapshot[];
}

export interface CargoItemSnapshot {
  id: CargoId;
  quantity: number;
  slots: 1 | 2;
  secure: boolean;
}

export interface CargoHoldSnapshot {
  capacity: number;
  secureCapacity: number;
  usedSlots: number;
  usedSecureSlots: number;
  items: readonly CargoItemSnapshot[];
}

export type PendingRewardSnapshot =
  | { id: RewardId; kind: 'experience-level-up'; choices: readonly SkillId[] }
  | { id: RewardId; kind: 'equipment-chest'; choices: readonly EquipmentId[]; elite: boolean }
  | { id: RewardId; kind: 'sealed-cargo'; choices: readonly CargoId[]; elite: boolean };

export interface ProfileSnapshot {
  cargoStored: number;
  placedFurniture: readonly { slotId: HomeSlotId; furnitureId: FurnitureId }[];
  ownedFurniture: readonly FurnitureId[];
  cargoInventory?: readonly { id: CargoId; quantity: number }[];
  unlockedPets?: readonly PetId[];
  unlockedEquipment?: readonly EquipmentId[];
  achievements?: readonly AchievementId[];
  difficultyCompletions?: readonly DifficultyId[];
  research?: ResearchSnapshot;
}

export interface ResearchSnapshot {
  runsCompleted: number;
  weaponsSeen: readonly EquipmentId[];
  petsCompleted: readonly PetId[];
  discoveredCargo: readonly CargoId[];
}

export interface AppSnapshot {
  version: number;
  screen: RunSnapshot['screen'];
  mode: GameModeId;
  run: RunSnapshot;
  build: BuildSnapshot;
  profile: ProfileSnapshot;
  combat: CombatSnapshot | null;
}
