import { Color, Graphics } from 'cc';
import type { EnemySnapshot, ProjectileSnapshot, TurretSnapshot } from '../core/contracts/snapshots';
import type { Palette } from '../presentation/UiKit';

export class CombatRenderer {
  public constructor(private readonly palette: Palette) {}

  public drawEnemy(graphics: Graphics, enemy: Readonly<EnemySnapshot>): void {
    if (enemy.kind === 'charger') {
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
    graphics.fillColor = this.palette.danger;
    graphics.rect(enemy.x - enemy.radius, enemy.y + enemy.radius + 8, enemy.radius * 2 * healthRatio, 4);
    graphics.fill();
  }

  public drawProjectile(graphics: Graphics, projectile: Readonly<ProjectileSnapshot>): void {
    graphics.strokeColor = new Color(34, 211, 238, 210);
    graphics.lineWidth = 3;
    const speed = Math.sqrt(projectile.vx * projectile.vx + projectile.vy * projectile.vy) || 1;
    graphics.moveTo(projectile.x, projectile.y);
    graphics.lineTo(projectile.x - (projectile.vx / speed) * 13, projectile.y - (projectile.vy / speed) * 13);
    graphics.stroke();
    graphics.fillColor = new Color(235, 255, 255, 255);
    graphics.circle(projectile.x, projectile.y, projectile.radius);
    graphics.fill();
  }

  public drawTurret(graphics: Graphics, turret: Readonly<TurretSnapshot>): void {
    graphics.fillColor = new Color(30, 64, 75, 255);
    graphics.rect(turret.x - 15, turret.y - 10, 30, 20);
    graphics.fill();
    graphics.strokeColor = this.palette.cyan;
    graphics.lineWidth = 3;
    graphics.moveTo(turret.x, turret.y + 6);
    graphics.lineTo(turret.x + 22, turret.y + 14);
    graphics.moveTo(turret.x - 11, turret.y - 10);
    graphics.lineTo(turret.x - 18, turret.y - 18);
    graphics.moveTo(turret.x + 11, turret.y - 10);
    graphics.lineTo(turret.x + 18, turret.y - 18);
    graphics.stroke();
  }
}
