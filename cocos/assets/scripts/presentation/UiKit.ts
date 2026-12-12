import { Color, Graphics, Label, Node, UITransform } from 'cc';
import type { GameCommand } from '../core/contracts/commands';
import type { AppSnapshot } from '../core/contracts/snapshots';
import type { PetId } from '../core/contracts/ids';
import { MIN_TOUCH_TARGET_HEIGHT } from '../core/ui/TouchTarget';

export interface ButtonRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  enabled: boolean;
  action: (position: { x: number; y: number }) => void;
}

export interface DragRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  enabled: boolean;
  onTap(): void;
  onDrop(position: { x: number; y: number }): void;
  onMove?(position: { x: number; y: number }): void;
  onCancel?(): void;
}

export interface PresentationLayers {
  worldGraphics: Graphics;
  homeGraphics: Graphics;
  uiRoot: Node;
}

export interface UiRenderContext {
  snapshot: AppSnapshot;
  worldGraphics: Graphics;
  uiRoot: Node;
  diagnosticCopyState: 'idle' | 'copying' | 'copied' | 'failed';
  addText(
    text: string,
    x: number,
    y: number,
    fontSize: number,
    width: number,
    height: number,
    color: Color,
    align: 'left' | 'center' | 'right',
  ): Label;
  addButton(text: string, x: number, y: number, width: number, height: number, enabled: boolean, action: () => void, style: 'primary' | 'secondary' | 'ghost'): void;
  addClickRegion(x: number, y: number, width: number, height: number, enabled: boolean, action: (position: { x: number; y: number }) => void): void;
  addDragRegion(region: DragRegion): void;
  drawPanel(x: number, y: number, width: number, height: number, stroke: Color, fill: Color): void;
  addSectionTitle(eyebrow: string, title: string, subtitle: string): void;
  drawPetPortrait(x: number, y: number, petId: PetId, radius: number): void;
  dispatch(command: GameCommand): void;
  copyDiagnostics(text: string): void;
  syncScreen(force?: boolean): void;
}

export interface Palette {
  background: Color;
  arena: Color;
  panel: Color;
  panelCool: Color;
  line: Color;
  lineCool: Color;
  ink: Color;
  muted: Color;
  ember: Color;
  emberBright: Color;
  cyan: Color;
  cyanSoft: Color;
  danger: Color;
  green: Color;
  violet: Color;
}

export const PALETTE: Readonly<Palette> = Object.freeze({
  background: new Color(11, 11, 12, 255),
  arena: new Color(19, 17, 16, 255),
  panel: new Color(30, 26, 24, 248),
  panelCool: new Color(15, 23, 36, 244),
  line: new Color(91, 78, 68, 210),
  lineCool: new Color(54, 78, 91, 220),
  ink: new Color(247, 240, 231, 255),
  muted: new Color(167, 155, 144, 255),
  ember: new Color(251, 146, 60, 255),
  emberBright: new Color(253, 186, 116, 255),
  cyan: new Color(34, 211, 238, 255),
  cyanSoft: new Color(165, 243, 252, 255),
  danger: new Color(251, 113, 133, 255),
  green: new Color(110, 231, 183, 255),
  violet: new Color(192, 132, 252, 255),
});

export class UiKit {
  public static createPresentation(parent: Node, width: number, height: number): PresentationLayers {
    const transform = parent.getComponent(UITransform) ?? parent.addComponent(UITransform);
    transform.setContentSize(width, height);
    const world = this.createLayer(parent, 'A1 World', width, height);
    const worldGraphics = world.addComponent(Graphics);
    const home = this.createLayer(parent, 'H1 Home', width, height);
    const homeGraphics = home.addComponent(Graphics);
    const uiRoot = this.createLayer(parent, 'A1 UI', width, height);
    return { worldGraphics, homeGraphics, uiRoot };
  }

  public static createLayer(parent: Node, name: string, width: number, height: number): Node {
    const layer = new Node(name);
    layer.layer = parent.layer;
    layer.addComponent(UITransform).setContentSize(width, height);
    parent.addChild(layer);
    return layer;
  }

  public static addText(
    uiRoot: Node,
    text: string,
    x: number,
    y: number,
    fontSize: number,
    width: number,
    height: number,
    color: Color,
    align: 'left' | 'center' | 'right' = 'center',
  ): Label {
    const node = new Node(`Label:${text.slice(0, 16)}`);
    node.layer = uiRoot.layer;
    const transform = node.addComponent(UITransform);
    transform.setContentSize(width, height);
    transform.setAnchorPoint(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0.5);
    node.setPosition(x, y);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 5;
    label.color = color;
    label.enableWrapText = true;
    label.horizontalAlign = align === 'left' ? Label.HorizontalAlign.LEFT : align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    uiRoot.addChild(node);
    return label;
  }

