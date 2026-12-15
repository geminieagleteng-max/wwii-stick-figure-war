window.WWIIStick = window.WWIIStick || {};

/**
 * Full-Screen WWII War Room Tactical Sand-Table Map Backdrop (Z-index: 0)
 * Renders dark European Theater coastlines, topographic contour lines,
 * military grid coordinates, animated Normandy -> Berlin red/blue offensive
 * arrows, pulsing strategic stronghold nodes, and subtle stick-figure squad icons.
 */
class MenuBackdrop {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.running = false;
    this.rafId = null;
    this.time = 0;
    this.lastTs = 0;
    this.focusedCampaignId = 1;

    // Strategic theater nodes (normalized coordinates 0..1 across center map area)
    this.nodes = [
      { id: 1, name: 'NORMANDY', x: 0.34, y: 0.48, side: 'ally' },
      { id: 2, name: 'CAEN', x: 0.39, y: 0.51, side: 'ally' },
      { id: 3, name: 'ARDENNES', x: 0.46, y: 0.45, side: 'contested' },
      { id: 4, name: 'RHINE', x: 0.52, y: 0.47, side: 'contested' },
      { id: 5, name: 'BERLIN', x: 0.61, y: 0.39, side: 'axis' },
      { id: 6, name: 'EL ALAMEIN', x: 0.56, y: 0.78, side: 'contested' },
      { id: 7, name: 'STALINGRAD', x: 0.72, y: 0.46, side: 'axis' },
      { id: 8, name: 'WARSAW', x: 0.66, y: 0.37, side: 'contested' },
      { id: 9, name: 'ARNHEM', x: 0.47, y: 0.36, side: 'ally' },
      { id: 10, name: 'QUARANTINE', x: 0.55, y: 0.56, side: 'axis' },
      { id: 11, name: 'IWO JIMA', x: 0.75, y: 0.68, side: 'axis' },
      { id: 12, name: 'LONDON', x: 0.33, y: 0.34, side: 'ally' },
      { id: 13, name: 'KURSK', x: 0.70, y: 0.39, side: 'axis' },
      { id: 14, name: 'CASSINO', x: 0.54, y: 0.65, side: 'contested' },
      { id: 15, name: 'DUNKIRK', x: 0.39, y: 0.39, side: 'ally' },
    ];

    // Offensive thrust arrows (blue Allied advance, red Axis counterattack)
    this.arrows = [
      { from: [0.33, 0.35], cp: [0.32, 0.43], to: [0.34, 0.47], color: 'rgba(96, 165, 250, 0.58)', side: 'ally' },
      { from: [0.35, 0.48], cp: [0.41, 0.48], to: [0.45, 0.45], color: 'rgba(96, 165, 250, 0.62)', side: 'ally' },
      { from: [0.47, 0.45], cp: [0.51, 0.43], to: [0.59, 0.40], color: 'rgba(96, 165, 250, 0.55)', side: 'ally' },
      { from: [0.39, 0.39], cp: [0.43, 0.35], to: [0.47, 0.36], color: 'rgba(96, 165, 250, 0.42)', side: 'ally' },
      { from: [0.61, 0.39], cp: [0.55, 0.42], to: [0.48, 0.45], color: 'rgba(239, 68, 68, 0.52)', side: 'axis' },
      { from: [0.71, 0.45], cp: [0.68, 0.41], to: [0.62, 0.40], color: 'rgba(239, 68, 68, 0.45)', side: 'axis' },
      { from: [0.55, 0.77], cp: [0.54, 0.71], to: [0.54, 0.66], color: 'rgba(96, 165, 250, 0.38)', side: 'ally' },
    ];

