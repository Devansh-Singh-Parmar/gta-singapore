import { AnimatedSprite, Container, Graphics, Sprite, Text } from "pixi.js";
import { buildSpriteAtlas } from "@/game/rendering/SpriteFactory";
import type { NpcState } from "@/game/ai/types";
import { DISTRICTS, WORLD, type Hub } from "./Hub";
import type { EventSystemState, BubbleTeaEvent } from "@/game/systems/WorldEvents";
import type { Weather } from "@/game/systems/Weather";
import type { Clock } from "@/game/systems/WorldClock";
import { PHASE_INFO } from "@/game/systems/WorldClock";
import { ObjectPool } from "@/game/core/ObjectPool";

const ACCESSORY_BY_PERSONALITY: Partial<Record<NpcState["personality"], string>> = {
  phoneZombie: "acc_phone",
  tourist: "acc_hat",
  student: "acc_backpack",
  auntie: "acc_cane",
  rider: "acc_box",
  office: "acc_cap_office",
  police: "acc_cap_police",
};

const PERSONALITY_TINT: Record<NpcState["personality"], number> = {
  local: 0x5b8cff, office: 0x3a5f8a, tourist: 0xffb545, student: 0x7ee0c9,
  phoneZombie: 0x8a8fae, auntie: 0xc26bb0, rider: 0xe0393b, influencer: 0xff5bd0,
  cleaner: 0x79c86a, police: 0x3d5bdb,
};

/** One pooled visual for an NPC: shadow, animated walk sprite (tinted per
 * personality), an accessory layered on top, an umbrella shown in rain, and
 * a LIVE tag shown mid-livestream. Reused across NPCs rather than
 * created/destroyed, which is what lets the crowd churn (events spawning
 * and despawning NPCs) stay cheap. */
class NpcView {
  readonly root = new Container();
  private readonly shadow = new Graphics();
  private readonly sprite: AnimatedSprite;
  private readonly cart = new Sprite();
  private readonly accessory = new Sprite();
  private readonly umbrella = new Sprite();
  private readonly liveTag = new Container();

  constructor() {
    const atlas = buildSpriteAtlas();
    this.shadow.ellipse(0, 12, 8, 3).fill({ color: 0x000000, alpha: 0.35 });

    this.sprite = new AnimatedSprite(atlas.frames("person_walk", 2));
    this.sprite.anchor.set(0.5);
    this.sprite.animationSpeed = 0.15;

    this.cart.texture = atlas.frame("acc_cart");
    this.cart.anchor.set(0.5);
    this.cart.visible = false;

    this.accessory.anchor.set(0.5);
    this.accessory.visible = false;

    this.umbrella.texture = atlas.frame("acc_umbrella");
    this.umbrella.anchor.set(0.5, 1);
    this.umbrella.position.set(0, -18);
    this.umbrella.visible = false;

    const bg = new Graphics().roundRect(-20, -9, 40, 18, 4).fill(0xe21b3c);
    const label = new Text({ text: "● LIVE", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 9, fill: 0xffffff } });
    label.anchor.set(0.5);
    this.liveTag.addChild(bg, label);
    this.liveTag.visible = false;
    this.liveTag.position.set(0, -30);

    this.root.addChild(this.shadow, this.cart, this.sprite, this.accessory, this.umbrella, this.liveTag);
  }

  sync(n: NpcState, raining: boolean): void {
    this.root.position.set(n.x, n.y);
    this.sprite.tint = PERSONALITY_TINT[n.personality];

    const speed = Math.hypot(n.vx, n.vy);
    if (speed > 6) {
      if (!this.sprite.playing) this.sprite.play();
      this.sprite.y = 0;
      this.shadow.y = 12;
    } else {
      if (this.sprite.playing) { this.sprite.stop(); this.sprite.gotoAndStop(0); }
      const bob = Math.sin(n.idleT * 3) * 1.1;
      this.sprite.y = bob;
      this.shadow.y = 12 + bob * 0.2;
    }

    if (n.personality === "cleaner") {
      this.cart.visible = true;
      const s = speed || 1;
      this.cart.position.set(-(n.vx / s) * 16, -(n.vy / s) * 16);
    } else {
      this.cart.visible = false;
    }

    const accName = ACCESSORY_BY_PERSONALITY[n.personality];
    if (accName) {
      const atlas = buildSpriteAtlas();
      this.accessory.texture = atlas.frame(accName);
      this.accessory.visible = true;
      this.accessory.position.set(n.personality === "tourist" ? 0 : 6, -14);
    } else {
      this.accessory.visible = false;
    }

    this.umbrella.visible = raining && n.personality !== "phoneZombie";

    this.liveTag.visible = Boolean(n.streaming || n.isStreamer);
  }
}

