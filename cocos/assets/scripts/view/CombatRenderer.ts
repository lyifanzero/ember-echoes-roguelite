import { Color, Graphics } from 'cc';
import { ARENA, STAR_RING_BLADE, findPet, findRoute } from '../content/content-registry';
import type { GameEvent } from '../core/contracts/events';
import type { AppSnapshot, DropSnapshot, EnemySnapshot, OrbitBladeSnapshot, ProjectileSnapshot, TurretSnapshot, Vec2Snapshot } from '../core/contracts/snapshots';
import type { EquipmentId, PetId } from '../core/contracts/ids';
import type { JoystickVisualState } from '../input/InputAdapter';
import { PALETTE, UiKit } from '../presentation/UiKit';
import { resolveCombatObjective } from '../core/combat/CombatObjective';
import { resolveDropPresentation, type DropColorToken, type DropShape } from '../core/combat/DropReadability';
import { resolveEnemyPresentation, type EnemySilhouette } from '../core/combat/EnemyReadability';
import { resolveTelegraphReadability } from '../core/combat/TelegraphReadability';
import { resolveEquipmentVisual, type EquipmentVisualColorToken, type EquipmentVisualProfile } from '../core/combat/EquipmentVisualReadability';
import { resolveRouteSceneProfile } from '../core/combat/RouteSceneReadability';
import { resolveDamageFeedback } from '../core/combat/DamageFeedback';
import { resolveCombatAttention } from '../core/combat/CombatAttention';
import { resolveCombatHitPresentation, type CombatHitColorToken } from '../core/combat/CombatHitReadability';
import { resolveCombatTargetPresentation, type CombatTargetPresentation } from '../core/combat/CombatTargetReadability';
import { resolveEnemyArrivalPresentation } from '../core/combat/EnemyArrivalReadability';
import { resolveEnemyStackPresentations, type EnemyStackPresentation } from '../core/combat/systems/EnemySeparationSystem';

interface ImpactFx extends Vec2Snapshot {
  kind: 'impact' | 'hit-spark' | 'kill-burst' | 'pulse-wave' | 'flame-cone' | 'arc-discharge' | 'fracture-blast' | 'pickup' | 'heal-wave' | 'level-up' | 'elite-arrival' | 'boss-transition' | 'skill-repair' | 'critical-activation' | 'rule-ready';
  life: number;
  maxLife: number;
  radius: number;
  color: Color;
  targetX: number;
  targetY: number;
  pickupShape?: DropShape;
  rayCount?: number;
  ringCount?: number;
  lineWidth?: number;
}

export class CombatRenderer {
  private readonly impacts: ImpactFx[] = [];

