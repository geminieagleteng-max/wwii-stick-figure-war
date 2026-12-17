window.WWIIStick = window.WWIIStick || {};

/**
 * China Theater Single-Soldier Stealth Mission Controller (中01-1 淞滬夜襲滲透)
 * Implements all 6 tactile control-feel optimizations:
 * 1. Smooth acceleration/deceleration inertia + S crouch magnetic cover + Shift tactical roll
 * 2. E magnetic 80px lunge-snap backstab + 0.055s hitstop + slash VFX + zero noise
 * 3. Mauser C96 dynamic crosshair convergence + visible 320px gunshot sound ripple + smart investigate AI
 * 4. Q hold-to-aim parabolic stone trajectory & impact lure ripple preview
 * 5. Look-Ahead camera (+135px toward aim/facing) + 3-state vision cones + sweeping searchlight
 * 6. 0.12s input buffering for roll / backstab / crouch
 */
class StealthController {
  constructor(engine) {
    this.engine = engine;
  }

  startMission(missionId = 101) {
    const e = this.engine;
    const s = e.state;

    // Reset state cleanly for Stealth Mission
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
    s.allyBunker = { x: 40, hp: 100, maxHp: 100, disabled: true };
    s.enemyBunker = { x: 2360, hp: 100, maxHp: 100, disabled: true };
    s.stats = { kills: 0, spawned: 1, losses: 0, killsByType: {} };
    s.level = {
      id: missionId,
      name: '中01-1：淞滬夜襲・蘇州河滲透',
      theme: 'blitz',
      terrainLabel: '蘇州河夜戰廢墟・單兵潛行',
      terrainDesc: 'A/D移動・S蹲伏掩體・Shift翻滾・左鍵駁殼槍・E背刺/爆破・Q石塊誘敵',
      worldWidth: 2400,
    };

    // Cover spots (craters + ruined sandbag walls)
    const coverXs = [260, 520, 790, 1020, 1290, 1520, 1740, 2020];
    coverXs.forEach((cx, i) => {
      if (i % 2 === 0) {
        s.lowWalls.push({ x: cx, hp: 9999, maxHp: 9999, isStealthCover: true });
      } else {
        s.craters.push({ x: cx, r: 34, isStealthCover: true });
      }
    });

    // Spawn Player Infiltrator (88th Division German-Trained Skin + Mauser C96)
    const player = {
      id: 1,
      faction: 'ally',
      type: 'rifleman',
      skinId: 'roc_german_div',
      name: '第88師偵察兵',
      x: 130,
      zOffset: 24,
      yOffset: 0,
      vx: 0,
      facing: 1,
      hp: 100,
      maxHp: 100,
      speed: 148,
      damage: 42,
      range: 460,
      ammo: 10,
      magSize: 10,
      reloadTimer: 0,
      reloadDuration: 1.35,
      attackCooldown: 0.24,
      attackTimer: 0,
      walkPhase: 0,
      recoil: 0,
      crouching: false,
      stealthHidden: false,
      rollTimer: 0,
      rollCd: 0,
      rollDir: 1,
      lungeTimer: 0,
      lungeFromX: 0,
      lungeToX: 0,
      lungeTargetId: null,
      aimStability: 0, // 0..1 converges while still/crouched
      aimScreenX: null,
      aimScreenY: null,
      recoilKickY: 0,
      recoilKickX: 0,
      hitConfirmTimer: 0,
      hitConfirmCrit: false,
      stoneCd: 0,
      isAimingStone: false,
      stoneHoldTime: 0,
      sKeyDownAt: 0,
      lastTapKey: null,
      lastTapAt: 0,
      inputBuffer: { action: null, ttl: 0 },
      stress: 0,
    };
    s.units.push(player);
    s.controlledUnitId = player.id;

    // Stealth Mission Specific State
    s.stealth = {
      missionId,
      worldWidth: 2400,
      hitstopTimer: 0,
      ripples: [], // { x, y, r, maxR, life, maxLife, kind: 'shot'|'stone'|'roll' }
      stones: [], // { x, y, vx, vy }
      casings: [], // physically bouncing brass shells
      dustPuffs: [], // gunsmoke & footstep/impact dust
      sabotageTargets: [
        { id: 'art1', x: 1120, name: '日軍野戰砲陣地 A', destroyed: false, fuseTimer: 0, planting: false },
        { id: 'art2', x: 1860, name: '日軍彈藥補給庫 B', destroyed: false, fuseTimer: 0, planting: false },
      ],
      extractX: 2240,
      searchlights: [
        { x: 1460, sweepCenter: 1460, sweepRange: 190, speed: 0.95, phase: 0, beamWidth: 68 },
      ],
      backstabTargetId: null,
      sabotageNearId: null,
      stealthKills: 0,
      alertsTriggered: 0,
      sKeyWasDown: false,
      qKeyWasDown: false,
      shiftWasDown: false,
      eKeyWasDown: false,
      coverVignette: 0,
    };

    // Spawn 7 Patrol Guards along Suzhou Creek Ruins (Japanese Infantry Appearance)
    const guardSpecs = [
      { x: 430, minX: 350, maxX: 600, dir: -1, role: '哨兵' },
      { x: 700, minX: 610, maxX: 880, dir: 1, role: '巡邏兵' },
      { x: 980, minX: 900, maxX: 1160, dir: -1, role: '砲兵衛兵' },
      { x: 1210, minX: 1130, maxX: 1340, dir: 1, role: '巡邏兵' },
      { x: 1580, minX: 1390, maxX: 1680, dir: -1, role: '探照燈衛兵' },
      { x: 1810, minX: 1710, maxX: 1940, dir: 1, role: '彈藥庫衛兵' },
      { x: 2060, minX: 1950, maxX: 2170, dir: -1, role: '封鎖線軍官' },
    ];
    guardSpecs.forEach((g, idx) => {
      s.units.push({
        id: 100 + idx,
        faction: 'enemy',
        type: idx === 6 ? 'officer' : 'rifleman',
        skinId: 'jp_type_a',
        name: `日軍${g.role}`,
        x: g.x,
        zOffset: 24,
        yOffset: 0,
        vx: 0,
        facing: g.dir,
        hp: 65,
        maxHp: 65,
        speed: 62,
        damage: 18,
        range: 340,
        attackCooldown: 1.05,
        attackTimer: 0.4,
        walkPhase: idx * 1.1,
        recoil: 0,
        // Stealth AI properties
        patrolMin: g.minX,
        patrolMax: g.maxX,
        aiState: 'patrol', // 'patrol' | 'investigate' | 'alert'
        alertLevel: 0, // 0..1
        investigateX: null,
        investigateTimer: 0,
        visionRange: 235,
        pauseTimer: 0.8 + (idx % 3) * 0.6,
        stress: 0,
      });
    });

    s.cameraX = 0;
    if (e.sound && typeof e.sound.playBGM === 'function') {
      e.sound.playBGM('blitz');
    }
    e.onStateChange('level_start', s);
    e.onStateChange('toast', '潛行滲透開始！摧毀 2 座日軍砲兵／彈藥庫並抵達右側撤離點');
    e.startLoop();
  }

