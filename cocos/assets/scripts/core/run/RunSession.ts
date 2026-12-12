import {
  EQUIPMENT,
  PETS,
  ROUTES,
  DIFFICULTIES,
  ACTIVE_EXPEDITION,
  findPet,
  findRoute,
} from '../../content/content-registry';
import { ProfileState } from '../profile/ProfileState';
import { RunState, type GameMode, type RunScreen, type StageRecord } from './RunState';
import { EquipmentLoadout } from './EquipmentLoadout';
import { RouteGenerator } from './RouteGenerator';
import { resolveRouteEffects } from './RouteEffects';
import type { EquipmentOffer, LootOffer } from './LootResolver';
import type { CargoId, DifficultyId, EquipmentId, PetId, RewardId, RouteId, SkillId, UpgradeId } from '../contracts/ids';
import type { BuildSnapshot, BuildStatSourceSnapshot, CargoProtectionFeedbackSnapshot, CombatPerformanceSnapshot, CombatSnapshot, EquipmentRewardFeedbackSnapshot, SkillRewardFeedbackSnapshot } from '../contracts/snapshots';
import type { CombatOptions, CombatStats } from '../types';
import { deriveSeed } from '../math';
import { resolveEquipmentTuning } from '../combat/EquipmentSpecialization';
import { resolveSkillChoicePreview, resolveSkillChoiceSlots, resolveSkillEffects } from './SkillResolver';
import { resolveRouteSalvage } from './RouteSalvage';

export type EquipmentRewardChoiceResult = 'resolved' | 'needs-resolution' | 'rejected';
export type EquipmentRewardResolutionResult =
  | { status: 'resolved'; feedback: EquipmentRewardFeedbackSnapshot }
  | { status: 'needs-resolution' | 'rejected' };
export type SkillRewardResolutionResult =
  | { status: 'resolved'; feedback: SkillRewardFeedbackSnapshot }
  | { status: 'rejected' };

export type CargoRewardChoiceResult =
  | { status: 'resolved'; action: 'added'; cargoId: CargoId; addedQuantity: 1 }
  | { status: 'resolved'; action: 'stacked'; cargoId: CargoId; addedQuantity: 1 }
  | { status: 'resolved'; action: 'replaced'; cargoId: CargoId; addedQuantity: 1; removedCargoId: CargoId; removedQuantity: number }
  | { status: 'needs-resolution' }
  | { status: 'rejected' };

export type CargoRewardAbandonResult =
  | { status: 'resolved'; selectedCargoId: CargoId | null; candidateCargoIds: readonly CargoId[] }
  | { status: 'rejected' };
export type CargoProtectionResult =
  | { status: 'resolved'; feedback: CargoProtectionFeedbackSnapshot }
  | { status: 'rejected' };

export class RunSession {
  public readonly runState: RunState;
  public readonly profileState: ProfileState;

  public constructor(runState = new RunState(), profileState = new ProfileState()) {
    this.runState = runState;
    this.profileState = profileState;
  }

  public get screen(): RunScreen {
    return this.runState.screen;
  }

  public set screen(value: RunScreen) {
    this.runState.screen = value;
  }

  public get mode(): GameMode {
    return this.runState.mode;
  }

  public get selectedPet(): PetId {
    return this.runState.selectedPet;
  }

  public get difficulty(): DifficultyId {
    return this.runState.difficulty;
  }

  public get selectedEquipment(): EquipmentId[] {
    return this.runState.selectedEquipment;
  }

  public get equipmentInstances() {
    return this.runState.equipmentLoadout.instances;
  }

  public get upgrades(): UpgradeId[] {
    return this.runState.upgrades;
  }

  public get records(): StageRecord[] {
    return this.runState.records;
  }

  public get stage(): number {
    return this.runState.stage;
  }

  public get route(): RouteId {
    return this.runState.route;
  }

  public get cargoCount(): number {
    return this.runState.cargoCount;
  }

