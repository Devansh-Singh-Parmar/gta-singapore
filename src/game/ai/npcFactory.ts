import type { Bounds } from "@/game/core/types";
import { rand } from "@/game/core/types";
import { PERSONALITY_DEFAULTS, type NpcState, type Personality, type Behavior } from "./types";

export interface CreateNpcOptions {
  personality?: Personality;
  behavior?: Behavior;
  bounds?: Bounds | null;
  speed?: number;
  r?: number;
  mass?: number;
  collisionR?: number;
  path?: { x: number; y: number }[] | null;
  groupAnchor?: { x: number; y: number } | null;
}

export function createNpc(x: number, y: number, opts: CreateNpcOptions = {}): NpcState {
  const personality = opts.personality ?? "local";
  const def = PERSONALITY_DEFAULTS[personality];
  const r = opts.r ?? def.r;
  const speed = opts.speed ?? rand(def.speedRange[0], def.speedRange[1]);
  const mass = opts.mass ?? def.mass;

  return {
    x, y, vx: 0, vy: 0,
    r,
    collisionR: opts.collisionR ?? (personality === "cleaner" ? r + 8 : r),
    mass,
    speed,
    baseSpeed: speed,
    personality,
    behavior: opts.behavior ?? "wander",
    bounds: opts.bounds ?? null,
    path: opts.path ?? null,
    pathIndex: 0,
    wanderTarget: { x, y },
    wanderTimer: 0,
    groupAnchor: opts.groupAnchor ?? null,
    frozen: false,
    investigating: false,
    idleT: 0,
    facing: 0,
    t1: null,
    t2: 0,
    frameSpeedMult: 1,
    touristState: "walk",
    selfieFlash: 0,
    faceWobble: 0,
    streaming: false,
    tripod: false,
    rainPaused: false,
    isStreamer: false,
    eventTag: false,
    impatient: false,
  };
}

/** A handful of students that loosely wander together around one shared,
 * slowly drifting anchor point instead of scattering independently. */
export function createStudentGroup(x: number, y: number, count = 4): NpcState[] {
  const anchor = { x, y };
  const members: NpcState[] = [];
  for (let i = 0; i < count; i++) {
    const n = createNpc(x + rand(-20, 20), y + rand(-20, 20), {
      personality: "student",
      bounds: { x0: x - 70, x1: x + 70, y0: y - 70, y1: y + 70 },
    });
    n.groupAnchor = anchor;
    members.push(n);
  }
  return members;
}
