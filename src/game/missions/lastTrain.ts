import { Container, Graphics } from "pixi.js";
import { clamp, dist } from "@/game/core/types";
import {
  createPlayer,
  updatePlayer,
  type PlayerState,
} from "@/game/entities/PlayerState";
import { createNpc } from "@/game/ai/npcFactory";
import { updateNpc } from "@/game/ai/npcTick";
import type { NpcState } from "@/game/ai/types";
import { resolveRect } from "@/game/systems/CrowdSystem";
import type { EffectsSystem } from "@/game/systems/EffectsSystem";
import type { Mission } from "./types";
import {
  ActorView,
  MISSION_VIEW,
  makeBackground,
  makeCaptionText,
  makeCountdownText,
} from "./shared";

const DURATION = 6.5;
const DOOR_CLOSE_START = 4.8;

export function createLastTrainMission(effects: EffectsSystem): Mission {
  const container = new Container();
  container.addChild(makeBackground(0x12161c));

  const pillars = [
    { x: 280, y: 100, w: 44, h: 150 },
    { x: 280, y: 320, w: 44, h: 150 },
    { x: 520, y: 70, w: 44, h: 190 },
    { x: 520, y: 300, w: 44, h: 190 },
    { x: 680, y: 180, w: 36, h: 180 },
  ];
  const pillarGfx = new Graphics();
  for (const p of pillars)
    pillarGfx
      .rect(p.x, p.y, p.w, p.h)
      .fill(0x2b3646)
      .stroke({ width: 1, color: 0x465873 });
  container.addChild(pillarGfx);

  const goal = { x: 880, y: MISSION_VIEW.h / 2 - 70, w: 50, h: 140 };
  const doorFrame = new Graphics();

  const player: PlayerState = createPlayer(60, MISSION_VIEW.h / 2);
  player.speed = 138;
  const playerView = new ActorView(0xff3b3b, player.r);

  const npcs: NpcState[] = [];
  const npcViews: ActorView[] = [];
  for (let i = 0; i < 12; i++) {
    const n = createNpc(
      180 + Math.random() * 640,
      50 + Math.random() * (MISSION_VIEW.h - 100),
      {
        bounds: { x0: 140, x1: 860, y0: 40, y1: MISSION_VIEW.h - 40 },
        behavior: "wander",
        speed: 24 + Math.random() * 32,
        personality:
          i % 3 === 0 ? "phoneZombie" : i % 3 === 1 ? "office" : "local",
      },
    );
    npcs.push(n);
    const v = new ActorView(
      [0x5b8cff, 0xff9f5b, 0x5bffb0, 0xff5b9f][i % 4],
      n.r,
    );
    npcViews.push(v);
    container.addChild(v.container);
  }

  // Rush-wave commuters that surge toward the platform every few seconds
  let surgeTimer = 2.5;
  let surgeActive = false;
  let surgeT = 0;

  const countdown = makeCountdownText();
  const caption = makeCaptionText();
  caption.position.set(player.x, player.y - 26);
  container.addChild(playerView.container, doorFrame, countdown, caption);

  let captionT = 0;
  let doorCloseT = 0;
  let failReason: "doors" | "time" | null = null;

  const mission: Mission = {
    id: "lastTrain",
    title: "LAST TRAIN HOME",
    subtitle:
      "Platform 2. Doors in thirty seconds. Platform 2 is nowhere near you.",
    status: "playing",
    objectiveText: "",
    reward: 120,
    time: DURATION,
    duration: DURATION,
    container,

    update(dt, axis) {
      if (this.status !== "playing") return;
      this.time = (this.time ?? DURATION) - dt;
      updatePlayer(player, dt, axis.x, axis.y, {
        x0: 20,
        y0: 20,
        x1: MISSION_VIEW.w - 20,
        y1: MISSION_VIEW.h - 20,
      });

      for (const p of pillars) resolveRect(player, p);

      surgeTimer -= dt;
      if (surgeTimer <= 0 && !surgeActive) {
        surgeActive = true;
        surgeT = 1.4;
        surgeTimer = 3.2 + Math.random() * 1.5;
        caption.text = "CROWD SURGE";
        captionT = 0.9;
        effects.shake(3, 0.12);
      }
      if (surgeActive) {
        surgeT -= dt;
        if (surgeT <= 0) surgeActive = false;
      }

      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (surgeActive && i >= 8) {
          const d = dist(n.x, n.y, goal.x, goal.y) || 1;
          n.x += ((goal.x - n.x) / d) * 95 * dt;
          n.y += ((goal.y - n.y) / d) * 95 * dt;
        } else {
          updateNpc(n, dt);
        }
        npcViews[i].setPosition(n.x, n.y);

        const d = dist(player.x, player.y, n.x, n.y);
        if (d < player.r + n.r) {
          const ang = Math.atan2(player.y - n.y, player.x - n.x) || 0;
          const push = player.r + n.r - d;
          player.x += Math.cos(ang) * push;
          player.y += Math.sin(ang) * push;
          if (player.bumpFlash <= 0) {
            player.bumpFlash = 0.35;
            this.time -= 0.45;
            caption.text =
              n.personality === "phoneZombie" ? "BLOCKED" : "COLLISION";
            captionT = 0.9;
            effects.shake(3, 0.12);
          }
        }
      }

      if (captionT > 0) {
        captionT -= dt;
        caption.visible = captionT > 0;
      }

      doorCloseT =
        this.time < DOOR_CLOSE_START
          ? 1 - clamp(this.time / DOOR_CLOSE_START, 0, 1)
          : 0;
      const doorW = (goal.w / 2 + 12) * doorCloseT;
      doorFrame.clear();
      doorFrame
        .rect(goal.x, goal.y - 10, goal.w + 20, goal.h + 20)
        .fill(0x0a0d12);
      doorFrame.rect(goal.x, goal.y, doorW, goal.h).fill(0xc94b4b);
      doorFrame
        .rect(goal.x + goal.w - doorW, goal.y, doorW, goal.h)
        .fill(0xc94b4b);
      if (goal.w - doorW * 2 > 2)
        doorFrame
          .rect(goal.x + doorW, goal.y, goal.w - doorW * 2, goal.h)
          .fill({ color: 0xb4ffff, alpha: 0.2 });

      playerView.setPosition(player.x, player.y);
      playerView.setTint(player.bumpFlash > 0 ? 0xff8080 : 0xff3b3b);
      caption.position.set(player.x, player.y - 26);
      countdown.text = Math.max(0, this.time).toFixed(1);
      countdown.style.fill = this.time < 2.5 ? 0xff4b4b : 0xffffff;

      const gap = goal.w - doorW * 2;
      if (
        player.x + player.r > goal.x &&
        player.y > goal.y &&
        player.y < goal.y + goal.h
      ) {
        if (gap > player.r * 1.6) {
          this.status = "success";
          effects.burst(player.x, player.y, {
            count: 16,
            colors: [0x78ff96, 0xffd23f],
          });
        } else {
          this.status = "fail";
          failReason = "doors";
        }
      } else if (this.time <= 0) {
        this.status = "fail";
        failReason = "time";
      }

      this.objectiveText = `Beat the doors. Gap ${Math.max(0, gap).toFixed(0)}px · ${Math.max(0, this.time).toFixed(1)}s`;
    },

    resultLines() {
      if (this.status === "success") {
        return [
          `Made it with ${Math.max(0, this.time ?? 0).toFixed(1)}s left`,
          "+$120",
          "Platform staff pretends not to notice.",
        ];
      }
      const line =
        failReason === "doors"
          ? "You reached the doors exactly when they didn't care."
          : "The last train left while you were still apologising.";
      return ["Next service: 6 minutes.", line];
    },

    destroy() {
      container.destroy({ children: true });
    },
  };

  return mission;
}
