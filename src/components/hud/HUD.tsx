"use client";

import { useGameStore } from "@/game/state/store";
import Minimap from "./Minimap";

function ScoreBox() {
  const score = useGameStore((s) => s.score);
  const respect = useGameStore((s) => s.respect);
  return (
    <div className="hud-panel flex items-center gap-4 px-4 py-2">
      <div>
        <span className="block font-hud text-[9px] font-semibold tracking-[0.2em] text-white/40">CASH</span>
        <span className="font-hud text-xl font-bold leading-none text-gold">${score.toLocaleString()}</span>
      </div>
      <div className="h-7 w-px bg-white/10" />
      <div>
        <span className="block font-hud text-[9px] font-semibold tracking-[0.2em] text-white/40">REP</span>
        <span className="font-hud text-lg font-bold leading-none text-cyan">{respect}</span>
      </div>
    </div>
  );
}

function HeatBox() {
  const chaos = useGameStore((s) => s.chaos);
  const filled = Math.round(chaos);
  return (
    <div className="hud-panel px-4 py-2 text-right">
      <span className="block font-hud text-[9px] font-semibold tracking-[0.2em] text-white/40">HEAT</span>
      <div className="mt-1 flex justify-end gap-1">
        {Array.from({ length: 5 }, (_, i) => (
          <span
            key={i}
            className={`inline-block h-2.5 w-5 border border-white/15 ${i < filled ? "bg-red" : "bg-white/5"}`}
          />
        ))}
      </div>
    </div>
  );
}

function PhaseBadge() {
  const phaseLabel = useGameStore((s) => s.phaseLabel);
  const raining = useGameStore((s) => s.raining);
  return (
    <div className="hud-panel absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap px-4 py-1.5 font-hud text-[11px] font-semibold tracking-[0.15em] text-white/85">
      {phaseLabel}
      {raining && <span className="ml-2 text-cyan">RAIN</span>}
    </div>
  );
}

function BreakingNews() {
  const text = useGameStore((s) => s.breakingNews);
  if (!text) return null;
  return (
    <div
      className="absolute left-1/2 top-16 max-w-[70%] -translate-x-1/2 border-2 border-red bg-black px-4 py-2 text-center text-xs font-semibold text-white"
      style={{ animation: "breakingIn 0.25s ease-out", boxShadow: "4px 4px 0 rgba(0,0,0,0.5)" }}
    >
      <span className="font-hud font-bold text-red">ALERT — </span>
      {text}
    </div>
  );
}

function ObjectiveBox() {
  const title = useGameStore((s) => s.objectiveTitle);
  const text = useGameStore((s) => s.objectiveText);
  const toast = useGameStore((s) => s.objectiveToast);
  if (!title && !text) return null;
  return (
    <div className="mt-3 flex max-w-[62%] flex-col gap-1.5">
      <div className="hud-panel border-l-4 border-l-gold py-2 pl-3 pr-4">
        <div className="font-hud text-sm font-bold tracking-wide text-gold">{title}</div>
        <div className="mt-0.5 text-xs text-white/65">{text}</div>
      </div>
      {toast && (
        <div
          className="border-2 border-green bg-green/10 px-3 py-2"
          style={{ animation: "toastSlide 0.3s ease-out" }}
        >
          <div className="font-hud text-[9px] font-bold tracking-[0.2em] text-green">UPDATE</div>
          <div className="mt-0.5 text-[13px] font-semibold text-white">{toast}</div>
        </div>
      )}
    </div>
  );
}

function ComboBanner() {
  const combo = useGameStore((s) => s.comboText);
  if (!combo) return null;
  return (
    <div
      className="pointer-events-none absolute left-1/2 top-32 -translate-x-1/2 font-hud text-xl font-bold tracking-[0.15em] text-gold"
      style={{ animation: "comboPop 0.85s ease-out forwards" }}
    >
      {combo}
    </div>
  );
}

function RadioTicker() {
  const text = useGameStore((s) => s.radioText);
  return (
    <div className="hud-panel mx-auto max-w-[92%] truncate px-4 py-1.5 text-[11px] text-white/60">
      <span className="mr-2 font-semibold text-cyan">RADIO</span>
      {text}
    </div>
  );
}

function MoneyPopups() {
  const popups = useGameStore((s) => s.moneyPopups);
  const removePopup = useGameStore((s) => s.removeMoneyPopup);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {popups.map((p) => (
        <div
          key={p.id}
          className="absolute left-10 top-[76px] font-hud text-lg font-bold text-green"
          style={{ animation: "moneyFloat 1s ease-out forwards" }}
          onAnimationEnd={() => removePopup(p.id)}
        >
          {p.text}
        </div>
      ))}
    </div>
  );
}

