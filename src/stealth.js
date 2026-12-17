window.WWIIStick = window.WWIIStick || {};

/**
 * China Theater 2.5D Indoor-Outdoor Tactical Stealth Mission (中01-1 淞滬夜襲・蘇州河滲透)
 * Controls:
 *  - W / A / S / D : 2.5D 4-directional movement (left/right + back/front depth zOffset 4..70)
 *  - C / Ctrl      : Toggle crouch & magnetic cover concealment (quiet footsteps)
 *  - Shift / Space : 8-directional tactical roll (i-frames)
 *  - E             : Context interact — silent backstab / open-close doors (crouch=quiet, stand=fast) /
 *                    plant demolition charge / pick up medkit & ammo / extinguish lantern
 *  - Q (hold/tap)  : Aim parabolic 2.5D stone throw & impact lure ripple preview
 *  - Left Click    : Fire Mauser C96 (spring-damped physical reticle, breathing sway, muzzle climb,
 *                    ballistic gravity, ricochet sparks, bouncing brass casings, shootable lanterns)
 *  - R             : Reload Mauser C96
 */
class StealthController {
  constructor(engine) {
    this.engine = engine;
  }

  startMission(missionId = 101) {
    const e = this.engine;
    const s = e.state;

    s.running = true;
    s.paused = false;
    s.tacticalPause = false;
    s.result = null;
    s.isEndless = false;
    s.isTutorial = false;
    s.isStealth = true;
    s.time = 0;
    s.gold = 0;
    s.shake = 0;
    s.skyFlash = 0;
    s.userZoom = 1.0;
    s.units = [];
    s.projectiles = [];
    s.particles = [];
    s.corpses = [];
    s.wrecks = [];
    s.floatingTexts = [];
    s.slashArcs = [];
    s.panicWaves = [];
    s.artilleryMarkers = [];
    s.smokeZones = [];
    s.craters = [];
    s.lowWalls = [];
    s.mines = [];
    s.helmets = [];
    s.flags = [];
    s.trenches = [];
    s.pendingSkill = null;
    s.hoveredUnitId = null;
    s.allyBunker = { x: 20, hp: 100, maxHp: 100, disabled: true };
    s.enemyBunker = { x: 2580, hp: 100, maxHp: 100, disabled: true };
    s.stats = { kills: 0, spawned: 1, losses: 0, killsByType: {} };
    s.level = {
      id: missionId,
      name: '中01-1：淞滬夜襲・蘇州河滲透 (2.5D)',
      theme: 'shanghai_night',
      terrainLabel: '1937 上海蘇州河夜戰 • 2.5D 室內外潛行',
      terrainDesc: 'WASD 2.5D移動 • C蹲伏 • Shift翻滾 • E背刺/開門/爆破 • Q石塊 • 左鍵駁殼槍',
      worldWidth: 2600,
    };

    // Player Infiltrator — Bespoke 1937 Republic of China Shanghai Secret Agent ('roc_agent')
    const player = {
      id: 1,
      faction: 'ally',
      type: 'rifleman',
      skinId: 'roc_agent',
      name: '軍統特工',
      x: 130,
      zOffset: 44, // front-middle lane
      yOffset: 0,
      vx: 0,
      vz: 0,
      facing: 1,
      hp: 100,
      maxHp: 100,
      speed: 152,
      zSpeed: 76,
      damage: 44,
      range: 420,
      ammo: 10,
      magSize: 10,
      reserveAmmo: 30,
      reloadTimer: 0,
      reloadDuration: 1.3,
      attackCooldown: 0.24,
      attackTimer: 0,
      walkPhase: 0,
      runPhase: 0,
      recoil: 0,
      crouching: false,
      crouchAmount: 0,
      stealthHidden: false,
      inDarkZone: false,
      rollTimer: 0,
      rollCd: 0,
      rollDirX: 1,
      rollDirZ: 0,
      rollDir: 1,
      lungeTimer: 0,
      lungeFromX: 0,
      lungeFromZ: 44,
      lungeToX: 0,
      lungeToZ: 44,
      lungeTargetId: null,
      aimStability: 0,
      aimScreenX: null,
      aimScreenY: null,
      recoilKickY: 0,
      recoilKickX: 0,
      hitConfirmTimer: 0,
      hitConfirmCrit: false,
      stoneCd: 0,
      isAimingStone: false,
      inputBuffer: { action: null, ttl: 0 },
      animSeed: 1.2,
      stress: 0,
    };
    s.units.push(player);
    s.controlledUnitId = player.id;

    // 2.5D Enterable Shanghai Brick Buildings (with smooth cutaway facade)
    const buildings = [
      { id: 'b1', name: '哨兵值班室', x: 520, w: 250, zMin: 0, zMax: 34, doorX: 645, doorOpen: false, cutaway: 1.0, kind: 'wood' },
      { id: 'b2', name: '日軍野戰砲庫 A', x: 1060, w: 280, zMin: 0, zMax: 38, doorX: 1140, doorOpen: false, cutaway: 1.0, kind: 'iron' },
      { id: 'b3', name: '日軍彈藥補給庫 B', x: 1840, w: 290, zMin: 0, zMax: 38, doorX: 1930, doorOpen: false, cutaway: 1.0, kind: 'iron' },
    ];

    // 2.5D Tactical Props & Cover Objects (sandbags, crates, parked trucks, reeds)
    const props = [
      { kind: 'crates', x: 255, z: 36, w: 46, h: 24 },
      { kind: 'truck', x: 400, z: 54, w: 120, h: 46 },
      { kind: 'sandbags', x: 840, z: 48, w: 64, h: 20 },
      { kind: 'reeds', x: 960, z: 66, w: 80, h: 26 },
      { kind: 'crates', x: 1410, z: 42, w: 50, h: 24 },
      { kind: 'truck', x: 1580, z: 56, w: 120, h: 46 },
      { kind: 'sandbags', x: 1740, z: 44, w: 62, h: 20 },
      { kind: 'reeds', x: 2180, z: 66, w: 85, h: 26 },
      { kind: 'crates', x: 2290, z: 42, w: 50, h: 24 },
    ];

    // Shallow Rain Puddles (stepping while standing makes splash SFX & 130px ripple!)
    const puddles = [
      { x: 330, z: 46, rx: 46, rz: 10 },
      { x: 760, z: 54, rx: 52, rz: 11 },
      { x: 1350, z: 56, rx: 54, rz: 11 },
      { x: 1690, z: 58, rx: 48, rz: 10 },
      { x: 2120, z: 48, rx: 56, rz: 12 },
    ];

    // Shootable / Extinguishable Kerosene Street Lanterns (breaking creates dark stealth zone!)
    const lanterns = [
      { id: 'l1', x: 460, z: 16, lit: true, radius: 165 },
      { id: 'l2', x: 920, z: 16, lit: true, radius: 175 },
      { id: 'l3', x: 1480, z: 16, lit: true, radius: 185 },
      { id: 'l4', x: 1790, z: 16, lit: true, radius: 170 },
      { id: 'l5', x: 2220, z: 16, lit: true, radius: 165 },
    ];

    // Collectible Supplies (Medkits & C96 Ammo Crates)
    const pickups = [
      { id: 'pk1', kind: 'ammo', x: 580, z: 20, taken: false, label: 'C96 彈匣 +10' },
      { id: 'pk2', kind: 'medkit', x: 710, z: 20, taken: false, label: '急救繃帶 +45 HP' },
      { id: 'pk3', kind: 'ammo', x: 1420, z: 50, taken: false, label: 'C96 彈匣 +10' },
      { id: 'pk4', kind: 'medkit', x: 2070, z: 20, taken: false, label: '急救繃帶 +45 HP' },
    ];

    // Falling Fine Shanghai Night Rain Streaks
    const rain = Array.from({ length: 75 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 10 + Math.random() * 14,
      spd: 0.75 + Math.random() * 0.45,
    }));

    s.stealth = {
      missionId,
      worldWidth: 2600,
      zMin: 4,
      zMax: 70,
      hitstopTimer: 0,
      timeScale: 1.0,
      camZoom: 1.0,
      camFocusX: 130,
      camFocusY: 20,
      letterbox: 0, // 0..1 cinematic top/bottom black bars during slow-mo takedown
      takedown: null, // { realElapsed, dur, fromX, fromZ, toX, toZ, targetId, slashed, finished }
      fallingBodies: [], // physics-driven natural toppling corpses { x, z, y, vx, vy, angle, omega, fallDir, kneeBend, armAngle, bounces, settled, alpha, isOfficer }
      helmets: [], // spinning ejected helmets
      ripples: [],
      stones: [],
      casings: [],
      dustPuffs: [],
      buildings,
      props,
      puddles,
      lanterns,
      pickups,
      rain,
      sabotageTargets: [
        { id: 'art1', x: 1215, z: 20, name: '野戰砲陣地 A', destroyed: false, fuseTimer: 0, lastTick: 1, buildingId: 'b2' },
        { id: 'art2', x: 1995, z: 20, name: '彈藥補給庫 B', destroyed: false, fuseTimer: 0, lastTick: 1, buildingId: 'b3' },
      ],
      extractX: 2440,
      extractZ: 52,
      searchlights: [
        { x: 1520, sweepCenter: 1520, sweepRange: 200, speed: 0.85, phase: 0, beamWidth: 74 },
      ],
      prompt: null, // { x, z, text, kind, target }
      stealthKills: 0,
      alertsTriggered: 0,
      coverVignette: 0,
      puddleSplashCd: 0,
    };

    // Spawn 9 Japanese Guards distributed across 2.5D lanes & inside buildings
    const guardSpecs = [
      { x: 420, z: 32, minX: 320, maxX: 500, dir: -1, role: '街口哨兵' },
      { x: 660, z: 20, minX: 555, maxX: 735, dir: -1, role: '值班室衛兵', buildingId: 'b1' },
      { x: 890, z: 42, minX: 800, maxX: 1020, dir: 1, role: '巡邏兵' },
      { x: 1185, z: 22, minX: 1095, maxX: 1300, dir: -1, role: '砲庫衛兵', buildingId: 'b2' },
      { x: 1290, z: 56, minX: 1150, maxX: 1390, dir: 1, role: '河岸巡邏兵' },
      { x: 1560, z: 32, minX: 1410, maxX: 1710, dir: -1, role: '探照燈衛兵' },
      { x: 1950, z: 22, minX: 1875, maxX: 2090, dir: -1, role: '彈藥庫軍官', buildingId: 'b3', isOfficer: true },
      { x: 2030, z: 58, minX: 1860, maxX: 2140, dir: 1, role: '外圍巡邏兵' },
      { x: 2270, z: 38, minX: 2160, maxX: 2370, dir: -1, role: '封鎖線衛兵' },
    ];
    guardSpecs.forEach((g, idx) => {
      s.units.push({
        id: 100 + idx,
        faction: 'enemy',
        type: g.isOfficer ? 'officer' : 'rifleman',
        skinId: 'ija_elite',
        name: `日軍${g.role}`,
        x: g.x,
        zOffset: g.z,
        yOffset: 0,
        vx: 0,
        vz: 0,
        facing: g.dir,
        hp: g.isOfficer ? 85 : 65,
        maxHp: g.isOfficer ? 85 : 65,
        speed: 58,
        damage: 18,
        range: 350,
        attackCooldown: 1.05,
        attackTimer: 0.45,
        walkPhase: idx * 1.1,
        runPhase: 0,
        recoil: 0,
        animSeed: (100 + idx) * 0.7,
        patrolMin: g.minX,
        patrolMax: g.maxX,
        buildingId: g.buildingId || null,
        aiState: 'patrol',
        alertLevel: 0,
        investigateX: null,
        investigateZ: null,
        investigateTimer: 0,
        visionRange: g.buildingId ? 175 : 230,
        pauseTimer: 0.9 + (idx % 3) * 0.6,
        stress: 0,
      });
    });