export class HubRenderer {
  /** Parented under the Camera — pans/zooms/shakes with the world. */
  readonly worldLayer = new Container();
  /** Added directly to the stage — vignette/tint overlays that must stay
   * screen-locked regardless of camera motion. */
  readonly screenLayer = new Container();

  private buildingsGfx = new Graphics();
  private decorGfx = new Graphics();
  private markerLayer = new Container();
  private npcLayer = new Container();
  private playerLayer = new Container();
  private rainGfx = new Graphics();
  private teaStall = new Container();

  private vignette = new Graphics();
  private phaseTint = new Graphics();

  private npcViewPool: ObjectPool<NpcView>;
  private npcViews = new Map<NpcState, NpcView>();
  private markerNodes = new Map<string, { pulse: Graphics; check: Text }>();

  private playerSprite: AnimatedSprite;
  private t = 0;
  private initialized = false;

  constructor(private viewW: number, private viewH: number) {
    const atlas = buildSpriteAtlas();

    this.worldLayer.addChild(
      this.buildingsGfx, this.decorGfx, this.markerLayer,
      this.npcLayer, this.playerLayer, this.rainGfx, this.teaStall,
    );
    this.screenLayer.addChild(this.vignette, this.phaseTint);

    this.npcViewPool = new ObjectPool<NpcView>(
      () => { const v = new NpcView(); this.npcLayer.addChild(v.root); return v; },
      (v) => { v.root.visible = false; },
      40,
    );

    this.playerSprite = new AnimatedSprite(atlas.frames("player_walk", 2));
    this.playerSprite.anchor.set(0.5);
    this.playerSprite.animationSpeed = 0.18;
    this.playerSprite.tint = 0xff3b3b;
    const playerShadow = new Graphics().ellipse(0, 13, 9, 3.5).fill({ color: 0x000000, alpha: 0.35 });
    this.playerLayer.addChild(playerShadow, this.playerSprite);

    this.buildGroundAndRoads();
    this.buildDistrictMarkers();
    this.buildTeaStall();
  }

  private buildGroundAndRoads(): void {
    const g = new Graphics();
    g.rect(0, 0, WORLD.w, WORLD.h).fill(0x1b2a1e);
    for (let x = 0; x <= WORLD.w; x += 120) g.moveTo(x, 0).lineTo(x, WORLD.h);
    for (let y = 0; y <= WORLD.h; y += 120) g.moveTo(0, y).lineTo(WORLD.w, y);
    g.stroke({ width: 2, color: 0xffffff, alpha: 0.06 });
    g.rect(0, WORLD.h / 2 - 60, WORLD.w, 120).fill(0x2b2b2f);
    g.rect(WORLD.w / 2 - 60, 0, 120, WORLD.h).fill(0x2b2b2f);
    for (let x = 0; x < WORLD.w; x += 36) g.moveTo(x, WORLD.h / 2).lineTo(x + 20, WORLD.h / 2);
    for (let y = 0; y < WORLD.h; y += 36) g.moveTo(WORLD.w / 2, y).lineTo(WORLD.w / 2, y + 20);
    g.stroke({ width: 3, color: 0xffffff, alpha: 0.5 });
    this.worldLayer.addChildAt(g, 0);
  }

