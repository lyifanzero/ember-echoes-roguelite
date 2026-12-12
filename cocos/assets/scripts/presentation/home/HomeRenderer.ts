import { Color, Graphics, type Node } from 'cc';
import { FURNITURE, TAILWAKE_HABITAT, findHomePetAnimation, findHomeRoomStyle } from '../../content/content-registry';
import type { FurnitureInstanceId, PetId } from '../../core/contracts/ids';
import type { HomeRuntimeSnapshot } from '../../core/contracts/snapshots';
import { buildHomeSceneFrame, HOME_VIEWPORT, projectGridCell, projectHomeFurniture, projectRoomPoint, projectWallAnchor, type HomeViewMode } from '../../core/home/HomeSceneProjection';
import { PALETTE } from '../UiKit';
import { layoutHomeBubbles, type HomeBubbleFrame } from './HomeBubble';
import { resolveHomePetAnimation } from '../../core/home/HomePetAnimation';
import { drawHomePetVisual, projectHomePetVisual } from './HomePetVisual';
import { HomePetSpriteAdapter } from './HomePetSpriteAdapter';
import { resolveHomeTrophyVisual, type HomeTrophyColor, type HomeTrophyVisualStyle } from '../../core/home/HomeTrophyVisual';
import type { HomeFurnitureInteraction } from '../../core/contracts/content-schema';
import { resolveHomeDialogues } from '../../core/home/HomeDialogue';

export class HomeRenderer {
  private readonly petSprites = new Map<PetId, HomePetSpriteAdapter>();
  private spriteParent: Node | null = null;

  public attach(parent: Node): void {
    this.spriteParent = parent;
    for (const sprite of this.petSprites.values()) sprite.attach(parent);
  }

  public reset(): void {}

  public clear(graphics: Graphics): void {
    graphics.clear();
    for (const sprite of this.petSprites.values()) sprite.hide();
  }

