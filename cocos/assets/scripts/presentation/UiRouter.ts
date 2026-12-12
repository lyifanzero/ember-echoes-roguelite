import { AudioSource, Node, profiler, ResolutionPolicy, view, type Color, type Label } from 'cc';
import { GameCoordinator } from '../application/GameCoordinator';
import { ACTIVE_EXPEDITION, ARENA, FURNITURE, HOME_TROPHIES, findRoute } from '../content/content-registry';
import { InputAdapter } from '../input/InputAdapter';
import { CombatHud } from './hud/CombatHud';
import { renderHome, renderLoadout, renderPetSelect, renderTitle } from './screens/MainScreens';
import { renderCombatPause, renderResult, renderRoute, renderSettlement } from './screens/FlowScreens';
import { PALETTE, UiKit, type PresentationLayers, type UiRenderContext } from './UiKit';
import { CombatRenderer } from '../view/CombatRenderer';
import { AudioDirector } from '../audio/AudioDirector';
import { findEnemyTelegraphAudioCue, findWeaponAudioCue } from '../audio/AudioCueMap';
import type { GameCommand } from '../core/contracts/commands';
import type { GameEvent } from '../core/contracts/events';
import type { AppSnapshot, RunSnapshot } from '../core/contracts/snapshots';
import type { PetId } from '../core/contracts/ids';
import { HomeRenderer } from './home/HomeRenderer';
import { HomeScreenState } from './home/HomeScreenState';
import { HomeHud } from './home/HomeHud';
import { resolveCombatHitPresentation } from '../core/combat/CombatHitReadability';
import { SpawnPressureNoticeTracker } from '../core/combat/SpawnPressure';
import { RuntimeClipboardAdapter, type ClipboardPort } from '../platform/ClipboardAdapter';
import { buildHomeSceneButtons } from './home/HomeSceneInput';
import { EncounterBriefingTracker } from '../core/combat/EncounterBriefing';
import { StageEntryBriefingTracker } from '../core/combat/StageEntryBriefing';
import { resolveDropPresentation } from '../core/combat/DropReadability';
import { CombatRewardFeedbackTracker } from '../core/combat/CombatRewardFeedback';
import { resolveRunOutcomePresentation } from '../core/run/RunOutcomeFeedback';
import { MIN_TOUCH_TARGET_HEIGHT } from '../core/ui/TouchTarget';
import { HomeActionFeedbackTracker } from '../core/home/HomeActionFeedback';

export class UiRouter {
  private readonly coordinator = new GameCoordinator();
  private readonly combatRenderer = new CombatRenderer();
  private readonly combatHud = new CombatHud();
  private readonly audioDirector = new AudioDirector();
  private readonly homeRenderer = new HomeRenderer();
  private readonly homeScreenState = new HomeScreenState();
  private readonly homeHud = new HomeHud();
  private readonly encounterBriefing = new EncounterBriefingTracker();
  private readonly stageEntryBriefing = new StageEntryBriefingTracker();
  private readonly spawnPressureNotice = new SpawnPressureNoticeTracker();
  private readonly combatRewardFeedback = new CombatRewardFeedbackTracker();
  private readonly homeActionFeedback = new HomeActionFeedbackTracker();
  private readonly inputAdapter = new InputAdapter({
    getScreen: () => this.snapshot.screen,
    getHomeEditing: () => this.snapshot.home.mode === 'edit',
    dispatch: (command) => this.dispatch(command),
    syncScreen: (force) => this.syncScreen(force),
  });
  private snapshot: AppSnapshot = this.coordinator.snapshot();
  private layers: PresentationLayers | null = null;
  private lastScreen: RunSnapshot['screen'] | null = null;
  private diagnosticCopyState: UiRenderContext['diagnosticCopyState'] = 'idle';

  public constructor(
    private readonly node: Node,
    private readonly clipboard: ClipboardPort = new RuntimeClipboardAdapter(),
  ) {}

  public onLoad(): void {
    profiler.hideStats();
    view.setDesignResolutionSize(ARENA.width, ARENA.height, ResolutionPolicy.SHOW_ALL);
    this.audioDirector.attach(this.node.getComponent(AudioSource) ?? this.node.addComponent(AudioSource));
    this.inputAdapter.register();
  }

  public start(): void {
    this.layers = UiKit.createPresentation(this.node, ARENA.width, ARENA.height);
    this.homeRenderer.attach(this.layers.homeGraphics.node);
    this.refreshSnapshot();
    this.syncScreen(true);
  }

