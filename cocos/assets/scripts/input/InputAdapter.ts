import { EventKeyboard, EventMouse, EventTouch, input, Input, KeyCode, view } from 'cc';
import type { GameCommand } from '../core/contracts/commands';
import type { RunSnapshot } from '../core/contracts/snapshots';
import type { InputState, Vec2Value } from '../core/types';
import type { ButtonRegion } from '../presentation/UiKit';

export interface JoystickVisualState {
  visible: boolean;
  origin: Vec2Value;
  current: Vec2Value;
}

interface InputAdapterOptions {
  getScreen(): RunSnapshot['screen'];
  hasCombat(): boolean;
  dispatch(command: GameCommand): void;
  syncScreen(force?: boolean): void;
}

export class InputAdapter {
  private readonly heldKeys = new Set<KeyCode>();
  private readonly buttons: ButtonRegion[] = [];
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
    input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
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
    input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
  }

  public resetClickRegions(): void {
    this.buttons.length = 0;
  }

  public addClickRegion(region: ButtonRegion): void {
    this.buttons.push(region);
  }

  public clearPointer(): void {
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
    if (event.keyCode === KeyCode.KEY_R && screen === 'combat') {
      this.options.dispatch({ type: 'run.restart-stage' });
      return;
    }
    if (event.keyCode === KeyCode.KEY_N && screen === 'combat' && this.options.hasCombat()) {
      this.options.dispatch({ type: 'run.skip-stage' });
      this.options.syncScreen(true);
      return;
    }
    if (event.keyCode === KeyCode.ESCAPE && screen !== 'combat') {
      this.options.dispatch({ type: 'screen.open', screen: 'title' });
      this.options.syncScreen(true);
      return;
    }
    this.heldKeys.add(event.keyCode);
  }

  private onKeyUp(event: EventKeyboard): void {
    this.heldKeys.delete(event.keyCode);
  }

  private onTouchStart(event: EventTouch): void {
    if (this.pointerSource !== null) return;
    const location = event.getUILocation();
    if (this.options.getScreen() !== 'combat') {
      const position = this.screenToArena(location);
      this.handleUiClick(position);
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
    this.movePointer(location.x, location.y);
  }

  private onTouchEnd(event: EventTouch): void {
    if (this.pointerSource !== 'touch' || event.getID() !== this.touchId) return;
    this.clearPointer();
  }

  private onMouseDown(event: EventMouse): void {
    if (this.pointerSource !== null || event.getButton() !== EventMouse.BUTTON_LEFT) return;
    const location = event.getUILocation();
    const position = this.screenToArena(location);
    if (this.isSyntheticMouseClick(position)) return;
    if (this.options.getScreen() !== 'combat') {
      this.handleUiClick(position);
      return;
    }
    this.pointerSource = 'mouse';
    this.beginPointer(location.x, location.y);
  }

  private onMouseMove(event: EventMouse): void {
    if (this.pointerSource !== 'mouse') return;
    const location = event.getUILocation();
    this.movePointer(location.x, location.y);
  }

  private onMouseUp(event: EventMouse): void {
    if (this.pointerSource === 'mouse' && event.getButton() === EventMouse.BUTTON_LEFT) this.clearPointer();
  }

  private handleUiClick(position: Vec2Value): void {
    for (let index = this.buttons.length - 1; index >= 0; index--) {
      const button = this.buttons[index];
      if (
        button.enabled
        && Math.abs(position.x - button.x) <= button.width / 2
        && Math.abs(position.y - button.y) <= button.height / 2
      ) {
        button.action();
        return;
      }
    }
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
