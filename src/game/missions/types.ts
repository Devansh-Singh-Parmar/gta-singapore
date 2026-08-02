import type { Container } from "pixi.js";

export interface MissionDialogue {
  name: string;
  portrait: string;
  lines: string[];
}

export type MissionReward = number | { cash: number; respect: number };

/** A mission scene owns its own Pixi container and simulation — the runner
 * only calls this small, uniform interface, so every mission (a 10-second
 * dash or a 4-stage story mission) plugs into the same state machine. */
export interface Mission {
  id: string;
  title: string;
  subtitle: string;
  dialogue?: MissionDialogue;
  status: "playing" | "success" | "fail";
  objectiveText: string;
  objectiveHeadline?: string;
  reward: MissionReward;
  time?: number;
  duration?: number;

  container: Container;

  update(dt: number, axis: { x: number; y: number }): void;
  handleAction?(): void;
  resultLines(): string[];
  destroy(): void;
}

export type MissionFactory = () => Mission;
