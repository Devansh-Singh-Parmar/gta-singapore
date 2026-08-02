"use client";

import { useEffect, useState } from "react";
import ModalShell from "./ModalShell";

interface Entry {
  userId: string;
  name: string;
  missionId: string;
  score: number;
  createdAt: string;
}

const MISSIONS = [
  { id: "all", label: "All" },
  { id: "lastTrain", label: "Last Train" },
  { id: "chopeWars", label: "Chope Wars" },
  { id: "durianExpress", label: "Durian Express" },
  { id: "orchardCrossing", label: "Jaywalker" },
  { id: "gumRun", label: "Bubble Gum" },
];

const MEDAL = ["🥇", "🥈", "🥉"];

export default function LeaderboardModal() {
  const [mission, setMission] = useState("all");
  const [entries, setEntries] = useState<Entry[] | null>(null);

  useEffect(() => {
    setEntries(null);
    fetch(`/api/leaderboard?missionId=${mission}`)
      .then((r) => r.json())
      .then((d) => setEntries(d.entries ?? []))
      .catch(() => setEntries([]));
  }, [mission]);

  return (
    <ModalShell title="Leaderboard" icon="🏆" accent="gold">
      <div className="mb-4 flex flex-wrap gap-1.5">
        {MISSIONS.map((m) => (
          <button
            key={m.id}
            onClick={() => setMission(m.id)}
            className={`rounded-full px-3 py-1 font-hud text-xs font-semibold tracking-wide transition ${
              mission === m.id ? "bg-gold text-[#221200]" : "bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/80"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {entries === null && (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      )}

      {entries?.length === 0 && (
        <div className="py-10 text-center text-sm text-white/40">
          No runs on the board yet. Be the first Kiasu King.
        </div>
      )}

      {entries && entries.length > 0 && (
        <ol className="space-y-1.5">
          {entries.map((e, i) => (
            <li
              key={`${e.userId}-${e.createdAt}`}
              className={`relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2 ${
                i < 3 ? "bg-gradient-to-r from-gold/15 to-transparent" : "bg-white/[0.03]"
              }`}
            >
              <span className="w-7 text-center font-hud text-base font-bold text-white/70">
                {MEDAL[i] ?? i + 1}
              </span>
              <span className="flex-1 truncate font-hud text-sm font-semibold text-white">{e.name}</span>
              {mission === "all" && (
                <span className="hidden text-[11px] text-white/35 sm:inline">
                  {MISSIONS.find((m) => m.id === e.missionId)?.label ?? e.missionId}
                </span>
              )}
              <span className="font-hud text-sm font-bold text-gold">${e.score}</span>
              {i === 0 && (
                <span className="pointer-events-none absolute inset-y-0 -left-full w-1/3 bg-white/20" style={{ animation: "rankShine 2.5s ease-in-out infinite" }} />
              )}
            </li>
          ))}
        </ol>
      )}
    </ModalShell>
  );
}
