import type { CargoId, DifficultyId, DropId, EquipmentId, FurnitureId, GameModeId, HomeSlotId, PetId, RewardId, RouteId, SkillId, UpgradeId } from './ids';

export type GameCommand =
  | { type: 'screen.open'; screen: 'title' | 'home' | 'pet-select' }
  | { type: 'mode.select'; modeId: GameModeId }
  | { type: 'difficulty.select'; difficultyId: DifficultyId }
  | { type: 'pet.select'; petId: PetId }
  | { type: 'loadout.toggle'; equipmentId: EquipmentId }
  | { type: 'run.start' }
  | { type: 'run.restart-stage' }
  | { type: 'run.skip-stage' }
  | { type: 'run.extract' }
  | { type: 'combat.move'; x: number; y: number }
  | { type: 'combat.tick'; deltaSeconds: number }
  | { type: 'combat.collect'; dropId: DropId }
  | { type: 'upgrade.choose'; upgradeId: UpgradeId }
  | { type: 'skill.choose'; skillId: SkillId }
  | { type: 'equipment.acquire'; equipmentId: EquipmentId; rewardId?: RewardId }
  | { type: 'equipment.merge'; instanceId: number }
  | { type: 'equipment.replace'; slotIndex: number; equipmentId: EquipmentId }
  | { type: 'equipment.abandon'; instanceId: number }
  | { type: 'equipment.specialize'; instanceId: number; specialization: 'a' | 'b' }
  | { type: 'equipment.overclock'; instanceId: number; enabled: boolean }
  | { type: 'cargo.choose'; rewardId: RewardId; cargoId: CargoId }
  | { type: 'cargo.replace'; rewardId: RewardId; cargoId: CargoId; slotIndex: number }
  | { type: 'cargo.protect'; slotIndex: number }
  | { type: 'settlement.continue' }
  | { type: 'route.choose'; routeId: RouteId }
  | { type: 'home.place'; furnitureId: FurnitureId; slotId: HomeSlotId }
  | { type: 'home.remove'; slotId: HomeSlotId };
