import { choice, clamp, dist, rand, type Bounds } from "@/game/core/types";
import { createNpc, createStudentGroup } from "@/game/ai/npcFactory";
import { updateNpc } from "@/game/ai/npcTick";
import type { NpcState } from "@/game/ai/types";
import { createPlayer, updatePlayer, type PlayerState } from "@/game/entities/PlayerState";
import { CrowdSystem, pushOutOfBounds, resolvePair, resolveRect, type RectObstacle } from "@/game/systems/CrowdSystem";
import type { Clock, Phase } from "@/game/systems/WorldClock";
import type { Weather } from "@/game/systems/Weather";
import type { EventSystemState } from "@/game/systems/WorldEvents";
import type { EffectsSystem } from "@/game/systems/EffectsSystem";

export const WORLD = { w: 1900, h: 1100 };
export const VIEW = { w: 960, h: 540 };

export interface District {
  id: string;
  name: string;
  x: number;
  y: number;
  color: number;
  missionTitle: string;
}

export const DISTRICTS: District[] = [
  { id: "lastTrain", name: "BUGIS-ish MRT", x: 270, y: 330, color: 0x3a7bd5, missionTitle: "LAST TRAIN HOME" },
  { id: "chopeWars", name: "HAWKER CENTRE", x: 1590, y: 380, color: 0xe08b1d, missionTitle: "THE CHOPE WARS" },
  { id: "durianExpress", name: "WET MARKET", x: 310, y: 660, color: 0x6ba832, missionTitle: "DURIAN EXPRESS" },
  { id: "orchardCrossing", name: "ORCHARD RD", x: 1610, y: 680, color: 0xc23bd6, missionTitle: "JAYWALKER'S GAMBIT" },
  { id: "gumRun", name: "UNCLE LIM'S MINI MART", x: 1835, y: 260, color: 0xffd23f, missionTitle: "OPERATION BUBBLE GUM" },
];

export interface Building extends RectObstacle {
  kind: "a" | "b" | "c" | "d" | "e" | "mart";
}

export interface Decor {
  x: number;
  y: number;
  r: number;
  type: "tree" | "bush";
}

export interface WorldCtx {
  clock: Clock;
  weather: Weather;
  events: EventSystemState;
  chaos: number;
}

function buildingBlock(x: number, y: number, w: number, h: number, kind: Building["kind"]): Building {
  return { x, y, w, h, kind };
}

export class Hub {
  buildings: Building[];
  decor: Decor[];
  npcs: NpcState[] = [];
  player: PlayerState;
  completed = new Set<string>();
  cameraX: number;
  cameraY: number;
  worldBounds: Bounds = { x0: 0, y0: 0, x1: WORLD.w, y1: WORLD.h };
  phaseCrowd: NpcState[] = [];
  bumpCooldown = 0;
  private crowd = new CrowdSystem(96);

  constructor() {
    this.buildings = [
      buildingBlock(140, 90, 260, 200, "a"),
      buildingBlock(1440, 120, 300, 220, "b"),
      buildingBlock(160, 700, 300, 220, "c"),
      buildingBlock(1460, 720, 300, 220, "d"),
      buildingBlock(1150, 630, 200, 140, "e"),
      buildingBlock(60, 420, 160, 120, "e"),
      buildingBlock(1680, 460, 160, 120, "e"),
      buildingBlock(900, 60, 120, 120, "e"),
      buildingBlock(900, 900, 120, 120, "e"),
      buildingBlock(1780, 140, 110, 90, "mart"),
    ];

    this.decor = [];
    for (let i = 0; i < 40; i++) {
      this.decor.push({
        x: rand(0, WORLD.w),
        y: rand(0, WORLD.h),
        r: rand(4, 10),
        type: Math.random() > 0.5 ? "tree" : "bush",
      });
    }

    const fullBounds = this.worldBounds;
    const spawn = (personality: NpcState["personality"], count: number) => {
      for (let i = 0; i < count; i++) {
        this.npcs.push(createNpc(rand(60, WORLD.w - 60), rand(60, WORLD.h - 60), {
          personality, bounds: fullBounds, behavior: "wander",
        }));
      }
    };
    spawn("local", 4);
    spawn("office", 4);
    spawn("tourist", 3);
    spawn("phoneZombie", 4);
    spawn("auntie", 3);
    spawn("rider", 2);
    spawn("influencer", 2);
    spawn("cleaner", 2);
    this.npcs.push(createNpc(WORLD.w * 0.25, WORLD.h * 0.25, {
      personality: "police", behavior: "wander",
      bounds: { x0: 0, x1: WORLD.w * 0.55, y0: 0, y1: WORLD.h * 0.55 },
    }));
    this.npcs.push(createNpc(WORLD.w * 0.75, WORLD.h * 0.75, {
      personality: "police", behavior: "wander",
      bounds: { x0: WORLD.w * 0.45, x1: WORLD.w, y0: WORLD.h * 0.45, y1: WORLD.h },
    }));
    this.npcs.push(...createStudentGroup(WORLD.w * 0.55, WORLD.h * 0.35, 4));

    this.player = createPlayer(WORLD.w / 2, WORLD.h / 2 + 60);
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
  }

