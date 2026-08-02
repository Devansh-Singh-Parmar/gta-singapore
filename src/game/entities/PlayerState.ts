import { clamp } from "@/game/core/types";
import type { Bounds } from "@/game/core/types";

export type Facing = "up" | "down" | "left" | "right";

export interface PlayerState {
  x: number;
  y: number;
  r: number;
  speed: number;
  baseSpeed: number;
  facing: Facing;
  moving: boolean;
  animT: number;
  bumpFlash: number;
  carrying: string | null;
  mass: number;
  collisionR: number;
}

export function createPlayer(x: number, y: number): PlayerState {
  return {
    x, y, r: 10, speed: 130, baseSpeed: 130,
    facing: "down", moving: false, animT: 0, bumpFlash: 0,
    carrying: null, mass: 1, collisionR: 10,
  };
}

export function updatePlayer(p: PlayerState, dt: number, ax: number, ay: number, bounds?: Bounds): void {
  const len = Math.hypot(ax, ay) || 1;
  const nx = ax / len, ny = ay / len;
  p.moving = ax !== 0 || ay !== 0;
  if (p.moving) {
    p.x += nx * p.speed * dt;
    p.y += ny * p.speed * dt;
    if (Math.abs(ax) > Math.abs(ay)) p.facing = ax > 0 ? "right" : "left";
    else if (ay !== 0) p.facing = ay > 0 ? "down" : "up";
    p.animT += dt;
  }
  if (bounds) {
    p.x = clamp(p.x, bounds.x0 + p.r, bounds.x1 - p.r);
    p.y = clamp(p.y, bounds.y0 + p.r, bounds.y1 - p.r);
  }
  if (p.bumpFlash > 0) p.bumpFlash -= dt;
}
