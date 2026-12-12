import { CombatSimulation } from '../core/CombatSimulation';
import { RunSession } from '../core/run/RunSession';
import { RunState } from '../core/run/RunState';
import { ProfileState } from '../core/profile/ProfileState';
import { LocalSaveAdapter } from '../platform/LocalSaveAdapter';
import { RuntimeClockAdapter, type ClockPort } from '../platform/ClockAdapter';
import { HomeCoordinator } from './HomeCoordinator';
import { LootResolver } from '../core/run/LootResolver';
import { ACHIEVEMENTS, ACTIVE_EXPEDITION, EQUIPMENT, FURNITURE_RECIPES, HOME_TROPHIES, PETS, ROUTES, findEquipment, findHomeTrophiesForAchievement, findHomeTrophiesForRoute, findRoute, resolveEquipmentUnlocks } from '../content/content-registry';
import type { RunScreen } from '../core/run/RunState';
import type { GameCommand, HomeCommand } from '../core/contracts/commands';
import type { GameEvent } from '../core/contracts/events';
import type { AppSnapshot, BuildSnapshot, CargoProtectionFeedbackSnapshot, CargoRewardFeedbackSnapshot, EquipmentRewardFeedbackSnapshot, SettlementRewardFeedbackSnapshot, SkillRewardFeedbackSnapshot, SuccessfulReturnSummarySnapshot } from '../core/contracts/snapshots';
import type { CombatEvent, InputState } from '../core/types';
import type { DropId, RewardId } from '../core/contracts/ids';
import type { HomeTrophyDefinition } from '../core/contracts/content-schema';
import { resolveRouteSalvage } from '../core/run/RouteSalvage';
import { resolveExpeditionCraftingPreview } from '../core/run/ExpeditionCraftingPreview';
import { findLoot } from '../content/loot';
import { resolveCraftingMaterialGoals, resolveNextCraftingMaterialGoal } from '../core/home/HomeCraftingGuidance';
import { resolveRouteChoicePreview } from '../core/run/RouteChoicePreview';
import { canOpenMenuScreen } from '../core/run/ScreenNavigation';
import { isDifficultyPlayable, isGameModePlayable } from '../core/run/ModeAvailability';
import { canDispatchPreparationCommand } from '../core/run/PreparationCommandAccess';
import { normalizeAudioVolume, resolveAudioSettings, type AudioSettingsState } from '../core/AudioSettings';

const HOME_COMMAND_TYPES = {
  'home.edit-begin': true,
  'home.edit-commit': true,
  'home.edit-cancel': true,
  'home.edit-undo': true,
  'home.edit-redo': true,
  'home.layout-switch': true,
  'home.room-style-select': true,
  'home.furniture-place': true,
  'home.furniture-move': true,
  'home.furniture-preview': true,
  'home.furniture-preview-clear': true,
  'home.furniture-rotate': true,
  'home.furniture-withdraw': true,
  'home.furniture-craft': true,
  'home.recipe-track': true,
  'home.trophy-display': true,
  'home.trophy-replace': true,
  'home.trophy-remove': true,
  'home.pet-select': true,
  'home.pet-react': true,
  'home.pet-use': true,
  'home.tick': true,
} satisfies Readonly<Record<HomeCommand['type'], true>>;

export class GameCoordinator {
  private readonly session: RunSession;
  private readonly saveAdapter: LocalSaveAdapter;
  private readonly events: GameEvent[] = [];
  private readonly homeCoordinator: HomeCoordinator;
  private simulation: CombatSimulation | null = null;
  private movement: InputState = { x: 0, y: 0 };
  private readonly announcedDrops = new Set<DropId>();
  private successfulReturnSummary: SuccessfulReturnSummarySnapshot | null = null;
  private settlementRewardFeedback: SettlementRewardFeedbackSnapshot | null = null;
  private preparationReturnScreen: 'title' | 'home' | 'result' = 'title';
  private terminalBuildSnapshot: BuildSnapshot | null = null;
  private readonly settings: AudioSettingsState;

