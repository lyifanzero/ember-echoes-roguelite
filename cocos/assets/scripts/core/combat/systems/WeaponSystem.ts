import {
  EMBER_REPEATER,
  PULSE_COIL,
  SENTRY_NODE,
  STAR_RING_BLADE,
  TWIN_ARC,
} from '../../../content/content-registry';
import { distanceSquared, normalized } from '../../math';
import type { CombatWorld } from '../CombatWorld';

export class WeaponSystem {
  public static updateEmitters(world: CombatWorld, dt: number): void {
    this.updateRepeater(world, dt);
    this.updateTwinArc(world, dt);
    this.updatePulseCoil(world, dt);
    this.updateTurrets(world, dt);
  }

  public static moveProjectiles(world: CombatWorld, dt: number): void {
    world.projectiles.forEachActive((projectile) => {
      projectile.x += projectile.vx * dt;
      projectile.y += projectile.vy * dt;
      projectile.remainingLife -= dt;
      if (projectile.remainingLife <= 0) {
        world.projectiles.release(projectile);
      }
    });
  }

  public static updateOrbitAngle(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(STAR_RING_BLADE.id)) return;
    world.orbitAngle = (world.orbitAngle + STAR_RING_BLADE.angularSpeed * dt) % (Math.PI * 2);
  }

  private static updateRepeater(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(EMBER_REPEATER.id)) return;
    world.shootCooldown -= dt;
    if (world.shootCooldown > 0) {
      return;
    }
    const target = world.findNearestEnemy(EMBER_REPEATER.range);
    if (!target) {
      world.shootCooldown = 0;
      return;
    }
    const projectile = world.fireProjectile(
      world.player,
      target,
      EMBER_REPEATER.id,
      0,
      EMBER_REPEATER.projectileSpeed,
      world.sampleRepeaterDamage(),
      EMBER_REPEATER.projectileLife,
      EMBER_REPEATER.projectileRadius,
    );
    if (projectile) {
      world.shootCooldown = EMBER_REPEATER.attackInterval / world.fireRateMultiplier;
    }
  }

  private static updateTwinArc(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(TWIN_ARC.id)) return;
    world.twinCooldown -= dt;
    if (world.twinCooldown > 0) return;
    const target = world.findNearestEnemy(TWIN_ARC.range);
    if (!target) return;
    const direction = normalized({ x: target.x - world.player.x, y: target.y - world.player.y });
    const perpendicular = { x: -direction.y, y: direction.x };
    let fired = false;
    for (const side of [-1, 1]) {
      const origin = {
        x: world.player.x + perpendicular.x * TWIN_ARC.muzzleOffset * side,
        y: world.player.y + perpendicular.y * TWIN_ARC.muzzleOffset * side,
      };
      const shot = world.fireProjectile(
        origin,
        target,
        TWIN_ARC.id,
        0,
        TWIN_ARC.projectileSpeed,
        TWIN_ARC.damage * world.damageMultiplier,
        TWIN_ARC.projectileLife,
        TWIN_ARC.projectileRadius,
      );
      fired ||= shot !== null;
    }
    if (fired) world.twinCooldown = TWIN_ARC.attackInterval / world.fireRateMultiplier;
  }

  private static updatePulseCoil(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(PULSE_COIL.id)) return;
    world.pulseCooldown -= dt;
    if (world.pulseCooldown > 0) return;
    let hit = false;
    world.enemies.forEachActive((enemy) => {
      const range = PULSE_COIL.radius + enemy.radius;
      if (distanceSquared(enemy, world.player) <= range * range) {
        world.damageEnemy(enemy, PULSE_COIL.damage * world.damageMultiplier, PULSE_COIL.id, 0);
        hit = true;
      }
    });
    if (hit) {
      world.events.push({ type: 'shot', x: world.player.x, y: world.player.y, weaponId: PULSE_COIL.id, sourceId: 0 });
      world.pulseCooldown = PULSE_COIL.attackInterval / world.fireRateMultiplier;
    }
  }

  private static updateTurrets(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(SENTRY_NODE.id)) return;
    world.deployCooldown -= dt;
    if (world.deployCooldown <= 0 && world.turrets.length < SENTRY_NODE.maximumCount) {
      world.turrets.push({
        id: world.nextEntityId++,
        x: world.player.x,
        y: world.player.y,
        cooldown: 0.15,
        remainingLife: SENTRY_NODE.lifetime,
      });
      world.deployCooldown = SENTRY_NODE.deployInterval;
    }
    for (let index = world.turrets.length - 1; index >= 0; index--) {
      const turret = world.turrets[index];
      turret.remainingLife -= dt;
      turret.cooldown -= dt;
      if (turret.remainingLife <= 0) {
        world.turrets.splice(index, 1);
        continue;
      }
      if (turret.cooldown > 0) continue;
      const target = world.findNearestEnemyFrom(turret, SENTRY_NODE.range);
      if (!target) continue;
      const shot = world.fireProjectile(
        turret,
        target,
        SENTRY_NODE.id,
        turret.id,
        SENTRY_NODE.projectileSpeed,
        SENTRY_NODE.damage * world.damageMultiplier,
        0.9,
        4,
      );
      if (shot) turret.cooldown = SENTRY_NODE.attackInterval / world.fireRateMultiplier;
    }
  }
}
