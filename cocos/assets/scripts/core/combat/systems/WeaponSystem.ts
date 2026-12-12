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
import { resolveEquipmentTuning, type CombatEquipmentRuntime } from '../EquipmentSpecialization';

export class WeaponSystem {
  public static updateEmitters(world: CombatWorld, dt: number): void {
    world.getEquipmentInstances(EMBER_REPEATER.id).forEach((instance) => this.updateRepeater(world, instance, dt));
    world.getEquipmentInstances(TWIN_ARC.id).forEach((instance) => this.updateTwinArc(world, instance, dt));
    world.getEquipmentInstances(PULSE_COIL.id).forEach((instance) => this.updatePulseCoil(world, instance, dt));
    world.getEquipmentInstances(SENTRY_NODE.id).forEach((instance) => this.updateTurrets(world, instance, dt));
    world.getEquipmentInstances(RIFT_RAILGUN.id).forEach((instance) => this.updateRailgun(world, instance, dt));
    world.getEquipmentInstances(SLAG_SHOTGUN.id).forEach((instance) => this.updateShotgun(world, instance, dt));
    world.getEquipmentInstances(FORGE_SPRAYER.id).forEach((instance) => this.updateSprayer(world, instance, dt));
    world.getEquipmentInstances(ARC_COIL.id).forEach((instance) => this.updateArcCoil(world, instance, dt));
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
    for (const instance of world.getEquipmentInstances(STAR_RING_BLADE.id)) {
      const tuning = resolveEquipmentTuning(instance);
      instance.orbitAngle = (instance.orbitAngle + STAR_RING_BLADE.angularSpeed * tuning.orbitSpeedMultiplier * dt) % (Math.PI * 2);
    }
  }

  private static updateRepeater(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    instance.cooldown -= dt;
    if (instance.cooldown > 0) {
      return;
    }
    const target = world.findNearestEnemy(EMBER_REPEATER.range);
    if (!target) {
      instance.cooldown = 0;
      return;
    }
    const tuning = resolveEquipmentTuning(instance);
    const projectile = this.tagProjectile(world.fireProjectile(
      world.player,
      target,
      EMBER_REPEATER.id,
      0,
      EMBER_REPEATER.projectileSpeed,
      world.sampleRepeaterDamage(instance),
      EMBER_REPEATER.projectileLife,
      EMBER_REPEATER.projectileRadius,
    ), instance);
    if (projectile) {
      world.registerPlayerPrimaryTarget(target.id, EMBER_REPEATER.id);
      world.registerCatAttack(EMBER_REPEATER.id);
      if (tuning.secondaryTargetDamageMultiplier > 0) {
        const secondary = world.findNearestEnemyFromExcept(world.player, EMBER_REPEATER.range, new Set([target.id]));
        if (secondary) {
          this.tagProjectile(world.fireProjectile(
            world.player,
            secondary,
            EMBER_REPEATER.id,
            0,
            EMBER_REPEATER.projectileSpeed,
            world.sampleRepeaterDamage(instance) * tuning.secondaryTargetDamageMultiplier,
            EMBER_REPEATER.projectileLife,
            EMBER_REPEATER.projectileRadius,
          ), instance);
        }
      }
      if (world.consumeRabbitRepeat(EMBER_REPEATER.id)) {
        this.tagProjectile(world.fireProjectile(
          world.player,
          target,
          EMBER_REPEATER.id,
          0,
          EMBER_REPEATER.projectileSpeed,
          world.sampleRepeaterDamage(instance),
          EMBER_REPEATER.projectileLife,
          EMBER_REPEATER.projectileRadius,
        ), instance);
      }
      instance.cooldown = EMBER_REPEATER.attackInterval * tuning.attackIntervalMultiplier / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
    }
  }

