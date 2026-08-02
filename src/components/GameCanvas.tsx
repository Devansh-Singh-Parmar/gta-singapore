"use client";

import { useEffect, useRef } from "react";
import { Game, type MissionResultPayload } from "@/game/Game";
import { useGameStore } from "@/game/state/store";

interface GameCanvasProps {
  isAuthenticated: boolean;
}

export default function GameCanvas({ isAuthenticated }: GameCanvasProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  // Game.create() only runs once on mount, so its closures can't see later
  // prop updates directly — the persistence callback reads this ref instead
  // of the `isAuthenticated` param, which stays frozen at its mount-time value.
  const authRef = useRef(isAuthenticated);

  useEffect(() => {
    authRef.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    let cancelled = false;
    const root = rootRef.current;
    if (!root) return;

    Game.create(root).then((game) => {
      if (cancelled) {
        game.destroy();
        return;
      }
      gameRef.current = game;
      useGameStore.getState().setGameActions({
        quitToMenu: () => game.quitToMenu(),
        togglePause: () => game.togglePause(),
      });
      game.setPersistence({
        reportMissionResult: (payload: MissionResultPayload) => {
          if (!authRef.current) return;
          fetch("/api/stats", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kiasuPointsDelta: payload.cash,
              respectDelta: payload.respect,
              missionId: payload.missionId,
              missionPassed: payload.passed,
              timeMs: payload.timeMs,
              playtimeSecDelta: 0,
            }),
          }).catch(() => {});
          if (payload.passed) {
            fetch("/api/leaderboard", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ missionId: payload.missionId, score: payload.cash }),
            }).catch(() => {});
          }
        },
      });
    });

    return () => {
      cancelled = true;
      gameRef.current?.destroy();
      gameRef.current = null;
      useGameStore.getState().setGameActions(null);
    };
  }, []);

  return <div ref={rootRef} className="absolute inset-0" />;
}
