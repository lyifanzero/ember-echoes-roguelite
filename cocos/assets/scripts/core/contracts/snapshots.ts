import type { AchievementId, CargoId, DifficultyId, EquipmentId, EnemyId, GameModeId, PetId, RouteId, UpgradeId } from './ids';
import type { EnemyPhase, ProjectileFaction } from '../types';

export interface Vec2Snapshot {
  x: number;
  y: number;
}

export interface PlayerSnapshot extends Vec2Snapshot {
  radius: number;
  hp: number;
  maxHp: number;
  invulnerability: number;
}

export interface EnemySnapshot extends Vec2Snapshot {
  id: number;
  kind: EnemyId;
  phase: EnemyPhase;
  radius: number;
  hp: number;
  maxHp: number;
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
}

export interface BuildSnapshot {
  selectedPet: PetId;
  selectedEquipment: readonly EquipmentId[];
  upgrades: readonly UpgradeId[];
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
  victory: boolean;
  records: readonly StageRecordSnapshot[];
}

export interface ProfileSnapshot {
  cargoStored: number;
  placedFurniture: readonly { slotId: string; furnitureId: string }[];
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
