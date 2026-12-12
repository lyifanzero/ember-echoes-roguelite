import type { AchievementId, BossPhase, CargoId, DifficultyId, DropId, DropKind, EnemyId, EnemyPhase, EquipmentId, EquipmentSource, FurnitureId, FurnitureInstanceId, GameModeId, HomeLayoutId, HomeSlotId, PetId, RewardId, RoomId, RoomPointId, RouteId, SkillId, TrophyId, UpgradeId, WallAnchorId } from './ids';
import type { HomeFurnitureInteraction, HomePetAnimationState, HomePetReactionContext } from './content-schema';
import type { BossAttackPattern, DamageSourceTotal, EnemySpawnEdge, EquipmentContribution, PlayerDamageKind, PlayerDamageRecord, ProjectileFaction } from '../types';
import type { AudioSettingsState } from '../AudioSettings';
import type { SpawnPressurePhase } from '../combat/SpawnPressure';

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
  petRuleReady: boolean;
  petRuleTriggers: number;
}

export interface EnemySnapshot extends Vec2Snapshot {
  id: number;
  kind: EnemyId;
  phase: EnemyPhase;
  radius: number;
  hp: number;
  maxHp: number;
  spawnEdge: EnemySpawnEdge;
  spawnRevealRemaining: number;
  telegraphRemaining: number;
  telegraphDuration: number;
  bossAttackPattern: BossAttackPattern;
  telegraphTargetX: number;
  telegraphTargetY: number;
  telegraphRadius: number;
}

export interface ProjectileSnapshot extends Vec2Snapshot {
  id: number;
  weaponId: EquipmentId;
  sourceId: number;
  equipmentInstanceId: number;
  faction: ProjectileFaction;
  playerDamageKind: PlayerDamageKind | null;
  sourceEnemyKind: EnemyId | null;
  radius: number;
  damage: number;
  splashRadius: number;
  vx: number;
  vy: number;
}

export interface TurretSnapshot extends Vec2Snapshot {
  id: number;
  equipmentInstanceId: number;
  specialization: 'a' | 'b' | null;
  overclocked: boolean;
  remainingLife: number;
}

export interface OrbitBladeSnapshot extends Vec2Snapshot {
  equipmentInstanceId: number;
  specialization: 'a' | 'b' | null;
  overclocked: boolean;
}

export interface CombatStatsSnapshot {
  elapsed: number;
  kills: number;
  shotsFired: number;
  hits: number;
  damageDealt: number;
  damageTaken: number;
  equipmentContributions: readonly EquipmentContribution[];
}

export interface CombatPerformanceSnapshot {
  peakEnemyCount: number;
  peakProjectileCount: number;
  enemyPoolRejections: number;
  projectilePoolRejections: number;
}

export interface CombatPrimaryTargetSnapshot {
  enemyId: number;
  mode: 'weapon-target' | 'hunter-lock';
  equipmentId: EquipmentId | null;
  focusProgress: number | null;
}

export interface SpawnPressureSnapshot {
  phase: SpawnPressurePhase;
  progress: number;
  intervalSeconds: number | null;
  nextSpawnSeconds: number | null;
}

export interface CombatSnapshot {
  player: PlayerSnapshot;
  enemies: readonly EnemySnapshot[];
  projectiles: readonly ProjectileSnapshot[];
  turrets: readonly TurretSnapshot[];
  orbitBlades: readonly OrbitBladeSnapshot[];
  stats: CombatStatsSnapshot;
  durationSeconds: number;
  enemyCount: number;
  projectileCount: number;
  primaryTarget: CombatPrimaryTargetSnapshot | null;
  spawnPressure: SpawnPressureSnapshot;
  equipment: readonly EquipmentId[];
  drops: readonly DropSnapshot[];
  boss: BossSnapshot | null;
  elitePresent: boolean;
  eliteEncounter: {
    state: 'not-planned' | 'scheduled' | 'active' | 'resolved';
    arrivalSeconds: number | null;
  };
  performance: CombatPerformanceSnapshot;
  damageSources: readonly DamageSourceTotal[];
  lastDamage: PlayerDamageRecord | null;
}

export interface DropSnapshot extends Vec2Snapshot {
  id: DropId;
  kind: DropKind;
  remainingLife: number;
}

