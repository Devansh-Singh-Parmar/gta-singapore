import { Container, Graphics, Text } from "pixi.js";

export const MISSION_VIEW = { w: 960, h: 540 };

/** Flat circle actors with a hard outline — readable at mission scale without sprites. */
export class ActorView {
  readonly container = new Container();
  readonly shadow = new Graphics();
  readonly body = new Graphics();
  readonly outline = new Graphics();
  private radius: number;
  private baseColor: number;

  constructor(color: number, radius: number) {
    this.radius = radius;
    this.baseColor = color;
    this.shadow.ellipse(0, radius + 3, radius * 0.85, radius * 0.28).fill({ color: 0x000000, alpha: 0.35 });
    this.outline.circle(0, 0, radius + 1.5).stroke({ width: 2, color: 0x000000, alpha: 0.55 });
    this.body.circle(0, 0, radius).fill(color);
    this.container.addChild(this.shadow, this.body, this.outline);
  }

  setPosition(x: number, y: number): void {
    this.container.position.set(x, y);
  }

  setTint(color: number): void {
    this.body.tint = color;
  }

  resetTint(): void {
    this.body.tint = this.baseColor;
  }

  addAccessory(gfx: Graphics, dx = 0, dy = -this.radius - 6): void {
    gfx.position.set(dx, dy);
    this.container.addChild(gfx);
  }
}

export function makeCountdownText(): Text {
  const t = new Text({
    text: "0.0",
    style: { fontFamily: "Arial", fontWeight: "900", fontSize: 32, fill: 0xffffff, stroke: { color: 0x000000, width: 4 } },
  });
  t.anchor.set(0.5, 0);
  t.position.set(MISSION_VIEW.w / 2, 20);
  return t;
}

export function makeGoalZone(w: number, h: number, color: number, label: string): Container {
  const c = new Container();
  const frame = new Graphics().rect(-10, -10, w + 20, h + 20).fill(0x0a0d12);
  const zone = new Graphics().rect(0, 0, w, h).fill(color);
  zone.rect(4, 4, w - 8, h - 8).stroke({ width: 2, color: 0xffffff, alpha: 0.35 });
  const text = new Text({
    text: label,
    style: { fontFamily: "Arial", fontWeight: "900", fontSize: 11, fill: 0xffffff, stroke: { color: 0x000000, width: 3 } },
  });
  text.anchor.set(0.5, 1);
  text.position.set(w / 2, -16);
  c.addChild(frame, zone, text);
  return c;
}

export function makeCaptionText(): Text {
  const t = new Text({
    text: "",
    style: { fontFamily: "Arial", fontWeight: "900", fontSize: 15, fill: 0xf5c518, stroke: { color: 0x000000, width: 3 } },
  });
  t.anchor.set(0.5, 1);
  t.visible = false;
  return t;
}

export function makeBackground(color: number): Graphics {
  return new Graphics().rect(0, 0, MISSION_VIEW.w, MISSION_VIEW.h).fill(color);
}

export function makeTrafficLight(x: number, y: number): { container: Container; setState: (green: boolean) => void } {
  const container = new Container();
  container.position.set(x, y);
  const housing = new Graphics().roundRect(-14, -36, 28, 72, 4).fill(0x1a1a1a).stroke({ width: 2, color: 0x444444 });
  const red = new Graphics().circle(0, -20, 8).fill(0x3a2020);
  const green = new Graphics().circle(0, 16, 8).fill(0x204a30);
  container.addChild(housing, red, green);

  return {
    container,
    setState(isGreen: boolean) {
      red.clear().circle(0, -20, 8).fill(isGreen ? 0x3a2020 : 0xff4040);
      green.clear().circle(0, 16, 8).fill(isGreen ? 0x40d070 : 0x204a30);
    },
  };
}
