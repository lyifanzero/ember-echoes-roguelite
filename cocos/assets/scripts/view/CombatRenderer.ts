import { Color, Graphics } from 'cc';
import { ARENA, STAR_RING_BLADE, findPet, findRoute } from '../content/content-registry';
import type { GameEvent } from '../core/contracts/events';
import type { AppSnapshot, DropSnapshot, EnemySnapshot, ProjectileSnapshot, TurretSnapshot, Vec2Snapshot } from '../core/contracts/snapshots';
import type { PetId } from '../core/contracts/ids';
import type { JoystickVisualState } from '../input/InputAdapter';
import { PALETTE, UiKit } from '../presentation/UiKit';

interface ImpactFx extends Vec2Snapshot {
  life: number;
  maxLife: number;
  radius: number;
  color: Color;
}

export class CombatRenderer {
  private readonly impacts: ImpactFx[] = [];

  public handleEvent(event: GameEvent, snapshot: AppSnapshot): void {
    if (event.type === 'combat.hit') {
      this.impacts.push({ x: event.x, y: event.y, life: 0.16, maxLife: 0.16, radius: 8, color: new Color(255, 244, 160, 230) });
    } else if (event.type === 'enemy.killed') {
      this.impacts.push({ x: event.x, y: event.y, life: 0.34, maxLife: 0.34, radius: 18, color: PALETTE.ember });
    } else if (event.type === 'player.damaged' && snapshot.combat) {
      this.impacts.push({ x: snapshot.combat.player.x, y: snapshot.combat.player.y, life: 0.3, maxLife: 0.3, radius: 28, color: PALETTE.danger });
    }
  }

  public reset(): void {
    this.impacts.length = 0;
  }

  public update(deltaTime: number): void {
    for (let index = this.impacts.length - 1; index >= 0; index--) {
      this.impacts[index].life -= deltaTime;
      if (this.impacts[index].life <= 0) this.impacts.splice(index, 1);
    }
  }

  public renderFrame(graphics: Graphics, snapshot: AppSnapshot, joystick: JoystickVisualState): void {
    const combat = snapshot.combat;
    if (!combat) return;
    graphics.clear();
    this.drawArena(graphics, snapshot);
    combat.drops.forEach((drop) => this.drawDrop(graphics, drop));
    combat.turrets.forEach((turret) => this.drawTurret(graphics, turret));
    combat.enemies.forEach((enemy) => this.drawEnemy(graphics, enemy));
    combat.projectiles.forEach((projectile) => this.drawProjectile(graphics, projectile));
    this.drawOrbitBlades(graphics, combat.orbitBlades);
    this.drawPlayer(graphics, snapshot);
    this.drawImpacts(graphics);
    this.drawCombatPanels(graphics, snapshot);
    this.drawTouchJoystick(graphics, joystick);
  }

  private drawArena(graphics: Graphics, snapshot: AppSnapshot): void {
    graphics.fillColor = PALETTE.arena;
    graphics.rect(-ARENA.width / 2, -ARENA.height / 2, ARENA.width, ARENA.height);
    graphics.fill();
    const route = findRoute(snapshot.run.route);
    const routeColor = route.id === 'salvage-field' ? PALETTE.ember : route.id === 'rift-storm' ? PALETTE.violet : PALETTE.cyan;
    graphics.strokeColor = new Color(routeColor.r, routeColor.g, routeColor.b, 32);
    graphics.lineWidth = 1;
    for (let x = -440; x <= 440; x += 80) {
      graphics.moveTo(x, -250);
      graphics.lineTo(x, 250);
    }
    for (let y = -230; y <= 230; y += 80) {
      graphics.moveTo(-460, y);
      graphics.lineTo(460, y);
    }
    graphics.stroke();
    graphics.fillColor = new Color(routeColor.r, routeColor.g, routeColor.b, 18);
    graphics.circle(-270, 80, 70);
    graphics.circle(310, -110, 92);
    graphics.fill();
    graphics.strokeColor = new Color(routeColor.r, routeColor.g, routeColor.b, 135);
    graphics.lineWidth = 2;
    graphics.rect(-ARENA.width / 2 + 10, -ARENA.height / 2 + 10, ARENA.width - 20, ARENA.height - 20);
    graphics.stroke();
  }

