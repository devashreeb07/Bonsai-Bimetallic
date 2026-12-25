/**
 * Game state machine and shared session data for Bonsai Bimetallic.
 */
(function (global) {
  "use strict";

  const GamePhase = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
  });

  const Levels = Object.freeze([
    {
      id: 1,
      name: "Dawn Courtyard",
      difficulty: "Calm",
      description: "Gentle thermal drift in a sunlit moss courtyard.",
      unlocked: true,
    },
    {
      id: 2,
      name: "Copper Terrace",
      difficulty: "Balanced",
      description: "Shifting warm winds across terraced brass planters.",
      unlocked: true,
    },
    {
      id: 3,
      name: "Jade Conservatory",
      difficulty: "Master",
      description: "Rapid temperature swings inside the glasshouse.",
      unlocked: true,
    },
  ]);

  const STORAGE_KEY = "bonsai_bimetallic_best_score";

  function loadBestScore() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(value) {
    try {
      global.localStorage.setItem(STORAGE_KEY, String(Math.floor(value)));
    } catch {
      // Ignore storage errors (private mode, quota, etc.).
    }
  }

  class GameState {
    constructor() {
      this.phase = GamePhase.MENU;
      this.previousPhase = null;
      this.score = 0;
      this.bestScore = loadBestScore();
      this.elapsed = 0;
      this.worldTime = 0;
      this.selectedLevelId = Levels[0].id;

      // Thermal strip & latch simulation state (Phase 4)
      this.bendAngle = 0;        // -1 (left) to +1 (right)
      this.temperature = 50;     // 0 to 100
      this.latchActive = false;
      this.latchPulse = 0;       // 0..1 visual pulse timer
      this.listeners = new Set();
    }

    get selectedLevel() {
      return Levels.find((lvl) => lvl.id === this.selectedLevelId) || Levels[0];
    }

    setLevel(levelId) {
      const found = Levels.find((lvl) => lvl.id === levelId);
      if (!found || !found.unlocked) return;
      this.selectedLevelId = found.id;
      this.notify();
    }

    onChange(callback) {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    }

    notify() {
      for (const listener of this.listeners) {
        listener(this);
      }
    }

    setPhase(nextPhase) {
      if (!GamePhase[nextPhase] || this.phase === nextPhase) {
        return;
      }
      this.previousPhase = this.phase;
      this.phase = nextPhase;

      if (nextPhase === GamePhase.GAME_OVER && this.score > this.bestScore) {
        this.bestScore = this.score;
        saveBestScore(this.bestScore);
      }

      this.notify();
    }

    resetRun() {
      this.score = 0;
      this.elapsed = 0;
      this.bendAngle = 0;
      this.temperature = 50;
      this.latchActive = false;
      this.latchPulse = 0;
      this.notify();
    }

    adjustBend(delta) {
      this.bendAngle = Math.max(-1, Math.min(1, this.bendAngle + delta));
    }

    adjustTemperature(delta) {
      this.temperature = Math.max(0, Math.min(100, this.temperature + delta));
    }

    triggerLatch() {
      this.latchActive = !this.latchActive;
      this.latchPulse = 1;
      this.notify();
    }

    startNewGame(levelId) {
      if (typeof levelId === "number") {
        this.setLevel(levelId);
      }
      this.resetRun();
      this.setPhase(GamePhase.PLAYING);
    }

    togglePause() {
      if (this.phase === GamePhase.PLAYING) {
        this.setPhase(GamePhase.PAUSED);
      } else if (this.phase === GamePhase.PAUSED) {
        this.setPhase(GamePhase.PLAYING);
      }
    }

    endGame() {
      if (this.phase === GamePhase.PLAYING || this.phase === GamePhase.PAUSED) {
        this.setPhase(GamePhase.GAME_OVER);
      }
    }

    returnToMenu() {
      this.resetRun();
      this.setPhase(GamePhase.MENU);
    }
  }

  global.GamePhase = GamePhase;
  global.GameLevels = Levels;
  global.GameState = GameState;
})(window);
