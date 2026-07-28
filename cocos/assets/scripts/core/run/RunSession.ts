import {
  EQUIPMENT,
  PETS,
  ROUTES,
  UPGRADES,
  findPet,
  findRoute,
} from '../../content/content-registry';
import { ProfileState } from '../profile/ProfileState';
import { RunState, type GameMode, type RunScreen, type StageRecord } from './RunState';
import type { EquipmentId, PetId, RouteId, UpgradeId } from '../contracts/ids';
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

  public get selectedEquipment(): EquipmentId[] {
    return this.runState.selectedEquipment;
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

  public get victory(): boolean {
    return this.runState.victory;
  }

  public selectMode(mode: GameMode): void {
    this.runState.mode = mode;
  }

  public openPetSelection(): void {
    this.runState.screen = 'pet-select';
  }

  public openHome(): void {
    this.runState.screen = 'home';
  }

  public selectPet(id: PetId): void {
    this.runState.selectedPet = id;
    this.runState.screen = 'loadout';
  }

  public toggleEquipment(id: EquipmentId): boolean {
    const definition = EQUIPMENT.find((item) => item.id === id);
    if (!definition) return false;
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
    const stageScale = this.runState.mode === 'endless' ? 1 : 1 + (this.runState.stage - 1) * 0.18;
    return {
      seed,
      durationSeconds: this.runState.mode === 'endless' ? 180 : 38 + this.runState.stage * 7,
      maxHp,
      moveSpeed,
      precision: pet.precision,
      damageMultiplier,
      fireRateMultiplier,
      damageReduction: Math.min(0.55, damageReduction),
      equipment: [...this.runState.selectedEquipment],
      enemyHealthMultiplier: route.enemyHealthMultiplier * stageScale,
      enemySpeedMultiplier: route.enemySpeedMultiplier * (1 + (this.runState.stage - 1) * 0.05),
      spawnRateMultiplier: route.spawnRateMultiplier * (1 + (this.runState.stage - 1) * 0.09),
    };
  }

  public finishCombat(stats: CombatStats, survived: boolean): void {
    if (!survived) {
      this.runState.victory = false;
      this.runState.screen = 'result';
      return;
    }
    const pet = findPet(this.runState.selectedPet);
    const routeBonus = this.runState.route === 'salvage-field' ? 1 : 0;
    const luckyBonus = pet.luck >= 0.2 && stats.kills >= 8 ? 1 : 0;
    const cargoGain = 1 + routeBonus + luckyBonus;
    this.runState.cargoCount += cargoGain;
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
    if (this.runState.stage >= 3) {
      this.runState.victory = true;
      this.runState.screen = 'result';
      return;
    }
    this.runState.screen = 'route';
  }

  public canExtract(): boolean {
    return this.runState.screen === 'settlement' && this.runState.cargoCount > 0 && !this.runState.cargoCommitted;
  }

  public commitCargoToProfile(): number {
    if (this.runState.cargoCommitted || this.runState.cargoCount <= 0) return 0;
    const amount = this.runState.cargoCount;
    this.profileState.depositCargo(amount);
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