  private drawPlayer(graphics: Graphics, snapshot: AppSnapshot): void {
    const combat = snapshot.combat;
    if (!combat) return;
    const player = combat.player;
    const pet = findPet(snapshot.build.selectedPet);
    const flashing = player.invulnerability > 0 && Math.floor(player.invulnerability * 18) % 2 === 0;
    const bodyColor = pet.id === 'cat-scout' ? PALETTE.emberBright : pet.id === 'dog-warden' ? PALETTE.cyanSoft : PALETTE.green;
    graphics.fillColor = flashing ? new Color(255, 255, 255, 230) : new Color(bodyColor.r, bodyColor.g, bodyColor.b, 255);
    graphics.circle(player.x, player.y, player.radius + 2);
    graphics.fill();
    graphics.fillColor = new Color(35, 42, 47, 255);
    graphics.rect(player.x - 15, player.y - 16, 30, 12);
    graphics.fill();
    UiKit.drawPetFeatures(graphics, player.x, player.y, pet.id, bodyColor);
    this.drawEquippedItems(graphics, snapshot);
  }

  private drawEquippedItems(graphics: Graphics, snapshot: AppSnapshot): void {
    const player = snapshot.combat?.player;
    if (!player) return;
    const equipped = snapshot.build.equipmentSlots
      .filter((slot): slot is NonNullable<typeof slot> => slot !== null)
      .map((slot) => slot.equipmentId);
    if (equipped.includes('ember-repeater')) {
      graphics.strokeColor = PALETTE.cyanSoft;
      graphics.lineWidth = 6;
      graphics.moveTo(player.x + 13, player.y - 4);
      graphics.lineTo(player.x + 31, player.y - 4);
      graphics.stroke();
    }
    if (equipped.includes('twin-arc')) {
      graphics.strokeColor = new Color(96, 165, 250, 255);
      graphics.lineWidth = 5;
      graphics.moveTo(player.x - 13, player.y + 2);
      graphics.lineTo(player.x - 30, player.y + 2);
      graphics.moveTo(player.x + 13, player.y + 2);
      graphics.lineTo(player.x + 30, player.y + 2);
      graphics.stroke();
    }
    if (equipped.includes('crystal-shield')) {
      graphics.strokeColor = new Color(110, 231, 183, 200);
      graphics.lineWidth = 4;
      graphics.arc(player.x, player.y, 35, -0.9, 0.9, true);
      graphics.stroke();
    }
    if (equipped.includes('pulse-coil')) {
      graphics.strokeColor = new Color(196, 181, 253, 150);
      graphics.lineWidth = 2;
      graphics.circle(player.x, player.y, 29);
      graphics.stroke();
    }
    if (equipped.includes('rift-railgun')) {
      graphics.strokeColor = new Color(244, 114, 182, 230);
      graphics.lineWidth = 5;
      graphics.moveTo(player.x + 11, player.y + 10);
      graphics.lineTo(player.x + 34, player.y + 10);
      graphics.stroke();
    }
    if (equipped.includes('slag-shotgun')) {
      graphics.strokeColor = new Color(251, 146, 60, 230);
      graphics.lineWidth = 4;
      graphics.moveTo(player.x - 12, player.y - 9);
      graphics.lineTo(player.x - 30, player.y - 17);
      graphics.stroke();
    }
    if (equipped.includes('arc-coil')) {
      graphics.strokeColor = new Color(129, 140, 248, 210);
      graphics.lineWidth = 2;
      graphics.circle(player.x, player.y, 42);
      graphics.stroke();
    }
  }

