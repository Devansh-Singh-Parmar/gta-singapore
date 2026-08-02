import { describe, expect, it } from "vitest";
import { CrowdSystem, resolvePair, resolveRect } from "@/game/systems/CrowdSystem";
import { dist } from "@/game/core/types";

describe("resolvePair", () => {
  it("separates two overlapping equal-mass circles evenly", () => {
    const a = { x: 0, y: 0, r: 10, mass: 1 };
    const b = { x: 5, y: 0, r: 10, mass: 1 };
    resolvePair(a, b);
    const d = dist(a.x, a.y, b.x, b.y);
    expect(d).toBeCloseTo(20, 5);
    // symmetric masses push each entity by the same amount
    expect(Math.abs(a.x - 0)).toBeCloseTo(Math.abs(b.x - 5), 5);
  });

  it("displaces a heavy entity far less than a light one (auntie vs local)", () => {
    const heavy = { x: 0, y: 0, r: 10, mass: 3 };
    const light = { x: 15, y: 0, r: 10, mass: 1 };
    const heavyStart = heavy.x;
    const lightStart = light.x;
    resolvePair(heavy, light);

    const heavyMoved = Math.abs(heavy.x - heavyStart);
    const lightMoved = Math.abs(light.x - lightStart);
    // heavy (mass 3) should move exactly 1/3 as far as light (mass 1)
    expect(heavyMoved / lightMoved).toBeCloseTo(1 / 3, 2);
  });

  it("does nothing when circles don't overlap", () => {
    const a = { x: 0, y: 0, r: 5, mass: 1 };
    const b = { x: 100, y: 0, r: 5, mass: 1 };
    resolvePair(a, b);
    expect(a.x).toBe(0);
    expect(b.x).toBe(100);
  });

  it("respects collisionR over r when present (cleaner's cart footprint)", () => {
    const cart = { x: 0, y: 0, r: 9, collisionR: 20, mass: 2 };
    const passerby = { x: 15, y: 0, r: 9, mass: 1 };
    resolvePair(cart, passerby);
    // r-only distance (18) would not overlap at 15 apart, but collisionR (29) does
    const d = dist(cart.x, cart.y, passerby.x, passerby.y);
    expect(d).toBeCloseTo(29, 5);
  });
});

describe("resolveRect", () => {
  it("pushes an entity out of a rect it's fully inside via the nearest edge", () => {
    const entity = { x: 5, y: 5, r: 3 };
    const rect = { x: 0, y: 0, w: 100, h: 100 };
    const moved = resolveRect(entity, rect);
    expect(moved).toBe(true);
    // nearest edge from (5,5) in a 100x100 box is the top or left edge (tied at 5)
    expect(entity.x < 0 || entity.y < 0).toBe(true);
  });

  it("pushes an entity out of a rect it's partially overlapping", () => {
    const entity = { x: -2, y: 50, r: 5 };
    const rect = { x: 0, y: 0, w: 100, h: 100 };
    const moved = resolveRect(entity, rect);
    expect(moved).toBe(true);
    expect(entity.x).toBeLessThan(0);
  });

  it("leaves an entity outside the rect untouched", () => {
    const entity = { x: -50, y: -50, r: 5 };
    const rect = { x: 0, y: 0, w: 100, h: 100 };
    const moved = resolveRect(entity, rect);
    expect(moved).toBe(false);
    expect(entity.x).toBe(-50);
  });
});

describe("CrowdSystem", () => {
  it("resolves overlaps for a whole crowd via the spatial grid", () => {
    const entities = [
      { x: 0, y: 0, r: 10, mass: 1 },
      { x: 5, y: 0, r: 10, mass: 1 },
      { x: 10, y: 0, r: 10, mass: 1 },
    ];
    const crowd = new CrowdSystem(50);
    for (let i = 0; i < 30; i++) crowd.resolve(entities);

    // after enough resolution passes, no pair should still meaningfully overlap
    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        const d = dist(entities[i].x, entities[i].y, entities[j].x, entities[j].y);
        expect(d).toBeGreaterThanOrEqual(entities[i].r + entities[j].r - 0.5);
      }
    }
  });
});