  public renderFrame(
    graphics: Graphics,
    home: HomeRuntimeSnapshot,
    _deltaSeconds: number,
    viewMode: HomeViewMode,
    selectedInstanceId: FurnitureInstanceId | null,
  ): void {
    graphics.clear();
    this.drawRoom(graphics, home, viewMode);
    const frame = buildHomeSceneFrame(home, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, viewMode);
    for (const furniture of frame.placements) {
      const selected = furniture.placement.instanceId === selectedInstanceId;
      const interaction = home.interactions.find((candidate) => candidate.furnitureInstanceId === furniture.placement.instanceId && candidate.available);
      const fill = interaction?.status === 'occupied'
        ? new Color(29, 94, 72, 248)
        : interaction?.status === 'reserved'
          ? new Color(91, 68, 31, 248)
          : furniture.definition.category === 'pet-interactive'
        ? new Color(20, 74, 76, 245)
        : furniture.definition.category === 'display'
          ? new Color(88, 52, 30, 245)
          : new Color(57, 52, 50, 245);
      graphics.fillColor = fill;
      graphics.roundRect(furniture.x - furniture.width / 2, furniture.y - furniture.height / 2, furniture.width, furniture.height, 5);
      graphics.fill();
      graphics.strokeColor = selected
        ? PALETTE.emberBright
        : interaction?.status === 'occupied'
          ? PALETTE.green
          : interaction?.status === 'reserved'
            ? PALETTE.emberBright
            : furniture.definition.interaction ? PALETTE.cyan : PALETTE.line;
      graphics.lineWidth = selected || interaction?.status === 'occupied' || interaction?.status === 'reserved' ? 4 : 2;
      graphics.roundRect(furniture.x - furniture.width / 2, furniture.y - furniture.height / 2, furniture.width, furniture.height, 5);
      graphics.stroke();
      this.drawInteractionGlyph(graphics, furniture.definition.interaction, furniture.x, furniture.y);
      if (interaction && interaction.status !== 'free') {
        graphics.fillColor = interaction.status === 'occupied' ? PALETTE.green : PALETTE.emberBright;
        graphics.circle(furniture.x + furniture.width / 2 - 7, furniture.y + furniture.height / 2 - 7, 4);
        graphics.fill();
      }
      if (furniture.definition.displaySlots > 0) {
        const displays = home.trophyDisplays.filter((display) => display.furnitureInstanceId === furniture.placement.instanceId);
        for (let slot = 0; slot < furniture.definition.displaySlots; slot++) {
          const offset = (slot - (furniture.definition.displaySlots - 1) / 2) * 16;
          const display = displays.find((item) => item.slotIndex === slot);
          const record = display ? home.trophyRecords.find((item) => item.id === display.trophyId) : undefined;
          this.drawTrophy(graphics, furniture.x + offset, furniture.y + furniture.height * 0.12, resolveHomeTrophyVisual(record));
        }
      }
    }
    this.drawPlacementPreview(graphics, home, viewMode);
    const activePetIds = new Set(home.pets.map((pet) => pet.petId));
    for (const [petId, sprite] of this.petSprites) {
      if (!activePetIds.has(petId)) sprite.hide();
    }
    this.drawSocialLinks(graphics, home, frame.pets);
    const dialogues = resolveHomeDialogues(home.pets);
    const bubbleFrames = layoutHomeBubbles(frame.pets.flatMap((projected) => {
      const dialogue = dialogues.find((candidate) => candidate.petId === projected.petId);
      const pet = home.pets.find((candidate) => candidate.petId === projected.petId);
      if (!pet || !dialogue) return [];
      const pose = resolveHomePetAnimation(findHomePetAnimation(pet.petId), pet.state, pet.facing, pet.stateProgress, pet.stateElapsed);
      const visualPet = projectHomePetVisual(projected.x, projected.y, pose);
      return [{ petId: pet.petId, x: visualPet.x, y: visualPet.y }];
    }), HOME_VIEWPORT);
    for (const projected of frame.pets) {
      const pet = home.pets.find((candidate) => candidate.petId === projected.petId);
      if (!pet) continue;
      const animationSet = findHomePetAnimation(pet.petId);
      const pose = resolveHomePetAnimation(animationSet, pet.state, pet.facing, pet.stateProgress, pet.stateElapsed);
      const visualPet = projectHomePetVisual(projected.x, projected.y, pose);
      const bubble = bubbleFrames.find((candidate) => candidate.petId === pet.petId);
      const dialogue = dialogues.find((candidate) => candidate.petId === pet.petId);
      if (bubble && dialogue) this.drawSpeechBubble(graphics, bubble, visualPet.x, visualPet.y, dialogue.kind === 'social');
      if (pet.petId === home.focusedPetId) this.drawPetFocus(graphics, visualPet.x, projected.y, projected.scale, pet.stateElapsed);
      const sprite = this.petSprite(pet.petId);
      if (!sprite?.render(animationSet, pose, projected.x, projected.y, projected.scale)) {
        drawHomePetVisual(graphics, pet, pose, projected.x, projected.y, projected.scale);
      }
    }
  }

  private drawPetFocus(graphics: Graphics, x: number, groundY: number, scale: number, elapsedSeconds: number): void {
    const pulse = 1 + Math.sin(Math.max(0, elapsedSeconds) * 3.5) * 0.08;
    graphics.fillColor = new Color(245, 174, 72, 28);
    graphics.ellipse(x, groundY - 13 * scale, 31 * scale * pulse, 10 * scale * pulse);
    graphics.fill();
    graphics.strokeColor = PALETTE.emberBright;
    graphics.lineWidth = 2.5;
    graphics.ellipse(x, groundY - 13 * scale, 31 * scale * pulse, 10 * scale * pulse);
    graphics.stroke();
    graphics.moveTo(x - 8, groundY + 38 * scale);
    graphics.lineTo(x, groundY + 31 * scale);
    graphics.lineTo(x + 8, groundY + 38 * scale);
    graphics.stroke();
  }

  private petSprite(petId: PetId): HomePetSpriteAdapter | null {
    let sprite = this.petSprites.get(petId);
    if (!sprite) {
      sprite = new HomePetSpriteAdapter();
      this.petSprites.set(petId, sprite);
      if (this.spriteParent) sprite.attach(this.spriteParent);
    }
    return sprite;
  }

