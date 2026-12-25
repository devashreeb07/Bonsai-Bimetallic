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
      this.drawDistantHills(ctx);
      this.drawGrid(ctx);
      this.drawTerraceBase(ctx);
      this.drawSideBonsaiTrees(ctx, state.worldTime, state.phase);
      this.drawStoneLantern(ctx, 118, LOGICAL_HEIGHT - 122, state.worldTime);
      this.drawStonePlatforms(ctx);
      this.drawDecorativeStones(ctx);
      this.drawAmbientParticles(ctx);
      this.drawGroundPlinth(ctx);
      if (state.selectedLevelId === 2) {
        this.drawSplitLaneDecor(ctx, state);
      } else if (state.selectedLevelId === 3) {
        this.drawLevel3Conservatory(ctx, state);
      }
      this.drawBarriers(ctx, state);
      this.drawObstacles(ctx, state);
      this.drawCircuitLatches(ctx, state);
      if (state.player) {
        state.player.render(ctx, state.worldTime, state.phase === global.GamePhase.PAUSED);
      } else {
        this.drawBonsaiPlaceholder(ctx, state);
      }

      if (state.phase === global.GamePhase.PLAYING) {
        this.drawActiveCanvasHud(ctx, state);
        if (state.selectedLevelId === 1) {
          this.drawGuidedHint(ctx, state);
        } else if (state.selectedLevelId === 2 || state.selectedLevelId === 3) {
          this.drawLevel2LatchTracker(ctx, state);
        }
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

    drawDistantHills(ctx) {
      ctx.save();

      // Far misty ridge
      ctx.fillStyle = "rgba(24, 38, 36, 0.72)";
      ctx.beginPath();
      ctx.moveTo(0, 390);
      ctx.bezierCurveTo(180, 295, 340, 325, 510, 285);
      ctx.bezierCurveTo(690, 245, 810, 315, LOGICAL_WIDTH, 280);
      ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.lineTo(0, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // Closer garden terrace wall silhouette
      ctx.fillStyle = "rgba(18, 28, 27, 0.85)";
      ctx.beginPath();
      ctx.moveTo(0, 415);
      ctx.bezierCurveTo(220, 355, 420, 385, 620, 350);
      ctx.bezierCurveTo(790, 320, 880, 360, LOGICAL_WIDTH, 345);
      ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.lineTo(0, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawTerraceBase(ctx) {
      const y = LOGICAL_HEIGHT - 84;
      ctx.save();

      // Raked zen sand deck
      const sandGrad = ctx.createLinearGradient(0, y - 4, 0, LOGICAL_HEIGHT);
      sandGrad.addColorStop(0, "#24302d");
      sandGrad.addColorStop(1, "#131b19");
      ctx.fillStyle = sandGrad;
      ctx.fillRect(0, y - 4, LOGICAL_WIDTH, LOGICAL_HEIGHT - y + 4);

      // Subtle raked sand ripples
      ctx.strokeStyle = "rgba(212, 163, 115, 0.08)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const ry = y + 10 + i * 16;
        ctx.beginPath();
        ctx.moveTo(40, ry);
        ctx.bezierCurveTo(280, ry - 5, 680, ry + 5, LOGICAL_WIDTH - 40, ry);
        ctx.stroke();
      }

      // Thin brass terrace border strip
      ctx.fillStyle = "rgba(212, 163, 115, 0.32)";
      ctx.fillRect(60, y - 5, LOGICAL_WIDTH - 120, 2);

      ctx.restore();
    }

    drawStonePlatforms(ctx) {
      const platforms = [
        { x: 165, y: 318, w: 138, h: 18, moss: true },
        { x: 660, y: 306, w: 146, h: 18, moss: true },
        { x: 255, y: 222, w: 112, h: 14, moss: false },
        { x: 598, y: 214, w: 116, h: 14, moss: false },
      ];

      ctx.save();
      for (const p of platforms) {
        // Soft shadow underneath
        ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
        ctx.beginPath();
        ctx.roundRect(p.x + 4, p.y + 6, p.w, p.h, 6);
        ctx.fill();

        // Stone slab body
        const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        grad.addColorStop(0, "#465552");
        grad.addColorStop(1, "#2a3533");
        ctx.fillStyle = grad;
        ctx.strokeStyle = "rgba(212, 163, 115, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.stroke();

        // Top highlight edge
        ctx.fillStyle = "rgba(237, 241, 238, 0.14)";
        ctx.fillRect(p.x + 6, p.y + 2, p.w - 12, 2);

        // Moss trim on lower slabs
        if (p.moss) {
          ctx.fillStyle = "rgba(110, 178, 149, 0.42)";
          ctx.beginPath();
          ctx.ellipse(p.x + 26, p.y + 2, 16, 4.5, 0, 0, Math.PI * 2);
          ctx.ellipse(p.x + p.w - 30, p.y + 2, 20, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawSideBonsaiTrees(ctx, worldTime, phase) {
      const sway = phase === global.GamePhase.PAUSED ? 0 : Math.sin(worldTime * 0.9) * 2.5;
      this.drawMiniBonsai(ctx, 215, 318, 0.62, -1, sway);
      this.drawMiniBonsai(ctx, 745, 306, 0.68, 1, -sway);
    }

    drawMiniBonsai(ctx, x, baseY, scale, dir, sway) {
      ctx.save();
      ctx.translate(x, baseY);
      ctx.scale(scale, scale);
      ctx.lineCap = "round";

      // Small pot
      ctx.fillStyle = "#202b2a";
      ctx.strokeStyle = "rgba(212, 163, 115, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-36, -16);
      ctx.lineTo(36, -16);
      ctx.lineTo(28, 0);
      ctx.lineTo(-28, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Trunk & branches
      ctx.strokeStyle = "#6e5c4a";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.bezierCurveTo(dir * -18, -55, dir * 24, -95, dir * 10 + sway, -135);
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(dir * 6, -75);
      ctx.quadraticCurveTo(dir * 45, -88, dir * 68 + sway * 0.6, -102);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(dir * -4, -92);
      ctx.quadraticCurveTo(dir * -42, -104, dir * -60 + sway * 0.5, -118);
      ctx.stroke();

      // Leaf pads
      const pads = [
        { cx: dir * 68 + sway * 0.6, cy: -108, rx: 34, ry: 13, fill: "rgba(77, 124, 102, 0.65)", stroke: "rgba(138, 211, 178, 0.45)" },
        { cx: dir * -60 + sway * 0.5, cy: -124, rx: 30, ry: 12, fill: "rgba(77, 124, 102, 0.58)", stroke: "rgba(138, 211, 178, 0.38)" },
        { cx: dir * 10 + sway, cy: -146, rx: 44, ry: 16, fill: "rgba(110, 178, 149, 0.48)", stroke: "rgba(144, 214, 183, 0.55)" },
      ];
      for (const pad of pads) {
        ctx.beginPath();
        ctx.ellipse(pad.cx, pad.cy, pad.rx, pad.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = pad.fill;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = pad.stroke;
        ctx.stroke();
      }

      ctx.restore();
    }

    drawStoneLantern(ctx, x, baseY, worldTime) {
      const flicker = 0.85 + 0.15 * Math.sin(worldTime * 3.1);
      ctx.save();

      // Warm lantern glow
      const glow = ctx.createRadialGradient(x, baseY - 22, 4, x, baseY - 22, 68);
      glow.addColorStop(0, `rgba(242, 200, 139, ${0.34 * flicker})`);
      glow.addColorStop(1, "rgba(242, 200, 139, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, baseY - 22, 68, 0, Math.PI * 2);
      ctx.fill();

      // Stone pedestal & roof
      ctx.fillStyle = "#3a4643";
      ctx.fillRect(x - 14, baseY + 26, 28, 12); // base
      ctx.fillRect(x - 7, baseY - 4, 14, 30);   // post
      ctx.fillRect(x - 13, baseY - 12, 26, 8);  // tray

      // Light chamber
      ctx.fillStyle = `rgba(242, 200, 139, ${0.9 * flicker})`;
      ctx.fillRect(x - 8, baseY - 28, 16, 16);

      // Curved roof cap
      ctx.fillStyle = "#485652";
      ctx.beginPath();
      ctx.moveTo(x - 22, baseY - 28);
      ctx.lineTo(x + 22, baseY - 28);
      ctx.lineTo(x + 8, baseY - 42);
      ctx.lineTo(x - 8, baseY - 42);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawDecorativeStones(ctx) {
      const y = LOGICAL_HEIGHT - 84;
      const stones = [
        { x: 300, y: y + 6, rx: 18, ry: 6 },
        { x: 342, y: y + 2, rx: 11, ry: 4 },
        { x: 635, y: y + 7, rx: 20, ry: 6 },
        { x: 678, y: y + 3, rx: 12, ry: 4 },
        { x: 828, y: y - 2, rx: 22, ry: 8 },
        { x: 862, y: y + 4, rx: 13, ry: 5 },
      ];
      ctx.save();
      for (const s of stones) {
        ctx.fillStyle = "#313d3a";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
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

    drawSplitLaneDecor(ctx, state) {
      ctx.save();
      // Subtle stone lane divider framing Left (Cool) and Right (Warm) pathways
      ctx.strokeStyle = "rgba(212, 163, 115, 0.2)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(LOGICAL_WIDTH / 2, 128);
      ctx.lineTo(LOGICAL_WIDTH / 2, 336);
      ctx.stroke();
      ctx.setLineDash([]);

      // Lane header labels
      ctx.font = "700 10.5px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(144, 214, 183, 0.78)";
      ctx.fillText("COOL LANE · 32°C", 344, 188);
      ctx.fillStyle = "rgba(242, 200, 139, 0.78)";
      ctx.fillText("WARM LANE · 72°C", 616, 188);

      // Secondary bimetallic guide strip reflecting thermal resonance in opposite lane
      const pulse = 0.25 + 0.1 * Math.sin(state.worldTime * 2.2);
      ctx.globalAlpha = pulse;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#6eb295";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(310, 418);
      ctx.quadraticCurveTo(324, 330, 344, 260);
      ctx.stroke();

      ctx.strokeStyle = "#d4a373";
      ctx.beginPath();
      ctx.moveTo(650, 418);
      ctx.quadraticCurveTo(636, 330, 616, 260);
      ctx.stroke();
      ctx.restore();
    }

    drawLevel3Conservatory(ctx, state) {
      ctx.save();

      // Delicate conservatory glasshouse arch ribs
      ctx.strokeStyle = "rgba(144, 214, 183, 0.14)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(LOGICAL_WIDTH / 2, 430, 310, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      ctx.strokeStyle = "rgba(212, 163, 115, 0.12)";
      ctx.beginPath();
      ctx.arc(LOGICAL_WIDTH / 2, 430, 265, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      // Three zone labels
      ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(144, 214, 183, 0.78)";
      ctx.fillText("ZONE I · 30°C", 334, 186);
      ctx.fillStyle = "rgba(237, 241, 238, 0.78)";
      ctx.fillText("ZONE II · 52°C", 480, 174);
      ctx.fillStyle = "rgba(242, 200, 139, 0.78)";
      ctx.fillText("ZONE III · 75°C", 626, 186);

      // Translucent flanking thermal resonance strips
      const pulse = 0.24 + 0.08 * Math.sin(state.worldTime * 2.8);
      ctx.globalAlpha = pulse;
      ctx.lineCap = "round";
      ctx.lineWidth = 4;

      ctx.strokeStyle = "#6eb295";
      ctx.beginPath();
      ctx.moveTo(298, 418);
      ctx.quadraticCurveTo(312, 330, 334, 266);
      ctx.stroke();

      ctx.strokeStyle = "#d4a373";
      ctx.beginPath();
      ctx.moveTo(662, 418);
      ctx.quadraticCurveTo(648, 330, 626, 266);
      ctx.stroke();

      ctx.restore();
    }

    drawBarriers(ctx, state) {
      const barriers = state.barriers || [];
      if (barriers.length === 0) return;

      const styles = {
        RED: {
          fill: "rgba(232, 93, 93, 0.34)",
          stroke: "#f26b6b",
          glow: "rgba(232, 93, 93, 0.45)",
          text: "#ffb3b3",
        },
        AMBER: {
          fill: "rgba(240, 180, 76, 0.28)",
          stroke: "#f2c14e",
          glow: "rgba(240, 180, 76, 0.35)",
          text: "#ffe3a3",
        },
        CYAN: {
          fill: "rgba(92, 212, 212, 0.22)",
          stroke: "#5ce1e6",
          glow: "rgba(92, 212, 212, 0.28)",
          text: "#b8f7f9",
        },
      };

      ctx.save();
      for (const b of barriers) {
        const s = styles[b.phase] || styles.CYAN;

        // Soft vertical energy glow
        ctx.shadowColor = s.glow;
        ctx.shadowBlur = b.phase === "RED" ? 16 : 10;
        ctx.fillStyle = s.fill;
        ctx.strokeStyle = s.stroke;
        ctx.lineWidth = b.phase === "RED" ? 2.2 : 1.5;

        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 6);
        ctx.fill();
        ctx.stroke();

        // Phase progress bar inside barrier
        ctx.shadowBlur = 0;
        const fillH = Math.max(4, b.h * (1 - (b.progress || 0)));
        ctx.fillStyle = s.stroke;
        ctx.globalAlpha = b.phase === "CYAN" ? 0.35 : 0.65;
        ctx.fillRect(b.x + b.w / 2 - 2, b.y + (b.h - fillH), 4, fillH);
        ctx.globalAlpha = 1;

        // Small phase label below barrier
        ctx.font = "700 9.5px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = s.text;
        ctx.fillText(b.phase, b.x + b.w / 2, b.y + b.h + 13);
      }
      ctx.restore();
    }

    drawObstacles(ctx, state) {
      const obstacles = state.obstacles || [];
      if (obstacles.length === 0) return;

      ctx.save();
      for (const o of obstacles) {
        const pulse = 0.5 + 0.5 * Math.sin(state.worldTime * 3.5 + o.x * 0.05);

        if (o.kind === "ember") {
          ctx.fillStyle = "rgba(224, 122, 95, 0.22)";
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.radius + 7 + pulse * 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#c95b45";
          ctx.strokeStyle = "#f2c14e";
        } else if (o.kind === "frost") {
          ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.radius + 7 + pulse * 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#3e7f8a";
          ctx.strokeStyle = "#90e8f0";
        } else {
          // Overgrowing thorny branch knot
          ctx.fillStyle = "rgba(201, 123, 93, 0.16)";
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.radius + 6 + pulse * 2.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#4b352a";
          ctx.strokeStyle = "#c97b5d";
        }

        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Small thorn spikes for branch knots
        if (o.kind === "knot") {
          ctx.strokeStyle = "#e08e71";
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + state.worldTime * 0.4;
            ctx.beginPath();
            ctx.moveTo(o.x + Math.cos(a) * (o.radius - 2), o.y + Math.sin(a) * (o.radius - 2));
            ctx.lineTo(o.x + Math.cos(a) * (o.radius + 5), o.y + Math.sin(a) * (o.radius + 5));
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    drawCircuitLatches(ctx, state) {
      const latches = state.latches || [];
      if (latches.length === 0) return;

      const currentTemp = Math.round(state.temperature);
      ctx.save();

      for (const latch of latches) {
        const tempMatch = currentTemp === latch.requiredTemp;

        // Activation pulse ring
        if (latch.pulse > 0) {
          ctx.beginPath();
          ctx.arc(latch.x, latch.y, latch.radius + 8 + (1 - latch.pulse) * 26, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(242, 200, 139, ${latch.pulse * 0.9})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Ready glow when temperature matches exact threshold
        if (!latch.activated && tempMatch) {
          const glow = 0.5 + 0.5 * Math.sin(state.worldTime * 7);
          ctx.beginPath();
          ctx.arc(latch.x, latch.y, latch.radius + 6, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(144, 214, 183, ${0.45 + glow * 0.45})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Outer latch socket
        ctx.beginPath();
        ctx.arc(latch.x, latch.y, 16, 0, Math.PI * 2);
        ctx.fillStyle = latch.activated
          ? "rgba(242, 200, 139, 0.28)"
          : tempMatch
            ? "rgba(110, 178, 149, 0.28)"
            : "rgba(20, 29, 27, 0.84)";
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = latch.activated
          ? "#f2c88b"
          : tempMatch
            ? "#90d6b7"
            : "rgba(212, 163, 115, 0.65)";
        ctx.stroke();

        // Inner core dot
        ctx.beginPath();
        ctx.arc(latch.x, latch.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = latch.activated ? "#fff1d6" : tempMatch ? "#90d6b7" : "#d4a373";
        ctx.fill();

        // Required temperature label above latch
        ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = latch.activated
          ? "#f2c88b"
          : tempMatch
            ? "#90d6b7"
            : "rgba(237, 241, 238, 0.86)";
        ctx.fillText(
          latch.activated
            ? "LOCKED"
            : latch.order
              ? `#${latch.order} · ${latch.requiredTemp}°C`
              : `${latch.requiredTemp}°C`,
          latch.x,
          latch.y - 23
        );
      }

      ctx.restore();
    }

    drawActiveCanvasHud(ctx, state) {
      ctx.save();
      ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";

      // Temperature bar (top-left)
      const temp = Math.round(state.temperature);
      const zone = temp > 75 ? "OVERHEAT" : temp < 35 ? "COOL" : "SAFE";
      const barX = 24;
      const barY = 26;
      const barW = 172;
      const barH = 11;

      const zoneColor = temp > 75 ? "#e07a5f" : temp < 35 ? "#6eb295" : "#d4a373";
      ctx.fillStyle = "rgba(237, 241, 238, 0.88)";
      ctx.textAlign = "left";
      ctx.fillText(`TEMP ${temp}°C`, barX, barY - 6);

      ctx.fillStyle = zoneColor;
      ctx.textAlign = "right";
      ctx.fillText(zone, barX + barW, barY - 6);

      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(barX, barY, barW, barH);

      ctx.fillStyle = zoneColor;
      ctx.fillRect(barX, barY, (barW * temp) / 100, barH);

      // Overheat border pulse
      if (temp > 75) {
        const pulse = 0.5 + 0.5 * Math.sin(state.worldTime * 8);
        ctx.strokeStyle = `rgba(244, 182, 159, ${0.4 + pulse * 0.5})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(barX - 1, barY - 1, barW + 2, barH + 2);
      }

      // Threshold ticks (35% cool / 75% overheat)
      ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
      ctx.fillRect(barX + barW * 0.35, barY - 2, 1.5, barH + 4);
      ctx.fillRect(barX + barW * 0.75, barY - 2, 1.5, barH + 4);

      // Latch progress indicator
      const latches = state.latches || [];
      const done = latches.filter((l) => l.activated).length;
      ctx.textAlign = "left";
      ctx.fillStyle = done === latches.length && latches.length > 0
        ? "#f2c88b"
        : "rgba(237, 241, 238, 0.78)";
      ctx.fillText(`LATCHES ${done}/${latches.length}`, barX + barW + 18, barY + 9);

      // Transient feedback message (centered near top)
      if (state.statusMessage && state.statusTimer > 0) {
        ctx.textAlign = "center";
        ctx.fillStyle = "#f2c88b";
        ctx.fillText(state.statusMessage, LOGICAL_WIDTH / 2, 30);
      }

      // Bend readout, stability, energy & timer (top-right)
      const stab = Math.round(state.stability ?? 100);
      const lvl = state.selectedLevel || {};
      ctx.textAlign = "right";
      ctx.fillStyle = stab < 35 ? "#f26b6b" : "rgba(144, 214, 183, 0.9)";
      ctx.fillText(`STABILITY ${stab}%`, LOGICAL_WIDTH - 24, 26);

      if (lvl.energyDrain) {
        const eng = Math.round(state.energy ?? 100);
        ctx.fillStyle = eng < 25 ? "#f26b6b" : "rgba(242, 200, 139, 0.9)";
        ctx.fillText(`ENERGY ${eng}%`, LOGICAL_WIDTH - 24, 44);
      }

      const timerText = lvl.timeLimit
        ? `${Math.max(0, lvl.timeLimit - state.elapsed).toFixed(1)}s LEFT`
        : `${state.elapsed.toFixed(1)}s`;
      ctx.fillStyle = "rgba(212, 163, 115, 0.88)";
      const bendPct = Math.round(state.bendAngle * 100);
      ctx.fillText(
        `BEND ${bendPct > 0 ? "+" : ""}${bendPct}%  ·  ${timerText}`,
        LOGICAL_WIDTH - 24,
        lvl.energyDrain ? 62 : 44
      );

      // Subtle red edge flash when penalized
      if (state.hitFlash > 0) {
        ctx.fillStyle = `rgba(232, 93, 93, ${state.hitFlash * 0.18})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
      ctx.restore();
    }

    drawLevel2LatchTracker(ctx, state) {
      const latches = state.latches || [];
      if (latches.length < 2) return;

      const label = latches
        .map((l) => `${l.id} (${l.requiredTemp}°C): ${l.activated ? "LOCKED" : "OPEN"}`)
        .join("   ·   ");
      const allDone = latches.every((l) => l.activated);

      const boxW = latches.length >= 3 ? 510 : 390;
      const boxH = 26;
      const x = (LOGICAL_WIDTH - boxW) / 2;
      const y = 62;

      ctx.save();
      ctx.fillStyle = "rgba(18, 28, 26, 0.84)";
      ctx.strokeStyle = allDone
        ? "rgba(242, 200, 139, 0.65)"
        : "rgba(212, 163, 115, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = "600 11.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = allDone ? "#f2c88b" : "#dff5ea";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, LOGICAL_WIDTH / 2, y + boxH / 2 + 0.5);
      ctx.restore();
    }

    drawGuidedHint(ctx, state) {
      const latch = (state.latches || [])[0];
      if (!latch) return;

      let hint = "";
      if (latch.activated) {
        hint = "Level 1 Complete! Choose Level 2 from the Menu or press R to replay.";
      } else {
        const temp = Math.round(state.temperature);
        let dist = Infinity;
        if (state.player) {
          const segs = state.player.getSegments(state.worldTime, false);
          const tip = segs[segs.length - 1];
          dist = Math.hypot(tip.x - latch.x, tip.y - latch.y);
        }
        if (temp !== latch.requiredTemp) {
          hint = `Step 1: Hold ↑ / ↓ to set temperature to ${latch.requiredTemp}°C (now ${temp}°C)`;
        } else if (dist > latch.radius + 36) {
          hint = "Step 2: Hold → to bend the strip onto the glowing 60°C latch";
        } else {
          hint = "Step 3: Press SPACE to activate the circuit latch!";
        }
      }

      const boxW = 540;
      const boxH = 28;
      const x = (LOGICAL_WIDTH - boxW) / 2;
      const y = 62;

      ctx.save();
      ctx.fillStyle = "rgba(18, 28, 26, 0.84)";
      ctx.strokeStyle = latch.activated
        ? "rgba(242, 200, 139, 0.55)"
        : "rgba(144, 214, 183, 0.42)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = latch.activated ? "#f2c88b" : "#dff5ea";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(hint, LOGICAL_WIDTH / 2, y + boxH / 2 + 0.5);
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
