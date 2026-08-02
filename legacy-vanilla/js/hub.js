import { Player, NPC, createStudentGroup } from './entities.js';
import { dist, drawRoundRect, pushOutOfRect, rand, clamp, choice } from './utils.js';
import { PHASE_INFO } from './world.js';
import { fx } from './fx.js';

// World is bigger than the viewport; camera follows the player.
export const WORLD = { w: 1900, h: 1100 };
export const VIEW = { w: 960, h: 540 };

// Marker positions sit just outside their themed building (an "entrance
// plaza"), never inside the building's own rect — otherwise the collision
// push-out can shove the player just past the trigger radius.
export const DISTRICTS = [
  { id: 'lastTrain', name: 'BUGIS-ish MRT', x: 270, y: 330, color: '#3a7bd5', missionTitle: 'LAST TRAIN HOME' },
  { id: 'chopeWars', name: 'HAWKER CENTRE', x: 1590, y: 380, color: '#e08b1d', missionTitle: 'THE CHOPE WARS' },
  { id: 'durianExpress', name: 'WET MARKET', x: 310, y: 660, color: '#6ba832', missionTitle: 'DURIAN EXPRESS' },
  { id: 'orchardCrossing', name: 'ORCHARD RD', x: 1610, y: 680, color: '#c23bd6', missionTitle: 'JAYWALKER\'S GAMBIT' },
  { id: 'gumRun', name: "UNCLE LIM'S MINI MART", x: 1835, y: 260, color: '#ffd23f', missionTitle: 'OPERATION BUBBLE GUM' },
];

function buildingBlock(x, y, w, h, color) {
  return { x, y, w, h, color };
}

export function createHub() {
  const buildings = [
    buildingBlock(140, 90, 260, 200, '#274b7a'),
    buildingBlock(1440, 120, 300, 220, '#8a5a1d'),
    buildingBlock(160, 700, 300, 220, '#3d6b23'),
    buildingBlock(1460, 720, 300, 220, '#7a2f86'),
    buildingBlock(1150, 630, 200, 140, '#444'),
    buildingBlock(60, 420, 160, 120, '#333'),
    buildingBlock(1680, 460, 160, 120, '#333'),
    buildingBlock(900, 60, 120, 120, '#333'),
    buildingBlock(900, 900, 120, 120, '#333'),
    buildingBlock(1780, 140, 110, 90, '#b8860b'),
  ];

  const decor = [];
  for (let i = 0; i < 40; i++) {
    decor.push({
      x: Math.random() * WORLD.w,
      y: Math.random() * WORLD.h,
      r: 4 + Math.random() * 6,
      type: Math.random() > 0.5 ? 'tree' : 'bush',
    });
  }

  const npcs = [];
  const fullBounds = { x0: 0, x1: WORLD.w, y0: 0, y1: WORLD.h };
  const spawn = (personality, count, opts = {}) => {
    for (let i = 0; i < count; i++) {
      npcs.push(new NPC(rand(60, WORLD.w - 60), rand(60, WORLD.h - 60), {
        personality, bounds: fullBounds, behavior: 'wander', ...opts,
      }));
    }
  };

  spawn('local', 4);
  spawn('office', 4);
  spawn('tourist', 3);
  spawn('phoneZombie', 4);
  spawn('auntie', 3);
  spawn('rider', 2);
  spawn('influencer', 2);
  spawn('cleaner', 2);
  // police get wide fixed patrol beats rather than free-roaming bounds
  npcs.push(new NPC(WORLD.w * 0.25, WORLD.h * 0.25, {
    personality: 'police', behavior: 'wander',
    bounds: { x0: 0, x1: WORLD.w * 0.55, y0: 0, y1: WORLD.h * 0.55 },
  }));
  npcs.push(new NPC(WORLD.w * 0.75, WORLD.h * 0.75, {
    personality: 'police', behavior: 'wander',
    bounds: { x0: WORLD.w * 0.45, x1: WORLD.w, y0: WORLD.h * 0.45, y1: WORLD.h },
  }));
  npcs.push(...createStudentGroup(WORLD.w * 0.55, WORLD.h * 0.35, 4));

  const player = new Player(WORLD.w / 2, WORLD.h / 2 + 60);

  return {
    buildings, decor, npcs, player,
    completed: new Set(),
    camera: { x: player.x, y: player.y },
    worldBounds: { x0: 0, y0: 0, x1: WORLD.w, y1: WORLD.h },
    phaseCrowd: [],
  };
}

