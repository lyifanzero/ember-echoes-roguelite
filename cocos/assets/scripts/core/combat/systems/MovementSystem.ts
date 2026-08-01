import { ARENA } from '../../../content/content-registry';
import { clamp, normalized } from '../../math';
import type { InputState } from '../../types';
import type { CombatWorld } from '../CombatWorld';

export class MovementSystem {
  public static update(world: CombatWorld, dt: number, input: InputState): void {
    world.updatePetMovement(input, dt);
    const direction = normalized(input);
    world.player.x = clamp(
      world.player.x + direction.x * world.moveSpeed * dt,
      -ARENA.width / 2 + ARENA.margin,
      ARENA.width / 2 - ARENA.margin,
    );
    world.player.y = clamp(
      world.player.y + direction.y * world.moveSpeed * dt,
      -ARENA.height / 2 + ARENA.margin,
      ARENA.height / 2 - ARENA.margin,
    );
  }
}
