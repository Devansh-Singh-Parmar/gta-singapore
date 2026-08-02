"use client";

import { useEffect, type ReactNode } from "react";
import { useGameStore } from "@/game/state/store";

interface ModalShellProps {
  title: string;
  icon?: string;
  accent?: "gold" | "cyan" | "purple" | "green";
  children: ReactNode;
  wide?: boolean;
}

const ACCENT_BORDER: Record<NonNullable<ModalShellProps["accent"]>, string> = {
  gold: "border-gold/50",
  cyan: "border-cyan/50",
  purple: "border-purple/50",
  green: "border-green/50",
};

export default function ModalShell({
  title,
  icon,
  accent = "gold",
  children,
  wide,
}: ModalShellProps) {
  const closeModal = useGameStore((s) => s.closeModal);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeModal]);

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-6"
      style={{ animation: "overlayIn 0.15s ease-out" }}
      onClick={closeModal}
    >
      <div
        className={`hud-panel-strong relative flex max-h-[86%] w-full ${wide ? "max-w-3xl" : "max-w-lg"} flex-col ${ACCENT_BORDER[accent]}`}
        style={{ animation: "modalIn 0.2s ease-out" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-white/10 px-6 py-4">
          <h2 className="flex items-center gap-2 font-hud text-lg font-bold tracking-wide text-white">
            {icon && <span aria-hidden="true">{icon}</span>}
            <span>{title}</span>
          </h2>
          <button
            onClick={closeModal}
            className="flex h-7 w-7 items-center justify-center border border-white/20 bg-white/5 font-hud text-xs text-white/60 transition hover:border-white/40 hover:text-white"
            aria-label="Close"
          >
            X
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
