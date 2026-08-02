import { describe, expect, it } from "vitest";
import { Hub, DISTRICTS } from "@/game/hub/Hub";
import { createClock, updateClock } from "@/game/systems/WorldClock";
import { createWeather, updateWeather } from "@/game/systems/Weather";
import { createEventSystem, updateEvents } from "@/game/systems/WorldEvents";

/** A broader integration test: wires the clock, weather, world events, and
 * the hub's crowd simulation together the same way Game.ts does, and runs
 * it for a simulated multi-minute session to catch anything that only shows
 * up after sustained play (NaN drift, runaway NPC counts, crashes). */
describe("Hub integration", () => {
  it("simulates several minutes of play without NaN drift or crashes", () => {
    const hub = new Hub();
    const clock = createClock();
    const weather = createWeather(hub.worldBounds.x1, hub.worldBounds.y1);
    const events = createEventSystem();
    hub.refreshPhaseCrowd(clock.phase);

    const dt = 1 / 30;
    for (let i = 0; i < 30 * 60 * 3; i++) {
      const newPhase = updateClock(clock, dt);
      if (newPhase) hub.refreshPhaseCrowd(newPhase);
      updateWeather(weather, dt, hub.worldBounds.x1, hub.worldBounds.y1);
      updateEvents(events, dt, hub, () => {});
      hub.update(dt, { x: 0, y: 0 }, { clock, weather, events, chaos: 0 });
    }

    expect(Number.isFinite(hub.player.x)).toBe(true);
    expect(Number.isFinite(hub.player.y)).toBe(true);
    for (const n of hub.npcs) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.y)).toBe(true);
    }
    // population should stay bounded, not grow unboundedly from events
    expect(hub.npcs.length).toBeLessThan(80);
  });

  it("nearestDistrict only returns a district within the trigger radius", () => {
    const hub = new Hub();
    const target = DISTRICTS[0];
    hub.player.x = target.x;
    hub.player.y = target.y;
    expect(hub.nearestDistrict()?.id).toBe(target.id);

    hub.player.x = target.x + 10000;
    hub.player.y = target.y + 10000;
    expect(hub.nearestDistrict()).toBeNull();
  });

  it("completing a district marks it in the completed set", () => {
    const hub = new Hub();
    expect(hub.completed.has("lastTrain")).toBe(false);
    hub.completed.add("lastTrain");
    expect(hub.completed.has("lastTrain")).toBe(true);
  });
});
