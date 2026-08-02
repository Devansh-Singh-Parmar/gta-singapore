import { dist, rand } from "@/game/core/types";
import type { NpcState, NpcTickContext, PlayerLike } from "./types";

function moveToward(n: NpcState, tx: number, ty: number, dt: number, mult = 1): void {
  const d = dist(n.x, n.y, tx, ty) || 1;
  const nx = (tx - n.x) / d, ny = (ty - n.y) / d;
  const finalMult = mult * (n.frameSpeedMult ?? 1);
  n.vx = nx * n.speed * finalMult;
  n.vy = ny * n.speed * finalMult;
  n.x += n.vx * dt;
  n.y += n.vy * dt;
  if (Math.hypot(n.vx, n.vy) > 4) n.facing = Math.atan2(n.vy, n.vx);
}

function locomote(n: NpcState, dt: number, player?: PlayerLike): void {
  if (n.behavior === "still") return;

  if (n.behavior === "wander") {
    n.wanderTimer -= dt;
    if (n.wanderTimer <= 0) {
      n.wanderTimer = rand(1, 3);
      const b = n.bounds;
      n.wanderTarget = b
        ? { x: rand(b.x0, b.x1), y: rand(b.y0, b.y1) }
        : { x: n.x + rand(-60, 60), y: n.y + rand(-60, 60) };
    }
    moveToward(n, n.wanderTarget.x, n.wanderTarget.y, dt, isPhoneZombie(n) ? 0.35 : 1);
  } else if (n.behavior === "flee" && player) {
    const d = dist(n.x, n.y, player.x, player.y);
    if (d < 70) {
      const ang = Math.atan2(n.y - player.y, n.x - player.x);
      moveToward(n, n.x + Math.cos(ang) * 40, n.y + Math.sin(ang) * 40, dt, 1.6);
    } else {
      n.wanderTimer -= dt;
      if (n.wanderTimer <= 0) {
        n.wanderTimer = rand(1, 2.5);
        const b = n.bounds;
        n.wanderTarget = b ? { x: rand(b.x0, b.x1), y: rand(b.y0, b.y1) } : n.wanderTarget;
      }
      moveToward(n, n.wanderTarget.x, n.wanderTarget.y, dt, 0.5);
    }
  } else if (n.behavior === "path" && n.path && n.path.length) {
    const target = n.path[n.pathIndex];
    const d = dist(n.x, n.y, target.x, target.y);
    if (d < 6) {
      n.pathIndex = (n.pathIndex + 1) % n.path.length;
    } else {
      moveToward(n, target.x, target.y, dt, 1);
    }
  }
}

export function isPhoneZombie(n: NpcState): boolean {
  return n.personality === "phoneZombie";
}

// ---- personality behaviors ----

function tickTourist(n: NpcState, dt: number, weather?: NpcTickContext["weather"]): void {
  n.frozen = false;
  if (n.t1 === null) n.t1 = rand(2.5, 5);
  if (n.touristState !== "walk") {
    n.t2 -= dt;
    n.frozen = true;
    n.faceWobble += dt * 1.4;
    if (n.t2 <= 0) n.touristState = "walk";
    return;
  }
  n.t1 -= dt;
  if (n.t1 <= 0) {
    n.t1 = rand(4, 8);
    const raining = weather?.raining;
    if (!raining && Math.random() < 0.55) {
      n.touristState = "selfie"; n.t2 = rand(1.2, 2.2); n.frozen = true; n.selfieFlash = 0.2;
    } else {
      n.touristState = "look"; n.t2 = rand(1.5, 3); n.frozen = true;
    }
  }
}

function tickStudent(n: NpcState, dt: number): void {
  n.frozen = false;
  if (n.t1 === null) n.t1 = rand(4, 9);
  if (n.t2 > 0) {
    n.t2 -= dt;
    n.frameSpeedMult = 2.3;
    if (n.t2 <= 0) n.t2 = 0;
  } else {
    n.t1 -= dt;
    if (n.t1 <= 0) {
      n.t1 = rand(6, 13);
      n.t2 = rand(0.8, 1.6);
    }
  }
}

function tickInfluencer(n: NpcState, dt: number): void {
  n.frozen = false;
  if (n.t1 === null) n.t1 = rand(6, 14);
  if (n.streaming) {
    n.t2 -= dt;
    n.frozen = true;
    if (n.t2 <= 0) { n.streaming = false; n.tripod = false; }
    return;
  }
  n.t1 -= dt;
  if (n.t1 <= 0) {
    n.t1 = rand(16, 30);
    n.streaming = true;
    n.tripod = true;
    n.t2 = rand(5, 9);
    n.frozen = true;
  }
}

function tickPolice(n: NpcState, dt: number, player?: PlayerLike, chaos = 0, weather?: NpcTickContext["weather"]): void {
  n.frozen = false;
  const radius = weather?.raining ? 130 : 220;
  if (player && chaos >= 3) {
    const d = dist(n.x, n.y, player.x, player.y);
    if (d < radius) {
      n.investigating = true;
      n.wanderTarget = { x: player.x, y: player.y };
      n.wanderTimer = 0.4;
      return;
    }
  }
  n.investigating = false;
}

function tickPersonality(n: NpcState, dt: number, ctx: NpcTickContext): void {
  switch (n.personality) {
    case "tourist": tickTourist(n, dt, ctx.weather); break;
    case "student": tickStudent(n, dt); break;
    case "influencer": tickInfluencer(n, dt); break;
    case "police": tickPolice(n, dt, ctx.player, ctx.chaos, ctx.weather); break;
    default: n.frozen = false; break;
  }
}

/** Advances one NPC's simulation by dt seconds. */
export function updateNpc(n: NpcState, dt: number, ctx: NpcTickContext = {}): void {
  n.idleT += dt;
  n.frameSpeedMult = 1;
  tickPersonality(n, dt, ctx);
  if (n.frozen) return;
  locomote(n, dt, ctx.player);
}