  public constructor(
    saveAdapter = new LocalSaveAdapter(),
    session?: RunSession,
    private readonly clock: ClockPort = new RuntimeClockAdapter(),
  ) {
    this.saveAdapter = saveAdapter;
    const save = saveAdapter.load();
    this.settings = resolveAudioSettings(save.settings);
    if (session) {
      this.session = session;
    } else {
      this.session = new RunSession(new RunState(), new ProfileState(save.profile));
    }
    this.homeCoordinator = new HomeCoordinator(this.session.profileState, this.session.profileState.homeResidentPetId);
    if (this.session.screen === 'result' && this.session.outcome !== 'active') this.captureTerminalBuild();
  }

  public dispatch(command: GameCommand): void {
    if (command.type === 'settings.audio-enabled') {
      if (this.settings.audioEnabled === command.enabled) return;
      this.settings.audioEnabled = command.enabled;
      this.persistProfile();
      return;
    }
    if (command.type === 'settings.music-volume') {
      const volume = normalizeAudioVolume(command.volume, this.settings.musicVolume);
      if (this.settings.musicVolume === volume) return;
      this.settings.musicVolume = volume;
      this.persistProfile();
      return;
    }
    if (command.type === 'settings.sfx-volume') {
      const volume = normalizeAudioVolume(command.volume, this.settings.sfxVolume);
      if (this.settings.sfxVolume === volume) return;
      this.settings.sfxVolume = volume;
      this.persistProfile();
      return;
    }
    if (command.type === 'screen.open') {
      const previousScreen = this.session.screen;
      if (!canOpenMenuScreen(previousScreen, command.screen)) return;
      const previousOutcome = this.session.outcome;
      if (command.screen !== 'home' && this.session.screen === 'home' && this.homeCoordinator.snapshot().mode === 'edit') {
        this.homeCoordinator.dispatch({ type: 'home.edit-cancel' });
        this.events.push(...this.homeCoordinator.consumeEvents());
      }
      if (command.screen === 'title') this.session.returnTitle();
      if (command.screen === 'home') {
        this.session.openHome();
        this.homeCoordinator.setPet(this.session.profileState.homeResidentPetId);
        this.homeCoordinator.clearReturnGreeting();
        if (previousScreen === 'result' && previousOutcome !== 'active') {
          this.homeCoordinator.beginReturnGreeting(previousOutcome);
        }
      }
      if (command.screen === 'pet-select') {
        if (previousScreen === 'title' || previousScreen === 'home' || previousScreen === 'result') {
          this.preparationReturnScreen = previousScreen;
        }
        this.homeCoordinator.clearReturnGreeting();
        this.session.openPetSelection();
      }
      if (command.screen === 'title') this.homeCoordinator.clearReturnGreeting();
      this.settlementRewardFeedback = null;
      this.simulation = null;
      return;
    }
    if (command.type === 'screen.back-preparation') {
      if (this.session.screen !== 'pet-select') return;
      if (this.preparationReturnScreen === 'home') {
        this.session.openHome();
        this.homeCoordinator.setPet(this.session.profileState.homeResidentPetId);
        this.homeCoordinator.clearReturnGreeting();
      } else if (this.preparationReturnScreen === 'result' && this.session.outcome !== 'active') {
        this.session.screen = 'result';
      } else {
        this.session.returnTitle();
      }
      this.settlementRewardFeedback = null;
      this.simulation = null;
      return;
    }
    if (this.isHomeCommand(command)) {
      if (this.session.screen !== 'home') return;
      const result = this.homeCoordinator.dispatch(command);
      this.events.push(...this.homeCoordinator.consumeEvents());
      if (result.persist) this.persistProfile();
      return;
    }
    if (command.type === 'mode.select') {
      if (!canDispatchPreparationCommand(this.session.screen, command.type) || !isGameModePlayable(command.modeId)) return;
      this.session.selectMode(command.modeId);
      return;
    }
    if (command.type === 'difficulty.select') {
      if (!canDispatchPreparationCommand(this.session.screen, command.type) || !isDifficultyPlayable(command.difficultyId)) return;
      this.session.selectDifficulty(command.difficultyId);
      return;
    }
    if (command.type === 'pet.select') {
      if (!canDispatchPreparationCommand(this.session.screen, command.type)) return;
      this.session.selectPet(command.petId);
      return;
    }
    if (command.type === 'loadout.toggle') {
      if (!canDispatchPreparationCommand(this.session.screen, command.type)) return;
      this.session.toggleEquipment(command.equipmentId);
      return;
    }
    if (command.type === 'run.start') {
      if (canDispatchPreparationCommand(this.session.screen, command.type)
        && isGameModePlayable(this.session.mode)
        && isDifficultyPlayable(this.session.difficulty)
        && this.session.startRun()) {
        this.successfulReturnSummary = null;
        this.settlementRewardFeedback = null;
        this.terminalBuildSnapshot = null;
        this.persistProfile();
        this.beginCombat();
      }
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
      if (!this.session.completeExtraction()) return;
      this.captureTerminalBuild();
      this.settlementRewardFeedback = null;
      this.session.commitCargoToProfile();
      this.session.profileState.unlockFurniture('memorial-lamp');
      this.simulation = null;
      const summaryEventStart = this.events.length;
      const earnedAt = this.recordSuccessfulRun(true);
      this.captureSuccessfulReturnSummary('extracted', earnedAt, this.events.slice(summaryEventStart));
      this.events.push({ type: 'cargo.changed' });
      this.events.push({ type: 'run.ended', result: 'extracted' });
      this.persistProfile();
      return;
    }
    if (command.type === 'combat.pause') {
      if (this.simulation && this.session.pauseCombat()) {
        this.movement = { x: 0, y: 0 };
        this.events.push({ type: 'combat.paused' });
      }
      return;
    }
    if (command.type === 'combat.resume') {
      if (this.simulation && this.session.resumeCombat()) {
        this.movement = { x: 0, y: 0 };
        this.events.push({ type: 'combat.resumed' });
      }
      return;
    }
    if (command.type === 'combat.move') {
      if (this.session.screen !== 'combat') return;
      this.movement = { x: command.x, y: command.y };
      return;
    }
    if (command.type === 'combat.tick') {
      if (this.session.screen !== 'combat') return;
      this.tickCombat(command.deltaSeconds);
      return;
    }
    if (command.type === 'combat.collect') {
      if (this.session.screen !== 'combat') return;
      this.collectDrop(command.dropId);
      return;
    }
    if (command.type === 'skill.choose') {
      const result = this.session.resolveSkillRewardChoice(command.rewardId, command.skillId);
      if (result.status === 'resolved') this.publishSkillRewardResolution(command.rewardId, result.feedback);
      return;
    }
    if (command.type === 'equipment.acquire') {
      const result = this.session.resolveEquipmentRewardChoice(command.rewardId, command.equipmentId);
      if (result.status === 'resolved') this.publishEquipmentRewardResolution(command.rewardId, result.feedback, true);
      return;
    }
    if (command.type === 'equipment.reward-calibrate') {
      const result = this.session.resolveEquipmentCalibration(command.rewardId, command.equipmentId, command.instanceId);
      if (result.status === 'resolved') this.publishEquipmentRewardResolution(command.rewardId, result.feedback, true);
      return;
    }
    if (command.type === 'equipment.reward-replace') {
      const result = this.session.resolveEquipmentReplacement(command.rewardId, command.equipmentId, command.slotIndex);
      if (result.status === 'resolved') this.publishEquipmentRewardResolution(command.rewardId, result.feedback, true);
      return;
    }
    if (command.type === 'equipment.reward-specialize') {
      const result = this.session.resolveEquipmentSpecialization(command.rewardId, command.equipmentId, command.instanceId, command.specialization);
      if (result.status === 'resolved') this.publishEquipmentRewardResolution(command.rewardId, result.feedback, true);
      return;
    }
    if (command.type === 'equipment.reward-overclock') {
      const result = this.session.resolveEquipmentLevelFive(command.rewardId, command.equipmentId, command.instanceId, command.enabled);
      if (result.status === 'resolved') this.publishEquipmentRewardResolution(command.rewardId, result.feedback, true);
      return;
    }
    if (command.type === 'equipment.reward-abandon') {
      const result = this.session.resolveEquipmentRewardAbandon(command.rewardId);
      if (result.status === 'resolved') this.publishEquipmentRewardResolution(command.rewardId, result.feedback, false);
      return;
    }
    if (command.type === 'cargo.choose') {
      const result = this.session.resolveCargoRewardChoice(command.rewardId, command.cargoId);
      if (result.status === 'resolved') {
        this.publishCargoRewardResolution(command.rewardId, result, true);
      }
      return;
    }
    if (command.type === 'cargo.replace') {
      const result = this.session.resolveCargoRewardChoice(command.rewardId, command.cargoId, command.slotIndex);
      if (result.status === 'resolved') {
        this.publishCargoRewardResolution(command.rewardId, result, true);
      }
      return;
    }
    if (command.type === 'cargo.reward-abandon') {
      const result = this.session.resolveCargoRewardAbandon(command.rewardId);
      if (result.status === 'resolved') {
        this.publishCargoRewardResolution(command.rewardId, {
          action: 'abandoned',
          selectedCargoId: result.selectedCargoId,
          candidateCargoIds: result.candidateCargoIds,
        }, false);
      }
      return;
    }
    if (command.type === 'cargo.protect') {
      const result = this.session.resolveCargoProtection(command.slotIndex);
      if (result.status === 'resolved') this.publishCargoProtection(result.feedback);
      return;
    }
    if (command.type === 'settlement.continue') {
      if (this.session.screen !== 'settlement' || this.session.runState.pendingRewards.length > 0) return;
      this.settlementRewardFeedback = null;
      this.session.continueFromSettlement();
      if (this.session.outcome === 'victory') {
        this.captureTerminalBuild();
        const committed = this.session.commitCargoToProfile();
        if (committed > 0) this.session.profileState.unlockFurniture('memorial-lamp');
        if (committed > 0) this.events.push({ type: 'cargo.changed' });
        const summaryEventStart = this.events.length;
        this.events.push({ type: 'run.ended', result: 'victory' });
        const earnedAt = this.recordSuccessfulRun(false);
        for (const trophy of HOME_TROPHIES) {
          if (trophy.unlock.kind === 'boss-victory') this.unlockHomeTrophy(trophy, earnedAt);
        }
        this.captureSuccessfulReturnSummary('victory', earnedAt, this.events.slice(summaryEventStart));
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
  }

  public snapshot(): AppSnapshot {
    const run = this.session.runState.snapshot();
    const targetStage = run.screen === 'route'
      ? ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === run.stage + 1)
      : undefined;
    const currentStage = run.screen === 'combat' || run.screen === 'pause'
      ? ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === run.stage)
      : undefined;
    const currentRoute = currentStage ? findRoute(run.route) : null;
    const currentRoutePreview = currentStage && currentRoute
      ? resolveRouteChoicePreview(currentRoute, currentStage)
      : null;
    const currentRouteSalvage = currentRoute ? resolveRouteSalvage(currentRoute) : null;
    const bossSalvage = resolveRouteSalvage(findRoute('boss-core'));
    const bossCargo = findLoot(bossSalvage.cargoId);
    const trackedRecipe = FURNITURE_RECIPES.find((recipe) => recipe.furnitureId === this.session.profileState.trackedFurnitureRecipeId);
    return {
      version: 2,
      screen: run.screen,
      preparationReturnScreen: this.preparationReturnScreen,
      settings: { ...this.settings },
      mode: run.mode,
      run,
      build: run.screen === 'result' && this.terminalBuildSnapshot
        ? cloneBuildSnapshot(this.terminalBuildSnapshot)
        : this.session.buildSnapshot(),
      profile: this.session.profileState.snapshot(),
      successfulReturnSummary: this.successfulReturnSummary
        ? {
          ...this.successfulReturnSummary,
          equipmentIds: [...this.successfulReturnSummary.equipmentIds],
          trophyIds: [...this.successfulReturnSummary.trophyIds],
        }
        : null,
      settlementRewardFeedback: this.cloneSettlementRewardFeedback(),
      expeditionHomeProgress: resolveExpeditionCraftingPreview(
        this.session.profileState.storedCargo,
        run.cargoHold,
        FURNITURE_RECIPES,
        { cargoId: bossSalvage.cargoId, quantity: bossSalvage.quantity, slots: bossCargo.slots },
      ),
      trackedRecipeProgress: trackedRecipe
        ? {
          furnitureId: trackedRecipe.furnitureId,
          materialGoals: resolveCraftingMaterialGoals(
            trackedRecipe,
            [...this.session.profileState.storedCargo, ...run.cargoHold.items],
            ROUTES,
          ),
          nextMaterialGoal: resolveNextCraftingMaterialGoal(
            trackedRecipe,
            [...this.session.profileState.storedCargo, ...run.cargoHold.items],
            ROUTES,
          ),
        }
        : null,
      routeDecisionPreviews: targetStage
        ? run.routeChoices.map((routeId) => resolveRouteChoicePreview(findRoute(routeId), targetStage))
        : [],
      currentRouteBriefing: currentStage && currentRoutePreview && currentRouteSalvage
        ? {
          ...currentRoutePreview,
          stage: currentStage.stage,
          salvage: currentRouteSalvage,
        }
        : null,
      combat: this.simulation?.snapshot() ?? null,
      home: this.homeCoordinator.snapshot(),
    };
  }

