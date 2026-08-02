import { Container } from "pixi.js";
import { clamp, lerp } from "./types";
import type { Bounds } from "./types";

/**
 * Drives a Pixi Container that everything world-space gets parented to.
 * Smoothly follows a target, supports camera shake and zoom, and clamps to
 * world bounds so the view never scrolls past the edge of the map.
 */
export class Camera {
  readonly world: Container;
  x = 0;
  y = 0;
  targetX = 0;
  targetY = 0;
  zoom = 1;
  targetZoom = 1;
  private shakeT = 0;
  private shakeMag = 0;
  private shakeDur = 1;
  viewW: number;
  viewH: number;

  constructor(world: Container, viewW: number, viewH: number) {
    this.world = world;
    this.viewW = viewW;
    this.viewH = viewH;
  }

  follow(x: number, y: number): void {
    this.targetX = x;
    this.targetY = y;
  }

  snapTo(x: number, y: number): void {
    this.x = this.targetX = x;
    this.y = this.targetY = y;
  }

  shake(mag = 6, dur = 0.25): void {
    // A stronger, still-decaying shake overrides a weaker one in progress
    // rather than getting stomped by it.
    const remaining = this.shakeT > 0 ? this.shakeMag * (this.shakeT / this.shakeDur) : 0;
    this.shakeMag = Math.max(remaining, mag);
    this.shakeT = dur;
    this.shakeDur = dur;
  }

  setZoom(z: number): void {
    this.targetZoom = z;
  }

  update(dt: number, bounds?: Bounds, smoothing = 6): void {
    this.x = lerp(this.x, this.targetX, Math.min(1, dt * smoothing));
    this.y = lerp(this.y, this.targetY, Math.min(1, dt * smoothing));
    this.zoom = lerp(this.zoom, this.targetZoom, Math.min(1, dt * 8));
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - dt);

    let cx = this.x, cy = this.y;
    if (bounds) {
      const halfW = this.viewW / 2 / this.zoom;
      const halfH = this.viewH / 2 / this.zoom;
      // if the world is narrower than the viewport, don't fight the clamp
      cx = bounds.x1 - bounds.x0 > halfW * 2 ? clamp(cx, bounds.x0 + halfW, bounds.x1 - halfW) : (bounds.x0 + bounds.x1) / 2;
      cy = bounds.y1 - bounds.y0 > halfH * 2 ? clamp(cy, bounds.y0 + halfH, bounds.y1 - halfH) : (bounds.y0 + bounds.y1) / 2;
    }

    let shakeX = 0, shakeY = 0;
    if (this.shakeT > 0) {
      const t = this.shakeT / this.shakeDur;
      const m = this.shakeMag * t;
      shakeX = (Math.random() * 2 - 1) * m;
      shakeY = (Math.random() * 2 - 1) * m;
    }

    this.world.scale.set(this.zoom);
    this.world.position.set(
      this.viewW / 2 - cx * this.zoom + shakeX,
      this.viewH / 2 - cy * this.zoom + shakeY,
    );
  }

  resize(viewW: number, viewH: number): void {
    this.viewW = viewW;
    this.viewH = viewH;
  }
}