    s.cameraX = 0;
    if (e.sound) {
      if (typeof e.sound.startBGM === 'function') e.sound.startBGM('shanghai_night');
      if (typeof e.sound.startAmbience === 'function') e.sound.startAmbience('shanghai_night');
    }
    e.onStateChange('level_start', s);
    e.onStateChange('toast', '蘇州河 2.5D 夜襲開始！WASD 四向潛行，推門破壞 2 座日軍目標後撤離');
    e.startLoop();
  }

  getPlayer() {
    const s = this.engine.state;
    return s.units.find((u) => u.id === s.controlledUnitId && u.hp > 0);
  }

  getBuildingAt(x, z) {
    const st = this.engine.state.stealth;
    if (!st) return null;
    for (const b of st.buildings) {
      if (x >= b.x && x <= b.x + b.w && z >= b.zMin && z <= b.zMax) return b;
    }
    return null;
  }

  isInLitZone(x, z) {
    const st = this.engine.state.stealth;
    if (!st) return true;
    for (const l of st.lanterns) {
      if (l.lit && Math.hypot(l.x - x, (l.z - z) * 1.4) <= l.radius) return true;
    }
    return false;
  }

  isInPuddle(x, z) {
    const st = this.engine.state.stealth;
    if (!st) return false;
    for (const pd of st.puddles) {
      const nx = (x - pd.x) / pd.rx;
      const nz = (z - pd.z) / pd.rz;
      if (nx * nx + nz * nz <= 1) return true;
    }
    return false;
  }

  isNearCover(x, z) {
    const st = this.engine.state.stealth;
    if (!st) return false;
    for (const pr of st.props) {
      if (Math.abs(pr.x - x) <= pr.w * 0.62 && Math.abs(pr.z - z) <= 18) return true;
    }
    return false;
  }

  hasLineOfSight(ax, az, bx, bz) {
    const bA = this.getBuildingAt(ax, az);
    const bB = this.getBuildingAt(bx, bz);
    if (bA && bB && bA.id === bB.id) return true;
    if (bA && !bA.doorOpen) return false;
    if (bB && !bB.doorOpen) return false;
    // If one is inside an open-door building, require proximity to the doorway
    if (bA && !bB) return Math.abs(ax - bA.doorX) < 75 && Math.abs(bx - bA.doorX) < 120;
    if (bB && !bA) return Math.abs(bx - bB.doorX) < 75 && Math.abs(ax - bB.doorX) < 120;
    return true;
  }

  triggerKeyAction(code) {
    const s = this.engine.state;
    if (!s.isStealth || !s.running || s.paused || s.result) return false;
    const p = this.getPlayer();
    if (!p || p.hp <= 0) return false;

    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') {
      this.bufferInput(p, 'roll');
      return true;
    }
    if (code === 'KeyE') {
      this.bufferInput(p, 'interact');
      return true;
    }
    if (code === 'KeyC' || code === 'ControlLeft') {
      p.crouching = !p.crouching;
      return true;
    }
    if (code === 'KeyR') {
      this.startReload(p);
      return true;
    }
    if (code === 'KeyQ') {
      if (p.stoneCd <= 0 && !p.isAimingStone) p.isAimingStone = true;
      return true;
    }
    return false;
  }

  handleKeyUp(code) {
    const s = this.engine.state;
    if (!s.isStealth || !s.running) return;
    const p = this.getPlayer();
    if (!p) return;
    if (code === 'KeyQ' && p.isAimingStone) {
      this.throwStone(p);
      p.isAimingStone = false;
    }
  }

  bufferInput(player, action) {
    player.inputBuffer = { action, ttl: 0.14 };
  }

  startReload(p) {
    if (p.reloadTimer > 0 || p.ammo >= p.magSize || p.reserveAmmo <= 0) return;
    p.reloadTimer = p.reloadDuration;
    if (this.engine.sound && typeof this.engine.sound.playReloadClick === 'function') {
      this.engine.sound.playReloadClick();
    }
  }

  getStoneTarget(player) {
    const s = this.engine.state;
    const st = s.stealth;
    const groundY = (this.engine.canvas.height || 720) * (window.WWIIStick.CONFIG.GROUND_Y_RATIO || 0.72);
    const mx = s.mouseScreenX !== null && s.mouseScreenX !== undefined ? s.mouseScreenX + s.cameraX : player.x + player.facing * 210;
    const my = s.mouseScreenY !== null && s.mouseScreenY !== undefined ? s.mouseScreenY : groundY + player.zOffset;
    const dx = Math.max(-340, Math.min(340, mx - player.x));
    const tx = Math.max(40, Math.min(st.worldWidth - 40, player.x + (Math.abs(dx) < 50 ? player.facing * 165 : dx)));
    const tz = Math.max(st.zMin, Math.min(st.zMax, my - groundY));
    return { x: tx, z: tz };
  }

  throwStone(player) {
    const s = this.engine.state;
    if (player.stoneCd > 0) return;
    const tgt = this.getStoneTarget(player);
    const flightT = 0.52;
    const g = 780;
    s.stealth.stones.push({
      x: player.x,
      z: player.zOffset,
      y: -28,
      vx: (tgt.x - player.x) / flightT,
      vz: (tgt.z - player.zOffset) / flightT,
      vy: -0.5 * g * flightT,
      g,
    });
    player.facing = tgt.x >= player.x ? 1 : -1;
    player.stoneCd = 1.5;
    if (this.engine.sound) this.engine.sound.playSample('grenade_throw', 0.55);
  }

  firePistol() {
    const e = this.engine;
    const s = e.state;
    const p = this.getPlayer();
    if (!p || p.rollTimer > 0 || p.lungeTimer > 0 || p.attackTimer > 0 || p.reloadTimer > 0) return;

    if (p.ammo <= 0) {
      this.startReload(p);
      return;
    }

    p.ammo--;
    p.attackTimer = p.attackCooldown;
    p.recoil = 1.0;

    // Option A: True WYSIWYG 2D Screen-Space Ballistics (NO double-counting zOffset!)
    const groundY = (e.canvas.height || 720) * (window.WWIIStick.CONFIG.GROUND_Y_RATIO || 0.72);
    const muzzleX = p.x + p.facing * 20;
    const muzzleScreenY = groundY + p.zOffset + (p.crouching ? -22 : -32);
    const aimScrX = p.aimScreenX !== null ? p.aimScreenX : (p.x - s.cameraX) + p.facing * 200;
    const aimScrY = p.aimScreenY !== null ? p.aimScreenY : muzzleScreenY;
    const targetWorldX = aimScrX + s.cameraX;
    const dir = targetWorldX >= p.x ? 1 : -1;
    p.facing = dir;

    const rawAngle = Math.atan2(aimScrY - muzzleScreenY, targetWorldX - (p.x + dir * 20));
    const baseSpread = p.crouching ? 0.008 : 0.036;
    const spread = baseSpread * (1.2 - p.aimStability * 0.85);
    const angle = rawAngle + (Math.random() - 0.5) * spread;
    const speed = 1020;

    // Soft suppressed pistol recoil climb (muffled Welrod / silenced C96)
    const climbScale = p.crouching ? 0.42 : 0.72;
    p.recoilKickY = Math.max(-34, (p.recoilKickY || 0) - (8 + Math.random() * 4) * climbScale);
    p.recoilKickX = (p.recoilKickX || 0) + (Math.random() - 0.5) * 4.5 * climbScale;
    p.aimAngle = Math.max(-0.55, Math.min(0.55, rawAngle));

    const isPinpoint = p.crouching && p.aimStability > 0.72;
    const startX = p.x + dir * 20;
    s.projectiles.push({
      x: startX,
      prevX: startX,
      screenY: muzzleScreenY,
      prevScreenY: muzzleScreenY,
      // Renderer draws at groundY + zOffset + yOffset; keeping zOffset = 0 guarantees exact 1:1 screenY!
      zOffset: 0,
      yOffset: muzzleScreenY - groundY,
      sourceX: p.x,
      sourceZ: p.zOffset,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 48, // very subtle realistic pistol drop over 420px
      damage: p.damage,
      faction: 'ally',
      isPinpoint,
      distTraveled: 0,
      maxRange: p.range + 90,
      ttl: 0.75,
      color: isPinpoint ? '#fde047' : '#e2e8f0',
    });

    // Physically bouncing brass shell casing
    s.stealth.casings.push({
      x: p.x + dir * 10,
      z: p.zOffset,
      y: p.crouching ? -24 : -34,
      vx: -dir * (38 + Math.random() * 45),
      vy: -105 - Math.random() * 50,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 12),
      bounces: 0,
      life: 2.2,
    });

    // Subtle cool-grey suppressed gas wisp (no blinding flash!)
    for (let k = 0; k < 2; k++) {
      s.stealth.dustPuffs.push({
        x: muzzleX + dir * (6 + k * 6),
        z: p.zOffset,
        y: (p.crouching ? -22 : -32) + (Math.random() - 0.5) * 3,
        vx: dir * (18 + Math.random() * 24),
        vy: -10 - Math.random() * 14,
        r: 2.8 + Math.random() * 2.5,
        grow: 10,
        life: 0.42 + Math.random() * 0.18,
        maxLife: 0.6,
        color: 'rgba(186, 206, 220,',
      });
    }

    s.shake = Math.max(s.shake, 1.5);
    p.aimStability = Math.max(0, p.aimStability - 0.36);

    // REAL Suppressed Pistol MP3! (quiet muffled thwip)
    if (e.sound) e.sound.playSample('suppressed', 1.2);

    // Compact 115px whisper sound ripple (only very close guards hear it!)
    this.emitSoundRipple(p.x, p.zOffset, 115, 'suppressed');
    if (p.ammo <= 0) this.startReload(p);
  }

  emitSoundRipple(x, z, radius, kind = 'shot') {
    const s = this.engine.state;
    s.stealth.ripples.push({
      x,
      z,
      r: 10,
      maxR: radius,
      life: kind === 'suppressed' ? 0.36 : kind === 'shot' ? 0.55 : 0.72,
      maxLife: kind === 'suppressed' ? 0.36 : kind === 'shot' ? 0.55 : 0.72,
      kind,
    });

    for (const u of s.units) {
      if (u.faction !== 'enemy' || u.hp <= 0) continue;
      const dist = Math.hypot(u.x - x, (u.zOffset - z) * 1.4);
      if (dist <= radius && u.aiState !== 'alert') {
        u.aiState = 'investigate';
        u.investigateX = x;
        u.investigateZ = z;
        u.investigateTimer = kind === 'stone' ? 4.4 : 4.8;
        u.alertLevel = Math.max(u.alertLevel, kind === 'shot' ? 0.55 : kind === 'suppressed' ? 0.32 : 0.28);
        u.facing = x >= u.x ? 1 : -1;
        s.floatingTexts.push({
          x: u.x,
          yOffset: -58,
          text: kind === 'shot' ? '?! 槍聲' : kind === 'suppressed' ? '? 消音悶響' : kind === 'door' ? '? 門聲' : kind === 'water' ? '? 水聲' : '? 什麼聲音',
          color: kind === 'shot' ? '#fb923c' : '#7dd3fc',
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }
  }

  findBestInteractPrompt(p) {
    const s = this.engine.state;
    const st = s.stealth;

    // 1. Highest priority: Silent Backstab
    let bestEnemy = null;
    let bestEDist = 76;
    for (const u of s.units) {
      if (u.faction !== 'enemy' || u.hp <= 0) continue;
      const d = Math.hypot(u.x - p.x, (u.zOffset - p.zOffset) * 1.5);
      if (d > bestEDist) continue;
      if (!this.hasLineOfSight(p.x, p.zOffset, u.x, u.zOffset)) continue;
      const behind = (u.x > p.x && u.facing === 1) || (u.x < p.x && u.facing === -1);
      if (behind || u.aiState !== 'alert') {
        bestEnemy = u;
        bestEDist = d;
      }
    }
    if (bestEnemy) return { kind: 'backstab', target: bestEnemy, x: bestEnemy.x, z: bestEnemy.zOffset, text: '[E] 無聲背刺' };

    // 2. Sabotage Objective (must have line of sight / be inside open building)
    for (const tgt of st.sabotageTargets) {
      if (
        !tgt.destroyed &&
        tgt.fuseTimer <= 0 &&
        Math.hypot(tgt.x - p.x, (tgt.z - p.zOffset) * 1.4) <= 68 &&
        this.hasLineOfSight(p.x, p.zOffset, tgt.x, tgt.z)
      ) {
        return { kind: 'sabotage', target: tgt, x: tgt.x, z: tgt.z, text: '[E] 安放炸藥' };
      }
    }

    // 3. Pickup Medkit / Ammo (must have line of sight)
    for (const pk of st.pickups) {
      if (
        !pk.taken &&
        Math.hypot(pk.x - p.x, (pk.z - p.zOffset) * 1.4) <= 46 &&
        this.hasLineOfSight(p.x, p.zOffset, pk.x, pk.z)
      ) {
        return { kind: 'pickup', target: pk, x: pk.x, z: pk.z, text: `[E] 撿取 ${pk.kind === 'medkit' ? '急救包' : '彈匣'}` };
      }
    }

    // 4. Open / Close Building Door
    for (const b of st.buildings) {
      if (Math.hypot(b.doorX - p.x, (b.zMax - p.zOffset) * 1.35) <= 52) {
        const mode = b.doorOpen ? '關門' : p.crouching ? '輕推開門' : '快速推門';
        return { kind: 'door', target: b, x: b.doorX, z: b.zMax, text: `[E] ${mode}` };
      }
    }

    // 5. Extinguish Nearby Lantern
    for (const l of st.lanterns) {
      if (l.lit && Math.hypot(l.x - p.x, (l.z - p.zOffset) * 1.4) <= 44) {
        return { kind: 'lantern', target: l, x: l.x, z: l.z, text: '[E] 熄滅油燈' };
      }
    }
    return null;
  }

  canWalkTo(x, z, curX, curZ) {
    const st = this.engine.state.stealth;
    const clampedX = Math.max(36, Math.min(st.worldWidth - 36, x));
    const clampedZ = Math.max(st.zMin, Math.min(st.zMax, z));

    for (const b of st.buildings) {
      const wasIn = curX >= b.x && curX <= b.x + b.w && curZ >= b.zMin && curZ <= b.zMax;
      const nowIn = clampedX >= b.x && clampedX <= b.x + b.w && clampedZ >= b.zMin && clampedZ <= b.zMax;
      if (wasIn !== nowIn) {
        // Must cross through open doorway (width 52px)
        const inDoor = Math.abs(clampedX - b.doorX) <= 28 && b.doorOpen;
        if (!inDoor) {
          return { x: wasIn ? Math.max(b.x + 8, Math.min(b.x + b.w - 8, clampedX)) : curX, z: curZ };
        }
      }
    }
    return { x: clampedX, z: clampedZ };
  }

  /**
   * Spawn a realistic physics-driven toppling corpse (and spinning helmet on headshot!)
   */
  spawnFallingBody(unit, impulseDir, force = 1.0, isHeadshot = false) {
    const st = this.engine.state.stealth;
    if (!st) return;
    const fallDir = impulseDir >= 0 ? 1 : -1;
    st.fallingBodies.push({
      x: unit.x,
      z: unit.zOffset || 24,
      y: 0,
      vx: fallDir * (48 + Math.random() * 44) * force,
      vy: -28 * force,
      angle: fallDir * 0.08,
      omega: fallDir * (2.6 + Math.random() * 1.8) * force,
      fallDir,
      bounces: 0,
      settled: false,
      // Store exact unit snapshot so dead corpse renders 100% identically to living unit!
      snapshot: {
        id: unit.id,
        faction: unit.faction,
        type: unit.type,
        skinId: unit.skinId,
        facing: unit.facing,
        zOffset: unit.zOffset || 24,
        yOffset: 0,
        hp: 0,
        maxHp: unit.maxHp || 65,
        isDead: true,
        isMoving: false,
        runPhase: 0,
        crouchAmount: 0.18,
        animSeed: unit.animSeed || 0,
      },
    });
    if (isHeadshot || Math.random() < 0.45) {
      st.helmets.push({
        x: unit.x,
        z: unit.zOffset || 24,
        y: -38,
        vx: fallDir * (75 + Math.random() * 65),
        vy: -135 - Math.random() * 70,
        rot: 0,
        vrot: fallDir * (8 + Math.random() * 10),
        bounces: 0,
      });
    }
  }

  update(rawDt) {
    const e = this.engine;
    const s = e.state;
    const st = s.stealth;
    if (!st) return;

    if (st.hitstopTimer > 0) {
      st.hitstopTimer = Math.max(0, st.hitstopTimer - rawDt);
      s.shake = Math.max(0, s.shake - rawDt * 18);
      return;
    }

    // Cinematic Slow-Motion Takedown Camera & Time Dilation (runs in real-time rawDt!)
    let targetZoom = 1.0;
    let targetTimeScale = 1.0;
    let targetLetterbox = 0;
    const p = this.getPlayer();
    if (st.takedown && p) {
      const td = st.takedown;
      td.realElapsed += rawDt;
      const tNorm = Math.min(1, td.realElapsed / td.dur);
      targetZoom = tNorm < 0.78 ? 1.82 : 1.0;
      targetLetterbox = tNorm < 0.78 ? 1.0 : 0;
      // Peak slow-motion during the blade strike (0.20..0.58)
      targetTimeScale = tNorm >= 0.18 && tNorm <= 0.62 ? 0.22 : tNorm < 0.18 ? 0.65 : 0.85;
      st.camFocusX = (td.fromX + td.toX) * 0.5;
      st.camFocusY = (td.fromZ + td.toZ) * 0.5 - 24;

      const tgt = s.units.find((u) => u.id === td.targetId && u.hp > 0);
      if (tNorm < 0.28) {
        // Beat 1: Lunge smoothly right behind the guard
        const lp = tNorm / 0.28;
        const ease = 1 - Math.pow(1 - lp, 3);
        p.x = td.fromX + (td.toX - td.fromX) * ease;
        p.zOffset = td.fromZ + (td.toZ - td.fromZ) * ease;
        p.crouching = true;
      } else if (!td.slashed) {
        // Beat 2: Dramatic diagonal slash & blade VFX in slow motion!
        td.slashed = true;
        p.x = td.toX;
        p.zOffset = td.toZ;
        p.bayonetAnim = 1.0;
        if (tgt) {
          tgt.hp = 0;
          st.stealthKills++;
          s.stats.kills++;
          s.shake = 6.2;
          st.hitstopTimer = 0.045;
          if (e.sound) e.sound.playSample('bayonet', 1.25);
          s.slashArcs.push({
            x: tgt.x,
            y: -26,
            facing: p.facing,
            life: 0.34,
            maxLife: 0.34,
            color: '#f8fafc',
          });
          for (let k = 0; k < 10; k++) {
            const ang = (Math.random() - 0.5) * 1.4 + (p.facing > 0 ? 0 : Math.PI);
            const spd = 80 + Math.random() * 140;
            s.particles.push({
              x: tgt.x, yOffset: -28, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40,
              life: 0.35, maxLife: 0.35, size: 2.5, color: k % 2 === 0 ? '#fef08a' : '#f87171', gravity: 280,
            });
          }
          // Natural physics toppling fall forward!
          this.spawnFallingBody(tgt, p.facing, 0.9, false);
          s.floatingTexts.push({ x: tgt.x, yOffset: -62, text: '無聲暗殺！', color: '#fde047', life: 1.2, maxLife: 1.2 });
        }
      }
      if (td.realElapsed >= td.dur) {
        st.takedown = null;
      }
    }

    st.camZoom += (targetZoom - st.camZoom) * Math.min(1, rawDt * (targetZoom > 1 ? 8.5 : 5.5));
    st.timeScale += (targetTimeScale - st.timeScale) * Math.min(1, rawDt * 12);
    st.letterbox += (targetLetterbox - st.letterbox) * Math.min(1, rawDt * 9);
    const dt = rawDt * st.timeScale;

    s.time += dt;
    s.shake = Math.max(0, s.shake - rawDt * 22);
    s.skyFlash = Math.max(0, s.skyFlash - rawDt * 2.5);
    if (st.puddleSplashCd > 0) st.puddleSplashCd = Math.max(0, st.puddleSplashCd - dt);

    if (!p) {
      this.finishMission(false);
      return;
    }

    // Cooldowns & Reload
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
    if (p.rollCd > 0) p.rollCd = Math.max(0, p.rollCd - dt);
    if (p.stoneCd > 0) p.stoneCd = Math.max(0, p.stoneCd - dt);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 7);
    if (p.hitConfirmTimer > 0) p.hitConfirmTimer = Math.max(0, p.hitConfirmTimer - dt);
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        const need = p.magSize - p.ammo;
        const take = Math.min(need, p.reserveAmmo);
        p.ammo += take;
        p.reserveAmmo -= take;
      }
    }

    // Physical Ultra-Low-Latency Spring Reticle + Range-Gated Soft Target Lock (no magnetism beyond pistol range!)
    const recDecay = Math.exp(-8.5 * rawDt);
    p.recoilKickY = (p.recoilKickY || 0) * recDecay;
    p.recoilKickX = (p.recoilKickX || 0) * recDecay;
    const moving = Math.hypot(p.vx, p.vz) > 10;
    const swayAmp = p.crouching && !moving ? 0.8 : moving ? 4.4 : 2.5;
    st.lockedEnemyId = null;
    st.outOfRange = false;

    if (s.mouseScreenX !== null && s.mouseScreenX !== undefined) {
      const groundY = (e.canvas.height || 720) * (window.WWIIStick.CONFIG.GROUND_Y_RATIO || 0.72);
      const mouseWorldX = s.mouseScreenX + s.cameraX;
      const mouseScreenY = s.mouseScreenY;
      const aimDist = Math.hypot(mouseWorldX - p.x, mouseScreenY - (groundY + p.zOffset - 28));
      st.outOfRange = aimDist > p.range;

      let goalX = s.mouseScreenX;
      let goalY = s.mouseScreenY;

      // Soft magnetism ONLY when within suppressed pistol effective range (<= 420px) & clear LOS!
      if (!st.outOfRange) {
        let bestU = null;
        let bestD = 34;
        for (const u of s.units) {
          if (u.faction !== 'enemy' || u.hp <= 0) continue;
          if (!this.hasLineOfSight(p.x, p.zOffset, u.x, u.zOffset)) continue;
          const uDist = Math.hypot(u.x - p.x, (u.zOffset - p.zOffset) * 1.1);
          if (uDist > p.range) continue;
          const uScrX = u.x - s.cameraX;
          const uScrY = groundY + u.zOffset - 28;
          const d = Math.hypot(s.mouseScreenX - uScrX, s.mouseScreenY - uScrY);
          if (d < bestD) {
            bestD = d;
            bestU = u;
          }
        }
        if (bestU) {
          st.lockedEnemyId = bestU.id;
          // Gentle 32% soft magnetic pull (keeps user in control, never rigidly teleports)
          const uScrX = bestU.x - s.cameraX;
          const uScrY = groundY + bestU.zOffset - (p.crouching ? 36 : 28);
          goalX += (uScrX - goalX) * 0.32;
          goalY += (uScrY - goalY) * 0.32;
        }
      }

      const targetScrX = goalX + Math.sin(s.time * 1.9) * swayAmp + p.recoilKickX;
      const targetScrY = goalY + Math.sin(s.time * 3.8) * swayAmp * 0.65 + p.recoilKickY;
      if (p.aimScreenX === null) {
        p.aimScreenX = targetScrX;
        p.aimScreenY = targetScrY;
      } else {
        // Silky ultra-low-latency spring (~38ms tactile steel pistol inertia)
        const spring = 1 - Math.exp(-26 * rawDt);
        p.aimScreenX += (targetScrX - p.aimScreenX) * spring;
        p.aimScreenY += (targetScrY - p.aimScreenY) * spring;
      }
      // Keep agent's pistol arm pointing toward the physical reticle smoothly
      const muzzleY = groundY + p.zOffset + (p.crouching ? -22 : -32);
      p.aimAngle = Math.atan2(p.aimScreenY - muzzleY, (p.aimScreenX + s.cameraX) - p.x);
    }

    st.prompt = this.findBestInteractPrompt(p);

    // Process Input Buffer
    if (p.inputBuffer && p.inputBuffer.ttl > 0) {
      p.inputBuffer.ttl -= dt;
      const act = p.inputBuffer.action;
      if (p.rollTimer <= 0 && !st.takedown) {
        if (act === 'interact' && st.prompt) {
          const pr = st.prompt;
          p.inputBuffer.ttl = 0;
          if (pr.kind === 'backstab') {
            p.facing = pr.target.x >= p.x ? 1 : -1;
            p.vx = 0;
            p.vz = 0;
            st.takedown = {
              realElapsed: 0,
              dur: 0.88,
              fromX: p.x,
              fromZ: p.zOffset,
              toX: pr.target.x - pr.target.facing * 18,
              toZ: pr.target.zOffset,
              targetId: pr.target.id,
              slashed: false,
            };
          } else if (pr.kind === 'door') {
            const quiet = p.crouching;
            pr.target.doorOpen = !pr.target.doorOpen;
            if (e.sound) e.sound.playDoorOpen(quiet);
            if (!quiet && pr.target.doorOpen) {
              this.emitSoundRipple(pr.target.doorX, pr.target.zMax, 190, 'door');
            }
          } else if (pr.kind === 'sabotage') {
            pr.target.fuseTimer = 1.6;
            pr.target.lastTick = 2;
            s.floatingTexts.push({ x: pr.target.x, yOffset: -64, text: '炸藥已安放！快退開！', color: '#facc15', life: 1.4, maxLife: 1.4 });
            if (e.sound) e.sound.playSample('click', 1.0);
          } else if (pr.kind === 'pickup') {
            pr.target.taken = true;
            if (pr.target.kind === 'medkit') {
              p.hp = Math.min(p.maxHp, p.hp + 45);
              if (e.sound) e.sound.playSample('heal', 1.0);
            } else {
              p.reserveAmmo += 10;
              if (e.sound) e.sound.playReloadClick();
            }
            s.floatingTexts.push({ x: pr.target.x, yOffset: -48, text: pr.target.label, color: '#86efac', life: 1.1, maxLife: 1.1 });
          } else if (pr.kind === 'lantern') {
            pr.target.lit = false;
            if (e.sound) e.sound.playSample('click', 0.8);
            s.floatingTexts.push({ x: pr.target.x, yOffset: -54, text: '已熄燈（暗區隱蔽）', color: '#cbd5e1', life: 1.0, maxLife: 1.0 });
          }
        } else if (act === 'roll' && p.rollCd <= 0) {
          const ix = (e.keys['KeyD'] || e.keys['ArrowRight'] ? 1 : 0) - (e.keys['KeyA'] || e.keys['ArrowLeft'] ? 1 : 0);
          const iz = (e.keys['KeyS'] || e.keys['ArrowDown'] ? 1 : 0) - (e.keys['KeyW'] || e.keys['ArrowUp'] ? 1 : 0);
          const len = Math.hypot(ix, iz);
          p.rollDirX = len > 0 ? ix / len : p.facing;
          p.rollDirZ = len > 0 ? iz / len : 0;
          p.rollDir = p.rollDirX >= 0 ? 1 : -1;
          p.facing = p.rollDir;
          p.rollTimer = 0.34;
          p.rollCd = 2.1;
          p.crouching = false;
          p.inputBuffer.ttl = 0;
          if (e.sound) e.sound.playRoll();
          this.emitSoundRipple(p.x, p.zOffset, 95, 'roll');
        }
      }
    }

    // Movement: Takedown (frozen input) / Roll / 2.5D WASD
    if (st.takedown) {
      if (p.bayonetAnim > 0) p.bayonetAnim = Math.max(0, p.bayonetAnim - rawDt * 2.8);
    } else if (p.rollTimer > 0) {
      p.rollTimer -= dt;
      const next = this.canWalkTo(p.x + p.rollDirX * 300 * dt, p.zOffset + p.rollDirZ * 150 * dt, p.x, p.zOffset);
      p.x = next.x;
      p.zOffset = next.z;
      p.walkPhase += dt * 18;
    } else {
      const ix = (e.keys['KeyD'] || e.keys['ArrowRight'] ? 1 : 0) - (e.keys['KeyA'] || e.keys['ArrowLeft'] ? 1 : 0);
      const iz = (e.keys['KeyS'] || e.keys['ArrowDown'] ? 1 : 0) - (e.keys['KeyW'] || e.keys['ArrowUp'] ? 1 : 0);
      const len = Math.hypot(ix, iz) || 1;
      const spdMult = p.crouching ? 0.56 : 1.0;
      const tvx = (ix / len) * p.speed * spdMult;
      const tvz = (iz / len) * p.zSpeed * spdMult;
      const accel = ix !== 0 || iz !== 0 ? 1 / 0.06 : 1 / 0.08;
      p.vx += (tvx - p.vx) * Math.min(1, dt * accel);
      p.vz += (tvz - p.vz) * Math.min(1, dt * accel);
      if (Math.abs(p.vx) < 2 && ix === 0) p.vx = 0;
      if (Math.abs(p.vz) < 2 && iz === 0) p.vz = 0;

      const next = this.canWalkTo(p.x + p.vx * dt, p.zOffset + p.vz * dt, p.x, p.zOffset);
      p.x = next.x;
      p.zOffset = next.z;

      if (Math.hypot(p.vx, p.vz) > 10) {
        p.walkPhase += dt * (p.crouching ? 6.5 : 10.5);
        if (Math.abs(p.vx) > 6) p.facing = p.vx > 0 ? 1 : -1;
        const wet = this.isInPuddle(p.x, p.zOffset);
        if (e.sound) e.sound.playFootstep(wet, p.crouching);
        if (wet && !p.crouching && st.puddleSplashCd <= 0) {
          st.puddleSplashCd = 0.55;
          this.emitSoundRipple(p.x, p.zOffset, 130, 'water');
        }
      }

      if (Math.hypot(p.vx, p.vz) < 8) {
        p.aimStability = Math.min(1, p.aimStability + dt * (p.crouching ? 4.0 : 2.1));
      } else {
        p.aimStability = Math.max(0.1, p.aimStability - dt * 1.8);
      }
      if (e.isMouseFiring) this.firePistol();
    }

    // Concealment & Smooth Building Cutaway Facade
    p.inDarkZone = !this.isInLitZone(p.x, p.zOffset);
    p.stealthHidden = p.crouching && (this.isNearCover(p.x, p.zOffset) || p.inDarkZone) && p.rollTimer <= 0 && p.lungeTimer <= 0;
    st.coverVignette += ((p.stealthHidden ? 1 : 0) - st.coverVignette) * Math.min(1, dt * 8);
    p.crouchAmount += ((p.crouching ? 0.95 : 0) - p.crouchAmount) * Math.min(1, dt * 14);
    p.runPhase = p.walkPhase;
    p.isMoving = Math.hypot(p.vx, p.vz) > 6 || p.rollTimer > 0;
    p.shootAnim = p.recoil;
    p.reloadTime = p.reloadDuration;

    const pBld = this.getBuildingAt(p.x, p.zOffset);
    for (const b of st.buildings) {
      const targetCut = (pBld && pBld.id === b.id) || b.doorOpen ? 0.14 : 1.0;
      b.cutaway += (targetCut - b.cutaway) * Math.min(1, dt * 7);
    }

    // Look-Ahead Camera
    const canvasW = e.canvas.width || 1280;
    const maxCam = Math.max(0, st.worldWidth - canvasW);
    let lookDir = p.facing;
    if (s.mouseScreenX !== null && s.mouseScreenX !== undefined) {
      const mRel = s.mouseScreenX - (p.x - s.cameraX);
      if (Math.abs(mRel) > 30) lookDir = mRel > 0 ? 1 : -1;
    }
    const desiredCam = Math.max(0, Math.min(maxCam, p.x + lookDir * 135 - canvasW * 0.48));
    s.cameraX += (desiredCam - s.cameraX) * Math.min(1, dt * 6.5);

    // Sabotage Demolition Fuses (with ticking sound!)
    for (const tgt of st.sabotageTargets) {
      if (!tgt.destroyed && tgt.fuseTimer > 0) {
        tgt.fuseTimer -= dt;
        const tickBucket = Math.ceil(tgt.fuseTimer * 4);
        if (tickBucket !== tgt.lastTick && tgt.fuseTimer > 0) {
          tgt.lastTick = tickBucket;
          if (e.sound) e.sound.playFuseTick();
        }
        if (tgt.fuseTimer <= 0) {
          tgt.destroyed = true;
          s.shake = 12;
          s.skyFlash = 0.7;
          if (e.sound) e.sound.playSample('explosion_big', 1.15);
          for (let k = 0; k < 24; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 210;
            s.particles.push({
              x: tgt.x, yOffset: -18, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 95,
              life: 0.78, maxLife: 0.78, size: 4 + Math.random() * 4, color: k % 2 === 0 ? '#f97316' : '#fde047', gravity: 260,
            });
          }
          s.floatingTexts.push({ x: tgt.x, yOffset: -72, text: `目標摧毀：${tgt.name}！`, color: '#86efac', life: 1.8, maxLife: 1.8 });
          this.emitSoundRipple(tgt.x, tgt.z, 440, 'shot');
        }
      }
    }

    // Thrown Stones
    for (let i = st.stones.length - 1; i >= 0; i--) {
      const stone = st.stones[i];
      stone.x += stone.vx * dt;
      stone.z += stone.vz * dt;
      stone.vy += stone.g * dt;
      stone.y += stone.vy * dt;
      if (stone.y >= 0) {
        if (e.sound) e.sound.playStoneHit();
        this.emitSoundRipple(stone.x, stone.z, 230, 'stone');
        st.stones.splice(i, 1);
      }
    }

    // Ripples
    for (let i = st.ripples.length - 1; i >= 0; i--) {
      const rp = st.ripples[i];
      rp.life -= dt;
      const prog = 1 - Math.max(0, rp.life) / rp.maxLife;
      rp.r = 12 + (rp.maxR - 12) * (1 - Math.pow(1 - prog, 2));
      if (rp.life <= 0) st.ripples.splice(i, 1);
    }

    // Sweeping Searchlight
    let inSearchlight = false;
    for (const sl of st.searchlights) {
      sl.phase += dt * sl.speed;
      sl.x = sl.sweepCenter + Math.sin(sl.phase) * sl.sweepRange;
      if (!p.stealthHidden && !pBld && p.rollTimer <= 0 && Math.abs(p.x - sl.x) < sl.beamWidth * 0.55) {
        inSearchlight = true;
      }
    }

    // Enemy 2.5D Patrol & Alert AI
    for (const u of s.units) {
      if (u.faction !== 'enemy' || u.hp <= 0) continue;
      if (u.attackTimer > 0) u.attackTimer = Math.max(0, u.attackTimer - dt);
      if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 6);
      u.shootAnim = u.recoil;

      const dx = p.x - u.x;
      const dz = p.zOffset - u.zOffset;
      const dist = Math.hypot(dx, dz * 1.4);
      const inFront = (dx > 0 && u.facing === 1) || (dx < 0 && u.facing === -1);
      const coneHalfZ = 14 + (Math.abs(dx) / (u.visionRange || 230)) * 28;
      const darkMult = p.inDarkZone ? 0.58 : 1.0;
      const effectiveRange = (p.stealthHidden ? 36 : p.crouching ? u.visionRange * 0.65 : u.visionRange) * darkMult;
      const los = this.hasLineOfSight(u.x, u.zOffset, p.x, p.zOffset);
      const seesPlayer = los && ((inFront && Math.abs(dx) < effectiveRange && Math.abs(dz) < coneHalfZ && !p.stealthHidden) || (inSearchlight && dist < 340));

      if (seesPlayer) {
        const gain = dist < 105 || inSearchlight ? 2.4 : 1.15;
        u.alertLevel = Math.min(1, u.alertLevel + dt * gain);
        if (u.alertLevel >= 1) {
          if (u.aiState !== 'alert') {
            u.aiState = 'alert';
            st.alertsTriggered++;
            if (e.sound) e.sound.playSample('whistle', 0.85);
            s.floatingTexts.push({ x: u.x, yOffset: -62, text: '! 發現敵蹤', color: '#ef4444', life: 1.2, maxLife: 1.2 });
          }
          u.investigateX = p.x;
          u.investigateZ = p.zOffset;
          u.investigateTimer = 4.5;
        }
      } else {
        u.alertLevel = Math.max(0, u.alertLevel - dt * 0.42);
        if (u.aiState === 'alert' && u.alertLevel <= 0.05) {
          u.aiState = 'investigate';
          u.investigateTimer = 3.2;
        }
      }

      if (u.aiState === 'alert') {
        u.facing = p.x >= u.x ? 1 : -1;
        u.isMoving = false;
        if (dist > 240 && los) {
          const next = this.canWalkTo(u.x + u.facing * u.speed * 1.35 * dt, u.zOffset + Math.sign(dz) * 28 * dt, u.x, u.zOffset);
          u.x = next.x;
          u.zOffset = next.z;
          u.walkPhase += dt * 9;
          u.isMoving = true;
        }
        if (dist <= u.range && los && u.attackTimer <= 0 && !p.stealthHidden) {
          u.attackTimer = u.attackCooldown;
          u.recoil = 1.0;
          s.projectiles.push({
            x: u.x + u.facing * 18, yOffset: -30, zOffset: u.zOffset,
            vx: u.facing * 650, vy: (Math.random() - 0.5) * 40, damage: u.damage, faction: 'enemy', ttl: 0.65, color: '#f87171',
          });
          if (e.sound) e.sound.playSample('rifle', 0.9);
        }
      } else if (u.aiState === 'investigate') {
        const ix = u.investigateX !== null ? u.investigateX : u.x;
        const iz = u.investigateZ !== null ? u.investigateZ : u.zOffset;
        if (Math.hypot(ix - u.x, iz - u.zOffset) > 20) {
          u.facing = ix >= u.x ? 1 : -1;
          const next = this.canWalkTo(u.x + Math.sign(ix - u.x) * u.speed * 1.1 * dt, u.zOffset + Math.sign(iz - u.zOffset) * 28 * dt, u.x, u.zOffset);
          u.x = next.x;
          u.zOffset = next.z;
          u.walkPhase += dt * 7.5;
          u.isMoving = true;
        } else {
          u.isMoving = false;
          u.investigateTimer -= dt;
          if (u.investigateTimer <= 0) {
            u.aiState = 'patrol';
            u.investigateX = null;
          }
        }
      } else {
        if (u.pauseTimer > 0) {
          u.pauseTimer -= dt;
          u.isMoving = false;
        } else {
          u.x += u.facing * u.speed * dt;
          u.walkPhase += dt * 6;
          u.isMoving = true;
          if (u.x <= u.patrolMin) { u.x = u.patrolMin; u.facing = 1; u.pauseTimer = 1.3; }
          else if (u.x >= u.patrolMax) { u.x = u.patrolMax; u.facing = -1; u.pauseTimer = 1.3; }
        }
      }
      u.runPhase = u.walkPhase;
    }

    // Option A: WYSIWYG 2D Screen-Space Projectiles + Solid Wall LOS + Lanterns + Ground Curb Ricochet
    const groundYNow = (e.canvas.height || 720) * (window.WWIIStick.CONFIG.GROUND_Y_RATIO || 0.72);
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const pr = s.projectiles[i];
      pr.prevX = pr.x;
      pr.prevScreenY = pr.screenY !== undefined ? pr.screenY : groundYNow + (pr.zOffset || 0) + (pr.yOffset || 0);
      const stepX = pr.vx * dt;
      if (pr.gravity) pr.vy = (pr.vy || 0) + pr.gravity * dt;
      const stepY = (pr.vy || 0) * dt;
      pr.x += stepX;
      if (pr.screenY !== undefined) {
        pr.screenY += stepY;
        pr.zOffset = 0;
        pr.yOffset = pr.screenY - groundYNow;
      } else {
        pr.yOffset += stepY;
        pr.screenY = groundYNow + (pr.zOffset || 0) + pr.yOffset;
      }
      pr.distTraveled = (pr.distTraveled || 0) + Math.hypot(stepX, stepY);
      pr.ttl -= dt;
      let hit = false;

      // Ground curb impact (bottom edge of 2.5D cobblestone street)
      if (pr.screenY >= groundYNow + 78) {
        hit = true;
        if (e.sound) e.sound.playRicochet();
        for (let k = 0; k < 5; k++) {
          s.particles.push({
            x: pr.x, yOffset: 52, vx: -pr.vx * 0.12 + (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 100,
            life: 0.24, maxLife: 0.24, size: 2.0, color: k % 2 === 0 ? '#fde047' : '#fb923c', gravity: 340,
          });
        }
      } else if (pr.faction === 'ally') {
        // Check shootable lanterns!
        for (const l of st.lanterns) {
          const lScrY = groundYNow + l.z - 72;
          if (l.lit && Math.abs(pr.x - l.x) < 18 && Math.abs(pr.screenY - lScrY) < 22) {
            l.lit = false;
            hit = true;
            if (e.sound) e.sound.playGlassBreak();
            for (let k = 0; k < 8; k++) {
              s.particles.push({
                x: l.x, yOffset: l.z - 72, vx: (Math.random() - 0.5) * 130, vy: -40 + Math.random() * 90,
                life: 0.38, maxLife: 0.38, size: 2.0, color: '#fef08a', gravity: 320,
              });
            }
            this.emitSoundRipple(l.x, l.z, 150, 'stone');
            break;
          }
        }
        if (!hit) {
          for (const u of s.units) {
            if (u.faction !== 'enemy' || u.hp <= 0) continue;
            const uFootY = groundYNow + (u.zOffset || 24);
            // Swept X check so fast bullets never tunnel past a stickman across a single frame!
            const minX = Math.min(pr.prevX, pr.x) - 18;
            const maxX = Math.max(pr.prevX, pr.x) + 18;
            if (u.x >= minX && u.x <= maxX && pr.screenY >= uFootY - 52 && pr.screenY <= uFootY + 4) {
              // Strictly block if a solid closed building wall separates shooter and enemy!
              if (pr.sourceX !== undefined && !this.hasLineOfSight(pr.sourceX, pr.sourceZ, u.x, u.zOffset)) {
                hit = true;
                if (e.sound) e.sound.playRicochet();
                for (let k = 0; k < 5; k++) {
                  s.particles.push({
                    x: pr.x, yOffset: pr.yOffset, vx: -pr.vx * 0.14 + (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60,
                    life: 0.24, maxLife: 0.24, size: 2.1, color: '#a8a29e', gravity: 300,
                  });
                }
                break;
              }
              const isHeadshot = pr.screenY <= uFootY - 32 || pr.isPinpoint;
              const dmg = Math.round(pr.damage * (isHeadshot ? 1.85 : 1.0));
              u.hp -= dmg;
              u.aiState = 'alert';
              u.alertLevel = 1;
              u.facing = p.x >= u.x ? 1 : -1;
              p.hitConfirmTimer = 0.22;
              p.hitConfirmCrit = isHeadshot;
              if (isHeadshot && e.sound) e.sound.playCritHit();
              s.floatingTexts.push({
                x: u.x, yOffset: u.zOffset - 58, text: isHeadshot ? `爆頭 -${dmg}!` : `-${dmg}`,
                color: isHeadshot ? '#facc15' : '#fef08a', life: 0.85, maxLife: 0.85,
              });
              if (u.hp <= 0) {
                s.stats.kills++;
                this.spawnFallingBody(u, pr.vx >= 0 ? 1 : -1, isHeadshot ? 1.25 : 0.95, isHeadshot);
              }
              hit = true;
              break;
            }
          }
        }
      } else {
        const pFootY = groundYNow + (p.zOffset || 24);
        if (Math.abs(pr.x - p.x) < 16 && Math.abs(pr.screenY - (pFootY - 26)) < 30 && p.rollTimer <= 0 && !p.stealthHidden) {
          p.hp -= pr.damage;
          s.shake = Math.max(s.shake, 4.5);
          s.floatingTexts.push({ x: p.x, yOffset: p.zOffset - 52, text: `-${pr.damage}`, color: '#f87171', life: 0.7, maxLife: 0.7 });
          hit = true;
          if (p.hp <= 0) { this.finishMission(false); return; }
        }
      }
      if (hit || pr.ttl <= 0 || (pr.maxRange && pr.distTraveled > pr.maxRange)) s.projectiles.splice(i, 1);
    }

    // Bouncing Brass Casings (with clink sound!) & Dust Puffs
    if ((Math.hypot(p.vx, p.vz) > 95 || p.rollTimer > 0) && Math.random() < dt * 9) {
      st.dustPuffs.push({
        x: p.x - p.facing * 6, z: p.zOffset, y: -2,
        vx: -p.vx * 0.15 + (Math.random() - 0.5) * 18, vy: -14 - Math.random() * 14,
        r: 3.5, grow: 10, life: 0.36, maxLife: 0.36, color: 'rgba(148, 140, 124,',
      });
    }
    for (let i = st.casings.length - 1; i >= 0; i--) {
      const c = st.casings[i];
      c.x += c.vx * dt;
      c.vy += 520 * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      c.life -= dt;
      if (c.y >= 0) {
        c.y = 0;
        if (c.bounces < 2 && Math.abs(c.vy) > 35) {
          if (c.bounces === 0 && e.sound) e.sound.playCasingClink();
          c.vy = -c.vy * 0.42;
          c.vx *= 0.62;
          c.vrot *= 0.55;
          c.bounces++;
        } else { c.vy = 0; c.vx *= 0.82; c.vrot = 0; }
      }
      if (c.life <= 0) st.casings.splice(i, 1);
    }
    for (let i = st.dustPuffs.length - 1; i >= 0; i--) {
      const d = st.dustPuffs[i];
      d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.grow * dt; d.life -= dt;
      if (d.life <= 0) st.dustPuffs.splice(i, 1);
    }
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i];
      pt.x += (pt.vx || 0) * dt; pt.yOffset = (pt.yOffset || 0) + (pt.vy || 0) * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      pt.life -= dt;
      if (pt.life <= 0) s.particles.splice(i, 1);
    }
    for (let i = s.slashArcs.length - 1; i >= 0; i--) {
      s.slashArcs[i].life -= dt;
      if (s.slashArcs[i].life <= 0) s.slashArcs.splice(i, 1);
    }
    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      s.floatingTexts[i].yOffset -= 26 * dt;
      s.floatingTexts[i].life -= dt;
      if (s.floatingTexts[i].life <= 0) s.floatingTexts.splice(i, 1);
    }
    // Update Physics-Driven Natural Toppling Corpses & Spinning Helmets
    for (const fb of st.fallingBodies || []) {
      if (fb.settled) continue;
      fb.x += fb.vx * dt;
      fb.vx *= Math.exp(-3.2 * dt);
      fb.vy += 460 * dt;
      fb.y += fb.vy * dt;
      if (fb.y > 0) {
        fb.y = 0;
        fb.vy = 0;
      }
      // Realistic inverted-pendulum gravity torque: sin(angle) accelerates the fall!
      const torque = Math.sin(fb.angle) * 28;
      fb.omega += torque * dt;
      fb.angle += fb.omega * dt;
      const limit = fb.fallDir * (Math.PI * 0.49);
      if ((fb.fallDir > 0 && fb.angle >= limit) || (fb.fallDir < 0 && fb.angle <= limit)) {
        fb.angle = limit;
        if (fb.bounces < 1 && Math.abs(fb.omega) > 2.2) {
          fb.omega = -fb.omega * 0.24;
          fb.vx *= 0.4;
          fb.bounces++;
          // Body impact dust puff on cobblestones
          st.dustPuffs.push({
            x: fb.x + fb.fallDir * 24, z: fb.z, y: -2,
            vx: fb.fallDir * 16, vy: -14, r: 5, grow: 14, life: 0.45, maxLife: 0.45, color: 'rgba(155, 146, 132,',
          });
          if (e.sound) e.sound.playFootstep(this.isInPuddle(fb.x, fb.z), false);
        } else {
          fb.omega = 0;
          fb.vx = 0;
          fb.settled = true;
        }
      }
    }
    for (const hm of st.helmets || []) {
      hm.x += hm.vx * dt;
      hm.vy += 520 * dt;
      hm.y += hm.vy * dt;
      hm.rot += hm.vrot * dt;
      if (hm.y >= 0) {
        hm.y = 0;
        if (hm.bounces < 2 && Math.abs(hm.vy) > 40) {
          hm.vy = -hm.vy * 0.38;
          hm.vx *= 0.58;
          hm.vrot *= 0.5;
          hm.bounces++;
          if (e.sound) e.sound.playCasingClink();
        } else {
          hm.vy = 0; hm.vx *= 0.8; hm.vrot = 0;
        }
      }
    }

    for (const r of st.rain) {
      r.y += r.spd * dt;
      r.x -= r.spd * 0.14 * dt;
      if (r.y > 1) { r.y = -0.05; r.x = Math.random(); }
    }

    s.units = s.units.filter((u) => u.hp > 0);

    // Victory check
    const allDestroyed = st.sabotageTargets.every((t) => t.destroyed);
    if (allDestroyed && Math.hypot(p.x - st.extractX, (p.zOffset - st.extractZ) * 1.4) <= 55) {
      this.finishMission(true);
    }
  }

  finishMission(win) {
    const e = this.engine;
    const s = e.state;
    if (s.result) return;
    s.result = win ? 'win' : 'loss';
    s.running = false;
    if (e.canvas) e.canvas.style.cursor = '';
    if (e.sound && typeof e.sound.stopAmbience === 'function') e.sound.stopAmbience();
    const earnedMedals = win ? 2 : 0;
    if (win) {
      e.saveData.medals = (e.saveData.medals || 0) + earnedMedals;
      e.saveProgress();
    }
    e.onStateChange('battle_end', {
      win,
      earnedPoints: win ? 2 : 0,
      earnedMedals,
      stars: win ? (s.stealth && s.stealth.alertsTriggered === 0 ? 3 : 2) : 0,
      state: s,
      battleXp: {},
    });
  }
}

