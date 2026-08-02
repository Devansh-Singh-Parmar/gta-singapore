import type { Bounds, Vec2 } from "@/game/core/types";

export type Personality =
  | "local" | "office" | "tourist" | "student" | "phoneZombie"
  | "auntie" | "rider" | "influencer" | "cleaner" | "police";

export type Behavior = "wander" | "flee" | "path" | "still";

export interface PlayerLike extends Vec2 {
  r: number;
}

export interface WeatherLike {
  raining: boolean;
}

/** Framework-agnostic simulation state for one NPC — no Pixi, no rendering.
 * Kept separate so AI logic is trivially unit-testable and reusable if the
 * renderer ever changes. */
export interface NpcState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  collisionR: number;
  mass: number;
  speed: number;
  baseSpeed: number;
  personality: Personality;
  behavior: Behavior;
  bounds: Bounds | null;
  path: Vec2[] | null;
  pathIndex: number;
  wanderTarget: Vec2;
  wanderTimer: number;
  groupAnchor: Vec2 | null;
  frozen: boolean;
  investigating: boolean;
  idleT: number;
  facing: number;

  // internal personality-tick timers (generic scratch space)
  t1: number | null;
  t2: number;
  frameSpeedMult: number;

  // personality-specific display state
  touristState: "walk" | "look" | "selfie";
  selfieFlash: number;
  faceWobble: number;
  streaming: boolean;
  tripod: boolean;
  shelterChance?: number;
  rainPaused: boolean;
  isStreamer: boolean;
  eventTag: boolean;
  impatient: boolean;
}

export interface NpcTickContext {
  player?: PlayerLike;
  chaos?: number;
  weather?: WeatherLike;
}

export const PERSONALITY_DEFAULTS: Record<Personality, { speedRange: [number, number]; r: number; mass: number }> = {
  local: { speedRange: [30, 55], r: 9, mass: 1 },
  office: { speedRange: [95, 140], r: 8, mass: 1 },
  tourist: { speedRange: [25, 40], r: 10, mass: 1 },
  student: { speedRange: [55, 80], r: 8, mass: 0.8 },
  phoneZombie: { speedRange: [18, 28], r: 9, mass: 1 },
  auntie: { speedRange: [16, 26], r: 10, mass: 3 },
  rider: { speedRange: [150, 190], r: 9, mass: 2.4 },
  influencer: { speedRange: [35, 50], r: 9, mass: 1 },
  cleaner: { speedRange: [22, 32], r: 9, mass: 2 },
  police: { speedRange: [45, 65], r: 9, mass: 1.5 },
};
