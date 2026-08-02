import { Container, Graphics, Text } from "pixi.js";
import { clamp, dist } from "@/game/core/types";
import { createPlayer, updatePlayer, type PlayerState } from "@/game/entities/PlayerState";
import { createNpc } from "@/game/ai/npcFactory";
import { updateNpc } from "@/game/ai/npcTick";
import { resolveRect } from "@/game/systems/CrowdSystem";
import type { EffectsSystem } from "@/game/systems/EffectsSystem";
import type { Mission } from "./types";
import { ActorView, MISSION_VIEW, makeCaptionText } from "./shared";

type Stage = 0 | 1 | 2 | 3;

export function createGumRunMission(effects: EffectsSystem): Mission {
  const container = new Container();
  const bg = new Graphics();
  container.addChild(bg);

  const player: PlayerState = createPlayer(70, MISSION_VIEW.h / 2);
  player.speed = 142;
  const playerView = new ActorView(0xff3b3b, player.r);

  const counter = { x: 860, y: MISSION_VIEW.h / 2 - 60, w: 60, h: 120 };
  const counterGfx = new Graphics();
  const buyPrompt = new Text({ text: "SPACE — BUY", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 13, fill: 0xf5c518 } });
  buyPrompt.anchor.set(0.5, 1);
  buyPrompt.visible = false;

  const checkpointGoal = { x: 880, y: MISSION_VIEW.h / 2 - 70, w: 40, h: 140 };
  const checkpointGfx = new Graphics();
  const officer = createNpc(MISSION_VIEW.w / 2, MISSION_VIEW.h / 2, {
    personality: "police", behavior: "path", speed: 74,
    path: [{ x: MISSION_VIEW.w / 2 - 140, y: 120 }, { x: MISSION_VIEW.w / 2 + 80, y: 120 },
           { x: MISSION_VIEW.w / 2 + 80, y: 420 }, { x: MISSION_VIEW.w / 2 - 140, y: 420 }],
  });
  const officerView = new ActorView(0x3d5bdb, officer.r);
  const coneGfx = new Graphics();
  const spottedText = new Text({ text: "!", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 12, fill: 0xff3b3b } });
  spottedText.anchor.set(0.5);
  spottedText.visible = false;

  const bayGoal = { x: 880, y: MISSION_VIEW.h / 2 - 90, w: 40, h: 180 };
  const bayGfx = new Graphics();

  const limSpot = { x: 860, y: MISSION_VIEW.h / 2 };
  const limGfx = new Graphics();
  const limLabel = new Text({ text: "LIM", style: { fontFamily: "Arial", fontSize: 9, fill: 0xffffff } });
  limLabel.alpha = 0.85;
  limLabel.anchor.set(0.5, 1);
  limLabel.position.set(limSpot.x, limSpot.y - 26);
  const deliverPrompt = new Text({ text: "SPACE — HAND OVER", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 13, fill: 0xf5c518 } });
  deliverPrompt.anchor.set(0.5, 1);
  deliverPrompt.visible = false;

  const countdown = new Text({ text: "", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 28, fill: 0xffffff, stroke: { color: 0x000000, width: 3 } } });
  countdown.anchor.set(0.5, 0);
  countdown.position.set(MISSION_VIEW.w / 2, 20);

  const caption = makeCaptionText();

  container.addChild(counterGfx, checkpointGfx, bayGfx, limGfx, limLabel,
    officerView.container, coneGfx, spottedText,
    playerView.container, buyPrompt, deliverPrompt, countdown, caption);

  let stage: Stage = 0;
  let nearCounter = false;
  let nearLim = false;
  let checkpointTime = 9.5;
  let bayTime = 7;
  const bayDuration = 7;
  let officerFacing = 0;
  let inCone = false;
  let spotAlpha = 0;
  let shakeCooldown = 0;
  let captionT = 0;
  let failReason: "checkpoint" | "bay" | null = null;
  let objectiveHeadline = "Buy gum";

  function setCaption(text: string) {
    caption.text = text;
    captionT = 1.1;
  }

  function drawStageBackground() {
    bg.clear();
    const colors = [0x1a1d16, 0x14161c, 0x0d1826, 0x1a1d16];
    bg.rect(0, 0, MISSION_VIEW.w, MISSION_VIEW.h).fill(colors[stage]);
  }

  function enterStage(n: Stage) {
    stage = n;
    player.x = 70;
    player.y = MISSION_VIEW.h / 2;
    drawStageBackground();

    counterGfx.visible = n === 0;
    checkpointGfx.visible = n === 1;
    officerView.container.visible = n === 1;
    coneGfx.visible = n === 1;
    bayGfx.visible = n === 2;
    limGfx.visible = n === 3;
    limLabel.visible = n === 3;

    if (n === 1) {
      objectiveHeadline = "Cross checkpoint unseen";
      checkpointTime = 9.5;
      spotAlpha = 0;
      officer.x = MISSION_VIEW.w / 2;
      officer.y = MISSION_VIEW.h / 2;
      officer.pathIndex = 0;
    } else if (n === 2) {
      objectiveHeadline = "Reach the bay";
      bayTime = bayDuration;
    } else if (n === 3) {
      objectiveHeadline = "Deliver";
      player.carrying = "durian";
    }
    effects.floatText(player.x, player.y - 30, `STAGE ${n + 1}`, { size: 14, color: 0xf5c518, life: 0.9 });
  }

  counterGfx.rect(counter.x, counter.y, counter.w, counter.h).fill(0xc94b4b);
  for (let i = 0; i < 6; i++) counterGfx.rect(counter.x + 8, counter.y + 10 + i * 16, 20, 10).fill(i % 2 ? 0xffd23f : 0x8fd3ff);
  buyPrompt.position.set(0, 0);

  checkpointGfx.rect(checkpointGoal.x - 10, checkpointGoal.y - 10, checkpointGoal.w + 20, checkpointGoal.h + 20).fill(0x0a0d12);
  checkpointGfx.rect(checkpointGoal.x, checkpointGoal.y, checkpointGoal.w, checkpointGoal.h).fill(0x78ff96);

  function drawBay() {
    bayGfx.clear();
    bayGfx.rect(0, 0, MISSION_VIEW.w, MISSION_VIEW.h).fill(0x0d1826);
    for (let i = 0; i < 6; i++) {
      const bw = 30 + (i % 3) * 14;
      bayGfx.rect(700 + i * 44, 540 - 120 - (i % 4) * 30, bw, 400).fill(0x13293e);
    }
    bayGfx.rect(bayGoal.x - 10, bayGoal.y - 10, bayGoal.w + 20, bayGoal.h + 20).fill(0x0a0d12);
    bayGfx.rect(bayGoal.x, bayGoal.y, bayGoal.w, bayGoal.h).fill(0x8fd3ff);
  }
  drawBay();

  limGfx.circle(0, 0, 11).fill(0xe08b1d);
  limGfx.rect(-9, -20, 18, 8).fill(0x333333);
  limGfx.position.set(limSpot.x, limSpot.y);

  const mission: Mission = {
    id: "gumRun",
    title: "OPERATION BUBBLE GUM",
    subtitle: "Pick up. Don't get seen. Don't ask why.",
    dialogue: { name: "UNCLE LIM", portrait: "UL", lines: ["Need a favour.", "Convenience store. Back exit. Don't run."] },
    status: "playing",
    objectiveText: "Counter is east. SPACE to buy.",
    get objectiveHeadline() { return objectiveHeadline; },
    reward: { cash: 500, respect: 15 },
    container,

    update(dt, axis) {
      if (this.status !== "playing") return;
      if (captionT > 0) { captionT -= dt; caption.visible = captionT > 0; }
      caption.position.set(player.x, player.y - 30);

      if (stage === 0) {
        updatePlayer(player, dt, axis.x, axis.y, { x0: 20, y0: 20, x1: MISSION_VIEW.w - 20, y1: MISSION_VIEW.h - 20 });
        resolveRect(player, counter);
        nearCounter = dist(player.x, player.y, counter.x, counter.y + counter.h / 2) < 65;
        buyPrompt.visible = nearCounter;
        buyPrompt.position.set(player.x, player.y - 26);
      } else if (stage === 1) {
        checkpointTime -= dt;
        updatePlayer(player, dt, axis.x, axis.y, { x0: 20, y0: 20, x1: MISSION_VIEW.w - 20, y1: MISSION_VIEW.h - 20 });

        updateNpc(officer, dt);
        const spd = Math.hypot(officer.vx, officer.vy);
        if (spd > 5) officerFacing = Math.atan2(officer.vy, officer.vx);
        officerView.setPosition(officer.x, officer.y);

        const toPlayer = Math.atan2(player.y - officer.y, player.x - officer.x);
        const d = dist(player.x, player.y, officer.x, officer.y);
        const diff = Math.atan2(Math.sin(toPlayer - officerFacing), Math.cos(toPlayer - officerFacing));
        inCone = d < 215 && Math.abs(diff) < 0.52;

        if (inCone) {
          spotAlpha = clamp(spotAlpha + dt * 2, 0, 1);
          if (spotAlpha >= 1 && shakeCooldown <= 0) {
            shakeCooldown = 1;
            setCaption("SPOTTED");
            effects.shake(7, 0.28);
            effects.flash(0xff3b3b, 0.18, 0.35);
            player.x = clamp(player.x - 110, 40, MISSION_VIEW.w - 40);
            checkpointTime -= 2.2;
            spotAlpha = 0.25;
          }
        } else {
          spotAlpha = clamp(spotAlpha - dt * 1.4, 0, 1);
        }
        if (shakeCooldown > 0) shakeCooldown -= dt;

        coneGfx.clear();
        coneGfx.position.set(officer.x, officer.y);
        coneGfx.rotation = officerFacing;
        coneGfx.moveTo(0, 0).arc(0, 0, 215, -0.52, 0.52).closePath();
        coneGfx.fill({ color: inCone ? 0xff3b3b : 0xffd23f, alpha: inCone ? 0.18 + spotAlpha * 0.4 : 0.12 });
        spottedText.visible = spotAlpha > 0.12;
        spottedText.alpha = spotAlpha;
        spottedText.position.set(officer.x, officer.y - officer.r - 14);

        this.objectiveText = `Stay out of sight · ${Math.max(0, checkpointTime).toFixed(1)}s`;
        if (player.x > checkpointGoal.x + checkpointGoal.w / 2) enterStage(2);
        else if (checkpointTime <= 0) { this.status = "fail"; failReason = "checkpoint"; }
      } else if (stage === 2) {
        bayTime -= dt;
        updatePlayer(player, dt, axis.x, axis.y, { x0: 20, y0: 20, x1: MISSION_VIEW.w - 20, y1: MISSION_VIEW.h - 20 });
        this.objectiveText = `Sprint east · ${Math.max(0, bayTime).toFixed(1)}s`;
        if (player.x + player.r > bayGoal.x) {
          effects.burst(player.x, player.y, { count: 20, colors: [0x8fd3ff, 0xffffff, 0xffd23f], speed: 180 });
          effects.shake(3, 0.15);
          enterStage(3);
        } else if (bayTime <= 0) { this.status = "fail"; failReason = "bay"; }
      } else if (stage === 3) {
        updatePlayer(player, dt, axis.x, axis.y, { x0: 20, y0: 20, x1: MISSION_VIEW.w - 20, y1: MISSION_VIEW.h - 20 });
        nearLim = dist(player.x, player.y, limSpot.x, limSpot.y) < 55;
        deliverPrompt.visible = nearLim;
        deliverPrompt.position.set(player.x, player.y - 26);
        this.objectiveText = nearLim ? "SPACE to deliver" : "Find Lim";
      }

      playerView.setPosition(player.x, player.y);
      playerView.setTint(player.bumpFlash > 0 ? 0xff8080 : 0xff3b3b);
      countdown.text = stage === 1 ? Math.max(0, checkpointTime).toFixed(1) : stage === 2 ? Math.max(0, bayTime).toFixed(1) : "";
      countdown.visible = stage === 1 || stage === 2;
    },

    handleAction() {
      if (this.status !== "playing") return;
      if (stage === 0 && nearCounter) {
        effects.burst(player.x, player.y - 20, { count: 10, colors: [0xffd23f, 0xffffff] });
        effects.floatText(player.x, player.y - 20, "GOT IT", { size: 12, color: 0xffd23f });
        enterStage(1);
      } else if (stage === 3 && nearLim) {
        this.status = "success";
      }
    },

    resultLines() {
      if (this.status === "success") {
        return ["Package delivered.", "+$500 · REP +15", "Lim says nothing else. That means yes."];
      }
      if (failReason === "checkpoint") return ["Officer logged your face.", "Job cancelled. Lim will call someone else."];
      return ["Bay not reached in time.", "Package still in your pocket. Awkward."];
    },

    destroy() {
      container.destroy({ children: true });
    },
  };

  enterStage(0);
  return mission;
}
