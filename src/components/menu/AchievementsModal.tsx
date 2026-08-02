"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import ModalShell from "./ModalShell";

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt: string | null;
}

export default function AchievementsModal() {
  const { data: session } = useSession();
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);

  useEffect(() => {
    fetch("/api/achievements")
      .then((r) => r.json())
      .then((d) => setAchievements(d.achievements ?? []))
      .catch(() => setAchievements([]));
  }, []);

  const unlockedCount = achievements?.filter((a) => a.unlocked).length ?? 0;

  return (
    <ModalShell title="Achievements" icon="🎖️" accent="purple" wide>
      {!session?.user && (
        <div className="mb-4 rounded-lg border border-purple/25 bg-purple/10 px-3 py-2 text-xs text-white/70">
          Sign in to start unlocking these.
        </div>
      )}

      {achievements && (
        <div className="mb-4 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple to-pink transition-all duration-500"
              style={{ width: `${achievements.length ? (unlockedCount / achievements.length) * 100 : 0}%` }}
            />
          </div>
          <span className="font-hud text-xs font-semibold text-white/50">{unlockedCount}/{achievements.length}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {achievements === null &&
          Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-white/5" />)}

        {achievements?.map((a) => (
          <div
            key={a.id}
            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition ${
              a.unlocked
                ? "border-purple/30 bg-purple/10"
                : "border-white/8 bg-white/[0.02] opacity-55 grayscale"
            }`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/5 text-2xl">
              {a.unlocked ? a.icon : "🔒"}
            </span>
            <div className="min-w-0">
              <div className="font-hud text-sm font-bold text-white">{a.name}</div>
              <div className="truncate text-[11px] text-white/45">{a.description}</div>
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}
