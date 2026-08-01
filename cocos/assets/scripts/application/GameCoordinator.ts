import { CombatSimulation } from '../core/CombatSimulation';
import { RunSession } from '../core/run/RunSession';
import { RunState } from '../core/run/RunState';
import { ProfileState } from '../core/profile/ProfileState';
import { LocalSaveAdapter } from '../platform/LocalSaveAdapter';
import { LootResolver } from '../core/run/LootResolver';
import { ACHIEVEMENTS, EQUIPMENT, PETS, findEquipment } from '../content/content-registry';
import type { RunScreen } from '../core/run/RunState';
import type { GameCommand } from '../core/contracts/commands';
import type { GameEvent } from '../core/contracts/events';
import type { AppSnapshot } from '../core/contracts/snapshots';
import type { InputState } from '../core/types';
import type { DropId } from '../core/contracts/ids';

export class GameCoordinator {
  private readonly session: RunSession;
  private readonly saveAdapter: LocalSaveAdapter;
  private readonly events: GameEvent[] = [];
  private simulation: CombatSimulation | null = null;
  private movement: InputState = { x: 0, y: 0 };
  private settlementUpgradeApplied = false;
  private combatSeed = 0;
  private readonly announcedDrops = new Set<DropId>();

  public constructor(saveAdapter = new LocalSaveAdapter()) {
    this.saveAdapter = saveAdapter;
    const save = saveAdapter.load();
    this.session = new RunSession(new RunState(), new ProfileState(save.profile));
  }

  public dispatch(command: GameCommand): void {
    if (command.type === 'screen.open') {
      if (command.screen === 'title') this.session.returnTitle();
      if (command.screen === 'home') this.session.openHome();
      if (command.screen === 'pet-select') this.session.openPetSelection();
      this.simulation = null;
      return;
    }
    if (command.type === 'mode.select') {
      this.session.selectMode(command.modeId);
      return;
    }
    if (command.type === 'difficulty.select') {
      this.session.selectDifficulty(command.difficultyId);
      return;
    }
    if (command.type === 'pet.select') {
      this.session.selectPet(command.petId);
      return;
    }
    if (command.type === 'loadout.toggle') {
      this.session.toggleEquipment(command.equipmentId);
      return;
    }
    if (command.type === 'run.start') {
      if (this.session.screen === 'loadout' && this.session.startRun()) this.beginCombat();
      return;
    }
    if (command.type === 'run.restart-stage') {
      if (this.session.screen === 'combat') this.beginCombat();
      return;
    }
    if (command.type === 'run.skip-stage') {
      if (this.session.screen === 'combat' && this.simulation) {
        this.finishCombat(true);
      }
      return;
    }
    if (command.type === 'run.extract') {
      if (!this.session.canExtract()) return;
      this.session.commitCargoToProfile();
      this.session.profileState.unlockFurniture('memorial-lamp');
      this.session.returnHome();
      this.simulation = null;
      this.recordSuccessfulRun(true);
      this.events.push({ type: 'cargo.changed' });
      this.events.push({ type: 'run.ended', result: 'extracted' });
      this.persistProfile();
      return;
    }
    if (command.type === 'combat.move') {
      this.movement = { x: command.x, y: command.y };
      return;
    }
    if (command.type === 'combat.tick') {
      this.tickCombat(command.deltaSeconds);
      return;
    }
    if (command.type === 'combat.collect') {
      this.collectDrop(command.dropId);
      return;
    }
    if (command.type === 'upgrade.choose') {
      if (!this.settlementUpgradeApplied && this.session.applyUpgrade(command.upgradeId)) {
        this.settlementUpgradeApplied = true;
      }
      return;
    }
    if (command.type === 'skill.choose') {
      if (this.session.chooseSkill(command.skillId)) {
        this.events.push({ type: 'skill.chosen', skillId: command.skillId, level: this.session.runState.level });
      }
      return;
    }
    if (command.type === 'equipment.acquire') {
      const acquired = this.session.chooseEquipmentReward(command.rewardId, command.equipmentId);
      if (acquired) this.events.push({ type: 'equipment.changed' });
      return;
    }
    if (command.type === 'equipment.merge') {
      if (this.session.mergeEquipment(command.instanceId)) this.events.push({ type: 'equipment.changed', instanceId: command.instanceId });
      return;
    }
    if (command.type === 'equipment.replace') {
      if (this.session.replaceEquipment(command.slotIndex, command.equipmentId)) this.events.push({ type: 'equipment.changed' });
      return;
    }
    if (command.type === 'equipment.abandon') {
      if (this.session.abandonEquipment(command.instanceId)) this.events.push({ type: 'equipment.changed', instanceId: command.instanceId });
      return;
    }
    if (command.type === 'equipment.specialize') {
      if (this.session.specializeEquipment(command.instanceId, command.specialization)) this.events.push({ type: 'equipment.changed', instanceId: command.instanceId });
      return;
    }
    if (command.type === 'equipment.overclock') {
      if (this.session.overclockEquipment(command.instanceId, command.enabled)) this.events.push({ type: 'equipment.changed', instanceId: command.instanceId });
      return;
    }
    if (command.type === 'cargo.choose') {
      if (this.session.chooseCargo(command.rewardId, command.cargoId)) {
        this.events.push({ type: 'cargo.changed' });
        this.events.push({ type: 'reward.resolved', rewardId: command.rewardId });
      }
      return;
    }
    if (command.type === 'cargo.replace') {
      if (this.session.chooseCargo(command.rewardId, command.cargoId, command.slotIndex)) {
        this.events.push({ type: 'cargo.changed' });
        this.events.push({ type: 'reward.resolved', rewardId: command.rewardId });
      }
      return;
    }
    if (command.type === 'cargo.protect') {
      if (this.session.protectCargo(command.slotIndex)) this.events.push({ type: 'cargo.changed' });
      return;
    }
    if (command.type === 'settlement.continue') {
      if (this.session.screen !== 'settlement' || this.session.runState.pendingRewards.length > 0) return;
      this.session.continueFromSettlement();
      if (this.session.victory) {
        const committed = this.session.commitCargoToProfile();
        if (committed > 0) this.session.profileState.unlockFurniture('memorial-lamp');
        if (committed > 0) this.events.push({ type: 'cargo.changed' });
        this.events.push({ type: 'run.ended', result: 'victory' });
        this.recordSuccessfulRun(false);
        this.persistProfile();
      }
      const nextScreen: RunScreen = this.session.runState.snapshot().screen;
      if (nextScreen !== 'combat') this.simulation = null;
      return;
    }
    if (command.type === 'route.choose') {
      if (this.session.chooseRoute(command.routeId)) this.beginCombat();
      return;
    }
    if (command.type === 'home.place') {
      if (this.session.profileState.placeFurniture(command.furnitureId, command.slotId)) this.persistProfile();
      return;
    }
    if (command.type === 'home.remove') {
      if (this.session.profileState.removeFurniture(command.slotId)) this.persistProfile();
    }
  }

