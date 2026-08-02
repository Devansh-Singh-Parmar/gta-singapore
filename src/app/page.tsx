"use client";

import { useSession } from "next-auth/react";
import GameCanvas from "@/components/GameCanvas";
import HUD from "@/components/hud/HUD";
import MainMenu from "@/components/menu/MainMenu";
import ModalHost from "@/components/menu/ModalHost";

export default function Home() {
  const { data: session } = useSession();

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-void">
      <div
        className="relative shadow-[0_0_80px_rgba(0,0,0,0.85)]"
        style={{ width: "min(100vw, 177.78vh)", height: "min(100vh, 56.25vw)" }}
      >
        <GameCanvas isAuthenticated={Boolean(session?.user)} />
        <HUD />
        <MainMenu />
        <ModalHost />
      </div>
    </div>
  );
}
