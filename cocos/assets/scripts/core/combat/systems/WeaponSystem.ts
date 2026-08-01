import {
  EMBER_REPEATER,
  PULSE_COIL,
  RIFT_RAILGUN,
  SENTRY_NODE,
  SLAG_SHOTGUN,
  STAR_RING_BLADE,
  TWIN_ARC,
  FORGE_SPRAYER,
  ARC_COIL,
} from '../../../content/content-registry';
import { distanceSquared, normalized } from '../../math';
import type { CombatWorld } from '../CombatWorld';

export class WeaponSystem {
  public static updateEmitters(world: CombatWorld, dt: number): void {
    this.updateRepeater(world, dt);
    this.updateTwinArc(world, dt);
    this.updatePulseCoil(world, dt);
    this.updateTurrets(world, dt);
    this.updateRailgun(world, dt);
    this.updateShotgun(world, dt);
    this.updateSprayer(world, dt);
    this.updateArcCoil(world, dt);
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
      world.shootCooldown = EMBER_REPEATER.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(EMBER_REPEATER.id));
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
        TWIN_ARC.damage * world.damageMultiplier * world.weaponDamageMultiplier(TWIN_ARC.id),
        TWIN_ARC.projectileLife,
        TWIN_ARC.projectileRadius,
      );
      fired ||= shot !== null;
    }
    if (fired) world.twinCooldown = TWIN_ARC.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(TWIN_ARC.id));
  }

  private static updatePulseCoil(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(PULSE_COIL.id)) return;
    world.pulseCooldown -= dt;
    if (world.pulseCooldown > 0) return;
    let hit = false;
    world.enemies.forEachActive((enemy) => {
      const range = PULSE_COIL.radius + enemy.radius;
      if (distanceSquared(enemy, world.player) <= range * range) {
        world.damageEnemy(enemy, PULSE_COIL.damage * world.damageMultiplier * world.weaponDamageMultiplier(PULSE_COIL.id), PULSE_COIL.id, 0);
        hit = true;
      }
    });
    if (hit) {
      world.events.push({ type: 'shot', x: world.player.x, y: world.player.y, weaponId: PULSE_COIL.id, sourceId: 0, faction: 'player' });
      world.pulseCooldown = PULSE_COIL.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(PULSE_COIL.id));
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
        SENTRY_NODE.damage * world.damageMultiplier * world.weaponDamageMultiplier(SENTRY_NODE.id),
        0.9,
        4,
      );
      if (shot) {
        world.registerEquipmentTrigger(SENTRY_NODE.id);
        turret.cooldown = SENTRY_NODE.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(SENTRY_NODE.id));
      }
    }
  }

  private static updateRailgun(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(RIFT_RAILGUN.id)) return;
    world.railgunCooldown -= dt;
    if (world.railgunCooldown > 0) return;
    const target = world.findNearestEnemy(RIFT_RAILGUN.range);
    if (!target) return;
    const shot = world.fireProjectile(world.player, target, RIFT_RAILGUN.id, 0, RIFT_RAILGUN.projectileSpeed, RIFT_RAILGUN.damage * world.damageMultiplier * world.weaponDamageMultiplier(RIFT_RAILGUN.id), RIFT_RAILGUN.projectileLife, RIFT_RAILGUN.projectileRadius);
    if (shot) {
      shot.pierceRemaining = RIFT_RAILGUN.pierce;
      world.railgunCooldown = RIFT_RAILGUN.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(RIFT_RAILGUN.id));
    }
  }

  private static updateShotgun(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(SLAG_SHOTGUN.id)) return;
    world.shotgunCooldown -= dt;
    if (world.shotgunCooldown > 0) return;
    const target = world.findNearestEnemy(SLAG_SHOTGUN.range);
    if (!target) return;
    const base = Math.atan2(target.y - world.player.y, target.x - world.player.x);
    let fired = false;
    for (let index = 0; index < SLAG_SHOTGUN.pelletCount; index++) {
      const offset = index - (SLAG_SHOTGUN.pelletCount - 1) / 2;
      const angle = base + offset * SLAG_SHOTGUN.spread;
      const shotTarget = { x: world.player.x + Math.cos(angle) * SLAG_SHOTGUN.range, y: world.player.y + Math.sin(angle) * SLAG_SHOTGUN.range };
      const shot = world.fireProjectile(world.player, shotTarget, SLAG_SHOTGUN.id, 0, SLAG_SHOTGUN.projectileSpeed, SLAG_SHOTGUN.damage * world.damageMultiplier * world.weaponDamageMultiplier(SLAG_SHOTGUN.id), SLAG_SHOTGUN.projectileLife, SLAG_SHOTGUN.projectileRadius);
      fired ||= shot !== null;
    }
    if (fired) world.shotgunCooldown = SLAG_SHOTGUN.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(SLAG_SHOTGUN.id));
  }

  private static updateSprayer(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(FORGE_SPRAYER.id)) return;
    world.sprayerCooldown -= dt;
    if (world.sprayerCooldown > 0) return;
    const target = world.findNearestEnemy(FORGE_SPRAYER.range);
    if (!target) return;
    const targetAngle = Math.atan2(target.y - world.player.y, target.x - world.player.x);
    let hit = false;
    world.enemies.forEachActive((enemy) => {
      const distance = Math.sqrt(distanceSquared(enemy, world.player));
      if (distance > FORGE_SPRAYER.range) return;
      const angle = Math.atan2(enemy.y - world.player.y, enemy.x - world.player.x);
      const delta = Math.atan2(Math.sin(angle - targetAngle), Math.cos(angle - targetAngle));
      if (Math.abs(delta) <= FORGE_SPRAYER.cone) {
        world.damageEnemy(enemy, FORGE_SPRAYER.damage * world.damageMultiplier * world.weaponDamageMultiplier(FORGE_SPRAYER.id), FORGE_SPRAYER.id, 0);
        hit = true;
      }
    });
    if (hit) {
      world.events.push({ type: 'shot', x: world.player.x, y: world.player.y, weaponId: FORGE_SPRAYER.id, sourceId: 0, faction: 'player' });
      world.sprayerCooldown = FORGE_SPRAYER.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(FORGE_SPRAYER.id));
    }
  }

  private static updateArcCoil(world: CombatWorld, dt: number): void {
    if (!world.equipment.has(ARC_COIL.id)) return;
    world.arcCooldown -= dt;
    if (world.arcCooldown > 0) return;
    let current = world.findNearestEnemy(ARC_COIL.range);
    if (!current) return;
    const hitIds = new Set<number>();
    let damage = ARC_COIL.damage * world.damageMultiplier * world.weaponDamageMultiplier(ARC_COIL.id);
    let hit = false;
    for (let jump = 0; jump < ARC_COIL.jumps && current; jump++) {
      hitIds.add(current.id);
      world.damageEnemy(current, damage, ARC_COIL.id, 0);
      hit = true;
      current = world.findNearestEnemyFromExcept(current, ARC_COIL.range, hitIds);
      damage *= ARC_COIL.falloff;
    }
    if (hit) {
      world.events.push({ type: 'shot', x: world.player.x, y: world.player.y, weaponId: ARC_COIL.id, sourceId: 0, faction: 'player' });
      world.arcCooldown = ARC_COIL.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(ARC_COIL.id));
    }
  }
}