  public static drawPanel(graphics: Graphics, x: number, y: number, width: number, height: number, stroke: Color, fill: Color): void {
    graphics.fillColor = fill;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.fill();
    graphics.strokeColor = stroke;
    graphics.lineWidth = 2;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.stroke();
    graphics.fillColor = new Color(stroke.r, stroke.g, stroke.b, 75);
    graphics.rect(x - width / 2, y + height / 2 - 5, width, 5);
    graphics.fill();
  }

  public static addButton(
    context: UiRenderContext,
    text: string,
    x: number,
    y: number,
    width: number,
    height: number,
    enabled: boolean,
    action: () => void,
    style: 'primary' | 'secondary' | 'ghost',
  ): void {
    const graphics = context.worldGraphics;
    const fill = !enabled
      ? new Color(45, 44, 43, 240)
      : style === 'primary'
        ? new Color(194, 65, 12, 255)
        : style === 'secondary'
          ? new Color(15, 61, 74, 248)
          : new Color(22, 22, 24, 220);
    const stroke = !enabled ? new Color(77, 74, 72, 200) : style === 'primary' ? PALETTE.ember : style === 'secondary' ? PALETTE.cyan : PALETTE.line;
    graphics.fillColor = fill;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.fill();
    graphics.strokeColor = stroke;
    graphics.lineWidth = 2;
    graphics.rect(x - width / 2, y - height / 2, width, height);
    graphics.stroke();
    context.addText(text, x, y, 14, width - 12, height - 8, enabled ? PALETTE.ink : PALETTE.muted, 'center');
    context.addClickRegion(x, y, width, Math.max(MIN_TOUCH_TARGET_HEIGHT, height), enabled, action);
  }

  public static drawMenuBackdrop(graphics: Graphics, width: number, height: number): void {
    graphics.clear();
    graphics.fillColor = PALETTE.background;
    graphics.rect(-width / 2, -height / 2, width, height);
    graphics.fill();
    graphics.fillColor = new Color(194, 65, 12, 22);
    graphics.circle(230, 270, 330);
    graphics.fill();
    graphics.fillColor = new Color(8, 145, 178, 13);
    graphics.circle(-440, -260, 290);
    graphics.fill();
    graphics.strokeColor = new Color(255, 255, 255, 10);
    graphics.lineWidth = 1;
    for (let x = -width / 2; x <= width / 2; x += 32) {
      graphics.moveTo(x, -height / 2);
      graphics.lineTo(x, height / 2);
    }
    for (let y = -height / 2; y <= height / 2; y += 32) {
      graphics.moveTo(-width / 2, y);
      graphics.lineTo(width / 2, y);
    }
    graphics.stroke();
    graphics.strokeColor = new Color(190, 169, 144, 45);
    graphics.lineWidth = 1;
    graphics.rect(-width / 2 + 10, -height / 2 + 10, width - 20, height - 20);
    graphics.stroke();
  }

  public static drawPetPortrait(graphics: Graphics, x: number, y: number, petId: PetId, radius: number): void {
    const color = petId === 'cat-scout' ? PALETTE.emberBright : petId === 'dog-warden' ? PALETTE.cyanSoft : PALETTE.green;
    graphics.fillColor = new Color(15, 23, 36, 255);
    graphics.circle(x, y, radius + 13);
    graphics.fill();
    graphics.strokeColor = color;
    graphics.lineWidth = 3;
    graphics.circle(x, y, radius + 13);
    graphics.stroke();
    graphics.fillColor = color;
    graphics.circle(x, y, radius);
    graphics.fill();
    this.drawPetFeatures(graphics, x, y, petId, color);
  }

  public static drawPetFeatures(graphics: Graphics, x: number, y: number, petId: PetId, color: Color): void {
    graphics.fillColor = color;
    if (petId === 'cat-scout') {
      graphics.moveTo(x - 16, y + 12);
      graphics.lineTo(x - 11, y + 32);
      graphics.lineTo(x - 3, y + 15);
      graphics.close();
      graphics.moveTo(x + 16, y + 12);
      graphics.lineTo(x + 11, y + 32);
      graphics.lineTo(x + 3, y + 15);
      graphics.close();
      graphics.fill();
    } else if (petId === 'dog-warden') {
      graphics.rect(x - 24, y + 5, 10, 24);
      graphics.rect(x + 14, y + 5, 10, 24);
      graphics.fill();
    } else {
      graphics.ellipse(x - 10, y + 27, 8, 23);
      graphics.ellipse(x + 10, y + 27, 8, 23);
      graphics.fill();
    }
    graphics.fillColor = new Color(28, 37, 43, 255);
    graphics.circle(x - 6, y + 4, 2.5);
    graphics.circle(x + 6, y + 4, 2.5);
    graphics.fill();
  }
}
