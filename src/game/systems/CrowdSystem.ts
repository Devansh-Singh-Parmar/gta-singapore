import { SpatialGrid } from "@/game/core/SpatialGrid";
import { dist } from "@/game/core/types";
import type { Bounds } from "@/game/core/types";

export interface CrowdMember {
  x: number;
  y: number;
  r: number;
  collisionR?: number;
  mass?: number;
}

export interface RectObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pushes two overlapping circles apart, split by relative mass — a heavy
 * auntie or delivery rider barely budges, a phone zombie gives way easily.
 * This one function is what makes crowds jostle and clump into organic jams. */
export function resolvePair(a: CrowdMember, b: CrowdMember): void {
  const ar = a.collisionR ?? a.r, br = b.collisionR ?? b.r;
  const minD = ar + br;
  const d = dist(a.x, a.y, b.x, b.y);
  if (d <= 0 || d >= minD) return;
  const am = a.mass ?? 1, bm = b.mass ?? 1;
  const total = am + bm;
  const overlap = minD - d;
  const nx = (a.x - b.x) / d, ny = (a.y - b.y) / d;
  a.x += nx * overlap * (bm / total);
  a.y += ny * overlap * (bm / total);
  b.x -= nx * overlap * (am / total);
  b.y -= ny * overlap * (am / total);
}

/** Pushes a circular entity out of an axis-aligned rect obstacle (a
 * building, a stall). Handles both partial overlap (nearest point) and full
 * containment (nearest edge) so an entity spawned inside never gets stuck
 * oscillating in a degenerate zero-length push direction. */
export function resolveRect(entity: { x: number; y: number; r: number }, rect: RectObstacle): boolean {
  const fullyInside = entity.x > rect.x && entity.x < rect.x + rect.w &&
    entity.y > rect.y && entity.y < rect.y + rect.h;

  if (fullyInside) {
    const distLeft = entity.x - rect.x;
    const distRight = rect.x + rect.w - entity.x;
    const distTop = entity.y - rect.y;
    const distBottom = rect.y + rect.h - entity.y;
    const min = Math.min(distLeft, distRight, distTop, distBottom);
    if (min === distLeft) entity.x = rect.x - entity.r;
    else if (min === distRight) entity.x = rect.x + rect.w + entity.r;
    else if (min === distTop) entity.y = rect.y - entity.r;
    else entity.y = rect.y + rect.h + entity.r;
    return true;
  }

  const cx = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
  const d = dist(entity.x, entity.y, cx, cy);
  if (d < entity.r && d > 0) {
    const ang = Math.atan2(entity.y - cy, entity.x - cx);
    entity.x = cx + Math.cos(ang) * entity.r;
    entity.y = cy + Math.sin(ang) * entity.r;
    return true;
  }
  return false;
}

/**
 * Broad-phase crowd resolver backed by a spatial grid — O(n) amortized
 * instead of the naive O(n^2) pairwise loop, which is the difference
 * between 300 NPCs running at 60fps and not.
 */
export class CrowdSystem {
  private grid: SpatialGrid<CrowdMember>;

  constructor(cellSize = 96) {
    this.grid = new SpatialGrid<CrowdMember>(cellSize);
  }

  resolve(entities: CrowdMember[]): void {
    this.grid.rebuild(entities);
    this.grid.forEachNearbyPair(resolvePair);
  }

  /** Lightweight obstacle-avoidance steering: entities moving wander/path
   * routes that are about to walk face-first into a neighbor get nudged
   * sideways *before* they collide, rather than only reacting after the
   * fact via resolvePair. Cheap approximation of proper steering behaviors. */
  applyAvoidance<T extends CrowdMember & { vx: number; vy: number; wanderTarget: { x: number; y: number }; frozen: boolean }>(
    entities: T[],
    lookahead = 30,
  ): void {
    for (const n of entities) {
      if (n.frozen) continue;
      const speed = Math.hypot(n.vx, n.vy);
      if (speed < 10) continue;

      const nearby = this.grid.queryRadius(n.x, n.y, lookahead + n.r);
      for (const other of nearby) {
        if (other === n) continue;
        const d = dist(n.x, n.y, other.x, other.y);
        if (d <= 0 || d > lookahead) continue;
        const toOther = Math.atan2(other.y - n.y, other.x - n.x);
        const heading = Math.atan2(n.vy, n.vx);
        const diff = Math.atan2(Math.sin(toOther - heading), Math.cos(toOther - heading));
        if (Math.abs(diff) < 0.6) {
          // something is ahead — sidestep the wander target perpendicular to it
          const side = diff > 0 ? -1 : 1;
          const perp = heading + (Math.PI / 2) * side;
          n.wanderTarget = {
            x: n.wanderTarget.x + Math.cos(perp) * 20,
            y: n.wanderTarget.y + Math.sin(perp) * 20,
          };
          break;
        }
      }
    }
  }
}

export function pushOutOfBounds(entity: { x: number; y: number; r: number }, bounds: Bounds): void {
  entity.x = Math.max(bounds.x0 + entity.r, Math.min(bounds.x1 - entity.r, entity.x));
  entity.y = Math.max(bounds.y0 + entity.r, Math.min(bounds.y1 - entity.r, entity.y));
}