  public consumeEvents(): GameEvent[] {
    return this.events.splice(0, this.events.length);
  }

  private beginCombat(): void {
    const seed = this.session.prepareCombatStage();
    this.announcedDrops.clear();
    this.simulation = new CombatSimulation(this.session.getCombatOptions(seed));
    this.movement = { x: 0, y: 0 };
    this.events.push({ type: 'combat.started', stage: this.session.stage, seed });
  }

  private tickCombat(deltaSeconds: number): void {
    if (this.session.screen !== 'combat' || !this.simulation) return;
    this.session.recordCombatInput(this.movement.x, this.movement.y, deltaSeconds);
    this.simulation.update(deltaSeconds, this.movement);
    for (const event of this.simulation.consumeEvents()) {
      if (event.type === 'enemy-killed') {
        this.events.push({ type: 'enemy.killed', enemyId: event.enemyId, enemyKind: event.enemyKind, x: event.x, y: event.y });
      } else if (event.type === 'elite-spawned') {
        this.events.push({ type: 'elite.entered', enemyId: event.enemyId, x: event.x, y: event.y });
      } else if (event.type === 'elite-killed') {
        this.events.push({ type: 'elite.killed', enemyId: event.enemyId, chestId: event.chestId });
      } else if (event.type === 'boss-phase-changed') {
        this.events.push({ type: 'boss.phase-changed', phase: event.phase });
      } else if (event.type === 'boss-attack-telegraphed') {
        this.events.push({ type: 'boss.attack-telegraphed', pattern: event.pattern, duration: event.duration });
      } else if (event.type === 'enemy-attack-telegraphed') {
        this.events.push(toEnemyTelegraphGameEvent(event));
      } else if (event.type === 'pet-rule-ready') {
        this.events.push({ type: 'pet.rule-ready', petId: event.petId });
      } else if (event.type === 'pet-rule-triggered') {
        this.events.push({ type: 'pet.rule-triggered', petId: event.petId, effect: event.effect, equipmentId: event.equipmentId });
      } else if (event.type === 'skill-triggered') {
        this.events.push({ type: 'skill.triggered', skillId: event.skillId, effect: event.effect, amount: event.amount, x: event.x, y: event.y });
      } else if (event.type === 'hit') {
        this.events.push(toCombatHitGameEvent(event));
      } else if (event.type === 'player-hit') {
        this.events.push({ type: 'player.damaged', amount: event.damage, source: event.source });
      } else if (event.type === 'shot') {
        this.events.push({ type: 'weapon.fired', weaponId: event.weaponId, sourceId: event.sourceId, faction: event.faction, x: event.x, y: event.y });
      } else if (event.type === 'equipment-effect') {
        this.events.push({
          type: 'equipment.effect',
          effect: event.effect,
          equipmentId: event.equipmentId,
          equipmentInstanceId: event.equipmentInstanceId,
          x: event.x,
          y: event.y,
          targetX: event.targetX,
          targetY: event.targetY,
          radius: event.radius,
        });
      }
    }
    this.announceNewDrops();
    const bossStage = this.session.isBossStage();
    const bossDefeated = bossStage && this.simulation.enemyCount === 0;
    const timedOut = this.simulation.stats.elapsed >= this.simulation.combatDuration;
    if (this.simulation.player.hp <= 0 || timedOut || bossDefeated) {
      this.finishCombat(this.simulation.player.hp > 0 && (!bossStage || bossDefeated));
    }
  }