  private drawPlacementPreview(graphics: Graphics, home: HomeRuntimeSnapshot, viewMode: HomeViewMode): void {
    const preview = home.placementPreview;
    if (!preview || home.mode !== 'edit') return;
    const projected = projectHomeFurniture(preview.placement, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, viewMode);
    if (!projected) return;
    const color = preview.valid ? PALETTE.green : PALETTE.danger;
    graphics.fillColor = preview.valid ? new Color(48, 150, 106, 66) : new Color(205, 67, 62, 72);
    graphics.roundRect(projected.x - projected.width / 2, projected.y - projected.height / 2, projected.width, projected.height, 5);
    graphics.fill();
    graphics.strokeColor = color;
    graphics.lineWidth = 4;
    graphics.roundRect(projected.x - projected.width / 2, projected.y - projected.height / 2, projected.width, projected.height, 5);
    graphics.stroke();
    if (!preview.valid) {
      graphics.moveTo(projected.x - 9, projected.y - 9);
      graphics.lineTo(projected.x + 9, projected.y + 9);
      graphics.moveTo(projected.x + 9, projected.y - 9);
      graphics.lineTo(projected.x - 9, projected.y + 9);
      graphics.stroke();
    }
  }

  private drawInteractionGlyph(graphics: Graphics, interaction: HomeFurnitureInteraction | null, x: number, y: number): void {
    if (!interaction) return;
    graphics.strokeColor = new Color(202, 232, 228, 150);
    graphics.fillColor = new Color(202, 232, 228, 120);
    graphics.lineWidth = 1.5;
    if (interaction === 'sleep') {
      graphics.roundRect(x - 13, y - 5, 26, 10, 4);
      graphics.stroke();
      graphics.moveTo(x - 8, y + 1);
      graphics.lineTo(x + 8, y + 1);
      graphics.stroke();
      return;
    }
    if (interaction === 'play') {
      graphics.ellipse(x, y, 13, 7);
      graphics.stroke();
      graphics.circle(x + 9, y + 2, 4);
      graphics.fill();
      return;
    }
    if (interaction === 'listen') {
      graphics.circle(x - 5, y, 3);
      graphics.fill();
      graphics.arc(x - 5, y, 8, -Math.PI * 0.42, Math.PI * 0.42, false);
      graphics.arc(x - 5, y, 13, -Math.PI * 0.42, Math.PI * 0.42, false);
      graphics.stroke();
      return;
    }
    graphics.ellipse(x, y, 13, 7);
    graphics.stroke();
    graphics.circle(x, y, 3);
    graphics.fill();
  }

  private drawRoom(graphics: Graphics, home: HomeRuntimeSnapshot, viewMode: HomeViewMode): void {
    const viewport = HOME_VIEWPORT;
    const style = findHomeRoomStyle(home.activeRoomStyleId);
    const warmth = Math.min(1, home.atmosphere.warmth / 12);
    const memory = Math.min(1, home.atmosphere.memory / 9);
    graphics.fillColor = this.tint(style.visual.shell, Math.round(warmth * 14), Math.round(warmth * 8), Math.round(memory * 12));
    graphics.roundRect(viewport.left, viewport.bottom, viewport.width, viewport.height, 10);
    graphics.fill();
    graphics.strokeColor = this.color(style.visual.line);
    graphics.lineWidth = 3;
    graphics.roundRect(viewport.left, viewport.bottom, viewport.width, viewport.height, 10);
    graphics.stroke();
    if (viewMode === 'side') {
      graphics.fillColor = this.color(style.visual.floor);
      graphics.rect(viewport.left + 6, viewport.bottom + 16, viewport.width - 12, 64);
      graphics.fill();
      graphics.strokeColor = this.color(style.visual.line);
      graphics.lineWidth = 2;
      graphics.moveTo(viewport.left + 8, viewport.bottom + 80);
      graphics.lineTo(viewport.left + viewport.width - 8, viewport.bottom + 80);
      graphics.stroke();
    } else {
      graphics.fillColor = this.color(style.visual.floor);
      graphics.rect(viewport.left + 8, viewport.bottom + 8, viewport.width - 16, viewport.height - 16);
      graphics.fill();
    }

    this.drawRoomMotif(graphics, style.visual.motif, style.visual.accent);
    if (warmth > 0) {
      graphics.fillColor = new Color(255, 163, 78, 18 + Math.round(warmth * 30));
      graphics.circle(viewport.left + viewport.width * 0.28, viewport.bottom + viewport.height * 0.67, 62 + warmth * 34);
      graphics.fill();
    }
    if (memory > 0) {
      graphics.fillColor = new Color(91, 206, 220, 14 + Math.round(memory * 28));
      graphics.circle(viewport.left + viewport.width * 0.74, viewport.bottom + viewport.height * 0.72, 48 + memory * 30);
      graphics.fill();
    }

    if (home.mode !== 'edit') return;
    graphics.strokeColor = new Color(132, 153, 162, 55);
    graphics.lineWidth = 1;
    if (viewMode === 'top-down') {
      for (let x = 0; x <= TAILWAKE_HABITAT.gridWidth; x++) {
        const start = projectRoomPoint(TAILWAKE_HABITAT, viewport, viewMode, x, 0);
        const end = projectRoomPoint(TAILWAKE_HABITAT, viewport, viewMode, x, TAILWAKE_HABITAT.gridHeight);
        graphics.moveTo(start.x, start.y);
        graphics.lineTo(end.x, end.y);
      }
      for (let y = 0; y <= TAILWAKE_HABITAT.gridHeight; y++) {
        const start = projectRoomPoint(TAILWAKE_HABITAT, viewport, viewMode, 0, y);
        const end = projectRoomPoint(TAILWAKE_HABITAT, viewport, viewMode, TAILWAKE_HABITAT.gridWidth, y);
        graphics.moveTo(start.x, start.y);
        graphics.lineTo(end.x, end.y);
      }
      graphics.stroke();
    } else {
      for (let x = 0; x < TAILWAKE_HABITAT.gridWidth; x++) {
        for (let y = 0; y < TAILWAKE_HABITAT.gridHeight; y++) {
          const point = projectGridCell(TAILWAKE_HABITAT, viewport, viewMode, x, y);
          graphics.circle(point.x, point.y, 1.5);
        }
      }
      graphics.stroke();
    }
    for (const anchor of TAILWAKE_HABITAT.wallAnchors) {
      const point = projectWallAnchor(TAILWAKE_HABITAT, viewport, viewMode, anchor.id);
      if (!point) continue;
      graphics.strokeColor = PALETTE.violet;
      graphics.circle(point.x, point.y, 8);
      graphics.stroke();
    }
  }

