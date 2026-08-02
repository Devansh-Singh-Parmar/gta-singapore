import { Container, Graphics, Text } from "pixi.js";
import { dist, rand } from "@/game/core/types";
import { createPlayer, updatePlayer, type PlayerState } from "@/game/entities/PlayerState";
import { createNpc } from "@/game/ai/npcFactory";
import { updateNpc } from "@/game/ai/npcTick";
import type { NpcState } from "@/game/ai/types";
import { resolveRect } from "@/game/systems/CrowdSystem";
import type { EffectsSystem } from "@/game/systems/EffectsSystem";
import type { Mission } from "./types";
import { ActorView, MISSION_VIEW, makeBackground, makeCountdownText } from "./shared";

interface Table {
  x: number;
  y: number;
  r: number;
  gfx: Graphics;
}

export function createChopeWarsMission(effects: EffectsSystem): Mission {
  const container = new Container();
  container.addChild(makeBackground(0x241a12));

  const tables: Table[] = [];
  const addTable = (x: number, y: number) => {
    const gfx = new Graphics().circle(0, 0, 26).fill(0x6b4a2f).stroke({ width: 3, color: 0x4a3120 });
    gfx.position.set(x, y);
    container.addChild(gfx);
    tables.push({ x, y, r: 26, gfx });
  };
  [[140, 150], [300, 100], [480, 130], [660, 100], [820, 160], [120, 380], [320, 420], [620, 400], [840, 400]]
    .forEach(([x, y]) => addTable(x, y));

  const lastTable = { x: 480, y: 300, r: 26, claimedBy: null as null | "player" | "npc" };
  const lastTableGfx = new Graphics();
  const lastTableLabel = new Text({ text: "", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 10, fill: 0xffffff } });
  lastTableLabel.anchor.set(0.5);
  container.addChild(lastTableGfx, lastTableLabel);

  const player: PlayerState = createPlayer(MISSION_VIEW.w / 2, MISSION_VIEW.h - 60);
  player.speed = 132;
  const playerView = new ActorView(0xff3b3b, player.r);

  const racerDefs = [
    { x: 60, y: 60, color: 0xff9f5b, label: "Tan" },
    { x: 900, y: 60, color: 0x5bffb0, label: "Lim" },
    { x: 60, y: 480, color: 0xffe15b, label: "Bee" },
  ];
  const racers = racerDefs.map((d) => ({
    x: d.x, y: d.y, r: 11, speed: rand(118, 158), claimed: false,
    wobbleSeed: Math.random() * 10, view: new ActorView(d.color, 11),
  }));
  for (const r of racers) {
    const label = new Text({ text: racerDefs[racers.indexOf(r)].label, style: { fontFamily: "Arial", fontSize: 9, fill: 0xffffff } });
    label.anchor.set(0.5, 1);
    label.position.set(0, -r.r - 4);
    r.view.container.addChild(label);
    container.addChild(r.view.container);
  }

  // Patrons drifting through the centre — you have to weave, not sprint straight
  const blockers: NpcState[] = [];
  const blockerViews: ActorView[] = [];
  for (let i = 0; i < 5; i++) {
    const n = createNpc(rand(320, 640), rand(180, 420), {
      bounds: { x0: 260, x1: 700, y0: 140, y1: 460 },
      behavior: "wander",
      speed: rand(38, 58),
      personality: "local",
    });
    blockers.push(n);
    const v = new ActorView(0x888888, n.r);
    blockerViews.push(v);
    container.addChild(v.container);
  }

  const countdown = makeCountdownText();
  countdown.position.set(MISSION_VIEW.w / 2, 12);
  countdown.style.fontSize = 26;
  const chopePrompt = new Text({ text: "HOLD SPACE", style: { fontFamily: "Arial", fontWeight: "900", fontSize: 13, fill: 0xf5c518 } });
  chopePrompt.anchor.set(0.5, 1);
  chopePrompt.visible = false;
  container.addChild(playerView.container, countdown, chopePrompt);

  let time = 8;
  let nearTable = false;
  let chopeHold = 0;
  const CHOPE_HOLD = 0.55;
  let winner = "";

  const mission: Mission = {
    id: "chopeWars",
    title: "THE CHOPE WARS",
    subtitle: "One table left. Three veterans en route. Tissue required.",
    status: "playing",
    objectiveText: "",
    reward: 150,
    container,

    update(dt, axis) {
      if (this.status !== "playing") return;
      time -= dt;
      updatePlayer(player, dt, axis.x, axis.y, { x0: 16, y0: 16, x1: MISSION_VIEW.w - 16, y1: MISSION_VIEW.h - 16 });

      for (const t of tables) resolveRect(player, { x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 });
      if (!lastTable.claimedBy) resolveRect(player, { x: lastTable.x - lastTable.r, y: lastTable.y - lastTable.r, w: lastTable.r * 2, h: lastTable.r * 2 });

      for (let i = 0; i < blockers.length; i++) {
        updateNpc(blockers[i], dt);
        blockerViews[i].setPosition(blockers[i].x, blockers[i].y);
        const d = dist(player.x, player.y, blockers[i].x, blockers[i].y);
        if (d < player.r + blockers[i].r) {
          const ang = Math.atan2(player.y - blockers[i].y, player.x - blockers[i].x) || 0;
          const push = player.r + blockers[i].r - d;
          player.x += Math.cos(ang) * push * 0.8;
          player.y += Math.sin(ang) * push * 0.8;
        }
      }

      for (const r of racers) {
        if (r.claimed || lastTable.claimedBy) { r.view.container.visible = false; continue; }
        const d = dist(r.x, r.y, lastTable.x, lastTable.y) || 1;
        const nx = (lastTable.x - r.x) / d, ny = (lastTable.y - r.y) / d;
        const wob = Math.sin(performance.now() / 220 + r.wobbleSeed) * 0.55;
        r.x += (nx + -ny * wob * 0.35) * r.speed * dt;
        r.y += (ny + nx * wob * 0.35) * r.speed * dt;
        r.view.setPosition(r.x, r.y);
        if (d < lastTable.r + r.r) {
          lastTable.claimedBy = "npc";
          r.claimed = true;
          winner = racerDefs[racers.indexOf(r)].label;
        }
      }

      const dPlayer = dist(player.x, player.y, lastTable.x, lastTable.y);
      nearTable = dPlayer < lastTable.r + player.r + 10;
      chopePrompt.visible = nearTable && !lastTable.claimedBy;
      if (nearTable && !lastTable.claimedBy) {
        chopeHold += dt;
        chopePrompt.text = chopeHold >= CHOPE_HOLD * 0.85 ? "RELEASE!" : `HOLD ${Math.ceil((CHOPE_HOLD - chopeHold) * 10) / 10}s`;
        if (chopeHold >= CHOPE_HOLD) {
          lastTable.claimedBy = "player";
          this.status = "success";
          effects.burst(player.x, player.y, { count: 16, colors: [0x78ff96, 0xffd23f] });
        }
      } else {
        chopeHold = Math.max(0, chopeHold - dt * 2.5);
      }
      chopePrompt.position.set(player.x, player.y - 32);

      lastTableGfx.clear();
      const pulse = 1 + Math.sin(performance.now() / 180) * 0.1;
      const glowColor = lastTable.claimedBy === "player" ? 0x78ff96 : lastTable.claimedBy === "npc" ? 0xff5050 : 0xffd23f;
      lastTableGfx.circle(lastTable.x, lastTable.y, (lastTable.r + 18) * pulse).fill({ color: glowColor, alpha: 0.22 });
      lastTableGfx.circle(lastTable.x, lastTable.y, lastTable.r).fill(lastTable.claimedBy ? 0x8a6a3f : 0xffd23f).stroke({ width: 3, color: 0xa37a1a });
      lastTableLabel.position.set(lastTable.x, lastTable.y);
      lastTableLabel.text = lastTable.claimedBy === "player" ? "CHOPED" : "";

      playerView.setPosition(player.x, player.y);
      countdown.text = Math.max(0, time).toFixed(1);
      countdown.style.fill = time < 2.5 ? 0xff4b4b : 0xffffff;

      if (lastTable.claimedBy === "npc") this.status = "fail";
      else if (time <= 0) { this.status = "fail"; winner = "timeout"; }

      this.objectiveText = lastTable.claimedBy ? "" : `Reach centre table · hold SPACE to chope · ${Math.max(0, time).toFixed(1)}s`;
    },

    handleAction() {
      // Chope uses hold mechanic in update(); tap does nothing
    },

    resultLines() {
      if (this.status === "success") {
        return ["Table claimed.", "+$150", "The tissue is legally binding."];
      }
      return [winner === "timeout" ? "Nobody choped in time." : `${winner} got the table.`, "Come back at off-peak."];
    },

    destroy() {
      container.destroy({ children: true });
    },
  };

  return mission;
}