  private collectDrop(dropId: DropId): void {
    if (this.session.screen !== 'combat' || !this.simulation) return;
    const drop = this.simulation.collectDrop(dropId);
    if (!drop) return;
    this.announcedDrops.delete(drop.id);
    this.events.push({ type: 'drop.collected', dropId: drop.id, dropKind: drop.kind, x: drop.x, y: drop.y });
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
      const offer = LootResolver.resolveEquipment(this.session.nextLootRollSeed(), this.session.stage, true, {
        unlockedEquipment: this.session.profileState.unlockedEquipment,
        equipmentSlots: this.session.equipmentInstances
          .filter((instance): instance is NonNullable<typeof instance> => instance !== null)
          .map((instance) => ({
            equipmentId: instance.equipmentId,
            level: instance.level,
            specialization: instance.specialization,
            overclocked: instance.overclocked,
          })),
        seenEquipment: this.session.profileState.research.weaponsSeen,
      });
      this.session.queueEquipmentReward(offer);
      this.events.push({ type: 'reward.pending', rewardId: offer.offerId, kind: 'equipment-chest' });
    } else if (drop.kind === 'sealed-cargo') {
      const offer = LootResolver.resolveSealedCargo(this.session.nextLootRollSeed(), this.session.stage, this.session.buildSnapshot().stats.luck, true);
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
    this.settlementRewardFeedback = null;
    const combatReport = this.simulation.snapshot();
    this.session.finishCombat(this.simulation.stats, survived, combatReport);
    if (!survived) this.captureTerminalBuild();
    this.events.push(survived ? { type: 'stage.cleared', stage: this.session.stage } : { type: 'run.ended', result: 'defeat' });
    if (!survived) {
      const committed = this.session.commitCargoToProfile();
      if (committed > 0) this.events.push({ type: 'cargo.changed' });
      this.persistProfile();
    }
    if (this.session.screen !== 'combat') this.simulation = null;
  }