  private drawRoomMotif(
    graphics: Graphics,
    motif: ReturnType<typeof findHomeRoomStyle>['visual']['motif'],
    accent: readonly [number, number, number, number],
  ): void {
    const viewport = HOME_VIEWPORT;
    graphics.strokeColor = this.color(accent);
    graphics.fillColor = this.color(accent);
    graphics.lineWidth = 1.5;
    if (motif === 'bulkhead') {
      for (const ratio of [0.16, 0.5, 0.84]) {
        const x = viewport.left + viewport.width * ratio;
        graphics.moveTo(x, viewport.bottom + 84);
        graphics.lineTo(x, viewport.bottom + viewport.height - 14);
      }
      graphics.stroke();
      return;
    }
    if (motif === 'signal') {
      const x = viewport.left + viewport.width * 0.78;
      const y = viewport.bottom + viewport.height * 0.63;
      for (const radius of [18, 34, 52]) {
        graphics.circle(x, y, radius);
        graphics.stroke();
      }
      graphics.circle(x, y, 4);
      graphics.fill();
      return;
    }
    if (motif === 'constellation') {
      const points = [
        { x: viewport.left + viewport.width * 0.28, y: viewport.bottom + viewport.height * 0.64 },
        { x: viewport.left + viewport.width * 0.5, y: viewport.bottom + viewport.height * 0.78 },
        { x: viewport.left + viewport.width * 0.72, y: viewport.bottom + viewport.height * 0.58 },
      ];
      graphics.moveTo(points[0].x, points[0].y);
      graphics.lineTo(points[1].x, points[1].y);
      graphics.lineTo(points[2].x, points[2].y);
      graphics.stroke();
      for (const point of points) {
        graphics.circle(point.x, point.y, 4);
        graphics.fill();
      }
      return;
    }
    const x = viewport.left + viewport.width * 0.76;
    const y = viewport.bottom + viewport.height * 0.66;
    for (const radius of [18, 34, 50]) {
      graphics.moveTo(x, y + radius);
      graphics.lineTo(x + radius, y);
      graphics.lineTo(x, y - radius);
      graphics.lineTo(x - radius, y);
      graphics.close();
      graphics.stroke();
    }
    graphics.circle(x, y, 5);
    graphics.fill();
  }

  private color(value: readonly [number, number, number, number]): Color {
    return new Color(value[0], value[1], value[2], value[3]);
  }

