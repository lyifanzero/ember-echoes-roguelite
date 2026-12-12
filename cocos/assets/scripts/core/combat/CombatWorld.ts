import {
  A0_CONTRACT,
  EMBER_REPEATER,
  ENEMIES,
  SENTRY_NODE,
  STAR_RING_BLADE,
  supportsPetRuleEquipment,
} from '../../content/content-registry';
import { FixedPool } from '../FixedPool';
import { clamp, distanceSquared, normalized, SeededRandom } from '../math';
import type { CombatSnapshot } from '../contracts/snapshots';
import type { DropId, DropKind, EnemyId, EquipmentId, PetId } from '../contracts/ids';
import type {
  CombatEvent,
  CombatOptions,
  CombatStats,
  EquipmentDefenseSource,
  EnemyKind,
  EnemyState,
  PlayerState,
  ProjectileState,
  TurretState,
  Vec2Value,
  ProjectileFaction,
  DropState,
  EquipmentProgression,
  CombatEquipmentInstance,
  DamageSourceTotal,
  PlayerDamageKind,
  PlayerDamageRecord,
  PlayerDamageSource,
  EnemySpawnEdge,
} from '../types';
import { resolveBossPhaseFromIndex } from './BossPhase';
import { resolveSpawnPressure } from './SpawnPressure';
import { ENEMY_ARRIVAL_REVEAL_SECONDS } from './EnemyArrivalReadability';
import { clampEnemyPosition, resolveEnemyArenaBounds, shouldEnemyRemainArenaBounded } from './EnemyArenaBounds';
import {
  equipmentInstancesOf,
  normalizeCombatEquipmentInstances,
  resolveEquipmentTuning,
  type CombatEquipmentRuntime,
} from './EquipmentSpecialization';

const DOG_SENTRY_OVERDRIVE_MULTIPLIER = 2.25;
const CAT_LOCK_RATE_PER_SECOND = 42;
const CAT_KILL_LOCK_GRACE_SECONDS = 1.25;
const PRIMARY_TARGET_FEEDBACK_SECONDS = 1.25;

export interface OrbitBladeState extends Vec2Value {
  equipmentInstanceId: number;
  specialization: 'a' | 'b' | null;
  overclocked: boolean;
  bladeRadius: number;
  damage: number;
  repeatHitInterval: number;
}

export class CombatWorld {
  public readonly player: PlayerState;
  public readonly stats: CombatStats;
  public readonly enemies: FixedPool<EnemyState>;
  public readonly projectiles: FixedPool<ProjectileState>;
  public readonly random: SeededRandom;
  public readonly autoSpawn: boolean;
  public readonly events: CombatEvent[] = [];
  public readonly durationSeconds: number;
  public readonly moveSpeed: number;
  public readonly precision: number;
  public readonly damageMultiplier: number;
  public readonly fireRateMultiplier: number;
  public readonly damageReduction: number;
  public readonly damageReductionWithoutEquipment: number;
  public readonly equipmentDamageMultipliers: Partial<Record<EquipmentId, number>>;
  public readonly healOnKill: number;
  public readonly lowHealthThreshold: number;
  public readonly lowHealthDamageMultiplier: number;
  public readonly equipment: Set<string>;
  public readonly equipmentProgression: Partial<Record<EquipmentId, EquipmentProgression>>;
  public readonly equipmentInstances: CombatEquipmentRuntime[];
  public readonly petId: PetId | null;
  private lockedTargetId = 0;
  private catLockGrace = 0;
  private readonly catFeedbackEquipment = new Set<EquipmentId>();
  private petRuleReadyLatched = false;
  private petRuleTriggers = 0;
  private primaryTargetId = 0;
  private primaryTargetEquipmentId: EquipmentId | null = null;
  private primaryTargetRemaining = 0;
  public readonly enemyHealthMultiplier: number;
  public readonly enemySpeedMultiplier: number;
  public readonly spawnRateMultiplier: number;
  public readonly experienceMultiplier: number;
  public readonly healingChanceMultiplier: number;
  public readonly enemyKinds: readonly EnemyId[];
  public readonly eliteEverySeconds: number;
  public readonly boss: boolean;
  public readonly turrets: TurretState[] = [];
  public readonly drops: DropState[] = [];
  public nextEntityId = 1;
  public shootCooldown = 0;
  public twinCooldown = 0;
  public pulseCooldown = 0.5;
  public deployCooldown = 0.8;
  public railgunCooldown = 0;
  public shotgunCooldown = 0;
  public sprayerCooldown = 0;
  public arcCooldown = 0;
  public spawnCooldown = 0;
  public orbitAngle = 0;
  public eliteSpawned = false;
  private peakEnemyCount = 0;
  private peakProjectileCount = 0;
  private readonly damageSourceTotals: DamageSourceTotal[] = [];
  private readonly equipmentDefenseSources: readonly EquipmentDefenseSource[];
  private lastDamage: PlayerDamageRecord | null = null;