// Swaps out the temporary "ambient crowd" for whichever phase just started —
// a burst of commuters near the MRT at evening, a packed hawker centre at
// lunch, brisk office workers in the morning. Called on every phase change.
export function refreshPhaseCrowd(hub, phase) {
  if (hub.phaseCrowd.length) {
    const gone = new Set(hub.phaseCrowd);
    hub.npcs = hub.npcs.filter(n => !gone.has(n));
    hub.phaseCrowd = [];
  }

  const add = (x, y, opts) => {
    const n = new NPC(x, y, opts);
    hub.npcs.push(n);
    hub.phaseCrowd.push(n);
  };

  if (phase === 'MORNING') {
    for (let i = 0; i < 7; i++) {
      const alongHorizontal = Math.random() < 0.5;
      const x = alongHorizontal ? rand(80, WORLD.w - 80) : WORLD.w / 2 + rand(-50, 50);
      const y = alongHorizontal ? WORLD.h / 2 + rand(-50, 50) : rand(80, WORLD.h - 80);
      add(x, y, {
        bounds: { x0: 0, x1: WORLD.w, y0: 0, y1: WORLD.h },
        behavior: 'wander', speed: rand(95, 135), color: '#ffd23f', r: 8,
      });
    }
  } else if (phase === 'LUNCH') {
    const a = DISTRICTS.find(d => d.id === 'chopeWars');
    for (let i = 0; i < 9; i++) {
      add(a.x + rand(-90, 90), a.y + rand(-80, 80), {
        bounds: { x0: a.x - 120, x1: a.x + 120, y0: a.y - 100, y1: a.y + 100 },
        behavior: 'wander', speed: rand(25, 45), color: '#ff9f5b', r: 8,
      });
    }
  } else if (phase === 'EVENING') {
    const a = DISTRICTS.find(d => d.id === 'lastTrain');
    for (let i = 0; i < 9; i++) {
      add(a.x + rand(-90, 90), a.y + rand(-80, 80), {
        bounds: { x0: a.x - 120, x1: a.x + 120, y0: a.y - 100, y1: a.y + 100 },
        behavior: 'wander', speed: rand(20, 40), color: '#5b8cff', r: 8,
      });
    }
  }
  // NIGHT: no extra crowd — the streets thin out.
}

// Pushes two overlapping circles apart, split by relative mass — a heavy
// auntie or delivery rider barely budges, a phone zombie gives way easily.
// This one function is what makes crowds jostle and clumps jam up.
function resolvePair(a, b) {
  const ar = a.collisionR ?? a.r, br = b.collisionR ?? b.r;
  const minD = ar + br;
  const d = dist(a.x, a.y, b.x, b.y);
  if (d <= 0 || d >= minD) return;
  const am = a.mass ?? 1, bm = b.mass ?? 1;
  const total = am + bm;
  const overlap = minD - d;
  const nx = (a.x - b.x) / d, ny = (a.y - b.y) / d;
  a.x += nx * overlap * (bm / total);
  a.y += ny * overlap * (bm / total);
  b.x -= nx * overlap * (am / total);
  b.y -= ny * overlap * (am / total);
}