  triggerKeyAction(code) {
    const s = this.engine.state;
    if (!s.isStealth || !s.running || s.paused || s.result) return false;
    const p = this.getPlayer();
    if (!p || p.hp <= 0) return false;

    // Double-tap A/D tactical roll detection
    if (code === 'KeyA' || code === 'KeyD') {
      const now = performance.now();
      if (p.lastTapKey === code && now - p.lastTapAt < 240) {
        this.bufferInput(p, code === 'KeyA' ? 'roll_left' : 'roll_right');
        p.lastTapKey = null;
      } else {
        p.lastTapKey = code;
        p.lastTapAt = now;
      }
      return true;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.bufferInput(p, 'roll');
      return true;
    }
    if (code === 'KeyE') {
      this.bufferInput(p, 'interact');
      return true;
    }
    if (code === 'KeyR') {
      if (p.reloadTimer <= 0 && p.ammo < p.magSize) {
        p.reloadTimer = p.reloadDuration;
        this.engine.sound.playClick();
      }
      return true;
    }
    if (code === 'KeyS' || code === 'ArrowDown') {
      p.sKeyDownAt = performance.now();
      if (!p.crouching) {
        p.crouching = true;
      } else {
        p._crouchTogglePending = true;
      }
      return true;
    }
    if (code === 'KeyQ') {
      if (p.stoneCd <= 0 && !p.isAimingStone) {
        p.isAimingStone = true;
        p.stoneHoldTime = 0;
      }
      return true;
    }
    return false;
  }

  handleKeyUp(code) {
    const s = this.engine.state;
    if (!s.isStealth || !s.running) return;
    const p = this.getPlayer();
    if (!p) return;

    if (code === 'KeyS' || code === 'ArrowDown') {
      const heldMs = performance.now() - (p.sKeyDownAt || 0);
      if (heldMs > 230) {
        // Hold-to-crouch released -> stand up
        p.crouching = false;
      } else if (p._crouchTogglePending) {
        // Quick tap while already crouched -> toggle stand up
        p.crouching = false;
      }
      p._crouchTogglePending = false;
    }
    if (code === 'KeyQ' && p.isAimingStone) {
      this.throwStone(p);
      p.isAimingStone = false;
      p.stoneHoldTime = 0;
    }
  }

  bufferInput(player, action) {
    player.inputBuffer = { action, ttl: 0.14 };
  }

  getPlayer() {
    const s = this.engine.state;
    return s.units.find((u) => u.id === s.controlledUnitId && u.hp > 0);
  }

  getStoneTargetX(player) {
    const s = this.engine.state;
    const mx = s.mouseScreenX !== null && s.mouseScreenX !== undefined ? s.mouseScreenX + s.cameraX : player.x + player.facing * 220;
    const dx = Math.max(-340, Math.min(340, mx - player.x));
    return Math.max(40, Math.min((s.stealth.worldWidth || 2400) - 40, player.x + (Math.abs(dx) < 55 ? player.facing * 175 : dx)));
  }

  throwStone(player) {
    const s = this.engine.state;
    if (player.stoneCd > 0) return;
    const targetX = this.getStoneTargetX(player);
    const flightT = 0.52;
    const g = 780;
    const vx = (targetX - player.x) / flightT;
    const vy = -0.5 * g * flightT;
    s.stealth.stones.push({ x: player.x, y: -28, vx, vy, g });
    player.facing = targetX >= player.x ? 1 : -1;
    player.stoneCd = 1.6;
    this.engine.sound.playClick();
  }

  firePistol() {
    const e = this.engine;
    const s = e.state;
    const p = this.getPlayer();
    if (!p || p.rollTimer > 0 || p.lungeTimer > 0 || p.attackTimer > 0 || p.reloadTimer > 0) return;

    if (p.ammo <= 0) {
      p.reloadTimer = p.reloadDuration;
      e.sound.playClick();
      return;
    }

    p.ammo--;
    p.attackTimer = p.attackCooldown;
    p.recoil = 1.0;

    // True 2D physical aim toward the spring-damped reticle (including breathing sway + muzzle climb!)
    const groundY = (e.canvas.height || 720) * (window.WWIIStick.CONFIG.GROUND_Y_RATIO || 0.72);
    const muzzleY = groundY + (p.zOffset || 24) + (p.crouching ? -22 : -32);
    const aimScrX = p.aimScreenX !== null ? p.aimScreenX : (p.x - s.cameraX) + p.facing * 200;
    const aimScrY = p.aimScreenY !== null ? p.aimScreenY : muzzleY;
    const targetWorldX = aimScrX + s.cameraX;
    const targetWorldY = aimScrY;
    const dir = targetWorldX >= p.x ? 1 : -1;
    p.facing = dir;

    const muzzleX = p.x + dir * 20;
    const rawAngle = Math.atan2(targetWorldY - muzzleY, targetWorldX - muzzleX);
    const baseSpread = p.crouching ? 0.012 : 0.048;
    const spread = baseSpread * (1.2 - p.aimStability * 0.85);
    const angle = rawAngle + (Math.random() - 0.5) * spread;
    const speed = 940;

    // Apply physical Mauser C96 Muzzle Climb + subtle horizontal kick
    const climbScale = p.crouching ? 0.58 : 1.0;
    p.recoilKickY = Math.max(-52, (p.recoilKickY || 0) - (13 + Math.random() * 6) * climbScale);
    p.recoilKickX = (p.recoilKickX || 0) + (Math.random() - 0.5) * 8 * climbScale;
    p.aimAngle = Math.max(-0.55, Math.min(0.55, rawAngle));

    const isPinpoint = p.crouching && p.aimStability > 0.72;
    s.projectiles.push({
      x: muzzleX,
      prevX: muzzleX,
      yOffset: p.crouching ? -22 : -32,
      prevYOffset: p.crouching ? -22 : -32,
      zOffset: p.zOffset,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 145, // subtle real ballistic gravity drop
      damage: p.damage,
      faction: 'ally',
      isPinpoint,
      ttl: 0.72,
      color: isPinpoint ? '#fde047' : '#fbbf24',
    });

    // Physically bouncing brass shell casing
    s.stealth.casings.push({
      x: p.x + dir * 10,
      y: p.crouching ? -24 : -34,
      vx: -dir * (42 + Math.random() * 52),
      vy: -115 - Math.random() * 60,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 12),
      bounces: 0,
      life: 2.2,
    });

