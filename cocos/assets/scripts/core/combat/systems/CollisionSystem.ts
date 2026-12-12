import { STAR_RING_BLADE } from '../../../content/content-registry';
import { distanceSquared } from '../../math';
import type { CombatWorld } from '../CombatWorld';

export class CollisionSystem {
  public static applyEnemyContact(world: CombatWorld): void {
    world.enemies.forEachActive((enemy) => {
      const touchRadius = enemy.radius + world.player.radius;
      if (enemy.contactCooldown <= 0 && distanceSquared(enemy, world.player) <= touchRadius * touchRadius) {
        enemy.contactCooldown = 0.7;
        world.damagePlayer(enemy.contactDamage, {
          kind: (enemy.kind === 'charger' || enemy.kind === 'elite') && enemy.phase === 'dash' ? 'charger-dash' : 'contact',
          enemyId: enemy.id,
          enemyKind: enemy.kind,
          x: enemy.x,
          y: enemy.y,
        });
      }
    });
  }

  public static applyProjectileHits(world: CombatWorld): void {
    world.projectiles.forEachActive((projectile) => {
      if (projectile.faction === 'enemy') {
        const hitRadius = world.player.radius + projectile.radius;
        if (distanceSquared(world.player, projectile) <= hitRadius * hitRadius) {
          world.projectiles.release(projectile);
          world.damagePlayer(projectile.damage, {
            kind: projectile.playerDamageKind ?? 'enemy-projectile',
            enemyId: projectile.sourceId || null,
            enemyKind: projectile.sourceEnemyKind,
            x: projectile.x,
            y: projectile.y,
          });
        }
        return;
      }
      const hitEnemy = world.enemies.findActive((enemy) => {
        if (projectile.hitEnemyIds.includes(enemy.id)) return false;
        const hitRadius = enemy.radius + projectile.radius;
        return distanceSquared(enemy, projectile) <= hitRadius * hitRadius;
      });
      if (!hitEnemy) {
        return;
      }
      projectile.hitEnemyIds.push(hitEnemy.id);
      if (projectile.pierceRemaining <= 0) world.projectiles.release(projectile);
      else projectile.pierceRemaining -= 1;
      world.stats.hits++;
      world.damageEnemy(hitEnemy, projectile.damage, projectile.weaponId, projectile.sourceId, projectile.equipmentInstanceId);
      if (projectile.splashRadius > 0 && projectile.splashDamageMultiplier > 0) {
        const center = { x: hitEnemy.x, y: hitEnemy.y };
        world.events.push({
          type: 'equipment-effect',
          effect: 'fracture-blast',
          equipmentId: projectile.weaponId,
          equipmentInstanceId: projectile.equipmentInstanceId,
          x: center.x,
          y: center.y,
          targetX: center.x,
          targetY: center.y,
          radius: projectile.splashRadius,
        });
        const splashTargets: Array<typeof hitEnemy> = [];
        world.enemies.forEachActive((enemy) => {
          if (enemy.id === hitEnemy.id) return;
          const radius = projectile.splashRadius + enemy.radius;
          if (distanceSquared(enemy, center) <= radius * radius) splashTargets.push(enemy);
        });
        for (const enemy of splashTargets) {
          if (!enemy.active) continue;
          world.stats.hits++;
          world.damageEnemy(enemy, projectile.damage * projectile.splashDamageMultiplier, projectile.weaponId, projectile.sourceId, projectile.equipmentInstanceId);
        }
      }
      if (projectile.sourceId > 0) world.registerEquipmentImpact(projectile.weaponId);
    });
  }

  public static applyOrbitBladeHits(world: CombatWorld): void {
    if (!world.equipment.has(STAR_RING_BLADE.id)) return;
    const blades = world.getOrbitBlades();
    world.enemies.forEachActive((enemy) => {
      for (const blade of blades) {
        if ((enemy.orbitHitCooldowns[blade.equipmentInstanceId] ?? 0) > 0) continue;
        const hitRadius = enemy.radius + blade.bladeRadius;
        if (distanceSquared(enemy, blade) <= hitRadius * hitRadius) {
          enemy.orbitHitCooldown = blade.repeatHitInterval;
          enemy.orbitHitCooldowns[blade.equipmentInstanceId] = blade.repeatHitInterval;
          world.damageEnemy(enemy, blade.damage, STAR_RING_BLADE.id, 0, blade.equipmentInstanceId);
          if (!enemy.active) break;
        }
      }
    });
  }
}
