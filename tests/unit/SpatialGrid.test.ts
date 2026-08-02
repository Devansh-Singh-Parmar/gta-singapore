import { describe, expect, it } from "vitest";
import { SpatialGrid } from "@/game/core/SpatialGrid";

interface Point { x: number; y: number; id: number; }

describe("SpatialGrid", () => {
  it("queryRadius finds only points within the searched cells", () => {
    const grid = new SpatialGrid<Point>(50);
    const points: Point[] = [
      { x: 0, y: 0, id: 1 },
      { x: 10, y: 10, id: 2 },
      { x: 500, y: 500, id: 3 },
    ];
    grid.rebuild(points);

    const near = grid.queryRadius(0, 0, 30);
    const ids = near.map((p) => p.id).sort();
    expect(ids).toEqual([1, 2]);
  });

  it("forEachNearbyPair visits every close pair exactly once", () => {
    const grid = new SpatialGrid<Point>(50);
    const points: Point[] = [
      { x: 0, y: 0, id: 1 },
      { x: 5, y: 5, id: 2 },
      { x: 10, y: 0, id: 3 },
      { x: 1000, y: 1000, id: 4 }, // far away, should never pair with anything
    ];
    grid.rebuild(points);

    const seen = new Map<string, number>();
    grid.forEachNearbyPair((a, b) => {
      const key = [a.id, b.id].sort((x, y) => x - y).join("-");
      seen.set(key, (seen.get(key) ?? 0) + 1);
    });

    // every visited pair must be visited exactly once
    for (const count of seen.values()) expect(count).toBe(1);

    // the three close points must all have paired with each other
    expect(seen.has("1-2")).toBe(true);
    expect(seen.has("1-3")).toBe(true);
    expect(seen.has("2-3")).toBe(true);

    // the far point must never appear in any pair
    for (const key of seen.keys()) expect(key.includes("4")).toBe(false);
  });

  it("rebuild clears stale entries from the previous frame", () => {
    const grid = new SpatialGrid<Point>(50);
    grid.rebuild([{ x: 0, y: 0, id: 1 }]);
    expect(grid.queryRadius(0, 0, 10)).toHaveLength(1);

    grid.rebuild([]);
    expect(grid.queryRadius(0, 0, 10)).toHaveLength(0);
  });
});
