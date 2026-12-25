/**
 * Core game loop, menu navigation, input handling, and UI sync for Bonsai Bimetallic.
 */
(function (global) {
  "use strict";

  const MAX_DELTA_SECONDS = 0.05;

  class Game {
    constructor(canvas, ui) {
      this.state = new global.GameState();
      this.audio = global.AudioEngine ? new global.AudioEngine() : null;
      this.player = new global.ThermalStrip(global.LOGICAL_WIDTH / 2, global.LOGICAL_HEIGHT - 122);
      this.state.player = this.player;
      this.renderer = new global.Renderer(canvas);
      this.canvas = canvas;
      this.ui = ui;

      this.menuView = "main"; // "main" | "howto" | "levels" | "exit"
      this.rafId = null;
      this.lastTimestamp = 0;
      this.fpsFrames = 0;
      this.fpsTimer = 0;
      this.currentFps = 0;
      this.keys = new Set();
      this.isDragging = false;
      this.lastPointer = null;

      this.boundLoop = this.loop.bind(this);
      this.boundResize = this.handleResize.bind(this);
      this.boundKeyDown = this.handleKeyDown.bind(this);
      this.boundKeyUp = this.handleKeyUp.bind(this);
      this.boundPointerDown = this.handlePointerDown.bind(this);
      this.boundPointerMove = this.handlePointerMove.bind(this);
      this.boundPointerUp = this.handlePointerUp.bind(this);
      this.boundWheel = this.handleWheel.bind(this);

      this.renderLevelCards();
      this.bindEvents();
      this.state.onChange((state) => {
        if (state.phase === global.GamePhase.MENU || (state.elapsed === 0 && state.score === 0)) {
          this.player.reset();
        }
        this.syncUI();
      });
      this.syncUI();
    }

    renderLevelCards() {
      const grid = this.ui.levelGrid;
      if (!grid || !Array.isArray(global.GameLevels)) return;

      grid.innerHTML = "";
      for (const level of global.GameLevels) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        card.dataset.levelId = String(level.id);

        const tag = document.createElement("span");
        tag.className = "level-card-tag";
        tag.textContent = level.difficulty;

        const title = document.createElement("h3");
        title.textContent = level.name;

        const desc = document.createElement("p");
        desc.textContent = level.description;

        card.appendChild(tag);
        card.appendChild(title);
        card.appendChild(desc);

        card.addEventListener("click", () => {
          this.state.setLevel(level.id);
        });

        grid.appendChild(card);
      }
    }

    setMenuView(view) {
      this.menuView = view;
      this.syncUI();
    }

    bindEvents() {
      global.addEventListener("resize", this.boundResize);
      global.addEventListener("keydown", this.boundKeyDown);
      global.addEventListener("keyup", this.boundKeyUp);
      if (this.canvas) {
        this.canvas.addEventListener("pointerdown", this.boundPointerDown);
        global.addEventListener("pointermove", this.boundPointerMove);
        global.addEventListener("pointerup", this.boundPointerUp);
        this.canvas.addEventListener("wheel", this.boundWheel, { passive: false });
      }

      if (this.ui.btnMute && this.audio) {
        this.ui.btnMute.addEventListener("click", () => {
          const muted = this.audio.toggleMute();
          this.ui.btnMute.textContent = muted ? "Sound: Off" : "Sound: On";
        });
      }

      // Main menu buttons
      if (this.ui.btnStart) {
        this.ui.btnStart.addEventListener("click", () => {
          if (this.audio) {
            this.audio.ensureContext();
            this.audio.startAmbient();
            this.audio.playUiClick();
          }
          this.menuView = "main";
          this.state.startNewGame();
        });
      }
      if (this.ui.btnHowToPlay) {
        this.ui.btnHowToPlay.addEventListener("click", () => this.setMenuView("howto"));
      }
      if (this.ui.btnLevelSelect) {
        this.ui.btnLevelSelect.addEventListener("click", () => this.setMenuView("levels"));
      }
      if (this.ui.btnExit) {
        this.ui.btnExit.addEventListener("click", () => {
          if (this.ui.exitMessage) {
            this.ui.exitMessage.textContent =
              "Thank you for visiting Bonsai Bimetallic. You can close this tab or return to the garden anytime.";
          }
          this.setMenuView("exit");
        });
      }

      // How to play sub-overlay
      if (this.ui.btnHowtoBack) {
        this.ui.btnHowtoBack.addEventListener("click", () => this.setMenuView("main"));
      }
      if (this.ui.btnHowtoStart) {
        this.ui.btnHowtoStart.addEventListener("click", () => {
          this.menuView = "main";
          this.state.startNewGame();
        });
      }

      // Level selection sub-overlay
      if (this.ui.btnLevelsBack) {
        this.ui.btnLevelsBack.addEventListener("click", () => this.setMenuView("main"));
      }
      if (this.ui.btnLevelsStart) {
        this.ui.btnLevelsStart.addEventListener("click", () => {
          this.menuView = "main";
          this.state.startNewGame();
        });
      }

      // Exit confirmation sub-overlay
      if (this.ui.btnExitCancel) {
        this.ui.btnExitCancel.addEventListener("click", () => this.setMenuView("main"));
      }
      if (this.ui.btnExitConfirm) {
        this.ui.btnExitConfirm.addEventListener("click", () => {
          if (this.ui.exitMessage) {
            this.ui.exitMessage.textContent =
              "The garden is resting. Your browser prevented auto-closing the tab, so feel free to close it when ready.";
          }
          try {
            global.close();
          } catch {
            // Browsers typically block window.close() for non-script-opened tabs.
          }
        });
      }

      // Pause / Game Over / HUD controls
      if (this.ui.btnResume) {
        this.ui.btnResume.addEventListener("click", () => this.state.togglePause());
      }
      if (this.ui.btnPauseRestart) {
        this.ui.btnPauseRestart.addEventListener("click", () => this.state.startNewGame(this.state.selectedLevelId));
      }
      if (this.ui.btnMenu) {
        this.ui.btnMenu.addEventListener("click", () => {
          this.menuView = "main";
          this.state.returnToMenu();
        });
      }
      // Level Complete overlay buttons
      if (this.ui.btnNextLevel) {
        this.ui.btnNextLevel.addEventListener("click", () => {
          const nextId = this.state.selectedLevelId + 1;
          if (this.state.isLevelUnlocked(nextId)) {
            this.state.startNewGame(nextId);
          }
        });
      }
      if (this.ui.btnCompleteReplay) {
        this.ui.btnCompleteReplay.addEventListener("click", () => {
          this.state.startNewGame(this.state.selectedLevelId);
        });
      }
      if (this.ui.btnCompleteMenu) {
        this.ui.btnCompleteMenu.addEventListener("click", () => {
          this.menuView = "main";
          this.state.returnToMenu();
        });
      }

      // All Levels Completed overlay buttons
      if (this.ui.btnAllRestart) {
        this.ui.btnAllRestart.addEventListener("click", () => {
          this.state.startNewGame(1);
        });
      }
      if (this.ui.btnAllMenu) {
        this.ui.btnAllMenu.addEventListener("click", () => {
          this.menuView = "main";
          this.state.returnToMenu();
        });
      }

      if (this.ui.btnRestart) {
        this.ui.btnRestart.addEventListener("click", () => this.state.startNewGame());
      }
      if (this.ui.btnGameoverMenu) {
        this.ui.btnGameoverMenu.addEventListener("click", () => {
          this.menuView = "main";
          this.state.returnToMenu();
        });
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
      const isRepeat = event.repeat;
      this.keys.add(code);

      if (code === "ArrowLeft" || code === "ArrowRight" || code === "ArrowUp" || code === "ArrowDown") {
        if (this.state.phase === global.GamePhase.PLAYING) {
          event.preventDefault();
        }
      }

      if (code === "Space") {
        if (this.state.phase === global.GamePhase.PLAYING) {
          event.preventDefault();
          if (!isRepeat) {
            this.tryActivateLatch();
          }
          return;
        }
        if (this.state.phase === global.GamePhase.MENU && this.menuView === "main") {
          event.preventDefault();
          this.state.startNewGame();
        } else if (this.state.phase === global.GamePhase.GAME_OVER) {
          event.preventDefault();
          this.state.startNewGame();
        }
      } else if (code === "Enter") {
        if (this.state.phase === global.GamePhase.MENU && this.menuView === "main") {
          event.preventDefault();
          this.state.startNewGame();
        } else if (this.state.phase === global.GamePhase.GAME_OVER) {
          event.preventDefault();
          this.state.startNewGame();
        }
      } else if (code === "Escape") {
        if (this.state.phase === global.GamePhase.MENU && this.menuView !== "main") {
          event.preventDefault();
          this.setMenuView("main");
        } else if (this.state.phase === global.GamePhase.PLAYING || this.state.phase === global.GamePhase.PAUSED) {
          event.preventDefault();
          this.state.togglePause();
        }
      } else if (code === "KeyP") {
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

    handlePointerDown(event) {
      if (this.state.phase !== global.GamePhase.PLAYING) return;
      if (event.button === 0) {
        this.isDragging = true;
        this.lastPointer = { x: event.clientX, y: event.clientY };
        this.dragDistance = 0;
      }
    }

    handlePointerMove(event) {
      if (!this.isDragging || !this.lastPointer || this.state.phase !== global.GamePhase.PLAYING) return;
      const dx = event.clientX - this.lastPointer.x;
      const dy = event.clientY - this.lastPointer.y;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      this.dragDistance += Math.hypot(dx, dy);

      // Horizontal drag bends the thermal strip; vertical drag adjusts temperature
      this.player.adjustTargetBend(dx * 0.008);
      this.player.adjustTemperature(-dy * 0.25);
    }

    handlePointerUp() {
      if (!this.isDragging) return;
      // Short click attempts to activate a nearby circuit latch
      if (this.state.phase === global.GamePhase.PLAYING && this.dragDistance < 6) {
        this.tryActivateLatch();
      }
      this.isDragging = false;
      this.lastPointer = null;
    }

    tryActivateLatch() {
      this.player.latchPulse = 1;
      const segs = this.player.getSegments(this.state.worldTime, false);
      const tip = segs[segs.length - 1];
      const currentTemp = Math.round(this.player.temperature);

      let nearest = null;
      let nearestDist = Infinity;
      for (const latch of this.state.latches) {
        if (latch.activated) continue;
        const d = Math.hypot(tip.x - latch.x, tip.y - latch.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = latch;
        }
      }

      if (!nearest) {
        this.state.showStatus("ALL LATCHES LOCKED", 1.5);
        return;
      }

      // Enforce activation sequence on levels with requireSequence (Level 3)
      if (this.state.selectedLevel.requireSequence) {
        const expected = this.state.latches.find((l) => !l.activated);
        if (expected && nearest.id !== expected.id) {
          if (this.audio) this.audio.playError();
          this.state.showStatus(`SEQUENCE ERROR: ACTIVATE ${expected.id} (${expected.requiredTemp}°C) FIRST`, 1.8);
          return;
        }
      }

      if (currentTemp !== nearest.requiredTemp) {
        if (this.audio) this.audio.playError();
        this.state.showStatus(`NEED ${nearest.requiredTemp}°C (NOW ${currentTemp}°C)`, 1.5);
        return;
      }

      if (nearestDist > nearest.radius + 36) {
        if (this.audio) this.audio.playError();
        this.state.showStatus(`BEND CLOSER TO ${nearest.requiredTemp}°C LATCH`, 1.4);
        return;
      }

      nearest.activated = true;
      nearest.pulse = 1;
      this.state.latchActive = true;
      this.state.bonusScore += 100;
      this.state.energy = Math.min(100, this.state.energy + 18);
      if (this.audio) this.audio.playLatchLock();
      this.state.showStatus(`LATCH ${nearest.id} LOCKED +100`, 1.6);

      // Check if all level targets are now activated
      const allDone = this.state.latches.length > 0 && this.state.latches.every((l) => l.activated);
      if (allDone) {
        if (this.audio) this.audio.playLevelComplete();
        this.state.score = Math.floor(this.state.elapsed * 10) + this.state.bonusScore;
        this.state.completeCurrentLevel();
        return;
      }

      this.state.notify();
    }

    handleWheel(event) {
      if (this.state.phase !== global.GamePhase.PLAYING) return;
      event.preventDefault();
      this.player.adjustTemperature(event.deltaY < 0 ? 3 : -3);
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
        this.state.score = Math.floor(this.state.elapsed * 10) + this.state.bonusScore;

        const inputState = {
          left: this.keys.has("ArrowLeft"),
          right: this.keys.has("ArrowRight"),
          up: this.keys.has("ArrowUp"),
          down: this.keys.has("ArrowDown"),
        };
        this.player.update(dt, inputState);

        // Limited energy drain on levels that define energyDrain
        const lvl = this.state.selectedLevel;
        if (lvl.energyDrain) {
          const activeControl = inputState.left || inputState.right || inputState.up || inputState.down;
          const drain = activeControl ? lvl.energyDrain : lvl.energyDrain * 0.25;
          this.state.energy = Math.max(0, this.state.energy - drain * dt);
          if (this.state.energy <= 0) {
            this.state.showStatus("OUT OF ENERGY", 1.5);
            this.state.endGame();
            return;
          }
        }

        // Tighter time limit check on levels that define timeLimit
        if (lvl.timeLimit && this.state.elapsed >= lvl.timeLimit) {
          this.state.showStatus("TIME EXPIRED", 1.5);
          this.state.endGame();
          return;
        }

        // Update cycling color-coded barriers (RED -> AMBER -> CYAN)
        const barrierPhases = ["RED", "AMBER", "CYAN"];
        const segs = this.player.getSegments(this.state.worldTime, false);
        const tip = segs[segs.length - 1];

        for (const b of this.state.barriers) {
          const cycleLen = b.phaseDuration * 3;
          b.timer = (b.timer + dt) % cycleLen;
          const idx = Math.floor(b.timer / b.phaseDuration);
          b.phase = barrierPhases[idx];
          b.progress = (b.timer % b.phaseDuration) / b.phaseDuration;

          // Red barrier blocks movement by gently pushing the strip back & penalizing
          if (
            b.phase === "RED" &&
            tip.x >= b.x - 10 &&
            tip.x <= b.x + b.w + 10 &&
            tip.y >= b.y - 6 &&
            tip.y <= b.y + b.h + 6
          ) {
            const centerX = global.LOGICAL_WIDTH / 2;
            const pushDir = b.x + b.w / 2 < centerX ? 1 : -1;
            this.player.targetBend = Math.max(-1, Math.min(1, this.player.targetBend + pushDir * dt * 2.8));
            this.player.bendVelocity += pushDir * dt * 8;
            this.state.applyDamage(12, "RED BARRIER HIT -12 STABILITY");
          }
        }

        // Move oscillating obstacles & check collision with branch knots / hazards
        for (const o of this.state.obstacles || []) {
          if (o.rangeX) {
            o.x = o.baseX + Math.sin(this.state.worldTime * o.speed) * o.rangeX;
          }
          if (o.rangeY) {
            o.y = o.baseY + Math.sin(this.state.worldTime * o.speed) * o.rangeY;
          }

          const dist = Math.hypot(tip.x - o.x, tip.y - o.y);
          if (dist < o.radius + 11) {
            const pushDir = tip.x < o.x ? -1 : 1;
            this.player.targetBend = Math.max(-1, Math.min(1, this.player.targetBend + pushDir * dt * 3.2));
            this.player.bendVelocity += pushDir * dt * 9;

            if (o.kind === "ember") {
              this.player.adjustTemperature(28 * dt);
              this.state.applyDamage(10, "EMBER HAZARD! +HEAT");
            } else if (o.kind === "frost") {
              this.player.adjustTemperature(-28 * dt);
              this.state.applyDamage(10, "FROST HAZARD! -HEAT");
            } else {
              this.state.applyDamage(15, "BRANCH KNOT HIT -15 STABILITY");
            }
          }
        }

        // Decay hit flash & cooldown timers
        if (this.state.hitFlash > 0) {
          this.state.hitFlash = Math.max(0, this.state.hitFlash - dt * 2.8);
        }
        if (this.state.hitCooldown > 0) {
          this.state.hitCooldown = Math.max(0, this.state.hitCooldown - dt);
        }

        // Decay latch pulses and transient status message
        for (const latch of this.state.latches) {
          if (latch.pulse > 0) {
            latch.pulse = Math.max(0, latch.pulse - dt * 1.8);
          }
        }
        if (this.state.statusTimer > 0) {
          this.state.statusTimer = Math.max(0, this.state.statusTimer - dt);
        }

        // Keep shared HUD state synced with player strip
        this.state.bendAngle = this.player.bend;
        this.state.temperature = this.player.temperature;
        this.state.latchActive = this.player.latchActive;
        this.state.latchPulse = this.player.latchPulse;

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
      const lvl = this.state.selectedLevel;
      const latches = this.state.latches || [];
      const done = latches.filter((l) => l.activated).length;
      const nextLatch = latches.find((l) => !l.activated);

      if (this.ui.hudLevel) {
        this.ui.hudLevel.textContent = `L${lvl.id}: ${lvl.name}`;
      }
      if (this.ui.hudTemp) {
        const temp = Math.round(this.state.temperature);
        this.ui.hudTemp.textContent = `${temp}°C`;
        this.ui.hudTemp.style.color = temp > 75 ? "#f4b69f" : temp < 35 ? "#90d6b7" : "#f2c88b";
      }
      if (this.ui.hudTarget) {
        this.ui.hudTarget.textContent = nextLatch ? `${nextLatch.requiredTemp}°C` : "DONE";
        this.ui.hudTarget.style.color = nextLatch ? "#f2c88b" : "#90d6b7";
      }
      if (this.ui.hudTime) {
        this.ui.hudTime.textContent = lvl.timeLimit
          ? `${Math.max(0, lvl.timeLimit - this.state.elapsed).toFixed(1)}s`
          : `${this.state.elapsed.toFixed(1)}s`;
      }
      if (this.ui.hudEnergy) {
        if (lvl.energyDrain) {
          const eng = Math.round(this.state.energy ?? 100);
          this.ui.hudEnergy.textContent = `${eng}%`;
          this.ui.hudEnergy.style.color = eng < 25 ? "#f26b6b" : "#edf1ee";
        } else {
          this.ui.hudEnergy.textContent = "∞";
          this.ui.hudEnergy.style.color = "#90d6b7";
        }
      }
      if (this.ui.hudLatches) {
        this.ui.hudLatches.textContent = `${done}/${latches.length}`;
      }
      if (this.ui.hudBarrier) {
        const firstBarrier = (this.state.barriers || [])[0];
        const phase = firstBarrier ? firstBarrier.phase : "CYAN";
        this.ui.hudBarrier.textContent = phase;
        this.ui.hudBarrier.className = `hud-value barrier-pill ${phase.toLowerCase()}`;
      }
      if (this.ui.hudScore) {
        this.ui.hudScore.textContent = String(this.state.score);
      }
      if (this.ui.hudBest) {
        this.ui.hudBest.textContent = String(Math.max(this.state.bestScore, this.state.score));
      }
    }

    syncUI() {
      const phase = this.state.phase;
      const inMenu = phase === global.GamePhase.MENU;

      if (this.ui.stateBadge) {
        this.ui.stateBadge.textContent = phase.replace("_", " ");
      }

      this.toggleOverlay(this.ui.overlayMenu, inMenu && this.menuView === "main");
      this.toggleOverlay(this.ui.overlayHowto, inMenu && this.menuView === "howto");
      this.toggleOverlay(this.ui.overlayLevels, inMenu && this.menuView === "levels");
      this.toggleOverlay(this.ui.overlayExit, inMenu && this.menuView === "exit");
      this.toggleOverlay(this.ui.overlayPaused, phase === global.GamePhase.PAUSED);
      this.toggleOverlay(this.ui.overlayLevelComplete, phase === global.GamePhase.LEVEL_COMPLETE);
      this.toggleOverlay(this.ui.overlayAllComplete, phase === global.GamePhase.ALL_LEVELS_COMPLETED);
      this.toggleOverlay(this.ui.overlayGameover, phase === global.GamePhase.GAME_OVER);

      if (this.ui.allCompleteScore) {
        this.ui.allCompleteScore.textContent = String(this.state.score);
      }
      if (this.ui.allCompleteBest) {
        this.ui.allCompleteBest.textContent = String(this.state.bestScore);
      }

      if (this.ui.completeScore) {
        this.ui.completeScore.textContent = String(this.state.score);
      }
      if (this.ui.completeBest) {
        this.ui.completeBest.textContent = String(this.state.bestScore);
      }
      if (this.ui.btnNextLevel) {
        const nextId = this.state.selectedLevelId + 1;
        const hasNext = global.GameLevels.some((l) => l.id === nextId);
        this.ui.btnNextLevel.style.display = hasNext ? "" : "none";
      }
      if (this.ui.completeMessage) {
        const unlocked = this.state.lastUnlockedLevelId;
        const isFinal = this.state.selectedLevelId === global.GameLevels.length;
        if (isFinal) {
          this.ui.completeMessage.textContent =
            "Victory! All three bimetallic gardens are in complete harmony.";
        } else if (unlocked) {
          const lvl = global.GameLevels.find((l) => l.id === unlocked);
          this.ui.completeMessage.textContent = `All targets activated! Unlocked: ${lvl ? lvl.name : `Level ${unlocked}`}.`;
        } else {
          this.ui.completeMessage.textContent = "All circuit latches energized!";
        }
      }

      if (this.ui.menuSelectedLevel) {
        this.ui.menuSelectedLevel.textContent = this.state.selectedLevel.name;
      }

      if (this.ui.levelGrid) {
        const cards = this.ui.levelGrid.querySelectorAll(".level-card");
        for (const card of cards) {
          const lvlId = Number(card.dataset.levelId);
          const isUnlocked = this.state.isLevelUnlocked(lvlId);
          const isCompleted = this.state.isLevelCompleted(lvlId);
          const isSelected = lvlId === this.state.selectedLevelId;
          card.classList.toggle("selected", isSelected);
          card.classList.toggle("locked", !isUnlocked);
          card.disabled = !isUnlocked;

          const tag = card.querySelector(".level-card-tag");
          if (tag) {
            const lvl = global.GameLevels.find((l) => l.id === lvlId);
            const base = lvl ? lvl.difficulty : "";
            tag.textContent = isCompleted ? "COMPLETED" : isUnlocked ? base : "LOCKED";
          }
        }
      }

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
