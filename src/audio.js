window.WWIIStick = window.WWIIStick || {};

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmMuted = false;
    this.sensoryFxEnabled = localStorage.getItem('wwii_stick_sensory_v1') !== '0';
    this.heartbeatTimer = 0;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmTracks = [
      { id: 'prussian', name: '🎺 曲目 1：普魯士銅管進行曲', src: 'music/01_Prussian_Brass_March.mp3' },
      { id: 'resistance', name: '🥁 曲目 2：1930s 抗戰銅管進行曲', src: 'music/13_1930s_Resistance_Brass_March_120bpm.mp3.mp3' },
      { id: 'soviet_fury', name: '⭐ 曲目 3：蘇聯紅軍怒火突擊進行曲', src: 'music/14_Soviet_Fury_Attack_March_122bpm.mp3.mp3' },
      { id: 'showa_march', name: '⚔️ 曲目 4：太平洋帝國進行曲', src: 'music/15_Showa_Imperial_March_120bpm.mp3.mp3' },
      { id: 'wanli_wall', name: '🏯 曲目 5：萬里長城進行曲', src: 'music/March%20of%20the%20Wanli%20Wall%20-%20Track%201%20-%20Treblo.mp3' },
    ];
    this.bgmTrackIndex = 0;
    this.bgmManualLock = false;
    this.bgmAudio = null;
    this.pools = {};
    this.lastPlayed = {};
    this.initRealSfx();
  }

  getBGMTrackName() {
    const t = this.bgmTracks[this.bgmTrackIndex] || this.bgmTracks[0];
    return t ? t.name : '🎺 普魯士銅管進行曲';
  }

  cycleBGMTrack() {
    this.bgmManualLock = true;
    this.bgmTrackIndex = (this.bgmTrackIndex + 1) % this.bgmTracks.length;
    this.bgmMuted = false;
    this.stopBGM(false);
    this.startBGM();
    return this.getBGMTrackName();
  }

  toggleSensoryFx() {
    this.sensoryFxEnabled = !this.sensoryFxEnabled;
    try {
      localStorage.setItem('wwii_stick_sensory_v1', this.sensoryFxEnabled ? '1' : '0');
    } catch (_) {}
    return this.sensoryFxEnabled;
  }

  /**
   * Sensory Distortion Audio: Dynamic double-beat heartbeat ("lub-dub")
   * scaling smoothly from 72 BPM (stress 60%) up to 138 BPM (stress 98%).
   */
  updateStressAudio(stressPct, isManual, dt) {
    if (this.muted || !this.sensoryFxEnabled) return;
    const threshold = isManual ? 58 : 74;
    if (stressPct < threshold) {
      this.heartbeatTimer = 0.2;
      return;
    }
    const norm = Math.max(0, Math.min(1, (stressPct - threshold) / (100 - threshold)));
    const bpm = 72 + norm * 66; // 72 -> 138 BPM
    const period = 60 / bpm;
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = period;
      const vol = (isManual ? 0.085 : 0.042) * (0.45 + norm * 0.55);
      // Lub-dub double low-frequency thump
      this.playTone(64, 38, 0.09, 'sine', vol);
      setTimeout(() => {
        if (!this.muted && this.sensoryFxEnabled) {
          this.playTone(54, 32, 0.11, 'sine', vol * 0.78);
        }
      }, 135);
    }
  }

  /**
   * Gentle, non-harsh 3.6kHz temporary ear-ringing (tinnitus) on acute breakdown or close blast.
   */
  playTinnitus(intensity = 0.6) {
    if (this.muted || !this.sensoryFxEnabled) return;
    const now = performance.now();
    if (now - (this.lastPlayed.tinnitus || 0) < 3800) return;
    this.lastPlayed.tinnitus = now;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(3550, ctx.currentTime);
      const peakVol = Math.min(0.032, 0.028 * intensity);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(peakVol, ctx.currentTime + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 2.15);
    } catch (_) {}
  }

  toggleBGM() {
    this.bgmMuted = !this.bgmMuted;
    if (this.bgmMuted) {
      this.stopBGM();
    } else {
      this.startBGM();
    }
    return this.bgmMuted;
  }

  startBGM(theme = null) {
    if (this.bgmMuted || this.muted) return;
    if (theme && !this.bgmManualLock) {
      if (['stalingrad', 'kursk', 'snow', 'berlin', 'ruins'].includes(theme)) {
        this.bgmTrackIndex = 2; // Soviet Fury Attack March
      } else if (['jungle', 'pacific', 'volcano', 'island', 'toxic'].includes(theme)) {
        this.bgmTrackIndex = 3; // Showa Imperial March
      } else if (['bridge', 'mountain', 'armor', 'fortress'].includes(theme)) {
        this.bgmTrackIndex = 4; // March of the Wanli Wall
      } else if (['blitz', 'airraid', 'city', 'caen', 'shanghai_night'].includes(theme)) {
        this.bgmTrackIndex = theme === 'shanghai_night' ? 4 : 1; // March of the Wanli Wall / 1930s Resistance March
      } else if (theme === 'shanghai_night') {
        // 1937 Shanghai night rain drizzle & distant Suzhou Creek war rumble
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.7;
        gain.gain.value = 0.036;
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 0.012;
      } else {
        this.bgmTrackIndex = 0; // Prussian Brass March
      }
    }
    const track = this.bgmTracks[this.bgmTrackIndex] || this.bgmTracks[0];
    if (track && track.src) {
      try {
        if (this.bgmAudio && this.bgmAudio.dataset.trackId === track.id && !this.bgmAudio.paused) {
          return;
        }
        if (this.bgmAudio) {
          this.bgmAudio.pause();
          this.bgmAudio.currentTime = 0;
        }
        const a = new Audio(track.src);
        a.dataset.trackId = track.id;
        a.loop = true;
        a.volume = 0.3;
        this.bgmAudio = a;
        const p = a.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return;
      } catch (_) {}
    }
    if (this.bgmTimer) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // Classic WWII marching cadence (16th-note grid at ~108 BPM -> ~138ms/step)
    const snarePattern = [1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0];
    const bassNotes = [73.42, 73.42, 65.41, 58.27]; // D2, D2, C2, Bb1 (heroic D minor march)
    const brassChords = [
      [146.83, 174.61, 220.0], // Dm
      [130.81, 164.81, 196.0], // C
      [116.54, 146.83, 174.61], // Bb
      [110.0, 146.83, 164.81], // A sus/m
    ];

    this.bgmTimer = setInterval(() => {
      if (this.muted || this.bgmMuted) return;
      const c = this.ensureCtx();
      if (!c || c.state !== 'running') return;
      const step = this.bgmStep % 16;
      const bar = Math.floor(this.bgmStep / 16) % 4;
      this.bgmStep++;

      // Deep war-drum kick on beats 0 & 8
      if (step === 0 || step === 8) {
        this.playTone(92, 42, 0.16, 'sine', 0.08);
      }

      // Marching snare brush hits
      if (snarePattern[step]) {
        const accent = step === 0 || step === 4 || step === 12 ? 0.032 : 0.018;
        this.playNoise(0.055, 2400, accent, 'highpass');
      }

      // Low brass march chord on bar start
      if (step === 0) {
        const root = bassNotes[bar];
        this.playTone(root, root, 0.85, 'triangle', 0.055);
        for (const freq of brassChords[bar]) {
          this.playTone(freq, freq, 0.95, 'sawtooth', 0.012);
        }
      }

      // Occasional distant muffled artillery rumble ambience
      if (step === 10 && Math.random() < 0.28) {
        this.playNoise(0.55, 210, 0.06, 'lowpass');
      }
    }, 145);
  }

  stopBGM(stopAmb = true) {
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch (_) {}
    }
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (stopAmb) this.stopAmbience();
  }

  startAmbience(theme = 'ruins') {
    this.stopAmbience();
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03; // Soft pink/brown noise bed
        lastOut = data[i];
        data[i] *= 2.4;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();

      if (theme === 'beach' || theme === 'dunkirk') {
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        gain.gain.value = 0.048;
        lfo.frequency.value = 0.16; // Slow ocean surf swell
        lfoGain.gain.value = 0.024;
      } else if (theme === 'snow' || theme === 'stalingrad' || theme === 'abbey') {
        filter.type = 'bandpass';
        filter.frequency.value = 620;
        filter.Q.value = 2.2;
        gain.gain.value = 0.042;
        lfo.frequency.value = 0.24; // Howling winter wind gusts
        lfoGain.gain.value = 0.022;
      } else if (theme === 'desert' || theme === 'kursk') {
        filter.type = 'bandpass';
        filter.frequency.value = 460;
        filter.Q.value = 1.4;
        gain.gain.value = 0.036;
        lfo.frequency.value = 0.2;
        lfoGain.gain.value = 0.016;
      } else if (theme === 'plague') {
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        gain.gain.value = 0.045;
        lfo.frequency.value = 0.12;
        lfoGain.gain.value = 0.014;
      } else if (theme === 'shanghai_night') {
        // 1937 Shanghai night rain drizzle & distant Suzhou Creek war rumble
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.7;
        gain.gain.value = 0.036;
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 0.012;
      } else {
        // Urban ruins / Berlin / Warsaw / Volcano / Blitz: deep muffled war-front rumble
        filter.type = 'lowpass';
        filter.frequency.value = 220;
        gain.gain.value = 0.05;
        lfo.frequency.value = 0.28;
        lfoGain.gain.value = 0.018;
      }

      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      lfo.start();
      this.ambienceNodes = { src, lfo, gain };
    } catch (_) {}
  }

  stopAmbience() {
    if (!this.ambienceNodes) return;
    try {
      this.ambienceNodes.src.stop();
      this.ambienceNodes.lfo.stop();
      this.ambienceNodes.gain.disconnect();
    } catch (_) {}
    this.ambienceNodes = null;
  }

  playCritHit() {
    if (this.muted) return;
    const now = performance.now();
    if (now - (this.lastPlayed.crit || 0) < 75) return;
    this.lastPlayed.crit = now;
    // Crisp metallic headshot/crit confirmation ping + snappy punch
    this.playTone(1380, 1960, 0.075, 'triangle', 0.075);
    this.playNoise(0.045, 3200, 0.06, 'highpass');
  }

  playBunkerAlarm() {
    if (this.muted) return;
    const now = performance.now();
    if (now - (this.lastPlayed.alarm || 0) < 6500) return;
    this.lastPlayed.alarm = now;
    // WWII low-HP bunker warning klaxon double-pulse
    this.playTone(440, 390, 0.22, 'sawtooth', 0.045);
    setTimeout(() => this.playTone(440, 390, 0.22, 'sawtooth', 0.045), 280);
  }

  playReloadClick() {
    if (this.muted) return;
    if (this.playSample('reload', 0.85)) return;
    this.playTone(680, 1020, 0.045, 'square', 0.04);
    setTimeout(() => this.playTone(920, 1280, 0.04, 'triangle', 0.045), 65);
  }

  playPaperTurn() {
    if (this.muted) return;
    // Crisp vintage newspaper put-down & pick-up paper rustle
    this.playNoise(0.16, 1750, 0.09, 'bandpass');
    setTimeout(() => this.playNoise(0.18, 2200, 0.075, 'bandpass'), 190);
  }

  // --- 2.5D Stealth Authentic Foley & Acoustic SFX ---
  playDoorOpen(quiet = false) {
    if (this.muted) return;
    const vol = quiet ? 0.045 : 0.11;
    // Latch click
    this.playSample('click', quiet ? 0.45 : 0.9);
    // Creaking wooden/iron hinge sweep
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + 0.04;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(quiet ? 260 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(quiet ? 410 : 520, now + (quiet ? 0.34 : 0.19));
    osc.frequency.exponentialRampToValueAtTime(quiet ? 310 : 165, now + (quiet ? 0.5 : 0.28));
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 820;
    flt.Q.value = 5.5;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (quiet ? 0.52 : 0.3));
    osc.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (quiet ? 0.55 : 0.34));
    if (!quiet) {
      // Heavy wooden thud when kicked/pushed open fast
      setTimeout(() => this.playTone(95, 38, 0.12, 'sine', 0.14), 190);
    }
  }

  playFootstep(wet = false, crouched = false) {
    if (this.muted) return;
    const now = performance.now();
    const gap = crouched ? 320 : 210;
    if (now - (this.lastPlayed.step || 0) < gap) return;
    this.lastPlayed.step = now;
    if (wet) {
      const v = crouched ? 0.045 : 0.11;
      this.playNoise(0.11, 1900 + Math.random() * 500, v, 'bandpass');
      this.playTone(220, 120, 0.06, 'sine', v * 0.45);
    } else {
      const v = crouched ? 0.025 : 0.062;
      this.playNoise(0.045, 760 + Math.random() * 280, v, 'bandpass');
      this.playTone(115 + Math.random() * 20, 55, 0.035, 'triangle', v * 0.7);
    }
  }

  playStoneHit() {
    if (this.muted) return;
    this.playNoise(0.04, 2600, 0.09, 'highpass');
    this.playTone(980, 420, 0.055, 'triangle', 0.08);
    setTimeout(() => this.playTone(1140, 610, 0.035, 'triangle', 0.045), 95);
  }

  playCasingClink() {
    if (this.muted) return;
    this.playTone(3400 + Math.random() * 500, 2900, 0.035, 'sine', 0.03);
  }

  playRicochet() {
    if (this.muted) return;
    this.playTone(1950 + Math.random() * 400, 680, 0.14, 'sawtooth', 0.04);
    this.playNoise(0.06, 3100, 0.055, 'highpass');
  }

  playGlassBreak() {
    if (this.muted) return;
    this.playNoise(0.18, 4200, 0.13, 'highpass');
    this.playTone(2800, 1600, 0.09, 'triangle', 0.06);
    setTimeout(() => this.playNoise(0.12, 5100, 0.08, 'highpass'), 70);
  }

  playRoll() {
    if (this.muted) return;
    this.playNoise(0.24, 520, 0.095, 'lowpass');
    this.playTone(110, 48, 0.16, 'sine', 0.08);
  }

  playFuseTick() {
    if (this.muted) return;
    this.playTone(1250, 900, 0.025, 'square', 0.045);
  }

  /**
   * Dimension 5 (SSR Collector Audio Signature):
   * Layered zero-footprint WebAudio accents so every SSR feels unmistakably distinct.
   */
  playSsrSkinSound(skinId, eventType = 'shoot') {
    if (this.muted || !skinId) return;
    const now = performance.now();
    const key = `ssr_${skinId}_${eventType}`;
    const minGap = eventType === 'spawn' ? 350 : 110;
    if (now - (this.lastPlayed[key] || 0) < minGap) return;
    this.lastPlayed[key] = now;

    if (skinId === 'ija_elite') {
      if (eventType === 'spawn' || eventType === 'melee') {
        // Crisp metallic katana draw/slash ring
        this.playTone(2200, 3900, 0.09, 'triangle', 0.055);
        this.playNoise(0.06, 4200, 0.04, 'highpass');
      }
    } else if (skinId === 'white_death') {
      if (eventType === 'shoot') {
        // Cold muffled arctic crack + icy wind whisper
        this.playTone(520, 190, 0.08, 'sine', 0.05);
        this.playNoise(0.1, 2800, 0.035, 'bandpass');
      } else if (eventType === 'spawn') {
        this.playNoise(0.22, 1600, 0.05, 'bandpass');
      }
    } else if (skinId === 'soviet_ppsh') {
      if (eventType === 'shoot') {
        // High-RPM crisp metallic bolt snap
        this.playTone(940, 620, 0.03, 'square', 0.025);
      } else if (eventType === 'spawn') {
        this.playTone(220, 330, 0.14, 'sawtooth', 0.04);
      }
    } else if (skinId === 'ger_officer') {
      if (eventType === 'spawn') {
        // Real flare launch + officer whistle
        this.playSample('flare', 0.85);
        this.playTone(1760, 2093, 0.14, 'sine', 0.048);
      } else if (eventType === 'shoot') {
        this.playSample('pistol', 0.9);
      }
    } else if (skinId === 'obsidian_flamer') {
      if (eventType === 'spawn' || eventType === 'shoot') {
        this.playSample('flame', 0.85, 260);
        this.playTone(140, 95, 0.12, 'sawtooth', 0.035);
      }
    } else if (skinId === 'sas_phantom') {
      if (eventType === 'shoot') {
        // Authentic tactical suppressed gunshot!
        if (!this.playSample('suppressed', 0.95)) {
          this.playTone(460, 170, 0.045, 'sine', 0.042);
        }
      } else if (eventType === 'spawn') {
        this.playNoise(0.18, 950, 0.055, 'lowpass');
      }
    } else if (skinId === 'scottish_piper') {
      if (eventType === 'spawn') {
        // Resonant Highland Bagpipe fifth drone chord!
        this.playTone(220, 220, 0.34, 'triangle', 0.05);
        this.playTone(330, 330, 0.34, 'triangle', 0.04);
        this.playTone(440, 494, 0.28, 'sine', 0.04);
      }
    } else if (skinId === 'soviet_ptrd') {
      if (eventType === 'shoot') {
        // Thunderous 14.5mm anti-tank sub-punch + giant brass casing clink!
        this.playTone(125, 36, 0.2, 'sine', 0.095);
        this.playNoise(0.16, 480, 0.075, 'lowpass');
        setTimeout(() => this.playTone(1950, 2600, 0.05, 'triangle', 0.035), 110);
      } else if (eventType === 'spawn') {
        this.playTone(160, 95, 0.16, 'triangle', 0.055);
      }
    } else if (skinId === 'ger_tiger_007') {
      if (eventType === 'shoot') {
        // Legendary 88mm KwK 36 deep sub-bass cannon boom + metallic breech echo!
        this.playTone(92, 28, 0.28, 'sine', 0.11);
        this.playNoise(0.24, 340, 0.095, 'lowpass');
        setTimeout(() => this.playTone(680, 420, 0.06, 'triangle', 0.03), 130);
      } else if (eventType === 'spawn') {
        // Heavy Maybach V12 engine rev rumble
        this.playTone(75, 110, 0.26, 'sawtooth', 0.05);
      }
    }
  }

  initRealSfx() {
    const manifest = {
      rifle: { src: 'assets/sfx/rifle.mp3', voices: 6, volume: 0.34, minInterval: 55, pitchJitter: 0.08 },
      garand_ping: { src: 'assets/sfx/garand_ping.mp3', voices: 3, volume: 0.42, minInterval: 90, pitchJitter: 0.03 },
      smg: { src: 'assets/sfx/smg.mp3', voices: 8, volume: 0.24, minInterval: 42, pitchJitter: 0.1 },
      mg: { src: 'assets/sfx/mg.mp3', voices: 6, volume: 0.34, minInterval: 48, pitchJitter: 0.08 },
      shotgun: { src: 'assets/sfx/shotgun.mp3', voices: 4, volume: 0.46, minInterval: 80, pitchJitter: 0.07 },
      pistol: { src: 'assets/sfx/pistol.mp3', voices: 5, volume: 0.34, minInterval: 60, pitchJitter: 0.08 },
      suppressed: { src: 'assets/sfx/suppressed.mp3', voices: 5, volume: 0.38, minInterval: 55, pitchJitter: 0.06 },
      sniper: { src: 'assets/sfx/sniper.mp3', voices: 4, volume: 0.46, minInterval: 90, pitchJitter: 0.05 },
      at_rifle: { src: 'assets/sfx/at_rifle.mp3', voices: 4, volume: 0.52, minInterval: 100, pitchJitter: 0.05 },
      rocket: { src: 'assets/sfx/rocket.mp3', voices: 4, volume: 0.44, minInterval: 100, pitchJitter: 0.06 },
      mortar: { src: 'assets/sfx/mortar.mp3', voices: 4, volume: 0.45, minInterval: 120, pitchJitter: 0.06 },
      grenade_throw: { src: 'assets/sfx/grenade_throw.mp3', voices: 4, volume: 0.42, minInterval: 90, pitchJitter: 0.08 },
      tank_cannon: { src: 'assets/sfx/tank_cannon.mp3', voices: 4, volume: 0.52, minInterval: 110, pitchJitter: 0.07 },
      explosion_small: { src: 'assets/sfx/tank_cannon.mp3', voices: 5, volume: 0.4, minInterval: 70, pitchJitter: 0.12 },
      explosion_big: { src: 'assets/sfx/explosion_big.mp3', voices: 5, volume: 0.56, minInterval: 90, pitchJitter: 0.1 },
      flame: { src: 'assets/sfx/flame.mp3', voices: 3, volume: 0.24, minInterval: 140, pitchJitter: 0.1 },
      bayonet: { src: 'assets/sfx/bayonet.mp3', voices: 4, volume: 0.35, minInterval: 70, pitchJitter: 0.08 },
      katana: { src: 'assets/sfx/katana.mp3', voices: 4, volume: 0.44, minInterval: 70, pitchJitter: 0.07 },
      melee: { src: 'assets/sfx/melee.mp3', voices: 4, volume: 0.34, minInterval: 70, pitchJitter: 0.1 },
      reload: { src: 'assets/sfx/reload.mp3', voices: 4, volume: 0.34, minInterval: 80, pitchJitter: 0.05 },
      flare: { src: 'assets/sfx/flare.mp3', voices: 3, volume: 0.38, minInterval: 180, pitchJitter: 0.05 },
      heal: { src: 'assets/sfx/heal.mp3', voices: 3, volume: 0.28, minInterval: 180, pitchJitter: 0.05 },
      whistle: { src: 'assets/sfx/whistle.wav', voices: 2, volume: 0.3, minInterval: 400, pitchJitter: 0.04 },
      click: { src: 'assets/sfx/click.mp3', voices: 4, volume: 0.28, minInterval: 35, pitchJitter: 0.04 },
    };

    for (const [key, cfg] of Object.entries(manifest)) {
      const nodes = [];
      for (let i = 0; i < cfg.voices; i++) {
        const a = new Audio(cfg.src);
        a.preload = 'auto';
        a.volume = cfg.volume;
        a._failed = false;
        a.addEventListener('error', () => {
          a._failed = true;
        });
        nodes.push(a);
      }
      this.pools[key] = {
        nodes,
        idx: 0,
        volume: cfg.volume,
        minInterval: cfg.minInterval,
        pitchJitter: cfg.pitchJitter,
      };
    }
  }

  playSample(key, volScale = 1, maxDurationMs = 0) {
    if (this.muted) return true;
    const pool = this.pools[key];
    if (!pool) return false;

    const now = performance.now();
    if (this.lastPlayed[key] && now - this.lastPlayed[key] < pool.minInterval) {
      return true; // rate-limited cleanly so battlefield never clips
    }

    const node = pool.nodes[pool.idx];
    pool.idx = (pool.idx + 1) % pool.nodes.length;
    if (!node || node._failed) return false;

    this.lastPlayed[key] = now;
    try {
      node.pause();
      node.currentTime = 0;
      node.volume = Math.max(0, Math.min(1, pool.volume * volScale));
      if (pool.pitchJitter) {
        node.playbackRate = 1 + (Math.random() - 0.5) * 2 * pool.pitchJitter;
      }
      const p = node.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
      if (maxDurationMs > 0) {
        setTimeout(() => {
          if (!node.paused && node.currentTime * 1000 >= maxDurationMs - 20) {
            node.pause();
          }
        }, maxDurationMs);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopBGM();
    return this.muted;
  }

  playTone(freq, endFreq, duration, type = 'triangle', volume = 0.12) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration, filterFreq = 1200, volume = 0.14, filterType = 'lowpass') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.45));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  playShoot(type) {
    if (this.muted) return;
    // Supports BOTH projectile types AND all 19 unit IDs with dedicated real firearm MP3s!
    switch (type) {
      case 'bullet':
      case 'rifleman':
      case 'conscript':
        if (this.playSample('rifle')) return;
        this.playNoise(0.09, 2200, 0.08, 'bandpass');
        this.playTone(220, 70, 0.06, 'sawtooth', 0.05);
        break;
      case 'smg':
      case 'assault':
      case 'scout':
        if (this.playSample('smg')) return;
        this.playNoise(0.055, 2800, 0.05, 'bandpass');
        break;
      case 'mg':
        if (this.playSample('mg')) return;
        if (this.playSample('smg')) return;
        this.playNoise(0.07, 1900, 0.08, 'bandpass');
        break;
      case 'shotgunner':
      case 'shotgun':
        if (this.playSample('shotgun')) return;
        this.playNoise(0.16, 1200, 0.14, 'lowpass');
        break;
      case 'officer':
      case 'radio_op':
      case 'bugler':
      case 'pistol':
        if (this.playSample('pistol')) return;
        if (this.playSample('rifle')) return;
        this.playNoise(0.07, 2600, 0.07, 'bandpass');
        break;
      case 'commando':
      case 'suppressed':
        if (this.playSample('suppressed')) return;
        this.playTone(460, 170, 0.045, 'sine', 0.05);
        break;
      case 'sniper':
        if (this.playSample('sniper')) return;
        this.playNoise(0.18, 3200, 0.14, 'highpass');
        this.playTone(340, 55, 0.12, 'sawtooth', 0.09);
        break;
      case 'at_rifle':
        if (this.playSample('at_rifle')) return;
        if (this.playSample('sniper')) return;
        this.playNoise(0.22, 1600, 0.16, 'lowpass');
        break;
      case 'rocket':
      case 'bazooka':
        if (this.playSample('rocket')) return;
        this.playNoise(0.24, 900, 0.12, 'bandpass');
        this.playTone(160, 290, 0.18, 'sawtooth', 0.06);
        break;
      case 'shell':
      case 'tank':
        if (this.playSample('tank_cannon')) return;
        this.playNoise(0.32, 650, 0.2, 'lowpass');
        this.playTone(130, 35, 0.26, 'triangle', 0.16);
        break;
      case 'melee':
      case 'engineer':
        if (this.playSample('melee')) return;
        this.playTone(240, 120, 0.06, 'square', 0.05);
        break;
      case 'flame':
      case 'flamethrower':
        if (this.playSample('flame', 1, 260)) return;
        this.playNoise(0.14, 700, 0.06, 'bandpass');
        break;
      case 'grenadier':
        if (this.playSample('grenade_throw')) return;
        this.playNoise(0.12, 1400, 0.08, 'bandpass');
        break;
      case 'mortar':
        if (this.playSample('mortar')) return;
        this.playTone(165, 65, 0.18, 'sine', 0.13);
        this.playNoise(0.12, 480, 0.09, 'lowpass');
        break;
      case 'medic':
      case 'heal':
        this.playHeal();
        break;
      default:
        if (this.playSample('rifle')) return;
        this.playNoise(0.08, 2200, 0.07, 'bandpass');
        break;
    }
  }

  playHeal() {
    if (this.muted) return;
    if (this.playSample('heal', 1, 380)) return;
    this.playTone(520, 740, 0.12, 'sine', 0.06);
  }

  playWhistle() {
    if (this.muted) return;
    if (this.playSample('whistle', 1, 550)) return;
    this.playTone(2150, 2320, 0.22, 'sine', 0.05);
  }

  playExplosion(big = false) {
    if (this.muted) return;
    if (this.playSample(big ? 'explosion_big' : 'explosion_small')) return;
    this.playNoise(big ? 0.5 : 0.3, big ? 550 : 850, big ? 0.26 : 0.16, 'lowpass');
    this.playTone(big ? 95 : 120, 28, big ? 0.4 : 0.22, 'sine', big ? 0.2 : 0.12);
  }

  playFlagCapture(ally) {
    if (this.muted) return;
    if (ally) {
      this.playTone(440, 440, 0.1, 'triangle', 0.09);
      setTimeout(() => this.playTone(587, 587, 0.14, 'triangle', 0.09), 90);
    } else {
      this.playTone(311, 233, 0.18, 'sawtooth', 0.07);
    }
  }

  playClick() {
    if (this.muted) return;
    if (this.playSample('click')) return;
    this.playTone(520, 380, 0.04, 'triangle', 0.05);
  }

  playGarandPing() {
    if (this.muted) return;
    if (this.playSample('garand_ping')) return;
    // Classic M1 Garand en-bloc clip metallic ping
    this.playTone(2350, 2320, 0.32, 'sine', 0.055);
    this.playTone(3580, 3520, 0.24, 'triangle', 0.03);
  }

  playBayonet() {
    if (this.muted) return;
    if (this.playSample('bayonet')) return;
    this.playNoise(0.08, 3400, 0.09, 'highpass');
    this.playTone(360, 140, 0.09, 'sawtooth', 0.07);
  }

  playKatanaSlash() {
    if (this.muted) return;
    if (this.playSample('katana')) return;
    // Crisp Japanese Katana unsheathe shimmer + high-velocity blade slash whoosh
    this.playTone(2600, 920, 0.14, 'sine', 0.065);
    this.playTone(4100, 1850, 0.11, 'triangle', 0.04);
    this.playNoise(0.14, 3800, 0.11, 'bandpass');
  }

  playRadioBeep(urgent = false) {
    if (this.muted) return;
    // Classic WWII field radio static + Morse telegraph chirp
    this.playNoise(0.08, 2600, 0.04, 'bandpass');
    const freq = urgent ? 1280 : 980;
    this.playTone(freq, freq, 0.06, 'sine', 0.055);
    setTimeout(() => this.playTone(freq, freq, 0.055, 'sine', 0.05), 85);
    if (urgent) {
      setTimeout(() => this.playTone(freq * 1.15, freq * 1.15, 0.11, 'sine', 0.06), 165);
    }
  }

  playResult(win) {
    if (win) {
      [440, 554, 659, 880].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, f, 0.18, 'triangle', 0.11), idx * 110);
      });
    } else {
      [330, 293, 246, 196].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, f, 0.22, 'sawtooth', 0.09), idx * 140);
      });
    }
  }

  playGachaAirdrop(rarity) {
    if (this.muted) return;
    // 1. C-47 twin-engine propeller rumble & night wind (0s -> 1.4s)
    this.playTone(68, 76, 1.45, 'sawtooth', 0.045);
    this.playTone(102, 114, 1.35, 'triangle', 0.035);
    this.playNoise(1.5, 480, 0.05, 'lowpass');

    // 2. Parachute canopy snap open at 0.55s
    setTimeout(() => {
      if (this.muted) return;
      this.playNoise(0.14, 1750, 0.09, 'bandpass');
      this.playTone(180, 95, 0.14, 'triangle', 0.07);
    }, 550);

    // 3. Signal flare ignition & rarity color-turn burst at 1.05s!
    setTimeout(() => {
      if (this.muted) return;
      this.playNoise(0.22, 2400, 0.07, 'bandpass');
      if (rarity === 'SSR') {
        this.playTone(115, 52, 0.45, 'triangle', 0.14);
        [587.3, 880, 1174.7, 1480].forEach((f, i) => {
          setTimeout(() => this.playTone(f, f * 1.02, 0.42, 'triangle', 0.085), i * 45);
        });
        setTimeout(() => this.playTone(1760, 1760, 0.55, 'sine', 0.06), 140);
      } else if (rarity === 'SR') {
        this.playTone(140, 70, 0.3, 'triangle', 0.1);
        [493.9, 740, 987.8].forEach((f, i) => {
          setTimeout(() => this.playTone(f, f * 1.01, 0.34, 'triangle', 0.075), i * 50);
        });
      } else if (theme === 'shanghai_night') {
        // 1937 Shanghai night rain drizzle & distant Suzhou Creek war rumble
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.7;
        gain.gain.value = 0.036;
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 0.012;
      } else {
        [440, 659.3].forEach((f, i) => {
          setTimeout(() => this.playTone(f, f, 0.25, 'sine', 0.065), i * 55);
        });
      }
    }, 1050);

    // 4. Paratrooper touchdown thud at 2.12s
    setTimeout(() => {
      if (this.muted) return;
      this.playTone(130, 38, 0.36, 'sine', 0.15);
      this.playNoise(0.26, 680, 0.09, 'lowpass');
    }, 2120);
  }

  playUnitSignature(unitId) {
    if (this.muted) return;
    switch (unitId) {
      case 'sniper':
        this.playShoot('sniper');
        break;
      case 'tank':
        this.playShoot('shell');
        break;
      case 'flamer':
        this.playShoot('flame');
        break;
      case 'bazooka':
        this.playShoot('rocket');
        break;
      case 'mortar':
        this.playShoot('mortar');
        break;
      case 'mg':
        this.playShoot('mg');
        setTimeout(() => this.playShoot('mg'), 95);
        setTimeout(() => this.playShoot('mg'), 190);
        break;
      case 'smg':
        this.playShoot('smg');
        setTimeout(() => this.playShoot('smg'), 85);
        break;
      case 'officer':
        this.playWhistle();
        break;
      case 'medic':
        this.playHeal();
        break;
      case 'rifleman':
        this.playGarandPing();
        break;
      case 'shotgunner':
        this.playShoot('sniper');
        this.playExplosion(false);
        break;
      case 'radio_op':
        // WWII Morse code radio signal beep-beep-dash
        this.playTone(980, 980, 0.08, 'sine', 0.08);
        setTimeout(() => this.playTone(980, 980, 0.08, 'sine', 0.08), 110);
        setTimeout(() => this.playTone(980, 980, 0.2, 'sine', 0.08), 220);
        break;
      case 'commando':
        // Rapid silenced Sten SMG triple burst
        this.playTone(320, 120, 0.06, 'triangle', 0.07);
        setTimeout(() => this.playTone(320, 120, 0.06, 'triangle', 0.07), 75);
        setTimeout(() => this.playTone(320, 120, 0.06, 'triangle', 0.07), 150);
        break;
      default:
        this.playBayonet();
        break;
    }
  }

  playBreakdown(state) {
    if (this.muted) return;
    if (state === 'berserk') {
      // Heavy low brass war-roar + metallic punch
      this.playTone(130, 195, 0.24, 'sawtooth', 0.09);
      setTimeout(() => this.playTone(195, 260, 0.28, 'sawtooth', 0.08), 110);
    } else if (state === 'panic') {
      // Sharp anxious falling alarm chirp
      this.playTone(720, 420, 0.14, 'triangle', 0.08);
      setTimeout(() => this.playTone(640, 340, 0.18, 'triangle', 0.07), 120);
    } else if (state === 'freeze') {
      // Eerie quiet tinnitus ring (Thousand-Yard Stare)
      this.playTone(1680, 1620, 0.42, 'sine', 0.045);
    } else {
      // Cold focus crisp chime
      this.playTone(880, 1320, 0.18, 'sine', 0.06);
    }
  }

  playGachaReveal(rarity) {
    if (this.muted) return;
    if (rarity === 'SSR') {
      this.playTone(146.8, 73.4, 0.42, 'triangle', 0.14);
      [587.3, 740, 880, 1174.7, 1480].forEach((f, i) => {
        setTimeout(() => this.playTone(f, f, 0.38, 'triangle', 0.095), i * 65);
      });
      setTimeout(() => this.playTone(1760, 1760, 0.55, 'sine', 0.055), 260);
    } else if (rarity === 'SR') {
      this.playTone(164.8, 98, 0.28, 'triangle', 0.1);
      [493.9, 659.3, 987.8].forEach((f, i) => {
        setTimeout(() => this.playTone(f, f, 0.28, 'triangle', 0.08), i * 60);
      });
    } else {
      [440, 659.3].forEach((f, i) => {
        setTimeout(() => this.playTone(f, f, 0.2, 'sine', 0.07), i * 55);
      });
    }
  }

  playStampSlam(rarity) {
    if (this.muted) return;
    // Heavy vintage rubber stamp impact thud on wooden desk
    this.playTone(135, 42, 0.14, 'triangle', 0.22);
    this.playNoise(0.09, 950, 0.14, 'lowpass');
    // Subtle rarity chime right after the stamp lands
    setTimeout(() => this.playGachaReveal(rarity || 'R'), 110);
  }
}

window.WWIIStick.SoundManager = SoundManager;
