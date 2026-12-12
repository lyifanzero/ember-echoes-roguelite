import { EventKeyboard, EventMouse, EventTouch, input, Input, KeyCode, view } from 'cc';
import type { GameCommand } from '../core/contracts/commands';
import type { RunSnapshot } from '../core/contracts/snapshots';
import type { InputState, Vec2Value } from '../core/types';
import type { ButtonRegion, DragRegion } from '../presentation/UiKit';
import { resolveHomeEditHistoryShortcut } from '../core/home/HomeEditShortcut';
import { resolveEscapeIntent } from '../core/run/CombatPause';
import { resolvePointerCompletion } from '../core/ui/PointerRelease';

export interface JoystickVisualState {
  visible: boolean;
  origin: Vec2Value;
  current: Vec2Value;
}

interface InputAdapterOptions {
  getScreen(): RunSnapshot['screen'];
  getHomeEditing(): boolean;
  dispatch(command: GameCommand): void;
  syncScreen(force?: boolean): void;
}

export class InputAdapter {
  private readonly heldKeys = new Set<KeyCode>();
  private readonly buttons: ButtonRegion[] = [];
  private readonly dynamicButtons: ButtonRegion[] = [];
  private readonly dragRegions: DragRegion[] = [];
  private activeUiDrag: { region: DragRegion; start: Vec2Value; dragged: boolean } | null = null;
  private touchId: number | null = null;
  private pointerSource: 'touch' | 'mouse' | null = null;
  private touchOrigin: Vec2Value = { x: 0, y: 0 };
  private touchCurrent: Vec2Value = { x: 0, y: 0 };
  private touchInput: InputState = { x: 0, y: 0 };
  private lastUiTouchAt = -Infinity;
  private lastUiTouchPosition: Vec2Value = { x: 0, y: 0 };

  public constructor(private readonly options: InputAdapterOptions) {}

