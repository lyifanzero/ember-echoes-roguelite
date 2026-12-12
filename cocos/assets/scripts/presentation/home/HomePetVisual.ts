import { Color, type Graphics } from 'cc';
import type { PetId } from '../../core/contracts/ids';
import type { HomeRuntimeSnapshot } from '../../core/contracts/snapshots';
import type { HomePetAnimationPose } from '../../core/home/HomePetAnimation';
import { PALETTE } from '../UiKit';

export interface HomePetVisualPoint {
  x: number;
  y: number;
}

export function projectHomePetVisual(x: number, y: number, pose: HomePetAnimationPose): HomePetVisualPoint {
  return { x: x + pose.lean * 12, y: y + pose.offsetY };
}

export function drawHomePetVisual(
  graphics: Graphics,
  pet: HomeRuntimeSnapshot['pet'],
  pose: HomePetAnimationPose,
  baseX: number,
  baseY: number,
  projectionScale: number,
): void {
  const visual = projectHomePetVisual(baseX, baseY, pose);
  const color = petColor(pet.petId);
  const scale = projectionScale;
  const width = 19 * scale * pose.scaleX;
  const height = 20 * scale * pose.scaleY;
  const sleeping = pose.resolvedState === 'sleep';

  graphics.fillColor = new Color(4, 8, 12, 110);
  graphics.ellipse(visual.x, baseY - 13 * scale, sleeping ? width * 1.45 : width * 1.05, 5 * scale);
  graphics.fill();

  if (pose.pulse > 0) {
    graphics.strokeColor = new Color(color.r, color.g, color.b, Math.round(70 + pose.pulse * 100));
    graphics.lineWidth = 2 + pose.pulse * 2;
    graphics.circle(visual.x, visual.y + 2, 25 + pose.pulse * 12);
    graphics.stroke();
  }

  drawTail(graphics, pet.petId, pose, visual.x, visual.y, scale, color);
  graphics.fillColor = new Color(12, 19, 26, 248);
  if (sleeping) graphics.ellipse(visual.x, visual.y, width * 1.35, height * 0.82);
  else graphics.ellipse(visual.x, visual.y, width, height);
  graphics.fill();
  graphics.strokeColor = color;
  graphics.lineWidth = 3;
  if (sleeping) graphics.ellipse(visual.x, visual.y, width * 1.35, height * 0.82);
  else graphics.ellipse(visual.x, visual.y, width, height);
  graphics.stroke();

  if (sleeping) {
    drawClosedEyes(graphics, visual.x, visual.y, scale, color);
    drawSleepBubbles(graphics, visual.x + width, visual.y + height * 0.2, pose.frameIndex, color);
    return;
  }

  drawSpeciesFeatures(graphics, pet.petId, pose, visual.x, visual.y, scale, width, height, color);
  if (pose.resolvedState === 'walk') drawFeet(graphics, visual.x, visual.y, scale, pose.frameIndex, color);
  if (pose.resolvedState === 'observe') drawObserveCue(graphics, pose, visual.x, visual.y, scale);
  if (pose.resolvedState === 'play') drawPlayCue(graphics, pose, visual.x, visual.y, scale, color);
  if (pose.resolvedState === 'listen') drawListenCue(graphics, pose, visual.x, visual.y, scale, color);
}

function drawSpeciesFeatures(
  graphics: Graphics,
  petId: PetId,
  pose: HomePetAnimationPose,
  x: number,
  y: number,
  scale: number,
  width: number,
  height: number,
  color: Color,
): void {
  const headShift = pose.direction === 'side' ? (pose.flipX ? -2.5 : 2.5) * scale : 0;
  graphics.fillColor = color;
  if (petId === 'cat-scout') {
    graphics.moveTo(x - width * 0.72, y + height * 0.55);
    graphics.lineTo(x - width * 0.5, y + height * 1.25);
    graphics.lineTo(x - width * 0.12, y + height * 0.66);
    graphics.close();
    graphics.moveTo(x + width * 0.72, y + height * 0.55);
    graphics.lineTo(x + width * 0.5, y + height * 1.25);
    graphics.lineTo(x + width * 0.12, y + height * 0.66);
    graphics.close();
    graphics.fill();
  } else if (petId === 'dog-warden') {
    graphics.ellipse(x - width * 0.72, y + height * 0.62, width * 0.28, height * 0.65);
    graphics.ellipse(x + width * 0.72, y + height * 0.62, width * 0.28, height * 0.65);
    graphics.fill();
  } else {
    graphics.ellipse(x - width * 0.36, y + height * 1.2, width * 0.22, height * 0.85);
    graphics.ellipse(x + width * 0.36, y + height * 1.2, width * 0.22, height * 0.85);
    graphics.fill();
  }
  if (pose.eyesClosed) {
    drawClosedEyes(graphics, x + headShift, y, scale, color);
    return;
  }
  const gazeX = pose.direction === 'side' ? (pose.flipX ? -2 : 2) * scale : 0;
  const gazeY = pose.direction === 'up' ? 2 * scale : pose.direction === 'down' ? -2 * scale : 0;
  graphics.fillColor = new Color(224, 244, 247, 255);
  graphics.circle(x - 6 * scale + headShift, y + 4 * scale, 3.2 * scale);
  graphics.circle(x + 6 * scale + headShift, y + 4 * scale, 3.2 * scale);
  graphics.fill();
  graphics.fillColor = new Color(20, 28, 34, 255);
  graphics.circle(x - 6 * scale + headShift + gazeX, y + 4 * scale + gazeY, 1.6 * scale);
  graphics.circle(x + 6 * scale + headShift + gazeX, y + 4 * scale + gazeY, 1.6 * scale);
  graphics.fill();
}

