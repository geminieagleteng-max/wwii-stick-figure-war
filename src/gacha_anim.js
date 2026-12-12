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

    // Offscreen canvas for crisp glowing black silhouette rendering
    this.silCanvas = document.createElement('canvas');
    this.silCanvas.width = 360;
    this.silCanvas.height = 360;
    this.silCtx = this.silCanvas.getContext('2d');

    this.active = false;
    this.phase = 'idle'; // 'airdrop' | 'silhouette' | 'reveal'
    this.rafId = null;
    this.lastTs = 0;
    this.phaseTime = 0;
    this.results = [];
    this.revealIndex = 0;
    this.bestRarity = 'R';
    this.onDone = null;

    this.stars = Array.from({ length: 85 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.72,
      s: 0.8 + Math.random() * 1.8,
      twinkle: Math.random() * Math.PI * 2,
    }));
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 7) + Math.random() * 0.12,
      y: 0.14 + Math.random() * 0.36,
      r: 70 + Math.random() * 90,
      spd: 0.012 + Math.random() * 0.015,
    }));
    this.paratroopers = [];
    this.smokeParticles = [];
    this.sparks = [];
    this.flakPuffs = [];
    this.airdropFlareTriggered = false;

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
      if (this.phase === 'airdrop') {
        if (this.phaseTime > 0.45) {
          this.enterSilhouette(0);
        }
      } else if (this.phase === 'silhouette') {
        if (this.phaseTime > 0.16) {
          this.enterReveal(this.revealIndex);
        }
      } else if (this.phase === 'reveal') {
        if (this.phaseTime > 0.3) {
          if (this.revealIndex < this.results.length - 1) {
            this.enterSilhouette(this.revealIndex + 1);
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
        smoke: 'rgba(250, 204, 21, ',
        bgTop: '#191305',
        bgBot: '#422c09',
        stars: '★★★★★',
      };
    }
    if (rarity === 'SR') {
      return {
        core: '#f5f3ff',
        main: '#a855f7',
        glow: '#6366f1',
        smoke: 'rgba(168, 85, 247, ',
        bgTop: '#110c22',
        bgBot: '#2d1c4f',
        stars: '★★★★',
      };
    }
    return {
      core: '#f0fdf4',
      main: '#4ade80',
      glow: '#22c55e',
      smoke: 'rgba(74, 222, 128, ',
      bgTop: '#0a1710',
      bgBot: '#173424',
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
    this.smokeParticles = [];
    this.flakPuffs = [];
    this.airdropFlareTriggered = false;

    if (results.some((r) => r.rarity === 'SSR')) this.bestRarity = 'SSR';
    else if (results.some((r) => r.rarity === 'SR')) this.bestRarity = 'SR';
    else this.bestRarity = 'R';

    this.overlay.classList.remove('hidden');
    if (this.revealHud) this.revealHud.classList.add('hidden');
    this.resize();

    // Build paratroopers jumping from C-47 (1 for single draw, 10 for 10-pull!)
    const n = results.length;
    this.paratroopers = results.map((item, idx) => {
      const spread = n === 1 ? 0 : (idx / (n - 1) - 0.5) * 0.62;
      return {
        rarity: item.rarity,
        unitId: item.unitId,
        jumpTime: 0.34 + idx * (n === 1 ? 0 : 0.075),
        xFrac: 0.5 + spread + (n === 1 ? 0 : (Math.random() - 0.5) * 0.03),
        swaySeed: Math.random() * Math.PI * 2,
        speedMult: 0.92 + Math.random() * 0.16,
        isLead: n === 1 || item.rarity === this.bestRarity,
        flareIgnited: false,
      };
    });

    // Make sure lead paratrooper is visually prominent in center for 10-pull
    if (n > 1) {
      const bestIdx = results.findIndex((r) => r.rarity === this.bestRarity);
      if (bestIdx !== -1) {
        this.paratroopers[bestIdx].xFrac = 0.5;
        this.paratroopers[bestIdx].jumpTime = 0.42;
      }
    }

    this.phase = 'airdrop';
    this.phaseTime = 0;

    if (this.sound && typeof this.sound.playGachaAirdrop === 'function') {
      this.sound.playGachaAirdrop(this.bestRarity);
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
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  enterSilhouette(idx) {
    this.phase = 'silhouette';
    this.revealIndex = idx;
    this.phaseTime = 0;
    this.sparks = [];
    this.smokeParticles = [];

    if (this.revealHud) {
      this.revealHud.classList.add('hidden');
    }

    const item = this.results[idx];
    if (this.sound && typeof this.sound.playUnitSignature === 'function') {
      this.sound.playUnitSignature(item.unitId);
    }
  }

  enterReveal(idx) {
    this.phase = 'reveal';
    this.revealIndex = idx;
    this.phaseTime = 0;
    this.sparks = [];

    const item = this.results[idx];
    const uDef = window.WWIIStick.UNIT_TYPES[item.unitId];
    const pal = this.getPalette(item.rarity);

    const w = this.canvas.width;
    const h = this.canvas.height;
    const count = item.rarity === 'SSR' ? 72 : item.rarity === 'SR' ? 46 : 28;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * (item.rarity === 'SSR' ? 440 : 300);
      this.sparks.push({
        x: w * 0.5,
        y: h * 0.46,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2 + Math.random() * 3.6,
        color: i % 3 === 0 ? pal.core : i % 2 === 0 ? pal.main : pal.glow,
        life: 0.7 + Math.random() * 0.85,
        maxLife: 1.55,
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
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (this.phase === 'airdrop') {
      // Drift clouds slowly
      for (const c of this.clouds) {
        c.x = (c.x + c.spd * dt) % 1.2;
      }

      // Ambient AA flak puffs in background
      if (Math.random() < dt * 2.2 && this.phaseTime < 2.0) {
        this.flakPuffs.push({
          x: w * (0.12 + Math.random() * 0.76),
          y: h * (0.1 + Math.random() * 0.34),
          r: 10 + Math.random() * 14,
          life: 0.65,
          maxLife: 0.65,
        });
      }
      for (let i = this.flakPuffs.length - 1; i >= 0; i--) {
        this.flakPuffs[i].life -= dt;
        this.flakPuffs[i].r += 16 * dt;
        if (this.flakPuffs[i].life <= 0) this.flakPuffs.splice(i, 1);
      }

      // Signal flare ignition at t = 1.05s!
      const flareActive = this.phaseTime >= 1.05;
      if (flareActive && !this.airdropFlareTriggered) {
        this.airdropFlareTriggered = true;
        // Burst sparks from every deployed paratrooper
        for (const p of this.paratroopers) {
          const pal = this.getPalette(p.rarity);
          const pos = this.getParatrooperPos(p, w, h);
          const cnt = p.rarity === 'SSR' ? 24 : p.rarity === 'SR' ? 14 : 8;
          for (let k = 0; k < cnt; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 50 + Math.random() * (p.rarity === 'SSR' ? 240 : 140);
            this.sparks.push({
              x: pos.x,
              y: pos.y + 18,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 2 + Math.random() * 3,
              color: k % 2 === 0 ? pal.core : pal.main,
              life: 0.45 + Math.random() * 0.55,
              maxLife: 1.0,
            });
          }
        }
      }

      // Spawn colored signal smoke trails from descending paratroopers
      if (flareActive && this.phaseTime < 2.2) {
        for (const p of this.paratroopers) {
          if (this.phaseTime < p.jumpTime + 0.2) continue;
          const pos = this.getParatrooperPos(p, w, h);
          const pal = this.getPalette(p.rarity);
          if (Math.random() < (p.rarity === 'SSR' ? 0.9 : 0.65)) {
            this.smokeParticles.push({
              x: pos.x + (Math.random() - 0.5) * 6,
              y: pos.y + 16,
              vx: (Math.random() - 0.5) * 24,
              vy: -25 - Math.random() * 30,
              r: p.rarity === 'SSR' ? 8 + Math.random() * 8 : 6 + Math.random() * 6,
              smokePrefix: pal.smoke,
              life: 0.7 + Math.random() * 0.45,
              maxLife: 1.15,
            });
          }
          if (p.rarity === 'SSR' && Math.random() < 0.7) {
            this.sparks.push({
              x: pos.x + (Math.random() - 0.5) * 14,
              y: pos.y + 14,
              vx: (Math.random() - 0.5) * 70,
              vy: -30 - Math.random() * 60,
              size: 1.8 + Math.random() * 2.5,
              color: Math.random() > 0.4 ? '#fde047' : '#ffffff',
              life: 0.45 + Math.random() * 0.3,
              maxLife: 0.75,
            });
          }
        }
      }

      // Auto-transition to first unit's silhouette after touchdown flash
      if (this.phaseTime >= 2.48) {
        this.enterSilhouette(0);
      }
    } else if (this.phase === 'silhouette') {
      // Auto-flash into full reveal after 0.66s of silhouette suspense!
      if (this.phaseTime >= 0.66) {
        this.enterReveal(this.revealIndex);
      }
    }

    // Update smoke particles
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const sm = this.smokeParticles[i];
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.r += 24 * dt;
      sm.life -= dt;
      if (sm.life <= 0) this.smokeParticles.splice(i, 1);
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.96;
      sp.vy *= 0.96;
      sp.life -= dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
  }

  getParatrooperPos(p, w, h) {
    const tAir = Math.max(0, this.phaseTime - p.jumpTime);
    const chuteOpen = Math.min(1, Math.max(0, (tAir - 0.16) / 0.22));
    // Starts at plane height (0.17h), falls smoothly to ground (0.85h)
    const fallProgress = Math.min(1, (tAir / 1.82) * p.speedMult);
    const y = h * (0.17 + fallProgress * 0.69);
    const sway = Math.sin(this.phaseTime * 3.1 + p.swaySeed) * (16 * chuteOpen);
    const x = w * p.xFrac + sway;
    return { x, y, chuteOpen, fallProgress, tAir };
  }

  render() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (this.phase === 'airdrop') {
      this.renderAirdropPhase(ctx, w, h);
    } else if (this.phase === 'silhouette') {
      this.renderSilhouettePhase(ctx, w, h);
    } else if (this.phase === 'reveal') {
      this.renderRevealPhase(ctx, w, h);
    }
  }

  drawC47Plane(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);

    // Subtle engine vibration
    const vib = Math.sin(t * 48) * 0.9;
    ctx.translate(0, vib);

    // Fuselage silhouette (classic C-47 Skytrain facing right)
    ctx.fillStyle = '#182028';
    ctx.strokeStyle = 'rgba(200, 215, 230, 0.25)';
    ctx.lineWidth = 1.2;

    // Main body
    ctx.beginPath();
    ctx.moveTo(-62, 0);
    ctx.lineTo(-42, -8);
    ctx.lineTo(34, -9);
    ctx.quadraticCurveTo(56, -8, 62, 1);
    ctx.quadraticCurveTo(54, 9, 32, 9);
    ctx.lineTo(-44, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertical tail fin
    ctx.beginPath();
    ctx.moveTo(-58, -1);
    ctx.lineTo(-68, -23);
    ctx.lineTo(-50, -23);
    ctx.lineTo(-40, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swept wing & engine nacelle
    ctx.fillStyle = '#222d37';
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(18, 2);
    ctx.lineTo(6, 17);
    ctx.lineTo(-20, 14);
    ctx.closePath();
    ctx.fill();

    // Cockpit window glint
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(36, -6, 10, 4);

    // Jump door warm cabin light!
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-18, -3, 7, 8);

    // Spinning propeller blur disc
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 2;
    const propH = 11 + Math.sin(t * 60) * 3;
    ctx.beginPath();
    ctx.moveTo(22, 6 - propH);
    ctx.lineTo(22, 6 + propH);
    ctx.stroke();

    // Blinking red/green navigation beacon
    if (Math.floor(t * 4) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(-62, -21, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawParatrooper(ctx, x, y, chuteOpen, flareActive, rarity, t) {
    const pal = this.getPalette(rarity);
    ctx.save();
    ctx.translate(x, y);

    // 1. Parachute canopy + suspension lines
    if (chuteOpen > 0.05) {
      const cw = 34 * chuteOpen;
      const ch = 20 * chuteOpen;
      const canopyY = -34 * chuteOpen;

      // Suspension lines
      ctx.strokeStyle = flareActive ? pal.core : 'rgba(220, 230, 240, 0.55)';
      ctx.lineWidth = 1;
      for (const lx of [-cw * 0.85, -cw * 0.35, cw * 0.35, cw * 0.85]) {
        ctx.beginPath();
        ctx.moveTo(lx, canopyY + 2);
        ctx.lineTo(0, -4);
        ctx.stroke();
      }

      // Canopy dome (tinted with rarity glow once signal flare ignites!)
      ctx.save();
      if (flareActive) {
        ctx.shadowColor = pal.main;
        ctx.shadowBlur = rarity === 'SSR' ? 24 : 14;
      }
      ctx.fillStyle = flareActive ? pal.main : '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, canopyY + 2, cw, Math.PI, 0);
      ctx.closePath();
      ctx.fill();

      // Inner dark rib shading on canopy
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, canopyY + 2, cw, ch * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Stickman paratrooper silhouette hanging underneath
    ctx.strokeStyle = '#090d14';
    ctx.fillStyle = '#090d14';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const legKick = Math.sin(t * 7 + x) * 3;
    // Head + helmet
    ctx.beginPath();
    ctx.arc(0, -6, 3.6, 0, Math.PI * 2);
    ctx.fill();
    // Torso
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 10);
    ctx.stroke();
    // Arms holding risers
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, -8);
    ctx.moveTo(0, 0);
    ctx.lineTo(5, -8);
    ctx.stroke();
    // Legs
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-4 + legKick * 0.4, 19);
    ctx.moveTo(0, 10);
    ctx.lineTo(4 - legKick * 0.4, 18);
    ctx.stroke();

    // 3. Ignited signal flare canister at boot!
    if (flareActive) {
      ctx.save();
      ctx.shadowColor = pal.main;
      ctx.shadowBlur = rarity === 'SSR' ? 28 : 16;
      ctx.fillStyle = pal.core;
      ctx.beginPath();
      ctx.arc(0, 17, rarity === 'SSR' ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  renderAirdropPhase(ctx, w, h) {
    const t = this.phaseTime;
    const flareActive = t >= 1.05;
    const bestPal = this.getPalette(this.bestRarity);

    // 1. WWII Night Battle Sky (subtly tinted by best rarity after flare ignites!)
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (flareActive) {
      const blend = Math.min(1, (t - 1.05) / 0.45);
      sky.addColorStop(0, '#050811');
      sky.addColorStop(0.65, this.bestRarity === 'SSR' ? `rgba(58, 38, 10, ${0.45 + blend * 0.4})` : bestPal.bgTop);
      sky.addColorStop(1, bestPal.bgBot);
    } else {
      sky.addColorStop(0, '#04070e');
      sky.addColorStop(0.65, '#0c1524');
      sky.addColorStop(1, '#182436');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Twinkling stars
    for (const s of this.stars) {
      const a = 0.25 + 0.6 * Math.abs(Math.sin(t * 2.2 + s.twinkle));
      ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.s, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Sweeping WWII Anti-Aircraft Searchlights from ground
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const baseX = w * (0.14 + i * 0.24);
      const sway = Math.sin(t * (0.9 + i * 0.25) + i * 1.4) * 0.34;
      ctx.save();
      ctx.translate(baseX, h);
      ctx.rotate(sway);
      const beamGrad = ctx.createLinearGradient(0, 0, 0, -h * 1.15);
      beamGrad.addColorStop(0, flareActive ? `${bestPal.smoke}0.28)` : 'rgba(210, 225, 245, 0.2)');
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-95, -h * 1.15);
      ctx.lineTo(95, -h * 1.15);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 4. Drifting night clouds & distant AA flak puffs
    ctx.fillStyle = 'rgba(180, 195, 215, 0.06)';
    for (const c of this.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x * w - 60, c.y * h, c.r * 1.5, c.r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const f of this.flakPuffs) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = `rgba(20, 24, 30, ${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      if (a > 0.72) {
        ctx.fillStyle = `rgba(255, 190, 90, ${(a - 0.72) * 3})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. C-47 Transport Plane flying across upper sky
    const planeProgress = Math.min(1.25, t / 1.45);
    const planeX = -100 + planeProgress * (w + 220);
    const planeY = h * 0.16;
    if (planeX < w + 140) {
      this.drawC47Plane(ctx, planeX, planeY, t);
    }

    // 6. Colored signal smoke trails behind paratroopers
    for (const sm of this.smokeParticles) {
      const a = Math.max(0, (sm.life / sm.maxLife) * 0.42);
      ctx.fillStyle = `${sm.smokePrefix}${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Paratroopers jumping & descending
    for (const p of this.paratroopers) {
      if (t < p.jumpTime) continue;
      const pos = this.getParatrooperPos(p, w, h);
      this.drawParatrooper(ctx, pos.x, pos.y, pos.chuteOpen, flareActive, p.rarity, t);
    }

    // 8. Dramatic shockwave ring right when signal flares ignite (t = 1.05s -> 1.55s)
    if (flareActive && t < 1.65) {
      const k = (t - 1.05) / 0.6;
      ctx.save();
      ctx.strokeStyle = bestPal.main;
      ctx.globalAlpha = Math.max(0, 1 - k) * (this.bestRarity === 'SSR' ? 0.95 : 0.6);
      ctx.lineWidth = this.bestRarity === 'SSR' ? 7 * (1 - k) : 4 * (1 - k);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, 30 + k * Math.min(w, h) * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Sparks
    for (const sp of this.sparks) {
      const a = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 10. Dark battlefield horizon silhouette at bottom
    ctx.fillStyle = '#06080c';
    ctx.fillRect(0, h * 0.87, w, h * 0.13);

    // 11. Touchdown impact flash (t = 2.12s -> 2.48s)
    if (t > 2.12) {
      const f = Math.min(1, (t - 2.12) / 0.34);
      ctx.fillStyle = `rgba(255, 250, 232, ${f.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  buildMockUnit(item, t, isAction) {
    const uid = item.unitId;
    const vet = this.engine.getUnitVet(uid);
    const isTank = uid === 'tank';
    const cycle = (t * 1.5) % 1;
    return {
      id: -1,
      type: uid,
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
      isMoving: false,
      runPhase: 0,
      shootAnim: isAction && cycle < 0.38 ? 1 - cycle / 0.38 : 0,
      hitAnim: 0,
      bayonetAnim: isAction && uid === 'rifleman' && cycle < 0.35 ? 1 - cycle / 0.35 : 0,
      fireFlash: isAction && uid !== 'medic' && uid !== 'mortar' && cycle < 0.12 ? 0.12 : 0,
      hitFlash: 0,
      reloadTimer: 0,
      reloadTime: 0,
      crouchAmount: uid === 'sniper' ? 0.72 : 0,
      peekAmount: 1,
      suppressedTimer: 0,
      burnTimer: 0,
      adrenalineTimer: 0,
      aimAngle: uid === 'officer' && isAction ? -0.35 : 0,
      animSeed: 0,
      isTank,
    };
  }

  renderSilhouettePhase(ctx, w, h) {
    const item = this.results[this.revealIndex];
    const pal = this.getPalette(item.rarity);
    const t = this.phaseTime;
    const cx = w * 0.5;
    const floorY = h * 0.57;

    // 1. Pitch-dark dramatic spotlight room
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, w, h);

    // Overhead narrowing tension spotlight cone
    const coneW = Math.min(w * 0.34, 240) * (1.15 - t * 0.35);
    const spotGrad = ctx.createLinearGradient(cx, 0, cx, floorY + 40);
    spotGrad.addColorStop(0, `${pal.smoke}0.38)`);
    spotGrad.addColorStop(0.75, `${pal.smoke}0.16)`);
    spotGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spotGrad;
    ctx.beginPath();
    ctx.moveTo(cx - coneW * 0.25, 0);
    ctx.lineTo(cx + coneW * 0.25, 0);
    ctx.lineTo(cx + coneW, floorY + 40);
    ctx.lineTo(cx - coneW, floorY + 40);
    ctx.closePath();
    ctx.fill();

    // Glowing aura pulse behind silhouette
    const pulse = 0.65 + Math.sin(t * 22) * 0.2;
    const halo = ctx.createRadialGradient(cx, floorY - 58, 8, cx, floorY - 58, 175);
    halo.addColorStop(0, `${pal.smoke}${(0.55 * pulse).toFixed(2)})`);
    halo.addColorStop(0.5, `${pal.smoke}${(0.18 * pulse).toFixed(2)})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Dark pedestal floor line
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = pal.main;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 4, 110, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 2. Render pure-black silhouette onto offscreen canvas, then draw with glowing rim!
    const mock = this.buildMockUnit(item, t, false);
    const scale = mock.isTank ? 2.15 : 3.2;
    const sCtx = this.silCtx;
    sCtx.clearRect(0, 0, 360, 360);
    sCtx.save();
    sCtx.translate(180, 260);
    sCtx.scale(scale, scale);
    if (mock.isTank) {
      this.engine.renderer.drawTank(sCtx, mock, -mock.zOffset, false, t);
    } else {
      this.engine.renderer.drawStickman(sCtx, mock, -mock.zOffset, false, t);
    }
    sCtx.restore();

    // Tint entire unit solid pure black for silhouette mystery
    sCtx.save();
    sCtx.globalCompositeOperation = 'source-in';
    sCtx.fillStyle = '#05070b';
    sCtx.fillRect(0, 0, 360, 360);
    sCtx.restore();

    // Draw silhouette with intense rarity-colored rim glow & slight zoom-in tension
    const zoom = 0.92 + Math.min(1, t / 0.65) * 0.12;
    ctx.save();
    ctx.translate(cx, floorY + 4);
    ctx.scale(zoom, zoom);
    ctx.shadowColor = pal.main;
    ctx.shadowBlur = item.rarity === 'SSR' ? 32 : 22;
    ctx.drawImage(this.silCanvas, -180, -260);
    // Second pass for crisp neon rim
    ctx.shadowBlur = 10;
    ctx.drawImage(this.silCanvas, -180, -260);
    ctx.restore();

    // 3. Initial entry white flash fadeout (from landing) & pre-reveal build-up flash
    if (t < 0.18) {
      const f = 1 - t / 0.18;
      ctx.fillStyle = `rgba(255, 250, 232, ${(f * 0.8).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (t > 0.54) {
      const f = (t - 0.54) / 0.12;
      ctx.fillStyle = `rgba(255, 252, 240, ${Math.min(1, f).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  renderRevealPhase(ctx, w, h) {
    const item = this.results[this.revealIndex];
    const pal = this.getPalette(item.rarity);
    const t = this.phaseTime;
    const cx = w * 0.5;
    const floorY = h * 0.57;

    // 1. Rich rarity backdrop gradient
    const bg = ctx.createRadialGradient(cx, floorY - 60, 20, cx, floorY - 60, Math.max(w, h) * 0.78);
    bg.addColorStop(0, pal.bgBot);
    bg.addColorStop(0.55, pal.bgTop);
    bg.addColorStop(1, '#040609');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Rotating sunburst / searchlight rays behind the unit
    ctx.save();
    ctx.translate(cx, floorY - 60);
    ctx.rotate(t * (item.rarity === 'SSR' ? 0.36 : 0.2));
    const rayCount = item.rarity === 'SSR' ? 18 : 12;
    for (let i = 0; i < rayCount; i++) {
      ctx.rotate((Math.PI * 2) / rayCount);
      const rg = ctx.createLinearGradient(0, 0, 0, -Math.max(w, h) * 0.68);
      rg.addColorStop(0, item.rarity === 'SSR' ? 'rgba(250, 204, 21, 0.32)' : `${pal.smoke}0.24)`);
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-26, -Math.max(w, h) * 0.68);
      ctx.lineTo(26, -Math.max(w, h) * 0.68);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Central glowing halo
    const halo = ctx.createRadialGradient(cx, floorY - 52, 10, cx, floorY - 52, 230);
    halo.addColorStop(0, item.rarity === 'SSR' ? 'rgba(254, 240, 138, 0.48)' : `${pal.smoke}0.34)`);
    halo.addColorStop(0.55, `${pal.smoke}0.12)`);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // 4. Dark military stage floor + glowing landing ring
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#13161a');
    floorGrad.addColorStop(0.4, '#080a0d');
    floorGrad.addColorStop(1, '#030406');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY);

    ctx.strokeStyle = pal.main;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 4, 135, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 5. Full-color magnified live-animated unit striking signature pose!
    const mock = this.buildMockUnit(item, t, true);
    const popEase = Math.min(1, t / 0.28);
    const bounce = popEase < 1 ? 1.24 - popEase * 0.24 : 1;
    const baseScale = mock.isTank ? 2.15 : 3.2;

    ctx.save();
    ctx.translate(cx, floorY + 4);
    ctx.scale(baseScale * bounce, baseScale * bounce);
    if (mock.isTank) {
      this.engine.renderer.drawTank(ctx, mock, -mock.zOffset, false, t);
    } else {
      this.engine.renderer.drawStickman(ctx, mock, -mock.zOffset, false, t);
    }
    ctx.restore();

    // 6. Celebratory burst sparks
    for (const sp of this.sparks) {
      const a = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Initial reveal flash fadeout (0s -> 0.42s)
    if (t < 0.42) {
      const f = 1 - t / 0.42;
      ctx.fillStyle = `rgba(255, 250, 232, ${(f * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}

window.WWIIStick.GachaCinema = GachaCinema;