  private persistProfile(): void {
    this.saveAdapter.save(this.session.profileState.toSave(), { ...this.settings });
  }

  private publishCargoRewardResolution(
    rewardId: RewardId,
    feedback: CargoRewardFeedbackSnapshot,
    cargoChanged: boolean,
  ): void {
    const storedFeedback: CargoRewardFeedbackSnapshot = feedback.action === 'abandoned'
      ? { ...feedback, candidateCargoIds: [...feedback.candidateCargoIds] }
      : { ...feedback };
    this.settlementRewardFeedback = { kind: 'cargo', feedback: storedFeedback };
    if (cargoChanged) this.events.push({ type: 'cargo.changed' });
    if (feedback.action === 'replaced') {
      this.events.push({ type: 'cargo.reward-resolved', rewardId, ...feedback });
    } else if (feedback.action === 'abandoned') {
      this.events.push({ type: 'cargo.reward-resolved', rewardId, ...feedback, candidateCargoIds: [...feedback.candidateCargoIds] });
    } else {
      this.events.push({ type: 'cargo.reward-resolved', rewardId, ...feedback });
    }
    this.events.push({ type: 'reward.resolved', rewardId });
  }

  private publishCargoProtection(feedback: CargoProtectionFeedbackSnapshot): void {
    const storedFeedback: CargoProtectionFeedbackSnapshot = { ...feedback };
    this.settlementRewardFeedback = { kind: 'cargo', feedback: storedFeedback };
    this.events.push({ type: 'cargo.changed' });
    this.events.push({ type: 'cargo.protected', feedback: storedFeedback });
  }

