window.WWIIStick = window.WWIIStick || {};

window.WWIIStick.STORY_SCENES = {
  1: {
    date: '1944年6月6日 • 06:30',
    location: '法國諾曼第 • 奧馬哈灘頭',
    theme: 'beach',
    lines: [
      '「全體注意！還有十秒搶灘，拉下登陸艇前門！」',
      '敵軍已在灘頭築起塹壕與碉堡，火力網封鎖了整片海岸。',
      '奪下前線戰略旗幟、建立補給線，撕開歐陸防線的第一道缺口！',
    ],
  },
  2: {
    date: '1944年7月9日 • 17:45',
    location: '法國卡昂 • 殘破市區',
    theme: 'ruins',
    lines: [
      '我們突破了灘頭，但前方的卡昂城已化為斷壁殘垣。',
      '偵察兵回報：廢墟高處埋伏了敵軍狙擊手與重機槍陣地。',
      '善用塹壕掩體與突擊兵推進，別讓弟兄暴露在開闊地帶！',
    ],
  },
  3: {
    date: '1944年12月18日 • 05:20',
    location: '比利時阿登森林 • 寒冬防線',
    theme: 'snow',
    lines: [
      '大雪覆蓋了整片森林，敵軍趁著暴風雪發動猛烈反撲。',
      '反裝甲火箭筒小組已投入前線，雙方為爭奪中央據點展開拉鋸。',
      '架起戰壕重機槍壓制敵軍衝鋒，死守這條雪線！',
    ],
  },
  4: {
    date: '1945年3月7日 • 14:10',
    location: '德國萊茵河西岸 • 裝甲走廊',
    theme: 'armor',
    lines: [
      '大地正在震動——敵軍裝甲師團的中型戰車正朝我方陣地壓境！',
      '普通步槍無法穿透厚重裝甲，必須立刻部署火箭筒兵與己方戰車抗衡。',
      '跨過這道防線，前方就是敵軍的核心腹地！',
    ],
  },
  5: {
    date: '1945年4月30日 • 19:55',
    location: '柏林外圍 • 敵軍總司令部',
    theme: 'berlin',
    lines: [
      '防空探照燈劃破火紅的夜空，漫長的戰役終於迎來最終章。',
      '敵軍傾巢而出，連傳說中的「鼠式」超重型戰車也正死守總部碉堡。',
      '呼叫砲兵轟炸與傘兵空降——全軍突擊，徹底摧毀敵方中樞！',
    ],
  },
  6: {
    date: '1942年10月23日 • 15:10',
    location: '北非埃及 • 阿拉曼沙漠戰線',
    theme: 'desert',
    lines: [
      '狂風捲起漫天黃沙，開闊的撒哈拉沙漠幾乎沒有天然掩體。',
      '敵軍非洲軍團的沙漠虎式戰車已在遠方沙丘集結，隨時準備突襲。',
      '趁沙塵暴掩護逼近敵陣，奪下中央綠洲據點、擊潰沙漠裝甲師！',
    ],
  },
  7: {
    date: '1942年11月19日 • 07:40',
    location: '東線蘇聯 • 史達林格勒工業廢墟',
    theme: 'stalingrad',
    lines: [
      '整座工業城已化為冰雪與焦土，每一堵斷牆背後都藏著致命狙擊手。',
      '情報指出敵方重甲噴火督戰官正在廢墟深處焚毀我方前哨。',
      '一步不退！善用狙擊優勢與反裝甲火力，奪回這座英雄之城！',
    ],
  },
};

class CutscenePlayer {
  constructor(sound) {
    this.sound = sound;
    this.overlay = document.getElementById('cutscene-overlay');
    this.canvas = document.getElementById('cutscene-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.dateEl = document.getElementById('cutscene-date');
    this.locEl = document.getElementById('cutscene-location');
    this.textEl = document.getElementById('cutscene-text');
    this.progressEl = document.getElementById('cutscene-progress-fill');
    this.skipBtn = document.getElementById('btn-cutscene-skip');
    this.nextBtn = document.getElementById('btn-cutscene-next');

    this.active = false;
    this.rafId = null;
    this.scene = null;
    this.lineIndex = 0;
    this.lineTimer = 0;
    this.totalTime = 0;
    this.lineDuration = 3.4;
    this.shake = 0;
    this.flash = 0;
    this.nextBlastAt = 1.1;
    this.blasts = [];
    this.onDone = null;

    this.snowflakes = Array.from({ length: 85 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 1.2 + Math.random() * 2.4,
      v: 0.08 + Math.random() * 0.16,
    }));

    this.embers = Array.from({ length: 35 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: 0.05 + Math.random() * 0.1,
      s: 1.2 + Math.random() * 2,
    }));