  public buildSnapshot(): BuildSnapshot {
    const pet = findPet(this.runState.selectedPet);
    const loadout = this.runState.equipmentLoadout.ids.length > 0
      ? this.runState.equipmentLoadout
      : EquipmentLoadout.fromIds(this.runState.selectedEquipment);
    let maxHp = pet.maxHp;
    let moveSpeed = pet.moveSpeed;
    let damageMultiplier = pet.damageMultiplier;
    let fireRateMultiplier = 1;
    let damageReduction = pet.damageReduction;
    const sources: BuildStatSourceSnapshot[] = [
      { stat: 'max-hp', source: 'pet', sourceId: pet.id, value: pet.maxHp },
      { stat: 'move-speed', source: 'pet', sourceId: pet.id, value: pet.moveSpeed },
      { stat: 'precision', source: 'pet', sourceId: pet.id, value: pet.precision },
      { stat: 'damage', source: 'pet', sourceId: pet.id, value: pet.damageMultiplier },
      { stat: 'damage-reduction', source: 'pet', sourceId: pet.id, value: pet.damageReduction },
      { stat: 'luck', source: 'pet', sourceId: pet.id, value: pet.luck },
    ];
    const skillEffects = resolveSkillEffects(this.runState.upgrades, loadout.ids);
    maxHp += skillEffects.maxHpFlat;
    moveSpeed *= skillEffects.moveSpeedMultiplier;
    damageMultiplier *= skillEffects.damageMultiplier;
    fireRateMultiplier *= skillEffects.fireRateMultiplier;
    damageReduction += skillEffects.damageReductionFlat;
    sources.push(...skillEffects.sources);
    const shield = loadout.instances.find((instance) => instance?.equipmentId === 'crystal-shield');
    if (shield) {
      const tuning = resolveEquipmentTuning(shield);
      damageReduction += tuning.shieldDamageReduction;
      maxHp *= tuning.maxHpMultiplier;
      moveSpeed *= tuning.moveSpeedMultiplier;
      sources.push({ stat: 'damage-reduction', source: 'equipment', sourceId: 'crystal-shield', value: tuning.shieldDamageReduction });
      if (tuning.maxHpMultiplier !== 1) sources.push({ stat: 'max-hp', source: 'equipment', sourceId: 'crystal-shield', value: tuning.maxHpMultiplier - 1 });
      if (tuning.moveSpeedMultiplier !== 1) sources.push({ stat: 'move-speed', source: 'equipment', sourceId: 'crystal-shield', value: tuning.moveSpeedMultiplier - 1 });
    }
    return {
      selectedPet: this.runState.selectedPet,
      selectedEquipment: [...this.runState.selectedEquipment],
      upgrades: [...this.runState.upgrades],
      equipmentSlots: loadout.snapshot(),
      stats: {
        maxHp,
        moveSpeed,
        precision: pet.precision,
        damageMultiplier,
        fireRateMultiplier,
        damageReduction: Math.min(0.55, damageReduction),
        luck: pet.luck,
        healOnKill: skillEffects.healOnKill,
        lowHealthThreshold: skillEffects.lowHealthThreshold,
        lowHealthDamageMultiplier: skillEffects.lowHealthDamageMultiplier,
        equipmentDamageMultipliers: Object.entries(skillEffects.equipmentDamageMultipliers).map(([equipmentId, multiplier]) => ({
          equipmentId: equipmentId as EquipmentId,
          multiplier,
        })),
        sources,
      },
    };
  }

  public get outcome() {
    return this.runState.outcome;
  }

  public get level(): number {
    return this.runState.level;
  }

  public get skillPoints(): number {
    return this.runState.skillPoints;
  }

  public get pendingRewards() {
    return this.runState.pendingRewards;
  }

  public selectMode(mode: GameMode): void {
    this.runState.mode = mode;
  }

  public selectDifficulty(difficulty: DifficultyId): boolean {
    if (!DIFFICULTIES.some((item) => item.id === difficulty)) return false;
    this.runState.difficulty = difficulty;
    return true;
  }

  public openPetSelection(): void {
    this.runState.screen = 'pet-select';
  }

  public openHome(): void {
    this.runState.screen = 'home';
  }

  public selectPet(id: PetId): boolean {
    if (!this.profileState.unlockedPets.includes(id)) return false;
    this.runState.selectedPet = id;
    this.runState.screen = 'loadout';
    return true;
  }

  public toggleEquipment(id: EquipmentId): boolean {
    const definition = EQUIPMENT.find((item) => item.id === id);
    if (!definition || !this.profileState.unlockedEquipment.includes(id)) return false;
    const index = this.runState.selectedEquipment.indexOf(id);
    if (index >= 0) {
      this.runState.selectedEquipment.splice(index, 1);
      return true;
    }
    if (this.runState.selectedEquipment.length >= 2) return false;
    this.runState.selectedEquipment.push(id);
    return true;
  }

