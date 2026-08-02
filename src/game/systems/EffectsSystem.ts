import { Container, Graphics, Text } from "pixi.js";
import { clamp, rand } from "@/game/core/types";
import { ObjectPool } from "@/game/core/ObjectPool";
import type { Camera } from "@/game/core/Camera";

interface Particle {
  gfx: Graphics;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  baseSize: number;
}

interface Floater {
  text: Text;
  vy: number;
  life: number;
  maxLife: number;
  wobble: number;
}

/**
 * Shared game-feel toolkit: particle bursts, floating text/emoji, camera
 * shake (delegated to the active Camera), and a screen flash. Both particles
 * and floating-text objects are pooled — bursts happen constantly during
 * crowd bumps, and allocating fresh Pixi.Graphics/Text every time would
 * churn the GC exactly when 300 NPCs are already busy.
 */
export class EffectsSystem {
  readonly container = new Container();
  readonly flashOverlay = new Graphics();
  private camera: Camera | null = null;

  private particlePool: ObjectPool<Particle>;
  private activeParticles: Particle[] = [];

  private floaterPool: ObjectPool<Floater>;
  private activeFloaters: Floater[] = [];

  private flashT = 0;
  private flashDur = 0.001;
  private flashAlpha = 0.5;

  constructor(viewW: number, viewH: number) {
    this.particlePool = new ObjectPool<Particle>(
      () => {
        const gfx = new Graphics();
        this.container.addChild(gfx);
        return { gfx, vx: 0, vy: 0, life: 0, maxLife: 1, gravity: 0, baseSize: 3 };
      },
      (p) => { p.gfx.visible = false; },
      40,
    );
    this.floaterPool = new ObjectPool<Floater>(
      () => {
        const text = new Text({ text: "", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 14, fill: 0xffffff, stroke: { color: 0x000000, width: 3 } } });
        text.anchor.set(0.5);
        this.container.addChild(text);
        return { text, vy: -38, life: 0, maxLife: 1, wobble: 0 };
      },
      (f) => { f.text.visible = false; },
      16,
    );

    this.flashOverlay.rect(0, 0, viewW, viewH).fill(0xffffff);
    this.flashOverlay.alpha = 0;
    this.flashOverlay.eventMode = "none";
  }

  bindCamera(camera: Camera): void {
    this.camera = camera;
  }

  resize(viewW: number, viewH: number): void {
    this.flashOverlay.clear();
    this.flashOverlay.rect(0, 0, viewW, viewH).fill(0xffffff);
  }

  shake(mag = 6, dur = 0.25): void {
    this.camera?.shake(mag, dur);
  }

  flash(color = 0xffffff, dur = 0.15, alpha = 0.5): void {
    this.flashT = dur;
    this.flashDur = dur;
    this.flashAlpha = alpha;
    this.flashOverlay.tint = color;
  }

  burst(x: number, y: number, opts: { count?: number; colors?: number[]; speed?: number; life?: number; size?: number; gravity?: number } = {}): void {
    const count = opts.count ?? 10;
    const colors = opts.colors ?? [0xffd23f, 0xff9f5b, 0xff5b5b];
    const speed = opts.speed ?? 140;
    const life = opts.life ?? 0.5;
    const size = opts.size ?? 3;
    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(speed * 0.3, speed);
      const p = this.particlePool.acquire();
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.life = life;
      p.maxLife = life;
      p.gravity = opts.gravity ?? 220;
      p.baseSize = rand(size * 0.6, size * 1.4);
      const color = colors[Math.floor(Math.random() * colors.length)];
      p.gfx.clear().circle(0, 0, p.baseSize).fill(color);
      p.gfx.position.set(x, y);
      p.gfx.visible = true;
      p.gfx.alpha = 1;
      this.activeParticles.push(p);
    }
  }

  floatText(x: number, y: number, text: string, opts: { size?: number; color?: number; life?: number; vy?: number } = {}): void {
    const f = this.floaterPool.acquire();
    f.text.text = text;
    f.text.style.fontSize = opts.size ?? 14;
    f.text.style.fill = opts.color ?? 0xffffff;
    f.text.position.set(x, y);
    f.text.visible = true;
    f.text.alpha = 1;
    f.vy = opts.vy ?? -38;
    f.life = opts.life ?? 1.1;
    f.maxLife = f.life;
    f.wobble = rand(0, Math.PI * 2);
    this.activeFloaters.push(f);
  }

  update(dt: number): void {
    if (this.flashT > 0) {
      this.flashT = Math.max(0, this.flashT - dt);
      this.flashOverlay.alpha = this.flashAlpha * (this.flashT / this.flashDur);
    }

    for (let i = this.activeParticles.length - 1; i >= 0; i--) {
      const p = this.activeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.activeParticles.splice(i, 1);
        this.particlePool.release(p);
        continue;
      }
      p.vy += p.gravity * dt;
      p.gfx.x += p.vx * dt;
      p.gfx.y += p.vy * dt;
      const t = p.life / p.maxLife;
      p.gfx.alpha = clamp(t, 0, 1);
      p.gfx.scale.set(0.5 + t * 0.5);
    }

    for (let i = this.activeFloaters.length - 1; i >= 0; i--) {
      const f = this.activeFloaters[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.activeFloaters.splice(i, 1);
        this.floaterPool.release(f);
        continue;
      }
      f.vy *= 1 - Math.min(1, dt * 1.5);
      f.text.y += f.vy * dt;
      const t = f.life / f.maxLife;
      f.text.alpha = clamp(t * 1.4, 0, 1);
    }
  }
}