    this.bindEvents();
  }

  bindEvents() {
    this.skipBtn.addEventListener('click', () => this.finish());
    this.nextBtn.addEventListener('click', () => this.advanceLine());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.canvas || e.target.classList.contains('cutscene-subtitles')) {
        this.advanceLine();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        this.finish();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.advanceLine();
      }
    });
  }

  play(levelId, onDone) {
    const story = window.WWIIStick.STORY_SCENES[levelId] || window.WWIIStick.STORY_SCENES[1];
    this.scene = story;
    this.onDone = onDone;
    this.active = true;
    this.lineIndex = 0;
    this.lineTimer = 0;
    this.totalTime = 0;
    this.shake = 6;
    this.flash = 0.25;
    this.nextBlastAt = 1.2;
    this.blasts = [];

    this.dateEl.textContent = story.date;
    this.locEl.textContent = story.location;
    this.textEl.textContent = '';
    this.overlay.classList.remove('hidden');

    this.resize();
    this.lastTs = performance.now();
    this.sound.playExplosion(false);

    const loop = (now) => {
      if (!this.active) return;
      const dt = Math.min(0.05, (now - this.lastTs) / 1000);
      this.lastTs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  resize() {
    this.canvas.width = this.overlay.clientWidth || window.innerWidth;
    this.canvas.height = this.overlay.clientHeight || window.innerHeight;
  }

  advanceLine() {
    if (!this.active) return;
    this.sound.playClick();
    if (this.lineIndex < this.scene.lines.length - 1) {
      this.lineIndex++;
      this.lineTimer = 0;
    } else {
      this.finish();
    }
  }

  finish() {
    if (!this.active) return;
    this.active = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.overlay.classList.add('hidden');
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb();
  }

  update(dt) {
    this.totalTime += dt;
    this.lineTimer += dt;
    this.shake = Math.max(0, this.shake - dt * 18);
    this.flash = Math.max(0, this.flash - dt * 1.8);

    // Periodic dramatic battlefield explosions during cutscene
    if (this.totalTime >= this.nextBlastAt) {
      this.nextBlastAt = this.totalTime + 1.5 + Math.random() * 1.4;
      this.shake = 7 + Math.random() * 5;
      this.flash = 0.28;
      this.blasts.push({
        rx: 0.22 + Math.random() * 0.56,
        age: 0,
        maxAge: 0.85,
      });
      this.sound.playExplosion(false);
    }

    for (let i = this.blasts.length - 1; i >= 0; i--) {
      this.blasts[i].age += dt;
      if (this.blasts[i].age >= this.blasts[i].maxAge) {
        this.blasts.splice(i, 1);
      }
    }

    const fullLine = this.scene.lines[this.lineIndex] || '';
    const chars = Math.min(fullLine.length, Math.floor(this.lineTimer * 28));
    this.textEl.textContent = fullLine.slice(0, chars);

    const totalDur = this.scene.lines.length * this.lineDuration;
    const elapsed = this.lineIndex * this.lineDuration + Math.min(this.lineTimer, this.lineDuration);
    this.progressEl.style.width = `${Math.min(100, (elapsed / totalDur) * 100)}%`;

    if (this.lineTimer >= this.lineDuration) {
      if (this.lineIndex < this.scene.lines.length - 1) {
        this.lineIndex++;
        this.lineTimer = 0;
      } else {
        this.finish();
      }
    }
  }

  render() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const t = this.totalTime;
    const groundY = Math.floor(h * 0.68);
    const theme = this.scene.theme;

    ctx.save();

    // Cinematic slow camera zoom + pan + explosion shake
    const zoom = 1 + Math.min(0.08, t * 0.0085);
    const panX = -t * 7;
    const sx = this.shake > 0.2 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0.2 ? (Math.random() - 0.5) * this.shake : 0;
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2 + panX * 0.3, -h / 2);

    // Sky palette per campaign theme
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    if (theme === 'beach') {
      sky.addColorStop(0, '#16202a');
      sky.addColorStop(0.58, '#485861');
      sky.addColorStop(1, '#a28e74');
    } else if (theme === 'ruins') {
      sky.addColorStop(0, '#1a1920');
      sky.addColorStop(0.52, '#4a3d38');
      sky.addColorStop(1, '#ba6d3d');
    } else if (theme === 'snow') {
      sky.addColorStop(0, '#141d28');
      sky.addColorStop(0.58, '#3b4b5c');
      sky.addColorStop(1, '#8294a3');
    } else if (theme === 'armor') {
      sky.addColorStop(0, '#181a19');
      sky.addColorStop(0.55, '#47473e');
      sky.addColorStop(1, '#9c7548');
    } else if (theme === 'desert') {
      sky.addColorStop(0, '#364454');
      sky.addColorStop(0.52, '#997e56');
      sky.addColorStop(1, '#e0b974');
    } else if (theme === 'stalingrad') {
      sky.addColorStop(0, '#13181f');
      sky.addColorStop(0.52, '#3c4248');
      sky.addColorStop(1, '#9c6a4a');
    } else {
      sky.addColorStop(0, '#140c0e');
      sky.addColorStop(0.48, '#4a1d19');
      sky.addColorStop(1, '#c44b24');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-40, -40, w + 80, groundY + 40);

    // Ground
    ctx.fillStyle =
      theme === 'snow' || theme === 'stalingrad'
        ? '#565d63'
        : theme === 'desert'
        ? '#9c7944'
        : theme === 'beach'
        ? '#52493b'
        : '#29221a';
    ctx.fillRect(-40, groundY, w + 80, h - groundY + 40);

    // Theme-specific interactive storytelling scene
    if (theme === 'beach') {
      this.drawBeachScene(ctx, w, groundY, t);
    } else if (theme === 'ruins' || theme === 'stalingrad') {
      this.drawRuinsScene(ctx, w, groundY, t);
    } else if (theme === 'snow') {
      this.drawSnowScene(ctx, w, h, groundY, t);
    } else if (theme === 'armor' || theme === 'desert') {
      this.drawArmorScene(ctx, w, groundY, t);
    } else {
      this.drawBerlinScene(ctx, w, groundY, t);
    }

    // Active multi-layered explosion plumes
    for (const b of this.blasts) {
      const p = b.age / b.maxAge;
      const bx = b.rx * w;
      const rad = 16 + p * 46;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      // Multi-puff rising smoke cloud
      ctx.fillStyle = '#211d1a';
      ctx.beginPath();
      ctx.arc(bx, groundY - 10 - p * 60, rad * 0.65, 0, Math.PI * 2);
      ctx.arc(bx - rad * 0.45, groundY - 4 - p * 42, rad * 0.48, 0, Math.PI * 2);
      ctx.arc(bx + rad * 0.45, groundY - 6 - p * 48, rad * 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Bright orange-yellow fireball core
      if (p < 0.5) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(bx, groundY - 6 - p * 32, rad * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(bx, groundY - 4 - p * 26, rad * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();

    // Explosion screen flash
    if (this.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 190, 110, ${this.flash})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Vintage film scratches & subtle vignette
    ctx.save();
    if (Math.random() < 0.35) {
      const gx = Math.random() * w;
      ctx.strokeStyle = 'rgba(255, 255, 240, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + (Math.random() - 0.5) * 4, h);
      ctx.stroke();
    }
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  drawMiniStickman(ctx, x, y, phase, facing = 1, pose = 'run') {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#070808';
    ctx.fillStyle = '#070808';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const isCrouch = pose === 'crouch' || pose === 'bazooka_kneel';
    const swing = pose === 'run' ? Math.sin(phase) * 9 : 0;
    const bob = pose === 'run' ? Math.abs(Math.sin(phase)) * -3 : 0;
    const hipY = (isCrouch ? -12 : -19) + bob;

    // Articulated legs
    ctx.beginPath();
    if (isCrouch) {
      ctx.moveTo(0, hipY);
      ctx.lineTo(facing * 9, hipY + 4);
      ctx.lineTo(facing * 8.5, 0);
      ctx.moveTo(0, hipY);
      ctx.lineTo(-facing * 3, -1);
      ctx.lineTo(-facing * 11, 0);
    } else {
      ctx.moveTo(0, hipY);
      ctx.lineTo(swing * 0.7 + facing * 2, hipY + 9);
      ctx.lineTo(swing, 0);
      ctx.moveTo(0, hipY);
      ctx.lineTo(-swing * 0.7 + facing * 2, hipY + 9);
      ctx.lineTo(-swing, 0);
    }
    // Torso
    const leanX = pose === 'officer' ? facing * 2 : facing * 5;
    const shoulderY = hipY - 18;
    ctx.moveTo(0, hipY);
    ctx.lineTo(leanX, shoulderY);
    ctx.stroke();

    // Head + Helmet
    ctx.beginPath();
    ctx.arc(leanX + facing * 1, shoulderY - 6, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(leanX + facing * 1, shoulderY - 8, 7.6, Math.PI, 0);
    ctx.lineTo(leanX + facing * 1 + 8.8, shoulderY - 7);
    ctx.lineTo(leanX + facing * 1 - 8.8, shoulderY - 7);
    ctx.closePath();
    ctx.fill();

    // Bent arms + detailed WWII weapon silhouette
    ctx.save();
    ctx.translate(leanX, shoulderY + 3);
    ctx.scale(facing, 1);

    if (pose === 'officer') {
      // Officer raising arm with pistol shouting charge
      const wave = Math.sin(phase * 1.4) * 3.5;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(7, -11 + wave * 0.5);
      ctx.lineTo(13, -21 + wave);
      ctx.stroke();
      // Pistol in raised hand
      ctx.fillRect(11, -25 + wave, 8, 3);
      ctx.fillRect(11, -22 + wave, 3, 4);
    } else if (pose === 'bazooka_kneel') {
      // Two bent arms supporting shoulder-mounted bazooka
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(3, 5);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -2);
      ctx.lineTo(8, 5);
      ctx.lineTo(14, 0);
      ctx.stroke();
      // Bazooka tube, rear exhaust bell, grips & protruding rocket warhead
      ctx.beginPath();
      ctx.moveTo(-18, -7);
      ctx.lineTo(-12, -5.5);
      ctx.lineTo(-12, 0.5);
      ctx.lineTo(-18, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-12, -5.5, 36, 6);
      ctx.fillRect(4, 0.5, 3, 5);
      ctx.fillRect(13, 0.5, 2.5, 4.5);
      ctx.beginPath();
      ctx.moveTo(24, -5);
      ctx.lineTo(30, -2.5);
      ctx.lineTo(24, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      // Bent arms holding WWII Rifle with buttstock, receiver, long barrel & bayonet
      const tilt = pose === 'run' ? 0.14 : -0.05;
      ctx.rotate(tilt);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      // Rear arm (elbow down) to trigger grip
      ctx.moveTo(0, -2);
      ctx.lineTo(2, 6);
      ctx.lineTo(5, 2);
      // Front arm (elbow down) to forend
      ctx.moveTo(0, -2);
      ctx.lineTo(8, 6);
      ctx.lineTo(14, 1);
      ctx.stroke();

      // Buttstock
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.lineTo(3, -0.5);
      ctx.lineTo(3, 3);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      // Receiver & long barrel
      ctx.fillRect(3, -1.5, 11, 3.8);
      ctx.fillRect(14, -1.2, 15, 2.2);
      // Front sight & bayonet blade
      ctx.fillRect(26, -3.5, 1.6, 2.3);
      ctx.beginPath();
      ctx.moveTo(25, 1.2);
      ctx.lineTo(34, 1.6);
      ctx.lineTo(25, 3);
      ctx.closePath();
      ctx.fill();

      // Muzzle flash when firing
      if (pose === 'crouch' && Math.sin(phase * 4) > 0.65) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(33, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.restore();
  }

  drawBeachScene(ctx, w, groundY, t) {
    // Sea & splashing white foam
    ctx.fillStyle = '#25333d';
    ctx.fillRect(-40, groundY - 8, w * 0.36 + 40, 20);
    ctx.fillStyle = 'rgba(220, 235, 245, 0.45)';
    for (let i = 0; i < 6; i++) {
      const fx = w * 0.14 + Math.sin(t * 4 + i) * 28 + i * 16;
      ctx.beginPath();
      ctx.ellipse(fx, groundY + 4, 14, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Landing craft
    const boatX = Math.min(w * 0.16, -50 + t * 55);
    ctx.fillStyle = '#181d21';
    ctx.beginPath();
    ctx.moveTo(boatX - 72, groundY + 6);
    ctx.lineTo(boatX - 60, groundY - 28);
    ctx.lineTo(boatX + 46, groundY - 22);
    ctx.lineTo(boatX + 56, groundY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#181d21';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(boatX + 52, groundY + 3);
    ctx.lineTo(boatX + 80, groundY + 6);
    ctx.stroke();

    // Officer waving troops forward right off the ramp!
    this.drawMiniStickman(ctx, boatX + 95, groundY + 18, t * 5, 1, 'officer');

    // Charging Allied squad
    for (let i = 0; i < 5; i++) {
      const sx = boatX + 75 + ((t * 82 + i * 54) % (w * 0.62));
      this.drawMiniStickman(ctx, sx, groundY + 14 + (i % 3) * 14, t * 11 + i * 2, 1, 'run');
    }

    // Enemy bunker firing tracer streams
    ctx.fillStyle = '#222523';
    ctx.fillRect(w * 0.82, groundY - 52, 95, 52);
    if (Math.sin(t * 28) > 0.1) {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      const tx = w * 0.82 - ((t * 720) % (w * 0.65));
      ctx.beginPath();
      ctx.moveTo(tx, groundY - 30);
      ctx.lineTo(tx + 38, groundY - 32);
      ctx.stroke();
    }
  }

  drawRuinsScene(ctx, w, groundY, t) {
    // Ruined church & houses
    ctx.fillStyle = '#1d1b19';
    ctx.beginPath();
    ctx.moveTo(w * 0.58, groundY);
    ctx.lineTo(w * 0.58, groundY - 122);
    ctx.lineTo(w * 0.62, groundY - 178);
    ctx.lineTo(w * 0.66, groundY - 116);
    ctx.lineTo(w * 0.76, groundY - 110);
    ctx.lineTo(w * 0.78, groundY);
    ctx.closePath();
    ctx.fill();

    // Sniper scope glint flashing from tower window
    if (Math.sin(t * 6) > 0.45) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(w * 0.62, groundY - 138, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jagged ruined brick wall cover on left-center
    ctx.fillStyle = '#28231e';
    ctx.beginPath();
    ctx.moveTo(w * 0.28, groundY + 8);
    ctx.lineTo(w * 0.28, groundY - 20);
    ctx.lineTo(w * 0.3, groundY - 22);
    ctx.lineTo(w * 0.315, groundY - 14);
    ctx.lineTo(w * 0.34, groundY - 17);
    ctx.lineTo(w * 0.355, groundY - 9);
    ctx.lineTo(w * 0.365, groundY + 8);
    ctx.closePath();
    ctx.fill();

    // Soldiers crouched behind wall exchanging fire + runners dashing up (clearly silhouetted against sky!)
    this.drawMiniStickman(ctx, w * 0.25, groundY + 4, t * 2, 1, 'crouch');
    this.drawMiniStickman(ctx, w * 0.37, groundY + 8, t * 2 + 1.2, 1, 'crouch');
    for (let i = 0; i < 2; i++) {
      const sx = w * 0.06 + ((t * 54 + i * 75) % (w * 0.2));
      this.drawMiniStickman(ctx, sx, groundY + 5 + i * 7, t * 10 + i, 1, 'run');
    }

    // Floating fire embers
    ctx.fillStyle = 'rgba(251, 146, 60, 0.75)';
    for (const e of this.embers) {
      const ex = ((e.x + t * 0.03) % 1) * w;
      const ey = (1 - ((e.y + t * e.v) % 1)) * groundY;
      ctx.beginPath();
      ctx.arc(ex, ey, e.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSnowScene(ctx, w, h, groundY, t) {
    // Dark pine silhouettes
    ctx.fillStyle = '#182026';
    for (let x = 20; x < w + 40; x += 105) {
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x + 22, groundY - 98);
      ctx.lineTo(x + 44, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // Snow trench sandbags
    ctx.fillStyle = '#5c6368';
    for (let x = w * 0.2; x < w * 0.44; x += 18) {
      ctx.beginPath();
      ctx.ellipse(x, groundY + 16, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soldiers firing from snowy trench
    this.drawMiniStickman(ctx, w * 0.24, groundY + 18, t * 3, 1, 'crouch');
    this.drawMiniStickman(ctx, w * 0.31, groundY + 20, t * 3 + 1, 1, 'crouch');
    this.drawMiniStickman(ctx, w * 0.38, groundY + 19, t * 2, 1, 'bazooka_kneel');

    // Rocket streaking across snowy sky
    const rx = (t * 310) % (w + 120);
    const ry = groundY - 82 + Math.sin(t * 2.2) * 12;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 228, 236, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx - 70, ry + 5);
    ctx.lineTo(rx, ry);
    ctx.stroke();

    // Falling snow
    ctx.fillStyle = 'rgba(235, 244, 255, 0.78)';
    for (const f of this.snowflakes) {
      const fx = ((f.x + t * 0.045) % 1) * w;
      const fy = ((f.y + t * f.v) % 1) * h;
      ctx.beginPath();
      ctx.arc(fx, fy, f.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawArmorScene(ctx, w, groundY, t) {
    // Enemy heavy tank rolling in & firing
    const tankX = w * 0.84 - t * 24;
    const bounce = Math.sin(t * 18) * 1.1;
    ctx.save();
    ctx.translate(tankX, groundY + 24 + bounce);
    ctx.fillStyle = '#111314';
    ctx.beginPath();
    ctx.roundRect(-55, -24, 110, 24, 10);
    ctx.fill();
    ctx.fillRect(-46, -42, 92, 20);
    ctx.fillRect(-26, -62, 52, 22);
    ctx.fillRect(-78, -54, 54, 7);
    if (Math.sin(t * 3.5) > 0.84) {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(-85, -50, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Kneeling Bazooka soldier firing counter-rocket!
    this.drawMiniStickman(ctx, w * 0.25, groundY + 24, t * 2, 1, 'bazooka_kneel');
    this.drawMiniStickman(ctx, w * 0.18, groundY + 28, t * 3, 1, 'crouch');
    const rktX = w * 0.28 + ((t * 320) % (w * 0.52));
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(rktX, groundY - 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBerlinScene(ctx, w, groundY, t) {
    // Sweeping anti-aircraft searchlights
    for (let i = 0; i < 3; i++) {
      const bx = w * (0.25 + i * 0.25);
      const ang = -Math.PI / 2 + Math.sin(t * (1.1 + i * 0.3) + i) * 0.5;
      ctx.save();
      ctx.translate(bx, groundY);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(0, 0, 440, 0);
      grad.addColorStop(0, 'rgba(255, 240, 200, 0.24)');
      grad.addColorStop(1, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(440, -34);
      ctx.lineTo(440, 34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Paratroopers drifting down
    for (let i = 0; i < 4; i++) {
      const px = w * (0.22 + i * 0.16);
      const py = ((t * 36 + i * 65) % (groundY - 40)) + 40;
      ctx.strokeStyle = '#d1d5db';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px - 16, py - 24);
      ctx.lineTo(px, py);
      ctx.moveTo(px + 16, py - 24);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = '#2d3528';
      ctx.beginPath();
      ctx.arc(px, py - 24, 18, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#080909';
      ctx.fillRect(px - 2, py, 4, 12);
    }

    // Allied tank + infantry full-scale charge
    const allyTankX = ((t * 48) % (w + 180)) - 90;
    ctx.fillStyle = '#111314';
    ctx.fillRect(allyTankX - 36, groundY + 4, 72, 18);
    ctx.fillRect(allyTankX - 20, groundY - 12, 40, 16);
    ctx.fillRect(allyTankX + 18, groundY - 6, 36, 5);

    for (let i = 0; i < 5; i++) {
      const sx = ((t * 76 + i * 95) % (w + 80)) - 40;
      this.drawMiniStickman(ctx, sx, groundY + 18 + (i % 3) * 12, t * 12 + i, 1, 'run');
    }
  }
}

window.WWIIStick.CutscenePlayer = CutscenePlayer;
