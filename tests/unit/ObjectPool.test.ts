import { describe, expect, it } from "vitest";
import { ObjectPool } from "@/game/core/ObjectPool";

describe("ObjectPool", () => {
  it("reuses released objects instead of allocating new ones", () => {
    let created = 0;
    const pool = new ObjectPool<{ n: number }>(
      () => { created++; return { n: 0 }; },
      (item) => { item.n = 0; },
    );

    const a = pool.acquire();
    a.n = 42;
    pool.release(a);

    const b = pool.acquire();
    expect(b).toBe(a); // same object instance, recycled
    expect(b.n).toBe(0); // reset was applied
    expect(created).toBe(1); // factory only ran once
  });

  it("preallocates the requested number of instances up front", () => {
    let created = 0;
    const pool = new ObjectPool<object>(() => { created++; return {}; }, () => {}, 5);
    expect(created).toBe(5);
    expect(pool.pooledCount).toBe(5);
    expect(pool.activeCount).toBe(0);
  });

  it("tracks active vs pooled counts correctly", () => {
    const pool = new ObjectPool<object>(() => ({}), () => {}, 2);
    const a = pool.acquire();
    pool.acquire();
    expect(pool.activeCount).toBe(2);
    expect(pool.pooledCount).toBe(0);

    pool.release(a);
    expect(pool.activeCount).toBe(1);
    expect(pool.pooledCount).toBe(1);
  });

  it("releaseAll returns every active object to the free list", () => {
    const pool = new ObjectPool<object>(() => ({}), () => {}, 0);
    pool.acquire();
    pool.acquire();
    pool.acquire();
    expect(pool.activeCount).toBe(3);

    pool.releaseAll();
    expect(pool.activeCount).toBe(0);
    expect(pool.pooledCount).toBe(3);
  });

  it("ignores a release() call for an object that was never acquired", () => {
    const pool = new ObjectPool<object>(() => ({}), () => {});
    expect(() => pool.release({})).not.toThrow();
    expect(pool.pooledCount).toBe(0);
  });
});