  private publishEquipmentRewardResolution(
    rewardId: RewardId,
    feedback: EquipmentRewardFeedbackSnapshot,
    equipmentChanged: boolean,
  ): void {
    const storedFeedback: EquipmentRewardFeedbackSnapshot = feedback.action === 'abandoned'
      ? { ...feedback, candidateEquipmentIds: [...feedback.candidateEquipmentIds] }
      : { ...feedback };
    this.settlementRewardFeedback = { kind: 'equipment', feedback: storedFeedback };
    if (equipmentChanged) this.events.push({ type: 'equipment.changed', instanceId: 'instanceId' in feedback ? feedback.instanceId : undefined });
    this.events.push({ type: 'equipment.reward-resolved', rewardId, feedback: storedFeedback });
    this.events.push({ type: 'reward.resolved', rewardId });
  }

  private publishSkillRewardResolution(rewardId: RewardId, feedback: SkillRewardFeedbackSnapshot): void {
    const storedFeedback: SkillRewardFeedbackSnapshot = {
      ...feedback,
      relatedEquipmentIds: [...feedback.relatedEquipmentIds],
      changes: feedback.changes.map((change) => ({ ...change })),
    };
    this.settlementRewardFeedback = { kind: 'skill', feedback: storedFeedback };
    this.events.push({ type: 'skill.chosen', skillId: feedback.skillId, stacks: feedback.nextStacks });
    this.events.push({ type: 'skill.reward-resolved', rewardId, feedback: storedFeedback });
    this.events.push({ type: 'reward.resolved', rewardId });
  }

