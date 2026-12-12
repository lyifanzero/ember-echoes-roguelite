import type { AudioCueId, CargoId, DropId, DropKind, EnemyId, EquipmentId, FurnitureId, FurnitureInstanceId, HomeLayoutId, HomeRoomStyleId, PetId, RewardId, RoomPointId, SkillId, TrophyId } from './ids';
import type { BossAttackPattern, EnemyTelegraphKind, EquipmentEffectKind, PetRuleEffect, PlayerDamageSource, ProjectileFaction } from '../types';

export type RunResult = 'victory' | 'defeat' | 'extracted';

export type GameEvent =
  | { type: 'combat.started'; stage: number; seed: number }
  | { type: 'combat.paused' }
  | { type: 'combat.resumed' }
  | { type: 'combat.hit'; x: number; y: number; damage: number; lethal: boolean; enemyId: number; enemyKind: EnemyId; weaponId: EquipmentId; sourceId: number }
  | { type: 'weapon.fired'; weaponId: EquipmentId; sourceId: number; faction: ProjectileFaction; x: number; y: number }
  | { type: 'equipment.effect'; effect: EquipmentEffectKind; equipmentId: EquipmentId; equipmentInstanceId: number; x: number; y: number; targetX: number; targetY: number; radius: number }
  | { type: 'enemy.killed'; enemyId: number; enemyKind: EnemyId; x: number; y: number }
  | { type: 'elite.entered'; enemyId: number; x: number; y: number }
  | { type: 'elite.killed'; enemyId: number; chestId: string }
  | { type: 'boss.phase-changed'; phase: number }
  | { type: 'boss.attack-telegraphed'; pattern: Exclude<BossAttackPattern, 'none'>; duration: number }
  | { type: 'enemy.attack-telegraphed'; enemyId: number; enemyKind: EnemyId; kind: EnemyTelegraphKind; duration: number; x: number; y: number }
  | { type: 'pet.rule-ready'; petId: PetId }
  | { type: 'pet.rule-triggered'; petId: PetId; effect: PetRuleEffect; equipmentId: EquipmentId }
  | { type: 'skill.triggered'; skillId: SkillId; effect: 'kill-repair' | 'critical-enter'; amount: number; x: number; y: number }
  | { type: 'player.damaged'; amount: number; source: PlayerDamageSource }
  | { type: 'drop.spawned'; dropId: DropId; dropKind: DropKind }
  | { type: 'drop.collected'; dropId: DropId; dropKind: DropKind; x: number; y: number }
  | { type: 'player.healed'; amount: number }
  | { type: 'experience.gained'; amount: number; total: number }
  | { type: 'level.up'; level: number }
  | { type: 'skill.chosen'; skillId: SkillId; stacks: number }
  | { type: 'skill.reward-resolved'; rewardId: RewardId; feedback: import('./snapshots').SkillRewardFeedbackSnapshot }
  | { type: 'equipment.changed'; instanceId?: number }
  | { type: 'equipment.unlocked'; equipmentId: EquipmentId }
  | { type: 'equipment.reward-resolved'; rewardId: RewardId; feedback: import('./snapshots').EquipmentRewardFeedbackSnapshot }
  | { type: 'reward.pending'; rewardId: RewardId; kind: 'experience-level-up' | 'equipment-chest' | 'sealed-cargo' }
  | { type: 'reward.resolved'; rewardId: RewardId }
  | { type: 'cargo.reward-resolved'; rewardId: RewardId; action: 'added'; cargoId: CargoId; addedQuantity: 1 }
  | { type: 'cargo.reward-resolved'; rewardId: RewardId; action: 'stacked'; cargoId: CargoId; addedQuantity: 1 }
  | { type: 'cargo.reward-resolved'; rewardId: RewardId; action: 'replaced'; cargoId: CargoId; addedQuantity: 1; removedCargoId: CargoId; removedQuantity: number }
  | { type: 'cargo.reward-resolved'; rewardId: RewardId; action: 'abandoned'; selectedCargoId: CargoId | null; candidateCargoIds: readonly CargoId[] }
  | { type: 'cargo.protected'; feedback: import('./snapshots').CargoProtectionFeedbackSnapshot }
  | { type: 'stage.cleared'; stage: number }
  | { type: 'cargo.changed' }
  | { type: 'run.ended'; result: RunResult }
  | { type: 'home.layout-changed'; action: 'begin' | 'commit' | 'cancel' | 'undo' | 'redo' | 'place' | 'move' | 'rotate' | 'withdraw'; instanceId?: FurnitureInstanceId }
  | { type: 'home.layout-switched'; layoutId: HomeLayoutId }
  | { type: 'home.room-style-selected'; styleId: HomeRoomStyleId }
  | { type: 'home.furniture-crafted'; furnitureId: FurnitureId; instanceId: FurnitureInstanceId }
  | { type: 'home.recipe-tracked'; furnitureId: FurnitureId | null }
  | { type: 'home.trophy-unlocked'; trophyId: TrophyId; sourceType: 'boss' | 'achievement' | 'expedition' | 'research'; sourceId: string }
  | { type: 'home.trophy-displayed'; trophyId: TrophyId; furnitureInstanceId: FurnitureInstanceId; slotIndex: number }
  | { type: 'home.trophy-replaced'; trophyId: TrophyId; replacedTrophyId: TrophyId; furnitureInstanceId: FurnitureInstanceId; slotIndex: number }
  | { type: 'home.trophy-removed'; trophyId: TrophyId; furnitureInstanceId: FurnitureInstanceId; slotIndex: number }
  | { type: 'home.pet-selected'; petId: PetId }
  | { type: 'home.pet-reacted'; petId: PetId }
  | { type: 'home.pet-directed'; petId: PetId; pointId: RoomPointId }
  | { type: 'audio.requested'; cueId: AudioCueId };
