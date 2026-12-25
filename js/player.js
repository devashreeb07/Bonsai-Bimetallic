/**
 * Controllable bimetallic thermal strip player entity for Bonsai Bimetallic.
 * Computes smooth spring-damped curvature from keyboard input and temperature.
 */
(function (global) {
  "use strict";

  class ThermalStrip {
    constructor(anchorX, anchorY) {
      this.anchorX = anchorX;
      this.anchorY = anchorY;
      this.length = 196;
      this.segmentCount = 16;

      this.reset();
    }

    reset() {
      this.bend = 0;           // smoothed bend factor (-1 left .. +1 right)
      this.targetBend = 0;     // input-requested bend factor
      this.bendVelocity = 0;   // spring velocity for smooth motion
      this.temperature = 50;   // 0..100
      this.bendDirection = 0;  // -1 left, 0 neutral, +1 right
      this.latchActive = false;
      this.latchPulse = 0;
    }

    adjustTargetBend(delta) {
      this.targetBend = Math.max(-1, Math.min(1, this.targetBend + delta));
    }

    adjustTemperature(delta) {
      this.temperature = Math.max(0, Math.min(100, this.temperature + delta));
    }

    triggerLatch() {
      this.latchActive = !this.latchActive;
      this.latchPulse = 1;
    }

    getHeatZone() {
      if (this.temperature < 35) return "COOL";
      if (this.temperature > 75) return "OVERHEAT";
      return "SAFE";
    }

    update(dt, input) {
      const bendInputSpeed = 1.65;
      const tempInputSpeed = 42;
      const ambientTemp = 50;

      if (input.left) this.adjustTargetBend(-bendInputSpeed * dt);
      if (input.right) this.adjustTargetBend(bendInputSpeed * dt);
      if (input.up) this.adjustTemperature(tempInputSpeed * dt);
      if (input.down) this.adjustTemperature(-tempInputSpeed * dt);

      // Gentle ambient drift when player is not actively heating or cooling
      if (!input.up && !input.down) {
        const diff = ambientTemp - this.temperature;
        this.temperature += diff * Math.min(1, dt * 0.22);
      }

      // Gentle return-to-center damping only when neither arrow is held
      if (!input.left && !input.right) {
        this.targetBend *= Math.pow(0.92, dt * 60);
        if (Math.abs(this.targetBend) < 0.002) this.targetBend = 0;
      }

      // Thermal expansion bias: heat bends the brass/jade strip unmistakably
      const thermalBias = ((this.temperature - ambientTemp) / 50) * 0.48;
      const desired = Math.max(-1.2, Math.min(1.2, this.targetBend + thermalBias));

      // Critically-damped spring interpolation for smooth organic bending
      const stiffness = 62;
      const damping = 11.5;
      const accel = (desired - this.bend) * stiffness - this.bendVelocity * damping;
      this.bendVelocity += accel * dt;
      this.bend += this.bendVelocity * dt;

      if (Math.abs(this.bendVelocity) > 0.03) {
        this.bendDirection = this.bendVelocity > 0 ? 1 : -1;
      } else if (Math.abs(this.bend) > 0.08) {
        this.bendDirection = this.bend > 0 ? 1 : -1;
      } else {
        this.bendDirection = 0;
      }

      if (this.latchPulse > 0) {
        this.latchPulse = Math.max(0, this.latchPulse - dt * 2.2);
      }
    }

    /**
     * Returns an array of points [{x, y, nx, ny, angle}] from anchor to tip.
     */
    getSegments(worldTime, isPaused) {
      const points = [];
      const idleSway = isPaused ? 0 : Math.sin(worldTime * 1.4) * 0.025;
      const totalCurvature = this.bend * 1.45 + idleSway;
      const step = this.length / this.segmentCount;

      let x = this.anchorX;
      let y = this.anchorY;
      let angle = -Math.PI / 2; // straight up

      for (let i = 0; i <= this.segmentCount; i++) {
        const t = i / this.segmentCount;
        const nx = Math.cos(angle + Math.PI / 2);
        const ny = Math.sin(angle + Math.PI / 2);
        points.push({ x, y, nx, ny, angle, t });

        angle += totalCurvature * (step / this.length) * (0.6 + t * 0.8);
        x += Math.cos(angle) * step;
        y += Math.sin(angle) * step;
      }

      return points;
    }

    render(ctx, worldTime, isPaused) {
      const segs = this.getSegments(worldTime, isPaused);
      const tip = segs[segs.length - 1];
      const temp = this.temperature;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Heat glow aura near the upper strip
      const mid = segs[Math.floor(segs.length * 0.7)];
      const auraColor = temp > 75
        ? "rgba(224, 122, 95, 0.30)"
        : temp < 35
          ? "rgba(110, 178, 149, 0.25)"
          : "rgba(212, 163, 115, 0.16)";
      const aura = ctx.createRadialGradient(mid.x, mid.y, 10, mid.x, mid.y, 130);
      aura.addColorStop(0, auraColor);
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(mid.x, mid.y, 130, 0, Math.PI * 2);
      ctx.fill();

      // Faint directional arc guide behind the strip tip when bending
      if (Math.abs(this.bend) > 0.06) {
        ctx.save();
        ctx.strokeStyle = this.bend > 0
          ? "rgba(144, 214, 183, 0.22)"
          : "rgba(212, 163, 115, 0.22)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + this.bend * 0.9;
        ctx.arc(this.anchorX, this.anchorY, this.length * 0.92,
          Math.min(startAngle, endAngle), Math.max(startAngle, endAngle));
        ctx.stroke();
        ctx.restore();
      }

      // Draw bonded brass layer (left/warm side)
      ctx.beginPath();
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const px = s.x - s.nx * 3.5;
        const py = s.y - s.ny * 3.5;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = temp > 75 ? "#e07a5f" : "#d4a373";
      ctx.lineWidth = 8.5;
      ctx.stroke();

      // Draw bonded jade layer (right/cool side)
      ctx.beginPath();
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const px = s.x + s.nx * 3.5;
        const py = s.y + s.ny * 3.5;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = temp < 35 ? "#90d6b7" : "#6eb295";
      ctx.lineWidth = 6.5;
      ctx.stroke();

      // Seam rivets along the bimetallic bond
      ctx.fillStyle = "rgba(255, 244, 224, 0.65)";
      for (let i = 2; i < segs.length - 1; i += 3) {
        const s = segs[i];
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Base anchor collar
      ctx.fillStyle = "#2b3735";
      ctx.strokeStyle = "#d4a373";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.anchorX - 18, this.anchorY - 8, 36, 12, 4);
      ctx.fill();
      ctx.stroke();

      // Tip circuit latch node
      if (this.latchPulse > 0) {
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 12 + this.latchPulse * 20, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(242, 200, 139, ${this.latchPulse * 0.9})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = this.latchActive ? "#f2c88b" : "#1f2b29";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = this.latchActive ? "#fff3dc" : "#d4a373";
      ctx.stroke();

      // Visual bending direction chevron indicator beside the tip
      if (this.bendDirection !== 0) {
        const dir = this.bendDirection;
        const ax = tip.x + dir * 24;
        const ay = tip.y;
        ctx.strokeStyle = dir > 0 ? "#90d6b7" : "#f2c88b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ax - dir * 5, ay - 6);
        ctx.lineTo(ax + dir * 4, ay);
        ctx.lineTo(ax - dir * 5, ay + 6);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  global.ThermalStrip = ThermalStrip;
})(window);