  private static updateTwinArc(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    instance.cooldown -= dt;
    if (instance.cooldown > 0) return;
    const target = world.findNearestEnemy(TWIN_ARC.range);
    if (!target) return;
    const direction = normalized({ x: target.x - world.player.x, y: target.y - world.player.y });
    const perpendicular = { x: -direction.y, y: direction.x };
    const tuning = resolveEquipmentTuning(instance);
    const shotCount = 2 + tuning.projectileCountBonus;
    const excluded = new Set<number>();
    let fired = false;
    for (let index = 0; index < shotCount; index++) {
      const side = shotCount === 1 ? 0 : -1 + (index * 2) / (shotCount - 1);
      const origin = {
        x: world.player.x + perpendicular.x * TWIN_ARC.muzzleOffset * side,
        y: world.player.y + perpendicular.y * TWIN_ARC.muzzleOffset * side,
      };
      const shotTarget = tuning.distinctTargets
        ? world.findNearestEnemyFromExcept(world.player, TWIN_ARC.range, excluded) ?? target
        : target;
      excluded.add(shotTarget.id);
      const shot = this.tagProjectile(world.fireProjectile(
        origin,
        shotTarget,
        TWIN_ARC.id,
        0,
        TWIN_ARC.projectileSpeed,
        TWIN_ARC.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance),
        TWIN_ARC.projectileLife,
        TWIN_ARC.projectileRadius,
      ), instance);
      fired ||= shot !== null;
    }
    if (fired) {
      world.registerPlayerPrimaryTarget(target.id, TWIN_ARC.id);
      world.registerCatAttack(TWIN_ARC.id);
      if (world.consumeRabbitRepeat(TWIN_ARC.id)) {
        for (const side of [-1, 1]) {
          const origin = {
            x: world.player.x + perpendicular.x * TWIN_ARC.muzzleOffset * side,
            y: world.player.y + perpendicular.y * TWIN_ARC.muzzleOffset * side,
          };
          this.tagProjectile(world.fireProjectile(
            origin,
            target,
            TWIN_ARC.id,
            0,
            TWIN_ARC.projectileSpeed,
            TWIN_ARC.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance),
            TWIN_ARC.projectileLife,
            TWIN_ARC.projectileRadius,
          ), instance);
        }
      }
      instance.cooldown = TWIN_ARC.attackInterval * tuning.attackIntervalMultiplier / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
    }
  }

  private static updatePulseCoil(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    const tuning = resolveEquipmentTuning(instance);
    if (instance.echoDelay > 0) {
      instance.echoDelay -= dt;
      if (instance.echoDelay <= 0) this.firePulse(world, instance, tuning.echoDamageMultiplier);
    }
    instance.cooldown -= dt;
    if (instance.cooldown > 0) return;
    if (!this.firePulse(world, instance, 1)) return;
    if (tuning.echoDamageMultiplier > 0) instance.echoDelay = 0.34;
    instance.cooldown = PULSE_COIL.attackInterval * tuning.attackIntervalMultiplier / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
  }

  private static firePulse(world: CombatWorld, instance: CombatEquipmentRuntime, damageScale: number): boolean {
    const tuning = resolveEquipmentTuning(instance);
    let hit = false;
    world.enemies.forEachActive((enemy) => {
      const range = PULSE_COIL.radius * tuning.radiusMultiplier + enemy.radius;
      if (distanceSquared(enemy, world.player) <= range * range) {
        world.damageEnemy(enemy, PULSE_COIL.damage * damageScale * world.damageMultiplier * world.weaponDamageMultiplier(instance), PULSE_COIL.id, 0, instance.instanceId);
        hit = true;
      }
    });
    if (hit) {
      world.events.push({ type: 'shot', x: world.player.x, y: world.player.y, weaponId: PULSE_COIL.id, sourceId: 0, faction: 'player' });
      world.events.push({
        type: 'equipment-effect',
        effect: 'pulse-wave',
        equipmentId: PULSE_COIL.id,
        equipmentInstanceId: instance.instanceId,
        x: world.player.x,
        y: world.player.y,
        targetX: world.player.x,
        targetY: world.player.y,
        radius: PULSE_COIL.radius * tuning.radiusMultiplier,
      });
    }
    return hit;
  }

  private static updateTurrets(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    const tuning = resolveEquipmentTuning(instance);
    instance.cooldown -= dt;
    const instanceTurrets = world.turrets.filter((turret) => turret.equipmentInstanceId === instance.instanceId);
    if (instance.cooldown <= 0 && instanceTurrets.length < tuning.turretMaximumCount) {
      world.turrets.push({
        id: world.nextEntityId++,
        equipmentInstanceId: instance.instanceId,
        x: world.player.x,
        y: world.player.y,
        cooldown: 0.15,
        remainingLife: SENTRY_NODE.lifetime * tuning.turretLifetimeMultiplier,
      });
      instance.cooldown = SENTRY_NODE.deployInterval * tuning.deployIntervalMultiplier;
    }
    for (let index = world.turrets.length - 1; index >= 0; index--) {
      const turret = world.turrets[index];
      if (turret.equipmentInstanceId !== instance.instanceId) continue;
      turret.remainingLife -= dt;
      turret.cooldown -= dt;
      if (turret.remainingLife <= 0) {
        world.turrets.splice(index, 1);
        continue;
      }
      if (turret.cooldown > 0) continue;
      const target = world.findNearestEnemyFrom(turret, SENTRY_NODE.range * tuning.rangeMultiplier);
      if (!target) continue;
      const shot = this.tagProjectile(world.fireProjectile(
        turret,
        target,
        SENTRY_NODE.id,
        turret.id,
        SENTRY_NODE.projectileSpeed,
        SENTRY_NODE.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance),
        0.9,
        4,
      ), instance);
      if (shot) {
        shot.damage *= world.dogEquipmentDamageMultiplier(SENTRY_NODE.id);
        turret.cooldown = SENTRY_NODE.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
      }
    }
  }

  private static updateRailgun(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    instance.cooldown -= dt;
    if (instance.cooldown > 0) return;
    const tuning = resolveEquipmentTuning(instance);
    const target = world.findNearestEnemy(RIFT_RAILGUN.range * tuning.rangeMultiplier);
    if (!target) return;
    const shot = this.tagProjectile(world.fireProjectile(world.player, target, RIFT_RAILGUN.id, 0, RIFT_RAILGUN.projectileSpeed * tuning.projectileSpeedMultiplier, RIFT_RAILGUN.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance), RIFT_RAILGUN.projectileLife, RIFT_RAILGUN.projectileRadius * tuning.projectileRadiusMultiplier), instance);
    if (shot) {
      world.registerPlayerPrimaryTarget(target.id, RIFT_RAILGUN.id);
      world.registerCatAttack(RIFT_RAILGUN.id);
      shot.pierceRemaining = Math.max(0, RIFT_RAILGUN.pierce + tuning.pierceBonus);
      shot.splashRadius = tuning.splashRadius;
      shot.splashDamageMultiplier = tuning.splashDamageMultiplier;
      shot.equipmentInstanceId = instance.instanceId;
      if (world.consumeRabbitRepeat(RIFT_RAILGUN.id)) {
        const echo = this.tagProjectile(world.fireProjectile(world.player, target, RIFT_RAILGUN.id, 0, RIFT_RAILGUN.projectileSpeed * tuning.projectileSpeedMultiplier, RIFT_RAILGUN.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance), RIFT_RAILGUN.projectileLife, RIFT_RAILGUN.projectileRadius * tuning.projectileRadiusMultiplier), instance);
        if (echo) {
          echo.pierceRemaining = Math.max(0, RIFT_RAILGUN.pierce + tuning.pierceBonus);
          echo.splashRadius = tuning.splashRadius;
          echo.splashDamageMultiplier = tuning.splashDamageMultiplier;
          echo.equipmentInstanceId = instance.instanceId;
        }
      }
      instance.cooldown = RIFT_RAILGUN.attackInterval * tuning.attackIntervalMultiplier / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
    }
  }

  private static updateShotgun(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    instance.cooldown -= dt;
    if (instance.cooldown > 0) return;
    const tuning = resolveEquipmentTuning(instance);
    const effectiveRange = SLAG_SHOTGUN.range * tuning.rangeMultiplier;
    const target = world.findNearestEnemy(effectiveRange);
    if (!target) return;
    const base = Math.atan2(target.y - world.player.y, target.x - world.player.x);
    const pelletCount = Math.max(1, SLAG_SHOTGUN.pelletCount + tuning.projectileCountBonus);
    let fired = false;
    for (let index = 0; index < pelletCount; index++) {
      const offset = index - (pelletCount - 1) / 2;
      const angle = base + offset * SLAG_SHOTGUN.spread * tuning.spreadMultiplier;
      const shotTarget = { x: world.player.x + Math.cos(angle) * effectiveRange, y: world.player.y + Math.sin(angle) * effectiveRange };
      const shot = this.tagProjectile(world.fireProjectile(world.player, shotTarget, SLAG_SHOTGUN.id, 0, SLAG_SHOTGUN.projectileSpeed, SLAG_SHOTGUN.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance), SLAG_SHOTGUN.projectileLife * tuning.rangeMultiplier, SLAG_SHOTGUN.projectileRadius), instance);
      if (shot) {
        shot.pierceRemaining = Math.max(0, tuning.pierceBonus);
        shot.equipmentInstanceId = instance.instanceId;
      }
      fired ||= shot !== null;
    }
    if (fired) {
      world.registerPlayerPrimaryTarget(target.id, SLAG_SHOTGUN.id);
      instance.cooldown = SLAG_SHOTGUN.attackInterval * tuning.attackIntervalMultiplier / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
    }
  }

  private static updateSprayer(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    instance.cooldown -= dt;
    if (instance.cooldown > 0) return;
    const tuning = resolveEquipmentTuning(instance);
    const effectiveRange = FORGE_SPRAYER.range * tuning.rangeMultiplier;
    const target = world.findNearestEnemy(effectiveRange);
    if (!target) return;
    const targetAngle = Math.atan2(target.y - world.player.y, target.x - world.player.x);
    world.registerPlayerPrimaryTarget(target.id, FORGE_SPRAYER.id);
    let hit = false;
    world.enemies.forEachActive((enemy) => {
      const distance = Math.sqrt(distanceSquared(enemy, world.player));
      if (distance > effectiveRange) return;
      const angle = Math.atan2(enemy.y - world.player.y, enemy.x - world.player.x);
      const delta = Math.atan2(Math.sin(angle - targetAngle), Math.cos(angle - targetAngle));
      if (Math.abs(delta) <= FORGE_SPRAYER.cone * tuning.coneMultiplier) {
        world.damageEnemy(enemy, FORGE_SPRAYER.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance), FORGE_SPRAYER.id, 0, instance.instanceId);
        hit = true;
      }
    });
    if (hit) {
      world.events.push({ type: 'shot', x: world.player.x, y: world.player.y, weaponId: FORGE_SPRAYER.id, sourceId: 0, faction: 'player' });
      world.events.push({
        type: 'equipment-effect',
        effect: 'flame-cone',
        equipmentId: FORGE_SPRAYER.id,
        equipmentInstanceId: instance.instanceId,
        x: world.player.x,
        y: world.player.y,
        targetX: world.player.x + Math.cos(targetAngle) * effectiveRange,
        targetY: world.player.y + Math.sin(targetAngle) * effectiveRange,
        radius: FORGE_SPRAYER.cone * tuning.coneMultiplier,
      });
      instance.cooldown = FORGE_SPRAYER.attackInterval * tuning.attackIntervalMultiplier / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
    }
  }

  private static updateArcCoil(world: CombatWorld, instance: CombatEquipmentRuntime, dt: number): void {
    instance.cooldown -= dt;
    if (instance.cooldown > 0) return;
    const tuning = resolveEquipmentTuning(instance);
    const effectiveRange = ARC_COIL.range * tuning.rangeMultiplier;
    let current = world.findNearestEnemy(effectiveRange);
    if (!current) return;
    const firstTarget = { id: current.id, x: current.x, y: current.y };
    world.registerPlayerPrimaryTarget(firstTarget.id, ARC_COIL.id);
    const hitIds = new Set<number>();
    let damage = ARC_COIL.damage * world.damageMultiplier * world.weaponDamageMultiplier(instance);
    let hit = false;
    const maximumJumps = Math.max(1, ARC_COIL.jumps + tuning.chainJumpsBonus);
    const falloff = tuning.chainFalloff ?? ARC_COIL.falloff;
    for (let jump = 0; jump < maximumJumps && current; jump++) {
      hitIds.add(current.id);
      world.damageEnemy(current, damage, ARC_COIL.id, 0, instance.instanceId);
      hit = true;
      current = world.findNearestEnemyFromExcept(current, effectiveRange, hitIds);
      damage *= falloff;
    }
    if (hit) {
      world.events.push({ type: 'shot', x: world.player.x, y: world.player.y, weaponId: ARC_COIL.id, sourceId: 0, faction: 'player' });
      world.events.push({
        type: 'equipment-effect',
        effect: 'arc-discharge',
        equipmentId: ARC_COIL.id,
        equipmentInstanceId: instance.instanceId,
        x: world.player.x,
        y: world.player.y,
        targetX: firstTarget.x,
        targetY: firstTarget.y,
        radius: effectiveRange,
      });
      instance.cooldown = ARC_COIL.attackInterval / (world.fireRateMultiplier * world.weaponFireRateMultiplier(instance));
    }
  }

  private static tagProjectile(
    projectile: ReturnType<CombatWorld['fireProjectile']>,
    instance: CombatEquipmentRuntime,
  ): ReturnType<CombatWorld['fireProjectile']> {
    if (projectile) projectile.equipmentInstanceId = instance.instanceId;
    return projectile;
  }
}