  public snapshot(): AppSnapshot {
    const run = this.session.runState.snapshot();
    return {
      version: 1,
      screen: run.screen,
      mode: run.mode,
      run,
      build: this.session.buildSnapshot(),
      profile: this.session.profileState.snapshot(),
      combat: this.simulation?.snapshot() ?? null,
    };
  }

  public consumeEvents(): GameEvent[] {
    return this.events.splice(0, this.events.length);
  }

  public get upgradeAppliedThisSettlement(): boolean {
    return this.settlementUpgradeApplied;
  }

  private beginCombat(): void {
    const seed = 0xa100000 + this.session.stage * 7919 + this.session.records.length * 97;
    this.combatSeed = seed;
    this.announcedDrops.clear();
    this.simulation = new CombatSimulation(this.session.getCombatOptions(seed));
    this.settlementUpgradeApplied = false;
    this.movement = { x: 0, y: 0 };
    this.events.push({ type: 'combat.started', stage: this.session.stage, seed });
  }

  private tickCombat(deltaSeconds: number): void {
    if (this.session.screen !== 'combat' || !this.simulation) return;
    this.simulation.update(deltaSeconds, this.movement);
    for (const event of this.simulation.consumeEvents()) {
      if (event.type === 'enemy-killed') {
        this.events.push({ type: 'enemy.killed', enemyId: event.enemyId, enemyKind: event.enemyKind, x: event.x, y: event.y });
      } else if (event.type === 'elite-killed') {
        this.events.push({ type: 'elite.killed', enemyId: event.enemyId, chestId: event.chestId });
      } else if (event.type === 'boss-phase-changed') {
        this.events.push({ type: 'boss.phase-changed', phase: event.phase });
      } else if (event.type === 'hit') {
        this.events.push({
          type: 'combat.hit',
          enemyId: event.enemyId,
          enemyKind: event.enemyKind,
          weaponId: event.weaponId,
          sourceId: event.sourceId,
          damage: event.damage,
          x: event.x,
          y: event.y,
        });
      } else if (event.type === 'player-hit') {
        this.events.push({ type: 'player.damaged', amount: event.damage });
      } else if (event.type === 'shot') {
        this.events.push({ type: 'weapon.fired', weaponId: event.weaponId, sourceId: event.sourceId, faction: event.faction, x: event.x, y: event.y });
      }
    }
    this.announceNewDrops();
    const bossDefeated = this.session.stage >= 10 && this.simulation.enemyCount === 0;
    if (this.simulation.player.hp <= 0 || this.simulation.stats.elapsed >= this.simulation.combatDuration || bossDefeated) {
      this.finishCombat(this.simulation.player.hp > 0);
    }
  }

