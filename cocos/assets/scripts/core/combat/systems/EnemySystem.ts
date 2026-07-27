import { ENEMIES } from '../../../content/content-registry';
import { distanceSquared, normalized } from '../../math';
import type { EnemyState } from '../../types';
import type { CombatWorld } from '../CombatWorld';

export class EnemySystem {
  public static update(world: CombatWorld, dt: number): void {
    world.enemies.forEachActive((enemy) => {
      enemy.contactCooldown = Math.max(0, enemy.contactCooldown - dt);
      enemy.orbitHitCooldown = Math.max(0, enemy.orbitHitCooldown - dt);
      if (enemy.kind === 'charger') {
        this.updateCharger(world, enemy, dt);
      } else {
        this.moveTowardPlayer(world, enemy, enemy.speed, dt);
      }
    });
  }

  private static updateCharger(world: CombatWorld, enemy: EnemyState, dt: number): void {
    const config = ENEMIES.find((item) => item.id === 'charger') ?? ENEMIES[1];
    if (enemy.phase === 'approach') {
      this.moveTowardPlayer(world, enemy, enemy.speed, dt);
      const triggerDistance = config.triggerDistance ?? 250;
      if (distanceSquared(enemy, world.player) <= triggerDistance * triggerDistance) {
        enemy.phase = 'windup';
        enemy.phaseTimer = config.windupSeconds ?? 0.68;
      }
      return;
    }
    enemy.phaseTimer -= dt;
    if (enemy.phase === 'windup') {
      if (enemy.phaseTimer <= 0) {
        const direction = normalized({ x: world.player.x - enemy.x, y: world.player.y - enemy.y });
        enemy.vx = direction.x * (config.dashSpeed ?? 330) * world.enemySpeedMultiplier;
        enemy.vy = direction.y * (config.dashSpeed ?? 330) * world.enemySpeedMultiplier;
        enemy.phase = 'dash';
        enemy.phaseTimer = config.dashSeconds ?? 0.42;
      }
      return;
    }
    if (enemy.phase === 'dash') {
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      if (enemy.phaseTimer <= 0) {
        enemy.phase = 'recover';
        enemy.phaseTimer = config.recoverSeconds ?? 0.82;
      }
      return;
    }
    if (enemy.phaseTimer <= 0) {
      enemy.phase = 'approach';
    }
  }

  private static moveTowardPlayer(world: CombatWorld, enemy: EnemyState, speed: number, dt: number): void {
    const direction = normalized({ x: world.player.x - enemy.x, y: world.player.y - enemy.y });
    enemy.x += direction.x * speed * dt;
    enemy.y += direction.y * speed * dt;
  }
}

