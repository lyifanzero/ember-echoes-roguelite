import type { CargoId, DifficultyId, DropId, EquipmentId, FurnitureId, FurnitureInstanceId, GameModeId, HomeLayoutId, HomeRoomStyleId, PetId, RewardId, RoomPointId, RouteId, SkillId, TrophyId, WallAnchorId } from './ids';

export type HomeCommand =
  | { type: 'home.edit-begin' }
  | { type: 'home.edit-commit' }
  | { type: 'home.edit-cancel' }
  | { type: 'home.edit-undo' }
  | { type: 'home.edit-redo' }
  | { type: 'home.layout-switch'; layoutId: HomeLayoutId }
  | { type: 'home.room-style-select'; styleId: HomeRoomStyleId }
  | { type: 'home.furniture-place'; instanceId: FurnitureInstanceId; x: number; y: number; layer: 'floor' | 'wall'; anchorId: WallAnchorId | null }
  | { type: 'home.furniture-move'; instanceId: FurnitureInstanceId; x: number; y: number; anchorId: WallAnchorId | null }
  | { type: 'home.furniture-preview'; instanceId: FurnitureInstanceId; x: number; y: number; layer: 'floor' | 'wall'; anchorId: WallAnchorId | null; moving: boolean }
  | { type: 'home.furniture-preview-clear' }
  | { type: 'home.furniture-rotate'; instanceId: FurnitureInstanceId }
  | { type: 'home.furniture-withdraw'; instanceId: FurnitureInstanceId }
  | { type: 'home.furniture-craft'; furnitureId: FurnitureId }
  | { type: 'home.recipe-track'; furnitureId: FurnitureId | null }
  | { type: 'home.trophy-display'; trophyId: TrophyId; furnitureInstanceId: FurnitureInstanceId; slotIndex: number }
  | { type: 'home.trophy-replace'; trophyId: TrophyId; furnitureInstanceId: FurnitureInstanceId; slotIndex: number }
  | { type: 'home.trophy-remove'; furnitureInstanceId: FurnitureInstanceId; slotIndex: number }
  | { type: 'home.pet-select'; petId: PetId }
  | { type: 'home.pet-react'; petId?: PetId }
  | { type: 'home.pet-use'; pointId: RoomPointId; petId?: PetId }
  | { type: 'home.tick'; deltaSeconds: number };

export type GameCommand =
  | { type: 'screen.open'; screen: 'title' | 'home' | 'pet-select' }
  | { type: 'screen.back-preparation' }
  | { type: 'settings.audio-enabled'; enabled: boolean }
  | { type: 'settings.music-volume'; volume: number }
  | { type: 'settings.sfx-volume'; volume: number }
  | { type: 'mode.select'; modeId: GameModeId }
  | { type: 'difficulty.select'; difficultyId: DifficultyId }
  | { type: 'pet.select'; petId: PetId }
  | { type: 'loadout.toggle'; equipmentId: EquipmentId }
  | { type: 'run.start' }
  | { type: 'run.restart-stage' }
  | { type: 'run.skip-stage' }
  | { type: 'run.extract' }
  | { type: 'combat.pause' }
  | { type: 'combat.resume' }
  | { type: 'combat.move'; x: number; y: number }
  | { type: 'combat.tick'; deltaSeconds: number }
  | { type: 'combat.collect'; dropId: DropId }
  | { type: 'skill.choose'; rewardId: RewardId; skillId: SkillId }
  | { type: 'equipment.acquire'; equipmentId: EquipmentId; rewardId: RewardId }
  | { type: 'equipment.reward-calibrate'; equipmentId: EquipmentId; rewardId: RewardId; instanceId: number }
  | { type: 'equipment.reward-replace'; equipmentId: EquipmentId; rewardId: RewardId; slotIndex: number }
  | { type: 'equipment.reward-specialize'; equipmentId: EquipmentId; rewardId: RewardId; instanceId: number; specialization: 'a' | 'b' }
  | { type: 'equipment.reward-overclock'; equipmentId: EquipmentId; rewardId: RewardId; instanceId: number; enabled: boolean }
  | { type: 'equipment.reward-abandon'; rewardId: RewardId }
  | { type: 'cargo.choose'; rewardId: RewardId; cargoId: CargoId }
  | { type: 'cargo.replace'; rewardId: RewardId; cargoId: CargoId; slotIndex: number }
  | { type: 'cargo.reward-abandon'; rewardId: RewardId }
  | { type: 'cargo.protect'; slotIndex: number }
  | { type: 'settlement.continue' }
  | { type: 'route.choose'; routeId: RouteId }
  | HomeCommand;