  private collectDrop(dropId: DropId): void {
    if (this.session.screen !== 'combat' || !this.simulation) return;
    const drop = this.simulation.collectDrop(dropId);
    if (!drop) return;
    this.announcedDrops.delete(drop.id);
    this.events.push({ type: 'drop.collected', dropId: drop.id, dropKind: drop.kind });
    if (drop.kind === 'experience') {
      const levels = this.session.gainExperience(drop.amount);
      this.events.push({ type: 'experience.gained', amount: drop.amount, total: this.session.runState.experience });
      for (const level of levels) {
        const reward = this.session.runState.pendingRewards[this.session.runState.pendingRewards.length - 1];
        if (reward) this.events.push({ type: 'reward.pending', rewardId: reward.id, kind: reward.kind });
        this.events.push({ type: 'level.up', level });
      }
    } else if (drop.kind === 'healing') {
      const healed = this.simulation.healPlayer(drop.amount);
      if (healed > 0) this.events.push({ type: 'player.healed', amount: healed });
    } else if (drop.kind === 'equipment-chest') {
      const offer = LootResolver.resolveEquipment(this.combatSeed, this.session.stage, true);
      this.session.queueEquipmentReward(offer);
      this.events.push({ type: 'reward.pending', rewardId: offer.offerId, kind: 'equipment-chest' });
    } else if (drop.kind === 'sealed-cargo') {
      const offer = LootResolver.resolveSealedCargo(this.combatSeed, this.session.stage, this.session.buildSnapshot().stats.luck, true);
      this.session.queueCargoReward(offer, true);
      this.events.push({ type: 'reward.pending', rewardId: offer.offerId, kind: 'sealed-cargo' });
    }
  }

  private announceNewDrops(): void {
    if (!this.simulation) return;
    for (const drop of this.simulation.snapshot().drops) {
      if (this.announcedDrops.has(drop.id)) continue;
      this.announcedDrops.add(drop.id);
      this.events.push({ type: 'drop.spawned', dropId: drop.id, dropKind: drop.kind });
    }
  }

  private finishCombat(survived: boolean): void {
    if (!this.simulation) return;
    this.session.finishCombat(this.simulation.stats, survived);
    this.events.push(survived ? { type: 'stage.cleared', stage: this.session.stage } : { type: 'run.ended', result: 'defeat' });
    if (this.session.screen !== 'combat') this.simulation = null;
  }

  private persistProfile(): void {
    this.saveAdapter.save(this.session.profileState.toSave(), { audioEnabled: true, musicVolume: 1, sfxVolume: 1 });
  }

  private recordSuccessfulRun(extracted: boolean): void {
    if (extracted) this.session.profileState.recordAchievement('first-extraction');
    if (!extracted) {
      const totalDamage = this.session.records.reduce((sum, record) => sum + record.damageTaken, 0);
      const newAchievements = this.session.profileState.achievementTracker.evaluate({
        petId: this.session.selectedPet,
        victory: true,
        damageTaken: totalDamage,
        weapons: this.session.selectedEquipment,
        weaponKinds: this.session.selectedEquipment.map((id) => findEquipment(id).attackLanguage),
        eliteKilledAtLowHealth: false,
        difficulty: this.session.difficulty,
      });
      for (const achievement of newAchievements) {
        this.session.profileState.recordAchievement(achievement);
        const reward = ACHIEVEMENTS.find((item) => item.id === achievement)?.reward;
        if (reward && PETS.some((pet) => pet.id === reward)) this.session.profileState.unlockPet(reward as typeof PETS[number]['id']);
        if (reward && EQUIPMENT.some((item) => item.id === reward)) this.session.profileState.unlockEquipment(reward as typeof EQUIPMENT[number]['id']);
      }
      this.session.profileState.recordDifficulty(this.session.difficulty);
    }
    this.session.profileState.research.recordRun(
      this.session.selectedPet,
      this.session.selectedEquipment,
      this.session.profileState.storedCargo.map((item) => item.id),
    );
  }
}
