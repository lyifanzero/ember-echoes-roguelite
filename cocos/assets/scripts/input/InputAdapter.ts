import { KeyCode } from 'cc';
import type { InputState, Vec2Value } from '../core/types';

export class InputAdapter {
  public static readMovement(touchInput: InputState, heldKeys: ReadonlySet<KeyCode>): InputState {
    let x = touchInput.x;
    let y = touchInput.y;
    if (heldKeys.has(KeyCode.KEY_A) || heldKeys.has(KeyCode.ARROW_LEFT)) x -= 1;
    if (heldKeys.has(KeyCode.KEY_D) || heldKeys.has(KeyCode.ARROW_RIGHT)) x += 1;
    if (heldKeys.has(KeyCode.KEY_S) || heldKeys.has(KeyCode.ARROW_DOWN)) y -= 1;
    if (heldKeys.has(KeyCode.KEY_W) || heldKeys.has(KeyCode.ARROW_UP)) y += 1;
    return { x, y };
  }

  public static dragToMovement(origin: Vec2Value, current: Vec2Value): InputState {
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
}
