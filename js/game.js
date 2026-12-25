/**
 * Core game loop, input handling, and UI synchronization for Bonsai Bimetallic.
 */
(function (global) {
  "use strict";

  const MAX_DELTA_SECONDS = 0.05;

  class Game {
    constructor(canvas, ui) {
      this.state = new global.GameState();
      this.renderer = new global.Renderer(canvas);
      this.ui = ui;

      this.rafId = null;
      this.lastTimestamp = 0;
      this.fpsFrames = 0;
      this.fpsTimer = 0;
      this.currentFps = 0;
      this.keys = new Set();

      this.boundLoop = this.loop.bind(this);
      this.boundResize = this.handleResize.bind(this);
      this.boundKeyDown = this.handleKeyDown.bind(this);
      this.boundKeyUp = this.handleKeyUp.bind(this);

      this.bindEvents();
      this.state.onChange(() => this.syncUI());
      this.syncUI();
    }

    bindEvents() {
      global.addEventListener("resize", this.boundResize);
      global.addEventListener("keydown", this.boundKeyDown);
      global.addEventListener("keyup", this.boundKeyUp);

      if (this.ui.btnStart) {
        this.ui.btnStart.addEventListener("click", () => this.state.startNewGame());
      }
      if (this.ui.btnResume) {
        this.ui.btnResume.addEventListener("click", () => this.state.togglePause());
      }
      if (this.ui.btnMenu) {
        this.ui.btnMenu.addEventListener("click", () => this.state.returnToMenu());
      }
      if (this.ui.btnRestart) {
        this.ui.btnRestart.addEventListener("click", () => this.state.startNewGame());
      }
      if (this.ui.btnGameoverMenu) {
        this.ui.btnGameoverMenu.addEventListener("click", () => this.state.returnToMenu());
      }
      if (this.ui.btnHudPause) {
        this.ui.btnHudPause.addEventListener("click", () => this.state.togglePause());
      }
      if (this.ui.btnHudEnd) {
        this.ui.btnHudEnd.addEventListener("click", () => this.state.endGame());
      }
    }

    handleResize() {
      this.renderer.resize();
    }

    handleKeyDown(event) {
      const code = event.code;
      this.keys.add(code);

      if (code === "Space" || code === "Enter") {
        if (this.state.phase === global.GamePhase.MENU || this.state.phase === global.GamePhase.GAME_OVER) {
          event.preventDefault();
          this.state.startNewGame();
        }
      } else if (code === "KeyP" || code === "Escape") {
        if (this.state.phase === global.GamePhase.PLAYING || this.state.phase === global.GamePhase.PAUSED) {
          event.preventDefault();
          this.state.togglePause();
        }
      } else if (code === "KeyR") {
        if (this.state.phase !== global.GamePhase.MENU) {
          event.preventDefault();
          this.state.startNewGame();
        }
      }
    }

    handleKeyUp(event) {
      this.keys.delete(event.code);
    }

    start() {
      if (this.rafId !== null) return;
      this.lastTimestamp = performance.now();
      this.rafId = global.requestAnimationFrame(this.boundLoop);
    }

    stop() {
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    loop(timestamp) {
      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SECONDS);

      this.update(dt);
      this.renderer.render(this.state);
      this.updateFps(rawDt);

      this.rafId = global.requestAnimationFrame(this.boundLoop);
    }

    update(dt) {
      if (this.state.phase !== global.GamePhase.PAUSED) {
        this.state.worldTime += dt;
        const speed = this.state.phase === global.GamePhase.PLAYING ? 1.35 : 0.7;
        this.renderer.updateAmbient(dt, speed);
      }

      if (this.state.phase === global.GamePhase.PLAYING) {
        this.state.elapsed += dt;
        // Phase 1 placeholder metric to verify HUD/state updates during active play.
        this.state.score = Math.floor(this.state.elapsed * 10);
        this.updateLiveHud();
      }
    }

    updateFps(rawDt) {
      if (rawDt <= 0) return;
      this.fpsFrames += 1;
      this.fpsTimer += rawDt;

      if (this.fpsTimer >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
        this.fpsFrames = 0;
        this.fpsTimer = 0;
        if (this.ui.fpsCounter) {
          this.ui.fpsCounter.textContent = `${this.currentFps} FPS`;
        }
      }
    }

    updateLiveHud() {
      if (this.ui.hudScore) {
        this.ui.hudScore.textContent = String(this.state.score);
      }
      if (this.ui.hudTime) {
        this.ui.hudTime.textContent = `${this.state.elapsed.toFixed(1)}s`;
      }
      if (this.ui.hudBest) {
        this.ui.hudBest.textContent = String(Math.max(this.state.bestScore, this.state.score));
      }
    }

    syncUI() {
      const phase = this.state.phase;

      if (this.ui.stateBadge) {
        this.ui.stateBadge.textContent = phase.replace("_", " ");
      }

      this.toggleOverlay(this.ui.overlayMenu, phase === global.GamePhase.MENU);
      this.toggleOverlay(this.ui.overlayPaused, phase === global.GamePhase.PAUSED);
      this.toggleOverlay(this.ui.overlayGameover, phase === global.GamePhase.GAME_OVER);

      const inRun = phase === global.GamePhase.PLAYING || phase === global.GamePhase.PAUSED;
      if (this.ui.btnHudPause) {
        this.ui.btnHudPause.disabled = !inRun;
        this.ui.btnHudPause.textContent = phase === global.GamePhase.PAUSED ? "Resume" : "Pause";
      }
      if (this.ui.btnHudEnd) {
        this.ui.btnHudEnd.disabled = !inRun;
      }

      if (this.ui.finalScore) {
        this.ui.finalScore.textContent = String(this.state.score);
      }
      if (this.ui.bestScore) {
        this.ui.bestScore.textContent = String(this.state.bestScore);
      }

      this.updateLiveHud();
    }

    toggleOverlay(element, isActive) {
      if (!element) return;
      element.classList.toggle("active", isActive);
    }
  }

  global.Game = Game;
})(window);