export function updateHub(hub, dt, axis, world) {
  const { clock, weather, events } = world;
  const chaos = world.chaos ?? 0;
  const trainDelayed = events.active.some(e => e.type === 'TRAIN_DELAY');

  // rain crowds everyone under umbrellas and fogs up the view — the player
  // wades through it a little slower too, same as everyone else
  if (hub.player.baseSpeed === undefined) hub.player.baseSpeed = hub.player.speed;
  hub.player.speed = hub.player.baseSpeed * (weather.raining ? 0.82 : 1);
  hub.player.update(dt, axis.x, axis.y, { x0: 0, x1: WORLD.w, y0: 0, y1: WORLD.h });

  // attractor points anyone might drift toward: a random-event streamer,
  // or any influencer currently mid-livestream
  const attractors = [];
  const streamerEvent = events.active.find(e => e.type === 'LIVESTREAM');
  if (streamerEvent) attractors.push(streamerEvent.streamer);
  for (const n of hub.npcs) if (n.streaming) attractors.push(n);

  const driftedAnchors = new WeakSet();

  for (const n of hub.npcs) {
    if (n.baseSpeed === undefined) n.baseSpeed = n.speed;
    if (n.shelterChance === undefined) n.shelterChance = Math.random();

    if (n.groupAnchor && !driftedAnchors.has(n.groupAnchor)) {
      driftedAnchors.add(n.groupAnchor);
      n.groupAnchor.x = clamp(n.groupAnchor.x + rand(-1, 1) * 30 * dt, 80, WORLD.w - 80);
      n.groupAnchor.y = clamp(n.groupAnchor.y + rand(-1, 1) * 30 * dt, 80, WORLD.h - 80);
    }
    if (n.groupAnchor) {
      n.bounds = {
        x0: n.groupAnchor.x - 70, x1: n.groupAnchor.x + 70,
        y0: n.groupAnchor.y - 70, y1: n.groupAnchor.y + 70,
      };
    }

    let mult = 1;
    n.rainPaused = false;
    if (weather.raining) {
      mult *= 0.55;
      if (n.shelterChance < 0.18) n.rainPaused = true;
    }
    if (clock.phase === 'NIGHT') mult *= 0.65;
    // a delayed train means surging delivery demand — riders put the pedal down
    if (trainDelayed && n.personality === 'rider') mult *= 1.4;
    n.speed = n.baseSpeed * mult;

    if (n.rainPaused) continue;
    n.update(dt, { player: hub.player, chaos, weather });

    // stranded commuters get impatient the longer the delay drags on
    if (n.impatient && Math.random() < dt * 0.35) {
      fx.floatText(n.x, n.y - n.r - 6, choice(['\u{23F0}', '\u{1F624}', '\u{1F4A2}']), { size: 13, life: 0.8 });
    }

    for (const s of attractors) {
      if (n === s || n.eventTag) continue;
      const d = dist(n.x, n.y, s.x, s.y);
      if (d < 260 && Math.random() < 0.015) {
        n.wanderTarget = { x: s.x + rand(-40, 40), y: s.y + rand(-40, 40) };
        n.wanderTimer = rand(1, 2);
      }
    }
  }

  // npc-npc crowd physics — this is what makes packed areas jostle and jam
  for (let i = 0; i < hub.npcs.length; i++) {
    for (let j = i + 1; j < hub.npcs.length; j++) {
      resolvePair(hub.npcs[i], hub.npcs[j]);
    }
  }
  // player is part of the same crowd — aunties and riders barely yield.
  // A fresh collision (not one we're still overlapping from last frame)
  // gets a little reaction: a nudge of shake, a puff, a grumpy emoji.
  hub.bumpCooldown = (hub.bumpCooldown ?? 0) - dt;
  for (const n of hub.npcs) {
    const preD = dist(hub.player.x, hub.player.y, n.x, n.y);
    const minD = (n.collisionR ?? n.r) + hub.player.r;
    if (preD < minD && hub.bumpCooldown <= 0) {
      hub.bumpCooldown = 0.5;
      fx.shake(3, 0.12);
      const emoji = n.personality === 'auntie' ? '\u{1F620}'
        : n.personality === 'phoneZombie' ? '\u{1F4F1}'
        : n.personality === 'rider' ? '\u{1F6F5}'
        : choice(['\u{1F624}', '\u{1F4A2}', '\u{1F605}']);
      fx.floatText(hub.player.x, hub.player.y - hub.player.r - 8, emoji, { size: 15, life: 0.7 });
      fx.burst(hub.player.x, hub.player.y, { count: 5, colors: ['#ffffff', '#cccccc'], speed: 60, life: 0.3, size: 2 });
    }
    resolvePair(hub.player, n);
  }

  // soft collision push against buildings — player and npcs alike
  for (const b of hub.buildings) {
    pushOutOfRect(hub.player, b);
    for (const n of hub.npcs) pushOutOfRect(n, b);
  }

  hub.camera.x += (hub.player.x - hub.camera.x) * Math.min(1, dt * 6);
  hub.camera.y += (hub.player.y - hub.camera.y) * Math.min(1, dt * 6);
  hub.camera.x = Math.max(VIEW.w / 2, Math.min(WORLD.w - VIEW.w / 2, hub.camera.x));
  hub.camera.y = Math.max(VIEW.h / 2, Math.min(WORLD.h - VIEW.h / 2, hub.camera.y));
}

export function nearestDistrict(hub) {
  let best = null, bestD = 70;
  for (const d of DISTRICTS) {
    const dd = dist(hub.player.x, hub.player.y, d.x, d.y);
    if (dd < bestD) { bestD = dd; best = d; }
  }
  return best;
}