    // Lingering translucent cordite gunsmoke puffs + muzzle sparks
    for (let k = 0; k < 3; k++) {
      s.stealth.dustPuffs.push({
        x: muzzleX + dir * (4 + k * 5),
        y: (p.crouching ? -22 : -32) + (Math.random() - 0.5) * 4,
        vx: dir * (22 + Math.random() * 35),
        vy: -12 - Math.random() * 18,
        r: 4 + Math.random() * 4,
        grow: 14,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        color: 'rgba(215, 212, 200,',
      });
    }
    for (let k = 0; k < 4; k++) {
      s.particles.push({
        x: muzzleX + dir * 2,
        yOffset: p.crouching ? -22 : -32,
        vx: Math.cos(angle + (Math.random() - 0.5) * 0.4) * (90 + Math.random() * 90),
        vy: Math.sin(angle + (Math.random() - 0.5) * 0.4) * (90 + Math.random() * 90),
        life: 0.12,
        maxLife: 0.12,
        size: 2.8,
        color: '#fef08a',
      });
    }

    s.shake = Math.max(s.shake, 3.0);
    p.aimStability = Math.max(0, p.aimStability - 0.52);
    if (e.sound && typeof e.sound.playGunshot === 'function') {
      e.sound.playGunshot('rifleman');
    }

    // Visible 320px Gunshot Sound Ripple -> alerts guards to investigate shot origin!
    this.emitSoundRipple(p.x, 320, 'shot');

