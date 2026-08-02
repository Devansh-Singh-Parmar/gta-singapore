import type { EffectsSystem } from "@/game/systems/EffectsSystem";
import type { Mission } from "./types";
import { createLastTrainMission } from "./lastTrain";
import { createChopeWarsMission } from "./chopeWars";
import { createDurianExpressMission } from "./durianExpress";
import { createOrchardCrossingMission } from "./orchardCrossing";
import { createGumRunMission } from "./gumRun";

export const MISSION_FACTORIES: Record<string, (effects: EffectsSystem) => Mission> = {
  lastTrain: createLastTrainMission,
  chopeWars: createChopeWarsMission,
  durianExpress: createDurianExpressMission,
  orchardCrossing: createOrchardCrossingMission,
  gumRun: createGumRunMission,
};

export type { Mission } from "./types";
