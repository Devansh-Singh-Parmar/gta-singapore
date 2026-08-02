"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useGameStore } from "@/game/state/store";

interface DailyChallenge {
  missionId: string;
  modifier: string | null;
}

const MISSION_NAMES: Record<string, string> = {
  lastTrain: "Last Train Home",
  chopeWars: "The Chope Wars",
  durianExpress: "Durian Express",
  orchardCrossing: "Jaywalker's Gambit",
  gumRun: "Operation Bubble Gum",
};

function MenuButton({ label, onClick, sub }: { label: string; onClick: () => void; sub?: string }) {
  return (
    <button
      onClick={onClick}
      className="group hud-panel flex w-full items-center justify-between px-4 py-3 text-left transition hover:border-gold/60 hover:bg-surface-1 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-hud text-sm font-semibold tracking-wide text-white">{label}</span>
        {sub && <span className="block text-[11px] text-white/45">{sub}</span>}
      </span>
      <span className="shrink-0 font-hud text-xs text-white/30 transition group-hover:text-gold">ENTER</span>
    </button>
  );
}

export default function MainMenu() {
  const gameState = useGameStore((s) => s.gameState);
  const activeModal = useGameStore((s) => s.activeModal);
  const openModal = useGameStore((s) => s.openModal);
  const { data: session, status } = useSession();
  const [daily, setDaily] = useState<DailyChallenge | null>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (gameState !== "TITLE") {
      const t = setTimeout(() => setVisible(false), 260);
      return () => clearTimeout(t);
    }
    setVisible(true);
  }, [gameState]);

  useEffect(() => {
    fetch("/api/daily")
      .then((r) => r.json())
      .then((d) => setDaily(d.challenge ?? null))
      .catch(() => {});
  }, []);

  if (!visible) return null;
  const dimmed = activeModal !== null;

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-10 overflow-hidden transition-opacity duration-300"
      style={{ opacity: gameState === "TITLE" ? 1 : 0, pointerEvents: gameState === "TITLE" ? "auto" : "none" }}
    >
      <div className="absolute inset-0" style={{ background: "var(--gradient-hero)" }} />
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.5) 2px, rgba(255,255,255,0.5) 4px)",
          animation: "scanlineDrift 8s linear infinite",
        }}
      />

      <div
        className="relative flex h-full flex-col items-center justify-center px-6 text-center transition-all duration-300"
        style={{ filter: dimmed ? "brightness(0.45)" : "none" }}
      >
        <p className="mb-3 font-hud text-[10px] font-semibold tracking-[0.35em] text-white/40">GRAND SINGAPORE AUTO</p>

        <h1 className="font-display text-[88px] leading-[0.88] tracking-[0.04em] text-gold sm:text-[118px]">
          FINE
          <br />
          CITY
        </h1>

        <p className="mt-5 max-w-sm font-hud text-sm leading-relaxed text-white/55">
          Walk the map. Pick a district. Survive the job.
        </p>

        {daily && (
          <div className="hud-panel mt-6 px-4 py-2 text-xs text-white/70">
            <span className="font-semibold text-green">TODAY</span>
            <span className="mx-2 text-white/25">|</span>
            <span>{MISSION_NAMES[daily.missionId] ?? daily.missionId}</span>
            {daily.modifier && <span className="text-white/40"> — {daily.modifier}</span>}
          </div>
        )}

        <button
          onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }))}
          className="hud-panel-strong mt-10 border-gold bg-gold px-12 py-3.5 font-hud text-lg font-bold tracking-[0.25em] text-black transition hover:bg-gold-soft active:translate-x-1 active:translate-y-1 active:shadow-none"
        >
          START
        </button>
        <div className="mt-2 font-hud text-[10px] tracking-[0.2em] text-white/35">SPACE / CLICK</div>

        <div className="mt-8 grid w-full max-w-md grid-cols-1 gap-2 sm:grid-cols-3">
          <MenuButton label="Leaderboard" onClick={() => openModal("leaderboard")} />
          <MenuButton label="Achievements" onClick={() => openModal("achievements")} />
          <MenuButton label="Controls" onClick={() => openModal("howtoplay")} />
        </div>

        <div className="absolute right-6 top-6">
          {status !== "loading" && (
            session?.user ? (
              <button onClick={() => openModal("settings")} className="hud-panel flex items-center gap-2 px-3 py-1.5 transition hover:border-white/40">
                <span className="flex h-6 w-6 items-center justify-center bg-gold/20 font-hud text-[10px] font-bold text-gold">
                  {(session.user.name ?? session.user.email ?? "?").charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[120px] truncate font-hud text-xs text-white/75">{session.user.name ?? session.user.email}</span>
              </button>
            ) : (
              <button
                onClick={() => openModal("auth")}
                className="hud-panel px-4 py-1.5 font-hud text-xs font-semibold tracking-wide text-white/75 transition hover:border-gold/50 hover:text-gold"
              >
                SIGN IN
              </button>
            )
          )}
        </div>

        <div className="absolute bottom-5 font-hud text-[10px] tracking-wide text-white/25">
          v0.1 — work in progress
        </div>
      </div>
    </div>
  );
}
