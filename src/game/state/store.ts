import { create } from "zustand";

export type GameState = "TITLE" | "HUB" | "DIALOGUE" | "INTRO" | "MISSION" | "RESULT" | "PAUSED";

export type ModalKind = "auth" | "leaderboard" | "achievements" | "howtoplay" | "settings" | null;

export interface DialogueData {
  name: string;
  portrait: string;
  lines: string[];
}

interface HudSlice {
  gameState: GameState;
  score: number;
  respect: number;
  chaos: number;
  phaseLabel: string;
  phaseIcon: string;
  raining: boolean;

  objectiveTitle: string;
  objectiveText: string;
  radioText: string;

  breakingNews: string | null;
  objectiveToast: string | null;
  comboText: string | null;

  missionCardTitle: string;
  missionCardSub: string;

  dialogue: DialogueData | null;
  dialogueIndex: number;

  resultTitle: string;
  resultLines: string[];
  resultReward: string;
  resultSuccess: boolean;

  moneyPopups: { id: number; text: string }[];

  /** Which full-screen menu overlay (if any) is on top of the TITLE screen.
   * Game.ts checks this before letting SPACE start a run, so a modal never
   * gets dismissed by accidentally launching into the hub underneath it. */
  activeModal: ModalKind;

  playerX: number;
  playerY: number;
  completedDistricts: string[];

  /** A thin remote control into the live Game instance, wired up once by
   * GameCanvas. Lets HUD buttons (pause menu's "quit to menu", etc.) act on
   * the game without every component needing a direct Game reference. */
  gameActions: { quitToMenu: () => void; togglePause: () => void } | null;
}

interface HudActions {
  setGameState: (s: GameState) => void;
  setHud: (partial: Partial<HudSlice>) => void;
  pushMoneyPopup: (text: string) => void;
  removeMoneyPopup: (id: number) => void;
  openModal: (modal: ModalKind) => void;
  closeModal: () => void;
  setGameActions: (actions: HudSlice["gameActions"]) => void;
}

let popupId = 0;

export const useGameStore = create<HudSlice & HudActions>((set) => ({
  gameState: "TITLE",
  score: 0,
  respect: 0,
  chaos: 0,
  phaseLabel: "",
  phaseIcon: "",
  raining: false,

  objectiveTitle: "",
  objectiveText: "",
  radioText: "",

  breakingNews: null,
  objectiveToast: null,
  comboText: null,

  missionCardTitle: "",
  missionCardSub: "",

  dialogue: null,
  dialogueIndex: 0,

  resultTitle: "",
  resultLines: [],
  resultReward: "",
  resultSuccess: true,

  moneyPopups: [],

  activeModal: null,

  playerX: 0,
  playerY: 0,
  completedDistricts: [],

  gameActions: null,

  setGameState: (gameState) => set({ gameState }),
  setHud: (partial) => set(partial),
  pushMoneyPopup: (text) => set((s) => ({ moneyPopups: [...s.moneyPopups, { id: popupId++, text }] })),
  removeMoneyPopup: (id) => set((s) => ({ moneyPopups: s.moneyPopups.filter((p) => p.id !== id) })),
  openModal: (activeModal) => set({ activeModal }),
  closeModal: () => set({ activeModal: null }),
  setGameActions: (gameActions) => set({ gameActions }),
}));
