import {
  EQUIPMENT,
  PETS,
  ROUTES,
  UPGRADES,
  DIFFICULTIES,
  STAGES,
  findPet,
  findRoute,
} from '../../content/content-registry';
import { ProfileState } from '../profile/ProfileState';
import { RunState, type GameMode, type RunScreen, type StageRecord } from './RunState';
import { EquipmentLoadout } from './EquipmentLoadout';
import { RouteGenerator } from './RouteGenerator';
import type { EquipmentOffer, LootOffer } from './LootResolver';
import type { CargoId, DifficultyId, EquipmentId, PetId, RewardId, RouteId, SkillId, UpgradeId } from '../contracts/ids';
import type { BuildSnapshot, BuildStatSourceSnapshot } from '../contracts/snapshots';
import type { CombatOptions, CombatStats } from '../types';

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
    for (const upgrade of this.runState.upgrades) {
      if (upgrade === 'volatile-core') {
        damageMultiplier *= 1.18;
        maxHp -= 10;
        sources.push({ stat: 'damage', source: 'upgrade', sourceId: upgrade, value: 0.18 });
        sources.push({ stat: 'max-hp', source: 'upgrade', sourceId: upgrade, value: -10 });
      } else if (upgrade === 'rapid-servos') {
        fireRateMultiplier *= 1.16;
        moveSpeed *= 0.93;
        sources.push({ stat: 'fire-rate', source: 'upgrade', sourceId: upgrade, value: 0.16 });
        sources.push({ stat: 'move-speed', source: 'upgrade', sourceId: upgrade, value: -0.07 });
      } else if (upgrade === 'reinforced-suit') {
        damageReduction += 0.12;
        maxHp += 8;
        damageMultiplier *= 0.92;
        sources.push({ stat: 'damage-reduction', source: 'upgrade', sourceId: upgrade, value: 0.12 });
        sources.push({ stat: 'max-hp', source: 'upgrade', sourceId: upgrade, value: 8 });
        sources.push({ stat: 'damage', source: 'upgrade', sourceId: upgrade, value: -0.08 });
      }
    }
    if (this.runState.equipmentLoadout.ids.includes('crystal-shield')) {
      damageReduction += 0.2;
      sources.push({ stat: 'damage-reduction', source: 'equipment', sourceId: 'crystal-shield', value: 0.2 });
    }
    const loadout = this.runState.equipmentLoadout.ids.length > 0
      ? this.runState.equipmentLoadout
      : EquipmentLoadout.fromIds(this.runState.selectedEquipment);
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
        sources,
      },
    };
  }

  public get victory(): boolean {
    return this.runState.victory;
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

  public startRun(): boolean {
    if (this.runState.selectedEquipment.length !== 2) return false;
    this.runState.resetForNewRun();
    this.runState.equipmentLoadout.resetFromIds(this.runState.selectedEquipment);
    return true;
  }

  public getCombatOptions(seed: number): CombatOptions {
    const pet = findPet(this.runState.selectedPet);
    const route = findRoute(this.runState.route);
    let maxHp = pet.maxHp;
    let moveSpeed = pet.moveSpeed;
    let damageMultiplier = pet.damageMultiplier;
    let fireRateMultiplier = 1;
    let damageReduction = pet.damageReduction;
    for (const upgrade of this.runState.upgrades) {
      if (upgrade === 'volatile-core') {
        damageMultiplier *= 1.18;
        maxHp -= 10;
      } else if (upgrade === 'rapid-servos') {
        fireRateMultiplier *= 1.16;
        moveSpeed *= 0.93;
      } else if (upgrade === 'reinforced-suit') {
        damageReduction += 0.12;
        maxHp += 8;
        damageMultiplier *= 0.92;
      }
    }
    if (this.runState.selectedEquipment.includes('crystal-shield')) {
      damageReduction += 0.2;
    }
    const stage = STAGES.find((item) => item.stage === this.runState.stage) ?? STAGES[STAGES.length - 1];
    const difficulty = DIFFICULTIES.find((item) => item.id === this.runState.difficulty) ?? DIFFICULTIES[0];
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
      equipment: this.runState.equipmentLoadout.ids.length > 0
        ? this.runState.equipmentLoadout.ids
        : [...this.runState.selectedEquipment],
      equipmentProgression: Object.fromEntries(
        this.runState.equipmentLoadout.instances
          .filter((instance): instance is NonNullable<typeof instance> => instance !== null)
          .map((instance) => [instance.equipmentId, {
            level: instance.level,
            specialization: instance.specialization,
            overclocked: instance.overclocked,
          }]),
      ),
      enemyHealthMultiplier: route.enemyHealthMultiplier * stageScale * difficulty.enemyHealthMultiplier,
      enemySpeedMultiplier: route.enemySpeedMultiplier * (1 + (this.runState.stage - 1) * 0.05) * difficulty.enemySpeedMultiplier,
      spawnRateMultiplier: route.spawnRateMultiplier * (1 + (this.runState.stage - 1) * 0.09) * difficulty.spawnRateMultiplier,
      enemyKinds: [...stage.enemyKinds],
      eliteEverySeconds: stage.eliteChance > 0 ? stage.durationSeconds * (1 - stage.eliteChance) : Number.POSITIVE_INFINITY,
      boss: stage.boss,
      petId: this.runState.selectedPet,
    };
  }

  public finishCombat(stats: CombatStats, survived: boolean): void {
    if (!survived) {
      this.runState.cargoHold.onDefeat();
      this.runState.cargoCount = this.runState.cargoHold.contents.reduce((sum, item) => sum + item.quantity, 0);
      this.runState.victory = false;
      this.runState.screen = 'result';
      return;
    }
    const pet = findPet(this.runState.selectedPet);
    const routeBonus = this.runState.route === 'salvage-field' ? 1 : 0;
    const luckyBonus = pet.luck >= 0.2 && stats.kills >= 8 ? 1 : 0;
    const cargoGain = 1 + routeBonus + luckyBonus;
    for (let index = 0; index < cargoGain; index++) {
      if (this.runState.cargoHold.add('recovered-parts') !== 'full') this.runState.cargoCount += 1;
    }
    this.runState.records.push({
      stage: this.runState.stage,
      kills: stats.kills,
      damageTaken: Math.round(stats.damageTaken),
      cargo: cargoGain > 1 ? `密封物资箱 ×${cargoGain}` : '密封物资箱 ×1',
    });
    if (this.runState.mode === 'endless') {
      this.runState.victory = true;
      this.runState.screen = 'result';
      return;
    }
    this.runState.screen = 'settlement';
  }

  public applyUpgrade(id: UpgradeId): boolean {
    if (!UPGRADES.some((upgrade) => upgrade.id === id)) return false;
    this.runState.upgrades.push(id);
    return true;
  }

  public continueFromSettlement(): void {
    if (this.runState.screen !== 'settlement' || this.runState.pendingRewards.length > 0) return;
    if (this.runState.stage >= 10) {
      this.runState.victory = true;
      this.runState.screen = 'result';
      return;
    }
    const routeSeed = this.runState.stage * 7919 + this.runState.records.length * 97;
    this.runState.routeSeed = routeSeed;
    this.runState.routeChoices.length = 0;
    this.runState.routeChoices.push(...new RouteGenerator(routeSeed).choicesForStage(this.runState.stage + 1).map((route) => route.id));
    this.runState.screen = 'route';
  }

  public canExtract(): boolean {
    return this.runState.canExtract();
  }

  public chooseSkill(skillId: SkillId): boolean {
    if (this.runState.screen !== 'settlement' || this.runState.skillPoints <= 0) return false;
    if (!UPGRADES.some((upgrade) => upgrade.id === skillId)) return false;
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.kind === 'experience-level-up' && reward.choices.includes(skillId));
    this.runState.skillPoints -= 1;
    this.runState.upgrades.push(skillId);
    if (rewardIndex >= 0) this.runState.pendingRewards.splice(rewardIndex, 1);
    return true;
  }

  public gainExperience(amount: number): number[] {
    const levels: number[] = [];
    if (amount <= 0) return levels;
    this.runState.experience += amount;
    while (this.runState.experience >= this.runState.experienceToNextLevel()) {
      this.runState.experience -= this.runState.experienceToNextLevel();
      this.runState.level += 1;
      this.runState.skillPoints += 1;
      levels.push(this.runState.level);
      this.runState.pendingRewards.push({
        id: `skill-level-${this.runState.level}` as import('../contracts/ids').RewardId,
        kind: 'experience-level-up',
        choices: [...UPGRADES.map((upgrade) => upgrade.id)],
      });
    }
    return levels;
  }

  public queueEquipmentReward(offer: EquipmentOffer): void {
    this.runState.pendingRewards.push({ id: offer.offerId, kind: 'equipment-chest', choices: [...offer.choices], elite: offer.elite });
  }

  public queueCargoReward(offer: LootOffer, elite: boolean): void {
    this.runState.pendingRewards.push({ id: offer.offerId, kind: 'sealed-cargo', choices: [...offer.choices], elite });
  }

  public chooseEquipmentReward(rewardId: import('../contracts/ids').RewardId, equipmentId: EquipmentId): boolean {
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'equipment-chest');
    if (rewardIndex < 0) return false;
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'equipment-chest' || !reward.choices.includes(equipmentId)) return false;
    const acquired = this.runState.equipmentLoadout.acquire(equipmentId, 'reward');
    if (acquired !== 'added' && acquired !== 'merged') return false;
    this.runState.pendingRewards.splice(rewardIndex, 1);
    return true;
  }

  public acquireEquipment(equipmentId: EquipmentId): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    return this.runState.equipmentLoadout.acquire(equipmentId) === 'added';
  }

  public mergeEquipment(instanceId: number): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    const result = this.runState.equipmentLoadout.merge(instanceId);
    return result === 'merged';
  }

  public replaceEquipment(slotIndex: number, equipmentId: EquipmentId): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    return this.runState.equipmentLoadout.replace(slotIndex, equipmentId);
  }

  public abandonEquipment(instanceId: number): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    return this.runState.equipmentLoadout.remove(instanceId);
  }

  public specializeEquipment(instanceId: number, specialization: 'a' | 'b'): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    return this.runState.equipmentLoadout.chooseSpecialization(instanceId, specialization);
  }

  public overclockEquipment(instanceId: number, enabled: boolean): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    return this.runState.equipmentLoadout.chooseOverclock(instanceId, enabled);
  }

  public chooseCargo(rewardId: RewardId, cargoId: CargoId, replaceIndex?: number): boolean {
    if (this.runState.screen !== 'combat' && this.runState.screen !== 'settlement') return false;
    const rewardIndex = this.runState.pendingRewards.findIndex((reward) => reward.id === rewardId && reward.kind === 'sealed-cargo');
    if (rewardIndex < 0) return false;
    const reward = this.runState.pendingRewards[rewardIndex];
    if (reward.kind !== 'sealed-cargo' || !reward.choices.includes(cargoId)) return false;
    const result = replaceIndex === undefined
      ? this.runState.cargoHold.add(cargoId)
      : this.runState.cargoHold.replace(replaceIndex, cargoId);
    if (result === 'full') return false;
    this.runState.pendingRewards.splice(rewardIndex, 1);
    this.syncCargoCount();
    return true;
  }

  public protectCargo(slotIndex: number): boolean {
    return this.runState.cargoHold.secureCurrentItem(slotIndex);
  }

  private syncCargoCount(): void {
    this.runState.cargoCount = this.runState.cargoHold.contents.reduce((sum, item) => sum + item.quantity, 0);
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
