import { AudioSource, Node, profiler, ResolutionPolicy, view, type Color, type Label } from 'cc';
import { GameCoordinator } from '../application/GameCoordinator';
import { ARENA } from '../content/content-registry';
import { InputAdapter } from '../input/InputAdapter';
import { CombatHud } from './hud/CombatHud';
import { renderHome, renderLoadout, renderPetSelect, renderTitle } from './screens/MainScreens';
import { renderResult, renderRoute, renderSettlement } from './screens/FlowScreens';
import { PALETTE, UiKit, type PresentationLayers, type UiRenderContext } from './UiKit';
import { CombatRenderer } from '../view/CombatRenderer';
import { AudioDirector } from '../audio/AudioDirector';
import { findWeaponAudioCue } from '../audio/AudioCueMap';
import type { GameCommand } from '../core/contracts/commands';
import type { GameEvent } from '../core/contracts/events';
import type { AppSnapshot, RunSnapshot } from '../core/contracts/snapshots';
import type { PetId } from '../core/contracts/ids';

export class UiRouter {
  private readonly coordinator = new GameCoordinator();
  private readonly combatRenderer = new CombatRenderer();
  private readonly combatHud = new CombatHud();
  private readonly audioDirector = new AudioDirector();
  private readonly inputAdapter = new InputAdapter({
    getScreen: () => this.snapshot.screen,
    hasCombat: () => this.snapshot.combat !== null,
    dispatch: (command) => this.dispatch(command),
    syncScreen: (force) => this.syncScreen(force),
  });
  private snapshot: AppSnapshot = this.coordinator.snapshot();
  private layers: PresentationLayers | null = null;
  private lastScreen: RunSnapshot['screen'] | null = null;

  public constructor(private readonly node: Node) {}

  public onLoad(): void {
    profiler.hideStats();
    view.setDesignResolutionSize(ARENA.width, ARENA.height, ResolutionPolicy.SHOW_ALL);
    this.audioDirector.attach(this.node.getComponent(AudioSource) ?? this.node.addComponent(AudioSource));
    this.inputAdapter.register();
  }

  public start(): void {
    this.layers = UiKit.createPresentation(this.node, ARENA.width, ARENA.height);
    this.refreshSnapshot();
    this.syncScreen(true);
  }

  public update(deltaTime: number): void {
    this.audioDirector.update(deltaTime);
    this.refreshSnapshot();
    this.syncScreen();
    if (this.snapshot.screen !== 'combat' || !this.snapshot.combat || !this.layers) return;
    const movement = this.inputAdapter.readMovement();
    this.dispatch({ type: 'combat.move', x: movement.x, y: movement.y });
    this.dispatch({ type: 'combat.tick', deltaSeconds: deltaTime });
    this.collectNearbyDrops();
    this.consumeGameEvents();
    this.combatRenderer.update(deltaTime);
    this.refreshSnapshot();
    this.combatRenderer.renderFrame(this.layers.worldGraphics, this.snapshot, this.inputAdapter.joystickVisualState());
    this.combatHud.update(this.snapshot);
    this.syncScreen();
  }

  public onDestroy(): void {
    this.inputAdapter.unregister();
  }

  private syncScreen(force = false): void {
    this.refreshSnapshot();
    if (!force && this.lastScreen === this.snapshot.screen) return;
    this.lastScreen = this.snapshot.screen;
    this.audioDirector.setPage(this.snapshot.screen === 'combat' ? 'combat' : this.snapshot.screen === 'home' ? 'home' : this.snapshot.screen === 'loadout' ? 'loadout' : 'title');
    this.inputAdapter.resetClickRegions();
    this.clearUi();
    if (!this.layers) return;
    if (this.snapshot.screen === 'combat') {
      this.combatRenderer.reset();
      this.combatHud.create(this.layers.uiRoot);
      return;
    }
    this.inputAdapter.clearPointer();
    UiKit.drawMenuBackdrop(this.layers.worldGraphics, ARENA.width, ARENA.height);
    this.renderCurrentScreen();
  }

  private renderCurrentScreen(): void {
    const context = this.createRenderContext();
    if (this.snapshot.screen === 'title') renderTitle(context);
    if (this.snapshot.screen === 'home') renderHome(context);
    if (this.snapshot.screen === 'pet-select') renderPetSelect(context);
    if (this.snapshot.screen === 'loadout') renderLoadout(context);
    if (this.snapshot.screen === 'settlement') renderSettlement(context);
    if (this.snapshot.screen === 'route') renderRoute(context);
    if (this.snapshot.screen === 'result') renderResult(context);
  }

  private clearUi(): void {
    if (!this.layers) return;
    for (const child of [...this.layers.uiRoot.children]) child.destroy();
    this.combatHud.clear();
  }

  private createRenderContext(): UiRenderContext {
    if (!this.layers) throw new Error('Presentation layers are not ready.');
    return {
      snapshot: this.snapshot,
      worldGraphics: this.layers.worldGraphics,
      uiRoot: this.layers.uiRoot,
      upgradeAppliedThisSettlement: this.coordinator.upgradeAppliedThisSettlement,
      addText: (text, x, y, fontSize, width, height, color, align) => this.addText(text, x, y, fontSize, width, height, color, align),
      addButton: (text, x, y, width, height, enabled, action, style) => UiKit.addButton(this.createRenderContext(), text, x, y, width, height, enabled, action, style),
      addClickRegion: (x, y, width, height, enabled, action) => this.inputAdapter.addClickRegion({ x, y, width, height, enabled, action }),
      drawPanel: (x, y, width, height, stroke, fill) => UiKit.drawPanel(this.layers!.worldGraphics, x, y, width, height, stroke, fill),
      addSectionTitle: (eyebrow, title, subtitle) => this.addSectionTitle(eyebrow, title, subtitle),
      drawPetPortrait: (x, y, petId, radius) => this.drawPetPortrait(x, y, petId, radius),
      dispatch: (command) => this.dispatch(command),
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
    this.combatRenderer.handleEvent(event, this.snapshot);
    if (event.type === 'weapon.fired') this.audioDirector.request(event.faction === 'player' ? findWeaponAudioCue(event.weaponId) : 'combat.enemy-shot');
    if (event.type === 'combat.hit') this.audioDirector.request('combat.enemy-hit');
    if (event.type === 'player.damaged') this.audioDirector.request('combat.player-hit');
    if (event.type === 'elite.killed') this.audioDirector.request('combat.loot');
    if (event.type === 'stage.cleared') this.audioDirector.request('combat.stage-clear');
    if (event.type === 'run.ended' && event.result === 'extracted') this.audioDirector.request('combat.extract');
  }
}