function drawClosedEyes(graphics: Graphics, x: number, y: number, scale: number, color: Color): void {
  graphics.strokeColor = color;
  graphics.lineWidth = 2;
  graphics.moveTo(x - 10 * scale, y + 4 * scale);
  graphics.lineTo(x - 3 * scale, y + 2 * scale);
  graphics.moveTo(x + 3 * scale, y + 2 * scale);
  graphics.lineTo(x + 10 * scale, y + 4 * scale);
  graphics.stroke();
}

function drawTail(graphics: Graphics, petId: PetId, pose: HomePetAnimationPose, x: number, y: number, scale: number, color: Color): void {
  const side = pose.flipX ? 1 : -1;
  graphics.strokeColor = color;
  graphics.lineWidth = petId === 'dog-warden' ? 5 : 3;
  graphics.moveTo(x + side * 15 * scale, y - 4 * scale);
  graphics.lineTo(x + side * (25 + Math.abs(pose.lean) * 20) * scale, y + (pose.frameIndex % 2 === 0 ? 7 : 11) * scale);
  graphics.stroke();
}

function drawFeet(graphics: Graphics, x: number, y: number, scale: number, frameIndex: number, color: Color): void {
  const stride = frameIndex % 2 === 0 ? 5 : -5;
  graphics.strokeColor = color;
  graphics.lineWidth = 3;
  graphics.moveTo(x - 7 * scale, y - 16 * scale);
  graphics.lineTo(x + (-7 + stride) * scale, y - 20 * scale);
  graphics.moveTo(x + 7 * scale, y - 16 * scale);
  graphics.lineTo(x + (7 - stride) * scale, y - 20 * scale);
  graphics.stroke();
}

function drawObserveCue(graphics: Graphics, pose: HomePetAnimationPose, x: number, y: number, scale: number): void {
  const direction = pose.direction === 'side' && pose.flipX ? -1 : 1;
  graphics.strokeColor = PALETTE.cyanSoft;
  graphics.lineWidth = 2;
  graphics.moveTo(x + direction * 17 * scale, y + 8 * scale);
  graphics.lineTo(x + direction * 34 * scale, y + 15 * scale);
  graphics.stroke();
}

function drawPlayCue(graphics: Graphics, pose: HomePetAnimationPose, x: number, y: number, scale: number, color: Color): void {
  const direction = pose.flipX ? -1 : 1;
  const angle = (pose.frameIndex / Math.max(1, pose.frameCount)) * Math.PI * 2;
  const centerX = x + direction * 25 * scale;
  const centerY = y - 8 * scale;
  const ballX = centerX + Math.cos(angle) * 10 * scale;
  const ballY = centerY + Math.sin(angle) * 5 * scale;
  graphics.strokeColor = new Color(color.r, color.g, color.b, 120);
  graphics.lineWidth = 1.5;
  graphics.ellipse(centerX, centerY, 12 * scale, 6 * scale);
  graphics.stroke();
  graphics.fillColor = PALETTE.emberBright;
  graphics.circle(ballX, ballY, 4 * scale);
  graphics.fill();
  graphics.strokeColor = PALETTE.cyanSoft;
  graphics.lineWidth = 2;
  graphics.moveTo(x + direction * 11 * scale, y - 2 * scale);
  graphics.lineTo(ballX, ballY);
  graphics.stroke();
}

function drawListenCue(graphics: Graphics, pose: HomePetAnimationPose, x: number, y: number, scale: number, color: Color): void {
  const direction = pose.flipX ? -1 : 1;
  const phase = pose.frameIndex / Math.max(1, pose.frameCount - 1);
  const originX = x + direction * 18 * scale;
  const originY = y + 8 * scale;
  graphics.strokeColor = new Color(color.r, color.g, color.b, Math.round(120 + phase * 100));
  graphics.lineWidth = 2;
  for (const radius of [7, 13, 19]) {
    const adjusted = (radius + phase * 3) * scale;
    graphics.arc(originX, originY, adjusted, direction > 0 ? -0.72 : Math.PI - 0.72, direction > 0 ? 0.72 : Math.PI + 0.72, direction < 0);
  }
  graphics.stroke();
}

function drawSleepBubbles(graphics: Graphics, x: number, y: number, frameIndex: number, color: Color): void {
  graphics.strokeColor = new Color(color.r, color.g, color.b, 150);
  graphics.lineWidth = 2;
  graphics.circle(x, y, 2 + frameIndex * 0.35);
  graphics.circle(x + 7, y + 7, 3 + frameIndex * 0.25);
  graphics.stroke();
}

function petColor(petId: PetId): Color {
  return petId === 'cat-scout' ? PALETTE.emberBright : petId === 'dog-warden' ? PALETTE.cyanSoft : PALETTE.green;
}
