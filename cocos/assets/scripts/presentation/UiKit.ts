import { Color, Graphics, Label, Node, UITransform } from 'cc';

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
}
