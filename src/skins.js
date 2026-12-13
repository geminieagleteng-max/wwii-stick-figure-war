window.WWIIStick = window.WWIIStick || {};

/**
 * High-Detail Historical Unit Skin Renderer (Scheme 1: Pure Cosmetics + Bespoke Animations)
 * Strictly obeys Art Invariants: uniform scale, 60FPS pure Canvas 2D vector layering.
 */
window.WWIIStick.SkinRenderer = {
  /**
   * Returns true if the skin replaces the default helmet/headgear.
   */
  replacesHelmet(skinId) {
    return skinId === 'ija_elite' || skinId === 'white_death' || skinId === 'soviet_ppsh';
  },

  /**
   * Draws bespoke historical uniform, gear, puttees, cloaks, pouches, and headgear
   * layered cleanly onto the stickman's live pose.
   */
  drawUniformOverlay(ctx, unit, pose) {
    const skinId = unit.skinId;
    if (!skinId) return;
    const { hipX, hipY, shoulderX, shoulderY, headX, headY, dir, time, isMoving, runPhase } = pose;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (skinId === 'ija_elite') {
      this.drawIjaEliteUniform(ctx, unit, pose);
    } else if (skinId === 'white_death') {
      this.drawWhiteDeathUniform(ctx, unit, pose);
    } else if (skinId === 'soviet_ppsh') {
      this.drawSovietPpshUniform(ctx, unit, pose);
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

    // 1. Quilted Olive-Brown Telogreika Padded Coat (蘇聯絎縫厚棉襖大衣)
    ctx.fillStyle = '#6b6346';
    ctx.strokeStyle = '#363120';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(shoulderX - 4.4, shoulderY - 1, 8.8, hipY - shoulderY + 6.5, 2.5);
    ctx.fill();
    ctx.stroke();

    // Quilted vertical stitch seams (絎縫格紋細節)
    ctx.strokeStyle = 'rgba(42, 37, 24, 0.45)';
    ctx.lineWidth = 0.8;
    for (const ox of [-1.8, 1.8]) {
      ctx.beginPath();
      ctx.moveTo(shoulderX + ox, shoulderY);
      ctx.lineTo(hipX + ox, hipY + 4.5);
      ctx.stroke();
    }

    // Leather belt + brass star buckle + spare drum pouch on hip
    ctx.strokeStyle = '#3b2412';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hipX - 4.6, hipY + 0.5);
    ctx.lineTo(hipX + 4.6, hipY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(hipX + dir * 1.5 - 1.2, hipY - 0.8, 2.4, 2.4);

    // Spare circular PPSh drum pouch at rear hip
    ctx.fillStyle = '#524b35';
    ctx.strokeStyle = '#252116';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(hipX - dir * 4.5, hipY + 1.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. Iconic Fur Ushanka Hat with Red Star Emblem (蘇聯紅星毛皮雷鋒帽)
    ctx.save();
    ctx.translate(headX, headY);
    // Warm grey-brown fur ear-flaps & crown
    ctx.fillStyle = '#78716c';
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-6.2, -7.2, 12.4, 6.2, 2.2);
    ctx.fill();
    ctx.stroke();
    // Side ear flaps hanging down
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.roundRect(-dir * 5.6 - 1.6, -2.5, 3.4, 5.2, 1.2);
    ctx.fill();
    ctx.stroke();
    // Front folded fur visor
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(dir > 0 ? 0.5 : -5.8, -5.8, 5.3, 3.8);
    // Crimson-gold Red Army Star
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(dir * 3.2, -3.9, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  /**
   * Draws bespoke skin weapons & unique animations.
   * Returns true if handled (so renderer skips default weapon).
   */
  drawSkinWeapon(ctx, renderer, unit, pose) {
    const skinId = unit.skinId;
    if (!skinId) return false;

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
    return false;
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

      // 2. Two-Handed Katana Slash Animation (雙手拔刀斬擊動作)
      // Swing arc goes from raised high (-1.45 rad) down through diagonal slash (+0.85 rad)
      const swingProg = slashAnim > 0 ? 1 - slashAnim : 0.15;
      const bladeAngle =
        slashAnim > 0
          ? -1.55 + Math.pow(swingProg, 0.65) * 2.45
          : -0.68 + Math.sin((pose.time || 0) * 3.5) * 0.08;

      const hiltX = shoulderX + dir * (9 + Math.sin(swingProg * Math.PI) * 5);
      const hiltY = shoulderY + 1 - Math.cos(bladeAngle) * 4 + (slashAnim > 0 ? swingProg * 4 : -2);

      // Both arms gripping the Katana tsuka (雙手握柄)
      ctx.strokeStyle = '#8b7b4b';
      ctx.lineWidth = 2.6;
      renderer.drawArmIK(ctx, shoulderX - dir * 1.5, shoulderY + 1, hiltX - dir * 2, hiltY + 1, 8.5, 8.5, dir);
      ctx.strokeStyle = '#9b8953';
      renderer.drawArmIK(ctx, shoulderX + dir * 0.5, shoulderY, hiltX, hiltY, 8.5, 8.5, dir);

      // Draw the curved Type 98 Shin-Gunto Katana
      ctx.save();
      ctx.translate(hiltX, hiltY);
      ctx.scale(dir, 1);
      ctx.rotate(bladeAngle);

      // Wrapped handle (柄卷)
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7.5, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      // Gold diamond ito wrap dots
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-6, -0.7, 1.2, 1.4);
      ctx.fillRect(-3.5, -0.7, 1.2, 1.4);

      // Brass Tsuba guard (鍔)
      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0.5, -3.2);
      ctx.lineTo(0.5, 3.2);
      ctx.stroke();

      // Gleaming curved steel Katana blade (微彎武士刀刃＋銀白刃紋)
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.quadraticCurveTo(14, -1.8, 28, -4.2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(2, 0.4);
      ctx.quadraticCurveTo(14, -1.2, 28, -4.2);
      ctx.stroke();

      // Dynamic crescent slash glow trail during swing!
      if (slashAnim > 0.1) {
        ctx.strokeStyle = `rgba(241, 245, 249, ${(slashAnim * 0.85).toFixed(2)})`;
        ctx.lineWidth = 5 * slashAnim;
        ctx.beginPath();
        ctx.arc(0, 0, 26, -1.1, 0.25);
        ctx.stroke();
      }
      ctx.restore();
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
   * Finnish White Death Sniper:
   * - Iron-Sight Mosin-Nagant M/28-30 (distinctively NO scope!) + snow-muffled fire
   */
  drawWhiteDeathWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const aim = unit.aimAngle || 0;
    const rx = recoil * 3.5;

    ctx.save();
    ctx.translate(shoulderX, shoulderY + 1.5);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // White winter-gloved arms
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.6;
    renderer.drawArmIK(ctx, 0, 0, 13 - rx, 2.5, 8.5, 8.5, 1);
    renderer.drawArmIK(ctx, -1, 0.5, 4 - rx, 3.2, 8.2, 8.2, 1);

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

    // Tiny pale snow-muffled glint instead of loud bright muzzle flash
    if ((unit.fireFlash || 0) > 0.005) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.beginPath();
      ctx.arc(33 - rx, 0.2, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * Soviet Red Army Guards Submachine Gunner:
   * - Aggressive Hip-Fire PPSh-41 with 71-round Circular Drum Magazine
   * - Bespoke Drum-Swap Reload Animation!
   */
  drawSovietPpshWeapon(ctx, renderer, unit, pose) {
    const { shoulderX, shoulderY, dir, recoil } = pose;
    const isReloading = (unit.reloadTimer || 0) > 0 && (unit.reloadTime || 0) > 0;
    const reloadProg = isReloading ? 1 - unit.reloadTimer / unit.reloadTime : 0;
    const aim = isReloading ? -0.22 : (unit.aimAngle || 0) * 0.65;
    const rx = recoil * 2.6;

    ctx.save();
    // Hip-fire stance: slightly lower than shoulder!
    ctx.translate(shoulderX, shoulderY + 4.5);
    ctx.scale(dir, 1);
    ctx.rotate(aim);

    // Padded olive arms
    ctx.strokeStyle = '#6b6346';
    ctx.lineWidth = 2.8;
    renderer.drawArmIK(ctx, 0, -2, 10 - rx, 1.8, 8.2, 8.2, 1);

    // Right hand swaps the drum during reload!
    let rHandX = 3 - rx;
    let rHandY = 2.5;
    let drumDropY = 0;
    if (isReloading) {
      const swap = Math.sin(reloadProg * Math.PI);
      rHandX = 11 - rx;
      rHandY = 3.5 + swap * 7.5;
      drumDropY = swap * 8.5;
    }
    renderer.drawArmIK(ctx, -1, -2, rHandX, rHandY, 8.0, 8.0, 1);

    // PPSh-41 Wooden Stock
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-4.5 - rx, 3.2);
    ctx.lineTo(5 - rx, 0.6);
    ctx.stroke();

    // Perforated Steel Barrel Shroud (波波沙散熱孔槍管)
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(5 - rx, -1.6, 17, 3.0);
    // Ventilation cooling holes along barrel shroud
    ctx.fillStyle = '#9ca3af';
    for (let hx = 8; hx <= 18; hx += 3.2) {
      ctx.fillRect(hx - rx, -0.7, 1.6, 1.1);
    }

    // Iconic 71-Round Circular Drum Magazine (圓形彈鼓 — drops & slaps back during reload!)
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(11.5 - rx, 4.2 + drumDropY, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Center drum winding key
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.arc(11.5 - rx, 4.2 + drumDropY, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // High-rate-of-fire PPSh muzzle blaze!
    if ((unit.fireFlash || 0) > 0.01 && !isReloading) {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.94)';
      ctx.beginPath();
      ctx.moveTo(22 - rx, -0.2);
      ctx.lineTo(34 - rx, -4.5);
      ctx.lineTo(30 - rx, -0.2);
      ctx.lineTo(34 - rx, 4.2);
      ctx.closePath();
      ctx.fill();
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
      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.scale(arc.facing || 1, 1);

      // Outer silver-blue kinetic crescent
      ctx.strokeStyle = `rgba(226, 232, 240, ${(alpha * 0.92).toFixed(2)})`;
      ctx.lineWidth = 7 * alpha + 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 4, 24 + prog * 10, -1.25, 0.95);
      ctx.stroke();

      // Inner razor-white core gleam
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 2.6 * alpha;
      ctx.beginPath();
      ctx.arc(-4, 4, 25 + prog * 10, -1.1, 0.8);
      ctx.stroke();

      ctx.restore();
    }
  },
};
