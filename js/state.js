/**
 * Game state machine and shared session data for Bonsai Bimetallic.
 */
(function (global) {
  "use strict";

  const GamePhase = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    ALL_LEVELS_COMPLETED: "ALL_LEVELS_COMPLETED",
    GAME_OVER: "GAME_OVER",
  });

  const Levels = Object.freeze([
    {
      id: 1,
      name: "Dawn Courtyard",
      difficulty: "Guided Starter",
      description: "A peaceful terrace to learn bending, heat, and circuit latches.",
      unlocked: true,
      latches: [
        { id: "L1", x: 392, y: 246, radius: 26, requiredTemp: 40 },
        { id: "L2", x: 566, y: 246, radius: 26, requiredTemp: 65 },
      ],
      barriers: [
        { id: "B1", x: 516, y: 224, w: 14, h: 102, cycleOffset: 6.0, phaseDuration: 4.5 },
      ],
      obstacles: [
        { id: "K1", kind: "knot", x: 438, y: 276, radius: 13 },
      ],
    },
    {
      id: 2,
      name: "Copper Terrace",
      difficulty: "Split-Lane Challenge",
      description: "Two narrow pathways, twin latches, limited energy, and tighter timing.",
      unlocked: false,
      timeLimit: 60,
      energyDrain: 4.5,
      latches: [
        { id: "L1", x: 344, y: 248, radius: 24, requiredTemp: 32 },
        { id: "L2", x: 616, y: 248, radius: 24, requiredTemp: 72 },
      ],
      barriers: [
        { id: "B1", x: 392, y: 206, w: 12, h: 126, cycleOffset: 0, phaseDuration: 1.9 },
        { id: "B2", x: 556, y: 206, w: 12, h: 126, cycleOffset: 1.05, phaseDuration: 1.9 },
      ],
      obstacles: [
        { id: "K1", kind: "knot", x: 432, y: 292, radius: 13 },
        { id: "K2", kind: "knot", x: 528, y: 292, radius: 13 },
        { id: "K3", kind: "knot", x: 480, y: 196, radius: 13 },
        { id: "E1", kind: "ember", x: 584, y: 296, radius: 11 },
      ],
    },
    {
      id: 3,
      name: "Jade Conservatory",
      difficulty: "Triple-Target Challenge",
      description: "Activate all three latches in strict order (L1 → L2 → L3) before time runs out.",
      unlocked: false,
      timeLimit: 48,
      energyDrain: 5.8,
      requireSequence: true,
      latches: [
        { id: "L1", order: 1, x: 334, y: 256, radius: 22, requiredTemp: 30 },
        { id: "L2", order: 2, x: 480, y: 214, radius: 22, requiredTemp: 52 },
        { id: "L3", order: 3, x: 626, y: 256, radius: 22, requiredTemp: 75 },
      ],
      barriers: [
        { id: "B1", x: 382, y: 200, w: 11, h: 132, cycleOffset: 0, phaseDuration: 1.45 },
        { id: "B2", x: 567, y: 200, w: 11, h: 132, cycleOffset: 0.78, phaseDuration: 1.45 },
      ],
      obstacles: [
        { id: "K1", kind: "knot", x: 422, y: 202, baseX: 422, baseY: 202, rangeY: 36, speed: 1.5, radius: 13 },
        { id: "K2", kind: "knot", x: 538, y: 202, baseX: 538, baseY: 202, rangeY: 36, speed: -1.5, radius: 13 },
        { id: "K3", kind: "knot", x: 480, y: 296, baseX: 480, baseY: 296, rangeX: 48, speed: 1.8, radius: 13 },
        { id: "E1", kind: "ember", x: 432, y: 296, radius: 11 },
        { id: "F1", kind: "frost", x: 528, y: 296, radius: 11 },
      ],
    },
  ]);

  const STORAGE_KEY = "bonsai_bimetallic_best_score";
  const UNLOCK_KEY = "bonsai_bimetallic_unlocked_levels";
  const COMPLETED_KEY = "bonsai_bimetallic_completed_levels";

  function loadIdList(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback.slice();
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(new Set([...fallback, ...parsed.filter((n) => Number.isInteger(n))]));
      }
      return fallback.slice();
    } catch {
      return fallback.slice();
    }
  }

  function saveIdList(key, ids) {
    try {
      global.localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      // Ignore storage errors.
    }
  }

  function loadUnlockedLevels() {
    return loadIdList(UNLOCK_KEY, [1]);
  }

  function saveUnlockedLevels(ids) {
    saveIdList(UNLOCK_KEY, ids);
  }

  function loadCompletedLevels() {
    return loadIdList(COMPLETED_KEY, []);
  }

  function saveCompletedLevels(ids) {
    saveIdList(COMPLETED_KEY, ids);
  }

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
      this.unlockedLevelIds = loadUnlockedLevels();
      this.completedLevelIds = loadCompletedLevels();
      this.lastUnlockedLevelId = null;

      // Thermal strip & latch simulation state (Phase 4 & 8)
      this.bendAngle = 0;        // -1 (left) to +1 (right)
      this.temperature = 50;     // 0 to 100
      this.latchActive = false;
      this.latchPulse = 0;       // 0..1 visual pulse timer
      this.latches = this.createLatchesForLevel(this.selectedLevelId);
      this.barriers = this.createBarriersForLevel(this.selectedLevelId);
      this.obstacles = this.createObstaclesForLevel(this.selectedLevelId);
      this.stability = 100;
      this.energy = 100;
      this.hitFlash = 0;
      this.hitCooldown = 0;
      this.bonusScore = 0;
      this.statusMessage = "";
      this.statusTimer = 0;
      this.listeners = new Set();
    }

    createLatchesForLevel(levelId) {
      const level = Levels.find((lvl) => lvl.id === levelId) || Levels[0];
      return (level.latches || []).map((l) => ({
        ...l,
        activated: false,
        pulse: 0,
      }));
    }

    createBarriersForLevel(levelId) {
      const level = Levels.find((lvl) => lvl.id === levelId) || Levels[0];
      const phases = ["RED", "AMBER", "CYAN"];
      return (level.barriers || []).map((b) => ({
        ...b,
        timer: b.cycleOffset || 0,
        phase: phases[0],
        progress: 0,
      }));
    }

    createObstaclesForLevel(levelId) {
      const level = Levels.find((lvl) => lvl.id === levelId) || Levels[0];
      return (level.obstacles || []).map((o) => ({ ...o }));
    }

    applyDamage(amount, message) {
      if (this.hitCooldown > 0) return;
      this.stability = Math.max(0, this.stability - amount);
      this.hitFlash = 1;
      this.hitCooldown = 0.65;
      this.bonusScore = Math.max(0, this.bonusScore - 25);
      if (message) {
        this.showStatus(message, 1.1);
      }
      if (this.stability <= 0) {
        this.endGame();
      }
    }

    get selectedLevel() {
      return Levels.find((lvl) => lvl.id === this.selectedLevelId) || Levels[0];
    }

    isLevelUnlocked(levelId) {
      return this.unlockedLevelIds.includes(levelId);
    }

    isLevelCompleted(levelId) {
      return this.completedLevelIds.includes(levelId);
    }

    unlockLevel(levelId) {
      const exists = Levels.some((lvl) => lvl.id === levelId);
      if (!exists || this.unlockedLevelIds.includes(levelId)) return false;
      this.unlockedLevelIds.push(levelId);
      saveUnlockedLevels(this.unlockedLevelIds);
      this.lastUnlockedLevelId = levelId;
      return true;
    }

    completeCurrentLevel() {
      const currentId = this.selectedLevelId;
      if (!this.completedLevelIds.includes(currentId)) {
        this.completedLevelIds.push(currentId);
        saveCompletedLevels(this.completedLevelIds);
      }

      const nextId = currentId + 1;
      const hasNext = Levels.some((lvl) => lvl.id === nextId);
      this.lastUnlockedLevelId = null;
      if (hasNext) {
        this.unlockLevel(nextId);
      }
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        saveBestScore(this.bestScore);
      }
      this.setPhase(hasNext ? GamePhase.LEVEL_COMPLETE : GamePhase.ALL_LEVELS_COMPLETED);
    }

    setLevel(levelId) {
      const found = Levels.find((lvl) => lvl.id === levelId);
      if (!found || !this.isLevelUnlocked(found.id)) return;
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
      this.bonusScore = 0;
      this.elapsed = 0;
      this.bendAngle = 0;
      this.temperature = 50;
      this.latchActive = false;
      this.latchPulse = 0;
      this.latches = this.createLatchesForLevel(this.selectedLevelId);
      this.barriers = this.createBarriersForLevel(this.selectedLevelId);
      this.obstacles = this.createObstaclesForLevel(this.selectedLevelId);
      this.stability = 100;
      this.energy = 100;
      this.hitFlash = 0;
      this.hitCooldown = 0;
      this.statusMessage = "";
      this.statusTimer = 0;
      this.notify();
    }

    showStatus(message, duration) {
      this.statusMessage = message;
      this.statusTimer = duration || 1.6;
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
      const targetId = typeof levelId === "number" ? levelId : this.selectedLevelId;
      if (!this.isLevelUnlocked(targetId)) {
        return false;
      }
      this.selectedLevelId = targetId;
      this.resetRun();
      this.setPhase(GamePhase.PLAYING);
      return true;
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