function MissionCard() {
  const gameState = useGameStore((s) => s.gameState);
  const title = useGameStore((s) => s.missionCardTitle);
  const sub = useGameStore((s) => s.missionCardSub);
  if (gameState !== "INTRO") return null;
  return (
    <div className="pointer-events-none absolute left-0 right-0 top-[36%] text-center">
      <div className="font-hud text-xs font-bold tracking-[0.4em] text-red" style={{ animation: "cardPop 0.3s ease-out" }}>
        MISSION
      </div>
      <div
        className="font-display text-[52px] uppercase leading-[0.95] tracking-wide text-white"
        style={{ animation: "cardPop 0.35s ease-out" }}
      >
        {title}
      </div>
      <div className="mx-auto mt-2 max-w-md font-hud text-sm text-white/55">{sub}</div>
    </div>
  );
}

function DialogueScreen() {
  const gameState = useGameStore((s) => s.gameState);
  const dialogue = useGameStore((s) => s.dialogue);
  const dialogueIndex = useGameStore((s) => s.dialogueIndex);
  if (gameState !== "DIALOGUE" || !dialogue) return null;
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-black/90">
      <div className="hud-panel-strong flex h-20 w-20 items-center justify-center font-display text-2xl text-gold" style={{ animation: "cardPop 0.3s ease-out" }}>
        {dialogue.name.slice(0, 2).toUpperCase()}
      </div>
      <div className="max-w-[540px] text-center" style={{ animation: "cardPop 0.35s ease-out" }}>
        <div className="mb-2 font-hud text-xs font-bold tracking-[0.25em] text-gold">{dialogue.name}</div>
        <div className="font-hud text-lg leading-relaxed text-white">{dialogue.lines[dialogueIndex]}</div>
        <div className="mt-6 font-hud text-[10px] tracking-[0.2em] text-white/40">SPACE TO CONTINUE</div>
      </div>
    </div>
  );
}

function ResultScreen() {
  const gameState = useGameStore((s) => s.gameState);
  const title = useGameStore((s) => s.resultTitle);
  const lines = useGameStore((s) => s.resultLines);
  const reward = useGameStore((s) => s.resultReward);
  const success = useGameStore((s) => s.resultSuccess);
  if (gameState !== "RESULT") return null;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/92 text-center">
      <div
        className="font-display text-5xl tracking-wide"
        style={{ color: success ? "var(--green)" : "var(--red)", animation: "cardPop 0.3s ease-out" }}
      >
        {title}
      </div>
      <div className="mb-6 mt-4 max-w-md whitespace-pre-line font-hud text-sm leading-relaxed text-white/70">
        {lines.join("\n")}
      </div>
      {reward && (
        <div className="hud-panel mb-5 px-6 py-2 font-hud text-sm font-bold tracking-wide text-green">
          {reward}
        </div>
      )}
      <div className="font-hud text-[10px] tracking-[0.2em] text-white/40">SPACE TO CONTINUE</div>
    </div>
  );
}

function PauseMenu() {
  const gameState = useGameStore((s) => s.gameState);
  const gameActions = useGameStore((s) => s.gameActions);
  const openModal = useGameStore((s) => s.openModal);
  if (gameState !== "PAUSED") return null;

  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center bg-black/80">
      <div className="hud-panel-strong w-72 p-6 text-center" style={{ animation: "modalIn 0.2s ease-out" }}>
        <div className="mb-5 font-display text-4xl tracking-wide text-white">PAUSED</div>
        <div className="space-y-2">
          <button
            onClick={() => gameActions?.togglePause()}
            className="hud-panel w-full border-gold bg-gold py-2.5 font-hud text-sm font-bold tracking-wide text-black transition hover:bg-gold-soft active:shadow-none"
          >
            RESUME
          </button>
          <button
            onClick={() => openModal("howtoplay")}
            className="hud-panel w-full py-2.5 font-hud text-sm text-white/80 transition hover:border-white/40"
          >
            Controls
          </button>
          <button
            onClick={() => gameActions?.quitToMenu()}
            className="hud-panel w-full border-red/40 py-2.5 font-hud text-sm text-red-soft transition hover:bg-red/10"
          >
            Quit to Menu
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HUD() {
  const gameState = useGameStore((s) => s.gameState);
  const inWorld = gameState === "HUB" || gameState === "MISSION" || gameState === "INTRO" || gameState === "PAUSED";

  return (
    <div className="pointer-events-none absolute inset-0 font-hud">
      <DialogueScreen />
      <MissionCard />
      <ResultScreen />
      <PauseMenu />
      <MoneyPopups />
      <Minimap />

      {inWorld && (
        <div className="flex h-full flex-col justify-between p-5">
          <div className="flex items-start justify-between">
            <ScoreBox />
            <HeatBox />
          </div>
          <PhaseBadge />
          <BreakingNews />
          <ComboBanner />
          <ObjectiveBox />
          <div className="flex justify-center">
            <RadioTicker />
          </div>
        </div>
      )}

      <div className="absolute bottom-2 right-3 font-hud text-[9px] tracking-wide text-white/25">
        WASD MOVE · SPACE ACT · ESC PAUSE
      </div>
    </div>
  );
}
