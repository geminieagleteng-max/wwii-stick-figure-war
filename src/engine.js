window.WWIIStick = window.WWIIStick || {};

class GameEngine {
  constructor(canvas, sound, onStateChange) {
    this.canvas = canvas;
    this.sound = sound;
    this.onStateChange = onStateChange;
    this.renderer = new window.WWIIStick.BattlefieldRenderer(canvas);

    this.nextUnitId = 1;
    this.rafId = null;
    this.lastTimestamp = 0;

    this.keys = {};
    this.mouseClientX = 0;
    this.mouseClientY = 0;
    this.isMouseFiring = false;
    this.isDragging = false;
    this.dragStartX = 0;
    this.cameraStartX = 0;
    this.dragMoved = false;

    this.state = this.createEmptyState();
    this.saveData = this.loadSave();
    this.cloud = null;
    this.stealth = window.WWIIStick.StealthController ? new window.WWIIStick.StealthController(this) : null;
  }

  startStealthMission(missionId = 101) {
    if (!this.stealth && window.WWIIStick.StealthController) {
      this.stealth = new window.WWIIStick.StealthController(this);
    }
    if (this.stealth) {
      this.stealth.startMission(missionId);
    }
  }

  normalizeSaveObject(parsed) {
    const starter = window.WWIIStick.STARTER_UNITS || ['engineer', 'rifleman'];
    const defaultSkillLoadout = ['artillery', 'paratroopers'];
    const p = parsed && typeof parsed === 'object' ? parsed : {};
    const rawUnlocked = Array.isArray(p.unlockedUnits)
      ? p.unlockedUnits.filter((id) => !!window.WWIIStick.UNIT_TYPES[id])
      : [];
    const unlockedSet = new Set([...starter, ...rawUnlocked]);
    const unlockedUnits = Array.from(unlockedSet);

    const validLoadout = Array.isArray(p.loadout)
      ? p.loadout.filter((id) => unlockedSet.has(id)).slice(0, 5)
      : [...starter];
    const validSkills = Array.isArray(p.skillLoadout)
      ? p.skillLoadout.filter((id) => !!window.WWIIStick.SUPPORT_SKILLS[id]).slice(0, 2)
      : defaultSkillLoadout;
    const unlockedLevel = p.unlockedLevel || 1;
    const spc = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    const totalStages = (window.WWIIStick.CAMPAIGN_LEVELS || []).length * spc || 75;
    let unlockedStage = p.unlockedStage || Math.max(1, (unlockedLevel - 1) * spc + 1);
    let migrated5Sub = !!p.migrated5Sub;
    if (!migrated5Sub) {
      // Automatically convert legacy 3-substage progress into 5-substage progress!
      const oldMax = (window.WWIIStick.CAMPAIGN_LEVELS || []).length * 3 || 45;
      if (unlockedStage >= oldMax) {
        unlockedStage = totalStages;
      } else if (unlockedStage > 1) {
        const oldCamp = Math.floor((unlockedStage - 1) / 3) + 1;
        const oldSub = ((unlockedStage - 1) % 3) + 1;
        const subMap = { 1: 1, 2: 3, 3: 5 };
        unlockedStage = Math.min(totalStages, (oldCamp - 1) * spc + (subMap[oldSub] || 1));
      }
      migrated5Sub = true;
    }
    return {
      unlockedLevel,
      unlockedStage,
      migrated5Sub,
      upgradePoints: p.upgradePoints || 0,
      medals: p.medals !== undefined ? p.medals : 2,
      pityCounter: p.pityCounter || 0,
      skinPityCounter: p.skinPityCounter || 0,
      unlockedSkins: Array.isArray(p.unlockedSkins)
        ? p.unlockedSkins.filter((sid) => !!(window.WWIIStick.UNIT_SKINS && window.WWIIStick.UNIT_SKINS[sid]))
        : [],
      equippedSkins: p.equippedSkins && typeof p.equippedSkins === 'object' ? Object.assign({}, p.equippedSkins) : {},
      endlessPass: {
        xp: (p.endlessPass && Number(p.endlessPass.xp)) || 0,
        claimedTiers: Array.isArray(p.endlessPass && p.endlessPass.claimedTiers)
          ? p.endlessPass.claimedTiers.filter((n) => Number.isFinite(n))
          : [],
        missionStats: Object.assign(
          {
            rifleKills: 0,
            assaultKills: 0,
            sniperKills: 0,
            heavyKills: 0,
            healTotal: 0,
            damageTotal: 0,
            totalKills: 0,
            wavesCleared: 0,
          },
          (p.endlessPass && p.endlessPass.missionStats) || {}
        ),
        missionStage:
          p.endlessPass && p.endlessPass.missionStage && typeof p.endlessPass.missionStage === 'object'
            ? Object.assign({}, p.endlessPass.missionStage)
            : {},
      },
      unlockedUnits,
      upgrades: Object.assign(
        { income: 0, bunker: 0, infantry: 0, heavy: 0, support: 0, logistics: 0, reload: 0 },
        p.upgrades || {}
      ),
      veterans: this.normalizeVeterans(p.veterans),
      loadout: validLoadout.length > 0 ? validLoadout : [...starter],
      skillLoadout: validSkills.length > 0 ? validSkills : [...defaultSkillLoadout],
      difficulty: p.difficulty || 'normal',
      levelStars: p.levelStars || {},
      stageStars: p.stageStars || {},
      bestEndlessWave: p.bestEndlessWave || 0,
      tutorialDone: !!p.tutorialDone,
      hqTourDone: !!p.hqTourDone,
      flagInventory:
        p.flagInventory && p.flagInventory.phys && p.flagInventory.psych
          ? { phys: Object.assign({}, p.flagInventory.phys), psych: Object.assign({}, p.flagInventory.psych) }
          : { phys: {}, psych: {} },
      unitFlags: p.unitFlags && typeof p.unitFlags === 'object' ? Object.assign({}, p.unitFlags) : {},
      flagShop: Array.isArray(p.flagShop) ? p.flagShop : [],
      namedVeterans: Array.isArray(p.namedVeterans) ? p.namedVeterans : [],
      memorialWall: Array.isArray(p.memorialWall) ? p.memorialWall : [],
    };
  }

  applySaveData(rawSave) {
    this.saveData = this.normalizeSaveObject(rawSave);
    this.persistSave();
    this.onStateChange('save_loaded', this.saveData);
  }

  createDefaultVeterans() {
    const map = {};
    for (const id of Object.keys(window.WWIIStick.UNIT_TYPES)) {
      map[id] = { rank: 1, xp: 0, spec: null, spec2: null };
    }
    return map;
  }

  normalizeVeterans(rawVet) {
    const base = this.createDefaultVeterans();
    if (!rawVet || typeof rawVet !== 'object') return base;
    for (const id of Object.keys(base)) {
      const v = rawVet[id];
      if (v && typeof v === 'object') {
        const rank = Math.max(1, Math.min(5, Math.floor(v.rank || 1)));
        const specs = window.WWIIStick.UNIT_SPECS[id] || [];
        const specs2 = (window.WWIIStick.UNIT_SPECS_T2 && window.WWIIStick.UNIT_SPECS_T2[id]) || [];
        const validSpec = specs.some((s) => s.id === v.spec) ? v.spec : rank >= 3 && specs[0] ? specs[0].id : null;
        const validSpec2 = specs2.some((s) => s.id === v.spec2) ? v.spec2 : rank >= 5 && specs2[0] ? specs2[0].id : null;
        base[id] = {
          rank,
          xp: Math.max(0, Math.floor(v.xp || 0)),
          spec: validSpec,
          spec2: validSpec2,
        };
      }
    }
    return base;
  }

  loadSave() {
    try {
      const raw = localStorage.getItem('wwii_stick_war_save_v1');
      if (raw) {
        return this.normalizeSaveObject(JSON.parse(raw));
      }
    } catch (_) {}
    return this.normalizeSaveObject({});
  }

  persistSave() {
    try {
      localStorage.setItem('wwii_stick_war_save_v1', JSON.stringify(this.saveData));
    } catch (_) {}
    if (this.cloud) {
      this.cloud.scheduleSave(this.saveData);
    }
  }

  resetSave() {
    this.saveData = this.normalizeSaveObject({});
    this.persistSave();
  }

  isUnitUnlocked(unitId) {
    const list = this.saveData.unlockedUnits || window.WWIIStick.STARTER_UNITS || ['engineer', 'rifleman'];
    return list.includes(unitId);
  }

  testerUnlockAllUnits() {
    this.saveData.unlockedUnits = Object.keys(window.WWIIStick.UNIT_TYPES);
    this.saveData.unlockedSkins = Object.keys(window.WWIIStick.UNIT_SKINS || {});
    this.persistSave();
  }

  getEquippedSkin(unitId) {
    const eq = (this.saveData && this.saveData.equippedSkins) || {};
    const sid = eq[unitId] || null;
    if (sid && (this.saveData.unlockedSkins || []).includes(sid)) return sid;
    return null;
  }

  unlockGoogleSpecialSkin() {
    if (!Array.isArray(this.saveData.unlockedSkins)) this.saveData.unlockedSkins = [];
    if (this.saveData.unlockedSkins.includes('roc_german_div')) return false;
    this.saveData.unlockedSkins.push('roc_german_div');
    if (!this.saveData.equippedSkins) this.saveData.equippedSkins = {};
    if (!this.saveData.equippedSkins.rifleman) {
      this.saveData.equippedSkins.rifleman = 'roc_german_div';
    }
    this.persistSave();
    return true;
  }

  addEndlessPassStat(key, delta) {
    if (!delta || !this.saveData.endlessPass || !this.saveData.endlessPass.missionStats) return;
    this.saveData.endlessPass.missionStats[key] = (this.saveData.endlessPass.missionStats[key] || 0) + delta;
  }

  getEndlessPassInfo() {
    const bp = this.saveData.endlessPass || { xp: 0, claimedTiers: [], missionStats: {}, missionStage: {} };
    const perLvl = window.WWIIStick.ENDLESS_PASS_XP_PER_LEVEL || 100;
    const maxLvl = (window.WWIIStick.ENDLESS_PASS_TIERS || []).length || 30;
    const level = Math.min(maxLvl, Math.floor((bp.xp || 0) / perLvl));
    const curXp = level >= maxLvl ? perLvl : (bp.xp || 0) % perLvl;
    return { level, maxLvl, curXp, perLvl, totalXp: bp.xp || 0, bp };
  }

  getEndlessMissionProgress(mDef) {
    const bp = this.saveData.endlessPass || { missionStats: {}, missionStage: {} };
    const stage = (bp.missionStage && bp.missionStage[mDef.id]) || 0;
    const target = mDef.baseTarget + stage * mDef.stepTarget;
    const prevThreshold = stage === 0 ? 0 : stage * mDef.baseTarget + ((stage * (stage - 1)) / 2) * mDef.stepTarget;
    const raw = (bp.missionStats && bp.missionStats[mDef.statKey]) || 0;
    const cur = Math.max(0, Math.floor(raw - prevThreshold));
    return { stage, cur, target, canClaim: cur >= target };
  }

  claimEndlessPassMission(missionId) {
    const mDef = (window.WWIIStick.ENDLESS_PASS_MISSIONS || []).find((m) => m.id === missionId);
    if (!mDef) return { ok: false };
    const prog = this.getEndlessMissionProgress(mDef);
    if (!prog.canClaim) return { ok: false };
    const bp = this.saveData.endlessPass;
    bp.missionStage[missionId] = prog.stage + 1;
    bp.xp = (bp.xp || 0) + mDef.xp;
    this.persistSave();
    return { ok: true, xp: mDef.xp, title: mDef.title };
  }

  claimEndlessPassTier(level) {
    const tier = (window.WWIIStick.ENDLESS_PASS_TIERS || []).find((t) => t.level === level);
    if (!tier) return { ok: false };
    const info = this.getEndlessPassInfo();
    if (info.level < level) return { ok: false, error: '通行證等級尚未達標' };
    const bp = this.saveData.endlessPass;
    if (bp.claimedTiers.includes(level)) return { ok: false, error: '已領取過此獎勵' };

    bp.claimedTiers.push(level);
    if (tier.kind === 'skin' && tier.skinId) {
      if (!this.saveData.unlockedSkins.includes(tier.skinId)) {
        this.saveData.unlockedSkins.push(tier.skinId);
      }
      const sk = window.WWIIStick.UNIT_SKINS && window.WWIIStick.UNIT_SKINS[tier.skinId];
      if (sk && !this.saveData.equippedSkins[sk.unitId]) {
        this.saveData.equippedSkins[sk.unitId] = tier.skinId;
      }
    } else if (tier.kind === 'medals') {
      this.saveData.medals = (this.saveData.medals || 0) + (tier.amount || 3);
    } else if (tier.kind === 'points') {
      this.saveData.upgradePoints = (this.saveData.upgradePoints || 0) + (tier.amount || 5);
    } else if (tier.kind === 'trait' && tier.traitKind && tier.traitId) {
      const inv = this.saveData.flagInventory && this.saveData.flagInventory[tier.traitKind];
      if (inv) inv[tier.traitId] = (inv[tier.traitId] || 0) + 1;
    }
    this.persistSave();
    return { ok: true, tier };
  }

  equipSkin(unitId, skinId) {
    if (!this.saveData.equippedSkins) this.saveData.equippedSkins = {};
    if (!skinId) {
      delete this.saveData.equippedSkins[unitId];
      this.persistSave();
      return true;
    }
    const def = window.WWIIStick.UNIT_SKINS && window.WWIIStick.UNIT_SKINS[skinId];
    if (!def || def.unitId !== unitId) return false;
    if (!(this.saveData.unlockedSkins || []).includes(skinId)) return false;
    this.saveData.equippedSkins[unitId] = skinId;
    this.persistSave();
    return true;
  }

  rollSkinGacha(isMulti = false) {
    const cfg = window.WWIIStick.SKIN_GACHA_CONFIG;
    const skinsMap = window.WWIIStick.UNIT_SKINS || {};
    const allSkins = Object.values(skinsMap);
    const drawCount = isMulti ? cfg.multiCount : 1;
    const cost = isMulti ? cfg.multiCost : cfg.singleCost;

    if ((this.saveData.medals || 0) < cost) {
      return { ok: false, error: `戰功勳章不足（需要 ${cost} 枚勳章）！` };
    }
    this.saveData.medals -= cost;
    if (!Array.isArray(this.saveData.unlockedSkins)) this.saveData.unlockedSkins = [];

    const results = [];
    for (let i = 0; i < drawCount; i++) {
      this.saveData.skinPityCounter = (this.saveData.skinPityCounter || 0) + 1;
      const hitPity = this.saveData.skinPityCounter >= cfg.pityThreshold;
      const rates = cfg.rates || { SSR: 0.08, SR: 0.16, R: 0.42 };
      const roll = Math.random();
      let tier = null;
      if (hitPity || roll < rates.SSR) tier = 'SSR';
      else if (roll < rates.SSR + rates.SR) tier = 'SR';
      else if (roll < rates.SSR + rates.SR + rates.R) tier = 'R';

      const tierPool = tier ? allSkins.filter((s) => s.rarity === tier) : [];
      if (tier && tierPool.length > 0) {
        if (tier === 'SSR') this.saveData.skinPityCounter = 0;
        const unowned = tierPool.filter((s) => !this.saveData.unlockedSkins.includes(s.id));
        const skinDef =
          unowned.length > 0 && (tier === 'SSR' || Math.random() < 0.78)
            ? unowned[Math.floor(Math.random() * unowned.length)]
            : tierPool[Math.floor(Math.random() * tierPool.length)];
        const isNew = !this.saveData.unlockedSkins.includes(skinDef.id);
        const refund = (cfg.dupRefund && cfg.dupRefund[tier]) || 2;
        if (isNew) {
          this.saveData.unlockedSkins.push(skinDef.id);
          if (!this.saveData.equippedSkins[skinDef.unitId]) {
            this.saveData.equippedSkins[skinDef.unitId] = skinDef.id;
          }
        } else {
          this.saveData.medals += refund;
        }
        results.push({
          kind: 'skin',
          skinId: skinDef.id,
          unitId: skinDef.unitId,
          name: skinDef.name,
          icon: skinDef.icon,
          rarity: skinDef.rarity,
          color: skinDef.color,
          isNew,
          refundMedals: isNew ? 0 : refund,
        });
      } else {
        const isSrSupply = Math.random() < 0.28;
        if (isSrSupply) {
          this.saveData.upgradePoints = (this.saveData.upgradePoints || 0) + 2;
          results.push({
            kind: 'supply',
            name: '精銳軍備箱 (+2 點數)',
            icon: '📦',
            rarity: 'SR',
            color: '#a855f7',
          });
        } else {
          this.saveData.upgradePoints = (this.saveData.upgradePoints || 0) + 1;
          results.push({
            kind: 'supply',
            name: '前線補給包 (+1 點數)',
            icon: '🎒',
            rarity: 'R',
            color: '#60a5fa',
          });
        }
      }
    }

    this.persistSave();
    return { ok: true, results, pity: this.saveData.skinPityCounter };
  }

  testerUnlockAllStages() {
    const spc = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    const total = window.WWIIStick.CAMPAIGN_LEVELS.length * spc;
    this.saveData.unlockedStage = total;
    this.saveData.unlockedLevel = window.WWIIStick.CAMPAIGN_LEVELS.length;
    this.saveData.migrated5Sub = true;
    this.persistSave();
  }

  testerAddResources(medals = 50, points = 30) {
    this.saveData.medals = (this.saveData.medals || 0) + medals;
    this.saveData.upgradePoints = (this.saveData.upgradePoints || 0) + points;
    this.persistSave();
  }

  testerMaxAllVeterans() {
    for (const id of Object.keys(window.WWIIStick.UNIT_TYPES)) {
      const vet = this.getUnitVet(id);
      vet.rank = 5;
      vet.xp = 600;
      const specs = window.WWIIStick.UNIT_SPECS[id] || [];
      const specs2 = (window.WWIIStick.UNIT_SPECS_T2 && window.WWIIStick.UNIT_SPECS_T2[id]) || [];
      if (!vet.spec && specs[0]) vet.spec = specs[0].id;
      if (!vet.spec2 && specs2[0]) vet.spec2 = specs2[0].id;
    }
    this.persistSave();
  }

  testerBattleBoost() {
    if (!this.state.running || this.state.result) return false;
    this.state.gold = Math.min(window.WWIIStick.CONFIG.MAX_GOLD, this.state.gold + 5000);
    for (const k of Object.keys(this.state.unitCooldowns)) this.state.unitCooldowns[k] = 0;
    for (const k of Object.keys(this.state.skillCooldowns)) this.state.skillCooldowns[k] = 0;
    return true;
  }

  testerJumpToEndlessWave(targetWave) {
    const w = Math.max(1, Math.min(100, Math.floor(Number(targetWave) || 1)));
    if (!this.state || !this.state.running || !this.state.isEndless || this.state.result) {
      this.startEndless();
    }
    const s = this.state;
    const lvl = s.level;
    s.endlessWave = w;
    s.waveTimer = 32;
    s.pendingRogueOffer = null;
    lvl.name = `無盡生存防線 • 第 ${w} 波`;
    lvl.enemyIncomeMult = 1.0 + (w - 1) * 0.14 + (w > 12 ? (w - 12) * 0.06 : 0);
    lvl.aiInterval = Math.max(0.85, 2.7 - (w - 1) * 0.08);
    const allowed = ['engineer', 'rifleman', 'assault'];
    if (w >= 2) allowed.push('sniper', 'mg', 'medic');
    if (w >= 3) allowed.push('flamethrower', 'bazooka');
    if (w >= 4) allowed.push('mortar', 'officer', 'tank');
    if (w >= 8) allowed.push('commando', 'shotgunner');
    lvl.allowedUnits = allowed;

    if (w % 5 === 0) {
      const bossCycle = ['tiger_boss', 'flamer_boss', 'maus_boss'];
      const bossCount = w >= 40 ? 3 : w >= 20 ? 2 : 1;
      for (let b = 0; b < bossCount; b++) {
        const pickBoss = bossCycle[(Math.floor(w / 5) - 1 + b) % bossCycle.length];
        this.spawnBoss(pickBoss);
      }
    }
    this.setPaused(false);
    this.onStateChange('level_start', s);
    return w;
  }

  // =========================================================================
  // NAMED VETERAN SQUAD & WAR PSYCHOLOGY MEMORY SYSTEM (A + 1 + I)
  // =========================================================================
  generateNamedVetIdentity() {
    const pool = window.WWIIStick.NAMED_VET_NAMES || {
      ranks: ['一等兵'],
      firstNames: ['湯瑪斯'],
      lastNames: ['米勒'],
      callsigns: ['老兵'],
    };
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    return {
      rankTitle: pool.ranks[0] || '一等兵',
      firstName: pick(pool.firstNames),
      lastName: pick(pool.lastNames),
      callsign: pick(pool.callsigns),
    };
  }

  getNamedVetRankTitle(battles) {
    const ranks = (window.WWIIStick.NAMED_VET_NAMES && window.WWIIStick.NAMED_VET_NAMES.ranks) || [
      '一等兵', '上等兵', '下士', '中士', '上士', '少尉',
    ];
    if (battles >= 12) return ranks[5] || '少尉';
    if (battles >= 8) return ranks[4] || '上士';
    if (battles >= 5) return ranks[3] || '中士';
    if (battles >= 3) return ranks[2] || '下士';
    if (battles >= 1) return ranks[1] || '上等兵';
    return ranks[0] || '一等兵';
  }

  inductNamedVeteran(unitType, battleKills = 0, stageName = '前線戰區', customName = '') {
    if (!this.saveData.namedVeterans) this.saveData.namedVeterans = [];
    const maxRoster = window.WWIIStick.NAMED_VET_MAX_ROSTER || 12;
    if (this.saveData.namedVeterans.length >= maxRoster) {
      return { ok: false, error: `老兵小隊名冊已滿（上限 ${maxRoster} 名）！` };
    }
    const idn = this.generateNamedVetIdentity();
    const cleanCustom = (customName || '').trim().slice(0, 18);
    const fullName = cleanCustom || `${idn.firstName}·${idn.lastName}`;
    const vet = {
      id: `nv_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name: fullName,
      callsign: idn.callsign,
      unitType,
      rankTitle: this.getNamedVetRankTitle(1),
      battles: 1,
      kills: Math.max(0, battleKills || 0),
      breakdowns: 0,
      trauma: 12,
      restBattlesLeft: 0,
      perks: [],
      ptsd: [],
      diary: [
        `【${stageName}】以新兵之姿在戰火中擊倒 ${battleKills} 名敵軍並平安生還，獲司令部授勳編入具名老兵名冊！`,
      ],
      createdAt: Date.now(),
    };
    this.saveData.namedVeterans.push(vet);
    this.persistSave();
    this.sound.playFlagCapture(true);
    return { ok: true, vet };
  }

  findReadyNamedVeteran(unitType) {
    const roster = (this.saveData && this.saveData.namedVeterans) || [];
    if (!roster.length) return null;
    if (!this.state.deployedNamedVetIds) this.state.deployedNamedVetIds = {};
    const ready = roster
      .filter((v) => v.unitType === unitType && (v.restBattlesLeft || 0) <= 0 && !this.state.deployedNamedVetIds[v.id])
      .sort((a, b) => (a.trauma || 0) - (b.trauma || 0) || (b.kills || 0) - (a.kills || 0));
    return ready[0] || null;
  }

  applyNamedVeteranToUnit(unit, vet) {
    if (!unit || !vet) return;
    if (!this.state.deployedNamedVetIds) this.state.deployedNamedVetIds = {};
    this.state.deployedNamedVetIds[vet.id] = unit.id;
    unit.namedVetId = vet.id;
    unit.namedVetName = `${vet.name}「${vet.callsign}」`;
    unit.namedVetShort = vet.name;
    unit.namedVetPerks = [...(vet.perks || [])];
    unit.namedVetPtsd = [...(vet.ptsd || [])];

    // Veteran combat experience bonus: +3% HP & DMG per survived battle (max +24%)
    const expBonus = 1 + Math.min(0.24, (vet.battles || 1) * 0.03);
    unit.maxHp = Math.round(unit.maxHp * expBonus);
    unit.hp = unit.maxHp;
    unit.damage *= expBonus;

    // Positive Veteran Scars / Perks
    if (unit.namedVetPerks.includes('tank_hunter')) {
      unit.antiArmorMult = (unit.antiArmorMult || 1) * 1.22;
    }
    if (unit.namedVetPerks.includes('deadeye_vet')) {
      unit.critChance = Math.min(0.9, (unit.critChance || 0) + 0.12);
      unit.damage *= 1.1;
    }
    if (unit.namedVetPerks.includes('lucky_survivor')) {
      unit.maxHp = Math.round(unit.maxHp * 1.16);
      unit.hp = unit.maxHp;
    }

    // Negative PTSD Quirks
    if (unit.namedVetPtsd.includes('battle_insomnia')) {
      unit.stress = Math.max(unit.stress || 0, 28);
    }
    if (unit.namedVetPtsd.includes('trigger_shy')) {
      unit.attackCooldown *= 1.12;
    }

    if (this.state && this.state.floatingTexts) {
      this.state.floatingTexts.push({
        x: unit.x,
        y: (this.state.groundY || 320) + (unit.zOffset || 24) - 62,
        text: `🎖️ ${vet.rankTitle} ${vet.name} 出陣！`,
        color: '#fde047',
        big: true,
        life: 1.5,
        maxLife: 1.5,
      });
    }
  }

  handleNamedVeteranDown(u) {
    if (!u || !u.namedVetId || !this.saveData.namedVeterans) return;
    const idx = this.saveData.namedVeterans.findIndex((v) => v.id === u.namedVetId);
    if (idx === -1) return;
    const vet = this.saveData.namedVeterans[idx];
    const s = this.state;
    const stageName = (s.level && s.level.name) || '前線戰區';

    // Record kills & breakdowns up to this moment
    vet.kills = (vet.kills || 0) + (u.battleKills || 0);
    if (u.hadBreakdown) vet.breakdowns = (vet.breakdowns || 0) + 1;

    // Rule 1 Survival Calculation: 70% Wounded / 30% KIA; 90% if ally Medic within 210px (+12% lucky_survivor)
    const medicNear = s.units.some(
      (a) => a.faction === 'ally' && a.type === 'medic' && a.hp > 0 && Math.abs(a.x - u.x) <= 210
    );
    let surviveChance = medicNear ? 0.9 : 0.7;
    if ((vet.perks || []).includes('lucky_survivor')) surviveChance = Math.min(0.96, surviveChance + 0.12);

    if (Math.random() < surviveChance) {
      // Wounded & Evacuated -> Field Hospital (2 battles rest)
      vet.restBattlesLeft = 2;
      vet.trauma = Math.min(100, (vet.trauma || 0) + 28);
      if (!Array.isArray(vet.diary)) vet.diary = [];
      vet.diary.unshift(
        `【${stageName}】在交火中重傷倒下（擊殺 ${u.battleKills || 0} 敵），${
          medicNear ? '幸虧身旁醫護兵冒死拖回搶救' : '由戰友緊急後送野戰醫院'
        }保住一命，需休養 2 場戰役。`
      );
      if (vet.diary.length > 14) vet.diary.length = 14;
      // Risk of PTSD scar if trauma >= 55
      if (vet.trauma >= 55 && (vet.ptsd || []).length < 2 && Math.random() < 0.48) {
        const allPtsd = Object.keys(window.WWIIStick.VETERAN_PTSD_QUIRKS || {});
        const avail = allPtsd.filter((id) => !(vet.ptsd || []).includes(id));
        if (avail.length > 0) {
          const picked = avail[Math.floor(Math.random() * avail.length)];
          vet.ptsd.push(picked);
        }
      }
      this.persistSave();
      this.sendTelegram(
        `🩹 老兵「${vet.name}」於前線重傷撤離，已送往野戰醫院（需休養 2 場）！`,
        true,
        '野戰醫療處'
      );
    } else {
      // KIA (Permadeath -> Memorial Wall!)
      this.saveData.namedVeterans.splice(idx, 1);
      if (!Array.isArray(this.saveData.memorialWall)) this.saveData.memorialWall = [];
      const epitaphs = (window.WWIIStick.NAMED_VET_NAMES && window.WWIIStick.NAMED_VET_NAMES.epitaphs) || [
        '「他為戰友守住了最後一寸防線。」',
      ];
      if (!Array.isArray(vet.diary)) vet.diary = [];
      vet.diary.unshift(
        `【${stageName}・終章】本戰擊殺 ${u.battleKills || 0} 名敵軍後壯烈陣亡，長眠於前線陣地。`
      );
      this.saveData.memorialWall.unshift({
        id: vet.id,
        name: vet.name,
        callsign: vet.callsign,
        rankTitle: vet.rankTitle,
        unitType: vet.unitType,
        battles: vet.battles || 1,
        kills: vet.kills || 0,
        perks: [...(vet.perks || [])],
        ptsd: [...(vet.ptsd || [])],
        fallenStage: stageName,
        epitaph: epitaphs[Math.floor(Math.random() * epitaphs.length)],
        diary: vet.diary.slice(0, 8),
        fallenAt: Date.now(),
      });
      this.persistSave();
      // Nearby allies feel real grief/shock!
      for (const ally of s.units) {
        if (ally.faction === 'ally' && ally.id !== u.id && ally.type !== 'tank' && ally.hp > 0 && Math.abs(ally.x - u.x) <= 185) {
          this.addUnitStress(ally, 14, 'ally_death');
        }
      }
      this.sendTelegram(
        `🕯️ 悲報：${vet.rankTitle}「${vet.name}」（服役 ${vet.battles} 場・累計 ${vet.kills} 殺）於 ${stageName} 壯烈陣亡，姓名已刻入紀念碑...`,
        true,
        '陣亡通報處'
      );
    }
  }

  resolvePostBattleNamedVeterans(win) {
    const s = this.state;
    if (s.isTutorial) return { heroCandidate: null, summary: [] };
    if (!Array.isArray(this.saveData.namedVeterans)) this.saveData.namedVeterans = [];
    const deployedMap = s.deployedNamedVetIds || {};
    const stageName = (s.level && s.level.name) || '前線戰區';
    const summary = [];

    // 1. Tick recovery for resting / undeployed veterans
    for (const vet of this.saveData.namedVeterans) {
      if (!deployedMap[vet.id]) {
        if ((vet.restBattlesLeft || 0) > 0) {
          vet.restBattlesLeft = Math.max(0, vet.restBattlesLeft - 1);
        }
        vet.trauma = Math.max(0, (vet.trauma || 0) - 25);
      }
    }

    // 2. Process surviving deployed Named Veterans: stats, trauma evolution, perks/PTSD, War Diary!
    for (const u of s.units) {
      if (u.faction !== 'ally' || u.hp <= 0 || !u.namedVetId) continue;
      const vet = this.saveData.namedVeterans.find((v) => v.id === u.namedVetId);
      if (!vet) continue;
      vet.battles = (vet.battles || 0) + 1;
      vet.kills = (vet.kills || 0) + (u.battleKills || 0);
      vet.rankTitle = this.getNamedVetRankTitle(vet.battles);
      if (u.hadBreakdown) vet.breakdowns = (vet.breakdowns || 0) + 1;

      let traumaDelta = win ? -6 : 10;
      if (u.hadBreakdown) traumaDelta += 22;
      if (u.reachedNearDeath) traumaDelta += 14;
      vet.trauma = Math.max(0, Math.min(100, (vet.trauma || 0) + traumaDelta));

      let evolvedNote = '';
      if (vet.trauma >= 65 && (vet.ptsd || []).length < 2 && Math.random() < 0.5) {
        const allPtsd = Object.keys(window.WWIIStick.VETERAN_PTSD_QUIRKS || {});
        const avail = allPtsd.filter((id) => !(vet.ptsd || []).includes(id));
        if (avail.length > 0) {
          const picked = avail[Math.floor(Math.random() * avail.length)];
          vet.ptsd.push(picked);
          const q = window.WWIIStick.VETERAN_PTSD_QUIRKS[picked];
          evolvedNote = `（因長期高壓染上 ${q.icon}${q.name}）`;
        }
      } else if (((u.battleKills || 0) >= 3 || vet.battles >= 2) && (vet.perks || []).length < 3 && Math.random() < 0.48) {
        const allPerks = Object.keys(window.WWIIStick.VETERAN_SCARS || {});
        const avail = allPerks.filter((id) => !(vet.perks || []).includes(id));
        if (avail.length > 0) {
          const picked = avail[Math.floor(Math.random() * avail.length)];
          vet.perks.push(picked);
          const pk = window.WWIIStick.VETERAN_SCARS[picked];
          evolvedNote = `（戰火洗禮覺醒 ${pk.icon}${pk.name}！）`;
        }
      }

      // Auto-generate WWII War Diary prose
      const parts = [`【${stageName}】`];
      if ((u.battleKills || 0) > 0) parts.push(`本戰親手擊倒 ${u.battleKills} 名敵軍。`);
      else parts.push('堅守防線並配合部隊完成作戰任務。');
      if (u.hadBreakdown) parts.push('砲火最猛烈時神經一度瀕臨崩潰，');
      if (u.wasHealedByMedic) parts.push('幸好戰地醫護兵及時包紮拉了我一把。');
      else if (u.reachedNearDeath) parts.push('子彈擦身而過幾乎丟命，但還是撐到了最後。');
      else parts.push(win ? '我們拿下了這片陣地，我還活著。' : '被迫撤退重整，但我記住了這筆帳。');
      if (evolvedNote) parts.push(evolvedNote);

      if (!Array.isArray(vet.diary)) vet.diary = [];
      vet.diary.unshift(parts.join(''));
      if (vet.diary.length > 14) vet.diary.length = 14;
      summary.push({ name: vet.name, kills: u.battleKills || 0, evolvedNote });
    }

    // 3. Rule I: Pick top surviving anonymous rookie for post-battle promotion!
    let heroCandidate = null;
    const maxRoster = window.WWIIStick.NAMED_VET_MAX_ROSTER || 12;
    if (this.saveData.namedVeterans.length < maxRoster) {
      const rookies = s.units
        .filter((u) => u.faction === 'ally' && u.hp > 0 && u.type !== 'tank' && !u.namedVetId)
        .sort((a, b) => (b.battleKills || 0) - (a.battleKills || 0));
      const best = rookies[0];
      if (best && ((best.battleKills || 0) >= 2 || (win && rookies.length > 0))) {
        const idn = this.generateNamedVetIdentity();
        heroCandidate = {
          unitType: best.type,
          unitName: best.name,
          kills: best.battleKills || 0,
          suggestedName: `${idn.firstName}·${idn.lastName}`,
          callsign: idn.callsign,
          stageName,
        };
      }
    }
    return { heroCandidate, summary };
  }

  treatNamedVeteran(vetId) {
    const vet = (this.saveData.namedVeterans || []).find((v) => v.id === vetId);
    if (!vet) return { ok: false, error: '找不到該名老兵' };
    if ((this.saveData.medals || 0) < 1) return { ok: false, error: '需要 🎖️1 勳章才能進行 PIES 心理輔導與醫療！' };
    this.saveData.medals -= 1;
    vet.restBattlesLeft = 0;
    vet.trauma = Math.max(0, (vet.trauma || 0) - 45);
    let curedName = null;
    if (vet.ptsd && vet.ptsd.length > 0) {
      const curedId = vet.ptsd.shift();
      const q = window.WWIIStick.VETERAN_PTSD_QUIRKS && window.WWIIStick.VETERAN_PTSD_QUIRKS[curedId];
      curedName = q ? q.name : curedId;
    }
    if (!Array.isArray(vet.diary)) vet.diary = [];
    vet.diary.unshift(
      `【野戰醫院】接受 PIES 前線醫療與心理輔導，身心大幅恢復${curedName ? `，成功走出「${curedName}」陰影` : ''}，已可重返前線！`
    );
    this.persistSave();
    this.sound.playFlagCapture(true);
    return { ok: true, curedName };
  }

  renameNamedVeteran(vetId, newName) {
    const vet = (this.saveData.namedVeterans || []).find((v) => v.id === vetId);
    const clean = (newName || '').trim().slice(0, 18);
    if (!vet || !clean) return false;
    vet.name = clean;
    this.persistSave();
    return true;
  }

  dismissNamedVeteran(vetId) {
    if (!Array.isArray(this.saveData.namedVeterans)) return false;
    const idx = this.saveData.namedVeterans.findIndex((v) => v.id === vetId);
    if (idx === -1) return false;
    this.saveData.namedVeterans.splice(idx, 1);
    this.persistSave();
    return true;
  }

  rollRecruit(count = 1) {
    const cfg = window.WWIIStick.RECRUIT_CONFIG;
    const isMulti = count > 1;
    const cost = isMulti ? cfg.multiCost : cfg.singleCost;
    const drawCount = isMulti ? cfg.multiCount : 1;

    if ((this.saveData.medals || 0) < cost) {
      return { ok: false, error: `戰功勳章不足（需要 🎖️${cost}）` };
    }

    this.saveData.medals -= cost;
    const results = [];
    const rarities = cfg.rarities;
    const allPoolUnits = [...rarities.R.units, ...rarities.SR.units, ...rarities.SSR.units];

    const findRarityOf = (uid) => {
      if (rarities.SSR.units.includes(uid)) return 'SSR';
      if (rarities.SR.units.includes(uid)) return 'SR';
      return 'R';
    };

    for (let i = 0; i < drawCount; i++) {
      this.saveData.pityCounter = (this.saveData.pityCounter || 0) + 1;
      const lockedPool = allPoolUnits.filter((uid) => !this.isUnitUnlocked(uid));
      const hitPity = this.saveData.pityCounter >= cfg.pityThreshold;
      const forceSrPlus = isMulti && i === drawCount - 1 && !results.some((r) => r.rarity === 'SR' || r.rarity === 'SSR');

      let chosenId = null;
      let rarityKey = 'R';

      if (hitPity) {
        // 50-pull Hard Pity: Guaranteed SSR!
        this.saveData.pityCounter = 0;
        rarityKey = 'SSR';
        const unownedSsr = rarities.SSR.units.filter((uid) => !this.isUnitUnlocked(uid));
        if (unownedSsr.length > 0) {
          chosenId = unownedSsr[Math.floor(Math.random() * unownedSsr.length)];
        } else {
          chosenId = rarities.SSR.units[Math.floor(Math.random() * rarities.SSR.units.length)];
        }
      } else {
        const roll = Math.random() * 100;
        if (roll < rarities.SSR.weight) {
          rarityKey = 'SSR';
        } else if (roll < rarities.SSR.weight + rarities.SR.weight || forceSrPlus) {
          rarityKey = 'SR';
        } else {
          rarityKey = 'R';
        }
        if (rarityKey === 'SSR') this.saveData.pityCounter = 0;
        const pool = rarities[rarityKey].units;
        // Slight weight bonus toward unowned units in the chosen rarity tier
        const unownedInTier = pool.filter((uid) => !this.isUnitUnlocked(uid));
        if (unownedInTier.length > 0 && Math.random() < 0.72) {
          chosenId = unownedInTier[Math.floor(Math.random() * unownedInTier.length)];
        } else {
          chosenId = pool[Math.floor(Math.random() * pool.length)];
        }
      }

      const isNew = !this.isUnitUnlocked(chosenId);
      let bonusXp = 0;
      if (isNew) {
        this.saveData.unlockedUnits.push(chosenId);
        // Auto-equip into open loadout slot if squad has < 5 units!
        if (this.saveData.loadout.length < 5 && !this.saveData.loadout.includes(chosenId)) {
          this.saveData.loadout.push(chosenId);
        }
      } else {
        bonusXp = rarities[rarityKey].dupXp || 65;
        const vet = this.getUnitVet(chosenId);
        vet.xp += bonusXp;
      }

      results.push({
        unitId: chosenId,
        rarity: rarityKey,
        rarityLabel: rarities[rarityKey].label,
        color: rarities[rarityKey].color,
        isNew,
        bonusXp,
      });
    }

    this.persistSave();
    return { ok: true, results };
  }

  // === Physiological (2 slots) & Psychological (3 slots) Flag Shop & Inventory ===
  getFlagDict(kind) {
    return kind === 'phys' ? window.WWIIStick.PHYS_FLAGS || {} : window.WWIIStick.PSYCH_FLAGS || {};
  }

  getFlagOwned(kind, id) {
    const inv = this.saveData.flagInventory && this.saveData.flagInventory[kind];
    return (inv && inv[id]) || 0;
  }

  getFlagUsedCount(kind, id) {
    const all = this.saveData.unitFlags || {};
    let cnt = 0;
    for (const entry of Object.values(all)) {
      const arr = (entry && entry[kind]) || [];
      for (const fid of arr) {
        if (fid === id) cnt++;
      }
    }
    return cnt;
  }

  getFlagAvailable(kind, id) {
    return Math.max(0, this.getFlagOwned(kind, id) - this.getFlagUsedCount(kind, id));
  }

  getUnitFlags(unitId) {
    const raw = (this.saveData.unitFlags && this.saveData.unitFlags[unitId]) || {};
    return {
      phys: Array.isArray(raw.phys) ? raw.phys : [],
      psych: Array.isArray(raw.psych) ? raw.psych : [],
    };
  }

  addUnitFlag(unitId, kind, flagId) {
    if (unitId === 'tank') return { ok: false, error: '戰車無法裝配步兵身心特質！' };
    const cfg = window.WWIIStick.FLAG_SHOP_CONFIG || { maxPhysSlots: 2, maxPsychSlots: 3 };
    const maxSlots = kind === 'phys' ? cfg.maxPhysSlots : cfg.maxPsychSlots;
    const dict = this.getFlagDict(kind);
    if (!dict[flagId]) return { ok: false, error: '無效的特質項目' };
    if (this.getFlagAvailable(kind, flagId) <= 0) {
      return { ok: false, error: '庫存不足！請先至特質商店購買或卸下其他兵種的相同特質。' };
    }
    if (!this.saveData.unitFlags) this.saveData.unitFlags = {};
    if (!this.saveData.unitFlags[unitId]) this.saveData.unitFlags[unitId] = { phys: [], psych: [] };
    const arr = this.saveData.unitFlags[unitId][kind];
    if (arr.length >= maxSlots) {
      return { ok: false, error: `${kind === 'phys' ? '身理' : '心理'}槽位已滿（上限 ${maxSlots} 個），請先點擊已裝配標籤卸下！` };
    }
    arr.push(flagId);
    this.persistSave();
    this.sound.playClick();
    return { ok: true };
  }

  removeUnitFlag(unitId, kind, slotIdx) {
    if (!this.saveData.unitFlags || !this.saveData.unitFlags[unitId]) return false;
    const arr = this.saveData.unitFlags[unitId][kind];
    if (!Array.isArray(arr) || slotIdx < 0 || slotIdx >= arr.length) return false;
    arr.splice(slotIdx, 1);
    this.persistSave();
    this.sound.playClick();
    return true;
  }

  getRecommendedFlags(unitId) {
    if (unitId === 'tank') return null;
    const recCfg = window.WWIIStick.FLAG_RECOMMENDATIONS;
    if (!recCfg) return null;
    const vet = this.getUnitVet(unitId);
    const base = (recCfg.byUnit && recCfg.byUnit[unitId]) || { phys: [], psych: [], reason: '標準均衡配置' };
    const sp1 = vet.rank >= 3 && vet.spec && recCfg.bySpec ? recCfg.bySpec[vet.spec] : null;
    const sp2 = vet.rank >= 5 && vet.spec2 && recCfg.bySpec2 ? recCfg.bySpec2[vet.spec2] : null;

    const mergeUnique = (...lists) => {
      const seen = new Set();
      const out = [];
      for (const list of lists) {
        if (!Array.isArray(list)) continue;
        for (const id of list) {
          if (!seen.has(id)) {
            seen.add(id);
            out.push(id);
          }
        }
      }
      return out;
    };

    const phys = mergeUnique(sp2 && sp2.phys, sp1 && sp1.phys, base.phys);
    const psych = mergeUnique(sp2 && sp2.psych, sp1 && sp1.psych, base.psych);
    const reason = (sp2 && sp2.reason) || (sp1 && sp1.reason) || base.reason;
    return { phys, psych, reason };
  }

  autoEquipRecommendedFlags(unitId) {
    if (unitId === 'tank') return { ok: false, error: '戰車無法裝配步兵身心特質！' };
    const rec = this.getRecommendedFlags(unitId);
    if (!rec) return { ok: false, error: '找不到推薦配置' };
    const cfg = window.WWIIStick.FLAG_SHOP_CONFIG || { maxPhysSlots: 2, maxPsychSlots: 3 };

    if (!this.saveData.unitFlags) this.saveData.unitFlags = {};
    // Return existing flags on this unit back to inventory pool first
    this.saveData.unitFlags[unitId] = { phys: [], psych: [] };

    let equippedPhys = 0;
    let equippedPsych = 0;

    for (const pid of rec.phys) {
      if (equippedPhys >= cfg.maxPhysSlots) break;
      if (this.getFlagAvailable('phys', pid) > 0) {
        this.saveData.unitFlags[unitId].phys.push(pid);
        equippedPhys++;
      }
    }
    for (const psyId of rec.psych) {
      if (equippedPsych >= cfg.maxPsychSlots) break;
      if (this.getFlagAvailable('psych', psyId) > 0) {
        this.saveData.unitFlags[unitId].psych.push(psyId);
        equippedPsych++;
      }
    }

    this.persistSave();
    this.sound.playClick();
    return {
      ok: true,
      equippedPhys,
      equippedPsych,
      reason: rec.reason,
      rec,
    };
  }

  ensureFlagShop() {
    if (!Array.isArray(this.saveData.flagShop) || this.saveData.flagShop.length === 0) {
      this.refreshFlagShop(true);
    }
    return this.saveData.flagShop;
  }

  refreshFlagShop(free = false) {
    const cfg = window.WWIIStick.FLAG_SHOP_CONFIG || { refreshCost: 1, physShelfCount: 3, psychShelfCount: 3 };
    if (!free) {
      if ((this.saveData.medals || 0) < cfg.refreshCost) {
        return { ok: false, error: `戰功勳章不足（刷新需 🎖️${cfg.refreshCost}）` };
      }
      this.saveData.medals -= cfg.refreshCost;
    }

    const pickWeighted = (dict, count) => {
      const items = Object.values(dict);
      const picked = [];
      const used = new Set();
      let guard = 0;
      while (picked.length < count && used.size < items.length && guard < 60) {
        guard++;
        const roll = Math.random() * 100;
        const targetRarity = roll < 10 ? 'SSR' : roll < 40 ? 'SR' : 'R';
        const candidates = items.filter((it) => it.rarity === targetRarity && !used.has(it.id));
        const pool = candidates.length > 0 ? candidates : items.filter((it) => !used.has(it.id));
        if (pool.length === 0) break;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        used.add(chosen.id);
        picked.push({ kind: chosen.kind, id: chosen.id, bought: false });
      }
      return picked;
    };

    const physShelf = pickWeighted(window.WWIIStick.PHYS_FLAGS || {}, cfg.physShelfCount);
    const psychShelf = pickWeighted(window.WWIIStick.PSYCH_FLAGS || {}, cfg.psychShelfCount);
    this.saveData.flagShop = [...physShelf, ...psychShelf];
    this.persistSave();
    if (!free) this.sound.playClick();
    return { ok: true, shop: this.saveData.flagShop };
  }

  buyShopFlag(slotIdx) {
    const shop = this.ensureFlagShop();
    const item = shop[slotIdx];
    if (!item || item.bought) return { ok: false, error: '此商品已售罄' };
    const def = this.getFlagDict(item.kind)[item.id];
    if (!def) return { ok: false, error: '無效商品' };
    const price = def.price || 2;
    if ((this.saveData.medals || 0) < price) {
      return { ok: false, error: `戰功勳章不足（需要 🎖️${price}）` };
    }
    this.saveData.medals -= price;
    if (!this.saveData.flagInventory) this.saveData.flagInventory = { phys: {}, psych: {} };
    if (!this.saveData.flagInventory[item.kind]) this.saveData.flagInventory[item.kind] = {};
    this.saveData.flagInventory[item.kind][item.id] = (this.saveData.flagInventory[item.kind][item.id] || 0) + 1;
    item.bought = true;
    this.persistSave();
    if (typeof this.sound.playGachaReveal === 'function') this.sound.playGachaReveal(def.rarity);
    else this.sound.playFlagCapture(true);
    return { ok: true, def };
  }

  /**
   * WWII Army Psychiatrist Rorschach / Physical Induction Screening Exam.
   * Player's intuitive choice biases the resulting psychological or physical dimension.
   */
  conductMedicalExam(kind = 'psych', biasKey = 'fire') {
    const cost = 2;
    if ((this.saveData.medals || 0) < cost) {
      return { ok: false, error: `戰功勳章不足（鑑定需 🎖️${cost}）` };
    }
    const dict = this.getFlagDict(kind);
    const all = Object.values(dict);
    if (all.length === 0) return { ok: false, error: '無可用特質池' };

    const biasMap = {
      fire: ['berserk', 'hypervigilance', 'acute_panic', 'fear_of_shame', 'desensitized'],
      eye: ['tunnel_vision', 'thousand_yard', 'fatalism', 'hypervigilance', 'battle_fatigue'],
      bond: ['unit_cohesion', 'altruism', 'kill_resistance', 'fear_of_shame', 'battle_fatigue'],
      power: ['iron_body', 'brawny', 'fat', 'tall', 'pain_numb', 'trench_foot'],
      agility: ['stamina', 'thin', 'short', 'limp', 'strong_lungs', 'heavy_smoker'],
      vision: ['eagle_eye', 'blind', 'tall', 'short', 'insomnia', 'shell_deaf'],
    };
    const favored = new Set(biasMap[biasKey] || []);

    const roll = Math.random() * 100;
    const rarity = roll < 7 ? 'SSR' : roll < 32 ? 'SR' : 'R';
    let pool = all.filter((it) => it.rarity === rarity);
    if (pool.length === 0) pool = all;

    // Weighted pick: favored traits matching player's Rorschach projection get 2.8x weight!
    const weighted = [];
    for (const it of pool) {
      const w = favored.has(it.id) ? 3 : 1;
      for (let k = 0; k < w; k++) weighted.push(it);
    }
    const chosen = weighted[Math.floor(Math.random() * weighted.length)];

    this.saveData.medals -= cost;
    if (!this.saveData.flagInventory) this.saveData.flagInventory = { phys: {}, psych: {} };
    if (!this.saveData.flagInventory[kind]) this.saveData.flagInventory[kind] = {};
    const prev = this.saveData.flagInventory[kind][chosen.id] || 0;
    this.saveData.flagInventory[kind][chosen.id] = prev + 1;
    this.persistSave();

    if (typeof this.sound.playStampSlam === 'function') this.sound.playStampSlam(chosen.rarity);
    else this.sound.playFlagCapture(true);

    return { ok: true, def: chosen, isNew: prev === 0, ownedCount: prev + 1 };
  }

  popTraitBubble(u, text, color) {
    if (!u || (u.bubbleCd || 0) > 0) return;
    u.bubbleCd = 5.5 + Math.random() * 2.5;
    this.state.floatingTexts.push({
      x: u.x,
      y: this.state.groundY + (u.zOffset || 24) - 62,
      text,
      color: color || '#facc15',
      isBubble: true,
      life: 1.55,
      maxLife: 1.55,
    });
  }

  addUnitStress(u, rawAmount, source = 'general') {
    if (!u || u.type === 'tank' || u.faction !== 'ally' || u.hp <= 0) return;
    if (this.state && this.state.rogueMods && this.state.rogueMods.adrenalineLock) {
      u.stress = Math.max(45, Math.min(75, u.stress || 55));
      return;
    }
    if (source === 'damage' && u.physDef && u.physDef.noDamageStress) return;
    let amt = rawAmount;
    const pid = u.psychDef ? u.psychDef.id : null;
    if (amt > 0) {
      u.lastStressCause = source;
      if (pid === 'fatalism' || pid === 'thousand_yard' || pid === 'desensitized') amt *= 0.62;
      else if (pid === 'acute_panic' || pid === 'hypervigilance') amt *= 1.25;
      if (u.physDef && u.physDef.stressGainMult) amt *= u.physDef.stressGainMult;
      if (this.state && this.state.rogueMods && this.state.rogueMods.stressRateMult !== 1) {
        amt *= this.state.rogueMods.stressRateMult;
      }
      const fieldPsychLvl = this.getTechLevel('field_psych');
      if (fieldPsychLvl > 0) {
        amt *= Math.max(0.55, 1 - fieldPsychLvl * 0.06);
      }
      // Named Veteran positive perk (iron_nerves) & PTSD quirk (shell_allergy) & nearby veteran_aura!
      if (u.namedVetPerks && u.namedVetPerks.includes('iron_nerves')) amt *= 0.75;
      if (u.namedVetPtsd && u.namedVetPtsd.includes('shell_allergy') && (source === 'damage' || source === 'explosion' || source === 'artillery')) {
        amt *= 1.4;
      }
      if (this.state && this.state.units && u.faction === 'ally') {
        const hasVetAura = this.state.units.some(
          (v) => v.faction === 'ally' && v.hp > 0 && v.id !== u.id && v.namedVetPerks && v.namedVetPerks.includes('veteran_aura') && Math.abs(v.x - u.x) <= 125
        );
        if (hasVetAura) amt *= 0.8;
      }
    } else if (amt < 0) {
      if (u.physDef && u.physDef.stressDecayMult) amt *= u.physDef.stressDecayMult;
      const restLvl = this.getTechLevel('frontline_rest');
      if (restLvl > 0) amt *= 1 + restLvl * 0.22;
    }
    u.stress = Math.max(0, Math.min(100, (u.stress || 0) + amt));
    if (u.stress >= 100 && !u.breakdownState) {
      this.triggerStressBreakdown(u, source);
    }
  }

  /**
   * 3-Layer Weight-Based CSR Resolver (Physiological × Psychological × Battlefield Trigger Source)
   * Resolves into 9 authentic WWII Combat Stress Reaction behaviors!
   */
  triggerStressBreakdown(u, cause = 'general') {
    const pid = u.psychDef ? u.psychDef.id : null;
    const physId = u.physDef ? u.physDef.id : null;
    const triggerSrc = cause || u.lastStressCause || 'general';
    u.bubbleCd = 0;

    const emitBurst = (col) => {
      if (!this.state.groundY) return;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        this.state.particles.push({
          x: u.x,
          y: this.state.groundY + (u.zOffset || 24) - 24,
          vx: Math.cos(ang) * (55 + Math.random() * 35),
          vy: Math.sin(ang) * (45 + Math.random() * 25) - 25,
          size: 3.6,
          color: col,
          life: 0.45,
          maxLife: 0.45,
        });
      }
    };

    // Controlled unit breaking down triggers gentle tinnitus sensory cue!
    if (u.id === this.state.controlledUnitId && this.sound && typeof this.sound.playTinnitus === 'function') {
      this.sound.playTinnitus(0.75);
    }

    // Immediate special resilience check for unit_cohesion with 2+ nearby buddies (unless low-HP buddy needs heroic_shield)
    const nearbyWoundedAlly = this.state.units.find(
      (a) => a.faction === 'ally' && a.id !== u.id && a.type !== 'tank' && a.hp > 0 && a.hp < a.maxHp * 0.65 && Math.abs(a.x - u.x) <= 155
    );

    // Base weights for all 9 CSR behaviors
    const w = {
      cold_focus: 2,
      berserk: 8,
      freeze: 8,
      panic: 10,
      blind_dump: 8,
      shell_cower: 8,
      panic_contagion: 4,
      compulsive_reload: 6,
      heroic_shield: 0,
    };

    // === LAYER 1: Psychological Trait Primary Spectrum (+50~85) ===
    if (pid === 'desensitized') {
      w.cold_focus += 120;
    } else if (pid === 'berserk') {
      w.berserk += 78;
      w.blind_dump += 18;
    } else if (pid === 'hypervigilance') {
      w.blind_dump += 72;
      w.panic_contagion += 14;
    } else if (pid === 'tunnel_vision') {
      w.blind_dump += 58;
      w.berserk += 24;
    } else if (pid === 'acute_panic') {
      w.panic += 58;
      w.panic_contagion += 38;
    } else if (pid === 'kill_resistance') {
      w.compulsive_reload += 75;
      w.shell_cower += 20;
    } else if (pid === 'thousand_yard') {
      w.freeze += 80;
    } else if (pid === 'battle_fatigue') {
      w.shell_cower += 68;
      w.freeze += 24;
    } else if (pid === 'fatalism') {
      w.freeze += 55;
      w.cold_focus += 25;
    } else if (pid === 'fear_of_shame') {
      w.berserk += 62;
      w.heroic_shield += 28;
    } else if (pid === 'altruism') {
      w.heroic_shield += 85;
      w.berserk += 25;
    } else if (pid === 'unit_cohesion') {
      w.heroic_shield += 65;
      w.cold_focus += 35;
    }

    // === LAYER 2: Physiological Trait Modifiers & Cross-Trait Synergies ===
    if (physId === 'strong_lungs' || physId === 'stamina') {
      // High cardiovascular fitness buffers against cognitive shutdown (freeze/compulsive)
      w.freeze *= 0.25;
      w.compulsive_reload *= 0.3;
      w.heroic_shield += 28;
      w.berserk += 18;
    } else if (physId === 'brawny' || physId === 'iron_body') {
      w.berserk += 32;
      w.heroic_shield += 26;
      w.panic *= 0.4;
    } else if (physId === 'insomnia') {
      // Sleep deprivation -> cognitive overload (blind_dump / compulsive_reload)!
      w.blind_dump += 45;
      w.compulsive_reload += 38;
      if (pid === 'hypervigilance') w.blind_dump += 120; // Signature Synergy #1!
    } else if (physId === 'heavy_smoker') {
      // Nicotine withdrawal hand tremor -> fine-motor jam/blind spray
      w.compulsive_reload += 45;
      w.blind_dump += 28;
    } else if (physId === 'thin') {
      w.panic += 26;
      w.shell_cower += 22;
    } else if (physId === 'shell_deaf') {
      // Acoustic trauma -> intense cower reflex under blasts
      w.shell_cower += 58;
    } else if (physId === 'blind') {
      // Monocular tunnel-blindness -> blind firing or panic shout
      w.blind_dump += 48;
      w.panic_contagion += 32;
    } else if (physId === 'pain_numb') {
      // No pain brake -> locks into fearless berserk!
      w.berserk += 55;
      w.panic = 0;
      w.shell_cower = 0;
    } else if (physId === 'eagle_eye') {
      w.cold_focus += 38;
      w.freeze += 18;
      w.blind_dump *= 0.2;
    } else if (physId === 'limp' || physId === 'trench_foot') {
      // Physical inability to flee redirects Flight -> Shell Cower & Panic Contagion! (Signature Synergy #2!)
      w.shell_cower += w.panic * 0.7 + 35;
      w.panic_contagion += w.panic * 0.6 + 25;
      w.panic = 0;
    } else if (physId === 'short') {
      w.shell_cower += 35;
    }

    // === LAYER 3: Battlefield Trigger Source & Tactical Context ===
    if (triggerSrc === 'explosion' || triggerSrc === 'artillery') {
      w.shell_cower += physId === 'shell_deaf' ? 95 : 40;
    } else if (triggerSrc === 'ally_death') {
      w.berserk += 26;
      w.heroic_shield += 30;
      w.freeze += 18;
    }
    // Heroic Shield only valid if a wounded ally is actually nearby!
    if (!nearbyWoundedAlly) {
      w.heroic_shield = 0;
    }

    // Tech Tree Psych Branch Modifiers (Stoic Training / Brotherhood Oath)
    const stoicLvl = this.getTechLevel('stoic_training');
    if (stoicLvl > 0) w.cold_focus += stoicLvl * 70;
    const brothLvl = this.getTechLevel('brotherhood_oath');
    if (brothLvl > 0 && nearbyWoundedAlly) w.heroic_shield += brothLvl * 70;

    // Weighted random selection
    let totalW = 0;
    for (const val of Object.values(w)) totalW += Math.max(0, val);
    let roll = Math.random() * Math.max(1, totalW);
    let chosen = 'panic';
    for (const [key, val] of Object.entries(w)) {
      if (val <= 0) continue;
      roll -= val;
      if (roll <= 0) {
        chosen = key;
        break;
      }
    }

    // Apply chosen CSR state!
    const fieldPsychDurMult = Math.max(0.55, 1 - this.getTechLevel('field_psych') * 0.07);
    const durScale = (physId === 'strong_lungs' || physId === 'stamina' ? 0.78 : 1.0) * fieldPsychDurMult;
    u.breakdownState = chosen;
    u.hadBreakdown = true;
    u.heroicTargetId = null;

    if (chosen === 'cold_focus') {
      u.breakdownTimer = 4.0;
      u.stress = 62;
      this.popTraitBubble(u, '🧊 毫無波動', '#38bdf8');
      emitBurst('#38bdf8');
      if (this.sound && this.sound.playBreakdown) this.sound.playBreakdown('cold_focus');
    } else if (chosen === 'berserk') {
      u.breakdownTimer = 4.5;
      const isPainless = physId === 'pain_numb';
      this.popTraitBubble(u, isPainless ? '⚡ 無痛血戰！！' : '⚡ 狂暴失控！！', '#facc15');
      emitBurst('#facc15');
      if (this.sound && this.sound.playBreakdown) this.sound.playBreakdown('berserk');
    } else if (chosen === 'freeze') {
      u.breakdownTimer = 3.2 * durScale;
      this.popTraitBubble(u, '😶 千碼凝視...', '#a855f7');
      emitBurst('#a855f7');
      if (this.sound && this.sound.playBreakdown) this.sound.playBreakdown('freeze');
    } else if (chosen === 'blind_dump') {
      u.breakdownTimer = 3.0 * durScale;
      this.popTraitBubble(u, '🔫 滾開！別過來！！', '#fb923c');
      emitBurst('#fb923c');
      if (this.sound && this.sound.playBreakdown) this.sound.playBreakdown('berserk');
    } else if (chosen === 'shell_cower') {
      u.breakdownTimer = 4.2 * durScale;
      this.popTraitBubble(u, '🕳️ 別炸了…求求你…', '#818cf8');
      emitBurst('#818cf8');
      if (this.sound && this.sound.playBreakdown) this.sound.playBreakdown('freeze');
    } else if (chosen === 'panic_contagion') {
      u.breakdownTimer = 3.2 * durScale;
      this.popTraitBubble(u, '💢 頂不住了！要全滅了！', '#f43f5e');
      emitBurst('#f43f5e');
      if (this.sound && this.sound.playBreakdown) this.sound.playBreakdown('panic');
      // Emit visible crimson panic shock-ring & radiate +16 Stress to unshielded nearby allies!
      if (!this.state.panicWaves) this.state.panicWaves = [];
      this.state.panicWaves.push({ x: u.x, y: (this.state.groundY || 320) + (u.zOffset || 24) - 22, r: 10, maxR: 138, life: 0.65, maxLife: 0.65 });
      const hasOfficerNear = this.state.units.some(
        (o) => o.faction === 'ally' && o.type === 'officer' && o.hp > 0 && Math.abs(o.x - u.x) <= (o.auraRadius || 160)
      );
      if (!hasOfficerNear) {
        for (const other of this.state.units) {
          if (other.faction === 'ally' && other.id !== u.id && other.type !== 'tank' && other.hp > 0 && !other.breakdownState) {
            if (Math.abs(other.x - u.x) <= 135) {
              this.addUnitStress(other, 16, 'contagion');
            }
          }
        }
      }
    } else if (chosen === 'compulsive_reload') {
      u.breakdownTimer = 3.4 * durScale;
      u.compulsiveClickCd = 0.25;
      this.popTraitBubble(u, '🔧 卡彈了？！快裝好啊！', '#cbd5e1');
      emitBurst('#cbd5e1');
      if (this.sound && this.sound.playReloadClick) this.sound.playReloadClick();
    } else if (chosen === 'heroic_shield') {
      u.breakdownTimer = 4.2;
      u.heroicTargetId = nearbyWoundedAlly ? nearbyWoundedAlly.id : null;
      u.stress = 70;
      this.popTraitBubble(u, '🛡️ 你先撤！我擋住！', '#4ade80');
      emitBurst('#4ade80');
      if (this.sound && this.sound.playWhistle) this.sound.playWhistle();
    } else {
      u.breakdownTimer = 3.6 * durScale;
      this.popTraitBubble(u, '💦 撐不住了！撤！', '#ef4444');
      emitBurst('#ef4444');
      if (this.sound && this.sound.playBreakdown) this.sound.playBreakdown('panic');
    }
  }

  getStressCurveMultipliers(u) {
    if (!u || u.type === 'tank' || u.faction !== 'ally') {
      return { fireMult: 1, speedMult: 1, zone: 'calm', label: '穩定' };
    }
    if (u.breakdownState === 'berserk') {
      return { fireMult: 1.45, speedMult: 1.22, zone: 'breakdown', label: '⚡ 狂暴失控' };
    }
    if (u.breakdownState === 'freeze') {
      return { fireMult: 0, speedMult: 0, zone: 'breakdown', label: '😶 千碼凝視' };
    }
    if (u.breakdownState === 'panic') {
      return { fireMult: 0.5, speedMult: 1.24, zone: 'breakdown', label: '💦 恐慌潰逃' };
    }
    if (u.breakdownState === 'blind_dump') {
      return { fireMult: 2.2, speedMult: 0.35, zone: 'breakdown', label: '🔫 盲目傾瀉' };
    }
    if (u.breakdownState === 'shell_cower') {
      return { fireMult: 0, speedMult: 0, zone: 'breakdown', label: '🕳️ 砲彈休克蜷縮' };
    }
    if (u.breakdownState === 'panic_contagion') {
      return { fireMult: 0.35, speedMult: 1.15, zone: 'breakdown', label: '💢 恐慌傳染' };
    }
    if (u.breakdownState === 'compulsive_reload') {
      return { fireMult: 0, speedMult: 0, zone: 'breakdown', label: '🔧 強迫性空拉' };
    }
    if (u.breakdownState === 'heroic_shield') {
      return { fireMult: 1.15, speedMult: 1.28, zone: 'optimal', label: '🛡️ 瀕死利他擋槍' };
    }
    if (u.breakdownState === 'cold_focus') {
      const stoicBonus = this.getTechLevel('stoic_training') * 0.15;
      return { fireMult: 1.25 + stoicBonus, speedMult: 1.05, zone: 'optimal', label: '🧊 冷酷超頻' };
    }

    // Yerkes-Dodson Inverted-U Curve (Widened 30-80 Sweet Spot for Tactical Temp Control!)
    const st = u.stress || 0;
    const phys = u.physDef;
    if (st < 30) {
      return {
        fireMult: phys && phys.lowStressFireMult ? phys.lowStressFireMult : 1.0,
        speedMult: phys && phys.lowStressSpeedMult ? phys.lowStressSpeedMult : 1.0,
        zone: 'calm',
        label: phys && phys.lowStressFireMult ? '🚬 低壓菸癮發作' : '平靜期',
      };
    }
    if (st <= 80) {
      const norm = 1 - Math.pow((st - 55) / 25, 2);
      const peak = Math.max(0.25, norm);
      const brothScale = 1 + this.getTechLevel('brotherhood_oath') * 0.14;
      const bonusScale = (phys && phys.optimalBonusMult ? phys.optimalBonusMult : 1.0) * brothScale;
      return {
        fireMult: 1 + 0.16 * peak * bonusScale,
        speedMult: 1 + 0.08 * peak * bonusScale,
        zone: 'optimal',
        label: '⚡ 適當壓力甜區',
      };
    }
    const over = Math.min(1, (st - 80) / 20);
    return {
      fireMult: 1 - 0.18 * over,
      speedMult: 1 - 0.1 * over,
      zone: 'overload',
      label: '⚠️ 臨界過載',
    };
  }

  getGlobalStageIndex(levelId, subStage = 1) {
    const spc = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    return (levelId - 1) * spc + subStage;
  }

  isStageUnlocked(levelId, subStage = 1) {
    return this.getGlobalStageIndex(levelId, subStage) <= (this.saveData.unlockedStage || 1);
  }

  getCampaignStars(levelId) {
    let total = 0;
    const map = this.saveData.stageStars || {};
    const perCamp = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    for (let s = 1; s <= perCamp; s++) {
      total += map[`${levelId}-${s}`] || 0;
    }
    return total;
  }

  sendTelegram(text, urgent = false, sender = '盟軍前線指揮部') {
    if (!text) return;
    if (this.sound && typeof this.sound.playRadioBeep === 'function') {
      this.sound.playRadioBeep(urgent);
    }
    this.onStateChange('telegram', { sender, text, urgent });
  }

  getTechLevel(id) {
    if (!this.saveData || !this.saveData.upgrades) return 0;
    return this.saveData.upgrades[id] || 0;
  }

  getTechNode(id) {
    const nodes = window.WWIIStick.TECH_TREE_NODES || [];
    return nodes.find((n) => n.id === id) || null;
  }

  getTechStatus(nodeOrId) {
    const node = typeof nodeOrId === 'string' ? this.getTechNode(nodeOrId) : nodeOrId;
    if (!node) return null;
    const lvl = this.getTechLevel(node.id);
    const maxLevel = node.maxLevel || 1;
    const maxed = lvl >= maxLevel;
    const cost = maxed ? 0 : (node.costs && node.costs[lvl] !== undefined ? node.costs[lvl] : 2);

    // Check mutual exclusion
    const excludedBy = node.exclusiveWith && this.getTechLevel(node.exclusiveWith) > 0 ? node.exclusiveWith : null;
    const excludedNode = excludedBy ? this.getTechNode(excludedBy) : null;

    // Check prerequisites (requires = AND, requiresAny = OR)
    let prereqMet = true;
    const missingReqs = [];
    if (node.requires && node.requires.length > 0) {
      for (const req of node.requires) {
        if (this.getTechLevel(req.id) < req.level) {
          prereqMet = false;
          missingReqs.push(req);
        }
      }
    }
    if (node.requiresAny && node.requiresAny.length > 0) {
      const anyOk = node.requiresAny.some((req) => this.getTechLevel(req.id) >= req.level);
      if (!anyOk) {
        prereqMet = false;
        missingReqs.push({ anyOf: node.requiresAny });
      }
    }

    const points = (this.saveData && this.saveData.upgradePoints) || 0;
    const canBuy = !excludedBy && !maxed && prereqMet && points >= cost;
    let state = 'locked';
    if (excludedBy) state = 'excluded';
    else if (maxed) state = 'maxed';
    else if (lvl > 0) state = 'unlocked';
    else if (prereqMet) state = 'available';

    return {
      node,
      lvl,
      maxLevel,
      maxed,
      cost,
      prereqMet,
      missingReqs,
      excludedBy,
      excludedNode,
      canBuy,
      state,
    };
  }

  purchaseTech(id) {
    const st = this.getTechStatus(id);
    if (!st || !st.canBuy) return false;
    this.saveData.upgradePoints -= st.cost;
    this.saveData.upgrades[id] = st.lvl + 1;
    this.persistSave();
    this.sound.playClick();
    return true;
  }

  refundUpgrades() {
    let refunded = 0;
    const nodes = window.WWIIStick.TECH_TREE_NODES || [];
    if (nodes.length > 0) {
      for (const node of nodes) {
        const lvl = this.saveData.upgrades[node.id] || 0;
        for (let i = 0; i < lvl; i++) {
          refunded += node.costs && node.costs[i] !== undefined ? node.costs[i] : 2;
        }
        this.saveData.upgrades[node.id] = 0;
      }
    } else {
      for (const up of window.WWIIStick.UPGRADES) {
        const lvl = this.saveData.upgrades[up.id] || 0;
        refunded += lvl * up.costPerLevel;
        this.saveData.upgrades[up.id] = 0;
      }
    }
    if (refunded > 0) {
      this.saveData.upgradePoints += refunded;
      this.persistSave();
      this.sound.playClick();
    }
    return refunded;
  }

  getUnitVet(typeId) {
    if (!this.saveData.veterans[typeId]) {
      this.saveData.veterans[typeId] = { rank: 1, xp: 0, spec: null, spec2: null };
    }
    return this.saveData.veterans[typeId];
  }

  getNextRankInfo(typeId) {
    const vet = this.getUnitVet(typeId);
    return window.WWIIStick.VETERAN_RANKS.find((r) => r.rank === vet.rank + 1) || null;
  }

  canPromoteUnit(typeId) {
    const vet = this.getUnitVet(typeId);
    const next = this.getNextRankInfo(typeId);
    if (!next) return false;
    return vet.xp >= next.xpReq && (this.saveData.medals || 0) >= next.medalCost;
  }

  hasAnyPromotableUnit() {
    return Object.keys(window.WWIIStick.UNIT_TYPES).some((id) => this.canPromoteUnit(id));
  }

  promoteUnit(typeId) {
    if (!this.canPromoteUnit(typeId)) return false;
    const vet = this.getUnitVet(typeId);
    const next = this.getNextRankInfo(typeId);
    this.saveData.medals -= next.medalCost;
    vet.xp = Math.max(0, vet.xp - next.xpReq);
    vet.rank = next.rank;
    if (vet.rank >= 3 && !vet.spec) {
      const specs = window.WWIIStick.UNIT_SPECS[typeId];
      if (specs && specs[0]) vet.spec = specs[0].id;
    }
    if (vet.rank >= 5 && !vet.spec2) {
      const specs2 = window.WWIIStick.UNIT_SPECS_T2 && window.WWIIStick.UNIT_SPECS_T2[typeId];
      if (specs2 && specs2[0]) vet.spec2 = specs2[0].id;
    }
    this.persistSave();
    this.sound.playFlagCapture(true);
    return true;
  }

  setUnitSpec(typeId, specId) {
    const vet = this.getUnitVet(typeId);
    if (vet.rank < 3) return false;
    const specs = window.WWIIStick.UNIT_SPECS[typeId] || [];
    if (!specs.some((s) => s.id === specId)) return false;
    vet.spec = specId;
    this.persistSave();
    this.sound.playClick();
    return true;
  }

  setUnitSpec2(typeId, spec2Id) {
    const vet = this.getUnitVet(typeId);
    if (vet.rank < 5) return false;
    const specs2 = (window.WWIIStick.UNIT_SPECS_T2 && window.WWIIStick.UNIT_SPECS_T2[typeId]) || [];
    if (!specs2.some((s) => s.id === spec2Id)) return false;
    vet.spec2 = spec2Id;
    this.persistSave();
    this.sound.playClick();
    return true;
  }

  addBattleXp(typeId, amount) {
    if (!typeId || amount <= 0 || !window.WWIIStick.UNIT_TYPES[typeId]) return;
    this.state.battleXp[typeId] = (this.state.battleXp[typeId] || 0) + amount;
  }

  setDifficulty(diffId) {
    if (window.WWIIStick.DIFFICULTIES[diffId]) {
      this.saveData.difficulty = diffId;
      this.persistSave();
    }
  }

  getAllyPop() {
    let total = 0;
    for (const u of this.state.units) {
      if (u.faction === 'ally') {
        total += u.type === 'tank' ? 3 : 1;
      }
    }
    return total;
  }

  getAllyPopCap() {
    const base = window.WWIIStick.CONFIG.POP_CAP || 12;
    const bonus = (this.state && this.state.rogueMods && this.state.rogueMods.popCapBonus) || 0;
    const techPop = this.getTechLevel('elite_squad') * 2;
    return base + bonus + techPop;
  }

  canUnitRunAndGun(u) {
    // Realistic WWII rule: among firearm units, ONLY SMGs (assault / commando / scout) can fire while moving!
    return (
      u.type === 'assault' ||
      u.type === 'commando' ||
      u.type === 'scout' ||
      u.type === 'tank' ||
      u.type === 'engineer' ||
      u.type === 'medic' ||
      u.type === 'bugler'
    );
  }

  createDefaultRogueMods() {
    return {
      dmgMult: 1,
      hpMult: 1,
      costMult: 1,
      cdMult: 1,
      rangeMult: 1,
      critBonus: 0,
      fireRateMult: 1,
      reloadMult: 1,
      speedMult: 1,
      stressRateMult: 1,
      skillCdMult: 1,
      skillCostMult: 1,
      incomeMult: 1,
      bunkerDmgTakenMult: 1,
      bunkerWaveHeal: 0,
      waveHealPct: 0,
      waveCalm: 0,
      trenchRegen: 0,
      popCapBonus: 0,
      adrenalineLock: false,
      deadeyeStress: false,
      killMortarEvery: 0,
    };
  }

  rollRogueChoices(count = 3) {
    const pool = window.WWIIStick.ENDLESS_ROGUE_RELICS || [];
    const ownedIds = new Set((this.state.rogueRelics || []).map((r) => r.id));
    // Non-stackable unique relics are filtered out once owned; stat relics can be offered again if pool shrinks
    const uniqueIds = new Set(['rogue_adrenaline', 'rogue_deadeye_stress', 'rogue_kill_mortar']);
    const expandStacks = (this.state.rogueRelics || []).filter((r) => r.id === 'rogue_expand_div').length;
    const candidates = pool.filter(
      (r) => !(uniqueIds.has(r.id) && ownedIds.has(r.id)) && !(r.id === 'rogue_expand_div' && expandStacks >= 3)
    );
    const wave = this.state.endlessWave || 3;
    const picked = [];
    const used = new Set();

    const pickOne = () => {
      const roll = Math.random();
      const ssrChance = wave >= 9 ? 0.34 : wave >= 6 ? 0.24 : 0.16;
      const srChance = 0.44;
      const targetRarity = roll < ssrChance ? 'SSR' : roll < ssrChance + srChance ? 'SR' : 'R';
      let bucket = candidates.filter((c) => c.rarity === targetRarity && !used.has(c.id));
      if (!bucket.length) bucket = candidates.filter((c) => !used.has(c.id));
      if (!bucket.length) return null;
      const item = bucket[Math.floor(Math.random() * bucket.length)];
      used.add(item.id);
      return item;
    };

    for (let i = 0; i < count; i++) {
      const it = pickOne();
      if (it) picked.push(it);
    }
    return picked;
  }

  openRogueOffer() {
    const s = this.state;
    if (!s.isEndless || s.result) return;
    const choices = this.rollRogueChoices(3);
    if (!choices.length) return;
    s.pendingRogueOffer = {
      wave: s.endlessWave,
      choices,
      rerolled: false,
      rerollCost: 60,
    };
    this.setPaused(true);
    this.sound.playWhistle();
    this.onStateChange('rogue_offer', s.pendingRogueOffer);
  }

  rerollRogueOffer() {
    const s = this.state;
    const offer = s.pendingRogueOffer;
    if (!offer || offer.rerolled) return false;
    if (s.gold < offer.rerollCost) {
      this.onStateChange('toast', `⚠️ 軍費不足（需要 ★${offer.rerollCost} 才能重骰空投）`);
      return false;
    }
    s.gold -= offer.rerollCost;
    offer.rerolled = true;
    offer.choices = this.rollRogueChoices(3);
    this.sound.playClick();
    this.onStateChange('rogue_offer', offer);
    return true;
  }

  applyRogueRelic(relicId) {
    const s = this.state;
    const relic = (window.WWIIStick.ENDLESS_ROGUE_RELICS || []).find((r) => r.id === relicId);
    if (!relic) {
      s.pendingRogueOffer = null;
      this.setPaused(false);
      return;
    }
    s.rogueRelics.push(relic);
    const m = s.rogueMods;
    const e = relic.effects || {};

    if (e.dmgMult) m.dmgMult *= e.dmgMult;
    if (e.hpMult) m.hpMult *= e.hpMult;
    if (e.costMult) m.costMult = Math.max(0.45, m.costMult * e.costMult);
    if (e.cdMult) m.cdMult = Math.max(0.4, m.cdMult * e.cdMult);
    if (e.rangeMult) m.rangeMult *= e.rangeMult;
    if (e.critBonus) m.critBonus += e.critBonus;
    if (e.fireRateMult) m.fireRateMult *= e.fireRateMult;
    if (e.reloadMult) m.reloadMult = Math.max(0.4, m.reloadMult * e.reloadMult);
    if (e.speedMult) m.speedMult *= e.speedMult;
    if (e.stressRateMult) m.stressRateMult *= e.stressRateMult;
    if (e.skillCdMult) m.skillCdMult = Math.max(0.35, m.skillCdMult * e.skillCdMult);
    if (e.skillCostMult) m.skillCostMult = Math.max(0.5, m.skillCostMult * e.skillCostMult);
    if (e.incomeMult) m.incomeMult *= e.incomeMult;
    if (e.bunkerDmgTakenMult) m.bunkerDmgTakenMult *= e.bunkerDmgTakenMult;
    if (e.bunkerWaveHeal) m.bunkerWaveHeal += e.bunkerWaveHeal;
    if (e.waveHealPct) m.waveHealPct += e.waveHealPct;
    if (e.waveCalm) m.waveCalm += e.waveCalm;
    if (e.trenchRegen) m.trenchRegen += e.trenchRegen;
    if (e.popCapBonus) m.popCapBonus += e.popCapBonus;
    if (e.adrenalineLock) m.adrenalineLock = true;
    if (e.deadeyeStress) m.deadeyeStress = true;
    if (e.killMortarEvery) m.killMortarEvery = e.killMortarEvery;

    if (e.instantGold) {
      s.gold = Math.min(window.WWIIStick.CONFIG.MAX_GOLD, s.gold + e.instantGold);
    }
    if (e.bunkerMaxMult) {
      const addMax = Math.round(s.allyBunker.maxHp * (e.bunkerMaxMult - 1));
      s.allyBunker.maxHp += addMax;
      s.allyBunker.hp = Math.min(s.allyBunker.maxHp, s.allyBunker.hp + addMax);
    }
    // Retroactively apply stat boosts to currently alive allied units!
    for (const u of s.units) {
      if (u.faction !== 'ally') continue;
      if (e.dmgMult) u.damage *= e.dmgMult;
      if (e.hpMult) {
        const ratio = u.hp / Math.max(1, u.maxHp);
        u.maxHp = Math.max(10, Math.round(u.maxHp * e.hpMult));
        u.hp = Math.max(1, Math.round(u.maxHp * ratio));
      }
      if (e.rangeMult) u.range *= e.rangeMult;
      if (e.critBonus) u.critChance = (u.critChance || 0) + e.critBonus;
      if (e.fireRateMult) u.attackCooldown /= e.fireRateMult;
      if (e.reloadMult) u.reloadTime *= e.reloadMult;
      if (e.speedMult) u.speed *= e.speedMult;
      if (e.adrenalineLock) u.stress = Math.max(45, Math.min(75, u.stress || 55));
    }

    s.pendingRogueOffer = null;
    this.setPaused(false);
    this.sound.playClick();
    this.onStateChange('rogue_updated', s.rogueRelics);
    this.onStateChange('toast', `📦 已裝備戰術空投：${relic.icon} ${relic.name}！`);
  }

  applyEndlessMutator(mutId) {
    const s = this.state;
    const list = window.WWIIStick.ENDLESS_MUTATORS || [];
    const mut = list.find((x) => x.id === mutId) || list[0];
    if (!mut || !s.level) return;
    s.endlessMutator = mut;
    s.blizzardActive = mut.id === 'blizzard';
    s.sandstormActive = mut.id === 'sandstorm';
    s.level.plagueRate = mut.id === 'plague' ? 2.6 : 0;
    s.level.terrainLabel = mut.label;
    s.level.terrainDesc = mut.desc;
    this.sendTelegram(`【戰局突變】${mut.label}：${mut.desc}`, mut.id !== 'clear', '無盡前線氣象台');
  }

  createEmptyState() {
    const cfg = window.WWIIStick.CONFIG;
    return {
      running: false,
      paused: true,
      speed: 1,
      time: 0,
      groundY: 420,
      cameraX: 0,
      cameraZoom: 1,
      targetZoom: 1,
      shake: 0,
      level: window.WWIIStick.CAMPAIGN_LEVELS[0],
      subStage: 1,
      telegramSent: {},
      isEndless: false,
      endlessWave: 1,
      waveTimer: 32,
      victoryMode: 'destroy_bunker',
      victoryCfg: null,
      objectiveHoldSec: 0,
      objectiveCounterWaveFired: false,
      objectiveSurviveLeft: 0,
      objectiveSurge60Fired: false,
      objectiveSurge25Fired: false,
      objectiveHvtKilled: 0,
      objectiveHvtSpawned: 0,
      objectiveHvtNextAt: 12,
      objectiveBreakthrough: 0,
      breakthroughLineX: cfg.ENEMY_BUNKER_X - 120,
      rogueRelics: [],
      rogueMods: this.createDefaultRogueMods(),
      pendingRogueOffer: null,
      endlessMutator: null,
      rogueKillCounter: 0,
      gold: cfg.STARTING_GOLD,
      enemyGold: cfg.STARTING_GOLD,
      incomeRate: cfg.BASE_INCOME_PER_SEC,
      stance: 'attack',
      defendX: null,
      controlledUnitId: null,
      pendingSkill: null,
      mouseScreenX: null,
      mouseScreenY: null,
      allyBunker: { x: cfg.ALLY_BUNKER_X, hp: cfg.BUNKER_BASE_HP, maxHp: cfg.BUNKER_BASE_HP, turretCd: 0, turretFlash: 0 },
      enemyBunker: { x: cfg.ENEMY_BUNKER_X, hp: 900, maxHp: 900, turretCd: 0, turretFlash: 0 },
      flags: cfg.FLAG_POSITIONS.map((x, idx) => ({ id: idx, x, progress: 0, owner: 'neutral' })),
      trenches: cfg.TRENCH_POSITIONS.map((t, idx) => ({ id: idx, x: t.x, halfWidth: t.halfWidth })),
      lowWalls: [],
      mines: [],
      blizzardActive: false,
      blizzardTimer: 10,
      sandstormActive: false,
      sandstormTimer: 11,
      strayShellTimer: 11,
      militiaTimer: 10,
      enemyAirTimer: 12,
      navalTimer: 14,
      bossSpawned: false,
      activeBossId: null,
      bossMedalsEarned: 0,
      units: [],
      corpses: [],
      helmets: [],
      wrecks: [],
      craters: [],
      projectiles: [],
      particles: [],
      slashArcs: [],
      floatingTexts: [],
      artilleryMarkers: [],
      smokeZones: [],
      airstrikes: [],
      enemyAirstrikes: [],
      supplyDrops: [],
      flareTimer: 0,
      flareX: 0,
      unitCooldowns: {},
      skillCooldowns: {},
      aiTimer: 1.5,
      aiWaveTimer: 24,
      aiArtilleryTimer: 36,
      stats: { kills: 0, losses: 0, spawned: 0, killsByType: {} },
      battleXp: {},
      bunkerDmgAccum: {},
      repairXpAccum: 0,
      fortressBoostTimer: 0,
      result: null,
    };
  }

  startLevel(levelId, subStage = 1) {
    const baseLevel = window.WWIIStick.CAMPAIGN_LEVELS.find((l) => l.id === levelId) || window.WWIIStick.CAMPAIGN_LEVELS[0];
    const subTpl =
      (window.WWIIStick.SUBSTAGE_TEMPLATES || []).find((s) => s.sub === subStage) ||
      window.WWIIStick.SUBSTAGE_TEMPLATES[0];
    const cfg = window.WWIIStick.CONFIG;
    const up = this.saveData.upgrades;

    // Build scaled runtime level object for this specific sub-stage
    const level = Object.assign({}, baseLevel, {
      subStage: subTpl.sub,
      name: `${baseLevel.name} (${baseLevel.id}-${subTpl.sub} ${subTpl.titleSuffix})`,
      enemyBunkerHp: Math.round(baseLevel.enemyBunkerHp * subTpl.bunkerMult),
      enemyIncomeMult: baseLevel.enemyIncomeMult * subTpl.incomeMult,
      aiInterval: baseLevel.aiInterval * subTpl.aiIntervalMult,
      boss: subTpl.allowBoss ? baseLevel.boss : null,
      rewardPoints: Math.max(1, Math.round(subTpl.rewardPoints + (baseLevel.id >= 5 && subTpl.sub === 3 ? 2 : 0))),
      rewardMedals: subTpl.rewardMedals,
    });

    const allyBunkerHp = Math.round(cfg.BUNKER_BASE_HP * (1 + up.bunker * 0.15));

    this.state = this.createEmptyState();
    this.state.gold += this.getTechLevel('supply_convoy') * 75;
    this.state.emergencyDraftUsed = false;
    this.state.psyopTimer = 18;
    this.state.flagTurretCds = {};
    this.state.level = level;
    this.state.subStage = subTpl.sub;
    this.state.trenches = (level.trenches || cfg.TRENCH_POSITIONS).map((t, idx) => ({
      id: idx,
      x: t.x,
      halfWidth: t.halfWidth,
    }));
    this.state.lowWalls = (level.lowWalls || []).map((w, idx) => ({
      id: idx,
      x: w.x,
      hp: w.hp,
      maxHp: w.maxHp,
    }));
    this.state.running = true;
    this.state.paused = false;
    this.state.allyBunker.hp = allyBunkerHp;
    this.state.allyBunker.maxHp = allyBunkerHp;
    const vCfg =
      typeof window.WWIIStick.getStageVictoryConfig === 'function'
        ? window.WWIIStick.getStageVictoryConfig(baseLevel.id, subTpl.sub)
        : { mode: 'destroy_bunker', badge: '💥 摧毀核心碉堡', allowBoss: subTpl.allowBoss };
    this.state.victoryMode = vCfg.mode;
    this.state.victoryCfg = vCfg;

    const diff = window.WWIIStick.DIFFICULTIES[this.saveData.difficulty] || window.WWIIStick.DIFFICULTIES.normal;
    let enemyBunkerBase = Math.round(level.enemyBunkerHp * 0.72 * diff.enemyMult);
    if (vCfg.mode !== 'destroy_bunker') {
      // Stages 1-4 (and 12-5/15-5 survival finales): NO enemy bunker! Victory is purely the mission objective!
      this.state.enemyBunker.disabled = true;
      this.state.enemyBunker.hp = 999999;
      this.state.enemyBunker.maxHp = 999999;
      if (vCfg.mode === 'survive_timer') {
        this.state.objectiveSurviveLeft = vCfg.targetSec || 75;
        this.state.stance = 'defend';
        level.enemyIncomeMult *= 1.18;
        this.state.enemyGold = 175;
      }
    } else {
      this.state.enemyBunker.disabled = false;
      this.state.enemyBunker.hp = enemyBunkerBase;
      this.state.enemyBunker.maxHp = enemyBunkerBase;
    }

    // Spawn 1 starting engineer & rifleman for both sides so battle begins briskly
    this.spawnUnit('engineer', 'ally', cfg.ALLY_BUNKER_X + 70);
    this.spawnUnit('rifleman', 'ally', cfg.ALLY_BUNKER_X + 110);
    this.spawnUnit('engineer', 'enemy', cfg.ENEMY_BUNKER_X - 70);

    // Anti-Cheese Per-Mode Opening Garrisons (guarantees real combat before victory!)
    if (vCfg.mode === 'capture_hold') {
      // Center & right flags start enemy-held with defenders so player must fight for them!
      for (let fi = 1; fi < this.state.flags.length; fi++) {
        this.state.flags[fi].owner = 'enemy';
        this.state.flags[fi].progress = -1;
      }
      const midFlag = this.state.flags[1];
      if (midFlag) {
        this.spawnUnit('rifleman', 'enemy', midFlag.x + 25);
        this.spawnUnit('rifleman', 'enemy', midFlag.x + 65);
      }
    } else if (vCfg.mode === 'survive_timer') {
      // Vanguard siege wave pushes immediately so survival feels urgent from second 1!
      this.spawnUnit('rifleman', 'enemy', cfg.ENEMY_BUNKER_X - 180);
      this.spawnUnit('rifleman', 'enemy', cfg.ENEMY_BUNKER_X - 240);
      this.spawnUnit('assault', 'enemy', cfg.ENEMY_BUNKER_X - 210);
    } else if (vCfg.mode === 'assassinate') {
      this.state.objectiveHvtNextAt = 12;
      this.spawnUnit('rifleman', 'enemy', cfg.ENEMY_BUNKER_X - 220);
      this.spawnUnit('rifleman', 'enemy', cfg.ENEMY_BUNKER_X - 260);
    } else if (vCfg.mode === 'breakthrough') {
      this.state.breakthroughLineX = cfg.ENEMY_BUNKER_X - 120;
      // Rear-guard defense protecting the extraction line so troops must genuinely break through!
      this.spawnUnit('rifleman', 'enemy', this.state.breakthroughLineX - 45);
      this.spawnUnit('rifleman', 'enemy', this.state.breakthroughLineX - 95);
      if (level.allowedUnits && level.allowedUnits.includes('mg')) {
        this.spawnUnit('mg', 'enemy', this.state.breakthroughLineX - 140);
      } else {
        this.spawnUnit('assault', 'enemy', this.state.breakthroughLineX - 140);
      }
    }

    this.onStateChange('level_start', this.state);
    this.sound.startBGM(this.state.level.theme);
    this.sound.startAmbience(this.state.level.theme);
    this.startLoop();

    // Send tailored Opening Commander Radio Telegram!
    const openings = window.WWIIStick.COMMANDER_TELEGRAMS && window.WWIIStick.COMMANDER_TELEGRAMS.openings;
    const openingLine = openings && openings[level.id] && openings[level.id][subTpl.sub - 1];
    if (openingLine) {
      setTimeout(() => {
        if (this.state.running && !this.state.result) {
          this.sendTelegram(openingLine, false, `前線指揮官 • ${level.id}-${subTpl.sub}`);
        }
      }, 650);
    }
  }

  startEndless() {
    const cfg = window.WWIIStick.CONFIG;
    const up = this.saveData.upgrades;
    const allyBunkerHp = Math.round(cfg.BUNKER_BASE_HP * (1 + up.bunker * 0.15));

    const endlessLevel = {
      id: 99,
      theme: 'ruins',
      name: '無盡生存防線 • 第 1 波',
      desc: '抵擋源源不絕的敵軍波次進攻，每守住 3 波即可獲得額外軍備點數！',
      terrainLabel: '♾️ 無盡拉鋸',
      terrainDesc: '敵軍每 32 秒強化一波，堅守我軍碉堡！',
      enemyBunkerHp: 99999,
      enemyIncomeMult: 1.0,
      aiInterval: 2.8,
      allowedUnits: ['engineer', 'rifleman', 'assault'],
      rewardPoints: 0,
    };

    this.state = this.createEmptyState();
    this.state.gold += this.getTechLevel('supply_convoy') * 75;
    this.state.emergencyDraftUsed = false;
    this.state.psyopTimer = 18;
    this.state.flagTurretCds = {};
    this.state.level = endlessLevel;
    this.state.isEndless = true;
    this.state.endlessWave = 1;
    this.state.waveTimer = 32;
    this.state.stance = 'defend';
    this.state.endlessTrenchChoice = 1; // Default: Trench #2 (Center Line); Z=1, X=2, C=3 (Front Flag Trench!)
    // Endless Mode uses 2 strategic flags (aligned with Trench #2 and Frontline Trench #3)
    this.state.flags = [
      { id: 0, x: 1090, progress: 0, owner: 'neutral' },
      { id: 1, x: 1615, progress: 0, owner: 'neutral' },
    ];
    // 3 Strategic Trenches — Trench #1 is rear fallback, #2 & #3 guard the 2 strategic flags!
    this.state.trenches = [
      { id: 0, x: 550, halfWidth: 62 },
      { id: 1, x: 1090, halfWidth: 62 },
      { id: 2, x: 1615, halfWidth: 62 },
    ];
    this.state.running = true;
    this.state.paused = false;
    this.state.allyBunker.hp = allyBunkerHp;
    this.state.allyBunker.maxHp = allyBunkerHp;
    this.state.enemyBunker.disabled = true;
    this.state.enemyBunker.hp = 999999;
    this.state.enemyBunker.maxHp = 999999;

    this.spawnUnit('engineer', 'ally', cfg.ALLY_BUNKER_X + 70);
    this.spawnUnit('rifleman', 'ally', cfg.ALLY_BUNKER_X + 110);
    this.spawnUnit('engineer', 'enemy', cfg.ENEMY_BUNKER_X - 70);

    this.onStateChange('level_start', this.state);
    this.sound.startBGM(this.state.level.theme);
    this.sound.startAmbience(this.state.level.theme);
    this.startLoop();
  }

  startTutorial(chapter = 1) {
    const ch = Math.max(1, Math.min(3, chapter || 1));
    const cfg = window.WWIIStick.CONFIG;
    this.state = this.createEmptyState();
    const meta = {
      1: {
        name: '教學第一課：基礎戰鬥演練',
        theme: 'beach',
        label: '🎯 第一課：基礎戰鬥',
        loadout: ['engineer', 'rifleman'],
        gold: 360,
        bunkerHp: 560,
        allowed: ['rifleman'],
        aiInterval: 6.8,
        rewardMedals: 1,
        demoDur: 14.8,
      },
      2: {
        name: '教學第二課：兵種搭配與克制',
        theme: 'ruins',
        label: '🪖 第二課：兵種搭配',
        loadout: ['rifleman', 'mg', 'flamethrower', 'bazooka', 'medic'],
        gold: 560,
        bunkerHp: 720,
        allowed: ['rifleman', 'conscript'],
        aiInterval: 5.5,
        rewardMedals: 1,
        demoDur: 16.5,
      },
      3: {
        name: '教學第三課：行動特質與壓力控溫',
        theme: 'plague',
        label: '🧠 第三課：身心特質',
        loadout: ['rifleman', 'assault', 'medic', 'officer'],
        gold: 480,
        bunkerHp: 640,
        allowed: ['rifleman', 'mg'],
        aiInterval: 5.8,
        rewardMedals: 2,
        demoDur: 17.5,
      },
    }[ch];

    this.state.level = {
      id: 0,
      name: meta.name,
      theme: meta.theme,
      terrainLabel: meta.label,
      terrainDesc: '先觀看 AI 教官實況模擬演示，結束後由你親自接手實戰！',
      goldStart: meta.gold,
      enemyBunkerHp: meta.bunkerHp,
      aiInterval: meta.aiInterval,
      allowedUnits: meta.allowed,
      enemyIncomeMult: 0.72,
      rewardPoints: 1,
      rewardMedals: meta.rewardMedals,
      plagueRate: ch === 3 ? 2.2 : 0,
      trenches: [660, 1240, 1820],
      flags: [740, 1320, 1900],
    };
    this.state.subStage = ch;
    this.state.isTutorial = true;
    this.state.tutorialChapter = ch;
    this.state.tutorialLoadout = meta.loadout;
    this.state.tutorialDemoDur = meta.demoDur;
    this.state.tutorialPhase = 'demo';
    this.state.tutorialDemoTimer = 0;
    this.state.tutorialDemoBeat = 0;
    this.state.tutorialStep = 0;
    this.state.tutorialUsedSkill = false;
    this.state.tutorialDeployedTypes = {};
    this.state.running = true;
    this.state.paused = false;

    this.setupTutorialDemo(ch);
    this.onStateChange('level_start', this.state);
    this.emitTutorialBanner();
    this.sound.startBGM(this.state.level.theme);
    this.sound.startAmbience(this.state.level.theme);
    this.startLoop();
  }

  setupTutorialDemo(ch) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    s.units = [];
    s.projectiles = [];
    s.particles = [];
    s.corpses = [];
    s.wrecks = [];
    s.artilleryMarkers = [];
    s.controlledUnitId = null;
    s.gold = s.level.goldStart;
    s.enemyGold = 120;
    s.allyBunker.hp = 1800;
    s.allyBunker.maxHp = 1800;
    s.enemyBunker.hp = s.level.enemyBunkerHp;
    s.enemyBunker.maxHp = s.level.enemyBunkerHp;
    s.trenches = s.level.trenches.map((x) => ({ x, halfWidth: 54 }));
    s.flags = s.level.flags.map((x, idx) => ({
      id: idx,
      x,
      progress: idx === 2 ? -65 : 0,
      owner: idx === 2 ? 'enemy' : 'neutral',
    }));
    s.cameraX = 120;
    s.demoZoom = 1.0;
    s.demoFocus = null;

    if (ch === 1) {
      const eng = this.spawnUnit('engineer', 'ally', cfg.ALLY_BUNKER_X + 240);
      this.spawnUnit('rifleman', 'ally', cfg.ALLY_BUNKER_X + 290);
      this.spawnUnit('rifleman', 'enemy', 1060);
      this.spawnUnit('rifleman', 'enemy', 1130);
      s.demoFocus = {
        x: eng ? eng.x : 420,
        yOffset: -18,
        targetUnitId: eng ? eng.id : null,
        targetZoom: 1.38,
        radius: 78,
        label: '🎯 工兵與步兵自動推進前線！',
      };
    } else if (ch === 2) {
      const mg = this.spawnUnit('mg', 'ally', 560);
      this.spawnUnit('rifleman', 'enemy', 1240);
      this.spawnUnit('conscript', 'enemy', 1275);
      const demoTank = this.spawnUnit('tank', 'enemy', 1360);
      if (demoTank) demoTank.hp = Math.round(demoTank.maxHp * 0.45);
      s.cameraX = 280;
      s.demoFocus = {
        x: mg ? mg.x : 640,
        yOffset: -16,
        targetUnitId: mg ? mg.id : null,
        targetZoom: 1.44,
        radius: 74,
        label: '🔫 重機槍兵進駐塹壕才能架槍壓制！',
      };
    } else {
      // Chapter 3 Demo: Showcase Insomnia+Berserk breakdown vs. Medic/Officer temp-control!
      const berserker = this.spawnUnit('assault', 'ally', 680);
      if (berserker) {
        berserker.physDef = window.WWIIStick.PHYS_FLAGS.insomnia;
        berserker.psychDef = window.WWIIStick.PSYCH_FLAGS.berserk;
        berserker.traitDef = berserker.psychDef;
        berserker.stress = 88;
      }
      this.spawnUnit('rifleman', 'enemy', 1020);
      this.spawnUnit('rifleman', 'enemy', 1080);
      s.cameraX = 320;
      s.demoFocus = {
        x: berserker ? berserker.x : 680,
        yOffset: -20,
        targetUnitId: berserker ? berserker.id : null,
        targetZoom: 1.48,
        radius: 68,
        label: '⚡ 失眠＋狂暴：壓力爆表進入狂暴衝鋒！',
      };
    }
  }

  enterTutorialPractice() {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    const ch = s.tutorialChapter || 1;
    s.tutorialPhase = 'practice';
    s.demoFocus = null;
    s.demoZoom = 1.0;
    s.tutorialStep = 0;
    s.tutorialUsedSkill = false;
    s.tutorialDeployedTypes = {};
    s.stats.spawned = 0;
    s.units = [];
    s.projectiles = [];
    s.particles = [];
    s.corpses = [];
    s.wrecks = [];
    s.artilleryMarkers = [];
    s.controlledUnitId = null;
    s.unitCooldowns = {};
    s.skillCooldowns = {};
    s.gold = s.level.goldStart;
    s.enemyGold = 120;
    s.allyBunker.hp = 1800;
    s.allyBunker.maxHp = 1800;
    s.enemyBunker.hp = s.level.enemyBunkerHp;
    s.enemyBunker.maxHp = s.level.enemyBunkerHp;
    s.flags = s.level.flags.map((x, idx) => ({
      id: idx,
      x,
      progress: idx === 2 ? -65 : 0,
      owner: idx === 2 ? 'enemy' : 'neutral',
    }));
    s.cameraX = 0;

    if (ch === 1) {
      this.spawnUnit('rifleman', 'ally', cfg.ALLY_BUNKER_X + 120);
      this.spawnUnit('rifleman', 'enemy', 1380);
    } else if (ch === 2) {
      this.spawnUnit('rifleman', 'ally', cfg.ALLY_BUNKER_X + 120);
      this.spawnUnit('rifleman', 'enemy', 1240);
      this.spawnUnit('conscript', 'enemy', 1290);
      const t = this.spawnUnit('tank', 'enemy', 1620);
      if (t) t.hp = Math.round(t.maxHp * 0.6);
    } else {
      this.spawnUnit('rifleman', 'ally', cfg.ALLY_BUNKER_X + 130);
      this.spawnUnit('rifleman', 'enemy', 1220);
      this.spawnUnit('mg', 'enemy', 1820);
    }

    this.sound.playWhistle();
    this.onStateChange('toast', '🎮 AI 演示完畢！現在換你親自操控指揮！');
    this.emitTutorialBanner();
  }

  skipTutorialDemo() {
    if (!this.state.isTutorial || this.state.tutorialPhase !== 'demo') return;
    this.enterTutorialPractice();
  }

  emitTutorialBanner() {
    const s = this.state;
    const ch = s.tutorialChapter || 1;
    const isDemo = s.tutorialPhase === 'demo';
    let badge = '';
    let text = '';
    if (isDemo) {
      const demoLines = {
        1: [
          'AI 示範 1/3：徵召「工兵＋步兵」向前推進並搶佔戰略旗幟！',
          'AI 示範 2/3：佔領據點後每秒軍費收入立即大幅提升！',
          'AI 示範 3/3：呼叫「💣 砲兵轟炸」直接炸毀敵軍前線陣地！',
        ],
        2: [
          'AI 示範 1/3：「重機槍兵」必須進入塹壕架槍，才能壓制敵軍人海！',
          'AI 示範 2/3：遇敵方戰車，派「火箭筒兵」發射破甲火箭重創裝甲！',
          'AI 示範 3/3：派「火焰噴射兵」無視敵方塹壕掩體直接清場！',
        ],
        3: [
          'AI 示範 1/3：「失眠＋狂暴」故意引爆 100% 壓力，化身狂暴敢死隊！',
          'AI 示範 2/3：前線士兵臨界發抖時，派「醫護兵」即時降壓控溫！',
          'AI 示範 3/3：派「戰地軍官」吹哨讓新兵迅速進入 30–80 最佳喚醒甜區！',
        ],
      };
      const arr = demoLines[ch] || demoLines[1];
      const bIdx = Math.min(arr.length - 1, s.tutorialDemoBeat || 0);
      badge = `👁️ AI 模擬演示 (${bIdx + 1}/3)`;
      text = arr[bIdx];
    } else {
      const pracLines = {
        1: [
          '換你操作 (1/4)：點擊下方「工兵 (1)」或「步兵 (2)」徵召 2 名部隊！',
          '換你操作 (2/4)：推進戰線，奪下第 1 座戰略旗幟！',
          '換你操作 (3/4)：點擊任一我方士兵，用 W/A/S/D 走位並左鍵開火！',
          '換你操作 (4/4)：按「Q」呼叫砲兵轟炸，摧毀敵方訓練碉堡完成第一課！',
        ],
        2: [
          '換你操作 (1/3)：徵召「重機槍兵 (2)」進駐我方塹壕壓制敵軍！',
          '換你操作 (2/3)：派出「火焰兵 (3)」或「火箭筒兵 (4)」反制塹壕與敵軍戰車！',
          '換你操作 (3/3)：運用兵種協同擊潰敵軍戰車並摧毀碉堡完成第二課！',
        ],
        3: [
          '換你操作 (1/3)：派出「戰地軍官 (4)」吹哨主動加溫，並增援 2 名步兵／突擊兵！',
          '換你操作 (2/3)：派出「醫護兵 (3)」穩住前線壓力，讓部隊維持在 30–80 金環甜區！',
          '換你操作 (3/3)：在甜區火力加成下擊潰敵方防線，完成全部三課結業！',
        ],
      };
      const arr = pracLines[ch] || pracLines[1];
      const idx = Math.min(arr.length - 1, s.tutorialStep || 0);
      badge = `🎮 實戰操作 • 第 ${ch} 課`;
      text = arr[idx];
    }
    this.onStateChange('tutorial_banner', { isDemo, badge, text, chapter: ch });
  }

  updateTutorialProgress(dt = 0.016) {
    const s = this.state;
    if (!s.isTutorial || s.result) return;
    const ch = s.tutorialChapter || 1;

    if (s.tutorialPhase === 'demo') {
      s.tutorialDemoTimer = (s.tutorialDemoTimer || 0) + dt;
      const t = s.tutorialDemoTimer;
      const cfg = window.WWIIStick.CONFIG;

      // Scripted AI Demo choreography per chapter (relaxed ~5s/beat with live spotlight & zoom!)
      if (ch === 1) {
        if (t >= 4.8 && s.tutorialDemoBeat < 1) {
          s.tutorialDemoBeat = 1;
          s.demoFocus = {
            x: 740,
            yOffset: -26,
            targetUnitId: null,
            targetZoom: 1.44,
            radius: 82,
            label: '🚩 佔領據點旗幟，軍費收入大幅提升！',
          };
          this.emitTutorialBanner();
        } else if (t >= 9.6 && s.tutorialDemoBeat < 2) {
          s.tutorialDemoBeat = 2;
          s.artilleryMarkers.push({ x: 1060, ttl: 1.0, fired: false, faction: 'ally' });
          s.artilleryMarkers.push({ x: 1135, ttl: 1.35, fired: false, faction: 'ally' });
          s.demoFocus = {
            x: 1095,
            yOffset: -12,
            targetUnitId: null,
            targetZoom: 1.36,
            radius: 96,
            label: '💣 呼叫砲兵轟炸摧毀敵方防線！',
          };
          this.sound.playWhistle();
          this.emitTutorialBanner();
        }
      } else if (ch === 2) {
        if (t >= 5.5 && s.tutorialDemoBeat < 1) {
          s.tutorialDemoBeat = 1;
          const baz = this.spawnUnit('bazooka', 'ally', 880);
          s.demoFocus = {
            x: baz ? baz.x : 900,
            yOffset: -18,
            targetUnitId: baz ? baz.id : null,
            targetZoom: 1.4,
            radius: 82,
            label: '🚀 火箭筒兵專剋裝甲戰車（1.85 倍破甲）！',
          };
          this.emitTutorialBanner();
        } else if (t >= 11.0 && s.tutorialDemoBeat < 2) {
          s.tutorialDemoBeat = 2;
          const flm = this.spawnUnit('flamethrower', 'ally', 1050);
          s.demoFocus = {
            x: flm ? flm.x : 1080,
            yOffset: -18,
            targetUnitId: flm ? flm.id : null,
            targetZoom: 1.44,
            radius: 84,
            label: '🔥 火焰噴射兵無視塹壕掩體直接清場！',
          };
          this.emitTutorialBanner();
        }
      } else if (ch === 3) {
        if (t >= 5.8 && s.tutorialDemoBeat < 1) {
          s.tutorialDemoBeat = 1;
          const panicSoldier = this.spawnUnit('rifleman', 'ally', 740);
          if (panicSoldier) {
            panicSoldier.psychDef = window.WWIIStick.PSYCH_FLAGS.acute_panic;
            panicSoldier.stress = 86;
            panicSoldier.hp = Math.round(panicSoldier.maxHp * 0.6);
          }
          const med = this.spawnUnit('medic', 'ally', 670);
          s.demoFocus = {
            x: med ? med.x + 35 : 705,
            yOffset: -20,
            targetUnitId: med ? med.id : null,
            targetZoom: 1.48,
            radius: 78,
            label: '🩺 士兵臨界發抖時，派醫護兵即時降壓控溫！',
          };
          this.emitTutorialBanner();
        } else if (t >= 11.6 && s.tutorialDemoBeat < 2) {
          s.tutorialDemoBeat = 2;
          const off = this.spawnUnit('officer', 'ally', 610);
          s.demoFocus = {
            x: off ? off.x : 610,
            yOffset: -20,
            targetUnitId: off ? off.id : null,
            targetZoom: 1.44,
            radius: 88,
            label: '🎺 軍官吹哨主動升溫，讓部隊進入 30–80 金環甜區！',
          };
          this.emitTutorialBanner();
        }
      }

      // Smoothly track the spotlight target & interpolate camera zoom-in!
      if (s.demoFocus) {
        if (s.demoFocus.targetUnitId) {
          const fu = s.units.find((u) => u.id === s.demoFocus.targetUnitId);
          if (fu) s.demoFocus.x = fu.x;
        }
        const targetZoom = s.demoFocus.targetZoom || 1.38;
        s.demoZoom = (s.demoZoom || 1) + (targetZoom - (s.demoZoom || 1)) * Math.min(1, dt * 3.5);
        const maxCam = Math.max(0, cfg.WORLD_WIDTH - this.canvas.width);
        const desiredCam = Math.max(0, Math.min(maxCam, s.demoFocus.x - this.canvas.width * 0.5));
        s.cameraX += (desiredCam - s.cameraX) * Math.min(1, dt * 4.5);
      }

      if (t >= (s.tutorialDemoDur || 15.0)) {
        this.enterTutorialPractice();
      }
      return;
    }

    // Practice phase objective progression
    let nextStep = s.tutorialStep || 0;
    const dep = s.tutorialDeployedTypes || {};
    if (ch === 1) {
      if (nextStep === 0 && s.stats.spawned >= 2) nextStep = 1;
      if (nextStep === 1 && s.flags.some((f) => f.owner === 'ally')) nextStep = 2;
      if (nextStep === 2 && s.controlledUnitId) nextStep = 3;
    } else if (ch === 2) {
      if (nextStep === 0 && dep.mg) nextStep = 1;
      if (nextStep === 1 && (dep.bazooka || dep.flamethrower)) nextStep = 2;
    } else if (ch === 3) {
      if (nextStep === 0 && (dep.officer || s.stats.spawned >= 2)) nextStep = 1;
      if (nextStep === 1 && dep.medic) nextStep = 2;
    }

    if (nextStep !== s.tutorialStep) {
      s.tutorialStep = nextStep;
      this.sound.playFlagCapture(true);
      this.emitTutorialBanner();
    }
  }

  jumpCamera(target) {
    const cfg = window.WWIIStick.CONFIG;
    const maxCam = Math.max(0, cfg.WORLD_WIDTH - this.canvas.width);
    if (target === 'home') {
      this.state.cameraX = 0;
    } else if (target === 'front') {
      const allies = this.state.units.filter((u) => u.faction === 'ally');
      if (allies.length > 0) {
        allies.sort((a, b) => b.x - a.x);
        this.state.cameraX = Math.max(0, Math.min(maxCam, allies[0].x - this.canvas.width * 0.45));
      }
    }
  }

  startLoop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.lastTimestamp = performance.now();
    const tick = (now) => {
      try {
        const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
        this.lastTimestamp = now;
        if (this.state.running && !this.state.paused && !this.state.result) {
          if ((this.state.hitStopTimer || 0) > 0) {
            this.state.hitStopTimer = Math.max(0, this.state.hitStopTimer - rawDt);
          } else {
            let timeScale = this.state.speed || 1;
            if ((this.state.slowMoTimer || 0) > 0) {
              this.state.slowMoTimer = Math.max(0, this.state.slowMoTimer - rawDt);
              timeScale *= 0.36;
            }
            this.update(rawDt * timeScale);
          }
        }
        this.renderer.render(this.state);
      } catch (err) {
        console.error('[WWIIStick Loop Error]', err);
        if (this.isTesterMode && !this._lastLoopErrToast) {
          this._lastLoopErrToast = true;
          this.onStateChange('toast', `⚠️ 迴圈異常已自動恢復：${err && err.message ? err.message : err}`);
        }
      } finally {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  setPaused(paused) {
    this.state.paused = paused;
    if (paused) this.sound.stopBGM();
    else if (this.state.running && !this.state.result) this.sound.startBGM();
  }

  toggleTacticalPause() {
    if (!this.state.running || this.state.result) return false;
    this.setPaused(!this.state.paused);
    this.sound.playClick();
    this.onStateChange('tactical_pause', this.state.paused);
    return this.state.paused;
  }

  toggleSpeed() {
    this.state.speed = this.state.speed === 1 ? 2 : 1;
    return this.state.speed;
  }

  setStance(stance) {
    if (this.state.isEndless) {
      // In Endless Mode, Z / X / C select Garrison Trench #1 / #2 / #3 instead of attack/defend/retreat!
      const idx = stance === 'defend' ? 0 : stance === 'attack' ? 1 : 2;
      this.state.endlessTrenchChoice = idx;
      this.state.stance = 'defend';
      this.sound.playWhistle();
      this.onStateChange('toast', `🛡️ 全軍調防：駐防第 ${idx + 1} 道塹壕防線！`);
      return;
    }
    this.state.stance = stance;
    if (stance === 'defend') {
      if (this.state.defendX === null) {
        const ownedFlags = this.state.flags.filter((f) => f.owner === 'ally');
        this.state.defendX =
          ownedFlags.length > 0 ? ownedFlags[ownedFlags.length - 1].x : window.WWIIStick.CONFIG.ALLY_BUNKER_X + 425;
      }
      this.onStateChange('toast', '🛡️ 防守模式：點擊戰場可指定集結防守地點！');
    }
    this.sound.playClick();
  }

  releaseControl() {
    if (this.state.isStealth) return;
    const prev = this.state.units.find((u) => u.id === this.state.controlledUnitId);
    if (prev) prev.aimAngle = 0;
    this.state.controlledUnitId = null;
    this.isMouseFiring = false;
    this.onStateChange('control_change', null);
  }

  recruitUnit(typeId) {
    const s = this.state;
    if (!s.running || s.paused || s.result) return false;
    if (s.isTutorial && s.tutorialPhase === 'demo') return false;
    const def = window.WWIIStick.UNIT_TYPES[typeId];
    if (!def) return false;
    const popNeed = def.popCost || 1;
    const popCap = this.getAllyPopCap();
    if (this.getAllyPop() + popNeed > popCap) {
      this.onStateChange('toast', `⚠️ 已達人口上限（${popCap}），無法再徵召！`);
      return false;
    }
    const rMods = s.rogueMods || {};
    const unitCost = Math.max(10, Math.round(def.cost * (rMods.costMult || 1)));
    if (s.gold < unitCost || (s.unitCooldowns[typeId] || 0) > 0) return false;

    s.gold -= unitCost;
    const vet = this.getUnitVet(typeId);
    const rankInfo = window.WWIIStick.VETERAN_RANKS[vet.rank - 1] || window.WWIIStick.VETERAN_RANKS[0];
    const supplyCdMult = Math.max(0.55, 1 - this.getTechLevel('supply_convoy') * 0.06);
    s.unitCooldowns[typeId] =
      def.cooldown *
      (rankInfo.recruitCdMult || 1) *
      (window.WWIIStick.CONFIG.ALLY_RECRUIT_CD_MULT || 1) *
      (rMods.cdMult || 1) *
      supplyCdMult;
    let x = window.WWIIStick.CONFIG.ALLY_BUNKER_X + 68 + (Math.random() * 14 - 7);
    let forwardDropped = false;
    if (this.getTechLevel('forward_drop') > 0 && typeId !== 'tank' && s.flags && s.flags.length > 0) {
      const allyFlags = s.flags.filter((f) => f.owner === 'ally');
      if (allyFlags.length > 0) {
        const frontFlag = allyFlags.reduce((best, f) => (f.x > best.x ? f : best), allyFlags[0]);
        x = Math.min(window.WWIIStick.CONFIG.WORLD_WIDTH - 180, frontFlag.x + (Math.random() * 44 - 22));
        forwardDropped = true;
      }
    }
    const spawned = this.spawnUnit(typeId, 'ally', x);
    // Rule A: Auto-deploy ready Named Veteran of this unit type before anonymous rookies!
    if (spawned && typeId !== 'tank' && !s.isTutorial) {
      const readyVet = this.findReadyNamedVeteran(typeId);
      if (readyVet) {
        this.applyNamedVeteranToUnit(spawned, readyVet);
      }
    }
    if (forwardDropped && spawned) {
      spawned.yOffset = -175;
      spawned.parachuting = true;
      s.floatingTexts.push({
        x: spawned.x,
        y: s.groundY + (spawned.zOffset || 24) - 96,
        text: '🪂 空降增援！',
        color: '#86efac',
        life: 0.9,
        maxLife: 0.9,
      });
    }
    s.stats.spawned++;
    if (s.isTutorial && s.tutorialDeployedTypes) s.tutorialDeployedTypes[typeId] = true;
    this.sound.playClick();
    return true;
  }

  useSupportSkill(skillId) {
    const s = this.state;
    if (!s.running || s.paused || s.result) return false;
    if (s.isTutorial && s.tutorialPhase === 'demo') return false;
    const skill = window.WWIIStick.SUPPORT_SKILLS[skillId];
    if (!skill) return false;

    // Toggle off if pressing the same skill while already targeting
    if (s.pendingSkill === skillId) {
      this.cancelPendingSkill();
      return false;
    }

    const rMods = s.rogueMods || {};
    const skillCost = Math.max(15, Math.round(skill.cost * (rMods.skillCostMult || 1)));
    if (s.gold < skillCost || (s.skillCooldowns[skillId] || 0) > 0) return false;
    if (skillId === 'paratroopers' && this.getAllyPop() >= this.getAllyPopCap()) {
      this.onStateChange('toast', `⚠️ 已達人口上限（${this.getAllyPopCap()}），空投傘兵無法超額增兵！`);
      return false;
    }

    s.pendingSkill = skillId;
    this.sound.playClick();
    this.onStateChange('toast', `${skill.icon} 請點擊戰場指定「${skill.name}」落點（右鍵 / ESC 取消）`);
    return true;
  }

  cancelPendingSkill() {
    if (this.state.pendingSkill) {
      this.state.pendingSkill = null;
      this.sound.playClick();
    }
  }

  executeSupportSkill(skillId, targetX) {
    const s = this.state;
    const skill = window.WWIIStick.SUPPORT_SKILLS[skillId];
    if (!skill) return false;
    const rMods = s.rogueMods || {};
    const skillCost = Math.max(15, Math.round(skill.cost * (rMods.skillCostMult || 1)));
    if (s.gold < skillCost || (s.skillCooldowns[skillId] || 0) > 0) {
      s.pendingSkill = null;
      return false;
    }
    if (skillId === 'paratroopers') {
      const avail = this.getAllyPopCap() - this.getAllyPop();
      if (avail <= 0) {
        s.pendingSkill = null;
        this.onStateChange('toast', `⚠️ 已達人口上限（${this.getAllyPopCap()}），空投傘兵無法超額增兵！`);
        return false;
      }
    }

    s.pendingSkill = null;
    s.gold -= skillCost;
    if (s.isTutorial) s.tutorialUsedSkill = true;
    const supportLvl = this.saveData.upgrades.support || 0;
    const cdScale = Math.max(0.5, 1 - supportLvl * 0.08) * (rMods.skillCdMult || 1);
    s.skillCooldowns[skillId] = skill.cooldown * cdScale;
    const clampedX = Math.max(220, Math.min(window.WWIIStick.CONFIG.WORLD_WIDTH - 160, targetX));

    if (skillId === 'artillery') {
      for (let i = 0; i < 6; i++) {
        const dropX = clampedX + (Math.random() - 0.5) * 260;
        s.artilleryMarkers.push({ x: dropX, ttl: 0.65 + i * 0.18, fired: false, faction: 'ally' });
      }
      this.onStateChange('toast', '💣 砲兵轟炸已鎖定指定座標！');
    } else if (skillId === 'paratroopers') {
      const paraHpMult = 1 + supportLvl * 0.15;
      const dropCount = Math.min(3, Math.max(0, this.getAllyPopCap() - this.getAllyPop()));
      for (let i = 0; i < dropCount; i++) {
        const u = this.spawnUnit('rifleman', 'ally', clampedX + (i - 1) * 48);
        u.hp = Math.round(u.hp * paraHpMult);
        u.maxHp = u.hp;
        u.yOffset = -230 - i * 35;
        u.isParatrooper = true;
      }
      s.stats.spawned += dropCount;
      this.onStateChange(
        'toast',
        dropCount < 3
          ? `🪂 受人口上限限制，本次空降 ${dropCount} 名傘兵至指定區域！`
          : '🪂 傘兵小隊正空降至指定區域！'
      );
    } else if (skillId === 'smoke') {
      s.smokeZones.push({
        x: clampedX,
        radius: skill.radius || 160,
        ttl: 9.0,
        maxTtl: 9.0,
      });
      this.sound.playShoot('flame');
      this.onStateChange('toast', '💨 戰術煙霧幕展開！掩護我軍推進！');
    } else if (skillId === 'airstrike') {
      s.airstrikes.push({
        x: Math.max(-180, clampedX - 520),
        y: 82,
        targetX: clampedX,
        speed: 680,
        dropped: false,
        supportMult: 1 + supportLvl * 0.15,
      });
      this.sound.playWhistle();
      this.onStateChange('toast', '✈️ 盟軍俯衝轟炸機正低空逼近目標！');
    } else if (skillId === 'med_drop') {
      s.supplyDrops.push({
        x: clampedX,
        yOffset: -260,
        healVal: Math.round(75 * (1 + supportLvl * 0.15)),
        radius: skill.radius || 175,
      });
      this.onStateChange('toast', '📦 戰地醫療補給箱空投中！');
    } else if (skillId === 'flare') {
      s.flareTimer = 10.0;
      s.flareX = clampedX;
      this.sound.playWhistle();
      this.onStateChange('toast', '🔥 總攻照明彈升空！全軍移速、射速 +25%、暴擊 +15%！');
    }

    this.sound.playClick();
    return true;
  }

  spawnUnit(typeId, faction, x) {
    const def = window.WWIIStick.UNIT_TYPES[typeId];
    const up = this.saveData.upgrades;

    let hpMult = 1;
    let dmgMult = 1;
    let vetRank = 1;
    let vetSpec = null;
    let vetSpec2 = null;
    let fireCdMult = 1;

    if (faction === 'ally') {
      const isInf =
        typeId === 'engineer' ||
        typeId === 'rifleman' ||
        typeId === 'assault' ||
        typeId === 'medic' ||
        typeId === 'officer';
      const lvl = isInf ? up.infantry : up.heavy;
      const vet = this.getUnitVet(typeId);
      const rankInfo = window.WWIIStick.VETERAN_RANKS[vet.rank - 1] || window.WWIIStick.VETERAN_RANKS[0];
      vetRank = vet.rank;
      vetSpec = vet.rank >= 3 ? vet.spec : null;
      vetSpec2 = vet.rank >= 5 ? vet.spec2 : null;
      fireCdMult = rankInfo.fireCdMult || 1;
      hpMult = (1 + lvl * 0.12) * (rankInfo.statMult || 1) * (window.WWIIStick.CONFIG.ALLY_ELITE_HP_MULT || 1);
      dmgMult = (1 + lvl * 0.12) * (rankInfo.statMult || 1) * (window.WWIIStick.CONFIG.ALLY_ELITE_DMG_MULT || 1);
    } else {
      const diff = window.WWIIStick.DIFFICULTIES[this.saveData.difficulty] || window.WWIIStick.DIFFICULTIES.normal;
      if (this.state.isEndless) {
        // Balanced smooth Endless scaling: challenging in late waves without sudden one-shot spikes!
        const w = this.state.endlessWave || 1;
        const hpScale = w <= 12 ? 1 + (w - 1) * 0.055 : 1.605 * Math.pow(1.045, w - 12);
        const dmgScale = w <= 12 ? 1 + (w - 1) * 0.038 : 1.42 * Math.pow(1.032, w - 12);
        hpMult = 0.82 * hpScale * diff.enemyMult;
        dmgMult = 0.82 * dmgScale * diff.enemyMult;
      } else {
        // Asymmetric Horde Rule: enemies rely on 2x+ numbers, NOT inflated bullet-sponge stats!
        const lvlIdx = Math.max(0, (this.state.level.id || 1) - 1);
        hpMult = (0.72 + Math.min(0.28, lvlIdx * 0.02)) * diff.enemyMult;
        dmgMult = (0.76 + Math.min(0.26, lvlIdx * 0.02)) * diff.enemyMult;
      }
    }

    const unit = {
      id: this.nextUnitId++,
      type: typeId,
      name: def.name,
      faction,
      vetRank,
      vetSpec,
      vetSpec2,
      skinId: faction === 'ally' ? this.getEquippedSkin(typeId) : null,
      weaponDrawn: 1,
      idleHolsterDelay: 1.25,
      spawnFxTimer:
        faction === 'ally' &&
        window.WWIIStick.SkinRenderer &&
        window.WWIIStick.SkinRenderer.isSsrSkin(this.getEquippedSkin(typeId))
          ? 0.72
          : 0,
      katanaSlashAnim: 0,
      katanaDrawnTimer: 0,
      boltAnim: 0,
      immuneSuppress: false,
      selfRegenTimer: 4,
      moraleDmgMult: 1,
      x,
      yOffset: 0,
      zOffset:
        typeId === 'tank'
          ? 20 + Math.random() * 44
          : faction === 'enemy'
          ? [14, 30, 46, 62, 76][(this.nextUnitId - 1) % 5] + (Math.random() * 3 - 1.5)
          : [14, 30, 46, 62, 76][(this.nextUnitId - 1) % 5],
      isSettled: false,
      inTrench: false,
      facing: faction === 'ally' ? 1 : -1,
      hp: Math.round(def.hp * hpMult * (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.hpMult : 1)),
      maxHp: Math.round(def.hp * hpMult * (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.hpMult : 1)),
      speed: def.speed * (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.speedMult : 1),
      range: def.range * (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.rangeMult : 1),
      minRange: def.minRange || 0,
      healAmount:
        faction === 'ally' && def.healAmount
          ? Math.round(def.healAmount * (1 + (up.infantry || 0) * 0.08) * (1 + (vetRank - 1) * 0.06))
          : def.healAmount || 0,
      auraRadius: def.auraRadius || 0,
      ignoresCover: !!def.ignoresCover,
      isSupport: !!def.isSupport,
      burnTimer: 0,
      burnTick: 0,
      burnDmg: 3.5,
      unbrokenUsed: false,
      unbrokenTimer: 0,
      psyopStunTimer: 0,
      battleKills: 0,
      hadBreakdown: false,
      wasHealedByMedic: false,
      reachedNearDeath: false,
      namedVetId: null,
      namedVetName: null,
      namedVetShort: null,
      namedVetPerks: null,
      namedVetPtsd: null,
      tankSmokeCd: faction === 'ally' && typeId === 'tank' ? 8 : 999,
      techDmgTakenMult: 1,
      techMeleeMult: 1,
      combinedArmsLvl: 0,
      bayonetWaveActive: false,
      moraleBuff: false,
      moralePower: 0,
      triageBuff: false,
      adrenalineTimer: 0,
      attackCooldown:
        (def.attackCooldown * fireCdMult) /
        (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.fireRateMult || 1 : 1),
      attackTimer: Math.random() * 0.3,
      damage: def.damage * dmgMult * (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.dmgMult || 1 : 1),
      splashRadius: def.splashRadius || 0,
      antiArmorMult: def.antiArmorMult || 1,
      knockback: def.knockback || 0,
      pelletCount: def.pelletCount || 1,
      skillCdBoost: def.skillCdBoost || 0,
      markTarget: !!def.markTarget,
      evasion: def.evasion || 0,
      critChance: (def.critChance || 0) + (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.critBonus || 0 : 0),
      critMult: def.critMult || 1.75,
      markedTimer: 0,
      markedMult: 1,
      smokeVeilTimer: 0,
      smokeEscapeUsed: false,
      airDirectCd: 12,
      captureMult: def.captureMult || 1,
      repairPerSec: def.repairPerSec || 0,
      armor: def.armor || 0,
      isArmored: !!def.isArmored,
      spread: def.spread || 0.05,
      magSize: def.magSize || 0,
      ammo: def.magSize || 0,
      reloadTime:
        (def.reloadTime || 0) *
        fireCdMult *
        (faction === 'ally' && this.state.rogueMods ? this.state.rogueMods.reloadMult || 1 : 1),
      reloadTimer: 0,
      crouchAmount: 0,
      peekAmount: 1,
      requiresTrench: !!def.requiresTrench,
      mgDeployTime: def.deployTime || 3.0,
      mgPackTime: def.packTime || 1.0,
      mgState: typeId === 'mg' ? 'mobile' : 'deployed',
      mgDeployProgress: typeId === 'mg' ? 0 : 1,
      suppression: def.suppression || 0,
      suppressedTimer: 0,
      laneJitter: (Math.random() - 0.5) * 44,
      projectileType: def.projectileType,
      isMoving: false,
      fireFlash: 0,
      hitFlash: 0,
      shootAnim: 0,
      hitAnim: 0,
      bayonetAnim: 0,
      lastHitType: 'bullet',
      lastAttackerType: null,
      lastAttackerId: null,
      runPhase: Math.random() * Math.PI * 2,
      dustTimer: 0,
      buildCd: typeId === 'engineer' ? 4.5 : 0,
      mineCd: typeId === 'engineer' ? 6.5 : 0,
      aimAngle: 0,
      vxKnock: 0,
      animSeed: Math.random() * 10,
      spawnTime: this.state.time || 0,
      bubbleCd: 2.2 + Math.random() * 2.2,
      stress: 0,
      breakdownState: null, // null | 'berserk' | 'freeze' | 'panic' | 'cold_focus'
      breakdownTimer: 0,
      physDef: null,
      psychDef: null,
      traitDef: null,
    };

    // Random individual sampling from unit's equipped pool: 1 Physical + 1 Psychological!
    if (faction === 'ally') {
      // === Apply 32-Node Tech Tree Unit Stat Bonuses ===
      const cqbLvl = this.getTechLevel('cqb_drills');
      if (cqbLvl > 0 && ['assault', 'scout', 'shotgunner', 'flamethrower', 'commando'].includes(typeId)) {
        unit.speed *= 1 + cqbLvl * 0.06;
        unit.evasion = Math.min(0.65, (unit.evasion || 0) + cqbLvl * 0.04);
      }
      const marksmanLvl = this.getTechLevel('marksman_doc');
      if (marksmanLvl > 0 && ['rifleman', 'sniper', 'at_rifle'].includes(typeId)) {
        unit.range += marksmanLvl * 18;
        unit.critChance = Math.min(0.85, (unit.critChance || 0) + marksmanLvl * 0.05);
      }
      const stormLvl = this.getTechLevel('stormtrooper_doc');
      if (stormLvl > 0 && ['assault', 'shotgunner', 'flamethrower', 'commando', 'rifleman', 'scout'].includes(typeId)) {
        unit.techDmgTakenMult *= Math.max(0.55, 1 - stormLvl * 0.08);
        unit.techMeleeMult *= 1 + stormLvl * 0.2;
      }
      const apLvl = this.getTechLevel('ap_ordnance');
      if (apLvl > 0 && ['bazooka', 'mortar', 'tank', 'at_rifle', 'grenadier'].includes(typeId)) {
        unit.antiArmorMult = (unit.antiArmorMult || 1) * (1 + apLvl * 0.12);
        if (unit.splashRadius > 0) unit.splashRadius = Math.round(unit.splashRadius * (1 + apLvl * 0.1));
      }
      const reactLvl = this.getTechLevel('reactive_armor');
      if (reactLvl > 0 && ['tank', 'mg', 'flamethrower', 'bazooka'].includes(typeId)) {
        unit.maxHp = Math.round(unit.maxHp * (1 + reactLvl * 0.15));
        unit.hp = unit.maxHp;
        unit.techDmgTakenMult *= Math.max(0.55, 1 - reactLvl * 0.08);
      }
      const radarLvl = this.getTechLevel('barrage_radar');
      if (radarLvl > 0 && ['mortar', 'bazooka', 'mg'].includes(typeId)) {
        unit.spread = Math.max(0.01, (unit.spread || 0.05) * Math.max(0.25, 1 - radarLvl * 0.2));
        unit.attackCooldown /= 1 + radarLvl * 0.1;
      }
      const triageLvl = this.getTechLevel('triage_med');
      if (triageLvl > 0 && unit.healAmount > 0) {
        unit.healAmount = Math.round(unit.healAmount * (1 + triageLvl * 0.15));
      }
      const offMoraleLvl = this.getTechLevel('officer_morale');
      if (offMoraleLvl > 0 && unit.auraRadius > 0) {
        unit.auraRadius = Math.round(unit.auraRadius * (1 + offMoraleLvl * 0.18));
      }
      const squadTacLvl = this.getTechLevel('squad_tactics');
      if (squadTacLvl > 0 && typeId !== 'tank') {
        unit.attackCooldown /= 1 + squadTacLvl * 0.05;
      }
      const fireDirLvl = this.getTechLevel('fire_direction');
      if (fireDirLvl > 0) {
        unit.antiArmorMult = (unit.antiArmorMult || 1) * (1 + fireDirLvl * 0.08);
        if (['mg', 'bazooka', 'mortar', 'tank'].includes(typeId) && unit.reloadTime > 0) {
          unit.reloadTime /= 1 + fireDirLvl * 0.08;
        }
      }
    }
    if (faction === 'ally' && typeId !== 'tank') {
      const pool = this.getUnitFlags(typeId);
      const applyFlagStats = (fl) => {
        if (!fl) return;
        if (fl.hpMult) {
          unit.hp = Math.round(unit.hp * fl.hpMult);
          unit.maxHp = unit.hp;
        }
        if (fl.speedMult) unit.speed *= fl.speedMult;
        if (fl.dmgMult) unit.damage *= fl.dmgMult;
        if (fl.fireRateMult) unit.attackCooldown /= fl.fireRateMult;
        if (fl.spreadMult) unit.spread *= fl.spreadMult;
        if (fl.reloadMult && unit.reloadTime > 0) unit.reloadTime *= fl.reloadMult;
        if (fl.captureMult) unit.captureMult *= fl.captureMult;
        if (fl.rangeAdd) unit.range += fl.rangeAdd;
        if (fl.rangeMult) unit.range *= fl.rangeMult;
        if (fl.armorAdd) unit.armor = Math.min(0.65, (unit.armor || 0) + fl.armorAdd);
        if (fl.immuneSuppress) unit.immuneSuppress = true;
        if (fl.immuneKnockback) unit.immuneKnockback = true;
        if (fl.coverBonus) unit.flagCoverBonus = (unit.flagCoverBonus || 0) + fl.coverBonus;
        if (fl.dmgTakenMult) unit.flagDmgTakenMult = (unit.flagDmgTakenMult || 1) * fl.dmgTakenMult;
      };

      if (pool.phys.length > 0) {
        const pid = pool.phys[Math.floor(Math.random() * pool.phys.length)];
        unit.physDef = (window.WWIIStick.PHYS_FLAGS || {})[pid] || null;
      } else {
        // Option A: Unscreened native conscript gets a random basic (R-tier) physical trait!
        const rPhys = Object.values(window.WWIIStick.PHYS_FLAGS || {}).filter((f) => f.rarity === 'R');
        if (rPhys.length > 0) {
          unit.physDef = rPhys[Math.floor(Math.random() * rPhys.length)];
          unit.physIsNative = true;
        }
      }
      applyFlagStats(unit.physDef);

      if (pool.psych.length > 0) {
        const psyId = pool.psych[Math.floor(Math.random() * pool.psych.length)];
        unit.psychDef = (window.WWIIStick.PSYCH_FLAGS || {})[psyId] || null;
      } else {
        // Option A: Unscreened native conscript gets a random basic (R-tier) psychological trait!
        const rPsych = Object.values(window.WWIIStick.PSYCH_FLAGS || {}).filter((f) => f.rarity === 'R');
        if (rPsych.length > 0) {
          unit.psychDef = rPsych[Math.floor(Math.random() * rPsych.length)];
          unit.psychIsNative = true;
        }
      }
      unit.traitDef = unit.psychDef;
      applyFlagStats(unit.psychDef);

      // Brief comic tag showing this individual soldier's randomized (1 Phys + 1 Psych) combo!
      if ((unit.physDef || unit.psychDef) && this.state.groundY) {
        const parts = [];
        if (unit.physDef) parts.push(`${unit.physDef.icon}${unit.physDef.name}`);
        if (unit.psychDef) parts.push(`${unit.psychDef.icon}${unit.psychDef.name}`);
        this.state.floatingTexts.push({
          x: unit.x,
          y: this.state.groundY + (unit.zOffset || 24) - 66,
          text: parts.join(' + '),
          color: (unit.psychDef && unit.psychDef.color) || (unit.physDef && unit.physDef.color) || '#facc15',
          isBubble: true,
          life: 1.8,
          maxLife: 1.8,
        });
      }
    }

    // Apply Lv.3+ Specialization stat overrides
    if (vetSpec) {
      switch (vetSpec) {
        case 'assault_eng':
          unit.captureMult = 3.0;
          unit.speed *= 1.15;
          break;
        case 'fortress_eng':
          unit.repairPerSec *= 1.6;
          break;
        case 'marksman':
          unit.range += 45;
          unit.spread *= 0.65;
          unit.reloadTime *= 0.75;
          break;
        case 'bayonet_charge':
          unit.speed *= 1.15;
          break;
        case 'drum_mag':
          unit.magSize = 30;
          unit.ammo = 30;
          unit.reloadTime *= 0.8;
          break;
        case 'vanguard':
          unit.armor = 0.25;
          unit.attackCooldown *= 0.82;
          break;
        case 'ap_rounds':
          unit.antiArmorMult = 1.5;
          break;
        case 'suppression_lock':
          unit.suppression *= 2.0;
          unit.magSize = 48;
          unit.ammo = 48;
          break;
        case 'rapid_deploy':
          unit.speed *= 1.25;
          unit.reloadTime *= 0.7;
          break;
        case 'shaped_charge':
          unit.antiArmorMult = 2.25;
          break;
        case 'fast_loader':
          unit.reloadTime = 1.55 * fireCdMult;
          unit.splashRadius *= 1.25;
          break;
        case 'composite_armor':
          unit.armor = 0.62;
          unit.hp = Math.round(unit.hp * 1.18);
          unit.maxHp = unit.hp;
          break;
        case 'he_cannon':
          unit.attackCooldown *= 0.82;
          unit.splashRadius *= 1.3;
          unit.knockback *= 1.3;
          break;
        case 'heavy_suit':
          unit.hp = Math.round(unit.hp * 1.22);
          unit.maxHp = unit.hp;
          break;
        case 'precision':
          unit.spread *= 0.5;
          unit.range += 80;
          break;
        case 'heavy_shell':
          unit.splashRadius *= 1.35;
          unit.attackCooldown *= 0.85;
          break;
        case 'iron_command':
          unit.auraRadius = 260;
          break;
        case 'buckshot_wall':
          unit.pelletCount = 7;
          unit.knockback = Math.round((unit.knockback || 42) * 1.4);
          break;
        case 'trench_sweeper':
          unit.speed *= 1.15;
          unit.ignoresCover = true;
          break;
        case 'rapid_relay':
          unit.skillCdBoost = 0.38;
          break;
        case 'artillery_spotter':
          unit.markTarget = true;
          unit.markBonusMult = 1.28;
          unit.markBonusDur = 7;
          break;
        case 'silent_assassin':
          unit.critChance = 0.55;
          unit.critMult = 2.1;
          break;
        case 'shadow_evasion':
          unit.evasion = 0.44;
          unit.speed *= 1.14;
          break;
      }
    }

    // Apply Lv.5 Ace Tier-2 Specialization stat overrides
    if (vetSpec2) {
      switch (vetSpec2) {
        case 't2_garand_ace':
          unit.attackCooldown *= 0.82;
          break;
        case 't2_iron_will':
          unit.hp = Math.round(unit.hp * 1.3);
          unit.maxHp = unit.hp;
          unit.immuneSuppress = true;
          break;
        case 't2_stormtrooper':
          unit.speed *= 1.22;
          unit.ignoresCover = true;
          break;
        case 't2_bullet_hose':
          unit.attackCooldown *= 0.8;
          unit.suppression = Math.max(unit.suppression || 0, 0.45);
          break;
        case 't2_ghost_step':
          unit.attackCooldown *= 0.82;
          break;
        case 't2_fortified_nest':
          unit.armor = 0.4;
          unit.range += 65;
          break;
        case 't2_thermobaric':
          unit.splashRadius *= 1.35;
          break;
        case 't2_ace_crew':
          unit.attackCooldown *= 0.82;
          unit.speed *= 1.2;
          break;
        case 't2_heavy_hull':
          unit.hp = Math.round(unit.hp * 1.28);
          unit.maxHp = unit.hp;
          break;
        case 't2_hellfire':
          unit.range += 45;
          unit.damage *= 1.28;
          break;
        case 't2_juggernaut':
          unit.armor = 0.42;
          unit.immuneSuppress = true;
          break;
        case 't2_miracle_med':
          unit.healAmount = Math.round(unit.healAmount * 1.22);
          unit.attackCooldown *= 0.88;
          break;
        case 't2_combat_doc':
          unit.hp = Math.round(unit.hp * 1.35);
          unit.maxHp = unit.hp;
          unit.armor = 0.25;
          break;
        case 't2_inspiring_fire':
          unit.damage *= 2.0;
          unit.attackCooldown *= 0.65;
          unit.immuneSuppress = true;
          break;
        case 't2_dragons_breath':
          unit.damage *= 1.18;
          break;
        case 't2_riot_shield':
          unit.armor = 0.3;
          unit.hp = Math.round(unit.hp * 1.28);
          unit.maxHp = unit.hp;
          break;
      }
    }

    // Apply Armory Logistics & Reload upgrades for allied units
    if (faction === 'ally') {
      const logLvl = up.logistics || 0;
      const relLvl = up.reload || 0;
      if (logLvl > 0) {
        unit.captureMult *= 1 + logLvl * 0.12;
        unit.repairPerSec *= 1 + logLvl * 0.18;
      }
      if (relLvl > 0) {
        if (unit.magSize > 0) {
          unit.magSize = Math.max(unit.magSize + 1, Math.round(unit.magSize * (1 + relLvl * 0.1)));
          unit.ammo = unit.magSize;
        }
        if (unit.reloadTime > 0) {
          unit.reloadTime *= Math.max(0.45, 1 - relLvl * 0.1);
        }
      }
    }

    this.state.units.push(unit);
    if (unit.spawnFxTimer > 0 && this.sound && typeof this.sound.playSsrSkinSound === 'function') {
      this.sound.playSsrSkinSound(unit.skinId, 'spawn');
    }
    if (typeId === 'officer' && faction === 'ally') {
      this.sound.playWhistle();
      // Active Heating: Officer charge whistle warms nearby calm recruits straight into the 30-80 sweet spot!
      for (const ally of this.state.units) {
        if (ally.faction === 'ally' && ally.type !== 'tank' && ally.id !== unit.id && Math.abs(ally.x - unit.x) <= 240) {
          if ((ally.stress || 0) < 52) {
            ally.stress = Math.min(55, (ally.stress || 0) + 22);
          }
        }
      }
    }
    if (typeId === 'tank' && faction === 'ally' && !this.state.telegramSent.firstTank) {
      this.state.telegramSent.firstTank = true;
      const lines = window.WWIIStick.COMMANDER_TELEGRAMS;
      if (lines && lines.firstTank) this.sendTelegram(lines.firstTank, false, '裝甲指揮官');
    }
    return unit;
  }

  spawnBoss(bossKey) {
    const bossDef = window.WWIIStick.BOSS_TYPES && window.WWIIStick.BOSS_TYPES[bossKey];
    if (!bossDef) return null;
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    const diff = window.WWIIStick.DIFFICULTIES[this.saveData.difficulty] || window.WWIIStick.DIFFICULTIES.normal;
    const ew = s.endlessWave || 1;
    const bossHpScale = s.isEndless
      ? ew <= 12
        ? 1 + Math.max(0, ew - 5) * 0.065
        : 1.455 * Math.pow(1.048, ew - 12)
      : 1;
    const bossDmgScale = s.isEndless
      ? ew <= 12
        ? 1 + Math.max(0, ew - 5) * 0.045
        : 1.315 * Math.pow(1.03, ew - 12)
      : 1;
    const hpVal = Math.round(bossDef.hp * diff.enemyMult * bossHpScale);
    const dmgVal = bossDef.damage * diff.enemyMult * bossDmgScale;

    const boss = {
      id: this.nextUnitId++,
      type: bossDef.baseType,
      bossType: bossKey,
      isBoss: true,
      name: bossDef.name,
      faction: 'enemy',
      vetRank: 5,
      vetSpec: null,
      x: cfg.ENEMY_BUNKER_X - 78,
      yOffset: 0,
      zOffset: bossDef.baseType === 'tank' ? 36 : 38,
      inTrench: false,
      facing: -1,
      hp: hpVal,
      maxHp: hpVal,
      speed: bossDef.speed,
      range: bossDef.range,
      minRange: 0,
      healAmount: 0,
      auraRadius: 0,
      ignoresCover: !!bossDef.ignoresCover,
      isSupport: false,
      burnTimer: 0,
      burnTick: 0,
      burnDmg: 3.5,
      unbrokenUsed: false,
      unbrokenTimer: 0,
      psyopStunTimer: 0,
      battleKills: 0,
      hadBreakdown: false,
      wasHealedByMedic: false,
      reachedNearDeath: false,
      namedVetId: null,
      namedVetName: null,
      namedVetShort: null,
      namedVetPerks: null,
      namedVetPtsd: null,
      tankSmokeCd: 999,
      techDmgTakenMult: 1,
      techMeleeMult: 1,
      combinedArmsLvl: 0,
      bayonetWaveActive: false,
      moraleBuff: false,
      moralePower: 0,
      triageBuff: false,
      adrenalineTimer: 0,
      attackCooldown: bossDef.attackCooldown,
      attackTimer: 0.6,
      damage: dmgVal,
      splashRadius: bossDef.splashRadius || 0,
      antiArmorMult: 1.25,
      knockback: bossDef.knockback || 0,
      captureMult: 2.5,
      repairPerSec: 0,
      armor: bossDef.armor || 0.5,
      isArmored: !!bossDef.isArmored,
      spread: bossDef.spread || 0.03,
      magSize: bossDef.magSize || 0,
      ammo: bossDef.magSize || 0,
      reloadTime: bossDef.reloadTime || 0,
      reloadTimer: 0,
      crouchAmount: 0,
      peekAmount: 1,
      requiresTrench: false,
      suppression: 0,
      suppressedTimer: 0,
      laneJitter: 0,
      projectileType: bossDef.projectileType,
      bountyGold: bossDef.bountyGold || 130,
      isMoving: false,
      fireFlash: 0,
      hitFlash: 0,
      shootAnim: 0,
      hitAnim: 0,
      bayonetAnim: 0,
      lastHitType: 'bullet',
      lastAttackerType: null,
      lastAttackerId: null,
      runPhase: 0,
      dustTimer: 0,
      aimAngle: 0,
      vxKnock: 0,
      animSeed: Math.random() * 10,
    };

    s.units.push(boss);
    s.activeBossId = boss.id;
    s.shake = Math.max(s.shake, 11);
    this.sound.playWhistle();
    this.sound.playExplosion(true);
    this.onStateChange('toast', `☠️ 警報：敵軍王牌頭目「${boss.name}」強勢登場！`);
    const lines = window.WWIIStick.COMMANDER_TELEGRAMS;
    if (lines && lines.bossAlert) {
      this.sendTelegram(lines.bossAlert, true, '最高緊急電報');
    }
    return boss;
  }

  update(dt) {
    const s = this.state;
    if (s.isStealth && this.stealth) {
      this.stealth.update(dt);
      return;
    }
    const cfg = window.WWIIStick.CONFIG;
    s.time += dt;
    s.shake = Math.max(0, s.shake - dt * 28);
    s.skyFlash = Math.max(0, (s.skyFlash || 0) - dt * 2.6);

    // Cooldowns
    for (const key of Object.keys(s.unitCooldowns)) {
      s.unitCooldowns[key] = Math.max(0, s.unitCooldowns[key] - dt);
    }
    // Radio Operator skill cooldown acceleration (+25% / +38% per operator, capped at +60%)
    let radioBoost = 0;
    for (const u of s.units) {
      if (u.faction === 'ally' && u.type === 'radio_op' && u.hp > 0) {
        radioBoost += u.skillCdBoost || 0.25;
      }
    }
    const depotCdBoost = this.getTechLevel('field_depot') * 0.05;
    const skillDt = dt * (1 + Math.min(0.6, radioBoost) + depotCdBoost);
    for (const key of Object.keys(s.skillCooldowns)) {
      s.skillCooldowns[key] = Math.max(0, s.skillCooldowns[key] - skillDt);
    }

    this.updateCamera(dt);
    this.updateTerrainEvents(dt);
    this.updateFlags(dt);
    this.updateEconomy(dt);
    this.updateEnemyAI(dt);
    this.updateArtillery(dt);
    this.updateSupportEffects(dt);
    this.updateMines(dt);
    this.updateBunkerTurret(s.allyBunker, 'ally', dt);
    if (!s.isEndless && !s.enemyBunker.disabled) this.updateBunkerTurret(s.enemyBunker, 'enemy', dt);
    this.updateTechCapstones(dt);
    this.updateUnits(dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);

    // Late-wave Endless performance safety caps (prevents canvas/GC freeze in Wave 30+ chaos!)
    if (s.particles && s.particles.length > 280) s.particles.splice(0, s.particles.length - 280);
    if (s.floatingTexts && s.floatingTexts.length > 55) s.floatingTexts.splice(0, s.floatingTexts.length - 55);
    if (s.corpses && s.corpses.length > 45) s.corpses.splice(0, s.corpses.length - 45);
    if (s.projectiles && s.projectiles.length > 180) s.projectiles.splice(0, s.projectiles.length - 180);
    if (s.smokeZones && s.smokeZones.length > 10) s.smokeZones.splice(0, s.smokeZones.length - 10);

    // Update expanding Panic Contagion crimson shock-rings
    if (this.state.panicWaves && this.state.panicWaves.length > 0) {
      for (let wi = this.state.panicWaves.length - 1; wi >= 0; wi--) {
        const w = this.state.panicWaves[wi];
        w.life -= dt;
        const p = 1 - Math.max(0, w.life / w.maxLife);
        w.r = 10 + (w.maxR - 10) * p;
        if (w.life <= 0) this.state.panicWaves.splice(wi, 1);
      }
    }

    // Update Sensory Distortion (Tunnel Vision + Dynamic Heartbeat) intensity!
    let sensoryStress = 0;
    let sensoryManual = false;
    const ctrlUnit = this.state.controlledUnitId
      ? this.state.units.find((u) => u.id === this.state.controlledUnitId && u.hp > 0)
      : null;
    if (ctrlUnit && ctrlUnit.type !== 'tank') {
      sensoryManual = true;
      sensoryStress = ctrlUnit.breakdownState ? 100 : ctrlUnit.stress || 0;
    } else {
      let sum = 0;
      let cnt = 0;
      for (const u of this.state.units) {
        if (u.faction === 'ally' && u.type !== 'tank' && u.hp > 0) {
          sum += u.breakdownState ? 100 : u.stress || 0;
          cnt++;
        }
      }
      sensoryStress = cnt > 0 ? sum / cnt : 0;
    }
    this.state.sensoryStress = sensoryStress;
    this.state.sensoryManual = sensoryManual;
    this.state.sensoryFxEnabled = this.sound ? this.sound.sensoryFxEnabled !== false : true;
    if (this.sound && typeof this.sound.updateStressAudio === 'function') {
      this.sound.updateStressAudio(sensoryStress, sensoryManual, dt);
    }
    this.updateTutorialProgress(dt);
    this.updateVictoryObjectives(dt);
    this.checkWinLoss();
  }

  spawnHvtTarget(idx) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    const diff = window.WWIIStick.DIFFICULTIES[this.saveData.difficulty] || window.WWIIStick.DIFFICULTIES.normal;
    const lvlId = (s.level && s.level.id) || 1;
    const allowed = (s.level && s.level.allowedUnits) || ['rifleman'];
    const useTank = idx === 2 && allowed.includes('tank');
    const hvtType = useTank ? 'tank' : allowed.includes('officer') ? 'officer' : 'assault';
    const u = this.spawnUnit(hvtType, 'enemy', cfg.ENEMY_BUNKER_X - 85);
    u.isHvt = true;
    u.hvtIndex = idx;
    // Mini-Boss HVT durability (3x+ tankier, armored & knockback-immune!)
    const hvtHp = useTank
      ? Math.round((1850 + lvlId * 180) * diff.enemyMult)
      : Math.round((1250 + lvlId * 140) * diff.enemyMult);
    u.hp = hvtHp;
    u.maxHp = hvtHp;
    u.damage *= 1.25;
    u.armor = Math.max(u.armor || 0, useTank ? 0.35 : 0.3);
    u.immuneKnockback = true;
    // Full 5-unit bodyguard escort (including enemy medic/assault!)
    for (let k = 0; k < 5; k++) {
      const escType =
        k === 0 && allowed.includes('medic')
          ? 'medic'
          : k <= 2 && allowed.includes('assault')
          ? 'assault'
          : 'rifleman';
      this.spawnUnit(escType, 'enemy', cfg.ENEMY_BUNKER_X - 105 - k * 22);
    }
    s.objectiveHvtSpawned++;
    this.sound.playWhistle();
    this.sendTelegram(
      `🎯 王牌小頭目 #${idx}（${useTank ? '敵軍王牌重戰車' : '敵軍前線砲兵旅長'}・${hvtHp} HP）率領 5 人護衛隊進場！全軍集中火力斬首！`,
      true,
      '戰場情報官'
    );
  }

  updateVictoryObjectives(dt) {
    const s = this.state;
    if (s.isEndless || s.isTutorial || s.result) return;
    const cfg = window.WWIIStick.CONFIG;
    const vCfg = s.victoryCfg || {};
    const mode = s.victoryMode || 'destroy_bunker';

    if (mode === 'capture_hold') {
      const needFlags = Math.max(2, Math.ceil(s.flags.length * 0.67));
      const allyFlags = s.flags.filter((f) => f.owner === 'ally').length;
      if (allyFlags >= needFlags) {
        s.objectiveHoldSec = (s.objectiveHoldSec || 0) + dt;
        const targetSec = vCfg.holdTarget || 28;
        if (!s.objectiveCounterWaveFired && s.objectiveHoldSec >= targetSec * 0.5) {
          s.objectiveCounterWaveFired = true;
          // Mandatory enemy counter-attack wave at 50% hold so player must defend!
          const allowed = (s.level && s.level.allowedUnits) || ['rifleman'];
          for (let k = 0; k < 4; k++) {
            const pick = allowed[k % allowed.length];
            this.spawnUnit(pick === 'tank' ? 'assault' : pick, 'enemy', cfg.ENEMY_BUNKER_X - 80 - k * 25);
          }
          this.sound.playWhistle();
          this.sendTelegram('⚠️ 據點固守進度過半！敵軍發動全力反撲，守住陣地！', true, '前線警戒');
        }
      }
    } else if (mode === 'survive_timer') {
      const total = vCfg.targetSec || 75;
      s.objectiveSurviveLeft = Math.max(0, (s.objectiveSurviveLeft || 0) - dt);
      const ratio = s.objectiveSurviveLeft / total;
      const allowed = (s.level && s.level.allowedUnits) || ['rifleman'];

      if (!s.objectiveSurge60Fired && ratio <= 0.6) {
        s.objectiveSurge60Fired = true;
        for (let k = 0; k < 4; k++) {
          this.spawnUnit(allowed[k % allowed.length], 'enemy', cfg.ENEMY_BUNKER_X - 80 - k * 24);
        }
        this.sound.playWhistle();
        this.sendTelegram('⚠️ 敵軍第一波總攻猛撲而來！穩住防線撐住倒數！', true, '碉堡防禦官');
      }
      if (!s.objectiveSurge25Fired && ratio <= 0.25) {
        s.objectiveSurge25Fired = true;
        for (let k = 0; k < 5; k++) {
          this.spawnUnit(allowed[k % allowed.length], 'enemy', cfg.ENEMY_BUNKER_X - 80 - k * 22);
        }
        this.sound.playWhistle();
        this.sendTelegram('🔥 援軍即將抵達！敵軍孤注一擲發動最後猛攻，死守到底！', true, '前線總部');
      }
      // Custom Boss trigger for 12-5 Battle of Britain & 15-5 Dunkirk Finale!
      if (vCfg.allowBoss && s.level && s.level.boss && !s.bossSpawned && ratio <= 0.45) {
        s.bossSpawned = true;
        this.spawnBoss(s.level.boss);
      }
    } else if (mode === 'assassinate') {
      const targetCnt = vCfg.hvtTarget || 2;
      if (s.objectiveHvtSpawned < targetCnt && s.time >= (s.objectiveHvtNextAt || 12)) {
        this.spawnHvtTarget(s.objectiveHvtSpawned + 1);
        s.objectiveHvtNextAt = s.time + 22;
      }
    } else if (mode === 'breakthrough') {
      const lineX = s.breakthroughLineX || cfg.ENEMY_BUNKER_X - 120;
      for (let i = s.units.length - 1; i >= 0; i--) {
        const u = s.units[i];
        if (u.faction !== 'ally' || u.yOffset < -8) continue;
        if (u.x >= lineX) {
          if (u.isParatrooper) {
            if (!u._paraWarned) {
              u._paraWarned = true;
              this.onStateChange('toast', '🪂 空降傘兵不可直接偷家計分，請掩護地面部隊突破敵線！');
            }
            continue;
          }
          s.objectiveBreakthrough = (s.objectiveBreakthrough || 0) + 1;
          if (s.controlledUnitId === u.id) s.controlledUnitId = null;
          s.floatingTexts.push({
            x: lineX - 15,
            y: s.groundY + (u.zOffset || 20) - 52,
            text: `🏃 突圍成功 (${s.objectiveBreakthrough}/${vCfg.breakthroughTarget || 3})！`,
            color: '#4ade80',
            big: true,
            life: 1.5,
            maxLife: 1.5,
          });
          s.units.splice(i, 1);
          this.sound.playWhistle();
        }
      }
    }
  }

  updateCamera(dt) {
    const s = this.state;
    const maxCam = Math.max(0, window.WWIIStick.CONFIG.WORLD_WIDTH - this.canvas.width);
    const controlled = s.units.find((u) => u.id === s.controlledUnitId);

    if (controlled) {
      // Smoothly follow controlled unit
      const targetCam = Math.max(0, Math.min(maxCam, controlled.x - this.canvas.width * 0.4));
      s.cameraX += (targetCam - s.cameraX) * Math.min(1, dt * 6);
    } else {
      const panSpeed = 620;
      if (this.keys['ArrowLeft'] || this.keys['KeyA']) s.cameraX -= panSpeed * dt;
      if (this.keys['ArrowRight'] || this.keys['KeyD']) s.cameraX += panSpeed * dt;
      // Smooth mouse edge scrolling when pointer is near left/right viewport edges
      if (this.mouseClientX > 0 && !this.isDragging) {
        const rect = this.canvas.getBoundingClientRect();
        const relX = this.mouseClientX - rect.left;
        const relY = this.mouseClientY - rect.top;
        if (relY >= 0 && relY <= rect.height) {
          if (relX >= 0 && relX < 34) s.cameraX -= panSpeed * 0.72 * dt;
          else if (relX > rect.width - 34 && relX <= rect.width) s.cameraX += panSpeed * 0.72 * dt;
        }
      }
      s.cameraX = Math.max(0, Math.min(maxCam, s.cameraX));
    }
    const tz = s.targetZoom || 1;
    s.cameraZoom = (s.cameraZoom || 1) + (tz - (s.cameraZoom || 1)) * Math.min(1, dt * 10);
  }

  screenToWorld(sx, sy) {
    const s = this.state;
    const z = s.cameraZoom || 1;
    const pivotX = this.canvas.width * 0.5;
    const pivotY = (s.groundY || Math.floor(this.canvas.height * window.WWIIStick.CONFIG.GROUND_Y_RATIO)) + 12;
    const worldScreenX = pivotX + (sx - pivotX) / z;
    const worldScreenY = pivotY + (sy - pivotY) / z;
    return { x: worldScreenX + s.cameraX, y: worldScreenY };
  }

  adjustCameraZoom(deltaY, clientX = null) {
    const s = this.state;
    if (!s || !s.running) return;
    const oldTarget = s.targetZoom || 1;
    const factor = deltaY < 0 ? 1.15 : 1 / 1.15;
    const nextZoom = Math.max(1.0, Math.min(2.4, oldTarget * factor));
    s.targetZoom = Math.abs(nextZoom - 1.0) < 0.03 ? 1.0 : nextZoom;
    // Gently pull camera toward cursor when zooming in so player inspects exact spot!
    if (deltaY < 0 && clientX !== null) {
      const rect = this.canvas.getBoundingClientRect();
      const relX = clientX - rect.left - rect.width * 0.5;
      const maxCam = Math.max(0, window.WWIIStick.CONFIG.WORLD_WIDTH - this.canvas.width);
      s.cameraX = Math.max(0, Math.min(maxCam, s.cameraX + relX * 0.18));
    }
  }

  updateFlags(dt) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;

    for (const flag of s.flags) {
      let allyPower = 0;
      let enemyPower = 0;
      for (const u of s.units) {
        if (u.yOffset < -10) continue; // parachuting
        if (Math.abs(u.x - flag.x) <= cfg.FLAG_CAPTURE_RADIUS) {
          if (u.faction === 'ally') allyPower += u.captureMult;
          else enemyPower += u.captureMult;
        }
      }

      const net = allyPower - enemyPower;
      if (Math.abs(net) > 0.05) {
        flag.progress = Math.max(-100, Math.min(100, flag.progress + net * cfg.FLAG_CAPTURE_SPEED * dt));
      }

      const prevOwner = flag.owner;
      if (flag.progress >= 100) flag.owner = 'ally';
      else if (flag.progress <= -100) flag.owner = 'enemy';
      else if ((prevOwner === 'ally' && flag.progress <= 0) || (prevOwner === 'enemy' && flag.progress >= 0)) {
        flag.owner = 'neutral';
      }

      if (prevOwner !== flag.owner && flag.owner !== 'neutral') {
        this.sound.playFlagCapture(flag.owner === 'ally');
        this.onStateChange('toast', flag.owner === 'ally' ? '🚩 我軍佔領前線據點！' : '⚠️ 敵軍奪取了前線據點！');
        if (flag.owner === 'ally') {
          const hasAllyEng = s.units.some(
            (u) => u.faction === 'ally' && u.type === 'engineer' && Math.abs(u.x - flag.x) <= cfg.FLAG_CAPTURE_RADIUS
          );
          if (hasAllyEng) this.addBattleXp('engineer', 25);
        }
      }
    }
  }

  updateTerrainEvents(dt) {
    const s = this.state;
    const lvl = s.level;

    // Endless Survival wave progression
    if (s.isEndless) {
      s.waveTimer -= dt;
      if (s.waveTimer <= 0) {
        s.endlessWave++;
        s.waveTimer = 32;
        this.addEndlessPassStat('wavesCleared', 1);
        this.persistSave();
        lvl.name = `無盡生存防線 • 第 ${s.endlessWave} 波`;
        lvl.enemyIncomeMult = 1.0 + (s.endlessWave - 1) * 0.14 + (s.endlessWave > 12 ? (s.endlessWave - 12) * 0.06 : 0);
        lvl.aiInterval = Math.max(0.85, 2.7 - (s.endlessWave - 1) * 0.08);
        if (s.endlessWave === 2) lvl.allowedUnits.push('sniper', 'mg', 'medic');
        else if (s.endlessWave === 3) lvl.allowedUnits.push('flamethrower', 'bazooka');
        else if (s.endlessWave === 4) lvl.allowedUnits.push('mortar', 'officer', 'tank');
        else if (s.endlessWave === 8) lvl.allowedUnits.push('commando', 'shotgunner');

        if (s.endlessWave % 3 === 1) {
          this.saveData.upgradePoints += 1;
          this.persistSave();
          this.onStateChange('toast', `🌊 第 ${s.endlessWave} 波來襲！堅守獎勵 +1 軍備點數！`);
        } else {
          this.onStateChange('toast', `🌊 第 ${s.endlessWave} 波敵軍攻勢增強！`);
        }

        // Endless Mode Boss every 5 waves (2 Bosses at Wave 20+, 3 Bosses at Wave 40+)
        if (s.endlessWave % 5 === 0) {
          const bossCycle = ['tiger_boss', 'flamer_boss', 'maus_boss'];
          const bossCount = s.endlessWave >= 40 ? 3 : s.endlessWave >= 20 ? 2 : 1;
          for (let b = 0; b < bossCount; b++) {
            const pickBoss = bossCycle[(Math.floor(s.endlessWave / 5) - 1 + b) % bossCycle.length];
            this.spawnBoss(pickBoss);
          }
        }

        // Apply per-wave Roguelike passive bonuses (heal / calm / bunker repair / partisans)
        const rm = s.rogueMods || {};
        if (rm.bunkerWaveHeal > 0) {
          s.allyBunker.hp = Math.min(s.allyBunker.maxHp, s.allyBunker.hp + Math.round(s.allyBunker.maxHp * rm.bunkerWaveHeal));
        }
        if (rm.waveHealPct > 0 || rm.waveCalm > 0) {
          for (const u of s.units) {
            if (u.faction !== 'ally') continue;
            if (rm.waveHealPct > 0) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * rm.waveHealPct));
            if (rm.waveCalm > 0 && !rm.adrenalineLock) u.stress = Math.max(0, (u.stress || 0) - rm.waveCalm);
          }
        }
        if (s.endlessMutator && s.endlessMutator.id === 'partisans') {
          const slots = Math.max(0, this.getAllyPopCap() - this.getAllyPop());
          const addCnt = Math.min(2, slots);
          for (let i = 0; i < addCnt; i++) {
            this.spawnUnit('rifleman', 'ally', window.WWIIStick.CONFIG.ALLY_BUNKER_X + 95 + i * 28);
          }
          if (addCnt > 0) this.onStateChange('toast', `🤝 當地游擊隊派出 ${addCnt} 名志願兵支援前線！`);
        }

        // Every 3 Waves: Rotate Dynamic Battlefield Mutator + Open 3-Choice Tactical Airdrop!
        if (s.endlessWave % 3 === 0) {
          const muts = window.WWIIStick.ENDLESS_MUTATORS || [];
          const pickMut = muts[Math.floor(Math.random() * muts.length)];
          if (pickMut) this.applyEndlessMutator(pickMut.id);
          this.openRogueOffer();
        }
      }
    }

    // Campaign Boss trigger when enemy bunker drops below threshold
    if (!s.isEndless && lvl.boss && !s.bossSpawned) {
      if (s.enemyBunker.hp / s.enemyBunker.maxHp <= lvl.boss.triggerHpRatio) {
        s.bossSpawned = true;
        this.spawnBoss(lvl.boss.type);
      }
    }

    // Level 3 (Ardennes): Periodic Blizzard reducing ranged accuracy & range
    if (lvl.hasBlizzard) {
      s.blizzardTimer -= dt;
      if (s.blizzardTimer <= 0) {
        s.blizzardActive = !s.blizzardActive;
        s.blizzardTimer = s.blizzardActive ? 6.5 : 11.0;
        this.onStateChange(
          'toast',
          s.blizzardActive ? '❄️ 暴風雪來襲！遠程射程 -20%、命中率下降！' : '🌨️ 暴風雪暫歇，戰場視野恢復！'
        );
      }
    }

    // Level 6 (El Alamein): Periodic Sahara Sandstorm reducing speed & ranged reach
    if (lvl.hasSandstorm) {
      s.sandstormTimer -= dt;
      if (s.sandstormTimer <= 0) {
        s.sandstormActive = !s.sandstormActive;
        s.sandstormTimer = s.sandstormActive ? 7.0 : 11.0;
        this.onStateChange(
          'toast',
          s.sandstormActive ? '🏜️ 阿拉曼沙塵暴來襲！全軍移速 -15%、遠程射程 -25%！' : '☀️ 沙塵暴消散，沙漠視野恢復！'
        );
      }
    }

    // Live tactical Commander Radio Telegrams based on battlefield situation
    const tg = window.WWIIStick.COMMANDER_TELEGRAMS;
    if (tg && s.time > 10) {
      const allyFlags = s.flags.filter((f) => f.owner === 'ally').length;
      if (!s.telegramSent.allyAdvantage && allyFlags >= 2) {
        s.telegramSent.allyAdvantage = true;
        this.sendTelegram(tg.allyAdvantage, false, '前線指揮部');
      } else if (!s.telegramSent.noFlags && s.time > 28 && allyFlags === 0 && s.flags.some((f) => f.owner === 'enemy')) {
        s.telegramSent.noFlags = true;
        this.sendTelegram(tg.noFlags, true, '緊急戰報');
      } else if (!s.telegramSent.allyBunkerLow && s.allyBunker.hp / s.allyBunker.maxHp < 0.45) {
        s.telegramSent.allyBunkerLow = true;
        this.sendTelegram(tg.allyBunkerLow, true, '碉堡防禦官');
      } else if (!s.isEndless && !s.telegramSent.enemyBunkerLow && s.enemyBunker.hp / s.enemyBunker.maxHp < 0.35) {
        s.telegramSent.enemyBunkerLow = true;
        this.sendTelegram(tg.enemyBunkerLow, false, '盟軍總司令');
      } else if (!s.telegramSent.weatherAlert && (s.blizzardActive || s.sandstormActive)) {
        s.telegramSent.weatherAlert = true;
        this.sendTelegram(tg.weatherAlert, false, '戰地氣象組');
      }
    }

    // Level 5 (Berlin): Random indiscriminate stray artillery strikes
    if (lvl.randomShells) {
      s.strayShellTimer -= dt;
      if (s.strayShellTimer <= 0) {
        s.strayShellTimer = 10 + Math.random() * 5;
        const center = 500 + Math.random() * (window.WWIIStick.CONFIG.WORLD_WIDTH - 1000);
        for (let i = 0; i < 2; i++) {
          s.artilleryMarkers.push({
            x: center + (Math.random() - 0.5) * 220,
            ttl: 1.5 + i * 0.25,
            fired: false,
            faction: 'neutral',
          });
        }
        this.onStateChange('toast', '🔥 警報：戰場流彈砲擊即將落下，注意紅圈！');
      }
    }

    // Level Modifier: Local Militia Volunteers (e.g. Warsaw Uprising)
    if (lvl.localMilitia && !s.isEndless) {
      s.militiaTimer -= dt;
      if (s.militiaTimer <= 0) {
        s.militiaTimer = lvl.localMilitia.interval || 18;
        const types = lvl.localMilitia.units || ['conscript'];
        const cfg = window.WWIIStick.CONFIG;
        const ownedFlags = s.flags.filter((f) => f.owner === 'ally');
        const spawnBaseX =
          ownedFlags.length > 0 ? Math.max(cfg.ALLY_BUNKER_X + 90, ownedFlags[0].x - 60) : cfg.ALLY_BUNKER_X + 80;
        for (let i = 0; i < 2; i++) {
          const pickType = types[i % types.length];
          const mu = this.spawnUnit(pickType, 'ally', spawnBaseX + i * 28);
          if (mu && s.groundY) {
            s.floatingTexts.push({
              x: mu.x,
              y: s.groundY + mu.zOffset - 66,
              text: '✊ 守護家園！',
              color: '#fde047',
              isBubble: true,
              life: 1.7,
              maxLife: 1.7,
            });
          }
        }
        this.sound.playWhistle();
        this.onStateChange('toast', '✊ 當地志願軍加入戰線，免費增援 2 名戰士！');
      }
    }

    // Level Modifier: Enemy Air Superiority (periodic dive-bomber raid with 1.4s ground warning)
    if (lvl.enemyAirSuperiority && !s.isEndless) {
      s.enemyAirTimer -= dt;
      if (s.enemyAirTimer <= 0) {
        s.enemyAirTimer = lvl.enemyAirSuperiority.interval || 16;
        const allies = s.units.filter((u) => u.faction === 'ally' && u.hp > 0);
        let targetX = 1150;
        if (allies.length > 0) {
          allies.sort((a, b) => b.x - a.x);
          targetX = Math.max(360, Math.min(window.WWIIStick.CONFIG.ENEMY_BUNKER_X - 240, allies[0].x));
        }
        s.enemyAirstrikes.push({
          x: Math.min(window.WWIIStick.CONFIG.WORLD_WIDTH + 160, targetX + 760),
          y: 78,
          targetX,
          speed: 560,
          dropped: false,
        });
        this.sound.playRadioBeep(true);
        this.onStateChange('toast', '✈️ 警報：敵方取得制空權，俯衝轟炸機正鎖定我軍前線！');
      }
    }

    // Level Modifier: Allied Naval Destroyer Support Barrage (Dunkirk Coast)
    if (lvl.navalSupport && !s.isEndless) {
      s.navalTimer -= dt;
      if (s.navalTimer <= 0) {
        s.navalTimer = lvl.navalSupport.interval || 20;
        const enemies = s.units.filter((u) => u.faction === 'enemy' && u.hp > 0);
        let targetX = window.WWIIStick.CONFIG.ENEMY_BUNKER_X - 380;
        if (enemies.length > 0) {
          enemies.sort((a, b) => a.x - b.x);
          targetX = Math.max(420, Math.min(window.WWIIStick.CONFIG.ENEMY_BUNKER_X - 90, enemies[0].x));
        }
        for (let i = 0; i < 3; i++) {
          s.artilleryMarkers.push({
            x: targetX + (i - 1) * 85 + (Math.random() - 0.5) * 35,
            ttl: 0.75 + i * 0.22,
            fired: false,
            faction: 'ally',
          });
        }
        this.sound.playWhistle();
        this.onStateChange('toast', '⚓ 近海驅逐艦發射艦砲齊射，掩護我軍前線！');
      }
    }
  }

  updateEconomy(dt) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    const centerMult = s.level.centerFlagBonusMult || 1;
    const globalMult = s.level.globalIncomeMult || 1;

    let allyFlagWeight = 0;
    let enemyFlagWeight = 0;
    s.flags.forEach((f, idx) => {
      const w = idx === 1 ? centerMult : 1;
      if (f.owner === 'ally') allyFlagWeight += w;
      else if (f.owner === 'enemy') enemyFlagWeight += w;
    });

    const upIncome = 1 + this.saveData.upgrades.income * 0.15;
    const rogueIncMult = (s.rogueMods && s.rogueMods.incomeMult) || 1;
    const depotFlagBonus = allyFlagWeight * this.getTechLevel('field_depot') * 1.2;
    s.incomeRate = (cfg.BASE_INCOME_PER_SEC + allyFlagWeight * cfg.FLAG_INCOME_BONUS) * upIncome * globalMult * rogueIncMult + depotFlagBonus;
    s.gold = Math.min(cfg.MAX_GOLD, s.gold + s.incomeRate * dt);

    const enemyRate =
      (cfg.BASE_INCOME_PER_SEC + enemyFlagWeight * cfg.FLAG_INCOME_BONUS) * s.level.enemyIncomeMult * globalMult;
    s.enemyGold = Math.min(cfg.MAX_GOLD, s.enemyGold + enemyRate * dt);
  }

  getEnemyPop() {
    let total = 0;
    for (const u of this.state.units) {
      if (u.faction === 'enemy') total += u.type === 'tank' ? 3 : 1;
    }
    return total;
  }

  updateEnemyAI(dt) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    const diff = window.WWIIStick.DIFFICULTIES[this.saveData.difficulty] || window.WWIIStick.DIFFICULTIES.normal;
    const allowed = s.level.allowedUnits;
    const enemyPop = this.getEnemyPop();

    // 1. Periodic Enemy Commander Artillery Strike (Level 4+ or Endless Wave 6+)
    const canEnemyArtillery = (!s.isEndless && s.level.id >= 4) || (s.isEndless && s.endlessWave >= 6);
    if (canEnemyArtillery) {
      s.aiArtilleryTimer = (s.aiArtilleryTimer || 36) - dt;
      if (s.aiArtilleryTimer <= 0) {
        s.aiArtilleryTimer = (34 + Math.random() * 10) * diff.aiIntervalMult;
        const allies = s.units.filter((u) => u.faction === 'ally' && u.yOffset >= -5);
        if (allies.length >= 3) {
          allies.sort((a, b) => b.x - a.x);
          const strikeCenter = Math.max(360, Math.min(cfg.WORLD_WIDTH - 280, allies[0].x - 30));
          for (let i = 0; i < 3; i++) {
            s.artilleryMarkers.push({
              x: strikeCenter + (Math.random() - 0.5) * 210,
              ttl: 2.0 + i * 0.28,
              fired: false,
              faction: 'enemy',
            });
          }
          this.onStateChange('toast', '🚨 警報：敵軍砲兵鎖定我軍前線，注意紅圈規避！');
        }
      }
    }

    // 2. Coordinated Enemy Assault Wave Formations (Balanced scaling in late-game Endless!)
    const enemyCap = s.isEndless
      ? Math.min(46, 26 + Math.floor((s.endlessWave || 1) * 0.45))
      : cfg.ENEMY_POP_CAP || 26;
    s.aiWaveTimer = (s.aiWaveTimer || 20) - dt;
    if (s.aiWaveTimer <= 0 && enemyPop <= enemyCap - 4) {
      s.aiWaveTimer = (s.isEndless ? Math.max(13, 21 - (s.endlessWave || 1) * 0.16) : 21 + Math.random() * 6) * diff.aiIntervalMult;
      const templates = [
        { name: '步兵人海突擊營', units: ['conscript', 'rifleman', 'rifleman', 'rifleman', 'assault'] },
        { name: '塹壕壓制聯隊', units: ['mg', 'rifleman', 'rifleman', 'conscript', 'sniper'] },
        { name: '砲火協同大隊', units: ['mortar', 'rifleman', 'rifleman', 'assault', 'officer'] },
        { name: '裝甲步坦協同波', units: ['tank', 'conscript', 'rifleman', 'rifleman', 'engineer'] },
      ];
      const validWaves = templates.filter((w) => w.units.some((id) => allowed.includes(id)));
      const chosen = validWaves[Math.floor(Math.random() * validWaves.length)];
      if (chosen) {
        let spawnedCount = 0;
        let curPop = enemyPop;
        chosen.units.forEach((uid, idx) => {
          const actualId = allowed.includes(uid) ? uid : uid === 'conscript' ? 'conscript' : null;
          if (!actualId) return;
          const def = window.WWIIStick.UNIT_TYPES[actualId];
          if (!def) return;
          const pCost = def.popCost || 1;
          if (curPop + pCost > enemyCap) return;
          if (s.enemyGold >= def.cost * 0.5) {
            s.enemyGold = Math.max(0, s.enemyGold - def.cost * 0.55);
            this.spawnUnit(actualId, 'enemy', cfg.ENEMY_BUNKER_X - 62 - idx * 18);
            curPop += pCost;
            spawnedCount++;
          }
        });
        if (spawnedCount >= 2) {
          this.onStateChange('toast', `⚠️ 偵測到敵軍「${chosen.name}」（${spawnedCount} 人）大舉壓境！`);
          return;
        }
      }
    }

    // 3. Regular Tactical Counter-Pick Spawning (High numerical density, light infantry wingman!)
    s.aiTimer -= dt;
    if (s.aiTimer > 0 || enemyPop >= enemyCap) return;
    s.aiTimer = s.level.aiInterval * diff.aiIntervalMult * (0.72 + Math.random() * 0.35);

    const enemyUnits = s.units.filter((u) => u.faction === 'enemy');
    const allyTanks = s.units.filter((u) => u.faction === 'ally' && u.type === 'tank').length;
    const allyFlags = s.flags.filter((f) => f.owner === 'ally').length;
    const enemyEngineers = enemyUnits.filter((u) => u.type === 'engineer').length;

    let pick = allowed[Math.floor(Math.random() * allowed.length)];
    if ((enemyUnits.length < 2 || (allyFlags >= 2 && enemyEngineers < 2)) && allowed.includes('engineer') && Math.random() < 0.55) {
      pick = 'engineer';
    } else if (allyTanks > 0 && allowed.includes('bazooka') && Math.random() < 0.58) {
      pick = 'bazooka';
    } else if (s.enemyGold > 460 && allowed.includes('tank') && Math.random() < 0.5) {
      pick = 'tank';
    }

    const def = window.WWIIStick.UNIT_TYPES[pick];
    if (def && s.enemyGold >= def.cost * 0.8 && enemyPop + (def.popCost || 1) <= enemyCap) {
      s.enemyGold = Math.max(0, s.enemyGold - def.cost * 0.8);
      this.spawnUnit(pick, 'enemy', cfg.ENEMY_BUNKER_X - 68);
      // Spawn an extra light conscript/rifleman wingman so enemies outnumber allies without spamming elites!
      if (pick !== 'tank' && enemyPop + 2 <= enemyCap && Math.random() < 0.55) {
        this.spawnUnit('conscript', 'enemy', cfg.ENEMY_BUNKER_X - 94);
      }
    }
  }

  updateSupportEffects(dt) {
    const s = this.state;

    // 1. Tactical Smoke Zones
    for (let i = s.smokeZones.length - 1; i >= 0; i--) {
      if (!Number.isFinite(s.smokeZones[i].ttl)) {
        s.smokeZones.splice(i, 1);
        continue;
      }
      s.smokeZones[i].ttl -= dt;
      if (s.smokeZones[i].ttl <= 0) s.smokeZones.splice(i, 1);
    }

    // 2. Assault Flare timer
    if (s.flareTimer > 0) {
      s.flareTimer = Math.max(0, s.flareTimer - dt);
      if (Math.random() < 0.35) {
        s.particles.push({
          x: s.flareX + (Math.random() - 0.5) * 16,
          y: 95 + (10 - s.flareTimer) * 18,
          vx: (Math.random() - 0.5) * 26,
          vy: 15 + Math.random() * 25,
          size: 2.5,
          color: Math.random() < 0.5 ? '#fde047' : '#fb923c',
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    // 3. Dive Bomber Airstrikes (2 heavy anti-armor bombs!)
    for (let i = s.airstrikes.length - 1; i >= 0; i--) {
      const plane = s.airstrikes[i];
      plane.x += plane.speed * dt;
      if (!plane.dropped && plane.x >= plane.targetX - 75) {
        plane.dropped = true;
        for (let b = 0; b < 2; b++) {
          s.projectiles.push({
            type: 'artillery',
            faction: 'ally',
            x: plane.x + b * 24,
            y: plane.y + 12,
            vx: 150,
            vy: 420 + b * 40,
            gravity: 420,
            damage: Math.round(165 * plane.supportMult),
            splashRadius: 110,
            antiArmorMult: 2.5,
            knockback: 145,
            targetGround: true,
          });
        }
        this.sound.playShoot('rocket');
      }
      if (plane.x > window.WWIIStick.CONFIG.WORLD_WIDTH + 220) {
        s.airstrikes.splice(i, 1);
      }
    }

    // 3.5 Enemy Air Superiority Dive Bombers (fly right-to-left & drop 2 bombs)
    for (let i = s.enemyAirstrikes.length - 1; i >= 0; i--) {
      const ea = s.enemyAirstrikes[i];
      ea.x -= ea.speed * dt;
      if (!ea.dropped && ea.x <= ea.targetX + 80) {
        ea.dropped = true;
        for (let b = 0; b < 2; b++) {
          s.projectiles.push({
            type: 'artillery',
            faction: 'enemy',
            x: ea.x - b * 24,
            y: ea.y + 12,
            vx: -145,
            vy: 420 + b * 40,
            gravity: 420,
            damage: 115,
            splashRadius: 95,
            antiArmorMult: 1.8,
            knockback: 115,
            targetGround: true,
          });
        }
        this.sound.playShoot('rocket');
      }
      if (ea.x < -200) {
        s.enemyAirstrikes.splice(i, 1);
      }
    }

    // 4. Parachuting Medical Supply Drops
    for (let i = s.supplyDrops.length - 1; i >= 0; i--) {
      const drop = s.supplyDrops[i];
      drop.yOffset = Math.min(0, drop.yOffset + 150 * dt);
      if (drop.yOffset >= 0) {
        let healedCount = 0;
        for (const u of s.units) {
          if (u.faction !== 'ally' || u.type === 'tank') continue;
          if (Math.abs(u.x - drop.x) <= drop.radius) {
            u.hp = Math.min(u.maxHp, u.hp + drop.healVal);
            u.suppressedTimer = 0;
            u.burnTimer = 0;
            u.adrenalineTimer = Math.max(u.adrenalineTimer || 0, 6.0);
            healedCount++;
            s.floatingTexts.push({
              x: u.x,
              y: s.groundY + u.zOffset - 56,
              text: `+${drop.healVal} ⚡`,
              color: '#4ade80',
              big: true,
              life: 0.9,
              maxLife: 0.9,
            });
          }
        }
        this.sound.playHeal();
        for (let k = 0; k < 14; k++) {
          s.particles.push({
            x: drop.x + (Math.random() - 0.5) * 40,
            y: s.groundY + 28,
            vx: (Math.random() - 0.5) * 140,
            vy: -40 - Math.random() * 80,
            size: 3.5,
            color: k % 2 === 0 ? '#4ade80' : '#bef264',
            life: 0.55,
            maxLife: 0.55,
            float: true,
          });
        }
        if (healedCount > 0) {
          this.onStateChange('toast', `📦 醫療箱落地！為 ${healedCount} 名我軍回血並加速！`);
        }
        s.supplyDrops.splice(i, 1);
      }
    }
  }

  updateMines(dt) {
    const s = this.state;
    if (!s.mines || s.mines.length === 0) return;
    for (let i = s.mines.length - 1; i >= 0; i--) {
      const m = s.mines[i];
      const enemyFaction = m.faction === 'ally' ? 'enemy' : 'ally';
      let triggeredBy = null;
      for (const u of s.units) {
        if (u.faction !== enemyFaction || u.yOffset < -5) continue;
        if (Math.abs(u.x - m.x) <= (u.type === 'tank' ? 36 : 22)) {
          triggeredBy = u;
          break;
        }
      }
      if (triggeredBy) {
        this.triggerSplash({
          type: 'shell',
          faction: m.faction,
          attackerType: m.faction === 'ally' ? 'engineer' : null,
          attackerId: null,
          x: m.x,
          y: s.groundY + m.zOffset - 6,
          z: m.zOffset,
          damage: Math.round((triggeredBy.isArmored ? 155 : 88) * (m.dmgMult || 1)),
          splashRadius: 72,
          antiArmorMult: 2.0,
          knockback: 110,
        });
        s.floatingTexts.push({
          x: m.x,
          y: s.groundY + m.zOffset - 46,
          text: '💥 觸雷！',
          color: '#fb923c',
          big: true,
          life: 0.85,
          maxLife: 0.85,
        });
        if (m.faction === 'ally') this.addBattleXp('engineer', 12);
        s.mines.splice(i, 1);
      }
    }
  }

  updateArtillery(dt) {
    const s = this.state;
    for (let i = s.artilleryMarkers.length - 1; i >= 0; i--) {
      const m = s.artilleryMarkers[i];
      m.ttl -= dt;
      if (m.ttl <= 0 && !m.fired) {
        m.fired = true;
        const isAlly = (m.faction || 'ally') === 'ally';
        const supDmgMult = isAlly ? 1 + (this.saveData.upgrades.support || 0) * 0.15 : 1;
        s.projectiles.push({
          type: 'artillery',
          faction: m.faction || 'ally',
          x: m.x - 60,
          y: -40,
          vx: 95,
          vy: 760,
          damage: Math.round((isAlly ? 125 : 88) * supDmgMult),
          splashRadius: 95,
          antiArmorMult: 1.5,
          knockback: 120,
          targetGround: true,
        });
        s.artilleryMarkers.splice(i, 1);
      }
    }
  }

  updateBunkerTurret(bunker, faction, dt) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    bunker.turretCd = Math.max(0, bunker.turretCd - dt);
    bunker.turretFlash = Math.max(0, bunker.turretFlash - dt);

    const enemyFaction = faction === 'ally' ? 'enemy' : 'ally';
    let nearest = null;
    const bunkerCanonLvl = faction === 'ally' ? this.getTechLevel('bunker_cannon') : 0;
    let bestDist = cfg.BUNKER_TURRET_RANGE + bunkerCanonLvl * 60;

    for (const u of s.units) {
      if (u.faction !== enemyFaction) continue;
      const d = Math.abs(u.x - bunker.x);
      if (d < bestDist) {
        bestDist = d;
        nearest = u;
      }
    }

    if (nearest && bunker.turretCd <= 0) {
      const retreatBoost = faction === 'ally' && s.stance === 'retreat' ? 0.72 : 1;
      const fortressBoost = faction === 'ally' && s.fortressBoostTimer > 0 ? 0.8 : 1;
      const upDmg = faction === 'ally' ? 1 + this.saveData.upgrades.bunker * 0.15 : 1;
      bunker.turretCd = cfg.BUNKER_TURRET_COOLDOWN * retreatBoost * fortressBoost;
      bunker.turretFlash = 0.08;

      const dir = faction === 'ally' ? 1 : -1;
      const startX = bunker.x + dir * 44;
      const startY = s.groundY - 92;
      const targetY = s.groundY + nearest.zOffset - 26;
      const baseAngle = Math.atan2(targetY - startY, nearest.x - startX);
      const spreadAngle = baseAngle + (Math.random() - 0.5) * 0.16;
      const speed = 780;
      const flightTime = Math.max(0.05, Math.hypot(nearest.x - startX, targetY - startY) / speed);
      const endZ = nearest.zOffset + (Math.random() - 0.5) * 18;

      s.projectiles.push({
        type: 'bullet',
        faction,
        x: startX,
        y: startY,
        z: 0,
        vz: endZ / flightTime,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed,
        damage: cfg.BUNKER_TURRET_DAMAGE * upDmg,
        splashRadius: 0,
        antiArmorMult: 1 + bunkerCanonLvl * 0.3,
        knockback: 0,
      });
      this.sound.playShoot('smg');
    }
  }

  updateTechCapstones(dt) {
    const s = this.state;
    if (!s || !s.running || s.result) return;

    // 1. T5-A Logistics: Mobile Fortress (Allied Flags auto-fire sandbag MG bursts every 1.3s)
    if (this.getTechLevel('mobile_fortress') > 0 && s.flags && s.flags.length > 0) {
      if (!s.flagTurretCds) s.flagTurretCds = {};
      for (const fl of s.flags) {
        if (fl.owner !== 'ally') continue;
        s.flagTurretCds[fl.id] = Math.max(0, (s.flagTurretCds[fl.id] || 0) - dt);
        if (s.flagTurretCds[fl.id] <= 0) {
          let target = null;
          let bestD = 290;
          for (const u of s.units) {
            if (u.faction !== 'enemy' || u.hp <= 0) continue;
            const d = Math.abs(u.x - fl.x);
            if (d < bestD) {
              bestD = d;
              target = u;
            }
          }
          if (target) {
            s.flagTurretCds[fl.id] = 1.3;
            const startX = fl.x + (target.x >= fl.x ? 12 : -12);
            const startY = s.groundY - 26;
            const targetY = s.groundY + (target.zOffset || 24) - 24;
            const baseAngle = Math.atan2(targetY - startY, target.x - startX);
            const speed = 760;
            const flightTime = Math.max(0.05, Math.hypot(target.x - startX, targetY - startY) / speed);
            for (let b = 0; b < 2; b++) {
              const ang = baseAngle + (Math.random() - 0.5) * 0.14;
              s.projectiles.push({
                type: 'bullet',
                faction: 'ally',
                attackerType: 'mg',
                x: startX,
                y: startY,
                z: 0,
                vz: ((target.zOffset || 24) + (Math.random() - 0.5) * 14) / flightTime,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                damage: 14,
                splashRadius: 0,
                antiArmorMult: 1,
                knockback: 12,
              });
            }
            this.sound.playShoot('smg');
          }
        }
      }
    }

    // 2. T5-B Logistics: Emergency Draft (First time ally bunker HP < 50%, free-drop 4 elite riflemen + reset skill CDs)
    if (
      this.getTechLevel('emergency_draft') > 0 &&
      !s.emergencyDraftUsed &&
      s.allyBunker &&
      s.allyBunker.maxHp > 0 &&
      s.allyBunker.hp > 0 &&
      s.allyBunker.hp <= s.allyBunker.maxHp * 0.5
    ) {
      s.emergencyDraftUsed = true;
      for (const k of Object.keys(s.skillCooldowns)) {
        s.skillCooldowns[k] = 0;
      }
      for (let i = 0; i < 4; i++) {
        const dropX = window.WWIIStick.CONFIG.ALLY_BUNKER_X + 95 + i * 36;
        const u = this.spawnUnit('rifleman', 'ally', dropX);
        if (u) {
          u.yOffset = -150 - i * 18;
          u.parachuting = true;
        }
      }
      this.onStateChange('toast', '🚨 緊急總動員觸發！空降 4 名精銳步兵並立即重置所有支援技能冷卻！');
      if (this.sound && this.sound.playWhistle) this.sound.playWhistle();
    }

    // 3. T5-A Psych: Psyop Broadcast (Every 24s, stun frontline non-armored enemy infantry firing for 3s)
    if (this.getTechLevel('psyop_broadcast') > 0) {
      s.psyopTimer = (s.psyopTimer !== undefined ? s.psyopTimer : 18) - dt;
      if (s.psyopTimer <= 0) {
        s.psyopTimer = 24;
        let frontAllyX = window.WWIIStick.CONFIG.ALLY_BUNKER_X + 350;
        for (const a of s.units) {
          if (a.faction === 'ally' && a.hp > 0 && a.x > frontAllyX) frontAllyX = a.x;
        }
        let affected = 0;
        for (const e of s.units) {
          if (e.faction === 'enemy' && e.hp > 0 && !e.isArmored && !e.isBoss && Math.abs(e.x - frontAllyX) <= 520) {
            e.psyopStunTimer = Math.max(e.psyopStunTimer || 0, 3.0);
            affected++;
            if (affected <= 4) {
              s.floatingTexts.push({
                x: e.x,
                y: s.groundY + (e.zOffset || 24) - 56,
                text: '📢 動搖停火！',
                color: '#c4b5fd',
                life: 1.2,
                maxLife: 1.2,
              });
            }
          }
        }
        if (affected > 0) {
          this.onStateChange('toast', `📢 盟軍心戰廣播生效！${affected} 名敵軍前排步兵動搖停火 3 秒！`);
        }
      }
    }

    // 4. T5-B Heavy: Armored Smoke Command (Allied tanks auto-pop a smoke screen ahead every 16s)
    if (this.getTechLevel('armored_command') > 0) {
      for (const u of s.units) {
        if (u.faction === 'ally' && u.type === 'tank' && u.hp > 0) {
          u.tankSmokeCd = (u.tankSmokeCd !== undefined ? u.tankSmokeCd : 10) - dt;
          if (u.tankSmokeCd <= 0) {
            u.tankSmokeCd = 16;
            const smokeX = Math.min(window.WWIIStick.CONFIG.WORLD_WIDTH - 140, u.x + 105);
            if (!s.smokeZones) s.smokeZones = [];
            s.smokeZones.push({ x: smokeX, radius: 130, ttl: 6.5, maxTtl: 6.5 });
            s.floatingTexts.push({
              x: u.x,
              y: s.groundY + (u.zOffset || 24) - 64,
              text: '💨 裝甲煙幕！',
              color: '#cbd5e1',
              life: 1.0,
              maxLife: 1.0,
            });
          }
        }
      }
    }
  }

  updateUnits(dt) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;

    // Compute frontline X for each faction (excluding support units medic & officer so they never chase themselves)
    const getFrontX = (faction) => {
      let combat = s.units.filter(
        (u) =>
          u.faction === faction &&
          !u.requiresTrench &&
          u.type !== 'engineer' &&
          u.type !== 'medic' &&
          u.type !== 'officer' &&
          u.type !== 'bugler' &&
          u.type !== 'radio_op'
      );
      if (combat.length === 0) {
        combat = s.units.filter(
          (u) => u.faction === faction && u.type !== 'medic' && u.type !== 'officer' && u.type !== 'bugler' && u.type !== 'radio_op'
        );
      }
      if (combat.length === 0) {
        return faction === 'ally' ? cfg.ALLY_BUNKER_X + 220 : cfg.ENEMY_BUNKER_X - 220;
      }
      combat.sort((a, b) => (faction === 'ally' ? b.x - a.x : a.x - b.x));
      return combat[0].x;
    };
    const allyFrontX = getFrontX('ally');
    const enemyFrontX = getFrontX('enemy');
    const officers = s.units.filter((u) => (u.type === 'officer' || u.type === 'bugler') && u.yOffset >= -5);
    s.fortressBoostTimer = Math.max(0, (s.fortressBoostTimer || 0) - dt);

    for (const u of s.units) {
      u.fireFlash = Math.max(0, u.fireFlash - dt);
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      u.shootAnim = Math.max(0, u.shootAnim - dt * 3.6);
      u.hitAnim = Math.max(0, u.hitAnim - dt * 3.2);
      u.bayonetAnim = Math.max(0, u.bayonetAnim - dt * 3.8);
      u.katanaSlashAnim = Math.max(0, (u.katanaSlashAnim || 0) - dt * 4.2);
      u.katanaDrawnTimer = Math.max(0, (u.katanaDrawnTimer || 0) - dt);
      u.boltAnim = Math.max(0, (u.boltAnim || 0) - dt * 2.1);
      u.signalFlareAnim = Math.max(0, (u.signalFlareAnim || 0) - dt * 0.95);
      if (u.skinId === 'ger_officer' && u.type === 'officer' && u.faction === 'ally') {
        u._flareCd = Math.max(0, (u._flareCd || 4) - dt);
        if (u._flareCd <= 0) {
          u._flareCd = 9.5;
          u.signalFlareAnim = 1.0;
          if (this.sound && this.sound.playWhistle) this.sound.playWhistle();
        }
      }
      u.adrenalineTimer = Math.max(0, (u.adrenalineTimer || 0) - dt);
      u.markedTimer = Math.max(0, (u.markedTimer || 0) - dt);
      u.smokeVeilTimer = Math.max(0, (u.smokeVeilTimer || 0) - dt);
      u.bubbleCd = Math.max(0, (u.bubbleCd || 0) - dt);

      // Radio Operator T2 abilities: Signal Jammer & Air/Artillery Director
      if (u.type === 'radio_op' && u.yOffset >= -5) {
        if (u.vetSpec2 === 't2_signal_jammer') {
          for (const enemy of s.units) {
            if (enemy.faction !== u.faction && Math.abs(enemy.x - u.x) <= 230) {
              enemy.attackTimer = Math.min(enemy.attackCooldown * 1.4, (enemy.attackTimer || 0) + dt * 0.2);
            }
          }
        } else if (u.vetSpec2 === 't2_air_director') {
          u.airDirectCd = (u.airDirectCd || 20) - dt;
          if (u.airDirectCd <= 0) {
            const markedEnemy = s.units.find((e) => e.faction !== u.faction && (e.markedTimer > 0 || e.isBoss));
            if (markedEnemy) {
              u.airDirectCd = 20;
              s.projectiles.push({
                type: 'artillery',
                faction: u.faction,
                attackerType: 'radio_op',
                attackerId: u.id,
                x: markedEnemy.x - u.facing * 90,
                y: s.groundY - 260,
                z: markedEnemy.zOffset || 30,
                vz: 0,
                vx: u.facing * 120,
                vy: 340,
                gravity: 220,
                damage: 58,
                splashRadius: 72,
                antiArmorMult: 1.4,
                knockback: 70,
                targetGround: true,
              });
              s.floatingTexts.push({
                x: u.x,
                y: s.groundY + (u.zOffset || 24) - 58,
                text: '📡 引導校射砲擊！',
                color: '#60a5fa',
                life: 1.1,
                maxLife: 1.1,
              });
            } else {
              u.airDirectCd = 3;
            }
          }
        }
      }

      // Officer & Bugler morale aura
      let moralePower = 0;
      let moraleDmgMult = 1;
      let hasTriage = false;
      for (const o of officers) {
        if (o.faction === u.faction && Math.abs(o.x - u.x) <= o.auraRadius) {
          const pwr =
            o.type === 'bugler'
              ? o.vetSpec2 === 't2_golden_bugle'
                ? 0.16
                : o.vetSpec === 'charge_horn'
                ? 0.12
                : 0.08
              : o.vetSpec === 'iron_command'
              ? 0.22
              : 0.15;
          moralePower = Math.max(moralePower, pwr);
          if (o.vetSpec === 'field_triage') hasTriage = true;
          if (o.vetSpec2 === 't2_grand_rally') moraleDmgMult = 1.15;
        }
      }
      u.moraleBuff = moralePower > 0;
      u.moralePower = moralePower;
      u.moraleDmgMult = moraleDmgMult;
      u.triageBuff = hasTriage;
      if (hasTriage && u.hp > 0 && u.hp < u.maxHp && u.type !== 'tank') {
        u.hp = Math.min(u.maxHp, u.hp + 2.5 * dt);
      }
      if (u.vetSpec2 === 't2_heavy_hull' && u.hp > 0 && u.hp < u.maxHp) {
        u.selfRegenTimer = (u.selfRegenTimer || 4) - dt;
        if (u.selfRegenTimer <= 0) {
          u.selfRegenTimer = 4;
          u.hp = Math.min(u.maxHp, u.hp + 18);
        }
      }

      const supDecay = hasTriage ? 2.2 : u.moraleBuff ? 1.55 : 1;
      u.suppressedTimer = Math.max(0, u.suppressedTimer - dt * supDecay);
      if (u.unbrokenTimer > 0) u.unbrokenTimer = Math.max(0, u.unbrokenTimer - dt);
      if (u.psyopStunTimer > 0) u.psyopStunTimer = Math.max(0, u.psyopStunTimer - dt);

      // Tech Tree Aura Checks: Combined Arms (near allied tank) & Bayonet Wave (3+ allied infantry in CQB)
      u.combinedArmsLvl = 0;
      u.bayonetWaveActive = false;
      if (u.faction === 'ally' && u.type !== 'tank') {
        const caLvl = this.getTechLevel('combined_arms');
        if (caLvl > 0) {
          const nearTank = s.units.some((t) => t.faction === 'ally' && t.type === 'tank' && t.hp > 0 && Math.abs(t.x - u.x) <= 175);
          if (nearTank) u.combinedArmsLvl = caLvl;
        }
        if (this.getTechLevel('bayonet_wave') > 0) {
          let nearInf = 0;
          let nearEnemy = false;
          for (const other of s.units) {
            if (other.hp <= 0) continue;
            if (other.faction === 'ally' && other.type !== 'tank' && Math.abs(other.x - u.x) <= 130) nearInf++;
            else if (other.faction === 'enemy' && Math.abs(other.x - u.x) <= 165) nearEnemy = true;
          }
          if (nearInf >= 3 && nearEnemy) u.bayonetWaveActive = true;
        }
      }
      if (u.burnTimer > 0) {
        u.burnTimer = Math.max(0, u.burnTimer - dt);
        u.burnTick -= dt;
        if (u.burnTick <= 0) {
          u.burnTick = 0.35;
          u.hp -= u.burnDmg || 3.5;
          s.particles.push({
            x: u.x + (Math.random() - 0.5) * 10,
            y: s.groundY + u.zOffset - 26,
            vx: (Math.random() - 0.5) * 18,
            vy: -32 - Math.random() * 20,
            size: 3.5,
            color: Math.random() < 0.5 ? '#f97316' : '#facc15',
            life: 0.3,
            maxLife: 0.3,
            float: true,
          });
        }
      }
      if (u.reloadTimer > 0) {
        u.reloadTimer = Math.max(0, u.reloadTimer - dt);
        if (u.reloadTimer <= 0 && u.magSize > 0) {
          u.ammo = u.magSize;
        }
      }
      const adrenMult = u.adrenalineTimer > 0 ? 1.15 : 1;
      const flareMult = u.faction === 'ally' && s.flareTimer > 0 ? 1.25 : 1;
      const berserkMult =
        u.psychDef && u.psychDef.aiMode === 'berserk'
          ? 1 + Math.max(0, 1 - u.hp / u.maxHp) * 0.38
          : 1;

      // Dynamic Combat Stress update & Yerkes-Dodson Inverted-U Curve
      if (u.faction === 'ally' && u.type !== 'tank') {
        if (u.breakdownTimer > 0) {
          u.breakdownTimer = Math.max(0, u.breakdownTimer - dt);
          // Psychological Contagion: Panicking fleeing soldier radiates stress to nearby allies!
          if (u.breakdownState === 'panic') {
            for (const other of s.units) {
              if (other.faction === 'ally' && other.id !== u.id && other.type !== 'tank' && !other.breakdownState) {
                if (Math.abs(other.x - u.x) <= 82) {
                  this.addUnitStress(other, 9.5 * dt, 'contagion');
                }
              }
            }
          }
          if (u.breakdownTimer <= 0) {
            if (u.breakdownState === 'blind_dump' && u.reloadTime > 0) {
              // Blind Mag-Dump forces an empty-magazine long reload when finished!
              u.ammo = 0;
              u.reloadTimer = u.reloadTime * 1.45;
            }
            u.breakdownState = null;
            u.heroicTargetId = null;
            u.stress = 58; // Recover back into active sweet spot after acute episode
            const restLvl = this.getTechLevel('frontline_rest');
            if (restLvl > 0 && u.hp > 0 && u.hp < u.maxHp) {
              const healAmt = Math.max(1, Math.round(u.maxHp * restLvl * 0.08));
              u.hp = Math.min(u.maxHp, u.hp + healAmt);
            }
          }
        } else {
          let stressRate = s.level && s.level.plagueRate ? s.level.plagueRate : 0;
          if (s.level && s.level.volcanicHeat && !u.inTrench && u.yOffset >= -2) {
            stressRate += 1.8;
            u.hp = Math.max(1, u.hp - 2.0 * dt);
          }
          if (s.level && Array.isArray(s.level.hazardZones) && u.yOffset >= -2) {
            for (const hz of s.level.hazardZones) {
              if (Math.abs(u.x - hz.x) <= (hz.halfWidth || 70)) {
                if (hz.kind === 'toxic') stressRate += 5.0;
                else if (hz.kind === 'lava') {
                  stressRate += 3.5;
                  u.hp = Math.max(1, u.hp - 4.0 * dt);
                }
              }
            }
          }
          if (u.suppressedTimer > 0) stressRate += 13;
          if (s.blizzardActive || s.sandstormActive) stressRate += 2.2;
          if (u.inTrench || u.inLowWall) stressRate -= 6.5;
          if (u.inSmoke) stressRate -= 8.0;
          if (u.moraleBuff) stressRate -= 9.5;
          if (s.stance === 'retreat') stressRate -= 10.0;
          if (u.faction === 'ally' && s.rogueMods) {
            if (s.rogueMods.adrenalineLock) {
              u.stress = Math.max(45, Math.min(75, u.stress || 55));
              stressRate = 0;
            } else if (stressRate > 0 && s.rogueMods.stressRateMult !== 1) {
              stressRate *= s.rogueMods.stressRateMult;
            }
            if (s.rogueMods.trenchRegen > 0 && (u.inTrench || u.inLowWall || u.inCrater) && u.hp < u.maxHp) {
              u.hp = Math.min(u.maxHp, u.hp + u.maxHp * s.rogueMods.trenchRegen * dt);
            }
          }
          if (stressRate !== 0) this.addUnitStress(u, stressRate * dt);
        }
      }
      const stressPerf = this.getStressCurveMultipliers(u);
      const fireRateMult =
        (u.suppressedTimer > 0 ? 0.68 : 1) *
        (1 + moralePower) *
        adrenMult *
        flareMult *
        berserkMult *
        stressPerf.fireMult;
      u.attackTimer = Math.max(0, u.attackTimer - dt * fireRateMult);

      // Terrain speed modifiers (soft sand, rubble, snow, mud, hedgehogs, craters, hazards)
      let terrainSpeedMult = u.type === 'tank' ? s.level.tankSpeedMult || 1 : s.level.infantrySpeedMult || 1;
      if (s.sandstormActive) {
        terrainSpeedMult *= 0.85;
      }
      if (u.type === 'tank' && Array.isArray(s.level.hedgehogs)) {
        if (s.level.hedgehogs.some((hx) => Math.abs(u.x - hx) <= 42)) {
          terrainSpeedMult *= 0.55;
        }
      }
      u.inCrater =
        u.type !== 'tank' &&
        u.yOffset >= -2 &&
        Array.isArray(s.level.craterFields) &&
        s.level.craterFields.some((cx) => Math.abs(u.x - cx) <= 56);
      if (u.inCrater) {
        terrainSpeedMult *= 0.85;
      }
      if (u.type !== 'tank' && s.level.mudZone && !u.inTrench) {
        if (u.x >= s.level.mudZone.minX && u.x <= s.level.mudZone.maxX) {
          terrainSpeedMult *= s.level.mudZone.speedMult;
        }
      }
      const moveSpeed =
        u.speed *
        terrainSpeedMult *
        (u.suppressedTimer > 0 ? 0.55 : 1) *
        (1 + moralePower) *
        adrenMult *
        flareMult *
        stressPerf.speedMult;

      u.inSmoke =
        u.faction === 'ally' &&
        s.smokeZones.some((sz) => Math.abs(u.x - sz.x) <= sz.radius);

      u.inTrench =
        u.type !== 'tank' &&
        u.yOffset >= -2 &&
        s.trenches.some((t) => Math.abs(u.x - t.x) <= t.halfWidth);

      u.inLowWall =
        u.type !== 'tank' &&
        u.yOffset >= -2 &&
        !u.inTrench &&
        s.lowWalls.some((w) => w.hp > 0 && Math.abs(u.x - w.x) <= 32);

      // Smooth tactical posture transitions (crouchAmount & trench peekAmount)
      let targetCrouch = 0;
      let targetPeek = 1;
      if (u.type !== 'tank' && u.yOffset >= -2) {
        if (u.inTrench) {
          // Duck behind sandbags when reloading or idle between shots; pop up to fire!
          const activelyFiring = u.reloadTimer <= 0 && (u.shootAnim > 0.05 || u.attackTimer < 0.45);
          targetPeek = activelyFiring ? 1 : 0;
          targetCrouch = activelyFiring ? 0.25 : 0.85;
        } else if (u.type === 'sniper' && !u.isMoving) {
          // Sniper kneels when stationary (White Death stands beside planted rifle when holstered idle!)
          targetCrouch = u.skinId === 'white_death' ? (u.weaponDrawn > 0.35 ? 1.0 : 0) : 0.9;
        } else if (u.skinId === 'ger_panzerschreck' && !u.isMoving && (u.shootAnim > 0.05 || u.attackTimer < 0.75)) {
          // German Panzerschreck hunter drops to one knee behind the blast shield when firing!
          targetCrouch = 0.92;
        } else if (u.skinId === 'ija_knee_mortar' && !u.isMoving) {
          // Pacific Type 89 Knee Mortar gunner kneels to brace & rapid-load!
          targetCrouch = 0.95;
        } else if (u.skinId === 'soviet_ptrd' && !u.isMoving) {
          // Soviet PTRD-41 stands shoulder-carrying when holstered idle, kneels & braces bipod when drawing/firing!
          targetCrouch = u.weaponDrawn > 0.35 ? 0.92 : 0;
        } else if (u.breakdownState === 'shell_cower') {
          // Shell-Shock Cower: drops into full fetal crouch trembling!
          targetCrouch = 1.0;
        } else if (u.suppressedTimer > 0) {
          // Hunched/ducked under heavy MG suppression
          targetCrouch = 0.6;
        }
      }
      u.crouchAmount += (targetCrouch - u.crouchAmount) * Math.min(1, dt * 8);
      u.peekAmount += (targetPeek - u.peekAmount) * Math.min(1, dt * 9);

      if (u.spawnFxTimer > 0) u.spawnFxTimer = Math.max(0, u.spawnFxTimer - dt);
      if (u.assassinateCd > 0) u.assassinateCd = Math.max(0, u.assassinateCd - dt);
      if (u.assassinatedDownTimer > 0) {
        u.assassinatedDownTimer = Math.max(0, u.assassinatedDownTimer - dt);
        u.isMoving = false;
        continue;
      }

      // SAS Phantom Live Combat Assassination Finisher (4-Stage: Shadow Dash -> Backstab Down -> Headshot -> Back Roll!)
      if (u.assassinateState) {
        const st = u.assassinateState;
        st.timer += dt;
        const tgt = s.units.find((e) => e.id === st.targetId);
        if (st.timer < 0.28) {
          // Stage 1: Shadow-dash behind target!
          st.phase = 'dash';
          st.phaseProg = st.timer / 0.28;
          const ep = st.phaseProg * st.phaseProg * (3 - 2 * st.phaseProg);
          u.x = st.startX + (st.targetX + st.dir * 24 - st.startX) * ep;
          u.facing = st.dir;
          u.isMoving = true;
        } else if (st.timer < 0.58) {
          // Stage 2: Behind target -> backstab & knock enemy flat onto the ground!
          st.phase = 'stab';
          st.phaseProg = (st.timer - 0.28) / 0.3;
          u.x = st.targetX + st.dir * 24;
          u.facing = -st.dir;
          u.isMoving = false;
          if (!st.stabbed) {
            st.stabbed = true;
            if (tgt && tgt.hp > 0) {
              tgt.assassinatedDownTimer = 0.72;
              tgt.hitFlash = 0.2;
              if (this.sound && typeof this.sound.playSsrSkinSound === 'function') {
                this.sound.playSsrSkinSound('sas_phantom', 'spawn');
              }
            }
          }
        } else if (st.timer < 0.92) {
          // Stage 3: Aim Silenced Sten downward at downed enemy's head -> 1-shot execution!
          st.phase = 'execute';
          st.phaseProg = (st.timer - 0.58) / 0.34;
          u.x = st.targetX + st.dir * 24;
          u.facing = -st.dir;
          u.isMoving = false;
          if (!st.executed && st.timer >= 0.74) {
            st.executed = true;
            if (this.sound && typeof this.sound.playSsrSkinSound === 'function') {
              this.sound.playSsrSkinSound('sas_phantom', 'shoot');
            }
            if (tgt && tgt.hp > 0) {
              this.applyDamageToUnit(tgt, tgt.hp * 2 + 50, 1, u.facing * 20, true, true, 0, u.type, u.id);
              s.floatingTexts.push({
                x: tgt.x,
                y: s.groundY + tgt.zOffset - 50,
                text: '🗡️ 暗殺處決！',
                color: '#22d3ee',
                life: 1.15,
                maxLife: 1.15,
              });
            }
          }
        } else if (st.timer < 1.24) {
          // Stage 4: Tactical 360° somersault roll back to startX!
          st.phase = 'roll';
          st.phaseProg = (st.timer - 0.92) / 0.32;
          const ep = st.phaseProg * st.phaseProg * (3 - 2 * st.phaseProg);
          u.x = st.targetX + st.dir * 24 + (st.startX - (st.targetX + st.dir * 24)) * ep;
          u.facing = st.dir;
          u.isMoving = true;
        } else {
          u.x = st.startX;
          u.facing = st.dir;
          u.assassinateState = null;
          u.attackTimer = u.attackCooldown * 0.6;
        }
        continue;
      }

      // Check SAS Phantom Assassination Trigger: front enemy group < 3, non-tank, non-boss, non-HVT!
      if (u.skinId === 'sas_phantom' && u.faction === 'ally' && !u.assassinateCd && u.yOffset >= 0) {
        let bestPrey = null;
        let bestDist = 112;
        for (const e of s.units) {
          if (e.faction === u.faction || e.hp <= 0 || e.type === 'tank' || e.isBoss || e.isHvt || e.assassinatedDownTimer > 0) {
            continue;
          }
          const dx = (e.x - u.x) * u.facing;
          if (dx > 8 && dx < bestDist) {
            bestDist = dx;
            bestPrey = e;
          }
        }
        if (bestPrey) {
          let frontGroupCount = 0;
          for (const e of s.units) {
            if (e.faction !== u.faction && e.hp > 0 && Math.abs(e.x - bestPrey.x) <= 135) {
              frontGroupCount++;
            }
          }
          if (frontGroupCount > 0 && frontGroupCount < 3) {
            u.assassinateState = {
              targetId: bestPrey.id,
              startX: u.x,
              targetX: bestPrey.x,
              dir: bestPrey.x >= u.x ? 1 : -1,
              timer: 0,
              stabbed: false,
              executed: false,
              phase: 'dash',
              phaseProg: 0,
            };
            u.assassinateCd = 4.2;
            u.weaponDrawn = 1;
            continue;
          }
        }
      }
      // SSR Holstered-Idle (0.45s quick holster) + Probabilistic Idle Quirk w/ Same-Unit Anti-Overlap!
      const combatActive =
        u.isMoving ||
        u.shootAnim > 0.02 ||
        u.fireFlash > 0.01 ||
        u.reloadTimer > 0 ||
        u.bayonetAnim > 0.02 ||
        (u.katanaSlashAnim || 0) > 0.02 ||
        (u.katanaDrawnTimer || 0) > 0.02 ||
        (u.signalFlareAnim || 0) > 0.02 ||
        u.suppressedTimer > 0;
      if (combatActive) {
        u.idleHolsterDelay = 0.45;
        u.idleQuirkTimer = 0;
        u.weaponDrawn = Math.min(1, (u.weaponDrawn !== undefined ? u.weaponDrawn : 1) + dt * 3.8);
      } else {
        u.idleHolsterDelay = Math.max(0, (u.idleHolsterDelay || 0) - dt);
        if (u.idleHolsterDelay <= 0) {
          u.weaponDrawn = Math.max(0, (u.weaponDrawn !== undefined ? u.weaponDrawn : 1) - dt * 3.4);
          if (u.weaponDrawn < 0.15) {
            if ((u.idleQuirkTimer || 0) > 0) {
              u.idleQuirkTimer = Math.max(0, u.idleQuirkTimer - dt);
            } else {
              u.idleQuirkCheckCd = (u.idleQuirkCheckCd || 0) - dt;
              if (u.idleQuirkCheckCd <= 0) {
                u.idleQuirkCheckCd = 0.9 + Math.random() * 0.7;
                // Probabilistic trigger (42%), ONLY if NO nearby same-type ally is already doing an idle quirk!
                if (Math.random() < 0.42) {
                  let sameTypeBusy = false;
                  for (const other of s.units) {
                    if (
                      other.id !== u.id &&
                      other.faction === u.faction &&
                      other.type === u.type &&
                      other.hp > 0 &&
                      (other.idleQuirkTimer || 0) > 0 &&
                      Math.abs(other.x - u.x) <= 170
                    ) {
                      sameTypeBusy = true;
                      break;
                    }
                  }
                  if (!sameTypeBusy) {
                    u.idleQuirkTimer = 1.25;
                  }
                }
              }
            }
          }
        }
      }
      if (u.isMoving && u.yOffset >= 0) {
        u.runPhase += dt * (u.speed * 0.17);
        u.dustTimer -= dt;
        if (u.dustTimer <= 0) {
          if (u.type === 'tank') {
            u.dustTimer = 0.14;
            // Diesel exhaust black smoke from rear of tank
            s.particles.push({
              x: u.x - u.facing * 36,
              y: s.groundY + u.zOffset - 24,
              vx: -u.facing * (16 + Math.random() * 14),
              vy: -24 - Math.random() * 18,
              size: 4 + Math.random() * 3,
              color: 'rgba(38, 38, 38, 0.55)',
              life: 0.65,
              maxLife: 0.65,
              float: true,
            });
          } else {
            u.dustTimer = 0.22 + Math.random() * 0.14;
            s.particles.push({
              x: u.x - u.facing * 6,
              y: s.groundY + u.zOffset - 2,
              vx: -u.facing * (18 + Math.random() * 18),
              vy: -12 - Math.random() * 14,
              size: 2.2 + Math.random() * 1.8,
              color: 'rgba(130, 118, 98, 0.55)',
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
      }

      // Parachute descent
      if (u.yOffset < 0) {
        u.yOffset = Math.min(0, u.yOffset + 135 * dt);
        u.isMoving = false;
        continue;
      }

      // Knockback physics
      if (Math.abs(u.vxKnock) > 2) {
        u.x += u.vxKnock * dt;
        u.vxKnock *= Math.pow(0.05, dt);
      } else {
        u.vxKnock = 0;
      }

      u.x = Math.max(70, Math.min(cfg.WORLD_WIDTH - 70, u.x));

      const isControlled = u.id === s.controlledUnitId;
      if (isControlled) {
        this.updateControlledUnit(u, dt);
        continue;
      }

      // Engineer Field Fortifications (Allied Engineers build sandbag barricades & plant anti-tank mines)
      if (u.type === 'engineer' && u.faction === 'ally' && u.yOffset >= -2) {
        u.buildCd = Math.max(0, (u.buildCd || 0) - dt);
        u.mineCd = Math.max(0, (u.mineCd || 0) - dt);

        // 1. Build Sandbag Barricade when holding defend position or near ally flag
        const nearAllyFlag = s.flags.some((f) => f.owner === 'ally' && Math.abs(f.x - u.x) <= 90);
        const atDefendPos = s.stance === 'defend' && s.defendX !== null && Math.abs(u.x - s.defendX) <= 65;
        if (u.buildCd <= 0 && (atDefendPos || nearAllyFlag) && u.x > cfg.ALLY_BUNKER_X + 180) {
          const activeWalls = s.lowWalls.filter((w) => w.hp > 0);
          const spaceFree =
            activeWalls.length < 10 &&
            !s.trenches.some((t) => Math.abs(t.x - u.x) <= t.halfWidth + 40) &&
            !activeWalls.some((w) => Math.abs(w.x - u.x) <= 95);
          if (spaceFree) {
            const isShieldSpec = u.vetSpec2 === 't2_bunker_shield';
            u.buildCd = isShieldSpec ? 6 : 11;
            u.shootAnim = 0.9;
            s.lowWalls.push({
              id: Date.now() + Math.random(),
              x: u.x + 14,
              hp: isShieldSpec ? 480 : 240,
              maxHp: isShieldSpec ? 480 : 240,
              isSandbag: true,
            });
            this.addBattleXp('engineer', 15);
            this.sound.playClick();
            s.floatingTexts.push({
              x: u.x + 14,
              y: s.groundY + u.zOffset - 50,
              text: isShieldSpec ? '🧱 構築鋼鐵沙包' : '🧱 構築沙包掩體',
              color: '#d4a64a',
              big: false,
              life: 0.95,
              maxLife: 0.95,
            });
          }
        }

        // 2. Plant Anti-Tank Mine near frontline / contested zone
        if (u.mineCd <= 0 && u.x > cfg.ALLY_BUNKER_X + 260 && u.x < cfg.ENEMY_BUNKER_X - 180) {
          const isMineSpec = u.vetSpec2 === 't2_minefield';
          const maxMines = isMineSpec ? 10 : 6;
          const allyMines = s.mines.filter((m) => m.faction === 'ally');
          const mineFree = allyMines.length < maxMines && !allyMines.some((m) => Math.abs(m.x - u.x) <= (isMineSpec ? 60 : 85));
          if (mineFree) {
            u.mineCd = isMineSpec ? 6.2 : 11.5;
            u.shootAnim = 0.7;
            s.mines.push({
              x: u.x + 12,
              zOffset: u.zOffset,
              faction: 'ally',
              dmgMult: isMineSpec ? 1.35 : 1,
            });
            this.sound.playClick();
            s.floatingTexts.push({
              x: u.x + 12,
              y: s.groundY + u.zOffset - 42,
              text: '💣 埋設反戰車地雷',
              color: '#facc15',
              big: false,
              life: 0.85,
              maxLife: 0.85,
            });
          }
        }
      }

      // Engineer repair when near ally bunker in defend/retreat
      if (u.type === 'engineer' && u.faction === 'ally' && s.stance !== 'attack') {
        if (s.allyBunker.hp < s.allyBunker.maxHp && Math.abs(u.x - s.allyBunker.x) < 110) {
          const repAmt = u.repairPerSec * dt;
          s.allyBunker.hp = Math.min(s.allyBunker.maxHp, s.allyBunker.hp + repAmt);
          s.repairXpAccum = (s.repairXpAccum || 0) + repAmt;
          if (s.repairXpAccum >= 60) {
            s.repairXpAccum -= 60;
            this.addBattleXp('engineer', 12);
          }
          if (u.vetSpec === 'fortress_eng') {
            s.fortressBoostTimer = 1.2;
          }
          u.facing = -1;
          if (u.attackTimer <= 0) {
            u.attackTimer = 0.7;
            u.fireFlash = 0.14;
          }
          u.isMoving = false;
          continue;
        }
      }

      // Find nearest enemy target (unit or bunker)
      const enemyFaction = u.faction === 'ally' ? 'enemy' : 'ally';
      const enemyBunker = u.faction === 'ally' ? s.enemyBunker : s.allyBunker;
      let target = null;
      let targetDist = Infinity;

      for (const other of s.units) {
        if (other.faction !== enemyFaction || other.yOffset < -20) continue;
        const d = Math.abs(other.x - u.x);
        if (d < targetDist) {
          targetDist = d;
          target = { kind: 'unit', ref: other, x: other.x };
        }
      }

      if (!((s.isEndless || s.enemyBunker.disabled) && u.faction === 'ally')) {
        const bunkerDist = Math.abs(enemyBunker.x - u.x) - 48;
        if (bunkerDist < targetDist) {
          targetDist = bunkerDist;
          target = { kind: 'bunker', ref: enemyBunker, x: enemyBunker.x };
        }
      }

      // Retreat logic for ally
      if (u.faction === 'ally' && s.stance === 'retreat') {
        const homeX = cfg.ALLY_BUNKER_X + 45;
        if (u.x > homeX) {
          if (u.type === 'mg' && u.mgState !== 'mobile') {
            u.isMoving = false;
            this.stepMgState(u, false, true, dt);
            continue;
          }
          u.facing = -1;
          u.x -= u.speed * 1.25 * dt;
          u.isMoving = true;
          continue;
        } else {
          u.facing = 1;
          u.isMoving = false;
          if (u.type === 'mg' && u.mgState !== 'deployed') {
            this.stepMgState(u, true, false, dt);
            continue;
          }
          if (target && targetDist <= u.range && u.attackTimer <= 0) {
            this.fireUnitWeapon(u, target, false);
          }
          continue;
        }
      }

      // MG Deploy (3s) & Pack-up (1s) State Machine:
      // Can deploy anywhere (no longer requires trench!), but needs 3s to set up & 1s to pack up before moving.
      const settledTrench = s.trenches.find((t) => Math.abs(u.x - t.x) <= t.halfWidth - 12);
      const canFireNow = (!u.requiresTrench || !!settledTrench) && (u.type !== 'mg' || u.mgState === 'deployed');

      // Determine best trench for any unit still marked requiresTrench
      let targetTrench = null;
      if (u.requiresTrench) {
        const anchorX =
          u.faction === 'ally' && s.stance === 'defend' && s.defendX !== null
            ? s.defendX
            : u.faction === 'ally'
            ? allyFrontX
            : enemyFrontX;
        const sorted = [...s.trenches].sort((a, b) => Math.abs(a.x - anchorX) - Math.abs(b.x - anchorX));
        targetTrench = sorted[0];
      }

      // Medic AI: heal nearest injured friendly infantry & stay safely behind frontline (never behind own bunker)
      if (u.type === 'medic') {
        let patient = null;
        let lowestRatio = 0.99;
        let distantInjured = null;
        let bestInjuredDist = Infinity;
        for (const ally of s.units) {
          if (ally.faction !== u.faction || ally.type === 'tank' || ally.id === u.id) continue;
          if (ally.hp < ally.maxHp) {
            const dist = Math.abs(ally.x - u.x);
            if (dist <= u.range) {
              const ratio = ally.hp / ally.maxHp;
              if (ratio < lowestRatio) {
                lowestRatio = ratio;
                patient = ally;
              }
            } else if (dist < bestInjuredDist) {
              bestInjuredDist = dist;
              distantInjured = ally;
            }
          }
        }
        if (patient) {
          u.facing = patient.x >= u.x ? 1 : -1;
          u.isMoving = false;
          if (u.attackTimer <= 0) {
            this.performMedicHeal(u, patient, false);
          }
          continue;
        }
        // Move toward distant injured ally, or stay slightly behind frontline troops (clamped in front of bunker)
        const dirSign = u.faction === 'ally' ? 1 : -1;
        const anchorX = distantInjured ? distantInjured.x : u.faction === 'ally' ? allyFrontX : enemyFrontX;
        let dest = anchorX - dirSign * 62;
        if (u.faction === 'ally' && s.stance === 'defend' && s.defendX !== null && !distantInjured) {
          dest = s.defendX - 48;
        }
        dest = Math.max(cfg.ALLY_BUNKER_X + 55, Math.min(cfg.ENEMY_BUNKER_X - 55, dest));
        const d = dest - u.x;
        const medThresh = u.isSettled ? 34 : 16;
        if (Math.abs(d) > medThresh) {
          u.isSettled = false;
          if (Math.abs(d) > 28) u.facing = d > 0 ? 1 : -1;
          else u.facing = dirSign;
          u.x += Math.sign(d) * moveSpeed * dt;
          u.isMoving = true;
        } else {
          u.isSettled = true;
          u.facing = dirSign;
          u.isMoving = false;
        }
        // Keep multiple medics cleanly staggered on Z-lanes
        const medPeers = s.units
          .filter((a) => a.faction === u.faction && a.type === 'medic' && a.hp > 0)
          .sort((a, b) => a.id - b.id);
        const mIdx = Math.max(0, medPeers.findIndex((a) => a.id === u.id));
        const mSlotZ = [20, 44, 68, 32, 56][mIdx % 5];
        u.zOffset += (mSlotZ - (u.zOffset || 30)) * 0.08;
        continue;
      }

      // Officer & Radio Operator AI: stay safely behind frontline troops instead of charging ahead and dying
      if (u.type === 'officer' || u.type === 'radio_op') {
        const dirSign = u.faction === 'ally' ? 1 : -1;
        const squadFront = u.faction === 'ally' ? allyFrontX : enemyFrontX;
        let commandX = squadFront - dirSign * (u.type === 'radio_op' ? 92 : 68);
        if (u.faction === 'ally' && s.stance === 'defend' && s.defendX !== null) {
          commandX = s.defendX - 50;
        }
        commandX = Math.max(cfg.ALLY_BUNKER_X + 60, Math.min(cfg.ENEMY_BUNKER_X - 60, commandX));

        const tooFarForward = (u.x - commandX) * dirSign > 26;
        if (tooFarForward) {
          // Pull back behind friendly troops to keep aura alive
          u.facing = -dirSign;
          u.x -= dirSign * moveSpeed * dt;
          u.isMoving = true;
          continue;
        }

        const effectiveRange = s.blizzardActive && u.range > 100 ? u.range * 0.8 : u.range;
        if (target && targetDist <= effectiveRange) {
          u.facing = target.x >= u.x ? 1 : -1;
          u.isMoving = false;
          if (u.attackTimer <= 0 && u.reloadTimer <= 0) {
            this.fireUnitWeapon(u, target, false);
          }
          continue;
        }

        const d = commandX - u.x;
        if (Math.abs(d) > 18) {
          u.facing = d > 0 ? 1 : -1;
          u.x += u.facing * moveSpeed * dt;
          u.isMoving = true;
        } else {
          u.facing = dirSign;
          u.isMoving = false;
        }
        continue;
      }

      // Attack if in range and able to fire (Blizzard / Sandstorm reduce ranged reach; Stalingrad boosts Snipers)
      let effectiveRange = u.range;
      if (u.type === 'sniper' && s.level.sniperRangeBonus) effectiveRange *= s.level.sniperRangeBonus;
      if (u.type === 'mortar' && s.level.mortarRangeMult) effectiveRange *= s.level.mortarRangeMult;
      if (s.level.nightRangeMult && u.range > 100) effectiveRange *= s.level.nightRangeMult;
      if (s.blizzardActive && u.range > 100) effectiveRange *= 0.8;
      if (s.sandstormActive && u.range > 100) effectiveRange *= 0.75;
      const isBayonetReady = u.type === 'rifleman' && target && target.kind === 'unit' && targetDist <= 58;
      const meetsMinRange = !u.minRange || targetDist >= u.minRange;

      // === Stress-Driven Critical Breakdown AI Overrides (9 CSR States!) ===
      if (u.faction === 'ally' && u.breakdownState) {
        if (u.breakdownState === 'freeze' || u.breakdownState === 'shell_cower') {
          // Thousand-Yard Stare / Shell-Shock Cower: immobile in place!
          u.isMoving = false;
          continue;
        }
        if (u.breakdownState === 'compulsive_reload') {
          // Compulsive Reload / Bolt-Rack Loop: stuck frantically cycling bolt without firing!
          u.isMoving = false;
          u.boltAnim = Math.abs(Math.sin(s.time * 7.5 + (u.animSeed || 0)));
          u.compulsiveClickCd = (u.compulsiveClickCd || 0) - dt;
          if (u.compulsiveClickCd <= 0) {
            u.compulsiveClickCd = 0.52;
            if (this.sound && this.sound.playReloadClick) this.sound.playReloadClick();
          }
          continue;
        }
        if (u.breakdownState === 'blind_dump') {
          // Blind Mag-Dump: stands trembling & sprays wildly at 2.2x fire rate!
          u.facing = 1;
          u.isMoving = false;
          if (canFireNow && u.attackTimer <= 0 && u.reloadTimer <= 0) {
            const sprayTarget = target || { x: u.x + 260, y: s.groundY + u.zOffset - 26 };
            this.fireUnitWeapon(u, sprayTarget, false);
          }
          continue;
        }
        if (u.breakdownState === 'heroic_shield') {
          // Heroic Altruism: rushes directly in front of the wounded buddy to soak fire!
          const ward = u.heroicTargetId ? s.units.find((a) => a.id === u.heroicTargetId && a.hp > 0) : null;
          if (ward) {
            const desiredX = ward.x + 28;
            if (Math.abs(desiredX - u.x) > 10) {
              u.facing = desiredX >= u.x ? 1 : -1;
              u.x += u.facing * moveSpeed * dt;
              u.isMoving = true;
            } else {
              u.facing = 1;
              u.isMoving = false;
            }
          } else {
            u.facing = 1;
            u.isMoving = false;
          }
          if (canFireNow && target && targetDist <= effectiveRange && u.attackTimer <= 0 && u.reloadTimer <= 0) {
            this.fireUnitWeapon(u, target, false);
          }
          continue;
        }
        if (u.breakdownState === 'panic' || u.breakdownState === 'panic_contagion') {
          // Acute Combat Stress Flight: run back toward friendly bunker!
          if (u.x > cfg.ALLY_BUNKER_X + 75) {
            u.facing = -1;
            u.x -= moveSpeed * dt;
            u.isMoving = true;
          } else {
            u.isMoving = false;
          }
          continue;
        }
        if (u.breakdownState === 'berserk') {
          // Combat Berserk State: SMGs fire while charging; non-SMG guns pause briefly to shoot then charge!
          u.facing = 1;
          const canRunFire = this.canUnitRunAndGun(u);
          const readyToShoot =
            canFireNow && target && targetDist <= effectiveRange && u.attackTimer <= 0 && (u.reloadTimer <= 0 || isBayonetReady);
          if (readyToShoot && !canRunFire && !isBayonetReady) {
            u.isMoving = false;
            this.fireUnitWeapon(u, target, false);
          } else {
            if (!target || targetDist > 55) {
              u.x += moveSpeed * dt;
              u.isMoving = true;
            } else {
              u.isMoving = false;
            }
            if (readyToShoot && (canRunFire || !u.isMoving || isBayonetReady)) {
              this.fireUnitWeapon(u, target, false);
            }
          }
          continue;
        }
      }

      // === Infantry Behavior Trait AI Overrides ===
      const traitMode = u.traitDef ? u.traitDef.aiMode : null;
      if (traitMode && u.faction === 'ally' && u.type !== 'medic' && u.type !== 'officer' && u.type !== 'bugler') {
        // 1. Timid (Acute Panic): uses a human reaction/commitment timer (0.9s~1.4s) + HP hysteresis
        //    so soldiers NEVER jitter left-right at distance, trench, HP, or bunker boundaries!
        if (traitMode === 'timid') {
          u.timidLockTimer = Math.max(0, (u.timidLockTimer || 0) - dt);
          const hpRatio = u.hp / Math.max(1, u.maxHp);
          const tooClose = target && target.kind === 'unit' && targetDist < 95;
          const enemyInCombatRange = target && targetDist <= effectiveRange + 120;

          // Only re-evaluate tactical decision when reaction timer expires (or sudden close-range threat interrupts non-flee)
          if (u.timidLockTimer <= 0 || (tooClose && u.timidAction !== 'flee')) {
            const wantFlee =
              tooClose ||
              (u.timidAction === 'flee' ? hpRatio < 0.56 : hpRatio < 0.42);

            if (wantFlee) {
              u.timidAction = 'flee';
              u.timidLockTimer = 1.25;
              this.popTraitBubble(u, u.traitDef.bubble, u.traitDef.color);
            } else if (enemyInCombatRange && settledTrench) {
              u.timidAction = 'hold_trench';
              u.timidLockTimer = 1.05;
            } else if (enemyInCombatRange && s.trenches.length > 0) {
              const nearT = [...s.trenches].sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0];
              if (nearT && Math.abs(nearT.x - u.x) < 175 && Math.abs(nearT.x - u.x) > 14) {
                u.timidAction = 'seek_trench';
                u.timidTrenchX = nearT.x;
                u.timidLockTimer = 1.2;
              } else {
                u.timidAction = 'advance';
                u.timidLockTimer = 0.85;
              }
            } else {
              u.timidAction = 'advance';
              u.timidLockTimer = 0.85;
            }
          }

          if (u.timidAction === 'flee') {
            if (u.x > cfg.ALLY_BUNKER_X + 95) {
              u.facing = -1;
              u.x -= moveSpeed * 1.15 * dt;
              u.isMoving = true;
            } else {
              // Reached rear bunker safety: crouch & hold instead of bouncing back and forth!
              u.facing = 1;
              u.isMoving = false;
              if (canFireNow && target && targetDist <= effectiveRange && meetsMinRange && u.attackTimer <= 0 && u.reloadTimer <= 0) {
                this.fireUnitWeapon(u, target, false);
              }
            }
            continue;
          }

          if (u.timidAction === 'hold_trench' && settledTrench) {
            u.facing = target && target.x >= u.x ? 1 : 1;
            u.isMoving = false;
            if (canFireNow && target && targetDist <= effectiveRange && meetsMinRange && u.attackTimer <= 0 && u.reloadTimer <= 0) {
              this.fireUnitWeapon(u, target, false);
            }
            continue;
          }

          if (u.timidAction === 'seek_trench' && u.timidTrenchX !== undefined) {
            const dxT = u.timidTrenchX - u.x;
            if (Math.abs(dxT) <= 12) {
              u.timidAction = 'hold_trench';
              u.timidLockTimer = 1.0;
              u.isMoving = false;
              u.facing = 1;
            } else {
              u.facing = dxT > 0 ? 1 : -1;
              u.x += u.facing * moveSpeed * dt;
              u.isMoving = true;
            }
            continue;
          }
        }
        // 2. Skirmisher: SMGs kite while firing; non-SMGs halt briefly to shoot then kite backward!
        if (traitMode === 'skirmisher' && target && target.kind === 'unit' && targetDist < Math.min(130, effectiveRange * 0.62)) {
          if (u.x > cfg.ALLY_BUNKER_X + 100) {
            u.facing = 1;
            const canRunFire = this.canUnitRunAndGun(u);
            if (!canRunFire && canFireNow && u.attackTimer <= 0 && u.reloadTimer <= 0) {
              u.isMoving = false;
              this.fireUnitWeapon(u, target, false);
            } else {
              u.x -= moveSpeed * 0.92 * dt;
              u.isMoving = true;
              this.popTraitBubble(u, u.traitDef.bubble, u.traitDef.color);
              if (canRunFire && canFireNow && u.attackTimer <= 0 && u.reloadTimer <= 0) {
                this.fireUnitWeapon(u, target, false);
              }
            }
            continue;
          }
        }
        // 3. Aggressive / Berserk: SMGs spray while advancing; non-SMG guns do realistic WWII fire-and-maneuver (stop to fire, advance between shots)!
        if ((traitMode === 'aggressive' || traitMode === 'berserk') && target && targetDist > 85 && targetDist <= effectiveRange) {
          u.facing = target.x >= u.x ? 1 : -1;
          const canRunFire = this.canUnitRunAndGun(u);
          const readyToShoot = canFireNow && u.attackTimer <= 0 && (u.reloadTimer <= 0 || isBayonetReady);
          if (readyToShoot && !canRunFire && !isBayonetReady) {
            u.isMoving = false;
            this.fireUnitWeapon(u, target, false);
          } else {
            u.x += u.facing * moveSpeed * 0.65 * dt;
            u.isMoving = true;
            this.popTraitBubble(u, u.traitDef.bubble, u.traitDef.color);
            if (readyToShoot && (canRunFire || isBayonetReady)) {
              this.fireUnitWeapon(u, target, false);
            }
          }
          continue;
        }
        // 4. Entrenched: hold position firmly in a trench ONLY when defending or when enemies are near firing range;
        //    in attack stance, advance if the frontline has pushed far past this rear trench!
        const enemyNearTrench = target && targetDist <= effectiveRange * 1.35;
        if (
          traitMode === 'entrenched' &&
          u.inTrench &&
          s.stance !== 'retreat' &&
          s.victoryMode !== 'breakthrough' &&
          (s.stance === 'defend' || enemyNearTrench)
        ) {
          u.facing = 1;
          u.isMoving = false;
          if (canFireNow && target && targetDist <= effectiveRange && meetsMinRange) {
            if (u.attackTimer <= 0 && u.reloadTimer <= 0) {
              this.fireUnitWeapon(u, target, false);
              if (Math.random() < 0.25) this.popTraitBubble(u, u.traitDef.bubble, u.traitDef.color);
            }
          }
          continue;
        }
      }

      if (target && targetDist <= effectiveRange && meetsMinRange) {
        if (u.type === 'mg' && u.mgState !== 'deployed') {
          u.facing = target.x >= u.x ? 1 : -1;
          u.isMoving = false;
          this.stepMgState(u, true, false, dt);
          continue;
        }
        if (canFireNow) {
          u.facing = target.x >= u.x ? 1 : -1;
          u.isMoving = false;
          if (u.attackTimer <= 0 && (u.reloadTimer <= 0 || isBayonetReady)) {
            this.fireUnitWeapon(u, target, false);
            if (u.traitDef && Math.random() < 0.18) {
              this.popTraitBubble(u, u.traitDef.bubble, u.traitDef.color);
            }
          }
          continue;
        }
      }

      // Determine march destination
      let destX = u.faction === 'ally' ? cfg.ENEMY_BUNKER_X : cfg.ALLY_BUNKER_X;
      const isTrenchAttackStage =
        !s.isEndless &&
        !s.isTutorial &&
        u.faction === 'ally' &&
        s.stance === 'attack' &&
        (s.victoryMode === 'capture_hold' || s.victoryMode === 'survive_timer');

      if (s.isEndless && u.faction === 'ally') {
        destX = this.getEndlessTrenchDestX(u);
      } else if (s.victoryMode === 'breakthrough' && u.faction === 'ally' && s.stance === 'attack') {
        // X-4 (Breakthrough): NEVER use trench echelon — all troops push straight across the extraction line!
        destX = (s.breakthroughLineX || cfg.ENEMY_BUNKER_X - 120) + 45;
      } else if (isTrenchAttackStage) {
        // X-1 (Capture & Hold) and X-2 (Survive Timer): deploy full Endless-style tiered echelon at frontmost trench!
        // In X-1, if an uncaptured flag lies further ahead of the frontmost trench, capture it first, then hold echelon!
        const trenches = s.trenches || [];
        const frontTrenchX =
          trenches.length > 0
            ? trenches[trenches.length - 1].x
            : s.flags.length > 0
            ? s.flags[s.flags.length - 1].x
            : cfg.ALLY_BUNKER_X + 1100;
        const unownedAhead =
          s.victoryMode === 'capture_hold'
            ? s.flags.filter((f) => f.owner !== 'ally' && f.x > frontTrenchX + 35)
            : [];
        if (unownedAhead.length > 0) {
          destX = unownedAhead[0].x;
        } else {
          destX = this.getAlignedTrenchPosition(u, frontTrenchX);
        }
      } else if (u.requiresTrench && targetTrench) {
        // Follow troops to the target trench and walk well inside it
        destX = targetTrench.x + Math.max(-22, Math.min(22, u.laneJitter * 0.45));
      } else if (u.traitDef && u.traitDef.aiMode === 'flag_zealot') {
        const unowned = s.flags.filter((f) => f.owner !== u.faction);
        if (unowned.length > 0) {
          unowned.sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x));
          destX = unowned[0].x;
          if (Math.abs(destX - u.x) < 160) this.popTraitBubble(u, u.traitDef.bubble, u.traitDef.color);
        }
      } else if (u.faction === 'ally' && s.stance === 'defend') {
        if (u.type === 'engineer' && s.allyBunker.hp < s.allyBunker.maxHp) {
          destX = cfg.ALLY_BUNKER_X + 75;
        } else {
          // Align defend line on the nearest defended trench/rally point so long-range support
          // naturally echelons BEHIND the trench with aligned max-range kill-zone!
          let anchorX = s.defendX !== null ? s.defendX : null;
          if (anchorX === null) {
            const ownedFlags = s.flags.filter((f) => f.owner === 'ally');
            anchorX = ownedFlags.length > 0 ? ownedFlags[ownedFlags.length - 1].x : cfg.ALLY_BUNKER_X + 340;
          }
          const nearTrench = (s.trenches || []).find((t) => Math.abs(t.x - anchorX) <= 130);
          destX = this.getAlignedTrenchPosition(u, nearTrench ? nearTrench.x : anchorX);
        }
      } else if (u.type === 'engineer') {
        // Engineers prioritize capturing nearest unowned flag
        const unowned = s.flags.filter((f) => f.owner !== u.faction);
        if (unowned.length > 0) {
          unowned.sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x));
          destX = unowned[0].x;
        }
      }

      const delta = destX - u.x;
      const defaultDir = u.faction === 'ally' ? 1 : -1;
      const moveThresh = u.type === 'mg' && u.mgState !== 'mobile' ? 46 : u.isSettled ? 32 : 12;
      if (Math.abs(delta) > moveThresh) {
        u.isSettled = false;
        if (u.type === 'mg' && u.mgState !== 'mobile') {
          u.isMoving = false;
          this.stepMgState(u, false, true, dt);
          continue;
        }
        // Anti-flip sidestep: only turn around for real marches (> 28px); tiny adjustments sidestep facing the enemy!
        u.facing = Math.abs(delta) > 28 ? (delta > 0 ? 1 : -1) : defaultDir;
        u.x += Math.sign(delta) * moveSpeed * dt;
        u.isMoving = true;
      } else {
        u.isSettled = true;
        u.facing = defaultDir;
        u.isMoving = false;
        if (u.type === 'mg' && u.mgState !== 'deployed') {
          // Proactively deploy when settled at defensive position so MG is ready to fire!
          this.stepMgState(u, true, false, dt);
        }
      }
    }

    // Remove dead units
    for (let i = s.units.length - 1; i >= 0; i--) {
      const u = s.units[i];
      if (u.hp <= 0) {
        if (u.id === s.controlledUnitId) {
          this.releaseControl();
        }
        if (u.faction === 'ally') {
          if (u.namedVetId) {
            this.handleNamedVeteranDown(u);
          }
          // Survivor guilt PTSD shock on nearby Named Veterans
          for (const ally of s.units) {
            if (ally.faction === 'ally' && ally.id !== u.id && ally.hp > 0 && ally.namedVetPtsd && ally.namedVetPtsd.includes('survivor_guilt') && Math.abs(ally.x - u.x) <= 170) {
              this.addUnitStress(ally, 18, 'ally_death');
            }
          }
        }
        if (u.faction === 'enemy') {
          s.stats.kills++;
          if (s.isEndless) {
            this.addEndlessPassStat('totalKills', 1);
            const atk = u.lastAttackerType;
            if (atk === 'rifleman') this.addEndlessPassStat('rifleKills', 1);
            else if (atk === 'assault') this.addEndlessPassStat('assaultKills', 1);
            else if (atk === 'sniper') this.addEndlessPassStat('sniperKills', 1);
            else if (atk === 'mg' || atk === 'mortar' || atk === 'flamethrower' || atk === 'bazooka' || atk === 'tank') {
              this.addEndlessPassStat('heavyKills', 1);
            }
          }
          if (u.isHvt) {
            s.objectiveHvtKilled = (s.objectiveHvtKilled || 0) + 1;
            // If HVT #1 dies early, accelerate HVT #2 arrival to 3s later!
            if (s.objectiveHvtSpawned < ((s.victoryCfg && s.victoryCfg.hvtTarget) || 2)) {
              s.objectiveHvtNextAt = Math.min(s.objectiveHvtNextAt || s.time + 3, s.time + 3.2);
            }
            s.floatingTexts.push({
              x: u.x,
              y: s.groundY + u.zOffset - 62,
              text: `🎯 斬首成功 (${s.objectiveHvtKilled}/${(s.victoryCfg && s.victoryCfg.hvtTarget) || 2})！`,
              color: '#facc15',
              big: true,
              life: 1.6,
              maxLife: 1.6,
            });
            this.sound.playWhistle();
          }
          if (s.isEndless && s.rogueMods && s.rogueMods.killMortarEvery > 0) {
            s.rogueKillCounter = (s.rogueKillCounter || 0) + 1;
            if (s.rogueKillCounter >= s.rogueMods.killMortarEvery) {
              s.rogueKillCounter = 0;
              const dropX = Math.max(300, Math.min(cfg.WORLD_WIDTH - 140, u.x));
              for (let m = 0; m < 3; m++) {
                s.artilleryMarkers.push({
                  x: dropX + (m - 1) * 55,
                  ttl: 0.45 + m * 0.16,
                  fired: false,
                  faction: 'ally',
                });
              }
              this.onStateChange('toast', '☄️ 【殺敵呼叫】自動迫擊砲齊射覆蓋敵陣！');
            }
          }
          if (u.isBoss) {
            if (s.activeBossId === u.id) s.activeBossId = null;
            const bounty = u.bountyGold || 130;
            s.gold = Math.min(cfg.MAX_GOLD, s.gold + bounty);
            this.saveData.medals = (this.saveData.medals || 0) + 1;
            s.bossMedalsEarned = (s.bossMedalsEarned || 0) + 1;
            this.persistSave();
            s.shake = Math.max(s.shake, 14);
            this.sound.playExplosion(true);
            this.onStateChange('toast', `🏆 擊破敵軍頭目「${u.name}」！賞金 ★${bounty} ＋ 🎖️1 勳章！`);
          }
          if (u.lastAttackerType) {
            s.stats.killsByType[u.lastAttackerType] = (s.stats.killsByType[u.lastAttackerType] || 0) + 1;
            this.addBattleXp(u.lastAttackerType, u.isBoss ? 80 : u.type === 'tank' ? 40 : 18);
          }
          if (u.lastAttackerId) {
            const killer = s.units.find((a) => a.id === u.lastAttackerId);
            if (killer) {
              killer.battleKills = (killer.battleKills || 0) + 1;
              if (killer.type === 'sniper' && killer.vetSpec === 'cold_killer' && killer.magSize > 0) {
                killer.ammo = Math.min(killer.magSize, killer.ammo + 1);
                if (killer.reloadTimer > 0) killer.reloadTimer = 0;
              }
              if (officers.some((o) => o.faction === 'ally' && Math.abs(o.x - killer.x) <= o.auraRadius)) {
                this.addBattleXp('officer', 8);
              }
              // Dimension 3 (SSR Signature Kill Burst Particles!)
              if (
                killer.skinId &&
                window.WWIIStick.SkinRenderer &&
                window.WWIIStick.SkinRenderer.isSsrSkin(killer.skinId)
              ) {
                const killColors = {
                  white_death: ['#bae6fd', '#e0f2fe', '#ffffff'],
                  soviet_ptrd: ['#facc15', '#f97316', '#fef08a'],
                  sas_phantom: ['#22d3ee', '#0f172a', '#e2e8f0'],
                  ija_elite: ['#f87171', '#fecdd3', '#ffffff'],
                  soviet_ppsh: ['#ef4444', '#fb923c', '#fde047'],
                  ger_officer: ['#facc15', '#fef08a', '#cbd5e1'],
                  obsidian_flamer: ['#38bdf8', '#f97316', '#fde047'],
                  scottish_piper: ['#facc15', '#4ade80', '#fef08a'],
                  ger_tiger_007: ['#facc15', '#f97316', '#ffffff'],
                };
                const palette = killColors[killer.skinId] || ['#facc15', '#ffffff'];
                for (let kp = 0; kp < 10; kp++) {
                  const ang = (kp / 10) * Math.PI * 2 + Math.random() * 0.4;
                  const spd = 45 + Math.random() * 95;
                  s.particles.push({
                    x: u.x,
                    y: s.groundY + u.zOffset - 22,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 45,
                    life: 0.42 + Math.random() * 0.25,
                    maxLife: 0.67,
                    size: 2.6 + Math.random() * 2.2,
                    color: palette[kp % palette.length],
                    gravity: killer.skinId === 'white_death' ? 40 : 190,
                  });
                }
              }
            }
          }
        } else {
          s.stats.losses++;
          // Witnessing a buddy fall in combat spikes stress for nearby allied infantry!
          for (const buddy of s.units) {
            if (buddy.faction === 'ally' && buddy.id !== u.id && buddy.type !== 'tank' && buddy.hp > 0) {
              if (Math.abs(buddy.x - u.x) <= 115) {
                this.addUnitStress(buddy, 18, 'ally_death');
              }
            }
          }
        }

        this.spawnExplosionParticles(u.x, s.groundY + u.zOffset - 22, u.type === 'tank' ? 24 : 10, u.type === 'tank');
        if (u.type === 'flamethrower') {
          // Fuel tank explosion on death (damages nearby enemies, no friendly fire)
          const blastMult = u.isBoss ? 1.7 : u.vetSpec === 'heavy_suit' ? 1.45 : 1;
          this.triggerSplash({
            type: 'shell',
            faction: u.faction,
            attackerType: u.faction === 'ally' ? 'flamethrower' : null,
            attackerId: u.id,
            x: u.x,
            y: s.groundY + u.zOffset - 22,
            z: u.zOffset,
            damage: Math.round(65 * blastMult),
            splashRadius: Math.round(78 * blastMult),
            antiArmorMult: 1,
            knockback: 85,
          });
        }
        if (u.type === 'tank') {
          this.sound.playExplosion(true);
          s.shake = Math.max(s.shake, 10);
          s.wrecks.push({
            x: u.x,
            zOffset: u.zOffset,
            faction: u.faction,
            facing: u.facing,
            ttl: 12,
            maxTtl: 12,
            smokeTimer: 0,
          });
        } else {
          const isBlast = u.lastHitType === 'blast' || Math.abs(u.vxKnock) > 65;
          const isHeadshot = !isBlast && (u.lastHitType === 'crit' || Math.random() < 0.35);
          const deathType = isBlast ? 'blast' : isHeadshot ? 'headshot' : 'kneel';
          const fallDir = u.vxKnock !== 0 ? Math.sign(u.vxKnock) : -u.facing;

          s.corpses.push({
            x: u.x,
            yOffset: 0,
            zOffset: u.zOffset,
            vx: isBlast ? fallDir * (90 + Math.random() * 80) : 0,
            vy: isBlast ? -(140 + Math.random() * 90) : 0,
            rot: 0,
            vRot: isBlast ? fallDir * (7 + Math.random() * 5) : 0,
            type: u.type,
            faction: u.faction,
            facing: u.facing,
            deathType,
            hasHelmet: !isHeadshot && !isBlast,
            fallDir,
            fallProgress: 0,
            ttl: 2.3,
            maxTtl: 2.3,
          });

          // Flying helmet on headshot or blast!
          if (isHeadshot || isBlast) {
            s.helmets.push({
              x: u.x,
              yOffset: -42,
              zOffset: u.zOffset,
              vx: fallDir * (45 + Math.random() * 75) + (Math.random() - 0.5) * 30,
              vy: -(110 + Math.random() * 85),
              rot: 0,
              vRot: fallDir * (9 + Math.random() * 8),
              faction: u.faction,
              facing: u.facing,
              ttl: 2.5,
            });
          }
        }
        s.units.splice(i, 1);
      }
    }

    // Ordered Soft Unit Spacing:
    // minX (18) & minZ (11) are strictly smaller than formation grid spacing (26x16),
    // and anchored/settled/firing units are NEVER pushed horizontally (eliminates all jitter)!
    const minX = 18;
    const minZ = 11;
    const len = s.units.length;
    for (let i = 0; i < len; i++) {
      const a = s.units[i];
      if (a.type === 'tank' || a.yOffset < -2 || a.id === s.controlledUnitId) continue;
      for (let j = i + 1; j < len; j++) {
        const b = s.units[j];
        if (b.faction !== a.faction || b.type === 'tank' || b.yOffset < -2 || b.id === s.controlledUnitId) continue;
        const dx = b.x - a.x;
        const dz = (b.zOffset || 24) - (a.zOffset || 24);
        if (Math.abs(dx) < minX && Math.abs(dz) < minZ) {
          const aAnchored = a.inTrench || a.isSettled || (!a.isMoving && (a.shootAnim || 0) > 0) || (a.type === 'mg' && a.mgState !== 'mobile');
          const bAnchored = b.inTrench || b.isSettled || (!b.isMoving && (b.shootAnim || 0) > 0) || (b.type === 'mg' && b.mgState !== 'mobile');
          const pushDirX = dx === 0 ? (a.id < b.id ? 1 : -1) : Math.sign(dx);
          const pushX = ((minX - Math.abs(dx)) * 1.1) * dt;
          if (!aAnchored) a.x = Math.max(cfg.ALLY_BUNKER_X + 35, Math.min(cfg.ENEMY_BUNKER_X - 35, a.x - pushDirX * pushX));
          if (!bAnchored) b.x = Math.max(cfg.ALLY_BUNKER_X + 35, Math.min(cfg.ENEMY_BUNKER_X - 35, b.x + pushDirX * pushX));
          const pushDirZ = dz === 0 ? (a.id < b.id ? 1 : -1) : Math.sign(dz);
          const pushZ = ((minZ - Math.abs(dz)) * 1.0) * dt;
          if (!aAnchored) {
            a.zOffset = Math.max(12, Math.min(76, (a.zOffset || 24) - pushDirZ * pushZ));
          }
          if (!bAnchored) {
            b.zOffset = Math.max(12, Math.min(76, (b.zOffset || 24) + pushDirZ * pushZ));
          }
        }
      }
    }
  }

  stepMgState(u, wantDeploy, wantMove, dt) {
    if (!u || u.type !== 'mg') return;
    if (u.mgDeployProgress === undefined) u.mgDeployProgress = 0;
    if (!u.mgState) u.mgState = 'mobile';

    if (wantMove) {
      if (u.mgState === 'deployed' || u.mgState === 'deploying') {
        u.mgState = 'packing';
      }
    } else if (wantDeploy) {
      if (u.mgState === 'mobile' || u.mgState === 'packing') {
        u.mgState = 'deploying';
      }
    }

    const prevProg = u.mgDeployProgress;
    if (u.mgState === 'deploying') {
      const deploySec = u.mgDeployTime || 3.0;
      u.mgDeployProgress = Math.min(1, u.mgDeployProgress + dt / deploySec);
      // Small dust puff when tripod/bipod plants into the dirt
      if (prevProg < 0.38 && u.mgDeployProgress >= 0.38 && this.state && this.state.particles) {
        for (let k = 0; k < 4; k++) {
          this.state.particles.push({
            x: u.x + u.facing * 14 + (Math.random() - 0.5) * 12,
            y: (this.state.groundY || 320) + (u.zOffset || 24) - 4,
            vx: (Math.random() - 0.5) * 35,
            vy: -18 - Math.random() * 22,
            size: 2.5 + Math.random() * 2,
            color: 'rgba(180, 165, 130, 0.72)',
            life: 0.32,
            maxLife: 0.32,
          });
        }
      }
      if (u.mgDeployProgress >= 1) {
        u.mgDeployProgress = 1;
        u.mgState = 'deployed';
        if (this.sound && this.sound.playReloadClick) this.sound.playReloadClick();
      }
    } else if (u.mgState === 'packing') {
      const packSec = u.mgPackTime || 1.0;
      u.mgDeployProgress = Math.max(0, u.mgDeployProgress - dt / packSec);
      if (u.mgDeployProgress <= 0) {
        u.mgDeployProgress = 0;
        u.mgState = 'mobile';
      }
    }
  }

  updateControlledUnit(u, dt) {
    let moveX = 0;
    let moveZ = 0;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveZ += 1;

    const wantsMove = moveX !== 0 || moveZ !== 0;
    const wantsFire = this.isMouseFiring || !!this.keys['Space'];

    if (u.type === 'mg') {
      if (wantsMove) {
        if (u.mgState !== 'mobile') {
          u.isMoving = false;
          this.stepMgState(u, false, true, dt);
        } else {
          if (moveX !== 0) {
            u.facing = moveX;
            u.x += moveX * u.speed * 1.12 * dt;
          }
          if (moveZ !== 0) {
            u.zOffset = Math.max(12, Math.min(76, (u.zOffset || 24) + moveZ * u.speed * 0.72 * dt));
          }
          u.isMoving = true;
        }
      } else {
        u.isMoving = false;
        if (wantsFire || u.mgState === 'deploying') {
          this.stepMgState(u, true, false, dt);
        } else if (u.mgState === 'packing') {
          this.stepMgState(u, false, true, dt);
        }
      }
    } else if (wantsMove) {
      if (moveX !== 0) {
        u.facing = moveX;
        u.x += moveX * u.speed * 1.12 * dt;
      }
      if (moveZ !== 0) {
        const minZ = u.type === 'tank' ? 18 : 12;
        const maxZ = u.type === 'tank' ? 66 : 76;
        u.zOffset = Math.max(minZ, Math.min(maxZ, (u.zOffset || 24) + moveZ * u.speed * 0.72 * dt));
      }
      u.isMoving = true;
    } else {
      u.isMoving = false;
    }

    // Track cursor for weapon pitch (aimAngle) & facing when stationary
    if (this.state.mouseScreenX !== null && this.state.mouseScreenY !== null) {
      const wp = this.screenToWorld(this.state.mouseScreenX, this.state.mouseScreenY);
      const wx = wp.x;
      const wy = wp.y;
      if (moveX === 0 && Math.abs(wx - u.x) > 8) {
        u.facing = wx >= u.x ? 1 : -1;
      }
      const shoulderY = this.state.groundY + u.zOffset - (u.inTrench ? 22 : 34);
      const localDx = Math.max(12, (wx - u.x) * u.facing);
      const localDy = wy - shoulderY;
      const desiredAngle = Math.max(-0.65, Math.min(0.55, Math.atan2(localDy, localDx)));
      u.aimAngle += (desiredAngle - (u.aimAngle || 0)) * Math.min(1, dt * 16);
    }

    if (this.isMouseFiring) {
      const rect = this.canvas.getBoundingClientRect();
      const wp = this.screenToWorld(this.mouseClientX - rect.left, this.mouseClientY - rect.top);
      this.manualFireControlledUnit(u, wp.x, wp.y);
    } else if (this.keys['Space']) {
      this.manualFireControlledUnit(u, u.x + u.facing * u.range, this.state.groundY + u.zOffset - 26);
    }
  }

  manualFireControlledUnit(u, targetX, targetY) {
    if (u.attackTimer > 0) return;
    u.facing = targetX >= u.x ? 1 : -1;
    if (u.isMoving && !this.canUnitRunAndGun(u)) {
      // Allow close-range bayonet/katana for rifleman even while moving; block ranged gun fire while moving!
      if (u.type !== 'rifleman') {
        const now = performance.now();
        if (!this._lastRunGunToast || now - this._lastRunGunToast > 1800) {
          this._lastRunGunToast = now;
          this.onStateChange('toast', '⚠️ 除衝鋒槍外，開火必須先停下腳步站穩！');
        }
        return;
      }
    }
    this.fireUnitWeapon(u, { kind: 'point', x: targetX, y: targetY }, true);
  }

  performMedicHeal(u, patient, isManual) {
    const s = this.state;
    u.attackTimer = u.attackCooldown * (isManual ? 0.82 : 1);
    u.shootAnim = 0.9;
    const healVal = Math.round(u.healAmount * (isManual ? 1.2 : 1));
    const applyOne = (targetUnit, amount, isSplash = false) => {
      const beforeHp = targetUnit.hp;
      targetUnit.hp = Math.min(targetUnit.maxHp, targetUnit.hp + amount);
      const healed = Math.max(0, targetUnit.hp - beforeHp);
      if (healed > 0) targetUnit.wasHealedByMedic = true;
      if (s.isEndless && u.faction === 'ally' && healed > 0) {
        this.addEndlessPassStat('healTotal', healed);
      }
      targetUnit.suppressedTimer = 0;
      targetUnit.burnTimer = 0;
      // Balanced WWII PIES Frontline Intervention: moderate stress relief (-12 primary / -6 splash)
      if (targetUnit.type !== 'tank') {
        const triageMult = u.faction === 'ally' ? 1 + this.getTechLevel('triage_med') * 0.2 : 1;
        const combatPsychLvl = u.faction === 'ally' ? this.getTechLevel('combat_psych') : 0;
        const baseRelief = (isSplash ? 6 : 12) * triageMult + combatPsychLvl * 8;
        targetUnit.stress = Math.max(0, (targetUnit.stress || 0) - baseRelief);
        const canCureAll = combatPsychLvl > 0;
        if (
          !isSplash &&
          targetUnit.breakdownState &&
          (canCureAll ||
            targetUnit.breakdownState === 'freeze' ||
            targetUnit.breakdownState === 'panic' ||
            targetUnit.breakdownState === 'shell_cower' ||
            targetUnit.breakdownState === 'compulsive_reload')
        ) {
          if (targetUnit.breakdownState !== 'cold_focus' && targetUnit.breakdownState !== 'heroic_shield') {
            targetUnit.breakdownState = null;
            targetUnit.breakdownTimer = 0;
          }
        }
      }
      if (u.vetSpec === 'adrenaline') {
        targetUnit.adrenalineTimer = 4.0;
      }
      s.floatingTexts.push({
        x: targetUnit.x,
        y: s.groundY + targetUnit.zOffset - 58,
        text: u.vetSpec === 'adrenaline' ? `+${amount} ⚡` : `+${amount}`,
        color: u.vetSpec === 'adrenaline' ? '#bef264' : '#4ade80',
        big: isManual,
        life: 0.75,
        maxLife: 0.75,
      });
    };

    applyOne(patient, healVal);

    if (u.vetSpec2 === 't2_combat_doc' && u.hp < u.maxHp) {
      const selfHeal = Math.max(1, Math.round(healVal * 0.4));
      u.hp = Math.min(u.maxHp, u.hp + selfHeal);
    }

    if (u.vetSpec === 'group_heal') {
      const splashHeal = Math.max(1, Math.round(healVal * 0.5));
      for (const ally of s.units) {
        if (ally.faction !== u.faction || ally.type === 'tank' || ally.id === patient.id) continue;
        if (Math.abs(ally.x - patient.x) <= 75 && ally.hp < ally.maxHp) {
          applyOne(ally, splashHeal, true);
        }
      }
    }

    if (u.faction === 'ally') {
      this.addBattleXp('medic', 10);
    }
    this.sound.playHeal();
  }

  fireUnitWeapon(u, target, isManual) {
    const s = this.state;
    if (u.psyopStunTimer > 0) return;
    const attackerType = u.faction === 'ally' ? u.type : null;

    // Manual Medic healing: heal lowest-HP friendly infantry in range (or self) & clear debuffs
    if (u.projectileType === 'heal') {
      let patient = null;
      let lowestRatio = 0.999;
      for (const ally of s.units) {
        if (ally.faction !== u.faction || ally.type === 'tank') continue;
        if (Math.abs(ally.x - u.x) <= u.range + 25 && ally.hp < ally.maxHp) {
          const ratio = ally.hp / ally.maxHp;
          if (ratio < lowestRatio) {
            lowestRatio = ratio;
            patient = ally;
          }
        }
      }
      if (!patient) {
        if (isManual) {
          u.attackTimer = 0.35;
          this.onStateChange('toast', '🩺 附近沒有受傷的友軍步兵需要治療！');
        }
        return;
      }
      this.performMedicHeal(u, patient, isManual);
      return;
    }

    // Close-range Bayonet Thrust for Rifleman (works even while reloading & in manual mode!)
    if (u.type === 'rifleman') {
      let bayonetTarget = null;
      if (target.kind === 'unit' && Math.abs(target.x - u.x) <= 58) {
        bayonetTarget = target.ref;
      } else if (isManual) {
        const enemyFaction = u.faction === 'ally' ? 'enemy' : 'ally';
        let bestDist = 58;
        for (const other of s.units) {
          if (other.faction !== enemyFaction || other.yOffset < -20) continue;
          const dx = (other.x - u.x) * u.facing;
          if (dx >= -12 && dx <= bestDist) {
            bestDist = dx;
            bayonetTarget = other;
          }
        }
      }
      if (bayonetTarget) {
        const isCharge = u.vetSpec === 'bayonet_charge';
        u.attackTimer = 0.65 * (isManual ? 0.8 : 1);
        u.bayonetAnim = 1.0;
        u.x += u.facing * 6;
        if (u.skinId === 'ija_elite') {
          const step = u.katanaComboStep === undefined ? 0 : (u.katanaComboStep + 1) % 3;
          u.katanaComboStep = step;
          u.katanaSlashAnim = 1.0;
          u.katanaDrawnTimer = 2.4;
          if (this.sound && this.sound.playKatanaSlash) this.sound.playKatanaSlash();
          else this.sound.playBayonet();
          if (s.slashArcs) {
            s.slashArcs.push({
              x: u.x + u.facing * 26,
              y: s.groundY + u.zOffset - 28,
              facing: u.facing,
              step,
              life: 0.26,
              maxLife: 0.26,
            });
          }
        } else {
          this.sound.playBayonet();
        }
        const bayDmg =
          34 *
          (isCharge ? 1.65 : 1) *
          (isManual ? 1.2 : 1) *
          (u.techMeleeMult || 1) *
          (1 + (u.combinedArmsLvl || 0) * 0.07);
        const bayKnock = (isCharge ? 95 : 55) * u.facing;
        const bayAntiArmor = u.bayonetWaveActive ? 1.65 : 1;
        this.applyDamageToUnit(bayonetTarget, bayDmg, bayAntiArmor, bayKnock, false, false, 0, attackerType, u.id);
        return;
      }
    }

    if (u.reloadTimer > 0) return;
    if (u.isMoving && !this.canUnitRunAndGun(u)) {
      if (isManual) {
        const now = performance.now();
        if (!this._lastRunGunToast || now - this._lastRunGunToast > 1800) {
          this._lastRunGunToast = now;
          this.onStateChange('toast', '⚠️ 除衝鋒槍外，開火必須先停下腳步站穩！');
        }
      }
      return;
    }
    if (u.type === 'mg' && u.mgState !== 'deployed') {
      if (u.mgState !== 'deploying') u.mgState = 'deploying';
      if (isManual) {
        const now = performance.now();
        if (!this._lastMgDeployToast || now - this._lastMgDeployToast > 2200) {
          this._lastMgDeployToast = now;
          this.onStateChange('toast', '⚙️ 重機槍正在架設中（需 3 秒），完成後自動開火！');
        }
      }
      return;
    }
    if (u.requiresTrench && !u.inTrench) {
      if (isManual) {
        u.attackTimer = 0.35;
        this.onStateChange('toast', '⚠️ 重機槍兵必須進入塹壕才能架槍開火！');
      }
      return;
    }
    if (u.minRange && Math.abs(target.x - u.x) < u.minRange) {
      if (isManual) {
        u.attackTimer = 0.35;
        this.onStateChange('toast', '⚠️ 目標距離過近，迫擊砲無法開火！');
      }
      return;
    }
    const cdMult = isManual ? 0.78 : 1;
    let dmg = u.damage * (isManual ? 1.2 : 1) * (u.moraleDmgMult || 1) * (1 + (u.combinedArmsLvl || 0) * 0.07);
    let isCrit = false;

    if (u.type === 'flamethrower' && s.level.flameBonusMult) {
      dmg *= s.level.flameBonusMult;
    }
    if (u.type === 'tank' && s.level.tankDamageMult) {
      dmg *= s.level.tankDamageMult;
    }

    const sniperCritChance =
      (isManual ? 0.45 : 0.15) +
      (u.vetSpec === 'cold_killer' ? 0.18 : 0) +
      (s.level.sniperCritBonus || 0);
    if (u.type === 'sniper' && Math.random() < sniperCritChance) {
      dmg *= u.vetSpec2 === 't2_headhunter' ? 2.35 : 1.75;
      isCrit = true;
    } else if (u.type === 'assault' && s.level.assaultCritBonus && Math.random() < s.level.assaultCritBonus) {
      dmg *= 1.65;
      isCrit = true;
    } else if (u.type === 'rifleman' && u.vetSpec2 === 't2_garand_ace' && Math.random() < 0.25) {
      dmg *= 1.65;
      isCrit = true;
    } else if (u.faction === 'ally' && s.flareTimer > 0 && Math.random() < 0.15) {
      dmg *= 1.5;
      isCrit = true;
    }

    u.attackTimer = u.attackCooldown * cdMult;
    u.fireFlash = u.skinId === 'white_death' ? 0.025 : 0.12;
    u.shootAnim = 1.0;
    if (u.skinId === 'ija_elite') {
      u.boltAnim = 1.0;
      u.katanaDrawnTimer = 0; // Sheathe katana immediately when switching to Type 38 Arisaka rifle!
    } else if (u.skinId === 'white_death') {
      u.boltAnim = 1.0;
      // Simo Hayha snow-packing technique: subtle snow mist puff instead of bright muzzle flash
      for (let k = 0; k < 4; k++) {
        s.particles.push({
          x: u.x + u.facing * 28,
          y: s.groundY + u.zOffset - (u.inTrench ? 20 : 24),
          vx: u.facing * (25 + Math.random() * 30),
          vy: -12 - Math.random() * 18,
          size: 2.5 + Math.random() * 2,
          color: isCrit ? 'rgba(56, 189, 248, 0.85)' : 'rgba(224, 242, 254, 0.72)',
          life: 0.35,
          maxLife: 0.35,
        });
      }
    }
    this.sound.playShoot(u.type || u.projectileType);

    // Consume ammo & trigger reload when empty
    if (u.magSize > 0) {
      u.ammo--;
      if (u.ammo <= 0) {
        u.reloadTimer = u.reloadTime;
        if (u.type === 'rifleman' && u.skinId !== 'ija_elite') {
          this.sound.playGarandPing();
          // Eject iconic M1 Garand metallic en-bloc clip
          s.particles.push({
            x: u.x + u.facing * 8,
            y: s.groundY + u.zOffset - 36,
            vx: -u.facing * 25 + (Math.random() - 0.5) * 20,
            vy: -135,
            size: 2.6,
            color: '#d1d5db',
            life: 0.55,
            maxLife: 0.55,
          });
        }
      }
    }

    // Eject brass shell casing + lingering muzzle gunsmoke
    if (u.type === 'rifleman' || u.type === 'assault' || u.type === 'sniper' || u.type === 'mg') {
      s.particles.push({
        x: u.x + u.facing * 6,
        y: s.groundY + u.zOffset - 32,
        vx: -u.facing * (35 + Math.random() * 35),
        vy: -75 - Math.random() * 45,
        size: 1.8,
        color: '#eab308',
        life: 0.42,
        maxLife: 0.42,
      });
      // Lingering muzzle gunsmoke puff
      s.particles.push({
        x: u.x + u.facing * 26,
        y: s.groundY + u.zOffset - (u.inTrench ? 22 : 30),
        vx: u.facing * (18 + Math.random() * 16),
        vy: -16 - Math.random() * 14,
        size: 3.5 + Math.random() * 2.5,
        color: 'rgba(205, 205, 200, 0.35)',
        life: 0.48,
        maxLife: 0.48,
        float: true,
      });
    } else if (u.type === 'tank') {
      // Heavy cannon muzzle smoke burst
      for (let k = 0; k < 6; k++) {
        s.particles.push({
          x: u.x + u.facing * 56,
          y: s.groundY + u.zOffset - 42,
          vx: u.facing * (45 + Math.random() * 65),
          vy: (Math.random() - 0.6) * 45,
          size: 5 + Math.random() * 4,
          color: 'rgba(180, 175, 165, 0.48)',
          life: 0.7,
          maxLife: 0.7,
          float: true,
        });
      }
    } else if (u.type === 'bazooka') {
      for (let k = 0; k < 5; k++) {
        s.particles.push({
          x: u.x - u.facing * 18,
          y: s.groundY + u.zOffset - 35,
          vx: -u.facing * (70 + Math.random() * 70),
          vy: (Math.random() - 0.5) * 40,
          size: 4 + Math.random() * 3,
          color: '#9ca3af',
          life: 0.35,
          maxLife: 0.35,
        });
      }
    }

    if (u.projectileType === 'melee') {
      if (target.kind === 'unit') {
        this.applyDamageToUnit(target.ref, dmg, 1, 15 * u.facing, isCrit, false, 0, attackerType, u.id);
      } else if (target.kind === 'bunker') {
        this.applyDamageToBunker(target.ref, dmg, 1, attackerType);
      } else if (isManual) {
        // Manual engineer melee swing: hit nearest enemy in melee range, or repair damaged ally bunker
        const enemyFaction = u.faction === 'ally' ? 'enemy' : 'ally';
        const enemyBunker = u.faction === 'ally' ? s.enemyBunker : s.allyBunker;
        let hitEnemy = null;
        let bestDist = u.range + 24;
        for (const other of s.units) {
          if (other.faction !== enemyFaction || other.yOffset < -20) continue;
          const d = Math.abs(other.x - u.x);
          if (d <= bestDist) {
            bestDist = d;
            hitEnemy = other;
          }
        }
        if (hitEnemy) {
          this.applyDamageToUnit(hitEnemy, dmg, 1, 18 * u.facing, isCrit, false, 0, attackerType, u.id);
        } else if (Math.abs(enemyBunker.x - u.x) <= u.range + 65) {
          this.applyDamageToBunker(enemyBunker, dmg, 1, attackerType);
        } else if (
          u.faction === 'ally' &&
          s.allyBunker.hp < s.allyBunker.maxHp &&
          Math.abs(u.x - s.allyBunker.x) < 120
        ) {
          const rep = Math.round(u.repairPerSec * 0.9);
          s.allyBunker.hp = Math.min(s.allyBunker.maxHp, s.allyBunker.hp + rep);
          s.repairXpAccum = (s.repairXpAccum || 0) + rep;
          if (s.repairXpAccum >= 60) {
            s.repairXpAccum -= 60;
            this.addBattleXp('engineer', 12);
          }
          if (u.vetSpec === 'fortress_eng') s.fortressBoostTimer = 1.2;
          s.floatingTexts.push({
            x: s.allyBunker.x,
            y: s.groundY - 96,
            text: `🔧 +${rep}`,
            color: '#4ade80',
            big: false,
            life: 0.7,
            maxLife: 0.7,
          });
        }
      }
      return;
    }

    if (u.projectileType === 'flame') {
      // Cone of flames ignoring trench & low-wall cover + applying burn DoT!
      const isNapalm = u.vetSpec === 'napalm';
      for (let k = 0; k < 5; k++) {
        s.particles.push({
          x: u.x + u.facing * 26,
          y: s.groundY + u.zOffset - 28,
          vx: u.facing * (145 + Math.random() * 110),
          vy: (Math.random() - 0.5) * 48,
          size: (isNapalm ? 5.5 : 4.5) + Math.random() * 4,
          color: k < 2 ? '#fef08a' : k < 4 ? '#f97316' : '#dc2626',
          life: 0.32 + Math.random() * 0.12,
          maxLife: 0.44,
          float: true,
        });
      }
      const enemyFaction = u.faction === 'ally' ? 'enemy' : 'ally';
      const enemyBunker = u.faction === 'ally' ? s.enemyBunker : s.allyBunker;
      for (const other of s.units) {
        if (other.faction !== enemyFaction) continue;
        const dx = (other.x - u.x) * u.facing;
        if (dx >= -10 && dx <= u.range + 12) {
          this.applyDamageToUnit(other, dmg, 1, 0, false, true, 0, attackerType, u.id);
          if (!other.isArmored && other.type !== 'flamethrower') {
            other.burnTimer = Math.max(other.burnTimer || 0, isNapalm ? 5.0 : 2.5);
            other.burnDmg = isNapalm ? 5.6 : 3.5;
          }
        }
      }
      if ((enemyBunker.x - u.x) * u.facing >= 0 && Math.abs(enemyBunker.x - u.x) <= u.range + 52) {
        this.applyDamageToBunker(enemyBunker, dmg, 1, attackerType);
      }
      return;
    }

    if (u.projectileType === 'mortar') {
      // High-arc parabolic mortar shell over trenches & cover! (Double barrage for Lv.5 t2_barrage!)
      const startX = u.x + u.facing * 14;
      const startY = s.groundY + u.zOffset - 28;
      const targetZ = target.ref && target.ref.zOffset !== undefined ? target.ref.zOffset : u.zOffset;
      const rawDist = target.x - u.x;
      const clampedDist = Math.sign(rawDist || u.facing) * Math.min(Math.abs(rawDist), u.range);
      const jitterScale = u.vetSpec === 'precision' ? 0.5 : 1;
      const shellCount = u.vetSpec2 === 't2_barrage' ? 2 : 1;
      for (let sh = 0; sh < shellCount; sh++) {
        const offsetX = sh === 0 ? 0 : (Math.random() - 0.5) * 68;
        const destX = u.x + clampedDist + offsetX + (Math.random() - 0.5) * (isManual ? 25 : 70) * jitterScale;
        const destY = s.groundY + targetZ;
        const g = 460;
        const flightTime = 1.35 + sh * 0.16;
        s.projectiles.push({
          type: 'shell',
          faction: u.faction,
          attackerType,
          attackerId: u.id,
          x: startX,
          y: startY,
          z: u.zOffset,
          vz: (targetZ - u.zOffset) / flightTime,
          vx: (destX - startX) / flightTime,
          vy: (destY - startY - 0.5 * g * flightTime * flightTime) / flightTime,
          gravity: g,
          damage: dmg,
          splashRadius: u.splashRadius,
          antiArmorMult: 1.35,
          knockback: u.knockback,
          ignites: u.vetSpec2 === 't2_phosphorus',
          targetGround: true,
        });
      }
      return;
    }

    const startX = u.x + u.facing * (u.type === 'tank' ? 54 : 22);
    const startY = s.groundY + u.zOffset - (u.type === 'tank' ? 42 : u.inTrench ? 22 : 30);
    const targetZ = target.ref && target.ref.zOffset !== undefined ? target.ref.zOffset : u.zOffset;
    const ty = target.y !== undefined ? target.y : s.groundY + targetZ - 26;
    const baseAngle = Math.atan2(ty - startY, target.x - startX);
    const weatherSpread = (s.blizzardActive ? 1.65 : 1.0) * (s.sandstormActive ? 1.5 : 1.0);
    const blindSpread = u.breakdownState === 'blind_dump' ? 4.0 : 1.0;
    const spreadRad = u.spread * (isManual ? 0.45 : 1.0) * weatherSpread * blindSpread;
    const finalAngle = baseAngle + (Math.random() - 0.5) * 2 * spreadRad;
    const zJitter = (Math.random() - 0.5) * (isManual ? 10 : 28);

    const speedMap = {
      bullet: 760,
      smg: 720,
      sniper: 1180,
      rocket: 460,
      shell: 540,
    };
    const speed = speedMap[u.projectileType] || 700;
    const flightTime = Math.max(0.05, Math.hypot(target.x - startX, ty - startY) / speed);

    // Commando native/spec crit override
    let shotIsCrit = isCrit;
    let shotDmg = dmg;
    let effCrit = u.critChance || 0;
    if (u.faction === 'ally' && s.rogueMods && s.rogueMods.deadeyeStress) {
      const stacks = Math.floor((u.stress || 0) / 10);
      effCrit += stacks * 0.04;
      shotDmg = Math.round(shotDmg * (1 + stacks * 0.03));
    }
    if (!shotIsCrit && effCrit > 0 && Math.random() < effCrit) {
      shotIsCrit = true;
      shotDmg = Math.round(shotDmg * (u.critMult || 1.85));
    }

    const pellets = u.pelletCount || 1;
    for (let pi = 0; pi < pellets; pi++) {
      const fanOffset = pellets > 1 ? ((pi / (pellets - 1)) - 0.5) * spreadRad * 1.9 + (Math.random() - 0.5) * 0.05 : 0;
      const pelletAngle = pellets > 1 ? baseAngle + fanOffset : finalAngle;
      const pzJitter = pellets > 1 ? (Math.random() - 0.5) * 26 : zJitter;
      s.projectiles.push({
        type: u.projectileType,
        faction: u.faction,
        attackerType,
        attackerId: u.id,
        skinId: u.skinId || null,
        x: startX,
        y: startY,
        z: u.zOffset,
        vz: (targetZ + pzJitter - u.zOffset) / flightTime,
        vx: Math.cos(pelletAngle) * speed,
        vy: Math.sin(pelletAngle) * speed,
        damage: shotDmg,
        splashRadius: u.splashRadius,
        antiArmorMult: u.antiArmorMult,
        knockback: pellets > 1 ? Math.round((u.knockback || 42) * 0.45) : u.knockback,
        suppression: u.suppression || 0,
        ignoresCover: !!u.ignoresCover,
        ignites:
          u.vetSpec2 === 't2_incendiary_belt' ||
          u.vetSpec2 === 't2_thermobaric' ||
          u.vetSpec2 === 't2_dragons_breath',
        tandemArmor: u.vetSpec2 === 't2_tandem_warhead',
        marksTarget: !!u.markTarget,
        markMult: u.markBonusMult || 1.18,
        markDur: u.markBonusDur || 5.0,
        rearRaid: u.vetSpec2 === 't2_rear_raid',
        isCrit: shotIsCrit,
        distanceLeft: u.range * (pellets > 1 ? 1.15 : 1.4),
      });
    }
    if (u.skinId && this.sound && typeof this.sound.playSsrSkinSound === 'function') {
      this.sound.playSsrSkinSound(u.skinId, 'shoot');
    }
  }

  updateProjectiles(dt) {
    const s = this.state;
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const p = s.projectiles[i];
      const stepX = p.vx * dt;
      if (p.gravity) {
        p.vy += p.gravity * dt;
      }
      const stepY = p.vy * dt;
      p.x += stepX;
      p.y += stepY;
      if (p.vz) {
        p.z = (p.z || 0) + p.vz * dt;
      }
      if (p.distanceLeft !== undefined) {
        p.distanceLeft -= Math.hypot(stepX, stepY);
      }

      if (p.type === 'rocket' && Math.random() < 0.65) {
        s.particles.push({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 20,
          vy: -20 - Math.random() * 20,
          size: 3.5,
          color: '#9ca3af',
          life: 0.3,
          maxLife: 0.3,
        });
      }

      let hit = false;

      if (p.y >= s.groundY + (p.z || 0)) {
        hit = true;
        if (p.splashRadius <= 0) {
          // Dirt puff where missed bullet hits ground
          s.particles.push({
            x: p.x,
            y: p.y - 2,
            vx: (Math.random() - 0.5) * 35,
            vy: -25 - Math.random() * 25,
            size: 2.5,
            color: '#6b5e4c',
            life: 0.24,
            maxLife: 0.24,
          });
        }
      } else if (!p.targetGround) {
        const enemyFaction = p.faction === 'ally' ? 'enemy' : 'ally';
        const enemyBunker = p.faction === 'ally' ? s.enemyBunker : s.allyBunker;

        // Check enemy units (accounting for 2.5D z depth)
        for (const u of s.units) {
          if (u.faction !== enemyFaction) continue;
          const hitW = u.type === 'tank' ? 42 : 13;
          const hitH = u.type === 'tank' ? 48 : 48;
          const unitTop = s.groundY + u.zOffset + u.yOffset - hitH;
          const unitBot = s.groundY + u.zOffset + u.yOffset + 4;
          const zDiff = p.z !== undefined ? Math.abs(p.z - u.zOffset) : 0;
          if (Math.abs(p.x - u.x) <= hitW && p.y >= unitTop && p.y <= unitBot && zDiff <= (u.type === 'tank' ? 28 : 20)) {
            if (p.splashRadius <= 0) {
              let hitDmg = p.damage;
              if (
                p.rearRaid &&
                (u.type === 'sniper' || u.type === 'mortar' || u.type === 'medic' || u.type === 'officer' || u.type === 'bugler' || u.type === 'radio_op')
              ) {
                hitDmg *= 1.45;
              }
              this.applyDamageToUnit(
                u,
                hitDmg,
                p.antiArmorMult,
                p.knockback * Math.sign(p.vx),
                p.isCrit,
                !!p.ignoresCover,
                p.suppression || 0,
                p.attackerType || null,
                p.attackerId || null
              );
              if (p.marksTarget) {
                u.markedTimer = Math.max(u.markedTimer || 0, p.markDur || 5.0);
                u.markedMult = Math.max(u.markedMult || 1, p.markMult || 1.18);
              }
              if (p.ignites && !u.isArmored && Math.random() < 0.35) {
                u.burnTimer = Math.max(u.burnTimer || 0, 2.8);
              }
            }
            hit = true;
            break;
          }
        }

        // Check enemy bunker
        if (!hit && Math.abs(p.x - enemyBunker.x) <= 62 && p.y >= s.groundY - 88) {
          if (p.splashRadius <= 0) {
            this.applyDamageToBunker(enemyBunker, p.damage, p.antiArmorMult, p.attackerType || null);
          }
          hit = true;
        }
      }

      if (hit) {
        if (p.splashRadius > 0) {
          this.triggerSplash(p);
        }
        s.projectiles.splice(i, 1);
      } else if (
        p.x < 0 ||
        p.x > window.WWIIStick.CONFIG.WORLD_WIDTH ||
        (p.distanceLeft !== undefined && p.distanceLeft <= 0)
      ) {
        s.projectiles.splice(i, 1);
      }
    }
  }

  triggerSplash(p) {
    const s = this.state;
    const isNeutral = p.faction === 'neutral';
    const enemyFaction = p.faction === 'ally' ? 'enemy' : 'ally';
    const enemyBunker = p.faction === 'ally' ? s.enemyBunker : s.allyBunker;

    for (const u of s.units) {
      if (!isNeutral && u.faction !== enemyFaction) continue;
      const d = Math.abs(u.x - p.x);
      if (d <= p.splashRadius) {
        const falloff = 1 - (d / p.splashRadius) * 0.45;
        const kDir = u.x >= p.x ? 1 : -1;
        const tandemBonus = p.tandemArmor && (u.isArmored || u.isBoss) ? u.maxHp * 0.04 : 0;
        this.applyDamageToUnit(
          u,
          p.damage * falloff + tandemBonus,
          p.antiArmorMult,
          (p.knockback || 55) * kDir,
          false,
          true,
          0,
          p.attackerType || null,
          p.attackerId || null
        );
        if ((p.ignites || (p.faction === 'ally' && this.getTechLevel('scorched_earth') > 0)) && !u.isArmored) {
          u.burnTimer = Math.max(u.burnTimer || 0, 4.0);
        }
      }
    }

    // Explosives can shatter Caen low stone walls!
    for (const w of s.lowWalls) {
      if (w.hp > 0 && Math.abs(w.x - p.x) <= p.splashRadius + 24) {
        w.hp = Math.max(0, w.hp - p.damage);
      }
    }

    // Friendly artillery/mortar shockwave Active Heating: pushes calm nearby allies into the 30-80 sweet spot
    if (p.faction === 'ally' && (p.type === 'artillery' || p.type === 'shell')) {
      for (const ally of s.units) {
        if (ally.faction === 'ally' && ally.type !== 'tank' && Math.abs(ally.x - p.x) <= p.splashRadius + 85) {
          if ((ally.stress || 0) < 56) {
            ally.stress = Math.min(60, (ally.stress || 0) + 14);
          }
        }
      }
    }

    if (!isNeutral && Math.abs(enemyBunker.x - p.x) <= p.splashRadius + 55) {
      this.applyDamageToBunker(enemyBunker, p.damage, p.antiArmorMult, p.attackerType || null);
    }

    this.spawnExplosionParticles(p.x, Math.min(s.groundY + 65, p.y), 18, true);
    // Leave persistent scorched shell crater in battlefield mud
    s.craters.push({
      x: p.x,
      zOffset: Math.max(12, Math.min(72, p.z || 35)),
      r: p.type === 'artillery' || p.type === 'shell' ? 28 : 18,
    });
    if (s.craters.length > 26) s.craters.shift();
    this.sound.playExplosion(p.type === 'artillery' || p.type === 'shell');
    s.shake = Math.max(s.shake, p.type === 'artillery' ? 9.5 : 6);
    s.skyFlash = Math.max(s.skyFlash || 0, p.type === 'artillery' || p.type === 'shell' ? 0.92 : 0.45);
  }

  applyDamageToUnit(
    unit,
    rawDmg,
    antiArmorMult,
    knockVx,
    isCrit,
    isExplosive = false,
    suppression = 0,
    attackerType = null,
    attackerId = null
  ) {
    let dmg = rawDmg;
    // Commando ranged evasion dodge
    if (!isExplosive && unit.evasion > 0 && Math.random() < unit.evasion) {
      this.state.floatingTexts.push({
        x: unit.x,
        y: this.state.groundY + (unit.zOffset || 24) - 48,
        text: '💨 閃避',
        color: '#93c5fd',
        life: 0.65,
        maxLife: 0.65,
      });
      return;
    }
    if (unit.markedTimer > 0) {
      dmg *= unit.markedMult || 1.18;
    }
    if (unit.smokeVeilTimer > 0) {
      dmg *= 0.35; // Commando T2 personal smoke escape veil (65% dmg reduction)
    }
    if (unit.breakdownState === 'shell_cower') {
      dmg *= 0.35; // Fetal cowering in cover grants 65% damage reduction!
    } else if (unit.breakdownState === 'heroic_shield') {
      dmg *= 0.6; // Heroic Altruism shielding grants 40% damage reduction!
    } else if (unit.breakdownState === 'berserk' && unit.physDef && unit.physDef.id === 'pain_numb') {
      dmg *= 0.8; // Painless Berserk synergy (+20% extra grit)
    }
    if (unit.isArmored) {
      dmg *= antiArmorMult > 1 ? antiArmorMult : 1 - unit.armor;
    } else if (unit.armor > 0 && antiArmorMult <= 1) {
      dmg *= 1 - unit.armor;
    }
    if (unit.inSmoke && !isExplosive) {
      dmg *= 0.45; // 55% small-arms damage reduction inside tactical smoke screen!
    }
    if ((unit.inTrench || unit.inLowWall || unit.inCrater) && !isExplosive) {
      let reduction =
        unit.vetSpec2 === 't2_ghost_step'
          ? 0.65
          : unit.inTrench
          ? window.WWIIStick.CONFIG.TRENCH_COVER_REDUCTION
          : unit.inLowWall
          ? 0.3
          : 0.25;
      if (unit.flagCoverBonus) {
        reduction = Math.max(0.05, Math.min(0.75, reduction + unit.flagCoverBonus));
      }
      if (unit.faction === 'ally') {
        const tfLvl = this.getTechLevel('trench_fort');
        if (tfLvl > 0) reduction = Math.min(0.82, reduction + tfLvl * 0.07);
      }
      dmg *= 1 - reduction;
      // Sandbag / stone wall dust burst when cover absorbs small-arms fire
      for (let k = 0; k < 3; k++) {
        this.state.particles.push({
          x: unit.x + unit.facing * 8 + (Math.random() - 0.5) * 10,
          y: this.state.groundY + unit.zOffset - 10,
          vx: (Math.random() - 0.5) * 55,
          vy: -35 - Math.random() * 35,
          size: 3 + Math.random() * 2,
          color: unit.inTrench ? 'rgba(175, 158, 122, 0.72)' : 'rgba(145, 140, 132, 0.78)',
          life: 0.35,
          maxLife: 0.35,
        });
      }
    }
    if (suppression > 0 && !unit.isArmored && !unit.immuneSuppress) {
      let supDur = unit.physDef && unit.physDef.suppressMult ? suppression * unit.physDef.suppressMult : suppression;
      if (unit.faction === 'ally') {
        const sqLvl = this.getTechLevel('squad_tactics');
        if (sqLvl > 0) supDur *= Math.max(0.4, 1 - sqLvl * 0.18);
      }
      unit.suppressedTimer = Math.max(unit.suppressedTimer || 0, supDur);
    }
    if (unit.flagDmgTakenMult) {
      dmg *= unit.flagDmgTakenMult;
    }
    if (unit.techDmgTakenMult && unit.techDmgTakenMult !== 1) {
      dmg *= unit.techDmgTakenMult;
    }
    if (unit.combinedArmsLvl > 0) {
      dmg *= Math.max(0.55, 1 - unit.combinedArmsLvl * 0.1);
    }
    const finalDmg = Math.max(1, Math.round(dmg));
    unit.hp -= finalDmg;
    if (unit.faction === 'ally' && unit.hp > 0 && unit.hp <= unit.maxHp * 0.25) {
      unit.reachedNearDeath = true;
    }
    // T5-B Psych: Unbroken Miracle (once per allied infantry, lethal damage locks HP at 1 for 3s!)
    if (unit.faction === 'ally' && unit.type !== 'tank') {
      if (unit.unbrokenTimer > 0 && unit.hp < 1) {
        unit.hp = 1;
      } else if (unit.hp <= 0 && !unit.unbrokenUsed && this.getTechLevel('unbroken_miracle') > 0) {
        unit.unbrokenUsed = true;
        unit.hp = 1;
        unit.unbrokenTimer = 3.0;
        unit.stress = 55;
        unit.breakdownState = null;
        this.state.floatingTexts.push({
          x: unit.x,
          y: this.state.groundY + (unit.zOffset || 24) - 62,
          text: '🌟 不屈死戰！',
          color: '#fde047',
          big: true,
          life: 1.3,
          maxLife: 1.3,
        });
      }
    }
    if (this.state.isEndless && unit.faction === 'enemy') {
      this.addEndlessPassStat('damageTotal', finalDmg);
    }
    // Commando T2: Auto-pop personal smoke veil once when HP drops below 50%
    if (unit.vetSpec2 === 't2_smoke_escape' && !unit.smokeEscapeUsed && unit.hp > 0 && unit.hp <= unit.maxHp * 0.5) {
      unit.smokeEscapeUsed = true;
      unit.smokeVeilTimer = 3.5;
      this.state.floatingTexts.push({
        x: unit.x,
        y: this.state.groundY + (unit.zOffset || 24) - 56,
        text: '💨 煙幕脫身！',
        color: '#cbd5e1',
        life: 1.0,
        maxLife: 1.0,
      });
      for (let k = 0; k < 7; k++) {
        this.state.particles.push({
          x: unit.x + (Math.random() - 0.5) * 20,
          y: this.state.groundY + (unit.zOffset || 24) - 18,
          vx: (Math.random() - 0.5) * 40,
          vy: -20 - Math.random() * 25,
          size: 8 + Math.random() * 6,
          color: 'rgba(203, 213, 225, 0.55)',
          life: 0.9,
          maxLife: 0.9,
          float: true,
        });
      }
    }
    if (unit.faction === 'ally' && unit.type !== 'tank') {
      const isPsychWeapon = attackerType === 'mg' || attackerType === 'mortar' || attackerType === 'flamethrower';
      const stressHit = isExplosive ? (isPsychWeapon ? 22 : 17) : isPsychWeapon ? 14 : 9;
      this.addUnitStress(unit, stressHit, 'damage');
    }
    unit.hitFlash = 0.08;
    unit.hitAnim = 1.0;
    unit.lastHitType = isExplosive ? 'blast' : isCrit ? 'crit' : 'bullet';
    if (attackerType) unit.lastAttackerType = attackerType;
    if (attackerId) unit.lastAttackerId = attackerId;
    if (!unit.isArmored && !unit.immuneKnockback && !unit.bayonetWaveActive && knockVx) {
      unit.vxKnock += knockVx;
    }

    if (isCrit && this.sound && this.sound.playCritHit) {
      this.sound.playCritHit();
    }
    // Commercial game-feel Hit-Stop & Kill-Cam Slow-Mo on high-impact kills!
    if (unit.hp <= 0) {
      if (unit.isBoss) {
        this.state.hitStopTimer = 0.09;
        this.state.slowMoTimer = 0.72;
        this.state.skyFlash = 1.0;
        this.state.shake = Math.max(this.state.shake, 16);
      } else if (unit.type === 'tank') {
        this.state.hitStopTimer = Math.max(this.state.hitStopTimer || 0, 0.055);
        this.state.skyFlash = Math.max(this.state.skyFlash || 0, 0.75);
        this.state.shake = Math.max(this.state.shake, 11);
      } else if (isCrit) {
        this.state.hitStopTimer = Math.max(this.state.hitStopTimer || 0, 0.042);
        this.state.shake = Math.max(this.state.shake, 4.5);
      }
    }

    // Impact hit particles
    for (let k = 0; k < 4; k++) {
      this.state.particles.push({
        x: unit.x,
        y: this.state.groundY + unit.zOffset - (unit.type === 'tank' ? 28 : 34),
        vx: (Math.random() - 0.5) * 90 + (knockVx ? Math.sign(knockVx) * 45 : 0),
        vy: -30 - Math.random() * 60,
        size: 2.2,
        color: unit.isArmored ? '#fbbf24' : '#991b1b',
        life: 0.25,
        maxLife: 0.25,
      });
    }

    this.state.floatingTexts.push({
      x: unit.x + (Math.random() - 0.5) * 14,
      y: this.state.groundY + unit.zOffset - (unit.type === 'tank' ? 68 : 56),
      text: isCrit ? `爆擊 -${finalDmg}!` : `-${finalDmg}`,
      color: isCrit ? '#fde047' : unit.faction === 'enemy' ? '#ffffff' : '#fca5a5',
      big: isCrit,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  applyDamageToBunker(bunker, rawDmg, antiArmorMult, attackerType = null) {
    const bunkerMult =
      bunker === this.state.allyBunker && this.state.rogueMods
        ? this.state.rogueMods.bunkerDmgTakenMult || 1
        : bunker === this.state.enemyBunker
        ? 1 + this.getTechLevel('fire_direction') * 0.08
        : 1;
    const finalDmg = Math.max(1, Math.round(rawDmg * (antiArmorMult > 1 ? antiArmorMult : 1) * bunkerMult));
    bunker.hp = Math.max(0, bunker.hp - finalDmg);
    if (bunker === this.state.allyBunker && bunker.hp > 0 && bunker.hp / bunker.maxHp < 0.35) {
      if (this.sound && this.sound.playBunkerAlarm) this.sound.playBunkerAlarm();
    }
    if (attackerType && bunker === this.state.enemyBunker) {
      this.state.bunkerDmgAccum[attackerType] = (this.state.bunkerDmgAccum[attackerType] || 0) + finalDmg;
      while (this.state.bunkerDmgAccum[attackerType] >= 150) {
        this.state.bunkerDmgAccum[attackerType] -= 150;
        this.addBattleXp(attackerType, 10);
      }
    }
  }

  spawnExplosionParticles(x, y, count, big) {
    const colors = big ? ['#f97316', '#facc15', '#ef4444', '#57534e'] : ['#dc2626', '#fca5a5', '#d1d5db'];
    for (let i = 0; i < count; i++) {
      const ang = -Math.random() * Math.PI;
      const spd = 40 + Math.random() * (big ? 210 : 120);
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        size: big ? 3 + Math.random() * 4.5 : 2 + Math.random() * 2.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  updateParticles(dt) {
    const s = this.state;
    if (Array.isArray(s.slashArcs)) {
      for (let i = s.slashArcs.length - 1; i >= 0; i--) {
        s.slashArcs[i].life -= dt;
        if (s.slashArcs[i].life <= 0) s.slashArcs.splice(i, 1);
      }
    }
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.float) {
        pt.vy -= 14 * dt;
        pt.size += 3.5 * dt;
      } else {
        pt.vy += 320 * dt;
      }
      pt.life -= dt;
      if (pt.life <= 0) s.particles.splice(i, 1);
    }

    for (let i = s.wrecks.length - 1; i >= 0; i--) {
      const w = s.wrecks[i];
      w.ttl -= dt;
      w.smokeTimer -= dt;
      if (w.smokeTimer <= 0) {
        w.smokeTimer = 0.16;
        s.particles.push({
          x: w.x + (Math.random() - 0.5) * 20,
          y: s.groundY + w.zOffset - 32,
          vx: 8 + Math.random() * 14,
          vy: -26 - Math.random() * 20,
          size: 5 + Math.random() * 4,
          color: Math.random() < 0.25 ? 'rgba(249, 115, 22, 0.65)' : 'rgba(28, 26, 24, 0.62)',
          life: 0.95,
          maxLife: 0.95,
          float: true,
        });
      }
      if (w.ttl <= 0) s.wrecks.splice(i, 1);
    }

    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      const ft = s.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) s.floatingTexts.splice(i, 1);
    }

    for (let i = s.corpses.length - 1; i >= 0; i--) {
      const c = s.corpses[i];
      if (c.deathType === 'blast') {
        if (c.yOffset < 0 || c.vy < 0) {
          c.x += c.vx * dt;
          c.yOffset += c.vy * dt;
          c.vy += 460 * dt;
          c.rot += c.vRot * dt;
          if (c.yOffset >= 0) {
            c.yOffset = 0;
            c.vy = -c.vy * 0.28;
            c.vx *= 0.45;
            c.vRot *= 0.4;
            if (Math.abs(c.vy) < 28) {
              c.vy = 0;
              c.vx = 0;
              c.vRot = 0;
            }
          }
        }
      } else {
        c.fallProgress = Math.min(1, c.fallProgress + dt * 4.2);
      }
      c.ttl -= dt;
      if (c.ttl <= 0) s.corpses.splice(i, 1);
    }

    for (let i = s.helmets.length - 1; i >= 0; i--) {
      const h = s.helmets[i];
      if (h.yOffset < 0 || h.vy < 0) {
        h.x += h.vx * dt;
        h.yOffset += h.vy * dt;
        h.vy += 480 * dt;
        h.rot += h.vRot * dt;
        if (h.yOffset >= 0) {
          h.yOffset = 0;
          h.vy = -h.vy * 0.42;
          h.vx *= 0.58;
          h.vRot *= 0.5;
          if (Math.abs(h.vy) < 24) {
            h.vy = 0;
            h.vx = 0;
            h.vRot = 0;
          }
        }
      }
      h.ttl -= dt;
      if (h.ttl <= 0) s.helmets.splice(i, 1);
    }
  }

  /**
   * Computes realistic WWII Defense-in-Depth Trench Formation anchored on Rifleman at Trench Center:
   * 1. Rifleman & standard trench infantry stand centered INSIDE the trench (trenchX).
   * 2. Close-quarters / CQB units (Flamer, Shotgunner, Grenadier, Assault, Scout, Commando, Engineer)
   *    hold inside the trench until enemies enter the forward kill-zone (<= firelineX), then SALLY OUT
   *    to intercept & destroy them, and automatically fall back to the trench once clear!
   * 3. Long-range fire support (AT Rifle, MG, Tank, Sniper, Mortar) stage BEHIND the trench so their
   *    max firing range aligns cleanly on the exact same forward fireline (trenchX + rifleRefRange).
   */
  getAlignedTrenchPosition(u, trenchX) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    const rifleRefRange = 270 * (s.rogueMods ? s.rogueMods.rangeMult || 1 : 1);
    const firelineX = trenchX + rifleRefRange;
    const jitter = Math.max(-14, Math.min(14, (u.laneJitter || 0) * 0.38));

    // Close-Quarters & Assault units: sally out of trench when enemy approaches fireline, return when clear!
    const isCqbSally =
      u.type === 'flamethrower' ||
      u.type === 'shotgunner' ||
      u.type === 'grenadier' ||
      u.type === 'assault' ||
      u.type === 'scout' ||
      u.type === 'commando' ||
      u.type === 'engineer';

    if (isCqbSally) {
      let nearestThreat = null;
      let bestDist = Infinity;
      for (const e of s.units) {
        if (e.faction === u.faction || e.hp <= 0) continue;
        if (e.x >= trenchX - 80 && e.x <= firelineX + 25) {
          const d = Math.abs(e.x - trenchX);
          if (d < bestDist) {
            bestDist = d;
            nearestThreat = e;
          }
        }
      }
      if (nearestThreat) {
        // Charge out of trench to engage within own effective range!
        const engageX = nearestThreat.x - Math.max(28, (u.range || 120) * 0.78);
        return Math.max(trenchX, Math.min(cfg.WORLD_WIDTH - 120, engageX));
      }
      // Area clear -> return to trench center!
      return Math.max(cfg.ALLY_BUNKER_X + 75, trenchX + jitter);
    }

    // Long-range fire support: align max range behind the trench on the exact Rifleman fireline!
    const isLongSupport =
      u.type === 'at_rifle' ||
      u.type === 'mg' ||
      u.type === 'tank' ||
      u.type === 'sniper' ||
      u.type === 'mortar';

    if (isLongSupport) {
      // Unified Ordered Support Echelon Grid: every long-range type gets its own dedicated column & Z-slots!
      const peers = s.units
        .filter((a) => a.faction === u.faction && a.hp > 0 && a.type === u.type && a.id !== s.controlledUnitId)
        .sort((a, b) => a.id - b.id);
      const idx = Math.max(0, peers.findIndex((a) => a.id === u.id));
      const zSlots = u.type === 'tank' ? [22, 46, 66] : [16, 36, 56, 74];
      const col = Math.floor(idx / zSlots.length);
      const slotZ = zSlots[idx % zSlots.length];
      const baseOffsetMap = { mg: -72, tank: -92, at_rifle: -112, sniper: -152, mortar: -196 };
      const baseAnchor = trenchX + (baseOffsetMap[u.type] || -100);
      const slotX = Math.max(cfg.ALLY_BUNKER_X + 75, baseAnchor - col * 28);
      if (Math.abs(u.x - slotX) < 75 && u.id !== s.controlledUnitId) {
        u.zOffset += (slotZ - (u.zOffset || 30)) * 0.1;
      }
      return slotX;
    }

    // Rifleman & standard frontline support: Ordered 5-Lane Trench Slot Grid (spacing 26x16 > separation 18x11!)
    // Row 0 = Trench Center (0), Row 1 = Forward Inside (+26), Row 2 = Rear Inside (-26),
    // Row 3 = Front Lip (+46), Row 4 = Rear Lip (-46). Strictly NEVER crosses ahead of trench!
    const isLongType = (t) => t === 'at_rifle' || t === 'mg' || t === 'tank' || t === 'sniper' || t === 'mortar';
    const trenchPeers = [];
    for (const a of s.units) {
      if (a.faction === u.faction && a.hp > 0 && !isLongType(a.type) && a.id !== s.controlledUnitId) {
        trenchPeers.push(a);
      }
    }
    trenchPeers.sort((a, b) => a.id - b.id);
    const slotIdx = Math.max(0, trenchPeers.findIndex((a) => a.id === u.id));
    const colOffsets = [0, 26, -26, 46, -46];
    const zSlots = [14, 30, 46, 62, 76];
    const colIdx = Math.min(colOffsets.length - 1, Math.floor(slotIdx / zSlots.length));
    const rowIdx = slotIdx % zSlots.length;
    const slotX = Math.max(cfg.ALLY_BUNKER_X + 75, trenchX + colOffsets[colIdx]);
    const slotZ = zSlots[rowIdx];

    // Smoothly align vertically into the clean trench row when near the trench!
    if (Math.abs(u.x - slotX) < 68 && u.id !== s.controlledUnitId) {
      u.zOffset += (slotZ - (u.zOffset || 30)) * 0.1;
    }
    return slotX;
  }

  getEndlessTrenchDestX(u) {
    const s = this.state;
    const cfg = window.WWIIStick.CONFIG;
    const trenches = s.trenches || [];
    if (!trenches.length) return cfg.ALLY_BUNKER_X + 420 + (u.laneJitter || 0);

    // Player selects which Trench Line to garrison (0 = Trench #1, 1 = Trench #2, 2 = Frontline Flag Trench #3!)
    const choice = Math.max(0, Math.min(trenches.length - 1, s.endlessTrenchChoice !== undefined ? s.endlessTrenchChoice : 1));
    const mainT = trenches[choice];

    if (u.type === 'engineer' && s.allyBunker.hp < s.allyBunker.maxHp * 0.92) {
      return cfg.ALLY_BUNKER_X + 75;
    }

    return this.getAlignedTrenchPosition(u, mainT.x);
  }

  checkWinLoss() {
    const s = this.state;
    if (s.isTutorial && s.tutorialPhase === 'demo') return;
    if (s.allyBunker.hp <= 0) {
      this.finishBattle(false);
      return;
    }
    if (!s.isEndless && !s.isTutorial) {
      const mode = s.victoryMode || 'destroy_bunker';
      const vCfg = s.victoryCfg || {};
      if (mode === 'capture_hold' && (s.objectiveHoldSec || 0) >= (vCfg.holdTarget || 28)) {
        this.finishBattle(true);
        return;
      }
      if (mode === 'survive_timer' && (s.objectiveSurviveLeft || 0) <= 0) {
        this.finishBattle(true);
        return;
      }
      if (mode === 'assassinate' && (s.objectiveHvtKilled || 0) >= (vCfg.hvtTarget || 2)) {
        this.finishBattle(true);
        return;
      }
      if (mode === 'breakthrough' && (s.objectiveBreakthrough || 0) >= (vCfg.breakthroughTarget || 3)) {
        this.finishBattle(true);
        return;
      }
    }
    if (!s.enemyBunker.disabled && s.enemyBunker.hp <= 0) {
      this.finishBattle(true);
    }
  }

  finishBattle(win) {
    const s = this.state;
    s.result = win ? 'win' : 'lose';
    s.paused = true;
    this.sound.stopBGM();

    let earnedPoints = 0;
    let earnedMedals = 0;
    let stars = 0;

    if (s.isTutorial) {
      if (win) {
        stars = 3;
        const ch = s.tutorialChapter || 1;
        if (!Array.isArray(this.saveData.tutorialChaptersDone)) this.saveData.tutorialChaptersDone = [];
        if (!this.saveData.tutorialChaptersDone.includes(ch)) {
          this.saveData.tutorialChaptersDone.push(ch);
          earnedPoints = 1;
          earnedMedals = s.level.rewardMedals || 1;
          this.saveData.upgradePoints += earnedPoints;
        }
        if (this.saveData.tutorialChaptersDone.length >= 3) {
          this.saveData.tutorialDone = true;
        }
      }
    } else if (s.isEndless) {
      if (s.endlessWave > (this.saveData.bestEndlessWave || 0)) {
        this.saveData.bestEndlessWave = s.endlessWave;
      }
      earnedPoints = Math.floor(s.endlessWave / 2);
      earnedMedals = Math.floor(s.endlessWave / 2);
      this.saveData.upgradePoints += earnedPoints;
    } else if (win) {
      const hpRatio = s.allyBunker.hp / s.allyBunker.maxHp;
      stars = hpRatio >= 0.8 ? 3 : hpRatio >= 0.45 ? 2 : 1;
      const stageKey = `${s.level.id}-${s.subStage || 1}`;
      if (!this.saveData.stageStars) this.saveData.stageStars = {};
      const prevStars = this.saveData.stageStars[stageKey] || 0;
      if (stars > prevStars) {
        this.saveData.stageStars[stageKey] = stars;
      }
      if (stars > (this.saveData.levelStars[s.level.id] || 0)) {
        this.saveData.levelStars[s.level.id] = stars;
      }
      earnedPoints = s.level.rewardPoints + (stars === 3 && prevStars < 3 ? 1 : 0);
      earnedMedals = (s.level.rewardMedals || 2) + (stars === 3 && prevStars < 3 ? 1 : 0);
      this.saveData.upgradePoints += earnedPoints;

      const spc = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
      const curGlobal = this.getGlobalStageIndex(s.level.id, s.subStage || 1);
      const maxGlobal = window.WWIIStick.CAMPAIGN_LEVELS.length * spc;
      if (curGlobal >= (this.saveData.unlockedStage || 1) && curGlobal < maxGlobal) {
        this.saveData.unlockedStage = curGlobal + 1;
      }
      const maxUnlockedLvl = Math.min(
        window.WWIIStick.CAMPAIGN_LEVELS.length,
        Math.floor(((this.saveData.unlockedStage || 1) - 1) / spc) + 1
      );
      this.saveData.unlockedLevel = Math.max(this.saveData.unlockedLevel || 1, maxUnlockedLvl);
      // Flag campaign completion so newspaper map plays Put-Down -> Pick-Up animation!
      if ((s.subStage || 1) >= spc && s.level.id < window.WWIIStick.CAMPAIGN_LEVELS.length) {
        this.pendingNewspaperAdvance = { fromLevel: s.level.id, toLevel: s.level.id + 1 };
      }
    } else {
      earnedMedals = Math.floor(s.stats.kills / 15);
    }

    this.saveData.medals = (this.saveData.medals || 0) + earnedMedals;
    // Commit battle XP to persistent veteran records
    for (const [unitId, gained] of Object.entries(s.battleXp || {})) {
      if (gained > 0) {
        const vet = this.getUnitVet(unitId);
        vet.xp += gained;
      }
    }
    const namedVetResult = this.resolvePostBattleNamedVeterans(win);
    this.persistSave();

    this.sound.playResult(win);
    this.onStateChange('battle_end', {
      win,
      earnedPoints,
      earnedMedals,
      battleXp: s.battleXp || {},
      stars,
      state: s,
      heroCandidate: namedVetResult.heroCandidate,
      namedVetSummary: namedVetResult.summary,
    });
  }

  getHoveredUnit() {
    const s = this.state;
    if (
      !s.running ||
      s.mouseScreenX === null ||
      s.mouseScreenX === undefined ||
      s.mouseScreenY === null ||
      s.mouseScreenY === undefined
    ) {
      s.hoveredUnitId = null;
      return null;
    }

    const wp = this.screenToWorld(s.mouseScreenX, s.mouseScreenY);
    const wx = wp.x;
    const wy = wp.y;
    const groundY = s.groundY || Math.floor(this.canvas.height * window.WWIIStick.CONFIG.GROUND_Y_RATIO);

    let best = null;
    let bestScore = Infinity;

    for (const u of s.units) {
      if (u.hp <= 0) continue;
      const footY = groundY + (u.zOffset || 24) + (u.yOffset || 0);
      const halfW = u.type === 'tank' ? 46 : 22;
      const topY = footY - (u.type === 'tank' ? 54 : 58);
      if (Math.abs(u.x - wx) <= halfW && wy >= topY && wy <= footY + 14) {
        const score = Math.hypot(u.x - wx, footY - 24 - wy);
        if (score < bestScore) {
          bestScore = score;
          best = u;
        }
      }
    }

    s.hoveredUnitId = best ? best.id : null;
    return best;
  }

  handleCanvasClick(clientX, clientY) {
    if (this.state.isStealth && this.stealth) {
      this.stealth.firePistol();
      return 'fire';
    }
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;

    // Minimap click
    const mm = this.renderer.minimapRect;
    if (sx >= mm.x && sx <= mm.x + mm.w && sy >= mm.y && sy <= mm.y + mm.h) {
      const ratio = (sx - mm.x) / mm.w;
      const worldX = ratio * window.WWIIStick.CONFIG.WORLD_WIDTH;
      const maxCam = Math.max(0, window.WWIIStick.CONFIG.WORLD_WIDTH - this.canvas.width);
      this.state.cameraX = Math.max(0, Math.min(maxCam, worldX - this.canvas.width * 0.5));
      return;
    }

    const wp = this.screenToWorld(sx, sy);
    const wx = wp.x;
    const wy = wp.y;

    // If Commander Support targeting is active, deploy at clicked world X!
    if (this.state.pendingSkill) {
      this.executeSupportSkill(this.state.pendingSkill, wx);
      return 'skill';
    }

    // Check if clicking an allied unit to take control
    for (let i = this.state.units.length - 1; i >= 0; i--) {
      const u = this.state.units[i];
      if (u.faction !== 'ally' || u.yOffset < -15) continue;
      const hitW = u.type === 'tank' ? 46 : 22;
      const uy = this.state.groundY + u.zOffset;
      if (Math.abs(wx - u.x) <= hitW && wy >= uy - 58 && wy <= uy + 14) {
        this.state.controlledUnitId = u.id;
        this.sound.playClick();
        this.onStateChange('control_change', u);
        return;
      }
    }

    // If already controlling a unit, clicking battlefield fires toward cursor!
    if (this.state.controlledUnitId) {
      const controlled = this.state.units.find((u) => u.id === this.state.controlledUnitId);
      if (controlled) {
        this.manualFireControlledUnit(controlled, wx, wy);
      }
      return 'fire';
    }

    // In Defend stance, clicking battlefield sets custom defense rally point
    if (this.state.stance === 'defend' && !this.state.isEndless) {
      const clampedX = Math.max(200, Math.min(window.WWIIStick.CONFIG.WORLD_WIDTH - 200, wx));
      this.state.defendX = clampedX;
      this.sound.playClick();
      const nearTrench = this.state.trenches.some((t) => Math.abs(clampedX - t.x) <= t.halfWidth + 20);
      this.onStateChange('toast', nearTrench ? '🛡️ 已指定部隊進駐該塹壕防守！' : '🛡️ 已更新防守集結地點！');
    }
  }
}

window.WWIIStick.GameEngine = GameEngine;