  public startRun(runSeed?: number): boolean {
    if (this.runState.selectedEquipment.length !== 2) return false;
    const stages = ACTIVE_EXPEDITION.stages;
    this.runState.configureExpedition(
      stages[stages.length - 1].stage,
      stages.filter((stage) => stage.canExtract).map((stage) => stage.stage),
    );
    this.runState.resetForNewRun(runSeed ?? this.profileState.allocateRunSeed());
    this.runState.equipmentLoadout.resetFromIds(this.runState.selectedEquipment);
    return true;
  }

  public prepareCombatStage(): number {
    this.runState.prepareStageRandomStreams();
    return this.runState.combatSeed;
  }

  public nextLootRollSeed(): number {
    return this.runState.nextLootRollSeed();
  }

  public recordCombatInput(x: number, y: number, deltaSeconds: number): void {
    this.runState.recordCombatInput(x, y, deltaSeconds);
  }

  public pauseCombat(): boolean {
    return this.runState.pauseCombat();
  }

  public resumeCombat(): boolean {
    return this.runState.resumeCombat();
  }

  public getCombatOptions(seed: number): CombatOptions {
    const pet = findPet(this.runState.selectedPet);
    const route = findRoute(this.runState.route);
    let maxHp = pet.maxHp;
    let moveSpeed = pet.moveSpeed;
    let damageMultiplier = pet.damageMultiplier;
    let fireRateMultiplier = 1;
    let damageReduction = pet.damageReduction;
    const combatInstances = this.runState.equipmentLoadout.instances
      .filter((instance): instance is NonNullable<typeof instance> => instance !== null);
    const combatEquipmentIds = combatInstances.map((instance) => instance.equipmentId);
    const skillEffects = resolveSkillEffects(this.runState.upgrades, combatEquipmentIds);
    maxHp += skillEffects.maxHpFlat;
    moveSpeed *= skillEffects.moveSpeedMultiplier;
    damageMultiplier *= skillEffects.damageMultiplier;
    fireRateMultiplier *= skillEffects.fireRateMultiplier;
    damageReduction += skillEffects.damageReductionFlat;
    const damageReductionWithoutEquipment = Math.min(0.55, damageReduction);
    const equipmentDefenseSources: NonNullable<CombatOptions['equipmentDefenseSources']> = [];
    const shield = combatInstances.find((instance) => instance.equipmentId === 'crystal-shield');
    if (shield) {
      const tuning = resolveEquipmentTuning(shield);
      damageReduction += tuning.shieldDamageReduction;
      maxHp *= tuning.maxHpMultiplier;
      moveSpeed *= tuning.moveSpeedMultiplier;
      equipmentDefenseSources.push({
        equipmentInstanceId: shield.instanceId,
        equipmentId: shield.equipmentId,
        damageReduction: tuning.shieldDamageReduction,
      });
    }
    const stage = ACTIVE_EXPEDITION.stages.find((item) => item.stage === this.runState.stage)
      ?? ACTIVE_EXPEDITION.stages[ACTIVE_EXPEDITION.stages.length - 1];
    const difficulty = DIFFICULTIES.find((item) => item.id === this.runState.difficulty) ?? DIFFICULTIES[0];
    const routeEffects = resolveRouteEffects(route, stage);
    const stageScale = this.runState.mode === 'endless' ? 1 : 1 + (this.runState.stage - 1) * 0.18;
    return {
      seed,
      durationSeconds: this.runState.mode === 'endless' ? 180 : stage.durationSeconds,
      maxHp,
      moveSpeed,
      precision: pet.precision,
      damageMultiplier,
      fireRateMultiplier,
      damageReduction: Math.min(0.55, damageReduction),
      damageReductionWithoutEquipment,
      equipmentDefenseSources,
      equipmentDamageMultipliers: { ...skillEffects.equipmentDamageMultipliers },
      healOnKill: skillEffects.healOnKill,
      lowHealthThreshold: skillEffects.lowHealthThreshold,
      lowHealthDamageMultiplier: skillEffects.lowHealthDamageMultiplier,
      equipment: this.runState.equipmentLoadout.ids.length > 0
        ? this.runState.equipmentLoadout.ids
        : [...this.runState.selectedEquipment],
      equipmentInstances: combatInstances.map((instance) => ({
          instanceId: instance.instanceId,
          equipmentId: instance.equipmentId,
          level: instance.level,
          specialization: instance.specialization,
          overclocked: instance.overclocked,
        })),
      equipmentStatsResolved: true,
      enemyHealthMultiplier: route.enemyHealthMultiplier * stageScale * difficulty.enemyHealthMultiplier,
      enemySpeedMultiplier: route.enemySpeedMultiplier * (1 + (this.runState.stage - 1) * 0.05) * difficulty.enemySpeedMultiplier,
      spawnRateMultiplier: route.spawnRateMultiplier * (1 + (this.runState.stage - 1) * 0.09) * difficulty.spawnRateMultiplier,
      experienceMultiplier: routeEffects.experienceMultiplier,
      healingChanceMultiplier: routeEffects.healingChanceMultiplier,
      enemyKinds: [...routeEffects.enemyKinds],
      eliteEverySeconds: routeEffects.eliteEverySeconds,
      boss: stage.boss,
      petId: this.runState.selectedPet,
    };
  }

