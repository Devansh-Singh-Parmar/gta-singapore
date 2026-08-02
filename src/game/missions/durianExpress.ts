import { Container, Graphics } from "pixi.js";
import { clamp, dist } from "@/game/core/types";
import { createPlayer, updatePlayer, type PlayerState } from "@/game/entities/PlayerState";
import { createNpc } from "@/game/ai/npcFactory";
import { updateNpc } from "@/game/ai/npcTick";
import type { NpcState } from "@/game/ai/types";
import { resolveRect } from "@/game/systems/CrowdSystem";
import type { EffectsSystem } from "@/game/systems/EffectsSystem";
import type { Mission } from "./types";
import { ActorView, MISSION_VIEW, makeBackground, makeCaptionText, makeGoalZone } from "./shared";

export function createDurianExpressMission(effects: EffectsSystem): Mission {
  const container = new Container();
  container.addChild(makeBackground(0x151a12));

  const stalls = [
    { x: 220, y: 40, w: 50, h: 120 }, { x: 220, y: 380, w: 50, h: 120 },
    { x: 470, y: 100, w: 50, h: 100 }, { x: 470, y: 340, w: 50, h: 100 },
    { x: 700, y: 50, w: 50, h: 130 }, { x: 700, y: 360, w: 50, h: 130 },
  ];
  const stallGfx = new Graphics();
  for (const s of stalls) stallGfx.rect(s.x, s.y, s.w, s.h).fill(0x3a5233).stroke({ width: 1, color: 0x5b7a4f });
  container.addChild(stallGfx);

  // Narrow choke — guards patrol back and forth
  const choke = { x: 580, y: 200, w: 28, h: 140 };
  const chokeGfx = new Graphics().rect(choke.x, choke.y, choke.w, choke.h).fill(0x2a2a2a);
  container.addChild(chokeGfx);

  const goal = { x: 880, y: MISSION_VIEW.h / 2 - 60, w: 40, h: 120 };
  const goalZone = makeGoalZone(goal.w, goal.h, 0x78ff96, "DROP OFF");
  goalZone.position.set(goal.x, goal.y);
  container.addChild(goalZone);

  const player: PlayerState = createPlayer(70, MISSION_VIEW.h / 2);
  player.speed = 128;
  player.carrying = "durian";
  const playerView = new ActorView(0xff3b3b, player.r);
  const durianGfx = new Graphics();
  durianGfx.ellipse(0, 0, 9, 7).fill(0x8a9b2e);
  for (let i = -6; i <= 6; i += 4) durianGfx.moveTo(i, -6).lineTo(i + 2, -9).lineTo(i + 4, -6).fill(0x5f6e1a);
  playerView.addAccessory(durianGfx, 0, -player.r - 10);

  const npcs: NpcState[] = [];
  const npcViews: ActorView[] = [];
  for (let i = 0; i < 14; i++) {
    const n = createNpc(180 + Math.random() * 620, 60 + Math.random() * (MISSION_VIEW.h - 120), {
      bounds: { x0: 140, x1: 860, y0: 50, y1: MISSION_VIEW.h - 50 },
      behavior: "flee",
      speed: 62 + Math.random() * 28,
      personality: "local",
    });
    npcs.push(n);
    const v = new ActorView([0xff9f5b, 0x5b8cff, 0xff5b9f, 0x5bffb0][i % 4], n.r);
    npcViews.push(v);
    container.addChild(v.container);
  }

  const guards: NpcState[] = [];
  const guardViews: ActorView[] = [];
  for (let i = 0; i < 2; i++) {
    const n = createNpc(choke.x + 14, 240 + i * 60, {
      bounds: { x0: choke.x - 4, x1: choke.x + choke.w + 4, y0: choke.y, y1: choke.y + choke.h },
      behavior: "path",
      speed: 48,
      personality: "police",
      path: [{ x: choke.x + 14, y: choke.y + 20 }, { x: choke.x + 14, y: choke.y + choke.h - 20 }],
    });
    guards.push(n);
    const v = new ActorView(0x3d5bdb, n.r + 2);
    guardViews.push(v);
    container.addChild(v.container);
  }

  const caption = makeCaptionText();
  container.addChild(playerView.container, caption);

  const barBg = new Graphics().rect(0, 0, 220, 16).fill({ color: 0x000000, alpha: 0.6 }).stroke({ width: 1, color: 0xffffff, alpha: 0.2 });
  const barFill = new Graphics();
  const barContainer = new Container();
  barContainer.position.set(MISSION_VIEW.w / 2 - 110, 14);
  barContainer.addChild(barBg, barFill);
  container.addChild(barContainer);

  let freshness = 100;
  let captionT = 0;

  const mission: Mission = {
    id: "durianExpress",
    title: "DURIAN EXPRESS",
    subtitle: "Keep it intact. Keep it quiet. Keep moving.",
    status: "playing",
    objectiveText: "",
    reward: 140,
    container,

    update(dt, axis) {
      if (this.status !== "playing") return;
      freshness -= dt * 5.8;
      updatePlayer(player, dt, axis.x, axis.y, { x0: 20, y0: 20, x1: MISSION_VIEW.w - 20, y1: MISSION_VIEW.h - 20 });

      for (const s of stalls) {
        if (resolveRect(player, s)) freshness -= 12 * dt;
      }
      if (resolveRect(player, choke)) freshness -= 6 * dt;

      for (let i = 0; i < guards.length; i++) {
        updateNpc(guards[i], dt);
        guardViews[i].setPosition(guards[i].x, guards[i].y);
        const d = dist(player.x, player.y, guards[i].x, guards[i].y);
        if (d < player.r + guards[i].r + 4) {
          freshness -= 18 * dt;
          if (captionT <= 0) {
            caption.text = "GUARD — SLOW DOWN";
            captionT = 0.8;
            effects.shake(2, 0.1);
          }
        }
      }

      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        updateNpc(n, dt, { player });
        npcViews[i].setPosition(n.x, n.y);
        const d = dist(player.x, player.y, n.x, n.y);
        if (d < player.r + n.r) {
          const ang = Math.atan2(player.y - n.y, player.x - n.x) || 0;
          const push = player.r + n.r - d;
          player.x += Math.cos(ang) * push * 0.45;
          player.y += Math.sin(ang) * push * 0.45;
          if (player.bumpFlash <= 0) {
            player.bumpFlash = 0.35;
            freshness -= 14;
            caption.text = "BUMP — SMELL SPIKE";
            captionT = 0.9;
            effects.shake(5, 0.18);
          }
        }
      }

      if (captionT > 0) { captionT -= dt; caption.visible = captionT > 0; }
      caption.position.set(player.x, player.y - 28);
      caption.alpha = clamp(captionT, 0, 1);

      playerView.setPosition(player.x, player.y);
      playerView.setTint(player.bumpFlash > 0 ? 0xff8080 : 0xff3b3b);

      barFill.clear();
      const pct = clamp(freshness, 0, 100) / 100;
      barFill.rect(2, 2, 216 * pct, 12).fill(pct > 0.35 ? 0x8a9b2e : 0xc94b4b);

      if (player.x + player.r > goal.x && player.y > goal.y && player.y < goal.y + goal.h && freshness > 15) {
        this.status = "success";
        effects.burst(player.x, player.y, { count: 16, colors: [0x78ff96, 0xffd23f] });
      } else if (freshness <= 0) {
        this.status = "fail";
      }

      this.objectiveText = `Deliver before it spoils · ${Math.max(0, Math.round(freshness))}% · weave past guards`;
    },

    resultLines() {
      if (this.status === "success") {
        return [`Delivered at ${Math.max(0, Math.round(freshness))}%`, "+$140", "Customer rates it five stars. Bus driver rates it zero."];
      }
      return ["Product compromised.", "Market ban extended by one week."];
    },

    destroy() {
      container.destroy({ children: true });
    },
  };

  return mission;
}