  private cloneSettlementRewardFeedback(): SettlementRewardFeedbackSnapshot | null {
    const current = this.settlementRewardFeedback;
    if (!current) return null;
    if (current.kind === 'skill') {
      return {
        kind: 'skill',
        feedback: {
          ...current.feedback,
          relatedEquipmentIds: [...current.feedback.relatedEquipmentIds],
          changes: current.feedback.changes.map((change) => ({ ...change })),
        },
      };
    }
    if (current.kind === 'equipment') {
      return {
        kind: 'equipment',
        feedback: current.feedback.action === 'abandoned'
          ? { ...current.feedback, candidateEquipmentIds: [...current.feedback.candidateEquipmentIds] }
          : { ...current.feedback },
      };
    }
    return {
      kind: 'cargo',
      feedback: current.feedback.action === 'abandoned'
        ? { ...current.feedback, candidateCargoIds: [...current.feedback.candidateCargoIds] }
        : { ...current.feedback },
    };
  }

  private isHomeCommand(command: GameCommand): command is HomeCommand {
    return Object.prototype.hasOwnProperty.call(HOME_COMMAND_TYPES, command.type);
  }

  private recordSuccessfulRun(extracted: boolean): number {
    const earnedAt = this.clock.now();
    const finalEquipment = this.session.equipmentInstances
      .filter((instance): instance is NonNullable<typeof instance> => instance !== null)
      .map((instance) => instance.equipmentId);
    const residentChanged = this.session.profileState.setHomeResidentPet(this.session.selectedPet);
    this.homeCoordinator.setPet(this.session.profileState.homeResidentPetId);
    if (residentChanged) this.events.push({ type: 'home.pet-selected', petId: this.session.profileState.homeResidentPetId });
    if (extracted && this.session.profileState.recordAchievement('first-extraction')) {
      this.unlockAchievementTrophies('first-extraction', earnedAt);
    }
    if (!extracted) {
      const totalDamage = this.session.records.reduce((sum, record) => sum + record.damageTaken, 0);
      const newAchievements = this.session.profileState.achievementTracker.evaluate({
        petId: this.session.selectedPet,
        victory: true,
        damageTaken: totalDamage,
        weapons: finalEquipment,
        weaponKinds: finalEquipment.map((id) => findEquipment(id).attackLanguage),
        eliteKilledAtLowHealth: false,
        difficulty: this.session.difficulty,
      });
      for (const achievement of newAchievements) {
        const recorded = this.session.profileState.recordAchievement(achievement);
        if (recorded) this.unlockAchievementTrophies(achievement, earnedAt);
        const reward = ACHIEVEMENTS.find((item) => item.id === achievement)?.reward;
        if (reward && PETS.some((pet) => pet.id === reward)) this.session.profileState.unlockPet(reward as typeof PETS[number]['id']);
        if (reward && EQUIPMENT.some((item) => item.id === reward)) this.session.profileState.unlockEquipment(reward as typeof EQUIPMENT[number]['id']);
      }
      this.session.profileState.recordDifficulty(this.session.difficulty);
    }
    const returnedRoutes = new Set(
      this.session.records
        .filter((record) => record.outcome === 'cleared')
        .map((record) => record.routeId),
    );
    for (const routeId of returnedRoutes) {
      for (const trophy of findHomeTrophiesForRoute(routeId)) this.unlockHomeTrophy(trophy, earnedAt);
    }
    this.session.profileState.research.recordRun(
      this.session.selectedPet,
      finalEquipment,
      this.session.profileState.storedCargo.map((item) => item.id),
    );
    for (const equipmentId of resolveEquipmentUnlocks(this.session.profileState.research.runsCompleted)) {
      if (this.session.profileState.unlockEquipment(equipmentId)) this.events.push({ type: 'equipment.unlocked', equipmentId });
    }
    return earnedAt;
  }

