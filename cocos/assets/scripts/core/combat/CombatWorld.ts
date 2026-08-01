import {
  A0_CONTRACT,
  ARENA,
  EMBER_REPEATER,
  ENEMIES,
  STAR_RING_BLADE,
} from '../../content/content-registry';
import { FixedPool } from '../FixedPool';
import { clamp, distanceSquared, normalized, SeededRandom } from '../math';
import type { CombatSnapshot } from '../contracts/snapshots';
import type { DropId, DropKind, EnemyId, EquipmentId, PetId } from '../contracts/ids';
import type {
  CombatEvent,
  CombatOptions,
  CombatStats,
  EnemyKind,
  EnemyState,
  PlayerState,
  ProjectileState,
  TurretState,
  Vec2Value,
  ProjectileFaction,
  DropState,
  EquipmentProgression,
} from '../types';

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
  public readonly equipment: Set<string>;
  public readonly equipmentProgression: Partial<Record<EquipmentId, EquipmentProgression>>;
  public readonly petId: PetId | null;
  private lockedTargetId = 0;
  public readonly enemyHealthMultiplier: number;
  public readonly enemySpeedMultiplier: number;
  public readonly spawnRateMultiplier: number;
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

  public constructor(options: CombatOptions = {}) {
    this.autoSpawn = options.autoSpawn ?? true;
    this.random = new SeededRandom(options.seed);
    this.durationSeconds = options.durationSeconds ?? A0_CONTRACT.durationSeconds;
    this.moveSpeed = options.moveSpeed ?? 210;
    this.precision = options.precision ?? 0.78;
    this.damageMultiplier = options.damageMultiplier ?? 1;
    this.fireRateMultiplier = options.fireRateMultiplier ?? 1;
    this.damageReduction = clamp(options.damageReduction ?? 0, 0, 0.8);
    this.equipment = new Set(options.equipment ?? [EMBER_REPEATER.id, STAR_RING_BLADE.id]);
    this.equipmentProgression = options.equipmentProgression ?? {};
    this.petId = options.petId ?? null;
    this.enemyHealthMultiplier = options.enemyHealthMultiplier ?? 1;
    this.enemySpeedMultiplier = options.enemySpeedMultiplier ?? 1;
    this.spawnRateMultiplier = options.spawnRateMultiplier ?? 1;
    this.enemyKinds = options.enemyKinds?.length ? [...options.enemyKinds] : ['scavenger', 'charger'];
    this.eliteEverySeconds = options.eliteEverySeconds ?? Number.POSITIVE_INFINITY;
    this.boss = options.boss ?? false;
    this.enemies = new FixedPool(options.enemyCapacity ?? A0_CONTRACT.enemyCapacity, () => this.makeEnemy());
    this.projectiles = new FixedPool(options.projectileCapacity ?? A0_CONTRACT.projectileCapacity, () => this.makeProjectile());
    this.player = {
      x: 0,
      y: 0,
      radius: 18,
      hp: options.maxHp ?? 100,
      maxHp: options.maxHp ?? 100,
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
    };
    this.recordPerformance();
  }

  public recordPerformance(): void {
    this.peakEnemyCount = Math.max(this.peakEnemyCount, this.enemies.activeCount);
    this.peakProjectileCount = Math.max(this.peakProjectileCount, this.projectiles.activeCount);
  }

  public spawnEnemy(kind: EnemyKind, x: number, y: number): EnemyState | null {
    const config = ENEMIES.find((enemy) => enemy.id === kind) ?? ENEMIES[0];
    const enemy = this.enemies.acquire((item) => {
      item.id = this.nextEntityId++;
      item.kind = kind;
      item.phase = 'approach';
      item.x = x;
      item.y = y;
      item.radius = config.radius;
      item.hp = config.maxHp * this.enemyHealthMultiplier;
      item.maxHp = config.maxHp * this.enemyHealthMultiplier;
      item.speed = config.speed * this.enemySpeedMultiplier;
      item.contactDamage = config.contactDamage;
      item.contactCooldown = 0;
      item.phaseTimer = 0;
      item.vx = 0;
      item.vy = 0;
      item.orbitHitCooldown = 0;
      item.attackCooldown = config.attackInterval ?? 0;
      item.summonCooldown = config.summonInterval ?? 0;
      item.phaseIndex = 0;
      item.telegraphRemaining = 0;
    });
    this.recordPerformance();
    return enemy;
  }

  public spawnAtEdge(kind: EnemyKind): void {
    const side = Math.floor(this.random.next() * 4);
    const halfWidth = ARENA.width / 2 - 12;
    const halfHeight = ARENA.height / 2 - 12;
    const alongX = this.random.range(-halfWidth, halfWidth);
    const alongY = this.random.range(-halfHeight, halfHeight);
    if (side === 0) this.spawnEnemy(kind, alongX, halfHeight);
    if (side === 1) this.spawnEnemy(kind, halfWidth, alongY);
    if (side === 2) this.spawnEnemy(kind, alongX, -halfHeight);
    if (side === 3) this.spawnEnemy(kind, -halfWidth, alongY);
  }

  public findNearestEnemy(range: number): EnemyState | null {
    const nearest = this.findNearestEnemyFrom(this.player, range);
    if (this.petId !== 'cat-scout') return nearest;
    const locked = this.enemies.findActive((enemy) => enemy.id === this.lockedTargetId);
    if (locked && distanceSquared(locked, this.player) <= range * range) {
      this.player.petRuleMeter = Math.min(100, this.player.petRuleMeter + 1.2);
      return locked;
    }
    this.lockedTargetId = nearest?.id ?? 0;
    this.player.petRuleMeter = 0;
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
  ): ProjectileState | null {
    const direction = normalized({ x: target.x - origin.x, y: target.y - origin.y });
    const projectile = this.projectiles.acquire((item) => {
      item.id = this.nextEntityId++;
      item.weaponId = weaponId;
      item.sourceId = sourceId;
      item.faction = faction;
      item.pierceRemaining = 0;
      item.hitEnemyIds.length = 0;
      item.x = origin.x;
      item.y = origin.y;
      item.radius = radius;
      item.vx = direction.x * speed;
      item.vy = direction.y * speed;
      item.damage = damage;
      item.remainingLife = lifetime;
    });
    if (projectile) {
      this.stats.shotsFired++;
      this.events.push({ type: 'shot', x: projectile.x, y: projectile.y, weaponId, sourceId, faction });
    }
    this.recordPerformance();
    return projectile;
  }

  public damageEnemy(enemy: EnemyState, damage: number, weaponId: EquipmentId, sourceId: number): void {
    enemy.hp -= damage;
    this.stats.damageDealt += damage;
    this.events.push({ type: 'hit', x: enemy.x, y: enemy.y, damage, enemyId: enemy.id, enemyKind: enemy.kind, weaponId, sourceId });
    if (enemy.hp > 0) {
      return;
    }
    if (enemy.id === this.lockedTargetId) {
      this.lockedTargetId = 0;
      this.player.petRuleMeter = 0;
    }
    this.stats.kills++;
    this.events.push({ type: 'enemy-killed', x: enemy.x, y: enemy.y, enemyId: enemy.id, enemyKind: enemy.kind, weaponId, sourceId });
    if (enemy.kind === 'elite') {
      this.events.push({ type: 'elite-killed', x: enemy.x, y: enemy.y, enemyId: enemy.id, enemyKind: enemy.kind, sourceId, chestId: `elite-chest-${enemy.id}` });
      this.spawnDrop('equipment-chest', enemy.x, enemy.y, 0);
      this.spawnDrop('sealed-cargo', enemy.x + 18, enemy.y + 18, 0);
    } else {
      const experience = enemy.kind === 'juggernaut' ? 8 : enemy.kind === 'ranger' || enemy.kind === 'support' ? 6 : 5;
      this.spawnDrop('experience', enemy.x, enemy.y, experience);
      const missingHealth = 1 - this.player.hp / Math.max(1, this.player.maxHp);
      const deterministicRoll = ((enemy.id * 1103515245 + 12345) >>> 0) / 0x100000000;
      if (deterministicRoll < 0.08 + missingHealth * 0.14) {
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

  public updatePetMovement(input: Vec2Value, dt: number): void {
    if (this.petId !== 'rabbit-scavenger') return;
    const moving = Math.abs(input.x) + Math.abs(input.y) > 0.01;
    this.player.petRuleMeter = moving
      ? Math.min(100, this.player.petRuleMeter + dt * 32)
      : Math.max(0, this.player.petRuleMeter - dt * 10);
  }

  public registerEquipmentTrigger(equipmentId: EquipmentId): void {
    if (this.petId !== 'dog-warden' || (equipmentId !== 'sentry-node' && equipmentId !== 'crystal-shield')) return;
    this.player.repairEnergy = Math.min(100, this.player.repairEnergy + 25);
    if (this.player.repairEnergy >= 100) {
      this.player.repairEnergy = 0;
      this.healPlayer(8);
    }
  }

  public damagePlayer(damage: number): void {
    if (this.player.invulnerability > 0) {
      return;
    }
    const appliedDamage = damage * (1 - this.damageReduction);
    this.player.hp = Math.max(0, this.player.hp - appliedDamage);
    if (this.petId === 'rabbit-scavenger') this.player.petRuleMeter = 0;
    this.player.invulnerability = 0.55;
    this.stats.damageTaken += appliedDamage;
    this.events.push({ type: 'player-hit', damage: appliedDamage });
  }

  public sampleRepeaterDamage(): number {
    const precisionFloor = EMBER_REPEATER.damageMin
      + (EMBER_REPEATER.damageMax - EMBER_REPEATER.damageMin) * this.precision;
    return this.random.range(precisionFloor, EMBER_REPEATER.damageMax) * this.damageMultiplier * this.weaponDamageMultiplier(EMBER_REPEATER.id);
  }

  public weaponDamageMultiplier(id: EquipmentId): number {
    const progression = this.equipmentProgression[id];
    if (!progression) return 1;
    const levelBonus = 1 + (progression.level - 1) * 0.1;
    const specializationBonus = progression.specialization === null ? 1 : 1.08;
    const overclockBonus = progression.overclocked ? 1.15 : 1;
    const catLockBonus = this.petId === 'cat-scout' && id === EMBER_REPEATER.id && this.player.petRuleMeter >= 100 ? 1.12 : 1;
    return levelBonus * specializationBonus * overclockBonus * catLockBonus;
  }

  public weaponFireRateMultiplier(id: EquipmentId): number {
    const progression = this.equipmentProgression[id];
    if (!progression) return 1;
    return 1 + (progression.level - 1) * 0.04 + (progression.overclocked ? 0.12 : 0);
  }

  public getOrbitBlades(): Vec2Value[] {
    if (!this.equipment.has(STAR_RING_BLADE.id)) {
      return [];
    }
    const blades: Vec2Value[] = [];
    for (let index = 0; index < STAR_RING_BLADE.bladeCount; index++) {
      const angle = this.orbitAngle + (Math.PI * 2 * index) / STAR_RING_BLADE.bladeCount;
      blades.push({
        x: this.player.x + Math.cos(angle) * STAR_RING_BLADE.radius,
        y: this.player.y + Math.sin(angle) * STAR_RING_BLADE.radius,
      });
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
        telegraphRemaining: enemy.telegraphRemaining,
      });
    });
      this.projectiles.forEachActive((projectile) => {
      projectiles.push({
        id: projectile.id,
        faction: projectile.faction,
        x: projectile.x,
        y: projectile.y,
        radius: projectile.radius,
        vx: projectile.vx,
        vy: projectile.vy,
      });
    });
    const boss = this.boss
      ? (() => {
        const bossEnemy = this.enemies.findActive((enemy) => enemy.kind === 'boss');
        return {
          phase: bossEnemy?.phase === 'phase-two' ? 'phase-two' : bossEnemy?.phase === 'defeated' ? 'defeated' : 'phase-one',
          telegraphRemaining: bossEnemy?.telegraphRemaining ?? 0,
        } as const;
      })()
      : null;
    return {
      player: { ...this.player },
      enemies,
      projectiles,
      turrets: this.turrets.map((turret) => ({ ...turret })),
      orbitBlades: this.getOrbitBlades(),
      stats: { ...this.stats },
      durationSeconds: this.durationSeconds,
      enemyCount: this.enemies.activeCount,
      projectileCount: this.projectiles.activeCount,
      equipment: [...this.equipment] as CombatSnapshot['equipment'],
      performance: {
        peakEnemyCount: this.peakEnemyCount,
        peakProjectileCount: this.peakProjectileCount,
        enemyPoolRejections: this.enemies.rejectedAcquires,
        projectilePoolRejections: this.projectiles.rejectedAcquires,
      },
      drops,
      boss,
      elitePresent: this.enemies.findActive((enemy) => enemy.kind === 'elite') !== null,
    };
  }

  private makeEnemy(): EnemyState {
    return {
      active: false,
      id: 0,
      kind: 'scavenger',
      phase: 'approach',
      x: 0,
      y: 0,
      radius: 0,
      hp: 0,
      maxHp: 0,
      speed: 0,
      contactDamage: 0,
      contactCooldown: 0,
      phaseTimer: 0,
      vx: 0,
      vy: 0,
      orbitHitCooldown: 0,
      attackCooldown: 0,
      summonCooldown: 0,
      phaseIndex: 0,
      telegraphRemaining: 0,
    };
  }

  private makeProjectile(): ProjectileState {
    return {
      active: false,
      id: 0,
      weaponId: 'ember-repeater',
      sourceId: 0,
      faction: 'player',
      pierceRemaining: 0,
      hitEnemyIds: [],
      x: 0,
      y: 0,
      radius: 0,
      vx: 0,
      vy: 0,
      damage: 0,
      remainingLife: 0,
    };
  }
}
