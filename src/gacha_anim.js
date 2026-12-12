window.WWIIStick = window.WWIIStick || {};

class GachaCinema {
  constructor(engine, sound) {
    this.engine = engine;
    this.sound = sound;
    this.overlay = document.getElementById('gacha-overlay');
    this.canvas = document.getElementById('gacha-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.skipBtn = document.getElementById('btn-gacha-skip');
    this.revealHud = document.getElementById('gacha-reveal-hud');
    this.rarityEl = document.getElementById('gacha-reveal-rarity');
    this.starsEl = document.getElementById('gacha-reveal-stars');
    this.nameEl = document.getElementById('gacha-reveal-name');
    this.descEl = document.getElementById('gacha-reveal-desc');
    this.badgeEl = document.getElementById('gacha-reveal-badge');
    this.hintEl = document.getElementById('gacha-reveal-hint');

    this.active = false;
    this.phase = 'idle'; // 'meteor' | 'reveal'
    this.rafId = null;
    this.lastTs = 0;
    this.phaseTime = 0;
    this.results = [];
    this.revealIndex = 0;
    this.bestRarity = 'R';
    this.onDone = null;

    this.stars = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.8 + Math.random() * 2.0,
      twinkle: Math.random() * Math.PI * 2,
    }));
    this.sparks = [];

    this.bindEvents();
  }

  bindEvents() {
    if (!this.overlay) return;
    if (this.skipBtn) {
      this.skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.finish();
      });
    }
    this.overlay.addEventListener('click', () => {
      if (!this.active) return;
      if (this.phase === 'meteor') {
        if (this.phaseTime > 0.35) {
          this.enterReveal(0);
        }
      } else if (this.phase === 'reveal') {
        if (this.phaseTime > 0.32) {
          if (this.revealIndex < this.results.length - 1) {
            this.enterReveal(this.revealIndex + 1);
          } else {
            this.finish();
          }
        }
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        this.finish();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.overlay.click();
      }
    });
  }

  getPalette(rarity) {
    if (rarity === 'SSR') {
      return {
        core: '#fffbeb',
        main: '#facc15',
        glow: '#f59e0b',
        bgTop: '#1c1506',
        bgBot: '#47300a',
        stars: '★★★★★',
      };
    }
    if (rarity === 'SR') {
      return {
        core: '#f5f3ff',
        main: '#a855f7',
        glow: '#6366f1',
        bgTop: '#120d24',
        bgBot: '#2e1d52',
        stars: '★★★★',
      };
    }
    return {
      core: '#f0fdf4',
      main: '#4ade80',
      glow: '#22c55e',
      bgTop: '#0b1912',
      bgBot: '#183626',
      stars: '★★★',
    };
  }

  play(results, onDone) {
    if (!this.overlay || !this.canvas || !results || results.length === 0) {
      if (onDone) onDone();
      return;
    }
    this.results = results;
    this.onDone = onDone;
    this.active = true;
    this.revealIndex = 0;
    this.sparks = [];

    // Highest rarity in this draw determines the meteor color!
    if (results.some((r) => r.rarity === 'SSR')) this.bestRarity = 'SSR';
    else if (results.some((r) => r.rarity === 'SR')) this.bestRarity = 'SR';
    else this.bestRarity = 'R';

    this.phase = 'meteor';
    this.phaseTime = 0;
    if (this.revealHud) this.revealHud.classList.add('hidden');
    this.overlay.classList.remove('hidden');
    this.resize();

    if (this.sound && typeof this.sound.playGachaMeteor === 'function') {
      this.sound.playGachaMeteor(this.bestRarity);
    }

    this.lastTs = performance.now();
    const tick = (now) => {
      if (!this.active) return;
      const dt = Math.min(0.05, (now - this.lastTs) / 1000);
      this.lastTs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  resize() {
    if (!this.canvas || !this.overlay) return;
    this.canvas.width = this.overlay.clientWidth || window.innerWidth;
    this.canvas.height = this.overlay.clientHeight || window.innerHeight;
  }

  enterReveal(idx) {
    this.phase = 'reveal';
    this.revealIndex = idx;
    this.phaseTime = 0;
    this.sparks = [];

    const item = this.results[idx];
    const uDef = window.WWIIStick.UNIT_TYPES[item.unitId];
    const pal = this.getPalette(item.rarity);

    // Spawn celebratory burst sparks!
    const w = this.canvas.width;
    const h = this.canvas.height;
    const count = item.rarity === 'SSR' ? 65 : item.rarity === 'SR' ? 42 : 26;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * (item.rarity === 'SSR' ? 420 : 280);
      this.sparks.push({
        x: w * 0.5,
        y: h * 0.48,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2 + Math.random() * 3.5,
        color: i % 3 === 0 ? pal.core : i % 2 === 0 ? pal.main : pal.glow,
        life: 0.7 + Math.random() * 0.8,
        maxLife: 1.5,
      });
    }

    if (this.revealHud) {
      this.revealHud.classList.remove('hidden');
      this.revealHud.classList.remove('pop-in');
      void this.revealHud.offsetWidth;
      this.revealHud.classList.add('pop-in');
    }
    if (this.rarityEl) {
      this.rarityEl.textContent = item.rarityLabel;
      this.rarityEl.style.color = pal.main;
      this.rarityEl.style.borderColor = pal.main;
    }
    if (this.starsEl) {
      this.starsEl.textContent = pal.stars;
      this.starsEl.style.color = pal.main;
    }
    if (this.nameEl) this.nameEl.textContent = uDef ? uDef.name : item.unitId;
    if (this.descEl) this.descEl.textContent = uDef ? uDef.desc : '';
    if (this.badgeEl) {
      this.badgeEl.className = item.isNew ? 'gacha-reveal-badge is-new' : 'gacha-reveal-badge is-dup';
      this.badgeEl.textContent = item.isNew ? '🆕 NEW! 新兵正式入列' : `⚡ 重複轉化：老兵經驗 +${item.bonusXp} XP`;
    }
    if (this.hintEl) {
      this.hintEl.textContent =
        idx < this.results.length - 1
          ? `點擊任意處繼續下一位（${idx + 1} / ${this.results.length}）`
          : '點擊任意處完成招募';
    }

    if (this.sound && typeof this.sound.playGachaReveal === 'function') {
      this.sound.playGachaReveal(item.rarity);
    }
  }

  finish() {
    if (!this.active) return;
    this.active = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.overlay.classList.add('hidden');
    if (this.revealHud) this.revealHud.classList.add('hidden');
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb();
  }

  update(dt) {
    this.phaseTime += dt;

    if (this.phase === 'meteor') {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const prog = Math.min(1, this.phaseTime / 1.85);
      const mx = w * (0.08 + prog * 0.44);
      const my = h * (0.14 + prog * 0.36);
      const turned = this.phaseTime >= 0.8;
      const pal = this.getPalette(this.bestRarity);

      // Trail sparks behind the falling wish meteor
      for (let k = 0; k < (turned ? 4 : 2); k++) {
        this.sparks.push({
          x: mx + (Math.random() - 0.5) * 14,
          y: my + (Math.random() - 0.5) * 14,
          vx: -90 - Math.random() * 110,
          vy: -40 - Math.random() * 80,
          size: turned ? 2.5 + Math.random() * 3.5 : 1.5 + Math.random() * 2,
          color: turned ? (k % 2 === 0 ? pal.main : pal.core) : '#e2e8f0',
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
        });
      }

      if (this.phaseTime >= 2.05) {
        this.enterReveal(0);
      }
    } else if (this.phase === 'reveal') {
      // Gentle rising ambient light motes
      if (Math.random() < 0.45) {
        const pal = this.getPalette(this.results[this.revealIndex].rarity);
        this.sparks.push({
          x: Math.random() * this.canvas.width,
          y: this.canvas.height + 10,
          vx: (Math.random() - 0.5) * 20,
          vy: -45 - Math.random() * 65,
          size: 1.5 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? pal.main : pal.core,
          life: 1.6,
          maxLife: 1.6,
        });
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= Math.pow(0.25, dt);
      sp.vy *= Math.pow(0.25, dt);
      sp.life -= dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
  }

  render() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const t = this.phaseTime;

    ctx.save();
    if (this.phase === 'meteor') {
      this.renderMeteorPhase(ctx, w, h, t);
    } else if (this.phase === 'reveal') {
      this.renderRevealPhase(ctx, w, h, t);
    }
    ctx.restore();
  }

  renderMeteorPhase(ctx, w, h, t) {
    const pal = this.getPalette(this.bestRarity);
    const turned = t >= 0.8;

    // Deep starry sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#070a12');
    sky.addColorStop(0.65, '#131b2c');
    sky.addColorStop(1, '#262b38');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars
    for (const st of this.stars) {
      const a = 0.35 + Math.sin(t * 4 + st.twinkle) * 0.35;
      ctx.fillStyle = `rgba(240, 244, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h * 0.78, st.s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Meteor flight trajectory (accelerates dramatically after color turn!)
    const prog = Math.min(1, t / 1.85);
    const eased = prog < 0.45 ? prog : 0.45 + Math.pow((prog - 0.45) / 0.55, 1.35) * 0.55;
    const mx = w * (0.08 + eased * 0.44);
    const my = h * (0.14 + eased * 0.36);

    // Screen shake near impact
    if (turned && t > 1.55) {
      const shk = (t - 1.55) * 26;
      ctx.translate((Math.random() - 0.5) * shk, (Math.random() - 0.5) * shk);
    }

    // Glowing comet tail beam
    const tailLen = turned ? 340 : 180;
    const tailGrad = ctx.createLinearGradient(mx, my, mx - tailLen, my - tailLen * 0.62);
    tailGrad.addColorStop(0, turned ? pal.core : '#ffffff');
    tailGrad.addColorStop(0.28, turned ? pal.main : '#93c5fd');
    tailGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = turned ? (this.bestRarity === 'SSR' ? 18 : 13) : 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx - tailLen, my - tailLen * 0.62);
    ctx.stroke();

    // Expanding color-turn shockwave ring at t = 0.8s (the iconic Turn Gold moment!)
    if (turned && t < 1.55) {
      const rp = (t - 0.8) / 0.75;
      ctx.save();
      ctx.strokeStyle = pal.main;
      ctx.globalAlpha = Math.max(0, 1 - rp);
      ctx.lineWidth = 4 * (1 - rp) + 1;
      ctx.beginPath();
      ctx.arc(mx, my, 22 + rp * (this.bestRarity === 'SSR' ? 210 : 140), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Meteor blazing core + 4-point wish star flare
    const coreRad = turned ? (this.bestRarity === 'SSR' ? 68 : 48) : 28;
    const cGrad = ctx.createRadialGradient(mx, my, 4, mx, my, coreRad);
    cGrad.addColorStop(0, '#ffffff');
    cGrad.addColorStop(0.35, turned ? pal.main : '#bae6fd');
    cGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(mx, my, coreRad, 0, Math.PI * 2);
    ctx.fill();

    // 4-point star flare
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(t * 2.5);
    ctx.fillStyle = '#ffffff';
    const arm = turned ? (this.bestRarity === 'SSR' ? 46 : 32) : 18;
    ctx.beginPath();
    ctx.moveTo(0, -arm);
    ctx.lineTo(4, -4);
    ctx.lineTo(arm, 0);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, arm);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-arm, 0);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sparks
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Blinding white-gold impact flash into Reveal phase!
    if (t > 1.65) {
      const fp = Math.min(1, (t - 1.65) / 0.35);
      ctx.fillStyle = `rgba(255, 252, 240, ${fp})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  renderRevealPhase(ctx, w, h, t) {
    const item = this.results[this.revealIndex];
    if (!item) return;
    const pal = this.getPalette(item.rarity);
    const cx = w * 0.5;
    const cy = h * 0.46;

    // 1. Rich rarity-colored radial backdrop
    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.72);
    bg.addColorStop(0, pal.bgBot);
    bg.addColorStop(0.55, pal.bgTop);
    bg.addColorStop(1, '#06080a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Rotating Genshin/HSR sunburst light rays behind the unit!
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * (item.rarity === 'SSR' ? 0.32 : 0.2));
    const rayCount = item.rarity === 'SSR' ? 14 : 10;
    for (let i = 0; i < rayCount; i++) {
      ctx.rotate((Math.PI * 2) / rayCount);
      const rGrad = ctx.createLinearGradient(0, 0, Math.max(w, h) * 0.65, 0);
      rGrad.addColorStop(0, item.rarity === 'SSR' ? 'rgba(250, 204, 21, 0.22)' : item.rarity === 'SR' ? 'rgba(168, 85, 247, 0.2)' : 'rgba(74, 222, 128, 0.16)');
      rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.max(w, h) * 0.65, -36);
      ctx.lineTo(Math.max(w, h) * 0.65, 36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Glowing halo ring & dark pedestal stage
    const halo = ctx.createRadialGradient(cx, cy, 12, cx, cy, item.rarity === 'SSR' ? 210 : 165);
    halo.addColorStop(0, item.rarity === 'SSR' ? 'rgba(254, 240, 138, 0.42)' : item.rarity === 'SR' ? 'rgba(192, 132, 252, 0.35)' : 'rgba(134, 239, 172, 0.3)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 220, 0, Math.PI * 2);
    ctx.fill();

    // Stage floor ellipse
    const floorY = cy + 68;
    ctx.fillStyle = 'rgba(8, 10, 9, 0.85)';
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 6, 130, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 6, 130, 20, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Magnified Live-Animated Revealed Unit (with heroic zoom-in pop!)
    const popScale = t < 0.25 ? 0.55 + (t / 0.25) * 0.52 : t < 0.38 ? 1.07 - ((t - 0.25) / 0.13) * 0.07 : 1;
    const isTank = item.unitId === 'tank';
    const baseScale = isTank ? 2.15 : 3.2;
    const vet = this.engine.getUnitVet(item.unitId);
    const mock = {
      id: -1,
      type: item.unitId,
      faction: 'ally',
      vetRank: vet.rank,
      vetSpec: vet.rank >= 3 ? vet.spec : null,
      vetSpec2: vet.rank >= 5 ? vet.spec2 : null,
      x: 0,
      yOffset: 0,
      zOffset: 24,
      facing: 1,
      hp: 100,
      maxHp: 100,
      inTrench: false,
      inLowWall: false,
      requiresTrench: false,
      isMoving: isTank && t < 1.2,
      runPhase: t * 8,
      shootAnim: t > 0.35 && t < 0.9 ? 1 - (t - 0.35) / 0.55 : 0,
      hitAnim: 0,
      bayonetAnim: item.unitId === 'rifleman' && t > 0.35 && t < 0.85 ? 1 - (t - 0.35) / 0.5 : 0,
      fireFlash: t > 0.35 && t < 0.5 && item.unitId !== 'medic' && item.unitId !== 'mortar' ? 0.12 : 0,
      hitFlash: 0,
      reloadTimer: 0,
      reloadTime: 0,
      crouchAmount: item.unitId === 'sniper' ? 0.85 : 0,
      peekAmount: 1,
      suppressedTimer: 0,
      burnTimer: 0,
      adrenalineTimer: 0,
      aimAngle: item.unitId === 'officer' ? -0.35 : 0,
      animSeed: 0,
    };

    ctx.save();
    ctx.translate(cx, floorY + 2);
    ctx.scale(baseScale * popScale, baseScale * popScale);
    if (isTank) {
      this.engine.renderer.drawTank(ctx, mock, -mock.zOffset, false, t);
    } else {
      this.engine.renderer.drawStickman(ctx, mock, -mock.zOffset, false, t);
    }
    ctx.restore();

    // 5. Burst & ambient sparks
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Initial reveal white-flash fadeout (first 0.35s)
    if (t < 0.38) {
      ctx.fillStyle = `rgba(255, 252, 240, ${Math.max(0, 1 - t / 0.38)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}

window.WWIIStick.GachaCinema = GachaCinema;