  private tint(value: readonly [number, number, number, number], red: number, green: number, blue: number): Color {
    return new Color(
      Math.min(255, value[0] + red),
      Math.min(255, value[1] + green),
      Math.min(255, value[2] + blue),
      value[3],
    );
  }

  private drawSocialLinks(graphics: Graphics, home: HomeRuntimeSnapshot, projectedPets: readonly { petId: PetId; x: number; y: number }[]): void {
    const drawn = new Set<string>();
    for (const pet of home.pets) {
      if (pet.socialPhase !== 'together' || !pet.socialPartnerPetId) continue;
      const key = [pet.petId, pet.socialPartnerPetId].sort().join('|');
      if (drawn.has(key)) continue;
      const left = projectedPets.find((candidate) => candidate.petId === pet.petId);
      const right = projectedPets.find((candidate) => candidate.petId === pet.socialPartnerPetId);
      if (!left || !right) continue;
      drawn.add(key);
      graphics.strokeColor = new Color(111, 221, 216, 115);
      graphics.lineWidth = 2;
      graphics.moveTo(left.x, left.y + 24);
      graphics.lineTo(right.x, right.y + 24);
      graphics.stroke();
      graphics.fillColor = new Color(255, 195, 112, 210);
      graphics.circle((left.x + right.x) / 2, (left.y + right.y) / 2 + 27, 3.5);
      graphics.fill();
    }
  }

  private drawSpeechBubble(graphics: Graphics, bubble: HomeBubbleFrame, petX: number, petY: number, social: boolean): void {
    const left = bubble.x - bubble.width / 2;
    const bottom = bubble.y - bubble.height / 2;
    graphics.fillColor = new Color(250, 240, 220, 245);
    graphics.roundRect(left, bottom, bubble.width, bubble.height, 8);
    graphics.fill();
    graphics.strokeColor = social ? new Color(61, 145, 148, 235) : new Color(111, 87, 69, 235);
    graphics.lineWidth = 2;
    graphics.roundRect(left, bottom, bubble.width, bubble.height, 8);
    graphics.stroke();
    const tailX = Math.max(left + 14, Math.min(left + bubble.width - 14, petX));
    graphics.fillColor = new Color(250, 240, 220, 245);
    graphics.moveTo(tailX - 7, bottom + 1);
    graphics.lineTo(tailX + 7, bottom + 1);
    graphics.lineTo(petX, Math.max(petY + 23, bottom - 10));
    graphics.close();
    graphics.fill();
  }