  private buildDistrictMarkers(): void {
    for (const d of DISTRICTS) {
      const c = new Container();
      c.position.set(d.x, d.y);
      const pulse = new Graphics();
      const label = new Text({
        text: d.name,
        style: { fontFamily: "Arial", fontWeight: "900", fontSize: 12, fill: 0xffffff, stroke: { color: 0x000000, width: 3 } },
      });
      label.anchor.set(0.5);
      label.position.set(0, -46);
      const check = new Text({ text: "!", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 20, fill: 0xffffff } });
      check.anchor.set(0.5, 0.5);
      check.position.set(0, 8);
      c.addChild(pulse, label, check);
      this.markerLayer.addChild(c);
      this.markerNodes.set(d.id, { pulse, check });
    }
  }

  private buildTeaStall(): void {
    const atlas = buildSpriteAtlas();
    const stall = new Sprite(atlas.frame("stall"));
    stall.anchor.set(0.5);
    const label = new Text({
      text: "BUBBLE TEA POP-UP",
      style: { fontFamily: "Arial", fontWeight: "900", fontSize: 10, fill: 0xffffff, stroke: { color: 0x000000, width: 3 } },
    });
    label.anchor.set(0.5);
    label.position.set(0, -30);
    this.teaStall.addChild(stall, label);
    this.teaStall.visible = false;
  }

  private initFromHub(hub: Hub): void {
    if (this.initialized) return;
    this.initialized = true;
    const buildingColors: Record<string, number> = { a: 0x274b7a, b: 0x8a5a1d, c: 0x3d6b23, d: 0x7a2f86, e: 0x444444, mart: 0xb8860b };
    for (const b of hub.buildings) {
      this.buildingsGfx.rect(b.x, b.y, b.w, b.h).fill(buildingColors[b.kind]);
      for (let wx = b.x + 12; wx < b.x + b.w - 10; wx += 26) {
        for (let wy = b.y + 12; wy < b.y + b.h - 10; wy += 26) {
          this.buildingsGfx.rect(wx, wy, 12, 12).fill({ color: 0xffffff, alpha: 0.08 });
        }
      }
    }
    for (const d of hub.decor) {
      this.decorGfx.circle(d.x, d.y, d.r).fill(d.type === "tree" ? 0x2f6b2f : 0x3c7a3c);
    }
  }

  private syncMarkers(hub: Hub): void {
    for (const d of DISTRICTS) {
      const node = this.markerNodes.get(d.id);
      if (!node) continue;
      const done = hub.completed.has(d.id);
      const scale = 1 + Math.sin(this.t * 3) * 0.08;
      node.pulse.clear();
      node.pulse.circle(0, 0, 34 * scale).fill({ color: done ? 0x78ff96 : d.color, alpha: done ? 0.18 : 0.2 });
      node.pulse.stroke({ width: 3, color: done ? 0x78ff96 : d.color });
      node.check.text = done ? "✓" : "!";
    }
  }

  private syncNpcs(hub: Hub, raining: boolean): void {
    const seen = new Set<NpcState>();
    for (const n of hub.npcs) {
      seen.add(n);
      let view = this.npcViews.get(n);
      if (!view) {
        view = this.npcViewPool.acquire();
        view.root.visible = true;
        this.npcViews.set(n, view);
      }
      view.sync(n, raining);
    }
    for (const [n, view] of this.npcViews) {
      if (!seen.has(n)) {
        this.npcViewPool.release(view);
        this.npcViews.delete(n);
      }
    }
  }

  private syncPlayer(hub: Hub): void {
    this.playerLayer.position.set(hub.player.x, hub.player.y);
    if (hub.player.moving) {
      if (!this.playerSprite.playing) this.playerSprite.play();
    } else if (this.playerSprite.playing) {
      this.playerSprite.stop();
      this.playerSprite.gotoAndStop(0);
    }
    this.playerSprite.tint = hub.player.bumpFlash > 0 ? 0xff8080 : 0xff3b3b;
  }

  private syncWeather(weather: Weather): void {
    this.rainGfx.clear();
    if (weather.intensity > 0.02) {
      this.rainGfx.alpha = weather.intensity * 0.6;
      for (const d of weather.drops) this.rainGfx.moveTo(d.x, d.y).lineTo(d.x - 6, d.y + d.len);
      this.rainGfx.stroke({ width: 1.5, color: 0x9fd0ff });
    }

    this.vignette.clear();
    if (weather.intensity > 0.05) {
      const cx = this.viewW / 2, cy = this.viewH / 2;
      const rings = 6;
      for (let i = rings; i >= 1; i--) {
        const t = i / rings;
        const radius = 210 - weather.intensity * 70 + t * (270 - weather.intensity * 20);
        const alpha = (1 - t) * 0.5 * weather.intensity * 0.4;
        this.vignette.circle(cx, cy, radius).fill({ color: 0x080a10, alpha });
      }
    }
  }

  private syncTeaStall(events: EventSystemState): void {
    const ev = events.active.find((e): e is BubbleTeaEvent => e.type === "BUBBLE_TEA");
    this.teaStall.visible = Boolean(ev);
    if (ev) this.teaStall.position.set(ev.stall.x, ev.stall.y);
  }

  private syncPhaseTint(clock: Clock): void {
    const info = PHASE_INFO[clock.phase];
    this.phaseTint.clear();
    this.phaseTint.rect(0, 0, this.viewW, this.viewH).fill({ color: info.tint, alpha: info.tintAlpha });
  }

  resize(viewW: number, viewH: number): void {
    this.viewW = viewW;
    this.viewH = viewH;
  }

  update(dt: number, hub: Hub, world: { clock: Clock; weather: Weather; events: EventSystemState }): void {
    this.t += dt;
    this.initFromHub(hub);
    this.syncMarkers(hub);
    this.syncNpcs(hub, world.weather.raining);
    this.syncPlayer(hub);
    this.syncWeather(world.weather);
    this.syncTeaStall(world.events);
    this.syncPhaseTint(world.clock);
  }
}
