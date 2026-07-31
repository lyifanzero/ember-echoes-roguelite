import type { DifficultyId, EquipmentId, FurnitureId, GameModeId, HomeSlotId, PetId, RouteId, UpgradeId } from './ids';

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
  | { type: 'upgrade.choose'; upgradeId: UpgradeId }
  | { type: 'settlement.continue' }
  | { type: 'route.choose'; routeId: RouteId }
  | { type: 'home.place'; furnitureId: FurnitureId; slotId: HomeSlotId }
  | { type: 'home.remove'; slotId: HomeSlotId };