  refreshPhaseCrowd(phase: Phase): void {
    if (this.phaseCrowd.length) {
      const gone = new Set(this.phaseCrowd);
      this.npcs = this.npcs.filter((n) => !gone.has(n));
      this.phaseCrowd = [];
    }

    const add = (x: number, y: number, opts: Parameters<typeof createNpc>[2]) => {
      const n = createNpc(x, y, opts);
      this.npcs.push(n);
      this.phaseCrowd.push(n);
    };

    if (phase === "MORNING") {
      for (let i = 0; i < 7; i++) {
        const alongHorizontal = Math.random() < 0.5;
        const x = alongHorizontal ? rand(80, WORLD.w - 80) : WORLD.w / 2 + rand(-50, 50);
        const y = alongHorizontal ? WORLD.h / 2 + rand(-50, 50) : rand(80, WORLD.h - 80);
        add(x, y, { personality: "office", bounds: this.worldBounds, behavior: "wander", speed: rand(95, 135) });
      }
    } else if (phase === "LUNCH") {
      const a = DISTRICTS.find((d) => d.id === "chopeWars")!;
      for (let i = 0; i < 9; i++) {
        add(a.x + rand(-90, 90), a.y + rand(-80, 80), {
          personality: "local",
          bounds: { x0: a.x - 120, x1: a.x + 120, y0: a.y - 100, y1: a.y + 100 },
          behavior: "wander", speed: rand(25, 45),
        });
      }
    } else if (phase === "EVENING") {
      const a = DISTRICTS.find((d) => d.id === "lastTrain")!;
      for (let i = 0; i < 9; i++) {
        add(a.x + rand(-90, 90), a.y + rand(-80, 80), {
          personality: "local",
          bounds: { x0: a.x - 120, x1: a.x + 120, y0: a.y - 100, y1: a.y + 100 },
          behavior: "wander", speed: rand(20, 40),
        });
      }
    }
    // NIGHT: no extra crowd — the streets thin out.
  }

  nearestDistrict(): District | null {
    let best: District | null = null;
    let bestD = 70;
    for (const d of DISTRICTS) {
      const dd = dist(this.player.x, this.player.y, d.x, d.y);
      if (dd < bestD) { bestD = dd; best = d; }
    }
    return best;
  }

  update(dt: number, axis: { x: number; y: number }, world: WorldCtx, effects?: EffectsSystem): void {
    const { clock, weather, events } = world;
    const trainDelayed = events.active.some((e) => e.type === "TRAIN_DELAY");

    if (this.player.baseSpeed === undefined) this.player.baseSpeed = this.player.speed;
    this.player.speed = this.player.baseSpeed * (weather.raining ? 0.82 : 1);
    updatePlayer(this.player, dt, axis.x, axis.y, this.worldBounds);

    const attractors: NpcState[] = [];
    const streamerEvent = events.active.find((e) => e.type === "LIVESTREAM");
    if (streamerEvent && streamerEvent.type === "LIVESTREAM") attractors.push(streamerEvent.streamer);
    for (const n of this.npcs) if (n.streaming) attractors.push(n);

    const driftedAnchors = new WeakSet<object>();

    for (const n of this.npcs) {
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
      if (clock.phase === "NIGHT") mult *= 0.65;
      if (trainDelayed && n.personality === "rider") mult *= 1.4;
      n.speed = n.baseSpeed * mult;

      if (n.rainPaused) continue;
      updateNpc(n, dt, { player: this.player, chaos: world.chaos, weather });

      if (n.impatient && Math.random() < dt * 0.35 && effects) {
        effects.floatText(n.x, n.y - n.r - 6, choice(["⏰", "\u{1F624}", "\u{1F4A2}"]), { size: 13, life: 0.8 });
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

    this.crowd.resolve([...this.npcs]);

    this.bumpCooldown -= dt;
    for (const n of this.npcs) {
      const preD = dist(this.player.x, this.player.y, n.x, n.y);
      const minD = (n.collisionR ?? n.r) + this.player.r;
      if (preD < minD && this.bumpCooldown <= 0) {
        this.bumpCooldown = 0.5;
        this.player.bumpFlash = 0.3;
        if (effects) {
          effects.shake(3, 0.12);
          const emoji = n.personality === "auntie" ? "\u{1F620}"
            : n.personality === "phoneZombie" ? "\u{1F4F1}"
            : n.personality === "rider" ? "\u{1F6F5}"
            : choice(["\u{1F624}", "\u{1F4A2}", "\u{1F605}"]);
          effects.floatText(this.player.x, this.player.y - this.player.r - 8, emoji, { size: 15, life: 0.7 });
          effects.burst(this.player.x, this.player.y, { count: 5, colors: [0xffffff, 0xcccccc], speed: 60, life: 0.3, size: 2 });
        }
      }
      resolvePair(this.player, n);
    }

    for (const b of this.buildings) {
      resolveRect(this.player, b);
      for (const n of this.npcs) resolveRect(n, b);
    }
    for (const n of this.npcs) pushOutOfBounds(n, this.worldBounds);

    this.cameraX += (this.player.x - this.cameraX) * Math.min(1, dt * 6);
    this.cameraY += (this.player.y - this.cameraY) * Math.min(1, dt * 6);
  }
}
