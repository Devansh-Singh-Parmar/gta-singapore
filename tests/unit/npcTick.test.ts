import { describe, expect, it, vi } from "vitest";
import { createNpc } from "@/game/ai/npcFactory";
import { updateNpc } from "@/game/ai/npcTick";

describe("updateNpc — wander", () => {
  it("moves a wandering NPC toward its target over time", () => {
    const n = createNpc(0, 0, {
      personality: "local", behavior: "wander", speed: 50,
      bounds: { x0: 0, x1: 0, y0: 0, y1: 0 }, // pinned target at origin-ish
    });
    n.wanderTarget = { x: 100, y: 0 };
    n.wanderTimer = 999; // don't let it repick mid-test
    updateNpc(n, 1);
    expect(n.x).toBeGreaterThan(0);
    expect(n.x).toBeLessThanOrEqual(50.01);
  });

  it("phone zombies wander at a fraction of their nominal speed", () => {
    const zombie = createNpc(0, 0, { personality: "phoneZombie", speed: 100, behavior: "wander" });
    const local = createNpc(0, 0, { personality: "local", speed: 100, behavior: "wander" });
    zombie.wanderTarget = { x: 1000, y: 0 };
    zombie.wanderTimer = 999;
    local.wanderTarget = { x: 1000, y: 0 };
    local.wanderTimer = 999;
    updateNpc(zombie, 1);
    updateNpc(local, 1);
    expect(zombie.x).toBeLessThan(local.x);
  });
});

describe("updateNpc — tourist", () => {
  it("eventually freezes into a look/selfie pause and resumes walking", () => {
    const n = createNpc(0, 0, { personality: "tourist", speed: 40, behavior: "wander" });
    n.wanderTarget = { x: 1000, y: 0 };

    let sawFrozen = false;
    for (let i = 0; i < 200; i++) {
      updateNpc(n, 0.1);
      if (n.frozen) sawFrozen = true;
    }
    expect(sawFrozen).toBe(true);
    expect(["walk", "look", "selfie"]).toContain(n.touristState);
  });

  it("never enters the selfie state while it's raining", () => {
    const n = createNpc(0, 0, { personality: "tourist", speed: 40, behavior: "wander" });
    const states = new Set<string>();
    for (let i = 0; i < 300; i++) {
      updateNpc(n, 0.1, { weather: { raining: true } });
      states.add(n.touristState);
    }
    expect(states.has("selfie")).toBe(false);
  });
});

describe("updateNpc — student", () => {
  it("periodically sprints at a speed multiplier", () => {
    const n = createNpc(0, 0, { personality: "student", speed: 60, behavior: "wander" });
    let sawSprint = false;
    for (let i = 0; i < 300; i++) {
      updateNpc(n, 0.1);
      if (n.frameSpeedMult > 1) sawSprint = true;
    }
    expect(sawSprint).toBe(true);
  });
});

describe("updateNpc — influencer", () => {
  it("eventually plants a tripod and streams, then stops", () => {
    const n = createNpc(0, 0, { personality: "influencer", speed: 40, behavior: "wander" });
    let sawStreaming = false;
    for (let i = 0; i < 400; i++) {
      updateNpc(n, 0.1);
      if (n.streaming) sawStreaming = true;
    }
    expect(sawStreaming).toBe(true);
    expect(n.tripod).toBe(n.streaming); // tripod is up exactly while streaming
  });
});

describe("updateNpc — police", () => {
  it("ignores the player when chaos is low", () => {
    const n = createNpc(100, 0, { personality: "police", behavior: "wander" });
    updateNpc(n, 0.1, { player: { x: 0, y: 0, r: 10 }, chaos: 0 });
    expect(n.investigating).toBe(false);
  });

  it("investigates a nearby player once chaos crosses the threshold", () => {
    const n = createNpc(50, 0, { personality: "police", behavior: "wander" });
    updateNpc(n, 0.1, { player: { x: 0, y: 0, r: 10 }, chaos: 3 });
    expect(n.investigating).toBe(true);
    expect(n.wanderTarget).toEqual({ x: 0, y: 0 });
  });

  it("does not investigate a distant player even at high chaos", () => {
    const n = createNpc(10000, 10000, { personality: "police", behavior: "wander" });
    updateNpc(n, 0.1, { player: { x: 0, y: 0, r: 10 }, chaos: 5 });
    expect(n.investigating).toBe(false);
  });

  it("has a shorter detection radius in the rain", () => {
    const near = createNpc(180, 0, { personality: "police", behavior: "wander" });
    updateNpc(near, 0.1, { player: { x: 0, y: 0, r: 10 }, chaos: 5, weather: { raining: true } });
    expect(near.investigating).toBe(false); // 180 > the 130 rain radius
  });
});

describe("updateNpc — flee", () => {
  it("runs away from a nearby player", () => {
    const n = createNpc(20, 0, { personality: "local", behavior: "flee" });
    const startX = n.x;
    updateNpc(n, 0.5, { player: { x: 0, y: 0, r: 10 } });
    expect(n.x).toBeGreaterThan(startX); // fled further from the player
  });
});

describe("updateNpc determinism guard", () => {
  it("never produces NaN positions across a long simulated run", () => {
    vi.spyOn(Math, "random").mockImplementation(() => 0.5);
    const n = createNpc(0, 0, { personality: "auntie", behavior: "wander", bounds: { x0: -100, x1: 100, y0: -100, y1: 100 } });
    for (let i = 0; i < 1000; i++) updateNpc(n, 1 / 60);
    expect(Number.isFinite(n.x)).toBe(true);
    expect(Number.isFinite(n.y)).toBe(true);
    vi.restoreAllMocks();
  });
});
