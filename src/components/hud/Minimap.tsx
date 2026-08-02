"use client";

import { useGameStore } from "@/game/state/store";
import { DISTRICTS, WORLD } from "@/game/hub/Hub";

const MAP_SIZE = 136;

export default function Minimap() {
  const playerX = useGameStore((s) => s.playerX);
  const playerY = useGameStore((s) => s.playerY);
  const completed = useGameStore((s) => s.completedDistricts);
  const gameState = useGameStore((s) => s.gameState);

  if (gameState !== "HUB") return null;

  const sx = (x: number) => (x / WORLD.w) * MAP_SIZE;
  const sy = (y: number) => (y / WORLD.h) * MAP_SIZE;

  return (
    <div className="glass-panel-strong pointer-events-none absolute bottom-5 right-5 overflow-hidden rounded-xl p-1.5">
      <div className="absolute inset-x-2 top-1 z-10 text-center font-hud text-[9px] font-bold tracking-[2px] text-white/50">
        FINE CITY
      </div>
      <svg width={MAP_SIZE} height={MAP_SIZE} className="block rounded-lg">
        <defs>
          <radialGradient id="minimapGlow" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#1a2e22" />
            <stop offset="100%" stopColor="#0e1712" />
          </radialGradient>
        </defs>
        <rect width={MAP_SIZE} height={MAP_SIZE} fill="url(#minimapGlow)" rx={8} />
        <line x1={0} y1={MAP_SIZE / 2} x2={MAP_SIZE} y2={MAP_SIZE / 2} stroke="#ffffff18" strokeWidth={1} />
        <line x1={MAP_SIZE / 2} y1={0} x2={MAP_SIZE / 2} y2={MAP_SIZE} stroke="#ffffff18" strokeWidth={1} />
        {DISTRICTS.map((d) => {
          const done = completed.includes(d.id);
          return (
            <circle
              key={d.id}
              cx={sx(d.x)}
              cy={sy(d.y)}
              r={done ? 3 : 3.5}
              fill={done ? "#2ee6a6" : `#${d.color.toString(16).padStart(6, "0")}`}
              stroke={done ? "#2ee6a6" : "transparent"}
              strokeOpacity={0.4}
              strokeWidth={done ? 4 : 0}
            />
          );
        })}
        <circle cx={sx(playerX)} cy={sy(playerY)} r={4} fill="#ff4757" stroke="#fff" strokeWidth={1.5} />
        <rect x={0.5} y={0.5} width={MAP_SIZE - 1} height={MAP_SIZE - 1} rx={8} fill="none" stroke="#ffffff14" strokeWidth={1} />
      </svg>
    </div>
  );
}
