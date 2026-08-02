import { Graphics } from "pixi.js";
import { clamp } from "@/game/core/types";

type Phase = "idle" | "out" | "in";

/**
 * A full-screen fade used for hub<->mission cuts — swap the scene while the
 * screen is black so the transition never shows a jarring hard cut.
 */
export class ScreenTransition {
  readonly overlay = new Graphics();
  private phase: Phase = "idle";
  private t = 0;
  private duration = 0.25;
  private onBlack: (() => void) | null = null;
  private fired = false;

  constructor(width: number, height: number) {
    this.overlay.rect(0, 0, width, height).fill(0x000000);
    this.overlay.alpha = 0;
    this.overlay.eventMode = "none";
    this.overlay.zIndex = 1000;
  }

  resize(width: number, height: number): void {
    this.overlay.clear();
    this.overlay.rect(0, 0, width, height).fill(0x000000);
  }

  cut(durationEach: number, onBlack: () => void): void {
    this.phase = "out";
    this.t = 0;
    this.duration = durationEach;
    this.onBlack = onBlack;
    this.fired = false;
  }

  get active(): boolean {
    return this.phase !== "idle";
  }

  update(dt: number): void {
    if (this.phase === "idle") return;
    this.t += dt;
    const p = clamp(this.t / this.duration, 0, 1);

    if (this.phase === "out") {
      this.overlay.alpha = p;
      if (p >= 1 && !this.fired) {
        this.fired = true;
        this.onBlack?.();
        this.phase = "in";
        this.t = 0;
      }
    } else if (this.phase === "in") {
      this.overlay.alpha = 1 - p;
      if (p >= 1) this.phase = "idle";
    }
  }
}