  public constructor(options: CombatOptions = {}) {
    this.autoSpawn = options.autoSpawn ?? true;
    this.random = new SeededRandom(options.seed);
    this.durationSeconds = options.durationSeconds ?? A0_CONTRACT.durationSeconds;
    this.equipmentInstances = normalizeCombatEquipmentInstances(options);
    const unresolvedShieldInstances = options.equipmentInstances && !options.equipmentStatsResolved
      ? this.equipmentInstances.filter((instance) => instance.equipmentId === 'crystal-shield')
      : [];
    const shieldTuning = unresolvedShieldInstances.map(resolveEquipmentTuning);
    this.equipmentDefenseSources = (options.equipmentDefenseSources ?? unresolvedShieldInstances.map((instance, index) => ({
      equipmentInstanceId: instance.instanceId,
      equipmentId: instance.equipmentId,
      damageReduction: shieldTuning[index].shieldDamageReduction,
    })))
      .filter((source) => source.damageReduction > 0)
      .map((source) => ({ ...source }));
    this.moveSpeed = (options.moveSpeed ?? 210) * shieldTuning.reduce((value, tuning) => value * tuning.moveSpeedMultiplier, 1);
    this.precision = options.precision ?? 0.78;
    this.damageMultiplier = options.damageMultiplier ?? 1;
    this.fireRateMultiplier = options.fireRateMultiplier ?? 1;
    this.damageReduction = clamp(
      (options.damageReduction ?? 0) + shieldTuning.reduce((value, tuning) => value + tuning.shieldDamageReduction, 0),
      0,
      0.55,
    );
    this.damageReductionWithoutEquipment = clamp(
      options.damageReductionWithoutEquipment ?? options.damageReduction ?? 0,
      0,
      0.55,
    );
    this.equipmentDamageMultipliers = { ...(options.equipmentDamageMultipliers ?? {}) };
    this.healOnKill = Math.max(0, options.healOnKill ?? 0);
    this.lowHealthThreshold = clamp(options.lowHealthThreshold ?? 0, 0, 1);
    this.lowHealthDamageMultiplier = Math.max(1, options.lowHealthDamageMultiplier ?? 1);
    this.equipment = new Set(this.equipmentInstances.map((instance) => instance.equipmentId));
    this.equipmentProgression = options.equipmentProgression ?? Object.fromEntries(
      this.equipmentInstances.map((instance) => [instance.equipmentId, {
        level: instance.level,
        specialization: instance.specialization,
        overclocked: instance.overclocked,
      }]),
    );
    this.petId = options.petId ?? null;
    this.enemyHealthMultiplier = options.enemyHealthMultiplier ?? 1;
    this.enemySpeedMultiplier = options.enemySpeedMultiplier ?? 1;
    this.spawnRateMultiplier = options.spawnRateMultiplier ?? 1;
    this.experienceMultiplier = options.experienceMultiplier ?? 1;
    this.healingChanceMultiplier = options.healingChanceMultiplier ?? 1;
    this.enemyKinds = options.enemyKinds?.length ? [...options.enemyKinds] : ['scavenger', 'charger'];
    this.eliteEverySeconds = options.eliteEverySeconds ?? Number.POSITIVE_INFINITY;
    this.boss = options.boss ?? false;
    this.enemies = new FixedPool(options.enemyCapacity ?? A0_CONTRACT.enemyCapacity, () => this.makeEnemy());
    this.projectiles = new FixedPool(options.projectileCapacity ?? A0_CONTRACT.projectileCapacity, () => this.makeProjectile());
    this.player = {
      x: 0,
      y: 0,
      radius: 18,
      hp: (options.maxHp ?? 100) * shieldTuning.reduce((value, tuning) => value * tuning.maxHpMultiplier, 1),
      maxHp: (options.maxHp ?? 100) * shieldTuning.reduce((value, tuning) => value * tuning.maxHpMultiplier, 1),
      invulnerability: 0,
      petRuleMeter: 0,
      repairEnergy: 0,
    };
    this.stats = {
      elapsed: 0,
      kills: 0,
      shotsFired: 0,
      hits: 0,
      damageDealt: 0,
      damageTaken: 0,
      equipmentContributions: this.equipmentInstances.map((instance) => ({
        equipmentInstanceId: instance.instanceId,
        equipmentId: instance.equipmentId,
        damage: 0,
        hits: 0,
        kills: 0,
        preventedDamage: 0,
        mitigatedHits: 0,
      })),
    };
    this.recordPerformance();
  }

  public recordPerformance(): void {
    this.peakEnemyCount = Math.max(this.peakEnemyCount, this.enemies.activeCount);
    this.peakProjectileCount = Math.max(this.peakProjectileCount, this.projectiles.activeCount);
  }

