import type { AudioCueId, DropId, DropKind, EnemyId, EquipmentId, RewardId, SkillId } from './ids';
import type { ProjectileFaction } from '../types';

export type RunResult = 'victory' | 'defeat' | 'extracted';

export type GameEvent =
  | { type: 'combat.started'; stage: number; seed: number }
  | { type: 'combat.hit'; x: number; y: number; damage: number; enemyId: number; enemyKind: EnemyId; weaponId: EquipmentId; sourceId: number }
  | { type: 'weapon.fired'; weaponId: EquipmentId; sourceId: number; faction: ProjectileFaction; x: number; y: number }
  | { type: 'enemy.killed'; enemyId: number; enemyKind: EnemyId; x: number; y: number }
  | { type: 'elite.killed'; enemyId: number; chestId: string }
  | { type: 'boss.phase-changed'; phase: number }
  | { type: 'player.damaged'; amount: number }
  | { type: 'drop.spawned'; dropId: DropId; dropKind: DropKind }
  | { type: 'drop.collected'; dropId: DropId; dropKind: DropKind }
  | { type: 'player.healed'; amount: number }
  | { type: 'experience.gained'; amount: number; total: number }
  | { type: 'level.up'; level: number }
  | { type: 'skill.chosen'; skillId: SkillId; level: number }
  | { type: 'equipment.changed'; instanceId?: number }
  | { type: 'reward.pending'; rewardId: RewardId; kind: 'experience-level-up' | 'equipment-chest' | 'sealed-cargo' }
  | { type: 'reward.resolved'; rewardId: RewardId }
  | { type: 'stage.cleared'; stage: number }
  | { type: 'cargo.changed' }
  | { type: 'run.ended'; result: RunResult }
  | { type: 'audio.requested'; cueId: AudioCueId };