  public finishCombat(
    stats: CombatStats,
    survived: boolean,
    report?: Pick<CombatSnapshot, 'damageSources' | 'lastDamage'> & { performance?: CombatPerformanceSnapshot },
  ): void {
    const performance = normalizeCombatPerformance(report?.performance);
    if (!survived) {
      const dominantThreat = report?.damageSources[0] ?? null;
      const cargoBeforeDefeat = this.runState.cargoHold.contents;
      const securedCargoRetained = cargoBeforeDefeat.reduce((sum, item) => sum + (item.secure ? item.quantity : 0), 0);
      const riskCargoLost = cargoBeforeDefeat.reduce((sum, item) => sum + (item.secure ? 0 : item.quantity), 0);
      this.runState.records.push({
        stage: this.runState.stage,
        routeId: this.runState.route,
        kills: stats.kills,
        damageTaken: Math.round(stats.damageTaken),
        cargo: '战败，未回收新物资',
        outcome: 'defeat',
        dominantThreat: dominantThreat ? { ...dominantThreat } : null,
        finalHit: report?.lastDamage ? { ...report.lastDamage } : null,
        equipmentContributions: normalizeEquipmentContributions(stats),
        performance,
        securedCargoRetained,
        riskCargoLost,
      });
      this.runState.cargoHold.onDefeat();
      this.runState.cargoCount = this.runState.cargoHold.contents.reduce((sum, item) => sum + item.quantity, 0);
      this.runState.outcome = 'defeat';
      this.runState.screen = 'result';
      return;
    }
    const pet = findPet(this.runState.selectedPet);
    const route = findRoute(this.runState.route);
    const luckyBonus = pet.luck >= 0.2 && stats.kills >= 8 ? 1 : 0;
    const salvage = resolveRouteSalvage(route, luckyBonus);
    let cargoGain = 0;
    for (let index = 0; index < salvage.quantity; index++) {
      if (this.runState.cargoHold.add(salvage.cargoId) !== 'full') cargoGain += 1;
    }
    this.runState.cargoCount += cargoGain;
    this.runState.records.push({
      stage: this.runState.stage,
      routeId: this.runState.route,
      kills: stats.kills,
      damageTaken: Math.round(stats.damageTaken),
      outcome: 'cleared',
      dominantThreat: report?.damageSources[0] ? { ...report.damageSources[0] } : null,
      finalHit: report?.lastDamage ? { ...report.lastDamage } : null,
      equipmentContributions: normalizeEquipmentContributions(stats),
      performance,
      securedCargoRetained: 0,
      riskCargoLost: 0,
      cargo: cargoGain > 0 ? `${salvage.cargoName} ×${cargoGain}` : `${salvage.cargoName} · 货舱已满`,
    });
    if (this.runState.mode === 'endless') {
      this.runState.outcome = 'victory';
      this.runState.screen = 'result';
      return;
    }
    const rewardPriority = ['experience-level-up', 'equipment-chest', 'sealed-cargo'] as const;
    this.runState.pendingRewards.sort((left, right) => rewardPriority.indexOf(left.kind) - rewardPriority.indexOf(right.kind));
    this.runState.screen = 'settlement';
  }

  public continueFromSettlement(): void {
    if (this.runState.screen !== 'settlement' || this.runState.pendingRewards.length > 0) return;
    if (this.runState.stage >= this.runState.finalStage) {
      this.runState.outcome = 'victory';
      this.runState.screen = 'result';
      return;
    }
    const targetStage = this.runState.stage + 1;
    const routeSeed = deriveSeed(this.runState.runSeed, targetStage, 'route');
    this.runState.routeSeed = routeSeed;
    this.runState.routeChoices.length = 0;
    this.runState.routeChoices.push(...new RouteGenerator(routeSeed).choicesForStage(targetStage).map((route) => route.id));
    this.runState.screen = 'route';
  }

  public canExtract(): boolean {
    return this.runState.canExtract();
  }