  public spawnEnemy(kind: EnemyKind, x: number, y: number, arenaBounded = true): EnemyState | null {
    const config = ENEMIES.find((enemy) => enemy.id === kind) ?? ENEMIES[0];
    const spawnPosition = arenaBounded ? clampEnemyPosition({ x, y }, config.radius) : { x, y };
    const enemy = this.enemies.acquire((item) => {
      item.arenaBounded = arenaBounded;
      item.id = this.nextEntityId++;
      item.kind = kind;
      item.phase = 'approach';
      item.x = spawnPosition.x;
      item.y = spawnPosition.y;
      item.radius = config.radius;
      item.hp = config.maxHp * this.enemyHealthMultiplier;
      item.maxHp = config.maxHp * this.enemyHealthMultiplier;
      item.spawnEdge = 'none';
      item.spawnRevealRemaining = 0;
      item.speed = config.speed * this.enemySpeedMultiplier;
      item.contactDamage = config.contactDamage;
      item.contactCooldown = 0;
      item.phaseTimer = 0;
      item.vx = 0;
      item.vy = 0;
      item.orbitHitCooldown = 0;
      item.orbitHitCooldowns = {};
      item.attackCooldown = config.attackInterval ?? 0;
      item.summonCooldown = config.summonInterval ?? 0;
      item.summonCount = 0;
      item.phaseIndex = 0;
      item.telegraphRemaining = 0;
      item.telegraphDuration = 0;
      item.bossAttackPattern = 'none';
      item.bossAttackSequence = 0;
      item.telegraphTargetX = 0;
      item.telegraphTargetY = 0;
      item.telegraphRadius = 0;
    });
    this.recordPerformance();
    return enemy;
  }

  public spawnAtEdge(kind: EnemyKind): EnemyState | null {
    const config = ENEMIES.find((enemy) => enemy.id === kind) ?? ENEMIES[0];
    const bounds = resolveEnemyArenaBounds(config.radius);
    const side = Math.floor(this.random.next() * 4);
    const alongX = this.random.range(bounds.minX, bounds.maxX);
    const alongY = this.random.range(bounds.minY, bounds.maxY);
    const edge: EnemySpawnEdge = side === 0 ? 'top' : side === 1 ? 'right' : side === 2 ? 'bottom' : 'left';
    const enemy = edge === 'top'
      ? this.spawnEnemy(kind, alongX, bounds.maxY, shouldEnemyRemainArenaBounded(kind))
      : edge === 'right'
        ? this.spawnEnemy(kind, bounds.maxX, alongY, shouldEnemyRemainArenaBounded(kind))
        : edge === 'bottom'
          ? this.spawnEnemy(kind, alongX, bounds.minY, shouldEnemyRemainArenaBounded(kind))
          : this.spawnEnemy(kind, bounds.minX, alongY, shouldEnemyRemainArenaBounded(kind));
    if (enemy) {
      enemy.spawnEdge = edge;
      enemy.spawnRevealRemaining = ENEMY_ARRIVAL_REVEAL_SECONDS;
    }
    return enemy;
  }

  public findNearestEnemy(range: number): EnemyState | null {
    const nearest = this.findNearestEnemyFrom(this.player, range);
    if (this.petId !== 'cat-scout') return nearest;
    const locked = this.enemies.findActive((enemy) => enemy.id === this.lockedTargetId);
    if (locked && distanceSquared(locked, this.player) <= range * range) {
      return locked;
    }
    const targetWasLost = this.lockedTargetId !== 0;
    this.lockedTargetId = nearest?.id ?? 0;
    if (targetWasLost) {
      this.player.petRuleMeter = 0;
      this.catLockGrace = 0;
      this.catFeedbackEquipment.clear();
    } else if (nearest) {
      if (this.catLockGrace <= 0) this.player.petRuleMeter = 0;
      this.catLockGrace = 0;
    } else if (this.catLockGrace <= 0) {
      this.player.petRuleMeter = 0;
      this.catFeedbackEquipment.clear();
    }
    return nearest;
  }

