import { Application } from "pixi.js";
import { InputManager } from "@/game/core/InputManager";
import { Camera } from "@/game/core/Camera";
import { EffectsSystem } from "@/game/systems/EffectsSystem";
import { ScreenTransition } from "@/game/rendering/ScreenTransition";
import { Hub, DISTRICTS, WORLD, VIEW } from "@/game/hub/Hub";
import { HubRenderer } from "@/game/hub/HubRenderer";
import { createClock, updateClock, PHASE_INFO, type Clock } from "@/game/systems/WorldClock";
import { createWeather, updateWeather, type Weather } from "@/game/systems/Weather";
import { createEventSystem, updateEvents, hasActiveEvent, type EventSystemState } from "@/game/systems/WorldEvents";
import { MISSION_FACTORIES, type Mission } from "@/game/missions";
import { audio } from "@/game/audio/AudioManager";
import { useGameStore, type GameState } from "@/game/state/store";
import { clamp } from "@/game/core/types";
import { createNpc } from "@/game/ai/npcFactory";
import type { Personality } from "@/game/ai/types";

const RADIO_LINES = [
  "947FM: traffic on the PIE is bad. It is always bad. This is not news.",
  "Weather update: 100% chance of humidity, as always.",
  "Breaking: local man successfully finds a hawker seat, nation rejoices.",
  "Reminder: the fine city loves you, but it will also fine you.",
  "Uncle calls in to complain about aircon in the office. Again.",
  "PSA: please give up your seat. Yes, you. We can see you.",
  "Now playing: the sound of an SMRT announcement nobody understands.",
  "Traffic police report zero jaywalkers today. We don't believe them either.",
  "Reminder: chope responsibly. A tissue packet is a binding legal contract.",
  "This just in: durian smell detected three MRT stations away.",
];

export interface MissionResultPayload {
  missionId: string;
  passed: boolean;
  cash: number;
  respect: number;
  timeMs: number | null;
}

export interface GamePersistence {
  reportMissionResult?(payload: MissionResultPayload): void;
}

export class Game {
  private app: Application;
  private input: InputManager;
  private camera: Camera;
  private effects: EffectsSystem;
  private transition: ScreenTransition;
  private hub: Hub;
  private hubRenderer: HubRenderer;
  private clock: Clock = createClock();
  private weather: Weather = createWeather(WORLD.w, WORLD.h);
  private events: EventSystemState = createEventSystem();

  private mission: Mission | null = null;
  private pendingDistrict: string | null = null;
  private state: GameState = "TITLE";
  private paused = false;
  private pausedFromState: GameState = "HUB";

  private score = 0;
  private respect = 0;
  private chaos = 0;
  private scoreDisplay = 0;
  private respectDisplay = 0;

  private introTimer = 0;
  private resultDelay = 0;
  private radioIndex = 0;
  private radioTimer = 0;
  private breakingTimer = 0;
  private toastTimer = 0;
  private comboTimer = 0;
  private lastObjectiveHeadline: string | null = null;
  private dialogueLines: string[] = [];
  private dialogueIndex = 0;
  private t = 0;

  private persistence: GamePersistence = {};

  private constructor(app: Application, root: HTMLElement) {
    this.app = app;
    this.input = new InputManager(window);
    this.effects = new EffectsSystem(VIEW.w, VIEW.h);
    this.transition = new ScreenTransition(VIEW.w, VIEW.h);
    this.hub = new Hub();
    this.hubRenderer = new HubRenderer(VIEW.w, VIEW.h);
    this.camera = new Camera(this.hubRenderer.worldLayer, VIEW.w, VIEW.h);
    this.effects.bindCamera(this.camera);
    this.hub.refreshPhaseCrowd(this.clock.phase);

    this.app.stage.addChild(this.hubRenderer.worldLayer);
    this.app.stage.addChild(this.hubRenderer.screenLayer);
    this.app.stage.addChild(this.effects.container);
    this.app.stage.addChild(this.effects.flashOverlay);
    this.app.stage.addChild(this.transition.overlay);

    void root;
    this.pushHud();
    this.app.ticker.add(this.tick);
  }

