export const PHASES = ["MORNING", "LUNCH", "EVENING", "NIGHT"] as const;
export type Phase = (typeof PHASES)[number];

const PHASE_DURATION = 55; // seconds of real play per phase
const CYCLE_DURATION = PHASE_DURATION * PHASES.length;

export const PHASE_INFO: Record<Phase, { label: string; icon: string; tint: number; tintAlpha: number }> = {
  MORNING: { label: "MORNING RUSH", icon: "\u{1F305}", tint: 0xffbe78, tintAlpha: 0.1 },
  LUNCH: { label: "LUNCH HOUR", icon: "☀️", tint: 0xffffff, tintAlpha: 0.02 },
  EVENING: { label: "EVENING PEAK", icon: "\u{1F307}", tint: 0xff6e46, tintAlpha: 0.13 },
  NIGHT: { label: "LATE NIGHT", icon: "\u{1F319}", tint: 0x0f1437, tintAlpha: 0.35 },
};

export interface Clock {
  t: number;
  phase: Phase;
  phaseT: number;
}

export function createClock(): Clock {
  return { t: 22, phase: "MORNING", phaseT: 0 };
}

/** Returns the new phase name if the phase just changed this tick, else null. */
export function updateClock(clock: Clock, dt: number): Phase | null {
  clock.t = (clock.t + dt) % CYCLE_DURATION;
  const idx = Math.floor(clock.t / PHASE_DURATION);
  const newPhase = PHASES[idx];
  clock.phaseT = (clock.t % PHASE_DURATION) / PHASE_DURATION;
  if (newPhase !== clock.phase) {
    clock.phase = newPhase;
    return newPhase;
  }
  return null;
}
