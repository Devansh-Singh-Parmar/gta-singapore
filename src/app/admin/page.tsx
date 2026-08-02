import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MEDAL = ["🥇", "🥈", "🥉"];

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.isAdmin) redirect("/");

  const [userCount, missionCompletions, topPlayers, recentUsers] = await Promise.all([
    prisma.user.count(),
    prisma.missionProgress.count({ where: { completed: true } }),
    prisma.playerProfile.findMany({ orderBy: { kiasuPoints: "desc" }, take: 10 }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 15, select: { id: true, email: true, name: true, createdAt: true, isAdmin: true } }),
  ]);

  return (
    <div className="min-h-screen p-8 text-white" style={{ background: "var(--gradient-hero)" }}>
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <div className="mb-1 font-hud text-[11px] font-bold tracking-[3px] text-purple">FINE CITY OPS</div>
            <h1 className="font-display text-4xl tracking-wide text-white">Admin / Debug Panel</h1>
          </div>
          <Link
            href="/"
            className="glass-panel rounded-full px-4 py-2 font-hud text-xs font-bold tracking-wide text-white/70 transition hover:text-white"
          >
            ← Back to game
          </Link>
        </div>

        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-2">
          <div className="glass-panel rounded-xl p-5">
            <div className="font-hud text-[11px] font-semibold uppercase tracking-wide text-white/45">Total Players</div>
            <div className="mt-1 font-display text-4xl text-gold">{userCount}</div>
          </div>
          <div className="glass-panel rounded-xl p-5">
            <div className="font-hud text-[11px] font-semibold uppercase tracking-wide text-white/45">Mission Completions</div>
            <div className="mt-1 font-display text-4xl text-green">{missionCompletions}</div>
          </div>
        </div>

        <h2 className="mb-3 font-hud text-xs font-bold uppercase tracking-[2px] text-gold">Top Players — Kiasu Points</h2>
        <div className="glass-panel mb-8 overflow-hidden rounded-xl">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/8 text-left text-[11px] uppercase tracking-wide text-white/40">
                <th className="px-4 py-2.5 font-hud">Rank</th>
                <th className="px-4 py-2.5 font-hud">Name</th>
                <th className="px-4 py-2.5 font-hud">Kiasu Points</th>
                <th className="px-4 py-2.5 font-hud">Respect</th>
              </tr>
            </thead>
            <tbody>
              {topPlayers.map((p, i) => (
                <tr key={p.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
                  <td className="px-4 py-2.5 font-hud font-bold">{MEDAL[i] ?? i + 1}</td>
                  <td className="px-4 py-2.5 font-semibold">{p.displayName}</td>
                  <td className="px-4 py-2.5 font-hud text-gold">{p.kiasuPoints}</td>
                  <td className="px-4 py-2.5 font-hud text-cyan">{p.respect}</td>
                </tr>
              ))}
              {topPlayers.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-white/35">No players yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <h2 className="mb-3 font-hud text-xs font-bold uppercase tracking-[2px] text-cyan">Recent Signups</h2>
        <div className="glass-panel overflow-hidden rounded-xl">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/8 text-left text-[11px] uppercase tracking-wide text-white/40">
                <th className="px-4 py-2.5 font-hud">Email</th>
                <th className="px-4 py-2.5 font-hud">Name</th>
                <th className="px-4 py-2.5 font-hud">Admin</th>
                <th className="px-4 py-2.5 font-hud">Joined</th>
              </tr>
            </thead>
            <tbody>
              {recentUsers.map((u) => (
                <tr key={u.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
                  <td className="px-4 py-2.5 text-white/80">{u.email}</td>
                  <td className="px-4 py-2.5 font-semibold">{u.name}</td>
                  <td className="px-4 py-2.5">
                    {u.isAdmin && <span className="rounded-full bg-purple/20 px-2 py-0.5 font-hud text-[10px] font-bold text-purple">ADMIN</span>}
                  </td>
                  <td className="px-4 py-2.5 text-white/50">{u.createdAt.toISOString().slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
