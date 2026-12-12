import type { CombatSnapshot, EnemySnapshot, ProjectileSnapshot } from '../contracts/snapshots';

export const PROJECTILE_WARNING_HORIZON_SECONDS = 1.6;
export const PROJECTILE_URGENT_SECONDS = 0.65;
export const PROJECTILE_WARNING_MARGIN = 10;

export type ImminentThreatKind =
  | 'boss-aimed-shot'
  | 'boss-radial-burst'
  | 'charger-windup'
  | 'charger-dash'
  | 'juggernaut-slam'
  | 'support-summon'
  | 'ranged-projectiles';

export interface ImminentThreatAssessment {
  kind: ImminentThreatKind;
  urgency: 'urgent' | 'active';
  enemyId: number | null;
  enemyKind: EnemySnapshot['kind'] | null;
  projectileId: number | null;
  remainingSeconds: number;
  distanceToPlayer: number;
  projectileCount: number;
}

export function assessImminentThreat(combat: CombatSnapshot): ImminentThreatAssessment | null {
  if (combat.boss && combat.boss.telegraphRemaining > 0) {
    if (combat.boss.attackPattern === 'aimed-shot' || combat.boss.attackPattern === 'radial-burst') {
      return {
        kind: combat.boss.attackPattern === 'aimed-shot' ? 'boss-aimed-shot' : 'boss-radial-burst',
        urgency: 'urgent',
        enemyId: combat.enemies.find((enemy) => enemy.kind === 'boss')?.id ?? null,
        enemyKind: 'boss',
        projectileId: null,
        remainingSeconds: combat.boss.telegraphRemaining,
        distanceToPlayer: 0,
        projectileCount: 0,
      };
    }
  }

  const chargers = combat.enemies.filter((enemy) => enemy.kind === 'charger' || enemy.kind === 'elite');
  const windup = chooseEnemy(
    chargers.filter((enemy) => enemy.phase === 'windup' && enemy.telegraphRemaining > 0),
    combat,
    (left, right) => left.telegraphRemaining - right.telegraphRemaining,
  );
  if (windup) return enemyThreat('charger-windup', windup, combat);

  const dash = chooseEnemy(
    chargers.filter((enemy) => enemy.phase === 'dash'),
    combat,
    () => 0,
  );
  if (dash) return enemyThreat('charger-dash', dash, combat);

  const slam = chooseEnemy(
    combat.enemies.filter((enemy) => enemy.kind === 'juggernaut' && enemy.phase === 'slam-windup' && enemy.telegraphRemaining > 0),
    combat,
    (left, right) => left.telegraphRemaining - right.telegraphRemaining,
  );
  if (slam) return enemyThreat('juggernaut-slam', slam, combat);

  const projectileThreats = combat.projectiles
    .filter((projectile) => projectile.faction === 'enemy')
    .map((projectile) => resolveProjectileApproach(projectile, combat))
    .filter((candidate): candidate is ProjectileApproach => candidate !== null)
    .sort((left, right) => left.remainingSeconds - right.remainingSeconds
      || left.distanceToPlayer - right.distanceToPlayer
      || left.projectileId - right.projectileId);
  const nearestProjectile = projectileThreats[0];
  const projectileAssessment: ImminentThreatAssessment | null = nearestProjectile
    ? {
      kind: 'ranged-projectiles',
      urgency: nearestProjectile.remainingSeconds <= PROJECTILE_URGENT_SECONDS ? 'urgent' : 'active',
      enemyId: null,
      enemyKind: null,
      projectileId: nearestProjectile.projectileId,
      remainingSeconds: nearestProjectile.remainingSeconds,
      distanceToPlayer: nearestProjectile.distanceToPlayer,
      projectileCount: projectileThreats.length,
    }
    : null;
  if (projectileAssessment?.urgency === 'urgent') return projectileAssessment;

  const support = chooseEnemy(
    combat.enemies.filter((enemy) => enemy.kind === 'support' && enemy.phase === 'summon-windup' && enemy.telegraphRemaining > 0),
    combat,
    (left, right) => left.telegraphRemaining - right.telegraphRemaining,
  );
  if (support) return enemyThreat('support-summon', support, combat);
  return projectileAssessment;
}

interface ProjectileApproach {
  projectileId: number;
  remainingSeconds: number;
  distanceToPlayer: number;
}

function resolveProjectileApproach(projectile: ProjectileSnapshot, combat: CombatSnapshot): ProjectileApproach | null {
  const relativeX = projectile.x - combat.player.x;
  const relativeY = projectile.y - combat.player.y;
  const speedSquared = projectile.vx * projectile.vx + projectile.vy * projectile.vy;
  if (speedSquared <= 0.0001) return null;
  const radialVelocity = relativeX * projectile.vx + relativeY * projectile.vy;
  if (radialVelocity >= 0) return null;

  const closestApproachSeconds = -radialVelocity / speedSquared;
  if (closestApproachSeconds < 0 || closestApproachSeconds > PROJECTILE_WARNING_HORIZON_SECONDS) return null;
  const closestX = relativeX + projectile.vx * closestApproachSeconds;
  const closestY = relativeY + projectile.vy * closestApproachSeconds;
  const collisionRadius = combat.player.radius + projectile.radius;
  const warningRadius = collisionRadius + PROJECTILE_WARNING_MARGIN;
  if (closestX * closestX + closestY * closestY > warningRadius * warningRadius) return null;

  const distanceSquared = relativeX * relativeX + relativeY * relativeY;
  const collisionTerm = distanceSquared - collisionRadius * collisionRadius;
  const discriminant = radialVelocity * radialVelocity - speedSquared * collisionTerm;
  const collisionSeconds = collisionTerm <= 0
    ? 0
    : discriminant >= 0
      ? (-radialVelocity - Math.sqrt(discriminant)) / speedSquared
      : closestApproachSeconds;
  const remainingSeconds = Math.max(0, Math.min(PROJECTILE_WARNING_HORIZON_SECONDS, collisionSeconds));
  return {
    projectileId: projectile.id,
    remainingSeconds,
    distanceToPlayer: Math.sqrt(distanceSquared),
  };
}

function chooseEnemy(
  candidates: readonly EnemySnapshot[],
  combat: CombatSnapshot,
  primaryCompare: (left: EnemySnapshot, right: EnemySnapshot) => number,
): EnemySnapshot | null {
  return [...candidates].sort((left, right) => {
    const primary = primaryCompare(left, right);
    if (Math.abs(primary) > 0.0001) return primary;
    const distance = distanceSquaredToPlayer(left, combat) - distanceSquaredToPlayer(right, combat);
    return Math.abs(distance) > 0.0001 ? distance : left.id - right.id;
  })[0] ?? null;
}

function enemyThreat(kind: 'charger-windup' | 'charger-dash' | 'juggernaut-slam' | 'support-summon', enemy: EnemySnapshot, combat: CombatSnapshot): ImminentThreatAssessment {
  return {
    kind,
    urgency: 'urgent',
    enemyId: enemy.id,
    enemyKind: enemy.kind,
    projectileId: null,
    remainingSeconds: enemy.telegraphRemaining,
    distanceToPlayer: Math.sqrt(distanceSquaredToPlayer(enemy, combat)),
    projectileCount: 0,
  };
}

function distanceSquaredToPlayer(enemy: EnemySnapshot, combat: CombatSnapshot): number {
  const dx = enemy.x - combat.player.x;
  const dy = enemy.y - combat.player.y;
  return dx * dx + dy * dy;
}
