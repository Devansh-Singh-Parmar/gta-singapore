"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import ModalShell from "./ModalShell";
import { audio } from "@/game/audio/AudioManager";

interface Stats {
  missionsPlayed: number;
  missionsPassed: number;
  missionsFailed: number;
  npcsBumped: number;
}
interface Profile {
  kiasuPoints: number;
  respect: number;
}

function StatTile({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg bg-white/[0.03] px-3 py-2.5 text-center">
      <div className="font-hud text-xl font-bold text-white">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-white/40">{label}</div>
    </div>
  );
}

export default function SettingsModal() {
  const { data: session } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [muted, setMuted] = useState(() => audio.isMuted());

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then((d) => {
        setProfile(d.profile ?? null);
        setStats(d.stats ?? null);
      })
      .catch(() => {});
  }, []);

  function toggleMute() {
    const next = !muted;
    audio.setMuted(next);
    setMuted(next);
  }

  return (
    <ModalShell title="Profile & Settings" icon="⚙️" accent="cyan">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gold/20 font-hud text-2xl font-bold text-gold">
          {(session?.user?.name ?? session?.user?.email ?? "?").charAt(0).toUpperCase()}
        </div>
        <div>
          <div className="font-hud text-lg font-bold text-white">{session?.user?.name ?? "Player"}</div>
          <div className="text-xs text-white/40">{session?.user?.email}</div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2.5">
        <StatTile label="Kiasu Points" value={profile?.kiasuPoints ?? 0} />
        <StatTile label="Respect" value={profile?.respect ?? 0} />
        <StatTile label="Missions Passed" value={stats?.missionsPassed ?? 0} />
        <StatTile label="NPCs Bumped" value={stats?.npcsBumped ?? 0} />
      </div>

      <div className="mb-5 flex items-center justify-between rounded-lg bg-white/[0.03] px-3.5 py-3">
        <span className="font-hud text-sm font-semibold text-white">Sound</span>
        <button
          onClick={toggleMute}
          className={`relative h-6 w-11 rounded-full transition ${muted ? "bg-white/15" : "bg-green"}`}
        >
          <span
            className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all"
            style={{ left: muted ? "2px" : "22px" }}
          />
        </button>
      </div>

      {session?.user?.isAdmin && (
        <Link
          href="/admin"
          className="mb-3 block rounded-lg border border-purple/25 bg-purple/10 px-3.5 py-2.5 text-center font-hud text-sm font-semibold text-purple transition hover:bg-purple/15"
        >
          Open Admin Panel
        </Link>
      )}

      <button
        onClick={() => signOut()}
        className="w-full rounded-lg border border-red/25 bg-red/10 py-2.5 font-hud text-sm font-semibold text-red-soft transition hover:bg-red/15"
      >
        Sign Out
      </button>
    </ModalShell>
  );
}