export interface BossSnapshot {
  phase: BossPhase;
  telegraphRemaining: number;
  attackPattern: BossAttackPattern;
  targetX: number;
  targetY: number;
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
  stat: 'max-hp' | 'move-speed' | 'precision' | 'damage' | 'fire-rate' | 'damage-reduction' | 'luck' | 'equipment-damage' | 'heal-on-kill' | 'low-health-damage';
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
  healOnKill: number;
  lowHealthThreshold: number;
  lowHealthDamageMultiplier: number;
  equipmentDamageMultipliers: readonly { equipmentId: EquipmentId; multiplier: number }[];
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
  routeId: RouteId;
  kills: number;
  damageTaken: number;
  cargo: string;
  outcome: 'cleared' | 'defeat';
  dominantThreat: DamageSourceTotal | null;
  finalHit: PlayerDamageRecord | null;
  equipmentContributions: readonly EquipmentContribution[];
  performance: CombatPerformanceSnapshot;
  securedCargoRetained: number;
  riskCargoLost: number;
}

export type RunOutcome = 'active' | 'victory' | 'defeat' | 'extracted';

export interface RunSnapshot {
  screen: 'title' | 'home' | 'pet-select' | 'loadout' | 'combat' | 'pause' | 'settlement' | 'route' | 'result';
  mode: GameModeId;
  difficulty: DifficultyId;
  stage: number;
  finalStage: number;
  extractionStages: readonly number[];
  route: RouteId;
  routeChoices: readonly RouteId[];
  replay: ReplaySummarySnapshot;
  routeSeed: number;
  cargoCount: number;
  cargoHold: CargoHoldSnapshot;
  extractionDecision: ExtractionDecisionSnapshot;
  experience: number;
  experienceToNextLevel: number;
  level: number;
  skillPoints: number;
  pendingRewards: readonly PendingRewardSnapshot[];
  canExtract: boolean;
  cargoCommitted: boolean;
  outcome: RunOutcome;
  records: readonly StageRecordSnapshot[];
}

export interface ExtractionDecisionSnapshot {
  checkpoint: boolean;
  canChoose: boolean;
  extractQuantity: number;
  securedQuantity: number;
  atRiskQuantity: number;
  securedSlots: number;
  atRiskSlots: number;
  nextStage: number | null;
}

export interface ExpeditionHomeProgressSnapshot {
  newlyCraftableOnExtraction: readonly FurnitureId[];
  newlyCraftableOnBossVictory: readonly FurnitureId[];
  bossReward: {
    cargoId: CargoId;
    quantity: number;
    blockedByCapacity: boolean;
  };
}

export interface ReplaySummarySnapshot {
  version: 3;
  mode: GameModeId;
  difficulty: DifficultyId;
  stage: number;
  route: RouteId;
  selectedPet: PetId;
  selectedEquipment: readonly EquipmentId[];
  upgrades: readonly UpgradeId[];
  runSeed: number;
  routeSeed: number;
  combatSeed: number;
  lootSeed: number;
  upgradeSeed: number;
  lootRolls: number;
  inputFrames: number;
  inputDigest: number;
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
  usedRiskSlots: number;
  usedSecureSlots: number;
  items: readonly CargoItemSnapshot[];
}

export type PendingRewardSnapshot =
  | { id: RewardId; kind: 'experience-level-up'; choices: readonly SkillId[] }
  | {
    id: RewardId;
    kind: 'equipment-chest';
    choices: readonly EquipmentId[];
    elite: boolean;
    selectedEquipmentId: EquipmentId | null;
    resolution: 'choose' | 'replace' | 'specialize' | 'overclock' | 'maxed';
    targetInstanceId: number | null;
    previews: readonly {
      equipmentId: EquipmentId;
      outcome: 'added' | 'merged' | 'requires-specialization' | 'full' | 'maxed' | 'rejected';
      targetSlotIndex: number | null;
      targetInstanceId: number | null;
      targetLevel: 1 | 2 | 3 | 4 | 5 | null;
    }[];
  }
  | {
    id: RewardId;
    kind: 'sealed-cargo';
    choices: readonly CargoId[];
    elite: boolean;
    selectedCargoId: CargoId | null;
    resolution: 'choose' | 'replace';
    previews: readonly {
      cargoId: CargoId;
      outcome: 'added' | 'stacked' | 'full';
      slots: 1 | 2;
    }[];
    replacementPreviews: readonly {
      slotIndex: number;
      cargoId: CargoId;
      quantity: number;
      slots: 1 | 2;
      secure: boolean;
      canReplace: boolean;
      removedQuantity: number;
      freedSlots: number;
    }[];
  };

export interface ProfileSnapshot {
  cargoStored: number;
  runsStarted: number;
  placedFurniture: readonly { slotId: HomeSlotId; furnitureId: FurnitureId }[];
  ownedFurniture: readonly FurnitureId[];
  trackedFurnitureRecipeId: FurnitureId | null;
  cargoInventory?: readonly { id: CargoId; quantity: number }[];
  unlockedPets?: readonly PetId[];
  homeResidentPetId: PetId;
  unlockedEquipment?: readonly EquipmentId[];
  achievements?: readonly AchievementId[];
  difficultyCompletions?: readonly DifficultyId[];
  research?: ResearchSnapshot;
  home: HomeProfileSnapshot;
}

