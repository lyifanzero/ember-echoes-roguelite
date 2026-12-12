import { ENEMIES } from '../../../content/content-registry';
import { distanceSquared, normalized } from '../../math';
import type { EnemyDefinition } from '../../contracts/content-schema';
import type { EnemyState } from '../../types';
import type { CombatWorld } from '../CombatWorld';
import { resolveBossPhaseFromIndex } from '../BossPhase';
import { clampEnemyPosition, isEnemyAtArenaBoundary, isEnemyInsideArena } from '../EnemyArenaBounds';

export class EnemySystem {
  public static update(world: CombatWorld, dt: number): void {
    world.enemies.forEachActive((enemy) => {
      enemy.contactCooldown = Math.max(0, enemy.contactCooldown - dt);
      enemy.orbitHitCooldown = Math.max(0, enemy.orbitHitCooldown - dt);
      for (const key of Object.keys(enemy.orbitHitCooldowns)) {
        const instanceId = Number(key);
        enemy.orbitHitCooldowns[instanceId] = Math.max(0, enemy.orbitHitCooldowns[instanceId] - dt);
      }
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
      } else if (enemy.kind === 'juggernaut') {
        this.updateJuggernaut(world, enemy, dt, config);
      } else if (enemy.kind === 'boss') {
        this.updateBoss(world, enemy, dt, config);
      } else {
        this.moveTowardPlayer(world, enemy, enemy.speed, dt);
      }
    });
  }

  private static updateJuggernaut(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    if (enemy.phase === 'slam-windup') {
      enemy.phaseTimer = Math.max(0, enemy.phaseTimer - dt);
      enemy.telegraphRemaining = enemy.phaseTimer;
      if (enemy.phaseTimer > 0) return;
      const dx = world.player.x - enemy.telegraphTargetX;
      const dy = world.player.y - enemy.telegraphTargetY;
      if (dx * dx + dy * dy <= enemy.telegraphRadius * enemy.telegraphRadius) {
        world.damagePlayer(config.slamDamage ?? 14, {
          kind: 'juggernaut-slam',
          enemyId: enemy.id,
          enemyKind: enemy.kind,
          x: enemy.telegraphTargetX,
          y: enemy.telegraphTargetY,
        });
      }
      enemy.phase = 'slam-recover';
      enemy.phaseTimer = config.slamRecoverSeconds ?? 1;
      enemy.telegraphRemaining = 0;
      enemy.telegraphDuration = 0;
      enemy.attackCooldown = config.slamCooldownSeconds ?? 3.6;
      return;
    }
    if (enemy.phase === 'slam-recover') {
      enemy.phaseTimer = Math.max(0, enemy.phaseTimer - dt);
      if (enemy.phaseTimer <= 0) enemy.phase = 'approach';
      return;
    }
    this.moveTowardPlayer(world, enemy, enemy.speed, dt);
    enemy.phase = 'approach';
    const triggerDistance = config.triggerDistance ?? 150;
    if (enemy.attackCooldown <= 0 && distanceSquared(enemy, world.player) <= triggerDistance * triggerDistance) {
      enemy.phase = 'slam-windup';
      enemy.phaseTimer = config.slamWindupSeconds ?? 0.9;
      enemy.telegraphRemaining = enemy.phaseTimer;
      enemy.telegraphDuration = enemy.phaseTimer;
      enemy.telegraphTargetX = enemy.x;
      enemy.telegraphTargetY = enemy.y;
      enemy.telegraphRadius = config.slamRange ?? 118;
      world.events.push({
        type: 'enemy-attack-telegraphed',
        x: enemy.x,
        y: enemy.y,
        enemyId: enemy.id,
        enemyKind: enemy.kind,
        kind: 'juggernaut-slam',
        duration: enemy.phaseTimer,
      });
    }
  }

  private static updateCharger(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    if (enemy.phase === 'approach') {
      this.moveTowardPlayer(world, enemy, enemy.speed, dt);
      const triggerDistance = config.triggerDistance ?? 250;
      if (distanceSquared(enemy, world.player) <= triggerDistance * triggerDistance) {
        enemy.phase = 'windup';
        enemy.phaseTimer = config.windupSeconds ?? 0.68;
        enemy.telegraphRemaining = enemy.phaseTimer;
        enemy.telegraphDuration = enemy.phaseTimer;
        enemy.telegraphTargetX = world.player.x;
        enemy.telegraphTargetY = world.player.y;
        world.events.push({
          type: 'enemy-attack-telegraphed',
          x: enemy.x,
          y: enemy.y,
          enemyId: enemy.id,
          enemyKind: enemy.kind,
          kind: 'charger-windup',
          duration: enemy.phaseTimer,
        });
      }
      return;
    }
    enemy.phaseTimer -= dt;
    enemy.telegraphRemaining = enemy.phase === 'windup' ? Math.max(0, enemy.phaseTimer) : 0;
    if (enemy.phase === 'windup') {
      if (enemy.phaseTimer <= 0) {
        const targetOffset = { x: enemy.telegraphTargetX - enemy.x, y: enemy.telegraphTargetY - enemy.y };
        const direction = normalized(targetOffset);
        const dashSpeed = (config.dashSpeed ?? 330) * world.enemySpeedMultiplier;
        const targetDistance = Math.sqrt(targetOffset.x * targetOffset.x + targetOffset.y * targetOffset.y);
        enemy.vx = direction.x * dashSpeed;
        enemy.vy = direction.y * dashSpeed;
        enemy.phase = 'dash';
        enemy.phaseTimer = Math.max(config.dashSeconds ?? 0.42, targetDistance / Math.max(1, dashSpeed));
        enemy.telegraphDuration = 0;
      }
      return;
    }
    if (enemy.phase === 'dash') {
      this.moveEnemyBy(enemy, enemy.vx * dt, enemy.vy * dt);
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
    let retreatBlocked = false;
    if (distance < preferredRange * 0.78) {
      retreatBlocked = this.moveAwayFromPlayer(world, enemy, enemy.speed, dt);
    } else if (distance > preferredRange * 1.15) {
      this.moveTowardPlayer(world, enemy, enemy.speed, dt);
    }
    enemy.phase = 'ranged';
    const boundaryConstrained = enemy.arenaBounded
      && isEnemyAtArenaBoundary(enemy, enemy.radius)
      && distance < preferredRange * 1.15;
    if (!retreatBlocked && !boundaryConstrained) this.fireAtPlayer(world, enemy, config);
  }

  private static updateSupport(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    if (enemy.phase === 'summon-windup') {
      enemy.phaseTimer = Math.max(0, enemy.phaseTimer - dt);
      enemy.telegraphRemaining = enemy.phaseTimer;
      if (enemy.phaseTimer > 0) return;
      const summoned = config.summonKind
        ? world.spawnEnemy(config.summonKind, enemy.telegraphTargetX, enemy.telegraphTargetY)
        : null;
      if (summoned) enemy.summonCount += 1;
      enemy.phase = 'support';
      enemy.telegraphRemaining = 0;
      enemy.telegraphDuration = 0;
      enemy.summonCooldown = summoned ? (config.summonInterval ?? 4.6) : 0.35;
      return;
    }
    const preferredRange = config.preferredRange ?? 240;
    const distance = Math.sqrt(distanceSquared(enemy, world.player));
    let retreatBlocked = false;
    if (distance < preferredRange * 0.7) retreatBlocked = this.moveAwayFromPlayer(world, enemy, enemy.speed, dt);
    else if (distance > preferredRange * 1.25) this.moveTowardPlayer(world, enemy, enemy.speed, dt);
    enemy.phase = 'support';
    const summonLimit = Math.max(0, Math.floor(config.summonLimit ?? 2));
    if (enemy.summonCount < summonLimit && enemy.summonCooldown <= 0 && config.summonKind && world.enemies.activeCount < world.enemies.capacity) {
      const summonDefinition = ENEMIES.find((candidate) => candidate.id === config.summonKind) ?? ENEMIES[0];
      const offset = normalized({ x: enemy.x - world.player.x, y: enemy.y - world.player.y });
      const summonTarget = clampEnemyPosition({ x: enemy.x + offset.x * 26, y: enemy.y + offset.y * 26 }, summonDefinition.radius);
      enemy.telegraphTargetX = summonTarget.x;
      enemy.telegraphTargetY = summonTarget.y;
      enemy.phase = 'summon-windup';
      enemy.phaseTimer = config.summonWindupSeconds ?? 0.8;
      enemy.telegraphRemaining = enemy.phaseTimer;
      enemy.telegraphDuration = enemy.phaseTimer;
      world.events.push({
        type: 'enemy-attack-telegraphed',
        x: enemy.x,
        y: enemy.y,
        enemyId: enemy.id,
        enemyKind: enemy.kind,
        kind: 'support-summon',
        duration: enemy.phaseTimer,
      });
      return;
    }
    const boundaryConstrained = enemy.arenaBounded
      && isEnemyAtArenaBoundary(enemy, enemy.radius)
      && distance < preferredRange * 1.25;
    if (!retreatBlocked && !boundaryConstrained) this.fireAtPlayer(world, enemy, config);
  }

  private static updateElite(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    if (enemy.phase === 'approach' || enemy.phase === 'windup' || enemy.phase === 'dash' || enemy.phase === 'recover') {
      this.updateCharger(world, enemy, dt, config);
    }
    if ((enemy.phase === 'approach' || enemy.phase === 'recover') && isEnemyInsideArena(enemy, enemy.radius)) {
      this.fireAtPlayer(world, enemy, config);
    }
  }

  private static updateBoss(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    const thresholds = config.phaseThresholds ?? [0.5];
    const healthRatio = enemy.maxHp <= 0 ? 0 : enemy.hp / enemy.maxHp;
    if (enemy.phaseIndex < thresholds.length && healthRatio <= thresholds[enemy.phaseIndex]) {
      enemy.phaseIndex += 1;
      enemy.phase = resolveBossPhaseFromIndex(enemy.phaseIndex);
      enemy.attackCooldown = 0;
      enemy.telegraphRemaining = 0;
      enemy.telegraphDuration = 0;
      enemy.bossAttackPattern = 'none';
      enemy.bossAttackSequence = 0;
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
      const preferredRange = config.preferredRange ?? 300;
      const distance = Math.sqrt(distanceSquared(enemy, world.player));
      if (distance < preferredRange * 0.78) this.moveAwayFromPlayer(world, enemy, enemy.speed, dt);
      else if (distance > preferredRange * 1.15) this.moveTowardPlayer(world, enemy, enemy.speed, dt);
      enemy.phase = 'phase-one';
    } else {
      this.moveTowardPlayer(world, enemy, enemy.speed * 1.35, dt);
      enemy.phase = resolveBossPhaseFromIndex(enemy.phaseIndex);
    }
    this.updateBossAttack(world, enemy, dt, config);
  }

  private static updateBossAttack(world: CombatWorld, enemy: EnemyState, dt: number, config: EnemyDefinition): void {
    if (enemy.telegraphRemaining > 0) {
      enemy.telegraphRemaining = Math.max(0, enemy.telegraphRemaining - dt);
      if (enemy.telegraphRemaining > 0) return;
      if (enemy.bossAttackPattern === 'radial-burst') this.fireBossRadialBurst(world, enemy, config);
      else if (enemy.bossAttackPattern === 'aimed-shot') {
        this.fireBossAimedShot(world, enemy, config);
      }
      enemy.bossAttackPattern = 'none';
      enemy.telegraphDuration = 0;
      enemy.attackCooldown = (config.attackInterval ?? 1.55) * (enemy.phaseIndex > 0 ? 0.78 : 1);
      return;
    }
    if (enemy.attackCooldown > 0) return;
    const pattern = enemy.phaseIndex > 0 && enemy.bossAttackSequence % 2 === 0 ? 'radial-burst' : 'aimed-shot';
    const duration = pattern === 'radial-burst' ? (config.burstTelegraphSeconds ?? 0.82) : (config.aimedTelegraphSeconds ?? 0.58);
    enemy.bossAttackPattern = pattern;
    enemy.bossAttackSequence += 1;
    enemy.telegraphTargetX = world.player.x;
    enemy.telegraphTargetY = world.player.y;
    enemy.telegraphRemaining = duration;
    enemy.telegraphDuration = duration;
    world.events.push({ type: 'boss-attack-telegraphed', x: enemy.x, y: enemy.y, enemyId: enemy.id, pattern, duration });
  }

  private static fireBossAimedShot(world: CombatWorld, enemy: EnemyState, config: EnemyDefinition): void {
    if (!config.projectileSpeed || !config.projectileDamage) return;
    world.fireProjectile(
      enemy,
      { x: enemy.telegraphTargetX, y: enemy.telegraphTargetY },
      'ember-repeater',
      enemy.id,
      config.projectileSpeed,
      config.projectileDamage,
      config.projectileLife ?? 3.8,
      6,
      'enemy',
      'boss-aimed-shot',
      enemy.kind,
    );
  }

  private static fireBossRadialBurst(world: CombatWorld, enemy: EnemyState, config: EnemyDefinition): void {
    if (!config.projectileSpeed || !config.projectileDamage) return;
    const count = Math.max(4, Math.floor(config.burstProjectileCount ?? 10));
    const damage = config.projectileDamage * (config.burstDamageMultiplier ?? 0.72);
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * Math.PI * 2;
      world.fireProjectile(
        enemy,
        { x: enemy.x + Math.cos(angle) * 100, y: enemy.y + Math.sin(angle) * 100 },
        'ember-repeater',
        enemy.id,
        config.projectileSpeed * 0.86,
        damage,
        config.projectileLife ?? 3.8,
        5,
        'enemy',
        'boss-radial-burst',
        enemy.kind,
      );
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
      'enemy-projectile',
      enemy.kind,
    );
    if (shot) enemy.attackCooldown = config.attackInterval ?? 1.8;
  }

  private static moveTowardPlayer(world: CombatWorld, enemy: EnemyState, speed: number, dt: number): boolean {
    const direction = normalized({ x: world.player.x - enemy.x, y: world.player.y - enemy.y });
    return this.moveEnemyBy(enemy, direction.x * speed * dt, direction.y * speed * dt);
  }

  private static moveAwayFromPlayer(world: CombatWorld, enemy: EnemyState, speed: number, dt: number): boolean {
    const direction = normalized({ x: enemy.x - world.player.x, y: enemy.y - world.player.y });
    return this.moveEnemyBy(enemy, direction.x * speed * dt, direction.y * speed * dt);
  }

  private static moveEnemyBy(enemy: EnemyState, dx: number, dy: number): boolean {
    if (!enemy.arenaBounded) {
      enemy.x += dx;
      enemy.y += dy;
      return false;
    }
    const intendedX = enemy.x + dx;
    const intendedY = enemy.y + dy;
    const next = clampEnemyPosition({ x: intendedX, y: intendedY }, enemy.radius);
    enemy.x = next.x;
    enemy.y = next.y;
    return Math.abs(next.x - intendedX) > 0.000001 || Math.abs(next.y - intendedY) > 0.000001;
  }
}
