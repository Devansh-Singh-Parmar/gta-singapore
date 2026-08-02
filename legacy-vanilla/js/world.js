import { NPC, createStudentGroup } from './entities.js';
import { rand, choice } from './utils.js';

// ---- time of day ----

export const PHASES = ['MORNING', 'LUNCH', 'EVENING', 'NIGHT'];
const PHASE_DURATION = 55; // seconds of real play per phase
const CYCLE_DURATION = PHASE_DURATION * PHASES.length;

export const PHASE_INFO = {
  MORNING: { label: 'MORNING RUSH', icon: '\u{1F305}', tint: 'rgba(255,190,120,0.10)' },
  LUNCH: { label: 'LUNCH HOUR', icon: '☀️', tint: 'rgba(255,255,255,0.02)' },
  EVENING: { label: 'EVENING PEAK', icon: '\u{1F307}', tint: 'rgba(255,110,70,0.13)' },
  NIGHT: { label: 'LATE NIGHT', icon: '\u{1F319}', tint: 'rgba(15,20,55,0.35)' },
};

export function createClock() {
  return { t: 22, phase: 'MORNING', phaseT: 0 };
}

// Returns the new phase name if the phase just changed, else null.
export function updateClock(clock, dt) {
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

// ---- weather ----

export function createWeather() {
  return { raining: false, intensity: 0, timer: rand(35, 60), drops: makeDrops() };
}

function makeDrops() {
  const drops = [];
  for (let i = 0; i < 160; i++) {
    drops.push({ x: rand(0, 1900), y: rand(0, 1100), len: rand(8, 18), speed: rand(500, 800) });
  }
  return drops;
}

// Returns an announcement string on a rain state change, else null.
export function updateWeather(weather, dt) {
  weather.timer -= dt;
  let announcement = null;
  if (weather.timer <= 0) {
    weather.raining = !weather.raining;
    weather.timer = weather.raining ? rand(20, 34) : rand(55, 95);
    announcement = weather.raining
      ? 'Rain incoming. Umbrellas deploy citywide in under four seconds.'
      : 'Rain has stopped. Everyone pretends they were not affected.';
  }
  const target = weather.raining ? 1 : 0;
  weather.intensity += (target - weather.intensity) * Math.min(1, dt * 0.6);
  if (weather.intensity > 0.01) {
    for (const d of weather.drops) {
      d.y += d.speed * dt;
      d.x -= 30 * dt;
      if (d.y > 1100) { d.y = -20; d.x = rand(0, 1900); }
    }
  }
  return announcement;
}

// ---- shared landmarks used to bias crowds/events toward real places ----

export const ANCHORS = {
  mrt: { x: 270, y: 330 },
  hawker: { x: 1590, y: 380 },
  market: { x: 310, y: 660 },
  orchard: { x: 1610, y: 680 },
  downtown: { x: 950, y: 550 },
};

// ---- random world events ----

const EVENT_TYPES = ['SCHOOL_OUT', 'TOURIST_GROUP', 'LIVESTREAM', 'BUBBLE_TEA', 'TRAIN_DELAY'];

export function createEventSystem() {
  return { timer: rand(30, 50), active: [] };
}

export function hasActiveEvent(events, type) {
  return events.active.some(e => e.type === type);
}

function spawnNPC(hub, x, y, opts) {
  const n = new NPC(x, y, opts);
  hub.npcs.push(n);
  return n;
}

function startSchoolOut(events, hub, announce) {
  const members = createStudentGroup(700, 980, 8);
  members.forEach(n => { n.eventTag = true; hub.npcs.push(n); });
  events.active.push({ type: 'SCHOOL_OUT', t: 40, npcs: members });
  announce("School's out — a wave of uniforms floods the pavement.");
}

function startTouristGroup(events, hub, announce) {
  const fromLeft = Math.random() < 0.5;
  const edgeX = fromLeft ? 20 : hub.worldBounds.x1 - 20;
  const edgeY = rand(200, 900);
  const farX = fromLeft ? hub.worldBounds.x1 - 100 : 100;
  const npcs = [];
  for (let i = 0; i < 6; i++) {
    const n = spawnNPC(hub, edgeX + rand(-20, 20), edgeY + rand(-20, 20), {
      personality: 'tourist', behavior: 'path', speed: rand(24, 32),
    });
    n.path = [{ x: ANCHORS.downtown.x, y: ANCHORS.downtown.y }, { x: farX, y: edgeY }];
    n.eventTag = true;
    npcs.push(n);
  }
  events.active.push({ type: 'TOURIST_GROUP', t: 50, npcs });
  announce('A tour group has landed. Selfie sticks at the ready.');
}

function startLivestream(events, hub, announce) {
  const candidates = hub.npcs.filter(n => !n.eventTag && !n.isStreamer);
  const streamer = candidates.length
    ? choice(candidates)
    : spawnNPC(hub, rand(300, 1600), rand(200, 900), { personality: 'influencer', behavior: 'wander' });
  streamer.isStreamer = true;
  streamer.speed = Math.min(streamer.speed, 28);
  events.active.push({ type: 'LIVESTREAM', t: 32, npcs: [], streamer });
  announce('Someone is livestreaming "authentic Fine City chaos" nearby.');
}

function startBubbleTea(events, hub, announce) {
  const stall = { x: 700, y: 420 };
  events.active.push({ type: 'BUBBLE_TEA', t: 45, npcs: [], stall, queue: [], spawnTimer: 0.3 });
  announce('A pop-up bubble tea stall appeared. A queue has already formed out of nowhere.');
}

function tickBubbleTea(ev, hub, dt) {
  ev.spawnTimer -= dt;
  if (ev.spawnTimer <= 0 && ev.queue.length < 7) {
    ev.spawnTimer = rand(1.2, 2.2);
    const idx = ev.queue.length;
    const n = spawnNPC(hub, ev.stall.x + 20, ev.stall.y + 22 + idx * 20, {
      behavior: 'still', color: '#ff9f5b', r: 9,
    });
    n.eventTag = true;
    ev.queue.push(n);
    ev.npcs.push(n);
  }
}

function startTrainDelay(events, hub, announce) {
  const npcs = [];
  for (let i = 0; i < 5; i++) {
    npcs.push(spawnNPC(hub, ANCHORS.mrt.x + rand(-60, 60), ANCHORS.mrt.y + rand(-40, 40), {
      bounds: { x0: ANCHORS.mrt.x - 90, x1: ANCHORS.mrt.x + 90, y0: ANCHORS.mrt.y - 70, y1: ANCHORS.mrt.y + 70 },
      behavior: 'wander', speed: rand(15, 30), color: '#5b8cff',
    }));
  }
  npcs.forEach(n => { n.eventTag = true; n.impatient = true; });
  events.active.push({ type: 'TRAIN_DELAY', t: 55, npcs });
  announce('Train delayed due to a "signal fault." The platform is now a crush of commuters.');
}

function triggerRandomEvent(events, hub, announce) {
  const type = choice(EVENT_TYPES);
  if (type === 'SCHOOL_OUT') startSchoolOut(events, hub, announce);
  else if (type === 'TOURIST_GROUP') startTouristGroup(events, hub, announce);
  else if (type === 'LIVESTREAM') startLivestream(events, hub, announce);
  else if (type === 'BUBBLE_TEA') startBubbleTea(events, hub, announce);
  else if (type === 'TRAIN_DELAY') startTrainDelay(events, hub, announce);
}

function expireEvent(ev, hub) {
  if (ev.streamer) ev.streamer.isStreamer = false;
  if (ev.npcs && ev.npcs.length) {
    const gone = new Set(ev.npcs);
    hub.npcs = hub.npcs.filter(n => !gone.has(n));
  }
}

export function updateEvents(events, dt, hub, announce) {
  events.timer -= dt;
  if (events.timer <= 0) {
    events.timer = rand(45, 85);
    triggerRandomEvent(events, hub, announce);
  }

  for (let i = events.active.length - 1; i >= 0; i--) {
    const ev = events.active[i];
    if (ev.type === 'BUBBLE_TEA') tickBubbleTea(ev, hub, dt);
    ev.t -= dt;
    if (ev.t <= 0) {
      expireEvent(ev, hub);
      events.active.splice(i, 1);
    }
  }
}
