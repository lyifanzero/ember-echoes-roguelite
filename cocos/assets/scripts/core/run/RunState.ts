import type { DifficultyId, EquipmentId, GameModeId, PetId, RouteId, UpgradeId } from '../contracts/ids';
import type { PendingRewardSnapshot, RunOutcome, RunSnapshot, StageRecordSnapshot } from '../contracts/snapshots';
import { EquipmentLoadout } from './EquipmentLoadout';
import { CargoHold } from './CargoHold';
import { appendInputDigest, deriveSeed } from '../math';
import { findLoot } from '../../content/loot';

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
  public finalStage = 3;
  public readonly extractionStages: number[] = [2];
  public route: RouteId = 'quiet-crater';
  public readonly routeChoices: RouteId[] = ['salvage-field', 'rift-storm', 'quiet-crater'];
  public runSeed = 0;
  public routeSeed = 0;
  public combatSeed = 0;
  public lootSeed = 0;
  public upgradeSeed = 0;
  public lootRolls = 0;
  public inputFrames = 0;
  public inputDigest = 0x811c9dc5;
  public cargoCount = 0;
  public cargoCommitted = false;
  public experience = 0;
  public level = 1;
  public readonly pendingRewards: PendingRewardSnapshot[] = [];
  public outcome: RunOutcome = 'active';

  public resetForNewRun(runSeed: number): void {
    this.stage = 1;
    this.route = 'quiet-crater';
    this.routeChoices.length = 0;
    this.records.length = 0;
    this.upgrades.length = 0;
    this.cargoCount = 0;
    this.cargoCommitted = false;
    this.experience = 0;
    this.level = 1;
    this.pendingRewards.length = 0;
    this.cargoHold.clear();
    this.outcome = 'active';
    this.runSeed = runSeed >>> 0;
    this.routeSeed = 0;
    this.combatSeed = deriveSeed(this.runSeed, this.stage, 'combat');
    this.lootSeed = deriveSeed(this.runSeed, this.stage, 'loot');
    this.upgradeSeed = deriveSeed(this.runSeed, this.level, 'upgrade');
    this.lootRolls = 0;
    this.inputFrames = 0;
    this.inputDigest = 0x811c9dc5;
    this.screen = 'combat';
  }

  public prepareStageRandomStreams(): void {
    this.combatSeed = deriveSeed(this.runSeed, this.stage, 'combat');
    this.lootSeed = deriveSeed(this.runSeed, this.stage, 'loot');
    this.lootRolls = 0;
  }

  public nextLootRollSeed(): number {
    const seed = deriveSeed(this.lootSeed, this.lootRolls, 'loot');
    this.lootRolls += 1;
    return seed;
  }

  public recordCombatInput(x: number, y: number, deltaSeconds: number): void {
    this.inputDigest = appendInputDigest(this.inputDigest, x, y, deltaSeconds);
    this.inputFrames += 1;
  }

  public pauseCombat(): boolean {
    if (this.screen !== 'combat' || this.outcome !== 'active') return false;
    this.screen = 'pause';
    return true;
  }

  public resumeCombat(): boolean {
    if (this.screen !== 'pause' || this.outcome !== 'active') return false;
    this.screen = 'combat';
    return true;
  }

  public configureExpedition(finalStage: number, extractionStages: readonly number[]): void {
    this.finalStage = finalStage;
    this.extractionStages.length = 0;
    this.extractionStages.push(...extractionStages);
  }

  public snapshot(): RunSnapshot {
    const cargo = this.cargoHold.snapshot();
    const checkpoint = this.screen === 'settlement' && this.extractionStages.includes(this.stage);
    const securedQuantity = cargo.items.reduce((sum, item) => sum + (item.secure ? item.quantity : 0), 0);
    const atRiskQuantity = cargo.items.reduce((sum, item) => sum + (item.secure ? 0 : item.quantity), 0);
    const atRiskSlots = cargo.items.reduce((sum, item) => sum + (item.secure ? 0 : item.slots * item.quantity), 0);
    return {
      screen: this.screen,
      mode: this.mode,
      difficulty: this.difficulty,
      stage: this.stage,
      finalStage: this.finalStage,
      extractionStages: [...this.extractionStages],
      route: this.route,
      routeChoices: [...this.routeChoices],
      replay: {
        version: 3,
        mode: this.mode,
        difficulty: this.difficulty,
        stage: this.stage,
        route: this.route,
        selectedPet: this.selectedPet,
        selectedEquipment: [...this.selectedEquipment],
        upgrades: [...this.upgrades],
        runSeed: this.runSeed,
        routeSeed: this.routeSeed,
        combatSeed: this.combatSeed,
        lootSeed: this.lootSeed,
        upgradeSeed: this.upgradeSeed,
        lootRolls: this.lootRolls,
        inputFrames: this.inputFrames,
        inputDigest: this.inputDigest,
      },
      routeSeed: this.routeSeed,
      cargoCount: this.cargoCount,
      cargoHold: cargo,
      extractionDecision: {
        checkpoint,
        canChoose: checkpoint && this.pendingRewards.length === 0 && this.cargoCount > 0 && !this.cargoCommitted,
        extractQuantity: securedQuantity + atRiskQuantity,
        securedQuantity,
        atRiskQuantity,
        securedSlots: cargo.usedSecureSlots,
        atRiskSlots,
        nextStage: checkpoint && this.stage < this.finalStage ? this.stage + 1 : null,
      },
      experience: this.experience,
      experienceToNextLevel: this.experienceToNextLevel(),
      level: this.level,
      skillPoints: this.skillPoints,
      pendingRewards: this.pendingRewards.map((reward) => {
        if (reward.kind === 'experience-level-up') {
          return { id: reward.id, kind: reward.kind, choices: [...reward.choices] };
        }
        if (reward.kind === 'equipment-chest') {
          return {
            id: reward.id,
            kind: reward.kind,
            choices: [...reward.choices],
            elite: reward.elite,
            selectedEquipmentId: reward.selectedEquipmentId,
            resolution: reward.resolution,
            targetInstanceId: reward.targetInstanceId,
            previews: reward.choices.map((equipmentId) => ({ ...this.equipmentLoadout.previewAcquire(equipmentId) })),
          };
        }
        const selectedCargoId = reward.selectedCargoId;
        return {
          id: reward.id,
          kind: reward.kind,
          choices: [...reward.choices],
          elite: reward.elite,
          selectedCargoId,
          resolution: reward.resolution,
          previews: reward.choices.map((cargoId) => ({
            cargoId,
            outcome: this.cargoHold.previewAdd(cargoId),
            slots: findLoot(cargoId).slots,
          })),
          replacementPreviews: selectedCargoId === null ? [] : cargo.items.map((item, slotIndex) => {
            const preview = this.cargoHold.previewReplace(slotIndex, selectedCargoId);
            return {
              slotIndex,
              cargoId: item.id,
              quantity: item.quantity,
              slots: item.slots,
              secure: item.secure,
              canReplace: preview.result !== 'full',
              removedQuantity: preview.removedQuantity,
              freedSlots: preview.freedSlots,
            };
          }),
        };
      }),
      canExtract: this.canExtract(),
      cargoCommitted: this.cargoCommitted,
      outcome: this.outcome,
      records: this.records.map((record) => ({
        ...record,
        dominantThreat: record.dominantThreat ? { ...record.dominantThreat } : null,
        finalHit: record.finalHit ? { ...record.finalHit } : null,
        equipmentContributions: record.equipmentContributions.map((contribution) => ({ ...contribution })),
        performance: { ...record.performance },
      })),
    };
  }

  public experienceToNextLevel(): number {
    return 100 + (this.level - 1) * 45;
  }

  public get skillPoints(): number {
    return this.pendingRewards.filter((reward) => reward.kind === 'experience-level-up').length;
  }

  public canExtract(): boolean {
    return this.screen === 'settlement'
      && this.extractionStages.includes(this.stage)
      && this.cargoCount > 0
      && this.pendingRewards.length === 0
      && !this.cargoCommitted;
  }
}
