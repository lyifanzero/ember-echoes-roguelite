import type { DifficultyId, EquipmentId, GameModeId, PetId, RouteId, UpgradeId } from '../contracts/ids';
import type { RunSnapshot, StageRecordSnapshot } from '../contracts/snapshots';
import { EquipmentLoadout } from './EquipmentLoadout';
import { CargoHold } from './CargoHold';

export type RunScreen = RunSnapshot['screen'];
export type GameMode = GameModeId;

export interface StageRecord extends StageRecordSnapshot {}

export class RunState {
  public screen: RunScreen = 'title';
  public mode: GameMode = 'expedition';
  public difficulty: DifficultyId = 'standard';
  public selectedPet: PetId = 'cat-scout';
  public readonly selectedEquipment: EquipmentId[] = [];
  public readonly upgrades: UpgradeId[] = [];
  public readonly records: StageRecord[] = [];
  public readonly equipmentLoadout = new EquipmentLoadout();
  public readonly cargoHold = new CargoHold();
  public stage = 1;
  public route: RouteId = 'quiet-crater';
  public readonly routeChoices: RouteId[] = ['salvage-field', 'rift-storm', 'quiet-crater'];
  public routeSeed = 0;
  public cargoCount = 0;
  public cargoCommitted = false;
  public victory = false;

  public resetForNewRun(): void {
    this.stage = 1;
    this.route = 'quiet-crater';
    this.records.length = 0;
    this.upgrades.length = 0;
    this.cargoCount = 0;
    this.cargoCommitted = false;
    this.cargoHold.clear();
    this.victory = false;
    this.screen = 'combat';
  }

  public snapshot(): RunSnapshot {
    return {
      screen: this.screen,
      mode: this.mode,
      difficulty: this.difficulty,
      stage: this.stage,
      route: this.route,
      routeChoices: [...this.routeChoices],
      routeSeed: this.routeSeed,
      cargoCount: this.cargoCount,
      victory: this.victory,
      records: this.records.map((record) => ({ ...record })),
    };
  }
}
