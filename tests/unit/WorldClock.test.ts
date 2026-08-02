import { describe, expect, it } from "vitest";
import { createClock, updateClock, PHASES } from "@/game/systems/WorldClock";

describe("WorldClock", () => {
  it("starts in the MORNING phase", () => {
    const clock = createClock();
    expect(clock.phase).toBe("MORNING");
  });

  it("returns null on ticks that don't cross a phase boundary", () => {
    const clock = createClock();
    const changed = updateClock(clock, 0.5);
    expect(changed).toBeNull();
  });

  it("cycles through every phase in order and wraps back to MORNING", () => {
    const clock = createClock();
    const transitions: string[] = [];
    // collect one more transition than there are phases, to confirm wraparound
    for (let i = 0; i < 60 * 60 * 10 && transitions.length <= PHASES.length; i++) {
      const changed = updateClock(clock, 1 / 60);
      if (changed) transitions.push(changed);
    }
    expect(transitions.slice(0, PHASES.length)).toEqual([...PHASES.slice(1), PHASES[0]]);
  });
});