  private drawEnemy(graphics: Graphics, enemy: Readonly<EnemySnapshot>): void {
    if (enemy.kind === 'charger' || enemy.kind === 'elite') {
      graphics.fillColor = enemy.phase === 'dash' ? new Color(255, 45, 85, 255) : new Color(161, 72, 197, 255);
      graphics.moveTo(enemy.x, enemy.y + enemy.radius);
      graphics.lineTo(enemy.x + enemy.radius, enemy.y);
      graphics.lineTo(enemy.x, enemy.y - enemy.radius);
      graphics.lineTo(enemy.x - enemy.radius, enemy.y);
      graphics.close();
      graphics.fill();
      if (enemy.phase === 'windup') {
        graphics.strokeColor = new Color(255, 45, 85, 245);
        graphics.lineWidth = 4;
        graphics.circle(enemy.x, enemy.y, enemy.radius + 14);
        graphics.stroke();
      }
    } else if (enemy.kind === 'boss') {
      graphics.fillColor = enemy.phase === 'phase-two' ? new Color(127, 29, 29, 255) : new Color(75, 32, 92, 255);
      graphics.circle(enemy.x, enemy.y, enemy.radius);
      graphics.fill();
      graphics.strokeColor = new Color(255, 45, 85, 240);
      graphics.lineWidth = enemy.phase === 'phase-two' ? 6 : 3;
      graphics.circle(enemy.x, enemy.y, enemy.radius + 11);
      graphics.stroke();
    } else if (enemy.kind === 'ranger' || enemy.kind === 'support') {
      graphics.fillColor = enemy.kind === 'ranger' ? new Color(185, 28, 28, 255) : new Color(88, 28, 135, 255);
      graphics.circle(enemy.x, enemy.y, enemy.radius);
      graphics.fill();
      graphics.strokeColor = new Color(255, 122, 122, 220);
      graphics.lineWidth = 3;
      graphics.circle(enemy.x, enemy.y, enemy.radius + 5);
      graphics.stroke();
    } else if (enemy.kind === 'juggernaut') {
      graphics.fillColor = new Color(82, 30, 35, 255);
      graphics.rect(enemy.x - enemy.radius, enemy.y - enemy.radius, enemy.radius * 2, enemy.radius * 2);
      graphics.fill();
      graphics.strokeColor = new Color(255, 104, 104, 220);
      graphics.lineWidth = 3;
      graphics.rect(enemy.x - enemy.radius - 4, enemy.y - enemy.radius - 4, enemy.radius * 2 + 8, enemy.radius * 2 + 8);
      graphics.stroke();
    } else {
      graphics.fillColor = new Color(202, 93, 43, 255);
      graphics.circle(enemy.x, enemy.y, enemy.radius);
      graphics.fill();
      graphics.strokeColor = new Color(255, 181, 111, 220);
      graphics.lineWidth = 2;
      graphics.moveTo(enemy.x - 8, enemy.y);
      graphics.lineTo(enemy.x + 8, enemy.y);
      graphics.stroke();
    }
    const healthRatio = Math.max(0, enemy.hp / enemy.maxHp);
    graphics.fillColor = new Color(42, 30, 35, 230);
    graphics.rect(enemy.x - enemy.radius, enemy.y + enemy.radius + 8, enemy.radius * 2, 4);
    graphics.fill();
    graphics.fillColor = PALETTE.danger;
    graphics.rect(enemy.x - enemy.radius, enemy.y + enemy.radius + 8, enemy.radius * 2 * healthRatio, 4);
    graphics.fill();
  }

  private drawProjectile(graphics: Graphics, projectile: Readonly<ProjectileSnapshot>): void {
    const enemyShot = projectile.faction === 'enemy';
    graphics.strokeColor = enemyShot ? new Color(248, 113, 113, 235) : new Color(34, 211, 238, 210);
    graphics.lineWidth = 3;
    const speed = Math.sqrt(projectile.vx * projectile.vx + projectile.vy * projectile.vy) || 1;
    graphics.moveTo(projectile.x, projectile.y);
    graphics.lineTo(projectile.x - (projectile.vx / speed) * 13, projectile.y - (projectile.vy / speed) * 13);
    graphics.stroke();
    graphics.fillColor = enemyShot ? new Color(255, 205, 205, 255) : new Color(235, 255, 255, 255);
    graphics.circle(projectile.x, projectile.y, projectile.radius);
    graphics.fill();
  }

  private drawDrop(graphics: Graphics, drop: Readonly<DropSnapshot>): void {
    const color = drop.kind === 'experience' ? PALETTE.cyan : drop.kind === 'healing' ? PALETTE.green : PALETTE.emberBright;
    graphics.fillColor = new Color(color.r, color.g, color.b, 220);
    graphics.circle(drop.x, drop.y, drop.kind === 'equipment-chest' ? 11 : 7);
    graphics.fill();
    graphics.strokeColor = color;
    graphics.lineWidth = 2;
    graphics.circle(drop.x, drop.y, drop.kind === 'equipment-chest' ? 16 : 11);
    graphics.stroke();
  }