/**
 * Lazy-loaded Realistic 1937 Shanghai 2.5D Scene Asset Pack (assets/stealth/)
 * Gracefully falls back to procedural canvas rendering while images are loading.
 */
window.WWIIStick.STEALTH_ASSETS = window.WWIIStick.STEALTH_ASSETS || {
  _started: false,
  imgs: {},
};

function getStealthAsset(key) {
  const store = window.WWIIStick.STEALTH_ASSETS;
  if (!store._started) {
    store._started = true;
    const manifest = {
      bg_skyline: 'assets/stealth/bg_skyline.jpg?v=1',
      road_tile: 'assets/stealth/road_tile.jpg?v=1',
      bldg_facade: 'assets/stealth/bldg_facade.jpg?v=1',
      bldg_interior: 'assets/stealth/bldg_interior.jpg?v=1',
      prop_truck: 'assets/stealth/prop_truck.png?v=1',
      prop_sandbags: 'assets/stealth/prop_sandbags.png?v=1',
      prop_artillery: 'assets/stealth/prop_artillery.png?v=1',
      prop_crates: 'assets/stealth/prop_crates.png?v=1',
    };
    if (typeof Image !== 'undefined') {
      for (const [k, src] of Object.entries(manifest)) {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        store.imgs[k] = img;
      }
    }
  }
  const img = store.imgs[key];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Custom 1937 Shanghai Suzhou Creek Night Sky & Parallax Backdrop (replaces London Blitz!)
 */
window.WWIIStick.renderShanghaiBackdrop = function (ctx, width, height, groundY, cameraX, time) {
  // Deep smoky indigo-amber 1937 autumn night sky base
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#0a0d14');
  sky.addColorStop(0.55, '#171c26');
  sky.addColorStop(0.88, '#2c2520');
  sky.addColorStop(1, '#3d2c1e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY + 4);

  const bgImg = getStealthAsset('bg_skyline');
  if (bgImg) {
    // Seamless horizontally tiled photorealistic 1937 Shanghai waterfront with slow parallax
    const drawH = Math.max(groundY + 8, 360);
    const drawW = Math.round(drawH * (bgImg.naturalWidth / bgImg.naturalHeight));
    const drawY = groundY + 8 - drawH;
    const off = -(((cameraX * 0.16) % drawW) + drawW) % drawW;
    ctx.save();
    for (let x = off - drawW; x < width + drawW; x += drawW) {
      ctx.drawImage(bgImg, x, drawY, drawW + 1, drawH);
    }
    // Subtle atmospheric darkening scrim so foreground silhouettes & vision cones pop
    const scrim = ctx.createLinearGradient(0, 0, 0, groundY + 4);
    scrim.addColorStop(0, 'rgba(7, 9, 13, 0.28)');
    scrim.addColorStop(0.55, 'rgba(10, 12, 16, 0.08)');
    scrim.addColorStop(1, 'rgba(14, 15, 17, 0.42)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, groundY + 4);
    ctx.restore();
  }

  // Subtle distant pulsing fire glow from Zhabei district
  const firePulse = 0.85 + Math.sin(time * 2.7) * 0.15;
  const fire = ctx.createRadialGradient(width * 0.72 - cameraX * 0.03, groundY, 20, width * 0.72 - cameraX * 0.03, groundY, width * 0.45);
  fire.addColorStop(0, `rgba(217, 119, 6, ${(0.20 * firePulse).toFixed(3)})`);
  fire.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = fire;
  ctx.fillRect(0, 0, width, groundY);

  // Distant sweeping Huangpu searchlights
  for (let i = 0; i < 3; i++) {
    const bx = ((i * 520 + 180 - cameraX * 0.08) % (width + 400)) - 120;
    const ang = -Math.PI / 2 + Math.sin(time * (0.32 + i * 0.14) + i * 2.1) * 0.45;
    ctx.save();
    ctx.translate(bx, groundY);
    ctx.rotate(ang);
    const beam = ctx.createLinearGradient(0, 0, groundY * 0.95, 0);
    beam.addColorStop(0, 'rgba(235, 224, 185, 0.11)');
    beam.addColorStop(1, 'rgba(235, 224, 185, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(groundY * 0.95, -24);
    ctx.lineTo(groundY * 0.95, 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Procedural skyline fallback while bg_skyline.jpg is loading
  if (!bgImg) {
    ctx.save();
    const farOff = -(cameraX * 0.12) % 360;
    for (let x = farOff - 360; x < width + 360; x += 360) {
      const bldgs = [
        { ox: 10, w: 68, h: 112 },
        { ox: 88, w: 54, h: 86 },
        { ox: 152, w: 88, h: 138 },
        { ox: 250, w: 62, h: 98 },
        { ox: 318, w: 36, h: 72 },
      ];
      for (const b of bldgs) {
        ctx.fillStyle = '#12151c';
        ctx.fillRect(x + b.ox, groundY - b.h, b.w, b.h);
        ctx.fillStyle = 'rgba(250, 204, 110, 0.28)';
        for (let wy = groundY - b.h + 10; wy < groundY - 14; wy += 16) {
          for (let wx = x + b.ox + 8; wx < x + b.ox + b.w - 10; wx += 14) {
            if (((Math.floor(wx) * 13 + wy * 7) % 11) > 4) {
              ctx.fillRect(wx, wy, 5, 8);
            }
          }
        }
      }
    }
    ctx.restore();

    ctx.save();
    const midOff = -(cameraX * 0.28) % 640;
    for (let x = midOff - 640; x < width + 640; x += 640) {
      ctx.fillStyle = '#17181b';
      ctx.fillRect(x + 40, groundY - 156, 210, 156);
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 40, groundY - 156, 210, 156);
      ctx.fillStyle = '#0c0d10';
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 7; c++) {
          ctx.fillRect(x + 56 + c * 26, groundY - 142 + r * 26, 14, 16);
        }
      }
      ctx.fillStyle = '#141517';
      ctx.beginPath();
      ctx.moveTo(x + 280, groundY);
      ctx.lineTo(x + 280, groundY - 96);
      ctx.lineTo(x + 340, groundY - 110);
      ctx.lineTo(x + 390, groundY - 78);
      ctx.lineTo(x + 470, groundY - 92);
      ctx.lineTo(x + 540, groundY - 64);
      ctx.lineTo(x + 590, groundY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
};

/**
 * 2.5D Ground & Building Back-Layer Renderer (drawn BEFORE units for accurate depth occlusion!)
 */
window.WWIIStick.renderStealthBackLayer = function (ctx, groundY, state, height) {
  const st = state.stealth;
  if (!st) return;

  ctx.save();
  // 2.5D Cobblestone Street Band (z = 0..76)
  const roadImg = getStealthAsset('road_tile');
  if (roadImg) {
    const roadH = 78;
    const tileW = 280;
    for (let rx = 0; rx < st.worldWidth + tileW; rx += tileW) {
      ctx.drawImage(roadImg, rx, groundY, tileW + 1, roadH);
    }
    // Soft depth grounding at wall base (top) and riverbank curb (bottom)
    const roadShade = ctx.createLinearGradient(0, groundY, 0, groundY + roadH);
    roadShade.addColorStop(0, 'rgba(6, 7, 9, 0.52)');
    roadShade.addColorStop(0.22, 'rgba(6, 7, 9, 0.08)');
    roadShade.addColorStop(0.78, 'rgba(6, 7, 9, 0.14)');
    roadShade.addColorStop(1, 'rgba(5, 8, 12, 0.62)');
    ctx.fillStyle = roadShade;
    ctx.fillRect(0, groundY, st.worldWidth, roadH);
  } else {
    const roadGrad = ctx.createLinearGradient(0, groundY, 0, groundY + 78);
    roadGrad.addColorStop(0, '#1e1f21');
    roadGrad.addColorStop(0.45, '#252627');
    roadGrad.addColorStop(1, '#191b1d');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, groundY, st.worldWidth, 78);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let z = 12; z <= 72; z += 14) {
      ctx.beginPath();
      ctx.moveTo(0, groundY + z);
      ctx.lineTo(st.worldWidth, groundY + z);
      ctx.stroke();
    }
  }

  // Suzhou Creek foreground stone embankment curb & dark water
  ctx.fillStyle = '#1b1e21';
  ctx.fillRect(0, groundY + 76, st.worldWidth, 12);
  ctx.fillStyle = 'rgba(200, 210, 220, 0.10)';
  ctx.fillRect(0, groundY + 76, st.worldWidth, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, groundY + 86, st.worldWidth, 3);
  const waterGrad = ctx.createLinearGradient(0, groundY + 88, 0, Math.max(groundY + 140, height));
  waterGrad.addColorStop(0, '#0a1218');
  waterGrad.addColorStop(0.4, '#0f1b24');
  waterGrad.addColorStop(1, '#060a0e');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, groundY + 88, st.worldWidth, Math.max(60, height - groundY - 88));

  // Rain Puddles (with faint reflective shimmer)
  for (const pd of st.puddles) {
    ctx.fillStyle = 'rgba(58, 92, 114, 0.34)';
    ctx.beginPath();
    ctx.ellipse(pd.x, groundY + pd.z, pd.rx, pd.rz, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 205, 225, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Enterable Building Interiors (realistic brick & timber cutaway + warm lamp glow)
  const intImg = getStealthAsset('bldg_interior');
  for (const b of st.buildings) {
    const by = groundY + b.zMin;
    const bh = 96;
    const floorD = b.zMax - b.zMin;
    const totalH = bh + floorD;
    if (intImg) {
      ctx.save();
      ctx.drawImage(intImg, b.x, by - bh, b.w, totalH);
      // Subtle tint so iron depots read slightly cooler than wooden guardhouse
      ctx.fillStyle = b.kind === 'iron' ? 'rgba(10, 16, 22, 0.24)' : 'rgba(22, 14, 8, 0.12)';
      ctx.fillRect(b.x, by - bh, b.w, totalH);
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(b.x, by - bh, b.w, totalH);
      ctx.restore();
    } else {
      ctx.fillStyle = b.kind === 'iron' ? '#242321' : '#2a241d';
      ctx.fillRect(b.x, by, b.w, floorD);
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.2)';
      ctx.strokeRect(b.x, by, b.w, floorD);
      ctx.fillStyle = '#1b1917';
      ctx.fillRect(b.x, by - bh, b.w, bh);
    }
    // Warm overhead interior bulb cone (subtle flicker)
    const flicker = 0.92 + Math.sin(state.time * 7.3 + b.x) * 0.08;
    const lamp = ctx.createRadialGradient(b.x + b.w * 0.5, by - bh + 22, 4, b.x + b.w * 0.5, by + 6, b.w * 0.52);
    lamp.addColorStop(0, `rgba(250, 204, 110, ${(0.22 * flicker).toFixed(3)})`);
    lamp.addColorStop(1, 'rgba(250, 204, 110, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(b.x, by - bh, b.w, totalH);
  }

  // Pickup Supplies (Medkits & Ammo Crates)
  for (const pk of st.pickups) {
    if (pk.taken) continue;
    const py = groundY + pk.z;
    const bob = Math.sin(state.time * 4 + pk.x) * 2;
    ctx.save();
    ctx.translate(pk.x, py + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 1 - bob, 11, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pk.kind === 'medkit' ? '#e5e7eb' : '#4d5d44';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-10, -14, 20, 14);
    ctx.strokeRect(-10, -14, 20, 14);
    if (pk.kind === 'medkit') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-2, -11, 4, 8);
      ctx.fillRect(-4, -9, 8, 4);
    }
    ctx.restore();
  }

  // Sabotage Targets inside artillery/ammo depots
  const artImg = getStealthAsset('prop_artillery');
  const crateImg = getStealthAsset('prop_crates');
  for (const tgt of st.sabotageTargets) {
    const ty = groundY + tgt.z;
    ctx.save();
    ctx.translate(tgt.x, ty);
    if (tgt.destroyed) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 38, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#181513';
      ctx.fillRect(-26, -10, 52, 10);
      ctx.fillStyle = '#86efac';
      ctx.font = '800 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('已摧毀', 0, -22);
    } else {
      const isArtillery = tgt.id === 'art1' || (tgt.name && tgt.name.includes('砲'));
      const sprite = isArtillery ? artImg : crateImg;
      // Subtle pulsing objective ring on floor for crisp readability
      const pulse = 0.55 + Math.sin(state.time * 4.5 + tgt.x) * 0.3;
      ctx.strokeStyle = tgt.fuseTimer > 0
        ? `rgba(248, 113, 113, ${(0.55 + pulse * 0.4).toFixed(2)})`
        : `rgba(250, 204, 21, ${(0.32 + pulse * 0.25).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 1, isArtillery ? 44 : 30, 8, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (sprite) {
        const sw = isArtillery ? 104 : 58;
        const sh = Math.round(sw * (sprite.naturalHeight / sprite.naturalWidth));
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 1, sw * 0.44, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(sprite, -sw * 0.5, -sh + 3, sw, sh);
        ctx.font = '800 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.fillRect(-46, -sh - 19, 92, 16);
        ctx.fillStyle = tgt.fuseTimer > 0 ? '#f87171' : '#fde047';
        ctx.fillText(tgt.fuseTimer > 0 ? `引爆 ${tgt.fuseTimer.toFixed(1)}s` : tgt.name, 0, -sh - 7);
      } else {
        ctx.fillStyle = '#2f2b24';
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-24, -26, 48, 26);
        ctx.strokeRect(-24, -26, 48, 26);
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(8, -22); ctx.lineTo(36, -34); ctx.stroke();
        ctx.font = '800 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = tgt.fuseTimer > 0 ? '#f87171' : '#fde047';
        ctx.fillText(tgt.fuseTimer > 0 ? `引爆 ${tgt.fuseTimer.toFixed(1)}s` : tgt.name, 0, -38);
      }
    }
    ctx.restore();
  }

  // Note: Falling & settled corpses are rendered directly via renderer.drawStickman()
  // in src/renderer.js so dead bodies match living enemies 100% identically!
  for (const hm of st.helmets || []) {
    ctx.save();
    ctx.translate(hm.x, groundY + hm.z + hm.y - 3);
    ctx.rotate(hm.rot);
    ctx.fillStyle = '#4a4c39';
    ctx.beginPath(); ctx.arc(0, 0, 4.8, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Note: 2.5D building front facades & props are drawn in unified z-sorted order by renderer.js
  ctx.restore();
};

/**
 * Draw a single 2.5D building exterior front facade (called at exact z = b.zMax by painter's algorithm)
 */
window.WWIIStick.drawStealthBuildingFacade = function (ctx, groundY, b) {
  const frontY = groundY + b.zMax;
  const bh = 96;
  const facImg = getStealthAsset('bldg_facade');

  ctx.save();
  ctx.globalAlpha = Math.max(0.12, b.cutaway);
  if (facImg) {
    // Crop the lower 2/3 band matching target aspect ratio so bricks & windows never squash
    const srcW = facImg.naturalWidth;
    const srcH = Math.min(facImg.naturalHeight, Math.round(srcW / (b.w / bh)));
    const srcY = Math.max(0, facImg.naturalHeight - srcH);
    ctx.drawImage(facImg, 0, srcY, srcW, srcH, b.x, frontY - bh, b.w, bh);
    // Subtle architectural tint differentiating iron depots vs wooden guardhouse
    ctx.fillStyle = b.kind === 'iron' ? 'rgba(14, 22, 30, 0.24)' : 'rgba(34, 22, 12, 0.14)';
    ctx.fillRect(b.x, frontY - bh, b.w, bh);
  } else {
    ctx.fillStyle = b.kind === 'iron' ? '#222427' : '#2a2420';
    ctx.fillRect(b.x, frontY - bh, b.w, bh);
  }
  // Base grounding shadow line & crisp brass frame
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(b.x, frontY - 4, b.w, 6);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(b.x, frontY - bh, b.w, bh);

  // Roof cornice & nameplate plaque (dark backing for crisp legibility over brick)
  ctx.fillStyle = '#121316';
  ctx.fillRect(b.x - 4, frontY - bh - 9, b.w + 8, 9);
  ctx.fillStyle = 'rgba(212, 175, 55, 0.22)';
  ctx.fillRect(b.x - 4, frontY - bh - 9, b.w + 8, 1.5);

  ctx.font = '800 11px sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(b.name).width;
  ctx.fillStyle = 'rgba(10, 12, 15, 0.78)';
  ctx.fillRect(b.x + b.w * 0.5 - tw * 0.5 - 8, frontY - bh + 6, tw + 16, 17);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(b.x + b.w * 0.5 - tw * 0.5 - 8, frontY - bh + 6, tw + 16, 17);
  ctx.fillStyle = '#e5c158';
  ctx.fillText(b.name, b.x + b.w * 0.5, frontY - bh + 18.5);
  ctx.restore();

  // Door frame & interactive door leaf
  ctx.save();
  ctx.fillStyle = b.doorOpen ? 'rgba(6, 8, 10, 0.55)' : b.kind === 'iron' ? '#2c3238' : '#3d2a1c';
  ctx.strokeStyle = b.doorOpen ? '#4ade80' : '#d4af37';
  ctx.lineWidth = 1.6;
  ctx.fillRect(b.doorX - 18, frontY - 48, 36, 48);
  if (!b.doorOpen) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.doorX - 13, frontY - 42, 26, 16);
    ctx.strokeRect(b.doorX - 13, frontY - 22, 26, 16);
    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    ctx.arc(b.doorX + 10, frontY - 24, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = b.doorOpen ? '#4ade80' : '#d4af37';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(b.doorX - 18, frontY - 48, 36, 48);
  ctx.restore();
};

/**
 * Draw a single 2.5D prop (truck, reeds, sandbags, crates) at exact z = pr.z
 */
window.WWIIStick.drawStealthProp = function (ctx, groundY, pr, time) {
  const py = groundY + pr.z;
  ctx.save();
  ctx.translate(pr.x, py);
  if (pr.kind === 'truck') {
    const img = getStealthAsset('prop_truck');
    if (img) {
      const sw = 138;
      const sh = Math.round(sw * (img.naturalHeight / img.naturalWidth));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.beginPath();
      ctx.ellipse(0, 1, sw * 0.47, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, -sw * 0.5, -sh + 3, sw, sh);
    } else {
      ctx.fillStyle = '#2a3026';
      ctx.fillRect(-58, -42, 82, 30);
      ctx.fillStyle = '#20261d';
      ctx.fillRect(24, -34, 30, 22);
      ctx.fillStyle = '#0f1110';
      ctx.beginPath(); ctx.arc(-34, -8, 10, 0, Math.PI * 2); ctx.arc(36, -8, 10, 0, Math.PI * 2); ctx.fill();
    }
  } else if (pr.kind === 'reeds') {
    ctx.strokeStyle = 'rgba(74, 96, 68, 0.78)';
    ctx.lineWidth = 2;
    for (let rx = -34; rx <= 34; rx += 7) {
      const sway = Math.sin(time * 2.2 + rx) * 3;
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + sway, -18 - (Math.abs(rx) % 10)); ctx.stroke();
    }
  } else if (pr.kind === 'sandbags') {
    const img = getStealthAsset('prop_sandbags');
    if (img) {
      const sw = 88;
      const sh = Math.round(sw * (img.naturalHeight / img.naturalWidth));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
      ctx.beginPath();
      ctx.ellipse(0, 1, sw * 0.48, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, -sw * 0.5, -sh + 2, sw, sh);
    } else {
      ctx.fillStyle = '#4a4334';
      ctx.strokeStyle = '#29241b';
      for (let row = 0; row < 2; row++) {
        for (let sx = -24 + row * 6; sx <= 24 - row * 6; sx += 16) {
          ctx.beginPath(); ctx.roundRect(sx - 8, -10 - row * 8, 16, 9, 4); ctx.fill(); ctx.stroke();
        }
      }
    }
  } else {
    const img = getStealthAsset('prop_crates');
    if (img) {
      const sw = 50;
      const sh = Math.round(sw * (img.naturalHeight / img.naturalWidth));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 1, sw * 0.46, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, -sw * 0.5, -sh + 3, sw, sh);
    } else {
      ctx.fillStyle = '#443726';
      ctx.strokeStyle = '#241c13';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-20, -22, 22, 22); ctx.strokeRect(-20, -22, 22, 22);
      ctx.fillRect(2, -16, 18, 16); ctx.strokeRect(2, -16, 18, 16);
    }
  }
  ctx.restore();
};

/**
 * World-Space Stealth Overlay (drawn AFTER units: cutaway facades, lanterns, vision cones, ripples, prompts)
 */
window.WWIIStick.renderStealthWorldOverlay = function (ctx, groundY, state) {
  const st = state.stealth;
  if (!st) return;
  const p = state.units.find((u) => u.id === state.controlledUnitId && u.hp > 0);

  ctx.save();

  // 2. Kerosene Street Lanterns & Warm Light Pools
  for (const l of st.lanterns) {
    const ly = groundY + l.z;
    ctx.strokeStyle = '#33363a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(l.x, ly); ctx.lineTo(l.x, ly - 74); ctx.stroke();
    if (l.lit) {
      const glow = ctx.createRadialGradient(l.x, ly - 68, 2, l.x, ly + 10, l.radius * 0.75);
      glow.addColorStop(0, 'rgba(254, 215, 110, 0.28)');
      glow.addColorStop(1, 'rgba(254, 215, 110, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.ellipse(l.x, ly + 14, l.radius * 0.85, l.radius * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(l.x, ly - 72, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#1f2328';
      ctx.beginPath(); ctx.arc(l.x, ly - 72, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 3. Sweeping Searchlight
  for (const sl of st.searchlights || []) {
    const grad = ctx.createLinearGradient(sl.sweepCenter, groundY - 260, sl.x, groundY + 60);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0.04)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sl.sweepCenter - 10, groundY - 260);
    ctx.lineTo(sl.sweepCenter + 10, groundY - 260);
    ctx.lineTo(sl.x + sl.beamWidth * 0.5, groundY + 68);
    ctx.lineTo(sl.x - sl.beamWidth * 0.5, groundY + 68);
    ctx.closePath();
    ctx.fill();
  }

  // 4. 2.5D Enemy Perspective Vision Cones
  for (const u of state.units) {
    if (u.faction !== 'enemy' || u.hp <= 0) continue;
    const uy = groundY + u.zOffset;
    const vr = u.visionRange || 230;
    const isRed = u.aiState === 'alert';
    const isOrange = !isRed && (u.aiState === 'investigate' || u.alertLevel > 0.15);
    ctx.fillStyle = isRed ? 'rgba(239, 68, 68, 0.22)' : isOrange ? 'rgba(251, 146, 60, 0.2)' : 'rgba(250, 204, 21, 0.12)';
    ctx.beginPath();
    ctx.moveTo(u.x, uy - 28);
    ctx.lineTo(u.x + u.facing * vr, uy - 44);
    ctx.lineTo(u.x + u.facing * vr, uy + 24);
    ctx.closePath();
    ctx.fill();

    if (u.alertLevel > 0.05) {
      ctx.fillStyle = 'rgba(14, 16, 18, 0.85)';
      ctx.fillRect(u.x - 16, uy - 62, 32, 5);
      ctx.fillStyle = isRed ? '#ef4444' : '#fb923c';
      ctx.fillRect(u.x - 16, uy - 62, 32 * Math.min(1, u.alertLevel), 5);
    }
  }

  // 5. Extraction Beacon
  const allDone = st.sabotageTargets.every((t) => t.destroyed);
  const ey = groundY + st.extractZ;
  ctx.strokeStyle = allDone ? '#4ade80' : 'rgba(148, 163, 184, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath(); ctx.ellipse(st.extractX, ey, 40, 14, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '800 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = allDone ? '#86efac' : '#94a3b8';
  ctx.fillText(allDone ? '蘇州河撤離點（前往撤離！）' : '撤離點（需破壞 2 座目標）', st.extractX, ey - 28);

  // 6. Sound Ripples, Stones, Q Arc Preview, Dust & Casings
  for (const rp of st.ripples) {
    const a = Math.max(0, rp.life / rp.maxLife);
    ctx.strokeStyle = rp.kind === 'shot' ? `rgba(254, 240, 138, ${(a * 0.85).toFixed(2)})` : `rgba(125, 211, 252, ${(a * 0.85).toFixed(2)})`;
    ctx.lineWidth = rp.kind === 'shot' ? 2.4 : 1.7;
    ctx.beginPath(); ctx.ellipse(rp.x, groundY + rp.z, rp.r, rp.r * 0.24, 0, 0, Math.PI * 2); ctx.stroke();
  }
  for (const stone of st.stones) {
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath(); ctx.arc(stone.x, groundY + stone.z + stone.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  if (p && p.isAimingStone) {
    const mx = state.mouseScreenX !== null ? state.mouseScreenX + state.cameraX : p.x + p.facing * 200;
    const my = state.mouseScreenY !== null ? state.mouseScreenY : groundY + p.zOffset;
    const tx = Math.max(40, Math.min(st.worldWidth - 40, p.x + Math.max(-340, Math.min(340, mx - p.x))));
    const tz = Math.max(st.zMin, Math.min(st.zMax, my - groundY));
    const flightT = 0.52;
    const g = 780;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    for (let k = 0; k <= 18; k++) {
      const ts = (k / 18) * flightT;
      const px = p.x + ((tx - p.x) / flightT) * ts;
      const pz = p.zOffset + ((tz - p.zOffset) / flightT) * ts;
      const py = groundY + pz - 28 + (-0.5 * g * flightT) * ts + 0.5 * g * ts * ts;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(tx, groundY + tz, 230, 230 * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const d of st.dustPuffs) {
    const a = Math.max(0, d.life / d.maxLife) * 0.34;
    ctx.fillStyle = `${d.color} ${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(d.x, groundY + (d.z || 24) + d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const c of st.casings) {
    ctx.save();
    ctx.translate(c.x, groundY + (c.z || 24) + c.y - 1);
    ctx.rotate(c.rot);
    ctx.fillStyle = `rgba(250, 204, 21, ${Math.min(1, c.life).toFixed(2)})`;
    ctx.fillRect(-2.4, -1, 4.8, 2);
    ctx.restore();
  }

  // 7. Context [E] Interaction Prompt
  if (st.prompt) {
    const pr = st.prompt;
    const py = groundY + pr.z - 76;
    ctx.fillStyle = 'rgba(14, 16, 18, 0.92)';
    ctx.fillRect(pr.x - 48, py - 14, 96, 20);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(pr.x - 48, py - 14, 96, 20);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 10.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pr.text, pr.x, py);
  }

  // 8. Player Concealment Bracket
  if (p && p.stealthHidden) {
    const py = groundY + p.zOffset - 56;
    ctx.fillStyle = 'rgba(12, 24, 18, 0.88)';
    ctx.fillRect(p.x - 28, py - 12, 56, 17);
    ctx.strokeStyle = '#4ade80';
    ctx.strokeRect(p.x - 28, py - 12, 56, 17);
    ctx.fillStyle = '#86efac';
    ctx.font = '800 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('隱匿中', p.x, py);
  }

  ctx.restore();
};

window.WWIIStick.renderStealthScreenHUD = function (ctx, width, height, state) {
  const st = state.stealth;
  if (!st) return;
  const p = state.units.find((u) => u.id === state.controlledUnitId && u.hp > 0);

  // Fine falling Shanghai rain streaks
  ctx.save();
  ctx.strokeStyle = 'rgba(186, 210, 226, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const r of st.rain || []) {
    const rx = r.x * width;
    const ry = r.y * height;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - r.len * 0.2, ry + r.len);
  }
  ctx.stroke();
  ctx.restore();

  // Concealment vignette
  if (st.coverVignette > 0.02) {
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.28, width * 0.5, height * 0.5, width * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(4, 16, 10, ${(st.coverVignette * 0.5).toFixed(2)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // Physical Low-Latency Suppressed Pistol Reticle (range-gated lock + out-of-range dim)
  if (p && p.aimScreenX !== null && p.aimScreenX !== undefined) {
    const mx = p.aimScreenX;
    const my = p.aimScreenY;
    const isLocked = !!st.lockedEnemyId;
    const isOor = !!st.outOfRange;
    const gap = Math.round((isLocked ? 3 : 5) + (1 - p.aimStability) * 12 + Math.abs(p.recoilKickY || 0) * 0.45);
    const tickLen = isLocked ? 8 : 7;
    const isPinpoint = p.crouching && p.aimStability > 0.72;
    const col = isOor ? 'rgba(148, 163, 184, 0.65)' : isLocked || isPinpoint ? '#f87171' : '#facc15';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(mx - gap - tickLen, my); ctx.lineTo(mx - gap, my);
    ctx.moveTo(mx + gap, my); ctx.lineTo(mx + gap + tickLen, my);
    ctx.moveTo(mx, my - gap - tickLen); ctx.lineTo(mx, my - gap);
    ctx.moveTo(mx, my + gap); ctx.lineTo(mx, my + gap + tickLen);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = isOor ? '#94a3b8' : isLocked || isPinpoint ? '#ef4444' : '#fef08a';
    ctx.beginPath(); ctx.arc(mx, my, isLocked || isPinpoint ? 2.1 : 1.5, 0, Math.PI * 2); ctx.fill();

    if (isOor) {
      ctx.font = '700 9px monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.textAlign = 'center';
      ctx.fillText('超出射程', mx, my + gap + tickLen + 11);
    }

    if (p.reloadTimer > 0 && p.reloadDuration > 0) {
      const prog = 1 - p.reloadTimer / p.reloadDuration;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, my, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); ctx.stroke();
    }
    if (p.hitConfirmTimer > 0) {
      const a = Math.min(1, p.hitConfirmTimer / 0.14);
      ctx.strokeStyle = p.hitConfirmCrit ? `rgba(250, 204, 21, ${a.toFixed(2)})` : `rgba(255, 255, 255, ${a.toFixed(2)})`;
      ctx.lineWidth = p.hitConfirmCrit ? 2.2 : 1.6;
      const d1 = 4, d2 = p.hitConfirmCrit ? 11 : 9;
      ctx.beginPath();
      ctx.moveTo(mx - d2, my - d2); ctx.lineTo(mx - d1, my - d1);
      ctx.moveTo(mx + d2, my - d2); ctx.lineTo(mx + d1, my - d1);
      ctx.moveTo(mx - d2, my + d2); ctx.lineTo(mx - d1, my + d1);
      ctx.moveTo(mx + d2, my + d2); ctx.lineTo(mx + d1, my + d1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cinematic Slow-Motion Takedown Letterbox Bars
  if (st.letterbox > 0.01) {
    const barH = Math.round(42 * st.letterbox);
    ctx.fillStyle = '#050607';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }

  // Bottom-Center Stealth Status & Key Guide Bar
  if (p) {
    const destroyedCnt = st.sabotageTargets.filter((t) => t.destroyed).length;
    const barW = Math.min(780, width - 24);
    const bx = (width - barW) * 0.5;
    const by = height - 48;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 16, 18, 0.88)';
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(bx, by, barW, 36);
    ctx.strokeRect(bx, by, barW, 36);
    ctx.font = '700 11px monospace';
    ctx.fillStyle = '#f3ecd8';
    ctx.textAlign = 'left';
    const ammoStr = p.reloadTimer > 0 ? `換彈 ${p.reloadTimer.toFixed(1)}s` : `消音手槍 ${p.ammo}/${p.reserveAmmo}`;
    const rollStr = p.rollCd > 0 ? `翻滾 ${p.rollCd.toFixed(1)}s` : 'Shift 翻滾';
    const stoneStr = p.stoneCd > 0 ? `石塊 ${p.stoneCd.toFixed(1)}s` : 'Q 石塊';
    ctx.fillText(
      `HP ${Math.ceil(p.hp)} | ${ammoStr} | WASD 2.5D移動 • C蹲伏 • ${rollStr} • E背刺/開門/爆破 • ${stoneStr} | 目標 ${destroyedCnt}/2`,
      bx + 12,
      by + 22
    );
    ctx.restore();
  }
};

window.WWIIStick.StealthController = StealthController;

/**
 * Bespoke 1937 Republic of China Shanghai Secret Agent Renderer ('roc_agent')
 * Features: charcoal-black Mandarin-collar trench coat with flowing coattails,
 * tilted vintage Fedora hat with crimson-gold band, fluttering dark crimson scarf,
 * brass-buckled belt, and silenced pistol (or gleaming dagger during takedown).
 * Strictly obeys Art Invariants: NO non-uniform ctx.scale!
 */
window.WWIIStick.drawChineseAgent = function (ctx, unit, groundY, time) {
  const dir = unit.facing || 1;
  const z = unit.zOffset || 24;
  const depthScale = 0.94 + ((z - 12) / 68) * 0.14;
  const crouch = unit.crouchAmount || 0;
  const y = groundY + z + (unit.yOffset || 0);
  const moving = !!unit.isMoving;
  const phase = unit.runPhase || 0;
  const stride = moving ? Math.sin(phase) * (crouch > 0.4 ? 5.5 : 8.5) : 0;
  const bob = moving ? Math.abs(Math.cos(phase)) * 2.2 : Math.sin(time * 2.8) * 0.7;
  const hipY = -17 + crouch * 7 - bob;
  const shoulderY = hipY - (14 - crouch * 2.5);
  const headY = shoulderY - 6;
  const wind = Math.sin(time * 4.5 + unit.x * 0.03) * 2.5 + (moving ? -dir * 4.5 : -dir * 1.2);

  ctx.save();
  ctx.translate(unit.x, y);
  ctx.scale(dir * depthScale, depthScale); // Uniform scale only!

  // Subtle golden selection ring under agent's boots
  ctx.strokeStyle = unit.stealthHidden ? 'rgba(74, 222, 128, 0.75)' : 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 1, 11, 3.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Dark tailored trousers & leather boots
  ctx.strokeStyle = '#121316';
  ctx.lineWidth = 3.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, hipY); ctx.lineTo(-stride * 0.45 + 2 * crouch, hipY * 0.45); ctx.lineTo(-stride, 0);
  ctx.moveTo(1, hipY); ctx.lineTo(stride * 0.45 + 3 * crouch, hipY * 0.45); ctx.lineTo(stride, 0);
  ctx.stroke();

  // Flowing Mandarin-Collar Trench Coat (長風衣)
  ctx.fillStyle = '#1b1d22';
  ctx.strokeStyle = '#333740';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4.2, shoulderY + 1);
  ctx.lineTo(4.2, shoulderY + 1);
  ctx.lineTo(5.8 + wind * 0.25, hipY + 10);
  ctx.lineTo(-7.2 + wind * 0.8, hipY + 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Antique brass belt & dual trench coat buttons
  ctx.fillStyle = '#0d0e11';
  ctx.fillRect(-4.6, hipY - 1, 9.4, 2.4);
  ctx.fillStyle = '#d4af37';
  ctx.fillRect(0.6, hipY - 1.2, 2.4, 2.8);
  ctx.fillRect(1.2, shoulderY + 4, 1.3, 1.3);
  ctx.fillRect(1.2, shoulderY + 7.5, 1.3, 1.3);

  // Fluttering Dark Crimson Scarf (暗紅圍巾)
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(3, shoulderY + 1);
  ctx.lineTo(-3.5, shoulderY + 1.5);
  ctx.quadraticCurveTo(-8 + wind * 0.9, shoulderY + 4, -12 + wind * 1.4, shoulderY + 8);
  ctx.stroke();

  // Head (shadowed profile under Fedora)
  ctx.fillStyle = '#d8b996';
  ctx.beginPath();
  ctx.arc(0, headY, 4.3, 0, Math.PI * 2);
  ctx.fill();

  // Classic 1937 Tilted Fedora Hat (復古紳士呢帽)
  ctx.save();
  ctx.translate(0, headY - 2.6);
  ctx.rotate(0.12);
  // Hat crown
  ctx.fillStyle = '#15171b';
  ctx.beginPath();
  ctx.moveTo(-4.8, 0.5);
  ctx.lineTo(-3.6, -4.6);
  ctx.lineTo(0, -3.9);
  ctx.lineTo(3.6, -4.6);
  ctx.lineTo(4.8, 0.5);
  ctx.closePath();
  ctx.fill();
  // Crimson-gold hatband
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-4.4, -0.9, 8.8, 1.3);
  // Wide low brim
  ctx.strokeStyle = '#15171b';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-8.2, 0.8);
  ctx.quadraticCurveTo(0, -0.2, 8.8, 1.2);
  ctx.stroke();
  ctx.restore();

  // Weapon Arm: Concealed Dagger (during takedown) OR Silenced Pistol (aimed toward aimAngle)
  const recoilKick = (unit.shootAnim || 0) * 0.28;
  const aimLocal = dir > 0 ? (unit.aimAngle || 0) : Math.PI - (unit.aimAngle || 0);
  const clampedAim = Math.max(-0.55, Math.min(0.55, Math.atan2(Math.sin(aimLocal), Math.cos(aimLocal)))) - recoilKick;
  ctx.save();
  ctx.translate(2, shoulderY + 3);
  if ((unit.bayonetAnim || 0) > 0.05) {
    // Gleaming tactical dagger slash
    ctx.rotate(-0.9 + (1 - unit.bayonetAnim) * 2.1);
    ctx.strokeStyle = '#1b1d22';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, 0); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(20, 0); ctx.stroke();
  } else {
    ctx.rotate(clampedAim);
    // Coat sleeve arm
    ctx.strokeStyle = '#1b1d22';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9.5, 0); ctx.stroke();
    // Pistol grip & slide
    ctx.fillStyle = '#272a30';
    ctx.fillRect(8.5, -2.1, 6.2, 2.3);
    ctx.fillRect(8.2, -0.2, 2.2, 3.0);
    // Extended cylindrical suppressor (消音管)
    ctx.fillStyle = '#3f4550';
    ctx.fillRect(14.5, -1.7, 7.8, 1.7);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(21.6, -1.5, 0.9, 1.3);
  }
  ctx.restore();

  ctx.restore();
};
