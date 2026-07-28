import type { EquipmentId, EnemyId, GameModeId, PetId, RouteId, UpgradeId } from './ids';
import type { EnemyPhase } from '../types';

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
  stage: number;
  route: RouteId;
  cargoCount: number;
  victory: boolean;
  records: readonly StageRecordSnapshot[];
}

export interface ProfileSnapshot {
  cargoStored: number;
  placedFurniture: readonly { slotId: string; furnitureId: string }[];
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
