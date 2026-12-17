window.WWIIStick = window.WWIIStick || {};

class BattlefieldRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimapRect = { x: 0, y: 0, w: 220, h: 34 };
    this.weatherFlakes = Array.from({ length: 85 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 1.4 + Math.random() * 2.2,
      v: 0.08 + Math.random() * 0.14,
    }));
  }

  render(state) {
    const { ctx, canvas } = this;
    const width = canvas.width;
    const height = canvas.height;
    const groundY = Math.floor(height * window.WWIIStick.CONFIG.GROUND_Y_RATIO);
    const theme = (state.level && state.level.theme) || 'ruins';
    state.groundY = groundY;

    ctx.save();
    // Smooth Tutorial AI Demo zoom OR Stealth Cinematic Takedown zoom OR Player Mouse-Wheel Battlefield Zoom!
    const stealthZoom =
      state.isStealth && state.stealth && state.stealth.camZoom > 1.005 ? state.stealth.camZoom : 1;
    const demoZoom =
      stealthZoom > 1.005
        ? stealthZoom
        : state.isTutorial && state.tutorialPhase === 'demo' && state.demoZoom > 1.005
        ? state.demoZoom
        : 1;
    const userZoom = demoZoom > 1.005 ? 1 : state.cameraZoom || 1;
    let demoScreenX = width * 0.5;
    let demoScreenY = groundY;
    const focusObj =
      stealthZoom > 1.005
        ? { x: state.stealth.camFocusX, yOffset: state.stealth.camFocusY }
        : state.demoFocus;
    if (demoZoom > 1.005 && focusObj) {
      demoScreenX = Math.max(80, Math.min(width - 80, focusObj.x - state.cameraX));
      demoScreenY = groundY + (focusObj.yOffset || -16);
      ctx.translate(demoScreenX, demoScreenY);
      ctx.scale(demoZoom, demoZoom);
      ctx.translate(-demoScreenX, -demoScreenY);
    } else if (userZoom > 1.005) {
      const px = width * 0.5;
      const py = groundY + 12;
      ctx.translate(px, py);
      ctx.scale(userZoom, userZoom);
      ctx.translate(-px, -py);
    }
    if (state.shake > 0.2) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }

    if (state.isStealth && window.WWIIStick.renderShanghaiBackdrop) {
      window.WWIIStick.renderShanghaiBackdrop(ctx, width, height, groundY, state.cameraX, state.time);
    } else {
      this.drawSkyAndParallax(ctx, width, height, groundY, state.cameraX, state.time, theme, state.skyFlash || 0);
    }

    ctx.save();
    ctx.translate(-state.cameraX, 0);

    if (state.isStealth && window.WWIIStick.renderStealthBackLayer) {
      window.WWIIStick.renderStealthBackLayer(ctx, groundY, state, height);
    } else {
      this.drawGround(ctx, groundY, height, theme);
      this.drawMudZone(ctx, groundY, state.level);
      this.drawSpecialTerrains(ctx, groundY, state.level, state.time, state.cameraX, width);
      this.drawDynamicCraters(ctx, groundY, state.craters, state.cameraX, width);
      this.drawTrenchesBack(ctx, groundY, state.trenches);
      this.drawFlags(ctx, groundY, state.flags, state.time, state.level);
      this.drawBunker(ctx, state.allyBunker, groundY, true, state.time);
      if (state.isEndless || (state.enemyBunker && state.enemyBunker.disabled)) {
        this.drawEndlessInvasionEdge(ctx, groundY, state);
      } else {
        this.drawBunker(ctx, state.enemyBunker, groundY, false, state.time);
      }
    }

    // Depth-sort corpses, tank wrecks, and units back-to-front by zOffset
    const sortedCorpses = [...state.corpses].sort((a, b) => (a.zOffset || 0) - (b.zOffset || 0));
    this.drawCorpses(ctx, groundY, sortedCorpses, state.cameraX, width);
    this.drawWrecks(ctx, groundY, state.wrecks, state.cameraX, width, state.time);

    const renderables = state.units.map((u) => ({ kind: 'unit', z: u.zOffset || 0, data: u }));
    if (state.isStealth && state.stealth) {
      for (const b of state.stealth.buildings || []) {
        renderables.push({ kind: 'facade', z: b.zMax, data: b });
      }
      for (const pr of state.stealth.props || []) {
        renderables.push({ kind: 'prop', z: pr.z, data: pr });
      }
      for (const fb of state.stealth.fallingBodies || []) {
        renderables.push({ kind: 'corpse', z: fb.z, data: fb });
      }
    }
    renderables.sort((a, b) => a.z - b.z);

    for (const item of renderables) {
      if (item.kind === 'facade') {
        if (window.WWIIStick.drawStealthBuildingFacade) {
          window.WWIIStick.drawStealthBuildingFacade(ctx, groundY, item.data);
        }
        continue;
      }
      if (item.kind === 'prop') {
        if (window.WWIIStick.drawStealthProp) {
          window.WWIIStick.drawStealthProp(ctx, groundY, item.data, state.time);
        }
        continue;
      }
      if (item.kind === 'corpse') {
        const fb = item.data;
        if (fb.snapshot) {
          const snap = fb.snapshot;
          snap.x = fb.x;
          snap.zOffset = fb.z;
          const by = groundY + fb.z + fb.y;
          ctx.save();
          ctx.translate(fb.x, by);
          ctx.rotate(fb.angle);
          ctx.translate(-fb.x, -by);
          this.drawStickman(ctx, snap, groundY + fb.y, false, 0);
          ctx.restore();
        }
        continue;
      }
      const unit = item.data;
      if (unit.x < state.cameraX - 140 || unit.x > state.cameraX + width + 140) continue;
      if (unit.id === state.hoveredUnitId && unit.id !== state.controlledUnitId) {
        ctx.save();
        ctx.strokeStyle = unit.faction === 'ally' ? 'rgba(253, 224, 71, 0.85)' : 'rgba(248, 113, 113, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(unit.x, groundY + (unit.zOffset || 24) + 2, unit.type === 'tank' ? 46 : 16, unit.type === 'tank' ? 11 : 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (unit.type === 'tank') {
        this.drawTank(ctx, unit, groundY, unit.id === state.controlledUnitId, state.time);
      } else if (unit.skinId === 'roc_agent' && window.WWIIStick.drawChineseAgent) {
        if (unit.rollTimer > 0) {
          const rollY = groundY + (unit.zOffset || 24) - 18;
          const rollProg = 1 - Math.max(0, unit.rollTimer) / 0.34;
          ctx.save();
          ctx.translate(unit.x, rollY);
          ctx.rotate(rollProg * Math.PI * 2 * (unit.rollDir || 1));
          ctx.translate(-unit.x, -rollY);
          window.WWIIStick.drawChineseAgent(ctx, unit, groundY, state.time);
          ctx.restore();
        } else {
          window.WWIIStick.drawChineseAgent(ctx, unit, groundY, state.time);
        }
      } else if (unit.rollTimer > 0) {
        const rollY = groundY + (unit.zOffset || 24) - 18;
        const rollProg = 1 - Math.max(0, unit.rollTimer) / 0.34;
        ctx.save();
        ctx.translate(unit.x, rollY);
        ctx.rotate(rollProg * Math.PI * 2 * (unit.rollDir || 1));
        ctx.translate(-unit.x, -rollY);
        this.drawStickman(ctx, unit, groundY, unit.id === state.controlledUnitId, state.time);
        ctx.restore();
      } else {
        this.drawStickman(ctx, unit, groundY, unit.id === state.controlledUnitId, state.time);
      }
    }

    this.drawTrenchesFront(ctx, groundY, state.trenches);
    this.drawLowWalls(ctx, groundY, state.lowWalls, state.cameraX, width);
    if (state.isStealth && window.WWIIStick.renderStealthWorldOverlay) {
      window.WWIIStick.renderStealthWorldOverlay(ctx, groundY, state);
    }
    this.drawMines(ctx, groundY, state.mines, state.cameraX, width);
    this.drawHelmets(ctx, groundY, state.helmets, state.cameraX, width);
    this.drawDefendMarker(ctx, groundY, state);
    this.drawVictoryFieldMarkers(ctx, groundY, state);
    this.drawControlledRangeIndicator(ctx, groundY, state);
    this.drawSkillTargetingOverlay(ctx, groundY, state);

    this.drawProjectiles(ctx, state.projectiles);
    this.drawSupportEffects(ctx, groundY, state);
    this.drawParticles(ctx, state.particles);
    if (window.WWIIStick.SkinRenderer && state.slashArcs) {
      window.WWIIStick.SkinRenderer.drawSlashArcs(ctx, state.slashArcs);
    }
    if (state.panicWaves && state.panicWaves.length > 0) {
      for (const pw of state.panicWaves) {
        const a = Math.max(0, pw.life / pw.maxLife);
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${(a * 0.85).toFixed(2)})`;
        ctx.lineWidth = 3.0 * a;
        ctx.beginPath();
        ctx.ellipse(pw.x, pw.y, pw.r, pw.r * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    this.drawFloatingTexts(ctx, state.floatingTexts);

    if (state.artilleryMarkers.length > 0) {
      for (const m of state.artilleryMarkers) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 85, 60, ${Math.min(1, m.ttl)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(m.x, groundY + 4, 48, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();

    // Weather overlay (snow / intense blizzard in Ardennes, sandstorm in El Alamein, ash/snow in Stalingrad, embers in Caen & Berlin)
    this.drawWeatherOverlay(ctx, width, height, state.time, theme, state.blizzardActive, state.sandstormActive);

    // Subtle ground mist for atmospheric depth
    const mistGrad = ctx.createLinearGradient(0, groundY - 52, 0, groundY + 18);
    mistGrad.addColorStop(0, 'rgba(180, 175, 160, 0)');
    mistGrad.addColorStop(0.65, 'rgba(165, 158, 142, 0.14)');
    mistGrad.addColorStop(1, 'rgba(120, 114, 102, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, groundY - 52, width, 70);

    // Subtle cinematic war-film vignette + War Psychology Tunnel Vision Distortion!
    const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.3, width / 2, height / 2, width * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(8,10,9,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    const sensoryEnabled = state.sensoryFxEnabled !== false;
    const sStress = state.sensoryStress || 0;
    const sManual = !!state.sensoryManual;
    const sThresh = sManual ? 58 : 74;
    if (sensoryEnabled && sStress >= sThresh) {
      const norm = Math.max(0, Math.min(1, (sStress - sThresh) / (100 - sThresh)));
      const pulse = 0.5 + 0.5 * Math.sin(state.time * (5 + norm * 7));
      const innerR = sManual ? width * (0.34 - norm * 0.16) : width * (0.42 - norm * 0.08);
      const outerA = sManual ? 0.25 + norm * 0.48 + pulse * 0.07 : 0.12 + norm * 0.22 + pulse * 0.04;
      const tv = ctx.createRadialGradient(width / 2, height / 2, innerR, width / 2, height / 2, width * 0.68);
      tv.addColorStop(0, 'rgba(0,0,0,0)');
      tv.addColorStop(0.65, `rgba(60, 8, 12, ${(outerA * 0.45).toFixed(2)})`);
      tv.addColorStop(1, `rgba(18, 4, 6, ${outerA.toFixed(2)})`);
      ctx.fillStyle = tv;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();

    if (state.isTutorial && state.tutorialPhase === 'demo' && state.demoFocus) {
      this.drawDemoSpotlight(ctx, width, height, demoScreenX, demoScreenY, demoZoom, state.demoFocus, state.time);
    }
    if (state.isStealth && window.WWIIStick.renderStealthScreenHUD) {
      window.WWIIStick.renderStealthScreenHUD(ctx, width, height, state);
    }

    this.drawMinimap(ctx, width, state);
    this.drawManualReticle(ctx, state);
    if ((state.cameraZoom || 1) > 1.03) {
      ctx.save();
      const label = `🔍 ${(state.cameraZoom || 1).toFixed(1)}x（滾輪縮放 / 中鍵還原）`;
      ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(15, 23, 20, 0.78)';
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(14, height - 34, tw + 18, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillText(label, 23, height - 19);
      ctx.restore();
    }
  }

  drawDemoSpotlight(ctx, width, height, fx, fy, zoom, focus, time) {
    const r = (focus.radius || 76) * Math.max(1, zoom * 0.92);
    const pulse = 1 + Math.sin(time * 5.5) * 0.045;
    const pr = r * pulse;

    ctx.save();
    // Dim outer battlefield with bright spotlight cutout around the demonstrated mechanic
    const mask = ctx.createRadialGradient(fx, fy, pr * 0.78, fx, fy, Math.max(width, height) * 0.72);
    mask.addColorStop(0, 'rgba(0, 0, 0, 0)');
    mask.addColorStop(0.24, 'rgba(8, 12, 10, 0.22)');
    mask.addColorStop(0.45, 'rgba(8, 12, 10, 0.56)');
    mask.addColorStop(1, 'rgba(5, 8, 7, 0.72)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, width, height);

    // Outer brass dashed targeting circle
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -time * 28;
    ctx.beginPath();
    ctx.arc(fx, fy, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner soft glow ring
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.32)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(fx, fy, pr - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Callout pill above the spotlight circle
    if (focus.label) {
      ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(focus.label).width;
      const boxW = tw + 26;
      const boxH = 30;
      const bx = Math.max(14, Math.min(width - boxW - 14, fx - boxW / 2));
      const by = Math.max(96, fy - pr - 46);

      // Leader line from pill to circle top
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, by + boxH);
      ctx.lineTo(fx, fy - pr);
      ctx.stroke();

      ctx.fillStyle = 'rgba(20, 18, 14, 0.92)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(focus.label, bx + boxW / 2, by + boxH / 2 + 1);
    }
    ctx.restore();
  }

  drawWeatherOverlay(ctx, width, height, time, theme, blizzardActive = false, sandstormActive = false) {
    if (theme === 'snow' || theme === 'stalingrad') {
      ctx.save();
      if (blizzardActive) {
        ctx.fillStyle = 'rgba(205, 220, 235, 0.2)';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.fillStyle =
        theme === 'stalingrad'
          ? 'rgba(220, 225, 230, 0.58)'
          : blizzardActive
          ? 'rgba(245, 250, 255, 0.92)'
          : 'rgba(236, 245, 255, 0.75)';
      const windX = blizzardActive ? 0.34 : theme === 'stalingrad' ? 0.08 : 0.04;
      const fallMult = blizzardActive ? 2.1 : 1.0;
      for (const f of this.weatherFlakes) {
        const fx = ((f.x + time * windX) % 1) * width;
        const fy = ((f.y + time * f.v * fallMult) % 1) * height;
        ctx.beginPath();
        if (blizzardActive) {
          ctx.ellipse(fx, fy, f.s * 2.2, f.s * 0.7, 0.3, 0, Math.PI * 2);
        } else {
          ctx.arc(fx, fy, f.s, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'desert') {
      ctx.save();
      if (sandstormActive) {
        ctx.fillStyle = 'rgba(196, 148, 78, 0.28)';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.fillStyle = sandstormActive ? 'rgba(236, 198, 132, 0.72)' : 'rgba(225, 190, 128, 0.32)';
      const windX = sandstormActive ? 0.55 : 0.14;
      const count = sandstormActive ? this.weatherFlakes.length : 30;
      for (let i = 0; i < count; i++) {
        const f = this.weatherFlakes[i];
        const fx = ((f.x + time * windX) % 1) * width;
        const fy = ((f.y + time * f.v * (sandstormActive ? 0.55 : 0.25)) % 1) * height;
        ctx.beginPath();
        ctx.ellipse(fx, fy, f.s * (sandstormActive ? 4.2 : 1.8), f.s * 0.55, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'plague') {
      ctx.save();
      ctx.fillStyle = 'rgba(101, 163, 13, 0.14)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(163, 230, 53, 0.55)';
      for (let i = 0; i < 42; i++) {
        const f = this.weatherFlakes[i];
        const fx = ((f.x + time * 0.03 + Math.sin(time + i) * 0.02) % 1) * width;
        const fy = (1 - ((f.y + time * f.v * 0.38) % 1)) * height;
        ctx.beginPath();
        ctx.arc(fx, fy, f.s * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'blitz' || theme === 'airraid') {
      // High-altitude AA flak bursts (dark smoke puffs with brief orange core flash) & subtle night haze
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const cycle = (time * 0.55 + i * 1.37) % 3.2;
        const fx = ((i * 197 + Math.floor((time * 0.55 + i * 1.37) / 3.2) * 113) % Math.max(200, width - 80)) + 40;
        const fy = 42 + ((i * 53) % Math.max(60, Math.floor(height * 0.32)));
        if (cycle < 1.8) {
          const alpha = Math.max(0, 1 - cycle / 1.8);
          const rad = 10 + cycle * 12;
          ctx.fillStyle = `rgba(22, 24, 28, ${(alpha * 0.55).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, rad, 0, Math.PI * 2);
          ctx.arc(fx + rad * 0.55, fy - rad * 0.25, rad * 0.72, 0, Math.PI * 2);
          ctx.arc(fx - rad * 0.5, fy + rad * 0.2, rad * 0.65, 0, Math.PI * 2);
          ctx.fill();
          if (cycle < 0.22) {
            ctx.fillStyle = `rgba(255, 200, 90, ${((1 - cycle / 0.22) * 0.85).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(fx, fy, 7 + cycle * 18, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    } else if (theme === 'dunkirk') {
      // Coastal sea-mist drift & fine salt spray motes
      ctx.save();
      ctx.fillStyle = 'rgba(218, 208, 194, 0.12)';
      for (let i = 0; i < 5; i++) {
        const mx = ((i * 310 + time * 18) % (width + 360)) - 180;
        const my = height * 0.48 + (i % 3) * 34;
        ctx.beginPath();
        ctx.ellipse(mx, my, 165, 26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(245, 232, 212, 0.34)';
      for (let i = 0; i < 24; i++) {
        const f = this.weatherFlakes[i];
        const fx = ((f.x + time * 0.09) % 1) * width;
        const fy = ((f.y + time * f.v * 0.22) % 1) * height;
        ctx.beginPath();
        ctx.arc(fx, fy, f.s * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'abbey') {
      // Drifting mountain clouds & masonry dust motes
      ctx.save();
      ctx.fillStyle = 'rgba(206, 214, 222, 0.13)';
      for (let i = 0; i < 5; i++) {
        const mx = ((i * 290 - time * 14) % (width + 380) + (width + 380)) % (width + 380) - 190;
        const my = height * 0.34 + (i % 3) * 44;
        ctx.beginPath();
        ctx.ellipse(mx, my, 175, 30, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(210, 204, 192, 0.36)';
      for (let i = 0; i < 26; i++) {
        const f = this.weatherFlakes[i];
        const fx = ((f.x - time * 0.05 + 10) % 1) * width;
        const fy = ((f.y + time * f.v * 0.32) % 1) * height;
        ctx.beginPath();
        ctx.arc(fx, fy, f.s * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (theme === 'berlin' || theme === 'ruins' || theme === 'warsaw' || theme === 'volcano' || theme === 'kursk') {
      ctx.save();
      ctx.fillStyle =
        theme === 'berlin' || theme === 'volcano'
          ? 'rgba(255, 118, 42, 0.76)'
          : theme === 'warsaw' || theme === 'kursk'
          ? 'rgba(251, 191, 36, 0.65)'
          : 'rgba(245, 160, 75, 0.5)';
      const count = theme === 'berlin' || theme === 'warsaw' || theme === 'volcano' ? 48 : 24;
      for (let i = 0; i < count; i++) {
        const f = this.weatherFlakes[i];
        const fx = ((f.x + time * 0.025) % 1) * width;
        const fy = (1 - ((f.y + time * f.v * 0.65) % 1)) * height;
        ctx.beginPath();
        ctx.arc(fx, fy, f.s * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawSkyAndParallax(ctx, width, height, groundY, cameraX, time, theme = 'ruins', skyFlash = 0) {
    // 1. Theme-matched sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
    if (theme === 'beach') {
      skyGrad.addColorStop(0, '#1a2733');
      skyGrad.addColorStop(0.45, '#4c6270');
      skyGrad.addColorStop(0.8, '#959994');
      skyGrad.addColorStop(1, '#c4b191');
    } else if (theme === 'snow') {
      skyGrad.addColorStop(0, '#182330');
      skyGrad.addColorStop(0.45, '#3b4e60');
      skyGrad.addColorStop(0.82, '#738594');
      skyGrad.addColorStop(1, '#9caab5');
    } else if (theme === 'rhine') {
      skyGrad.addColorStop(0, '#191e22');
      skyGrad.addColorStop(0.45, '#3e474b');
      skyGrad.addColorStop(0.8, '#6e6c63');
      skyGrad.addColorStop(1, '#948266');
    } else if (theme === 'berlin') {
      skyGrad.addColorStop(0, '#130b0d');
      skyGrad.addColorStop(0.4, '#3d1917');
      skyGrad.addColorStop(0.78, '#8a341e');
      skyGrad.addColorStop(1, '#c95b2a');
    } else if (theme === 'desert') {
      skyGrad.addColorStop(0, '#3e4c5e');
      skyGrad.addColorStop(0.42, '#8c7d5e');
      skyGrad.addColorStop(0.78, '#c7a46b');
      skyGrad.addColorStop(1, '#e3be7d');
    } else if (theme === 'stalingrad') {
      skyGrad.addColorStop(0, '#141920');
      skyGrad.addColorStop(0.42, '#343c44');
      skyGrad.addColorStop(0.78, '#665b55');
      skyGrad.addColorStop(1, '#9c6e4e');
    } else if (theme === 'warsaw') {
      skyGrad.addColorStop(0, '#1a1210');
      skyGrad.addColorStop(0.42, '#47251c');
      skyGrad.addColorStop(0.78, '#964c26');
      skyGrad.addColorStop(1, '#cf7d38');
    } else if (theme === 'airraid') {
      skyGrad.addColorStop(0, '#0c1322');
      skyGrad.addColorStop(0.42, '#22324d');
      skyGrad.addColorStop(0.78, '#4d5d73');
      skyGrad.addColorStop(1, '#7c8287');
    } else if (theme === 'plague') {
      skyGrad.addColorStop(0, '#0f1812');
      skyGrad.addColorStop(0.42, '#233622');
      skyGrad.addColorStop(0.78, '#465936');
      skyGrad.addColorStop(1, '#6f7c46');
    } else if (theme === 'volcano') {
      skyGrad.addColorStop(0, '#140909');
      skyGrad.addColorStop(0.42, '#421614');
      skyGrad.addColorStop(0.78, '#8c2c1b');
      skyGrad.addColorStop(1, '#c95328');
    } else if (theme === 'blitz') {
      skyGrad.addColorStop(0, '#050914');
      skyGrad.addColorStop(0.42, '#111c33');
      skyGrad.addColorStop(0.78, '#283954');
      skyGrad.addColorStop(1, '#4c596b');
    } else if (theme === 'kursk') {
      skyGrad.addColorStop(0, '#292218');
      skyGrad.addColorStop(0.42, '#695334');
      skyGrad.addColorStop(0.78, '#a67b44');
      skyGrad.addColorStop(1, '#cf9c55');
    } else if (theme === 'abbey') {
      skyGrad.addColorStop(0, '#1e242b');
      skyGrad.addColorStop(0.42, '#49525c');
      skyGrad.addColorStop(0.78, '#7a828a');
      skyGrad.addColorStop(1, '#a3a8ab');
    } else if (theme === 'dunkirk') {
      skyGrad.addColorStop(0, '#1d2738');
      skyGrad.addColorStop(0.42, '#546478');
      skyGrad.addColorStop(0.78, '#a88f79');
      skyGrad.addColorStop(1, '#d9ad82');
    } else {
      // ruins (Caen)
      skyGrad.addColorStop(0, '#161c22');
      skyGrad.addColorStop(0.35, '#2f3840');
      skyGrad.addColorStop(0.72, '#6d675c');
      skyGrad.addColorStop(1, '#9d7955');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, groundY);

    // 2. Layered storm & smoke cloud banks
    for (let i = 0; i < 8; i++) {
      const cx = ((i * 260 + time * 5 - cameraX * 0.05) % (width + 420)) - 200;
      const cy = 48 + (i % 3) * 38;
      const cGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 145);
      cGrad.addColorStop(0, theme === 'snow' ? 'rgba(200, 212, 224, 0.25)' : 'rgba(38, 42, 46, 0.45)');
      cGrad.addColorStop(1, 'rgba(38, 42, 46, 0)');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 150, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Berlin, Air-Raid & London Blitz sweeping anti-aircraft searchlights
    if (theme === 'berlin' || theme === 'airraid' || theme === 'blitz') {
      for (let i = 0; i < 3; i++) {
        const bx = width * (0.2 + i * 0.3) - (cameraX * 0.08) % 200;
        const ang = -Math.PI / 2 + Math.sin(time * (0.9 + i * 0.25) + i * 2) * 0.45;
        ctx.save();
        ctx.translate(bx, groundY);
        ctx.rotate(ang);
        const beam = ctx.createLinearGradient(0, 0, groundY * 1.3, 0);
        beam.addColorStop(0, 'rgba(255, 238, 195, 0.22)');
        beam.addColorStop(1, 'rgba(255, 238, 195, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(groundY * 1.3, -32);
        ctx.lineTo(groundY * 1.3, 32);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Distant horizon firelight glow (stronger in ruins/berlin, softer in beach/snow)
    const flicker = 0.85 + Math.sin(time * 9) * 0.08 + Math.sin(time * 23) * 0.07;
    const glowStrength = theme === 'berlin' ? 0.42 : theme === 'snow' ? 0.08 : theme === 'beach' ? 0.14 : 0.28;
    const fireGlow = ctx.createRadialGradient(
      width * 0.52 - cameraX * 0.04,
      groundY,
      18,
      width * 0.52 - cameraX * 0.04,
      groundY,
      width * 0.48
    );
    fireGlow.addColorStop(0, `rgba(235, 118, 48, ${glowStrength * flicker})`);
    fireGlow.addColorStop(0.5, `rgba(180, 80, 35, ${glowStrength * 0.45 * flicker})`);
    fireGlow.addColorStop(1, 'rgba(235, 130, 60, 0)');
    ctx.fillStyle = fireGlow;
    ctx.fillRect(0, 0, width, groundY);

    // 4. Distant bomber silhouettes high in the sky
    ctx.fillStyle = 'rgba(22, 25, 28, 0.55)';
    for (let i = 0; i < 3; i++) {
      const bx = ((time * 16 + i * 240 - cameraX * 0.06) % (width + 300)) - 120;
      const by = 58 + i * 22;
      ctx.beginPath();
      ctx.moveTo(bx - 12, by);
      ctx.lineTo(bx + 12, by);
      ctx.lineTo(bx + 3, by - 2);
      ctx.lineTo(bx, by - 7);
      ctx.lineTo(bx - 3, by - 2);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Far terrain layer per theme
    if (theme === 'beach' || theme === 'dunkirk') {
      // Distant English Channel ocean band, sunlit water glints & naval warships
      ctx.fillStyle = theme === 'dunkirk' ? '#36495c' : '#3a4e5c';
      ctx.fillRect(0, groundY - 28, width, 28);
      if (theme === 'dunkirk') {
        // Golden sunset shimmer ripples on the Channel
        ctx.fillStyle = 'rgba(235, 178, 118, 0.28)';
        for (let r = 0; r < 14; r++) {
          const rx = ((r * 115 + Math.sin(time * 1.4 + r) * 18 - cameraX * 0.08) % (width + 120) + (width + 120)) % (width + 120) - 60;
          ctx.fillRect(rx, groundY - 22 + (r % 4) * 5, 28 + (r % 3) * 12, 2);
        }
      }
      ctx.fillStyle = '#25313a';
      const shipCount = theme === 'dunkirk' ? 5 : 3;
      for (let i = 0; i < shipCount; i++) {
        const sx = ((i * (theme === 'dunkirk' ? 280 : 420) + 100 - cameraX * 0.1) % (width + 320)) - 80;
        const isSmall = theme === 'dunkirk' && i % 2 === 1;
        if (isSmall) {
          // Dunkirk "Little Ship" civilian evacuation boat
          ctx.fillRect(sx, groundY - 26, 26, 5);
          ctx.fillRect(sx + 8, groundY - 32, 9, 6);
        } else {
          // Royal Navy Destroyer silhouette
          ctx.fillRect(sx, groundY - 32, 72, 8);
          ctx.fillRect(sx + 18, groundY - 44, 24, 12);
          ctx.fillRect(sx + 28, groundY - 56, 3, 14);
          ctx.fillRect(sx + 48, groundY - 41, 8, 9);
        }
      }
    } else if (theme === 'volcano') {
      // Distant Mt. Suribachi jagged volcanic ridge & glowing caldera rim
      ctx.fillStyle = '#261414';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = 0; x <= width + 60; x += 40) {
        const ws = x + cameraX * 0.09;
        const h = 50 + Math.sin(ws * 0.0042) * 28 + Math.abs(Math.cos(ws * 0.009)) * 22;
        ctx.lineTo(x, groundY - h);
      }
      ctx.lineTo(width, groundY);
      ctx.closePath();
      ctx.fill();
      // Iconic volcanic cone peak with molten crater glow
      const vx = width * 0.64 - (cameraX * 0.06) % 240;
      const vGlow = ctx.createRadialGradient(vx, groundY - 122, 6, vx, groundY - 122, 74);
      vGlow.addColorStop(0, `rgba(255, 115, 38, ${(0.55 + Math.sin(time * 3.5) * 0.14).toFixed(2)})`);
      vGlow.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = vGlow;
      ctx.beginPath();
      ctx.arc(vx, groundY - 122, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b0f0f';
      ctx.beginPath();
      ctx.moveTo(vx - 155, groundY);
      ctx.lineTo(vx - 34, groundY - 124);
      ctx.lineTo(vx - 10, groundY - 116);
      ctx.lineTo(vx + 16, groundY - 126);
      ctx.lineTo(vx + 148, groundY);
      ctx.closePath();
      ctx.fill();
    } else if (theme === 'abbey') {
      // Monte Cassino towering limestone massif & hilltop Benedictine Abbey silhouette
      ctx.fillStyle = '#3c434a';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(width * 0.16, groundY - 62);
      ctx.lineTo(width * 0.36, groundY - 118);
      ctx.lineTo(width * 0.62, groundY - 122);
      ctx.lineTo(width * 0.84, groundY - 74);
      ctx.lineTo(width, groundY - 46);
      ctx.lineTo(width, groundY);
      ctx.closePath();
      ctx.fill();
      const ax = width * 0.49 - (cameraX * 0.05) % 180;
      ctx.fillStyle = '#252a30';
      ctx.fillRect(ax - 76, groundY - 150, 152, 34);
      ctx.fillRect(ax - 54, groundY - 166, 26, 18);
      ctx.fillRect(ax + 24, groundY - 162, 22, 14);
      ctx.beginPath();
      ctx.arc(ax, groundY - 150, 20, Math.PI, 0);
      ctx.fill();
      // Shattered abbey window openings
      ctx.fillStyle = '#7a828a';
      for (let w = -60; w <= 56; w += 18) {
        ctx.fillRect(ax + w, groundY - 142, 5, 10);
      }
    } else if (theme === 'rhine') {
      // Distant Rhine river sheen & iconic steel truss bridge (Remagen)
      ctx.fillStyle = '#475963';
      ctx.fillRect(0, groundY - 20, width, 20);
      const bOff = -(cameraX * 0.16) % 260;
      ctx.strokeStyle = '#2b3033';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, groundY - 46);
      ctx.lineTo(width, groundY - 46);
      ctx.stroke();
      for (let bx = bOff - 260; bx < width + 260; bx += 260) {
        // Stone bridge pier & steel arch truss
        ctx.fillStyle = '#2f3233';
        ctx.fillRect(bx, groundY - 52, 22, 52);
        ctx.beginPath();
        ctx.moveTo(bx + 22, groundY - 46);
        ctx.quadraticCurveTo(bx + 130, groundY - 120, bx + 260, groundY - 46);
        ctx.stroke();
      }
    } else {
      // Far rolling hills
      ctx.fillStyle = theme === 'snow' ? '#586775' : theme === 'berlin' ? '#2c1e1d' : '#4c4943';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = 0; x <= width + 60; x += 40) {
        const ws = x + cameraX * 0.1;
        const h = 44 + Math.sin(ws * 0.0038) * 24 + Math.cos(ws * 0.011) * 11;
        ctx.lineTo(x, groundY - h);
      }
      ctx.lineTo(width, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // 6. Distant rising black smoke columns
    for (let i = 0; i < 4; i++) {
      const sx = ((i * 440 + 180 - cameraX * 0.16) % (width + 440));
      const drawX = sx < -120 ? sx + width + 440 : sx;
      const smokeGrad = ctx.createLinearGradient(drawX, groundY, drawX + 45, groundY - 210);
      smokeGrad.addColorStop(0, 'rgba(30, 28, 26, 0.58)');
      smokeGrad.addColorStop(0.6, 'rgba(42, 39, 36, 0.28)');
      smokeGrad.addColorStop(1, 'rgba(42, 38, 35, 0)');
      ctx.fillStyle = smokeGrad;
      ctx.beginPath();
      ctx.moveTo(drawX - 16, groundY - 14);
      ctx.quadraticCurveTo(drawX + Math.sin(time * 0.9 + i) * 16, groundY - 115, drawX + 42, groundY - 210);
      ctx.lineTo(drawX + 78, groundY - 210);
      ctx.quadraticCurveTo(drawX + 30, groundY - 105, drawX + 20, groundY - 14);
      ctx.closePath();
      ctx.fill();
    }

    // 7. Theme-specific midground landmarks
    const span = 520;
    const offsetMid = -(cameraX * 0.28) % span;
    for (let x = offsetMid - span; x < width + span; x += span) {
      if (theme === 'beach') {
        // Coastal dunes & beached landing craft silhouette
        ctx.fillStyle = '#4e483c';
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.quadraticCurveTo(x + 140, groundY - 38, x + 280, groundY);
        ctx.closePath();
        ctx.fill();
        // Landing craft hulk
        ctx.fillStyle = '#252a2e';
        ctx.beginPath();
        ctx.moveTo(x + 310, groundY);
        ctx.lineTo(x + 320, groundY - 24);
        ctx.lineTo(x + 395, groundY - 20);
        ctx.lineTo(x + 408, groundY);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'snow') {
        // Ardennes snow-dusted pine forest
        for (let p = 0; p < 6; p++) {
          const px = x + 30 + p * 82;
          const ph = 65 + ((p * 29) % 45);
          ctx.fillStyle = '#242e33';
          ctx.beginPath();
          ctx.moveTo(px - 22, groundY);
          ctx.lineTo(px, groundY - ph);
          ctx.lineTo(px + 22, groundY);
          ctx.closePath();
          ctx.fill();
          // Snow cap on tree tip
          ctx.fillStyle = 'rgba(218, 228, 238, 0.72)';
          ctx.beginPath();
          ctx.moveTo(px - 9, groundY - ph * 0.62);
          ctx.lineTo(px, groundY - ph);
          ctx.lineTo(px + 9, groundY - ph * 0.62);
          ctx.closePath();
          ctx.fill();
        }
      } else if (theme === 'desert') {
        // Rolling golden Sahara dunes & desert palm silhouettes
        ctx.fillStyle = '#8b6f45';
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.quadraticCurveTo(x + 150, groundY - 56, x + 320, groundY);
        ctx.quadraticCurveTo(x + 420, groundY - 34, x + 520, groundY);
        ctx.closePath();
        ctx.fill();
        // Desert palm tree silhouette
        const px = x + 360;
        ctx.strokeStyle = '#3a2d1c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, groundY);
        ctx.quadraticCurveTo(px - 8, groundY - 36, px + 6, groundY - 64);
        ctx.stroke();
        ctx.lineWidth = 2.4;
        for (let a = -2.4; a <= 0.6; a += 0.6) {
          ctx.beginPath();
          ctx.moveTo(px + 6, groundY - 64);
          ctx.quadraticCurveTo(px + 6 + Math.cos(a) * 16, groundY - 72 + Math.sin(a) * 8, px + 6 + Math.cos(a) * 26, groundY - 58 + Math.sin(a) * 10);
          ctx.stroke();
        }
      } else if (theme === 'stalingrad') {
        // Shattered Soviet tractor factory & ruined concrete apartment blocks
        ctx.fillStyle = '#26292c';
        ctx.fillRect(x + 20, groundY - 108, 125, 108);
        ctx.fillRect(x + 170, groundY - 72, 145, 72);
        // Tall industrial smokestacks
        ctx.fillRect(x + 220, groundY - 138, 14, 68);
        ctx.fillRect(x + 265, groundY - 122, 12, 52);
        // Dark hollow shattered windows
        ctx.fillStyle = '#111315';
        for (let wy = 24; wy <= 84; wy += 24) {
          for (let wx = 34; wx <= 118; wx += 24) {
            ctx.fillRect(x + wx, groundY - wy - 14, 12, 14);
          }
        }
        // Snow-dusted rubble mounds
        ctx.fillStyle = '#7c868e';
        ctx.beginPath();
        ctx.moveTo(x + 340, groundY);
        ctx.quadraticCurveTo(x + 410, groundY - 28, x + 480, groundY);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'berlin') {
        // Monumental ruined Reichstag dome & colonnade skyline
        ctx.fillStyle = '#1e1616';
        ctx.fillRect(x + 30, groundY - 76, 170, 76);
        // Shattered dome frame
        ctx.beginPath();
        ctx.arc(x + 115, groundY - 76, 42, Math.PI, 0);
        ctx.fill();
        // Glowing fiery windows
        ctx.fillStyle = 'rgba(235, 110, 40, 0.65)';
        for (let wx = 45; wx <= 175; wx += 26) {
          ctx.fillRect(x + wx, groundY - 56, 10, 18);
        }
        // Broken factory chimneys
        ctx.fillStyle = '#221918';
        ctx.fillRect(x + 280, groundY - 110, 14, 110);
        ctx.fillRect(x + 320, groundY - 88, 12, 88);
        ctx.fillRect(x + 390, groundY - 65, 90, 65);
      } else if (theme === 'volcano') {
        // Jagged black basalt crags, smoking volcanic fumarole & molten lava veins
        ctx.fillStyle = '#231312';
        ctx.beginPath();
        ctx.moveTo(x + 10, groundY);
        ctx.lineTo(x + 55, groundY - 72);
        ctx.lineTo(x + 92, groundY - 48);
        ctx.lineTo(x + 145, groundY - 96);
        ctx.lineTo(x + 210, groundY - 36);
        ctx.lineTo(x + 260, groundY);
        ctx.closePath();
        ctx.fill();
        // Glowing lava fissure vein along ridge
        ctx.strokeStyle = `rgba(249, 115, 22, ${(0.55 + Math.sin(time * 3.8 + x) * 0.22).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x + 142, groundY - 82);
        ctx.lineTo(x + 132, groundY - 50);
        ctx.lineTo(x + 150, groundY - 24);
        ctx.lineTo(x + 144, groundY - 4);
        ctx.stroke();
        // Secondary volcanic rock outcrop
        ctx.fillStyle = '#1c1010';
        ctx.beginPath();
        ctx.moveTo(x + 330, groundY);
        ctx.lineTo(x + 375, groundY - 44);
        ctx.lineTo(x + 435, groundY - 28);
        ctx.lineTo(x + 475, groundY);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'blitz') {
        // London Blitz: Big Ben clock tower, St. Paul's dome, firelit rowhouses & barrage balloons
        ctx.fillStyle = '#101520';
        ctx.fillRect(x + 20, groundY - 58, 120, 58);
        ctx.fillRect(x + 340, groundY - 68, 145, 68);
        // St. Paul's Cathedral silhouette
        ctx.fillRect(x + 165, groundY - 72, 96, 72);
        ctx.beginPath();
        ctx.arc(x + 213, groundY - 72, 34, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(x + 211, groundY - 122, 4, 18);
        // Big Ben Elizabeth Tower
        ctx.fillRect(x + 292, groundY - 134, 24, 134);
        ctx.beginPath();
        ctx.moveTo(x + 290, groundY - 134);
        ctx.lineTo(x + 304, groundY - 166);
        ctx.lineTo(x + 318, groundY - 134);
        ctx.closePath();
        ctx.fill();
        // Faintly illuminated clock dial
        ctx.fillStyle = 'rgba(253, 224, 140, 0.72)';
        ctx.beginPath();
        ctx.arc(x + 304, groundY - 118, 6.5, 0, Math.PI * 2);
        ctx.fill();
        // Warm firelit window glints
        ctx.fillStyle = 'rgba(249, 115, 22, 0.5)';
        for (let wx = 34; wx <= 122; wx += 22) {
          ctx.fillRect(x + wx, groundY - 42, 7, 11);
        }
        // Tethered RAF barrage balloon swaying overhead
        const bby = groundY - 188 + Math.sin(time * 1.1 + x * 0.01) * 6;
        const bbx = x + 120;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bbx, groundY - 50);
        ctx.lineTo(bbx, bby + 12);
        ctx.stroke();
        ctx.fillStyle = '#273245';
        ctx.beginPath();
        ctx.ellipse(bbx, bby, 24, 12, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bbx - 20, bby);
        ctx.lineTo(bbx - 32, bby - 10);
        ctx.lineTo(bbx - 28, bby + 10);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'dunkirk') {
        // Dunkirk breakwater wooden mole pier, sand dunes & stranded hull
        ctx.fillStyle = '#6e5c46';
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.quadraticCurveTo(x + 130, groundY - 34, x + 260, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2d2620';
        ctx.fillRect(x + 280, groundY - 26, 150, 5);
        for (let p = 0; p <= 140; p += 20) {
          ctx.fillRect(x + 284 + p, groundY - 30, 5, 30);
        }
        ctx.save();
        ctx.translate(x + 120, groundY - 10);
        ctx.rotate(-0.14);
        ctx.fillStyle = '#23282e';
        ctx.beginPath();
        ctx.moveTo(-36, 12);
        ctx.lineTo(-28, -10);
        ctx.lineTo(36, -8);
        ctx.lineTo(44, 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-4, -24, 16, 14);
        ctx.restore();
      } else if (theme === 'kursk') {
        // Kursk steppe: destroyed tank hull silhouettes, anti-tank dragon's teeth & shell-torn barn
        ctx.fillStyle = '#3a2d1e';
        ctx.beginPath();
        ctx.moveTo(x + 48, groundY);
        ctx.lineTo(x + 56, groundY - 16);
        ctx.lineTo(x + 122, groundY - 16);
        ctx.lineTo(x + 130, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(x + 74, groundY - 28, 30, 12);
        ctx.strokeStyle = '#3a2d1e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 104, groundY - 23);
        ctx.lineTo(x + 140, groundY - 32);
        ctx.stroke();
        ctx.fillStyle = '#4f402e';
        for (let d = 0; d < 5; d++) {
          const dx = x + 210 + d * 24;
          ctx.beginPath();
          ctx.moveTo(dx, groundY);
          ctx.lineTo(dx + 9, groundY - 18);
          ctx.lineTo(dx + 18, groundY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#2e2217';
        ctx.fillRect(x + 370, groundY - 52, 84, 52);
        ctx.beginPath();
        ctx.moveTo(x + 362, groundY - 52);
        ctx.lineTo(x + 412, groundY - 82);
        ctx.lineTo(x + 462, groundY - 52);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'warsaw') {
        // Warsaw Uprising: baroque tenement ruins, cobblestone barricade & Polish red-white flag
        ctx.fillStyle = '#291c18';
        ctx.fillRect(x + 24, groundY - 96, 130, 96);
        ctx.beginPath();
        ctx.moveTo(x + 24, groundY - 96);
        ctx.lineTo(x + 52, groundY - 120);
        ctx.lineTo(x + 92, groundY - 108);
        ctx.lineTo(x + 126, groundY - 124);
        ctx.lineTo(x + 154, groundY - 96);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(234, 120, 48, 0.58)';
        for (let wx = 40; wx <= 128; wx += 28) {
          ctx.fillRect(x + wx, groundY - 76, 11, 18);
          ctx.fillRect(x + wx, groundY - 44, 11, 18);
        }
        ctx.fillStyle = '#3b2820';
        ctx.beginPath();
        ctx.moveTo(x + 220, groundY);
        ctx.lineTo(x + 255, groundY - 34);
        ctx.lineTo(x + 330, groundY - 30);
        ctx.lineTo(x + 368, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#6b5344';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 292, groundY - 30);
        ctx.lineTo(x + 292, groundY - 74);
        ctx.stroke();
        const fw = Math.sin(time * 5 + x * 0.02) * 2.5;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 292, groundY - 74, 24, 7 + fw * 0.2);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x + 292, groundY - 67, 24, 7 + fw * 0.2);
      } else if (theme === 'plague') {
        // Plague marsh: gnarled dead trees, ruined quarantine tent & toxic fog bank
        ctx.strokeStyle = '#1d291a';
        ctx.lineWidth = 5;
        for (let t = 0; t < 2; t++) {
          const tx = x + 65 + t * 235;
          ctx.beginPath();
          ctx.moveTo(tx, groundY);
          ctx.quadraticCurveTo(tx - 10, groundY - 46, tx + 8, groundY - 94);
          ctx.moveTo(tx - 2, groundY - 52);
          ctx.lineTo(tx - 34, groundY - 78);
          ctx.moveTo(tx + 3, groundY - 68);
          ctx.lineTo(tx + 36, groundY - 88);
          ctx.stroke();
        }
        ctx.fillStyle = '#253322';
        ctx.beginPath();
        ctx.moveTo(x + 150, groundY);
        ctx.lineTo(x + 165, groundY - 40);
        ctx.lineTo(x + 215, groundY - 56);
        ctx.lineTo(x + 265, groundY - 38);
        ctx.lineTo(x + 278, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(132, 204, 22, 0.14)';
        ctx.beginPath();
        ctx.ellipse(x + 390, groundY - 12, 110, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'airraid') {
        // Air-raid sector: wartime lattice radar tower (sweeping dish), AA gun & bombed hangar ribs
        const rx = x + 90;
        ctx.strokeStyle = '#1f2b3d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(rx - 22, groundY);
        ctx.lineTo(rx - 6, groundY - 118);
        ctx.lineTo(rx + 6, groundY - 118);
        ctx.lineTo(rx + 22, groundY);
        ctx.moveTo(rx - 16, groundY - 36);
        ctx.lineTo(rx + 16, groundY - 36);
        ctx.moveTo(rx - 11, groundY - 76);
        ctx.lineTo(rx + 11, groundY - 76);
        ctx.stroke();
        const dishW = 14 + Math.abs(Math.cos(time * 1.4)) * 16;
        ctx.fillStyle = '#334155';
        ctx.fillRect(rx - dishW / 2, groundY - 128, dishW, 9);
        ctx.strokeStyle = '#222d3d';
        ctx.lineWidth = 4;
        for (let h = 0; h < 4; h++) {
          ctx.beginPath();
          ctx.arc(x + 290 + h * 36, groundY, 54, Math.PI, Math.PI * 1.85);
          ctx.stroke();
        }
        ctx.fillStyle = '#1b2433';
        ctx.fillRect(x + 185, groundY - 18, 42, 18);
        ctx.strokeStyle = '#1b2433';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(x + 206, groundY - 16);
        ctx.lineTo(x + 228, groundY - 48);
        ctx.stroke();
      } else if (theme === 'abbey') {
        // Monte Cassino midground: shattered stone monastery arches & terraced cliffs
        ctx.fillStyle = '#343a40';
        ctx.fillRect(x + 30, groundY - 76, 150, 76);
        ctx.fillStyle = '#7a828a';
        for (let a = 0; a < 4; a++) {
          ctx.beginPath();
          ctx.arc(x + 54 + a * 34, groundY - 32, 10, Math.PI, 0);
          ctx.lineTo(x + 64 + a * 34, groundY - 12);
          ctx.lineTo(x + 44 + a * 34, groundY - 12);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#2c3138';
        ctx.fillRect(x + 230, groundY - 114, 34, 114);
        ctx.beginPath();
        ctx.moveTo(x + 320, groundY);
        ctx.lineTo(x + 365, groundY - 46);
        ctx.lineTo(x + 430, groundY - 36);
        ctx.lineTo(x + 485, groundY);
        ctx.closePath();
        ctx.fill();
      } else {
        // Caen ruins & Rhine industrial/town ruins
        ctx.fillStyle = '#363430';
        ctx.beginPath();
        ctx.moveTo(x + 15, groundY);
        ctx.lineTo(x + 15, groundY - 74);
        ctx.lineTo(x + 36, groundY - 82);
        ctx.lineTo(x + 42, groundY - 122);
        ctx.lineTo(x + 56, groundY - 94);
        ctx.lineTo(x + 62, groundY - 62);
        ctx.lineTo(x + 92, groundY - 68);
        ctx.lineTo(x + 98, groundY - 92);
        ctx.lineTo(x + 124, groundY - 86);
        ctx.lineTo(x + 132, groundY - 40);
        ctx.lineTo(x + 154, groundY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#6c5a4a';
        ctx.fillRect(x + 43, groundY - 68, 7, 16);
        ctx.fillRect(x + 105, groundY - 64, 8, 12);

        const wx = x + 205;
        ctx.fillStyle = '#2d2b28';
        ctx.beginPath();
        ctx.moveTo(wx, groundY);
        ctx.lineTo(wx + 6, groundY - 15);
        ctx.lineTo(wx + 48, groundY - 15);
        ctx.lineTo(wx + 54, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(wx + 16, groundY - 25, 22, 10);

        const tx = x + 315;
        ctx.strokeStyle = '#2f2c28';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(tx, groundY);
        ctx.lineTo(tx - 4, groundY - 72);
        ctx.moveTo(tx - 2, groundY - 42);
        ctx.lineTo(tx - 26, groundY - 66);
        ctx.moveTo(tx - 3, groundY - 56);
        ctx.lineTo(tx + 22, groundY - 80);
        ctx.stroke();

        const px1 = x + 410;
        const px2 = x + span + 410;
        ctx.strokeStyle = '#262421';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px1, groundY);
        ctx.lineTo(px1 + 5, groundY - 88);
        ctx.moveTo(px1 - 7, groundY - 80);
        ctx.lineTo(px1 + 17, groundY - 80);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(30, 28, 26, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px1 + 5, groundY - 80);
        ctx.quadraticCurveTo((px1 + px2) * 0.5, groundY - 54, px2 + 5, groundY - 80);
        ctx.stroke();
      }
    }

    // 8. Drifting low battle smoke
    ctx.fillStyle = 'rgba(32, 30, 28, 0.22)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 290 + time * 14 - cameraX * 0.4) % (width + 320)) - 160;
      const cy = groundY - 72 - (i % 3) * 32;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 100, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Near-ground fast parallax silhouettes (0.58x camera speed for 3D depth)
    const nearSpan = 460;
    const nearOff = -(cameraX * 0.58) % nearSpan;
    ctx.save();
    ctx.fillStyle = theme === 'snow' ? 'rgba(34, 42, 48, 0.55)' : 'rgba(22, 20, 18, 0.58)';
    ctx.strokeStyle = 'rgba(26, 24, 21, 0.65)';
    for (let x = nearOff - nearSpan; x < width + nearSpan; x += nearSpan) {
      // Distant ruined halftrack / truck silhouette
      ctx.beginPath();
      ctx.moveTo(x + 40, groundY);
      ctx.lineTo(x + 44, groundY - 14);
      ctx.lineTo(x + 76, groundY - 14);
      ctx.lineTo(x + 82, groundY - 22);
      ctx.lineTo(x + 104, groundY - 22);
      ctx.lineTo(x + 112, groundY - 10);
      ctx.lineTo(x + 124, groundY - 10);
      ctx.lineTo(x + 126, groundY);
      ctx.closePath();
      ctx.fill();

      // Shattered low concrete wall + jagged rebar
      ctx.beginPath();
      ctx.moveTo(x + 250, groundY);
      ctx.lineTo(x + 254, groundY - 26);
      ctx.lineTo(x + 278, groundY - 18);
      ctx.lineTo(x + 305, groundY - 30);
      ctx.lineTo(x + 326, groundY - 14);
      ctx.lineTo(x + 334, groundY);
      ctx.closePath();
      ctx.fill();

      // Fence posts along near ridge
      ctx.lineWidth = 2;
      for (let p = 0; p < 3; p++) {
        const fx = x + 370 + p * 26;
        ctx.beginPath();
        ctx.moveTo(fx, groundY);
        ctx.lineTo(fx + (p % 2 === 0 ? 2 : -3), groundY - 18);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 10. Dynamic artillery / explosion sky illumination flash
    if (skyFlash > 0.02) {
      ctx.fillStyle = `rgba(255, 224, 150, ${(Math.min(1, skyFlash) * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, width, groundY);
    }
  }

  drawGround(ctx, groundY, height, theme = 'ruins') {
    const worldW = window.WWIIStick.CONFIG.WORLD_WIDTH;
    const dirtGrad = ctx.createLinearGradient(0, groundY, 0, height);
    if (theme === 'beach') {
      // Normandy wet coastal sand
      dirtGrad.addColorStop(0, '#8b7d60');
      dirtGrad.addColorStop(0.2, '#73654b');
      dirtGrad.addColorStop(0.55, '#574c37');
      dirtGrad.addColorStop(1, '#332c20');
    } else if (theme === 'snow') {
      // Ardennes snow-covered frozen ground
      dirtGrad.addColorStop(0, '#9aa8b4');
      dirtGrad.addColorStop(0.22, '#7d8a96');
      dirtGrad.addColorStop(0.55, '#58626b');
      dirtGrad.addColorStop(1, '#343b42');
    } else if (theme === 'rhine') {
      // Rhine dark riverbank gravel & mud
      dirtGrad.addColorStop(0, '#4a4a44');
      dirtGrad.addColorStop(0.2, '#383833');
      dirtGrad.addColorStop(0.55, '#272723');
      dirtGrad.addColorStop(1, '#161614');
    } else if (theme === 'berlin') {
      // Berlin charred ash & dark urban rubble
      dirtGrad.addColorStop(0, '#3a3432');
      dirtGrad.addColorStop(0.2, '#2a2524');
      dirtGrad.addColorStop(0.55, '#1d1918');
      dirtGrad.addColorStop(1, '#100d0d');
    } else if (theme === 'desert') {
      // El Alamein sun-baked Sahara sand
      dirtGrad.addColorStop(0, '#b89459');
      dirtGrad.addColorStop(0.22, '#997743');
      dirtGrad.addColorStop(0.58, '#73572e');
      dirtGrad.addColorStop(1, '#47351b');
    } else if (theme === 'stalingrad') {
      // Stalingrad frozen rubble & soot-stained snow
      dirtGrad.addColorStop(0, '#6e7378');
      dirtGrad.addColorStop(0.22, '#505459');
      dirtGrad.addColorStop(0.55, '#35383c');
      dirtGrad.addColorStop(1, '#1d1f22');
    } else if (theme === 'warsaw') {
      dirtGrad.addColorStop(0, '#4d3b31');
      dirtGrad.addColorStop(0.22, '#382a23');
      dirtGrad.addColorStop(0.55, '#261c17');
      dirtGrad.addColorStop(1, '#140e0c');
    } else if (theme === 'airraid') {
      dirtGrad.addColorStop(0, '#51585e');
      dirtGrad.addColorStop(0.22, '#3c4247');
      dirtGrad.addColorStop(0.55, '#292d30');
      dirtGrad.addColorStop(1, '#15181a');
    } else if (theme === 'plague') {
      dirtGrad.addColorStop(0, '#465239');
      dirtGrad.addColorStop(0.22, '#333d29');
      dirtGrad.addColorStop(0.55, '#22291b');
      dirtGrad.addColorStop(1, '#12160e');
    } else if (theme === 'volcano') {
      dirtGrad.addColorStop(0, '#2e2624');
      dirtGrad.addColorStop(0.22, '#211a18');
      dirtGrad.addColorStop(0.55, '#171110');
      dirtGrad.addColorStop(1, '#0d0908');
    } else if (theme === 'blitz') {
      dirtGrad.addColorStop(0, '#363a40');
      dirtGrad.addColorStop(0.22, '#26292e');
      dirtGrad.addColorStop(0.55, '#1a1c20');
      dirtGrad.addColorStop(1, '#0e0f12');
    } else if (theme === 'kursk') {
      dirtGrad.addColorStop(0, '#8c724b');
      dirtGrad.addColorStop(0.22, '#6e5736');
      dirtGrad.addColorStop(0.55, '#4d3b23');
      dirtGrad.addColorStop(1, '#2b2012');
    } else if (theme === 'abbey') {
      dirtGrad.addColorStop(0, '#6e7275');
      dirtGrad.addColorStop(0.22, '#515559');
      dirtGrad.addColorStop(0.55, '#383b3e');
      dirtGrad.addColorStop(1, '#1f2124');
    } else if (theme === 'dunkirk') {
      dirtGrad.addColorStop(0, '#96876a');
      dirtGrad.addColorStop(0.22, '#786a50');
      dirtGrad.addColorStop(0.55, '#594d38');
      dirtGrad.addColorStop(1, '#332b1e');
    } else {
      // Caen muddy battlefield
      dirtGrad.addColorStop(0, '#4c4335');
      dirtGrad.addColorStop(0.15, '#393126');
      dirtGrad.addColorStop(0.5, '#29221a');
      dirtGrad.addColorStop(1, '#15110d');
    }
    ctx.fillStyle = dirtGrad;
    ctx.fillRect(0, groundY, worldW, height - groundY);

    // Top horizon rim
    ctx.fillStyle =
      theme === 'snow'
        ? '#b8c6d4'
        : theme === 'beach'
        ? '#a49573'
        : theme === 'berlin'
        ? '#4d413d'
        : '#5a503d';
    ctx.fillRect(0, groundY - 3, worldW, 5);

    // Grass tufts & stones
    for (let x = 100; x < worldW - 80; x += 58) {
      const h = 4 + ((x * 13) % 7);
      ctx.strokeStyle = '#4a4e36';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x - 3, groundY - h);
      ctx.moveTo(x + 3, groundY);
      ctx.lineTo(x + 5, groundY - h + 1);
      ctx.stroke();
    }

    // Trench duckboards, muddy puddles, Czech hedgehogs, shell craters & barbed wire
    for (let x = 250; x < worldW - 220; x += 260) {
      // Muddy rainwater puddle reflecting sky
      ctx.fillStyle = 'rgba(110, 106, 98, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x - 65, groundY + 9, 26, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Scorched shell crater with rim highlight
      ctx.fillStyle = '#201a14';
      ctx.beginPath();
      ctx.ellipse(x, groundY + 16, 40, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a4e3d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, groundY + 13, 41, 7.5, 0, 0, Math.PI);
      ctx.stroke();

      // Wooden trench duckboards
      ctx.fillStyle = '#473a2b';
      ctx.fillRect(x + 52, groundY + 3, 44, 5);
      ctx.fillStyle = '#2d241b';
      for (let p = 0; p < 40; p += 9) {
        ctx.fillRect(x + 54 + p, groundY + 3, 2, 5);
      }

      // Czech hedgehog anti-tank steel obstacle
      const hx = x + 110;
      ctx.strokeStyle = '#2a2c2b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 11, groundY + 2);
      ctx.lineTo(hx + 11, groundY - 19);
      ctx.moveTo(hx + 11, groundY + 2);
      ctx.lineTo(hx - 11, groundY - 19);
      ctx.moveTo(hx, groundY + 3);
      ctx.lineTo(hx, groundY - 21);
      ctx.stroke();

      // Wooden barbed wire X-posts
      const wx = x + 155;
      ctx.strokeStyle = '#29221b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(wx - 18, groundY);
      ctx.lineTo(wx - 7, groundY - 18);
      ctx.moveTo(wx + 18, groundY);
      ctx.lineTo(wx + 7, groundY - 18);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(42, 44, 42, 0.85)';
      ctx.lineWidth = 1.2;
      for (let i = -15; i <= 15; i += 6) {
        ctx.beginPath();
        ctx.arc(wx + i, groundY - 11, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawMudZone(ctx, groundY, level) {
    if (!level || !level.mudZone) return;
    const { minX, maxX } = level.mudZone;
    const w = maxX - minX;
    ctx.save();
    // Recessed wet mud bed with soft gradient edges
    const mudGrad = ctx.createLinearGradient(minX, groundY + 4, minX, groundY + 82);
    mudGrad.addColorStop(0, 'rgba(38, 29, 19, 0.56)');
    mudGrad.addColorStop(0.5, 'rgba(26, 20, 13, 0.68)');
    mudGrad.addColorStop(1, 'rgba(20, 15, 10, 0.45)');
    ctx.fillStyle = mudGrad;
    ctx.beginPath();
    ctx.roundRect(minX, groundY + 4, w, 78, 12);
    ctx.fill();
    // Wheel-track ruts & glossy rainwater sheen puddles
    ctx.strokeStyle = 'rgba(16, 12, 8, 0.48)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(minX + 14, groundY + 26);
    ctx.lineTo(maxX - 14, groundY + 28);
    ctx.moveTo(minX + 14, groundY + 56);
    ctx.lineTo(maxX - 14, groundY + 54);
    ctx.stroke();
    ctx.fillStyle = 'rgba(130, 140, 148, 0.2)';
    for (let px = minX + 38; px < maxX - 30; px += 76) {
      ctx.beginPath();
      ctx.ellipse(px, groundY + 34 + ((px * 7) % 24), 22, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(128, 112, 90, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(minX + 2, groundY + 5, w - 4, 76);
    ctx.restore();
  }

  drawSpecialTerrains(ctx, groundY, level, time, cameraX, width) {
    if (!level) return;

    // 1. Tactical Shell Crater Fields (25% light-arms cover + slight slow)
    if (Array.isArray(level.craterFields)) {
      for (const cx of level.craterFields) {
        if (cx < cameraX - 100 || cx > cameraX + width + 100) continue;
        ctx.save();
        // Outer upturned dirt mound ring
        ctx.fillStyle = 'rgba(66, 54, 40, 0.55)';
        ctx.beginPath();
        ctx.ellipse(cx, groundY + 41, 64, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        // Inner scorched crater depression with radial depth gradient
        const cGrad = ctx.createRadialGradient(cx, groundY + 41, 6, cx, groundY + 41, 56);
        cGrad.addColorStop(0, '#0c0907');
        cGrad.addColorStop(0.65, '#1b1510');
        cGrad.addColorStop(1, '#33291f');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.ellipse(cx, groundY + 40, 56, 21, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sunlit bottom rim highlight & dark upper lip shadow
        ctx.strokeStyle = '#7d6b52';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(cx, groundY + 38, 57, 19.5, 0, 0.15, Math.PI - 0.15);
        ctx.stroke();
        // Scattered blasted rubble chunks around rim
        ctx.fillStyle = '#4f4334';
        for (let r = -2; r <= 2; r++) {
          const rx = cx + r * 22 + ((cx + r * 17) % 9);
          const ry = groundY + 24 + (Math.abs(r) % 2) * 32;
          ctx.fillRect(rx, ry, 5, 3.2);
        }
        // Subtle rising battle smoke wisp
        const wispY = groundY + 24 - ((time * 14 + cx) % 22);
        const wispA = Math.max(0, 1 - ((time * 14 + cx) % 22) / 22) * 0.16;
        ctx.fillStyle = `rgba(180, 172, 160, ${wispA.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(cx + Math.sin(time * 1.8 + cx) * 6, wispY, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Hazard Zones (Toxic Plague Pools or Glowing Volcanic Lava Fissures)
    if (Array.isArray(level.hazardZones)) {
      for (const hz of level.hazardZones) {
        if (hz.x < cameraX - 130 || hz.x > cameraX + width + 130) continue;
        const isLava = hz.kind === 'lava';
        const hw = hz.halfWidth || 70;
        const pulse = 0.78 + Math.sin(time * 4.2 + hz.x) * 0.2;
        ctx.save();
        // Outer scorched / corroded ground crust
        ctx.fillStyle = isLava ? 'rgba(28, 12, 8, 0.72)' : 'rgba(20, 32, 12, 0.65)';
        ctx.beginPath();
        ctx.ellipse(hz.x, groundY + 42, hw + 9, 25, 0, 0, Math.PI * 2);
        ctx.fill();

        // Radial inner core glow
        const hGrad = ctx.createRadialGradient(hz.x, groundY + 42, 8, hz.x, groundY + 42, hw);
        if (isLava) {
          hGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.78 * pulse).toFixed(2)})`);
          hGrad.addColorStop(0.45, `rgba(249, 115, 22, ${(0.68 * pulse).toFixed(2)})`);
          hGrad.addColorStop(1, 'rgba(154, 52, 18, 0.22)');
        } else {
          hGrad.addColorStop(0, `rgba(190, 242, 100, ${(0.62 * pulse).toFixed(2)})`);
          hGrad.addColorStop(0.55, `rgba(101, 163, 13, ${(0.48 * pulse).toFixed(2)})`);
          hGrad.addColorStop(1, 'rgba(54, 83, 20, 0.16)');
        }
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.ellipse(hz.x, groundY + 42, hw, 21, 0, 0, Math.PI * 2);
        ctx.fill();

        if (isLava) {
          // Glowing magma crack veins across crust
          ctx.strokeStyle = `rgba(254, 215, 170, ${(0.75 * pulse).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(hz.x - hw * 0.6, groundY + 40);
          ctx.lineTo(hz.x - hw * 0.15, groundY + 46);
          ctx.lineTo(hz.x + hw * 0.25, groundY + 37);
          ctx.lineTo(hz.x + hw * 0.62, groundY + 44);
          ctx.stroke();
          // Rising volcanic embers
          ctx.fillStyle = '#fde047';
          for (let e = 0; e < 5; e++) {
            const prog = (time * 0.9 + e * 0.23 + hz.x * 0.01) % 1;
            const ex = hz.x + Math.sin(e * 3.1 + hz.x) * (hw * 0.65) + Math.sin(time * 4 + e) * 4;
            const ey = groundY + 42 - prog * 34;
            ctx.globalAlpha = 1 - prog;
            ctx.beginPath();
            ctx.arc(ex, ey, 1.8 * (1 - prog * 0.4), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else {
          // Bubbling toxic plague spores & drifting miasma rings
          for (let b = 0; b < 5; b++) {
            const prog = (time * 0.65 + b * 0.21 + hz.x * 0.01) % 1;
            const bx = hz.x + Math.cos(b * 2.4 + hz.x) * (hw * 0.62);
            const by = groundY + 44 - prog * 26;
            ctx.strokeStyle = `rgba(217, 249, 157, ${((1 - prog) * 0.78).toFixed(2)})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(bx, by, 2 + prog * 4.2, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Crisp tactical warning rim
        ctx.strokeStyle = isLava ? 'rgba(251, 146, 60, 0.7)' : 'rgba(163, 230, 53, 0.65)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(hz.x, groundY + 42, hw, 21, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Anti-Tank Steel Hedgehogs (Coastal / Bridgehead / Kursk Tank Obstacles)
    if (Array.isArray(level.hedgehogs)) {
      for (const hx of level.hedgehogs) {
        if (hx < cameraX - 80 || hx > cameraX + width + 80) continue;
        ctx.save();
        // Linking concertina barbed wire between the hedgehog pair
        ctx.strokeStyle = 'rgba(55, 62, 68, 0.68)';
        ctx.lineWidth = 1.1;
        for (let c = -12; c <= 12; c += 6) {
          ctx.beginPath();
          ctx.arc(hx + c, groundY + 34, 5.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (const off of [-18, 18]) {
          const px = hx + off;
          const py = groundY + 38 + (off > 0 ? 12 : -4);
          // Ground drop shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.beginPath();
          ctx.ellipse(px, py + 7, 17, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Heavy riveted steel I-beams
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#1f2328';
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.moveTo(px - 14, py + 6);
          ctx.lineTo(px + 14, py - 20);
          ctx.moveTo(px + 14, py + 6);
          ctx.lineTo(px - 14, py - 20);
          ctx.moveTo(px, py + 8);
          ctx.lineTo(px, py - 22);
          ctx.stroke();
          // Metallic specular rim highlight
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px - 12, py + 4);
          ctx.lineTo(px + 13, py - 19);
          ctx.moveTo(px - 1, py + 6);
          ctx.lineTo(px - 1, py - 21);
          ctx.stroke();
          // Center steel gusset plate & bolt
          ctx.fillStyle = '#334155';
          ctx.fillRect(px - 3.5, py - 10, 7, 7);
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(px, py - 6.5, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  drawLowWalls(ctx, groundY, walls, cameraX, width) {
    if (!walls || walls.length === 0) return;
    for (const w of walls) {
      if (w.hp <= 0 || w.x < cameraX - 80 || w.x > cameraX + width + 80) continue;
      const ratio = w.hp / w.maxHp;
      ctx.save();
      ctx.translate(w.x, groundY + 56);
      if (w.isSandbag) {
        // Engineer-built stacked sandbag barricade
        const rows = ratio > 0.66 ? 3 : ratio > 0.33 ? 2 : 1;
        for (let r = 0; r < rows; r++) {
          for (let i = -1; i <= 1; i++) {
            ctx.fillStyle = r % 2 === 0 ? '#6e634b' : '#7d7055';
            ctx.strokeStyle = '#2d271c';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(i * 12 + (r % 2) * 3, 6 - r * 7, 9, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      } else {
        // Jagged ruined brick wall cover
        ctx.fillStyle = '#4e4842';
        ctx.strokeStyle = '#24201c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-24, 10);
        ctx.lineTo(-22, -16 * ratio - 6);
        ctx.lineTo(-8, -12 * ratio - 8);
        ctx.lineTo(4, -18 * ratio - 5);
        ctx.lineTo(20, -10 * ratio - 6);
        ctx.lineTo(24, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (ratio < 0.7) {
          ctx.strokeStyle = '#1c1816';
          ctx.beginPath();
          ctx.moveTo(-6, -12);
          ctx.lineTo(2, 4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  drawMines(ctx, groundY, mines, cameraX, width) {
    if (!mines || mines.length === 0) return;
    for (const m of mines) {
      if (m.x < cameraX - 50 || m.x > cameraX + width + 50) continue;
      const my = groundY + (m.zOffset || 28);
      ctx.save();
      ctx.translate(m.x, my);
      // Flat metallic WWII Teller anti-tank mine disc
      ctx.fillStyle = '#2b3029';
      ctx.strokeStyle = '#111410';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Subtle brass pressure fuse cap
      ctx.fillStyle = '#d4a64a';
      ctx.beginPath();
      ctx.ellipse(0, -1.2, 2.4, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawControlledRangeIndicator(ctx, groundY, state) {
    if (!state.controlledUnitId) return;
    const u = state.units.find((unit) => unit.id === state.controlledUnitId);
    if (!u) return;

    let effRange = u.range;
    if (u.type === 'sniper' && state.level && state.level.sniperRangeBonus) effRange *= state.level.sniperRangeBonus;
    if (state.blizzardActive && u.range > 100) effRange *= 0.8;
    if (state.sandstormActive && u.range > 100) effRange *= 0.75;

    const baseY = groundY + (u.zOffset || 28) + 4;
    const maxEndX = u.x + u.facing * effRange;

    ctx.save();
    // Subtle golden dashed effective range line on ground
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(u.x, baseY);
    ctx.lineTo(maxEndX, baseY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Range boundary tick
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(maxEndX, baseY - 12);
    ctx.lineTo(maxEndX, baseY + 8);
    ctx.stroke();

    // Mortar minimum dead-zone indicator in subtle red
    if (u.minRange > 0) {
      const minEndX = u.x + u.facing * u.minRange;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(u.x, baseY);
      ctx.lineTo(minEndX, baseY);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSupportEffects(ctx, groundY, state) {
    // 1. Tactical Smoke Screens
    if (state.smokeZones && state.smokeZones.length > 0) {
      for (const sz of state.smokeZones) {
        const alpha = Math.min(1, sz.ttl / 1.5) * 0.72;
        ctx.save();
        ctx.globalAlpha = alpha;
        for (let k = -3; k <= 3; k++) {
          const px = sz.x + k * (sz.radius * 0.28) + Math.sin(state.time * 2 + k) * 10;
          const py = groundY + 12 - Math.abs(k % 2) * 18 + Math.cos(state.time * 1.6 + k) * 6;
          const rad = sz.radius * 0.36;
          const g = ctx.createRadialGradient(px, py, 6, px, py, rad);
          g.addColorStop(0, 'rgba(215, 222, 226, 0.78)');
          g.addColorStop(0.6, 'rgba(175, 184, 190, 0.42)');
          g.addColorStop(1, 'rgba(155, 165, 172, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`💨 煙霧掩護 ${Math.ceil(sz.ttl)}s`, sz.x, groundY - 46);
        ctx.restore();
      }
    }

    // 2. Allied Dive Bombers sweeping across the sky
    if (state.airstrikes && state.airstrikes.length > 0) {
      for (const plane of state.airstrikes) {
        ctx.save();
        ctx.translate(plane.x, plane.y);
        // Dark WWII P-47 / B-25 dive bomber silhouette
        ctx.fillStyle = '#141915';
        ctx.beginPath();
        ctx.moveTo(-42, 0);
        ctx.lineTo(36, 2);
        ctx.lineTo(44, 6);
        ctx.lineTo(34, 10);
        ctx.lineTo(-34, 8);
        ctx.lineTo(-46, -10);
        ctx.lineTo(-36, -10);
        ctx.closePath();
        ctx.fill();
        // Swept wing & propeller blur
        ctx.fillStyle = '#253026';
        ctx.beginPath();
        ctx.moveTo(-6, 5);
        ctx.lineTo(14, 5);
        ctx.lineTo(4, 20);
        ctx.lineTo(-10, 18);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 225, 220, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(45, -4);
        ctx.lineTo(45, 16);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Parachuting Medical Supply Crates
    if (state.supplyDrops && state.supplyDrops.length > 0) {
      for (const drop of state.supplyDrops) {
        const dy = groundY + 26 + drop.yOffset;
        const sway = Math.sin(state.time * 4 + drop.x) * 0.08;
        ctx.save();
        ctx.translate(drop.x, dy);
        ctx.rotate(sway);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-9, -16);
        ctx.lineTo(-22, -52);
        ctx.moveTo(9, -16);
        ctx.lineTo(22, -52);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(0, -52, 24, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        // Wooden crate with white/red cross
        ctx.fillStyle = '#5c4b34';
        ctx.strokeStyle = '#261e14';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-11, -18, 22, 18);
        ctx.strokeRect(-11, -18, 22, 18);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-5, -14, 10, 10);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-1.4, -12.5, 2.8, 7);
        ctx.fillRect(-3.5, -10.4, 7, 2.8);
        ctx.restore();
      }
    }

    // 3.5 Enemy Air Superiority Dive Bombers & Ground Warning Zones
    if (state.enemyAirstrikes && state.enemyAirstrikes.length > 0) {
      for (const ea of state.enemyAirstrikes) {
        // Pulsing red warning zone on ground before bombs hit!
        if (!ea.dropped) {
          const pulse = 0.5 + Math.sin(state.time * 16) * 0.38;
          ctx.save();
          ctx.fillStyle = `rgba(220, 38, 38, ${(0.18 * pulse).toFixed(2)})`;
          ctx.strokeStyle = `rgba(248, 113, 113, ${pulse.toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.ellipse(ea.targetX, groundY + 26, 95, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#fca5a5';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠️ 敵機空襲警報！', ea.targetX, groundY - 10);
          ctx.restore();
        }
        // Enemy bomber flying right-to-left
        ctx.save();
        ctx.translate(ea.x, ea.y);
        ctx.scale(-1, 1);
        ctx.fillStyle = '#1f1818';
        ctx.beginPath();
        ctx.moveTo(-48, 0);
        ctx.lineTo(36, -6);
        ctx.lineTo(48, 0);
        ctx.lineTo(34, 6);
        ctx.lineTo(-48, 4);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-8, 4);
        ctx.lineTo(14, 4);
        ctx.lineTo(4, 18);
        ctx.lineTo(-12, 16);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 4. Golden Assault Flare drifting in the sky
    if (state.flareTimer > 0) {
      const fy = 90 + (10 - state.flareTimer) * 18;
      const fx = state.flareX;
      ctx.save();
      const glow = ctx.createRadialGradient(fx, fy, 4, fx, fy, 110);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      glow.addColorStop(0.35, 'rgba(250, 204, 21, 0.35)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🔥 總攻照明彈 ${Math.ceil(state.flareTimer)}s`, fx, fy - 18);
      ctx.restore();
    }
  }

  drawSkillTargetingOverlay(ctx, groundY, state) {
    if (!state.pendingSkill || state.mouseScreenX === null || state.mouseScreenX === undefined) return;
    const skill = window.WWIIStick.SUPPORT_SKILLS[state.pendingSkill];
    if (!skill) return;
    const wx = state.mouseScreenX + state.cameraX;
    const radiusX = skill.radius || 110;
    const pulse = 0.65 + Math.sin(state.time * 8) * 0.28;
    const isOffensive = state.pendingSkill === 'artillery' || state.pendingSkill === 'airstrike';
    const isHeal = state.pendingSkill === 'med_drop';
    const isFlare = state.pendingSkill === 'flare';
    const isSmoke = state.pendingSkill === 'smoke';

    const rgb = isOffensive
      ? '248, 113, 113'
      : isHeal
      ? '74, 222, 128'
      : isFlare
      ? '250, 204, 21'
      : isSmoke
      ? '203, 213, 225'
      : '147, 197, 253';

    ctx.save();
    const beamGrad = ctx.createLinearGradient(0, groundY - 220, 0, groundY + 40);
    beamGrad.addColorStop(0, `rgba(${rgb}, 0)`);
    beamGrad.addColorStop(1, `rgba(${rgb}, 0.22)`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(wx - radiusX, groundY - 220, radiusX * 2, 260);

    ctx.strokeStyle = `rgba(${rgb}, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.ellipse(wx, groundY + 26, radiusX, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(wx - 14, groundY + 26);
    ctx.lineTo(wx + 14, groundY + 26);
    ctx.moveTo(wx, groundY + 14);
    ctx.lineTo(wx, groundY + 38);
    ctx.stroke();

    ctx.fillStyle = `rgb(${rgb})`;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${skill.icon} 點擊指定「${skill.name}」落點`, wx, groundY - 22);
    ctx.restore();
  }

  drawFlags(ctx, groundY, flags, time, level = null) {
    for (let idx = 0; idx < flags.length; idx++) {
      const flag = flags[idx];
      const { x, progress, owner } = flag;

      // Realistic stacked sandbags
      for (let row = 0; row < 2; row++) {
        for (let i = -1; i <= 1; i++) {
          ctx.fillStyle = row === 0 ? '#6e634b' : '#7b6f54';
          ctx.strokeStyle = '#332d21';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(x + i * 15 + row * 4, groundY - row * 5 + 2, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Steel flagpole
      ctx.strokeStyle = '#9aa09a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, groundY - 4);
      ctx.lineTo(x, groundY - 110);
      ctx.stroke();

      const ratio = Math.min(1, Math.abs(progress) / 100);
      const flagY = groundY - 32 - ratio * 74;
      const wave = Math.sin(time * 6 + x) * 3;

      let color = '#767c76';
      let emblem = '•';
      if (owner === 'ally') {
        color = '#2b5ea8';
        emblem = '★';
      } else if (owner === 'enemy') {
        color = '#a82c2c';
        emblem = '✚';
      } else if (progress > 10) {
        color = '#4c79b8';
      } else if (progress < -10) {
        color = '#b84c4c';
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + 2, flagY);
      ctx.lineTo(x + 42, flagY + 4 + wave);
      ctx.lineTo(x + 40, flagY + 24 + wave);
      ctx.lineTo(x + 2, flagY + 22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f3f4f6';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(emblem, x + 21, flagY + 16 + wave * 0.5);

      // Capture progress bar
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(x - 28, groundY + 14, 56, 6);
      const norm = (progress + 100) / 200;
      ctx.fillStyle = owner === 'ally' ? '#4a90e2' : owner === 'enemy' ? '#d9534f' : '#d4a64a';
      ctx.fillRect(x - 27, groundY + 15, 54 * norm, 4);

      if (idx === 1 && level && level.centerFlagBonusMult > 1) {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★2x 軍費', x, groundY - 116);
      }
    }
  }

  drawEndlessInvasionEdge(ctx, groundY, state) {
    const edgeX = window.WWIIStick.CONFIG.WORLD_WIDTH - 40;
    const t = state.time || 0;
    const pulse = 0.65 + 0.35 * Math.sin(t * 4.2);

    ctx.save();
    // Menacing crimson-smoke invasion breach haze on the right edge (replaces enemy bunker!)
    const haze = ctx.createLinearGradient(edgeX - 150, 0, edgeX + 40, 0);
    haze.addColorStop(0, 'rgba(127, 29, 29, 0)');
    haze.addColorStop(0.65, `rgba(127, 29, 29, ${(0.28 * pulse).toFixed(2)})`);
    haze.addColorStop(1, 'rgba(24, 12, 12, 0.78)');
    ctx.fillStyle = haze;
    ctx.fillRect(edgeX - 150, groundY - 140, 190, 230);

    // Tactical warning sign at right border
    ctx.fillStyle = 'rgba(24, 12, 12, 0.88)';
    ctx.strokeStyle = `rgba(239, 68, 68, ${(0.8 * pulse).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(edgeX - 108, groundY - 96, 102, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◂ ⚠️ 敵軍湧入方向', edgeX - 57, groundY - 81);

    // Draw numbered Garrison Trench badges (#1 / #2 / #3) ONLY in Endless Mode!
    if (state.isEndless) {
      const trenches = state.trenches || [];
      const activeChoice = state.endlessTrenchChoice !== undefined ? state.endlessTrenchChoice : 1;
      for (let i = 0; i < trenches.length; i++) {
        const tr = trenches[i];
        const isActive = i === activeChoice;
        const by = groundY - 46;
        ctx.fillStyle = isActive ? 'rgba(20, 34, 22, 0.92)' : 'rgba(18, 20, 18, 0.72)';
        ctx.strokeStyle = isActive ? '#facc15' : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = isActive ? 1.8 : 1.0;
        ctx.beginPath();
        ctx.roundRect(tr.x - 32, by, 64, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isActive ? '#fef08a' : '#cbd5e1';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.fillText(isActive ? `★ 第 ${i + 1} 壕` : `第 ${i + 1} 壕`, tr.x, by + 13);
      }
    }
    ctx.restore();
  }

  drawBunker(ctx, bunker, groundY, isAlly, bunkerTime = 0) {
    const x = bunker.x;
    const dir = isAlly ? 1 : -1;
    const hpRatio = Math.max(0, bunker.hp / bunker.maxHp);

    ctx.save();
    ctx.translate(x, groundY);

    // Concrete pillbox with weathered shading
    const wallGrad = ctx.createLinearGradient(-60, -80, 60, 0);
    wallGrad.addColorStop(0, '#5a5e59');
    wallGrad.addColorStop(0.5, '#4c504b');
    wallGrad.addColorStop(1, '#373a36');
    ctx.fillStyle = wallGrad;
    ctx.strokeStyle = '#1f211e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-66, 0);
    ctx.lineTo(-56, -74);
    ctx.lineTo(56, -74);
    ctx.lineTo(66, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reinforced concrete roof slab
    ctx.fillStyle = '#636862';
    ctx.fillRect(-64, -86, 128, 16);
    ctx.strokeRect(-64, -86, 128, 16);

    // Sandbag base reinforcement
    for (let i = -3; i <= 3; i++) {
      ctx.fillStyle = '#6b6048';
      ctx.strokeStyle = '#2d281d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(i * 18, 0, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Dark recessed firing slit
    ctx.fillStyle = '#0c0d0c';
    ctx.fillRect(dir > 0 ? 4 : -46, -56, 42, 12);

    // Mounted MG Turret on top
    ctx.save();
    ctx.translate(dir * 12, -90);
    ctx.fillStyle = '#232623';
    ctx.fillRect(-10, -8, 20, 10);
    ctx.strokeStyle = '#111311';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(dir * 34, -4 + (bunker.turretFlash > 0 ? -2 : 0));
    ctx.stroke();

    if (bunker.turretFlash > 0) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(dir * 37, -4, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Faction stencil emblem
    ctx.fillStyle = isAlly ? '#2b5ea8' : '#a82c2c';
    ctx.fillRect(-13, -36, 26, 20);
    ctx.fillStyle = '#f3f4f6';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isAlly ? '★' : '✚', 0, -21);

    // Multi-stage destructible bunker damage visuals (cracks, scorch, rebar, smoke & fire!)
    if (hpRatio < 0.75) {
      // Stage 1: Blast scorch marks & structural cracks
      ctx.fillStyle = 'rgba(12, 11, 10, 0.45)';
      ctx.beginPath();
      ctx.ellipse(dir * 20, -44, 18, 12, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#151715';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-22, -74);
      ctx.lineTo(-10, -46);
      ctx.lineTo(-24, -22);
      ctx.moveTo(26, -74);
      ctx.lineTo(18, -52);
      ctx.lineTo(34, -30);
      ctx.stroke();
    }

    if (hpRatio < 0.45) {
      // Stage 2: Heavy rubble damage, exposed bent steel rebar & rising dark smoke
      ctx.fillStyle = '#242523';
      ctx.beginPath();
      ctx.moveTo(-58, -86);
      ctx.lineTo(-34, -86);
      ctx.lineTo(-42, -72);
      ctx.lineTo(-56, -74);
      ctx.closePath();
      ctx.fill();

      // Bent rebar rods jutting out of damaged roof
      ctx.strokeStyle = '#332924';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-48, -80);
      ctx.lineTo(-56, -98);
      ctx.moveTo(-40, -82);
      ctx.lineTo(-32, -97);
      ctx.stroke();

      // Animated rising dark smoke plumes
      const t = bunkerTime || 0;
      for (let s = 0; s < 4; s++) {
        const phase = (t * 0.75 + s * 0.25) % 1;
        const sx = -18 + s * 14 + Math.sin(t * 2.5 + s) * 10;
        const sy = -76 - phase * 68;
        const sr = 9 + phase * 18;
        ctx.fillStyle = `rgba(24, 22, 20, ${((1 - phase) * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flickering interior fire glowing from firing slit
      const flick = 0.7 + Math.sin(t * 19) * 0.3;
      ctx.fillStyle = `rgba(255, 120, 28, ${(0.75 * flick).toFixed(2)})`;
      ctx.fillRect(dir > 0 ? 8 : -42, -53, 34, 8);
    }

    if (hpRatio < 0.22) {
      // Stage 3: Critical structural fire & roaring flames on roof!
      const t = bunkerTime || 0;
      for (let f = 0; f < 3; f++) {
        const fx = -26 + f * 24;
        const fh = 16 + Math.sin(t * 22 + f * 2.1) * 7;
        ctx.fillStyle = 'rgba(255, 92, 18, 0.85)';
        ctx.beginPath();
        ctx.moveTo(fx - 9, -84);
        ctx.quadraticCurveTo(fx, -84 - fh * 1.3, fx + 9, -84);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.beginPath();
        ctx.moveTo(fx - 4, -84);
        ctx.quadraticCurveTo(fx, -84 - fh * 0.75, fx + 4, -84);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawCorpses(ctx, groundY, corpses, cameraX, width) {
    if (!corpses || corpses.length === 0) return;
    for (const c of corpses) {
      if (c.x < cameraX - 100 || c.x > cameraX + width + 100) continue;
      const alpha = Math.min(1, c.ttl / 0.8) * 0.85;
      const fallEase = 1 - Math.pow(1 - c.fallProgress, 2);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, groundY + (c.zOffset || 0) + (c.yOffset || 0) + 1);

      if (c.deathType === 'blast') {
        ctx.translate(0, -14);
        ctx.rotate(c.rot || 0);
        ctx.translate(0, 14);
      } else if (c.deathType === 'kneel') {
        // Knees buckle first, then slump forward onto mud
        const forwardDir = c.facing;
        ctx.rotate(forwardDir * Math.max(0, (fallEase - 0.25) / 0.75) * (Math.PI * 0.46));
      } else {
        // Headshot / backward snap
        ctx.rotate(c.fallDir * fallEase * (Math.PI * 0.48));
      }

      ctx.strokeStyle = '#090a0a';
      ctx.fillStyle = '#090a0a';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Bent knees + slumped torso & dangling arms
      const kneeBend = c.deathType === 'kneel' ? 7 * c.facing : -5 * c.fallDir;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(kneeBend, -9);
      ctx.lineTo(0, -17);
      ctx.lineTo(0, -32);
      // Limp arms
      ctx.moveTo(0, -29);
      ctx.lineTo(7 * c.facing, -22);
      ctx.moveTo(0, -29);
      ctx.lineTo(-6 * c.facing, -21);
      ctx.stroke();

      // Head
      ctx.beginPath();
      ctx.arc(0, -38, 5.8, 0, Math.PI * 2);
      ctx.fill();

      // Helmet (only if it didn't fly off!)
      if (c.hasHelmet !== false) {
        ctx.beginPath();
        if (c.faction === 'ally') {
          ctx.arc(0, -40, 7.2, Math.PI, 0);
        } else {
          ctx.arc(0, -40, 7.0, Math.PI, 0);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawHelmets(ctx, groundY, helmets, cameraX, width) {
    if (!helmets || helmets.length === 0) return;
    for (const h of helmets) {
      if (h.x < cameraX - 80 || h.x > cameraX + width + 80) continue;
      const alpha = Math.min(1, h.ttl / 0.7);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(h.x, groundY + (h.zOffset || 0) + h.yOffset);
      ctx.rotate(h.rot);
      ctx.fillStyle = '#090a0a';
      ctx.beginPath();
      if (h.faction === 'ally') {
        ctx.arc(0, 0, 7.4, Math.PI, 0);
        ctx.lineTo(8.6, 1);
        ctx.lineTo(-8.6, 1);
      } else {
        ctx.arc(0, 0, 7.1, Math.PI, 0);
        ctx.lineTo(9.4 * -h.facing, 4.2);
        ctx.lineTo(7 * h.facing, 1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawTrenchesBack(ctx, groundY, trenches) {
    if (!trenches) return;
    for (const t of trenches) {
      const x = t.x;
      const hw = t.halfWidth;
      ctx.save();
      // Dug-out dark trench pit across the wider 2.5D ground band
      ctx.fillStyle = '#1b1610';
      ctx.beginPath();
      ctx.moveTo(x - hw, groundY + 4);
      ctx.lineTo(x + hw, groundY + 4);
      ctx.lineTo(x + hw + 12, groundY + 84);
      ctx.lineTo(x - hw - 12, groundY + 84);
      ctx.closePath();
      ctx.fill();

      // Timber retaining planks along rear wall
      ctx.strokeStyle = '#3d3022';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - hw, groundY + 5);
      ctx.lineTo(x + hw, groundY + 5);
      ctx.stroke();

      // Wooden vertical posts
      ctx.fillStyle = '#2d2318';
      for (let px = -hw + 8; px <= hw - 8; px += 22) {
        ctx.fillRect(x + px - 2, groundY, 4, 10);
      }
      ctx.restore();
    }
  }

  drawTrenchesFront(ctx, groundY, trenches) {
    if (!trenches) return;
    for (const t of trenches) {
      const x = t.x;
      const hw = t.halfWidth;
      ctx.save();
      // Front sandbag parapet lip
      for (let px = -hw; px <= hw; px += 16) {
        ctx.fillStyle = '#685d46';
        ctx.strokeStyle = '#2e281d';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(x + px, groundY + 80, 10, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#776b50';
        ctx.beginPath();
        ctx.ellipse(x + px + 4, groundY + 74, 9.5, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawArmIK(ctx, sx, sy, hx, hy, upperLen, foreLen, bendDir = 1) {
    const dx = hx - sx;
    const dy = hy - sy;
    const actualDist = Math.max(0.01, Math.hypot(dx, dy));
    const ux = dx / actualDist;
    const uy = dy / actualDist;
    const dist = Math.min(upperLen + foreLen - 0.1, actualDist);
    const a = (upperLen * upperLen - foreLen * foreLen + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, upperLen * upperLen - a * a));
    const mx = sx + a * ux;
    const my = sy + a * uy;
    const ex = mx - h * uy * bendDir;
    const ey = my + h * ux * bendDir;

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
  }

  drawStickman(ctx, unit, groundY, isControlled, time) {
    const dir = unit.facing;
    const isAlly = unit.faction === 'ally';
    const isParachuting = unit.yOffset < -8;
    const z = unit.zOffset || 20;
    const bossScale = unit.isBoss ? 1.38 : unit.isHvt ? 1.22 : 1;
    const depthScale = (0.94 + ((z - 12) / 68) * 0.14) * bossScale;

    let crouch = unit.crouchAmount || 0;
    const mgP = unit.type === 'mg' ? (unit.mgDeployProgress !== undefined ? unit.mgDeployProgress : 1) : 0;
    if (unit.type === 'mg') {
      const isBren = unit.skinId === 'uk_bren';
      crouch = Math.max(crouch, mgP * (isBren ? 1.05 : 0.85));
    }
    const peek = unit.peekAmount !== undefined ? unit.peekAmount : 1;
    // Inside trench: duck low (16px sink) when reloading/idle, pop up (6px sink) to fire!
    const trenchSink = unit.inTrench ? 16 - peek * 10 : 0;
    const y = groundY + z + unit.yOffset + trenchSink;

    const shootAnim = unit.shootAnim || 0;
    const hitAnim = unit.hitAnim || 0;
    const bayonetAnim = unit.bayonetAnim || 0;
    const runPhase = unit.runPhase || 0;
    const isReloading = unit.reloadTimer > 0 && unit.reloadTime > 0;
    const idleBreath = !unit.isMoving && !isParachuting ? Math.sin(time * 3.2 + unit.animSeed) * 1.1 : 0;

    // Dimension 1 (SSR Custom Locomotion Profile): stride, knee-lift, bounce & torso lean overrides
    const skinRendererEarly = window.WWIIStick.SkinRenderer;
    const ssrLoco =
      unit.skinId && skinRendererEarly && typeof skinRendererEarly.getLocomotionProfile === 'function'
        ? skinRendererEarly.getLocomotionProfile(unit, time)
        : null;

    // Vertical bounce while running
    const runBob =
      unit.isMoving && !isParachuting
        ? Math.abs(Math.sin(runPhase)) * -3.2 * (ssrLoco ? ssrLoco.runBobMult : 1)
        : 0;
    const recoil = shootAnim * -dir * 4.5 + Math.sin(bayonetAnim * Math.PI) * dir * 13;

    // Torso lean angle (forward when running/bayoneting/suppressed/reloading, backward on hit or recoil)
    let torsoLean = 0;
    if (unit.isMoving && !isParachuting) torsoLean += dir * 0.19;
    if (ssrLoco && ssrLoco.torsoLeanDelta) torsoLean += dir * ssrLoco.torsoLeanDelta;
    if (bayonetAnim > 0) torsoLean += dir * Math.sin(bayonetAnim * Math.PI) * 0.34;
    if (unit.suppressedTimer > 0) torsoLean += dir * 0.25;
    if (isReloading && bayonetAnim <= 0) torsoLean += dir * 0.12;
    if (shootAnim > 0) torsoLean -= dir * shootAnim * 0.14;
    if (hitAnim > 0) torsoLean -= dir * hitAnim * 0.42;
    if (unit.type === 'mg' && (unit.mgState === 'deploying' || unit.mgState === 'packing')) {
      const isBren = unit.skinId === 'uk_bren';
      torsoLean += dir * (isBren ? mgP * 0.14 + Math.sin(mgP * Math.PI) * 0.18 : Math.sin(mgP * Math.PI) * 0.24);
    }

    // Pure black stick figure silhouette (briefly dark-grey flash on hit)
    const blackCol = unit.hitFlash > 0 ? '#4b5563' : '#090a0a';

    ctx.save();
    const shiverX =
      unit.breakdownState === 'shell_cower' || unit.breakdownState === 'blind_dump'
        ? Math.sin(time * 48 + (unit.animSeed || 0)) * 1.45
        : 0;
    ctx.translate(unit.x + shiverX, y);
    ctx.scale(depthScale, depthScale);

    // SAS Assassination: victim pinned flat on ground OR SAS performing 360° tactical back-roll!
    if ((unit.assassinatedDownTimer || 0) > 0) {
      ctx.rotate(-1.46 * dir);
    } else if (unit.assassinateState && unit.assassinateState.phase === 'roll') {
      const rp = unit.assassinateState.phaseProg || 0;
      ctx.translate(0, -18);
      ctx.rotate(-rp * Math.PI * 2 * (unit.assassinateState.dir || dir));
      ctx.translate(0, 18);
    }

    // Parachute canopy if dropping
    if (isParachuting) {
      const sway = Math.sin(time * 3 + unit.animSeed) * 0.08;
      ctx.rotate(sway);
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -34);
      ctx.lineTo(-22, -74);
      ctx.moveTo(5, -34);
      ctx.lineTo(22, -74);
      ctx.stroke();

      ctx.fillStyle = '#535c4b';
      ctx.beginPath();
      ctx.arc(0, -74, 24, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Boss crimson menacing ground aura
    if (unit.isBoss && unit.yOffset >= -6) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Controlled golden ring
    if (isControlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const spec = unit.vetSpec || null;
    const spec2 = unit.vetSpec2 || null;

    // Officer / Bugler golden morale aura ring on ground
    if ((unit.type === 'officer' || unit.type === 'bugler') && unit.yOffset >= -6) {
      ctx.save();
      const isBugler = unit.type === 'bugler';
      const isIron = spec === 'iron_command' || (isBugler && (spec === 'charge_horn' || spec2 === 't2_golden_bugle'));
      const isTriage = spec === 'field_triage';
      ctx.strokeStyle = !isAlly
        ? 'rgba(220, 80, 70, 0.28)'
        : isTriage
        ? 'rgba(74, 222, 128, 0.42)'
        : isIron
        ? 'rgba(250, 204, 21, 0.48)'
        : 'rgba(212, 166, 74, 0.35)';
      ctx.lineWidth = isIron ? 2 : 1.5;
      ctx.setLineDash([5, 4]);
      const rx = isBugler ? (isIron ? 54 : 44) : (isIron ? 82 : 65);
      const ry = isBugler ? (isIron ? 11 : 9) : (isIron ? 16 : 13);
      ctx.beginPath();
      ctx.ellipse(0, 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Adrenaline stim buff ring under feet
    if (unit.adrenalineTimer > 0 && unit.yOffset >= -6) {
      ctx.save();
      ctx.strokeStyle = 'rgba(190, 242, 100, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Commando T2 personal smoke escape shroud
    if (unit.smokeVeilTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(203, 213, 225, 0.34)';
      ctx.beginPath();
      ctx.arc(0, -22, 22 + Math.sin(time * 8) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Psychological Breakdown Aura Ring under feet (shows Panic Contagion radius or Berserk/Freeze state!)
    if (isAlly && unit.breakdownState && unit.yOffset >= -6) {
      ctx.save();
      const bCol =
        unit.breakdownState === 'berserk'
          ? 'rgba(250, 204, 21, 0.65)'
          : unit.breakdownState === 'panic'
          ? 'rgba(239, 68, 68, 0.55)'
          : unit.breakdownState === 'freeze'
          ? 'rgba(168, 85, 247, 0.6)'
          : 'rgba(56, 189, 248, 0.6)';
      ctx.strokeStyle = bCol;
      ctx.lineWidth = 2;
      const pulse = 1 + Math.sin(time * 10) * 0.1;
      const rx = unit.breakdownState === 'panic' ? 38 * pulse : 18 * pulse;
      const ry = unit.breakdownState === 'panic' ? 9 * pulse : 5 * pulse;
      ctx.setLineDash(unit.breakdownState === 'panic' ? [4, 3] : []);
      ctx.beginPath();
      ctx.ellipse(0, 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (isAlly && (unit.stress || 0) >= 30 && (unit.stress || 0) <= 80 && unit.yOffset >= -6) {
      // Subtle warm golden foothold glint indicating Yerkes-Dodson Sweet Spot (30-80) without HUD clutter!
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 13, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle physical trembling jitter when approaching critical stress (>= 75)
    if (isAlly && !unit.breakdownState && (unit.stress || 0) >= 75) {
      ctx.translate(Math.sin(time * 52 + (unit.animSeed || 0)) * 1.45, 0);
    }

    // Ground shadow
    if (unit.yOffset >= -6) {
      const shW = unit.physDef && unit.physDef.scaleX ? 12 * unit.physDef.scaleX : 12;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 2, shW, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Apply Physiological Flag visual body proportions uniformly (never squish head/weapon!)
    let limbThickMult = 1;
    let torsoBulk = 0;
    if (unit.physDef) {
      const sy = unit.physDef.scaleY || 1;
      const sx = unit.physDef.scaleX || 1;
      if (sy !== 1) ctx.scale(sy, sy);
      limbThickMult = Math.max(0.75, Math.min(1.45, 0.55 + sx * 0.45));
      if (sx > 1.15) torsoBulk = (sx - 1) * 9;
      if (unit.physDef.hasLimp && unit.isMoving) {
        ctx.rotate(Math.sin(runPhase) * 0.14);
      }
    }

    ctx.strokeStyle = blackCol;
    ctx.fillStyle = blackCol;
    ctx.lineWidth = 3.2 * limbThickMult;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const hipX = 0;
    const hipY = -18 + crouch * 6.5 + runBob + idleBreath * 0.5;

    // Articulated 2-segment legs (thigh -> knee -> foot) with kneeling & crouching postures
    const drawLeg = (phaseOffset) => {
      let kneeX, kneeY, footX, footY;
      const isFrontLeg = phaseOffset === 0;
      if (isParachuting) {
        kneeX = hipX + dir * (isFrontLeg ? 5 : -2);
        kneeY = hipY + 9;
        footX = kneeX - dir * 3;
        footY = kneeY + 8;
      } else if (unit.isMoving) {
        const p = runPhase + phaseOffset;
        const swing = Math.sin(p);
        const lift = Math.max(0, Math.cos(p));
        const sMult = ssrLoco ? ssrLoco.strideMult : 1;
        const kMult = ssrLoco ? ssrLoco.kneeLiftMult : 1;
        kneeX = hipX + dir * (swing * 7.5 * sMult + 2);
        kneeY = hipY + 9 - lift * 3.5 * kMult;
        footX = hipX + dir * (swing * 11 * sMult - (swing < 0 ? 2 : 0));
        footY = Math.min(0, hipY + 18 - lift * 5.5 * kMult);
      } else if (hitAnim > 0.1) {
        const stagger = isFrontLeg ? 1 : -1;
        kneeX = hipX + dir * stagger * 5 - dir * hitAnim * 3;
        kneeY = hipY + 9;
        footX = hipX + dir * stagger * 7 - dir * hitAnim * 4;
        footY = 0;
      } else if (crouch > 0.25) {
        // Kneeling / crouched combat stance (sniper kneels with rear knee down!)
        if (isFrontLeg) {
          kneeX = hipX + dir * 9;
          kneeY = hipY + 4;
          footX = hipX + dir * 8.5;
          footY = 0;
        } else {
          kneeX = hipX - dir * 3;
          kneeY = -1.5;
          footX = hipX - dir * 11;
          footY = 0;
        }
      } else {
        // Braced combat idle stance
        const stanceX = isFrontLeg ? 5.5 : -5.5;
        kneeX = hipX + dir * stanceX * 0.9;
        kneeY = hipY + 9;
        footX = hipX + dir * stanceX;
        footY = 0;
      }
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    };

    drawLeg(0);
    drawLeg(Math.PI);

    // Torso with lean
    const torsoLen = 19;
    const shoulderX = hipX + Math.sin(torsoLean) * torsoLen + recoil * 0.35;
    const shoulderY = hipY - Math.cos(torsoLean) * torsoLen + idleBreath;

    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shoulderX, shoulderY);
    ctx.stroke();

    if (torsoBulk > 0.5) {
      ctx.save();
      ctx.translate((hipX + shoulderX) * 0.5, (hipY + shoulderY) * 0.5);
      ctx.rotate(torsoLean);
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2 + torsoBulk, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Backpack / fuel tanks / medic field pack / specialization gear
    if (unit.type === 'engineer' || unit.type === 'bazooka' || unit.type === 'medic') {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      if (unit.type === 'engineer' && spec === 'fortress_eng') {
        // Larger heavy engineer toolbox backpack with brass clasp
        ctx.fillRect(dir > 0 ? -11 : 2, 0, 9, 15);
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(dir > 0 ? -9 : 4, 4, 5, 2);
      } else if (unit.type === 'medic') {
        // Clean WWII silhouette field pack (no cross on pack; emblem only on helmet)
        if (spec === 'group_heal') {
          // Wide field medical rucksack + rolled canvas bedroll on top
          ctx.fillRect(dir > 0 ? -11 : 2, 1, 9, 14);
          ctx.beginPath();
          ctx.roundRect(dir > 0 ? -12 : 1, -3, 11, 4.5, 2);
          ctx.fill();
          ctx.fillStyle = '#4b5563';
          ctx.fillRect(dir > 0 ? -9 : 4, 5, 5, 1.5);
        } else if (spec === 'adrenaline') {
          // Compact lightweight tactical pouch + diagonal sling strap
          ctx.fillRect(dir > 0 ? -8 : 2, 3, 6, 10);
          ctx.strokeStyle = '#374151';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(dir > 0 ? -2 : 2, 2);
          ctx.lineTo(dir > 0 ? 3 : -3, 13);
          ctx.stroke();
        } else {
          // Standard sleek WWII canvas med-pack with flap buckle
          ctx.fillRect(dir > 0 ? -9 : 2, 1, 7, 12.5);
          ctx.fillStyle = '#374151';
          ctx.fillRect(dir > 0 ? -7.5 : 3.5, 5, 4, 1.4);
        }
      } else {
        ctx.fillRect(dir > 0 ? -9 : 2, 1, 7, 13);
      }
      // Fast-loader bazooka: two spare rockets strapped behind backpack
      if (unit.type === 'bazooka' && spec === 'fast_loader') {
        ctx.fillStyle = '#374151';
        ctx.fillRect(dir > 0 ? -8.5 : 3.5, -6, 2.2, 8);
        ctx.fillRect(dir > 0 ? -5.5 : 6.5, -5, 2.2, 7);
        ctx.fillStyle = '#d4a64a';
        ctx.beginPath();
        ctx.arc(dir > 0 ? -7.4 : 4.6, -6.5, 1.6, 0, Math.PI * 2);
        ctx.arc(dir > 0 ? -4.4 : 7.6, -5.5, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (unit.type === 'flamethrower') {
      // Twin pressurized fuel cylinders on back
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      const tankW = spec === 'heavy_suit' ? 5.6 : 4.5;
      ctx.fillRect(dir > 0 ? -12.5 : 2, 0, tankW, 15);
      ctx.fillRect(dir > 0 ? -6.5 : 8, 0, tankW, 15);
      if (spec === 'napalm') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(dir > 0 ? -12.5 : 2, 5, tankW, 2.2);
        ctx.fillRect(dir > 0 ? -6.5 : 8, 5, tankW, 2.2);
      } else if (spec === 'heavy_suit') {
        // Armored shoulder plate
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(dir > 0 ? -4 : -2, -1, 6, 5);
      }
      ctx.restore();
    } else if (unit.type === 'assault' && spec === 'vanguard') {
      // Vanguard steel breastplate on chest
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(dir > 0 ? -1 : -4.5, 1, 5.5, 12);
      ctx.strokeStyle = '#6b7280';
      ctx.lineWidth = 1;
      ctx.strokeRect(dir > 0 ? -1 : -4.5, 1, 5.5, 12);
      ctx.restore();
    } else if (unit.type === 'officer') {
      // Officer golden epaulettes (iron_command) or medical cross armband (field_triage)
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      if (spec === 'iron_command') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-3.5, -1, 7, 2.4);
      } else if (spec === 'field_triage') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2.5, 3, 5, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-0.6, 3.4, 1.2, 3.2);
        ctx.fillRect(-1.6, 4.4, 3.2, 1.2);
      }
      ctx.restore();
    } else if (unit.type === 'mortar' && spec === 'precision') {
      // Spotter binoculars slung on chest
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      ctx.fillStyle = '#374151';
      ctx.fillRect(dir > 0 ? 1 : -5, 4, 4, 3);
      ctx.restore();
    } else if (unit.type === 'conscript' && spec) {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      if (spec === 'human_wave') {
        // Red vanguard cloth armband on upper chest/arm
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-3, 2, 6, 3);
      } else if (spec === 'militia_grit') {
        // Worn leather ammo bandolier across torso
        ctx.strokeStyle = '#78552b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-3.5, 1);
        ctx.lineTo(3.5, 14);
        ctx.stroke();
      }
      ctx.restore();
    } else if (unit.type === 'scout' && spec) {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      if (spec === 'pathfinder') {
        // Field recon binoculars slung on chest
        ctx.fillStyle = '#475569';
        ctx.fillRect(dir > 0 ? 1 : -5, 4, 4.5, 3.2);
      } else if (spec === 'carbine_rapid') {
        // Compact lightweight recon rucksack on back
        ctx.fillStyle = '#293228';
        ctx.fillRect(dir > 0 ? -8 : 2, 2, 6, 10);
      }
      ctx.restore();
    } else if (unit.type === 'grenadier' && spec) {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      if (spec === 'cluster_nade') {
        // Twin stick grenades strapped across chest
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(dir > 0 ? 0 : -4.5, 3, 2.2, 6.5);
        ctx.fillRect(dir > 0 ? 2.6 : -1.9, 4, 2.2, 6.5);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(dir > 0 ? 0.5 : -4, 9.5, 1.2, 3);
        ctx.fillRect(dir > 0 ? 3.1 : -1.4, 10.5, 1.2, 3);
      } else if (spec === 'long_throw') {
        // Reinforced leather/steel throwing shoulder pad
        ctx.fillStyle = '#374151';
        ctx.beginPath();
        ctx.arc(0, 1, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (unit.type === 'bugler' && spec === 'rally_drum') {
      // Shoulder-slung field war drum & kit pack
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 1.2;
      ctx.fillRect(dir > 0 ? -10 : 2, 3, 8, 9);
      ctx.strokeRect(dir > 0 ? -10 : 2, 3, 8, 9);
      ctx.restore();
    } else if (unit.type === 'radio_op') {
      // Iconic SCR-300 field radio backpack + tall swaying whip antenna & live signal waves!
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      const bx = dir > 0 ? -11 : 2;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, 0, 9, 14);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(bx + 2, 3, 5, 2.2);
      const sway = Math.sin(time * 5 + unit.animSeed) * 3;
      const ax = dir > 0 ? -9 : 9;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ax, 0);
      ctx.quadraticCurveTo(ax + sway * 0.5, -18, ax + sway, -34);
      ctx.stroke();
      if (spec === 'rapid_relay') {
        // Twin booster antenna
        ctx.beginPath();
        ctx.moveTo(ax + dir * 3, 0);
        ctx.quadraticCurveTo(ax + dir * 3 - sway * 0.4, -15, ax + dir * 3 - sway * 0.7, -28);
        ctx.stroke();
      }
      if (spec === 'artillery_spotter') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(dir > 0 ? 1 : -5, 4, 4.5, 3);
      }
      // Pulsing radio transmission arcs at antenna tip
      const sigP = (time * 1.8 + unit.animSeed) % 1;
      ctx.strokeStyle =
        spec === 'artillery_spotter'
          ? `rgba(250, 204, 21, ${(1 - sigP).toFixed(2)})`
          : `rgba(96, 165, 250, ${(1 - sigP).toFixed(2)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(ax + sway, -34, 3 + sigP * 8, -Math.PI * 0.75, Math.PI * 0.75);
      ctx.stroke();
      ctx.restore();
    } else if (unit.type === 'shotgunner' && spec === 'buckshot_wall') {
      // Crimson buckshot shell bandolier across chest
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([2.5, 2]);
      ctx.beginPath();
      ctx.moveTo(-3.5, 1);
      ctx.lineTo(3.5, 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (unit.type === 'commando' && spec === 'silent_assassin') {
      // Fairbairn-Sykes commando dagger strapped at waist
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dir > 0 ? -4 : 4, 12);
      ctx.lineTo(dir > 0 ? -9 : 9, 17);
      ctx.stroke();
      ctx.restore();
    }

    // Lv.5 Ace Tier-2 body/back visual flourishes
    if (spec2) {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(torsoLean);
      if (spec2 === 't2_iron_will') {
        // Golden elite shoulder sash across torso
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-3, 0);
        ctx.lineTo(3, 14);
        ctx.stroke();
      } else if (spec2 === 't2_stormtrooper') {
        // Fluttering crimson assault scarf behind neck
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.lineTo(-dir * 10, 4 + Math.sin(time * 8 + unit.animSeed) * 2);
        ctx.stroke();
      } else if (spec2 === 't2_ghost_step') {
        // Dark stealth cloak draped behind shoulders
        ctx.fillStyle = 'rgba(20, 24, 22, 0.85)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-dir * 13, 18);
        ctx.lineTo(-dir * 4, 17);
        ctx.closePath();
        ctx.fill();
      } else if (spec2 === 't2_juggernaut') {
        // Dark-gold armored chestplate on flamethrower
        ctx.fillStyle = '#453a1e';
        ctx.strokeStyle = '#d4a64a';
        ctx.lineWidth = 1;
        ctx.fillRect(dir > 0 ? -1 : -5, 1, 6, 12);
        ctx.strokeRect(dir > 0 ? -1 : -5, 1, 6, 12);
      } else if (spec2 === 't2_minefield') {
        // Spare Teller mine slung at waist
        ctx.fillStyle = '#374151';
        ctx.beginPath();
        ctx.arc(dir > 0 ? -5 : 5, 14, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d4a64a';
        ctx.beginPath();
        ctx.arc(dir > 0 ? -5 : 5, 14, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (spec2 === 't2_grand_rally') {
        // Small fluttering golden-blue command pennant on back
        ctx.strokeStyle = '#d4a64a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-dir * 3, 6);
        ctx.lineTo(-dir * 5, -24);
        ctx.stroke();
        const fw = Math.sin(time * 9 + unit.animSeed) * 2;
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.moveTo(-dir * 5, -24);
        ctx.lineTo(-dir * 19, -21 + fw);
        ctx.lineTo(-dir * 18, -13 + fw);
        ctx.lineTo(-dir * 5, -14);
        ctx.closePath();
        ctx.fill();
      } else if (spec2 === 't2_rapid_muster') {
        // Crossed twin ammo bandoliers across torso
        ctx.strokeStyle = '#d4a64a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-3.5, 0);
        ctx.lineTo(3.5, 14);
        ctx.moveTo(3.5, 0);
        ctx.lineTo(-3.5, 14);
        ctx.stroke();
      } else if (spec2 === 't2_recon_mark') {
        // Golden recon insignia collar badge
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-3.2, 0.5, 6.4, 2.4);
      } else if (spec2 === 't2_skirmisher') {
        // Dark-green fluttering scout cloak
        const cw = Math.sin(time * 7 + unit.animSeed) * 2;
        ctx.fillStyle = 'rgba(34, 62, 40, 0.88)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-dir * 13, 17 + cw);
        ctx.lineTo(-dir * 4, 16);
        ctx.closePath();
        ctx.fill();
      } else if (spec2 === 't2_incendiary_nade') {
        // Red-capped incendiary bottle slung at waist
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(dir > 0 ? -5.5 : 2.5, 10, 3.2, 6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(dir > 0 ? -4.8 : 3.2, 8.5, 1.8, 2);
      } else if (spec2 === 't2_double_toss') {
        // Heavy grenade supply crate backpack
        ctx.fillStyle = '#364132';
        ctx.strokeStyle = '#6b7280';
        ctx.lineWidth = 1;
        ctx.fillRect(dir > 0 ? -11 : 2, 1, 9, 13);
        ctx.strokeRect(dir > 0 ? -11 : 2, 1, 9, 13);
      } else if (spec2 === 't2_brave_herald') {
        // Tall fluttering Allied red-blue battle standard mounted on back
        ctx.strokeStyle = '#d4a64a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-dir * 3, 7);
        ctx.lineTo(-dir * 5, -28);
        ctx.stroke();
        const fw = Math.sin(time * 8.5 + unit.animSeed) * 2.4;
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.moveTo(-dir * 5, -28);
        ctx.lineTo(-dir * 22, -25 + fw);
        ctx.lineTo(-dir * 21, -20 + fw);
        ctx.lineTo(-dir * 5, -21);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-dir * 5, -21);
        ctx.lineTo(-dir * 21, -20 + fw);
        ctx.lineTo(-dir * 20, -14 + fw);
        ctx.lineTo(-dir * 5, -15);
        ctx.closePath();
        ctx.fill();
      } else if (spec2 === 't2_riot_shield') {
        // Heavy front steel trench armor plate on shotgunner
        ctx.fillStyle = '#1f2937';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.2;
        ctx.fillRect(dir > 0 ? -1 : -5, 1, 6, 13);
        ctx.strokeRect(dir > 0 ? -1 : -5, 1, 6, 13);
      } else if (spec2 === 't2_signal_jammer') {
        // Rotating mini radar jammer dish on radio backpack
        const dw = 5 + Math.abs(Math.cos(time * 4)) * 5;
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(dir > 0 ? -12 : 3, -7, dw, 4);
      } else if (spec2 === 't2_air_director') {
        // Golden commander communications epaulettes
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-3.8, -1, 7.6, 2.5);
      } else if (spec2 === 't2_rear_raid') {
        // Golden commando shoulder emblem
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-3.2, 1, 6.4, 2.4);
      } else if (spec2 === 't2_smoke_escape') {
        // Dark special-ops shadow cloak + waist smoke canister
        const cw = Math.sin(time * 8 + unit.animSeed) * 2.2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-dir * 14, 18 + cw);
        ctx.lineTo(-dir * 4, 16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Head (snaps back slightly when hit)
    const headX = shoulderX + Math.sin(torsoLean) * 7 - dir * hitAnim * 2.5;
    const headY = shoulderY - Math.cos(torsoLean) * 7;
    ctx.beginPath();
    ctx.arc(headX, headY, 6.2, 0, Math.PI * 2);
    ctx.fill();

    // Blind / One-Eyed physiological eyepatch visual signifier
    if (unit.physDef && unit.physDef.hasEyepatch) {
      ctx.save();
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(headX - 6, headY - 1);
      ctx.lineTo(headX + 6, headY + 1);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(headX + dir * 2.5, headY, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // WWII Helmet / Officer Cap / Medic Helmet + Specialization Headgear
    // (Skipped when a Collectible Skin provides its own bespoke historical headgear!)
    const skinRenderer = window.WWIIStick.SkinRenderer;
    const hasCustomHelmet = !!(unit.skinId && skinRenderer && skinRenderer.replacesHelmet(unit.skinId));
    ctx.save();
    if (!hasCustomHelmet) {
    ctx.translate(headX, headY - 2);
    ctx.rotate(torsoLean - dir * hitAnim * 0.25);
    if (unit.type === 'officer') {
      // Peaked WWII Officer Cap
      ctx.beginPath();
      ctx.moveTo(-7, 1);
      ctx.lineTo(-9, -4);
      ctx.lineTo(0, -6);
      ctx.lineTo(9, -4);
      ctx.lineTo(7, 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(dir > 0 ? 4 : -11, 0, 7, 2); // cap visor
      if (spec === 'iron_command') {
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(-6, -1.5, 12, 1.8);
      }
    } else if (unit.type === 'commando') {
      // Iconic angled WWII British Commando Beret (distinct 0.3s silhouette!)
      ctx.fillStyle = spec === 'shadow_evasion' ? '#991b1b' : '#14532d';
      ctx.beginPath();
      ctx.ellipse(-dir * 1.5, -2.5, 8.8, 4.4, -dir * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6.8, -0.5, 13.6, 1.8);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(dir * 3.5, -2.8, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      if (isAlly) {
        ctx.arc(0, 0, 7.6, Math.PI, 0);
        ctx.lineTo(8.8, 1);
        ctx.lineTo(-8.8, 1);
      } else {
        ctx.arc(0, 0, 7.3, Math.PI, 0);
        ctx.lineTo(9.8 * -dir, 4.5);
        ctx.lineTo(7.2 * dir, 1);
      }
      ctx.closePath();
      ctx.fill();

      // Specialization headgear details
      if (unit.type === 'medic') {
        // Only emblem on Medic: crisp WWII helmet white roundel + red cross
        if (spec2 === 't2_miracle_med') {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(dir * 1.5, -3.8, 4.9, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (spec2 === 't2_combat_doc') {
          ctx.strokeStyle = '#9ca3af';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-8.4, 0.8);
          ctx.lineTo(8.4, 0.8);
          ctx.stroke();
        }
        if (spec === 'group_heal') {
          ctx.fillStyle = '#d4a64a';
          ctx.beginPath();
          ctx.arc(dir * 1.5, -3.8, 4.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(dir * 1.5, -3.8, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(dir * 1.5 - 0.85, -6.1, 1.7, 4.6);
        ctx.fillRect(dir * 1.5 - 2.3, -4.65, 4.6, 1.7);
      } else if (unit.type === 'engineer' && spec2 === 't2_bunker_shield') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-6.5, -3.2, 13, 2);
      } else if (unit.type === 'rifleman' && spec === 'bayonet_charge') {
        // Combat headband with trailing cloth tail
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-7.5, -1.2, 15, 2.2);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-dir * 7, -0.2);
        ctx.lineTo(-dir * 12, 2.5);
        ctx.stroke();
      } else if (unit.type === 'engineer' && spec === 'assault_eng') {
        // Helmet assault goggles band
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(-6.5, -2.5, 13, 1.8);
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(dir > 0 ? 1 : -5, -3, 4, 2.5);
      } else if (unit.type === 'assault' && spec === 'vanguard') {
        // Heavy armored helmet brow visor
        ctx.fillStyle = '#374151';
        ctx.fillRect(dir > 0 ? 1 : -8.5, -1, 7.5, 3.2);
      } else if (unit.type === 'sniper' && spec === 'cold_killer') {
        // Ghillie foliage drape over helmet
        ctx.fillStyle = '#3f5236';
        ctx.beginPath();
        ctx.moveTo(-8, -3);
        ctx.lineTo(-4, -9);
        ctx.lineTo(2, -8.5);
        ctx.lineTo(7, -4);
        ctx.lineTo(-dir * 10, 4);
        ctx.closePath();
        ctx.fill();
      } else if (unit.type === 'flamethrower' && spec === 'heavy_suit') {
        // Armored asbestos blast mask visor
        ctx.fillStyle = '#374151';
        ctx.fillRect(dir > 0 ? 1 : -7, 0, 6, 6);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(dir > 0 ? 2.5 : -5.5, 1.5, 3.2, 1.8);
      } else if (unit.type === 'conscript' && spec2 === 't2_veteran_militia') {
        // Painted white veteran star emblem on helmet
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(dir * 2, -3.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (unit.type === 'scout' && spec === 'pathfinder') {
        // Olive camo headband with trailing tail on helmet
        ctx.fillStyle = '#4d7c0f';
        ctx.fillRect(-7.4, -1.4, 14.8, 2.1);
        ctx.strokeStyle = '#4d7c0f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-dir * 7, -0.4);
        ctx.lineTo(-dir * 11.5, 2.2);
        ctx.stroke();
      } else if (unit.type === 'shotgunner' && spec === 'trench_sweeper') {
        // Trench dust goggles band on helmet
        ctx.fillStyle = '#475569';
        ctx.fillRect(-6.8, -2.4, 13.6, 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(dir > 0 ? 1 : -5, -2.9, 4, 2.6);
      }
    }
    }
    ctx.restore();

    // Deployed mortar tube in front when mortar unit is stationary (skipped for Type 89 Knee Mortar skin!)
    if (unit.type === 'mortar' && unit.skinId !== 'ija_knee_mortar' && !unit.isMoving && !isParachuting) {
      ctx.save();
      ctx.fillStyle = blackCol;
      ctx.strokeStyle = blackCol;
      ctx.fillRect(dir * 10 - 6, -2, 12, 3); // baseplate
      ctx.lineWidth = spec === 'heavy_shell' ? 6.2 : 4.5;
      ctx.beginPath();
      ctx.moveTo(dir * 10, -2);
      ctx.lineTo(dir * 22, -26);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dir * 17, -15);
      ctx.lineTo(dir * 22, 0);
      ctx.moveTo(dir * 17, -15);
      ctx.lineTo(dir * 12, 0);
      ctx.stroke();
      if (spec === 'precision') {
        // Optical rangefinder mounted on mortar tube
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(dir * 16 - 2, -20, 4, 3);
      } else if (spec === 'heavy_shell') {
        // Stacked spare heavy shells beside baseplate
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(dir * 2 - 2, -8, 3, 8);
        ctx.fillRect(dir * 2 + 2, -7, 3, 7);
      }
      if (spec2 === 't2_barrage') {
        // Twin golden calibration rings on mortar barrel
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dir * 14, -12);
        ctx.lineTo(dir * 18, -14);
        ctx.moveTo(dir * 16, -17);
        ctx.lineTo(dir * 20, -19);
        ctx.stroke();
      } else if (spec2 === 't2_phosphorus') {
        // Yellow phosphorus ammo crate beside mortar
        ctx.fillStyle = '#eab308';
        ctx.fillRect(dir * 24, -6, 7, 6);
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1;
        ctx.strokeRect(dir * 24, -6, 7, 6);
      }
      ctx.restore();
    }

    // Collectible Historical Skin Uniform Overlay + Bespoke Weapons & Animations
    // Pass normalized, direction-independent recoil to skin weapons:
    // positive = backward gun kick (shootAnim), negative = forward bayonet lunge (bayonetAnim)!
    const skinRecoil = shootAnim * 0.85 - Math.sin(bayonetAnim * Math.PI) * 1.45;
    const skinPose = {
      hipX,
      hipY,
      shoulderX,
      shoulderY,
      headX,
      headY,
      dir,
      time,
      isMoving: !!unit.isMoving,
      runPhase,
      recoil: skinRecoil,
      shootAnim,
      hitAnim,
      blackCol,
      weaponDrawn: unit.weaponDrawn !== undefined ? unit.weaponDrawn : 1,
      idleQuirkTimer: unit.idleQuirkTimer,
    };
    if (unit.skinId && skinRenderer) {
      skinRenderer.drawUniformOverlay(ctx, unit, skinPose);
    }

    // Arms + Distinct WWII Weapon Silhouette (Bespoke Skin Weapon overrides default!)
    const handledBySkin = !!(unit.skinId && skinRenderer && skinRenderer.drawSkinWeapon(ctx, this, unit, skinPose));
    if (!handledBySkin) {
      this.drawWeapon(ctx, unit, shoulderX, shoulderY, dir, recoil, shootAnim, hitAnim, isParachuting, blackCol);
    }

    // Dimensions 1/2/4: SSR Movement Trails, Periodic Idle Quirks & Spawn Arrival VFX
    if (unit.skinId && skinRenderer && typeof skinRenderer.drawIdleAndAuraOverlays === 'function') {
      skinRenderer.drawIdleAndAuraOverlays(ctx, unit, skinPose);
    }

    // Visual Cues for New Combat Stress Breakdown Behaviors (Heroic Shield, Compulsive Reload, Shell Cower)
    if (unit.breakdownState === 'heroic_shield') {
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(dir * 10, -22, 16, -0.95 * dir + (dir < 0 ? Math.PI : 0), 0.95 * dir + (dir < 0 ? Math.PI : 0), dir < 0);
      ctx.stroke();
      ctx.restore();
    } else if (unit.breakdownState === 'compulsive_reload') {
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('🔧', headX - 5, headY - 12 - Math.abs(Math.sin(time * 8)) * 4);
      ctx.restore();
    } else if (unit.breakdownState === 'shell_cower') {
      ctx.save();
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(headX, headY - 2, 10, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();
    }

    if (unit.isDead) {
      ctx.restore();
      return;
    }

    // Subtle faction dot, HP bar, Stress bar & micro reload bar above head
    const uiTopY = headY - 17;
    if (unit.hp < unit.maxHp || isControlled) {
      const bw = 28;
      const ratio = Math.max(0, unit.hp / unit.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(-bw / 2, uiTopY, bw, 4);
      ctx.fillStyle = isAlly ? '#4a90e2' : '#ef4444';
      ctx.fillRect(-bw / 2, uiTopY, bw * ratio, 4);
    } else {
      ctx.fillStyle = isAlly ? 'rgba(74, 144, 226, 0.75)' : 'rgba(239, 68, 68, 0.75)';
      ctx.beginPath();
      ctx.arc(0, uiTopY + 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Minimalist Stress Micro-Bar: only shown when near-critical (>=75), in breakdown, or controlled!
    const stVal = unit.stress || 0;
    if (isAlly && (stVal >= 75 || unit.breakdownState || isControlled)) {
      const sw = 26;
      const sy = uiTopY + 4.8;
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(-sw / 2, sy, sw, 2.4);
      let sCol = '#9ca3af';
      if (unit.breakdownState === 'berserk') sCol = '#facc15';
      else if (unit.breakdownState === 'freeze') sCol = '#a855f7';
      else if (unit.breakdownState === 'panic') sCol = '#ef4444';
      else if (unit.breakdownState === 'cold_focus') sCol = '#38bdf8';
      else if (stVal >= 80) sCol = '#ef4444';
      else if (stVal >= 75) sCol = '#f97316';
      else if (stVal >= 30) sCol = '#facc15';
      ctx.fillStyle = sCol;
      ctx.fillRect(-sw / 2, sy, sw * Math.min(1, stVal / 100), 2.4);
    }

    if (isReloading) {
      const rw = 24;
      const prog = 1 - unit.reloadTimer / unit.reloadTime;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(-rw / 2, uiTopY + 8, rw, 2.2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-rw / 2, uiTopY + 8, rw * prog, 2.2);
    }

    // Veteran rank star badge / Boss crown above unit
    if (unit.isBoss) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☠️ BOSS', 0, uiTopY - 4);
    } else if (isAlly && unit.vetRank >= 2) {
      const rankObj = window.WWIIStick.VETERAN_RANKS[unit.vetRank - 1];
      if (rankObj && rankObj.badge) {
        ctx.fillStyle = unit.vetRank >= 5 ? '#fde047' : '#d4a64a';
        ctx.font = unit.vetRank >= 5 ? 'bold 11px sans-serif' : 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(rankObj.badge, 0, uiTopY - 3);
      }
    }

    const statusY = isAlly && unit.vetRank >= 2 ? uiTopY - 13 : uiTopY - 6;
    if (unit.markedTimer > 0) {
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎯標記', 0, statusY - 13);
    }
    if (unit.breakdownState) {
      const bLbl =
        unit.breakdownState === 'berserk'
          ? '⚡狂暴'
          : unit.breakdownState === 'freeze'
          ? '😶僵直'
          : unit.breakdownState === 'cold_focus'
          ? '🧊超頻'
          : '💦潰逃';
      ctx.fillStyle = unit.breakdownState === 'freeze' ? '#c084fc' : unit.breakdownState === 'panic' ? '#f87171' : '#fde047';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bLbl, 0, statusY - 2);
    } else if (isAlly && !unit.breakdownState && stVal >= 78) {
      ctx.fillStyle = stVal >= 88 ? '#f87171' : '#fb923c';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠️臨界', 0, statusY - 2);
    } else if (unit.burnTimer > 0) {
      ctx.fillStyle = '#f97316';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔥', 0, statusY - 2);
    } else if (unit.suppressedTimer > 0) {
      ctx.fillStyle = '#fb923c';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('壓制中', 0, statusY - 2);
    } else if (unit.type === 'mg' && (unit.mgState === 'deploying' || unit.mgState === 'packing')) {
      const isDep = unit.mgState === 'deploying';
      const p = Math.max(0, Math.min(1, unit.mgDeployProgress || 0));
      const secLeft = isDep
        ? ((1 - p) * (unit.mgDeployTime || 3.0)).toFixed(1)
        : (p * (unit.mgPackTime || 1.0)).toFixed(1);
      const isBren = unit.skinId === 'uk_bren';
      const lbl = isDep
        ? `${isBren ? '🇬🇧 架設腳架' : '⚙️ 架設機槍'} ${secLeft}s`
        : `${isBren ? '🇬🇧 收起腳架' : '📦 收槍離開'} ${secLeft}s`;
      const bw = 38;
      ctx.fillStyle = 'rgba(10, 14, 18, 0.82)';
      ctx.fillRect(-bw / 2, statusY - 4, bw, 4.2);
      ctx.fillStyle = isDep ? '#facc15' : '#38bdf8';
      ctx.fillRect(-bw / 2, statusY - 4, bw * p, 4.2);
      ctx.fillStyle = isDep ? '#fef08a' : '#7dd3fc';
      ctx.font = 'bold 8.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, 0, statusY - 6.5);
    } else if (unit.requiresTrench && !unit.inTrench) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('需進塹壕', 0, statusY);
    } else if (unit.inTrench || unit.inLowWall) {
      ctx.fillStyle = '#d4a64a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(unit.inTrench ? '🛡️' : '🧱', 0, statusY + 1);
    }

    // Named Veteran Golden Dog-Tag Nameplate (easily spot your persistent heroes in combat!)
    if (isAlly && unit.namedVetShort) {
      const tagY = statusY - 16;
      const label = `★ ${unit.namedVetShort}`;
      ctx.font = 'bold 8.5px "Noto Sans TC", sans-serif';
      const tw = Math.min(82, ctx.measureText(label).width + 8);
      ctx.fillStyle = 'rgba(18, 22, 16, 0.84)';
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 0.9;
      ctx.fillRect(-tw / 2, tagY - 9, tw, 11);
      ctx.strokeRect(-tw / 2, tagY - 9, tw, 11);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, tagY - 0.5);
    }

    ctx.restore();
  }

  drawWeapon(ctx, unit, shoulderX, shoulderY, dir, recoil, shootAnim, hitAnim, isParachuting, blackCol) {
    ctx.save();
    ctx.strokeStyle = blackCol;
    ctx.fillStyle = blackCol;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const spec = unit.vetSpec || null;
    const spec2 = unit.vetSpec2 || null;

    if (unit.type === 'engineer') {
      const swing = Math.sin(shootAnim * Math.PI);
      const handX = shoulderX + dir * (10 + swing * 4);
      const handY = shoulderY + 4 - swing * 12;
      // 2-bone IK arm holding tool
      ctx.lineWidth = 2.6;
      this.drawArmIK(ctx, shoulderX, shoulderY, handX, handY, 8.5, 8.5, dir);

      // Entrenching shovel / assault spade / fortress heavy wrench
      ctx.save();
      ctx.translate(handX, handY);
      ctx.scale(dir, 1);
      ctx.rotate(-0.7 + swing * 1.35);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      if (spec === 'fortress_eng') {
        // Heavy steel wrench head
        ctx.fillStyle = '#374151';
        ctx.beginPath();
        ctx.arc(16, 0, 5.2, 0.55, Math.PI * 2 - 0.55);
        ctx.lineTo(16, 0);
        ctx.closePath();
        ctx.fill();
      } else if (spec === 'assault_eng') {
        // Sleek pointed assault spade with steel edge
        ctx.beginPath();
        ctx.moveTo(12, -4.5);
        ctx.lineTo(22, 0);
        ctx.lineTo(12, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(15, -3);
        ctx.lineTo(22, 0);
        ctx.lineTo(15, 3);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(13, -4);
        ctx.lineTo(20, -2.5);
        ctx.lineTo(20, 2.5);
        ctx.lineTo(13, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    const isReloading = unit.reloadTimer > 0 && unit.reloadTime > 0;
    const rp = isReloading ? 1 - unit.reloadTimer / unit.reloadTime : 0;

    // Weapon pitch based on state: reloading tilt, sprint carry, recoil kick, hit flinch, or parachute
    let weaponAngle = unit.aimAngle || 0;
    if (isParachuting) {
      weaponAngle += 0.35;
    } else if (isReloading) {
      weaponAngle += unit.type === 'bazooka' ? 0.32 : -0.32;
    } else if (unit.isMoving && shootAnim <= 0.05) {
      weaponAngle += 0.24; // tactical low-ready sprint angle
    }
    weaponAngle -= shootAnim * 0.16; // muzzle climb on shot
    weaponAngle += hitAnim * 0.28; // flinch dip when hit

    const weaponBaseY = shoulderY + (unit.type === 'bazooka' ? -3 : 3);
    ctx.translate(shoulderX + recoil, weaponBaseY);
    ctx.scale(dir, 1);
    ctx.rotate(weaponAngle);

    // Local shoulder position inside weapon space
    const locSX = -recoil * dir;
    const locSY = unit.type === 'bazooka' ? 3 : -3;

    // 2-Bone IK Arms (upper arm -> elbow -> forearm -> hand)
    ctx.lineWidth = 2.5;
    // Rear trigger hand stays on grip
    const rearHandX = unit.type === 'bazooka' ? 5 : 3;
    const rearHandY = unit.type === 'bazooka' ? 5 : 2.5;
    this.drawArmIK(ctx, locSX, locSY, rearHandX, rearHandY, 8.5, 8.5, 1);

    // Front support hand animates 3-phase reload (reach waist -> insert mag/rocket -> rack bolt)
    let frontHandX = unit.type === 'bazooka' ? 12 : unit.type === 'sniper' ? 14 : 11.5;
    let frontHandY = unit.type === 'bazooka' ? 4 : 1.5;
    if (isReloading) {
      if (rp < 0.35) {
        const t = rp / 0.35;
        frontHandX = frontHandX * (1 - t) + -2 * t;
        frontHandY = frontHandY * (1 - t) + 12 * t;
      } else if (rp < 0.72) {
        const t = (rp - 0.35) / 0.37;
        const targetX = unit.type === 'bazooka' ? -13 : 9;
        const targetY = unit.type === 'bazooka' ? 0 : 4;
        frontHandX = -2 * (1 - t) + targetX * t;
        frontHandY = 12 * (1 - t) + targetY * t;
      } else {
        const t = (rp - 0.72) / 0.28;
        const rack = Math.sin(t * Math.PI) * 5;
        frontHandX = (unit.type === 'bazooka' ? 10 : 8) - rack;
        frontHandY = unit.type === 'bazooka' ? 3 : -1;
      }
    }
    this.drawArmIK(ctx, locSX, locSY, frontHandX, frontHandY, 9, 9, 1);

    let muzzleX = 22;

    if (unit.type === 'rifleman') {
      // M1 / Kar98k Rifle with buttstock + spec variants
      // Buttstock
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.lineTo(2, 0);
      ctx.lineTo(2, 3.5);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      // Receiver & body
      ctx.fillRect(2, -1, 10, 3.5);
      if (spec2 === 't2_garand_ace') {
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(-3.5, 2.2, 3, 2.2);
        ctx.fillStyle = blackCol;
      }
      if (spec === 'marksman') {
        // Compact tactical scope + extended barrel
        ctx.fillRect(5, -4, 7.5, 2.2);
        ctx.fillRect(7, -2, 1.2, 1.4);
        ctx.fillRect(10.5, -2, 1.2, 1.4);
        ctx.fillRect(12, -1, 16, 1.9);
        ctx.fillRect(26, -3, 1.4, 2);
        muzzleX = 29;
      } else {
        // Long barrel
        ctx.fillRect(12, -1, 13, 2);
        // Front sight
        ctx.fillRect(22, -3, 1.5, 2);
        // Bayonet blade under muzzle (extra long & gleaming steel for bayonet_charge)
        if (spec === 'bayonet_charge') {
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.moveTo(20, 1.0);
          ctx.lineTo(35, 1.5);
          ctx.lineTo(20, 3.2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = blackCol;
        } else {
          ctx.beginPath();
          ctx.moveTo(21, 1.2);
          ctx.lineTo(29, 1.5);
          ctx.lineTo(21, 2.8);
          ctx.closePath();
          ctx.fill();
        }
        muzzleX = 26;
      }
    } else if (unit.type === 'assault') {
      // Thompson / MP40 Submachine Gun (round Drum Magazine for drum_mag!)
      // Compact stock
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(2, 0);
      ctx.lineTo(2, 3);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
      // Receiver
      ctx.fillRect(2, -1.5, 11, 4);
      // Pistol grip
      ctx.beginPath();
      ctx.moveTo(3, 2.5);
      ctx.lineTo(1.5, 7);
      ctx.lineTo(4, 7);
      ctx.lineTo(5.5, 2.5);
      ctx.closePath();
      ctx.fill();
      if (spec === 'drum_mag') {
        // Classic Thompson circular drum magazine
        ctx.beginPath();
        ctx.arc(10.5, 6.2, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6b7280';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(10.5, 6.2, 2.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = blackCol;
      } else {
        // Iconic long curved SMG magazine
        ctx.beginPath();
        ctx.moveTo(10, 2.5);
        ctx.lineTo(12.5, 2.5);
        ctx.lineTo(14.5, 11);
        ctx.lineTo(11.8, 11.5);
        ctx.closePath();
        ctx.fill();
      }
      // Short barrel + muzzle compensator
      ctx.fillRect(13, -1, spec2 === 't2_bullet_hose' ? 11 : 7, spec2 === 't2_bullet_hose' ? 3.2 : 2.2);
      ctx.fillRect(spec2 === 't2_bullet_hose' ? 23 : 19, -1.8, 2.4, 3.8);
      muzzleX = spec2 === 't2_bullet_hose' ? 26 : 22;
    } else if (unit.type === 'sniper') {
      // Long-barrel Sniper Rifle with optical scope & bipod
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.lineTo(3, 0);
      ctx.lineTo(3, 3.5);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(3, -1, 11, 3.5);
      ctx.fillRect(6, -4.5, 1.5, 3.5);
      ctx.fillRect(11, -4.5, 1.5, 3.5);
      ctx.fillRect(4, -6.5, 11, 2.5);
      if (spec === 'cold_killer' || spec2 === 't2_headhunter') {
        // Subtle scope lens glint (golden halo for t2_headhunter)
        ctx.fillStyle = spec2 === 't2_headhunter' ? '#facc15' : '#fef08a';
        ctx.beginPath();
        ctx.arc(15.2, -5.2, spec2 === 't2_headhunter' ? 2.1 : 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = blackCol;
      }
      // Barrel (heavier + boxy anti-materiel muzzle brake for ap_rounds)
      ctx.fillRect(14, spec === 'ap_rounds' ? -1.2 : -0.8, 18, spec === 'ap_rounds' ? 2.6 : 1.8);
      if (spec === 'ap_rounds') {
        ctx.fillRect(31, -2.5, 3.6, 5.2);
      }
      // Bipod legs
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 1);
      ctx.lineTo(25, 6);
      ctx.moveTo(22, 1);
      ctx.lineTo(19.5, 6);
      ctx.stroke();
      muzzleX = spec === 'ap_rounds' ? 36 : 33;
    } else if (unit.type === 'mg') {
      // Heavy Machine Gun with 3-Stage 3s Tripod Deploy & 1s Pack-Up Animation!
      const mgP = unit.mgDeployProgress !== undefined ? unit.mgDeployProgress : 1;
      const tripodSpread = Math.max(0, Math.min(1, mgP / 0.4));
      const mountProg = Math.max(0, Math.min(1, (mgP - 0.35) / 0.4));
      const beltProg = Math.max(0, Math.min(1, (mgP - 0.72) / 0.28));

      // While mobile or early deploy: carry tilted up on hip/shoulder; lowers onto tripod during Stage 2
      const carryPitch = (1 - mountProg) * -0.44;
      const carryLiftY = (1 - mountProg) * -3.5;

      // 1. Heavy 3-legged Tripod (plants & splays out during Stage 1: 0 -> 0.40)
      if (tripodSpread > 0.04) {
        ctx.save();
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 1.9;
        const topY = 2.5 + (1 - tripodSpread) * 4;
        const footY = 17.5;
        const spreadX = 9.5 * tripodSpread;
        ctx.beginPath();
        // Front leg, center brace leg, rear leg
        ctx.moveTo(14, topY);
        ctx.lineTo(14 + spreadX, footY);
        ctx.moveTo(14, topY);
        ctx.lineTo(14 - spreadX * 0.85, footY);
        ctx.moveTo(14, topY);
        ctx.lineTo(14 + spreadX * 0.12, footY - 1.5);
        ctx.stroke();
        // Pintle cradle
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(12.2, topY - 1.5, 3.6, 3);
        ctx.restore();
      }

      // 2. Grounded Ammo Box & Brass Belt Feeding (Stage 3: 0.72 -> 1.00)
      if (beltProg > 0.05) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, beltProg * 1.4);
        ctx.fillStyle = '#3f4a32';
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 0.9;
        ctx.fillRect(3, 12.5 + (1 - beltProg) * 4, 8, 5);
        ctx.strokeRect(3, 12.5 + (1 - beltProg) * 4, 8, 5);
        // Draping brass ammo belt feeding up into receiver
        ctx.strokeStyle = '#d4a64a';
        ctx.lineWidth = 1.7;
        ctx.setLineDash([2, 1.4]);
        ctx.beginPath();
        ctx.moveTo(7, 13);
        ctx.quadraticCurveTo(9, 10 - beltProg * 3, 7 + beltProg * 3, 13 - beltProg * 10);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 3. MG Receiver & Barrel (rotates smoothly from carry pitch down onto tripod pintle)
      ctx.save();
      ctx.translate(0, carryLiftY);
      ctx.rotate(carryPitch);
      // Folded tripod tucked beneath barrel when mobile
      if (tripodSpread < 0.25) {
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(12, 3);
        ctx.lineTo(25, 4.5);
        ctx.stroke();
      }
      ctx.fillStyle = blackCol;
      ctx.strokeStyle = blackCol;
      ctx.fillRect(-3, -2, 16, 4.5);
      if (spec === 'suppression_lock') {
        ctx.fillRect(13, -1.8, 16, 3.8);
        ctx.fillRect(28, -2.2, 2.2, 4.6);
        ctx.fillRect(2, 2.5, 8, 5.5);
      } else if (spec === 'rapid_deploy') {
        ctx.fillRect(13, -0.8, 15, 2);
        ctx.fillRect(27, -1.5, 1.8, 3.4);
        ctx.beginPath();
        ctx.arc(6, 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(13, -1, 16, 2.4);
        ctx.fillRect(28, -1.8, 2, 4);
        ctx.fillRect(3, 2.5, 6, 5);
      }
      if (spec2 === 't2_incendiary_belt') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(23, -1.3, 6, 2.4);
        ctx.fillStyle = blackCol;
      } else if (spec2 === 't2_fortified_nest') {
        ctx.fillStyle = '#374151';
        ctx.fillRect(13, -7.5, 3, 12);
        ctx.fillStyle = blackCol;
      }
      ctx.restore();
      muzzleX = 30;
    } else if (unit.type === 'bazooka') {
      // Shoulder-mounted Bazooka / Panzerschreck
      ctx.beginPath();
      ctx.moveTo(-16, -4.5);
      ctx.lineTo(-11, -3);
      ctx.lineTo(-11, 3);
      ctx.lineTo(-16, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-11, -3, 34, 6);
      ctx.fillRect(4, 3, 3, 5.5);
      ctx.fillRect(12, 3, 2.5, 4.5);
      ctx.fillRect(20, -5, 2, 2);
      if (spec2 === 't2_thermobaric') {
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(1, -3.5, 2, 7);
        ctx.fillRect(7, -3.5, 2, 7);
        ctx.fillStyle = blackCol;
      }
      if (spec === 'shaped_charge') {
        // Panzerschreck protective blast shield + oversized warhead
        ctx.fillStyle = '#374151';
        ctx.fillRect(10, -8.5, 3.2, 16);
        ctx.fillStyle = spec2 === 't2_tandem_warhead' ? '#ef4444' : '#d4a64a';
        ctx.beginPath();
        ctx.moveTo(23, -3.8);
        ctx.lineTo(31, 0);
        ctx.lineTo(23, 3.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = blackCol;
        muzzleX = 32;
      } else {
        ctx.fillStyle = spec2 === 't2_tandem_warhead' ? '#ef4444' : blackCol;
        ctx.beginPath();
        ctx.moveTo(23, -2.5);
        ctx.lineTo(28, 0);
        ctx.lineTo(23, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = blackCol;
        muzzleX = 29;
      }
    } else if (unit.type === 'flamethrower') {
      // Flamethrower lance + pilot flame tip
      ctx.fillRect(1, -1.5, 22, 3.4);
      ctx.fillRect(4, 2, 3, 5);
      if (spec === 'napalm' || spec2 === 't2_hellfire') {
        // Dual pressurized nozzle + bright blazing pilot flame (blue-white superheated for t2_hellfire)
        ctx.fillRect(20, -3.5, 5, 7);
        ctx.fillStyle = spec2 === 't2_hellfire' ? '#38bdf8' : '#f97316';
        ctx.beginPath();
        ctx.arc(28, 0, spec2 === 't2_hellfire' ? 4.4 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = spec2 === 't2_hellfire' ? '#f0f9ff' : '#fef08a';
        ctx.beginPath();
        ctx.arc(27.5, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
        muzzleX = 29;
      } else {
        ctx.fillRect(21, -2.5, 4, 5);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(27, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        muzzleX = 27;
      }
    } else if (unit.type === 'medic') {
      // Redesigned clean WWII medic field case (no red cross on case; emblem stays only on helmet)
      if (spec === 'adrenaline') {
        // Sleek field stim-injector held forward + compact pouch
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(4, 1, 7, 6);
        // Injector body & glowing green-gold ampoule
        ctx.fillStyle = '#374151';
        ctx.fillRect(10, -2.5, 9, 3.2);
        ctx.fillStyle = '#bef264';
        ctx.fillRect(12, -1.8, 5, 1.8);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(19, -0.9);
        ctx.lineTo(24, -0.9);
        ctx.stroke();
      } else {
        // Clean steel medical case with top handle & latch
        const cw = spec === 'group_heal' ? 12 : 9.5;
        const ch = spec === 'group_heal' ? 8.5 : 7;
        ctx.strokeStyle = blackCol;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(7 + cw / 2, 1, 2.6, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = blackCol;
        ctx.beginPath();
        ctx.roundRect(7, 1, cw, ch, 1.5);
        ctx.fill();
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(7 + cw / 2 - 1.5, 2.2, 3, 1.4);
      }
      muzzleX = 14;
    } else if (unit.type === 'mortar') {
      // Carry mortar tube over shoulder when moving
      if (unit.isMoving) {
        ctx.fillRect(-6, -4, 26, spec === 'heavy_shell' ? 6 : 4.5);
      }
      muzzleX = 16;
    } else if (unit.type === 'officer') {
      const pistolCol = spec2 === 't2_inspiring_fire' ? '#facc15' : blackCol;
      if (spec === 'iron_command') {
        // Officer gleaming cavalry saber + service pistol
        ctx.fillStyle = pistolCol;
        ctx.fillRect(6, -1.5, 10, 3);
        ctx.fillRect(6, 1.5, 3, 4.5);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(8, -2);
        ctx.lineTo(25, -14);
        ctx.stroke();
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(6.5, -4, 3, 3);
      } else {
        // Officer service pistol
        ctx.fillStyle = pistolCol;
        ctx.fillRect(6, -1.5, 11, 3.2);
        ctx.fillRect(6, 1.5, 3.2, 5);
      }
      muzzleX = 18;
    } else if (unit.type === 'conscript') {
      // Old-style wooden bolt-action rifle (compact, no bayonet)
      ctx.beginPath();
      ctx.moveTo(-4, 2.5);
      ctx.lineTo(5, 0);
      ctx.lineTo(5, 3.2);
      ctx.lineTo(-4, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(5, -0.5, 16, 2.1);
      muzzleX = 22;
    } else if (unit.type === 'scout') {
      // Compact M1 Carbine with sling & short barrel
      ctx.beginPath();
      ctx.moveTo(-3, 2);
      ctx.lineTo(4, -0.5);
      ctx.lineTo(4, 3);
      ctx.lineTo(-3, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(4, -0.8, 13, 2.4);
      ctx.fillRect(9, 1.6, 2.5, spec === 'carbine_rapid' ? 7 : 4.5);
      muzzleX = 18;
    } else if (unit.type === 'grenadier') {
      // WWII fragmentation / stick grenade raised during throw animation
      const swing = Math.sin(shootAnim * Math.PI);
      ctx.save();
      ctx.translate(10, -2 - swing * 10);
      ctx.rotate(-0.4 + swing * 1.4);
      ctx.fillStyle = '#3f4a3c';
      ctx.fillRect(-1.5, 0, 3, 7);
      ctx.fillStyle = spec2 === 't2_incendiary_nade' ? '#ef4444' : '#1f2937';
      ctx.beginPath();
      ctx.ellipse(0, -3.5, 3.6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      muzzleX = 14;
    } else if (unit.type === 'at_rifle') {
      // Heavy WWII Anti-Tank Rifle (extra long barrel + heavy muzzle brake + bipod)
      const isHeavyCal = spec2 === 't2_heavy_caliber';
      const barrelLen = isHeavyCal ? 35 : 29;
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.lineTo(4, 0);
      ctx.lineTo(4, 3.8);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(4, -1.2, barrelLen, isHeavyCal ? 3.4 : 2.8);
      if (spec === 'bipod_brace') {
        // Canvas dust-cloth wrap on barrel
        ctx.fillStyle = '#5c5346';
        ctx.fillRect(10, -2, 9, 4.2);
      }
      if (spec2 === 't2_armor_cracker') {
        // 3 golden anti-tank kill rings painted on barrel
        ctx.fillStyle = '#facc15';
        ctx.fillRect(15, -1.5, 1.6, 3.4);
        ctx.fillRect(18, -1.5, 1.6, 3.4);
        ctx.fillRect(21, -1.5, 1.6, 3.4);
      }
      const brakeX = 3 + barrelLen;
      const brakeW = spec === 'tungsten_core' ? 6.2 : 4.2;
      ctx.fillStyle = spec2 === 't2_armor_cracker' ? '#d4a64a' : blackCol;
      ctx.fillRect(brakeX, -2.8, brakeW, 6);
      ctx.strokeStyle = blackCol;
      ctx.lineWidth = spec === 'bipod_brace' ? 2.2 : 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 1.4);
      ctx.lineTo(25.5, 7.5);
      ctx.moveTo(22, 1.4);
      ctx.lineTo(18.5, 7.5);
      ctx.stroke();
      muzzleX = brakeX + brakeW + 1;
    } else if (unit.type === 'bugler') {
      // Gleaming WWII Brass Military Bugle Horn
      const hornCol = spec2 === 't2_golden_bugle' ? '#fde047' : '#d4a64a';
      ctx.fillStyle = hornCol;
      ctx.strokeStyle = hornCol;
      ctx.beginPath();
      ctx.moveTo(5, -1);
      ctx.lineTo(17, -2.2);
      ctx.lineTo(24, -6.5);
      ctx.lineTo(24, 3.5);
      ctx.lineTo(17, 0.5);
      ctx.lineTo(5, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(13, 2.5, 4.5, 2.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (spec === 'charge_horn') {
        // Red ceremonial tassel hanging from bugle
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(16, 2, 2.2, 5.5);
      }
      if (spec2 === 't2_golden_bugle') {
        // Golden bell glint highlight
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(23.5, -2.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      muzzleX = 24;
    } else if (unit.type === 'shotgunner') {
      // Chunky M1897 Trench Shotgun with heat-shield barrel, under-tube & trench bayonet
      ctx.beginPath();
      ctx.moveTo(-4, 2.5);
      ctx.lineTo(5, 0);
      ctx.lineTo(5, 3.6);
      ctx.lineTo(-4, 5.8);
      ctx.closePath();
      ctx.fill();
      // Thick heat-shield barrel & under-barrel tubular magazine
      ctx.fillRect(5, -1.6, 18, 3.2);
      ctx.fillRect(7, 1.8, 12, 1.9);
      if (spec === 'buckshot_wall') {
        ctx.fillRect(22, -2.4, 3, 4.8);
      }
      // Trench bayonet under muzzle
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(19, 1.6, spec === 'trench_sweeper' ? 10 : 6.5, 1.3);
      if (spec2 === 't2_dragons_breath') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(24.5, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      muzzleX = 25;
    } else if (unit.type === 'radio_op') {
      // Compact carbine / service pistol
      ctx.fillRect(5, -1.2, 12, 2.8);
      ctx.fillRect(5, 1.6, 3, 4.4);
      muzzleX = 18;
    } else if (unit.type === 'commando') {
      // Silenced Sten Mk II(S) SMG with cylindrical suppressor & side magazine
      ctx.fillRect(-2, -1, 13, 3.2);
      ctx.fillRect(4, 2.2, 3, 5.2);
      ctx.fillStyle = '#334155';
      const supLen = spec === 'silent_assassin' ? 15 : 11;
      ctx.fillRect(11, -1.5, supLen, 3.6);
      if (spec === 'silent_assassin') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(11 + supLen - 2, -1.5, 2, 3.6);
      }
      muzzleX = 12 + supLen;
    }

    if (unit.fireFlash > 0) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(muzzleX + 3, 0, unit.type === 'bazooka' ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (unit.bayonetAnim > 0.2) {
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, 1.5);
      ctx.lineTo(36, 1.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawVictoryFieldMarkers(ctx, groundY, state) {
    if (!state || state.isEndless || state.isTutorial) return;
    const mode = state.victoryMode;
    const t = state.time || 0;

    // 1. Breakthrough Mode: Glowing Red-Gold Extraction Line across the right flank!
    if (mode === 'breakthrough') {
      const lx = state.breakthroughLineX || window.WWIIStick.CONFIG.ENEMY_BUNKER_X - 120;
      const pulse = 0.65 + 0.35 * Math.sin(t * 5);
      ctx.save();
      const grad = ctx.createLinearGradient(lx - 18, 0, lx + 18, 0);
      grad.addColorStop(0, 'rgba(74, 222, 128, 0)');
      grad.addColorStop(0.5, `rgba(74, 222, 128, ${(0.28 * pulse).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(lx - 18, groundY - 95, 36, 175);

      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.85 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(lx, groundY - 78);
      ctx.lineTo(lx, groundY + 78);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(12, 22, 16, 0.88)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(lx - 48, groundY - 104, 96, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86efac';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏃 突圍接應線 ▸', lx, groundY - 89);
      ctx.restore();
    }

    // 2. Assassinate Mode: Pulsing Crimson Crosshair & Overhead Tag on every living HVT!
    if (mode === 'assassinate') {
      for (const u of state.units) {
        if (!u.isHvt || u.hp <= 0) continue;
        const ux = u.x;
        const uy = groundY + (u.zOffset || 24) - (u.type === 'tank' ? 68 : 66);
        const pulse = 1 + Math.sin(t * 7) * 0.14;
        ctx.save();
        // Ground target ring
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(ux, groundY + (u.zOffset || 24) + 2, 22 * pulse, 6.5 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Overhead pulsing crimson crosshair + label
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ux, uy, 10 * pulse, 0, Math.PI * 2);
        ctx.moveTo(ux - 14 * pulse, uy);
        ctx.lineTo(ux + 14 * pulse, uy);
        ctx.moveTo(ux, uy - 14 * pulse);
        ctx.lineTo(ux, uy + 14 * pulse);
        ctx.stroke();

        ctx.fillStyle = 'rgba(127, 29, 29, 0.92)';
        ctx.beginPath();
        ctx.roundRect(ux - 38, uy - 29, 76, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🎯 斬首目標', ux, uy - 18);
        ctx.restore();
      }
    }
  }

  drawDefendMarker(ctx, groundY, state) {
    if (state.isEndless || state.stance !== 'defend' || state.defendX === null) return;
    const x = state.defendX;
    const pulse = 0.65 + Math.sin(state.time * 5) * 0.25;

    ctx.save();
    // Tactical perimeter ring
    ctx.strokeStyle = `rgba(74, 144, 226, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(x, groundY + 14, 52, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rally stake & blue pennant
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, groundY + 14);
    ctx.lineTo(x, groundY - 62);
    ctx.stroke();

    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(x, groundY - 62);
    ctx.lineTo(x + 32, groundY - 53);
    ctx.lineTo(x, groundY - 44);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#dbeafe';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🛡️ 防守集結點', x, groundY - 68);
    ctx.restore();
  }

  drawDynamicCraters(ctx, groundY, craters, cameraX, width) {
    if (!craters || craters.length === 0) return;
    for (const c of craters) {
      if (c.x < cameraX - 80 || c.x > cameraX + width + 80) continue;
      const cy = groundY + c.zOffset;
      ctx.save();
      ctx.fillStyle = '#191410';
      ctx.beginPath();
      ctx.ellipse(c.x, cy, c.r, c.r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a4e3d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(c.x, cy - 1, c.r + 2, c.r * 0.25, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawWrecks(ctx, groundY, wrecks, cameraX, width, time) {
    if (!wrecks || wrecks.length === 0) return;
    for (const w of wrecks) {
      if (w.x < cameraX - 100 || w.x > cameraX + width + 100) continue;
      const alpha = Math.min(1, w.ttl / 2.2);
      const depthScale = 0.94 + ((w.zOffset - 12) / 68) * 0.1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(w.x, groundY + w.zOffset);
      ctx.scale(depthScale, depthScale);

      // Charred treads & hull
      ctx.fillStyle = '#121211';
      ctx.beginPath();
      ctx.roundRect(-40, -16, 80, 16, 6);
      ctx.fill();
      ctx.fillStyle = '#1f1e1c';
      ctx.beginPath();
      ctx.moveTo(-42, -14);
      ctx.lineTo(-34, -30);
      ctx.lineTo(36, -30);
      ctx.lineTo(42, -14);
      ctx.closePath();
      ctx.fill();

      // Blown-out tilted turret
      ctx.save();
      ctx.translate(2, -32);
      ctx.rotate(w.facing * -0.18);
      ctx.fillStyle = '#161615';
      ctx.beginPath();
      ctx.roundRect(-19, -15, 38, 15, 5);
      ctx.fill();
      ctx.strokeStyle = '#121211';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w.facing * 14, -7);
      ctx.lineTo(w.facing * 48, 2);
      ctx.stroke();
      ctx.restore();

      // Flickering internal fire glow
      if (w.ttl > 2) {
        const flicker = 0.65 + Math.sin(time * 18 + w.x) * 0.35;
        ctx.fillStyle = `rgba(249, 115, 22, ${0.75 * flicker})`;
        ctx.beginPath();
        ctx.arc(0, -30, 8 + flicker * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(253, 224, 71, ${0.8 * flicker})`;
        ctx.beginPath();
        ctx.arc(0, -29, 4 + flicker * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawTank(ctx, unit, groundY, isControlled, time = 0) {
    if (
      unit.skinId &&
      window.WWIIStick.SkinRenderer &&
      typeof window.WWIIStick.SkinRenderer.drawTankSkin === 'function' &&
      window.WWIIStick.SkinRenderer.drawTankSkin(ctx, unit, groundY, time)
    ) {
      return;
    }
    const dir = unit.facing;
    const isAlly = unit.faction === 'ally';
    const hullCol = unit.hitFlash > 0 ? '#52525b' : isAlly ? '#3c4a35' : '#3a3d42';
    const darkCol = isAlly ? '#283323' : '#26282c';
    const shootAnim = unit.shootAnim || 0;
    const recoil = shootAnim * -dir * 7.5;
    const engineBounce = unit.isMoving ? Math.sin(time * 24 + unit.animSeed) * 1.1 : 0;
    const hullPitch = shootAnim * -dir * 0.05;

    const z = unit.zOffset || 28;
    const bossScale = unit.bossType === 'maus_boss' ? 1.48 : unit.bossType === 'tiger_boss' ? 1.28 : 1;
    const depthScale = (0.94 + ((z - 12) / 68) * 0.1) * bossScale;

    ctx.save();
    ctx.translate(unit.x, groundY + z);
    ctx.scale(depthScale, depthScale);

    if (unit.isBoss) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 2, 52, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isControlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 2, 48, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 44, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Treads with animated moving cleats
    ctx.fillStyle = '#141514';
    ctx.beginPath();
    ctx.roundRect(-40, -18, 80, 18, 8);
    ctx.fill();

    // Rolling tread cleat ticks
    ctx.fillStyle = '#2d302c';
    const treadShift = ((unit.runPhase || 0) * 6 * dir) % 10;
    for (let tx = -32 + treadShift; tx <= 32; tx += 10) {
      ctx.fillRect(tx, -19, 3, 2);
      ctx.fillRect(tx, -1, 3, 2);
    }

    // Road wheels with rotating spokes
    const wheelAngle = (unit.runPhase || 0) * 1.6 * dir;
    for (let wx = -28; wx <= 28; wx += 14) {
      ctx.fillStyle = '#383b37';
      ctx.beginPath();
      ctx.arc(wx, -9, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1e1b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(wheelAngle) * 4.5, -9 + Math.sin(wheelAngle) * 4.5);
      ctx.lineTo(wx - Math.cos(wheelAngle) * 4.5, -9 - Math.sin(wheelAngle) * 4.5);
      ctx.stroke();
    }

    const spec = unit.vetSpec || null;
    const spec2 = unit.vetSpec2 || null;

    // Upper Hull + Turret with engine bounce & cannon recoil pitch
    ctx.save();
    ctx.translate(0, engineBounce);
    ctx.rotate(hullPitch);

    // Sloped armored hull
    ctx.fillStyle = hullCol;
    ctx.strokeStyle = '#141614';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-42, -16);
    ctx.lineTo(-34, -32);
    ctx.lineTo(36, -32);
    ctx.lineTo(42, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Composite Armor Spec: Side armor skirts (Schürzen) + reinforced glacis plate
    if (spec === 'composite_armor') {
      ctx.fillStyle = darkCol;
      ctx.strokeStyle = '#111311';
      ctx.lineWidth = 1.5;
      for (let sx = -32; sx <= 20; sx += 18) {
        ctx.fillRect(sx, -17, 16, 9);
        ctx.strokeRect(sx, -17, 16, 9);
      }
      // Bolted front glacis shield
      ctx.strokeStyle = '#849678';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(dir > 0 ? 36 : -34, -31);
      ctx.lineTo(dir > 0 ? 43 : -43, -15);
      ctx.stroke();
    }

    // Lv.5 Heavy Hull golden armor trim stripe
    if (spec2 === 't2_heavy_hull') {
      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-34, -30);
      ctx.lineTo(36, -30);
      ctx.stroke();
    }

    // Rear exhaust pipe
    ctx.fillStyle = '#232622';
    ctx.fillRect(dir > 0 ? -42 : 34, -27, 8, 4);

    // Turret
    ctx.fillStyle = darkCol;
    ctx.strokeStyle = '#141614';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-20, -48, 40, 17, 6);
    ctx.fill();
    ctx.stroke();

    if (spec === 'he_cannon') {
      // Commander cupola hatch on turret
      ctx.fillStyle = hullCol;
      ctx.fillRect(-10, -53, 14, 5);
      ctx.strokeRect(-10, -53, 14, 5);
    }

    // Cannon barrel (extended heavy barrel + muzzle brake for he_cannon / tiger_boss / maus_boss)
    const isHeavyBarrel = spec === 'he_cannon' || unit.isBoss;
    const barrelLen = unit.bossType === 'maus_boss' ? 74 : isHeavyBarrel ? 66 : 56;
    ctx.strokeStyle = '#181a18';
    ctx.lineWidth = unit.bossType === 'maus_boss' ? 8.5 : isHeavyBarrel ? 7 : 6;
    ctx.beginPath();
    ctx.moveTo(dir * 16 + recoil, -40);
    ctx.lineTo(dir * barrelLen + recoil, -42);
    ctx.stroke();

    // Lv.5 Ace Crew: 3 victory kill-rings painted on cannon barrel
    if (spec2 === 't2_ace_crew') {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      for (let r = 0; r < 3; r++) {
        const rx = dir * (28 + r * 6) + recoil;
        ctx.beginPath();
        ctx.moveTo(rx, -44.5);
        ctx.lineTo(rx, -37.5);
        ctx.stroke();
      }
    }

    if (isHeavyBarrel) {
      ctx.fillStyle = '#111311';
      ctx.fillRect(dir * (barrelLen - 2) + recoil - (dir > 0 ? 0 : 7), -46.5, 7, 9);
    }

    if (unit.fireFlash > 0) {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(dir * (barrelLen + 4) + recoil, -42, isHeavyBarrel ? 14 : 11, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = unit.isBoss ? '#facc15' : 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.isBoss ? '☠️' : isAlly ? '★' : '✚', 0, -20);
    ctx.restore();

    const bw = unit.isBoss ? 78 : 64;
    const ratio = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-bw / 2, -62, bw, 5);
    ctx.fillStyle = unit.isBoss ? '#dc2626' : isAlly ? '#4a90e2' : '#ef4444';
    ctx.fillRect(-bw / 2, -62, bw * ratio, 5);

    if (unit.isBoss) {
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☠️ BOSS', 0, -66);
    } else if (isAlly && unit.vetRank >= 2) {
      const rankObj = window.WWIIStick.VETERAN_RANKS[unit.vetRank - 1];
      if (rankObj && rankObj.badge) {
        ctx.fillStyle = unit.vetRank >= 5 ? '#fde047' : '#d4a64a';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(rankObj.badge, 0, -66);
      }
    }

    ctx.restore();
  }

  drawProjectiles(ctx, projectiles) {
    for (const p of projectiles) {
      ctx.save();
      const sid = p.skinId;
      if (sid === 'white_death') {
        // Dimension 3 SSR Tracer: Arctic Cyan Frost Streak
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.95)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.048, p.y - p.vy * 0.048);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028);
        ctx.stroke();
      } else if (sid === 'ger_tiger_007') {
        // Dimension 3 SSR Tracer: 88mm KwK 36 Gold-White Heavy Armor-Piercing Shell!
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.042, p.y - p.vy * 0.042);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (sid === 'soviet_ptrd') {
        // Dimension 3 SSR Tracer: Thick Gold-Red 14.5mm AP Sabot Beam
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else if (sid === 'sas_phantom') {
        // Dimension 3 SSR Tracer: Razor-thin Stealth Cyan Suppressed Streak
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else if (sid === 'ija_elite' || sid === 'soviet_ppsh' || sid === 'ger_officer') {
        // Dimension 3 SSR Tracer: Crisp Gold-Crimson / Silver-Gold Elite Tracer
        ctx.strokeStyle = sid === 'ger_officer' ? '#e2e8f0' : sid === 'ija_elite' ? '#fca5a5' : '#fb923c';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.018, p.y - p.vy * 0.018);
        ctx.stroke();
      } else if (p.type === 'bullet' || p.type === 'smg') {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
        ctx.stroke();
      } else if (p.type === 'sniper') {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        ctx.stroke();
      } else if (p.type === 'rocket') {
        ctx.fillStyle = '#d1d5db';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(p.x - Math.sign(p.vx) * 6, p.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'shell' || p.type === 'artillery') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.type === 'artillery' ? 6 : 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, texts) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      if (ft.isBubble) {
        ctx.font = 'bold 11px sans-serif';
        const tw = ctx.measureText(ft.text).width + 14;
        const bh = 20;
        const bx = ft.x - tw / 2;
        const by = ft.y - bh;
        ctx.fillStyle = 'rgba(15, 20, 18, 0.9)';
        ctx.strokeStyle = ft.color || '#facc15';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, bh, 8);
        ctx.fill();
        ctx.stroke();
        // Speech bubble pointer tail
        ctx.beginPath();
        ctx.moveTo(ft.x - 4, by + bh);
        ctx.lineTo(ft.x, by + bh + 5);
        ctx.lineTo(ft.x + 4, by + bh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(ft.text, ft.x, by + 14);
      } else {
        ctx.font = ft.big ? 'bold 16px sans-serif' : 'bold 12px sans-serif';
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
    }
    ctx.restore();
  }

  drawMinimap(ctx, canvasWidth, state) {
    const mw = 230;
    const mh = 34;
    const mx = canvasWidth - mw - 14;
    const my = 12;
    this.minimapRect = { x: mx, y: my, w: mw, h: mh };

    const worldW = window.WWIIStick.CONFIG.WORLD_WIDTH;

    ctx.save();
    ctx.fillStyle = 'rgba(14, 18, 15, 0.85)';
    ctx.strokeStyle = '#475449';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Trenches on minimap
    if (state.trenches) {
      ctx.fillStyle = '#5c4b34';
      for (const t of state.trenches) {
        const tx = mx + ((t.x - t.halfWidth) / worldW) * mw;
        const tw = Math.max(4, ((t.halfWidth * 2) / worldW) * mw);
        ctx.fillRect(tx, my + mh - 7, tw, 4);
      }
    }

    // Defend rally point marker on minimap
    if (state.stance === 'defend' && state.defendX !== null) {
      const dx = mx + (state.defendX / worldW) * mw;
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.arc(dx, my + 7, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const flag of state.flags) {
      const fx = mx + (flag.x / worldW) * mw;
      ctx.fillStyle = flag.owner === 'ally' ? '#4a90e2' : flag.owner === 'enemy' ? '#ef4444' : '#9ca3af';
      ctx.fillRect(fx - 2, my + 5, 4, mh - 10);
    }

    for (const u of state.units) {
      const ux = mx + (u.x / worldW) * mw;
      ctx.fillStyle = u.id === state.controlledUnitId ? '#fde047' : u.faction === 'ally' ? '#7bb6ff' : '#ff7b7b';
      const sz = u.type === 'tank' || u.id === state.controlledUnitId ? 4 : 2.5;
      ctx.fillRect(ux - sz / 2, my + mh / 2 - sz / 2, sz, sz);
    }

    const vx = mx + (state.cameraX / worldW) * mw;
    const vw = Math.min(mw, (canvasWidth / worldW) * mw);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx, my + 2, vw, mh - 4);
    ctx.restore();
  }

  drawManualReticle(ctx, state) {
    if (state.isStealth) return;
    if (!state.controlledUnitId || state.mouseScreenX === null || state.mouseScreenX === undefined) return;
    const x = state.mouseScreenX;
    const y = state.mouseScreenY;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.moveTo(x - 16, y);
    ctx.lineTo(x - 6, y);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 16, y);
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x, y - 6);
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y + 16);
    ctx.stroke();
    ctx.restore();
  }
}

window.WWIIStick.BattlefieldRenderer = BattlefieldRenderer;
