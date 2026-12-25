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
      this.drawBonsaiPlaceholder(ctx, state);

      if (state.phase === global.GamePhase.PLAYING) {
        this.drawActiveCanvasHud(ctx, state);
        this.drawControlGuide(ctx);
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

    drawBonsaiPlaceholder(ctx, state) {
      const worldTime = state.worldTime;
      const phase = state.phase;
      const cx = LOGICAL_WIDTH / 2;
      const baseY = LOGICAL_HEIGHT - 122;
      const idleSway = phase === global.GamePhase.PAUSED
        ? 0
        : Math.sin(worldTime * 1.4) * 5;
      const bendOffset = (state.bendAngle || 0) * 115;
      const tempFactor = ((state.temperature ?? 50) - 50) / 50; // -1..+1
      const tipX = cx + idleSway + bendOffset + tempFactor * 18;
      const tipY = baseY - 190 + Math.abs(state.bendAngle || 0) * 28;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Heat glow aura behind the strip
      const tempColor = state.temperature > 75
        ? "rgba(201, 123, 93, 0.28)"
        : state.temperature < 35
          ? "rgba(110, 178, 149, 0.24)"
          : "rgba(212, 163, 115, 0.16)";
      const aura = ctx.createRadialGradient(tipX, tipY + 40, 12, tipX, tipY + 40, 140);
      aura.addColorStop(0, tempColor);
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(tipX, tipY + 40, 140, 0, Math.PI * 2);
      ctx.fill();

      // Brass trunk layer (shifts warm with higher temp)
      ctx.strokeStyle = state.temperature > 75 ? "#e07a5f" : "#d4a373";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx - 4, baseY);
      ctx.bezierCurveTo(
        cx - 24 + bendOffset * 0.25,
        baseY - 70,
        cx + 18 + bendOffset * 0.6 + idleSway * 0.4,
        baseY - 125,
        tipX,
        tipY
      );
      ctx.stroke();

      // Jade paired bimetallic trunk layer
      ctx.strokeStyle = state.temperature < 35 ? "#90d6b7" : "#6eb295";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 5, baseY);
      ctx.bezierCurveTo(
        cx - 14 + bendOffset * 0.25,
        baseY - 68,
        cx + 26 + bendOffset * 0.6 + idleSway * 0.45,
        baseY - 122,
        tipX + 6,
        tipY + 4
      );
      ctx.stroke();

      // Circuit latch node at the bonsai crown
      const latchRadius = 11 + (state.latchPulse || 0) * 14;
      if (state.latchPulse > 0) {
        ctx.beginPath();
        ctx.arc(tipX + 2, tipY - 14, latchRadius + 8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(242, 200, 139, ${state.latchPulse * 0.85})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(tipX + 2, tipY - 14, 10, 0, Math.PI * 2);
      ctx.fillStyle = state.latchActive ? "#f2c88b" : "#22302d";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = state.latchActive ? "#fff1d6" : "#d4a373";
      ctx.stroke();

      // Twin branches
      const midX = cx + bendOffset * 0.35 + idleSway * 0.3;
      ctx.strokeStyle = "#c97b5d";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(midX - 2, baseY - 108);
      ctx.quadraticCurveTo(midX - 72, baseY - 135, midX - 104 + idleSway * 0.7, baseY - 154);
      ctx.stroke();

      ctx.strokeStyle = "#6eb295";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(midX + 8, baseY - 132);
      ctx.quadraticCurveTo(midX + 76, baseY - 150, midX + 108 + idleSway * 0.8, baseY - 170);
      ctx.stroke();

      // Canopy discs (clean geometric bonsai pads)
      const pads = [
        { x: midX - 108 + idleSway * 0.7, y: baseY - 160, rx: 44, ry: 16, fill: "rgba(212, 163, 115, 0.22)", stroke: "#d4a373" },
        { x: midX + 112 + idleSway * 0.8, y: baseY - 176, rx: 48, ry: 17, fill: "rgba(110, 178, 149, 0.22)", stroke: "#6eb295" },
        { x: tipX + 2, y: tipY - 22, rx: 64, ry: 22, fill: state.latchActive ? "rgba(242, 200, 139, 0.22)" : "rgba(138, 211, 178, 0.18)", stroke: state.latchActive ? "#f2c88b" : "#8ad3b2" },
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

      // Temperature bar (top-left)
      const temp = Math.round(state.temperature);
      const barX = 24;
      const barY = 22;
      const barW = 160;
      const barH = 10;

      ctx.fillStyle = "rgba(237, 241, 238, 0.8)";
      ctx.textAlign = "left";
      ctx.fillText(`TEMP ${temp}%`, barX, barY - 4);

      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(barX, barY, barW, barH);

      ctx.fillStyle = temp > 75 ? "#c97b5d" : temp < 35 ? "#6eb295" : "#d4a373";
      ctx.fillRect(barX, barY, (barW * temp) / 100, barH);

      // Threshold ticks
      ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      ctx.fillRect(barX + barW * 0.35, barY - 2, 1.5, barH + 4);
      ctx.fillRect(barX + barW * 0.75, barY - 2, 1.5, barH + 4);

      // Latch status indicator
      ctx.fillStyle = state.latchActive ? "#f2c88b" : "rgba(237, 241, 238, 0.58)";
      ctx.fillText(
        `LATCH: ${state.latchActive ? "ACTIVE" : "IDLE"}`,
        barX + barW + 18,
        barY + 9
      );

      // Bend readout & timer (top-right)
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(212, 163, 115, 0.88)";
      const bendPct = Math.round(state.bendAngle * 100);
      ctx.fillText(
        `BEND ${bendPct > 0 ? "+" : ""}${bendPct}%  ·  ${state.elapsed.toFixed(1)}s`,
        LOGICAL_WIDTH - 24,
        30
      );
      ctx.restore();
    }

    drawControlGuide(ctx) {
      const text = "←/→ Bend   ↑/↓ Temp   Space Latch   R Restart   ESC Pause";
      const boxW = 470;
      const boxH = 26;
      const x = (LOGICAL_WIDTH - boxW) / 2;
      const y = LOGICAL_HEIGHT - 40;

      ctx.save();
      ctx.fillStyle = "rgba(15, 22, 21, 0.76)";
      ctx.strokeStyle = "rgba(212, 163, 115, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = "600 11.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "rgba(237, 241, 238, 0.82)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, LOGICAL_WIDTH / 2, y + boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  global.Renderer = Renderer;
  global.LOGICAL_WIDTH = LOGICAL_WIDTH;
  global.LOGICAL_HEIGHT = LOGICAL_HEIGHT;
})(window);
