window.WWIIStick = window.WWIIStick || {};

/**
 * Realistic WWII Field Psychiatrist's Desk & Procedural Rorschach Inkblot Renderer.
 * Renders warm walnut desk woodgrain, brass banker lamp lighting, aged archival card
 * with center fold crease & paper fiber grain, organic symmetrical inkblot washes
 * (authentic black + crimson ink bleed), and animated rubber diagnosis stamp impact!
 */
class RorschachClinic {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.mode = 'psych'; // 'psych' (Rorschach inkblot) | 'phys' (Medical physical exam)
    this.rafId = null;
    this.time = 0;
    this.lastTs = 0;

    // Inkblot bloom & rubber stamp animation states
    this.inkBloom = 1; // 0 -> 1 ink spreading animation
    this.stampProgress = 0; // 0 -> 1 slam animation
    this.stampData = null; // { name, enName, rarity, color, icon, kind }
    this.shake = 0;

    // Offscreen pre-baked paper grain & inkblot layers for rich realistic look
    this.paperGrain = this.buildPaperGrainCanvas(240, 240);
    this.inkCanvas = document.createElement('canvas');
    this.inkCanvas.width = 460;
    this.inkCanvas.height = 310;
    this.inkCtx = this.inkCanvas.getContext('2d');

    this.seed = Math.random() * 1000;
    this.generateInkblot();
  }

  buildPaperGrainCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 28;
      img.data[i] = 128 + n;
      img.data[i + 1] = 120 + n;
      img.data[i + 2] = 104 + n;
      img.data[i + 3] = 22;
    }
    g.putImageData(img, 0, 0);
    // Subtle aged archival fiber hairs
    g.strokeStyle = 'rgba(90, 74, 52, 0.14)';
    g.lineWidth = 0.7;
    for (let k = 0; k < 28; k++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14, x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20);
      g.stroke();
    }
    return c;
  }

  setMode(mode) {
    this.mode = mode === 'phys' ? 'phys' : 'psych';
    this.stampData = null;
    this.stampProgress = 0;
    this.inkBloom = 0;
    if (this.mode === 'psych') {
      this.generateInkblot();
    }
  }

  newPlate() {
    this.stampData = null;
    this.stampProgress = 0;
    this.inkBloom = 0;
    this.generateInkblot();
  }

  /**
   * Procedurally generates an organic, symmetrical Hermann Rorschach-style inkblot
   * with multi-density charcoal ink washes, feathered bleed edges, fine splatters,
   * and occasional authentic Plate II/III crimson ink accents.
   */
  generateInkblot() {
    const ctx = this.inkCtx;
    const w = this.inkCanvas.width;
    const h = this.inkCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const hasCrimson = Math.random() < 0.65; // Classic Rorschach Plates II, III, VIII, IX, X

    const drawSymBlob = (ox, oy, rx, ry, rot, fillStyle, blur = 0) => {
      ctx.save();
      ctx.fillStyle = fillStyle;
      if (blur > 0) ctx.filter = `blur(${blur}px)`;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * ox, cy + oy);
        ctx.rotate(side * rot);
        ctx.beginPath();
        // Organic irregular contour using 12 radial harmonics
        const pts = 18;
        const p1 = Math.random() * Math.PI * 2;
        const p2 = Math.random() * Math.PI * 2;
        for (let i = 0; i <= pts; i++) {
          const ang = (i / pts) * Math.PI * 2;
          const wobble = 1 + 0.24 * Math.sin(ang * 3 + p1) + 0.14 * Math.cos(ang * 5 + p2);
          const px = Math.cos(ang) * rx * wobble;
          const py = Math.sin(ang) * ry * wobble;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    // Layer 1: Soft diluted grey-sepia watercolor bleed halo
    for (let i = 0; i < 14; i++) {
      const ox = Math.random() * 88;
      const oy = (Math.random() - 0.5) * 150;
      const rx = 20 + Math.random() * 44;
      const ry = 16 + Math.random() * 38;
      drawSymBlob(ox, oy, rx, ry, (Math.random() - 0.5) * 1.4, 'rgba(38, 36, 34, 0.22)', 4);
    }

    // Layer 2: Central spinal ink pool (anchors symmetry like real folded ink)
    for (let i = 0; i < 7; i++) {
      const oy = (Math.random() - 0.5) * 125;
      drawSymBlob(6 + Math.random() * 16, oy, 16 + Math.random() * 24, 18 + Math.random() * 30, 0, 'rgba(18, 17, 16, 0.78)', 1.2);
    }

    // Layer 3: Dense charcoal-black primary wing shapes
    for (let i = 0; i < 18; i++) {
      const ox = 12 + Math.random() * 96;
      const oy = (Math.random() - 0.5) * 145;
      const rx = 12 + Math.random() * 30;
      const ry = 10 + Math.random() * 26;
      const shade = 12 + Math.floor(Math.random() * 24);
      const alpha = 0.55 + Math.random() * 0.4;
      drawSymBlob(ox, oy, rx, ry, (Math.random() - 0.5) * 1.6, `rgba(${shade}, ${shade - 1}, ${shade - 2}, ${alpha.toFixed(2)})`, 0.8);
    }

    // Layer 4: Authentic Rorschach crimson-red ink washes (Plates II/III motif)
    if (hasCrimson) {
      for (let i = 0; i < 5; i++) {
        const ox = 14 + Math.random() * 75;
        const oy = (Math.random() - 0.5) * 130;
        drawSymBlob(ox, oy, 10 + Math.random() * 20, 8 + Math.random() * 18, Math.random(), 'rgba(148, 28, 24, 0.55)', 1.5);
      }
    }

    // Layer 5: Organic negative-space white pinholes (mimics dry paper pockets)
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) {
      const ox = 10 + Math.random() * 60;
      const oy = (Math.random() - 0.5) * 90;
      const r = 3 + Math.random() * 7;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + side * ox, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Layer 6: Fine symmetric micro-ink splatters around outer edges
    for (let i = 0; i < 42; i++) {
      const ox = 25 + Math.random() * 135;
      const oy = (Math.random() - 0.5) * 200;
      const r = 0.8 + Math.random() * 2.6;
      ctx.fillStyle = hasCrimson && i % 9 === 0 ? 'rgba(138, 28, 24, 0.65)' : 'rgba(20, 18, 17, 0.72)';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + side * ox, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  triggerStamp(def) {
    this.stampData = def;
    this.stampProgress = 0.01;
    this.shake = 10;
  }

  start() {
    if (!this.canvas || !this.ctx || this.rafId) return;
    this.lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTs) / 1000);
      this.lastTs = now;
      this.time += dt;
      if (this.inkBloom < 1) {
        this.inkBloom = Math.min(1, this.inkBloom + dt * 2.1);
      }
      if (this.stampData && this.stampProgress < 1) {
        this.stampProgress = Math.min(1, this.stampProgress + dt * 4.5);
      }
      this.shake = Math.max(0, this.shake - dt * 36);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w < 10 || h < 10) return;

    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // 1. Realistic Dark Walnut Military Desk Surface with Woodgrain
    const deskGrad = ctx.createLinearGradient(0, 0, w, h);
    deskGrad.addColorStop(0, '#2a1e16');
    deskGrad.addColorStop(0.5, '#1e1510');
    deskGrad.addColorStop(1, '#120c09');
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.lineWidth = 1.2;
    for (let y = 6; y < h; y += 9) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.33, y + Math.sin(y * 0.08) * 3, w * 0.66, y - Math.cos(y * 0.06) * 3, w, y);
      ctx.stroke();
    }

    // 2. Vintage Green Leather Desk Blotter Mat
    ctx.fillStyle = 'rgba(20, 36, 26, 0.72)';
    ctx.strokeStyle = 'rgba(180, 140, 68, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(22, 16, w - 44, h - 32, 8);
    ctx.fill();
    ctx.stroke();

    // 3. Decorative WWII Medical Desk Props (Stethoscope tube & Brass Fountain Pen)
    ctx.save();
    // Stethoscope acoustic chestpiece on left edge
    ctx.strokeStyle = '#14171a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(36, h + 10);
    ctx.quadraticCurveTo(42, h * 0.62, 74, h * 0.55);
    ctx.stroke();
    const metalG = ctx.createRadialGradient(78, h * 0.55, 2, 78, h * 0.55, 16);
    metalG.addColorStop(0, '#e2e8f0');
    metalG.addColorStop(0.6, '#64748b');
    metalG.addColorStop(1, '#1e293b');
    ctx.fillStyle = metalG;
    ctx.beginPath();
    ctx.arc(78, h * 0.55, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brass & Bakelite Fountain Pen on right side
    ctx.save();
    ctx.translate(w - 52, h * 0.64);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#181412';
    ctx.fillRect(-4, -52, 8, 86);
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(-4.5, -10, 9, 4);
    ctx.beginPath();
    ctx.moveTo(-3.5, 34);
    ctx.lineTo(0, 50);
    ctx.lineTo(3.5, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // 4. Aged Cream Archival Medical Plate Card (with drop shadow & metal clip)
    const cardW = Math.min(w - 150, 440);
    const cardH = Math.min(h - 46, 286);
    const cardX = (w - cardW) * 0.5;
    const cardY = (h - cardH) * 0.5 + 4;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 10;

    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    cardGrad.addColorStop(0, '#f3ecdc');
    cardGrad.addColorStop(0.55, '#e8dec6');
    cardGrad.addColorStop(1, '#d8cba8');
    ctx.fillStyle = cardGrad;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 4);
    ctx.fill();
    ctx.restore();

    // Overlay tactile archival paper fiber texture
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 4);
    ctx.clip();
    const pat = ctx.createPattern(this.paperGrain, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(cardX, cardY, cardW, cardH);
    }

    // Subtle yellowed coffee/age edge vignette on paper
    const edgeVig = ctx.createRadialGradient(w * 0.5, h * 0.5, cardW * 0.25, w * 0.5, h * 0.5, cardW * 0.65);
    edgeVig.addColorStop(0, 'rgba(130, 95, 45, 0)');
    edgeVig.addColorStop(1, 'rgba(110, 78, 38, 0.22)');
    ctx.fillStyle = edgeVig;
    ctx.fillRect(cardX, cardY, cardW, cardH);

    // Archival top header stamp line
    ctx.fillStyle = 'rgba(55, 45, 35, 0.65)';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      this.mode === 'psych' ? 'U.S. ARMY PSYCHIATRIC BOARD • RORSCHACH PLATE' : 'ALLIED INDUCTION MEDICAL BOARD • PHYSICAL EXAM',
      cardX + 14,
      cardY + 18
    );
    ctx.textAlign = 'right';
    ctx.fillText('FORM 1944-B', cardX + cardW - 14, cardY + 18);
    ctx.strokeStyle = 'rgba(55, 45, 35, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 12, cardY + 24);
    ctx.lineTo(cardX + cardW - 12, cardY + 24);
    ctx.stroke();

    if (this.mode === 'psych') {
      // Realistic vertical center fold crease shadow (like a real folded Rorschach card!)
      const foldGrad = ctx.createLinearGradient(w * 0.5 - 10, 0, w * 0.5 + 10, 0);
      foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
      foldGrad.addColorStop(0.47, 'rgba(70, 56, 38, 0.16)');
      foldGrad.addColorStop(0.5, 'rgba(255, 250, 240, 0.45)');
      foldGrad.addColorStop(0.53, 'rgba(70, 56, 38, 0.12)');
      foldGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = foldGrad;
      ctx.fillRect(w * 0.5 - 10, cardY + 25, 20, cardH - 25);

      // Draw blooming organic Rorschach inkblot
      const ease = 1 - Math.pow(1 - this.inkBloom, 3);
      ctx.save();
      ctx.globalAlpha = 0.2 + ease * 0.8;
      ctx.translate(w * 0.5, cardY + cardH * 0.54);
      ctx.scale(0.84 + ease * 0.16, 0.84 + ease * 0.16);
      ctx.drawImage(this.inkCanvas, -cardW * 0.46, -cardH * 0.44, cardW * 0.92, cardH * 0.88);
      ctx.restore();
    } else {
      // Physical Exam Mode: Realistic Height Measuring Grid + Snellen Eye Chart + Soldier Blueprint Silhouette!
      this.renderPhysicalExamPlate(ctx, cardX, cardY, cardW, cardH);
    }

    // 5. Animated Vintage Rubber Diagnosis Stamp Slam!
    if (this.stampData && this.stampProgress > 0) {
      const p = this.stampProgress;
      const slamScale = p < 1 ? 2.2 - p * 1.2 : 1;
      const stampColor =
        this.stampData.rarity === 'SSR'
          ? '#b45309'
          : this.stampData.rarity === 'SR'
          ? '#7e22ce'
          : '#1d4ed8';

      ctx.save();
      ctx.translate(cardX + cardW * 0.52, cardY + cardH * 0.55);
      ctx.rotate(-0.16);
      ctx.scale(slamScale, slamScale);
      ctx.globalAlpha = Math.min(0.92, p * 1.4);

      // Double-bordered vintage ink stamp frame
      ctx.strokeStyle = stampColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(-124, -44, 248, 88);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-117, -37, 234, 74);

      ctx.fillStyle = 'rgba(243, 236, 220, 0.72)';
      ctx.fillRect(-116, -36, 232, 72);

      ctx.fillStyle = stampColor;
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`DIAGNOSED • [${this.stampData.rarity}]`, 0, -16);
      ctx.font = '900 24px sans-serif';
      ctx.fillText(`${this.stampData.icon} ${this.stampData.name}`, 0, 14);
      if (this.stampData.enName) {
        ctx.font = 'bold 10px monospace';
        ctx.fillText(this.stampData.enName.toUpperCase(), 0, 30);
      }
      ctx.restore();
    }

    ctx.restore(); // end paper clip

    // 6. Metallic Clipboard Clip at Top Center
    const clipW = 92;
    const clipG = ctx.createLinearGradient(w * 0.5 - 46, cardY - 12, w * 0.5 + 46, cardY + 10);
    clipG.addColorStop(0, '#475569');
    clipG.addColorStop(0.5, '#cbd5e1');
    clipG.addColorStop(1, '#334155');
    ctx.fillStyle = clipG;
    ctx.beginPath();
    ctx.roundRect(w * 0.5 - clipW / 2, cardY - 10, clipW, 18, 4);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 7. Warm Overhead Brass Banker's Lamp Spotlight Pool
    const lampGrad = ctx.createRadialGradient(w * 0.28, -20, 20, w * 0.48, h * 0.42, w * 0.72);
    lampGrad.addColorStop(0, 'rgba(255, 226, 155, 0.22)');
    lampGrad.addColorStop(0.5, 'rgba(245, 195, 110, 0.06)');
    lampGrad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = lampGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  }

  renderPhysicalExamPlate(ctx, cardX, cardY, cardW, cardH) {
    // Height measurement chart lines
    ctx.strokeStyle = 'rgba(60, 72, 62, 0.24)';
    ctx.lineWidth = 1;
    for (let y = cardY + 46; y < cardY + cardH - 20; y += 22) {
      ctx.beginPath();
      ctx.moveTo(cardX + 26, y);
      ctx.lineTo(cardX + cardW * 0.56, y);
      ctx.stroke();
    }

    // Height scale labels (cm)
    ctx.fillStyle = 'rgba(55, 50, 44, 0.65)';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    const cms = ['190cm', '180cm', '170cm', '160cm', '150cm'];
    cms.forEach((lbl, i) => {
      ctx.fillText(lbl, cardX + 28, cardY + 60 + i * 36);
    });

    // Medical silhouette under scanning light
    const sx = cardX + cardW * 0.34;
    const footY = cardY + cardH - 32;
    const sxScale = this.stampData && this.stampData.scaleX ? this.stampData.scaleX : 1;
    const syScale = this.stampData && this.stampData.scaleY ? this.stampData.scaleY : 1;

    ctx.save();
    ctx.translate(sx, footY);
    ctx.scale(sxScale * 2.0, syScale * 2.0);
    ctx.strokeStyle = '#1f2421';
    ctx.fillStyle = '#1f2421';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -64, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(0, -28);
    ctx.moveTo(0, -48);
    ctx.lineTo(-12, -32);
    ctx.moveTo(0, -48);
    ctx.lineTo(12, -32);
    ctx.moveTo(0, -28);
    ctx.lineTo(-8, 0);
    ctx.moveTo(0, -28);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();

    // Snellen military eye-exam chart on right side of form
    const eyeX = cardX + cardW * 0.76;
    ctx.fillStyle = 'rgba(35, 32, 28, 0.78)';
    ctx.textAlign = 'center';
    ctx.font = '900 28px serif';
    ctx.fillText('E', eyeX, cardY + 76);
    ctx.font = '900 20px serif';
    ctx.fillText('F  P', eyeX, cardY + 106);
    ctx.font = '900 14px serif';
    ctx.fillText('T  O  Z', eyeX, cardY + 130);
    ctx.font = '900 10px serif';
    ctx.fillText('L  P  E  D', eyeX, cardY + 148);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = 'rgba(130, 38, 32, 0.75)';
    ctx.fillText('VISION & BUILD CHECK', eyeX, cardY + 178);

    // Subtle animated heartbeat ECG line along bottom right
    ctx.strokeStyle = 'rgba(153, 27, 27, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const ecgX0 = cardX + cardW * 0.58;
    const ecgY = cardY + cardH - 46;
    for (let i = 0; i < 120; i += 3) {
      const phase = ((i + this.time * 45) % 60) / 60;
      let dy = 0;
      if (phase > 0.42 && phase < 0.48) dy = -16;
      else if (phase >= 0.48 && phase < 0.54) dy = 10;
      else if (phase >= 0.58 && phase < 0.66) dy = -4;
      if (i === 0) ctx.moveTo(ecgX0 + i, ecgY + dy);
      else ctx.lineTo(ecgX0 + i, ecgY + dy);
    }
    ctx.stroke();
  }
}

window.WWIIStick.RorschachClinic = RorschachClinic;