  public completeExtraction(): boolean {
    if (!this.runState.canExtract()) return false;
    this.runState.outcome = 'extracted';
    this.runState.screen = 'result';
    return true;
  }

  public isBossStage(): boolean {
    return ACTIVE_EXPEDITION.stages.some((stage) => stage.stage === this.runState.stage && stage.boss);
  }

  public chooseSkill(rewardId: RewardId, skillId: SkillId): boolean {
    if (this.runState.screen !== 'settlement' || this.runState.skillPoints <= 0) return false;
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'experience-level-up');
    if (rewardIndex < 0) return false;
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'experience-level-up' || !reward.choices.includes(skillId)) return false;
    this.runState.upgrades.push(skillId);
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return true;
  }

  public resolveSkillRewardChoice(rewardId: RewardId, skillId: SkillId): SkillRewardResolutionResult {
    const preview = resolveSkillChoicePreview(skillId, this.buildSnapshot());
    if (!preview || !this.chooseSkill(rewardId, skillId)) return { status: 'rejected' };
    return {
      status: 'resolved',
      feedback: {
        skillId,
        currentStacks: preview.currentStacks,
        nextStacks: preview.nextStacks,
        relatedEquipmentIds: [...preview.relatedEquipmentIds],
        changes: preview.changes.map((change) => ({ ...change })),
      },
    };
  }

  public gainExperience(amount: number): number[] {
    const levels: number[] = [];
    if (amount <= 0) return levels;
    this.runState.experience += amount;
    while (this.runState.experience >= this.runState.experienceToNextLevel()) {
      this.runState.experience -= this.runState.experienceToNextLevel();
      this.runState.level += 1;
      levels.push(this.runState.level);
      this.runState.upgradeSeed = deriveSeed(this.runState.runSeed, this.runState.level, 'upgrade');
      const equipmentIds = this.runState.equipmentLoadout.ids.length > 0
        ? this.runState.equipmentLoadout.ids
        : this.runState.selectedEquipment;
      const selectedOrOfferedSkills = [
        ...this.runState.upgrades,
        ...this.runState.pendingRewards.flatMap((reward) => reward.kind === 'experience-level-up' ? reward.choices : []),
      ];
      const choices = resolveSkillChoiceSlots(
        this.runState.runSeed,
        this.runState.level,
        equipmentIds,
        selectedOrOfferedSkills,
      ).map((slot) => slot.skillId);
      this.runState.pendingRewards.push({
        id: `skill-level-${this.runState.level}` as import('../contracts/ids').RewardId,
        kind: 'experience-level-up',
        choices,
      });
    }
    return levels;
  }

  public queueEquipmentReward(offer: EquipmentOffer): void {
    this.runState.pendingRewards.push({
      id: offer.offerId,
      kind: 'equipment-chest',
      choices: [...offer.choices],
      elite: offer.elite,
      selectedEquipmentId: null,
      resolution: 'choose',
      targetInstanceId: null,
      previews: offer.choices.map((equipmentId) => ({ ...this.runState.equipmentLoadout.previewAcquire(equipmentId) })),
    });
  }

  public queueCargoReward(offer: LootOffer, elite: boolean): void {
    this.runState.pendingRewards.push({
      id: offer.offerId,
      kind: 'sealed-cargo',
      choices: [...offer.choices],
      elite,
      selectedCargoId: null,
      resolution: 'choose',
      previews: [],
      replacementPreviews: [],
    });
  }

  public chooseEquipmentReward(rewardId: import('../contracts/ids').RewardId, equipmentId: EquipmentId): EquipmentRewardChoiceResult {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return 'rejected';
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'equipment-chest');
    if (rewardIndex < 0) return 'rejected';
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'equipment-chest' || !reward.choices.includes(equipmentId)) return 'rejected';
    const preview = this.runState.equipmentLoadout.previewAcquire(equipmentId);
    if (preview.outcome === 'merged' && preview.targetLevel === 4 && preview.targetInstanceId !== null) {
      reward.selectedEquipmentId = equipmentId;
      reward.targetInstanceId = preview.targetInstanceId;
      reward.resolution = 'overclock';
      return 'needs-resolution';
    }
    const acquired = this.runState.equipmentLoadout.acquire(equipmentId, 'reward');
    if (acquired === 'added' || acquired === 'merged') {
      this.runState.pendingRewards.splice(rewardIndex, 1);
      return 'resolved';
    }
    if (preview.outcome === 'rejected') return 'rejected';
    reward.selectedEquipmentId = equipmentId;
    reward.targetInstanceId = preview.targetInstanceId;
    reward.resolution = preview.outcome === 'requires-specialization'
      ? 'specialize'
      : preview.outcome === 'maxed'
        ? 'maxed'
        : 'replace';
    return 'needs-resolution';
  }

  public calibrateEquipmentReward(rewardId: RewardId, equipmentId: EquipmentId, instanceId: number): EquipmentRewardChoiceResult {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return 'rejected';
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'equipment-chest');
    if (rewardIndex < 0) return 'rejected';
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'equipment-chest' || reward.resolution !== 'choose' || !reward.choices.includes(equipmentId)) return 'rejected';
    const target = this.runState.equipmentLoadout.instances.find((instance) => instance?.instanceId === instanceId);
    if (!target || target.equipmentId !== equipmentId || target.level >= 5) return 'rejected';
    if (target.level >= 3 && target.specialization === null) {
      reward.selectedEquipmentId = equipmentId;
      reward.targetInstanceId = instanceId;
      reward.resolution = 'specialize';
      return 'needs-resolution';
    }
    if (target.level === 4) {
      reward.selectedEquipmentId = equipmentId;
      reward.targetInstanceId = instanceId;
      reward.resolution = 'overclock';
      return 'needs-resolution';
    }
    if (this.runState.equipmentLoadout.merge(instanceId) !== 'merged') return 'rejected';
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return 'resolved';
  }

  public replaceEquipmentReward(rewardId: RewardId, equipmentId: EquipmentId, slotIndex: number): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'equipment-chest');
    if (rewardIndex < 0) return false;
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'equipment-chest' || reward.resolution !== 'replace' || reward.selectedEquipmentId !== equipmentId) return false;
    if (!this.runState.equipmentLoadout.replace(slotIndex, equipmentId)) return false;
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return true;
  }

  public specializeEquipmentReward(rewardId: RewardId, equipmentId: EquipmentId, instanceId: number, specialization: 'a' | 'b'): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'equipment-chest');
    if (rewardIndex < 0) return false;
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'equipment-chest'
      || reward.resolution !== 'specialize'
      || reward.selectedEquipmentId !== equipmentId
      || reward.targetInstanceId !== instanceId) return false;
    if (!this.runState.equipmentLoadout.chooseSpecialization(instanceId, specialization)) return false;
    if (this.runState.equipmentLoadout.merge(instanceId) !== 'merged') return false;
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return true;
  }

  public resolveEquipmentOverclockReward(rewardId: RewardId, equipmentId: EquipmentId, instanceId: number, enabled: boolean): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'equipment-chest');
    if (rewardIndex < 0) return false;
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'equipment-chest'
      || reward.resolution !== 'overclock'
      || reward.selectedEquipmentId !== equipmentId
      || reward.targetInstanceId !== instanceId) return false;
    if (!this.runState.equipmentLoadout.completeLevelFiveChoice(instanceId, enabled)) return false;
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return true;
  }

  public abandonEquipmentReward(rewardId: RewardId): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'equipment-chest');
    if (rewardIndex < 0) return false;
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return true;
  }

  public resolveEquipmentRewardChoice(rewardId: RewardId, equipmentId: EquipmentId): EquipmentRewardResolutionResult {
    const preview = this.runState.equipmentLoadout.previewAcquire(equipmentId);
    const result = this.chooseEquipmentReward(rewardId, equipmentId);
    if (result !== 'resolved') return { status: result };
    const slot = preview.outcome === 'added'
      ? this.runState.equipmentLoadout.instances[preview.targetSlotIndex ?? -1]
      : this.runState.equipmentLoadout.instances.find((instance) => instance?.instanceId === preview.targetInstanceId);
    if (!slot) throw new Error('Resolved equipment reward must retain its target instance.');
    return {
      status: 'resolved',
      feedback: preview.outcome === 'added'
        ? { action: 'added', equipmentId, instanceId: slot.instanceId, slotIndex: preview.targetSlotIndex ?? 0, level: slot.level }
        : { action: 'calibrated', equipmentId, instanceId: slot.instanceId, slotIndex: this.findEquipmentSlotIndex(slot.instanceId), fromLevel: preview.targetLevel ?? slot.level - 1, toLevel: slot.level },
    };
  }

  public resolveEquipmentCalibration(rewardId: RewardId, equipmentId: EquipmentId, instanceId: number): EquipmentRewardResolutionResult {
    const before = this.runState.equipmentLoadout.instances.find((instance) => instance?.instanceId === instanceId);
    const result = this.calibrateEquipmentReward(rewardId, equipmentId, instanceId);
    if (result !== 'resolved') return { status: result };
    const after = this.runState.equipmentLoadout.instances.find((instance) => instance?.instanceId === instanceId);
    if (!before || !after) throw new Error('Resolved equipment calibration must retain its target instance.');
    return {
      status: 'resolved',
      feedback: { action: 'calibrated', equipmentId, instanceId, slotIndex: this.findEquipmentSlotIndex(instanceId), fromLevel: before.level, toLevel: after.level },
    };
  }

  public resolveEquipmentReplacement(rewardId: RewardId, equipmentId: EquipmentId, slotIndex: number): EquipmentRewardResolutionResult {
    const before = this.runState.equipmentLoadout.instances[slotIndex];
    if (!this.replaceEquipmentReward(rewardId, equipmentId, slotIndex)) return { status: 'rejected' };
    const after = this.runState.equipmentLoadout.instances[slotIndex];
    if (!before || !after) throw new Error('Resolved equipment replacement must expose both slot states.');
    return {
      status: 'resolved',
      feedback: {
        action: 'replaced',
        equipmentId,
        instanceId: after.instanceId,
        slotIndex,
        replacedEquipmentId: before.equipmentId,
        replacedLevel: before.level,
      },
    };
  }

  public resolveEquipmentSpecialization(
    rewardId: RewardId,
    equipmentId: EquipmentId,
    instanceId: number,
    specialization: 'a' | 'b',
  ): EquipmentRewardResolutionResult {
    if (!this.specializeEquipmentReward(rewardId, equipmentId, instanceId, specialization)) return { status: 'rejected' };
    const after = this.runState.equipmentLoadout.instances.find((instance) => instance?.instanceId === instanceId);
    if (!after) throw new Error('Resolved equipment specialization must retain its target instance.');
    return {
      status: 'resolved',
      feedback: { action: 'specialized', equipmentId, instanceId, slotIndex: this.findEquipmentSlotIndex(instanceId), specialization, level: after.level },
    };
  }

  public resolveEquipmentLevelFive(
    rewardId: RewardId,
    equipmentId: EquipmentId,
    instanceId: number,
    enabled: boolean,
  ): EquipmentRewardResolutionResult {
    if (!this.resolveEquipmentOverclockReward(rewardId, equipmentId, instanceId, enabled)) return { status: 'rejected' };
    const after = this.runState.equipmentLoadout.instances.find((instance) => instance?.instanceId === instanceId);
    if (!after) throw new Error('Resolved level-five equipment choice must retain its target instance.');
    return {
      status: 'resolved',
      feedback: { action: enabled ? 'overclocked' : 'stabilized', equipmentId, instanceId, slotIndex: this.findEquipmentSlotIndex(instanceId), level: after.level },
    };
  }

  public resolveEquipmentRewardAbandon(rewardId: RewardId): EquipmentRewardResolutionResult {
    const reward = this.runState.pendingRewards.find((entry) => entry.id === rewardId && entry.kind === 'equipment-chest');
    if (!reward || reward.kind !== 'equipment-chest' || !this.abandonEquipmentReward(rewardId)) return { status: 'rejected' };
    return {
      status: 'resolved',
      feedback: { action: 'abandoned', selectedEquipmentId: reward.selectedEquipmentId, candidateEquipmentIds: [...reward.choices] },
    };
  }

  public resolveCargoRewardChoice(rewardId: RewardId, cargoId: CargoId, replaceIndex?: number): CargoRewardChoiceResult {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return { status: 'rejected' };
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'sealed-cargo');
    if (rewardIndex < 0) return { status: 'rejected' };
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'sealed-cargo' || !reward.choices.includes(cargoId)) return { status: 'rejected' };
    if (replaceIndex !== undefined && (reward.resolution !== 'replace' || reward.selectedCargoId !== cargoId)) return { status: 'rejected' };
    const previous = replaceIndex === undefined ? null : this.runState.cargoHold.contents[replaceIndex] ?? null;
    const replacementPreview = replaceIndex === undefined ? null : this.runState.cargoHold.previewReplace(replaceIndex, cargoId);
    const result = replaceIndex === undefined
      ? this.runState.cargoHold.add(cargoId)
      : this.runState.cargoHold.replace(replaceIndex, cargoId);
    if (result === 'full') {
      if (replaceIndex === undefined) {
        reward.selectedCargoId = cargoId;
        reward.resolution = 'replace';
        return { status: 'needs-resolution' };
      }
      return { status: 'rejected' };
    }
    this.runState.pendingRewards.splice(rewardIndex, 1);
    this.syncCargoCount();
    if (replaceIndex !== undefined && previous && replacementPreview && replacementPreview.removedQuantity > 0) {
      return {
        status: 'resolved',
        action: 'replaced',
        cargoId,
        addedQuantity: 1,
        removedCargoId: previous.id,
        removedQuantity: replacementPreview.removedQuantity,
      };
    }
    return { status: 'resolved', action: result, cargoId, addedQuantity: 1 };
  }

  public chooseCargo(rewardId: RewardId, cargoId: CargoId, replaceIndex?: number): boolean {
    return this.resolveCargoRewardChoice(rewardId, cargoId, replaceIndex).status === 'resolved';
  }

  public resolveCargoRewardAbandon(rewardId: RewardId): CargoRewardAbandonResult {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return { status: 'rejected' };
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'sealed-cargo');
    if (rewardIndex < 0) return { status: 'rejected' };
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'sealed-cargo') return { status: 'rejected' };
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return { status: 'resolved', selectedCargoId: reward.selectedCargoId, candidateCargoIds: [...reward.choices] };
  }

  public abandonCargoReward(rewardId: RewardId): boolean {
    return this.resolveCargoRewardAbandon(rewardId).status === 'resolved';
  }

  public resolveCargoProtection(slotIndex: number): CargoProtectionResult {
    if (this.runState.screen !== 'settlement' || this.runState.pendingRewards.length > 0) return { status: 'rejected' };
    const item = this.runState.cargoHold.contents[slotIndex];
    if (!item || item.secure || !this.runState.cargoHold.secureCurrentItem(slotIndex)) return { status: 'rejected' };
    return {
      status: 'resolved',
      feedback: {
        action: 'protected',
        cargoId: item.id,
        quantity: 1,
        freedRiskSlots: item.slots,
        remainingSecureSlots: this.runState.cargoHold.secureCapacity - this.runState.cargoHold.usedSecureSlots,
      },
    };
  }

  public protectCargo(slotIndex: number): boolean {
    return this.resolveCargoProtection(slotIndex).status === 'resolved';
  }

  private syncCargoCount(): void {
    this.runState.cargoCount = this.runState.cargoHold.contents.reduce((sum, item) => sum + item.quantity, 0);
  }

  private findEquipmentSlotIndex(instanceId: number): number {
    return this.runState.equipmentLoadout.instances.findIndex((instance) => instance?.instanceId === instanceId);
  }

  public commitCargoToProfile(): number {
    if (this.runState.cargoCommitted || this.runState.cargoCount <= 0) return 0;
    const amount = this.runState.cargoCount;
    this.profileState.depositCargo(amount);
    const cargo = this.runState.cargoHold.onSuccessfulExtraction();
    this.profileState.depositItems(cargo.map((item) => ({ id: item.id, quantity: item.quantity })));
    this.runState.cargoCommitted = true;
    return amount;
  }

  public chooseRoute(id: RouteId): boolean {
    if (this.runState.screen !== 'route' || !this.runState.routeChoices.includes(id)) return false;
    if (!ROUTES.some((route) => route.id === id)) return false;
    this.runState.route = id;
    this.runState.stage += 1;
    this.runState.screen = 'combat';
    return true;
  }

  public returnHome(): void {
    this.runState.screen = 'home';
  }

  public returnTitle(): void {
    this.runState.screen = 'title';
  }
}

function normalizeCombatPerformance(performance?: CombatPerformanceSnapshot): CombatPerformanceSnapshot {
  return {
    peakEnemyCount: normalizePerformanceCount(performance?.peakEnemyCount),
    peakProjectileCount: normalizePerformanceCount(performance?.peakProjectileCount),
    enemyPoolRejections: normalizePerformanceCount(performance?.enemyPoolRejections),
    projectilePoolRejections: normalizePerformanceCount(performance?.projectilePoolRejections),
  };
}

function normalizePerformanceCount(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value ?? 0)) : 0;
}

function normalizeEquipmentContributions(stats: CombatStats): NonNullable<CombatStats['equipmentContributions']> {
  return (stats.equipmentContributions ?? [])
    .map((contribution) => ({
      ...contribution,
      damage: Math.round(contribution.damage * 10) / 10,
      preventedDamage: Math.round(contribution.preventedDamage * 10) / 10,
    }))
    .sort((left, right) => right.damage - left.damage || right.kills - left.kills || right.hits - left.hits || left.equipmentInstanceId - right.equipmentInstanceId);
}