  private drawOrbitBlades(graphics: Graphics, blades: readonly Vec2Snapshot[]): void {
    graphics.fillColor = new Color(255, 218, 98, 255);
    for (const blade of blades) {
      graphics.moveTo(blade.x, blade.y + STAR_RING_BLADE.bladeRadius);
      graphics.lineTo(blade.x + 8, blade.y - 8);
      graphics.lineTo(blade.x, blade.y - 3);
      graphics.lineTo(blade.x - 8, blade.y - 8);
      graphics.close();
      graphics.fill();
      graphics.strokeColor = new Color(255, 247, 190, 190);
      graphics.lineWidth = 2;
      graphics.circle(blade.x, blade.y, STAR_RING_BLADE.bladeRadius + 4);
      graphics.stroke();
    }
  }

  private drawTurret(graphics: Graphics, turret: Readonly<TurretSnapshot>): void {
    graphics.fillColor = new Color(30, 64, 75, 255);
    graphics.rect(turret.x - 15, turret.y - 10, 30, 20);
    graphics.fill();
    graphics.strokeColor = PALETTE.cyan;
    graphics.lineWidth = 3;
    graphics.moveTo(turret.x, turret.y + 6);
    graphics.lineTo(turret.x + 22, turret.y + 14);
    graphics.moveTo(turret.x - 11, turret.y - 10);
    graphics.lineTo(turret.x - 18, turret.y - 18);
    graphics.moveTo(turret.x + 11, turret.y - 10);
    graphics.lineTo(turret.x + 18, turret.y - 18);
    graphics.stroke();
  }

  private drawImpacts(graphics: Graphics): void {
    for (const impact of this.impacts) {
      const progress = 1 - impact.life / impact.maxLife;
      graphics.strokeColor = impact.color;
      graphics.lineWidth = 3;
      graphics.circle(impact.x, impact.y, impact.radius * (0.6 + progress));
      graphics.stroke();
    }
  }

  private drawCombatPanels(graphics: Graphics, snapshot: AppSnapshot): void {
    graphics.fillColor = new Color(8, 12, 21, 205);
    graphics.rect(-456, 178, 430, 78);
    graphics.fill();
    graphics.strokeColor = PALETTE.line;
    graphics.lineWidth = 1;
    graphics.rect(-456, 178, 430, 78);
    graphics.stroke();
    graphics.fillColor = new Color(8, 12, 21, 190);
    graphics.rect(130, 206, 326, 50);
    graphics.fill();
    graphics.strokeColor = PALETTE.lineCool;
    graphics.rect(130, 206, 326, 50);
    graphics.stroke();
    const combat = snapshot.combat;
    if (!combat) return;
    const ratio = combat.player.hp / combat.player.maxHp;
    graphics.fillColor = new Color(45, 20, 27, 230);
    graphics.rect(-438, 188, 260, 7);
    graphics.fill();
    graphics.fillColor = PALETTE.danger;
    graphics.rect(-438, 188, 260 * ratio, 7);
    graphics.fill();
    const experienceRatio = snapshot.run.experienceToNextLevel > 0
      ? snapshot.run.experience / snapshot.run.experienceToNextLevel
      : 0;
    graphics.fillColor = new Color(18, 34, 42, 230);
    graphics.rect(-438, 178, 260, 5);
    graphics.fill();
    graphics.fillColor = PALETTE.cyan;
    graphics.rect(-438, 178, 260 * Math.max(0, Math.min(1, experienceRatio)), 5);
    graphics.fill();
  }

  private drawTouchJoystick(graphics: Graphics, joystick: JoystickVisualState): void {
    if (!joystick.visible) return;
    graphics.strokeColor = new Color(34, 211, 238, 155);
    graphics.lineWidth = 3;
    graphics.circle(joystick.origin.x, joystick.origin.y, 38);
    graphics.stroke();
    graphics.fillColor = new Color(34, 211, 238, 125);
    graphics.circle(joystick.current.x, joystick.current.y, 15);
    graphics.fill();
  }
}