    if (p.ammo <= 0) {
      p.reloadTimer = p.reloadDuration;
    }
  }

  emitSoundRipple(x, radius, kind = 'shot') {
    const s = this.engine.state;
    s.stealth.ripples.push({
      x,
      r: 14,
      maxR: radius,
      life: kind === 'shot' ? 0.55 : 0.72,
      maxLife: kind === 'shot' ? 0.55 : 0.72,
      kind,
    });

    // Alert guards within sound radius to investigate exact origin (smart AI!)
    for (const u of s.units) {
      if (u.faction !== 'enemy' || u.hp <= 0) continue;
      if (Math.abs(u.x - x) <= radius) {
        if (u.aiState !== 'alert') {
          u.aiState = 'investigate';
          u.investigateX = x;
          u.investigateTimer = kind === 'stone' ? 4.4 : 5.2;
          u.alertLevel = Math.max(u.alertLevel, kind === 'shot' ? 0.55 : 0.28);
          u.facing = x >= u.x ? 1 : -1;
          s.floatingTexts.push({
            x: u.x,
            yOffset: -58,
            text: kind === 'shot' ? '?! 槍聲' : '? 什麼聲音',
            color: kind === 'shot' ? '#fb923c' : '#7dd3fc',
            life: 1.1,
            maxLife: 1.1,
          });
        }
      }
    }
  }

  isNearCover(x) {
    const s = this.engine.state;
    for (const w of s.lowWalls) {
      if (Math.abs(w.x - x) <= 56) return true;
    }
    for (const c of s.craters) {
      if (Math.abs(c.x - x) <= 52) return true;
    }
    return false;
  }

  findBackstabTarget(player) {
    const s = this.engine.state;
    let best = null;
    let bestDist = 82;
    for (const u of s.units) {
      if (u.faction !== 'enemy' || u.hp <= 0) continue;
      const dx = u.x - player.x;
      const dist = Math.abs(dx);
      if (dist > bestDist) continue;
      // Backstab allowed if enemy is facing away OR unaware/investigating from close range
      const behindEnemy = (dx > 0 && u.facing === 1) || (dx < 0 && u.facing === -1);
      if (behindEnemy || u.aiState !== 'alert') {
        best = u;
        bestDist = dist;
      }
    }
    return best;
  }

  findNearbySabotage(player) {
    const s = this.engine.state;
    for (const t of s.stealth.sabotageTargets) {
      if (!t.destroyed && t.fuseTimer <= 0 && Math.abs(t.x - player.x) <= 72) {
        return t;
      }
    }
    return null;
  }

  update(dt) {
    const e = this.engine;
    const s = e.state;
    const st = s.stealth;
    if (!st) return;

    // 0.055s Hitstop freeze for tactile backstab impact!
    if (st.hitstopTimer > 0) {
      st.hitstopTimer = Math.max(0, st.hitstopTimer - dt);
      s.shake = Math.max(0, s.shake - dt * 18);
      return;
    }

    s.time += dt;
    s.shake = Math.max(0, s.shake - dt * 22);
    s.skyFlash = Math.max(0, s.skyFlash - dt * 2.5);

    const p = this.getPlayer();
    if (!p) {
      this.finishMission(false);
      return;
    }

    // Cooldowns, Reload & Physical Reticle Spring + Breathing Sway + Recoil Recovery
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
    if (p.rollCd > 0) p.rollCd = Math.max(0, p.rollCd - dt);
    if (p.stoneCd > 0) p.stoneCd = Math.max(0, p.stoneCd - dt);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 7);
    if (p.hitConfirmTimer > 0) p.hitConfirmTimer = Math.max(0, p.hitConfirmTimer - dt);
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        p.ammo = p.magSize;
      }
    }
    if (p.isAimingStone) p.stoneHoldTime += dt;

    // Physical Spring-Damped Reticle (gun weight + breathing figure-8 sway + recoil climb recovery)
    const recDecay = Math.exp(-8.5 * dt);
    p.recoilKickY = (p.recoilKickY || 0) * recDecay;
    p.recoilKickX = (p.recoilKickX || 0) * recDecay;
    const swayAmp = p.crouching && Math.abs(p.vx) < 8 ? 0.9 : Math.abs(p.vx) > 10 ? 5.5 : 3.2;
    const swayX = Math.sin(s.time * 1.9) * swayAmp;
    const swayY = Math.sin(s.time * 3.8) * swayAmp * 0.65;
    if (s.mouseScreenX !== null && s.mouseScreenX !== undefined) {
      const targetScrX = s.mouseScreenX + swayX + p.recoilKickX;
      const targetScrY = s.mouseScreenY + swayY + p.recoilKickY;
      if (p.aimScreenX === null) {
        p.aimScreenX = targetScrX;
        p.aimScreenY = targetScrY;
      } else {
        const spring = 1 - Math.exp(-42 * dt);
        p.aimScreenX += (targetScrX - p.aimScreenX) * spring;
        p.aimScreenY += (targetScrY - p.aimScreenY) * spring;
      }
    }

    // Detect nearby backstab target & sabotage objective
    const backstabTarget = this.findBackstabTarget(p);
    const sabotageTarget = this.findNearbySabotage(p);
    st.backstabTargetId = backstabTarget ? backstabTarget.id : null;
    st.sabotageNearId = sabotageTarget ? sabotageTarget.id : null;

    // Process Input Buffer (0.14s forgiveness window)
    if (p.inputBuffer && p.inputBuffer.ttl > 0) {
      p.inputBuffer.ttl -= dt;
      const act = p.inputBuffer.action;
      if (p.rollTimer <= 0 && p.lungeTimer <= 0) {
        if (act === 'interact') {
          if (backstabTarget) {
            // Execute Magnetic Lunge-Snap Silent Backstab!
            p.lungeTimer = 0.18;
            p.lungeFromX = p.x;
            p.lungeToX = backstabTarget.x - backstabTarget.facing * 20;
            p.lungeTargetId = backstabTarget.id;
            p.facing = backstabTarget.x >= p.x ? 1 : -1;
            p.inputBuffer.ttl = 0;
          } else if (sabotageTarget) {
            sabotageTarget.fuseTimer = 0.85;
            p.inputBuffer.ttl = 0;
            s.floatingTexts.push({
              x: sabotageTarget.x,
              yOffset: -64,
              text: '炸藥已安放！快退開！',
              color: '#facc15',
              life: 1.3,
              maxLife: 1.3,
            });
            e.sound.playClick();
          }
        } else if ((act === 'roll' || act === 'roll_left' || act === 'roll_right') && p.rollCd <= 0) {
          const rDir =
            act === 'roll_left'
              ? -1
              : act === 'roll_right'
              ? 1
              : e.keys['KeyA'] || e.keys['ArrowLeft']
              ? -1
              : e.keys['KeyD'] || e.keys['ArrowRight']
              ? 1
              : p.facing;
          p.rollDir = rDir;
          p.facing = rDir;
          p.rollTimer = 0.34;
          p.rollCd = 2.2;
          p.crouching = false;
          p.inputBuffer.ttl = 0;
          this.emitSoundRipple(p.x, 95, 'roll');
        }
      }
    }

    // Active Lunge-Snap Backstab Execution
    if (p.lungeTimer > 0) {
      p.lungeTimer -= dt;
      const prog = 1 - Math.max(0, p.lungeTimer) / 0.18;
      p.x = p.lungeFromX + (p.lungeToX - p.lungeFromX) * Math.min(1, prog * 1.15);
      if (p.lungeTimer <= 0) {
        const tgt = s.units.find((u) => u.id === p.lungeTargetId && u.hp > 0);
        if (tgt) {
          tgt.hp = 0;
          st.stealthKills++;
          s.stats.kills++;
          st.hitstopTimer = 0.055; // crisp impact freeze!
          s.shake = 5.5;
          s.corpses.push({ x: tgt.x, zOffset: tgt.zOffset, faction: 'enemy', facing: tgt.facing, type: tgt.type, skinId: tgt.skinId, alpha: 1 });
          s.slashArcs.push({
            x: tgt.x,
            y: -26,
            facing: p.facing,
            life: 0.24,
            maxLife: 0.24,
            color: '#f8fafc',
          });
          s.floatingTexts.push({
            x: tgt.x,
            yOffset: -60,
            text: '無聲暗殺！',
            color: '#fde047',
            life: 1.1,
            maxLife: 1.1,
          });
          if (e.sound && typeof e.sound.playMelee === 'function') e.sound.playMelee();
        }
        p.lungeTargetId = null;
      }
    } else if (p.rollTimer > 0) {
      // Tactical Roll Movement (invulnerable frames)
      p.rollTimer -= dt;
      p.vx = p.rollDir * 315;
      p.x = Math.max(40, Math.min(st.worldWidth - 40, p.x + p.vx * dt));
      p.walkPhase += dt * 18;
    } else {
      // Smooth Acceleration / Deceleration Horizontal Movement
      const moveInput = (e.keys['KeyD'] || e.keys['ArrowRight'] ? 1 : 0) - (e.keys['KeyA'] || e.keys['ArrowLeft'] ? 1 : 0);
      const maxSpd = p.crouching ? 88 : p.speed;
      const targetVx = moveInput * maxSpd;
      const accelRate = moveInput !== 0 ? 1 / 0.06 : 1 / 0.08; // 0.06s start, 0.08s crisp stop
      p.vx += (targetVx - p.vx) * Math.min(1, dt * accelRate);
      if (Math.abs(p.vx) < 2 && moveInput === 0) p.vx = 0;

      p.x = Math.max(40, Math.min(st.worldWidth - 40, p.x + p.vx * dt));
      if (Math.abs(p.vx) > 6) {
        p.walkPhase += dt * (p.crouching ? 6.5 : 10.5);
        p.facing = p.vx > 0 ? 1 : -1;
      }

      // Dynamic Aim Stability Convergence (fast when crouched & still)
      if (Math.abs(p.vx) < 8) {
        p.aimStability = Math.min(1, p.aimStability + dt * (p.crouching ? 4.0 : 2.1));
      } else {
        p.aimStability = Math.max(0.1, p.aimStability - dt * 1.8);
      }

      // Continuous fire if mouse held
      if (e.isMouseFiring) {
        this.firePistol();
      }
    }

    // Magnetic Cover Concealment Check & Native Stickman Pose Sync
    p.stealthHidden = p.crouching && this.isNearCover(p.x) && p.rollTimer <= 0 && p.lungeTimer <= 0;
    const targetVig = p.stealthHidden ? 1 : 0;
    st.coverVignette += (targetVig - st.coverVignette) * Math.min(1, dt * 8);
    p.crouchAmount = (p.crouchAmount || 0) + ((p.crouching ? 0.95 : 0) - (p.crouchAmount || 0)) * Math.min(1, dt * 14);
    p.runPhase = p.walkPhase;
    p.isMoving = Math.abs(p.vx) > 6 || p.rollTimer > 0;
    p.shootAnim = p.recoil;
    p.reloadTime = p.reloadDuration;
    p.animSeed = 1.2;
    for (const u of s.units) {
      if (u.faction === 'enemy') {
        u.runPhase = u.walkPhase;
        u.isMoving = u.aiState !== 'patrol' || u.pauseTimer <= 0;
        u.shootAnim = u.recoil || 0;
        u.animSeed = u.id * 0.7;
      }
    }

    // Update Look-Ahead Camera (+135px toward mouse aim / facing)
    const canvasW = e.canvas.width || 1280;
    const maxCam = Math.max(0, st.worldWidth - canvasW);
    let lookDir = p.facing;
    if (s.mouseScreenX !== null && s.mouseScreenX !== undefined) {
      const mRel = s.mouseScreenX - (p.x - s.cameraX);
      if (Math.abs(mRel) > 30) lookDir = mRel > 0 ? 1 : -1;
    }
    const desiredCam = Math.max(0, Math.min(maxCam, p.x + lookDir * 135 - canvasW * 0.48));
    s.cameraX += (desiredCam - s.cameraX) * Math.min(1, dt * 6.5);

    // Update Sabotage Demolition Fuses
    for (const tgt of st.sabotageTargets) {
      if (!tgt.destroyed && tgt.fuseTimer > 0) {
        tgt.fuseTimer -= dt;
        if (tgt.fuseTimer <= 0) {
          tgt.destroyed = true;
          s.shake = 10;
          s.skyFlash = 0.65;
          if (e.sound && typeof e.sound.playExplosion === 'function') e.sound.playExplosion();
          for (let k = 0; k < 22; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 190;
            s.particles.push({
              x: tgt.x,
              yOffset: -18,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 90,
              life: 0.75,
              maxLife: 0.75,
              size: 4 + Math.random() * 4,
              color: k % 2 === 0 ? '#f97316' : '#fde047',
              gravity: 260,
            });
          }
          s.floatingTexts.push({
            x: tgt.x,
            yOffset: -72,
            text: `目標摧毀：${tgt.name}！`,
            color: '#86efac',
            life: 1.8,
            maxLife: 1.8,
          });
          this.emitSoundRipple(tgt.x, 420, 'shot');
        }
      }
    }

    // Update Thrown Stones
    for (let i = st.stones.length - 1; i >= 0; i--) {
      const stone = st.stones[i];
      stone.x += stone.vx * dt;
      stone.vy += stone.g * dt;
      stone.y += stone.vy * dt;
      if (stone.y >= 0) {
        this.emitSoundRipple(stone.x, 225, 'stone');
        if (e.sound && typeof e.sound.playClick === 'function') e.sound.playClick();
        st.stones.splice(i, 1);
      }
    }

    // Update Sound Ripples
    for (let i = st.ripples.length - 1; i >= 0; i--) {
      const rp = st.ripples[i];
      rp.life -= dt;
      const prog = 1 - Math.max(0, rp.life) / rp.maxLife;
      rp.r = 14 + (rp.maxR - 14) * (1 - Math.pow(1 - prog, 2));
      if (rp.life <= 0) st.ripples.splice(i, 1);
    }

    // Update Sweeping Searchlight
    let inSearchlight = false;
    for (const sl of st.searchlights) {
      sl.phase += dt * sl.speed;
      sl.x = sl.sweepCenter + Math.sin(sl.phase) * sl.sweepRange;
      if (!p.stealthHidden && p.rollTimer <= 0 && Math.abs(p.x - sl.x) < sl.beamWidth * 0.55) {
        inSearchlight = true;
      }
    }

    // Update Enemy Patrol & Alert AI
    for (const u of s.units) {
      if (u.faction !== 'enemy' || u.hp <= 0) continue;
      if (u.attackTimer > 0) u.attackTimer = Math.max(0, u.attackTimer - dt);
      if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 6);

      // Vision cone detection check
      const dx = p.x - u.x;
      const dist = Math.abs(dx);
      const inFront = (dx > 0 && u.facing === 1) || (dx < 0 && u.facing === -1);
      const effectiveRange = p.stealthHidden ? 38 : p.crouching ? u.visionRange * 0.62 : u.visionRange;
      const seesPlayer = (inFront && dist < effectiveRange && !p.stealthHidden) || (inSearchlight && dist < 340);

      if (seesPlayer) {
        const gain = dist < 110 || inSearchlight ? 2.4 : 1.15;
        u.alertLevel = Math.min(1, u.alertLevel + dt * gain);
        if (u.alertLevel >= 1) {
          if (u.aiState !== 'alert') {
            u.aiState = 'alert';
            st.alertsTriggered++;
            s.floatingTexts.push({ x: u.x, yOffset: -62, text: '! 發現敵蹤', color: '#ef4444', life: 1.2, maxLife: 1.2 });
          }
          u.investigateX = p.x;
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
        if (dist > 250) {
          u.x += u.facing * u.speed * 1.45 * dt;
          u.walkPhase += dt * 9;
        }
        if (dist <= u.range && u.attackTimer <= 0 && !p.stealthHidden) {
          u.attackTimer = u.attackCooldown;
          u.recoil = 1.0;
          s.projectiles.push({
            x: u.x + u.facing * 18,
            yOffset: -30,
            zOffset: u.zOffset,
            vx: u.facing * 640,
            vy: (Math.random() - 0.5) * 40,
            damage: u.damage,
            faction: 'enemy',
            ttl: 0.65,
            color: '#f87171',
          });
          if (e.sound && typeof e.sound.playGunshot === 'function') e.sound.playGunshot('rifleman');
        }
      } else if (u.aiState === 'investigate') {
        if (u.investigateX !== null && Math.abs(u.investigateX - u.x) > 18) {
          u.facing = u.investigateX >= u.x ? 1 : -1;
          u.x += u.facing * u.speed * 1.15 * dt;
          u.walkPhase += dt * 7.5;
        } else {
          u.investigateTimer -= dt;
          if (u.investigateTimer <= 0) {
            u.aiState = 'patrol';
            u.investigateX = null;
          }
        }
      } else {
        // Calm Patrol Route
        if (u.pauseTimer > 0) {
          u.pauseTimer -= dt;
        } else {
          u.x += u.facing * u.speed * dt;
          u.walkPhase += dt * 6;
          if (u.x <= u.patrolMin) {
            u.x = u.patrolMin;
            u.facing = 1;
            u.pauseTimer = 1.3;
          } else if (u.x >= u.patrolMax) {
            u.x = u.patrolMax;
            u.facing = -1;
            u.pauseTimer = 1.3;
          }
        }
      }
    }

    // Update Projectiles, Ballistic Gravity, Ground Ricochet Sparks & Hit Detection
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const pr = s.projectiles[i];
      pr.prevX = pr.x;
      pr.prevYOffset = pr.yOffset;
      pr.x += pr.vx * dt;
      if (pr.gravity) pr.vy = (pr.vy || 0) + pr.gravity * dt;
      pr.yOffset += (pr.vy || 0) * dt;
      pr.ttl -= dt;
      let hit = false;

      // Ground impact -> bouncing ricochet sparks & dirt dust!
      if (pr.yOffset >= 2) {
        hit = true;
        for (let k = 0; k < 5; k++) {
          s.particles.push({
            x: pr.x,
            yOffset: -1,
            vx: -pr.vx * 0.12 + (Math.random() - 0.5) * 120,
            vy: -60 - Math.random() * 110,
            life: 0.24,
            maxLife: 0.24,
            size: 2.0,
            color: k % 2 === 0 ? '#fde047' : '#fb923c',
            gravity: 340,
          });
        }
        st.dustPuffs.push({
          x: pr.x,
          y: -2,
          vx: (Math.random() - 0.5) * 20,
          vy: -16,
          r: 5,
          grow: 16,
          life: 0.42,
          maxLife: 0.42,
          color: 'rgba(160, 148, 128,',
        });
      } else if (pr.faction === 'enemy') {
        if (Math.abs(pr.x - p.x) < 16 && p.rollTimer <= 0 && !p.stealthHidden) {
          p.hp -= pr.damage;
          s.shake = Math.max(s.shake, 4.5);
          s.floatingTexts.push({ x: p.x, yOffset: -52, text: `-${pr.damage}`, color: '#f87171', life: 0.7, maxLife: 0.7 });
          hit = true;
          if (p.hp <= 0) {
            this.finishMission(false);
            return;
          }
        }
      } else {
        for (const u of s.units) {
          if (u.faction !== 'enemy' || u.hp <= 0) continue;
          if (Math.abs(pr.x - u.x) < 20 && pr.yOffset > -54 && pr.yOffset < 6) {
            // True vertical headshot detection (aimed at upper head/helmet OR crouched pinpoint)
            const isHeadshot = pr.yOffset < -29 || pr.isPinpoint;
            const dmg = Math.round(pr.damage * (isHeadshot ? 1.85 : 1.0));
            u.hp -= dmg;
            u.aiState = 'alert';
            u.alertLevel = 1;
            u.facing = p.x >= u.x ? 1 : -1;
            p.hitConfirmTimer = 0.22;
            p.hitConfirmCrit = isHeadshot;
            s.floatingTexts.push({
              x: u.x,
              yOffset: -54,
              text: isHeadshot ? `爆頭 -${dmg}!` : `-${dmg}`,
              color: isHeadshot ? '#facc15' : '#fef08a',
              life: 0.85,
              maxLife: 0.85,
            });
            if (u.hp <= 0) {
              s.stats.kills++;
              s.corpses.push({ x: u.x, zOffset: u.zOffset, faction: 'enemy', facing: u.facing, type: u.type, skinId: u.skinId, alpha: 1 });
            }
            hit = true;
            break;
          }
        }
      }
      if (hit || pr.ttl <= 0) s.projectiles.splice(i, 1);
    }

    // Update Physically Bouncing Brass Casings & Dust/Gunsmoke Puffs
    if ((Math.abs(p.vx) > 95 || p.rollTimer > 0) && Math.random() < dt * 10) {
      st.dustPuffs.push({
        x: p.x - p.facing * 6,
        y: -2,
        vx: -p.vx * 0.15 + (Math.random() - 0.5) * 18,
        vy: -14 - Math.random() * 14,
        r: 3.5,
        grow: 10,
        life: 0.38,
        maxLife: 0.38,
        color: 'rgba(148, 140, 124,',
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
          c.vy = -c.vy * 0.42;
          c.vx *= 0.62;
          c.vrot *= 0.55;
          c.bounces++;
        } else {
          c.vy = 0;
          c.vx *= 0.82;
          c.vrot = 0;
        }
      }
      if (c.life <= 0) st.casings.splice(i, 1);
    }
    for (let i = st.dustPuffs.length - 1; i >= 0; i--) {
      const d = st.dustPuffs[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r += d.grow * dt;
      d.life -= dt;
      if (d.life <= 0) st.dustPuffs.splice(i, 1);
    }

    // Update Particles, Slash Arcs & Floating Texts
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i];
      pt.x += (pt.vx || 0) * dt;
      pt.yOffset = (pt.yOffset || 0) + (pt.vy || 0) * dt;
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

    // Clean dead enemy units
    s.units = s.units.filter((u) => u.hp > 0);

    // Check Victory: Both targets destroyed AND reached extraction point!
    const allDestroyed = st.sabotageTargets.every((t) => t.destroyed);
    if (allDestroyed && p.x >= st.extractX - 45) {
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
 * World-Space & Screen-Space Stealth Visual Overlay Renderer
 * Draws 3-color enemy vision cones, sweeping searchlight, sabotage targets,
 * extraction beacon, [E] backstab marker, Q parabolic stone preview,
 * gunshot/stone sound ripples, dynamic C96 crosshair, and stealth cover vignette.
 */
window.WWIIStick.renderStealthWorldOverlay = function (ctx, groundY, state) {
  const st = state.stealth;
  if (!st) return;
  const p = state.units.find((u) => u.id === state.controlledUnitId && u.hp > 0);
  const baseY = groundY + 24;

  ctx.save();

  // 1. Sweeping Searchlight Beams
  for (const sl of st.searchlights || []) {
    const grad = ctx.createLinearGradient(sl.sweepCenter, groundY - 290, sl.x, baseY + 12);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0.05)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sl.sweepCenter - 10, groundY - 290);
    ctx.lineTo(sl.sweepCenter + 10, groundY - 290);
    ctx.lineTo(sl.x + sl.beamWidth * 0.5, baseY + 14);
    ctx.lineTo(sl.x - sl.beamWidth * 0.5, baseY + 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(254, 240, 138, 0.18)';
    ctx.beginPath();
    ctx.ellipse(sl.x, baseY + 2, sl.beamWidth * 0.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Sabotage Artillery / Ammo Objectives
  for (const tgt of st.sabotageTargets || []) {
    ctx.save();
    ctx.translate(tgt.x, baseY);
    if (tgt.destroyed) {
      ctx.fillStyle = '#1f1c1a';
      ctx.fillRect(-26, -14, 52, 14);
      ctx.fillStyle = 'rgba(134, 239, 172, 0.85)';
      ctx.font = '800 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('已摧毀', 0, -24);
    } else {
      // Field gun / crate silhouette
      ctx.fillStyle = '#2d2924';
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-24, -26, 48, 26);
      ctx.strokeRect(-24, -26, 48, 26);
      ctx.beginPath();
      ctx.moveTo(8, -22);
      ctx.lineTo(36, -34);
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Label or Fuse Countdown
      ctx.font = '800 11px sans-serif';
      ctx.textAlign = 'center';
      if (tgt.fuseTimer > 0) {
        ctx.fillStyle = '#f87171';
        ctx.fillText(`引爆倒數 ${tgt.fuseTimer.toFixed(1)}s`, 0, -40);
      } else {
        ctx.fillStyle = '#fde047';
        ctx.fillText(tgt.name, 0, -38);
        if (st.sabotageNearId === tgt.id) {
          ctx.fillStyle = 'rgba(18, 20, 22, 0.9)';
          ctx.fillRect(-44, -68, 88, 20);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-44, -68, 88, 20);
          ctx.fillStyle = '#fef08a';
          ctx.fillText('[E] 裝設炸藥', 0, -54);
        }
      }
    }
    ctx.restore();
  }

  // 3. Extraction Point Beacon
  const allDone = (st.sabotageTargets || []).every((t) => t.destroyed);
  ctx.save();
  ctx.translate(st.extractX, baseY);
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4);
  ctx.strokeStyle = allDone ? `rgba(74, 222, 128, ${(0.55 + pulse * 0.45).toFixed(2)})` : 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.ellipse(0, 0, 38, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '800 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = allDone ? '#86efac' : '#94a3b8';
  ctx.fillText(allDone ? '蘇州河撤離點（前往撤離！）' : '撤離點（需先破壞 2 座目標）', 0, -28);
  ctx.restore();

  // 4. Enemy 3-State Vision Cones & [E] Backstab Marker
  for (const u of state.units) {
    if (u.faction !== 'enemy' || u.hp <= 0) continue;
    const eyeY = baseY - 34;
    const vr = u.visionRange || 235;
    const isRed = u.aiState === 'alert';
    const isOrange = !isRed && (u.aiState === 'investigate' || u.alertLevel > 0.15);
    const coneCol = isRed
      ? 'rgba(239, 68, 68, 0.24)'
      : isOrange
      ? 'rgba(251, 146, 60, 0.22)'
      : 'rgba(250, 204, 21, 0.13)';

    ctx.fillStyle = coneCol;
    ctx.beginPath();
    ctx.moveTo(u.x, eyeY);
    ctx.lineTo(u.x + u.facing * vr, eyeY - 32);
    ctx.lineTo(u.x + u.facing * vr, baseY + 6);
    ctx.closePath();
    ctx.fill();

    // Alert fill meter bar above head when suspicious
    if (u.alertLevel > 0.05) {
      ctx.fillStyle = 'rgba(14, 16, 18, 0.85)';
      ctx.fillRect(u.x - 16, baseY - 62, 32, 5);
      ctx.fillStyle = isRed ? '#ef4444' : '#fb923c';
      ctx.fillRect(u.x - 16, baseY - 62, 32 * Math.min(1, u.alertLevel), 5);
    }

    // Crisp [E] Silent Backstab Prompt Marker
    if (st.backstabTargetId === u.id) {
      ctx.fillStyle = 'rgba(16, 18, 20, 0.92)';
      ctx.fillRect(u.x - 36, baseY - 84, 72, 20);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(u.x - 36, baseY - 84, 72, 20);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[E] 背刺', u.x, baseY - 70);
    }
  }

  // 5. Sound Ripples (Gunshot = Amber/White 320px, Stone = Cyan 225px, Roll = Faint)
  for (const rp of st.ripples || []) {
    const a = Math.max(0, rp.life / rp.maxLife);
    ctx.strokeStyle =
      rp.kind === 'shot'
        ? `rgba(254, 240, 138, ${(a * 0.85).toFixed(2)})`
        : rp.kind === 'stone'
        ? `rgba(125, 211, 252, ${(a * 0.9).toFixed(2)})`
        : `rgba(203, 213, 225, ${(a * 0.45).toFixed(2)})`;
    ctx.lineWidth = rp.kind === 'shot' ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.ellipse(rp.x, baseY, rp.r, rp.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 6. Flying Stones & Q Hold-to-Aim Parabolic Trajectory Preview
  for (const stone of st.stones || []) {
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(stone.x, baseY + stone.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p && p.isAimingStone) {
    const mx = state.mouseScreenX !== null && state.mouseScreenX !== undefined ? state.mouseScreenX + state.cameraX : p.x + p.facing * 220;
    const dx = Math.max(-340, Math.min(340, mx - p.x));
    const tx = Math.max(40, Math.min((st.worldWidth || 2400) - 40, p.x + (Math.abs(dx) < 55 ? p.facing * 175 : dx)));
    const flightT = 0.52;
    const g = 780;
    const vx = (tx - p.x) / flightT;
    const vy = -0.5 * g * flightT;

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.82)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    for (let k = 0; k <= 18; k++) {
      const tStep = (k / 18) * flightT;
      const px = p.x + vx * tStep;
      const py = baseY - 28 + vy * tStep + 0.5 * g * tStep * tStep;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Landing Lure Radius Preview
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.beginPath();
    ctx.ellipse(tx, baseY, 225, 225 * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 7. Physically Bouncing Brass Casings & Cordite Gunsmoke / Footstep Dust
  for (const d of st.dustPuffs || []) {
    const a = Math.max(0, d.life / d.maxLife) * 0.34;
    ctx.fillStyle = `${d.color} ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(d.x, baseY + d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of st.casings || []) {
    ctx.save();
    ctx.translate(c.x, baseY + c.y - 1);
    ctx.rotate(c.rot);
    ctx.fillStyle = `rgba(250, 204, 21, ${Math.min(1, c.life).toFixed(2)})`;
    ctx.fillRect(-2.4, -1, 4.8, 2);
    ctx.restore();
  }

  // 8. Player Concealment Tactical Bracket
  if (p && p.stealthHidden) {
    ctx.fillStyle = 'rgba(16, 24, 20, 0.85)';
    ctx.fillRect(p.x - 28, baseY - 58, 56, 17);
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(p.x - 28, baseY - 58, 56, 17);
    ctx.fillStyle = '#86efac';
    ctx.font = '800 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('隱匿中', p.x, baseY - 46);
  }

  ctx.restore();
};

window.WWIIStick.renderStealthScreenHUD = function (ctx, width, height, state) {
  const st = state.stealth;
  if (!st) return;
  const p = state.units.find((u) => u.id === state.controlledUnitId && u.hp > 0);

  // 1. Soft Concealment Vignette when hidden in cover
  if (st.coverVignette > 0.02) {
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.28, width * 0.5, height * 0.5, width * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(4, 16, 10, ${(st.coverVignette * 0.52).toFixed(2)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Physical Spring-Damped C96 Reticle (Breathing Sway + Recoil Climb + Reload Arc + Hit-Confirm X)
  if (p && p.aimScreenX !== null && p.aimScreenX !== undefined) {
    const mx = p.aimScreenX;
    const my = p.aimScreenY;
    const kickMag = Math.abs(p.recoilKickY || 0) * 0.45;
    const gap = Math.round(5 + (1 - p.aimStability) * 14 + kickMag);
    const tickLen = 7;
    const isPinpoint = p.crouching && p.aimStability > 0.72;
    const col = isPinpoint ? '#f87171' : '#facc15';

    ctx.save();
    // Subtle dark drop outline so reticle pops over bright searchlights or dark ruins
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(mx - gap - tickLen, my);
    ctx.lineTo(mx - gap, my);
    ctx.moveTo(mx + gap, my);
    ctx.lineTo(mx + gap + tickLen, my);
    ctx.moveTo(mx, my - gap - tickLen);
    ctx.lineTo(mx, my - gap);
    ctx.moveTo(mx, my + gap);
    ctx.lineTo(mx, my + gap + tickLen);
    ctx.stroke();

    // Crisp monochrome military crosshair ticks
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx - gap - tickLen, my);
    ctx.lineTo(mx - gap, my);
    ctx.moveTo(mx + gap, my);
    ctx.lineTo(mx + gap + tickLen, my);
    ctx.moveTo(mx, my - gap - tickLen);
    ctx.lineTo(mx, my - gap);
    ctx.moveTo(mx, my + gap);
    ctx.lineTo(mx, my + gap + tickLen);
    ctx.stroke();

    // Center dot (turns sharp crimson when crouched pinpoint)
    ctx.fillStyle = isPinpoint ? '#ef4444' : '#fef08a';
    ctx.beginPath();
    ctx.arc(mx, my, isPinpoint ? 2.0 : 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Radial reload progress ring around reticle
    if (p.reloadTimer > 0 && p.reloadDuration > 0) {
      const prog = 1 - p.reloadTimer / p.reloadDuration;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    }

    // Crisp Hit-Confirm X-Tick on enemy hit / headshot
    if (p.hitConfirmTimer > 0) {
      const a = Math.min(1, p.hitConfirmTimer / 0.14);
      ctx.strokeStyle = p.hitConfirmCrit ? `rgba(250, 204, 21, ${a.toFixed(2)})` : `rgba(255, 255, 255, ${a.toFixed(2)})`;
      ctx.lineWidth = p.hitConfirmCrit ? 2.2 : 1.6;
      const d1 = 4;
      const d2 = p.hitConfirmCrit ? 11 : 9;
      ctx.beginPath();
      ctx.moveTo(mx - d2, my - d2); ctx.lineTo(mx - d1, my - d1);
      ctx.moveTo(mx + d2, my - d2); ctx.lineTo(mx + d1, my - d1);
      ctx.moveTo(mx - d2, my + d2); ctx.lineTo(mx - d1, my + d1);
      ctx.moveTo(mx + d2, my + d2); ctx.lineTo(mx + d1, my + d1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Compact Bottom-Center Stealth Key-Guide & Status Bar
  if (p) {
    const destroyedCnt = (st.sabotageTargets || []).filter((t) => t.destroyed).length;
    const totalCnt = (st.sabotageTargets || []).length;
    const barW = Math.min(720, width - 24);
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
    const ammoStr = p.reloadTimer > 0 ? `換彈 ${p.reloadTimer.toFixed(1)}s` : `C96 ${p.ammo}/${p.magSize}`;
    const rollStr = p.rollCd > 0 ? `翻滾 ${p.rollCd.toFixed(1)}s` : 'Shift 翻滾';
    const stoneStr = p.stoneCd > 0 ? `石塊 ${p.stoneCd.toFixed(1)}s` : 'Q(按住) 石塊誘敵';
    ctx.fillText(
      `HP ${Math.ceil(p.hp)} | ${ammoStr} | A/D 移動 • S 蹲伏掩體 • ${rollStr} • E 背刺/爆破 • ${stoneStr} | 目標 ${destroyedCnt}/${totalCnt}`,
      bx + 12,
      by + 22
    );
    ctx.restore();
  }
};

window.WWIIStick.StealthController = StealthController;