  private drawTrophy(graphics: Graphics, x: number, y: number, style: HomeTrophyVisualStyle): void {
    if (style.shape === 'empty') {
      graphics.strokeColor = this.trophyColor(style.fill);
      graphics.lineWidth = 1.5;
      graphics.circle(x, y, style.radius);
      graphics.stroke();
      return;
    }
    graphics.fillColor = this.trophyColor(style.glow);
    graphics.circle(x, y, style.radius + 4);
    graphics.fill();
    graphics.fillColor = this.trophyColor(style.fill);
    if (style.shape === 'core') {
      graphics.circle(x, y, style.radius);
      graphics.fill();
      graphics.fillColor = new Color(255, 238, 187, 255);
      graphics.circle(x, y, style.radius * 0.38);
      graphics.fill();
      return;
    }
    const points = style.shape === 'star'
      ? this.starPoints(x, y, style.radius)
      : style.shape === 'signal'
        ? [[x, y + style.radius], [x + style.radius, y], [x, y - style.radius], [x - style.radius, y]]
        : this.polygonPoints(x, y, style.radius, 6);
    graphics.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length; index++) graphics.lineTo(points[index][0], points[index][1]);
    graphics.close();
    graphics.fill();
    if (style.shape === 'signal') {
      graphics.fillColor = new Color(226, 255, 250, 255);
      graphics.circle(x, y, 2);
      graphics.fill();
      if (style.signalGlyph) this.drawSignalGlyph(graphics, x, y, style.radius, style.signalGlyph);
    }
  }

  private drawSignalGlyph(
    graphics: Graphics,
    x: number,
    y: number,
    radius: number,
    glyph: NonNullable<HomeTrophyVisualStyle['signalGlyph']>,
  ): void {
    const scale = radius / 6;
    graphics.strokeColor = new Color(226, 255, 250, 235);
    graphics.fillColor = new Color(226, 255, 250, 235);
    graphics.lineWidth = Math.max(1, scale);
    if (glyph === 'scrap-lanes') {
      for (const offset of [-2, 2]) {
        graphics.moveTo(x - 4 * scale, y + offset * scale);
        graphics.lineTo(x + 4 * scale, y + offset * scale);
      }
      graphics.stroke();
      return;
    }
    if (glyph === 'rift-veins') {
      graphics.moveTo(x - 1 * scale, y + 5 * scale);
      graphics.lineTo(x + 2 * scale, y + 1 * scale);
      graphics.lineTo(x - 2 * scale, y - 1 * scale);
      graphics.lineTo(x + 1 * scale, y - 5 * scale);
      graphics.stroke();
      return;
    }
    if (glyph === 'crater-rings') {
      graphics.circle(x, y, 4 * scale);
      graphics.circle(x, y, 2.5 * scale);
      graphics.stroke();
      return;
    }
    if (glyph === 'growth-cells') {
      for (const offset of [-3, 0, 3]) graphics.circle(x + offset * scale, y + Math.abs(offset) * 0.45 * scale, 1.25 * scale);
      graphics.fill();
      return;
    }
    if (glyph === 'relay-traces') {
      graphics.moveTo(x, y - 4 * scale);
      graphics.lineTo(x, y + 1 * scale);
      graphics.lineTo(x - 3 * scale, y + 4 * scale);
      graphics.moveTo(x, y + 1 * scale);
      graphics.lineTo(x + 3 * scale, y + 4 * scale);
      graphics.stroke();
      return;
    }
    if (glyph === 'reactor-leaks') {
      const points = this.polygonPoints(x, y, 4.5 * scale, 3);
      graphics.moveTo(points[0][0], points[0][1]);
      graphics.lineTo(points[1][0], points[1][1]);
      graphics.lineTo(points[2][0], points[2][1]);
      graphics.close();
      graphics.stroke();
      return;
    }
    if (glyph === 'ash-strata') {
      for (const offset of [-2.5, 0, 2.5]) {
        graphics.moveTo(x - 4 * scale, y + offset * scale - scale);
        graphics.lineTo(x + 4 * scale, y + offset * scale + scale);
      }
      graphics.stroke();
      return;
    }
    if (glyph === 'ice-fractures') {
      graphics.moveTo(x - 4 * scale, y - 4 * scale);
      graphics.lineTo(x + 4 * scale, y + 4 * scale);
      graphics.moveTo(x - 4 * scale, y + 4 * scale);
      graphics.lineTo(x + 4 * scale, y - 4 * scale);
      graphics.moveTo(x, y);
      graphics.lineTo(x + 4 * scale, y);
      graphics.stroke();
      return;
    }
    if (glyph === 'dock-bays') {
      graphics.moveTo(x - 4 * scale, y + 4 * scale);
      graphics.lineTo(x - 4 * scale, y - 3 * scale);
      graphics.lineTo(x + 4 * scale, y - 3 * scale);
      graphics.lineTo(x + 4 * scale, y + 4 * scale);
      graphics.stroke();
      return;
    }
    if (glyph === 'canyon-strata') {
      graphics.moveTo(x - 4.5 * scale, y + 3 * scale);
      graphics.lineTo(x - 1.5 * scale, y);
      graphics.lineTo(x + 1.5 * scale, y + 1.5 * scale);
      graphics.lineTo(x + 4.5 * scale, y - 3 * scale);
      graphics.stroke();
      return;
    }
    graphics.circle(x, y, 4 * scale);
    graphics.circle(x, y, 1.5 * scale);
    graphics.stroke();
  }

  private starPoints(x: number, y: number, radius: number): number[][] {
    return Array.from({ length: 10 }, (_, index) => {
      const angle = -Math.PI / 2 + index * Math.PI / 5;
      const pointRadius = index % 2 === 0 ? radius : radius * 0.46;
      return [x + Math.cos(angle) * pointRadius, y + Math.sin(angle) * pointRadius];
    });
  }

  private polygonPoints(x: number, y: number, radius: number, sides: number): number[][] {
    return Array.from({ length: sides }, (_, index) => {
      const angle = -Math.PI / 2 + index * Math.PI * 2 / sides;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });
  }

  private trophyColor(color: HomeTrophyColor): Color {
    return new Color(color[0], color[1], color[2], color[3]);
  }
}
