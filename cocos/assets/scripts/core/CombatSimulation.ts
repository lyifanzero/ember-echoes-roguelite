import { clamp } from './math';
import { CombatWorld } from './combat/CombatWorld';
import { CollisionSystem } from './combat/systems/CollisionSystem';
import { EnemySystem } from './combat/systems/EnemySystem';
import { MovementSystem } from './combat/systems/MovementSystem';
import { SpawnSystem } from './combat/systems/SpawnSystem';
import { WeaponSystem } from './combat/systems/WeaponSystem';
import type { CombatSnapshot } from './contracts/snapshots';
import type {
  CombatEvent,
  CombatOptions,
  CombatStats,
  EnemyKind,
  EnemyState,
  InputState,
  PlayerState,
  ProjectileState,
  TurretState,
  Vec2Value,
} from './types';
import type { DropId, EquipmentId } from './contracts/ids';
import type { DropState } from './types';

export class CombatSimulation {
  private readonly world: CombatWorld;

  public constructor(options: CombatOptions = {}) {
    this.world = new CombatWorld(options);
    SpawnSystem.primeInitialEnemies(this.world);
  }

  public update(deltaTime: number, input: InputState): void {
    if (this.world.player.hp <= 0) {
      return;
    }
    const dt = clamp(deltaTime, 0, 0.05);
    this.world.stats.elapsed += dt;
    this.world.updatePrimaryTarget(dt);
    this.world.updateEnemyArrivalReadability(dt);
    this.world.player.invulnerability = Math.max(0, this.world.player.invulnerability - dt);
    MovementSystem.update(this.world, dt, input);
    SpawnSystem.update(this.world, dt);
    EnemySystem.update(this.world, dt);
    CollisionSystem.applyEnemyContact(this.world);
    WeaponSystem.updateEmitters(this.world, dt);
    WeaponSystem.moveProjectiles(this.world, dt);
    CollisionSystem.applyProjectileHits(this.world);
    WeaponSystem.updateOrbitAngle(this.world, dt);
    CollisionSystem.applyOrbitBladeHits(this.world);
    this.world.updateDrops(dt);
    this.world.recordPerformance();
  }

  public spawnEnemy(kind: EnemyKind, x: number, y: number): EnemyState | null {
    return this.world.spawnEnemy(kind, x, y, false);
  }

  public damageEnemy(enemyId: number, damage: number, weaponId: EquipmentId = 'ember-repeater', sourceId = 0): boolean {
    const target = this.world.enemies.findActive((enemy) => enemy.id === enemyId);
    if (!target) return false;
    this.world.damageEnemy(target, damage, weaponId, sourceId);
    return true;
  }

  public visitEnemies(visitor: (enemy: Readonly<EnemyState>) => void): void {
    this.world.enemies.forEachActive(visitor);
  }

  public visitProjectiles(visitor: (projectile: Readonly<ProjectileState>) => void): void {
    this.world.projectiles.forEachActive(visitor);
  }

  public getOrbitBlades(): Vec2Value[] {
    return this.world.getOrbitBlades();
  }

  public consumeEvents(): CombatEvent[] {
    return this.world.events.splice(0, this.world.events.length);
  }

  public collectDrop(dropId: DropId): DropState | null {
    return this.world.collectDrop(dropId);
  }

  public healPlayer(amount: number): number {
    return this.world.healPlayer(amount);
  }

  public damagePlayer(amount: number): void {
    this.world.damagePlayer(amount);
  }

  public sampleRepeaterDamage(): number {
    return this.world.sampleRepeaterDamage();
  }

  public visitTurrets(visitor: (turret: Readonly<TurretState>) => void): void {
    for (const turret of this.world.turrets) visitor(turret);
  }

  public hasEquipment(id: string): boolean {
    return this.world.equipment.has(id);
  }

  public snapshot(): CombatSnapshot {
    return this.world.snapshot();
  }

  public get player(): PlayerState {
    return this.world.player;
  }

  public get stats(): CombatStats {
    return this.world.stats;
  }

  public get combatDuration(): number {
    return this.world.durationSeconds;
  }

  public get enemyCount(): number {
    return this.world.enemies.activeCount;
  }

  public get projectileCount(): number {
    return this.world.projectiles.activeCount;
  }
}