  public update(deltaTime: number): void {
    this.audioDirector.update(deltaTime);
    this.refreshSnapshot();
    this.syncScreen();
    if (this.snapshot.screen === 'home' && this.layers) {
      this.dispatch({ type: 'home.tick', deltaSeconds: deltaTime });
      this.consumeGameEvents();
      this.refreshSnapshot();
      this.homeRenderer.renderFrame(this.layers.homeGraphics, this.snapshot.home, deltaTime, this.homeScreenState.viewMode, this.homeScreenState.selectedInstanceId);
      const homeFeedback = this.homeActionFeedback.update(deltaTime);
      this.homeHud.update(this.snapshot.home, deltaTime, this.homeScreenState.viewMode, homeFeedback);
      this.syncHomeSceneRegions();
      return;
    }
    if (this.snapshot.screen !== 'combat' || !this.snapshot.combat || !this.layers) return;
    this.combatRewardFeedback.syncStage(this.snapshot.run.replay.runSeed, this.snapshot.run.stage);
    const movement = this.inputAdapter.readMovement();
    this.dispatch({ type: 'combat.move', x: movement.x, y: movement.y });
    this.dispatch({ type: 'combat.tick', deltaSeconds: deltaTime });
    this.collectNearbyDrops();
    this.consumeGameEvents();
    this.combatRenderer.update(deltaTime);
    this.refreshSnapshot();
    if (this.snapshot.screen !== 'combat' || !this.snapshot.combat) {
      this.syncScreen();
      return;
    }
    const stage = ACTIVE_EXPEDITION.stages.find((item) => item.stage === this.snapshot.run.stage);
    const routeBriefing = this.snapshot.currentRouteBriefing;
    const route = findRoute(this.snapshot.run.route);
    const stageBriefing = stage && routeBriefing
      ? this.stageEntryBriefing.update({
        runSeed: this.snapshot.run.replay.runSeed,
        stage: stage.stage,
        finalStage: this.snapshot.run.finalStage,
        stageName: stage.name,
        routeName: route.name,
        pressureTier: routeBriefing.pressureTier,
        durationSeconds: this.snapshot.combat.durationSeconds,
        boss: stage.boss,
        salvageName: routeBriefing.salvage.cargoName,
        salvageQuantity: routeBriefing.salvage.quantity,
      }, deltaTime)
      : null;
    const encounterBriefing = stageBriefing
      ? null
      : this.encounterBriefing.update(
        this.snapshot.run.replay.runSeed,
        this.snapshot.combat.enemies,
        deltaTime,
      );
    const pressureBriefing = this.spawnPressureNotice.update(
      this.snapshot.run.replay.runSeed,
      this.snapshot.run.stage,
      this.snapshot.combat.spawnPressure,
      deltaTime,
      !stageBriefing && !encounterBriefing,
    );
    const briefing = stageBriefing ?? encounterBriefing ?? pressureBriefing;
    this.combatRenderer.renderFrame(this.layers.worldGraphics, this.snapshot, this.inputAdapter.joystickVisualState());
    const rewardNotice = this.combatRewardFeedback.update(deltaTime);
    this.combatHud.update(this.snapshot, briefing, rewardNotice);
    this.syncScreen();
  }

  public onDestroy(): void {
    this.inputAdapter.unregister();
  }

  private syncScreen(force = false): void {
    this.refreshSnapshot();
    this.audioDirector.setSettings(this.snapshot.settings);
    if (this.lastScreen === 'home' && this.snapshot.screen !== 'home') {
      this.homeScreenState.resetForExit();
      this.homeActionFeedback.reset();
    }
    if (this.lastScreen !== null && this.lastScreen !== this.snapshot.screen) this.diagnosticCopyState = 'idle';
    if (!force && this.lastScreen === this.snapshot.screen) return;
    this.lastScreen = this.snapshot.screen;
    this.audioDirector.setPage(this.snapshot.screen === 'combat' || this.snapshot.screen === 'pause' ? 'combat' : this.snapshot.screen === 'home' ? 'home' : this.snapshot.screen === 'loadout' ? 'loadout' : 'title');
    this.inputAdapter.resetClickRegions();
    this.clearUi();
    if (!this.layers) return;
    if (this.snapshot.screen === 'combat') {
      this.combatRenderer.reset();
      this.combatHud.create(this.layers.uiRoot);
      UiKit.addButton(this.createRenderContext(), 'Ⅱ  暂停', 68, 238, 120, MIN_TOUCH_TARGET_HEIGHT, true, () => {
        this.dispatch({ type: 'combat.pause' });
        this.syncScreen(true);
      }, 'ghost');
      return;
    }
    this.inputAdapter.clearPointer();
    UiKit.drawMenuBackdrop(this.layers.worldGraphics, ARENA.width, ARENA.height);
    this.renderCurrentScreen();
    if (this.snapshot.screen === 'home') {
      this.homeRenderer.reset();
      this.homeRenderer.renderFrame(this.layers.homeGraphics, this.snapshot.home, 0, this.homeScreenState.viewMode, this.homeScreenState.selectedInstanceId);
      this.homeHud.create(this.layers.uiRoot);
      this.homeHud.update(this.snapshot.home, 0, this.homeScreenState.viewMode, this.homeActionFeedback.peek());
      this.syncHomeSceneRegions();
    }
  }

