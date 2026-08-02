import { Container, Graphics } from "pixi.js";
import { clamp, dist, rand } from "@/game/core/types";
import { createPlayer, updatePlayer, type PlayerState } from "@/game/entities/PlayerState";
import type { EffectsSystem } from "@/game/systems/EffectsSystem";
import type { Mission } from "./types";
import { ActorView, MISSION_VIEW, makeBackground, makeCaptionText, makeCountdownText, makeGoalZone, makeTrafficLight } from "./shared";

interface Blob {
  x: number; y: number; r: number; speed: number; t: number; still: boolean; view: ActorView;
}

const LIGHT_CYCLE = 2.8;

export function createOrchardCrossingMission(effects: EffectsSystem): Mission {
  const container = new Container();
  container.addChild(makeBackground(0x2b2b2f));

  const laneLines = new Graphics();
  laneLines.rect(0, 0, MISSION_VIEW.w, 20).fill(0x1c6b2e);
  laneLines.rect(0, MISSION_VIEW.h - 20, MISSION_VIEW.w, 20).fill(0x1c6b2e);
  for (let x = 50; x < MISSION_VIEW.w - 50; x += 60) laneLines.moveTo(x, 20).lineTo(x, MISSION_VIEW.h - 20);
  laneLines.stroke({ width: 10, color: 0xffffff, alpha: 0.7 });
  container.addChild(laneLines);

  const goal = { x: MISSION_VIEW.w / 2 - 120, y: 20, w: 240, h: 30 };
  const goalZone = makeGoalZone(goal.w, goal.h, 0x78ff96, "NORTH SIDE");
  goalZone.position.set(goal.x, goal.y);
  container.addChild(goalZone);

  const trafficLight = makeTrafficLight(MISSION_VIEW.w / 2 + 200, MISSION_VIEW.h - 55);
  container.addChild(trafficLight.container);

  const player: PlayerState = createPlayer(MISSION_VIEW.w / 2, MISSION_VIEW.h - 40);
  player.speed = 132;
  const playerView = new ActorView(0xff3b3b, player.r);

  const blobs: Blob[] = [];
  const makeBlob = (x: number, y: number, still: boolean): Blob => {
    const r = still ? 15 : 17 + Math.random() * 9;
    const view = new ActorView(still ? 0xc2933b : 0xc23bd6, r);
    container.addChild(view.container);
    return { x, y, r, speed: rand(18, 32), t: Math.random() * 10, still, view };
  };
  for (let i = 0; i < 11; i++) blobs.push(makeBlob(rand(80, MISSION_VIEW.w - 80), rand(90, MISSION_VIEW.h - 90), false));
  for (let i = 0; i < 5; i++) blobs.push(makeBlob(rand(100, MISSION_VIEW.w - 100), rand(120, MISSION_VIEW.h - 120), true));

  const countdown = makeCountdownText();
  countdown.position.set(MISSION_VIEW.w / 2, MISSION_VIEW.h / 2 - 17);
  countdown.style.fontSize = 34;
  const caption = makeCaptionText();
  container.addChild(playerView.container, countdown, caption);

  let time = 7;
  let lightT = 0;
  let trappedTimer = 0;
  let captionT = 0;
  let redViolations = 0;

  const mission: Mission = {
    id: "orchardCrossing",
    title: "JAYWALKER'S GAMBIT",
    subtitle: "Green means go. Red means stand still or pay for it.",
    status: "playing",
    objectiveText: "",
    reward: 110,
    container,

    update(dt, axis) {
      if (this.status !== "playing") return;
      time -= dt;
      lightT = (lightT + dt) % LIGHT_CYCLE;
      const greenLight = lightT < LIGHT_CYCLE * 0.55;
      trafficLight.setState(greenLight);

      const movingUp = axis.y < -0.2;
      if (!greenLight && movingUp) {
        time -= dt * 2.8;
        redViolations += dt;
        if (captionT <= 0) {
          caption.text = "RED LIGHT";
          captionT = 0.45;
          effects.shake(2, 0.08);
        }
      }

      updatePlayer(player, dt, axis.x, axis.y, { x0: 20, y0: 20, x1: MISSION_VIEW.w - 20, y1: MISSION_VIEW.h - 20 });

      let nearCount = 0;
      for (const b of blobs) {
        if (!b.still) {
          b.t += dt;
          b.x += Math.sin(b.t * 0.7) * b.speed * dt;
          b.y += Math.cos(b.t * 0.55) * b.speed * dt * 0.55;
          b.x = clamp(b.x, 60, MISSION_VIEW.w - 60);
          b.y = clamp(b.y, 70, MISSION_VIEW.h - 70);
        }
        b.view.setPosition(b.x, b.y);

        const d = dist(player.x, player.y, b.x, b.y);
        if (d < b.r + player.r) {
          const ang = Math.atan2(player.y - b.y, player.x - b.x) || 0;
          const push = b.r + player.r - d;
          player.x += Math.cos(ang) * push;
          player.y += Math.sin(ang) * push;
          if (player.bumpFlash <= 0) { player.bumpFlash = 0.25; effects.shake(2, 0.1); }
        }
        if (d < b.r + player.r + 18) nearCount++;
      }

      if (nearCount >= 3 && !player.moving) {
        trappedTimer += dt;
        if (trappedTimer > 0.45) {
          caption.text = "GRIDLOCK";
          captionT = 0.5;
          time -= dt * 2.2;
        }
      } else {
        trappedTimer = 0;
      }

      if (captionT > 0) { captionT -= dt; caption.visible = captionT > 0; caption.alpha = clamp(captionT * 2, 0, 1); }
      caption.position.set(player.x, player.y - 26);

      playerView.setPosition(player.x, player.y);
      playerView.setTint(player.bumpFlash > 0 ? 0xff8080 : 0xff3b3b);
      countdown.text = String(Math.max(0, Math.ceil(time)));
      countdown.style.fill = time < 3 ? 0xff4b4b : 0xffffff;

      if (player.y - player.r < goal.y + goal.h && player.x > goal.x && player.x < goal.x + goal.w) {
        this.status = "success";
        effects.burst(player.x, player.y, { count: 16, colors: [0x78ff96, 0xffd23f] });
      } else if (time <= 0) {
        this.status = "fail";
      }

      const lightLabel = greenLight ? "GREEN" : "RED";
      this.objectiveText = `${lightLabel} · ${Math.max(0, Math.ceil(time))}s · wait on red, sprint on green`;
    },

    resultLines() {
      if (this.status === "success") {
        return [`Crossed in ${Math.max(0, Math.ceil(time))}s buffer`, "+$110", redViolations > 0.5 ? "Fine avoided by millimetres." : "Clean crossing. Rare."];
      }
      return ["Time expired mid-crossing.", "You are now background in twelve photos."];
    },

    destroy() {
      container.destroy({ children: true });
    },
  };

  return mission;
}