export function drawHub(ctx, hub, t, world) {
  const { clock, weather, events } = world;
  const shake = fx.getShakeOffset();
  const camX = hub.camera.x - VIEW.w / 2 - shake.x;
  const camY = hub.camera.y - VIEW.h / 2 - shake.y;
  ctx.save();
  ctx.translate(-camX, -camY);

  // ground
  ctx.fillStyle = '#1b2a1e';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  // grid roads
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= WORLD.w; x += 120) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.h); ctx.stroke();
  }
  for (let y = 0; y <= WORLD.h; y += 120) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.w, y); ctx.stroke();
  }

  // main roads (asphalt cross)
  ctx.fillStyle = '#2b2b2f';
  ctx.fillRect(0, WORLD.h / 2 - 60, WORLD.w, 120);
  ctx.fillRect(WORLD.w / 2 - 60, 0, 120, WORLD.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.setLineDash([20, 16]);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, WORLD.h / 2); ctx.lineTo(WORLD.w, WORLD.h / 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(WORLD.w / 2, 0); ctx.lineTo(WORLD.w / 2, WORLD.h); ctx.stroke();
  ctx.setLineDash([]);

  // decor
  for (const d of hub.decor) {
    ctx.fillStyle = d.type === 'tree' ? '#2f6b2f' : '#3c7a3c';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // buildings
  for (const b of hub.buildings) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let wx = b.x + 12; wx < b.x + b.w - 10; wx += 26) {
      for (let wy = b.y + 12; wy < b.y + b.h - 10; wy += 26) {
        ctx.fillRect(wx, wy, 12, 12);
      }
    }
  }

  // district markers
  for (const d of DISTRICTS) {
    const done = hub.completed.has(d.id);
    const pulse = 1 + Math.sin(t * 3) * 0.08;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.beginPath();
    ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = done ? 'rgba(120,255,150,0.18)' : `${d.color}33`;
    ctx.fill();
    ctx.strokeStyle = done ? '#78ff96' : d.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(done ? '✓' : '!', 0, 8);
    ctx.restore();

    ctx.save();
    ctx.font = '900 12px Arial';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(d.name, d.x, d.y - 46);
    ctx.fillText(d.name, d.x, d.y - 46);
    ctx.restore();
  }

  // bubble tea stall, if that event is running
  const teaEvent = events.active.find(e => e.type === 'BUBBLE_TEA');
  if (teaEvent) {
    ctx.save();
    ctx.translate(teaEvent.stall.x, teaEvent.stall.y);
    ctx.fillStyle = '#7a3fa0';
    drawRoundRect(ctx, -22, -18, 44, 36, 6);
    ctx.fill();
    ctx.strokeStyle = '#c39fe0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('\u{1F9CB}', 0, 8);
    ctx.fillStyle = '#fff';
    ctx.font = '900 10px Arial';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText('BUBBLE TEA POP-UP', 0, -26);
    ctx.fillText('BUBBLE TEA POP-UP', 0, -26);
    ctx.restore();
  }

  // npcs
  for (const n of hub.npcs) n.draw(ctx);

  // umbrellas for anyone caught in the rain
  if (weather.intensity > 0.05) {
    for (const n of hub.npcs) {
      if (n.isPhoneZombie()) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, weather.intensity);
      ctx.translate(n.x, n.y - n.r - 10);
      ctx.fillStyle = n.rainPaused ? '#8892a8' : '#d94b4b';
      ctx.beginPath();
      ctx.arc(0, 0, 8, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // livestreamer tags — the random world event, and any influencer mid-stream
  const liveEvent = events.active.find(e => e.type === 'LIVESTREAM');
  const liveNpcs = hub.npcs.filter(n => n.streaming);
  const streamers = liveEvent ? [liveEvent.streamer, ...liveNpcs] : liveNpcs;
  for (const s of streamers) {
    ctx.save();
    ctx.translate(s.x, s.y - s.r - 22);
    ctx.fillStyle = '#e21b3c';
    drawRoundRect(ctx, -22, -9, 44, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 10px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('● LIVE', 0, 4);
    ctx.restore();
  }

  // player
  hub.player.draw(ctx);

  // bump particles / floating reaction emoji (world-space)
  fx.draw(ctx);

  // rain streaks (world-space so they read as falling "in" the city)
  if (weather.intensity > 0.02) {
    ctx.save();
    ctx.globalAlpha = weather.intensity * 0.6;
    ctx.strokeStyle = '#9fd0ff';
    ctx.lineWidth = 1.5;
    for (const d of weather.drops) {
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 6, d.y + d.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // time-of-day tint, drawn in screen space so it covers the whole viewport
  const info = PHASE_INFO[clock.phase];
  ctx.save();
  ctx.fillStyle = info.tint;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.restore();

  // rain fogs up every umbrella in sight — a vignette that closes in as it pours
  if (weather.intensity > 0.05) {
    ctx.save();
    const cx = VIEW.w / 2, cy = VIEW.h / 2;
    const inner = 210 - weather.intensity * 70;
    const outer = 480 - weather.intensity * 90;
    const grad = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    grad.addColorStop(0, 'rgba(10,14,20,0)');
    grad.addColorStop(1, `rgba(8,10,16,${0.55 * weather.intensity})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.restore();
  }
}
