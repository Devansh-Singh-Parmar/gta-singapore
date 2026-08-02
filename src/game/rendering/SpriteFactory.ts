import { Rectangle, Texture } from "pixi.js";

/**
 * All game art is generated procedurally onto one shared canvas atlas at
 * startup — no external asset files to fetch, yet every sprite still comes
 * from a single packed texture (one GPU upload, one batchable source),
 * which is the actual point of an atlas: draw-call batching, not just
 * "where the art lives." Character sprites are undecorated silhouettes
 * tinted per-personality at render time; accessories (phones, hats, carts…)
 * are separate small textures layered on top as child sprites.
 */

const CELL = 44;
const COLS = 16;
const ATLAS_SIZE = CELL * COLS;

export type FrameName = string;

class Atlas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  private cursor = 0;
  private frames = new Map<FrameName, Rectangle>();

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = ATLAS_SIZE;
    this.canvas.height = ATLAS_SIZE;
    this.ctx = this.canvas.getContext("2d")!;
  }

  /** Reserves the next free cell and hands back a 2D context translated to
   * its origin, so every draw* helper can pretend it owns a blank canvas. */
  private nextCell(name: FrameName, w = CELL, h = CELL): { x: number; y: number } {
    const col = this.cursor % COLS;
    const row = Math.floor(this.cursor / COLS);
    this.cursor++;
    const x = col * CELL + (CELL - w) / 2;
    const y = row * CELL + (CELL - h) / 2;
    this.frames.set(name, new Rectangle(x, y, w, h));
    return { x, y };
  }

  draw(name: FrameName, w: number, h: number, fn: (ctx: CanvasRenderingContext2D) => void): void {
    const { x, y } = this.nextCell(name, w, h);
    this.ctx.save();
    this.ctx.translate(x, y);
    fn(this.ctx);
    this.ctx.restore();
  }

  frame(name: FrameName): Rectangle {
    const r = this.frames.get(name);
    if (!r) throw new Error(`Unknown atlas frame: ${name}`);
    return r;
  }

  has(name: FrameName): boolean {
    return this.frames.has(name);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPersonBody(ctx: CanvasRenderingContext2D, size: number, legPhase: number) {
  const cx = CELL / 2, cy = CELL / 2 + 4;
  const r = size / 2;
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + r + 3, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs (two small nubs that alternate for a walk cycle)
  ctx.fillStyle = "#222";
  const legOffset = Math.sin(legPhase) * 3;
  ctx.fillRect(cx - 5, cy + r - 3 + legOffset, 4, 7);
  ctx.fillRect(cx + 1, cy + r - 3 - legOffset, 4, 7);
  // body (white — tinted per-entity at render time)
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // simple cap shading for depth
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.arc(cx, cy - 2, r * 0.78, Math.PI, 0);
  ctx.fill();
  // face dot (direction-agnostic — a small highlight)
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(cx + r * 0.35, cy - r * 0.1, 2, 0, Math.PI * 2);
  ctx.fill();
}

export interface SpriteAtlasResult {
  texture: Texture;
  frame: (name: FrameName) => Texture;
  frames: (base: FrameName, count: number) => Texture[];
}

let cached: SpriteAtlasResult | null = null;

export function buildSpriteAtlas(): SpriteAtlasResult {
  if (cached) return cached;
  const atlas = new Atlas();

  // ---- character walk/idle cycles (2 frames each is enough motion to
  // read at this scale without bloating the atlas) ----
  atlas.draw("person_walk_0", 26, 26, (c) => drawPersonBody(c, 20, 0));
  atlas.draw("person_walk_1", 26, 26, (c) => drawPersonBody(c, 20, Math.PI));
  atlas.draw("person_idle_0", 26, 26, (c) => drawPersonBody(c, 20, 0));
  atlas.draw("person_idle_1", 26, 26, (c) => drawPersonBody(c, 20.6, 0));

  // ---- player (distinct silhouette: cap brim) ----
  atlas.draw("player_walk_0", 26, 26, (c) => { drawPersonBody(c, 21, 0); });
  atlas.draw("player_walk_1", 26, 26, (c) => { drawPersonBody(c, 21, Math.PI); });

  // ---- accessories, drawn small and composited as child sprites ----
  atlas.draw("acc_phone", 10, 12, (c) => {
    c.fillStyle = "#111"; c.fillRect(1, 0, 8, 12);
    c.fillStyle = "#3af"; c.fillRect(2, 1, 6, 9);
  });
  atlas.draw("acc_umbrella", 22, 20, (c) => {
    c.fillStyle = "#d94b4b";
    c.beginPath(); c.arc(11, 10, 9, Math.PI, 0); c.fill();
    c.strokeStyle = "#333"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(11, 10); c.lineTo(11, 19); c.stroke();
  });
  atlas.draw("acc_hat", 24, 12, (c) => {
    c.fillStyle = "#f2d27a";
    c.beginPath(); c.ellipse(12, 6, 12, 4.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#d9b45f";
    c.beginPath(); c.ellipse(12, 3, 6, 5, 0, 0, Math.PI * 2); c.fill();
  });
  atlas.draw("acc_cap_office", 16, 6, (c) => {
    c.fillStyle = "#dfe6f2"; c.fillRect(0, 0, 16, 6);
  });
  atlas.draw("acc_cap_police", 20, 8, (c) => {
    c.fillStyle = "#1c2b6b"; c.fillRect(0, 2, 20, 6);
    c.fillStyle = "#ffd23f"; c.fillRect(8, 3, 4, 3);
  });
  atlas.draw("acc_backpack", 8, 14, (c) => {
    c.fillStyle = "#3f7d6c"; roundRect(c, 0, 0, 8, 14, 2); c.fill();
  });
  atlas.draw("acc_cane", 10, 22, (c) => {
    c.strokeStyle = "rgba(0,0,0,0.55)"; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(2, 0); c.lineTo(9, 20); c.stroke();
  });
  atlas.draw("acc_box", 16, 12, (c) => {
    c.fillStyle = "#222"; roundRect(c, 0, 0, 16, 12, 2); c.fill();
    c.fillStyle = "#e0393b"; c.fillRect(2, 2, 12, 3);
  });
  atlas.draw("acc_cart", 26, 22, (c) => {
    c.fillStyle = "#5a9c50"; roundRect(c, 0, 0, 26, 20, 3); c.fill();
    c.strokeStyle = "#2f5a2a"; c.lineWidth = 1.6; roundRect(c, 0, 0, 26, 20, 3); c.stroke();
    c.fillStyle = "#333"; c.beginPath(); c.arc(6, 21, 3, 0, Math.PI * 2); c.arc(20, 21, 3, 0, Math.PI * 2); c.fill();
  });
  atlas.draw("acc_tripod", 24, 24, (c) => {
    c.strokeStyle = "#ccc"; c.lineWidth = 1.6;
    [-8, 0, 8].forEach((ox) => { c.beginPath(); c.moveTo(12, 6); c.lineTo(12 + ox, 24); c.stroke(); });
    c.fillStyle = "#222"; roundRect(c, 6, 0, 12, 8, 2); c.fill();
  });
  atlas.draw("acc_durian", 22, 20, (c) => {
    c.fillStyle = "#8a9b2e"; c.beginPath(); c.ellipse(11, 12, 10, 8, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#5f6e1a";
    for (let i = -8; i <= 8; i += 5) { c.beginPath(); c.moveTo(11 + i, 4); c.lineTo(11 + i + 2, 0); c.lineTo(11 + i + 4, 4); c.fill(); }
  });

  // ---- environment tiles & props ----
  atlas.draw("tile_grass", 40, 40, (c) => {
    c.fillStyle = "#213622"; c.fillRect(0, 0, 40, 40);
    c.strokeStyle = "rgba(255,255,255,0.04)"; c.lineWidth = 1; c.strokeRect(0, 0, 40, 40);
  });
  atlas.draw("tile_road", 40, 40, (c) => {
    c.fillStyle = "#2b2b2f"; c.fillRect(0, 0, 40, 40);
  });
  atlas.draw("tile_road_dash", 40, 40, (c) => {
    c.fillStyle = "#2b2b2f"; c.fillRect(0, 0, 40, 40);
    c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 3; c.setLineDash([12, 10]);
    c.beginPath(); c.moveTo(0, 20); c.lineTo(40, 20); c.stroke();
  });
  atlas.draw("tree", 30, 34, (c) => {
    c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(15, 31, 9, 3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#5a3a22"; c.fillRect(13, 18, 4, 12);
    c.fillStyle = "#2f6b2f"; c.beginPath(); c.arc(15, 14, 13, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#3c7a3c"; c.beginPath(); c.arc(11, 10, 7, 0, Math.PI * 2); c.fill();
  });
  atlas.draw("bush", 22, 16, (c) => {
    c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(11, 14, 9, 2.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#3c7a3c"; c.beginPath(); c.arc(11, 8, 8, 0, Math.PI * 2); c.fill();
  });
  for (const [key, color] of [["a", "#274b7a"], ["b", "#8a5a1d"], ["c", "#3d6b23"], ["d", "#7a2f86"], ["e", "#444444"]] as const) {
    atlas.draw(`building_${key}`, 40, 40, (c) => {
      c.fillStyle = color; c.fillRect(0, 0, 40, 40);
      c.fillStyle = "rgba(255,255,255,0.08)";
      for (let wx = 5; wx < 34; wx += 12) for (let wy = 5; wy < 34; wy += 12) c.fillRect(wx, wy, 6, 6);
    });
  }
  atlas.draw("mart_wall", 40, 40, (c) => {
    c.fillStyle = "#b8860b"; c.fillRect(0, 0, 40, 40);
    c.fillStyle = "rgba(255,255,255,0.1)";
    for (let wx = 5; wx < 34; wx += 12) for (let wy = 5; wy < 34; wy += 12) c.fillRect(wx, wy, 6, 6);
  });
  atlas.draw("counter", 40, 40, (c) => {
    c.fillStyle = "#c94b4b"; c.fillRect(0, 0, 40, 40);
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#ffd23f" : "#8fd3ff"; c.fillRect(4, 4 + i * 9, 14, 6); }
  });
  atlas.draw("mrt_gate", 40, 40, (c) => {
    c.fillStyle = "#0a0d12"; c.fillRect(0, 0, 40, 40);
    c.fillStyle = "#c94b4b"; c.fillRect(2, 2, 16, 36);
    c.fillStyle = "#c94b4b"; c.fillRect(22, 2, 16, 36);
  });
  atlas.draw("table", 30, 30, (c) => {
    c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(15, 27, 11, 3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#6b4a2f"; c.beginPath(); c.arc(15, 15, 13, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#4a3120"; c.lineWidth = 2; c.stroke();
  });
  atlas.draw("stall", 40, 36, (c) => {
    c.fillStyle = "#7a3fa0"; roundRect(c, 2, 4, 36, 30, 5); c.fill();
    c.strokeStyle = "#c39fe0"; c.lineWidth = 2; roundRect(c, 2, 4, 36, 30, 5); c.stroke();
  });
  atlas.draw("particle_dot", 8, 8, (c) => {
    c.fillStyle = "#ffffff"; c.beginPath(); c.arc(4, 4, 4, 0, Math.PI * 2); c.fill();
  });

  const texture = Texture.from({ resource: atlas.canvas, scaleMode: "nearest" });

  const frame = (name: FrameName): Texture => new Texture({ source: texture.source, frame: atlas.frame(name) });
  const frames = (base: FrameName, count: number): Texture[] =>
    Array.from({ length: count }, (_, i) => frame(`${base}_${i}`));

  cached = { texture, frame, frames };
  return cached;
}