  private syncHomeSceneRegions(): void {
    this.inputAdapter.setDynamicClickRegions(buildHomeSceneButtons(
      this.snapshot.home,
      this.homeScreenState.panelMode,
      this.homeScreenState.viewMode,
      {
        selectFurniture: (instanceId) => this.homeScreenState.setSelection(instanceId),
        dispatch: (command) => this.dispatch(command),
        syncScreen: () => this.syncScreen(true),
      },
    ));
  }

  private renderCurrentScreen(): void {
    const context = this.createRenderContext();
    if (this.snapshot.screen === 'title') renderTitle(context);
    if (this.snapshot.screen === 'home') renderHome(context, this.homeScreenState);
    if (this.snapshot.screen === 'pet-select') renderPetSelect(context);
    if (this.snapshot.screen === 'loadout') renderLoadout(context);
    if (this.snapshot.screen === 'pause') renderCombatPause(context);
    if (this.snapshot.screen === 'settlement') renderSettlement(context);
    if (this.snapshot.screen === 'route') renderRoute(context);
    if (this.snapshot.screen === 'result') renderResult(context);
  }

  private clearUi(): void {
    if (!this.layers) return;
    for (const child of [...this.layers.uiRoot.children]) child.destroy();
    this.homeRenderer.clear(this.layers.homeGraphics);
    this.homeHud.clear();
    this.combatHud.clear();
  }

  private createRenderContext(): UiRenderContext {
    if (!this.layers) throw new Error('Presentation layers are not ready.');
    return {
      snapshot: this.snapshot,
      worldGraphics: this.layers.worldGraphics,
      uiRoot: this.layers.uiRoot,
      diagnosticCopyState: this.diagnosticCopyState,
      addText: (text, x, y, fontSize, width, height, color, align) => this.addText(text, x, y, fontSize, width, height, color, align),
      addButton: (text, x, y, width, height, enabled, action, style) => UiKit.addButton(this.createRenderContext(), text, x, y, width, height, enabled, action, style),
      addClickRegion: (x, y, width, height, enabled, action) => this.inputAdapter.addClickRegion({ x, y, width, height, enabled, action }),
      addDragRegion: (region) => this.inputAdapter.addDragRegion(region),
      drawPanel: (x, y, width, height, stroke, fill) => UiKit.drawPanel(this.layers!.worldGraphics, x, y, width, height, stroke, fill),
      addSectionTitle: (eyebrow, title, subtitle) => this.addSectionTitle(eyebrow, title, subtitle),
      drawPetPortrait: (x, y, petId, radius) => this.drawPetPortrait(x, y, petId, radius),
      dispatch: (command) => this.dispatch(command),
      copyDiagnostics: (content) => this.copyDiagnostics(content),
      syncScreen: (force) => this.syncScreen(force),
    };
  }

  private addSectionTitle(eyebrow: string, title: string, subtitle: string): void {
    this.addText(eyebrow, -420, 226, 11, 720, 22, PALETTE.emberBright, 'left');
    this.addText(title, -420, 188, 34, 760, 42, PALETTE.ink, 'left');
    this.addText(subtitle, -418, 150, 13, 800, 28, PALETTE.muted, 'left');
  }

  private addText(
    text: string,
    x: number,
    y: number,
    fontSize: number,
    width: number,
    height: number,
    color: Color,
    align: 'left' | 'center' | 'right',
  ): Label {
    if (!this.layers) throw new Error('Presentation layers are not ready.');
    return UiKit.addText(this.layers.uiRoot, text, x, y, fontSize, width, height, color, align);
  }