export interface HomePlacementSnapshot {
  instanceId: FurnitureInstanceId;
  furnitureId: FurnitureId;
  roomId: RoomId;
  layer: 'floor' | 'wall';
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  anchorId: WallAnchorId | null;
  displayItemId: TrophyId | null;
}

export interface HomeProfileSnapshot {
  furnitureInstances: readonly { instanceId: FurnitureInstanceId; furnitureId: FurnitureId; assignedRoomId: RoomId | null }[];
  rooms: readonly { roomId: RoomId; placements: readonly HomePlacementSnapshot[] }[];
  activeLayoutId: HomeLayoutId;
  activeRoomStyleId: import('./ids').HomeRoomStyleId;
  layoutSlots: readonly {
    layoutId: HomeLayoutId;
    name: string;
    description: string;
    roomId: RoomId;
    placements: readonly HomePlacementSnapshot[];
  }[];
  trophyRecords: readonly { id: TrophyId; sourceType: 'boss' | 'achievement' | 'expedition' | 'research'; sourceId: string; unlockedAt: number; visualVariant: string }[];
  trophyDisplays: readonly { furnitureInstanceId: FurnitureInstanceId; slotIndex: number; trophyId: TrophyId }[];
}

export interface HomeRuntimeSnapshot extends HomeProfileSnapshot {
  mode: 'browse' | 'edit';
  activeRoomId: RoomId;
  draftPlacements: readonly HomePlacementSnapshot[];
  editFeedback: {
    sequence: number;
    action: 'begin' | 'commit' | 'cancel' | 'undo' | 'redo' | 'place' | 'move' | 'rotate' | 'withdraw';
    accepted: boolean;
    reason: string | null;
  } | null;
  editHistory: {
    canUndo: boolean;
    depth: number;
    canRedo: boolean;
    redoDepth: number;
    dirty: boolean;
  };
  placementPreview: {
    moving: boolean;
    valid: boolean;
    reason: string | null;
    placement: HomePlacementSnapshot;
  } | null;
  workshop: {
    trackedFurnitureId: FurnitureId | null;
    recipes: readonly {
      furnitureId: FurnitureId;
      costs: readonly { cargoId: CargoId; quantity: number; available: number }[];
      craftable: boolean;
      ownedCount: number;
      unlockHint: string;
      nextMaterialGoal: { cargoId: CargoId; remaining: number; routeIds: readonly RouteId[] } | null;
    }[];
  };
  roomStyles: readonly {
    id: import('./ids').HomeRoomStyleId;
    name: string;
    description: string;
    unlockHint: string;
    unlocked: boolean;
  }[];
  atmosphere: HomeAtmosphereSnapshot;
  activityPoints: readonly {
    id: RoomPointId;
    x: number;
    y: number;
    kind: 'idle' | HomeFurnitureInteraction;
    furnitureId: FurnitureId | null;
    furnitureInstanceId: FurnitureInstanceId | null;
  }[];
  interactions: readonly {
    pointId: RoomPointId;
    furnitureInstanceId: FurnitureInstanceId;
    furnitureId: FurnitureId;
    interaction: HomeFurnitureInteraction;
    available: boolean;
    status: 'unavailable' | 'free' | 'reserved' | 'occupied';
    petId: PetId | null;
  }[];
  focusedPetId: PetId;
  pets: readonly HomePetRuntimeSnapshot[];
  pet: HomePetRuntimeSnapshot;
}

export interface HomePetRuntimeSnapshot {
  petId: PetId;
  favoriteFurnitureIds: readonly FurnitureId[];
  state: HomePetAnimationState;
  pointId: RoomPointId;
  targetPointId: RoomPointId | null;
  destinationPointId: RoomPointId | null;
  intent: 'autonomous' | 'furniture' | 'social';
  socialPartnerPetId: PetId | null;
  socialPhase: 'travel' | 'waiting' | 'together' | null;
  facing: 'left' | 'right' | 'up' | 'down';
  stateRemaining: number;
  reactionCooldown: number;
  reactionCount: number;
  reactionContext: HomePetReactionContext;
  reactionText: string | null;
  returnText: string | null;
  socialText: string | null;
  activityText: string | null;
  transitions: number;
  stateProgress: number;
  stateElapsed: number;
}

export interface HomeAtmosphereSnapshot {
  tier: 'bare' | 'lived-in' | 'warm' | 'story-rich';
  name: string;
  summary: string;
  warmth: number;
  comfort: number;
  memory: number;
  activity: number;
}