  public register(): void {
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.on(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    input.on(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.on(Input.EventType.MOUSE_UP, this.onMouseUp, this);
  }

  public unregister(): void {
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.off(Input.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
  }

  public resetClickRegions(): void {
    this.buttons.length = 0;
    this.dynamicButtons.length = 0;
    this.dragRegions.length = 0;
    if (this.activeUiDrag) {
      this.activeUiDrag.region.onCancel?.();
      this.pointerSource = null;
      this.touchId = null;
    }
    this.activeUiDrag = null;
  }

  public addClickRegion(region: ButtonRegion): void {
    this.buttons.push(region);
  }

  public setDynamicClickRegions(regions: readonly ButtonRegion[]): void {
    this.dynamicButtons.length = 0;
    this.dynamicButtons.push(...regions);
  }

  public addDragRegion(region: DragRegion): void {
    this.dragRegions.push(region);
  }

  public clearPointer(): void {
    if (this.activeUiDrag) this.activeUiDrag.region.onCancel?.();
    this.activeUiDrag = null;
    this.pointerSource = null;
    this.touchId = null;
    this.touchInput = { x: 0, y: 0 };
  }

  public readMovement(): InputState {
    let x = this.touchInput.x;
    let y = this.touchInput.y;
    if (this.heldKeys.has(KeyCode.KEY_A) || this.heldKeys.has(KeyCode.ARROW_LEFT)) x -= 1;
    if (this.heldKeys.has(KeyCode.KEY_D) || this.heldKeys.has(KeyCode.ARROW_RIGHT)) x += 1;
    if (this.heldKeys.has(KeyCode.KEY_S) || this.heldKeys.has(KeyCode.ARROW_DOWN)) y -= 1;
    if (this.heldKeys.has(KeyCode.KEY_W) || this.heldKeys.has(KeyCode.ARROW_UP)) y += 1;
    return { x, y };
  }

  public joystickVisualState(): JoystickVisualState {
    return {
      visible: this.pointerSource !== null && this.options.getScreen() === 'combat',
      origin: this.screenToArena(this.touchOrigin),
      current: this.screenToArena(this.touchCurrent),
    };
  }

  private onKeyDown(event: EventKeyboard): void {
    const screen = this.options.getScreen();
    const repeated = this.heldKeys.has(event.keyCode);
    this.heldKeys.add(event.keyCode);
    if (event.keyCode === KeyCode.ESCAPE) {
      if (repeated) return;
      const intent = resolveEscapeIntent(screen);
      this.clearPointer();
      if (intent === 'ignore') return;
      this.options.dispatch(intent === 'pause-combat'
        ? { type: 'combat.pause' }
        : intent === 'resume-combat'
          ? { type: 'combat.resume' }
          : intent === 'back-preparation'
            ? { type: 'screen.back-preparation' }
            : intent === 'back-pet-select'
              ? { type: 'screen.open', screen: 'pet-select' }
              : { type: 'screen.open', screen: 'title' });
      this.options.syncScreen(true);
      return;
    }
    const shortcut = resolveHomeEditHistoryShortcut({
      editing: screen === 'home' && this.options.getHomeEditing(),
      control: this.heldKeys.has(KeyCode.CTRL_LEFT) || this.heldKeys.has(KeyCode.CTRL_RIGHT),
      shift: this.heldKeys.has(KeyCode.SHIFT_LEFT) || this.heldKeys.has(KeyCode.SHIFT_RIGHT),
      repeated,
      key: event.keyCode === KeyCode.KEY_Z ? 'z' : event.keyCode === KeyCode.KEY_Y ? 'y' : 'other',
    });
    if (!shortcut) return;
    this.clearPointer();
    this.options.dispatch({ type: shortcut === 'undo' ? 'home.edit-undo' : 'home.edit-redo' });
    this.options.syncScreen(true);
  }

  private onKeyUp(event: EventKeyboard): void {
    this.heldKeys.delete(event.keyCode);
  }

  private onTouchStart(event: EventTouch): void {
    if (this.pointerSource !== null) return;
    const location = event.getUILocation();
    const position = this.screenToArena(location);
    if (this.options.getScreen() !== 'combat') {
      if (this.beginUiDrag(position, 'touch', event.getID())) return;
      this.handleUiClick(position);
      this.lastUiTouchAt = Date.now();
      this.lastUiTouchPosition = position;
      return;
    }
    if (this.handleUiClick(position)) {
      this.lastUiTouchAt = Date.now();
      this.lastUiTouchPosition = position;
      return;
    }
    this.pointerSource = 'touch';
    this.touchId = event.getID();
    this.beginPointer(location.x, location.y);
  }

  private onTouchMove(event: EventTouch): void {
    if (event.getID() !== this.touchId) return;
    const location = event.getUILocation();
    if (this.activeUiDrag) {
      this.moveUiDrag(this.screenToArena(location));
      return;
    }
    this.movePointer(location.x, location.y);
  }

  private onTouchEnd(event: EventTouch): void {
    this.completePointer('touch', event.getID(), false, this.screenToArena(event.getUILocation()));
  }

  private onTouchCancel(event: EventTouch): void {
    this.completePointer('touch', event.getID(), true, this.screenToArena(event.getUILocation()));
  }

  private onMouseDown(event: EventMouse): void {
    if (this.pointerSource !== null || event.getButton() !== EventMouse.BUTTON_LEFT) return;
    const location = event.getUILocation();
    const position = this.screenToArena(location);
    if (this.isSyntheticMouseClick(position)) return;
    if (this.options.getScreen() !== 'combat') {
      if (this.beginUiDrag(position, 'mouse', null)) return;
      this.handleUiClick(position);
      return;
    }
    if (this.handleUiClick(position)) return;
    this.pointerSource = 'mouse';
    this.beginPointer(location.x, location.y);
  }

  private onMouseMove(event: EventMouse): void {
    if (this.pointerSource !== 'mouse') return;
    const location = event.getUILocation();
    if (this.activeUiDrag) {
      this.moveUiDrag(this.screenToArena(location));
      return;
    }
    this.movePointer(location.x, location.y);
  }

  private onMouseUp(event: EventMouse): void {
    if (event.getButton() !== EventMouse.BUTTON_LEFT) return;
    this.completePointer('mouse', null, false, this.screenToArena(event.getUILocation()));
  }

  private beginUiDrag(position: Vec2Value, source: 'touch' | 'mouse', touchId: number | null): boolean {
    for (let index = this.dragRegions.length - 1; index >= 0; index--) {
      const region = this.dragRegions[index];
      if (!region.enabled || Math.abs(position.x - region.x) > region.width / 2 || Math.abs(position.y - region.y) > region.height / 2) continue;
      this.activeUiDrag = { region, start: { ...position }, dragged: false };
      this.pointerSource = source;
      this.touchId = touchId;
      return true;
    }
    return false;
  }

  private moveUiDrag(position: Vec2Value): void {
    if (!this.activeUiDrag) return;
    const dx = position.x - this.activeUiDrag.start.x;
    const dy = position.y - this.activeUiDrag.start.y;
    if (!this.activeUiDrag.dragged && dx * dx + dy * dy >= 8 * 8) this.activeUiDrag.dragged = true;
    if (this.activeUiDrag.dragged) this.activeUiDrag.region.onMove?.(position);
  }

  private finishUiDrag(position: Vec2Value): void {
    if (!this.activeUiDrag) return;
    const active = this.activeUiDrag;
    this.activeUiDrag = null;
    this.pointerSource = null;
    this.touchId = null;
    if (active.dragged) active.region.onDrop(position);
    else active.region.onTap();
  }

  private cancelUiDrag(): void {
    const active = this.activeUiDrag;
    this.activeUiDrag = null;
    this.pointerSource = null;
    this.touchId = null;
    this.touchInput = { x: 0, y: 0 };
    active?.region.onCancel?.();
  }

  private completePointer(
    source: 'touch' | 'mouse',
    touchId: number | null,
    cancelled: boolean,
    position: Vec2Value,
  ): void {
    const completion = resolvePointerCompletion({
      ownerSource: this.pointerSource,
      ownerTouchId: this.touchId,
      eventSource: source,
      eventTouchId: touchId,
      cancelled,
      dragActive: this.activeUiDrag !== null,
      dragged: this.activeUiDrag?.dragged ?? false,
    });
    if (completion === 'ignore') return;
    if (completion === 'cancel-drag') this.cancelUiDrag();
    else if (completion === 'tap-drag' || completion === 'drop-drag') this.finishUiDrag(position);
    else this.clearPointer();
    if (source === 'touch' && completion !== 'release-movement') {
      this.lastUiTouchAt = Date.now();
      this.lastUiTouchPosition = position;
    }
  }

  private handleUiClick(position: Vec2Value): boolean {
    if (this.activateButton(this.buttons, position)) return true;
    return this.activateButton(this.dynamicButtons, position);
  }

  private activateButton(buttons: readonly ButtonRegion[], position: Vec2Value): boolean {
    for (let index = buttons.length - 1; index >= 0; index--) {
      const button = buttons[index];
      if (
        button.enabled
        && Math.abs(position.x - button.x) <= button.width / 2
        && Math.abs(position.y - button.y) <= button.height / 2
      ) {
        button.action(position);
        return true;
      }
    }
    return false;
  }

  private isSyntheticMouseClick(position: Vec2Value): boolean {
    const elapsed = Date.now() - this.lastUiTouchAt;
    if (elapsed < 0 || elapsed > 120) return false;
    const dx = position.x - this.lastUiTouchPosition.x;
    const dy = position.y - this.lastUiTouchPosition.y;
    if (dx * dx + dy * dy > 12 * 12) return false;
    this.lastUiTouchAt = -Infinity;
    return true;
  }

  private beginPointer(x: number, y: number): void {
    this.touchOrigin = { x, y };
    this.touchCurrent = { x, y };
    this.touchInput = { x: 0, y: 0 };
  }

  private movePointer(x: number, y: number): void {
    this.touchCurrent = { x, y };
    this.touchInput = this.dragToMovement(this.touchOrigin, this.touchCurrent);
  }

  private dragToMovement(origin: Vec2Value, current: Vec2Value): InputState {
    const dx = current.x - origin.x;
    const dy = current.y - origin.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    const deadZone = 8;
    const maximum = 72;
    if (length <= deadZone) {
      return { x: 0, y: 0 };
    }
    const strength = Math.min(1, (length - deadZone) / (maximum - deadZone));
    return { x: (dx / length) * strength, y: (dy / length) * strength };
  }

  private screenToArena(position: Vec2Value): Vec2Value {
    const visibleSize = view.getVisibleSize();
    return {
      x: position.x - visibleSize.width / 2,
      y: position.y - visibleSize.height / 2,
    };
  }
}
