import { describe, expect, it } from "vitest";
import { createWeather, updateWeather } from "@/game/systems/Weather";

describe("Weather", () => {
  it("starts dry", () => {
    const w = createWeather(1000, 1000);
    expect(w.raining).toBe(false);
    expect(w.intensity).toBe(0);
  });

  it("eventually starts raining and announces it", () => {
    const w = createWeather(1000, 1000);
    w.timer = 0.01;
    const msg = updateWeather(w, 0.02, 1000, 1000);
    expect(w.raining).toBe(true);
    expect(msg).toMatch(/rain/i);
  });

  it("intensity ramps toward 1 while raining and back toward 0 once it stops", () => {
    const w = createWeather(1000, 1000);
    w.raining = true;
    w.intensity = 0;
    for (let i = 0; i < 30; i++) updateWeather(w, 0.1, 1000, 1000);
    expect(w.intensity).toBeGreaterThan(0.5);

    w.raining = false;
    w.timer = 999; // don't let it flip back on mid-test
    for (let i = 0; i < 30; i++) updateWeather(w, 0.1, 1000, 1000);
    expect(w.intensity).toBeLessThan(0.5);
  });

  it("keeps rain drops within the world bounds by wrapping them", () => {
    const w = createWeather(500, 500);
    w.raining = true;
    w.intensity = 1;
    for (const d of w.drops) d.y = 499;
    updateWeather(w, 1, 500, 500);
    for (const d of w.drops) expect(d.y).toBeLessThan(500);
  });
});
