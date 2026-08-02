"use client";

import { useGameStore } from "@/game/state/store";
import AuthModal from "./AuthModal";
import LeaderboardModal from "./LeaderboardModal";
import AchievementsModal from "./AchievementsModal";
import HowToPlayModal from "./HowToPlayModal";
import SettingsModal from "./SettingsModal";

export default function ModalHost() {
  const activeModal = useGameStore((s) => s.activeModal);

  switch (activeModal) {
    case "auth": return <AuthModal />;
    case "leaderboard": return <LeaderboardModal />;
    case "achievements": return <AchievementsModal />;
    case "howtoplay": return <HowToPlayModal />;
    case "settings": return <SettingsModal />;
    default: return null;
  }
}