  private drawPetPortrait(x: number, y: number, petId: PetId, radius: number): void {
    if (!this.layers) return;
    UiKit.drawPetPortrait(this.layers.worldGraphics, x, y, petId, radius);
  }

  private dispatch(command: GameCommand): void {
    this.coordinator.dispatch(command);
    this.refreshSnapshot();
    this.consumeGameEvents();
  }

  private copyDiagnostics(content: string): void {
    if (this.snapshot.screen !== 'result' || this.diagnosticCopyState === 'copying') return;
    this.diagnosticCopyState = 'copying';
    this.syncScreen(true);
    void this.clipboard.copy(content).then((copied) => {
      if (this.snapshot.screen !== 'result') return;
      this.diagnosticCopyState = copied ? 'copied' : 'failed';
      this.syncScreen(true);
    }).catch(() => {
      if (this.snapshot.screen !== 'result') return;
      this.diagnosticCopyState = 'failed';
      this.syncScreen(true);
    });
  }

  private refreshSnapshot(): void {
    this.snapshot = this.coordinator.snapshot();
  }

  private collectNearbyDrops(): void {
    const combat = this.snapshot.combat;
    if (!combat) return;
    for (const drop of combat.drops) {
      const dx = drop.x - combat.player.x;
      const dy = drop.y - combat.player.y;
      if (dx * dx + dy * dy <= 112 * 112) this.dispatch({ type: 'combat.collect', dropId: drop.id });
    }
  }

  private consumeGameEvents(): void {
    for (const event of this.coordinator.consumeEvents()) this.forwardEvent(event);
  }

  private forwardEvent(event: GameEvent): void {
    this.homeScreenState.observeGameEvent(event, this.snapshot.home);
    this.homeActionFeedback.handleEvent(event, this.snapshot.home, FURNITURE, HOME_TROPHIES);
    this.combatRenderer.handleEvent(event, this.snapshot);
    this.combatRewardFeedback.handleEvent(event);
    if (event.type === 'weapon.fired') this.audioDirector.request(event.faction === 'player' ? findWeaponAudioCue(event.weaponId) : 'combat.enemy-shot');
    if (event.type === 'combat.hit') this.audioDirector.request(resolveCombatHitPresentation(event).audioCueId);
    if (event.type === 'player.damaged') this.audioDirector.request('combat.player-hit');
    if (event.type === 'pet.rule-triggered') this.audioDirector.request('combat.pet-rule');
    if (event.type === 'skill.triggered') this.audioDirector.request('combat.skill-trigger');
    if (event.type === 'boss.phase-changed') this.audioDirector.request('combat.boss-transition', 0.42);
    if (event.type === 'boss.attack-telegraphed') this.audioDirector.request('combat.boss-phase');
    if (event.type === 'enemy.attack-telegraphed') this.audioDirector.request(findEnemyTelegraphAudioCue(event.kind), event.duration);
    if (event.type === 'elite.entered') this.audioDirector.request('combat.elite-enter');
    if (event.type === 'elite.killed') this.audioDirector.request('combat.loot');
    if (event.type === 'drop.collected') this.audioDirector.request(resolveDropPresentation(event.dropKind).pickupAudioCueId);
    if (event.type === 'level.up') this.audioDirector.request('combat.level-up');
    if (event.type === 'stage.cleared') this.audioDirector.request('combat.stage-clear');
    if (event.type === 'cargo.reward-resolved') this.audioDirector.request('ui.confirm');
    if (event.type === 'equipment.reward-resolved') this.audioDirector.request('ui.confirm');
    if (event.type === 'skill.reward-resolved') this.audioDirector.request('ui.confirm');
    if (event.type === 'cargo.protected') this.audioDirector.request('ui.confirm');
    if (event.type === 'run.ended') {
      const cueId = resolveRunOutcomePresentation(event.result).audioCueId;
      if (cueId) this.audioDirector.request(cueId);
    }
    if (event.type === 'home.furniture-crafted' || event.type === 'home.trophy-displayed' || event.type === 'home.trophy-replaced' || event.type === 'home.trophy-removed' || event.type === 'home.pet-directed' || (event.type === 'home.layout-changed' && event.action === 'commit')) {
      this.audioDirector.request('ui.confirm');
    }
  }
}