  static async create(root: HTMLDivElement): Promise<Game> {
    const app = new Application();
    await app.init({
      width: VIEW.w,
      height: VIEW.h,
      background: "#0a0c10",
      antialias: false,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    const canvasEl = app.canvas as unknown as HTMLCanvasElement;
    root.appendChild(canvasEl);
    // Pixi's autoDensity pins canvas.style.width/height to the logical
    // (unscaled) resolution via inline style, which — being inline — beats
    // any CSS class trying to stretch it to fill the container. Override it
    // explicitly so the canvas actually fills whatever box it's placed in.
    canvasEl.style.width = "100%";
    canvasEl.style.height = "100%";
    canvasEl.style.display = "block";
    audio.init();
    const game = new Game(app, root);
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __game?: Game }).__game = game;
    }
    return game;
  }

  /** Dev-only helpers for scripted testing/perf profiling — never attached
   * in production builds (see the NODE_ENV guard in create()). */
  __debugSpawnNpcs(count: number): void {
    const personalities: Personality[] = [
      "local", "office", "tourist", "student", "phoneZombie", "auntie", "rider", "influencer", "cleaner", "police",
    ];
    for (let i = 0; i < count; i++) {
      this.hub.npcs.push(createNpc(Math.random() * WORLD.w, Math.random() * WORLD.h, {
        personality: personalities[i % personalities.length],
        bounds: this.hub.worldBounds,
        behavior: "wander",
      }));
    }
  }

  __debugNpcCount(): number {
    return this.hub.npcs.length;
  }

  /** Manually pumps one frame, bypassing Pixi's requestAnimationFrame-driven
   * ticker. Only used by scripted tests in environments where rAF is
   * throttled (e.g. a backgrounded/headless tab) — real gameplay always
   * runs through the normal ticker. */
  __debugTick(deltaMS = 16.67): void {
    this.tick({ deltaMS });
    this.app.renderer.render(this.app.stage);
  }

  __debugState() {
    return {
      state: this.state,
      paused: this.paused,
      hubPlayer: { x: this.hub.player.x, y: this.hub.player.y },
      inputKeys: this.input.axis(),
      missionTime: this.mission?.time,
      missionStatus: this.mission?.status,
      missionObjective: this.mission?.objectiveText,
    };
  }

  setPersistence(p: GamePersistence): void {
    this.persistence = p;
  }

  destroy(): void {
    this.app.ticker.remove(this.tick);
    this.input.destroy();
    this.mission?.destroy();
    this.app.destroy(true, { children: true });
  }

  // ---- HUD bridge ----

  private pushHud(): void {
    const info = PHASE_INFO[this.clock.phase];
    useGameStore.getState().setHud({
      gameState: this.state,
      score: Math.round(this.scoreDisplay),
      respect: Math.round(this.respectDisplay),
      chaos: this.chaos,
      phaseLabel: info.label,
      phaseIcon: info.icon,
      raining: this.weather.raining,
      radioText: RADIO_LINES[this.radioIndex],
      playerX: this.hub.player.x,
      playerY: this.hub.player.y,
      completedDistricts: Array.from(this.hub.completed),
    });
  }

  private announce(text: string): void {
    useGameStore.getState().setHud({ breakingNews: text });
    this.breakingTimer = 5;
    useGameStore.getState().setHud({ radioText: text });
    this.radioTimer = 6;
  }

  private showObjectiveToast(text: string): void {
    useGameStore.getState().setHud({ objectiveToast: text });
    this.toastTimer = 2.6;
    audio.play("blip");
  }

  private showCombo(text: string): void {
    useGameStore.getState().setHud({ comboText: text });
    this.comboTimer = 1.0;
  }

  // ---- state transitions ----

  private setState(s: GameState): void {
    this.state = s;
    useGameStore.getState().setGameState(s);
  }

  startMission(districtId: string): void {
    const factory = MISSION_FACTORIES[districtId];
    if (!factory) return;
    this.pendingDistrict = districtId;
    this.mission = factory(this.effects);
    this.lastObjectiveHeadline = null;
    if (districtId === "lastTrain" && hasActiveEvent(this.events, "TRAIN_DELAY")) {
      this.mission.subtitle = 'service alert: "signal fault." the doors are not the only problem tonight.';
    }
    this.transition.cut(0.22, () => {
      this.app.stage.addChild(this.mission!.container);
      this.hubRenderer.worldLayer.visible = false;
      if (this.mission!.dialogue) this.beginDialogue();
      else this.showMissionIntro();
    });
  }

  private beginDialogue(): void {
    if (!this.mission?.dialogue) return;
    this.setState("DIALOGUE");
    this.dialogueLines = this.mission.dialogue.lines;
    this.dialogueIndex = 0;
    useGameStore.getState().setHud({
      dialogue: this.mission.dialogue,
      dialogueIndex: 0,
    });
    audio.play("blip");
  }

  private advanceDialogue(): void {
    this.dialogueIndex++;
    if (this.dialogueIndex < this.dialogueLines.length) {
      useGameStore.getState().setHud({ dialogueIndex: this.dialogueIndex });
      audio.play("blip");
    } else {
      useGameStore.getState().setHud({ dialogue: null });
      this.showMissionIntro();
    }
  }

  private showMissionIntro(): void {
    this.setState("INTRO");
    this.introTimer = 1.7;
    useGameStore.getState().setHud({
      missionCardTitle: this.mission!.title,
      missionCardSub: this.mission!.subtitle,
    });
    audio.play("start");
  }

  private endMissionToResult(): void {
    if (!this.mission) return;
    this.setState("RESULT");
    const success = this.mission.status === "success";
    const raw = this.mission.reward;
    const reward = typeof raw === "object" ? raw : { cash: raw, respect: 10 };
    let cash = reward.cash;
    const respect = reward.respect;

    let speedrun = false;
    if (success) {
      const hasTimer = typeof this.mission.time === "number" && typeof this.mission.duration === "number";
      speedrun = hasTimer && this.mission.duration! > 0 && this.mission.time! / this.mission.duration! > 0.5;
      if (speedrun) { cash = Math.round(cash * 1.3); this.showCombo("SPEEDRUN BONUS! \u{1F525}"); }

      this.score += cash;
      this.respect += respect;
      this.hub.completed.add(this.pendingDistrict!);
      this.chaos = clamp(this.chaos - 0.6, 0, 5);

      useGameStore.getState().pushMoneyPopup(`+$${cash}`);
      this.effects.flash(0x78ff96, 0.18, 0.35);
      this.effects.shake(4, 0.2);
      audio.play("success");
    } else {
      this.chaos = clamp(this.chaos + 1, 0, 5);
      this.effects.flash(0xff3b3b, 0.2, 0.4);
      this.effects.shake(7, 0.3);
      audio.play("fail");
    }

    this.persistence.reportMissionResult?.({
      missionId: this.mission.id,
      passed: success,
      cash: success ? cash : 0,
      respect: success ? respect : 0,
      timeMs: typeof this.mission.time === "number" ? Math.round((this.mission.duration! - this.mission.time) * 1000) : null,
    });

    useGameStore.getState().setHud({
      resultTitle: success ? "MISSION PASSED" : "MISSION FAILED",
      resultLines: this.mission.resultLines(),
      resultReward: success ? `+$${cash}   RESPECT +${respect}` : "",
      resultSuccess: success,
    });
  }

  private backToHub(): void {
    this.transition.cut(0.22, () => {
      this.setState("HUB");
      if (this.mission) {
        this.app.stage.removeChild(this.mission.container);
        this.mission.destroy();
      }
      const d = DISTRICTS.find((x) => x.id === this.pendingDistrict);
      if (d) {
        const ang = Math.random() * Math.PI * 2;
        this.hub.player.x = clamp(d.x + Math.cos(ang) * 70, 20, WORLD.w - 20);
        this.hub.player.y = clamp(d.y + Math.sin(ang) * 70, 20, WORLD.h - 20);
      }
      this.mission = null;
      this.hubRenderer.worldLayer.visible = true;
    });
  }

  /** Bails out of a run back to the main menu — used by the pause menu's
   * "Quit to Menu" option. Drops the in-progress mission (if any) without
   * awarding anything, same as closing the tab mid-run would. */
  quitToMenu(): void {
    this.paused = false;
    this.transition.cut(0.25, () => {
      if (this.mission) {
        this.app.stage.removeChild(this.mission.container);
        this.mission.destroy();
        this.mission = null;
      }
      this.hubRenderer.worldLayer.visible = true;
      audio.stopAmbient();
      this.setState("TITLE");
    });
  }

  togglePause(): void {
    if (!(this.state === "HUB" || this.state === "MISSION" || this.state === "PAUSED")) return;
    if (!this.paused) {
      this.paused = true;
      this.pausedFromState = this.state;
      this.setState("PAUSED");
    } else {
      this.paused = false;
      this.setState(this.pausedFromState);
    }
  }

  // ---- main loop ----

  private tick = (ticker: { deltaMS: number }): void => {
    const dt = Math.min(ticker.deltaMS / 1000, 1 / 20);
    this.t += dt;
    this.effects.update(dt);
    this.transition.update(dt);

    if (this.input.justPressed("Escape") && (this.state === "HUB" || this.state === "MISSION" || this.state === "PAUSED")) {
      this.togglePause();
    }

    if (!this.paused && !this.transition.active) {
      this.updateWorldClockAndWeather(dt);

      if (this.state === "TITLE") {
        const menuOpen = useGameStore.getState().activeModal !== null;
        if (!menuOpen && this.input.justPressed(" ", "Enter")) {
          this.setState("HUB");
          audio.play("start");
          audio.startAmbient();
        }
      } else if (this.state === "HUB") {
        const axis = this.input.axis();
        this.hub.update(dt, axis, { clock: this.clock, weather: this.weather, events: this.events, chaos: this.chaos }, this.effects);
        this.chaos = clamp(this.chaos - dt * 0.05, 0, 5);
        this.camera.follow(this.hub.cameraX, this.hub.cameraY);
        this.camera.update(dt, this.hub.worldBounds);
        this.hubRenderer.update(dt, this.hub, { clock: this.clock, weather: this.weather, events: this.events });

        const near = this.hub.nearestDistrict();
        if (near && this.input.justPressed(" ")) this.startMission(near.id);
        useGameStore.getState().setHud({
          objectiveTitle: near ? near.missionTitle : "",
          objectiveText: near
            ? (this.hub.completed.has(near.id) ? "Completed — press SPACE to run it again" : "Press SPACE to start")
            : "Explore Fine City. Find the glowing markers.",
        });
      } else if (this.state === "DIALOGUE") {
        if (this.input.justPressed(" ", "Enter")) this.advanceDialogue();
      } else if (this.state === "INTRO") {
        this.introTimer -= dt;
        if (this.introTimer <= 0) this.setState("MISSION");
      } else if (this.state === "MISSION" && this.mission) {
        const axis = this.input.axis();
        this.mission.update(dt, axis);
        if (this.input.justPressed(" ") && this.mission.handleAction) this.mission.handleAction();

        const headline = this.mission.objectiveHeadline || this.mission.title;
        if (headline !== this.lastObjectiveHeadline) {
          if (this.lastObjectiveHeadline !== null) this.showObjectiveToast(headline);
          this.lastObjectiveHeadline = headline;
        }
        useGameStore.getState().setHud({ objectiveTitle: this.mission.title, objectiveText: this.mission.objectiveText });

        if (this.mission.status !== "playing") {
          this.resultDelay -= dt;
          if (this.resultDelay <= 0) this.endMissionToResult();
        } else {
          this.resultDelay = 0.6;
        }
      } else if (this.state === "RESULT") {
        if (this.input.justPressed(" ", "Enter")) this.backToHub();
      }
    }

    this.updateTimers(dt);
    this.pushHud();
    this.input.clearFrame();
  };

  private updateWorldClockAndWeather(dt: number): void {
    const newPhase = updateClock(this.clock, dt);
    if (newPhase) {
      this.hub.refreshPhaseCrowd(newPhase);
      this.announce(`${PHASE_INFO[newPhase].icon} ${PHASE_INFO[newPhase].label} begins.`);
    }
    const weatherMsg = updateWeather(this.weather, dt, WORLD.w, WORLD.h);
    if (weatherMsg) this.announce(weatherMsg);
    updateEvents(this.events, dt, this.hub, (t) => this.announce(t));
  }

  private updateTimers(dt: number): void {
    this.scoreDisplay += (this.score - this.scoreDisplay) * Math.min(1, dt * 8);
    this.respectDisplay += (this.respect - this.respectDisplay) * Math.min(1, dt * 8);

    this.radioTimer -= dt;
    if (this.radioTimer <= 0) {
      this.radioTimer = 6;
      this.radioIndex = (this.radioIndex + 1) % RADIO_LINES.length;
    }
    if (this.breakingTimer > 0) {
      this.breakingTimer -= dt;
      if (this.breakingTimer <= 0) useGameStore.getState().setHud({ breakingNews: null });
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) useGameStore.getState().setHud({ objectiveToast: null });
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) useGameStore.getState().setHud({ comboText: null });
    }
  }
}