  private captureTerminalBuild(): void {
    if (this.terminalBuildSnapshot) return;
    this.terminalBuildSnapshot = cloneBuildSnapshot(this.session.buildSnapshot());
  }

  private captureSuccessfulReturnSummary(
    outcome: SuccessfulReturnSummarySnapshot['outcome'],
    earnedAt: number,
    events: readonly GameEvent[],
  ): void {
    this.successfulReturnSummary = {
      outcome,
      earnedAt,
      equipmentIds: unique(events.flatMap((event) => event.type === 'equipment.unlocked' ? [event.equipmentId] : [])),
      trophyIds: unique(events.flatMap((event) => event.type === 'home.trophy-unlocked' ? [event.trophyId] : [])),
    };
  }

  private unlockAchievementTrophies(achievementId: Parameters<typeof findHomeTrophiesForAchievement>[0], unlockedAt: number): void {
    for (const trophy of findHomeTrophiesForAchievement(achievementId)) this.unlockHomeTrophy(trophy, unlockedAt);
  }

  private unlockHomeTrophy(trophy: HomeTrophyDefinition, unlockedAt: number): void {
    const changed = this.session.profileState.unlockTrophy({
      id: trophy.id,
      sourceType: trophy.sourceType,
      sourceId: trophy.sourceId,
      unlockedAt,
      visualVariant: trophy.visualVariant,
    });
    if (changed) this.events.push({ type: 'home.trophy-unlocked', trophyId: trophy.id, sourceType: trophy.sourceType, sourceId: trophy.sourceId });
  }
}

export function toEnemyTelegraphGameEvent(
  event: Extract<CombatEvent, { type: 'enemy-attack-telegraphed' }>,
): Extract<GameEvent, { type: 'enemy.attack-telegraphed' }> {
  return {
    type: 'enemy.attack-telegraphed',
    enemyId: event.enemyId,
    enemyKind: event.enemyKind,
    kind: event.kind,
    duration: event.duration,
    x: event.x,
    y: event.y,
  };
}

export function toCombatHitGameEvent(
  event: Extract<CombatEvent, { type: 'hit' }>,
): Extract<GameEvent, { type: 'combat.hit' }> {
  return {
    type: 'combat.hit',
    enemyId: event.enemyId,
    enemyKind: event.enemyKind,
    weaponId: event.weaponId,
    sourceId: event.sourceId,
    damage: event.damage,
    lethal: event.lethal,
    x: event.x,
    y: event.y,
  };
}

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

function cloneBuildSnapshot(build: BuildSnapshot): BuildSnapshot {
  return {
    selectedPet: build.selectedPet,
    selectedEquipment: [...build.selectedEquipment],
    upgrades: [...build.upgrades],
    equipmentSlots: build.equipmentSlots.map((slot) => slot ? { ...slot } : null),
    stats: {
      ...build.stats,
      equipmentDamageMultipliers: build.stats.equipmentDamageMultipliers.map((item) => ({ ...item })),
      sources: build.stats.sources.map((source) => ({ ...source })),
    },
  };
}