  public findNearestEnemyFrom(origin: Vec2Value, range: number): EnemyState | null {
    const maximumDistance = range * range;
    let nearest: EnemyState | null = null;
    let nearestDistance = maximumDistance;
    this.enemies.forEachActive((enemy) => {
      const distance = distanceSquared(origin, enemy);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = enemy;
      }
    });
    return nearest;
  }

  public findNearestEnemyFromExcept(origin: Vec2Value, range: number, excluded: ReadonlySet<number>): EnemyState | null {
    const maximumDistance = range * range;
    let nearest: EnemyState | null = null;
    let nearestDistance = maximumDistance;
    this.enemies.forEachActive((enemy) => {
      if (excluded.has(enemy.id)) return;
      const distance = distanceSquared(origin, enemy);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = enemy;
      }
    });
    return nearest;
  }

  public registerPlayerPrimaryTarget(enemyId: number, equipmentId: EquipmentId): void {
    if (!this.enemies.findActive((enemy) => enemy.id === enemyId)) return;
    this.primaryTargetId = enemyId;
    this.primaryTargetEquipmentId = equipmentId;
    this.primaryTargetRemaining = PRIMARY_TARGET_FEEDBACK_SECONDS;
  }

  public updatePrimaryTarget(dt: number): void {
    if (this.primaryTargetId === 0) return;
    this.primaryTargetRemaining = Math.max(0, this.primaryTargetRemaining - Math.max(0, dt));
    const targetStillExists = this.enemies.findActive((enemy) => enemy.id === this.primaryTargetId) !== null;
    if (this.primaryTargetRemaining <= 0 || !targetStillExists) this.clearPrimaryTarget();
  }

  public updateEnemyArrivalReadability(dt: number): void {
    const elapsed = Math.max(0, dt);
    this.enemies.forEachActive((enemy) => {
      enemy.spawnRevealRemaining = Math.max(0, enemy.spawnRevealRemaining - elapsed);
    });
  }

  public fireProjectile(
    origin: Vec2Value,
    target: Vec2Value,
    weaponId: EquipmentId,
    sourceId: number,
    speed: number,
    damage: number,
    lifetime: number,
    radius: number,
    faction: ProjectileFaction = 'player',
    playerDamageKind: PlayerDamageKind | null = null,
    sourceEnemyKind: EnemyKind | null = null,
  ): ProjectileState | null {
    const direction = normalized({ x: target.x - origin.x, y: target.y - origin.y });
    const projectile = this.projectiles.acquire((item) => {
      item.id = this.nextEntityId++;
      item.weaponId = weaponId;
      item.sourceId = sourceId;
      item.equipmentInstanceId = 0;
      item.faction = faction;
      item.playerDamageKind = playerDamageKind;
      item.sourceEnemyKind = sourceEnemyKind;
      item.pierceRemaining = 0;
      item.hitEnemyIds.length = 0;
      item.x = origin.x;
      item.y = origin.y;
      item.radius = radius;
      item.vx = direction.x * speed;
      item.vy = direction.y * speed;
      item.damage = damage;
      item.splashRadius = 0;
      item.splashDamageMultiplier = 0;
      item.remainingLife = lifetime;
    });
    if (projectile) {
      this.stats.shotsFired++;
      this.events.push({ type: 'shot', x: projectile.x, y: projectile.y, weaponId, sourceId, faction });
    }
    this.recordPerformance();
    return projectile;
  }

  public damageEnemy(enemy: EnemyState, damage: number, weaponId: EquipmentId, sourceId: number, equipmentInstanceId = 0): void {
    const appliedDamage = Math.min(Math.max(0, enemy.hp), Math.max(0, damage));
    if (appliedDamage <= 0) return;
    enemy.hp = Math.max(0, enemy.hp - appliedDamage);
    this.stats.damageDealt += appliedDamage;
    const contribution = this.resolveEquipmentContribution(weaponId, equipmentInstanceId);
    contribution.damage += appliedDamage;
    contribution.hits += 1;
    const lethal = enemy.hp <= 0;
    this.events.push({ type: 'hit', x: enemy.x, y: enemy.y, damage: appliedDamage, lethal, enemyId: enemy.id, enemyKind: enemy.kind, weaponId, sourceId });
    if (enemy.hp > 0) {
      return;
    }
    contribution.kills += 1;
    if (enemy.id === this.primaryTargetId) this.clearPrimaryTarget();
    if (enemy.id === this.lockedTargetId) {
      this.lockedTargetId = 0;
      this.player.petRuleMeter = Math.min(45, this.player.petRuleMeter);
      this.catLockGrace = CAT_KILL_LOCK_GRACE_SECONDS;
      this.catFeedbackEquipment.clear();
      this.updatePetRuleReadyState();
    }
    this.stats.kills++;
    this.events.push({ type: 'enemy-killed', x: enemy.x, y: enemy.y, enemyId: enemy.id, enemyKind: enemy.kind, weaponId, sourceId });
    const repaired = this.healPlayer(this.healOnKill);
    if (repaired > 0) {
      this.events.push({ type: 'skill-triggered', skillId: 'salvage-repair-loop', effect: 'kill-repair', amount: repaired, x: this.player.x, y: this.player.y });
    }
    if (enemy.kind === 'elite') {
      this.events.push({ type: 'elite-killed', x: enemy.x, y: enemy.y, enemyId: enemy.id, enemyKind: enemy.kind, sourceId, chestId: `elite-chest-${enemy.id}` });
      this.spawnDrop('equipment-chest', enemy.x, enemy.y, 0);
      this.spawnDrop('sealed-cargo', enemy.x + 18, enemy.y + 18, 0);
    } else {
      const baseExperience = enemy.kind === 'juggernaut' ? 8 : enemy.kind === 'ranger' || enemy.kind === 'support' ? 6 : 5;
      const experience = Math.max(1, Math.round(baseExperience * this.experienceMultiplier));
      this.spawnDrop('experience', enemy.x, enemy.y, experience);
      const missingHealth = 1 - this.player.hp / Math.max(1, this.player.maxHp);
      const deterministicRoll = ((enemy.id * 1103515245 + 12345) >>> 0) / 0x100000000;
      if (deterministicRoll < Math.min(0.65, (0.08 + missingHealth * 0.14) * this.healingChanceMultiplier)) {
        this.spawnDrop('healing', enemy.x, enemy.y, 18);
      }
    }
    this.enemies.release(enemy);
  }

  public spawnDrop(kind: DropKind, x: number, y: number, amount: number): DropState | null {
    if (this.drops.length >= 64) return null;
    const drop = {
      id: `drop-${this.nextEntityId++}` as DropId,
      kind,
      amount,
      x,
      y,
      remainingLife: 90,
    } satisfies DropState;
    this.drops.push(drop);
    return drop;
  }

  public collectDrop(dropId: DropId): DropState | null {
    const index = this.drops.findIndex((drop) => drop.id === dropId);
    if (index < 0) return null;
    const drop = this.drops[index];
    if (distanceSquared(drop, this.player) > 112 * 112) return null;
    if (drop.kind === 'healing' && this.player.hp >= this.player.maxHp) return null;
    this.drops.splice(index, 1);
    return { ...drop };
  }

  public updateDrops(dt: number): void {
    for (let index = this.drops.length - 1; index >= 0; index--) {
      this.drops[index].remainingLife -= dt;
      if (this.drops[index].remainingLife <= 0) this.drops.splice(index, 1);
    }
  }

  public healPlayer(amount: number): number {
    const healed = Math.max(0, Math.min(amount, this.player.maxHp - this.player.hp));
    this.player.hp += healed;
    return healed;
  }

  public updatePetMovement(distanceMoved: number, dt: number): void {
    if (this.petId === 'cat-scout') {
      const locked = this.enemies.findActive((enemy) => enemy.id === this.lockedTargetId);
      if (locked) {
        this.player.petRuleMeter = Math.min(100, this.player.petRuleMeter + dt * CAT_LOCK_RATE_PER_SECOND);
      } else if (this.catLockGrace > 0) {
        this.catLockGrace = Math.max(0, this.catLockGrace - dt);
        if (this.catLockGrace === 0) {
          this.player.petRuleMeter = 0;
          this.catFeedbackEquipment.clear();
        }
      }
      this.updatePetRuleReadyState();
      return;
    }
    if (this.petId !== 'rabbit-scavenger') return;
    if (this.player.petRuleMeter >= 100) return;
    const moving = distanceMoved > 0.01;
    this.player.petRuleMeter = moving
      ? Math.min(100, this.player.petRuleMeter + dt * 32)
      : Math.max(0, this.player.petRuleMeter - dt * 18);
    this.updatePetRuleReadyState();
  }

  public registerEquipmentImpact(equipmentId: EquipmentId): void {
    if (this.petId !== 'dog-warden' || equipmentId !== SENTRY_NODE.id) return;
    this.player.repairEnergy = Math.min(100, this.player.repairEnergy + 25);
    this.updatePetRuleReadyState();
  }

  public dogEquipmentDamageMultiplier(equipmentId: EquipmentId): number {
    if (this.petId !== 'dog-warden' || equipmentId !== SENTRY_NODE.id || this.player.repairEnergy < 100) return 1;
    this.player.repairEnergy = 0;
    this.updatePetRuleReadyState();
    this.emitPetRuleTrigger('repair-overdrive', equipmentId);
    return DOG_SENTRY_OVERDRIVE_MULTIPLIER;
  }

  public consumeRabbitRepeat(equipmentId: EquipmentId): boolean {
    if (this.petId !== 'rabbit-scavenger' || this.player.petRuleMeter < 100) return false;
    if (!supportsPetRuleEquipment(this.petId, equipmentId)) return false;
    this.player.petRuleMeter = 0;
    this.updatePetRuleReadyState();
    this.emitPetRuleTrigger('rhythm-repeat', equipmentId);
    return true;
  }

  public registerCatAttack(equipmentId: EquipmentId): void {
    if (this.petId !== 'cat-scout' || this.player.petRuleMeter < 100) return;
    if (!supportsPetRuleEquipment(this.petId, equipmentId)) return;
    if (this.catFeedbackEquipment.has(equipmentId)) return;
    this.catFeedbackEquipment.add(equipmentId);
    this.emitPetRuleTrigger('hunter-lock', equipmentId);
  }

  public damagePlayer(damage: number, source: PlayerDamageSource = {
    kind: 'environment',
    enemyId: null,
    enemyKind: null,
    x: this.player.x,
    y: this.player.y,
  }): void {
    if (this.player.invulnerability > 0) {
      return;
    }
    const incomingDamage = Math.max(0, damage);
    if (incomingDamage <= 0) return;
    const criticalWasActive = this.lowHealthThreshold > 0
      && this.player.hp / Math.max(1, this.player.maxHp) <= this.lowHealthThreshold;
    const shieldOverdrive = this.petId === 'dog-warden'
      && this.equipment.has('crystal-shield')
      && this.player.repairEnergy >= 100;
    if (shieldOverdrive) {
      this.player.repairEnergy = 0;
      this.emitPetRuleTrigger('repair-overdrive', 'crystal-shield');
    }
    const hpBeforeDamage = this.player.hp;
    const appliedDamage = incomingDamage * (1 - this.damageReduction) * (shieldOverdrive ? 0.35 : 1);
    const effectiveDamage = Math.min(hpBeforeDamage, appliedDamage);
    const effectiveDamageWithoutEquipment = Math.min(
      hpBeforeDamage,
      incomingDamage * (1 - this.damageReductionWithoutEquipment),
    );
    this.recordEquipmentPrevention(Math.max(0, effectiveDamageWithoutEquipment - effectiveDamage));
    this.player.hp = Math.max(0, this.player.hp - appliedDamage);
    if (this.petId === 'rabbit-scavenger') this.player.petRuleMeter = 0;
    this.player.invulnerability = 0.55;
    this.stats.damageTaken += appliedDamage;
    const existingTotal = this.damageSourceTotals.find((item) => item.kind === source.kind && item.enemyKind === source.enemyKind);
    if (existingTotal) {
      existingTotal.damage += appliedDamage;
      existingTotal.hits += 1;
    } else {
      this.damageSourceTotals.push({ kind: source.kind, enemyKind: source.enemyKind, damage: appliedDamage, hits: 1 });
    }
    this.lastDamage = { ...source, amount: appliedDamage, atElapsed: this.stats.elapsed };
    this.events.push({ type: 'player-hit', damage: appliedDamage, source: { ...source } });
    const criticalIsActive = this.lowHealthThreshold > 0
      && this.player.hp / Math.max(1, this.player.maxHp) <= this.lowHealthThreshold;
    if (!criticalWasActive && criticalIsActive) {
      this.events.push({
        type: 'skill-triggered',
        skillId: 'critical-capacitor',
        effect: 'critical-enter',
        amount: this.lowHealthDamageMultiplier,
        x: this.player.x,
        y: this.player.y,
      });
    }
    if (this.petId === 'dog-warden' && this.equipment.has('crystal-shield') && appliedDamage < incomingDamage) {
      this.player.repairEnergy = Math.min(100, this.player.repairEnergy + 25);
    }
    this.updatePetRuleReadyState();
  }

  public getEquipmentInstances(id: EquipmentId): CombatEquipmentRuntime[] {
    return equipmentInstancesOf(this.equipmentInstances, id);
  }

  public getEquipmentInstance(instanceId: number): CombatEquipmentRuntime | null {
    return this.equipmentInstances.find((instance) => instance.instanceId === instanceId) ?? null;
  }

  public sampleRepeaterDamage(instance: CombatEquipmentInstance | EquipmentId = EMBER_REPEATER.id): number {
    const precisionFloor = EMBER_REPEATER.damageMin
      + (EMBER_REPEATER.damageMax - EMBER_REPEATER.damageMin) * this.precision;
    return this.random.range(precisionFloor, EMBER_REPEATER.damageMax) * this.damageMultiplier * this.weaponDamageMultiplier(instance);
  }

  public weaponDamageMultiplier(source: EquipmentId | CombatEquipmentInstance): number {
    const instance = typeof source === 'string'
      ? this.getEquipmentInstances(source)[0] ?? { instanceId: 0, equipmentId: source, ...(this.equipmentProgression[source] ?? { level: 1, specialization: null, overclocked: false }) }
      : source;
    const id = instance.equipmentId;
    const equipmentBonus = resolveEquipmentTuning(instance).damageMultiplier;
    const catWeapon = supportsPetRuleEquipment('cat-scout', id);
    const catLockBonus = this.petId === 'cat-scout' && catWeapon && this.player.petRuleMeter >= 100 ? 1.25 : 1;
    const skillEquipmentBonus = this.equipmentDamageMultipliers[id] ?? 1;
    const lowHealthBonus = this.lowHealthThreshold > 0 && this.player.hp / Math.max(1, this.player.maxHp) <= this.lowHealthThreshold
      ? this.lowHealthDamageMultiplier
      : 1;
    return equipmentBonus * catLockBonus * skillEquipmentBonus * lowHealthBonus;
  }

  public weaponFireRateMultiplier(source: EquipmentId | CombatEquipmentInstance): number {
    const instance = typeof source === 'string'
      ? this.getEquipmentInstances(source)[0] ?? { instanceId: 0, equipmentId: source, ...(this.equipmentProgression[source] ?? { level: 1, specialization: null, overclocked: false }) }
      : source;
    return resolveEquipmentTuning(instance).fireRateMultiplier;
  }

  public getOrbitBlades(): OrbitBladeState[] {
    const blades: OrbitBladeState[] = [];
    for (const instance of this.getEquipmentInstances(STAR_RING_BLADE.id)) {
      const tuning = resolveEquipmentTuning(instance);
      const bladeCount = STAR_RING_BLADE.bladeCount + tuning.projectileCountBonus;
      for (let index = 0; index < bladeCount; index++) {
        const angle = instance.orbitAngle + (Math.PI * 2 * index) / bladeCount;
        blades.push({
          x: this.player.x + Math.cos(angle) * STAR_RING_BLADE.radius * tuning.orbitRadiusMultiplier,
          y: this.player.y + Math.sin(angle) * STAR_RING_BLADE.radius * tuning.orbitRadiusMultiplier,
          equipmentInstanceId: instance.instanceId,
          specialization: instance.specialization,
          overclocked: instance.overclocked,
          bladeRadius: STAR_RING_BLADE.bladeRadius,
          damage: STAR_RING_BLADE.damage * this.damageMultiplier * this.weaponDamageMultiplier(instance),
          repeatHitInterval: STAR_RING_BLADE.repeatHitInterval * tuning.orbitRepeatIntervalMultiplier,
        });
      }
    }
    return blades;
  }

  public snapshot(): CombatSnapshot {
    const enemies: Array<CombatSnapshot['enemies'][number]> = [];
    const projectiles: Array<CombatSnapshot['projectiles'][number]> = [];
    const drops: Array<CombatSnapshot['drops'][number]> = this.drops.map((drop) => ({
      id: drop.id,
      kind: drop.kind,
      x: drop.x,
      y: drop.y,
      remainingLife: drop.remainingLife,
    }));
    this.enemies.forEachActive((enemy) => {
      enemies.push({
        id: enemy.id,
        kind: enemy.kind,
        phase: enemy.phase,
        x: enemy.x,
        y: enemy.y,
        radius: enemy.radius,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        spawnEdge: enemy.spawnEdge,
        spawnRevealRemaining: enemy.spawnRevealRemaining,
        telegraphRemaining: enemy.telegraphRemaining,
        telegraphDuration: enemy.telegraphDuration,
        bossAttackPattern: enemy.bossAttackPattern,
        telegraphTargetX: enemy.telegraphTargetX,
        telegraphTargetY: enemy.telegraphTargetY,
        telegraphRadius: enemy.telegraphRadius,
      });
    });
      this.projectiles.forEachActive((projectile) => {
      projectiles.push({
        id: projectile.id,
        weaponId: projectile.weaponId,
        sourceId: projectile.sourceId,
        equipmentInstanceId: projectile.equipmentInstanceId,
        faction: projectile.faction,
        playerDamageKind: projectile.playerDamageKind,
        sourceEnemyKind: projectile.sourceEnemyKind,
        x: projectile.x,
        y: projectile.y,
        radius: projectile.radius,
        damage: projectile.damage,
        splashRadius: projectile.splashRadius,
        vx: projectile.vx,
        vy: projectile.vy,
      });
    });
    const boss = this.boss
      ? (() => {
        const bossEnemy = this.enemies.findActive((enemy) => enemy.kind === 'boss');
        return {
          phase: bossEnemy ? resolveBossPhaseFromIndex(bossEnemy.phaseIndex) : 'defeated',
          telegraphRemaining: bossEnemy?.telegraphRemaining ?? 0,
          attackPattern: bossEnemy?.bossAttackPattern ?? 'none',
          targetX: bossEnemy?.telegraphTargetX ?? 0,
          targetY: bossEnemy?.telegraphTargetY ?? 0,
        } as const;
      })()
      : null;
    const elitePresent = this.enemies.findActive((enemy) => enemy.kind === 'elite') !== null;
    const elitePlanned = !this.boss && this.enemyKinds.includes('elite') && Number.isFinite(this.eliteEverySeconds);
    const hunterTarget = this.petId === 'cat-scout'
      ? this.enemies.findActive((enemy) => enemy.id === this.lockedTargetId)
      : null;
    const recentTarget = this.enemies.findActive((enemy) => enemy.id === this.primaryTargetId);
    const primaryTarget = hunterTarget
      ? {
        enemyId: hunterTarget.id,
        mode: 'hunter-lock' as const,
        equipmentId: recentTarget?.id === hunterTarget.id ? this.primaryTargetEquipmentId : null,
        focusProgress: clamp(this.player.petRuleMeter / 100, 0, 1),
      }
      : recentTarget && this.primaryTargetRemaining > 0
        ? {
          enemyId: recentTarget.id,
          mode: 'weapon-target' as const,
          equipmentId: this.primaryTargetEquipmentId,
          focusProgress: null,
        }
        : null;
    return {
      player: {
        ...this.player,
        petRuleReady: this.hasPetRuleOutlet() && (this.petId === 'dog-warden' ? this.player.repairEnergy >= 100 : this.player.petRuleMeter >= 100),
        petRuleTriggers: this.petRuleTriggers,
      },
      enemies,
      projectiles,
      turrets: this.turrets.map((turret) => {
        const owner = this.getEquipmentInstance(turret.equipmentInstanceId);
        return {
          ...turret,
          specialization: owner?.specialization ?? null,
          overclocked: owner?.overclocked ?? false,
        };
      }),
      orbitBlades: this.getOrbitBlades().map(({ x, y, equipmentInstanceId, specialization, overclocked }) => ({
        x,
        y,
        equipmentInstanceId,
        specialization,
        overclocked,
      })),
      stats: {
        ...this.stats,
        equipmentContributions: (this.stats.equipmentContributions ?? []).map((contribution) => ({ ...contribution })),
      },
      durationSeconds: this.durationSeconds,
      enemyCount: this.enemies.activeCount,
      projectileCount: this.projectiles.activeCount,
      primaryTarget,
      spawnPressure: resolveSpawnPressure({
        autoSpawn: this.autoSpawn,
        boss: this.boss,
        elapsedSeconds: this.stats.elapsed,
        durationSeconds: this.durationSeconds,
        spawnRateMultiplier: this.spawnRateMultiplier,
        spawnCooldown: this.spawnCooldown,
      }),
      equipment: this.equipmentInstances.map((instance) => instance.equipmentId),
      performance: {
        peakEnemyCount: this.peakEnemyCount,
        peakProjectileCount: this.peakProjectileCount,
        enemyPoolRejections: this.enemies.rejectedAcquires,
        projectilePoolRejections: this.projectiles.rejectedAcquires,
      },
      damageSources: this.damageSourceTotals
        .map((source) => ({ ...source }))
        .sort((left, right) => right.damage - left.damage || right.hits - left.hits),
      lastDamage: this.lastDamage ? { ...this.lastDamage } : null,
      drops,
      boss,
      elitePresent,
      eliteEncounter: {
        state: !elitePlanned
          ? 'not-planned'
          : !this.eliteSpawned
            ? 'scheduled'
            : elitePresent
              ? 'active'
              : 'resolved',
        arrivalSeconds: elitePlanned ? this.eliteEverySeconds : null,
      },
    };
  }

  private clearPrimaryTarget(): void {
    this.primaryTargetId = 0;
    this.primaryTargetEquipmentId = null;
    this.primaryTargetRemaining = 0;
  }

  private emitPetRuleTrigger(effect: 'hunter-lock' | 'repair-overdrive' | 'rhythm-repeat', equipmentId: EquipmentId): void {
    if (!this.petId) return;
    this.petRuleTriggers += 1;
    this.events.push({ type: 'pet-rule-triggered', petId: this.petId, effect, equipmentId });
  }

  private hasPetRuleOutlet(): boolean {
    const petId = this.petId;
    return petId !== null && this.equipmentInstances.some((instance) => supportsPetRuleEquipment(petId, instance.equipmentId));
  }

  private updatePetRuleReadyState(): void {
    if (!this.petId || !this.hasPetRuleOutlet()) {
      this.petRuleReadyLatched = false;
      return;
    }
    const ready = this.petId === 'dog-warden' ? this.player.repairEnergy >= 100 : this.player.petRuleMeter >= 100;
    if (ready && !this.petRuleReadyLatched) this.events.push({ type: 'pet-rule-ready', petId: this.petId });
    this.petRuleReadyLatched = ready;
  }

  private resolveEquipmentContribution(equipmentId: EquipmentId, requestedInstanceId: number): NonNullable<CombatStats['equipmentContributions']>[number] {
    const contributions = this.stats.equipmentContributions ?? (this.stats.equipmentContributions = []);
    const resolvedInstanceId = requestedInstanceId > 0
      ? requestedInstanceId
      : this.getEquipmentInstances(equipmentId)[0]?.instanceId ?? 0;
    let contribution = contributions.find((item) => item.equipmentInstanceId === resolvedInstanceId && item.equipmentId === equipmentId);
    if (!contribution) {
      contribution = {
        equipmentInstanceId: resolvedInstanceId,
        equipmentId,
        damage: 0,
        hits: 0,
        kills: 0,
        preventedDamage: 0,
        mitigatedHits: 0,
      };
      contributions.push(contribution);
    }
    return contribution;
  }

  private recordEquipmentPrevention(preventedDamage: number): void {
    if (preventedDamage <= 0 || this.equipmentDefenseSources.length === 0) return;
    const totalWeight = this.equipmentDefenseSources.reduce((sum, source) => sum + source.damageReduction, 0);
    for (const source of this.equipmentDefenseSources) {
      const contribution = this.resolveEquipmentContribution(source.equipmentId, source.equipmentInstanceId);
      const share = totalWeight > 0 ? source.damageReduction / totalWeight : 1 / this.equipmentDefenseSources.length;
      contribution.preventedDamage += preventedDamage * share;
      contribution.mitigatedHits += 1;
    }
  }

  private makeEnemy(): EnemyState {
    return {
      active: false,
      arenaBounded: true,
      id: 0,
      kind: 'scavenger',
      phase: 'approach',
      x: 0,
      y: 0,
      radius: 0,
      hp: 0,
      maxHp: 0,
      spawnEdge: 'none',
      spawnRevealRemaining: 0,
      speed: 0,
      contactDamage: 0,
      contactCooldown: 0,
      phaseTimer: 0,
      vx: 0,
      vy: 0,
      orbitHitCooldown: 0,
      orbitHitCooldowns: {},
      attackCooldown: 0,
      summonCooldown: 0,
      summonCount: 0,
      phaseIndex: 0,
      telegraphRemaining: 0,
      telegraphDuration: 0,
      bossAttackPattern: 'none',
      bossAttackSequence: 0,
      telegraphTargetX: 0,
      telegraphTargetY: 0,
      telegraphRadius: 0,
    };
  }

  private makeProjectile(): ProjectileState {
    return {
      active: false,
      id: 0,
      weaponId: 'ember-repeater',
      sourceId: 0,
      equipmentInstanceId: 0,
      faction: 'player',
      playerDamageKind: null,
      sourceEnemyKind: null,
      pierceRemaining: 0,
      hitEnemyIds: [],
      x: 0,
      y: 0,
      radius: 0,
      vx: 0,
      vy: 0,
      damage: 0,
      splashRadius: 0,
      splashDamageMultiplier: 0,
      remainingLife: 0,
    };
  }
}
