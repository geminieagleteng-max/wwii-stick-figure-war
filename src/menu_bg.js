window.WWIIStick = window.WWIIStick || {};

class MenuBackdrop {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.running = false;
    this.rafId = null;
    this.time = 0;
    this.lastTs = 0;

    this.embers = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: 0.03 + Math.random() * 0.07,
      s: 1.2 + Math.random() * 2.2,
    }));
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    this.lastTs = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTs) / 1000);
      this.lastTs = now;
      this.time += dt;
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  render() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const t = this.time;
    const groundY = Math.floor(h * 0.78);

    // Vintage olive-amber dusk war sky
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#121814');
    sky.addColorStop(0.45, '#2c352c');
    sky.addColorStop(0.82, '#6b5e46');
    sky.addColorStop(1, '#a67a48');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, groundY);

    // Sweeping anti-aircraft searchlights
    for (let i = 0; i < 2; i++) {
      const bx = w * (0.2 + i * 0.6);
      const ang = -Math.PI / 2 + Math.sin(t * (0.55 + i * 0.25) + i * 2) * 0.42;
      ctx.save();
      ctx.translate(bx, groundY);
      ctx.rotate(ang);
      const beam = ctx.createLinearGradient(0, 0, h * 0.9, 0);
      beam.addColorStop(0, 'rgba(235, 220, 175, 0.14)');
      beam.addColorStop(1, 'rgba(235, 220, 175, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(h * 0.9, -36);
      ctx.lineTo(h * 0.9, 36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Horizon firelight glow
    const glow = ctx.createRadialGradient(w * 0.5, groundY, 20, w * 0.5, groundY, w * 0.5);
    glow.addColorStop(0, 'rgba(225, 130, 55, 0.28)');
    glow.addColorStop(1, 'rgba(225, 130, 55, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, groundY);

    // Distant hills & ruined cathedral skyline
    ctx.fillStyle = '#252822';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= w + 60; x += 50) {
      const ridge = 24 + Math.sin(x * 0.005) * 18 + Math.cos(x * 0.013) * 8;
      ctx.lineTo(x, groundY - ridge);
    }
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();

    // Ruined spire silhouette on right
    const rx = w * 0.78;
    ctx.fillStyle = '#1b1e1a';
    ctx.beginPath();
    ctx.moveTo(rx - 45, groundY);
    ctx.lineTo(rx - 40, groundY - 78);
    ctx.lineTo(rx - 12, groundY - 84);
    ctx.lineTo(rx, groundY - 140);
    ctx.lineTo(rx + 14, groundY - 82);
    ctx.lineTo(rx + 46, groundY - 65);
    ctx.lineTo(rx + 56, groundY);
    ctx.closePath();
    ctx.fill();

    // Ground ridge
    ctx.fillStyle = '#141612';
    ctx.fillRect(0, groundY, w, h - groundY);

    // Marching black-silhouette stickman squad + flag bearer + tank along ridge
    const tankX = ((t * 24) % (w + 260)) - 130;
    this.drawSilhouetteTank(ctx, tankX, groundY + 4, t);

    for (let i = 0; i < 6; i++) {
      const sx = ((t * 36 + i * 115) % (w + 180)) - 90;
      this.drawMarchingSoldier(ctx, sx, groundY + 6 + (i % 2) * 8, t * 7.5 + i * 1.4, i === 2);
    }

    // Floating embers
    ctx.fillStyle = 'rgba(245, 165, 75, 0.7)';
    for (const e of this.embers) {
      const ex = ((e.x + t * 0.015) % 1) * w;
      const ey = (1 - ((e.y + t * e.v) % 1)) * h;
      ctx.beginPath();
      ctx.arc(ex, ey, e.s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0.08)');
    vig.addColorStop(1, 'rgba(8,10,8,0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  drawSilhouetteTank(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 16) * 0.8);
    ctx.fillStyle = '#090a09';
    ctx.beginPath();
    ctx.roundRect(-42, -16, 84, 16, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-44, -14);
    ctx.lineTo(-35, -30);
    ctx.lineTo(36, -30);
    ctx.lineTo(44, -14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-20, -45, 40, 16, 5);
    ctx.fill();
    ctx.fillRect(18, -40, 38, 5);
    ctx.restore();
  }

  drawMarchingSoldier(ctx, x, y, phase, carryFlag) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#070807';
    ctx.fillStyle = '#070807';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const swing = Math.sin(phase) * 8;
    const hipY = -18 + Math.abs(Math.sin(phase)) * -2;

    // Legs & torso
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(swing * 0.7 + 2, hipY + 9);
    ctx.lineTo(swing, 0);
    ctx.moveTo(0, hipY);
    ctx.lineTo(-swing * 0.7 + 2, hipY + 9);
    ctx.lineTo(-swing, 0);
    ctx.moveTo(0, hipY);
    ctx.lineTo(3, hipY - 17);
    ctx.stroke();

    // Head + M1 helmet
    ctx.beginPath();
    ctx.arc(3.5, hipY - 23, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(3.5, hipY - 25, 7.2, Math.PI, 0);
    ctx.lineTo(12, hipY - 24);
    ctx.lineTo(-5, hipY - 24);
    ctx.closePath();
    ctx.fill();

    if (carryFlag) {
      // Flagpole + waving Allied flag
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(8, hipY - 6);
      ctx.lineTo(10, hipY - 58);
      ctx.stroke();
      const wave = Math.sin(phase * 1.3) * 3;
      ctx.fillStyle = '#2b5ea8';
      ctx.beginPath();
      ctx.moveTo(10, hipY - 58);
      ctx.lineTo(-18, hipY - 54 + wave);
      ctx.lineTo(-16, hipY - 38 + wave);
      ctx.lineTo(10, hipY - 41);
      ctx.closePath();
      ctx.fill();
    } else {
      // Slung rifle silhouette
      ctx.fillRect(2, hipY - 15, 22, 2.4);
      ctx.fillRect(-3, hipY - 14, 6, 3.6);
    }
    ctx.restore();
  }
}

window.WWIIStick.MenuBackdrop = MenuBackdrop;