export interface RoutePreviewSnapshot {
  routeId: RouteId;
  pressureTier: 'low' | 'medium' | 'high';
  pressureScore: number;
  waveComposition: readonly { enemyId: EnemyId; weight: number; share: number }[];
  eliteArrivalSeconds: number | null;
}

export interface CurrentRouteBriefingSnapshot extends RoutePreviewSnapshot {
  stage: number;
  salvage: {
    cargoId: CargoId;
    cargoName: string;
    quantity: number;
  };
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
  preparationReturnScreen: 'title' | 'home' | 'result';
  settings: AudioSettingsState;
  mode: GameModeId;
  run: RunSnapshot;
  build: BuildSnapshot;
  profile: ProfileSnapshot;
  successfulReturnSummary: SuccessfulReturnSummarySnapshot | null;
  settlementRewardFeedback: SettlementRewardFeedbackSnapshot | null;
  expeditionHomeProgress: ExpeditionHomeProgressSnapshot;
  trackedRecipeProgress: {
    furnitureId: FurnitureId;
    materialGoals: readonly { cargoId: CargoId; remaining: number; routeIds: readonly RouteId[] }[];
    nextMaterialGoal: { cargoId: CargoId; remaining: number; routeIds: readonly RouteId[] } | null;
  } | null;
  routeDecisionPreviews: readonly RoutePreviewSnapshot[];
  currentRouteBriefing: CurrentRouteBriefingSnapshot | null;
  combat: CombatSnapshot | null;
  home: HomeRuntimeSnapshot;
}

export type CargoRewardFeedbackSnapshot =
  | { action: 'added'; cargoId: CargoId; addedQuantity: 1 }
  | { action: 'stacked'; cargoId: CargoId; addedQuantity: 1 }
  | { action: 'replaced'; cargoId: CargoId; addedQuantity: 1; removedCargoId: CargoId; removedQuantity: number }
  | { action: 'abandoned'; selectedCargoId: CargoId | null; candidateCargoIds: readonly CargoId[] };

export interface CargoProtectionFeedbackSnapshot {
  action: 'protected';
  cargoId: CargoId;
  quantity: 1;
  freedRiskSlots: number;
  remainingSecureSlots: number;
}

export type CargoSettlementFeedbackSnapshot = CargoRewardFeedbackSnapshot | CargoProtectionFeedbackSnapshot;

export type SkillRewardFeedbackStat =
  | 'max-hp'
  | 'move-speed'
  | 'damage'
  | 'fire-rate'
  | 'damage-reduction'
  | 'equipment-damage'
  | 'heal-on-kill'
  | 'low-health-threshold'
  | 'low-health-damage';

export interface SkillRewardFeedbackChangeSnapshot {
  stat: SkillRewardFeedbackStat;
  before: number;
  after: number;
  equipmentId?: EquipmentId;
}

export interface SkillRewardFeedbackSnapshot {
  skillId: SkillId;
  currentStacks: number;
  nextStacks: number;
  relatedEquipmentIds: readonly EquipmentId[];
  changes: readonly SkillRewardFeedbackChangeSnapshot[];
}

export type SettlementRewardFeedbackSnapshot =
  | { kind: 'skill'; feedback: SkillRewardFeedbackSnapshot }
  | { kind: 'equipment'; feedback: EquipmentRewardFeedbackSnapshot }
  | { kind: 'cargo'; feedback: CargoSettlementFeedbackSnapshot };

export type EquipmentRewardFeedbackSnapshot =
  | { action: 'added'; equipmentId: EquipmentId; instanceId: number; slotIndex: number; level: number }
  | { action: 'calibrated'; equipmentId: EquipmentId; instanceId: number; slotIndex: number; fromLevel: number; toLevel: number }
  | { action: 'replaced'; equipmentId: EquipmentId; instanceId: number; slotIndex: number; replacedEquipmentId: EquipmentId; replacedLevel: number }
  | { action: 'specialized'; equipmentId: EquipmentId; instanceId: number; slotIndex: number; specialization: 'a' | 'b'; level: number }
  | { action: 'stabilized'; equipmentId: EquipmentId; instanceId: number; slotIndex: number; level: number }
  | { action: 'overclocked'; equipmentId: EquipmentId; instanceId: number; slotIndex: number; level: number }
  | { action: 'abandoned'; selectedEquipmentId: EquipmentId | null; candidateEquipmentIds: readonly EquipmentId[] };

export interface SuccessfulReturnSummarySnapshot {
  outcome: 'victory' | 'extracted';
  earnedAt: number;
  equipmentIds: readonly EquipmentId[];
  trophyIds: readonly TrophyId[];
}