  public handleEvent(event: GameEvent, snapshot: AppSnapshot): void {
    if (event.type === 'combat.hit') {
      const presentation = resolveCombatHitPresentation(event);
      this.impacts.push({
        kind: presentation.tier === 'lethal' ? 'kill-burst' : 'hit-spark',
        x: event.x,
        y: event.y,
        targetX: event.x,
        targetY: event.y,
        life: presentation.durationSeconds,
        maxLife: presentation.durationSeconds,
        radius: presentation.radius,
        color: this.resolveCombatHitColor(presentation.colorToken),
        rayCount: presentation.rayCount,
        ringCount: presentation.ringCount,
        lineWidth: presentation.lineWidth,
      });
    } else if (event.type === 'elite.entered') {
      this.impacts.push({ kind: 'elite-arrival', x: event.x, y: event.y, targetX: event.x, targetY: event.y, life: 1.15, maxLife: 1.15, radius: 58, color: PALETTE.emberBright });
    } else if (event.type === 'boss.phase-changed' && snapshot.combat) {
      const boss = snapshot.combat.enemies.find((enemy) => enemy.kind === 'boss');
      if (boss) {
        const finalPhase = event.phase >= 3;
        this.impacts.push({
          kind: 'boss-transition',
          x: boss.x,
          y: boss.y,
          targetX: boss.x,
          targetY: boss.y,
          life: finalPhase ? 1.35 : 1.1,
          maxLife: finalPhase ? 1.35 : 1.1,
          radius: finalPhase ? 104 : 86,
          color: finalPhase ? PALETTE.danger : PALETTE.emberBright,
        });
      }
    } else if (event.type === 'player.damaged' && snapshot.combat) {
      this.impacts.push({ kind: 'impact', x: snapshot.combat.player.x, y: snapshot.combat.player.y, targetX: snapshot.combat.player.x, targetY: snapshot.combat.player.y, life: 0.3, maxLife: 0.3, radius: 28, color: PALETTE.danger });
    } else if (event.type === 'pet.rule-ready' && snapshot.combat) {
      const color = event.petId === 'cat-scout' ? PALETTE.emberBright : event.petId === 'dog-warden' ? PALETTE.cyanSoft : PALETTE.green;
      this.impacts.push({ kind: 'rule-ready', x: snapshot.combat.player.x, y: snapshot.combat.player.y, targetX: snapshot.combat.player.x, targetY: snapshot.combat.player.y, life: 0.68, maxLife: 0.68, radius: 48, color });
    } else if (event.type === 'pet.rule-triggered' && snapshot.combat) {
      const color = event.effect === 'hunter-lock' ? PALETTE.emberBright : event.effect === 'repair-overdrive' ? PALETTE.cyanSoft : PALETTE.green;
      this.impacts.push({ kind: 'impact', x: snapshot.combat.player.x, y: snapshot.combat.player.y, targetX: snapshot.combat.player.x, targetY: snapshot.combat.player.y, life: 0.38, maxLife: 0.38, radius: 36, color });
    } else if (event.type === 'skill.triggered' && snapshot.combat) {
      const critical = event.effect === 'critical-enter';
      this.impacts.push({
        kind: critical ? 'critical-activation' : 'skill-repair',
        x: event.x,
        y: event.y,
        targetX: event.x,
        targetY: event.y,
        life: critical ? 0.8 : 0.46,
        maxLife: critical ? 0.8 : 0.46,
        radius: critical ? 58 : 44,
        color: critical ? PALETTE.danger : PALETTE.green,
      });
    } else if (event.type === 'drop.collected' && snapshot.combat) {
      const presentation = resolveDropPresentation(event.dropKind);
      this.impacts.push({
        kind: 'pickup',
        x: event.x,
        y: event.y,
        targetX: snapshot.combat.player.x,
        targetY: snapshot.combat.player.y,
        life: presentation.pickupDurationSeconds,
        maxLife: presentation.pickupDurationSeconds,
        radius: presentation.radius,
        color: this.resolveDropColor(presentation.colorToken, 235),
        pickupShape: presentation.shape,
      });
    } else if (event.type === 'player.healed' && snapshot.combat) {
      this.impacts.push({
        kind: 'heal-wave',
        x: snapshot.combat.player.x,
        y: snapshot.combat.player.y,
        targetX: snapshot.combat.player.x,
        targetY: snapshot.combat.player.y,
        life: 0.38,
        maxLife: 0.38,
        radius: 42,
        color: PALETTE.green,
      });
    } else if (event.type === 'level.up' && snapshot.combat) {
      this.impacts.push({
        kind: 'level-up',
        x: snapshot.combat.player.x,
        y: snapshot.combat.player.y,
        targetX: snapshot.combat.player.x,
        targetY: snapshot.combat.player.y,
        life: 1.1,
        maxLife: 1.1,
        radius: 56,
        color: PALETTE.cyanSoft,
      });
    } else if (event.type === 'equipment.effect') {
      const color = event.effect === 'flame-cone'
        ? new Color(251, 146, 60, 220)
        : event.effect === 'arc-discharge'
          ? new Color(129, 140, 248, 235)
          : event.effect === 'fracture-blast'
            ? new Color(217, 70, 239, 220)
            : new Color(196, 181, 253, 210);
      const life = event.effect === 'fracture-blast' ? 0.32 : event.effect === 'pulse-wave' ? 0.38 : 0.2;
      this.impacts.push({
        kind: event.effect,
        x: event.x,
        y: event.y,
        targetX: event.targetX,
        targetY: event.targetY,
        life,
        maxLife: life,
        radius: event.radius,
        color,
      });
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
    const healingAvailable = combat.player.hp < combat.player.maxHp;
    combat.drops.forEach((drop) => this.drawDrop(graphics, drop, healingAvailable));
    combat.turrets.forEach((turret) => this.drawTurret(graphics, turret));
    this.drawImpacts(graphics);
    combat.enemies.forEach((enemy) => this.drawEnemy(graphics, enemy));
    resolveEnemyStackPresentations(combat.enemies).forEach((stack) => this.drawEnemyStack(graphics, stack));
    const primaryTarget = resolveCombatTargetPresentation(combat);
    if (primaryTarget) this.drawCombatTarget(graphics, primaryTarget);
    const attention = resolveCombatAttention(combat);
    const projectileThreat = attention?.kind === 'threat' && attention.threat.kind === 'ranged-projectiles'
      ? attention.threat
      : null;
    combat.projectiles.forEach((projectile) => this.drawProjectile(
      graphics,
      projectile,
      projectile.id === projectileThreat?.projectileId ? projectileThreat.urgency : null,
    ));
    this.drawOrbitBlades(graphics, combat.orbitBlades);
    this.drawDamageFeedback(graphics, snapshot);
    this.drawPlayer(graphics, snapshot);
    this.drawCombatPanels(graphics, snapshot);
    this.drawTouchJoystick(graphics, joystick);
  }

  private drawArena(graphics: Graphics, snapshot: AppSnapshot): void {
    const route = findRoute(snapshot.run.route);
    const scene = resolveRouteSceneProfile(route);
    graphics.fillColor = new Color(scene.baseColor[0], scene.baseColor[1], scene.baseColor[2], 255);
    graphics.rect(-ARENA.width / 2, -ARENA.height / 2, ARENA.width, ARENA.height);
    graphics.fill();
    for (const primitive of scene.primitives) {
      const color = primitive.tone === 'accent' ? scene.accentColor : scene.secondaryColor;
      graphics.strokeColor = new Color(color[0], color[1], color[2], primitive.tone === 'accent' ? 62 : 42);
      graphics.lineWidth = primitive.kind === 'rect' ? primitive.strokeWidth : primitive.width;
      if (primitive.kind === 'line') {
        graphics.moveTo(primitive.x1, primitive.y1);
        graphics.lineTo(primitive.x2, primitive.y2);
      } else if (primitive.kind === 'ring') {
        graphics.circle(primitive.x, primitive.y, primitive.radius);
      } else {
        graphics.rect(primitive.x, primitive.y, primitive.width, primitive.height);
      }
      graphics.stroke();
    }
    graphics.strokeColor = new Color(scene.accentColor[0], scene.accentColor[1], scene.accentColor[2], 135);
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

  private drawDamageFeedback(graphics: Graphics, snapshot: AppSnapshot): void {
    const combat = snapshot.combat;
    if (!combat) return;
    const feedback = resolveDamageFeedback(combat);
    if (!feedback || feedback.opacity <= 0) return;
    const player = combat.player;
    const alpha = Math.round(235 * feedback.opacity);
    const color = feedback.severity === 'critical'
      ? new Color(255, 45, 85, alpha)
      : feedback.severity === 'heavy'
        ? new Color(251, 113, 133, alpha)
        : new Color(255, 205, 205, alpha);
    graphics.strokeColor = color;
    graphics.fillColor = new Color(color.r, color.g, color.b, Math.round(alpha * 0.42));
    graphics.lineWidth = feedback.severity === 'critical' ? 5 : feedback.severity === 'heavy' ? 4 : 3;
    if (feedback.radial) {
      const radius = 36 + (1 - feedback.opacity) * 18;
      graphics.circle(player.x, player.y, radius);
      graphics.circle(player.x, player.y, radius + 7);
      graphics.stroke();
      return;
    }
    const innerRadius = 36;
    const baseRadius = 47;
    const tipRadius = 64;
    const perpendicularX = -feedback.directionY;
    const perpendicularY = feedback.directionX;
    const innerX = player.x + feedback.directionX * innerRadius;
    const innerY = player.y + feedback.directionY * innerRadius;
    const baseX = player.x + feedback.directionX * baseRadius;
    const baseY = player.y + feedback.directionY * baseRadius;
    const tipX = player.x + feedback.directionX * tipRadius;
    const tipY = player.y + feedback.directionY * tipRadius;
    graphics.moveTo(innerX, innerY);
    graphics.lineTo(tipX, tipY);
    graphics.stroke();
    graphics.moveTo(baseX + perpendicularX * 9, baseY + perpendicularY * 9);
    graphics.lineTo(tipX, tipY);
    graphics.lineTo(baseX - perpendicularX * 9, baseY - perpendicularY * 9);
    graphics.close();
    graphics.fill();
    graphics.stroke();
  }

  private drawEquippedItems(graphics: Graphics, snapshot: AppSnapshot): void {
    const player = snapshot.combat?.player;
    if (!player) return;
    const equipped = snapshot.build.equipmentSlots
      .filter((slot): slot is NonNullable<typeof slot> => slot !== null)
      .map((slot) => slot.equipmentId);
    const visualFor = (equipmentId: EquipmentId) => {
      const slot = snapshot.build.equipmentSlots.find((candidate) => candidate?.equipmentId === equipmentId);
      return slot ? resolveEquipmentVisual(slot) : null;
    };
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
      const visual = visualFor('crystal-shield');
      graphics.strokeColor = this.resolveEquipmentVisualColor(visual?.colorToken ?? 'neutral', 205);
      graphics.lineWidth = 4 * (visual?.strokeScale ?? 1);
      graphics.arc(player.x, player.y, 35 * (visual?.pulseScale ?? 1), -0.9, 0.9, true);
      graphics.stroke();
    }
    if (equipped.includes('pulse-coil')) {
      const visual = visualFor('pulse-coil');
      graphics.strokeColor = this.resolveEquipmentVisualColor(visual?.colorToken ?? 'neutral', 155);
      graphics.lineWidth = 2 * (visual?.strokeScale ?? 1);
      graphics.circle(player.x, player.y, 29 * (visual?.pulseScale ?? 1));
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
    for (const slot of snapshot.build.equipmentSlots) {
      if (!slot) continue;
      const visual = resolveEquipmentVisual(slot);
      if (!visual) continue;
      const angle = Math.PI * 0.76 - (slot.slotIndex / 6) * Math.PI * 2;
      const anchorX = player.x + Math.cos(angle) * 46;
      const anchorY = player.y + Math.sin(angle) * 46;
      this.drawEquipmentGlyph(graphics, anchorX, anchorY, visual);
    }
  }

  private drawEquipmentGlyph(graphics: Graphics, x: number, y: number, visual: EquipmentVisualProfile): void {
    const color = this.resolveEquipmentVisualColor(visual.colorToken, 235);
    graphics.strokeColor = color;
    graphics.fillColor = this.resolveEquipmentVisualColor(visual.colorToken, 115);
    graphics.lineWidth = 1.8 * visual.strokeScale;
    if (visual.identityShape === 'repeater-bolt') {
      graphics.moveTo(x - 8, y);
      graphics.lineTo(x + 8, y);
      graphics.lineTo(x + 3, y + 4);
      graphics.moveTo(x + 8, y);
      graphics.lineTo(x + 3, y - 4);
      graphics.stroke();
    } else if (visual.identityShape === 'twin-rails') {
      graphics.moveTo(x - 8, y - 3);
      graphics.lineTo(x + 8, y - 3);
      graphics.moveTo(x - 8, y + 3);
      graphics.lineTo(x + 8, y + 3);
      graphics.stroke();
    } else if (visual.identityShape === 'orbit-hook') {
      graphics.arc(x, y, 7, -0.6, 4.5, false);
      graphics.stroke();
    } else if (visual.identityShape === 'pulse-core') {
      graphics.circle(x, y, 7 * visual.pulseScale);
      graphics.circle(x, y, 3);
      graphics.stroke();
    } else if (visual.identityShape === 'shield-arc') {
      graphics.arc(x, y, 8 * visual.pulseScale, -1.05, 1.05, true);
      graphics.stroke();
    } else if (visual.identityShape === 'sentry-tower') {
      graphics.rect(x - 6, y - 5, 12, 10);
      graphics.moveTo(x, y + 5);
      graphics.lineTo(x + 7, y + 9);
      graphics.stroke();
    } else if (visual.identityShape === 'rail-needle') {
      graphics.moveTo(x - 9, y);
      graphics.lineTo(x + 9, y);
      graphics.moveTo(x + 2, y + 3);
      graphics.lineTo(x + 9, y);
      graphics.lineTo(x + 2, y - 3);
      graphics.stroke();
    } else if (visual.identityShape === 'shotgun-fan') {
      graphics.moveTo(x - 7, y);
      graphics.lineTo(x + 7, y + 6);
      graphics.moveTo(x - 7, y);
      graphics.lineTo(x + 9, y);
      graphics.moveTo(x - 7, y);
      graphics.lineTo(x + 7, y - 6);
      graphics.stroke();
    } else if (visual.identityShape === 'sprayer-flame') {
      graphics.moveTo(x - 7, y - 6);
      graphics.lineTo(x + 8, y);
      graphics.lineTo(x - 7, y + 6);
      graphics.lineTo(x - 3, y);
      graphics.close();
      graphics.stroke();
    } else {
      graphics.moveTo(x - 8, y + 4);
      graphics.lineTo(x - 3, y - 4);
      graphics.lineTo(x + 2, y + 4);
      graphics.lineTo(x + 8, y - 4);
      graphics.stroke();
    }
    if (visual.branchShape === 'focus-diamond') {
      graphics.moveTo(x, y + 5);
      graphics.lineTo(x + 5, y);
      graphics.lineTo(x, y - 5);
      graphics.lineTo(x - 5, y);
      graphics.close();
      graphics.stroke();
    } else if (visual.branchShape === 'spread-fork') {
      graphics.moveTo(x - 4, y);
      graphics.lineTo(x + 1, y);
      graphics.lineTo(x + 6, y + 5);
      graphics.moveTo(x + 1, y);
      graphics.lineTo(x + 6, y - 5);
      graphics.stroke();
    } else {
      graphics.circle(x, y, 2.2);
      graphics.fill();
    }
    if (visual.overclockMarker) {
      graphics.strokeColor = new Color(255, 76, 95, 235);
      graphics.lineWidth = 2;
      graphics.circle(x, y, 11);
      graphics.moveTo(x - 4, y + 11);
      graphics.lineTo(x + 4, y + 11);
      graphics.stroke();
    }
  }

  private drawEnemy(graphics: Graphics, enemy: Readonly<EnemySnapshot>): void {
    const presentation = resolveEnemyPresentation(enemy.kind);
    const telegraph = resolveTelegraphReadability(enemy);
    const bodyColor = presentation.colorToken === 'rust'
      ? new Color(202, 93, 43, 255)
      : presentation.colorToken === 'charge'
        ? new Color(161, 72, 197, 255)
        : presentation.colorToken === 'ranged'
          ? new Color(185, 28, 28, 255)
          : presentation.colorToken === 'armored'
            ? new Color(82, 30, 35, 255)
            : presentation.colorToken === 'support'
              ? new Color(88, 28, 135, 255)
              : presentation.colorToken === 'elite'
                ? new Color(134, 45, 153, 255)
                : new Color(75, 32, 92, 255);
    const accentColor = presentation.colorToken === 'rust'
      ? new Color(255, 181, 111, 235)
      : presentation.colorToken === 'support'
        ? new Color(216, 180, 254, 240)
        : presentation.colorToken === 'elite'
          ? new Color(253, 186, 116, 245)
          : new Color(255, 104, 122, 235);
    const activeBody = enemy.phase === 'dash'
      ? new Color(255, 45, 85, 255)
      : enemy.kind === 'boss' && enemy.phase === 'phase-three'
        ? new Color(172, 28, 45, 255)
        : enemy.kind === 'boss' && enemy.phase === 'phase-two'
          ? new Color(127, 29, 29, 255)
          : bodyColor;
    this.drawEnemySilhouette(graphics, enemy, presentation.silhouette, activeBody, accentColor);
    this.drawEnemyArrival(graphics, enemy);

    if (enemy.kind === 'boss' && (enemy.phase === 'phase-two' || enemy.phase === 'phase-three')) {
      graphics.strokeColor = enemy.phase === 'phase-three' ? new Color(255, 72, 72, 220) : new Color(255, 154, 72, 190);
      graphics.lineWidth = 2;
      graphics.circle(enemy.x, enemy.y, enemy.radius + 7);
      if (enemy.phase === 'phase-three') graphics.circle(enemy.x, enemy.y, enemy.radius + 14);
      graphics.stroke();
    }

    if ((enemy.kind === 'charger' || enemy.kind === 'elite') && enemy.phase === 'windup') {
      graphics.strokeColor = new Color(255, 45, 85, 245);
      graphics.lineWidth = 4;
      graphics.circle(enemy.x, enemy.y, enemy.radius + 14);
      graphics.moveTo(enemy.x, enemy.y);
      graphics.lineTo(enemy.telegraphTargetX, enemy.telegraphTargetY);
      graphics.moveTo(enemy.telegraphTargetX - 12, enemy.telegraphTargetY);
      graphics.lineTo(enemy.telegraphTargetX + 12, enemy.telegraphTargetY);
      graphics.moveTo(enemy.telegraphTargetX, enemy.telegraphTargetY - 12);
      graphics.lineTo(enemy.telegraphTargetX, enemy.telegraphTargetY + 12);
      graphics.stroke();
      if (telegraph) {
        graphics.strokeColor = new Color(255, 154, 172, 210);
        graphics.lineWidth = 2;
        graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, 7 + 21 * telegraph.countdownScale);
        graphics.stroke();
      }
    }
    if (enemy.kind === 'support' && enemy.phase === 'summon-windup') {
      graphics.strokeColor = new Color(216, 180, 254, 235);
      graphics.lineWidth = 3;
      graphics.circle(enemy.x, enemy.y, enemy.radius + 10);
      graphics.moveTo(enemy.x, enemy.y);
      graphics.lineTo(enemy.telegraphTargetX, enemy.telegraphTargetY);
      graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, 15);
      graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, 22);
      graphics.stroke();
      if (telegraph) {
        graphics.strokeColor = new Color(238, 210, 255, 220);
        graphics.lineWidth = 2;
        graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, 15 + 19 * telegraph.countdownScale);
        graphics.stroke();
      }
    }
    if (enemy.kind === 'juggernaut' && enemy.phase === 'slam-windup') {
      graphics.fillColor = new Color(255, 45, 85, Math.round(30 + 70 * (telegraph?.completionRatio ?? 0)));
      graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, enemy.telegraphRadius);
      graphics.fill();
      graphics.strokeColor = new Color(255, 45, 85, 240);
      graphics.lineWidth = 4;
      graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, enemy.telegraphRadius);
      graphics.circle(enemy.x, enemy.y, enemy.radius + 12);
      graphics.stroke();
      if (telegraph) {
        graphics.strokeColor = new Color(255, 188, 198, 225);
        graphics.lineWidth = 3;
        graphics.circle(
          enemy.telegraphTargetX,
          enemy.telegraphTargetY,
          Math.max(enemy.radius + 10, enemy.telegraphRadius * telegraph.countdownScale),
        );
        graphics.stroke();
      }
    }
    if (enemy.kind === 'boss' && enemy.telegraphRemaining > 0 && enemy.bossAttackPattern === 'aimed-shot') {
      graphics.strokeColor = new Color(255, 72, 72, 215);
      graphics.lineWidth = 4;
      graphics.moveTo(enemy.x, enemy.y);
      graphics.lineTo(enemy.telegraphTargetX, enemy.telegraphTargetY);
      graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, 18);
      graphics.stroke();
      if (telegraph) {
        graphics.strokeColor = new Color(255, 188, 172, 215);
        graphics.lineWidth = 2;
        graphics.circle(enemy.telegraphTargetX, enemy.telegraphTargetY, 18 + 18 * telegraph.countdownScale);
        graphics.stroke();
      }
    } else if (enemy.kind === 'boss' && enemy.telegraphRemaining > 0 && enemy.bossAttackPattern === 'radial-burst') {
      graphics.strokeColor = new Color(255, 154, 72, 220);
      graphics.lineWidth = 5;
      graphics.circle(enemy.x, enemy.y, enemy.radius + 28);
      graphics.circle(enemy.x, enemy.y, enemy.radius + 48);
      graphics.stroke();
      if (telegraph) {
        graphics.strokeColor = new Color(255, 214, 142, 220);
        graphics.lineWidth = 3;
        graphics.circle(enemy.x, enemy.y, enemy.radius + 28 + 30 * telegraph.countdownScale);
        graphics.stroke();
      }
    }
    const healthRatio = Math.max(0, enemy.hp / enemy.maxHp);
    graphics.fillColor = new Color(42, 30, 35, 230);
    graphics.rect(enemy.x - enemy.radius, enemy.y + enemy.radius + 8, enemy.radius * 2, 4);
    graphics.fill();
    graphics.fillColor = PALETTE.danger;
    graphics.rect(enemy.x - enemy.radius, enemy.y + enemy.radius + 8, enemy.radius * 2 * healthRatio, 4);
    graphics.fill();
  }

  private drawEnemyArrival(graphics: Graphics, enemy: Readonly<EnemySnapshot>): void {
    const arrival = resolveEnemyArrivalPresentation(enemy);
    if (!arrival) return;
    const alpha = Math.round(70 + arrival.remainingRatio * 150);
    const directionX = arrival.inwardX;
    const directionY = arrival.inwardY;
    const perpendicularX = -directionY;
    const perpendicularY = directionX;
    const startDistance = enemy.radius + 17;
    const tipDistance = enemy.radius + 6;
    const startX = enemy.x - directionX * startDistance;
    const startY = enemy.y - directionY * startDistance;
    const tipX = enemy.x - directionX * tipDistance;
    const tipY = enemy.y - directionY * tipDistance;
    graphics.strokeColor = new Color(100, 220, 255, alpha);
    graphics.lineWidth = 2;
    graphics.circle(enemy.x, enemy.y, enemy.radius + 5);
    graphics.moveTo(startX, startY);
    graphics.lineTo(tipX, tipY);
    graphics.moveTo(tipX, tipY);
    graphics.lineTo(tipX - directionX * 5 + perpendicularX * 4, tipY - directionY * 5 + perpendicularY * 4);
    graphics.moveTo(tipX, tipY);
    graphics.lineTo(tipX - directionX * 5 - perpendicularX * 4, tipY - directionY * 5 - perpendicularY * 4);
    graphics.stroke();
  }

  private drawEnemyStack(graphics: Graphics, stack: Readonly<EnemyStackPresentation>): void {
    const pipSpacing = 7;
    const startX = stack.x - ((stack.visiblePips - 1) * pipSpacing) / 2;
    const y = stack.y + stack.radius + 17;
    graphics.fillColor = new Color(203, 225, 235, 220);
    graphics.strokeColor = new Color(100, 220, 255, 205);
    graphics.lineWidth = 1;
    for (let index = 0; index < stack.visiblePips; index++) {
      const x = startX + index * pipSpacing;
      if (stack.overflow && index === stack.visiblePips - 1) {
        graphics.circle(x, y, 3.5);
        graphics.fill();
        graphics.circle(x, y, 5.5);
        graphics.stroke();
      } else {
        graphics.rect(x - 2.5, y - 2.5, 5, 5);
        graphics.fill();
      }
    }
  }

  private drawEnemySilhouette(
    graphics: Graphics,
    enemy: Readonly<EnemySnapshot>,
    silhouette: EnemySilhouette,
    bodyColor: Color,
    accentColor: Color,
  ): void {
    const { x, y, radius: r } = enemy;
    graphics.fillColor = bodyColor;
    graphics.strokeColor = accentColor;
    graphics.lineWidth = silhouette === 'boss-multi-core' ? 4 : 3;
    if (silhouette === 'chaser-jaw') {
      graphics.moveTo(x - r, y);
      graphics.lineTo(x - r * 0.25, y + r);
      graphics.lineTo(x + r, y + r * 0.45);
      graphics.lineTo(x + r * 0.42, y);
      graphics.lineTo(x + r, y - r * 0.45);
      graphics.lineTo(x - r * 0.25, y - r);
      graphics.close();
      graphics.fill();
      graphics.moveTo(x - r * 0.15, y);
      graphics.lineTo(x + r * 0.58, y);
      graphics.stroke();
    } else if (silhouette === 'charger-lance') {
      graphics.moveTo(x, y + r * 1.18);
      graphics.lineTo(x + r * 0.82, y);
      graphics.lineTo(x + r * 0.28, y - r * 0.32);
      graphics.lineTo(x, y - r * 1.18);
      graphics.lineTo(x - r * 0.28, y - r * 0.32);
      graphics.lineTo(x - r * 0.82, y);
      graphics.close();
      graphics.fill();
      graphics.moveTo(x, y + r * 0.72);
      graphics.lineTo(x, y - r * 0.72);
      graphics.stroke();
    } else if (silhouette === 'ranger-tripod') {
      graphics.moveTo(x, y + r * 1.1);
      graphics.lineTo(x + r, y - r * 0.72);
      graphics.lineTo(x - r, y - r * 0.72);
      graphics.close();
      graphics.fill();
      graphics.circle(x, y, r * 0.3);
      graphics.stroke();
      graphics.moveTo(x - r * 0.55, y - r * 0.45);
      graphics.lineTo(x - r * 0.9, y - r);
      graphics.moveTo(x + r * 0.55, y - r * 0.45);
      graphics.lineTo(x + r * 0.9, y - r);
      graphics.stroke();
    } else if (silhouette === 'juggernaut-block') {
      graphics.rect(x - r, y - r, r * 2, r * 2);
      graphics.fill();
      graphics.rect(x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8);
      graphics.stroke();
      graphics.rect(x - r * 0.48, y - r * 0.48, r * 0.96, r * 0.96);
      graphics.stroke();
    } else if (silhouette === 'support-antenna') {
      graphics.moveTo(x, y + r);
      graphics.lineTo(x + r * 0.86, y + r * 0.5);
      graphics.lineTo(x + r * 0.86, y - r * 0.5);
      graphics.lineTo(x, y - r);
      graphics.lineTo(x - r * 0.86, y - r * 0.5);
      graphics.lineTo(x - r * 0.86, y + r * 0.5);
      graphics.close();
      graphics.fill();
      graphics.moveTo(x - r * 0.45, y + r * 0.55);
      graphics.lineTo(x - r * 0.88, y + r * 1.12);
      graphics.moveTo(x + r * 0.45, y + r * 0.55);
      graphics.lineTo(x + r * 0.88, y + r * 1.12);
      graphics.stroke();
      graphics.circle(x - r * 0.88, y + r * 1.12, 2.5);
      graphics.circle(x + r * 0.88, y + r * 1.12, 2.5);
      graphics.fill();
    } else if (silhouette === 'elite-crown') {
      for (let index = 0; index < 8; index++) {
        const angle = Math.PI / 8 + (Math.PI * 2 * index) / 8;
        const px = x + Math.cos(angle) * r;
        const py = y + Math.sin(angle) * r;
        if (index === 0) graphics.moveTo(px, py);
        else graphics.lineTo(px, py);
      }
      graphics.close();
      graphics.fill();
      graphics.moveTo(x - r * 0.62, y + r * 0.62);
      graphics.lineTo(x - r * 0.38, y + r * 1.22);
      graphics.lineTo(x, y + r * 0.82);
      graphics.lineTo(x + r * 0.38, y + r * 1.22);
      graphics.lineTo(x + r * 0.62, y + r * 0.62);
      graphics.stroke();
      graphics.circle(x, y, r * 0.5);
      graphics.stroke();
    } else {
      for (let index = 0; index < 8; index++) {
        const angle = (Math.PI * 2 * index) / 8;
        const side = Math.PI / 18;
        graphics.moveTo(x + Math.cos(angle - side) * r * 0.78, y + Math.sin(angle - side) * r * 0.78);
        graphics.lineTo(x + Math.cos(angle) * r * 1.2, y + Math.sin(angle) * r * 1.2);
        graphics.lineTo(x + Math.cos(angle + side) * r * 0.78, y + Math.sin(angle + side) * r * 0.78);
        graphics.close();
        graphics.fill();
      }
      graphics.circle(x, y, r * 0.82);
      graphics.fill();
      graphics.circle(x, y, r * 0.54);
      graphics.stroke();
      graphics.circle(x, y, r + 11);
      graphics.stroke();
    }
  }

  private drawProjectile(graphics: Graphics, projectile: Readonly<ProjectileSnapshot>, threatUrgency: 'urgent' | 'active' | null): void {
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
    if (threatUrgency) {
      const urgent = threatUrgency === 'urgent';
      graphics.strokeColor = urgent ? new Color(255, 45, 85, 245) : new Color(251, 191, 36, 205);
      graphics.lineWidth = urgent ? 3 : 2;
      graphics.circle(projectile.x, projectile.y, projectile.radius + (urgent ? 10 : 7));
      if (urgent) graphics.circle(projectile.x, projectile.y, projectile.radius + 15);
      graphics.stroke();
    }
  }

  private drawDrop(graphics: Graphics, drop: Readonly<DropSnapshot>, healingAvailable: boolean): void {
    const presentation = resolveDropPresentation(drop.kind);
    const color = this.resolveDropColor(presentation.colorToken, 255);
    const available = drop.kind !== 'healing' || healingAvailable;
    graphics.fillColor = new Color(color.r, color.g, color.b, available ? 220 : 72);
    graphics.strokeColor = new Color(color.r, color.g, color.b, available ? 255 : 105);
    graphics.lineWidth = 2;
    if (presentation.shape === 'diamond') {
      graphics.moveTo(drop.x, drop.y + presentation.radius + 2);
      graphics.lineTo(drop.x + presentation.radius, drop.y);
      graphics.lineTo(drop.x, drop.y - presentation.radius - 2);
      graphics.lineTo(drop.x - presentation.radius, drop.y);
      graphics.close();
      graphics.fill();
      graphics.stroke();
    } else if (presentation.shape === 'medical-cross') {
      graphics.circle(drop.x, drop.y, presentation.radius);
      graphics.fill();
      graphics.circle(drop.x, drop.y, presentation.radius + 4);
      graphics.stroke();
      graphics.lineWidth = 2;
      graphics.moveTo(drop.x - 4, drop.y);
      graphics.lineTo(drop.x + 4, drop.y);
      graphics.moveTo(drop.x, drop.y - 4);
      graphics.lineTo(drop.x, drop.y + 4);
      graphics.stroke();
    } else if (presentation.shape === 'equipment-crate') {
      graphics.roundRect(drop.x - 12, drop.y - 9, 24, 18, 3);
      graphics.fill();
      graphics.stroke();
      graphics.moveTo(drop.x - 12, drop.y + 3);
      graphics.lineTo(drop.x + 12, drop.y + 3);
      graphics.moveTo(drop.x, drop.y - 9);
      graphics.lineTo(drop.x, drop.y + 3);
      graphics.stroke();
      graphics.circle(drop.x, drop.y - 2, 2);
      graphics.stroke();
    } else {
      graphics.moveTo(drop.x - 7, drop.y + 12);
      graphics.lineTo(drop.x + 7, drop.y + 12);
      graphics.lineTo(drop.x + 12, drop.y + 6);
      graphics.lineTo(drop.x + 12, drop.y - 6);
      graphics.lineTo(drop.x + 7, drop.y - 12);
      graphics.lineTo(drop.x - 7, drop.y - 12);
      graphics.lineTo(drop.x - 12, drop.y - 6);
      graphics.lineTo(drop.x - 12, drop.y + 6);
      graphics.close();
      graphics.fill();
      graphics.stroke();
      graphics.moveTo(drop.x - 8, drop.y + 5);
      graphics.lineTo(drop.x + 8, drop.y + 5);
      graphics.moveTo(drop.x - 8, drop.y - 5);
      graphics.lineTo(drop.x + 8, drop.y - 5);
      graphics.stroke();
    }
    if (presentation.highValue) {
      graphics.strokeColor = new Color(color.r, color.g, color.b, 145);
      graphics.lineWidth = 1;
      graphics.circle(drop.x, drop.y, presentation.radius + 8);
      graphics.stroke();
    }
  }

  private drawOrbitBlades(graphics: Graphics, blades: readonly OrbitBladeSnapshot[]): void {
    for (const blade of blades) {
      const visual = resolveEquipmentVisual({ equipmentId: 'star-ring-blade', specialization: blade.specialization, overclocked: blade.overclocked });
      const color = this.resolveEquipmentVisualColor(visual?.colorToken ?? 'neutral', 255);
      graphics.fillColor = color;
      graphics.moveTo(blade.x, blade.y + STAR_RING_BLADE.bladeRadius);
      graphics.lineTo(blade.x + 8, blade.y - 8);
      graphics.lineTo(blade.x, blade.y - 3);
      graphics.lineTo(blade.x - 8, blade.y - 8);
      graphics.close();
      graphics.fill();
      graphics.strokeColor = blade.overclocked ? new Color(255, 76, 95, 235) : new Color(255, 247, 190, 190);
      graphics.lineWidth = blade.specialization === 'a' ? 3 : 2;
      graphics.circle(blade.x, blade.y, STAR_RING_BLADE.bladeRadius + 4);
      graphics.stroke();
      if (blade.specialization === 'b') {
        graphics.moveTo(blade.x - 9, blade.y);
        graphics.lineTo(blade.x + 9, blade.y);
        graphics.stroke();
      }
    }
  }

  private drawCombatTarget(graphics: Graphics, target: Readonly<CombatTargetPresentation>): void {
    const { enemy, radiusPadding, bracketLength } = target;
    const radius = enemy.radius + radiusPadding;
    graphics.strokeColor = target.colorToken === 'hunter'
      ? new Color(255, 194, 96, 235)
      : new Color(103, 232, 249, 205);
    graphics.lineWidth = 2;
    for (const horizontal of [-1, 1]) {
      for (const vertical of [-1, 1]) {
        graphics.moveTo(enemy.x + horizontal * radius, enemy.y + vertical * (radius - bracketLength));
        graphics.lineTo(enemy.x + horizontal * radius, enemy.y + vertical * radius);
        graphics.lineTo(enemy.x + horizontal * (radius - bracketLength), enemy.y + vertical * radius);
      }
    }
    graphics.stroke();
    if (target.mode === 'hunter-lock' && (target.focusProgress ?? 0) > 0) {
      graphics.strokeColor = new Color(255, 224, 142, 225);
      graphics.lineWidth = 3;
      graphics.arc(
        enemy.x,
        enemy.y,
        radius + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * (target.focusProgress ?? 0),
        false,
      );
      graphics.stroke();
    }
  }

  private drawTurret(graphics: Graphics, turret: Readonly<TurretSnapshot>): void {
    const visual = resolveEquipmentVisual({ equipmentId: 'sentry-node', specialization: turret.specialization, overclocked: turret.overclocked });
    const scale = turret.specialization === 'a' ? 1.22 : turret.specialization === 'b' ? 0.78 : 1;
    const halfWidth = 15 * scale;
    const halfHeight = 10 * scale;
    graphics.fillColor = this.resolveEquipmentVisualColor(visual?.colorToken ?? 'neutral', 205);
    graphics.rect(turret.x - halfWidth, turret.y - halfHeight, halfWidth * 2, halfHeight * 2);
    graphics.fill();
    graphics.strokeColor = this.resolveEquipmentVisualColor(visual?.colorToken ?? 'neutral', 255);
    graphics.lineWidth = turret.overclocked ? 4 : 3;
    graphics.moveTo(turret.x, turret.y + 6);
    graphics.lineTo(turret.x + 22, turret.y + 14);
    graphics.moveTo(turret.x - 11, turret.y - 10);
    graphics.lineTo(turret.x - 18, turret.y - 18);
    graphics.moveTo(turret.x + 11, turret.y - 10);
    graphics.lineTo(turret.x + 18, turret.y - 18);
    graphics.stroke();
    if (turret.specialization === 'b') {
      graphics.circle(turret.x - 9, turret.y + 3, 2.5);
      graphics.circle(turret.x + 9, turret.y + 3, 2.5);
      graphics.fill();
    } else if (turret.specialization === 'a') {
      graphics.rect(turret.x - 6, turret.y - 4, 12, 8);
      graphics.stroke();
    }
  }

  private resolveEquipmentVisualColor(token: EquipmentVisualColorToken, alpha: number): Color {
    return token === 'specialization-a'
      ? new Color(251, 191, 36, alpha)
      : token === 'specialization-b'
        ? new Color(34, 211, 238, alpha)
        : token === 'overclock'
          ? new Color(255, 76, 95, alpha)
          : new Color(196, 181, 253, alpha);
  }

  private resolveDropColor(token: DropColorToken, alpha: number): Color {
    const color = token === 'experience'
      ? PALETTE.cyan
      : token === 'healing'
        ? PALETTE.green
        : token === 'equipment'
          ? PALETTE.emberBright
          : PALETTE.violet;
    return new Color(color.r, color.g, color.b, alpha);
  }

  private drawPickupGlyph(graphics: Graphics, shape: DropShape, x: number, y: number, radius: number): void {
    if (shape === 'diamond') {
      graphics.moveTo(x, y + radius);
      graphics.lineTo(x + radius, y);
      graphics.lineTo(x, y - radius);
      graphics.lineTo(x - radius, y);
      graphics.close();
      graphics.fill();
      graphics.stroke();
    } else if (shape === 'medical-cross') {
      graphics.circle(x, y, radius);
      graphics.fill();
      graphics.stroke();
      const arm = radius * 0.58;
      graphics.moveTo(x - arm, y);
      graphics.lineTo(x + arm, y);
      graphics.moveTo(x, y - arm);
      graphics.lineTo(x, y + arm);
      graphics.stroke();
    } else if (shape === 'equipment-crate') {
      graphics.roundRect(x - radius, y - radius * 0.72, radius * 2, radius * 1.44, Math.max(1, radius * 0.2));
      graphics.fill();
      graphics.stroke();
      graphics.moveTo(x - radius, y);
      graphics.lineTo(x + radius, y);
      graphics.stroke();
    } else {
      for (let index = 0; index < 8; index++) {
        const angle = Math.PI / 8 + index * Math.PI / 4;
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        if (index === 0) graphics.moveTo(px, py);
        else graphics.lineTo(px, py);
      }
      graphics.close();
      graphics.fill();
      graphics.stroke();
    }
  }

  private drawImpacts(graphics: Graphics): void {
    for (const impact of this.impacts) {
      const progress = 1 - impact.life / impact.maxLife;
      graphics.strokeColor = impact.color;
      graphics.lineWidth = impact.kind === 'fracture-blast' ? 4 : 3;
      if (impact.kind === 'pickup' && impact.pickupShape) {
        const easedProgress = 1 - (1 - progress) ** 2;
        const pickupX = impact.x + (impact.targetX - impact.x) * easedProgress;
        const pickupY = impact.y + (impact.targetY - impact.y) * easedProgress;
        const opacity = Math.max(0, 1 - progress * 0.72);
        const scale = Math.max(0.34, 1 - progress * 0.56);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(235 * opacity));
        graphics.fillColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(175 * opacity));
        graphics.lineWidth = 2;
        graphics.circle(impact.x, impact.y, Math.max(2, impact.radius * (1 - progress)));
        graphics.stroke();
        this.drawPickupGlyph(graphics, impact.pickupShape, pickupX, pickupY, Math.max(3, impact.radius * scale));
      } else if (impact.kind === 'heal-wave') {
        const opacity = Math.max(0, 1 - progress);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(230 * opacity));
        graphics.lineWidth = 3;
        graphics.circle(impact.x, impact.y, 10 + impact.radius * progress);
        graphics.circle(impact.x, impact.y, 6 + impact.radius * progress * 0.62);
        graphics.moveTo(impact.x - 7, impact.y);
        graphics.lineTo(impact.x + 7, impact.y);
        graphics.moveTo(impact.x, impact.y - 7);
        graphics.lineTo(impact.x, impact.y + 7);
        graphics.stroke();
      } else if (impact.kind === 'skill-repair') {
        const opacity = Math.max(0, 1 - progress);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(240 * opacity));
        graphics.lineWidth = 3;
        graphics.circle(impact.x, impact.y, 12 + impact.radius * progress);
        graphics.moveTo(impact.x - 9, impact.y);
        graphics.lineTo(impact.x + 9, impact.y);
        graphics.moveTo(impact.x, impact.y - 9);
        graphics.lineTo(impact.x, impact.y + 9);
        graphics.stroke();
      } else if (impact.kind === 'critical-activation') {
        const opacity = Math.max(0, 1 - progress);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(245 * opacity));
        graphics.lineWidth = 4;
        graphics.circle(impact.x, impact.y, impact.radius * (1 - progress * 0.45));
        for (let index = 0; index < 6; index++) {
          const angle = index * Math.PI / 3;
          const outer = impact.radius * (1.15 - progress * 0.35);
          const inner = impact.radius * (0.72 - progress * 0.16);
          graphics.moveTo(impact.x + Math.cos(angle) * outer, impact.y + Math.sin(angle) * outer);
          graphics.lineTo(impact.x + Math.cos(angle) * inner, impact.y + Math.sin(angle) * inner);
        }
        graphics.stroke();
      } else if (impact.kind === 'rule-ready') {
        const opacity = Math.max(0, 1 - progress);
        const radius = impact.radius * (0.72 + progress * 0.28);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(245 * opacity));
        graphics.lineWidth = 3;
        graphics.circle(impact.x, impact.y, radius);
        graphics.circle(impact.x, impact.y, radius * 0.68);
        for (let index = 0; index < 4; index++) {
          const angle = Math.PI / 4 + index * Math.PI / 2;
          graphics.moveTo(impact.x + Math.cos(angle) * radius * 0.78, impact.y + Math.sin(angle) * radius * 0.78);
          graphics.lineTo(impact.x + Math.cos(angle) * radius * 1.12, impact.y + Math.sin(angle) * radius * 1.12);
        }
        graphics.stroke();
      } else if (impact.kind === 'level-up') {
        const opacity = Math.max(0, 1 - progress);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(240 * opacity));
        graphics.lineWidth = 3;
        graphics.circle(impact.x, impact.y, 18 + impact.radius * progress);
        graphics.circle(impact.x, impact.y, 10 + impact.radius * progress * 0.62);
        for (const offset of [-16, 0, 16]) {
          const rise = progress * 24;
          graphics.moveTo(impact.x + offset - 6, impact.y + 18 + rise);
          graphics.lineTo(impact.x + offset, impact.y + 25 + rise);
          graphics.lineTo(impact.x + offset + 6, impact.y + 18 + rise);
        }
        graphics.stroke();
      } else if (impact.kind === 'hit-spark') {
        const opacity = Math.max(0, 1 - progress);
        const radius = impact.radius * (0.3 + progress * 0.85);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(245 * opacity));
        graphics.lineWidth = impact.lineWidth ?? 2;
        graphics.circle(impact.x, impact.y, radius * 0.5);
        for (let index = 0; index < (impact.rayCount ?? 4); index++) {
          const angle = Math.PI / 4 + index * Math.PI * 2 / (impact.rayCount ?? 4);
          graphics.moveTo(impact.x + Math.cos(angle) * radius * 0.52, impact.y + Math.sin(angle) * radius * 0.52);
          graphics.lineTo(impact.x + Math.cos(angle) * radius, impact.y + Math.sin(angle) * radius);
        }
        graphics.stroke();
      } else if (impact.kind === 'kill-burst') {
        const opacity = Math.max(0, 1 - progress);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(250 * opacity));
        graphics.lineWidth = impact.lineWidth ?? 4;
        for (let index = 0; index < (impact.ringCount ?? 2); index++) {
          const ringScale = (index + 1) / (impact.ringCount ?? 2);
          graphics.circle(impact.x, impact.y, impact.radius * ringScale * (0.35 + progress * 0.8));
        }
        for (let index = 0; index < (impact.rayCount ?? 8); index++) {
          const angle = index * Math.PI * 2 / (impact.rayCount ?? 8);
          const inner = impact.radius * (0.28 + progress * 0.28);
          const outer = impact.radius * (0.72 + progress * 0.5);
          graphics.moveTo(impact.x + Math.cos(angle) * inner, impact.y + Math.sin(angle) * inner);
          graphics.lineTo(impact.x + Math.cos(angle) * outer, impact.y + Math.sin(angle) * outer);
        }
        graphics.stroke();
      } else if (impact.kind === 'elite-arrival') {
        const opacity = Math.max(0, 1 - progress);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(245 * opacity));
        graphics.lineWidth = 4;
        for (const radiusScale of [0.46, 0.72, 1]) {
          const radius = impact.radius * radiusScale * (0.45 + progress * 0.55);
          for (let index = 0; index < 8; index++) {
            const angle = Math.PI / 8 + index * Math.PI / 4;
            const px = impact.x + Math.cos(angle) * radius;
            const py = impact.y + Math.sin(angle) * radius;
            if (index === 0) graphics.moveTo(px, py);
            else graphics.lineTo(px, py);
          }
          graphics.close();
          graphics.stroke();
        }
      } else if (impact.kind === 'boss-transition') {
        const opacity = Math.max(0, 1 - progress);
        graphics.strokeColor = new Color(impact.color.r, impact.color.g, impact.color.b, Math.round(245 * opacity));
        graphics.lineWidth = 4;
        for (const radiusScale of [0.42, 0.7, 1]) {
          const radius = impact.radius * radiusScale * (0.38 + progress * 0.62);
          graphics.circle(impact.x, impact.y, radius);
        }
        for (let index = 0; index < 8; index++) {
          const angle = Math.PI / 8 + index * Math.PI / 4;
          const inner = impact.radius * (0.5 + progress * 0.18);
          const outer = impact.radius * (0.82 + progress * 0.18);
          graphics.moveTo(impact.x + Math.cos(angle) * inner, impact.y + Math.sin(angle) * inner);
          graphics.lineTo(impact.x + Math.cos(angle) * outer, impact.y + Math.sin(angle) * outer);
        }
        graphics.stroke();
      } else if (impact.kind === 'pulse-wave') {
        graphics.circle(impact.x, impact.y, Math.max(8, impact.radius * progress));
        graphics.circle(impact.x, impact.y, Math.max(4, impact.radius * progress * 0.72));
        graphics.stroke();
      } else if (impact.kind === 'fracture-blast') {
        graphics.circle(impact.x, impact.y, Math.max(10, impact.radius * (0.35 + progress * 0.65)));
        graphics.circle(impact.x, impact.y, Math.max(6, impact.radius * (0.18 + progress * 0.42)));
        graphics.stroke();
      } else if (impact.kind === 'flame-cone') {
        const angle = Math.atan2(impact.targetY - impact.y, impact.targetX - impact.x);
        const length = Math.sqrt((impact.targetX - impact.x) ** 2 + (impact.targetY - impact.y) ** 2) * (0.75 + progress * 0.25);
        graphics.moveTo(impact.x, impact.y);
        graphics.lineTo(impact.x + Math.cos(angle - impact.radius) * length, impact.y + Math.sin(angle - impact.radius) * length);
        graphics.moveTo(impact.x, impact.y);
        graphics.lineTo(impact.x + Math.cos(angle) * length, impact.y + Math.sin(angle) * length);
        graphics.moveTo(impact.x, impact.y);
        graphics.lineTo(impact.x + Math.cos(angle + impact.radius) * length, impact.y + Math.sin(angle + impact.radius) * length);
        graphics.arc(impact.x, impact.y, length, angle - impact.radius, angle + impact.radius, false);
        graphics.stroke();
      } else if (impact.kind === 'arc-discharge') {
        const segments = 6;
        graphics.moveTo(impact.x, impact.y);
        for (let index = 1; index <= segments; index++) {
          const t = index / segments;
          const offset = index === segments ? 0 : (index % 2 === 0 ? -1 : 1) * 6;
          const dx = impact.targetX - impact.x;
          const dy = impact.targetY - impact.y;
          const length = Math.sqrt(dx * dx + dy * dy) || 1;
          graphics.lineTo(impact.x + dx * t + (-dy / length) * offset, impact.y + dy * t + (dx / length) * offset);
        }
        graphics.stroke();
      } else {
        graphics.circle(impact.x, impact.y, impact.radius * (0.6 + progress));
        graphics.stroke();
      }
    }
  }

  private resolveCombatHitColor(token: CombatHitColorToken): Color {
    if (token === 'kill') return PALETTE.emberBright;
    if (token === 'heavy') return new Color(255, 184, 92, 240);
    return new Color(255, 244, 160, 230);
  }

  private drawCombatPanels(graphics: Graphics, snapshot: AppSnapshot): void {
    graphics.fillColor = new Color(8, 12, 21, 205);
    graphics.rect(-456, 104, 570, 152);
    graphics.fill();
    graphics.strokeColor = PALETTE.line;
    graphics.lineWidth = 1;
    graphics.rect(-456, 104, 570, 152);
    graphics.stroke();
    graphics.fillColor = new Color(8, 12, 21, 190);
    graphics.rect(130, 98, 326, 158);
    graphics.fill();
    graphics.strokeColor = PALETTE.lineCool;
    graphics.rect(130, 98, 326, 158);
    graphics.stroke();
    const combat = snapshot.combat;
    if (!combat) return;
    const objective = resolveCombatObjective(combat, snapshot.mode);
    graphics.fillColor = new Color(35, 27, 31, 235);
    graphics.rect(146, 154, 292, 7);
    graphics.fill();
    graphics.fillColor = objective.urgency === 'resolved'
      ? PALETTE.green
      : objective.urgency === 'critical'
        ? PALETTE.danger
        : objective.kind === 'boss' ? PALETTE.ember : PALETTE.cyan;
    graphics.rect(146, 154, 292 * objective.progress, 7);
    graphics.fill();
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
