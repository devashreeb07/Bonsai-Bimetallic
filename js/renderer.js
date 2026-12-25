/**
 * 2D HTML5 Canvas rendering system for Bonsai Bimetallic.
 * Uses a logical 960x540 coordinate space scaled cleanly with devicePixelRatio.
 */
(function (global) {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = LOGICAL_WIDTH;
      this.height = LOGICAL_HEIGHT;
      this.dpr = 1;

      this.particles = this.createAmbientParticles(32);
      this.resize();
    }

    createAmbientParticles(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * LOGICAL_WIDTH,
          y: Math.random() * LOGICAL_HEIGHT,
          radius: 1 + Math.random() * 2.2,
          speedY: 8 + Math.random() * 14,
          driftX: (Math.random() - 0.5) * 10,
          alpha: 0.14 + Math.random() * 0.28,
          isBrass: i % 2 === 0,
        });
      }
      return list;
    }

    resize() {
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(LOGICAL_WIDTH * this.dpr);
      this.canvas.height = Math.round(LOGICAL_HEIGHT * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    updateAmbient(dt, speedMultiplier) {
      const factor = speedMultiplier || 1;
      for (const p of this.particles) {
        p.y -= p.speedY * dt * factor;
        p.x += p.driftX * dt * factor;

        if (p.y < -10) {
          p.y = LOGICAL_HEIGHT + 10;
          p.x = Math.random() * LOGICAL_WIDTH;
        }
        if (p.x < -10) p.x = LOGICAL_WIDTH + 10;
        if (p.x > LOGICAL_WIDTH + 10) p.x = -10;
      }
    }

    render(state) {
      const ctx = this.ctx;
      ctx.save();

      this.drawBackground(ctx, state.worldTime);
      this.drawGrid(ctx);
      this.drawAmbientParticles(ctx);
      this.drawGroundPlinth(ctx);
      this.drawBonsaiPlaceholder(ctx, state.worldTime, state.phase);

      if (state.phase === global.GamePhase.PLAYING) {
        this.drawActiveCanvasHud(ctx, state);
      }

      ctx.restore();
    }

    drawBackground(ctx, worldTime) {
      const gradient = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.42,
        40,
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        LOGICAL_WIDTH * 0.72
      );
      gradient.addColorStop(0, "#213034");
      gradient.addColorStop(0.55, "#151e21");
      gradient.addColorStop(1, "#0d1315");

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Soft breathing brass/jade halo behind the bonsai center
      const pulse = 0.5 + 0.5 * Math.sin(worldTime * 0.9);
      const halo = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.48,
        10,
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.48,
        210 + pulse * 18
      );
      halo.addColorStop(0, `rgba(212, 163, 115, ${0.12 + pulse * 0.04})`);
      halo.addColorStop(0.55, "rgba(110, 178, 149, 0.06)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    drawGrid(ctx) {
      const step = 48;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.032)";
      ctx.lineWidth = 1;

      ctx.beginPath();
      for (let x = step; x < LOGICAL_WIDTH; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_HEIGHT);
      }
      for (let y = step; y < LOGICAL_HEIGHT; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_WIDTH, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawAmbientParticles(ctx) {
      ctx.save();
      for (const p of this.particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.isBrass
          ? `rgba(212, 163, 115, ${p.alpha})`
          : `rgba(110, 178, 149, ${p.alpha})`;
        ctx.fill();
      }
      ctx.restore();
    }

    drawGroundPlinth(ctx) {
      const y = LOGICAL_HEIGHT - 84;
      ctx.save();

      // Horizon line
      ctx.strokeStyle = "rgba(212, 163, 115, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(80, y);
      ctx.lineTo(LOGICAL_WIDTH - 80, y);
      ctx.stroke();

      // Bonsai tray / pot silhouette
      ctx.fillStyle = "#1d2629";
      ctx.strokeStyle = "rgba(212, 163, 115, 0.45)";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(LOGICAL_WIDTH / 2 - 92, y - 34);
      ctx.lineTo(LOGICAL_WIDTH / 2 + 92, y - 34);
      ctx.lineTo(LOGICAL_WIDTH / 2 + 74, y);
      ctx.lineTo(LOGICAL_WIDTH / 2 - 74, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rim highlight
      ctx.fillStyle = "#d4a373";
      ctx.fillRect(LOGICAL_WIDTH / 2 - 96, y - 38, 192, 5);

      ctx.restore();
    }

    drawBonsaiPlaceholder(ctx, worldTime, phase) {
      const cx = LOGICAL_WIDTH / 2;
      const baseY = LOGICAL_HEIGHT - 122;
      const sway = phase === global.GamePhase.PAUSED
        ? 0
        : Math.sin(worldTime * 1.4) * 5;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Brass trunk layer
      ctx.strokeStyle = "#d4a373";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx - 4, baseY);
      ctx.bezierCurveTo(cx - 28, baseY - 70, cx + 26 + sway * 0.4, baseY - 120, cx + sway, baseY - 190);
      ctx.stroke();

      // Jade/copper paired bimetallic trunk layer
      ctx.strokeStyle = "#6eb295";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 5, baseY);
      ctx.bezierCurveTo(cx - 18, baseY - 68, cx + 34 + sway * 0.45, baseY - 118, cx + 6 + sway, baseY - 186);
      ctx.stroke();

      // Twin branches
      ctx.strokeStyle = "#c97b5d";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 2 + sway * 0.3, baseY - 108);
      ctx.quadraticCurveTo(cx - 72, baseY - 135, cx - 104 + sway * 0.7, baseY - 154);
      ctx.stroke();

      ctx.strokeStyle = "#6eb295";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 8 + sway * 0.35, baseY - 132);
      ctx.quadraticCurveTo(cx + 76, baseY - 150, cx + 108 + sway * 0.8, baseY - 170);
      ctx.stroke();

      // Canopy discs (clean geometric bonsai pads)
      const pads = [
        { x: cx - 108 + sway * 0.7, y: baseY - 160, rx: 44, ry: 16, fill: "rgba(212, 163, 115, 0.22)", stroke: "#d4a373" },
        { x: cx + 112 + sway * 0.8, y: baseY - 176, rx: 48, ry: 17, fill: "rgba(110, 178, 149, 0.22)", stroke: "#6eb295" },
        { x: cx + 2 + sway, y: baseY - 208, rx: 64, ry: 22, fill: "rgba(138, 211, 178, 0.18)", stroke: "#8ad3b2" },
      ];

      for (const pad of pads) {
        ctx.beginPath();
        ctx.ellipse(pad.x, pad.y, pad.rx, pad.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = pad.fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = pad.stroke;
        ctx.stroke();
      }

      ctx.restore();
    }

    drawActiveCanvasHud(ctx, state) {
      ctx.save();
      ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "rgba(237, 241, 238, 0.65)";
      ctx.textAlign = "left";
      ctx.fillText("PHASE 1 LOOP ACTIVE  ·  PRESS P OR ESC TO PAUSE", 24, 30);

      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(212, 163, 115, 0.85)";
      ctx.fillText(`ELAPSED ${state.elapsed.toFixed(1)}s`, LOGICAL_WIDTH - 24, 30);
      ctx.restore();
    }
  }

  global.Renderer = Renderer;
  global.LOGICAL_WIDTH = LOGICAL_WIDTH;
  global.LOGICAL_HEIGHT = LOGICAL_HEIGHT;
})(window);
