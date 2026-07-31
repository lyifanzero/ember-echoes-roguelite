import type { AudioCueId, EnemyId, EquipmentId } from './ids';
import type { ProjectileFaction } from '../types';

export type DropKind = 'sealed-cargo';
export type RunResult = 'victory' | 'defeat' | 'extracted';

export type GameEvent =
  | { type: 'combat.started'; stage: number; seed: number }
  | { type: 'combat.hit'; x: number; y: number; damage: number; enemyId: number; enemyKind: EnemyId; weaponId: EquipmentId; sourceId: number }
  | { type: 'weapon.fired'; weaponId: EquipmentId; sourceId: number; faction: ProjectileFaction; x: number; y: number }
  | { type: 'enemy.killed'; enemyId: number; enemyKind: EnemyId; x: number; y: number }
  | { type: 'elite.killed'; enemyId: number; chestId: string }
  | { type: 'boss.phase-changed'; phase: number }
  | { type: 'player.damaged'; amount: number }
  | { type: 'drop.spawned'; dropId: string; dropKind: DropKind }
  | { type: 'stage.cleared'; stage: number }
  | { type: 'cargo.changed' }
  | { type: 'run.ended'; result: RunResult }
  | { type: 'audio.requested'; cueId: AudioCueId };