    // Subtle dust motes in war room lamp light
    this.dust = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: 0.004 + Math.random() * 0.008,
      vy: -0.003 + Math.random() * 0.006,
      r: 0.8 + Math.random() * 1.4,
      a: 0.14 + Math.random() * 0.25,
    }));
  }

  setFocusedCampaign(levelId) {
    this.focusedCampaignId = Number(levelId) || 1;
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

    // 1. Deep War Room Sand-Table Base (Dark Slate-Umber)
    const bg = ctx.createRadialGradient(w * 0.48, h * 0.46, Math.min(w, h) * 0.06, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#201e1a');
    bg.addColorStop(0.5, '#151615');
    bg.addColorStop(1, '#0c0d0d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Stylized European Theater Landmass & Coastlines
    this.drawEuropeLandmass(ctx, w, h);

    // 3. Topographic Contour Lines
    this.drawContourRings(ctx, w, h);

    // 4. Military Map Grid & Coordinates (A1..H8)
    this.drawTacticalGrid(ctx, w, h);

    // 5. Animated Frontline Boundary & Red/Blue Offensive Arrows
    this.drawFrontlineAndArrows(ctx, w, h, t);

    // 6. Subtle Stick-Figure Squad Icons Advancing Along Front
    this.drawMiniStickSquads(ctx, w, h, t);

    // 7. Pulsing Strategic Stronghold Dots & Focused Target Reticle
    this.drawStrategicNodes(ctx, w, h, t);

    // 8. Radar Sweep Arc & War Room Overhead Lamp Dust
    this.drawRadarAndDust(ctx, w, h, t);

    // 9. Edge Vignette
    const vig = ctx.createRadialGradient(w * 0.48, h * 0.48, w * 0.2, w * 0.5, h * 0.5, w * 0.76);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 7, 7, 0.74)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  drawEuropeLandmass(ctx, w, h) {
    ctx.save();
    // Subtle sea depth hatching
    ctx.fillStyle = 'rgba(26, 33, 35, 0.35)';
    ctx.fillRect(0, 0, w, h);

    const drawPoly = (pts, fill, stroke) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px * w, py * h);
        else ctx.lineTo(px * w, py * h);
      });
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    };

    // Great Britain silhouette
    drawPoly(
      [
        [0.28, 0.22], [0.33, 0.21], [0.35, 0.29], [0.36, 0.36],
        [0.31, 0.38], [0.27, 0.35], [0.29, 0.29],
      ],
      'rgba(45, 42, 36, 0.65)',
      'rgba(212, 175, 55, 0.22)'
    );

    // Continental Europe (France, Low Countries, Germany, Poland, Eastern Front, Italy)
    drawPoly(
      [
        [0.24, 0.56], [0.28, 0.47], [0.34, 0.45], [0.39, 0.40],
        [0.45, 0.34], [0.51, 0.30], [0.56, 0.33], [0.63, 0.30],
        [0.74, 0.25], [0.84, 0.28], [0.86, 0.56], [0.76, 0.59],
        [0.67, 0.56], [0.62, 0.63], [0.57, 0.70], [0.53, 0.66],
        [0.50, 0.59], [0.43, 0.61], [0.37, 0.65], [0.27, 0.67],
      ],
      'rgba(48, 43, 35, 0.68)',
      'rgba(212, 175, 55, 0.26)'
    );

    // North Africa coast hint (bottom)
    drawPoly(
      [
        [0.24, 0.78], [0.42, 0.76], [0.62, 0.77], [0.78, 0.80],
        [0.78, 0.92], [0.24, 0.92],
      ],
      'rgba(52, 44, 32, 0.45)',
      'rgba(212, 175, 55, 0.16)'
    );

    // Rhine & Danube river lines
    ctx.strokeStyle = 'rgba(110, 148, 165, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0.49 * w, 0.34 * h);
    ctx.bezierCurveTo(0.51 * w, 0.43 * h, 0.52 * w, 0.49 * h, 0.50 * w, 0.58 * h);
    ctx.stroke();

    ctx.restore();
  }

  drawContourRings(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
    ctx.lineWidth = 1;
    const centers = [
      [0.46, 0.46, 110],
      [0.61, 0.39, 130],
      [0.54, 0.62, 95],
      [0.35, 0.49, 85],
    ];
    for (const [cx, cy, baseR] of centers) {
      for (let k = 1; k <= 3; k++) {
        ctx.beginPath();
        ctx.ellipse(cx * w, cy * h, baseR * k * 0.65, baseR * k * 0.42, 0.25, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawTacticalGrid(ctx, w, h) {
    ctx.save();
    const step = 68;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Subtle coordinate ticks along top-center map strip
    ctx.fillStyle = 'rgba(212, 175, 55, 0.22)';
    ctx.font = '600 9px monospace';
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    for (let i = 0; i < cols.length; i++) {
      const gx = Math.round(w * 0.24) + i * step;
      if (gx < w * 0.78) {
        ctx.fillText(`${cols[i]}-44`, gx + 4, 72);
      }
    }
    ctx.restore();
  }

  drawFrontlineAndArrows(ctx, w, h, t) {
    ctx.save();

    // Dashed frontline separator
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -t * 14;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0.48 * w, 0.29 * h);
    ctx.bezierCurveTo(0.45 * w, 0.41 * h, 0.51 * w, 0.51 * h, 0.49 * w, 0.64 * h);
    ctx.stroke();

    // Animated red & blue offensive thrust arrows
    for (let i = 0; i < this.arrows.length; i++) {
      const a = this.arrows[i];
      const fx = a.from[0] * w;
      const fy = a.from[1] * h;
      const cx = a.cp[0] * w;
      const cy = a.cp[1] * h;
      const tx = a.to[0] * w;
      const ty = a.to[1] * h;

      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -t * (a.side === 'ally' ? 22 : 18) - i * 8;
      ctx.strokeStyle = a.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.stroke();

      // Arrowhead at target
      const ang = Math.atan2(ty - cy, tx - cx);
      ctx.setLineDash([]);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - Math.cos(ang - 0.42) * 10, ty - Math.sin(ang - 0.42) * 10);
      ctx.lineTo(tx - Math.cos(ang + 0.42) * 10, ty - Math.sin(ang + 0.42) * 10);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  drawMiniStickSquads(ctx, w, h, t) {
    ctx.save();
    // Subtle advancing stick-figure icons along the Normandy -> Berlin corridor
    const routes = [
      { x0: 0.34, y0: 0.48, x1: 0.46, y1: 0.45, color: 'rgba(147, 197, 253, 0.42)', phase: 0 },
      { x0: 0.47, y0: 0.45, x1: 0.58, y1: 0.41, color: 'rgba(147, 197, 253, 0.38)', phase: 0.45 },
      { x0: 0.61, y0: 0.39, x1: 0.51, y1: 0.44, color: 'rgba(248, 113, 113, 0.36)', phase: 0.2 },
    ];
    for (const r of routes) {
      const prog = ((t * 0.045 + r.phase) % 1);
      const x = (r.x0 + (r.x1 - r.x0) * prog) * w;
      const y = (r.y0 + (r.y1 - r.y0) * prog) * h;
      const dir = r.x1 >= r.x0 ? 1 : -1;
      for (let s = 0; s < 2; s++) {
        this.drawMiniStickman(ctx, x - s * 11 * dir, y + (s % 2) * 4, dir, t * 7 + s * 1.6, r.color);
      }
    }
    ctx.restore();
  }

  drawMiniStickman(ctx, x, y, dir, phase, color) {
    const stride = Math.sin(phase) * 3.2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';

    // Head
    ctx.beginPath();
    ctx.arc(0, -10, 2.3, 0, Math.PI * 2);
    ctx.fill();
    // Torso
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(0, -2);
    // Legs
    ctx.moveTo(0, -2);
    ctx.lineTo(stride, 3.5);
    ctx.moveTo(0, -2);
    ctx.lineTo(-stride, 3.5);
    // Rifle
    ctx.moveTo(-1, -5.5);
    ctx.lineTo(6.5, -6.2);
    ctx.stroke();
    ctx.restore();
  }

  drawStrategicNodes(ctx, w, h, t) {
    ctx.save();
    ctx.font = '700 9px monospace';
    for (const n of this.nodes) {
      const nx = n.x * w;
      const ny = n.y * h;
      const isFocused = n.id === this.focusedCampaignId;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + n.id * 0.9);

      const dotColor = isFocused
        ? '#facc15'
        : n.side === 'ally'
        ? '#60a5fa'
        : n.side === 'axis'
        ? '#f87171'
        : '#d4af37';

      // Pulsing outer ring
      ctx.strokeStyle = dotColor;
      ctx.globalAlpha = isFocused ? 0.85 : 0.24 + pulse * 0.25;
      ctx.lineWidth = isFocused ? 1.6 : 1;
      ctx.beginPath();
      ctx.arc(nx, ny, (isFocused ? 11 : 5) + pulse * (isFocused ? 8 : 5), 0, Math.PI * 2);
      ctx.stroke();

      // Focused crosshair ticks
      if (isFocused) {
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(nx - 17, ny);
        ctx.lineTo(nx - 9, ny);
        ctx.moveTo(nx + 9, ny);
        ctx.lineTo(nx + 17, ny);
        ctx.moveTo(nx, ny - 17);
        ctx.lineTo(nx, ny - 9);
        ctx.moveTo(nx, ny + 9);
        ctx.lineTo(nx, ny + 17);
        ctx.stroke();
      }

      // Solid stronghold dot
      ctx.globalAlpha = isFocused ? 1 : 0.78;
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(nx, ny, isFocused ? 4.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Label for focused or major theater capitals
      if (isFocused || n.id <= 5 || n.id === 12) {
        ctx.globalAlpha = isFocused ? 0.96 : 0.48;
        ctx.fillStyle = isFocused ? '#fef08a' : '#d6d3c9';
        ctx.fillText(n.name, nx + 8, ny + 3);
      }
    }
    ctx.restore();
  }

  drawRadarAndDust(ctx, w, h, t) {
    ctx.save();
    // Very faint radar sweep centered on European theater
    const cx = w * 0.48;
    const cy = h * 0.47;
    const r = Math.min(w, h) * 0.36;
    const ang = (t * 0.35) % (Math.PI * 2);
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const sweep = ctx.createLinearGradient(0, 0, r, 0);
    sweep.addColorStop(0, 'rgba(212, 175, 55, 0.08)');
    sweep.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.fillStyle = sweep;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, -0.18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Floating warm dust motes
    ctx.save();
    for (const d of this.dust) {
      const dx = ((d.x + t * d.vx) % 1) * w;
      const dy = ((d.y + t * d.vy + 1) % 1) * h;
      ctx.fillStyle = `rgba(212, 175, 55, ${d.a})`;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

window.WWIIStick.MenuBackdrop = MenuBackdrop;
