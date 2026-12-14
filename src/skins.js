window.WWIIStick = window.WWIIStick || {};

/**
 * High-Detail Historical Unit Skin Renderer (Scheme 1: Pure Cosmetics + Bespoke Animations)
 * Strictly obeys Art Invariants: uniform scale, 60FPS pure Canvas 2D vector layering.
 */
window.WWIIStick.SkinRenderer = {
  /**
   * Returns true if the skin is a Collector (SSR) tier subject to the 5-Dimension SSR Standard.
   */
  isSsrSkin(skinId) {
    return (
      skinId === 'ija_elite' ||
      skinId === 'white_death' ||
      skinId === 'soviet_ppsh' ||
      skinId === 'ger_officer' ||
      skinId === 'obsidian_flamer' ||
      skinId === 'sas_phantom' ||
      skinId === 'scottish_piper' ||
      skinId === 'soviet_ptrd' ||
      skinId === 'ger_tiger_007'
    );
  },

  /**
   * Dimension 1 (SSR Locomotion & Body Language):
   * Overrides torsoLeanDelta, strideMult, kneeLiftMult, and runBobMult per SSR skin.
   */
  getLocomotionProfile(unit, time) {
    const sid = unit && unit.skinId;
    if (!sid || !this.isSsrSkin(sid)) return null;
    const isMoving = !!unit.isMoving;
    if (sid === 'sas_phantom') {
      return { torsoLeanDelta: isMoving ? 0.24 : 0.08, strideMult: 1.2, kneeLiftMult: 0.9, runBobMult: 0.42 };
    }
    if (sid === 'scottish_piper') {
      // Proud upright Highland goose-step (never hunches!)
      return { torsoLeanDelta: isMoving ? -0.22 : -0.08, strideMult: 0.95, kneeLiftMult: 1.75, runBobMult: 1.15 };
    }
    if (sid === 'obsidian_flamer') {
      // Heavy armored dreadnought stomp
      return { torsoLeanDelta: isMoving ? 0.1 : 0.04, strideMult: 0.84, kneeLiftMult: 1.1, runBobMult: 1.38 };
    }
    if (sid === 'ger_officer') {
      // Dignified parade officer stride
      return { torsoLeanDelta: isMoving ? -0.15 : -0.06, strideMult: 0.96, kneeLiftMult: 1.22, runBobMult: 0.85 };
    }
    if (sid === 'ija_elite') {
      // Low iaido katana-charge lean when blade is drawn or sprinting
      const drawn = (unit.katanaDrawnTimer || 0) > 0.02 || (unit.katanaSlashAnim || 0) > 0.02 || unit._previewMelee;
      return { torsoLeanDelta: drawn ? 0.24 : isMoving ? 0.08 : 0, strideMult: drawn ? 1.24 : 1.05, kneeLiftMult: 1.1, runBobMult: 0.88 };
    }
    if (sid === 'white_death') {
      // Low gliding snow-hunter stride
      return { torsoLeanDelta: isMoving ? 0.14 : 0, strideMult: 1.04, kneeLiftMult: 0.78, runBobMult: 0.5 };
    }
    if (sid === 'soviet_ppsh') {
      // Aggressive forward Red Army rush
      return { torsoLeanDelta: isMoving ? 0.16 : 0.04, strideMult: 1.14, kneeLiftMult: 1.15, runBobMult: 1.05 };
    }
    if (sid === 'soviet_ptrd') {
      // Heavy anti-tank braced trudge
      return { torsoLeanDelta: isMoving ? 0.09 : 0, strideMult: 0.88, kneeLiftMult: 0.95, runBobMult: 1.25 };
    }
    return null;
  },

  /**
   * Dimensions 1 (Movement Trails), 2 (Periodic Idle Personality Quirk), & 4 (Spawn Arrival VFX)
   * Rendered for all 8 Collector SSR skins in both live combat and Barracks/Pass Showcase!
   */
  drawIdleAndAuraOverlays(ctx, unit, pose) {
    const sid = unit && unit.skinId;
    if (!sid || !this.isSsrSkin(sid)) return;
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, time, shootAnim, isMoving } = pose;
    const t = (time || 0) + (unit.animSeed || 0);

    ctx.save();

    // --- DIMENSION 4: SPAWN ARRIVAL SIGNATURE VFX (0.72s when leaving bunker) ---
    const spT = unit.spawnFxTimer || 0;
    if (spT > 0.01) {
      const p = 1 - Math.min(1, spT / 0.72); // 0 -> 1
      const fade = 1 - p;
      ctx.save();
      if (sid === 'sas_phantom') {
        // Tactical black-cyan smoke veil burst
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + p * 1.4;
          const r = 6 + p * 18;
          ctx.fillStyle = `rgba(30, 41, 59, ${(fade * 0.75).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(hipX + Math.cos(ang) * r, hipY - 8 + Math.sin(ang) * r * 0.55, 8 + p * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = `rgba(34, 211, 238, ${(fade * 0.85).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hipX, hipY - 12, 8 + p * 24, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sid === 'scottish_piper') {
        // Expanding golden sound-wave ring + floating music notes
        ctx.strokeStyle = `rgba(250, 204, 21, ${(fade * 0.9).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(hipX, 0, 12 + p * 34, 4 + p * 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(254, 240, 138, ${fade.toFixed(2)})`;
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('♪', shoulderX + dir * (10 + p * 14), shoulderY - 12 - p * 18);
        ctx.fillText('♫', shoulderX - dir * (6 + p * 10), shoulderY - 18 - p * 22);
      } else if (sid === 'ger_officer') {
        // Golden command pillar & star-burst overhead
        ctx.fillStyle = `rgba(250, 204, 21, ${(fade * 0.28).toFixed(2)})`;
        ctx.fillRect(hipX - 10, headY - 38, 20, 60);
        ctx.strokeStyle = `rgba(254, 240, 138, ${fade.toFixed(2)})`;
        ctx.lineWidth = 1.6;
        const r = 6 + p * 18;
        ctx.beginPath();
        ctx.moveTo(headX - r, headY - 18);
        ctx.lineTo(headX + r, headY - 18);
        ctx.moveTo(headX, headY - 18 - r);
        ctx.lineTo(headX, headY - 18 + r);
        ctx.stroke();
      } else if (sid === 'obsidian_flamer') {
        // Orange-blue ignition ring at boots + rising sparks
        ctx.strokeStyle = `rgba(249, 115, 22, ${fade.toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(hipX, 0, 10 + p * 28, 4 + p * 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(56, 189, 248, ${(fade * 0.85).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(hipX, 0, 6 + p * 18, 2.5 + p * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sid === 'white_death') {
        // Swirling arctic snow-mist ring
        ctx.strokeStyle = `rgba(186, 230, 253, ${(fade * 0.9).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(hipX, hipY - 10, 8 + p * 24, p * 4, p * 4 + Math.PI * 1.4);
        ctx.stroke();
      } else if (sid === 'ija_elite') {
        // Crimson-white iaido cross-flash
        ctx.strokeStyle = `rgba(248, 113, 113, ${fade.toFixed(2)})`;
        ctx.lineWidth = 2.2;
        const s = 10 + p * 18;
        ctx.beginPath();
        ctx.moveTo(shoulderX - s, shoulderY - s * 0.6);
        ctx.lineTo(shoulderX + s, shoulderY + s * 0.6);
        ctx.moveTo(shoulderX + s * 0.7, shoulderY - s * 0.7);
        ctx.lineTo(shoulderX - s * 0.7, shoulderY + s * 0.7);
        ctx.stroke();
      } else if (sid === 'soviet_ppsh') {
        // Crimson Red Star rally ring
        ctx.strokeStyle = `rgba(239, 68, 68, ${fade.toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(hipX, 0, 10 + p * 26, 3.5 + p * 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sid === 'soviet_ptrd') {
        // Heavy anti-tank ground dust ring + golden AP glint
        ctx.strokeStyle = `rgba(250, 204, 21, ${(fade * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(hipX, 0, 12 + p * 30, 4 + p * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // --- DIMENSION 1: SIGNATURE MOVEMENT TRAILS & AFTERIMAGES ---
    if (isMoving) {
      if (sid === 'sas_phantom') {
        // Twin fading dark-cyan stealth afterimages trailing behind!
        for (let g = 1; g <= 2; g++) {
          const ox = -dir * g * 8.5;
          ctx.fillStyle = `rgba(15, 23, 42, ${(0.34 - g * 0.11).toFixed(2)})`;
          ctx.strokeStyle = `rgba(34, 211, 238, ${(0.38 - g * 0.12).toFixed(2)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(headX + ox, headY, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(shoulderX + ox, shoulderY);
          ctx.lineTo(hipX + ox, hipY);
          ctx.stroke();
        }
      } else if (sid === 'obsidian_flamer') {
        // Rising orange-gold embers at heavy boots
        for (let e = 0; e < 3; e++) {
          const ep = (t * 2.4 + e * 0.33) % 1;
          ctx.fillStyle = `rgba(251, 146, 60, ${(1 - ep).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(hipX - dir * (4 + ep * 12), -2 - ep * 14, 1.8 * (1 - ep * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (sid === 'white_death') {
        // Drifting icy snow crystals behind cloak
        for (let s = 0; s < 3; s++) {
          const sp = (t * 1.9 + s * 0.33) % 1;
          ctx.fillStyle = `rgba(224, 242, 254, ${(0.85 * (1 - sp)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(hipX - dir * (5 + sp * 15), hipY - 6 - sp * 10 + Math.sin(t * 5 + s) * 2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (sid === 'scottish_piper') {
        // Floating golden musical notes drifting behind bagpipe
        const np = (t * 1.3) % 1;
        ctx.fillStyle = `rgba(253, 224, 71, ${(1 - np).toFixed(2)})`;
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(np < 0.5 ? '♪' : '♫', shoulderX - dir * (8 + np * 14), shoulderY - 14 - np * 14);
      }
    }

    // Note: Dimension 2 (Idle Quirks) is now integrated directly into drawSsrHolsteredOrDrawing()
    // so every SSR properly holsters its main weapon while performing its signature idle action!

    ctx.restore();
  },

  /**
   * Returns true if the skin replaces the default helmet/headgear.
   */
  replacesHelmet(skinId) {
    return (
      skinId === 'ija_elite' ||
      skinId === 'white_death' ||
      skinId === 'soviet_ppsh' ||
      skinId === 'us_101st' ||
      skinId === 'uk_bren' ||
      skinId === 'ger_officer' ||
      skinId === 'usmc_trench' ||
      skinId === 'ger_panzerschreck' ||
      skinId === 'obsidian_flamer' ||
      skinId === 'fr_legion' ||
      skinId === 'uk_desert_rat' ||
      skinId === 'sas_phantom' ||
      skinId === 'us_hacksaw_medic' ||
      skinId === 'ija_knee_mortar' ||
      skinId === 'scottish_piper' ||
      skinId === 'roc_german_div' ||
      skinId === 'us_seabees' ||
      skinId === 'ger_grenadier' ||
      skinId === 'soviet_ptrd' ||
      skinId === 'us_windtalker'
    );
  },

  /**
   * Draws a uniform tunic/coat rotated cleanly along the stickman's actual spine vector
   * (hipX, hipY) -> (shoulderX, shoulderY), so forward lean / kneeling / sprinting NEVER exposes the black torso!
   * Inside optional `detailsFn(ctx, spineLen)`, local (0, 0) is hip and (0, -spineLen) is shoulder.
   */
  drawAlignedTunic(ctx, pose, halfW, extraBottom, fill, stroke, radius = 2.0, detailsFn = null) {
    const { hipX, hipY, shoulderX, shoulderY } = pose;
    const dx = shoulderX - hipX;
    const dy = shoulderY - hipY;
    const spineLen = Math.max(8, Math.hypot(dx, dy));
    const leanAngle = Math.atan2(dx, -dy);

    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(leanAngle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.08;
    ctx.beginPath();
    ctx.roundRect(-halfW, -spineLen - 1.5, halfW * 2, spineLen + 1.5 + extraBottom, radius);
    ctx.fill();
    ctx.stroke();
    if (detailsFn) detailsFn(ctx, spineLen);
    ctx.restore();
  },

  /**
   * Draws bespoke historical uniform, gear, puttees, cloaks, pouches, and headgear
   * layered cleanly onto the stickman's live pose.
   */
  drawUniformOverlay(ctx, unit, pose) {
    const skinId = unit.skinId;
    if (!skinId) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (skinId === 'ija_elite') {
      this.drawIjaEliteUniform(ctx, unit, pose);
    } else if (skinId === 'white_death') {
      this.drawWhiteDeathUniform(ctx, unit, pose);
    } else if (skinId === 'soviet_ppsh') {
      this.drawSovietPpshUniform(ctx, unit, pose);
    } else if (skinId === 'us_101st') {
      this.drawUs101stUniform(ctx, unit, pose);
    } else if (skinId === 'uk_bren') {
      this.drawUkBrenUniform(ctx, unit, pose);
    } else if (skinId === 'ger_officer') {
      this.drawGerOfficerUniform(ctx, unit, pose);
    } else if (skinId === 'usmc_trench') {
      this.drawUsmcTrenchUniform(ctx, unit, pose);
    } else if (skinId === 'ger_panzerschreck') {
      this.drawGerPanzerschreckUniform(ctx, unit, pose);
    } else if (skinId === 'obsidian_flamer') {
      this.drawObsidianFlamerUniform(ctx, unit, pose);
    } else if (skinId === 'fr_legion') {
      this.drawFrLegionUniform(ctx, unit, pose);
    } else if (skinId === 'uk_desert_rat') {
      this.drawUkDesertRatUniform(ctx, unit, pose);
    } else if (skinId === 'sas_phantom') {
      this.drawSasPhantomUniform(ctx, unit, pose);
    } else if (skinId === 'us_hacksaw_medic') {
      this.drawUsHacksawMedicUniform(ctx, unit, pose);
    } else if (skinId === 'ija_knee_mortar') {
      this.drawIjaKneeMortarUniform(ctx, unit, pose);
    } else if (skinId === 'scottish_piper') {
      this.drawScottishPiperUniform(ctx, unit, pose);
    } else if (skinId === 'roc_german_div') {
      this.drawRocGermanDivUniform(ctx, unit, pose);
    } else if (skinId === 'us_seabees') {
      this.drawUsSeabeesUniform(ctx, unit, pose);
    } else if (skinId === 'ger_grenadier') {
      this.drawGerGrenadierUniform(ctx, unit, pose);
    } else if (skinId === 'soviet_ptrd') {
      this.drawSovietPtrdUniform(ctx, unit, pose);
    } else if (skinId === 'us_windtalker') {
      this.drawUsWindtalkerUniform(ctx, unit, pose);
    }

    ctx.restore();
  },

  drawIjaEliteUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, time, isMoving, runPhase } = pose;
    const flapSway = Math.sin(time * (isMoving ? 11 : 3.2) + (unit.animSeed || 0)) * (isMoving ? 3.2 : 1.1);

    // 1. Khaki Type 98 Tunic (土黃九八式軍服軀幹輪廓)
    ctx.strokeStyle = '#9b8953';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY + 1);
    ctx.lineTo(shoulderX, shoulderY + 1);
    ctx.stroke();

    // Tunic subtle shadow rim & collar tab (領章紅條)
    ctx.strokeStyle = '#6f6137';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hipX - dir * 2.4, hipY + 1);
    ctx.lineTo(shoulderX - dir * 2.4, shoulderY + 1);
    ctx.stroke();

    // Red Imperial Collar Rank Tab (九八式紅領章)
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(shoulderX + dir * 0.5 - 1.5, shoulderY - 1.5, 3.2, 2.2);

    // 2. Cross-body Leather Straps & Rear Canteen/Mess Tin (斜背皮帶＋飯盒水壺)
    ctx.strokeStyle = '#4a2e16';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(shoulderX - dir * 2.5, shoulderY);
    ctx.lineTo(hipX + dir * 2.5, hipY);
    ctx.stroke();

    // Rear Aluminum Mess Tin & Canteen (鋁製飯盒/水壺)
    ctx.fillStyle = '#5c5338';
    ctx.strokeStyle = '#2a2417';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(hipX - dir * 7.5 - 2.5, hipY - 4.5, 5.2, 6.2, 1.5);
    ctx.fill();
    ctx.stroke();

    // 3. Leather Waist Belt & Front Twin Leather Ammo Pouches (腰帶＋胸前雙彈藥盒)
    ctx.strokeStyle = '#3b220f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hipX - 4, hipY + 0.5);
    ctx.lineTo(hipX + 4, hipY + 0.5);
    ctx.stroke();

    // Twin front leather ammo boxes
    ctx.fillStyle = '#5c3317';
    ctx.strokeStyle = '#291508';
    ctx.lineWidth = 0.8;
    ctx.fillRect(hipX + dir * 1.2 - 1.8, hipY - 2.5, 3.6, 3.4);
    ctx.strokeRect(hipX + dir * 1.2 - 1.8, hipY - 2.5, 3.6, 3.4);

    // 4. Lower-Leg Puttees / Gaiters (小腿卷腳絆綁腿)
    const drawPuttee = (phaseOffset) => {
      const p = runPhase + phaseOffset;
      const swing = isMoving ? Math.sin(p) : phaseOffset === 0 ? 0.35 : -0.35;
      const footX = hipX + dir * (isMoving ? swing * 10 : phaseOffset === 0 ? 5 : -4);
      const footY = Math.min(-1, hipY + 15);
      ctx.strokeStyle = '#8b7b4b';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(footX - dir * 0.6, footY - 5.5);
      ctx.lineTo(footX, footY - 0.5);
      ctx.stroke();
    };
    drawPuttee(0);
    drawPuttee(Math.PI);

    // 5. Waist Type 98 Shin-Gunto Scabbard + Red-Gold Officer Tassel (腰際九八式武士刀鞘＋刀穗流蘇)
    const isKatanaDrawn = (unit.katanaSlashAnim || 0) > 0.02 || (unit.katanaDrawnTimer || 0) > 0.02 || unit._previewMelee;
    ctx.save();
    ctx.translate(hipX - dir * 1.5, hipY + 1);
    const scabbardAng = dir === 1 ? 2.58 : Math.PI - 2.58;
    ctx.rotate(scabbardAng + Math.sin(time * 4) * 0.03);
    // Lacquered dark brown/olive scabbard
    ctx.strokeStyle = '#2b2419';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();
    // Brass scabbard rings (責金/鯉口)
    ctx.strokeStyle = '#d4a64a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -1.2);
    ctx.lineTo(2, 1.2);
    ctx.moveTo(9, -1.1);
    ctx.lineTo(9, 1.1);
    ctx.moveTo(21, -1.1);
    ctx.lineTo(21, 1.1);
    ctx.stroke();

    // If Katana is SHEATHED (ranged mode), draw the wrapped hilt (柄) + brass tsuba (鍔) + swaying crimson tassel!
    if (!isKatanaDrawn) {
      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-1, -2.5);
      ctx.lineTo(-1, 2.5);
      ctx.stroke();
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-1.5, 0);
      ctx.lineTo(-8.5, 0);
      ctx.stroke();
      // Crimson-gold tassel swaying
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-10.5, 3.2 + flapSway * 0.3);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Iconic Type 90 Steel Helmet + Gold Star + Flowing Neck Flaps (九〇式鋼盔金星徽＋防暑垂布)
    ctx.save();
    ctx.translate(headX, headY);
    // Sun neck flaps (防暑略帽垂布 — 3 layered khaki cloth strips hanging behind helmet)
    ctx.fillStyle = '#a3915a';
    ctx.strokeStyle = '#5c502e';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) {
      const ox = -dir * (3.2 + i * 1.4);
      const sway = flapSway * (0.7 + i * 0.2);
      ctx.beginPath();
      ctx.moveTo(ox, -0.5);
      ctx.lineTo(ox - dir * (2.6 + sway * 0.45), 6.2 + i * 0.4);
      ctx.lineTo(ox - dir * (0.4 + sway * 0.35), 6.6 + i * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Type 90 Helmet Dome (olive-khaki steel with rim highlight)
    ctx.fillStyle = '#555d3b';
    ctx.strokeStyle = '#232817';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.6, 6.3, Math.PI * 0.96, Math.PI * 2.04);
    ctx.lineTo(dir * 7.2, -0.4);
    ctx.lineTo(-dir * 7.0, -0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle specular highlight on helmet crown
    ctx.strokeStyle = 'rgba(235, 240, 210, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-dir * 1, -2.8, 3.8, Math.PI * 1.15, Math.PI * 1.75);
    ctx.stroke();

    // Iconic Gold 5-Point Star Emblem on helmet front (九〇式星章盔徽)
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(dir * 4.2, -3.2, 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawWhiteDeathUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, time, isMoving } = pose;
    const wind = Math.sin(time * (isMoving ? 9 : 2.8) + (unit.animSeed || 0)) * (isMoving ? 3.5 : 1.5);

    // 1. Flowing White Winter Snow Camouflage Cloak (全白雪地偽裝斗篷)
    ctx.fillStyle = '#eef2f6';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(shoulderX + dir * 2, shoulderY - 1);
    ctx.lineTo(shoulderX - dir * 4.5, shoulderY + 1);
    ctx.quadraticCurveTo(hipX - dir * (10 + wind * 0.7), hipY - 2, hipX - dir * (9 + wind), hipY + 7);
    ctx.lineTo(hipX + dir * 3.5, hipY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle ice-blue cloak fold shadow
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(shoulderX - dir * 1.5, shoulderY + 1);
    ctx.lineTo(hipX - dir * (5 + wind * 0.5), hipY + 5);
    ctx.stroke();

    // 2. White Knit Balaclava Hood & Piercing Eyes (白色針織面罩＋連帽)
    ctx.save();
    ctx.translate(headX, headY);
    // White winter hood silhouette
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -0.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hood rear peak
    ctx.beginPath();
    ctx.moveTo(-dir * 3, -5.5);
    ctx.lineTo(-dir * 7.8, -1.5);
    ctx.lineTo(-dir * 4.5, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Face slit & piercing ice-blue sniper eye
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(dir > 0 ? 1.5 : -5.5, -2.2, 4.0, 2.2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(dir > 0 ? 3.2 : -4.2, -1.6, 1.5, 1.1);

    // Subtle cold winter breath mist drifting from mouth
    const mistPhase = (time * 0.9 + (unit.animSeed || 0)) % 1;
    const mistAlpha = Math.sin(mistPhase * Math.PI) * 0.45;
    ctx.fillStyle = `rgba(224, 242, 254, ${mistAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(dir * (6.5 + mistPhase * 7), 1.5 - mistPhase * 4, 1.8 + mistPhase * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawSovietPpshUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Museum-Accurate Olive-Khaki Telogreika Quilted Padded Coat (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.8, 6.0, '#6f6549', '#2d281b', 2.2, (c, len) => {
      c.strokeStyle = 'rgba(38, 33, 20, 0.55)';
      c.lineWidth = 0.85;
      for (const ox of [-2.4, 0, 2.4]) {
        c.beginPath();
        c.moveTo(ox, -len - 1);
        c.lineTo(ox, 5.5);
        c.stroke();
      }
      c.fillStyle = '#ca9a3b';
      for (const frac of [0.82, 0.52, 0.22]) {
        c.beginPath();
        c.arc(dir * 1.4, -len * frac, 0.85, 0, Math.PI * 2);
        c.fill();
      }
    });

    // Tan Leather Waist Belt + Twin Grey-Olive Canvas Drum Pouches (黃褐皮帶＋灰綠帆布彈鼓袋)
    ctx.strokeStyle = '#926230';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hipX - 5, hipY + 0.5);
    ctx.lineTo(hipX + 5, hipY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(hipX + dir * 1.5 - 1.2, hipY - 0.8, 2.4, 2.5);

    // Canvas PPSh drum pouch at hip
    ctx.fillStyle = '#8b9288';
    ctx.strokeStyle = '#363b34';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(hipX - dir * 6.5 - 2.2, hipY - 2.2, 4.6, 5.4, 1.8);
    ctx.fill();
    ctx.stroke();

    // 2. Authentic Dark Charcoal-Black Fur Ushanka + Crisp 5-Pointed Red Star (深黑捲毛雷鋒帽＋五角紅星！)
    ctx.save();
    ctx.translate(headX, headY);
    // Dark curly fur crown & thick brim (NOT light grey rectangle!)
    ctx.fillStyle = '#25221f';
    ctx.strokeStyle = '#0e0d0c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-6.8, -7.8, 13.6, 6.8, 2.8);
    ctx.fill();
    ctx.stroke();
    // Fluffy dark fur texture highlights
    ctx.strokeStyle = 'rgba(120, 113, 108, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4.5, -6.4);
    ctx.lineTo(4.5, -6.4);
    ctx.stroke();
    // Side dark fur ear flaps
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#0c0a09';
    ctx.beginPath();
    ctx.roundRect(-dir * 5.8 - 1.8, -3.0, 3.6, 5.8, 1.4);
    ctx.fill();
    ctx.stroke();
    // Front folded dark fur panel (dark brown-black, never white!)
    ctx.fillStyle = '#322e2a';
    ctx.beginPath();
    ctx.roundRect(dir > 0 ? 0.2 : -6.0, -6.5, 5.8, 4.4, 1.2);
    ctx.fill();

    // Crisp 5-Pointed Soviet Red Army Star with Gold Rim (正宗五角紅星)
    const sx = dir * 3.1;
    const sy = -4.3;
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 2.15 : 0.9;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  /**
   * Draws Holstered-Idle (weaponDrawn = 0) and 0.28s Smooth Draw-Weapon Transition (0 -> 1)
   * for all 8 Collector SSR skins so primary weapons are properly slung/holstered/planted during idle!
   */
  drawSsrHolsteredOrDrawing(ctx, renderer, unit, pose) {
    const sid = unit.skinId;
    const { shoulderX, shoulderY, hipX, hipY, dir, time } = pose;
    const d = Math.max(0, Math.min(1, pose.weaponDrawn !== undefined ? pose.weaponDrawn : 0));
    const e = d * d * (3 - 2 * d); // Smoothstep 0 -> 1
    const t = (time || 0) + (unit.animSeed || 0);
    // In live battle (unit.id >= 0), engine drives probabilistic anti-overlap idleQuirkTimer!
    // In Barracks/Pass Showcase (unit.id < 0), play continuous showcase cycle.
    let inQuirk = false;
    let qp = 0;
    if (unit.id >= 0) {
      const qt = pose.idleQuirkTimer || 0;
      if (d < 0.25 && qt > 0) {
        inQuirk = true;
        qp = 1 - Math.min(1, qt / 1.25);
      }
    } else {
      const cycle = (t * 0.36) % 1;
      inQuirk = d < 0.25 && cycle > 0.52;
      qp = inQuirk ? (cycle - 0.52) / 0.48 : 0;
    }
    const qPulse = Math.sin(qp * Math.PI);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (sid === 'sas_phantom') {
      // 1. Silenced Sten Mk.IIS slung across back (0) -> swings forward to chest ready (1)
      ctx.save();
      ctx.translate(shoulderX + dir * (-6.5 * (1 - e)), shoulderY + 4.5 * (1 - e) + 2.5 * e);
      ctx.scale(dir, 1);
      ctx.rotate(-2.15 * (1 - e));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5, 0.2, 7.5, 2.2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2.5, -0.5, 9, 2.6);
      // Wrapped long suppressor
      ctx.fillStyle = '#334155';
      ctx.fillRect(11.5, -0.3, 10.5, 2.3);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.8;
      for (let gx = 13; gx <= 20; gx += 2.2) {
        ctx.beginPath();
        ctx.moveTo(gx, -0.4);
        ctx.lineTo(gx + 1, 2.1);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Arms: Left hand on hip pouch -> grips forend; Right hand spins physical Fairbairn-Sykes Dagger -> sheaths -> grabs Sten!
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 1.5);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2.6;
      const lX = -2.5 * (1 - e) + 11.5 * e;
      const lY = 12.5 * (1 - e) + 2.0 * e;
      const rX = (8.5 + (inQuirk ? qPulse * 3.5 : 0)) * (1 - e) + 3.0 * e;
      const rY = (6.0 - (inQuirk ? qPulse * 4.5 : 0)) * (1 - e) + 2.5 * e;
      renderer.drawArmIK(ctx, 0, 0, lX, lY, 8.2, 8.2, 1);
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.4, 8.4, 1);

      // Physical Fairbairn-Sykes Commando Dagger in right hand while holstered (sheaths as e -> 1)
      if (e < 0.72) {
        const dagAlpha = 1 - Math.max(0, (e - 0.35) / 0.37);
        ctx.save();
        ctx.globalAlpha = dagAlpha;
        ctx.translate(rX, rY);
        ctx.rotate(inQuirk ? qp * Math.PI * 4 : 0.45);
        if (inQuirk) {
          ctx.strokeStyle = `rgba(34, 211, 238, ${(qPulse * 0.75).toFixed(2)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, 7.2, 0, Math.PI * 1.4);
          ctx.stroke();
        }
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-4.5, -1.0, 4.5, 2.0);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-0.4, -2.4, 1.3, 4.8);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(0.8, -1.2);
        ctx.lineTo(9.0, 0);
        ctx.lineTo(0.8, 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (sid === 'ija_elite') {
      // 1. Type 38 Arisaka slung across back (0) -> swings over shoulder to aimed ready (1)
      ctx.save();
      ctx.translate(shoulderX + dir * (-5.5 * (1 - e)), shoulderY + 5.5 * (1 - e) + 1.0 * e);
      ctx.scale(dir, 1);
      ctx.rotate(-2.1 * (1 - e));
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-6, 0.5, 16, 2.6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(10, 0.7, 13.5, 1.5);
      ctx.restore();

      // 2. Arms: Hands at waist katana scabbard (Koiguchi-kiri thumb-push!) -> grab rifle off back!
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 1.0);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#8b7b4b';
      ctx.lineWidth = 2.5;
      const lX = (-3.5 + (inQuirk ? qPulse * 1.5 : 0)) * (1 - e) + 11.5 * e;
      const lY = 13.0 * (1 - e) + 1.8 * e;
      const rX = (2.5 + (inQuirk ? qPulse * 2.5 : 0)) * (1 - e) + 3.0 * e;
      const rY = (11.5 - (inQuirk ? qPulse * 1.5 : 0)) * (1 - e) + 2.4 * e;
      renderer.drawArmIK(ctx, 0, 0, lX, lY, 8.2, 8.2, 1);
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.2, 8.2, 1);
      if (inQuirk) {
        const gx = 0.5;
        const gy = 12.2;
        ctx.strokeStyle = `rgba(248, 250, 252, ${qPulse.toFixed(2)})`;
        ctx.lineWidth = 1.6;
        const r = 3.5 + qPulse * 5;
        ctx.beginPath();
        ctx.moveTo(gx - r, gy);
        ctx.lineTo(gx + r, gy);
        ctx.moveTo(gx, gy - r);
        ctx.lineTo(gx, gy + r);
        ctx.stroke();
        ctx.fillStyle = `rgba(251, 182, 206, ${(qPulse * 0.9).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(6 + qp * 10, -8 + qp * 14, 2.4, 1.2, qp * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (sid === 'white_death') {
      // 1. Unscoped Mosin-Nagant planted vertically in snow at feet (0) -> scooped up to shoulder aim (1)
      ctx.save();
      ctx.translate(shoulderX + dir * (10.5 * (1 - e)), shoulderY + 11.5 * (1 - e) + 1.5 * e);
      ctx.scale(dir, 1);
      ctx.rotate(-1.42 * (1 - e));
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-7, 0.2, 18, 2.5);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(6, 0.0, 9, 2.7);
      ctx.fillStyle = '#334155';
      ctx.fillRect(11, 0.4, 15, 1.5);
      ctx.restore();

      // 2. Arms: Left hand rests on upright rifle barrel, Right hand rises to mouth exhaling cold mist!
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 1.5);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.6;
      const lX = 9.5 * (1 - e) + 13.5 * e;
      const lY = 2.5 * (1 - e) + 1.8 * e;
      const rX = (2.5 + (inQuirk ? qPulse * 4.5 : 0)) * (1 - e) + 3.0 * e;
      const rY = (11.5 - (inQuirk ? qPulse * 14.0 : 0)) * (1 - e) + 2.4 * e;
      renderer.drawArmIK(ctx, 0, 0, lX, lY, 8.5, 8.5, 1);
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.5, 8.5, 1);
      if (inQuirk) {
        ctx.fillStyle = `rgba(224, 242, 254, ${(qPulse * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(8 + qp * 10, -4 - qp * 7, 2.8 + qp * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (sid === 'soviet_ppsh') {
      // 1. PPSh-41 slung low at +45° across chest (0) -> whips up horizontal to hip-fire (1)
      ctx.save();
      ctx.translate(shoulderX + dir * (2.0 * (1 - e)), shoulderY + 7.5 * (1 - e) + 4.5 * e);
      ctx.scale(dir, 1);
      ctx.rotate(0.76 * (1 - e));
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-5.5, 0.5, 10.5, 3.0);
      ctx.fillStyle = '#334155';
      ctx.fillRect(5.0, -0.5, 14.5, 2.4);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(8.5, 4.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 2. Arms: Left steadies slung stock, Right double-taps the circular drum -> racks bolt on draw!
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 4.5);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#6f6549';
      ctx.lineWidth = 2.8;
      const tapBounce = inQuirk ? Math.abs(Math.sin(qp * Math.PI * 2)) * 2.5 : 0;
      const lX = 4.5 * (1 - e) + 11.5 * e;
      const lY = 5.5 * (1 - e) + 1.5 * e;
      const rX = (7.2 - tapBounce) * (1 - e) + (3.0 + Math.sin(e * Math.PI) * 3.5) * e;
      const rY = (8.8 - tapBounce) * (1 - e) + 2.2 * e;
      renderer.drawArmIK(ctx, 0, 0, lX, lY, 8.2, 8.2, 1);
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.2, 8.2, 1);
      if (inQuirk) {
        ctx.strokeStyle = `rgba(250, 204, 21, ${(qPulse * 0.85).toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(7.5, 9.2, 3 + qp * 5.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (sid === 'ger_officer') {
      // 1. Left hand dignified behind back ALWAYS!
      ctx.strokeStyle = '#3f4744';
      ctx.lineWidth = 2.4;
      renderer.drawArmIK(ctx, shoulderX, shoulderY, hipX - dir * 5.5, hipY + 1.5, 8.0, 8.0, -dir);

      // Black leather Luger holster on waist
      ctx.save();
      ctx.translate(hipX + dir * 2.5, hipY + 0.5);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-2.2, -1.5, 4.4, 5.5);
      ctx.strokeRect(-2.2, -1.5, 4.4, 5.5);
      ctx.restore();

      // 2. Right hand: holds golden pocket watch (e=0) -> snaps to holster -> draws Luger P08 horizontally (e=1)!
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#4b5552';
      ctx.lineWidth = 2.6;
      let rX, rY;
      if (e < 0.05) {
        rX = 4.5 + (inQuirk ? qPulse * 5.5 : 0);
        rY = 12.5 - (inQuirk ? qPulse * 8.5 : 0);
      } else if (e < 0.45) {
        const dp = e / 0.45;
        rX = 4.5 * (1 - dp) + 2.5 * dp;
        rY = 12.5 * (1 - dp) + 15.0 * dp;
      } else {
        const dp = (e - 0.45) / 0.55;
        rX = 2.5 * (1 - dp) + 12.5 * dp;
        rY = 15.0 * (1 - dp) + 0.8 * dp;
      }
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.6, 8.6, 1);

      if (e < 0.45 && inQuirk) {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(rX + 2.2, rY - 1.5, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${qPulse.toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(4 - 3 * qPulse, -6);
        ctx.lineTo(4 + 3 * qPulse, -6);
        ctx.moveTo(4, -6 - 3 * qPulse);
        ctx.lineTo(4, -6 + 3 * qPulse);
        ctx.stroke();
      } else if (e >= 0.45) {
        const dp = (e - 0.45) / 0.55;
        ctx.save();
        ctx.translate(rX, rY);
        ctx.rotate(0.75 * (1 - dp));
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(-1.5, -1.6, 9.5, 2.1);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-1.8, 0.2, 2.5, 3.8);
        ctx.restore();
      }
      ctx.restore();
    } else if (sid === 'obsidian_flamer') {
      // 1. Heavy twin-barrel flamethrower hanging low at hip (0) -> heaved up to two-handed level stance (1)
      ctx.save();
      ctx.translate(shoulderX + dir * (2.5 * (1 - e)), shoulderY + 9.5 * (1 - e) + 3.0 * e);
      ctx.scale(dir, 1);
      ctx.rotate(0.92 * (1 - e));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-3, -1.2, 20, 4.2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(17, -1.8, 4.2, 5.2);
      const pilotR = inQuirk ? 2.6 + qPulse * 2.8 : 1.6 + e * 1.4;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(22.5, 0.5, pilotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(22.5, 0.5, pilotR * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Arms: Right rests on low grip, Left reaches back to tap fuel valve -> both heave up!
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 2.5);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.8;
      const lX = (-3.5 - (inQuirk ? qPulse * 3.5 : 0)) * (1 - e) + 12.5 * e;
      const lY = (6.0 - (inQuirk ? qPulse * 5.0 : 0)) * (1 - e) + 2.0 * e;
      const rX = 5.5 * (1 - e) + 3.5 * e;
      const rY = 10.5 * (1 - e) + 2.5 * e;
      renderer.drawArmIK(ctx, 0, 0, lX, lY, 8.4, 8.4, 1);
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.4, 8.4, 1);
      ctx.restore();
    } else if (sid === 'scottish_piper') {
      // 1. Bagpipe tucked relaxed under left arm (0) -> lifted to lips & inflated (1)
      ctx.save();
      ctx.translate(shoulderX + dir * (2.5 + e * 1.5), shoulderY + 9.0 * (1 - e) + 5.5 * e);
      ctx.scale(dir, 1);
      ctx.rotate(-0.42 * (1 - e));
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.9;
      for (const ang of [-2.25, -2.02, -1.78]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 18, Math.sin(ang) * 18);
        ctx.stroke();
      }
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2 + e * 1.2, 4.0 + e * 0.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 2. Arms: Left hugs bagpipe, Right adjusts feathered beret during quirk -> grips chanter!
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 1.5);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#6b5c43';
      ctx.lineWidth = 2.5;
      const lX = 5.0 * (1 - e) + 8.5 * e;
      const lY = 8.5 * (1 - e) + 4.5 * e;
      const rX = (4.5 - (inQuirk ? qPulse * 3.5 : 0)) * (1 - e) + 11.0 * e;
      const rY = (11.5 - (inQuirk ? qPulse * 19.0 : 0)) * (1 - e) + 4.0 * e;
      renderer.drawArmIK(ctx, 0, 0, lX, lY, 8.0, 8.0, 1);
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.2, 8.2, 1);
      if (inQuirk) {
        ctx.fillStyle = `rgba(253, 224, 71, ${qPulse.toFixed(2)})`;
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('♪', -6, -12 - qp * 12);
      }
      ctx.restore();
    } else if (sid === 'soviet_ptrd') {
      // 1. Massive PTRD-41 slung boldly OVER RIGHT SHOULDER (0) -> swung forward onto kneeling bipod (1)!
      ctx.save();
      ctx.translate(shoulderX + dir * (1.0 * (1 - e)), shoulderY - 2.0 * (1 - e) + 1.5 * e);
      ctx.scale(dir, 1);
      ctx.rotate(-2.52 * (1 - e));
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(-9.5, -0.4, 11.5, 3.2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(1.8, -1.5, 11.2, 3.6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(13.0, -0.9, 20.5, 2.2);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.8;
      ctx.fillRect(32.5, -2.4, 6.2, 5.2);
      ctx.strokeRect(32.5, -2.4, 6.2, 5.2);
      ctx.restore();

      // 2. Arms: Right hand steadies shouldered PTRD; Left hand tosses/inspects a giant golden 14.5mm AP round!
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 1.0);
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#7c5334';
      ctx.lineWidth = 2.8;
      const rX = 5.5 * (1 - e) + 3.2 * e;
      const rY = -2.5 * (1 - e) + 2.6 * e;
      const lX = (7.5 + (inQuirk ? qPulse * 3.5 : 0)) * (1 - e) + 13.5 * e;
      const lY = (10.5 - (inQuirk ? qPulse * 7.5 : 0)) * (1 - e) + 1.6 * e;
      renderer.drawArmIK(ctx, 0, 0, lX, lY, 8.6, 8.6, 1);
      renderer.drawArmIK(ctx, 0, 0, rX, rY, 8.4, 8.4, 1);

      if (inQuirk) {
        const tossY = lY - 3.5 - Math.sin(qp * Math.PI * 2) * 5.0;
        ctx.save();
        ctx.translate(lX + 1.5, tossY);
        ctx.rotate(qp * Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-3.6, -1.2, 5.4, 2.4);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(1.8, -1.2);
        ctx.lineTo(4.6, 0);
        ctx.lineTo(1.8, 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore();
  },

  /**
   * Draws bespoke skin weapons & unique animations.
   * Returns true if handled (so renderer skips default weapon).
   */
  drawSkinWeapon(ctx, renderer, unit, pose) {
    const skinId = unit.skinId;
    if (!skinId) return false;

    // SSR Holstered-Idle & 0.28s Smooth Draw-Weapon Transition!
    const isSpecialPreview =
      unit._previewMelee ||
      unit._previewFlare ||
      unit._previewFireSweep ||
      unit._previewAmbush ||
      unit._previewDagger ||
      unit.assassinateState ||
      (unit.katanaSlashAnim || 0) > 0.02 ||
      (unit.katanaDrawnTimer || 0) > 0.02 ||
      (unit.signalFlareAnim || 0) > 0.02;
    if (this.isSsrSkin(skinId) && !isSpecialPreview && (pose.weaponDrawn !== undefined ? pose.weaponDrawn : 1) < 0.99) {
      this.drawSsrHolsteredOrDrawing(ctx, renderer, unit, pose);
      return true;
    }

    if (skinId === 'ija_elite') {
      this.drawIjaEliteWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'white_death') {
      this.drawWhiteDeathWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'soviet_ppsh') {
      this.drawSovietPpshWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'us_101st') {
      this.drawUs101stWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'uk_bren') {
      this.drawUkBrenWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'ger_officer') {
      this.drawGerOfficerWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'usmc_trench') {
      this.drawUsmcTrenchWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'ger_panzerschreck') {
      this.drawGerPanzerschreckWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'obsidian_flamer') {
      this.drawObsidianFlamerWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'fr_legion') {
      this.drawFrLegionWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'uk_desert_rat') {
      this.drawUkDesertRatWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'sas_phantom') {
      this.drawSasPhantomWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'us_hacksaw_medic') {
      this.drawUsHacksawMedicWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'ija_knee_mortar') {
      this.drawIjaKneeMortarWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'scottish_piper') {
      this.drawScottishPiperWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'roc_german_div') {
      this.drawRocGermanDivWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'us_seabees') {
      this.drawUsSeabeesWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'ger_grenadier') {
      this.drawGerGrenadierWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'soviet_ptrd') {
      this.drawSovietPtrdWeapon(ctx, renderer, unit, pose);
      return true;
    }
    if (skinId === 'us_windtalker') {
      this.drawUsWindtalkerWeapon(ctx, renderer, unit, pose);
      return true;
    }
    return false;
  },

  // =========================================================================
  // BATCH 6 (SEASON 2): WINDTALKER (R) + FURY SHERMAN (SR) + TIGER I 007 (SSR)
  // =========================================================================

  /**
   * 16. [Common R] Pacific "Navajo Windtalker" Code Talker (Radio Operator)
   * Frogskin Camo M1 Helmet, Rolled-Sleeve Tropical Khaki Shirt, Oversized SCR-300
   * Backpack Radio w/ Whip Antenna & Coiled Handset Cord, M1911A1 + Back Carbine.
   */
  drawUsWindtalkerUniform(ctx, unit, pose) {
    const { shoulderX, shoulderY, headX, headY, dir, time, isMoving } = pose;

    // 1. Oversized SCR-300 Olive-Drab Backpack Radio + Swaying Whip Antenna!
    ctx.save();
    ctx.translate(shoulderX - dir * 6.5, shoulderY + 5.5);
    ctx.scale(dir, 1);
    // Slung backup M1 Carbine behind pack
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-4, 9);
    ctx.lineTo(3, -8);
    ctx.stroke();
    // Bulky SCR-300 radio chassis
    ctx.fillStyle = '#3f5338';
    ctx.strokeStyle = '#1b2618';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-5.8, -5.2, 8.2, 13.5, 1.8);
    ctx.fill();
    ctx.stroke();
    // Frequency dial & metal latches
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-4.4, -3.5, 4.5, 2.2);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-2.2, 1.2, 1.2, 0, Math.PI * 2);
    ctx.fill();
    // Long flexible metal whip antenna swaying with movement!
    const sway = Math.sin((time || 0) * (isMoving ? 14 : 3.5) + (unit.animSeed || 0)) * (isMoving ? 4.5 : 1.5);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-1.8, -5.2);
    ctx.quadraticCurveTo(-2.5 + sway * 0.5, -18, -1.5 + sway, -31);
    ctx.stroke();
    ctx.restore();

    // 2. Tropical Khaki Rolled-Sleeve Shirt (spine-aligned!)
    this.drawAlignedTunic(ctx, pose, 4.2, 2.4, '#b8a074', '#5c4d32', 2.0, (c, sLen) => {
      c.fillStyle = '#9c855c';
      c.fillRect(-3.0, -sLen + 3.0, 2.4, 2.8);
      c.fillRect(0.6, -sLen + 3.0, 2.4, 2.8);
      // Coiled radio handset cord draped across chest
      c.strokeStyle = '#1e293b';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(-3.8, -sLen + 2.0);
      c.quadraticCurveTo(0, -sLen + 7.5, 3.6, -sLen + 3.0);
      c.stroke();
      // Webbing belt
      c.fillStyle = '#5c533b';
      c.fillRect(-4.4, -3.0, 8.8, 2.0);
    });

    // 3. Frogskin Camo M1 Steel Helmet
    ctx.save();
    ctx.translate(headX, headY);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#657348';
    ctx.strokeStyle = '#252e1a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.5, 7.2, Math.PI * 1.04, Math.PI * -0.02);
    ctx.lineTo(8.1, -0.3);
    ctx.lineTo(-7.8, -0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Frogskin tan & dark-brown spots
    ctx.fillStyle = '#a38958';
    ctx.beginPath();
    ctx.arc(-2.5, -4.5, 2.0, 0, Math.PI * 2);
    ctx.arc(3.2, -3.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f2e1d';
    ctx.beginPath();
    ctx.arc(0.4, -5.8, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawUsWindtalkerWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const aim = unit.aimAngle || 0;
    const rx = recoil * 2.4;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 1.0);
    ctx.scale(dir, 1);

    // Left hand holds coiled radio handset near ear!
    ctx.strokeStyle = '#b8a074';
    ctx.lineWidth = 2.4;
    renderer.drawArmIK(ctx, 0, 0, 4.5, -5.0, 7.8, 7.8, -1);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3.2, -8.5, 2.4, 5.8);

    // Right hand aims M1911A1 pistol forward
    ctx.rotate(aim);
    renderer.drawArmIK(ctx, 0, 0, 11.5 - rx, 1.2, 8.2, 8.2, 1);
    ctx.fillStyle = '#334155';
    ctx.fillRect(10.5 - rx, -0.8, 7.2, 2.2);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(10.2 - rx, 1.0, 2.3, 3.6);

    if (unit.fireFlash > 0) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(19.5 - rx, 0.2, 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 17 & 18. Bespoke Tank Skin Renderer:
   * - [Rare SR] US "Fury" M4A3E8 Sherman (us_fury_sherman)
   * - [Collector SSR] German "Tiger I Ace 007" Heavy Tank (ger_tiger_007)
   * Returns true if handled (so renderer skips default tank hull/turret).
   */
  drawTankSkin(ctx, unit, groundY, time = 0) {
    const sid = unit && unit.skinId;
    if (sid !== 'us_fury_sherman' && sid !== 'ger_tiger_007') return false;

    const dir = unit.facing || 1;
    const shootAnim = unit.shootAnim || 0;
    const isMoving = !!unit.isMoving;
    const d = Math.max(0, Math.min(1, unit.weaponDrawn !== undefined ? unit.weaponDrawn : 1));
    const t = (time || 0) + (unit.animSeed || 0);
    const engineBounce = isMoving ? Math.sin(t * 24) * 1.15 : Math.sin(t * 6) * 0.3;
    const hullPitch = shootAnim * -dir * (sid === 'ger_tiger_007' ? 0.085 : 0.055);

    const z = unit.zOffset || 28;
    const depthScale = 0.94 + ((z - 12) / 68) * 0.1;

    ctx.save();
    ctx.translate(unit.x, groundY + z);
    ctx.scale(depthScale, depthScale);

    // Dimension 4 (SSR Tiger 007 Spawn Arrival Shockwave!)
    if (sid === 'ger_tiger_007' && (unit.spawnFxTimer || 0) > 0.01) {
      const p = 1 - Math.min(1, unit.spawnFxTimer / 0.72);
      const fade = 1 - p;
      ctx.strokeStyle = `rgba(250, 204, 21, ${(fade * 0.9).toFixed(2)})`;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.ellipse(0, 2, 46 + p * 38, 10 + p * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 52, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sid === 'us_fury_sherman') {
      // === [SR] US "FURY" M4A3E8 SHERMAN ===
      // 1. HVSS Tracks + Road Wheels
      ctx.fillStyle = '#181a18';
      ctx.beginPath();
      ctx.roundRect(-45, -18, 90, 20, 9);
      ctx.fill();
      ctx.strokeStyle = '#3f4a3c';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let wx = -34; wx <= 34; wx += 13.5) {
        ctx.fillStyle = '#475544';
        ctx.beginPath();
        ctx.arc(wx, -8, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1f2920';
        ctx.beginPath();
        ctx.arc(wx, -8, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Upper Hull + Side防彈原木 + Sandbags + Rear Stowage
      ctx.save();
      ctx.translate(0, engineBounce);
      ctx.rotate(hullPitch);
      ctx.scale(dir, 1);

      // Sloped Olive-Drab Sherman Hull
      ctx.fillStyle = unit.hitFlash > 0 ? '#64748b' : '#4a5a3c';
      ctx.strokeStyle = '#1f291c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-42, -16);
      ctx.lineTo(-37, -34);
      ctx.lineTo(28, -34);
      ctx.lineTo(43, -22);
      ctx.lineTo(42, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // SIGNATURE FURY DETAIL: Stacked Anti-RPG Side Timber Logs! (側掛防彈原木滾木)
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.0;
      for (let ly = -29; ly <= -21; ly += 4) {
        ctx.beginPath();
        ctx.roundRect(-24, ly, 44, 3.6, 1.5);
        ctx.fill();
        ctx.stroke();
      }
      // Front glacis sandbags
      ctx.fillStyle = '#a89a78';
      ctx.fillRect(30, -30, 9, 4);
      ctx.fillRect(32, -25.5, 9, 4);
      // Rear stowage pack & camo roll
      ctx.fillStyle = '#5c533b';
      ctx.fillRect(-43, -33, 10, 9);

      // Exhaust smoke & fiery sparks on firing/moving!
      if (isMoving || shootAnim > 0.1) {
        const sp = (t * 6) % 1;
        ctx.fillStyle = `rgba(71, 85, 105, ${(0.65 * (1 - sp)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(-44 - sp * 18, -26 - sp * 14, 4 + sp * 6, 0, Math.PI * 2);
        ctx.fill();
        if (shootAnim > 0.15) {
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(-44 - sp * 10, -24 - sp * 8, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Rounded Cast 76mm Turret
      ctx.fillStyle = unit.hitFlash > 0 ? '#64748b' : '#536543';
      ctx.beginPath();
      ctx.roundRect(-20, -50, 42, 18, 7);
      ctx.fill();
      ctx.stroke();
      // White Allied Star on turret side
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('★', -12, -37.5);
      // Open cupola hatch
      ctx.fillStyle = '#2d3726';
      ctx.fillRect(-8, -54, 12, 4);

      // SR ANIMATION: Hydraulic 76mm Barrel Recoil (large axial kickback & smooth recovery!)
      const barrelKick = Math.pow(shootAnim, 0.7) * 14.5;
      ctx.strokeStyle = '#2d3726';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(18 - barrelKick * 0.5, -41);
      ctx.lineTo(66 - barrelKick, -42);
      ctx.stroke();
      // White "FURY" barrel stencil!
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 6.5px monospace';
      ctx.fillText('FURY', 29 - barrelKick, -39.5);
      // Muzzle brake
      ctx.fillStyle = '#18181b';
      ctx.fillRect(64 - barrelKick, -45.5, 6.5, 7);

      // Star-shaped muzzle blast!
      if (unit.fireFlash > 0 || shootAnim > 0.65) {
        const fa = Math.max(shootAnim, 0.85);
        ctx.fillStyle = `rgba(251, 146, 60, ${fa.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(78 - barrelKick, -42, 16 * fa, 8 * fa, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(74 - barrelKick, -42, 7 * fa, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // === [SSR] GERMAN "TIGER I ACE 007" HEAVY TANK ===
      // 1. Wide Interleaved Schachtellaufwerk Tracks + Moving Dust Plume!
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.roundRect(-49, -19, 98, 21, 7);
      ctx.fill();
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Interleaved road wheels rotating when moving
      const wheelSpin = isMoving ? t * 12 * dir : 0;
      for (let i = 0; i < 7; i++) {
        const wx = -39 + i * 13;
        ctx.fillStyle = i % 2 === 0 ? '#9a8458' : '#7a6844';
        ctx.beginPath();
        ctx.arc(wx, -8, 6.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#27272a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(wx, -8);
        ctx.lineTo(wx + Math.cos(wheelSpin + i) * 4.5, -8 + Math.sin(wheelSpin + i) * 4.5);
        ctx.stroke();
      }
      // Dimension 1 SSR Trail: Rolling track dust cloud behind tracks when moving!
      if (isMoving) {
        for (let dp = 0; dp < 3; dp++) {
          const p = (t * 2.5 + dp * 0.33) % 1;
          ctx.fillStyle = `rgba(180, 165, 138, ${(0.48 * (1 - p)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(-dir * (46 + p * 22), -2 - p * 12, 4 + p * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Boxy Vertical Tiger I Armor Hull + 3-Tone Ambush Camo (Dunkelgelb + Olive + Red-Brown)
      ctx.save();
      ctx.translate(0, engineBounce);
      ctx.rotate(hullPitch);
      ctx.scale(dir, 1);

      // Boxy Dunkelgelb hull
      ctx.fillStyle = unit.hitFlash > 0 ? '#71717a' : '#c4a46a';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-47, -36, 94, 19);
      ctx.strokeRect(-47, -36, 94, 19);
      // 3-Tone Ambush Camo Stripes (Olive Green + Red-Brown)
      ctx.fillStyle = '#4b5d3b';
      ctx.fillRect(-35, -35, 18, 17);
      ctx.fillRect(10, -35, 16, 17);
      ctx.fillStyle = '#7c3d28';
      ctx.fillRect(-10, -35, 14, 17);
      ctx.fillRect(32, -35, 12, 17);
      // Armored side skirts & Balkenkreuz hull insignia
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-3, -30, 8, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-1, -30, 4, 8);
      ctx.fillRect(-3, -28, 8, 4);

      // Heavy Boxy Tiger I Turret + "007" White Ace Number!
      ctx.fillStyle = unit.hitFlash > 0 ? '#71717a' : '#bfa065';
      ctx.beginPath();
      ctx.roundRect(-24, -55, 48, 20, 4);
      ctx.fill();
      ctx.stroke();
      // Turret ambush camo patches
      ctx.fillStyle = '#4b5d3b';
      ctx.fillRect(-20, -54, 13, 18);
      ctx.fillStyle = '#7c3d28';
      ctx.fillRect(6, -54, 12, 18);
      // Crisp White Ace Number "007"
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.font = '900 10.5px monospace';
      ctx.strokeText('007', -10, -41.5);
      ctx.fillText('007', -10, -41.5);

      // SSR DIMENSION 2: Commander emerging from cupola with Binoculars during Idle (d < 0.5)!
      const cmdPop = 1 - d * 0.65; // Pops higher out of cupola when idle, ducks lower in combat!
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(-14, -59, 14, 4.5);
      ctx.save();
      ctx.translate(-7, -59);
      // Black Panzer Commander torso & peaked cap
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-3.5, -9 * cmdPop, 7, 9 * cmdPop);
      ctx.beginPath();
      ctx.arc(0, -12 * cmdPop, 4.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(-4.5, -16 * cmdPop, 9.5, 2.5);
      // During holstered idle: commander raises binoculars & scans horizon with golden lens glint!
      const showBino = unit.id >= 0 ? d < 0.45 && (unit.idleQuirkTimer || 0) > 0 : d < 0.45;
      if (showBino) {
        const scan = Math.sin(t * 2.2) * 0.25;
        ctx.save();
        ctx.translate(3.5, -11.5 * cmdPop);
        ctx.rotate(scan);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, -1.6, 5.5, 3.2);
        // Golden binocular glint!
        const gPulse = Math.max(0, Math.sin(t * 3.2));
        if (gPulse > 0.35) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${gPulse.toFixed(2)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(6 - 3 * gPulse, 0);
          ctx.lineTo(6 + 3 * gPulse, 0);
          ctx.moveTo(6, -3 * gPulse);
          ctx.lineTo(6, 3 * gPulse);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // Legendary 88mm KwK 36 Cannon w/ White Victory Kill-Rings & Double-Baffle Muzzle Brake!
      const recoil88 = Math.pow(shootAnim, 0.65) * 15.0;
      ctx.strokeStyle = '#3f3f3c';
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(22 - recoil88 * 0.4, -45);
      ctx.lineTo(74 - recoil88, -46);
      ctx.stroke();
      // 4 White Ace Kill-Rings painted on the 88mm barrel!
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.8;
      for (let kr = 0; kr < 4; kr++) {
        const rx = 38 + kr * 5.2 - recoil88;
        ctx.beginPath();
        ctx.moveTo(rx, -49);
        ctx.lineTo(rx, -42);
        ctx.stroke();
      }
      // Massive Double-Baffle 88mm Muzzle Brake
      ctx.fillStyle = '#18181b';
      ctx.fillRect(72 - recoil88, -50, 9.5, 9);
      ctx.fillStyle = '#71717a';
      ctx.fillRect(74.5 - recoil88, -48, 1.8, 5);
      ctx.fillRect(78 - recoil88, -48, 1.8, 5);

      // SSR DIMENSION 3: Massive 88mm Dual Gold-White Concentric Shockwave Ring!
      if (unit.fireFlash > 0 || shootAnim > 0.55) {
        const fa = Math.max(shootAnim, 0.9);
        const mx = 84 - recoil88;
        ctx.fillStyle = `rgba(251, 146, 60, ${fa.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(mx + 8, -46, 20 * fa, 10 * fa, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(mx + 3, -46, 8 * fa, 0, Math.PI * 2);
        ctx.fill();
        // Expanding concentric shockwave ring!
        ctx.strokeStyle = `rgba(254, 240, 138, ${(fa * 0.9).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(mx + 4, -46, 7 + (1 - fa) * 20, 14 + (1 - fa) * 18, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Tank HP Bar above turret (matching standard renderer)
    if (unit.hp < unit.maxHp) {
      const bw = 54;
      const pct = Math.max(0, unit.hp / unit.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-bw / 2, -74, bw, 5);
      ctx.fillStyle = unit.faction === 'ally' ? '#4ade80' : '#ef4444';
      ctx.fillRect(-bw / 2, -74, bw * pct, 5);
    }

    ctx.restore();
    return true;
  },

  // =========================================================================
  // BATCH 5 (SEASON 2): US SEABEES (R) + GER GRENADIER (SR) + SOVIET PTRD (SSR)
  // =========================================================================

  /**
   * 13. [Common R] US Navy Seabees Combat Engineer (Engineer)
   * White-striped M1 Helmet w/ Seabee emblem, Khaki Utility Coveralls,
   * Heavy Leather Tool Belt (wrench/pliers), Back Barbed-Wire Spool & Shovel, M1 Carbine.
   */
  drawUsSeabeesUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Back-slung entrenching shovel + coiled barbed-wire spool
    ctx.save();
    ctx.translate(shoulderX - dir * 5.2, shoulderY + 6.5);
    ctx.scale(dir, 1);
    // Shovel handle protruding diagonally
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-2, 7);
    ctx.lineTo(3.5, -7);
    ctx.stroke();
    // Steel shovel spade head
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-4.5, 5.5);
    ctx.lineTo(-0.5, 5.5);
    ctx.lineTo(-2.5, 11);
    ctx.closePath();
    ctx.fill();
    // Coiled barbed-wire spool ring
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-2.5, 0.5, 4.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(-2.5, 0.5, 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Olive-Khaki Seabees Utility Coveralls (spine-aligned!)
    this.drawAlignedTunic(ctx, pose, 4.4, 2.5, '#7c7a56', '#3f3f2c', 2.0, (c, sLen) => {
      // Twin chest utility pockets
      c.fillStyle = '#686747';
      c.fillRect(-3.2, -sLen + 3.2, 2.6, 3.0);
      c.fillRect(0.6, -sLen + 3.2, 2.6, 3.0);
      // Heavy dark-brown leather tool belt
      c.fillStyle = '#451a03';
      c.fillRect(-4.6, -3.5, 9.2, 2.4);
      // Brass belt buckle
      c.fillStyle = '#eab308';
      c.fillRect(-1.1, -3.3, 2.2, 1.9);
      // Hanging steel wrench on hip
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-2.8, -1.2);
      c.lineTo(-3.4, 3.2);
      c.stroke();
      // Hanging wire-cutter handles
      c.strokeStyle = '#991b1b';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(2.4, -1.2);
      c.lineTo(3.1, 2.8);
      c.stroke();
    });

    // 3. M1 Steel Helmet with White Engineer Stripe & Golden Seabee Emblem
    ctx.save();
    ctx.translate(headX, headY);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#4c5c43';
    ctx.strokeStyle = '#1f291c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.5, 7.2, Math.PI * 1.04, Math.PI * -0.02);
    ctx.lineTo(8.1, -0.4);
    ctx.lineTo(-7.8, -0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crisp white engineer identification band
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.2, Math.PI * 1.12, Math.PI * -0.1);
    ctx.stroke();
    // Tiny golden Seabee emblem on front
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(3.8, -3.8, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawUsSeabeesWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const aim = unit.aimAngle || 0;
    const rx = recoil * 2.8;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 1.2);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Khaki utility sleeves
    ctx.strokeStyle = '#7c7a56';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, 0, 0, 10.5 - rx, 1.6, 8.2, 8.2, 1);
    renderer.drawArmIK(ctx, 0, 0, 3.2 - rx, 2.2, 8.0, 8.0, 1);

    // Compact M1 Carbine (walnut stock + canvas buttstock mag pouch + 15-rd mag)
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(-5.5 - rx, 3.2);
    ctx.lineTo(4 - rx, 0.2);
    ctx.lineTo(13 - rx, 0.2);
    ctx.lineTo(13 - rx, 2.4);
    ctx.lineTo(-5.5 - rx, 5.2);
    ctx.closePath();
    ctx.fill();
    // Khaki twin mag pouch strapped to buttstock
    ctx.fillStyle = '#a39e74';
    ctx.fillRect(-3.8 - rx, 1.8, 3.4, 2.4);
    // Steel receiver & slim barrel
    ctx.fillStyle = '#334155';
    ctx.fillRect(3.5 - rx, -0.6, 7.5, 1.9);
    ctx.fillRect(11 - rx, -0.2, 8.5, 1.4);
    // 15-round box magazine
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(7.2 - rx, 2.0, 2.1, 4.4);

    if (unit.fireFlash > 0) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(21.5 - rx, 0.4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 14. [Rare SR] German "Sturm-Pionier" Assault Grenadier (Grenadier)
   * M42 Stahlhelm w/ rubber camo band & goggles, Feldgrau Tunic + Y-straps,
   * M24 Stielhandgranate stick grenades tucked in belt & jackboot,
   * Signature SR Animation: Pull-cord fuse spark + overhead whip-throw of M24 Stick Grenade!
   */
  drawGerGrenadierUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Feldgrau Short Assault Tunic (spine-aligned!)
    this.drawAlignedTunic(ctx, pose, 4.5, 3.2, '#4b554e', '#262d28', 2.0, (c, sLen) => {
      // Dark collar tabs
      c.fillStyle = '#1f2937';
      c.fillRect(-2.6, -sLen - 1.0, 5.2, 2.2);
      // Black leather Y-straps
      c.strokeStyle = '#111827';
      c.lineWidth = 1.25;
      c.beginPath();
      c.moveTo(-2.8, -sLen + 1.2);
      c.lineTo(-2.2, -2.5);
      c.moveTo(2.8, -sLen + 1.2);
      c.lineTo(2.2, -2.5);
      c.stroke();
      // Twin canvas grenade chest pouches
      c.fillStyle = '#6b7280';
      c.fillRect(-3.6, -sLen + 4.5, 2.8, 3.4);
      c.fillRect(0.8, -sLen + 4.5, 2.8, 3.4);
      // Black combat belt + silver buckle
      c.fillStyle = '#111827';
      c.fillRect(-4.6, -3.0, 9.2, 2.2);
      c.fillStyle = '#cbd5e1';
      c.fillRect(-1.0, -2.8, 2.0, 1.8);

      // M24 Stick Grenades tucked diagonally into belt!
      for (const gx of [-2.4, 2.2]) {
        c.save();
        c.translate(gx, -2.0);
        c.rotate(gx < 0 ? -0.35 : 0.35);
        // Wooden handle
        c.fillStyle = '#b45309';
        c.fillRect(-0.8, -0.5, 1.6, 5.5);
        // Dark-green cylindrical explosive head
        c.fillStyle = '#365314';
        c.fillRect(-1.7, -4.0, 3.4, 3.8);
        c.restore();
      }
    });

    // 2. M42 German Stahlhelm w/ Rubber Camo Band & Pushed-Up Dust Goggles
    ctx.save();
    ctx.translate(headX, headY);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#47524b';
    ctx.strokeStyle = '#1e2420';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-7.8, 0.8);
    ctx.quadraticCurveTo(-8.2, -7.8, 0.2, -7.8);
    ctx.quadraticCurveTo(7.4, -7.5, 8.2, -0.6);
    ctx.lineTo(5.6, -0.2);
    ctx.lineTo(4.2, 2.0);
    ctx.lineTo(-5.8, 2.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Black rubber camo strap around helmet
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6.8, -2.0);
    ctx.lineTo(6.9, -2.4);
    ctx.stroke();
    // Dust goggles resting on brow
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(2.6, -3.5, 2.3, 1.4, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  drawGerGrenadierWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, shootAnim, time } = pose;
    const isThrowing = shootAnim > 0.02 || !!unit._previewGrenade;
    // Throwing cycle: 0 -> 1 (0..0.42 pull cord w/ spark, 0.42..1.0 whip overhead throw!)
    let prog = 0;
    if (shootAnim > 0.02) {
      prog = 1 - shootAnim;
    } else if (unit._previewGrenade) {
      prog = ((time || 0) * 1.15) % 1;
    }

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 1.0);
    ctx.scale(dir, 1);

    ctx.strokeStyle = '#4b554e';
    ctx.lineWidth = 2.6;

    if (isThrowing && prog < 0.42) {
      // Phase 1: Pull fuse cord behind/at chest -> bright fuse spark!
      const p = prog / 0.42;
      const rHandX = 6 - p * 4.5;
      const rHandY = -2 - p * 4.5;
      const lHandX = 6 + p * 6.5; // Left hand yanks the fuse cord away!
      const lHandY = 3.5 + p * 2.0;

      renderer.drawArmIK(ctx, 0, 0, lHandX, lHandY, 8.2, 8.2, 1);
      renderer.drawArmIK(ctx, 0, 0, rHandX, rHandY, 8.5, 8.5, -1);

      // Draw M24 Stick Grenade in right hand
      ctx.save();
      ctx.translate(rHandX, rHandY);
      ctx.rotate(-0.6 - p * 0.45);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-1.2, -2, 2.4, 9.5);
      ctx.fillStyle = '#365314';
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-2.6, -7.2, 5.2, 5.6);
      ctx.strokeRect(-2.6, -7.2, 5.2, 5.6);
      // Pulling fuse string & sputtering spark!
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 7.5);
      ctx.lineTo(4.5 * p, 9.5);
      ctx.stroke();
      // Orange-gold ignition spark at fuse cap
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 7.8, 2.4 + Math.sin((time || 0) * 40) * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, 7.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (isThrowing) {
      // Phase 2: Whip overhead throw!
      const p = Math.min(1, (prog - 0.42) / 0.58);
      const swingAng = -2.2 + p * 2.55;
      const rHandX = Math.cos(swingAng) * 12.5;
      const rHandY = Math.sin(swingAng) * 11.5;

      renderer.drawArmIK(ctx, 0, 0, 8.5, 4.5, 8.0, 8.0, 1);
      renderer.drawArmIK(ctx, 0, 0, rHandX, rHandY, 8.8, 8.8, -1);

      // Motion whip arc trail
      if (p < 0.75) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.65 * (1 - p)).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, 14, swingAng - 0.9, swingAng);
        ctx.stroke();
      }
      // Flying / releasing spinning M24 Stick Grenade
      if (p < 0.55) {
        ctx.save();
        ctx.translate(rHandX, rHandY);
        ctx.rotate(swingAng + 1.4);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-1.2, -2, 2.4, 9.5);
        ctx.fillStyle = '#365314';
        ctx.fillRect(-2.6, -7.2, 5.2, 5.6);
        ctx.restore();
      } else if (unit._previewGrenade) {
        // In preview mode, show the thrown stick grenade spinning forward!
        const flyT = (p - 0.55) / 0.45;
        ctx.save();
        ctx.translate(12 + flyT * 26, -8 + flyT * flyT * 14 - flyT * 6);
        ctx.rotate(flyT * 11);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-1.1, -4.5, 2.2, 9);
        ctx.fillStyle = '#365314';
        ctx.fillRect(-2.4, -7.5, 4.8, 4.8);
        ctx.restore();
      }
    } else {
      // Combat ready stance: holding M24 stick grenade upright
      renderer.drawArmIK(ctx, 0, 0, 6.5, 4.5, 8.0, 8.0, 1);
      renderer.drawArmIK(ctx, 0, 0, 10.5, 0.5, 8.5, 8.5, 1);

      ctx.save();
      ctx.translate(10.5, 0.5);
      ctx.rotate(0.28);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-1.2, -1.5, 2.4, 9.2);
      ctx.fillStyle = '#365314';
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-2.6, -6.8, 5.2, 5.5);
      ctx.strokeRect(-2.6, -6.8, 5.2, 5.5);
      ctx.restore();
    }

    ctx.restore();
  },

  /**
   * 15. [Collector SSR] Soviet Red Army "Tank Cracker" PTRD-41 Hunter (AT Rifle)
   * SSh-40 Steel Helmet + goggles, Thick Brown Bekesha Sheepskin Coat,
   * Heavy shoulder recoil pad + 14.5mm AP ammo pouch,
   * Full SSR Animations: Kneel-bipod stance + Twin-Wing Muzzle Brake Shockwave + Giant Brass Shell Ejection!
   */
  drawSovietPtrdUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Thick Brown Sheepskin Bekesha Coat (spine-aligned!)
    this.drawAlignedTunic(ctx, pose, 5.1, 4.8, '#7c5334', '#3b2414', 2.4, (c, sLen) => {
      // Warm cream sheepskin fleece collar & coat hem trim
      c.fillStyle = '#e7e5e4';
      c.fillRect(-4.6, -sLen - 1.4, 9.2, 3.0);
      c.fillRect(-5.0, 3.0, 10.0, 2.0);
      // Heavy tan leather shoulder recoil pad
      c.fillStyle = '#b45309';
      c.fillRect(1.2, -sLen + 0.5, 3.8, 4.2);
      // Wide Soviet leather belt + brass star buckle
      c.fillStyle = '#451a03';
      c.fillRect(-5.2, -2.8, 10.4, 2.4);
      c.fillStyle = '#facc15';
      c.fillRect(-1.3, -2.5, 2.6, 1.8);
      // Oversized 14.5mm AP cartridge canvas pouch on hip
      c.fillStyle = '#4d5d43';
      c.strokeStyle = '#1f291c';
      c.lineWidth = 0.9;
      c.fillRect(-5.4, -0.5, 4.4, 4.8);
      c.strokeRect(-5.4, -0.5, 4.4, 4.8);
    });

    // 2. SSh-40 Deep-Green Soviet Steel Helmet w/ Red Star & Dust Goggles
    ctx.save();
    ctx.translate(headX, headY);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#3f5338';
    ctx.strokeStyle = '#1b2618';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.6, 7.4, Math.PI * 1.02, Math.PI * -0.02);
    ctx.lineTo(8.3, 0.2);
    ctx.quadraticCurveTo(0, 1.2, -8.0, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red Star emblem on front
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(4.2, -3.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // Dust goggles pushed up on brow
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(2.2, -4.6, 2.2, 1.3, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  drawSovietPtrdWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil, shootAnim } = pose;
    const isMoving = !!unit.isMoving;
    const isCrouched = (unit.crouchAmount || 0) > 0.35;
    const aim = isMoving ? 0.14 : unit.aimAngle || 0;
    // Heavy anti-tank recoil kick
    const rx = recoil * 4.0;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + (isCrouched ? 1.8 : 0.8));
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Sheepskin sleeves + fleece cuffs
    ctx.strokeStyle = '#7c5334';
    ctx.lineWidth = 2.8;
    renderer.drawArmIK(ctx, 0, 0, 13.5 - rx, 1.6, 8.8, 8.8, 1);
    renderer.drawArmIK(ctx, 0, 0, 3.2 - rx, 2.6, 8.2, 8.2, 1);

    // Deployed folding twin-leg bipod when stationary/kneeling!
    if (!isMoving) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(19 - rx, 1.5);
      ctx.lineTo(15.5 - rx, 15.5);
      ctx.moveTo(19 - rx, 1.5);
      ctx.lineTo(23.5 - rx, 15.5);
      ctx.stroke();
    }

    // MASSIVE PTRD-41 14.5mm Anti-Tank Rifle
    // Padded cheek rest & heavy tubular buttstock
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(-9.5 - rx, -0.4, 11.5, 3.2);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-10.5 - rx, -1.0, 2.2, 4.8);
    // Pistol grip
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(1.5 - rx, 2.2);
    ctx.lineTo(4.0 - rx, 2.2);
    ctx.lineTo(2.4 - rx, 6.4);
    ctx.lineTo(0.2 - rx, 6.2);
    ctx.closePath();
    ctx.fill();
    // Heavy steel receiver & ultra-long 14.5mm barrel
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(1.8 - rx, -1.5, 11.2, 3.6);
    ctx.fillStyle = '#334155';
    ctx.fillRect(13.0 - rx, -0.9, 20.5, 2.2);
    // Top iron sights
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(11.5 - rx, -3.2, 1.5, 1.8);
    ctx.fillRect(30.0 - rx, -2.6, 1.4, 1.8);
    // Oversized Perforated Rectangular Muzzle Brake!
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.8;
    ctx.fillRect(32.5 - rx, -2.4, 6.2, 5.2);
    ctx.strokeRect(32.5 - rx, -2.4, 6.2, 5.2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(34.0 - rx, -1.2, 1.2, 2.8);
    ctx.fillRect(36.2 - rx, -1.2, 1.2, 2.8);

    // SIGNATURE SSR VFX 1: Twin-Wing Lateral Muzzle Brake Shockwave!
    if (shootAnim > 0.35 || unit.fireFlash > 0) {
      const blastA = Math.min(1, Math.max(shootAnim, unit.fireFlash > 0 ? 0.95 : 0));
      ctx.save();
      ctx.translate(35.5 - rx, 0.2);
      // Forward fireball
      ctx.fillStyle = `rgba(254, 240, 138, ${blastA.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(9, 0, 10 * blastA, 3.8 * blastA, 0, 0, Math.PI * 2);
      ctx.fill();
      // Symmetrical upper & lower lateral brake blast wings!
      for (const sgn of [-1, 1]) {
        ctx.fillStyle = `rgba(251, 146, 60, ${(blastA * 0.88).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(0, sgn * 2);
        ctx.lineTo(-9 * blastA, sgn * 13 * blastA);
        ctx.lineTo(-2 * blastA, sgn * 14 * blastA);
        ctx.lineTo(2, sgn * 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${(blastA * 0.78).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(0, sgn * 2);
        ctx.lineTo(-5 * blastA, sgn * 8 * blastA);
        ctx.lineTo(-1 * blastA, sgn * 8.5 * blastA);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // SIGNATURE SSR VFX 2: Automatic Giant 14.5mm Brass Shell Ejection!
    const ejectProg = shootAnim > 0.04 && shootAnim < 0.72 ? (0.72 - shootAnim) / 0.68 : 0;
    if (ejectProg > 0) {
      const sx = 6.5 - rx - ejectProg * 14;
      const sy = -2.5 - Math.sin(ejectProg * Math.PI) * 14 + ejectProg * 4;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-ejectProg * 8.5);
      // Gleaming giant golden brass casing
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 0.7;
      ctx.fillRect(-3.2, -1.1, 6.4, 2.2);
      ctx.strokeRect(-3.2, -1.1, 6.4, 2.2);
      ctx.restore();
    }

    ctx.restore();
  },

  // =========================================================================
  // SPECIAL EDITION (GOOGLE BINDING EXCLUSIVE): ROC GERMAN-TRAINED DIVISION
  // =========================================================================
  drawRocGermanDivUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, isMoving, runPhase } = pose;

    // 1. Rear Khaki Canvas Rucksack Pack (背後卡其色帆布背囊 — 如實拍圖左側士兵)
    ctx.fillStyle = '#a8966e';
    ctx.strokeStyle = '#4a3f29';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(shoulderX - dir * 8.2 - 2.4, shoulderY + 0.5, 5.2, 11.5, 1.5);
    ctx.fill();
    ctx.stroke();

    // 2. Authentic German-Style Slate-Blue Wool Zhongshan Tunic (德式藍灰毛呢中山領軍服 — 貼合脊椎!)
    this.drawAlignedTunic(ctx, pose, 4.7, 5.4, '#546b78', '#223038', 2.0, (c, len) => {
      // Iconic Gold Collar Rank Tabs (金黃色階級領章!)
      c.fillStyle = '#facc15';
      c.strokeStyle = '#78350f';
      c.lineWidth = 0.55;
      c.fillRect(dir * 0.6 - 1.6, -len - 1.2, 3.2, 2.0);
      c.strokeRect(dir * 0.6 - 1.6, -len - 1.2, 3.2, 2.0);
      // Chest flapped pocket + silver buttons
      c.strokeStyle = '#2d3f4a';
      c.lineWidth = 0.8;
      c.strokeRect(dir * 0.8 - 1.6, -len + 2.4, 3.2, 3.0);
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.arc(dir * 0.8, -len + 3.4, 0.65, 0, Math.PI * 2);
      c.arc(dir * 0.8, -len + 8.0, 0.65, 0, Math.PI * 2);
      c.fill();
      // Diagonal dark brown leather Sam Browne cross-strap (斜背深棕皮武裝帶)
      c.strokeStyle = '#4a2812';
      c.lineWidth = 1.75;
      c.beginPath();
      c.moveTo(-dir * 2.8, -len - 0.8);
      c.lineTo(dir * 2.8, 0.8);
      c.stroke();
    });

    // Dark brown leather waist belt with silver frame buckle & leather ammo pouch
    ctx.strokeStyle = '#3b1f0d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.8, hipY + 0.5);
    ctx.lineTo(hipX + 4.8, hipY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(hipX + dir * 1.4 - 1.2, hipY - 0.8, 2.4, 2.4);

    // Slate-blue puttees / boots on lower legs
    for (const ph of [0, Math.PI]) {
      const swing = isMoving ? Math.sin(runPhase + ph) : ph === 0 ? 0.35 : -0.35;
      const fx = hipX + dir * (isMoving ? swing * 10 : ph === 0 ? 5 : -4);
      const fy = Math.min(-0.5, hipY + 15.5);
      ctx.strokeStyle = '#3c4e59';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(fx - dir * 0.4, fy - 5.2);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }

    // 3. Iconic M35 German Steel Stahlhelm with Blue-Sky-White-Sun Emblem (德製 M35 鋼盔＋青天白日國徽!)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#4b5248';
    ctx.strokeStyle = '#181c17';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.8, 6.7, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(dir * 7.8, -0.6);
    ctx.lineTo(dir * 4.8, -1.0);
    ctx.lineTo(-dir * 3.0, 1.4); // classic deep M35 Stahlhelm skirt
    ctx.lineTo(-dir * 7.6, 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Metallic dome sheen
    ctx.strokeStyle = 'rgba(235, 240, 230, 0.38)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(-dir * 0.8, -3.4, 4.1, Math.PI * 1.15, Math.PI * 1.78);
    ctx.stroke();
    // Crisp Blue-Sky-White-Sun Nationalist emblem on helmet side!
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(dir * 1.8, -3.2, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(dir * 1.8, -3.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  /**
   * Chiang Kai-shek Mauser Rifle + Extra-Long Steel Bayonet + Bespoke White-Glove Pullback-Lunge Thrust!
   */
  drawRocGermanDivWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const bayAnim = unit.bayonetAnim || 0;
    const aim = bayAnim > 0.05 ? -0.1 * Math.sin(bayAnim * Math.PI) : unit.aimAngle || 0;

    // Refined Bayonet Thrust Animation: brief wind-up pullback -> explosive forward piercing lunge + slight upward snap!
    let thrustOffset = -recoil * 3.5;
    let thrustY = 0;
    if (bayAnim > 0.02) {
      const prog = 1 - bayAnim; // 0 -> 1
      if (prog < 0.28) {
        // Phase 1: Crisp pullback wind-up!
        thrustOffset = -(prog / 0.28) * 6.5;
        thrustY = 1.5;
      } else {
        // Phase 2: Explosive forward piercing lunge & upward finish!
        const lp = (prog - 0.28) / 0.72;
        thrustOffset = -6.5 + Math.sin(lp * Math.PI) * 19.5;
        thrustY = 1.5 - Math.sin(lp * Math.PI) * 3.2;
      }
    }

    ctx.save();
    ctx.translate(shoulderX, shoulderY + thrustY);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Slate-blue wool sleeves + SIGNATURE CRISP WHITE GLOVES (附圖標誌性白手套!)
    ctx.strokeStyle = '#546b78';
    ctx.lineWidth = 2.6;
    const lHandX = 12 + thrustOffset;
    const rHandX = 3.5 + thrustOffset;
    renderer.drawArmIK(ctx, 0, 0, lHandX, 2.5, 8.6, 8.6, 1);
    renderer.drawArmIK(ctx, -1, 0.5, rHandX, 3.4, 8.4, 8.4, 1);

    // Crisp White Cotton Gloves gripping the rifle!
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(lHandX, 2.5, 2.0, 0, Math.PI * 2);
    ctx.arc(rHandX, 3.4, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chiang Kai-shek Mauser Rifle (中正式步槍 — 深紅褐核桃木托＋精鋼槍管)
    ctx.strokeStyle = '#6b3416';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(-4.5 + thrustOffset, 3.8);
    ctx.lineTo(5 + thrustOffset, 1.4);
    ctx.lineTo(18.5 + thrustOffset, 1.2);
    ctx.stroke();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(5.5 + thrustOffset, 0.2);
    ctx.lineTo(26 + thrustOffset, 0.2);
    ctx.stroke();

    // SIGNATURE EXTRA-LONG GLEAMING SINGLE-EDGE BAYONET (附圖中超修長雪亮長刺刀!)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(23.5 + thrustOffset, 1.8);
    ctx.lineTo(41 + thrustOffset, 1.4);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(24.5 + thrustOffset, 1.4);
    ctx.lineTo(41 + thrustOffset, 1.4);
    ctx.stroke();

    // Piercing Silver-Teal Thrust Flash Streak during forward lunge!
    if (bayAnim > 0.12 && bayAnim < 0.72) {
      const a = Math.sin(((bayAnim - 0.12) / 0.6) * Math.PI) * 0.92;
      ctx.strokeStyle = `rgba(45, 212, 191, ${a.toFixed(2)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(26 + thrustOffset, 1.4);
      ctx.lineTo(49 + thrustOffset, 1.4);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(30 + thrustOffset, 1.4);
      ctx.lineTo(51 + thrustOffset, 1.4);
      ctx.stroke();
    }

    if ((unit.fireFlash || 0) > 0.01 && bayAnim <= 0.02) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.beginPath();
      ctx.moveTo(26 + thrustOffset, 0.2);
      ctx.lineTo(36 + thrustOffset, -3.4);
      ctx.lineTo(33 + thrustOffset, 0.2);
      ctx.lineTo(36 + thrustOffset, 3.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  // =========================================================================
  // BATCH 4: HACKSAW MEDIC (R), KNEE MORTAR (SR), SCOTTISH PIPER (SSR)
  // =========================================================================

  /**
   * 10. [Common R] US "Hacksaw Ridge" Unarmed Medic (Medic)
   * STRICT ART INVARIANT: Red Cross emblem appears ONLY on the M1 helmet!
   * Washed olive rolled-sleeve shirt, symmetric twin canvas medical satchels (NO cross on bags!), bandages.
   */
  drawUsHacksawMedicUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Washed Olive-Drab Rolled-Sleeve Field Shirt (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.5, 4.2, '#626d4f', '#2d3323', 2.0, (c, len) => {
      c.strokeStyle = '#a39878';
      c.lineWidth = 1.65;
      c.beginPath();
      c.moveTo(-2.6, -len);
      c.lineTo(-2.4, 1);
      c.moveTo(2.6, -len);
      c.lineTo(2.4, 1);
      c.stroke();
    });
    // Canvas hip medical bags (pure olive-tan canvas, NO red cross)
    ctx.fillStyle = '#8b8163';
    ctx.strokeStyle = '#3b3627';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(hipX - dir * 6.8 - 2.4, hipY - 2.2, 4.8, 5.6, 1.2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(hipX + dir * 2.5 - 2.0, hipY - 2.0, 4.2, 5.0, 1.2);
    ctx.fill();
    ctx.stroke();

    // 2. Weathered Olive M1 Steel Helmet with Crisp White Roundel + Red Cross (ONLY red cross on entire unit!)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#4e583e';
    ctx.strokeStyle = '#202519';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(dir * 7.2, -0.2);
    ctx.lineTo(-dir * 7.2, -0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White circular medic roundel + crisp Red Cross ONLY on helmet!
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(dir * 2.4, -3.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(dir * 2.4 - 0.65, -5.3, 1.3, 3.6);
    ctx.fillRect(dir * 2.4 - 1.8, -4.15, 3.6, 1.3);
    ctx.restore();
  },

  drawUsHacksawMedicWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, shootAnim } = pose;
    const lift = Math.sin(shootAnim * Math.PI) * 5;
    const handX = shoulderX + dir * (9.5 + lift * 0.4);
    const handY = shoulderY + 3.5 - lift;

    // Rolled-sleeve arms carrying plain olive canvas first-aid pouch & white gauze roll (NO cross!)
    ctx.strokeStyle = '#b07d56';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, shoulderX, shoulderY, handX, handY, 8.5, 8.5, dir);

    ctx.save();
    ctx.translate(handX, handY);
    ctx.fillStyle = '#6f7352';
    ctx.strokeStyle = '#2b2e1f';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(-3.5, -1.5, 7.5, 6.0, 1.2);
    ctx.fill();
    ctx.stroke();
    // White bandage roll held on top
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(1.5, -2.5, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  /**
   * 11. [Rare SR] Pacific Type 89 "Knee Mortar" Gunner (Mortar)
   * Tropical Short-Visor Field Cap, Light Khaki Summer Tunic, Ammo Pouches,
   * Sleek Single-Tube Type 89 Grenade Discharger + Kneel Quick-Load & Ear-Cover Recoil Animation!
   */
  drawIjaKneeMortarUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Light Khaki Summer Tropical Tunic (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.5, 4.2, '#b49f68', '#5c4f2e', 2.0);

    // Row of Canvas Mortar Shell Pouches along Waist Belt (成排帆布砲彈袋)
    ctx.strokeStyle = '#4a3319';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.8, hipY + 0.5);
    ctx.lineTo(hipX + 4.8, hipY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#8b7b4b';
    ctx.strokeStyle = '#3b331c';
    ctx.lineWidth = 0.8;
    for (const ox of [-3.5, 0, 3.5]) {
      ctx.fillRect(hipX + ox - 1.4, hipY - 2.6, 2.8, 3.8);
      ctx.strokeRect(hipX + ox - 1.4, hipY - 2.6, 2.8, 3.8);
    }

    // 2. Tropical Short-Visor Field Cap with Gold Star (熱帶短簷略帽)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#9c8954';
    ctx.strokeStyle = '#4a4024';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(-5.8, -6.5, 11.6, 4.8, 1.8);
    ctx.fill();
    ctx.stroke();
    // Short front cloth visor
    ctx.fillStyle = '#7c6b3f';
    ctx.fillRect(dir > 0 ? 2.5 : -8.5, -3.2, 6.0, 1.6);
    // Gold Imperial star on cap front
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(dir * 3.5, -4.4, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawIjaKneeMortarWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, hipX, hipY, headX, headY, dir, shootAnim, isMoving } = pose;

    if (isMoving) {
      // Carrying compact Type 89 Knee Mortar slung under arm while moving
      ctx.strokeStyle = '#b49f68';
      ctx.lineWidth = 2.5;
      renderer.drawArmIK(ctx, shoulderX, shoulderY, shoulderX + dir * 10, shoulderY + 5, 8.2, 8.2, dir);
      ctx.strokeStyle = '#272c33';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(shoulderX - dir * 3, shoulderY + 7);
      ctx.lineTo(shoulderX + dir * 18, shoulderY + 2);
      ctx.stroke();
      return;
    }

    // SIGNATURE SR ANIMATION: Kneeling Brace + Drop Shell In + Cover Ear on Blast!
    const baseX = hipX + dir * 15;
    const baseY = 0;
    const muzzleX = baseX + dir * 12;
    const muzzleY = -20;

    // Compact Type 89 Knee Mortar (八九式重擲彈筒：弧形底板＋單管短筒)
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(baseX, baseY - 1, 4.5, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY - 2);
    ctx.lineTo(muzzleX, muzzleY);
    ctx.stroke();
    // Firing knob & lanyard
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(baseX + dir * 3, baseY - 6, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Left hand steadies the Type 89 tube; Right hand covers ear on blast or drops shell!
    ctx.strokeStyle = '#b49f68';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, shoulderX, shoulderY, baseX + dir * 6, -11, 8.8, 8.8, dir);
    if (shootAnim > 0.25) {
      // Covers ear against blast! (發射瞬間摀耳防震)
      renderer.drawArmIK(ctx, shoulderX - dir * 1, shoulderY, headX + dir * 2, headY + 1, 8.5, 8.5, dir);
    } else {
      // Dropping mortar shell into muzzle!
      renderer.drawArmIK(ctx, shoulderX - dir * 1, shoulderY, muzzleX - dir * 1, muzzleY - 4, 9.2, 9.2, dir);
    }

    // Muzzle blast fire & white smoke ring!
    if ((unit.fireFlash || 0) > 0.01 || shootAnim > 0.65) {
      const f = Math.max(unit.fireFlash ? 1 : 0, (shootAnim - 0.65) / 0.35);
      ctx.fillStyle = `rgba(251, 146, 60, ${(f * 0.92).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(muzzleX + dir * 3, muzzleY - 5, 6.5 * f, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(226, 232, 240, ${(f * 0.7).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(muzzleX + dir * 6, muzzleY - 10, 5 + (1 - f) * 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  },

  /**
   * 12. [Collector SSR] Scottish Highland Bagpiper (Bugler) — Tribute to Bill Millin at Sword Beach!
   * Feathered Balmoral Bonnet, Dark Green Highland Jacket, Flowing Red-Green Tartan Kilt,
   * White Hose, Fur Sporran, Full 3-Drone Great Highland Bagpipe + Pulsing Bag & Floating Golden Notes!
   */
  drawScottishPiperUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, time, isMoving, runPhase } = pose;
    const kiltSway = Math.sin(time * (isMoving ? 10 : 2.5) + (unit.animSeed || 0)) * (isMoving ? 2.8 : 0.8);

    // 1. Deep Forest-Green Highland Service Jacket (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.5, 2.5, '#2d4a36', '#132218', 2.0);

    // 2. Flowing Red-Green Scottish Tartan Kilt (紅綠格紋蘇格蘭裙 — 行軍物理擺動!)
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.6, hipY - 0.5);
    ctx.lineTo(hipX + 4.6, hipY - 0.5);
    ctx.lineTo(hipX + 7.2 + kiltSway, hipY + 9.2);
    ctx.lineTo(hipX - 7.2 + kiltSway, hipY + 9.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Classic Tartan green & gold plaid cross-stripes on kilt!
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hipX - 2, hipY);
    ctx.lineTo(hipX - 3 + kiltSway, hipY + 8.8);
    ctx.moveTo(hipX + 2.2, hipY);
    ctx.lineTo(hipX + 3.2 + kiltSway, hipY + 8.8);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(hipX - 5.5 + kiltSway * 0.5, hipY + 4.8);
    ctx.lineTo(hipX + 5.5 + kiltSway * 0.5, hipY + 4.8);
    ctx.stroke();

    // White Fur Sporran Pouch hanging at front of kilt (毛皮佩袋)
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(hipX + dir * 1.2 - 2.0, hipY + 1.2, 4.0, 5.2, 1.5);
    ctx.fill();
    ctx.stroke();

    // Tall White Highland Wool Hose & Red Garter Flashes on ankles!
    for (const ph of [0, Math.PI]) {
      const swing = isMoving ? Math.sin(runPhase + ph) : ph === 0 ? 0.35 : -0.35;
      const fx = hipX + dir * (isMoving ? swing * 10 : ph === 0 ? 5 : -4);
      const fy = Math.min(-0.5, hipY + 15.5);
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 3.1;
      ctx.beginPath();
      ctx.moveTo(fx - dir * 0.4, fy - 6.0);
      ctx.lineTo(fx, fy - 1.2);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(fx - 1.5, fy - 5.8, 3.0, 1.4);
    }

    // 3. Dark Wool Balmoral Bonnet with White Highland Feather Hackle (插羽蘇格蘭貝雷帽)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.ellipse(-dir * 1.0, -5.0, 7.4, 3.5, -dir * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Red-white diced headband & upright white feather plume!
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-5.2, -3.4, 10.4, 1.4);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-dir * 3.5, -5.5);
    ctx.quadraticCurveTo(-dir * 5.2, -10.5, -dir * 2.5, -13.0);
    ctx.stroke();
    ctx.restore();
  },

  drawScottishPiperWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, headX, headY, dir, time } = pose;
    const t = time || 0;
    const bagPulse = 1 + Math.sin(t * 6.5) * 0.11;

    // Both arms cradling & playing the Great Highland Bagpipe!
    ctx.strokeStyle = '#2d4a36';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, shoulderX, shoulderY, shoulderX + dir * 10, shoulderY + 5, 8.2, 8.2, dir);
    renderer.drawArmIK(ctx, shoulderX - dir * 1, shoulderY + 1, shoulderX + dir * 6, shoulderY + 7, 8.0, 8.0, dir);

    ctx.save();
    // 1. Tartan-Covered Bagpipe Air Bag (隨節奏起伏收縮的格紋風笛氣囊!)
    ctx.translate(shoulderX + dir * 3.5, shoulderY + 5.5);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.2 * bagPulse, 4.6 * bagPulse, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. Three Iconic Vertical Wooden Bass & Tenor Drones with Gold Tassel Cords! (三根高音低音木管＋金流蘇!)
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.0;
    const drones = [
      [-4, -2, -11, -24],
      [-1, -3, -5, -27],
      [2, -3, 1, -22],
    ];
    for (const [x1, y1, x2, y2] of drones) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      // Ivory/gold ferrule rings on drone tips
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(x2, y2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Connecting gold silk drone cord
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-9, -18);
    ctx.quadraticCurveTo(-4, -13, 0, -16);
    ctx.stroke();

    // Blowpipe to mouth & melody chanter pipe
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(3, -2);
    ctx.lineTo(1, -11); // blowpipe up to mouth
    ctx.moveTo(5, 2);
    ctx.lineTo(12, 9); // chanter pipe
    ctx.stroke();

    // 3. SIGNATURE SSR VFX: Floating Golden Musical Notes + Expanding Aura Ring! (金色音符與波紋光環!)
    const ringPhase = (t * 0.9) % 1;
    ctx.strokeStyle = `rgba(250, 204, 21, ${((1 - ringPhase) * 0.55).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-4, -22, 5 + ringPhase * 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10px sans-serif';
    for (let i = 0; i < 2; i++) {
      const np = (t * 0.8 + i * 0.5) % 1;
      ctx.globalAlpha = Math.sin(np * Math.PI);
      const nx = -6 + i * 10 + Math.sin(t * 4 + i) * 3;
      const ny = -26 - np * 16;
      ctx.fillText(i === 0 ? '♪' : '♫', nx, ny);
    }
    ctx.restore();
  },

  // =========================================================================
  // BATCH 3: FREE FRENCH (R), DESERT RAT (SR), SAS NIGHT PHANTOM (SSR)
  // =========================================================================

  /**
   * 7. [Common R] Free French Foreign Legion (Conscript)
   * Classic Adrian Helmet with Top Crest, Horizon-Blue/Slate Greatcoat, Leather Pouches, MAS-36 Rifle
   */
  drawFrLegionUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, isMoving, runPhase } = pose;

    // 1. Slate-Blue Double-Breasted French Greatcoat (深藍灰雙排扣大衣＋後扣衣角)
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(shoulderX - 4.4, shoulderY - 1);
    ctx.lineTo(shoulderX + 4.4, shoulderY - 1);
    ctx.lineTo(hipX + dir * 4.8, hipY + 7.5);
    ctx.lineTo(hipX - dir * 5.8, hipY + 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass double-breasted buttons + brown leather waist belt & twin ammo pouches
    ctx.fillStyle = '#d4a64a';
    for (const by of [shoulderY + 2.5, shoulderY + 6.5]) {
      ctx.beginPath();
      ctx.arc(shoulderX + dir * 1.5, by, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5c3317';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.6, hipY + 0.5);
    ctx.lineTo(hipX + 4.6, hipY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#6b3b1b';
    ctx.fillRect(hipX + dir * 1.2 - 1.8, hipY - 2.2, 3.6, 3.2);

    // Puttees on lower legs
    for (const ph of [0, Math.PI]) {
      const swing = isMoving ? Math.sin(runPhase + ph) : ph === 0 ? 0.35 : -0.35;
      const fx = hipX + dir * (isMoving ? swing * 10 : ph === 0 ? 5 : -4);
      const fy = Math.min(-0.5, hipY + 15.5);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(fx - dir * 0.5, fy - 5);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }

    // 2. Iconic French M26 Adrian Helmet with Top Longitudinal Crest & Front Flaming Bomb Badge (亞德里安縱脊鋼盔)
    ctx.save();
    ctx.translate(headX, headY);
    // Helmet dome + flared front/rear visor brim
    ctx.fillStyle = '#4b5a68';
    ctx.strokeStyle = '#1e252c';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(0, -1.6, 6.2, Math.PI * 0.96, Math.PI * 2.04);
    ctx.lineTo(dir * 8.4, -0.4);
    ctx.lineTo(-dir * 8.0, -0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Signature raised metal crest comb along top center!
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(0, -2.5, 6.8, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    // Front brass insignia shield
    ctx.fillStyle = '#d4a64a';
    ctx.beginPath();
    ctx.arc(dir * 4.2, -3.2, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawFrLegionWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const aim = unit.aimAngle || 0;
    const rx = recoil * 3.5;

    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, 0, 0, 12 - rx, 2.5, 8.5, 8.5, 1);
    renderer.drawArmIK(ctx, -1, 0.5, 4 - rx, 3.4, 8.2, 8.2, 1);

    // French MAS-36 Bolt-Action Rifle (方正機匣＋長木護木＋內藏刺刀座)
    ctx.strokeStyle = '#7c431f';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(-4.5 - rx, 3.8);
    ctx.lineTo(4.5 - rx, 1.4);
    ctx.lineTo(19.5 - rx, 1.2);
    ctx.stroke();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(4.5 - rx, 0.2);
    ctx.lineTo(25.5 - rx, 0.2);
    ctx.stroke();

    if ((unit.fireFlash || 0) > 0.01) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.beginPath();
      ctx.moveTo(25.5 - rx, 0.2);
      ctx.lineTo(35 - rx, -3.4);
      ctx.lineTo(32 - rx, 0.2);
      ctx.lineTo(35 - rx, 3.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 8. [Rare SR] British North Africa "Desert Rat" Scout (Scout)
   * Khaki Desert Tunic & Shorts, Flowing Checkered Shemagh Scarf, Sand Cap + Goggles, Sten Mk.II + Sprint Desert Dust!
   */
  drawUkDesertRatUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, time, isMoving, runPhase } = pose;
    const scarfWave = Math.sin(time * (isMoving ? 14 : 3.5) + (unit.animSeed || 0)) * (isMoving ? 4.8 : 1.5);

    // Signature SR Effect: Kicks up swirling tan desert dust puffs under boots when sprinting!
    if (isMoving) {
      for (let i = 0; i < 3; i++) {
        const dp = (time * 3.5 + i * 0.33) % 1;
        ctx.fillStyle = `rgba(214, 184, 132, ${((1 - dp) * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(-dir * (4 + dp * 16), -1 - dp * 5, 2.2 + dp * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 1. Desert Khaki Short-Sleeve Tunic + Shorts (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.5, 4.5, '#c2a673', '#6b5734', 2.0);

    // Flowing Checkered Arab Shemagh Scarf around neck! (物理飄揚方格阿拉伯頭巾!)
    ctx.fillStyle = '#e7dcc4';
    ctx.strokeStyle = '#5c4d36';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(shoulderX + dir * 2.5, shoulderY - 2.2);
    ctx.lineTo(shoulderX - dir * 3.5, shoulderY - 2.0);
    ctx.quadraticCurveTo(
      shoulderX - dir * (9 + (isMoving ? 5 : 1)),
      shoulderY + 1 + scarfWave * 0.6,
      shoulderX - dir * (13 + (isMoving ? 7 : 2)),
      shoulderY + 5 + scarfWave
    );
    ctx.lineTo(shoulderX - dir * (8 + (isMoving ? 4 : 1)), shoulderY + 7 + scarfWave * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Checkered dark pattern dots on scarf
    ctx.fillStyle = '#3f3425';
    ctx.fillRect(shoulderX - dir * 6, shoulderY + 1 + scarfWave * 0.2, 1.4, 1.4);
    ctx.fillRect(shoulderX - dir * 9.5, shoulderY + 3 + scarfWave * 0.5, 1.4, 1.4);

    // Tall desert socks on ankles
    for (const ph of [0, Math.PI]) {
      const swing = isMoving ? Math.sin(runPhase + ph) : ph === 0 ? 0.35 : -0.35;
      const fx = hipX + dir * (isMoving ? swing * 10 : ph === 0 ? 5 : -4);
      const fy = Math.min(-0.5, hipY + 15.5);
      ctx.strokeStyle = '#d4be92';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(fx - dir * 0.4, fy - 4.5);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }

    // 2. Sand-Colored Desert Side Cap + Anti-Sand Goggles (沙色防風鏡平頂帽)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#b89a64';
    ctx.strokeStyle = '#574627';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(-6.0, -6.8, 12.0, 5.2, 2.0);
    ctx.fill();
    ctx.stroke();
    // Sand goggles resting on brow
    ctx.fillStyle = '#292524';
    ctx.fillRect(dir > 0 ? 1.2 : -5.8, -3.4, 4.6, 2.2);
    ctx.fillStyle = '#fcd34d';
    ctx.fillRect(dir > 0 ? 1.8 : -5.2, -3.0, 1.5, 1.4);
    ctx.fillRect(dir > 0 ? 3.8 : -3.2, -3.0, 1.5, 1.4);
    ctx.restore();
  },

  drawUkDesertRatWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const aim = (unit.aimAngle || 0) * 0.7;
    const rx = recoil * 2.5;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 2.5);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Sun-tanned arms
    ctx.strokeStyle = '#b5845b';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, 0, -1, 10 - rx, 1.8, 8.2, 8.2, 1);
    renderer.drawArmIK(ctx, -1, -1, 3 - rx, 2.5, 8.0, 8.0, 1);

    // Iconic Minimalist Steel-Tube Sten Mk.II SMG (司登 Mk.II 極簡鋼管槍＋側插彈匣)
    // Wire T-stock
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6 - rx, 2.8);
    ctx.lineTo(-6 - rx, -0.5);
    ctx.moveTo(-6 - rx, 1.2);
    ctx.lineTo(3 - rx, 0.2);
    ctx.stroke();
    // Tubular receiver & perforated jacket
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(3 - rx, -1.2, 18, 2.4);
    // Horizontal side-protruding magazine silhouette
    ctx.fillStyle = '#111827';
    ctx.fillRect(10 - rx, 1.2, 3.2, 4.2);

    if ((unit.fireFlash || 0) > 0.01) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.beginPath();
      ctx.moveTo(21 - rx, 0);
      ctx.lineTo(31 - rx, -3.5);
      ctx.lineTo(28 - rx, 0);
      ctx.lineTo(31 - rx, 3.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 9. [Collector SSR] British SAS "Night Phantom" Commando (Commando)
   * Sand SAS Beret (Gold Winged Dagger), Black Turtleneck Sweater, Shadow Afterimages,
   * Silenced Sten Mk.IIS (Cyan Vapor Flash) + Dual Reverse-Grip Fairbairn-Sykes Dagger X-Cross Flurry!
   */
  drawSasPhantomUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, isMoving } = pose;

    // Signature SSR Effect: Faint dark-cyan phantom afterimage trail while moving!
    if (isMoving) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(headX - dir * 10, headY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(shoulderX - dir * 10, shoulderY);
      ctx.lineTo(hipX - dir * 10, hipY);
      ctx.stroke();
      ctx.restore();
    }

    // 1. Pitch-Black SAS Commando Turtleneck Wool Sweater + Tactical Rig (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.5, 4.8, '#181a1f', '#090a0d', 2.2, (c, len) => {
      c.strokeStyle = '#334155';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-2.4, -len);
      c.lineTo(-2.0, 0.5);
      c.moveTo(2.4, -len);
      c.lineTo(2.0, 0.5);
      c.stroke();
    });
    // Smoke grenade canister at hip
    ctx.fillStyle = '#475569';
    ctx.fillRect(hipX - dir * 4.5 - 1.5, hipY - 2.5, 3.0, 4.8);

    // 2. Iconic Sand-Colored SAS Beret with Gold Winged-Dagger Cap Badge (沙色 SAS 貝雷帽＋金翼匕首徽)
    ctx.save();
    ctx.translate(headX, headY);
    // Night-camo face paint stripes across face
    ctx.fillStyle = '#334155';
    ctx.fillRect(dir > 0 ? 1.5 : -5.0, -1.8, 3.5, 1.2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(dir > 0 ? 3.2 : -4.2, -1.5, 1.3, 1.0);

    // Tilted Sand SAS Beret
    ctx.fillStyle = '#cbb381';
    ctx.strokeStyle = '#5c4e31';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.ellipse(-dir * 1.2, -5.2, 7.6, 3.6, -dir * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Black leather beret headband
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5.8, -3.2);
    ctx.lineTo(5.8, -3.2);
    ctx.stroke();
    // Gold SAS Winged-Dagger Emblem
    ctx.fillStyle = '#facc15';
    ctx.fillRect(dir * 2.5 - 1.5, -5.6, 3.0, 1.8);
    ctx.restore();
  },

  /**
   * Draws the dummy enemy stickman for SAS Phantom's Showcase Assassination Preview
   * (standing -> backstabbed flat on floor -> cyan suppressed headshot spark!).
   */
  drawSasDummyVictim(ctx, dummyX, cycle) {
    const isDown = cycle >= 0.3;
    const isShot = cycle >= 0.62;
    const fallP = isDown ? Math.min(1, (cycle - 0.3) / 0.14) : 0;

    ctx.save();
    ctx.translate(dummyX, 0);
    ctx.strokeStyle = isShot ? '#52525b' : '#18181b';
    ctx.fillStyle = isShot ? '#52525b' : '#18181b';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.rotate(-fallP * 1.46);
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-4, 0);
    ctx.moveTo(0, -17);
    ctx.lineTo(4, 0);
    ctx.moveTo(0, -17);
    ctx.lineTo(0, -34);
    ctx.moveTo(0, -31);
    ctx.lineTo(-7, -23);
    ctx.moveTo(0, -31);
    ctx.lineTo(6, -24);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -39, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -47, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Cyan suppressed headshot spark on downed enemy's head!
    if (cycle >= 0.62 && cycle < 0.76) {
      const fa = 1 - (cycle - 0.62) / 0.14;
      ctx.strokeStyle = `rgba(56, 189, 248, ${fa.toFixed(2)})`;
      ctx.lineWidth = 2.0;
      const r = 4 + (1 - fa) * 8;
      ctx.beginPath();
      ctx.moveTo(-r, -39);
      ctx.lineTo(r, -39);
      ctx.moveTo(0, -39 - r);
      ctx.lineTo(0, -39 + r);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSasPhantomWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const isAssassinateCombat = !!unit.assassinateState;

    // 1. LIVE COMBAT & SHOWCASE ASSASSINATION (SAS HIMSELF performs all 4 stages — no shadow clone!)
    if (isAssassinateCombat) {
      const st = unit.assassinateState;
      const ph = st.phase; // 'dash' | 'stab' | 'execute' | 'roll'
      const p = st.phaseProg || 0;
      ctx.save();
      ctx.translate(shoulderX, shoulderY + 1.5);
      ctx.scale(dir, 1);

      if (ph === 'dash') {
        ctx.strokeStyle = '#181a1f';
        ctx.lineWidth = 2.6;
        renderer.drawArmIK(ctx, 0, 0, 10, 4, 8.5, 8.5, 1);
        renderer.drawArmIK(ctx, 0, 0, -7, 6, 8.5, 8.5, -1);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(-8 - k * 6, -4 + k * 5);
          ctx.lineTo(-22 - k * 6, -4 + k * 5);
          ctx.stroke();
        }
      } else if (ph === 'stab') {
        const thrust = Math.sin(Math.min(1, p) * Math.PI);
        const hx = 10 + thrust * 9;
        const hy = -2 + thrust * 11;
        ctx.strokeStyle = '#181a1f';
        ctx.lineWidth = 2.6;
        renderer.drawArmIK(ctx, 0, 0, hx, hy, 8.8, 8.8, 1);
        renderer.drawArmIK(ctx, 0, 0, 5, 6, 8.2, 8.2, 1);
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(0.85);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-4, -1, 4.5, 2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0.5, -0.9, 11, 1.8);
        ctx.restore();
        if (thrust > 0.35) {
          ctx.strokeStyle = `rgba(34, 211, 238, ${(thrust * 0.9).toFixed(2)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(hx - 2, hy - 8);
          ctx.lineTo(hx + 10, hy + 10);
          ctx.stroke();
        }
      } else if (ph === 'execute') {
        const recoilKick = p > 0.42 && p < 0.72 ? Math.sin(((p - 0.42) / 0.3) * Math.PI) * 3.2 : 0;
        ctx.rotate(0.92);
        ctx.strokeStyle = '#181a1f';
        ctx.lineWidth = 2.6;
        renderer.drawArmIK(ctx, 0, 0, 11.5 - recoilKick, 1.8, 8.5, 8.5, 1);
        renderer.drawArmIK(ctx, 0, 0, 3.0 - recoilKick, 2.2, 8.2, 8.2, 1);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-5 - recoilKick, 0.2, 7.5, 2.2);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(2.5 - recoilKick, -0.5, 9, 2.6);
        ctx.fillStyle = '#334155';
        ctx.fillRect(11.5 - recoilKick, -0.3, 10.5, 2.3);
        if (p > 0.42 && p < 0.65) {
          const fa = 1 - (p - 0.42) / 0.23;
          ctx.fillStyle = `rgba(56, 189, 248, ${fa.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(25.5 - recoilKick, 0.8, 7.5 * fa, 3.2 * fa, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 255, 255, ${fa.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(23.5 - recoilKick, 0.8, 2.6 * fa, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ph === 'roll') {
        ctx.strokeStyle = '#181a1f';
        ctx.lineWidth = 2.5;
        renderer.drawArmIK(ctx, 0, 0, 6, 8, 7.5, 7.5, 1);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.68)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 6, 15, p * Math.PI * 2, p * Math.PI * 2 + Math.PI * 1.25);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // RANGED: Silenced Sten Mk.IIS (Cloth-Wrapped Long Suppressor + Cold Cyan Suppressed Vapor Flash!)
    const aim = (unit.aimAngle || 0) * 0.7;
    const rx = recoil * 2.0;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 2.5);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    ctx.strokeStyle = '#181a1f';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, 0, -1, 11 - rx, 1.8, 8.2, 8.2, 1);
    renderer.drawArmIK(ctx, -1, -1, 3 - rx, 2.5, 8.0, 8.0, 1);

    // Wire stock + receiver
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6 - rx, 2.5);
    ctx.lineTo(3 - rx, 0.2);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.fillRect(3 - rx, -1.2, 11, 2.4);
    ctx.fillRect(9 - rx, 1.2, 3.0, 4.0);
    // Long thick integral suppressor tube wrapped in olive canvas!
    ctx.fillStyle = '#364135';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.fillRect(14 - rx, -1.6, 13.5, 3.2);
    ctx.strokeRect(14 - rx, -1.6, 13.5, 3.2);
    // Canvas wrap criss-cross stripes
    ctx.strokeStyle = '#6b705c';
    ctx.lineWidth = 0.9;
    for (const wx of [16, 19.5, 23]) {
      ctx.beginPath();
      ctx.moveTo(wx - rx, -1.5);
      ctx.lineTo(wx + 1.5 - rx, 1.5);
      ctx.stroke();
    }

    // Cold cyan-white suppressed vapor puff instead of loud orange flame!
    if ((unit.fireFlash || 0) > 0.008) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
      ctx.beginPath();
      ctx.ellipse(30.5 - rx, 0, 4.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  // =========================================================================
  // BATCH 2: USMC TRENCH (R), GER PANZERSCHRECK (SR), OBSIDIAN FLAMER (SSR)
  // =========================================================================

  /**
   * 4. [Common R] USMC Pacific Trench Sweeper (Shotgunner)
   * Frogskin Camo M1 Helmet, Rolled-Sleeve Tropical Tunic, Red 12G Shell Bandolier, M1897 Bayonet Trench Gun
   */
  drawUsmcTrenchUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Dark Tropical Green USMC Utility Shirt (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.5, 4.2, '#475c42', '#1f2b1d', 2.0);

    // Diagonal Bandolier packed with Red 12-Gauge Shotgun Shells with Brass Heads (斜背紅色 12G 霰彈帶!)
    ctx.strokeStyle = '#3b2b1a';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(shoulderX - dir * 3.0, shoulderY - 0.5);
    ctx.lineTo(hipX + dir * 3.2, hipY + 1.0);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const t = 0.2 + i * 0.2;
      const sx = shoulderX - dir * 3.0 + dir * 6.2 * t;
      const sy = shoulderY - 0.5 + (hipY - shoulderY + 1.5) * t;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(sx - 1.1, sy - 1.5, 2.2, 3.0);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(sx - 1.1, sy - 1.8, 2.2, 0.9);
    }

    // Canvas web belt & canvas leggings
    ctx.strokeStyle = '#8b7d5b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.5, hipY + 0.5);
    ctx.lineTo(hipX + 4.5, hipY + 0.5);
    ctx.stroke();

    // 2. Iconic Pacific Frogskin Camouflage M1 Steel Helmet (青蛙皮迷彩鋼盔罩)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#6c7c4a';
    ctx.strokeStyle = '#252c18';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(dir * 7.2, -0.2);
    ctx.lineTo(-dir * 7.2, -0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Frogskin camo mottled spots (tan + dark brown + forest green)
    ctx.fillStyle = '#a68d5b';
    ctx.beginPath();
    ctx.arc(-dir * 2.2, -4.6, 1.8, 0, Math.PI * 2);
    ctx.arc(dir * 2.8, -2.6, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f2e1e';
    ctx.beginPath();
    ctx.arc(dir * 0.6, -5.5, 1.5, 0, Math.PI * 2);
    ctx.arc(-dir * 3.6, -2.0, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawUsmcTrenchWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const aim = unit.aimAngle || 0;
    const rx = recoil * 4.2;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 1);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Rolled-sleeve tanned arms (捲袖古銅色手臂)
    ctx.strokeStyle = '#b07d56';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, 0, 0, 13 - rx, 2.8, 8.5, 8.5, 1);
    renderer.drawArmIK(ctx, -1, 0.5, 3.5 - rx, 3.2, 8.2, 8.2, 1);

    // Winchester M1897 "Trench Broom" Shotgun (溫徹斯特戰壕掃帚＋散熱孔護木＋長刺刀)
    ctx.strokeStyle = '#7c3f1d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-5 - rx, 4.0);
    ctx.lineTo(4.5 - rx, 1.4);
    ctx.stroke();
    // Receiver + perforated steel heat shield + tubular magazine
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(4 - rx, -0.8, 22, 2.4);
    ctx.fillStyle = '#9ca3af';
    for (const hx of [13, 16, 19, 22]) {
      ctx.fillRect(hx - rx, -0.3, 1.4, 1.0);
    }
    // Pump wooden forend
    ctx.fillStyle = '#92400e';
    ctx.fillRect(10.5 - rx, 1.5, 6.5, 2.0);
    // Iconic M1917 Long Trench Bayonet beneath muzzle!
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(23 - rx, 2.2);
    ctx.lineTo(34 - rx, 2.2);
    ctx.stroke();

    if ((unit.fireFlash || 0) > 0.01) {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.94)';
      ctx.beginPath();
      ctx.moveTo(26 - rx, 0.2);
      ctx.lineTo(40 - rx, -6.5);
      ctx.lineTo(35 - rx, 0.2);
      ctx.lineTo(40 - rx, 6.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 5. [Rare SR] German Panzerschreck Anti-Tank Hunter (Bazooka)
   * Splinter Camo M40 Helmet + Goggles, Smock, Square Blast-Shield Panzerschreck + Long Backblast Flame & Smoke!
   */
  drawGerPanzerschreckUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. German Splinter-Camo Smock (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.8, 5.5, '#5c6152', '#242820', 2.2, (c, len) => {
      c.fillStyle = '#3f3629';
      c.beginPath();
      c.moveTo(-3, -len + 2);
      c.lineTo(1, -len + 6);
      c.lineTo(-3.5, -len + 9);
      c.closePath();
      c.fill();
    });

    // Anti-tank Teller mine disc slung at rear hip
    ctx.fillStyle = '#3f453a';
    ctx.strokeStyle = '#181b16';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(hipX - dir * 5.2, hipY + 1.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. M40 Steel Helmet with Splinter Cover & Dust Goggles (M40 裂片迷彩鋼盔＋護目鏡)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#555c4a';
    ctx.strokeStyle = '#1b1e18';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.6, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(dir * 7.6, 0.2);
    ctx.lineTo(-dir * 7.6, 0.8); // classic deeper M40 neck skirt
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dust goggles resting on helmet brow
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(dir > 0 ? 1.5 : -6.2, -3.5, 4.7, 2.2);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(dir > 0 ? 2.2 : -5.5, -3.1, 1.5, 1.4);
    ctx.fillRect(dir > 0 ? 4.2 : -3.5, -3.1, 1.5, 1.4);
    ctx.restore();
  },

  drawGerPanzerschreckWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil, shootAnim } = pose;
    const aim = (unit.aimAngle || 0) * 0.7;
    const rx = recoil * 3.2;

    ctx.save();
    // Signature SR Animation: braces slightly lower behind the steel blast shield when firing!
    const braceDrop = shootAnim > 0.05 ? 2.5 : 0;
    ctx.translate(shoulderX, shoulderY - 1.5 + braceDrop);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Arms supporting heavy over-shoulder launcher
    ctx.strokeStyle = '#5c6152';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, 0, 1.5, 9 - rx, 1.5, 8.2, 8.2, 1);
    renderer.drawArmIK(ctx, -1, 1.5, 2 - rx, 2.5, 8.0, 8.0, 1);

    // Heavy Panzerschreck 88mm Launcher Tube (坦克殺手粗管身)
    ctx.fillStyle = '#4b5346';
    ctx.strokeStyle = '#181c16';
    ctx.lineWidth = 1.0;
    ctx.fillRect(-13 - rx, -2.5, 39, 4.8);
    ctx.strokeRect(-13 - rx, -2.5, 39, 4.8);
    // Rear venturi ring
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-13.5 - rx, -3.6);
    ctx.lineTo(-13.5 - rx, 3.6);
    ctx.stroke();

    // SIGNATURE SQUARE STEEL BLAST SHIELD WITH GLASS VIEWPORT (方形防焰鋼板＋觀察窗!)
    ctx.fillStyle = '#5a6354';
    ctx.strokeStyle = '#1b1f19';
    ctx.lineWidth = 1.1;
    ctx.fillRect(10 - rx, -9.5, 4.2, 17.5);
    ctx.strokeRect(10 - rx, -9.5, 4.2, 17.5);
    // Glass viewport slot on blast shield
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(10.8 - rx, -7.2, 2.6, 3.2);

    // SIGNATURE SR EFFECT: Dramatic Long Rear Backblast Flame + Smoke Rings on Fire!
    if ((unit.fireFlash || 0) > 0.01 || shootAnim > 0.35) {
      const f = Math.max(unit.fireFlash ? 1 : 0, (shootAnim - 0.35) / 0.65);
      // Forward muzzle flash
      ctx.fillStyle = `rgba(253, 224, 71, ${(f * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(26 - rx, 0);
      ctx.lineTo(35 - rx, -4.5);
      ctx.lineTo(35 - rx, 4.5);
      ctx.closePath();
      ctx.fill();

      // Rear backblast fiery cone!
      ctx.fillStyle = `rgba(249, 115, 22, ${(f * 0.92).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(-14 - rx, -1.5);
      ctx.lineTo(-36 - rx - (1 - f) * 8, -7.5);
      ctx.lineTo(-32 - rx, 0);
      ctx.lineTo(-36 - rx - (1 - f) * 8, 7.5);
      ctx.lineTo(-14 - rx, 1.5);
      ctx.closePath();
      ctx.fill();

      // White backblast smoke rings expanding backward
      ctx.strokeStyle = `rgba(226, 232, 240, ${(f * 0.65).toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(-26 - (1 - f) * 14, 0, 3.5, 7 + (1 - f) * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },

  /**
   * 6. [Collector SSR] Obsidian Heavy-Armor Flamethrower (Flamethrower)
   * Redesigned to faithfully match the iconic WWII Stahlhelm + Heavy Gas Mask + Corrugated Hose + Field-Grey Y-Strap Tunic + Black Leather Gauntlets reference!
   * (Keeps the beloved Blue Pilot Flame + 3-Layer Flame Jet + 60° Sweeping Firewall!)
   */
  drawObsidianFlamerUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. Dark Iron-Steel Pressurized Fuel Pack on Back + Corrugated Breathing Hose Over Shoulder
    ctx.fillStyle = '#3a3e42';
    ctx.strokeStyle = '#111315';
    ctx.lineWidth = 1.05;
    for (let i = 0; i < 2; i++) {
      const tx = shoulderX - dir * (6.8 + i * 3.0);
      ctx.beginPath();
      ctx.roundRect(tx - 1.8, shoulderY - 1.2, 3.6, 15.0, 1.6);
      ctx.fill();
      ctx.stroke();
    }
    // Thick corrugated rubber gas-mask hose looping over rear shoulder!
    ctx.strokeStyle = '#1b1d20';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(headX + dir * 1.5, headY + 3.5);
    ctx.quadraticCurveTo(shoulderX - dir * 5.5, shoulderY - 3.8, shoulderX - dir * 7.8, shoulderY + 3.5);
    ctx.stroke();
    // Corrugated hose rib highlights
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([1.2, 1.6]);
    ctx.beginPath();
    ctx.moveTo(headX + dir * 1.5, headY + 3.5);
    ctx.quadraticCurveTo(shoulderX - dir * 5.5, shoulderY - 3.8, shoulderX - dir * 7.8, shoulderY + 3.5);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Authentic WWII Field-Grey Wool Tunic with Chest Pockets & Black Leather Y-Straps (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.8, 5.8, '#6b6f6c', '#252826', 1.8, (c, len) => {
      c.strokeStyle = '#383c39';
      c.lineWidth = 0.85;
      c.strokeRect(dir * 0.8 - 1.6, -len + 1.8, 3.2, 3.2);
      c.strokeStyle = '#161719';
      c.lineWidth = 1.85;
      c.beginPath();
      c.moveTo(-2.6, -len - 0.8);
      c.lineTo(-2.3, 0.5);
      c.moveTo(2.6, -len - 0.8);
      c.lineTo(2.3, 0.5);
      c.stroke();
      c.fillStyle = '#cbd5e1';
      c.fillRect(-3.4, -len + 5.0, 1.7, 1.2);
      c.fillRect(1.7, -len + 5.0, 1.7, 1.2);
    });

    // Waist belt + silver rectangular buckle
    ctx.strokeStyle = '#18191b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.9, hipY + 0.5);
    ctx.lineTo(hipX + 4.9, hipY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(hipX + dir * 1.4 - 1.3, hipY - 0.9, 2.6, 2.6);

    // 3. Iconic M35/M40 Deep-Skirt Stahlhelm + Teardrop Gas Mask Lenses + Side Filter Canister (德式鋼盔＋大型水滴雙目防毒面具＋側掛濾毒罐!)
    ctx.save();
    ctx.translate(headX, headY);
    // Gas mask dark rubber face shell
    ctx.fillStyle = '#1f2226';
    ctx.strokeStyle = '#090a0c';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(dir * 1.2, 1.0, 4.8, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Large reflective teardrop glass goggle lenses (大水滴反光目鏡)
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(dir * 3.4, -0.4, 2.0, 2.5, dir * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crisp specular glass glint inside lens
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(dir * 3.8, -1.2, 0.75, 0, Math.PI * 2);
    ctx.fill();

    // Side cylindrical gas-mask filter canister (側面圓柱濾毒罐!)
    ctx.fillStyle = '#2e3338';
    ctx.strokeStyle = '#0d0f11';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(dir * 5.2, 2.6, 2.4, 2.9, dir * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(dir * 3.8, 1.6);
    ctx.lineTo(dir * 6.2, 3.4);
    ctx.stroke();

    // Classic M35/M40 Steel Stahlhelm sitting cleanly over the gas mask brow!
    ctx.fillStyle = '#363a3e';
    ctx.strokeStyle = '#111315';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -2.0, 6.8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(dir * 7.8, -0.8); // front visor peak
    ctx.lineTo(dir * 5.0, -1.2);
    ctx.lineTo(-dir * 3.2, 1.4); // iconic deep Stahlhelm rear neck skirt!
    ctx.lineTo(-dir * 7.6, 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle metallic steel highlight on Stahlhelm dome
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(-dir * 0.8, -3.5, 4.2, Math.PI * 1.15, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
  },

  drawObsidianFlamerWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, hipX, hipY, dir, recoil, shootAnim, time } = pose;
    const isSweep = !!unit._previewFireSweep;
    const sweepAngle = isSweep ? Math.sin((time || 0) * 5.2) * 0.48 : (unit.aimAngle || 0) * 0.7;
    const rx = recoil * 2.2;

    // Armored flexible fuel hose from back tanks to projector!
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(hipX - dir * 6, hipY - 2);
    ctx.quadraticCurveTo(hipX, hipY + 7, shoulderX + dir * 7, shoulderY + 5);
    ctx.stroke();

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 3.2);
    ctx.scale(dir, 1);
    ctx.rotate(sweepAngle);

    // Field-grey sleeves + heavy black leather gauntlet gloves (原野灰袖＋黑色長筒皮革防火手套!)
    ctx.strokeStyle = '#6b6f6c';
    ctx.lineWidth = 2.9;
    renderer.drawArmIK(ctx, 0, -1.5, 11 - rx, 1.8, 8.5, 8.5, 1);
    renderer.drawArmIK(ctx, -1, -1.5, 3 - rx, 2.5, 8.2, 8.2, 1);
    ctx.fillStyle = '#141517';
    ctx.beginPath();
    ctx.arc(11 - rx, 1.8, 2.1, 0, Math.PI * 2);
    ctx.arc(3 - rx, 2.5, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Twin-Barrel Obsidian Heavy Flame Projector (重型雙管噴火槍)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.0;
    ctx.fillRect(2 - rx, -2.0, 22, 4.2);
    ctx.strokeRect(2 - rx, -2.0, 22, 4.2);
    // Copper ignition tip nozzle
    ctx.fillStyle = '#d97706';
    ctx.fillRect(23.5 - rx, -1.6, 3.0, 3.4);

    // CONSTANT JUMPING BLUE PILOT FLAME AT NOZZLE (常駐藍色母火點火苗!)
    const flick = Math.sin((time || 0) * 26) * 1.4;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.beginPath();
    ctx.ellipse(28.5 - rx, 0.1 + flick * 0.25, 3.2 + Math.abs(flick) * 0.5, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(27.8 - rx, 0.1, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // SIGNATURE SSR 3-LAYER FLAME JET (藍白高溫核 ➔ 橘紅烈焰 ➔ 黑煙火舌!)
    if ((unit.fireFlash || 0) > 0.01 || shootAnim > 0.15 || isSweep) {
      const len = 36 + Math.sin((time || 0) * 32) * 7;
      // Outer orange-crimson inferno cone
      const fGrad = ctx.createLinearGradient(26 - rx, 0, 26 - rx + len, 0);
      fGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      fGrad.addColorStop(0.22, 'rgba(56, 189, 248, 0.92)');
      fGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.88)');
      fGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(26 - rx, -1.2);
      ctx.quadraticCurveTo(26 - rx + len * 0.55, -8.5 + flick, 26 - rx + len, -3 + flick * 1.5);
      ctx.lineTo(26 - rx + len, 4 + flick * 1.2);
      ctx.quadraticCurveTo(26 - rx + len * 0.55, 9.2 - flick, 26 - rx, 1.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  // =========================================================================
  // BATCH 1: US 101ST AIRBORNE (R), UK BREN GUNNER (SR), GERMAN OFFICER (SSR)
  // =========================================================================

  /**
   * 1. [Common R] US 101st Airborne "Screaming Eagles" (Rifleman)
   * M42 Khaki Jump Jacket, Netted M1 Helmet with Ace of Spades, Jump Boots, Detailed Garand
   */
  drawUs101stUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, isMoving, runPhase } = pose;

    // 1. M42 Khaki-Olive Paratrooper Multi-Pocket Jump Jacket (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.5, 4.8, '#8b8362', '#3f3b2a', 2.0, (c, len) => {
      c.strokeStyle = '#57513a';
      c.lineWidth = 0.9;
      c.strokeRect(dir * 0.5 - 1.5, -len + 2, 3.0, 3.2);
      c.strokeStyle = '#6c6348';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-dir * 2.5, -len);
      c.lineTo(dir * 2.5, 1);
      c.stroke();
    });

    // Waist web belt + cargo leg pockets + Corcoran brown leather jump boots
    ctx.strokeStyle = '#5c533c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.5, hipY + 0.5);
    ctx.lineTo(hipX + 4.5, hipY + 0.5);
    ctx.stroke();

    // Brown leather Corcoran jump boots on ankles
    for (const ph of [0, Math.PI]) {
      const swing = isMoving ? Math.sin(runPhase + ph) : ph === 0 ? 0.35 : -0.35;
      const fx = hipX + dir * (isMoving ? swing * 10 : ph === 0 ? 5 : -4);
      const fy = Math.min(-0.5, hipY + 15.5);
      ctx.strokeStyle = '#5c3419';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(fx - dir * 0.5, fy - 4.2);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }

    // 2. Iconic M1 Steel Helmet with Camo Netting & White Ace of Spades (黑桃 A 網罩鋼盔)
    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = '#4c573c';
    ctx.strokeStyle = '#1f2418';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(dir * 7.2, -0.2);
    ctx.lineTo(-dir * 7.2, -0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cross-hatched helmet net mesh
    ctx.strokeStyle = 'rgba(28, 32, 22, 0.52)';
    ctx.lineWidth = 0.65;
    for (const nx of [-3.5, 0, 3.5]) {
      ctx.beginPath();
      ctx.moveTo(nx, -7.2);
      ctx.lineTo(nx + dir * 1.4, -0.6);
      ctx.stroke();
    }

    // Crisp White Ace of Spades 506th PIR insignia on helmet side!
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(dir * 1.5, -3.5, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(dir * 1.5 - 0.5, -2.5, 1.0, 1.3);
    ctx.restore();
  },

  drawUs101stWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const aim = unit.aimAngle || 0;
    const rx = recoil * 3.5;

    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    ctx.strokeStyle = '#8b8362';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, 0, 0, 12 - rx, 2.5, 8.5, 8.5, 1);
    renderer.drawArmIK(ctx, -1, 0.5, 4 - rx, 3.4, 8.2, 8.2, 1);

    // Detailed Walnut M1 Garand with Tan Canvas Sling (核桃木加蘭德＋帆布背帶)
    ctx.strokeStyle = '#7c431f';
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(-4.5 - rx, 3.8);
    ctx.lineTo(4.5 - rx, 1.4);
    ctx.lineTo(18.5 - rx, 1.2);
    ctx.stroke();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(5 - rx, 0.2);
    ctx.lineTo(26 - rx, 0.2);
    ctx.stroke();
    // Tan canvas sling hanging beneath forend
    ctx.strokeStyle = '#b49f73';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1 - rx, 3.5);
    ctx.quadraticCurveTo(8 - rx, 6.8, 17 - rx, 2.2);
    ctx.stroke();

    if ((unit.fireFlash || 0) > 0.01) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.beginPath();
      ctx.moveTo(26 - rx, 0.2);
      ctx.lineTo(36 - rx, -3.5);
      ctx.lineTo(33 - rx, 0.2);
      ctx.lineTo(36 - rx, 4.0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 2. [Rare SR] British Bren Gunner (MG)
   * Iconic Mk.II Brodie "Saucer" Helmet, Battledress Wool Tunic, Top-Fed Bren LMG + Top Reload Animation!
   */
  drawUkBrenUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir } = pose;

    // 1. British P37 Khaki Wool Battledress Blouse (aligned to spine!)
    this.drawAlignedTunic(ctx, pose, 4.6, 4.2, '#7e704c', '#3a3320', 1.8, (c, len) => {
      c.strokeStyle = '#a3956e';
      c.lineWidth = 1.7;
      c.beginPath();
      c.moveTo(-2.6, -len);
      c.lineTo(-2.2, 0.5);
      c.moveTo(2.6, -len);
      c.lineTo(2.2, 0.5);
      c.stroke();
    });
    ctx.fillStyle = '#92845d';
    ctx.strokeStyle = '#403824';
    ctx.lineWidth = 0.8;
    ctx.fillRect(hipX + dir * 1.6 - 2, hipY - 3.6, 4.2, 4.2);
    ctx.strokeRect(hipX + dir * 1.6 - 2, hipY - 3.6, 4.2, 4.2);

    // 2. Iconic Mk.II Brodie "Saucer" Steel Helmet (飛碟型布洛迪鋼盔 — 超寬平沿!)
    ctx.save();
    ctx.translate(headX, headY);
    // Low shallow dome
    ctx.fillStyle = '#59553e';
    ctx.strokeStyle = '#242218';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, -3.2, 5.8, 3.4, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Signature wide flat saucer brim!
    ctx.fillStyle = '#6b664b';
    ctx.beginPath();
    ctx.ellipse(0, -2.5, 9.8, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Subtle crown highlight
    ctx.strokeStyle = 'rgba(235, 230, 195, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-3.2, -5.2);
    ctx.lineTo(3.2, -5.2);
    ctx.stroke();
    ctx.restore();
  },

  drawUkBrenWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const isReloading = (unit.reloadTimer || 0) > 0 && (unit.reloadTime || 0) > 0;
    const reloadProg = isReloading ? 1 - unit.reloadTimer / unit.reloadTime : 0;
    const mgP = unit.mgDeployProgress !== undefined ? unit.mgDeployProgress : 1;
    const isTransition = unit.mgState === 'deploying' || unit.mgState === 'packing';

    // Distinct SR British Bren LMG 3-Stage Folding-Bipod & Top-Carry-Handle Animation!
    // Stage 1 (0 -> 0.38): Snap folding front bipod legs open 90 deg from under barrel
    // Stage 2 (0.38 -> 0.72): Level Bren from top-carry-handle hip carry into shoulder & grip rear stock
    // Stage 3 (0.72 -> 1.00): Tap-check the iconic top-mounted curved Bren magazine!
    const bipodOpen = Math.max(0, Math.min(1, mgP / 0.38));
    const levelProg = Math.max(0, Math.min(1, (mgP - 0.34) / 0.38));
    const tapProg = Math.max(0, Math.min(1, (mgP - 0.72) / 0.28));
    const tapPulse = isTransition && tapProg > 0 && tapProg < 1 ? Math.sin(tapProg * Math.PI) : 0;

    const carryPitch = (1 - levelProg) * 0.24;
    const carryDropY = (1 - levelProg) * 3.8;
    const aim = isReloading ? -0.15 : carryPitch + (unit.aimAngle || 0) * 0.65 * levelProg;
    const rx = recoil * 2.8;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 3.2 + carryDropY);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Left / Support arm:
    // - Mobile: grips the iconic Bren top barrel carry handle!
    // - Stage 1: snaps front bipod legs down!
    // - Deployed: shifts back to authentic British rear-buttstock under-grip!
    let lHandX = 11 - rx;
    let lHandY = 2.0;
    if (mgP < 0.08) {
      // Holding top carry handle
      lHandX = 16.5 - rx;
      lHandY = -5.2;
    } else if (isTransition && mgP < 0.42) {
      // Reaching forward to snap folding bipod legs open
      lHandX = 21 - rx;
      lHandY = 2.8 + bipodOpen * 2.2;
    } else {
      // Shifting to rear wooden butt-grip (authentic Bren LMG left-hand technique)
      lHandX = 11 - levelProg * 12.5 - rx;
      lHandY = 2.0 + levelProg * 2.4;
    }
    ctx.strokeStyle = '#7e704c';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, 0, -1.5, lHandX, lHandY, 8.8, 8.8, 1);

    // Right arm:
    // - Reloading: reaches OVER TOP to pull & slap the top-mounted Bren curved magazine!
    // - Stage 3 Deploy: reaches up to tap-check the top curved magazine!
    let rHandX = 3.5 - rx;
    let rHandY = 2.6;
    let magLiftY = 0;
    if (isReloading) {
      const lift = Math.sin(reloadProg * Math.PI);
      rHandX = 11.5 - rx;
      rHandY = -5.5 - lift * 8.5;
      magLiftY = -lift * 9.5;
    } else if (tapPulse > 0.05) {
      rHandX = 3.5 + tapPulse * 9.0 - rx;
      rHandY = 2.6 - tapPulse * 11.5;
      magLiftY = -tapPulse * 1.4;
    }
    renderer.drawArmIK(ctx, -1, -1.5, rHandX, rHandY, 8.6, 8.6, 1);

    // Bren LMG Wooden Buttstock
    ctx.fillStyle = '#7a421d';
    ctx.strokeStyle = '#381c0a';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-6 - rx, 4.6);
    ctx.lineTo(-6 - rx, 0.6);
    ctx.lineTo(4 - rx, -0.4);
    ctx.lineTo(4 - rx, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heavy Square Bren Receiver + Barrel + Top Carry Handle + Conical Flash Hider
    ctx.fillStyle = '#272c33';
    ctx.strokeStyle = '#0e1114';
    ctx.lineWidth = 0.9;
    ctx.fillRect(3.5 - rx, -1.8, 12, 4.0);
    ctx.strokeRect(3.5 - rx, -1.8, 12, 4.0);
    // Iconic Bren Top Barrel Carry Handle (wood-wrapped loop above barrel)
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(15.2 - rx, -1.2);
    ctx.lineTo(15.6 - rx, -5.2);
    ctx.lineTo(20.0 - rx, -5.2);
    ctx.lineTo(20.2 - rx, -1.2);
    ctx.stroke();
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(16.0 - rx, -5.2);
    ctx.lineTo(19.6 - rx, -5.2);
    ctx.stroke();

    // Barrel & gas cylinder
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(15.5 - rx, -0.6);
    ctx.lineTo(29.5 - rx, -0.6);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15.5 - rx, 1.4);
    ctx.lineTo(24.5 - rx, 1.4);
    ctx.stroke();
    // Conical flash hider
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.moveTo(28.5 - rx, -1.5);
    ctx.lineTo(32 - rx, -2.4);
    ctx.lineTo(32 - rx, 1.2);
    ctx.lineTo(28.5 - rx, 0.3);
    ctx.closePath();
    ctx.fill();

    // Articulated Folding Front Bipod (swings smoothly from folded-under-barrel to planted V-bipod!)
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 1.45;
    const pivotX = 23 - rx;
    const pivotY = 1.5;
    // When bipodOpen=0: folded backward along barrel (-9.5, +1.2); when bipodOpen=1: splayed down (+3.5/-3.5, +10.5)
    const leg1X = pivotX + (-9.5 * (1 - bipodOpen) + 3.8 * bipodOpen);
    const leg1Y = pivotY + (1.2 * (1 - bipodOpen) + 11.2 * bipodOpen);
    const leg2X = pivotX + (-9.5 * (1 - bipodOpen) - 3.6 * bipodOpen);
    const leg2Y = pivotY + (1.6 * (1 - bipodOpen) + 11.2 * bipodOpen);
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(leg1X, leg1Y);
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(leg2X, leg2Y);
    ctx.stroke();
    if (bipodOpen > 0.7) {
      // Bipod foot pads
      ctx.fillStyle = '#374151';
      ctx.fillRect(leg1X - 1.5, leg1Y - 0.6, 3.0, 1.4);
      ctx.fillRect(leg2X - 1.5, leg2Y - 0.6, 3.0, 1.4);
    }

    // SIGNATURE TOP-MOUNTED CURVED BREN MAGAZINE (正上方垂直弧形彈匣 — 換彈拔出／架設拍擊確認!)
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(10.5 - rx, -1.8 + magLiftY);
    ctx.quadraticCurveTo(10.8 - rx, -7.5 + magLiftY, 13.8 - rx, -11.5 + magLiftY);
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(10.5 - rx, -2.2 + magLiftY);
    ctx.quadraticCurveTo(10.8 - rx, -7.5 + magLiftY, 13.6 - rx, -11.2 + magLiftY);
    ctx.stroke();

    if ((unit.fireFlash || 0) > 0.01 && !isReloading) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.beginPath();
      ctx.moveTo(32 - rx, -0.6);
      ctx.lineTo(43 - rx, -4.6);
      ctx.lineTo(39 - rx, -0.6);
      ctx.lineTo(43 - rx, 3.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 3. [Collector SSR] German Panzergrenadier Officer (Officer)
   * Tall Peaked Visor Cap, Flowing Field-Grey Leather Greatcoat, Iron Cross, Luger P08 + Skyward Golden Signal Flare!
   */
  drawGerOfficerUniform(ctx, unit, pose) {
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, time, isMoving, runPhase } = pose;
    const coatFlow = Math.sin(time * (isMoving ? 9 : 2.6) + (unit.animSeed || 0)) * (isMoving ? 3.8 : 1.4);

    // 1. Flowing Field-Grey Long Leather Greatcoat (原野灰長款皮革風衣＋物理飄擺下擺)
    ctx.fillStyle = '#4b5552';
    ctx.strokeStyle = '#1f2523';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(shoulderX - dir * 4.5, shoulderY - 1.5);
    ctx.lineTo(shoulderX + dir * 4.5, shoulderY - 1.5);
    ctx.lineTo(hipX + dir * 5.2, hipY + 9.5);
    ctx.quadraticCurveTo(hipX - dir * 1, hipY + 11.5, hipX - dir * (9.5 + coatFlow), hipY + 10.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Double-breasted silver buttons & dark lapels (雙排銀扣＋翻領)
    ctx.fillStyle = '#cbd5e1';
    for (const by of [shoulderY + 2, shoulderY + 6, shoulderY + 10]) {
      ctx.beginPath();
      ctx.arc(shoulderX + dir * 2.0, by, 0.75, 0, Math.PI * 2);
      ctx.arc(shoulderX - dir * 0.4, by, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Knight's Iron Cross at collar (領口黑銀鐵十字勳章)
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 0.7;
    ctx.fillRect(shoulderX + dir * 0.8 - 1.5, shoulderY - 1.2, 3.0, 3.0);
    ctx.strokeRect(shoulderX + dir * 0.8 - 1.5, shoulderY - 1.2, 3.0, 3.0);

    // Black leather officer belt & silver buckle + slung field binoculars
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.8, hipY + 0.5);
    ctx.lineTo(hipX + 4.8, hipY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(hipX + dir * 1.5 - 1.2, hipY - 0.8, 2.4, 2.4);

    // High-gloss black officer jackboots (高筒亮黑馬靴)
    for (const ph of [0, Math.PI]) {
      const swing = isMoving ? Math.sin(runPhase + ph) : ph === 0 ? 0.3 : -0.3;
      const fx = hipX + dir * (isMoving ? swing * 9.5 : ph === 0 ? 4.5 : -3.8);
      const fy = Math.min(-0.5, hipY + 15.8);
      ctx.strokeStyle = '#0f1012';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(fx - dir * 0.4, fy - 6.5);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }

    // 2. Tall Saddle-Form Officer Peaked Visor Cap (高頂馬鞍大簷軍官帽＋銀色帽繩＋老鷹帽徽)
    ctx.save();
    ctx.translate(headX, headY);
    // High peaked field-grey crown
    ctx.fillStyle = '#4b5552';
    ctx.strokeStyle = '#181c1b';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-6.2, -2.5);
    ctx.lineTo(-7.2, -6.5);
    ctx.quadraticCurveTo(0, -9.2, dir * 7.8, -7.2);
    ctx.lineTo(dir * 5.8, -2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dark green cap band + silver chin cord
    ctx.fillStyle = '#1e2b25';
    ctx.fillRect(-5.8, -4.0, 11.6, 2.0);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4.5, -2.3);
    ctx.lineTo(dir * 5.5, -2.3);
    ctx.stroke();
    // Glossy black visor peak
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(dir * 1, -2.2);
    ctx.lineTo(dir * 9.5, -1.0);
    ctx.lineTo(dir * 4.5, -0.4);
    ctx.closePath();
    ctx.fill();
    // Silver eagle insignia & wreath cockade
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(dir * 2.2 - 1.8, -6.5, 3.6, 1.2);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(dir * 2.2, -3.2, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawGerOfficerWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, hipX, hipY, dir, recoil, shootAnim } = pose;
    const flareAnim = unit.signalFlareAnim || 0;
    const isFlare = flareAnim > 0.02 || unit._previewFlare;

    // Signature SSR Pose: Left hand dignified behind back! (單手背於身後威嚴姿態)
    ctx.strokeStyle = '#3f4744';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, shoulderX - dir * 1.5, shoulderY + 1, hipX - dir * 4.5, hipY + 1.5, 8.2, 8.2, -dir);

    if (isFlare) {
      // Skyward Golden Signal Flare Pistol Animation! (朝天發射金色空爆信號彈!)
      const prog = flareAnim > 0 ? 1 - flareAnim : 0.4;
      const handX = shoulderX + dir * 7;
      const handY = shoulderY - 12;
      ctx.strokeStyle = '#4b5552';
      ctx.lineWidth = 2.6;
      renderer.drawArmIK(ctx, shoulderX + dir * 0.5, shoulderY, handX, handY, 8.8, 8.8, dir);

      ctx.save();
      ctx.translate(handX, handY);
      ctx.scale(dir, 1);
      ctx.rotate(-1.25);
      // Brass & steel Leuchtpistole flare gun
      ctx.fillStyle = '#374151';
      ctx.fillRect(0, -2, 11, 3.6);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-3, 1, 4, 5);
      ctx.restore();

      // Rising golden signal flare orb & starburst in sky!
      const rise = prog * 34;
      const fx = handX + dir * (4 + prog * 6);
      const fy = handY - 8 - rise;
      ctx.save();
      const glow = ctx.createRadialGradient(fx, fy, 1, fx, fy, 11);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      glow.addColorStop(0.35, 'rgba(250, 204, 21, 0.9)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, 11, 0, Math.PI * 2);
      ctx.fill();
      // Trail sparks
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(handX + dir * 3, handY - 6);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Extended One-Handed Luger P08 Toggle-Lock Pistol Shot! (橫舉魯格 P08 肘節跳動點射)
    const aim = (unit.aimAngle || 0) * 0.85;
    const rx = recoil * 2.4;
    const togglePop = shootAnim > 0.25 ? Math.sin(shootAnim * Math.PI) * 3.0 : 0;

    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    ctx.strokeStyle = '#4b5552';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, 0, 0, 12.5 - rx, 0.8, 8.6, 8.6, 1);

    // Iconic Slanted Grip + Long Tapered Luger P08 Barrel + Toggle-Lock Pop!
    ctx.strokeStyle = '#6b3410';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(12.2 - rx, 0.6);
    ctx.lineTo(10.2 - rx, 5.2);
    ctx.stroke();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(11.5 - rx, -0.2);
    ctx.lineTo(22.5 - rx, -0.2);
    ctx.stroke();
    // Signature Luger knee-joint toggle popping upward when firing!
    if (togglePop > 0.2) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(12 - rx, -0.6);
      ctx.lineTo(14.5 - rx, -0.6 - togglePop);
      ctx.lineTo(17 - rx, -0.6);
      ctx.stroke();
    }

    if ((unit.fireFlash || 0) > 0.01) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.beginPath();
      ctx.moveTo(22.5 - rx, -0.2);
      ctx.lineTo(31 - rx, -3.2);
      ctx.lineTo(28.5 - rx, -0.2);
      ctx.lineTo(31 - rx, 2.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * Imperial Japanese Class-A Infantryman:
   * - Melee: Type 38 Rifle slung on back + Two-Handed Katana Overhead-to-Diagonal Slash!
   * - Ranged: Long Type 38 Arisaka Rifle + Bolt-Action cycling right arm!
   */
  drawIjaEliteWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, hipX, hipY, dir, recoil, shootAnim, blackCol } = pose;
    const slashAnim = unit.katanaSlashAnim || 0;
    const isKatanaDrawn = slashAnim > 0.02 || (unit.katanaDrawnTimer || 0) > 0.02 || unit._previewMelee;

    if (isKatanaDrawn) {
      // 1. Type 38 Arisaka Rifle slung diagonally across back (近戰收槍上背)
      ctx.save();
      ctx.translate(shoulderX - dir * 3.5, shoulderY + 4);
      ctx.rotate(dir === 1 ? -1.15 : 1.15);
      ctx.strokeStyle = '#6b4226';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
      ctx.strokeStyle = '#262626';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
      ctx.restore();

      // 2. 3D-Perspective Diagonal Katana 3-Hit Combo!
      // Hit 1: 左上 ➔ 右下立體袈裟斬 (3D Perspective Diagonal Kesa-Giri!)
      // Hit 2: 右上 ➔ 左下立體逆袈裟斬 (Reverse 3D Diagonal Cut)
      // Hit 3: 對角十字大一閃 (Cross-Diagonal Iaido Flash!)
      const comboStep = (unit.katanaComboStep || 0) % 3;
      const swingProg = slashAnim > 0 ? 1 - slashAnim : 0.15;
      const eased = Math.pow(swingProg, 0.58);
      let hiltOffX = 8.5;
      let hiltOffY = 0;
      let bladeAngle = -0.68 + Math.sin((pose.time || 0) * 3.5) * 0.08;
      let bladeForeshorten = 1.0;

      if (slashAnim > 0) {
        const midPop = Math.sin(eased * Math.PI);
        if (comboStep === 0) {
          // Hit 1: Top-Left (-3.5, -10.5) -> sweeping OUT toward camera -> Bottom-Right (+15, +10.5)!
          hiltOffX = -3.5 + eased * 18.5 + midPop * 3.5;
          hiltOffY = -10.5 + eased * 21.0;
          bladeAngle = -2.25 + eased * 3.15;
          bladeForeshorten = 0.72 + midPop * 0.48;
        } else if (comboStep === 1) {
          // Hit 2: Bottom-Left (+2, +10.5) -> sweeping OUT -> Top-Right (+16, -9)!
          hiltOffX = 2.0 + eased * 14.0 + midPop * 3.5;
          hiltOffY = 10.5 - eased * 19.5;
          bladeAngle = 1.15 - eased * 2.55;
          bladeForeshorten = 0.76 + midPop * 0.45;
        } else {
          // Hit 3: Explosive Diagonal Iaido Flash (左上極速斜切右下大一閃！)
          hiltOffX = -2.0 + eased * 22.0;
          hiltOffY = -7.5 + eased * 15.5;
          bladeAngle = -0.85 + eased * 1.48;
          bladeForeshorten = 0.9 + midPop * 0.42;
        }
      }

      const hiltX = shoulderX + dir * hiltOffX;
      const hiltY = shoulderY + hiltOffY;

      ctx.strokeStyle = '#8b7b4b';
      ctx.lineWidth = 2.6;
      renderer.drawArmIK(ctx, shoulderX - dir * 1.5, shoulderY + 1, hiltX - dir * 2, hiltY + 1, 8.8, 8.8, dir);
      ctx.strokeStyle = '#9b8953';
      renderer.drawArmIK(ctx, shoulderX + dir * 0.5, shoulderY, hiltX, hiltY, 8.8, 8.8, dir);

      ctx.save();
      ctx.translate(hiltX, hiltY);
      ctx.scale(dir, 1);
      ctx.rotate(bladeAngle);

      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7.5, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-6, -0.7, 1.2, 1.4);
      ctx.fillRect(-3.5, -0.7, 1.2, 1.4);

      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0.5, -3.2);
      ctx.lineTo(0.5, 3.2);
      ctx.stroke();

      const bLen = 29 * bladeForeshorten;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.1 + (bladeForeshorten - 0.72) * 1.2;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.quadraticCurveTo(bLen * 0.5, -1.8 * bladeForeshorten, bLen, -4.4 * bladeForeshorten);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(2, 0.4);
      ctx.quadraticCurveTo(bLen * 0.5, -1.2 * bladeForeshorten, bLen, -4.4 * bladeForeshorten);
      ctx.stroke();
      ctx.restore();

      // 3D PERSPECTIVE DIAGONAL SLASH RIBBON (左上切到右下立體透視斬弧!)
      if (slashAnim > 0.08) {
        ctx.save();
        ctx.translate(shoulderX + dir * 13, shoulderY + 1);
        ctx.scale(dir, 1);
        const tilt = comboStep === 1 ? -0.58 : 0.58; // +0.58 = Top-Left to Bottom-Right!
        ctx.rotate(tilt);
        const rx = comboStep === 2 ? 36 : 31;
        const ry = comboStep === 2 ? 12 : 14;
        ctx.strokeStyle =
          comboStep === 2
            ? `rgba(239, 68, 68, ${(slashAnim * 0.85).toFixed(2)})`
            : comboStep === 1
            ? `rgba(250, 204, 21, ${(slashAnim * 0.78).toFixed(2)})`
            : `rgba(148, 163, 184, ${(slashAnim * 0.75).toFixed(2)})`;
        ctx.lineWidth = (comboStep === 2 ? 7.2 : 6.0) * slashAnim;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.82, Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(slashAnim * 0.96).toFixed(2)})`;
        ctx.lineWidth = (comboStep === 2 ? 3.0 : 2.4) * slashAnim;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 1.5, ry + 1.0, 0, -Math.PI * 0.76, Math.PI * 0.14);
        ctx.stroke();
        if (comboStep === 2) {
          ctx.strokeStyle = `rgba(254, 226, 226, ${(slashAnim * 0.95).toFixed(2)})`;
          ctx.lineWidth = 3.2 * slashAnim;
          ctx.beginPath();
          ctx.moveTo(-24, -18);
          ctx.lineTo(32, 18);
          ctx.stroke();
        }
        ctx.restore();
      }
      return;
    }

    // 3. RANGED MODE: Long Type 38 Arisaka Rifle + Bolt-Action Right Arm Cycle (三八式步槍＋拉栓動作)
    const aim = unit.aimAngle || 0;
    const boltAnim = unit.boltAnim || 0;
    const rx = recoil * 3.8;

    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Left support arm holding wooden forend
    ctx.strokeStyle = '#8b7b4b';
    ctx.lineWidth = 2.5;
    renderer.drawArmIK(ctx, 0, 0, 12 - rx, 2.5, 8.5, 8.5, 1);

    // Right arm: pulls bolt handle UP and BACK when boltAnim > 0!
    let rHandX = 3.5 - rx;
    let rHandY = 3.5;
    if (boltAnim > 0.05) {
      const pull = Math.sin(boltAnim * Math.PI);
      rHandX = 5.5 - pull * 4.8;
      rHandY = 1.5 - pull * 3.5;
    }
    ctx.strokeStyle = '#9b8953';
    renderer.drawArmIK(ctx, -1, 0.5, rHandX, rHandY, 8.2, 8.2, 1);

    // Iconic Long Type 38 Arisaka Rifle (修長木托＋長槍管＋防塵蓋＋刺刀座)
    // Rich walnut buttstock & full-length wooden handguard
    ctx.strokeStyle = '#784421';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(-4 - rx, 3.8);
    ctx.lineTo(5 - rx, 1.5);
    ctx.lineTo(19 - rx, 1.3);
    ctx.stroke();

    // Long slender steel barrel (Type 38 is famously long!)
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(6 - rx, 0.4);
    ctx.lineTo(29 - rx, 0.4);
    ctx.stroke();

    // Bolt dust cover & bolt knob glint
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(6.5 - rx - (boltAnim > 0 ? Math.sin(boltAnim * Math.PI) * 3.2 : 0), -0.5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Front sight & bayonet lug
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(27.5 - rx, 0.4);
    ctx.lineTo(27.5 - rx, -1.6);
    ctx.moveTo(25 - rx, 1.3);
    ctx.lineTo(27 - rx, 2.2);
    ctx.stroke();

    // Muzzle flash
    if ((unit.fireFlash || 0) > 0.01) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.beginPath();
      ctx.moveTo(29 - rx, 0.4);
      ctx.lineTo(39 - rx, -3.5);
      ctx.lineTo(36 - rx, 0.4);
      ctx.lineTo(39 - rx, 4.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * Finnish White Death Sniper (SSR):
   * - Iron-Sight Mosin-Nagant M/28-30 (NO scope!) + Bolt-Action cycling + Ice-Blue Crosshair Flash
   * - Special Ambush Pose: Snow-cloak hunkered aiming + swirling frost mist + sudden ice-blue precision shot!
   */
  drawWhiteDeathWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil, shootAnim, time } = pose;
    const aim = unit.aimAngle || 0;
    const boltAnim = unit.boltAnim || 0;
    const isAmbush = !!unit._previewAmbush;
    const rx = recoil * 3.5;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + (isAmbush ? 3.2 : 1.5));
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Left white-gloved support arm
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, 0, 0, 13 - rx, 2.5, 8.5, 8.5, 1);

    // Right arm: pulls Mosin bolt handle UP & BACK after firing!
    let rHandX = 4 - rx;
    let rHandY = 3.2;
    if (boltAnim > 0.05) {
      const pull = Math.sin(boltAnim * Math.PI);
      rHandX = 6 - pull * 5.0;
      rHandY = 1.2 - pull * 3.6;
    }
    renderer.drawArmIK(ctx, -1, 0.5, rHandX, rHandY, 8.2, 8.2, 1);

    // Birch-wood Mosin-Nagant M/28-30 (NO SCOPE — pure iron sights!)
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 2.9;
    ctx.beginPath();
    ctx.moveTo(-4 - rx, 3.5);
    ctx.lineTo(5 - rx, 1.2);
    ctx.lineTo(20 - rx, 1.0);
    ctx.stroke();

    // Frosted steel barrel & white cloth camouflage wrap bands
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(6 - rx, 0.2);
    ctx.lineTo(31 - rx, 0.2);
    ctx.stroke();

    // Cycling steel bolt knob glint
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(6.5 - rx - (boltAnim > 0 ? Math.sin(boltAnim * Math.PI) * 3.2 : 0), -0.6, 1.15, 0, Math.PI * 2);
    ctx.fill();

    // White snow-camo cloth wraps around rifle barrel
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(14 - rx, 0.6);
    ctx.lineTo(17 - rx, 0.6);
    ctx.moveTo(22 - rx, 0.4);
    ctx.lineTo(25 - rx, 0.4);
    ctx.stroke();

    // Crisp iron front sight post (no optic!)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(29.5 - rx, 0.2);
    ctx.lineTo(29.5 - rx, -1.8);
    ctx.stroke();

    // Ambush mode: swirling icy snow mist & precision ice-blue crosshair glint!
    if (isAmbush) {
      const pulse = 0.5 + 0.5 * Math.sin((time || 0) * 6);
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.35 + pulse * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.2;
      const cx = 36;
      const cy = 0;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5 + pulse * 1.5, 0, Math.PI * 2);
      ctx.moveTo(cx - 7, cy);
      ctx.lineTo(cx + 7, cy);
      ctx.moveTo(cx, cy - 7);
      ctx.lineTo(cx, cy + 7);
      ctx.stroke();
    }

    // Snow-muffled frost puff + ice-blue precision flash on shot!
    if ((unit.fireFlash || 0) > 0.005 || shootAnim > 0.72) {
      const f = Math.max((unit.fireFlash || 0) * 20, (shootAnim - 0.72) / 0.28);
      ctx.fillStyle = `rgba(186, 230, 253, ${(Math.min(1, f) * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(33 - rx, 0.2, 5.2, 0, Math.PI * 2);
      ctx.fill();
      // Razor ice-blue sniper flash cross
      ctx.strokeStyle = `rgba(56, 189, 248, ${(Math.min(1, f) * 0.95).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(31 - rx, 0.2);
      ctx.lineTo(44 - rx, 0.2);
      ctx.moveTo(34 - rx, -4.5);
      ctx.lineTo(34 - rx, 4.8);
      ctx.stroke();
    }
    ctx.restore();
  },

  /**
   * Soviet Red Army Guards Submachine Gunner (SSR):
   * - Aggressive Urrah Hip-Fire PPSh-41 Spray (vibrating muzzle + flying brass shells!)
   * - 3-Stage Tactical Drum-Swap Reload: Tilt up -> Drop empty drum -> Pull fresh drum from hip -> Slap & rack bolt!
   */
  drawSovietPpshWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil, shootAnim, time } = pose;
    const isReloading = (unit.reloadTimer || 0) > 0 && (unit.reloadTime || 0) > 0;
    const reloadProg = isReloading ? 1 - unit.reloadTimer / unit.reloadTime : 0;
    const sprayJitter = !isReloading && (unit.fireFlash || 0) > 0.01 ? Math.sin((time || 0) * 65) * 0.07 : 0;
    const aim = isReloading ? -0.34 : (unit.aimAngle || 0) * 0.65 + sprayJitter;
    const rx = recoil * 2.6;

    ctx.save();
    // Hip-fire stance: slightly lower than shoulder!
    ctx.translate(shoulderX, shoulderY + 4.5);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Padded olive arms
    ctx.strokeStyle = '#6f6549';
    ctx.lineWidth = 2.8;
    renderer.drawArmIK(ctx, 0, -2, 10 - rx, 1.8, 8.2, 8.2, 1);

    // 3-Stage Tactical Drum Swap Reload Animation!
    let rHandX = 3 - rx;
    let rHandY = 2.5;
    let drumDropX = 0;
    let drumDropY = 0;
    let drumAlpha = 1;
    if (isReloading) {
      if (reloadProg < 0.35) {
        // Stage 1: Detach & toss empty drum down-backward
        const p = reloadProg / 0.35;
        rHandX = 10.5 - rx - p * 3;
        rHandY = 4 + p * 8;
        drumDropX = -p * 4;
        drumDropY = p * 12;
        drumAlpha = 1 - p * 0.85;
      } else if (reloadProg < 0.75) {
        // Stage 2: Draw fresh drum from hip pouch & slap UP into receiver!
        const p = (reloadProg - 0.35) / 0.4;
        const ease = 1 - Math.pow(1 - p, 2);
        rHandX = 1.5 + ease * 9.2 - rx;
        rHandY = 12 - ease * 7.8;
        drumDropX = (1 - ease) * -8;
        drumDropY = (1 - ease) * 9.5;
        drumAlpha = 1;
      } else {
        // Stage 3: Slap bolt handle back to chamber!
        const p = (reloadProg - 0.75) / 0.25;
        const pull = Math.sin(p * Math.PI);
        rHandX = 8 - pull * 5 - rx;
        rHandY = -1.5 - pull * 1.5;
      }
    }
    renderer.drawArmIK(ctx, -1, -2, rHandX, rHandY, 8.0, 8.0, 1);

    // Museum-Accurate PPSh-41 Wooden Stock (紅褐亮漆流線木托＋握把＋扳機護圈)
    ctx.fillStyle = '#8a3715';
    ctx.strokeStyle = '#3f1606';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-8.5 - rx, 6.2);
    ctx.lineTo(-8.5 - rx, 2.2);
    ctx.lineTo(-1.5 - rx, 1.6);
    ctx.lineTo(1.5 - rx, 0.4);
    ctx.lineTo(9.5 - rx, 0.4);
    ctx.lineTo(9.5 - rx, 2.8);
    ctx.lineTo(1.2 - rx, 3.2);
    ctx.lineTo(-2.8 - rx, 5.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle lacquered wood specular sheen
    ctx.strokeStyle = 'rgba(234, 138, 76, 0.42)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-6.5 - rx, 3.3);
    ctx.lineTo(7.5 - rx, 1.3);
    ctx.stroke();
    // Trigger guard loop
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(2.8 - rx, 3.4, 1.7, 0, Math.PI);
    ctx.stroke();

    // Blued-Steel Upper Receiver + Long Tubular Perforated Barrel Shroud (長筒橢圓散熱孔槍管＋斜切制退器)
    ctx.fillStyle = '#272c35';
    ctx.strokeStyle = '#0f1318';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0.5 - rx, 0.6);
    ctx.lineTo(0.5 - rx, -1.8);
    ctx.lineTo(25.5 - rx, -1.8);
    ctx.lineTo(27.2 - rx, 0.9); // iconic slanted PPSh compensator muzzle!
    ctx.lineTo(9.0 - rx, 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Metallic receiver top highlight
    ctx.strokeStyle = 'rgba(180, 195, 210, 0.4)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(1.5 - rx, -1.4);
    ctx.lineTo(24.5 - rx, -1.4);
    ctx.stroke();
    // 4 Iconic Elongated Oval Cooling Slots along the shroud
    ctx.fillStyle = '#0a0c0f';
    for (const sx of [11.5, 15.0, 18.5, 22.0]) {
      ctx.beginPath();
      ctx.roundRect(sx - rx, -1.2, 2.5, 1.4, 0.7);
      ctx.fill();
    }
    // Hooded front sight + rear flip sight
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(24.2 - rx, -1.8);
    ctx.lineTo(24.2 - rx, -3.5);
    ctx.moveTo(5.2 - rx, -1.8);
    ctx.lineTo(5.2 - rx, -2.9);
    ctx.stroke();

    // Iconic Ribbed 71-Round Circular Drum Magazine seated flush under forward receiver!
    const drumX = 10.6 - rx + drumDropX;
    const drumY = 4.2 + drumDropY;
    ctx.save();
    ctx.globalAlpha = drumAlpha;
    ctx.fillStyle = '#1f242c';
    ctx.strokeStyle = '#0b0e12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(drumX, drumY, 4.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Metallic concentric stamping ring on drum face
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(drumX, drumY, 3.0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.arc(drumX, drumY, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // High-rate-of-fire PPSh muzzle blaze + flying brass casings!
    if ((unit.fireFlash || 0) > 0.01 && !isReloading) {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.94)';
      ctx.beginPath();
      ctx.moveTo(26.5 - rx, -0.4);
      ctx.lineTo(40 - rx, -5.2);
      ctx.lineTo(35 - rx, -0.4);
      ctx.lineTo(40 - rx, 4.2);
      ctx.closePath();
      ctx.fill();
      // Ejecting golden brass shells arcing up-back from top ejection port!
      const sh = ((time || 0) * 18) % 1;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(6 - rx - sh * 8, -3 - Math.sin(sh * Math.PI) * 9, 2.2, 1.0);
    }
    ctx.restore();
  },

  /**
   * Renders crisp silver-white crescent Katana Slash Arcs on the battlefield.
   */
  drawSlashArcs(ctx, slashArcs) {
    if (!Array.isArray(slashArcs) || slashArcs.length === 0) return;
    for (const arc of slashArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      const prog = 1 - alpha;
      const step = (arc.step || 0) % 3;
      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.scale(arc.facing || 1, 1);
      ctx.lineCap = 'round';

      if (step === 2) {
        // Combo Hit 3: Wide Horizontal Iaido Flash Cut (居合橫斷一閃)
        ctx.strokeStyle = `rgba(254, 202, 202, ${(alpha * 0.95).toFixed(2)})`;
        ctx.lineWidth = 6.5 * alpha + 1.5;
        ctx.beginPath();
        ctx.moveTo(-22 - prog * 6, 4);
        ctx.lineTo(38 + prog * 14, -4);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 2.6 * alpha;
        ctx.beginPath();
        ctx.moveTo(-18 - prog * 4, 3);
        ctx.lineTo(36 + prog * 12, -3);
        ctx.stroke();
      } else if (step === 1) {
        // Combo Hit 2: Reverse Upward Gold-Silver Crescent (逆袈裟挑斬)
        ctx.strokeStyle = `rgba(254, 240, 138, ${(alpha * 0.92).toFixed(2)})`;
        ctx.lineWidth = 7 * alpha + 1.5;
        ctx.beginPath();
        ctx.arc(-4, -2, 24 + prog * 10, -0.85, 1.35);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 2.6 * alpha;
        ctx.beginPath();
        ctx.arc(-2, -2, 25 + prog * 10, -0.7, 1.15);
        ctx.stroke();
      } else {
        // Combo Hit 1: Classic Silver-White Downward Crescent (袈裟斬)
        ctx.strokeStyle = `rgba(226, 232, 240, ${(alpha * 0.92).toFixed(2)})`;
        ctx.lineWidth = 7 * alpha + 1.5;
        ctx.beginPath();
        ctx.arc(-6, 4, 24 + prog * 10, -1.25, 0.95);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 2.6 * alpha;
        ctx.beginPath();
        ctx.arc(-4, 4, 25 + prog * 10, -1.1, 0.8);
        ctx.stroke();
      }
      ctx.restore();
    }
  },
};
