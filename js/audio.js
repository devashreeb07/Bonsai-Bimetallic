/**
 * Lightweight Web Audio API sound effects and zen ambient chimes for Bonsai Bimetallic.
 * Zero external assets required; unlocks cleanly on first user interaction.
 */
(function (global) {
  "use strict";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.ambientTimer = null;
      this.pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted && this.ambientTimer) {
        global.clearInterval(this.ambientTimer);
        this.ambientTimer = null;
      } else if (!this.muted) {
        this.startAmbient();
      }
      return this.muted;
    }

    startAmbient() {
      if (this.muted || this.ambientTimer) return;
      this.ambientTimer = global.setInterval(() => {
        if (this.muted) return;
        const ctx = this.ctx;
        if (!ctx || ctx.state !== "running") return;
        const freq = this.pentatonic[Math.floor(Math.random() * this.pentatonic.length)];
        this.playTone(freq * 0.5, 1.8, "sine", 0.018);
      }, 3600);
    }

    playTone(freq, duration, type, volume, delay) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume || 0.06, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playUiClick() {
      this.playTone(520, 0.06, "triangle", 0.03);
    }

    playLatchLock() {
      this.playTone(523.25, 0.28, "triangle", 0.07, 0);
      this.playTone(659.25, 0.35, "sine", 0.07, 0.08);
      this.playTone(783.99, 0.45, "sine", 0.06, 0.16);
    }

    playError() {
      this.playTone(190, 0.14, "sawtooth", 0.04, 0);
    }

    playHit() {
      this.playTone(125, 0.18, "sawtooth", 0.06, 0);
    }

    playLevelComplete() {
      const notes = [392.0, 440.0, 523.25, 659.25, 783.99];
      notes.forEach((n, i) => {
        this.playTone(n, 0.42, "triangle", 0.065, i * 0.09);
      });
    }

    playGameOver() {
      this.playTone(329.63, 0.3, "triangle", 0.06, 0);
      this.playTone(261.63, 0.45, "triangle", 0.06, 0.18);
    }
  }

  global.AudioEngine = AudioEngine;
})(window);
