import {
  EQUIPMENT,
  PETS,
  ROUTES,
  UPGRADES,
  findPet,
  findRoute,
  type EquipmentId,
  type PetId,
  type RouteId,
  type UpgradeId,
} from './content';
import type { CombatOptions, CombatStats } from './types';

export type GameMode = 'expedition' | 'endless';
export type RunScreen = 'title' | 'home' | 'pet-select' | 'loadout' | 'combat' | 'settlement' | 'route' | 'result';

export interface StageRecord {
  stage: number;
  kills: number;
  damageTaken: number;
  cargo: string;
}

export class RunSession {
  public screen: RunScreen = 'title';
  public mode: GameMode = 'expedition';
  public selectedPet: PetId = PETS[0].id;
  public readonly selectedEquipment: EquipmentId[] = [];
  public readonly upgrades: UpgradeId[] = [];
  public readonly records: StageRecord[] = [];
  public stage = 1;
  public route: RouteId = ROUTES[2].id;
  public cargoCount = 0;
  public victory = false;

  public selectMode(mode: GameMode): void {
    this.mode = mode;
  }

  public openPetSelection(): void {
    this.screen = 'pet-select';
  }

  public openHome(): void {
    this.screen = 'home';
  }

  public selectPet(id: PetId): void {
    this.selectedPet = id;
    this.screen = 'loadout';
  }

  public toggleEquipment(id: EquipmentId): boolean {
    const definition = EQUIPMENT.find((item) => item.id === id);
    if (!definition) return false;
    const index = this.selectedEquipment.indexOf(id);
    if (index >= 0) {
      this.selectedEquipment.splice(index, 1);
      return true;
    }
    if (this.selectedEquipment.length >= 2) return false;
    this.selectedEquipment.push(id);
    return true;
  }

  public startRun(): boolean {
    if (this.selectedEquipment.length !== 2) return false;
    this.stage = 1;
    this.route = ROUTES[2].id;
    this.records.length = 0;
    this.upgrades.length = 0;
    this.cargoCount = 0;
    this.victory = false;
    this.screen = 'combat';
    return true;
  }

  public getCombatOptions(seed: number): CombatOptions {
    const pet = findPet(this.selectedPet);
    const route = findRoute(this.route);
    let maxHp = pet.maxHp;
    let moveSpeed = pet.moveSpeed;
    let damageMultiplier = pet.damageMultiplier;
    let fireRateMultiplier = 1;
    let damageReduction = pet.damageReduction;
    for (const upgrade of this.upgrades) {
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
    if (this.selectedEquipment.includes('crystal-shield')) {
      damageReduction += 0.2;
    }
    const stageScale = this.mode === 'endless' ? 1 : 1 + (this.stage - 1) * 0.18;
    return {
      seed,
      durationSeconds: this.mode === 'endless' ? 180 : 38 + this.stage * 7,
      maxHp,
      moveSpeed,
      precision: pet.precision,
      damageMultiplier,
      fireRateMultiplier,
      damageReduction: Math.min(0.55, damageReduction),
      equipment: [...this.selectedEquipment],
      enemyHealthMultiplier: route.enemyHealthMultiplier * stageScale,
      enemySpeedMultiplier: route.enemySpeedMultiplier * (1 + (this.stage - 1) * 0.05),
      spawnRateMultiplier: route.spawnRateMultiplier * (1 + (this.stage - 1) * 0.09),
    };
  }

  public finishCombat(stats: CombatStats, survived: boolean): void {
    if (!survived) {
      this.victory = false;
      this.screen = 'result';
      return;
    }
    const pet = findPet(this.selectedPet);
    const routeBonus = this.route === 'salvage-field' ? 1 : 0;
    const luckyBonus = pet.luck >= 0.2 && stats.kills >= 8 ? 1 : 0;
    const cargoGain = 1 + routeBonus + luckyBonus;
    this.cargoCount += cargoGain;
    this.records.push({
      stage: this.stage,
      kills: stats.kills,
      damageTaken: Math.round(stats.damageTaken),
      cargo: cargoGain > 1 ? `密封物资箱 ×${cargoGain}` : '密封物资箱 ×1',
    });
    if (this.mode === 'endless') {
      this.victory = true;
      this.screen = 'result';
      return;
    }
    this.screen = 'settlement';
  }

  public applyUpgrade(id: UpgradeId): boolean {
    if (!UPGRADES.some((upgrade) => upgrade.id === id)) return false;
    this.upgrades.push(id);
    return true;
  }

  public continueFromSettlement(): void {
    if (this.stage >= 3) {
      this.victory = true;
      this.screen = 'result';
      return;
    }
    this.screen = 'route';
  }

  public chooseRoute(id: RouteId): boolean {
    if (!ROUTES.some((route) => route.id === id)) return false;
    this.route = id;
    this.stage += 1;
    this.screen = 'combat';
    return true;
  }

  public returnHome(): void {
    this.screen = 'home';
  }

  public returnTitle(): void {
    this.screen = 'title';
  }
}
