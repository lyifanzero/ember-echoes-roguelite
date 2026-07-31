import { ENEMIES } from '../../../content/content-registry';
import { distanceSquared, normalized } from '../../math';
import type { EnemyDefinition } from '../../contracts/content-schema';
import type { EnemyState } from '../../types';
import type { CombatWorld } from '../CombatWorld';

export class EnemySystem {
  public static update(world: CombatWorld, dt: number): void {
    world.enemies.forEachActive((enemy) => {
      enemy.contactCooldown = Math.max(0, enemy.contactCooldown - dt);
      enemy.orbitHitCooldown = Math.max(0, enemy.orbitHitCooldown - dt);
      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.summonCooldown = Math.max(0, enemy.summonCooldown - dt);
      const config = ENEMIES.find((item) => item.id === enemy.kind) ?? ENEMIES[0];
      if (enemy.kind === 'charger') {
        this.updateCharger(world, enemy, dt, config);
      } else if (enemy.kind === 'elite') {
        this.updateElite(world, enemy, dt, config);
      } else if (enemy.kind === 'ranger') {
        this.updateRanger(world, enemy, dt, config);
      } else if (enemy.kind === 'support') {
        this.updateSupport(world, enemy, dt, config);
      } else if (enemy.kind === 'boss') {
        this.updateBoss(world, enemy, dt, config);
      } else {
        this.moveTowardPlayer(world, enemy, enemy.speed, dt);
      }
    });
  }

  private static updateCharger(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    if (enemy.phase === 'approach') {
      this.moveTowardPlayer(world, enemy, enemy.speed, dt);
      const triggerDistance = config.triggerDistance ?? 250;
      if (distanceSquared(enemy, world.player) <= triggerDistance * triggerDistance) {
        enemy.phase = 'windup';
        enemy.phaseTimer = config.windupSeconds ?? 0.68;
        enemy.telegraphRemaining = enemy.phaseTimer;
      }
      return;
    }
    enemy.phaseTimer -= dt;
    enemy.telegraphRemaining = enemy.phase === 'windup' ? Math.max(0, enemy.phaseTimer) : 0;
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
    if (enemy.phaseTimer <= 0) enemy.phase = 'approach';
  }

  private static updateRanger(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    const preferredRange = config.preferredRange ?? 280;
    const distance = Math.sqrt(distanceSquared(enemy, world.player));
    if (distance < preferredRange * 0.78) {
      this.moveAwayFromPlayer(world, enemy, enemy.speed, dt);
    } else if (distance > preferredRange * 1.15) {
      this.moveTowardPlayer(world, enemy, enemy.speed, dt);
    }
    enemy.phase = 'ranged';
    this.fireAtPlayer(world, enemy, config);
  }

  private static updateSupport(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    const preferredRange = config.preferredRange ?? 240;
    const distance = Math.sqrt(distanceSquared(enemy, world.player));
    if (distance < preferredRange * 0.7) this.moveAwayFromPlayer(world, enemy, enemy.speed, dt);
    else if (distance > preferredRange * 1.25) this.moveTowardPlayer(world, enemy, enemy.speed, dt);
    enemy.phase = 'support';
    if (enemy.summonCooldown <= 0 && config.summonKind && world.enemies.activeCount < world.enemies.capacity) {
      const offset = normalized({ x: enemy.x - world.player.x, y: enemy.y - world.player.y });
      world.spawnEnemy(config.summonKind, enemy.x + offset.x * 26, enemy.y + offset.y * 26);
      enemy.summonCooldown = config.summonInterval ?? 4.6;
    }
    this.fireAtPlayer(world, enemy, config);
  }

  private static updateElite(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    if (enemy.phase === 'approach' || enemy.phase === 'windup' || enemy.phase === 'dash' || enemy.phase === 'recover') {
      this.updateCharger(world, enemy, dt, config);
    }
    if (enemy.phase === 'approach' || enemy.phase === 'recover') this.fireAtPlayer(world, enemy, config);
  }

  private static updateBoss(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    const thresholds = config.phaseThresholds ?? [0.5];
    const healthRatio = enemy.maxHp <= 0 ? 0 : enemy.hp / enemy.maxHp;
    if (enemy.phaseIndex < thresholds.length && healthRatio <= thresholds[enemy.phaseIndex]) {
      enemy.phaseIndex += 1;
      enemy.phase = enemy.phaseIndex === 0 ? 'phase-one' : 'phase-two';
      world.events.push({
        type: 'boss-phase-changed',
        x: enemy.x,
        y: enemy.y,
        enemyId: enemy.id,
        enemyKind: enemy.kind,
        phase: enemy.phaseIndex + 1,
      });
    }
    if (enemy.phaseIndex === 0) {
      this.updateRanger(world, enemy, dt, config);
      enemy.phase = 'phase-one';
    } else {
      this.moveTowardPlayer(world, enemy, enemy.speed * 1.35, dt);
      enemy.phase = 'phase-two';
      this.fireAtPlayer(world, enemy, config);
    }
  }

  private static fireAtPlayer(world: CombatWorld, enemy: EnemyState, config: EnemyDefinition): void {
    if (enemy.attackCooldown > 0 || !config.projectileSpeed || !config.projectileDamage) return;
    const shot = world.fireProjectile(
      enemy,
      world.player,
      'ember-repeater',
      enemy.id,
      config.projectileSpeed,
      config.projectileDamage,
      config.projectileLife ?? 3,
      5,
      'enemy',
    );
    if (shot) enemy.attackCooldown = config.attackInterval ?? 1.8;
  }

  private static moveTowardPlayer(world: CombatWorld, enemy: EnemyState, speed: number, dt: number): void {
    const direction = normalized({ x: world.player.x - enemy.x, y: world.player.y - enemy.y });
    enemy.x += direction.x * speed * dt;
    enemy.y += direction.y * speed * dt;
  }

  private static moveAwayFromPlayer(world: CombatWorld, enemy: EnemyState, speed: number, dt: number): void {
    const direction = normalized({ x: enemy.x - world.player.x, y: enemy.y - world.player.y });
    enemy.x += direction.x * speed * dt;
    enemy.y += direction.y * speed * dt;
  }
}
