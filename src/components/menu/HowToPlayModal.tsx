"use client";

import ModalShell from "./ModalShell";

const CONTROLS = [
  { keys: "W A S D / Arrows", action: "Move" },
  { keys: "SPACE", action: "Start mission, interact, advance dialogue" },
  { keys: "ESC", action: "Pause" },
];

const PERSONALITIES = [
  { name: "Office Worker", note: "Fast commuter, holds lane" },
  { name: "Tourist", note: "Stops randomly, blocks narrow paths" },
  { name: "Student", note: "Moves in groups, unpredictable bursts" },
  { name: "Phone Zombie", note: "Slow drift, hard to predict" },
  { name: "Auntie", note: "Heavy — won't budge easily" },
  { name: "Delivery Rider", note: "High speed, cuts through crowds" },
  { name: "Influencer", note: "Sets up tripod, creates dead zones" },
  { name: "Cleaner", note: "Wide cart, blocks corridors" },
  { name: "Police", note: "Patrols when heat is high" },
];

export default function HowToPlayModal() {
  return (
    <ModalShell title="Controls" accent="cyan" wide>
      <section className="mb-6">
        <h3 className="mb-2 font-hud text-[10px] font-bold uppercase tracking-[0.2em] text-cyan">Input</h3>
        <div className="space-y-1.5">
          {CONTROLS.map((c) => (
            <div key={c.keys} className="flex items-center gap-3 border border-white/10 bg-surface-0 px-3 py-2">
              <span className="min-w-[140px] border border-white/15 bg-black px-2 py-1 font-hud text-[10px] font-bold text-white/85">
                {c.keys}
              </span>
              <span className="text-sm text-white/65">{c.action}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-6">
        <h3 className="mb-2 font-hud text-[10px] font-bold uppercase tracking-[0.2em] text-cyan">Objective</h3>
        <p className="text-sm leading-relaxed text-white/65">
          Explore the city and enter glowing district markers to start missions. Clear jobs for{" "}
          <span className="font-semibold text-gold">cash</span> and{" "}
          <span className="font-semibold text-cyan">rep</span>. Keep{" "}
          <span className="font-semibold text-red">heat</span> low — bumping people raises it; police
          respond when it climbs.
        </p>
      </section>

      <section>
        <h3 className="mb-2 font-hud text-[10px] font-bold uppercase tracking-[0.2em] text-cyan">Crowd types</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {PERSONALITIES.map((p) => (
            <div key={p.name} className="border border-white/10 bg-surface-0 px-3 py-2.5">
              <div className="font-hud text-sm font-bold text-white">{p.name}</div>
              <div className="mt-0.5 text-[11px] text-white/45">{p.note}</div>
            </div>
          ))}
        </div>
      </section>
    </ModalShell>
  );
}
