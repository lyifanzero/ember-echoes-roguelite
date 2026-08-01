import { STAR_RING_BLADE } from '../../../content/content-registry';
import { distanceSquared } from '../../math';
import type { CombatWorld } from '../CombatWorld';

export class CollisionSystem {
  public static applyEnemyContact(world: CombatWorld): void {
    world.enemies.forEachActive((enemy) => {
      const touchRadius = enemy.radius + world.player.radius;
      if (enemy.contactCooldown <= 0 && distanceSquared(enemy, world.player) <= touchRadius * touchRadius) {
        enemy.contactCooldown = 0.7;
        world.damagePlayer(enemy.contactDamage);
      }
    });
  }

  public static applyProjectileHits(world: CombatWorld): void {
    world.projectiles.forEachActive((projectile) => {
      if (projectile.faction === 'enemy') {
        const hitRadius = world.player.radius + projectile.radius;
        if (distanceSquared(world.player, projectile) <= hitRadius * hitRadius) {
          world.projectiles.release(projectile);
          world.damagePlayer(projectile.damage);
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
      world.damageEnemy(hitEnemy, projectile.damage, projectile.weaponId, projectile.sourceId);
    });
  }

  public static applyOrbitBladeHits(world: CombatWorld): void {
    if (!world.equipment.has(STAR_RING_BLADE.id)) return;
    const blades = world.getOrbitBlades();
    world.enemies.forEachActive((enemy) => {
      if (enemy.orbitHitCooldown > 0) {
        return;
      }
      const hitRadius = enemy.radius + STAR_RING_BLADE.bladeRadius;
      if (blades.some((blade) => distanceSquared(enemy, blade) <= hitRadius * hitRadius)) {
        enemy.orbitHitCooldown = STAR_RING_BLADE.repeatHitInterval;
        world.damageEnemy(enemy, STAR_RING_BLADE.damage * world.damageMultiplier * world.weaponDamageMultiplier(STAR_RING_BLADE.id), STAR_RING_BLADE.id, 0);
      }
    });
  }
}
