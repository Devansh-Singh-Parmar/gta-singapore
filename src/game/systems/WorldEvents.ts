import { choice, rand, type Bounds } from "@/game/core/types";
import { createNpc, createStudentGroup } from "@/game/ai/npcFactory";
import type { NpcState } from "@/game/ai/types";

export interface NpcHost {
  npcs: NpcState[];
  worldBounds: Bounds;
}

export type WorldEventType = "SCHOOL_OUT" | "TOURIST_GROUP" | "LIVESTREAM" | "BUBBLE_TEA" | "TRAIN_DELAY";

export interface BubbleTeaEvent {
  type: "BUBBLE_TEA";
  t: number;
  npcs: NpcState[];
  stall: { x: number; y: number };
  queue: NpcState[];
  spawnTimer: number;
}

export interface StreamerEvent {
  type: "LIVESTREAM";
  t: number;
  npcs: NpcState[];
  streamer: NpcState;
}

export interface GenericEvent {
  type: Exclude<WorldEventType, "BUBBLE_TEA" | "LIVESTREAM">;
  t: number;
  npcs: NpcState[];
}

export type WorldEvent = BubbleTeaEvent | StreamerEvent | GenericEvent;

export interface EventSystemState {
  timer: number;
  active: WorldEvent[];
}

export function createEventSystem(): EventSystemState {
  return { timer: rand(30, 50), active: [] };
}

export function hasActiveEvent(events: EventSystemState, type: WorldEventType): boolean {
  return events.active.some((e) => e.type === type);
}

export const ANCHORS = {
  mrt: { x: 270, y: 330 },
  hawker: { x: 1590, y: 380 },
  market: { x: 310, y: 660 },
  orchard: { x: 1610, y: 680 },
  downtown: { x: 950, y: 550 },
};

function spawnNpc(host: NpcHost, x: number, y: number, opts: Parameters<typeof createNpc>[2]): NpcState {
  const n = createNpc(x, y, opts);
  host.npcs.push(n);
  return n;
}

const EVENT_TYPES: WorldEventType[] = ["SCHOOL_OUT", "TOURIST_GROUP", "LIVESTREAM", "BUBBLE_TEA", "TRAIN_DELAY"];

function startSchoolOut(events: EventSystemState, host: NpcHost, announce: (t: string) => void) {
  const members = createStudentGroup(700, 980, 8);
  members.forEach((n) => { n.eventTag = true; host.npcs.push(n); });
  events.active.push({ type: "SCHOOL_OUT", t: 40, npcs: members });
  announce("School's out — a wave of uniforms floods the pavement.");
}

function startTouristGroup(events: EventSystemState, host: NpcHost, announce: (t: string) => void) {
  const fromLeft = Math.random() < 0.5;
  const edgeX = fromLeft ? 20 : host.worldBounds.x1 - 20;
  const edgeY = rand(200, 900);
  const farX = fromLeft ? host.worldBounds.x1 - 100 : 100;
  const npcs: NpcState[] = [];
  for (let i = 0; i < 6; i++) {
    const n = spawnNpc(host, edgeX + rand(-20, 20), edgeY + rand(-20, 20), {
      personality: "tourist", behavior: "path", speed: rand(24, 32),
    });
    n.path = [{ x: ANCHORS.downtown.x, y: ANCHORS.downtown.y }, { x: farX, y: edgeY }];
    n.eventTag = true;
    npcs.push(n);
  }
  events.active.push({ type: "TOURIST_GROUP", t: 50, npcs });
  announce("A tour group has landed. Selfie sticks at the ready.");
}

function startLivestream(events: EventSystemState, host: NpcHost, announce: (t: string) => void) {
  const candidates = host.npcs.filter((n) => !n.eventTag && !n.isStreamer);
  const streamer = candidates.length
    ? choice(candidates)
    : spawnNpc(host, rand(300, 1600), rand(200, 900), { personality: "influencer", behavior: "wander" });
  streamer.isStreamer = true;
  streamer.speed = Math.min(streamer.speed, 28);
  events.active.push({ type: "LIVESTREAM", t: 32, npcs: [], streamer });
  announce('Someone is livestreaming "authentic Fine City chaos" nearby.');
}

function startBubbleTea(events: EventSystemState, announce: (t: string) => void) {
  const stall = { x: 700, y: 420 };
  events.active.push({ type: "BUBBLE_TEA", t: 45, npcs: [], stall, queue: [], spawnTimer: 0.3 });
  announce("A pop-up bubble tea stall appeared. A queue has already formed out of nowhere.");
}

function tickBubbleTea(ev: BubbleTeaEvent, host: NpcHost, dt: number) {
  ev.spawnTimer -= dt;
  if (ev.spawnTimer <= 0 && ev.queue.length < 7) {
    ev.spawnTimer = rand(1.2, 2.2);
    const idx = ev.queue.length;
    const n = spawnNpc(host, ev.stall.x + 20, ev.stall.y + 22 + idx * 20, { personality: "local", behavior: "still", r: 9 });
    n.eventTag = true;
    ev.queue.push(n);
    ev.npcs.push(n);
  }
}

function startTrainDelay(events: EventSystemState, host: NpcHost, announce: (t: string) => void) {
  const npcs: NpcState[] = [];
  for (let i = 0; i < 5; i++) {
    npcs.push(spawnNpc(host, ANCHORS.mrt.x + rand(-60, 60), ANCHORS.mrt.y + rand(-40, 40), {
      bounds: { x0: ANCHORS.mrt.x - 90, x1: ANCHORS.mrt.x + 90, y0: ANCHORS.mrt.y - 70, y1: ANCHORS.mrt.y + 70 },
      behavior: "wander", speed: rand(15, 30),
    }));
  }
  npcs.forEach((n) => { n.eventTag = true; n.impatient = true; });
  events.active.push({ type: "TRAIN_DELAY", t: 55, npcs });
  announce('Train delayed due to a "signal fault." The platform is now a crush of commuters.');
}

function triggerRandomEvent(events: EventSystemState, host: NpcHost, announce: (t: string) => void) {
  const type = choice(EVENT_TYPES);
  if (type === "SCHOOL_OUT") startSchoolOut(events, host, announce);
  else if (type === "TOURIST_GROUP") startTouristGroup(events, host, announce);
  else if (type === "LIVESTREAM") startLivestream(events, host, announce);
  else if (type === "BUBBLE_TEA") startBubbleTea(events, announce);
  else if (type === "TRAIN_DELAY") startTrainDelay(events, host, announce);
}

function expireEvent(ev: WorldEvent, host: NpcHost) {
  if (ev.type === "LIVESTREAM") ev.streamer.isStreamer = false;
  if (ev.npcs.length) {
    const gone = new Set(ev.npcs);
    host.npcs = host.npcs.filter((n) => !gone.has(n));
  }
}

export function updateEvents(events: EventSystemState, dt: number, host: NpcHost, announce: (t: string) => void): void {
  events.timer -= dt;
  if (events.timer <= 0) {
    events.timer = rand(45, 85);
    triggerRandomEvent(events, host, announce);
  }

  for (let i = events.active.length - 1; i >= 0; i--) {
    const ev = events.active[i];
    if (ev.type === "BUBBLE_TEA") tickBubbleTea(ev, host, dt);
    ev.t -= dt;
    if (ev.t <= 0) {
      expireEvent(ev, host);
      events.active.splice(i, 1);
    }
  }
}
