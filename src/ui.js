window.WWIIStick = window.WWIIStick || {};

class GameUI {
  constructor(engine, cutscene, menuBg) {
    this.engine = engine;
    this.cutscene = cutscene;
    this.menuBg = menuBg;
    this.toastTimer = null;
    this.telegramTimer = null;
    this.telegramTypeTimer = null;
    this.selectedLevelId = Math.min(window.WWIIStick.CAMPAIGN_LEVELS.length, engine.saveData.unlockedLevel);
    this.selectedSubStage = Math.min(
      3,
      Math.max(1, (engine.saveData.unlockedStage || 1) - (this.selectedLevelId - 1) * 3)
    );
    this.selectedBarracksUnitId = 'rifleman';
    this.barracksHoverSpec = null;
    this.barracksHoverSpec2 = null;
    this.barracksPose = 'idle';
    this.barracksRafId = null;
    this.barracksTime = 0;
    this.barracksLastTs = 0;
    this.loadoutRafId = null;
    this.loadoutTime = 0;
    this.loadoutLastTs = 0;
    this.slotDropTimers = [0, 0, 0, 0, 0];
    this.squadDragHoverSlot = -1;
    this.squadEmbers = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: 0.04 + Math.random() * 0.08,
      s: 1.1 + Math.random() * 1.8,
    }));
    this.lastDroppedUnitSlot = -1;
    this.lastDroppedSkillSlot = -1;
    this.dragPayload = null;
    this.cloud = null;
    this.activeSyncConflict = null;
    this.testerMode = localStorage.getItem('wwii_stick_tester_v1') === '1';

    this.el = {
      gold: document.getElementById('hud-gold'),
      income: document.getElementById('hud-income'),
      flags: document.getElementById('hud-flags'),
      pop: document.getElementById('hud-pop'),
      popPill: document.getElementById('hud-pop-pill'),
      levelName: document.getElementById('hud-level-name'),
      terrainPill: document.getElementById('hud-terrain-pill'),
      terrainLabel: document.getElementById('hud-terrain-label'),
      allyHpText: document.getElementById('ally-hp-text'),
      allyHpFill: document.getElementById('ally-hp-fill'),
      enemyHpText: document.getElementById('enemy-hp-text'),
      enemyHpFill: document.getElementById('enemy-hp-fill'),
      unitButtons: document.getElementById('unit-buttons'),
      supportButtons: document.getElementById('support-buttons'),
      stanceBtns: document.querySelectorAll('.stance-btn'),
      controlBanner: document.getElementById('control-banner'),
      controlledName: document.getElementById('controlled-unit-name'),
      controlledAmmo: document.getElementById('controlled-ammo'),
      btnReleaseControl: document.getElementById('btn-release-control'),
      bossBanner: document.getElementById('boss-banner'),
      bossNameText: document.getElementById('boss-name-text'),
      bossHpText: document.getElementById('boss-hp-text'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      tacticalPauseBanner: document.getElementById('tactical-pause-banner'),
      hudObjectivePill: document.getElementById('hud-objective-pill'),
      hudObjectiveText: document.getElementById('hud-objective-text'),
      hudObjectiveFill: document.getElementById('hud-objective-fill'),
      hudRogueBar: document.getElementById('hud-rogue-bar'),
      rogueModal: document.getElementById('rogue-modal'),
      rogueModalTitle: document.getElementById('rogue-modal-title'),
      rogueChoicesGrid: document.getElementById('rogue-choices-grid'),
      btnRogueReroll: document.getElementById('btn-rogue-reroll'),
      radioTelegram: document.getElementById('radio-telegram'),
      radioSender: document.getElementById('radio-sender'),
      radioText: document.getElementById('radio-text'),
      toast: document.getElementById('battle-toast'),
      menuModal: document.getElementById('menu-modal'),
      btnResume: document.getElementById('btn-resume'),
      mapNodes: document.getElementById('campaign-map-nodes'),
      dossierTag: document.getElementById('dossier-level-tag'),
      dossierTitle: document.getElementById('dossier-title'),
      dossierDesc: document.getElementById('dossier-desc'),
      dossierSubstageList: document.getElementById('dossier-substage-list'),
      dossierTerrain: document.getElementById('dossier-terrain'),
      dossierBunker: document.getElementById('dossier-bunker'),
      dossierReward: document.getElementById('dossier-reward'),
      dossierUnits: document.getElementById('dossier-units'),
      dossierLoadoutPreview: document.getElementById('dossier-loadout-preview'),
      dossierSkillPreview: document.getElementById('dossier-skill-preview'),
      newspaperSheet: document.getElementById('newspaper-sheet'),
      newspaperIssueNo: document.getElementById('newspaper-issue-no'),
      newspaperBrand: document.getElementById('newspaper-brand'),
      newspaperMotto: document.getElementById('newspaper-motto'),
      newspaperDate: document.getElementById('newspaper-date'),
      newspaperStarsSummary: document.getElementById('newspaper-stars-summary'),
      newspaperClearedStamp: document.getElementById('newspaper-cleared-stamp'),
      newspaperPhotoCanvas: document.getElementById('newspaper-photo-canvas'),
      newspaperPhotoMini: document.getElementById('newspaper-photo-mini'),
      newspaperPhotoCaption: document.getElementById('newspaper-photo-caption'),
      newsAdIcon: document.getElementById('news-ad-icon'),
      newsAd1Title: document.getElementById('news-ad-1-title'),
      newsAd1Sub: document.getElementById('news-ad-1-sub'),
      newsAd2Title: document.getElementById('news-ad-2-title'),
      newsAd2Sub: document.getElementById('news-ad-2-sub'),
      btnPaperPrev: document.getElementById('btn-paper-prev'),
      btnPaperNext: document.getElementById('btn-paper-next'),
      newspaperDrawer: document.getElementById('newspaper-drawer'),
      btnTogglePaperDrawer: document.getElementById('btn-toggle-paper-drawer'),
      newspaperIssueStrip: document.getElementById('newspaper-issue-strip'),
      mapLoadoutCount: document.getElementById('map-loadout-count'),
      loadoutCountBadge: document.getElementById('loadout-count-badge'),
      skillLoadoutCountBadge: document.getElementById('skill-loadout-count-badge'),
      loadoutGrid: document.getElementById('loadout-grid'),
      skillLoadoutGrid: document.getElementById('skill-loadout-grid'),
      squadPanoramaWrap: document.getElementById('squad-panorama-wrap'),
      squadStageCanvas: document.getElementById('squad-stage-canvas'),
      activeUnitSlots: document.getElementById('active-unit-slots'),
      activeSkillSlots: document.getElementById('active-skill-slots'),
      btnDeploySelected: document.getElementById('btn-deploy-selected'),
      upgradeList: document.getElementById('upgrade-list'),
      upgradeBadge: document.getElementById('upgrade-points-badge'),
      unlockedUnitsBadge: document.getElementById('unlocked-units-badge'),
      totalUnitsBadge: document.getElementById('total-units-badge'),
      medalsBadge: document.getElementById('medals-badge'),
      mapMedalsBadge: document.getElementById('map-medals-badge'),
      barracksMedalsBadge: document.getElementById('barracks-medals-badge'),
      recruitMedalsBadge: document.getElementById('recruit-medals-badge'),
      recruitPityLabel: document.getElementById('recruit-pity-label'),
      recruitResults: document.getElementById('recruit-results'),
      recruitCollectionCount: document.getElementById('recruit-collection-count'),
      recruitTotalCount: document.getElementById('recruit-total-count'),
      recruitCollectionGrid: document.getElementById('recruit-collection-grid'),
      btnTabUnits: document.getElementById('btn-tab-units'),
      btnTabTraits: document.getElementById('btn-tab-traits'),
      btnTabSkins: document.getElementById('btn-tab-skins'),
      recruitPaneUnits: document.getElementById('recruit-pane-units'),
      recruitPaneTraits: document.getElementById('recruit-pane-traits'),
      recruitPaneSkins: document.getElementById('recruit-pane-skins'),
      skinPityLabel: document.getElementById('skin-pity-label'),
      skinGachaResults: document.getElementById('skin-gacha-results'),
      skinCollectionCount: document.getElementById('skin-collection-count'),
      skinTotalCount: document.getElementById('skin-total-count'),
      skinCollectionGrid: document.getElementById('skin-collection-grid'),
      btnClaimGoogleSkin: document.getElementById('btn-claim-google-skin'),
      bpLevelText: document.getElementById('bp-level-text'),
      bpLvlMax: document.getElementById('bp-lvl-max'),
      bpXpText: document.getElementById('bp-xp-text'),
      bpXpFill: document.getElementById('bp-xp-fill'),
      btnBpClaimAll: document.getElementById('btn-bp-claim-all'),
      btnBpToggleMissions: document.getElementById('btn-bp-toggle-missions'),
      bpMissionDot: document.getElementById('bp-mission-dot'),
      bpTrackView: document.getElementById('bp-track-view'),
      bpMissionsView: document.getElementById('bp-missions-view'),
      bpTrackScroll: document.getElementById('bp-track-scroll'),
      bpMilestoneCol: document.getElementById('bp-milestone-col'),
      bpShowcaseCanvas: document.getElementById('bp-showcase-canvas'),
      bpPreviewBadge: document.getElementById('bp-preview-badge'),
      bpPoseBar: document.getElementById('bp-pose-bar'),
      bpPreviewTitle: document.getElementById('bp-preview-title'),
      bpPreviewUnitTag: document.getElementById('bp-preview-unit-tag'),
      bpPreviewSub: document.getElementById('bp-preview-sub'),
      bpPreviewDesc: document.getElementById('bp-preview-desc'),
      bpPreviewActionBtn: document.getElementById('bp-preview-action-btn'),
      bpMissionsGrid: document.getElementById('bp-missions-grid'),
      bpTiersGrid: document.getElementById('bp-tiers-grid'),
      barracksSkinStrip: document.getElementById('barracks-skin-strip'),
      flagShopShelf: document.getElementById('flag-shop-shelf'),
      physInventoryGrid: document.getElementById('phys-inventory-grid'),
      psychInventoryGrid: document.getElementById('psych-inventory-grid'),
      rorschachCanvas: document.getElementById('rorschach-canvas'),
      btnClinicPsych: document.getElementById('btn-clinic-psych'),
      btnClinicPhys: document.getElementById('btn-clinic-phys'),
      btnClinicNewPlate: document.getElementById('btn-clinic-new-plate'),
      clinicPromptLabel: document.getElementById('clinic-prompt-label'),
      clinicChoicesPsych: document.getElementById('clinic-choices-psych'),
      clinicChoicesPhys: document.getElementById('clinic-choices-phys'),
      clinicResultStrip: document.getElementById('clinic-result-strip'),
      barracksTraitSection: document.getElementById('barracks-trait-section'),
      barracksFlagDesk: document.getElementById('barracks-flag-desk'),
      btnOpenTraitPicker: document.getElementById('btn-open-trait-picker'),
      btnBarracksAutoFlags: document.getElementById('btn-barracks-auto-flags'),
      barracksRecHint: document.getElementById('barracks-rec-hint'),
      traitPickerModal: document.getElementById('trait-picker-modal'),
      traitPickerTitle: document.getElementById('trait-picker-title'),
      traitPickerRec: document.getElementById('trait-picker-rec'),
      btnPickerAutoFlags: document.getElementById('btn-picker-auto-flags'),
      btnCloseTraitPicker: document.getElementById('btn-close-trait-picker'),
      btnPickerTabPhys: document.getElementById('btn-picker-tab-phys'),
      btnPickerTabPsych: document.getElementById('btn-picker-tab-psych'),
      pickerPhysCnt: document.getElementById('picker-phys-cnt'),
      pickerPsychCnt: document.getElementById('picker-psych-cnt'),
      traitPickerEquipped: document.getElementById('trait-picker-equipped'),
      traitPickerGrid: document.getElementById('trait-picker-grid'),
      psychEncGrid: document.getElementById('psych-enc-grid'),
      btnGuideTabEnc: document.getElementById('btn-guide-tab-enc'),
      btnGuideTabManual: document.getElementById('btn-guide-tab-manual'),
      guidePaneEnc: document.getElementById('guide-pane-enc'),
      guidePaneManual: document.getElementById('guide-pane-manual'),
      unitHoverCard: document.getElementById('unit-hover-card'),
      encDetailModal: document.getElementById('enc-detail-modal'),
      encModalTitle: document.getElementById('enc-modal-title'),
      encModalSubtitle: document.getElementById('enc-modal-subtitle'),
      encModalBody: document.getElementById('enc-modal-body'),
      btnCloseEncModal: document.getElementById('btn-close-enc-modal'),
      barracksAlertDot: document.getElementById('barracks-alert-dot'),
      mapBarracksDot: document.getElementById('map-barracks-dot'),
      barracksRoster: document.getElementById('barracks-roster'),
      barracksPreviewCanvas: document.getElementById('barracks-preview-canvas'),
      barracksRankEmblem: document.getElementById('barracks-rank-emblem'),
      barracksVisualCaption: document.getElementById('barracks-visual-caption'),
      barracksUnitName: document.getElementById('barracks-unit-name'),
      barracksUnitDesc: document.getElementById('barracks-unit-desc'),
      btnBarracksPromote: document.getElementById('btn-barracks-promote'),
      barracksRankTrack: document.getElementById('barracks-rank-track'),
      barracksXpLabel: document.getElementById('barracks-xp-label'),
      barracksMedalCost: document.getElementById('barracks-medal-cost'),
      barracksXpFill: document.getElementById('barracks-xp-fill'),
      barracksStatBars: document.getElementById('barracks-stat-bars'),
      barracksSpecLabel: document.getElementById('barracks-spec-label'),
      barracksSpecGrid: document.getElementById('barracks-spec-grid'),
      barracksSpec2Label: document.getElementById('barracks-spec2-label'),
      barracksSpec2Grid: document.getElementById('barracks-spec2-grid'),
      bestWaveBadge: document.getElementById('best-wave-badge'),
      mapPointsBadge: document.getElementById('map-points-badge'),
      armoryPointsBadge: document.getElementById('armory-points-badge'),
      resultModal: document.getElementById('result-modal'),
      resultStamp: document.getElementById('result-stamp'),
      resultTitle: document.getElementById('result-title'),
      resultDesc: document.getElementById('result-desc'),
      resultStats: document.getElementById('result-stats'),
      btnResultNext: document.getElementById('btn-result-next'),
      btnCamHome: document.getElementById('btn-cam-home'),
      btnCamFront: document.getElementById('btn-cam-front'),
      btnSpeed: document.getElementById('btn-speed'),
      btnBgm: document.getElementById('btn-bgm'),
      btnMute: document.getElementById('btn-mute'),
      btnPause: document.getElementById('btn-pause'),
      btnGoogleLogin: document.getElementById('btn-google-login'),
      btnGoogleLogout: document.getElementById('btn-google-logout'),
      googleUserPill: document.getElementById('google-user-pill'),
      googleUserAvatar: document.getElementById('google-user-avatar'),
      googleUserName: document.getElementById('google-user-name'),
      googleSyncStatus: document.getElementById('google-sync-status'),
      syncModal: document.getElementById('sync-modal'),
      syncLocalSummary: document.getElementById('sync-local-summary'),
      syncCloudSummary: document.getElementById('sync-cloud-summary'),
      btnSyncUseLocal: document.getElementById('btn-sync-use-local'),
      btnSyncUseCloud: document.getElementById('btn-sync-use-cloud'),
      leaderboardList: document.getElementById('leaderboard-list'),
      settingsModal: document.getElementById('settings-modal'),
      btnOpenSettings: document.getElementById('btn-open-settings'),
      btnCloseSettings: document.getElementById('btn-close-settings'),
      btnSetSfx: document.getElementById('btn-set-sfx'),
      btnSetBgm: document.getElementById('btn-set-bgm'),
      btnSetBgmTrack: document.getElementById('btn-set-bgm-track'),
      btnSetSensory: document.getElementById('btn-set-sensory'),
      testerActiveBadge: document.getElementById('tester-active-badge'),
      testerLockBox: document.getElementById('tester-lock-box'),
      testerKeyInput: document.getElementById('tester-key-input'),
      tutorialHud: document.getElementById('tutorial-hud'),
      tutorialStepBadge: document.getElementById('tutorial-step-badge'),
      tutorialStepText: document.getElementById('tutorial-step-text'),
      btnSkipTutDemo: document.getElementById('btn-skip-tut-demo'),
      tutorialSelectModal: document.getElementById('tutorial-select-modal'),
      btnCloseTutModal: document.getElementById('btn-close-tut-modal'),
      tutorialBtnSub: document.getElementById('tutorial-btn-sub'),
      btnStartTutorial: document.getElementById('btn-start-tutorial'),
      hqTourOverlay: document.getElementById('hq-tour-overlay'),
      hqTourBox: document.getElementById('hq-tour-box'),
      hqTourCard: document.getElementById('hq-tour-card'),
      hqTourStep: document.getElementById('hq-tour-step'),
      hqTourTitle: document.getElementById('hq-tour-title'),
      hqTourDesc: document.getElementById('hq-tour-desc'),
      btnHqTourNext: document.getElementById('btn-hq-tour-next'),
      btnHqTourAlt: document.getElementById('btn-hq-tour-alt'),
      btnHqTourSkip: document.getElementById('btn-hq-tour-skip'),
      touchControls: document.getElementById('touch-controls'),
      btnTesterVerify: document.getElementById('btn-tester-verify'),
      testerPanel: document.getElementById('tester-panel'),
      btnTesterDisable: document.getElementById('btn-tester-disable'),
      // War Room Full-Screen HUD Elements
      warChapterList: document.getElementById('war-chapter-list'),
      warChaptersProgress: document.getElementById('war-chapters-progress'),
      warBriefCode: document.getElementById('war-brief-code'),
      warBriefStars: document.getElementById('war-brief-stars'),
      warBriefOpId: document.getElementById('war-brief-op-id'),
      warBriefTitle: document.getElementById('war-brief-title'),
      warBriefSvgWrap: document.getElementById('war-brief-svg-wrap'),
      warBriefTerrain: document.getElementById('war-brief-terrain'),
      warBriefDate: document.getElementById('war-brief-date'),
      warBriefDesc: document.getElementById('war-brief-desc'),
      warBriefUnits: document.getElementById('war-brief-units'),
      warLoadoutSummary: document.getElementById('war-loadout-summary'),
      warDiffSelect: document.getElementById('war-diff-select'),
      warCtaSub: document.getElementById('war-cta-sub'),
      warTimelineTrack: document.getElementById('war-timeline-track'),
      warAtmosTitle: document.getElementById('war-atmos-title'),
      warAtmosSub: document.getElementById('war-atmos-sub'),
      warCenterSector: document.getElementById('war-center-sector'),
      warCommanderRank: document.getElementById('war-commander-rank'),
      btnWarResetZoom: document.getElementById('btn-war-reset-zoom'),
      btnWarReplayBrief: document.getElementById('btn-war-replay-brief'),
      btnTheaterEurope: document.getElementById('btn-theater-europe'),
      btnTheaterChina: document.getElementById('btn-theater-china'),
      warPanelTitleText: document.getElementById('war-panel-title-text'),
      warTlStart: document.getElementById('war-tl-start'),
      warTlLabel: document.getElementById('war-tl-label'),
      warTlEnd: document.getElementById('war-tl-end'),
    };
    this.activeWarTheater = 'europe';
    this.selectedChinaBattleId = 101;

    this.unitBtnRefs = {};
    this.supportBtnRefs = {};
    this.buildUnitButtons();
    this.buildSupportButtons();
    this.bindEvents();
    this.renderCampaignAndUpgrades();
    this.syncSettingsUI();
    if (this.menuBg) this.menuBg.start();
    this.bindHqTourEvents();
    setTimeout(() => this.checkNewPlayerOnboarding(), 480);
  }

  buildUnitButtons(customLoadout = null) {
    this.el.unitButtons.innerHTML = '';
    this.unitBtnRefs = {};
    const loadout =
      Array.isArray(customLoadout) && customLoadout.length > 0
        ? customLoadout
        : this.engine.saveData.loadout || ['engineer', 'rifleman', 'assault', 'sniper', 'tank'];
    loadout.forEach((unitId, idx) => {
      const unit = window.WWIIStick.UNIT_TYPES[unitId];
      if (!unit) return;
      const vet = this.engine.getUnitVet(unitId);
      const rankInfo = window.WWIIStick.VETERAN_RANKS[vet.rank - 1] || window.WWIIStick.VETERAN_RANKS[0];
      const btn = document.createElement('button');
      btn.className = 'unit-btn';
      const rCfg = window.WWIIStick.RECRUIT_CONFIG && window.WWIIStick.RECRUIT_CONFIG.rarities;
      let rarityKey = 'R';
      if (rCfg) {
        if (rCfg.SSR && rCfg.SSR.units.includes(unitId)) rarityKey = 'SSR';
        else if (rCfg.SR && rCfg.SR.units.includes(unitId)) rarityKey = 'SR';
      }
      btn.dataset.rarity = rarityKey;
      btn.title = unit.desc;
      btn.innerHTML = `
        <span class="hotkey">${idx + 1}</span>
        ${rankInfo.badge ? `<span class="unit-rank-tag">${rankInfo.badge}</span>` : ''}
        <span class="btn-icon">${unit.icon}</span>
        <span class="btn-name">${unit.name}</span>
        <span class="btn-cost">★${unit.cost}</span>
        <div class="cd-overlay"></div>
        <span class="cd-sec"></span>
      `;
      btn.addEventListener('click', () => this.engine.recruitUnit(unit.id));
      this.el.unitButtons.appendChild(btn);
      this.unitBtnRefs[unit.id] = {
        btn,
        cost: unit.cost,
        popCost: unit.popCost || 1,
        cooldown: unit.cooldown * (rankInfo.recruitCdMult || 1) * (window.WWIIStick.CONFIG.ALLY_RECRUIT_CD_MULT || 1),
        overlay: btn.querySelector('.cd-overlay'),
        cdSec: btn.querySelector('.cd-sec'),
      };
    });
  }

  buildSupportButtons() {
    if (!this.el.supportButtons) return;
    this.el.supportButtons.innerHTML = '';
    this.supportBtnRefs = {};
    const skills = this.engine.saveData.skillLoadout || ['artillery', 'paratroopers'];
    const hotkeys = ['Q', 'W'];
    skills.forEach((skillId, idx) => {
      const sk = window.WWIIStick.SUPPORT_SKILLS[skillId];
      if (!sk) return;
      const btn = document.createElement('button');
      btn.className = 'support-btn';
      btn.dataset.skill = sk.id;
      btn.title = sk.desc;
      const skIcoMap = {
        artillery: 'bomb',
        paratroopers: 'parachute',
        smoke_screen: 'wind',
        airstrike: 'plane',
        flare: 'sun',
        medical_drop: 'heart_pulse',
      };
      const skSvg = window.WWIIStick.icon ? window.WWIIStick.icon(skIcoMap[sk.id] || 'target', 20) : '';
      btn.innerHTML = `
        <span class="hotkey">${hotkeys[idx] || ''}</span>
        <span class="btn-icon">${skSvg}</span>
        <span class="btn-name">${sk.name}</span>
        <span class="btn-cost">${window.WWIIStick.icon ? window.WWIIStick.icon('coin', 11) : ''}${sk.cost}</span>
        <div class="cd-overlay"></div>
      `;
      btn.addEventListener('click', () => this.engine.useSupportSkill(sk.id));
      this.el.supportButtons.appendChild(btn);
      this.supportBtnRefs[sk.id] = {
        btn,
        cost: sk.cost,
        cooldown: sk.cooldown,
        overlay: btn.querySelector('.cd-overlay'),
      };
    });
  }

  bindEvents() {
    this.el.btnReleaseControl.addEventListener('click', () => this.engine.releaseControl());

    if (this.el.btnStartTutorial) {
      this.el.btnStartTutorial.addEventListener('click', () => {
        this.engine.sound.playClick();
        this.openTutorialAcademy();
      });
    }
    if (this.el.btnCloseTutModal && this.el.tutorialSelectModal) {
      this.el.btnCloseTutModal.addEventListener('click', () => {
        this.el.tutorialSelectModal.classList.add('hidden');
        this.engine.sound.playClick();
      });
      this.el.tutorialSelectModal.addEventListener('click', (e) => {
        if (e.target === this.el.tutorialSelectModal) this.el.tutorialSelectModal.classList.add('hidden');
      });
    }
    document.querySelectorAll('[data-tut-launch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = Number(btn.dataset.tutLaunch) || 1;
        this.engine.sound.playClick();
        if (this.el.tutorialSelectModal) this.el.tutorialSelectModal.classList.add('hidden');
        this.closeMenu();
        this.engine.startTutorial(ch);
      });
    });
    if (this.el.btnSkipTutDemo) {
      this.el.btnSkipTutDemo.addEventListener('click', () => {
        this.engine.sound.playClick();
        this.engine.skipTutorialDemo();
      });
    }

    this.el.stanceBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setStanceUI(btn.dataset.stance);
      });
    });

    if (this.el.btnCamHome) {
      this.el.btnCamHome.addEventListener('click', () => {
        if (!this.engine.state.controlledUnitId) {
          this.engine.jumpCamera('home');
          this.engine.sound.playClick();
        }
      });
    }

    if (this.el.btnCamFront) {
      this.el.btnCamFront.addEventListener('click', () => {
        if (!this.engine.state.controlledUnitId) {
          this.engine.jumpCamera('front');
          this.engine.sound.playClick();
        }
      });
    }

    this.el.btnSpeed.addEventListener('click', () => {
      const spd = this.engine.toggleSpeed();
      this.el.btnSpeed.textContent = `${spd}x`;
    });

    if (this.el.btnBgm) {
      this.el.btnBgm.addEventListener('click', () => {
        const bgmOff = this.engine.sound.toggleBGM();
        this.el.btnBgm.innerHTML = window.WWIIStick.icon(bgmOff ? 'music_off' : 'music', 16);
        if (!bgmOff && this.engine.state.running && !this.engine.state.paused && !this.engine.state.result) {
          this.engine.sound.startBGM();
        }
      });
    }

    this.el.btnMute.addEventListener('click', () => {
      const muted = this.engine.sound.toggleMute();
      this.el.btnMute.innerHTML = window.WWIIStick.icon(muted ? 'volume_off' : 'volume', 16);
      if (!muted && this.engine.state.running && !this.engine.state.paused && !this.engine.state.result) {
        this.engine.sound.startBGM();
      }
    });

    this.el.btnPause.addEventListener('click', () => {
      this.openMenu(true);
    });

    this.el.btnResume.addEventListener('click', () => {
      this.closeMenu();
    });

    // Graphical HQ View Navigation
    document.getElementById('btn-go-map').addEventListener('click', () => {
      if (this.activeWarTheater === 'china') {
        this.engine.sound.playClick();
        if (this.selectedChinaBattleId === 101) {
          this.stopBarracksPreviewLoop();
          this.stopLoadoutStageLoop();
          this.stopBpPreviewLoop();
          this.el.menuModal.classList.add('hidden');
          if (this.menuBg) this.menuBg.stop();
          const btm = document.getElementById('bottom-hud');
          if (btm) btm.classList.add('hidden');
          if (this.engine.canvas) this.engine.canvas.style.cursor = 'none';
          if (window.WWIIStick.resizeCanvas) window.WWIIStick.resizeCanvas();
          this.engine.startStealthMission(101);
          return;
        }
        this.showToast('此會戰關卡尚在籌備中！可先點選「中01 淞滬會戰」試玩單兵秘密潛行！');
        return;
      }
      const btm = document.getElementById('bottom-hud');
      if (btm) btm.classList.remove('hidden');
      this.showHQView('map');
    });
    const recBtn = document.getElementById('btn-go-recruit');
    if (recBtn) recBtn.addEventListener('click', () => this.showHQView('recruit'));
    const rec1 = document.getElementById('btn-recruit-1');
    if (rec1) rec1.addEventListener('click', () => this.performRecruitDraw(1));
    const rec5 = document.getElementById('btn-recruit-5');
    if (rec5) rec5.addEventListener('click', () => this.performRecruitDraw(5));
    document.getElementById('btn-go-barracks').addEventListener('click', () => this.showHQView('barracks'));
    document.getElementById('btn-go-armory').addEventListener('click', () => this.showHQView('armory'));
    const lbBtn = document.getElementById('btn-go-leaderboard');
    if (lbBtn) lbBtn.addEventListener('click', () => this.showHQView('leaderboard'));
    const lbRefresh = document.getElementById('btn-refresh-leaderboard');
    if (lbRefresh) lbRefresh.addEventListener('click', () => this.renderLeaderboard());
    document.getElementById('btn-go-guide').addEventListener('click', () => this.showHQView('guide'));
    const squadRosterBtn = document.getElementById('btn-go-squad-roster');
    if (squadRosterBtn) squadRosterBtn.addEventListener('click', () => this.showHQView('squad-roster'));
    const tabSqAct = document.getElementById('btn-squad-tab-active');
    const tabSqMem = document.getElementById('btn-squad-tab-memorial');
    if (tabSqAct && tabSqMem) {
      tabSqAct.addEventListener('click', () => {
        this.engine.sound.playClick();
        tabSqAct.classList.add('active');
        tabSqMem.classList.remove('active');
        const pAct = document.getElementById('squad-pane-active');
        const pMem = document.getElementById('squad-pane-memorial');
        if (pAct) pAct.classList.remove('hidden');
        if (pMem) pMem.classList.add('hidden');
      });
      tabSqMem.addEventListener('click', () => {
        this.engine.sound.playClick();
        tabSqMem.classList.add('active');
        tabSqAct.classList.remove('active');
        const pAct = document.getElementById('squad-pane-active');
        const pMem = document.getElementById('squad-pane-memorial');
        if (pAct) pAct.classList.add('hidden');
        if (pMem) pMem.classList.remove('hidden');
      });
    }

    if (this.el.btnGoogleLogin) {
      this.el.btnGoogleLogin.addEventListener('click', () => {
        if (this.cloud) this.cloud.signInWithGoogle();
      });
    }
    if (this.el.btnGoogleLogout) {
      this.el.btnGoogleLogout.addEventListener('click', () => {
        if (this.cloud) this.cloud.signOut();
      });
    }
    if (this.el.btnSyncUseCloud) {
      this.el.btnSyncUseCloud.addEventListener('click', () => {
        if (this.activeSyncConflict) {
          this.activeSyncConflict.useCloud();
          this.activeSyncConflict = null;
        }
        if (this.el.syncModal) this.el.syncModal.classList.add('hidden');
      });
    }
    if (this.el.btnSyncUseLocal) {
      this.el.btnSyncUseLocal.addEventListener('click', () => {
        if (this.activeSyncConflict) {
          this.activeSyncConflict.useLocal();
          this.activeSyncConflict = null;
        }
        if (this.el.syncModal) this.el.syncModal.classList.add('hidden');
      });
    }

    // Settings & Tester Key Verification (accessible from HQ AND mid-battle / Endless HUD!)
    const openSettingsConsole = () => {
      this.engine.sound.playClick();
      if (this.engine.state && this.engine.state.running && !this.engine.state.paused && !this.engine.state.result) {
        this._settingsPausedBattle = true;
        this.engine.setPaused(true);
      } else {
        this._settingsPausedBattle = false;
      }
      this.syncSettingsUI();
      if (this.el.settingsModal) this.el.settingsModal.classList.remove('hidden');
    };
    if (this.el.btnOpenSettings) {
      this.el.btnOpenSettings.addEventListener('click', openSettingsConsole);
    }
    const btnHudSettings = document.getElementById('btn-hud-settings');
    if (btnHudSettings) {
      btnHudSettings.addEventListener('click', openSettingsConsole);
    }
    if (this.el.btnCloseSettings) {
      this.el.btnCloseSettings.addEventListener('click', () => {
        this.engine.sound.playClick();
        if (this.el.settingsModal) this.el.settingsModal.classList.add('hidden');
        if (
          this._settingsPausedBattle &&
          this.engine.state &&
          this.engine.state.running &&
          !this.engine.state.result &&
          !this.engine.state.pendingRogueOffer
        ) {
          this.engine.setPaused(false);
        }
        this._settingsPausedBattle = false;
      });
    }
    if (this.el.btnSetSfx) {
      this.el.btnSetSfx.addEventListener('click', () => {
        const muted = this.engine.sound.toggleMute();
        this.el.btnMute.innerHTML = window.WWIIStick.icon(muted ? 'volume_off' : 'volume', 16);
        this.syncSettingsUI();
      });
    }
    if (this.el.btnSetBgm) {
      this.el.btnSetBgm.addEventListener('click', () => {
        const bgmOff = this.engine.sound.toggleBGM();
        if (this.el.btnBgm) this.el.btnBgm.innerHTML = window.WWIIStick.icon(bgmOff ? 'music_off' : 'music', 16);
        this.syncSettingsUI();
      });
    }
    if (this.el.btnSetBgmTrack) {
      this.el.btnSetBgmTrack.addEventListener('click', () => {
        const name = this.engine.sound.cycleBGMTrack();
        if (this.el.btnBgm) this.el.btnBgm.innerHTML = window.WWIIStick.icon('music', 15);
        this.syncSettingsUI();
        this.showToast(`正在試聽：${name}`);
      });
    }
    if (this.el.btnSetSensory) {
      this.el.btnSetSensory.addEventListener('click', () => {
        if (typeof this.engine.sound.toggleSensoryFx === 'function') {
          const on = this.engine.sound.toggleSensoryFx();
          this.syncSettingsUI();
          this.showToast(on ? '👁️ 已開啟戰爭心理感官特效（隧道視野／心跳耳鳴）' : '🙈 已關閉戰爭心理感官特效');
        }
      });
    }

    const verifyTesterKey = () => {
      if (!this.el.testerKeyInput) return;
      const raw = this.el.testerKeyInput.value.trim();
      const salted = `wwii_salt::${raw}::1945`;
      let h = 2166136261 >>> 0;
      for (let i = 0; i < salted.length; i++) {
        h ^= salted.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      if (h.toString(16).padStart(8, '0') === 'e40a0663') {
        this.testerMode = true;
        try {
          localStorage.setItem('wwii_stick_tester_v1', '1');
        } catch (_) {}
        this.el.testerKeyInput.value = '';
        this.engine.sound.playFlagCapture(true);
        this.syncSettingsUI();
        this.showToast('🛠️ 金鑰驗證通過！已開啟測試者權限');
      } else {
        this.engine.sound.playFlagCapture(false);
        this.showToast('❌ 測試者金鑰錯誤，請重新確認！');
      }
    };
    if (this.el.btnTesterVerify) {
      this.el.btnTesterVerify.addEventListener('click', verifyTesterKey);
    }
    if (this.el.testerKeyInput) {
      this.el.testerKeyInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') verifyTesterKey();
      });
    }
    if (this.el.btnTesterDisable) {
      this.el.btnTesterDisable.addEventListener('click', () => {
        this.testerMode = false;
        try {
          localStorage.removeItem('wwii_stick_tester_v1');
        } catch (_) {}
        this.syncSettingsUI();
        this.showToast('🔒 已關閉測試者權限');
      });
    }

    const bindTesterBtn = (id, fn, msg) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', () => {
        if (!this.testerMode) return;
        const ok = fn();
        if (ok === false) return;
        this.engine.sound.playClick();
        this.buildUnitButtons();
        this.renderCampaignAndUpgrades();
        this.showToast(msg);
      });
    };
    bindTesterBtn(
      'btn-test-units',
      () => {
        this.engine.testerUnlockAllUnits();
        if (!this.engine.saveData.flagInventory) this.engine.saveData.flagInventory = { phys: {}, psych: {} };
        for (const pid of Object.keys(window.WWIIStick.PHYS_FLAGS || {})) {
          this.engine.saveData.flagInventory.phys[pid] = Math.max(2, this.engine.saveData.flagInventory.phys[pid] || 0);
        }
        for (const psyId of Object.keys(window.WWIIStick.PSYCH_FLAGS || {})) {
          this.engine.saveData.flagInventory.psych[psyId] = Math.max(2, this.engine.saveData.flagInventory.psych[psyId] || 0);
        }
        this.engine.persistSave();
      },
      '🔓 [測試] 已解鎖全部 19 兵種與全套 16 身理＋12 心理特質 x2！'
    );
    bindTesterBtn('btn-test-stages', () => this.engine.testerUnlockAllStages(), '🗺️ [測試] 已解鎖全部 15 戰役（75 小關）！');
    bindTesterBtn('btn-test-res', () => this.engine.testerAddResources(50, 30), '🎖️ [測試] 已發放 +50 勳章與 +30 軍備點！');
    bindTesterBtn('btn-test-maxvet', () => this.engine.testerMaxAllVeterans(), '✦ [測試] 全兵種已升至 Lv.5 王牌老兵！');
    bindTesterBtn(
      'btn-test-skins',
      () => {
        const allIds = Object.keys(window.WWIIStick.UNIT_SKINS || {});
        if (!Array.isArray(this.engine.saveData.unlockedSkins)) this.engine.saveData.unlockedSkins = [];
        for (const sid of allIds) {
          if (!this.engine.saveData.unlockedSkins.includes(sid)) {
            this.engine.saveData.unlockedSkins.push(sid);
          }
        }
        this.engine.persistSave();
        this.renderSkinRecruitCenter();
        this.renderBarracks();
      },
      `🎨 [測試] 已解鎖全部 ${Object.keys(window.WWIIStick.UNIT_SKINS || {}).length} 套歷史外觀（含特典 SP）！`
    );
    bindTesterBtn(
      'btn-test-battle',
      () => {
        const applied = this.engine.testerBattleBoost();
        if (!applied) this.showToast('⚠️ 請先進入戰鬥再使用戰場補給！');
        return applied;
      },
      '💰 [測試] 已補充 +5000 軍費並清空所有冷卻！'
    );
    bindTesterBtn(
      'btn-test-tour',
      () => {
        if (this.el.settingsModal) this.el.settingsModal.classList.add('hidden');
        this.openMenu(false);
        this.showHQView('title');
        setTimeout(() => this.startHqFeatureTour(), 180);
      },
      '🧭 [測試] 已啟動司令部 Zoom-In 功能導覽！'
    );
    const btnJumpWave = document.getElementById('btn-test-jump-wave');
    if (btnJumpWave) {
      btnJumpWave.addEventListener('click', () => {
        const inp = document.getElementById('input-test-wave');
        const targetW = Math.max(1, Math.min(100, parseInt(inp ? inp.value : '15', 10) || 15));
        if (inp) inp.value = String(targetW);
        this.stopBarracksPreviewLoop();
        this.stopLoadoutStageLoop();
        this.stopBpPreviewLoop();
        this.buildUnitButtons();
        this.buildSupportButtons();
        if (this.el.settingsModal) this.el.settingsModal.classList.add('hidden');
        if (this.el.rogueModal) this.el.rogueModal.classList.add('hidden');
        if (this.el.menuModal) this.el.menuModal.classList.add('hidden');
        if (this.menuBg) this.menuBg.stop();
        const jumped = this.engine.testerJumpToEndlessWave(targetW);
        this.engine.sound.playClick();
        this.showToast(`🌊 [測試] 已直接跳至無盡生存 第 ${jumped} 波！`);
      });
    }
    document.getElementById('btn-start-endless').addEventListener('click', () => {
      this.stopBarracksPreviewLoop();
      this.stopLoadoutStageLoop();
      this.buildUnitButtons();
      this.buildSupportButtons();
      this.el.menuModal.classList.add('hidden');
      if (this.menuBg) this.menuBg.stop();
      this.engine.startEndless();
    });
    document.querySelectorAll('.pose-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.barracksPose = btn.dataset.pose || 'idle';
        document.querySelectorAll('.pose-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.engine.sound.playClick();
      });
    });
    if (this.el.btnBarracksPromote) {
      this.el.btnBarracksPromote.addEventListener('click', () => {
        const uid = this.selectedBarracksUnitId;
        if (this.engine.promoteUnit(uid)) {
          const uDef = window.WWIIStick.UNIT_TYPES[uid];
          this.buildUnitButtons();
          this.renderCampaignAndUpgrades();
          this.showToast(`🎖️ ${uDef ? uDef.name : uid} 晉升為 Lv.${this.engine.getUnitVet(uid).rank}！`);
        }
      });
    }

    if (this.el.btnBarracksAutoFlags) {
      this.el.btnBarracksAutoFlags.addEventListener('click', () => {
        const uid = this.selectedBarracksUnitId;
        const res = this.engine.autoEquipRecommendedFlags(uid);
        if (!res.ok) {
          this.showToast(`⚠️ ${res.error}`);
          return;
        }
        this.renderBarracks();
        this.renderTraitRecruitCenter();
        if (res.equippedPhys === 0 && res.equippedPsych === 0) {
          this.showToast('⚠️ 庫存尚無此流派推薦特質，請先至軍醫鑑定所取得！');
        } else {
          this.showToast(`✨ 已依「${res.reason}」裝配 ${res.equippedPhys} 身理 ＋ ${res.equippedPsych} 心理！`);
        }
      });
    }

    // Recruit Center Tab Switcher (Units vs Rorschach Clinic & Flag Shop)
    if (this.el.rorschachCanvas && window.WWIIStick.RorschachClinic) {
      this.rorschachClinic = new window.WWIIStick.RorschachClinic(this.el.rorschachCanvas);
    }

    if (this.el.btnTabUnits && this.el.btnTabTraits) {
      const switchRecruitTab = (tab) => {
        const isUnits = tab === 'units';
        const isTraits = tab === 'traits';
        const isSkins = tab === 'skins';
        this.el.btnTabUnits.classList.toggle('active', isUnits);
        this.el.btnTabTraits.classList.toggle('active', isTraits);
        if (this.el.btnTabSkins) this.el.btnTabSkins.classList.toggle('active', isSkins);
        if (this.el.recruitPaneUnits) this.el.recruitPaneUnits.classList.toggle('hidden', !isUnits);
        if (this.el.recruitPaneTraits) this.el.recruitPaneTraits.classList.toggle('hidden', !isTraits);
        if (this.el.recruitPaneSkins) this.el.recruitPaneSkins.classList.toggle('hidden', !isSkins);
        if (this.rorschachClinic) {
          if (isTraits) this.rorschachClinic.start();
          else this.rorschachClinic.stop();
        }
        if (isSkins) {
          this.renderSkinRecruitCenter();
          this.startBpPreviewLoop();
        } else {
          this.stopBpPreviewLoop();
        }
        this.engine.sound.playClick();
      };
      this.el.btnTabUnits.addEventListener('click', () => switchRecruitTab('units'));
      this.el.btnTabTraits.addEventListener('click', () => switchRecruitTab('traits'));
      if (this.el.btnTabSkins) {
        this.el.btnTabSkins.addEventListener('click', () => switchRecruitTab('skins'));
      }
    }

    this.bpPreviewSkinId = 'roc_german_div';
    this.bpPreviewPose = 'idle';
    this.bpShowingMissions = false;
    this.bpRafId = null;
    this.bpTime = 0;
    this.bpLastTs = 0;
    this.bpTrackDragged = false;

    if (this.el.bpPoseBar) {
      this.el.bpPoseBar.querySelectorAll('[data-bp-pose]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.bpPreviewPose = btn.dataset.bpPose || 'idle';
          this.el.bpPoseBar.querySelectorAll('[data-bp-pose]').forEach((b) =>
            b.classList.toggle('active', b === btn)
          );
          this.engine.sound.playClick();
        });
      });
    }

    if (this.el.btnBpToggleMissions) {
      this.el.btnBpToggleMissions.addEventListener('click', () => {
        this.bpShowingMissions = !this.bpShowingMissions;
        this.engine.sound.playClick();
        this.renderSkinRecruitCenter();
      });
    }

    if (this.el.bpTrackScroll) {
      const scroller = this.el.bpTrackScroll;
      let isDown = false;
      let startX = 0;
      let startScrollLeft = 0;
      let hasMoved = false;

      scroller.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        isDown = true;
        hasMoved = false;
        startX = e.pageX;
        startScrollLeft = scroller.scrollLeft;
        scroller.classList.add('is-dragging');
      });
      window.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        const dx = e.pageX - startX;
        if (Math.abs(dx) > 5) hasMoved = true;
        if (hasMoved) {
          e.preventDefault();
          scroller.scrollLeft = startScrollLeft - dx;
        }
      });
      window.addEventListener('mouseup', () => {
        if (!isDown) return;
        isDown = false;
        scroller.classList.remove('is-dragging');
        if (hasMoved) {
          this.bpTrackDragged = true;
          setTimeout(() => {
            this.bpTrackDragged = false;
          }, 80);
        }
      });
      scroller.addEventListener(
        'wheel',
        (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            scroller.scrollLeft += e.deltaY;
          }
        },
        { passive: false }
      );
    }

    if (this.el.btnClaimGoogleSkin) {
      this.el.btnClaimGoogleSkin.addEventListener('click', () => {
        this.engine.sound.playClick();
        if (this.bpPreviewSkinId !== 'roc_german_div') {
          this.bpPreviewSkinId = 'roc_german_div';
          this.renderSkinRecruitCenter();
          return;
        }
        const isLoggedIn = !!(this.cloud && this.cloud.user);
        if (isLoggedIn) {
          this.engine.unlockGoogleSpecialSkin();
          this.engine.equipSkin('rifleman', 'roc_german_div');
          this.showToast('🛡️ 已裝備特典外觀「國軍德械師（第 88 師精銳）」！');
          this.renderSkinRecruitCenter();
          this.renderBarracks();
        } else if (this.cloud && typeof this.cloud.signIn === 'function') {
          this.cloud.signIn();
        } else {
          this.showToast('⚠️ 請先在主封面左上角登入 Google 帳號即可免費領取！');
        }
      });
    }

    if (this.el.bpPreviewActionBtn) {
      this.el.bpPreviewActionBtn.addEventListener('click', () => {
        const sid = this.bpPreviewSkinId || 'roc_german_div';
        const skin = (window.WWIIStick.UNIT_SKINS || {})[sid];
        if (!skin) return;
        this.engine.sound.playClick();
        const unlocked = this.engine.saveData.unlockedSkins || [];
        if (sid === 'roc_german_div' && !unlocked.includes(sid)) {
          const isLoggedIn = !!(this.cloud && this.cloud.user);
          if (isLoggedIn) {
            this.engine.unlockGoogleSpecialSkin();
            this.engine.equipSkin('rifleman', 'roc_german_div');
            this.showToast('🛡️ 已解鎖並裝備特典外觀「國軍德械師」！');
            this.renderSkinRecruitCenter();
            this.renderBarracks();
          } else if (this.cloud && typeof this.cloud.signIn === 'function') {
            this.cloud.signIn();
          } else {
            this.showToast('⚠️ 請先在主封面左上角登入 Google 帳號即可免費領取！');
          }
          return;
        }
        if (unlocked.includes(sid)) {
          this.engine.equipSkin(skin.unitId, sid);
          this.showToast(`✨ 已為「${(window.WWIIStick.UNIT_TYPES[skin.unitId] || {}).name || skin.unitId}」裝備 ${skin.name}！`);
          this.renderSkinRecruitCenter();
          this.renderBarracks();
          return;
        }
        const tier = (window.WWIIStick.ENDLESS_PASS_TIERS || []).find((t) => t.kind === 'skin' && t.skinId === sid);
        const info = this.engine.getEndlessPassInfo();
        if (tier && info.level >= tier.level && !info.bp.claimedTiers.includes(tier.level)) {
          const res = this.engine.claimEndlessPassTier(tier.level);
          if (res.ok) {
            this.engine.sound.playWhistle();
            this.showToast(`🎁 已領取並裝備 Lv.${tier.level} 外觀：${skin.name}！`);
            this.renderCampaignAndUpgrades();
            this.renderSkinRecruitCenter();
          }
        }
      });
    }
    if (this.el.btnBpClaimAll) {
      this.el.btnBpClaimAll.addEventListener('click', () => {
        let claimedMissions = 0;
        let claimedTiers = 0;
        let gainedXp = 0;
        for (const m of window.WWIIStick.ENDLESS_PASS_MISSIONS || []) {
          let guard = 0;
          while (guard++ < 20) {
            const res = this.engine.claimEndlessPassMission(m.id);
            if (!res.ok) break;
            claimedMissions++;
            gainedXp += res.xp || 0;
          }
        }
        const info = this.engine.getEndlessPassInfo();
        for (const t of window.WWIIStick.ENDLESS_PASS_TIERS || []) {
          if (t.level <= info.level && !info.bp.claimedTiers.includes(t.level)) {
            const res = this.engine.claimEndlessPassTier(t.level);
            if (res.ok) claimedTiers++;
          }
        }
        if (claimedMissions > 0 || claimedTiers > 0) {
          this.engine.sound.playWhistle();
          this.showToast(`✨ 一鍵領取成功！任務 +${gainedXp} XP，領取 ${claimedTiers} 項通行證獎勵！`);
          this.renderCampaignAndUpgrades();
          this.renderSkinRecruitCenter();
        } else {
          this.showToast('目前尚無可領取的任務或獎勵，快去無盡模式累積進度吧！');
        }
      });
    }

    if (this.el.btnClinicPsych && this.el.btnClinicPhys) {
      const setClinicMode = (mode) => {
        const isPsych = mode === 'psych';
        this.el.btnClinicPsych.classList.toggle('active', isPsych);
        this.el.btnClinicPhys.classList.toggle('active', !isPsych);
        if (this.el.clinicChoicesPsych) this.el.clinicChoicesPsych.classList.toggle('hidden', !isPsych);
        if (this.el.clinicChoicesPhys) this.el.clinicChoicesPhys.classList.toggle('hidden', isPsych);
        if (this.el.clinicPromptLabel) {
          this.el.clinicPromptLabel.innerHTML = isPsych
            ? `軍醫：「注視墨跡，憑第一直覺回答你看見了什麼？」（每次鑑定 ${window.WWIIStick.icon('medal', 13)} 2 勳章）`
            : `軍醫：「選擇新兵體檢重點項目，檢定其生理體格特徵！」（每次體檢 ${window.WWIIStick.icon('medal', 13)} 2 勳章）`;
        }
        if (this.el.btnClinicNewPlate) this.el.btnClinicNewPlate.classList.toggle('hidden', !isPsych);
        if (this.rorschachClinic) this.rorschachClinic.setMode(mode);
        this.engine.sound.playClick();
      };
      this.el.btnClinicPsych.addEventListener('click', () => setClinicMode('psych'));
      this.el.btnClinicPhys.addEventListener('click', () => setClinicMode('phys'));
    }

    if (this.el.btnClinicNewPlate) {
      this.el.btnClinicNewPlate.addEventListener('click', () => {
        if (this.rorschachClinic) this.rorschachClinic.newPlate();
        this.engine.sound.playClick();
      });
    }

    document.querySelectorAll('.clinic-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.examKind || 'psych';
        const bias = btn.dataset.examBias || 'fire';
        const res = this.engine.conductMedicalExam(kind, bias);
        if (!res.ok) {
          this.showToast(`⚠️ ${res.error}`);
          return;
        }
        if (this.rorschachClinic) {
          this.rorschachClinic.triggerStamp(res.def);
        }
        if (this.el.clinicResultStrip) {
          this.el.clinicResultStrip.classList.remove('hidden');
          this.el.clinicResultStrip.style.borderColor = res.def.color;
          this.el.clinicResultStrip.innerHTML = `
            <div>
              <strong style="color:${res.def.color};font-size:14px;">${res.def.icon} ${res.def.name} [${this.getFlagRarityLabel(res.def.rarity)}]</strong>
              <span style="font-size:11px;color:#fde047;margin-left:6px;">${res.isNew ? '🆕 首次檢出！' : `庫存 +1（共 ${res.ownedCount}）`}</span>
            </div>
            ${this.formatFlagPills(res.def)}
          `;
        }
        this.renderCampaignAndUpgrades();
      });
    });

    const btnShopRefresh = document.getElementById('btn-flag-shop-refresh');
    if (btnShopRefresh) {
      btnShopRefresh.addEventListener('click', () => {
        const r = this.engine.refreshFlagShop(false);
        if (!r.ok) {
          this.showToast(`⚠️ ${r.error}`);
        } else {
          this.renderCampaignAndUpgrades();
          this.showToast('🔄 已刷新身心特質商店！');
        }
      });
    }

    // Visual Military Field Encyclopedia 4-Tab Switcher
    const guideTabs = [
      { key: 'enc', btn: this.el.btnGuideTabEnc, pane: this.el.guidePaneEnc },
      { key: 'manual', btn: this.el.btnGuideTabManual, pane: this.el.guidePaneManual },
      { key: 'modes', btn: document.getElementById('btn-guide-tab-modes'), pane: document.getElementById('guide-pane-modes') },
      { key: 'vets', btn: document.getElementById('btn-guide-tab-vets'), pane: document.getElementById('guide-pane-vets') },
    ];
    if (this.el.btnGuideTabEnc && this.el.btnGuideTabManual) {
      const switchGuideTab = (tabKey) => {
        for (const t of guideTabs) {
          const active = t.key === tabKey;
          if (t.btn) t.btn.classList.toggle('active', active);
          if (t.pane) t.pane.classList.toggle('hidden', !active);
        }
        this.engine.sound.playClick();
      };
      for (const t of guideTabs) {
        if (t.btn) t.btn.addEventListener('click', () => switchGuideTab(t.key));
      }
    }

    this.activeEncCat = 'all';
    document.querySelectorAll('.enc-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeEncCat = btn.dataset.encCat || 'all';
        document.querySelectorAll('.enc-filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.engine.sound.playClick();
        this.renderPsychEncyclopedia();
      });
    });

    // Scheme 1: Trait Picker Dossier Modal Events
    this.traitPickerKind = 'phys';
    if (this.el.btnOpenTraitPicker) {
      this.el.btnOpenTraitPicker.addEventListener('click', () => this.openTraitPickerModal('phys'));
    }
    if (this.el.btnCloseTraitPicker && this.el.traitPickerModal) {
      this.el.btnCloseTraitPicker.addEventListener('click', () => {
        this.el.traitPickerModal.classList.add('hidden');
        this.engine.sound.playClick();
      });
      this.el.traitPickerModal.addEventListener('click', (e) => {
        if (e.target === this.el.traitPickerModal) this.el.traitPickerModal.classList.add('hidden');
      });
    }
    if (this.el.btnPickerTabPhys) {
      this.el.btnPickerTabPhys.addEventListener('click', () => {
        this.traitPickerKind = 'phys';
        this.renderTraitPickerModal();
      });
    }
    if (this.el.btnPickerTabPsych) {
      this.el.btnPickerTabPsych.addEventListener('click', () => {
        this.traitPickerKind = 'psych';
        this.renderTraitPickerModal();
      });
    }
    if (this.el.btnPickerAutoFlags) {
      this.el.btnPickerAutoFlags.addEventListener('click', () => {
        if (this.el.btnBarracksAutoFlags) this.el.btnBarracksAutoFlags.click();
      });
    }

    if (this.el.btnCloseEncModal && this.el.encDetailModal) {
      this.el.btnCloseEncModal.addEventListener('click', () => {
        this.el.encDetailModal.classList.add('hidden');
        this.engine.sound.playClick();
      });
      this.el.encDetailModal.addEventListener('click', (e) => {
        if (e.target === this.el.encDetailModal) {
          this.el.encDetailModal.classList.add('hidden');
        }
      });
    }

    // Unified Task Force Squad Panorama drag-and-drop listeners
    if (this.el.squadPanoramaWrap) {
      const wrap = this.el.squadPanoramaWrap;
      const getSlotFromX = (clientX) => {
        const rect = wrap.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(0.999, (clientX - rect.left) / Math.max(1, rect.width)));
        return Math.floor(ratio * 5);
      };
      wrap.addEventListener('dragover', (e) => {
        if (this.dragPayload && this.dragPayload.kind === 'unit') {
          e.preventDefault();
          wrap.classList.add('drag-over-stage');
          this.squadDragHoverSlot = getSlotFromX(e.clientX);
        }
      });
      wrap.addEventListener('dragleave', (e) => {
        if (!wrap.contains(e.relatedTarget)) {
          wrap.classList.remove('drag-over-stage');
          this.squadDragHoverSlot = -1;
        }
      });
      wrap.addEventListener('drop', (e) => {
        if (!this.dragPayload || this.dragPayload.kind !== 'unit') return;
        e.preventDefault();
        wrap.classList.remove('drag-over-stage');
        const targetSlot = getSlotFromX(e.clientX);
        this.squadDragHoverSlot = -1;
        this.dropUnitIntoSlot(this.dragPayload.id, targetSlot);
      });
    }
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setDifficulty(btn.dataset.diff);
        this.engine.sound.playClick();
        this.renderCampaignAndUpgrades();
      });
    });
    if (this.el.warDiffSelect) {
      this.el.warDiffSelect.addEventListener('change', (e) => {
        this.engine.setDifficulty(e.target.value);
        this.engine.sound.playClick();
        this.renderCampaignAndUpgrades();
      });
    }
    if (this.el.btnWarResetZoom) {
      this.el.btnWarResetZoom.addEventListener('click', () => {
        this.engine.sound.playClick();
        if (this.menuBg && typeof this.menuBg.resetZoom === 'function') {
          this.menuBg.resetZoom();
        }
        this.el.btnWarResetZoom.classList.add('hidden');
        if (this.el.btnWarReplayBrief) this.el.btnWarReplayBrief.classList.add('hidden');
      });
    }
    if (this.el.btnWarReplayBrief) {
      this.el.btnWarReplayBrief.addEventListener('click', () => {
        this.engine.sound.playClick();
        if (this.menuBg && typeof this.menuBg.replayCurrentBattle === 'function') {
          this.menuBg.replayCurrentBattle();
        }
      });
    }
    const switchTheater = (theater) => {
      if (this.activeWarTheater === theater) return;
      this.engine.sound.playClick();
      this.activeWarTheater = theater;
      if (this.menuBg && typeof this.menuBg.setTheater === 'function') {
        this.menuBg.setTheater(theater);
      }
      if (this.el.btnWarResetZoom) this.el.btnWarResetZoom.classList.add('hidden');
      if (this.el.btnWarReplayBrief) this.el.btnWarReplayBrief.classList.add('hidden');
      this.renderWarRoomHub();
    };
    if (this.el.btnTheaterEurope) this.el.btnTheaterEurope.addEventListener('click', () => switchTheater('europe'));
    if (this.el.btnTheaterChina) this.el.btnTheaterChina.addEventListener('click', () => switchTheater('china'));
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => this.showHQView(btn.dataset.nav));
    });

    this.el.btnDeploySelected.addEventListener('click', () => {
      if (this.engine.isStageUnlocked(this.selectedLevelId, this.selectedSubStage)) {
        this.launchLevelWithStory(this.selectedLevelId, this.selectedSubStage);
      }
    });

    const refundBtn = document.getElementById('btn-refund-upgrades');
    if (refundBtn) {
      refundBtn.addEventListener('click', () => {
        const refunded = this.engine.refundUpgrades();
        this.renderCampaignAndUpgrades();
        this.showToast(refunded > 0 ? `🔄 已免費洗點，返還 ${refunded} 點軍備點數！` : '目前沒有已投入的軍備點數可返還');
      });
    }

    document.getElementById('btn-reset-save').addEventListener('click', () => {
      this.engine.resetSave();
      this.selectedLevelId = 1;
      this.selectedSubStage = 1;
      this.renderCampaignAndUpgrades();
      this.showToast('存檔已重置');
    });

    document.getElementById('btn-result-retry').addEventListener('click', () => {
      this.el.resultModal.classList.add('hidden');
      if (this.engine.state.isStealth) this.engine.startStealthMission(this.engine.state.stealth ? this.engine.state.stealth.missionId : 101);
      else if (this.engine.state.isEndless) this.engine.startEndless();
      else this.engine.startLevel(this.engine.state.level.id, this.engine.state.subStage || 1);
    });

    document.getElementById('btn-result-menu').addEventListener('click', () => {
      const wasTutorial = !!(this.engine.state && this.engine.state.isTutorial);
      this.el.resultModal.classList.add('hidden');
      if (this.engine.canvas) this.engine.canvas.style.cursor = '';
      this.openMenu(false);
      if (wasTutorial && !this.engine.saveData.hqTourDone) {
        this.showHQView('title');
        setTimeout(() => this.startHqFeatureTour(), 320);
      }
    });

    this.el.btnResultNext.addEventListener('click', () => {
      this.el.resultModal.classList.add('hidden');
      if (this.engine.state.isTutorial) {
        const nextCh = (this.engine.state.tutorialChapter || 1) + 1;
        if (nextCh <= 3) {
          this.engine.startTutorial(nextCh);
          return;
        }
      }
      const perCamp = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
      const curLvl = this.engine.state.level.id;
      const curSub = this.engine.state.subStage || 1;
      let nextLvl = curLvl;
      let nextSub = curSub + 1;
      if (nextSub > perCamp) {
        nextLvl = Math.min(window.WWIIStick.CAMPAIGN_LEVELS.length, curLvl + 1);
        nextSub = 1;
      }
      this.selectedLevelId = nextLvl;
      this.selectedSubStage = nextSub;
      this.launchLevelWithStory(nextLvl, nextSub);
    });

    // Frontline Newspaper Navigation (Put-Down -> Pick-Up Animation)
    if (this.el.btnPaperPrev) {
      this.el.btnPaperPrev.addEventListener('click', () => {
        if (this.selectedLevelId > 1) {
          this.switchNewspaperIssue(this.selectedLevelId - 1, -1);
        }
      });
    }
    if (this.el.btnPaperNext) {
      this.el.btnPaperNext.addEventListener('click', () => {
        const nextId = this.selectedLevelId + 1;
        if (nextId <= window.WWIIStick.CAMPAIGN_LEVELS.length && this.engine.isStageUnlocked(nextId, 1)) {
          this.switchNewspaperIssue(nextId, 1);
        }
      });
    }
    if (this.el.btnRogueReroll) {
      this.el.btnRogueReroll.addEventListener('click', () => {
        this.engine.rerollRogueOffer();
      });
    }
    if (this.el.btnTogglePaperDrawer && this.el.newspaperDrawer) {
      this.el.btnTogglePaperDrawer.addEventListener('click', () => {
        this.engine.sound.playClick();
        const isOpen = this.el.newspaperDrawer.classList.toggle('is-open');
        this.el.btnTogglePaperDrawer.innerHTML = isOpen
          ? `${window.WWIIStick.icon('newspaper', 13)} 期號速選 01–15 ▼`
          : `${window.WWIIStick.icon('newspaper', 13)} 期號速選 01–15 ▲`;
      });
    }
    // Bind click on each of the 5 asymmetric newspaper articles
    document.querySelectorAll('.bs-article[data-sub]').forEach((art) => {
      art.addEventListener('click', () => {
        const sub = Number(art.dataset.sub) || 1;
        if (!this.engine.isStageUnlocked(this.selectedLevelId, sub)) return;
        this.selectedSubStage = sub;
        this.engine.sound.playClick();
        this.renderCampaignAndUpgrades();
      });
    });
  }

  showHQView(viewName) {
    this.engine.sound.playClick();
    document.querySelectorAll('.hq-view').forEach((v) => v.classList.remove('active'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.add('active');
    if (viewName === 'barracks') {
      this.stopLoadoutStageLoop();
      this.stopBpPreviewLoop();
      this.barracksHoverSpec = null;
      this.barracksHoverSpec2 = null;
      this.renderCampaignAndUpgrades();
      this.startBarracksPreviewLoop();
    } else if (viewName === 'loadout') {
      this.stopBarracksPreviewLoop();
      this.stopBpPreviewLoop();
      this.renderCampaignAndUpgrades();
      this.startLoadoutStageLoop();
    } else if (viewName === 'recruit') {
      this.stopBarracksPreviewLoop();
      this.stopLoadoutStageLoop();
      this.renderCampaignAndUpgrades();
      this.renderRecruitCenter();
      if (this.el.recruitPaneSkins && !this.el.recruitPaneSkins.classList.contains('hidden')) {
        this.startBpPreviewLoop();
      }
    } else if (viewName === 'leaderboard') {
      this.stopBarracksPreviewLoop();
      this.stopLoadoutStageLoop();
      this.stopBpPreviewLoop();
      this.renderLeaderboard();
    } else if (viewName === 'squad-roster') {
      this.stopBarracksPreviewLoop();
      this.stopLoadoutStageLoop();
      this.stopBpPreviewLoop();
      this.renderNamedSquadRoster();
    } else {
      this.stopBarracksPreviewLoop();
      this.stopLoadoutStageLoop();
      this.stopBpPreviewLoop();
      if (viewName === 'map' || viewName === 'armory') {
        this.renderCampaignAndUpgrades();
        if (viewName === 'armory' && !this._techCamInited) {
          this._techCamInited = true;
          requestAnimationFrame(() => this.resetTechCamera());
        }
      }
    }
  }

  launchLevelWithStory(levelId, subStage = 1) {
    const btm = document.getElementById('bottom-hud');
    if (btm) btm.classList.remove('hidden');
    if (this.engine.canvas) this.engine.canvas.style.cursor = '';
    if (window.WWIIStick.resizeCanvas) window.WWIIStick.resizeCanvas();
    this.stopBarracksPreviewLoop();
    this.stopLoadoutStageLoop();
    this.stopBpPreviewLoop();
    this.buildUnitButtons();
    this.buildSupportButtons();
    this.el.menuModal.classList.add('hidden');
    if (this.menuBg) this.menuBg.stop();
    if (this.cutscene && subStage === 1) {
      this.cutscene.play(levelId, () => {
        this.engine.startLevel(levelId, subStage);
      });
    } else if (this.cutscene && subStage > 1 && typeof this.cutscene.playStageAdvance === 'function') {
      this.cutscene.playStageAdvance(levelId, subStage, () => {
        this.engine.startLevel(levelId, subStage);
      });
    } else {
      this.engine.startLevel(levelId, subStage);
    }
  }

  updateStanceButtonLabels(isEndless) {
    const ic = (name) => (window.WWIIStick.icon ? window.WWIIStick.icon(name, 14) : '');
    const labels = isEndless
      ? {
          defend: `${ic('shield')} 駐防 1 壕`,
          attack: `${ic('shield')} 駐防 2 壕`,
          retreat: `${ic('shield')} 駐防 3 壕`,
        }
      : {
          defend: `${ic('shield')} 防守`,
          attack: `${ic('swords')} 進攻`,
          retreat: `${ic('retreat')} 撤退`,
        };
    this.el.stanceBtns.forEach((b) => {
      const keyEl = b.querySelector('.key-badge, .hotkey');
      const keyHtml = keyEl ? keyEl.outerHTML : '';
      const txt = labels[b.dataset.stance] || b.textContent;
      b.innerHTML = `${keyHtml}<span>${txt}</span>`;
    });
  }

  setStanceUI(stance) {
    this.engine.setStance(stance);
    this.el.stanceBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.stance === stance);
    });
  }

  openMenu(canResume) {
    this.engine.setPaused(true);
    if (this.el.tacticalPauseBanner) this.el.tacticalPauseBanner.classList.add('hidden');
    if (this.el.radioTelegram) this.el.radioTelegram.classList.add('hidden');
    const perCamp = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    const maxUnlockedLvl = Math.min(
      window.WWIIStick.CAMPAIGN_LEVELS.length,
      Math.floor(((this.engine.saveData.unlockedStage || 1) - 1) / perCamp) + 1
    );
    const pendingAdv = !canResume ? this.engine.pendingNewspaperAdvance : null;
    if (pendingAdv && pendingAdv.toLevel <= window.WWIIStick.CAMPAIGN_LEVELS.length) {
      // Show the just-cleared newspaper first, then physically put it down and pick up the next issue!
      this.engine.pendingNewspaperAdvance = null;
      this.selectedLevelId = pendingAdv.fromLevel;
      this.selectedSubStage = perCamp;
    } else {
      this.selectedLevelId = Math.min(this.selectedLevelId || maxUnlockedLvl, maxUnlockedLvl);
      if (!this.engine.isStageUnlocked(this.selectedLevelId, this.selectedSubStage)) {
        this.selectedSubStage = 1;
      }
    }
    this.renderCampaignAndUpgrades();
    this.el.btnResume.classList.toggle('hidden', !canResume || !this.engine.state.running || !!this.engine.state.result);
    this.showHQView(canResume ? 'title' : 'map');
    this.el.menuModal.classList.remove('hidden');
    if (this.menuBg) this.menuBg.start();

    if (pendingAdv && pendingAdv.toLevel <= window.WWIIStick.CAMPAIGN_LEVELS.length) {
      setTimeout(() => {
        if (!this.el.menuModal.classList.contains('hidden')) {
          this.switchNewspaperIssue(pendingAdv.toLevel, 1);
          this.showToast(`📰 新戰報送達！展開第 ${String(pendingAdv.toLevel).padStart(2, '0')} 期號外`);
        }
      }, 900);
    }
  }

  switchNewspaperIssue(targetLevelId, dir = 1) {
    if (this._isFlippingNewspaper) return;
    if (targetLevelId < 1 || targetLevelId > window.WWIIStick.CAMPAIGN_LEVELS.length) return;
    if (!this.engine.isStageUnlocked(targetLevelId, 1)) return;
    if (targetLevelId === this.selectedLevelId) return;

    const sheet = this.el.newspaperSheet;
    const perCamp = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    if (this.engine.sound && typeof this.engine.sound.playPaperTurn === 'function') {
      this.engine.sound.playPaperTurn();
    } else {
      this.engine.sound.playClick();
    }

    const applyTarget = () => {
      this.selectedLevelId = targetLevelId;
      let bestSub = 1;
      for (let s = 1; s <= perCamp; s++) {
        if (this.engine.isStageUnlocked(targetLevelId, s)) bestSub = s;
      }
      this.selectedSubStage = bestSub;
      this.renderCampaignAndUpgrades();
    };

    if (!sheet) {
      applyTarget();
      return;
    }

    this._isFlippingNewspaper = true;
    sheet.classList.remove('is-pickup', 'is-putdown');
    void sheet.offsetWidth;
    sheet.classList.add('is-putdown');

    setTimeout(() => {
      applyTarget();
      sheet.classList.remove('is-putdown');
      void sheet.offsetWidth;
      sheet.classList.add('is-pickup');
      setTimeout(() => {
        sheet.classList.remove('is-pickup');
        this._isFlippingNewspaper = false;
      }, 420);
    }, 310);
  }

  renderNewspaperPhoto(level) {
    const canvas = this.el.newspaperPhotoCanvas;
    if (!canvas || !level) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Vintage sepia newsprint base sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#cfc2a5');
    sky.addColorStop(0.58, '#a6987c');
    sky.addColorStop(1, '#5d5342');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const theme = level.theme || 'normandy';
    const groundY = h * 0.72;

    // Distant horizon silhouette & clouds
    ctx.fillStyle = 'rgba(42, 35, 26, 0.22)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(40 + i * 82, 34 + (i % 2) * 14, 48, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Theme-specific historical halftone illustration
    ctx.save();
    ctx.fillStyle = '#2d261c';
    ctx.strokeStyle = '#1f1a13';

    if (theme === 'normandy' || theme === 'iwojima' || theme === 'dunkirk') {
      // Sea & landing craft / destroyer + beach hedgehogs + cliffs
      ctx.fillStyle = '#4a4134';
      ctx.fillRect(0, groundY - 26, w, 28);
      ctx.fillStyle = '#251f16';
      ctx.beginPath();
      ctx.moveTo(0, groundY - 20);
      ctx.lineTo(w * 0.35, groundY - 58);
      ctx.lineTo(w * 0.6, groundY - 34);
      ctx.lineTo(w, groundY - 68);
      ctx.lineTo(w, groundY);
      ctx.lineTo(0, groundY);
      ctx.closePath();
      ctx.fill();
      // Landing craft silhouettes
      for (const lx of [78, 178, 285]) {
        ctx.fillStyle = '#1a150f';
        ctx.fillRect(lx, groundY - 14, 42, 12);
        ctx.fillRect(lx + 4, groundY - 22, 10, 8);
        ctx.beginPath();
        ctx.moveTo(lx + 42, groundY - 14);
        ctx.lineTo(lx + 52, groundY - 2);
        ctx.lineTo(lx + 42, groundY - 2);
        ctx.fill();
      }
      // Anti-tank hedgehogs
      ctx.lineWidth = 2.5;
      for (const hx of [130, 240, 355, 412]) {
        ctx.beginPath();
        ctx.moveTo(hx - 10, groundY + 18);
        ctx.lineTo(hx + 10, groundY - 2);
        ctx.moveTo(hx + 10, groundY + 18);
        ctx.lineTo(hx - 10, groundY - 2);
        ctx.moveTo(hx, groundY - 4);
        ctx.lineTo(hx, groundY + 20);
        ctx.stroke();
      }
    } else if (theme === 'ardennes' || theme === 'winter' || theme === 'stalingrad') {
      // Jagged ruins / winter pines & falling snow
      for (let i = 0; i < 12; i++) {
        const px = 18 + i * 39;
        const ph = 42 + ((i * 23) % 38);
        ctx.fillStyle = i % 2 === 0 ? '#2b241b' : '#3d3428';
        ctx.beginPath();
        ctx.moveTo(px, groundY - ph);
        ctx.lineTo(px - 16, groundY);
        ctx.lineTo(px + 16, groundY);
        ctx.closePath();
        ctx.fill();
      }
      // Ruined factory smokestack
      ctx.fillStyle = '#1d1711';
      ctx.fillRect(w * 0.62, groundY - 76, 18, 76);
      ctx.fillRect(w * 0.67, groundY - 52, 48, 52);
      // Snowflakes
      ctx.fillStyle = 'rgba(246, 239, 222, 0.72)';
      for (let i = 0; i < 42; i++) {
        const sx = (i * 73 + level.id * 19) % w;
        const sy = (i * 37 + level.id * 11) % h;
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (theme === 'elalamein' || theme === 'kursk') {
      // Desert dunes / steppe & tank silhouettes advancing
      ctx.fillStyle = '#3d3326';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.quadraticCurveTo(w * 0.25, groundY - 32, w * 0.52, groundY - 8);
      ctx.quadraticCurveTo(w * 0.8, groundY - 38, w, groundY - 12);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fill();
      // Tanks
      for (const [tx, sc] of [[95, 0.9], [225, 1.15], [348, 0.85]]) {
        ctx.save();
        ctx.translate(tx, groundY + 4);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#18140e';
        ctx.fillRect(-26, -12, 52, 14);
        ctx.fillRect(-14, -22, 26, 11);
        ctx.fillRect(10, -19, 28, 3);
        ctx.restore();
      }
    } else if (theme === 'britain' || theme === 'berlin' || theme === 'warsaw') {
      // Searchlights + gothic skyline + bombers
      ctx.fillStyle = 'rgba(245, 236, 210, 0.28)';
      for (const [bx, tx] of [[80, 190], [230, 140], [360, 270]]) {
        ctx.beginPath();
        ctx.moveTo(bx, groundY);
        ctx.lineTo(tx - 24, 0);
        ctx.lineTo(tx + 24, 0);
        ctx.closePath();
        ctx.fill();
      }
      // Ruined city skyline & dome
      ctx.fillStyle = '#1b1610';
      ctx.fillRect(28, groundY - 54, 44, 54);
      ctx.fillRect(92, groundY - 82, 34, 82);
      ctx.beginPath();
      ctx.arc(230, groundY - 46, 32, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(184, groundY - 46, 92, 46);
      ctx.fillRect(306, groundY - 68, 50, 68);
      ctx.fillRect(374, groundY - 48, 56, 48);
    } else if (theme === 'rhine' || theme === 'marketgarden') {
      // Arched steel bridge + paratroopers descending
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1c1711';
      ctx.beginPath();
      ctx.moveTo(10, groundY - 8);
      ctx.lineTo(w - 10, groundY - 8);
      ctx.stroke();
      for (const ax of [95, 230, 365]) {
        ctx.beginPath();
        ctx.arc(ax, groundY - 8, 54, Math.PI, 0);
        ctx.stroke();
      }
      // Parachutes in sky
      for (const [px, py] of [[110, 44], [205, 28], [320, 52]]) {
        ctx.fillStyle = '#241e16';
        ctx.beginPath();
        ctx.arc(px, py, 12, Math.PI, 0);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px - 11, py);
        ctx.lineTo(px, py + 18);
        ctx.moveTo(px + 11, py);
        ctx.lineTo(px, py + 18);
        ctx.stroke();
      }
    } else {
      // Caen / Monte Cassino / Plague Front — ruined abbey, hills, smoke plumes
      ctx.fillStyle = '#2b241a';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(w * 0.28, groundY - 48);
      ctx.lineTo(w * 0.55, groundY - 68);
      ctx.lineTo(w * 0.82, groundY - 36);
      ctx.lineTo(w, groundY - 12);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fill();
      ctx.fillStyle = '#19140e';
      ctx.fillRect(w * 0.44, groundY - 88, 70, 34);
      ctx.fillRect(w * 0.47, groundY - 102, 16, 16);
    }

    // Foreground ground strip + advancing Allied stick-figure squad silhouettes
    ctx.fillStyle = '#211b14';
    ctx.fillRect(0, groundY, w, h - groundY);

    // Smoke plumes & artillery burst
    ctx.fillStyle = 'rgba(248, 240, 220, 0.45)';
    ctx.beginPath();
    ctx.arc(w * 0.78, groundY - 22, 18, 0, Math.PI * 2);
    ctx.arc(w * 0.82, groundY - 36, 14, 0, Math.PI * 2);
    ctx.fill();

    // Silhouetted stickman soldiers charging right
    ctx.strokeStyle = '#efe5ce';
    ctx.fillStyle = '#efe5ce';
    ctx.lineWidth = 2.4;
    for (const [sx, sy] of [[56, groundY + 34], [98, groundY + 40], [148, groundY + 32], [198, groundY + 38]]) {
      ctx.beginPath();
      ctx.arc(sx, sy - 22, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx, sy - 18);
      ctx.lineTo(sx - 2, sy - 5);
      ctx.lineTo(sx - 8, sy + 6);
      ctx.moveTo(sx - 2, sy - 5);
      ctx.lineTo(sx + 7, sy + 5);
      ctx.moveTo(sx, sy - 14);
      ctx.lineTo(sx + 13, sy - 16); // rifle
      ctx.stroke();
    }

    // Vintage halftone dot grain & vignette overlay
    ctx.fillStyle = 'rgba(20, 15, 10, 0.14)';
    for (let y = 0; y < h; y += 6) {
      for (let x = (y % 12 === 0 ? 0 : 3); x < w; x += 6) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18,14,9,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Press stamp badge in photo corner + archival film scratches
    ctx.strokeStyle = 'rgba(245, 236, 212, 0.2)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const sx = ((level.id * 97 + i * 113) % (w - 40)) + 20;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + (i % 2 ? 3 : -2), h);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(235, 224, 198, 0.85)';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`WIRE PHOTO #${String(level.id).padStart(2, '0')}-44`, 10, 16);
    ctx.restore();
  }

  renderNewspaperMiniPhoto(level) {
    const canvas = this.el.newspaperPhotoMini;
    if (!canvas || !level) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Vintage sepia trench/artillery close-up sketch
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#c8ba9a');
    bg.addColorStop(0.65, '#8f8166');
    bg.addColorStop(1, '#3b3326');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const gy = h * 0.68;
    // Smoke plumes
    ctx.fillStyle = 'rgba(30, 24, 17, 0.35)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(38 + i * 48, 26 + ((i + level.id) % 2) * 10, 18 + (i % 2) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sandbag parapet & artillery cannon silhouette
    ctx.fillStyle = '#1f1912';
    ctx.fillRect(0, gy, w, h - gy);
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.ellipse(14 + i * 22, gy, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Field gun / mortar silhouette
    ctx.strokeStyle = '#16110b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.56, gy + 2);
    ctx.lineTo(w * 0.78, gy - 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.54, gy + 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#2c2419';
    ctx.fill();
    ctx.strokeStyle = '#d9ccb0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Two crouching observers in foreground
    ctx.strokeStyle = '#efe3c6';
    ctx.fillStyle = '#efe3c6';
    ctx.lineWidth = 2;
    for (const sx of [52, 86]) {
      ctx.beginPath();
      ctx.arc(sx, gy - 14, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx, gy - 10);
      ctx.lineTo(sx - 2, gy + 2);
      ctx.moveTo(sx, gy - 7);
      ctx.lineTo(sx + 10, gy - 11);
      ctx.stroke();
    }

    // Halftone dots
    ctx.fillStyle = 'rgba(18, 14, 9, 0.16)';
    for (let y = 0; y < h; y += 5) {
      for (let x = (y % 10 === 0 ? 0 : 2); x < w; x += 5) {
        ctx.fillRect(x, y, 1.4, 1.4);
      }
    }
  }

  closeMenu() {
    this.stopBarracksPreviewLoop();
    this.stopLoadoutStageLoop();
    this.stopBpPreviewLoop();
    if (this.rorschachClinic) this.rorschachClinic.stop();
    this.el.menuModal.classList.add('hidden');
    if (this.menuBg) this.menuBg.stop();
    if (this.engine.state.running && !this.engine.state.result) {
      this.engine.setPaused(false);
    }
  }

  renderCampaignAndUpgrades() {
    const save = this.engine.saveData;
    this.el.upgradeBadge.textContent = save.upgradePoints;
    const totalUnits = Object.keys(window.WWIIStick.UNIT_TYPES || {}).length || 19;
    if (this.el.unlockedUnitsBadge) this.el.unlockedUnitsBadge.textContent = (save.unlockedUnits || []).length;
    if (this.el.totalUnitsBadge) this.el.totalUnitsBadge.textContent = totalUnits;
    if (this.el.medalsBadge) this.el.medalsBadge.textContent = save.medals || 0;
    if (this.el.mapMedalsBadge) this.el.mapMedalsBadge.textContent = save.medals || 0;
    if (this.el.barracksMedalsBadge) this.el.barracksMedalsBadge.textContent = save.medals || 0;
    if (this.el.recruitMedalsBadge) this.el.recruitMedalsBadge.textContent = save.medals || 0;
    const anyPromotable = this.engine.hasAnyPromotableUnit();
    if (this.el.barracksAlertDot) this.el.barracksAlertDot.classList.toggle('hidden', !anyPromotable);
    if (this.el.mapBarracksDot) this.el.mapBarracksDot.classList.toggle('hidden', !anyPromotable);
    if (this.el.bestWaveBadge) {
      const bw = save.bestEndlessWave || 0;
      const rk = typeof window.WWIIStick.getEndlessRank === 'function' ? window.WWIIStick.getEndlessRank(bw) : null;
      this.el.bestWaveBadge.textContent = rk ? `${bw} 波・${rk.title}` : `${bw}`;
    }
    if (this.el.tutorialBtnSub) {
      this.el.tutorialBtnSub.textContent = save.tutorialDone ? '已完成 ✓' : '+3 勳章';
    }
    if (this.el.mapPointsBadge) this.el.mapPointsBadge.textContent = save.upgradePoints;
    if (this.el.armoryPointsBadge) this.el.armoryPointsBadge.textContent = save.upgradePoints;
    document.querySelectorAll('.diff-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === (save.difficulty || 'normal'));
    });
    if (this.el.warDiffSelect) {
      this.el.warDiffSelect.value = save.difficulty || 'normal';
    }
    this.renderWarRoomHub();

    // 1944 Frontline Newspaper Campaign Selector (1 Issue = 1 Campaign = 5 Sub-Stages)
    const perCamp = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    const totalLevels = window.WWIIStick.CAMPAIGN_LEVELS.length;
    const sel =
      window.WWIIStick.CAMPAIGN_LEVELS.find((l) => l.id === this.selectedLevelId) || window.WWIIStick.CAMPAIGN_LEVELS[0];
    if (!this.engine.isStageUnlocked(sel.id, this.selectedSubStage)) {
      this.selectedSubStage = 1;
    }
    const subTpl =
      (window.WWIIStick.SUBSTAGE_TEMPLATES || []).find((s) => s.sub === this.selectedSubStage) ||
      window.WWIIStick.SUBSTAGE_TEMPLATES[0];

    const issueDates = [
      '1944年6月6日 • 諾曼第特刊',
      '1944年7月9日 • 卡昂戰報',
      '1944年12月18日 • 阿登急電',
      '1945年3月7日 • 萊茵河號外',
      '1945年4月22日 • 柏林總攻',
      '1942年10月23日 • 北非戰線',
      '1942年11月19日 • 伏爾加河號外',
      '1944年8月1日 • 維斯瓦河特刊',
      '1944年9月17日 • 空降突擊報',
      '1944年10月12日 • 疫區封鎖令',
      '1945年2月19日 • 太平洋特派',
      '1940年9月15日 • 倫敦防空號外',
      '1943年7月12日 • 裝甲大會戰',
      '1944年5月18日 • 義大利山岳報',
      '1940年5月29日 • 敦克爾克急電',
    ];
    const shortNames = [
      '諾曼第', '卡昂', '阿登', '萊茵河', '柏林',
      '阿拉曼', '史達林格勒', '華沙', '市場花園', '瘟疫防線',
      '硫磺島', '不列顛', '庫爾斯克', '卡西諾', '敦克爾克',
    ];

    const campStars = this.engine.getCampaignStars(sel.id);
    const maxCampStars = perCamp * 3;
    const clearedCampaign = this.engine.isStageUnlocked(sel.id + 1, 1) || (save.stageStars && save.stageStars[`${sel.id}-${perCamp}`] > 0);
    const issuePad = String(sel.id).padStart(2, '0');

    const editions = [
      { brand: '倫 敦 前 線 號 外', motto: 'D-DAY CHRONICLE • 盟軍遠征軍司令部授權發行', paper: 'paper-navy', layout: 'layout-classic', icon: '⚓', ad1: ['防水軍用懷錶', '登陸官兵指定配發'], ad2: ['登陸艇搶修處', '海峽運輸線日夜運作'], f1: '拂曉潮汐漸退，登陸艇頂著大西洋海浪搶灘，工兵冒雨爆破鋼鐵拒馬。', f3: '灘頭火力交織成網，盟軍步兵依托彈坑逐尺推進，艦砲支援呼嘯而至。', f4: '峭壁碉堡群出現缺口，突擊群沿著崖壁小徑包抄敵後指揮所。' },
      { brand: '諾 曼 第 戰 區 日 報', motto: 'CAEN DISPATCH • 法蘭西解放戰線特刊', paper: 'paper-cream', layout: 'layout-mirror', icon: '⚒', ad1: ['野戰工兵爆破手冊', '巷戰破牆必備指南'], ad2: ['自由法蘭西廣播', '每日晚間八時播音'], f1: '城郊石屋林立，偵察兵在鐘樓廢墟間標定敵軍狙擊點。', f3: '卡昂市中心爆發慘烈巷戰，重機槍於斷垣殘壁間封鎖十字路口。', f4: '裝甲縱隊碾過碎石街壘，迫使敵軍撤往奧恩河東岸。' },
      { brand: '西 線 冬 日 特 刊', motto: 'ARDENNES EXTRA • 暴風雪急凍戰報', paper: 'paper-frost', layout: 'layout-wide-hero', icon: '❄', ad1: ['極寒防凍羊毛大衣', '零下二十度保暖御寒'], ad2: ['巴斯托涅補給空投', '放晴即刻投放彈藥'], f1: '濃霧籠罩阿登松林，巡邏隊踩著及膝積雪摸黑探查敵軍裝甲蹤跡。', f3: '暴風雪壓低能見度，敵軍迫擊砲與雪地狙擊手令戰線陷入苦戰。', f4: '寒冬清晨天空乍放晴光，盟軍反擊縱隊沿林道楔入敵軍側翼。' },
      { brand: '萊 茵 渡 河 速 報', motto: 'RHINE EXPRESS • 跨河總攻特派員急電', paper: 'paper-navy', layout: 'layout-extra-split', icon: '🌉', ad1: ['工兵浮橋緊急徵召', '重型渡河駁船隊招募'], ad2: ['戰地砲兵觀測鏡', '精準校正對岸火力'], f1: '河霧瀰漫之際，先遣突擊舟悄然抵近東岸泥濘河灘。', f3: '敵岸要塞砲火猛烈封鎖橋頭堡，我軍工兵頂著砲彈搶修浮橋。', f4: '重裝甲跨過萊茵鐵橋，對岸防線全面動搖。' },
      { brand: '歐 洲 勝 利 號 外', motto: 'BERLIN FINAL EDITION • 終戰總攻特大號', paper: 'paper-soot', layout: 'layout-classic', icon: '★', ad1: ['總攻榮譽勳章鑄造', '全軍功勳將士嘉獎'], ad2: ['戰地記者凱旋特集', '歷史時刻現場紀實'], f1: '砲兵萬砲齊發照亮柏林夜空，突擊尖兵殺入外環防禦圈。', f3: '國會大廈外圍烈焰沖天，雙方在每一層廢墟展開殊死肉搏。', f4: '紅藍旗幟逼近核心地堡，最後的鋼鐵堡壘即將瓦解。' },
      { brand: '北 非 沙 漠 戰 報', motto: 'DESERT RAT DAILY • 撒哈拉熱浪前線版', paper: 'paper-sand', layout: 'layout-mirror', icon: '☀', ad1: ['沙漠防沙護目鏡', '風暴行軍必備裝備'], ad2: ['開羅淡水淨化錠', '高溫補給站限時領取'], f1: '炙熱沙丘之上，裝甲偵察車掀滾滾黃沙探明敵軍雷區。', f3: '沙塵暴席捲阿拉曼高地，戰車砲口火光在黃霧中此起彼落。', f4: '工兵清出雷區通道，盟軍裝甲師群發動沙漠包抄。' },
      { brand: '伏 爾 加 前 線 真 理 報', motto: 'VOLGA FRONT • 誓死守衛每一寸焦土', paper: 'paper-soot', layout: 'layout-wide-hero', icon: '🎯', ad1: ['紅軍狙擊鏡校準所', '焦土巷戰精準點殺'], ad2: ['拖拉機廠戰車急造', '出廠即刻開赴前線'], f1: '焦黑瓦礫堆中，狙擊二人組於彈坑與工廠高塔間獵殺敵軍軍官。', f3: '伏爾加河渡輪冒火運送援軍，雙方於拖拉機廠車間拉鋸數晝夜。', f4: '冬季反攻鉗形合圍成形，焦土防線迎來逆轉契機。' },
      { brand: '維 斯 瓦 黎 明 報', motto: 'WARSAW UNDERGROUND • 城市起義秘密印行', paper: 'paper-cream', layout: 'layout-extra-split', icon: '📻', ad1: ['地下暗號無線電班', '午夜短波秘密聯絡'], ad2: ['街壘醫護志願隊', '全城緊急募集繃帶'], f1: '下水道與地窖化作秘密通道，起義先鋒突襲敵軍街角哨所。', f3: '老城區街壘砲聲隆隆，游擊隊與正規軍聯手死守廣場防線。', f4: '夜襲爆破敵軍裝甲縱隊，曙光照亮維斯瓦河畔。' },
      { brand: '空 降 師 閃 電 特 刊', motto: 'AIRBORNE GAZETTE • 天降奇兵奪橋行動', paper: 'paper-navy', layout: 'layout-mirror', icon: '🪂', ad1: ['絲質降落傘檢驗所', '空降突擊隊專屬整備'], ad2: ['阿納姆橋頭堡密電', '裝甲縱隊加速馳援'], f1: '數百朵傘花綻放荷蘭天空，空降先鋒迅速控制公路要道。', f3: '孤軍堅守鐵橋兩端，彈藥告急之際呼喚空投物資與砲火支援。', f4: '地面裝甲主力打通地獄公路，與空降官兵勝利會師。' },
      { brand: '戰 地 防 疫 戒 嚴 報', motto: 'QUARANTINE GAZETTE • 疫區封鎖特別令', paper: 'paper-toxic', layout: 'layout-extra-split', icon: '☣', ad1: ['軍醫盤尼西林配給', '前線戰士優先施打'], ad2: ['防毒面具濾罐更換', '每日早晚強制檢查'], f1: '濃黃瘴氣籠罩低窪沼澤，防化偵察班標記安全推進走廊。', f3: '疫病陰影與高壓砲火雙重夾擊，戰地醫療兵成為穩定士氣關鍵。', f4: '火燄噴射隊淨化受污染塹壕，強行撕開隔離區防線。' },
      { brand: '太 平 洋 艦 隊 特 報', motto: 'PACIFIC FLEET DAILY • 火山黑沙灘搶灘號外', paper: 'paper-volcanic', layout: 'layout-wide-hero', icon: '🌋', ad1: ['陸戰隊噴火器整備', '清剿坑道碉堡利器'], ad2: ['艦隊支援補給艦', '海上醫院全天候待命'], f1: '艦砲轟鳴震撼火山黑沙灘，陸戰隊涉過鬆軟火山灰艱難推進。', f3: '摺缽山暗堡交織成火網，工兵與火燄噴射兵協同拔除地堡群。', f4: '高地稜線全面肅清，星條旗準備插上火山之巔。' },
      { brand: '倫 敦 防 空 號 外', motto: 'LONDON BLITZ DAILY • 不列顛永不屈服', paper: 'paper-soot', layout: 'layout-classic', icon: '✈', ad1: ['防空洞夜間燈火令', '警報響起請即刻避難'], ad2: ['皇家空軍雷達觀測', '海岸預警站急徵人員'], f1: '探照燈柱劃破倫敦夜空，防空高射砲火織起鋼鐵天幕。', f3: '空襲警報此起彼落，地面守軍於火光濃煙中攔截敵軍空降突擊。', f4: '黎明前敵機編隊折返，不列顛防線巍然屹立。' },
      { brand: '鋼 鐵 草 原 大 會 戰', motto: 'KURSK ARMOR DAILY • 史上最大裝甲對決', paper: 'paper-sand', layout: 'layout-classic', icon: '⚙', ad1: ['反戰車穿甲彈專欄', '重甲弱點圖解大全'], ad2: ['裝甲師履帶搶修廠', '野戰焊接三十分鐘完工'], f1: '廣袤草原地動山搖，反戰車壕與雷區迎戰第一波裝甲洪流。', f3: '數百輛戰車近距離對轟，黑煙蔽日、砲殼如雨落下。', f4: '敵軍重裝甲集群耗盡衝力，我軍裝甲反擊群全面輾壓。' },
      { brand: '義 大 利 山 岳 戰 報', motto: 'MONTE CASSINO POST • 古修道院高地攻堅', paper: 'paper-cream', layout: 'layout-mirror', icon: '⛰', ad1: ['阿爾卑斯山地軍靴', '碎石陡坡防滑強化'], ad2: ['修道院高地觀測哨', '迫擊砲仰角修正表'], f1: '陡峭岩坡遍布碎石與暗哨，山地突擊隊藉濃霧攀升奪取山腳據點。', f3: '修道院廢墟居高臨下壓制全線，我軍迫擊砲與狙擊手展開對決。', f4: '側翼山道奇襲得手，古修道院防線終於宣告易手。' },
      { brand: '海 峽 撤 離 急 電', motto: 'DUNKIRK DISPATCH • 發電機行動奇蹟號外', paper: 'paper-navy', layout: 'layout-extra-split', icon: '⛵', ad1: ['民船徵集緊急公告', '凡能渡海小艇速赴港口'], ad2: ['英吉利海峽潮汐表', '夜間登船秩序須知'], f1: '無數民用漁船與驅逐艦雲集海峽，斷後部隊於防波堤構築首道防線。', f3: '敵軍俯衝轟炸機與裝甲先鋒步步進逼，海灘防線寸土不讓。', f4: '最後一批官兵順利登船，這場背水一戰將載入史冊。' },
    ];
    const ed = editions[sel.id - 1] || editions[0];

    if (this.el.newspaperSheet) {
      this.el.newspaperSheet.classList.remove(
        'paper-cream', 'paper-navy', 'paper-frost', 'paper-sand', 'paper-soot', 'paper-toxic', 'paper-volcanic',
        'layout-classic', 'layout-mirror', 'layout-wide-hero', 'layout-extra-split'
      );
      this.el.newspaperSheet.classList.add(ed.paper, ed.layout);
    }
    if (this.el.newspaperBrand) this.el.newspaperBrand.textContent = ed.brand;
    if (this.el.newspaperMotto) this.el.newspaperMotto.textContent = ed.motto;
    if (this.el.newsAdIcon) this.el.newsAdIcon.textContent = ed.icon;
    if (this.el.newsAd1Title) this.el.newsAd1Title.textContent = ed.ad1[0];
    if (this.el.newsAd1Sub) this.el.newsAd1Sub.textContent = ed.ad1[1];
    if (this.el.newsAd2Title) this.el.newsAd2Title.textContent = ed.ad2[0];
    if (this.el.newsAd2Sub) this.el.newsAd2Sub.textContent = ed.ad2[1];

    const f1El = document.querySelector('#news-article-1 [data-role="filler"]');
    const f3El = document.querySelector('#news-article-3 [data-role="filler"]');
    const f4El = document.querySelector('#news-article-4 [data-role="filler"]');
    if (f1El) f1El.textContent = ed.f1;
    if (f3El) f3El.textContent = ed.f3;
    if (f4El) f4El.textContent = ed.f4;

    if (this.el.newspaperIssueNo) {
      this.el.newspaperIssueNo.textContent = `第 ${issuePad} 號 • EXTRA EDITION`;
    }
    if (this.el.newspaperDate) {
      this.el.newspaperDate.textContent = issueDates[sel.id - 1] || `1944年 • 第 ${issuePad} 期`;
    }
    if (this.el.newspaperStarsSummary) {
      this.el.newspaperStarsSummary.textContent = `戰星 ${campStars} / ${maxCampStars} ★`;
    }
    if (this.el.newspaperClearedStamp) {
      this.el.newspaperClearedStamp.classList.toggle('hidden', !clearedCampaign);
    }
    if (this.el.newspaperPhotoCaption) {
      this.el.newspaperPhotoCaption.textContent = `▲ 前線戰地記者實拍：${sel.name} — ${sel.terrainLabel || '核心戰區'}`;
    }
    this.renderNewspaperPhoto(sel);
    this.renderNewspaperMiniPhoto(sel);

    // Update Prev / Next Newspaper Buttons
    if (this.el.btnPaperPrev) {
      this.el.btnPaperPrev.disabled = sel.id <= 1;
    }
    if (this.el.btnPaperNext) {
      const nextUnlocked = sel.id < totalLevels && this.engine.isStageUnlocked(sel.id + 1, 1);
      this.el.btnPaperNext.disabled = !nextUnlocked;
    }

    // Populate Normally-Hidden 01-15 Quick-Jump Issue Strip
    if (this.el.newspaperIssueStrip) {
      this.el.newspaperIssueStrip.innerHTML = '';
      for (let i = 0; i < totalLevels; i++) {
        const lvl = window.WWIIStick.CAMPAIGN_LEVELS[i];
        const unlocked = this.engine.isStageUnlocked(lvl.id, 1);
        const done = this.engine.isStageUnlocked(lvl.id + 1, 1) || (save.stageStars && save.stageStars[`${lvl.id}-${perCamp}`] > 0);
        const chip = document.createElement('button');
        chip.className = `issue-chip ${lvl.id === sel.id ? 'active' : ''} ${done ? 'is-done' : ''}`;
        chip.disabled = !unlocked;
        chip.title = `${lvl.name}`;
        chip.innerHTML = `${String(lvl.id).padStart(2, '0')} ${shortNames[i] || ''}${done ? ' ✓' : unlocked ? '' : ` ${window.WWIIStick.icon('lock', 11)}`}`;
        if (unlocked) {
          chip.addEventListener('click', () => {
            this.switchNewspaperIssue(lvl.id, lvl.id > this.selectedLevelId ? 1 : -1);
          });
        }
        this.el.newspaperIssueStrip.appendChild(chip);
      }
    }

    this.el.dossierTag.textContent = `OPERATION ${issuePad} • 階段 ${sel.id}-${subTpl.sub}`;
    this.el.dossierTitle.textContent = `${sel.name}：${subTpl.titleSuffix}`;
    this.el.dossierDesc.textContent = subTpl.brief || sel.desc;

    // Populate the 5 Asymmetric Newspaper Article Blocks (1-1 through 1-5)
    for (const tpl of window.WWIIStick.SUBSTAGE_TEMPLATES) {
      const art = document.getElementById(`news-article-${tpl.sub}`);
      if (!art) continue;
      const subUnlocked = this.engine.isStageUnlocked(sel.id, tpl.sub);
      const stCount = (save.stageStars && save.stageStars[`${sel.id}-${tpl.sub}`]) || 0;
      const isSelected = tpl.sub === this.selectedSubStage;

      art.classList.toggle('is-selected', isSelected);
      art.classList.toggle('is-locked', !subUnlocked);

      const codeEl = art.querySelector('[data-role="code"]');
      const titleEl = art.querySelector('[data-role="title"]');
      const briefEl = art.querySelector('[data-role="brief"]');
      const starsEl = art.querySelector('[data-role="stars"]');
      const stampEl = art.querySelector('[data-role="stamp"]');
      const censorEl = art.querySelector('[data-role="censor"]');

      const vCfg =
        typeof window.WWIIStick.getStageVictoryConfig === 'function'
          ? window.WWIIStick.getStageVictoryConfig(sel.id, tpl.sub)
          : null;
      if (codeEl) codeEl.textContent = `${sel.id}-${tpl.sub}`;
      if (titleEl) titleEl.textContent = tpl.titleSuffix;
      if (briefEl) {
        briefEl.innerHTML = vCfg
          ? `<span class="bs-win-tag">${vCfg.badge}</span> ${vCfg.desc}`
          : tpl.brief;
      }
      if (starsEl) starsEl.innerHTML = subUnlocked ? '★'.repeat(stCount) + '☆'.repeat(3 - stCount) : window.WWIIStick.icon('lock', 12);
      if (stampEl) stampEl.classList.toggle('hidden', stCount <= 0);
      if (censorEl) censorEl.classList.toggle('hidden', subUnlocked);
    }

    if (this.el.dossierTerrain) {
      this.el.dossierTerrain.textContent = sel.terrainDesc || sel.terrainLabel || '標準地形';
    }
    const scaledBunkerHp = Math.round(sel.enemyBunkerHp * subTpl.bunkerMult);
    const scaledPts = Math.max(1, Math.round(subTpl.rewardPoints + (sel.id >= 5 && subTpl.sub === perCamp ? 2 : 0)));
    this.el.dossierBunker.innerHTML = `${scaledBunkerHp} HP${subTpl.allowBoss && sel.boss ? ` + ${window.WWIIStick.icon('skull', 12)} 頭目` : ''}`;
    this.el.dossierReward.textContent = `+${scaledPts} 軍備點 / +${subTpl.rewardMedals} 勳章`;
    this.el.dossierUnits.textContent = sel.allowedUnits
      .map((id) => (window.WWIIStick.UNIT_TYPES[id] ? window.WWIIStick.UNIT_TYPES[id].name : id))
      .join(' / ');

    // Update Mission Dossier Loadout Preview + Skill Loadout Preview + Picker Grids
    const loadout = save.loadout || [];
    const skillLoadout = save.skillLoadout || ['artillery', 'paratroopers'];
    if (this.el.mapLoadoutCount) this.el.mapLoadoutCount.textContent = loadout.length;
    if (this.el.loadoutCountBadge) this.el.loadoutCountBadge.textContent = loadout.length;
    if (this.el.skillLoadoutCountBadge) this.el.skillLoadoutCountBadge.textContent = skillLoadout.length;

    if (this.el.dossierLoadoutPreview) {
      this.el.dossierLoadoutPreview.innerHTML = '';
      for (let i = 0; i < 5; i++) {
        const uid = loadout[i];
        const u = uid ? window.WWIIStick.UNIT_TYPES[uid] : null;
        const chip = document.createElement('div');
        chip.className = 'loadout-slot-chip';
        chip.innerHTML = u ? `${u.icon}<span>${u.name.slice(0, 3)}</span>` : '<span>空位</span>';
        this.el.dossierLoadoutPreview.appendChild(chip);
      }
    }

    if (this.el.dossierSkillPreview) {
      this.el.dossierSkillPreview.innerHTML = '';
      const keys = ['Q', 'W'];
      for (let i = 0; i < 2; i++) {
        const sid = skillLoadout[i];
        const sk = sid ? window.WWIIStick.SUPPORT_SKILLS[sid] : null;
        const chip = document.createElement('div');
        chip.className = 'skill-slot-chip';
        chip.innerHTML = sk ? `<span>${keys[i]}</span> ${sk.icon} <strong>${sk.name}</strong>` : `<span>${keys[i]}</span> 空位`;
        this.el.dossierSkillPreview.appendChild(chip);
      }
    }

    if (this.el.skillLoadoutGrid) {
      this.el.skillLoadoutGrid.innerHTML = '';
      const keys = ['Q', 'W'];
      for (const sk of Object.values(window.WWIIStick.SUPPORT_SKILLS)) {
        const slotIdx = skillLoadout.indexOf(sk.id);
        const isSelected = slotIdx !== -1;
        const card = document.createElement('div');
        card.className = `loadout-card ${isSelected ? 'selected' : ''}`;
        card.draggable = true;
        card.innerHTML = `
          ${isSelected ? `<span class="loadout-slot-badge">${keys[slotIdx]}</span>` : ''}
          <div class="loadout-card-icon" style="font-size:22px;">${sk.icon}</div>
          <div class="loadout-card-body">
            <h4>${sk.name}</h4>
            <p>${sk.desc}</p>
            <div class="loadout-card-cost">★${sk.cost} • 冷卻 ${sk.cooldown}s</div>
          </div>
          <span class="drag-grip">⋮⋮</span>
        `;
        card.addEventListener('dragstart', (e) => {
          this.dragPayload = { kind: 'skill', id: sk.id, fromSlot: slotIdx !== -1 ? slotIdx : null };
          card.classList.add('dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', `skill:${sk.id}`);
          }
        });
        card.addEventListener('dragend', () => {
          card.classList.remove('dragging');
          this.dragPayload = null;
        });
        card.addEventListener('click', () => {
          const idx = save.skillLoadout.indexOf(sk.id);
          if (idx !== -1) {
            if (save.skillLoadout.length <= 1) {
              this.showToast('⚠️ 至少必須保留 1 種火力支援技能！');
              return;
            }
            save.skillLoadout.splice(idx, 1);
            this.lastDroppedSkillSlot = -1;
          } else {
            if (save.skillLoadout.length >= 2) {
              this.showToast('💡 可直接拖曳到上方 Q / W 槽位直接替換！');
              return;
            }
            save.skillLoadout.push(sk.id);
            this.lastDroppedSkillSlot = save.skillLoadout.length - 1;
          }
          this.engine.persistSave();
          this.engine.sound.playClick();
          this.buildSupportButtons();
          this.renderCampaignAndUpgrades();
        });
        this.el.skillLoadoutGrid.appendChild(card);
      }
    }

    if (this.el.loadoutGrid) {
      this.el.loadoutGrid.innerHTML = '';
      for (const u of Object.values(window.WWIIStick.UNIT_TYPES)) {
        const unlocked = this.engine.isUnitUnlocked(u.id);
        const slotIdx = loadout.indexOf(u.id);
        const isSelected = slotIdx !== -1;
        const vet = this.engine.getUnitVet(u.id);
        const rankInfo = window.WWIIStick.VETERAN_RANKS[vet.rank - 1] || window.WWIIStick.VETERAN_RANKS[0];
        const card = document.createElement('div');
        card.className = `loadout-card ${isSelected ? 'selected' : ''} ${unlocked ? '' : 'locked-unit'}`;
        card.draggable = unlocked;
        card.innerHTML = `
          ${isSelected ? `<span class="loadout-slot-badge">${slotIdx + 1}</span>` : ''}
          <div class="loadout-card-icon">${u.icon}</div>
          <div class="loadout-card-body">
            <h4>${unlocked ? '' : '🔒 '}${u.name} ${unlocked && rankInfo.badge ? `<span style="color:#facc15;font-size:12px;">${rankInfo.badge}</span>` : ''}</h4>
            <p>${unlocked ? u.desc : '尚未招募，請至「🎫 盟軍徵兵處」使用戰功勳章招募解鎖！'}</p>
            <div class="loadout-card-cost">★${u.cost} • 血量 ${u.hp}${unlocked ? ` • Lv.${vet.rank} ${rankInfo.name}` : ' • 未解鎖'}</div>
          </div>
          ${unlocked ? '<span class="drag-grip">⋮⋮</span>' : ''}
        `;
        if (unlocked) {
          card.addEventListener('dragstart', (e) => {
            this.dragPayload = { kind: 'unit', id: u.id, fromSlot: slotIdx !== -1 ? slotIdx : null };
            card.classList.add('dragging');
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', `unit:${u.id}`);
            }
          });
          card.addEventListener('dragend', () => {
            card.classList.remove('dragging');
            this.dragPayload = null;
          });
        }
        card.addEventListener('click', () => {
          if (!unlocked) {
            this.showToast('🔒 此兵種尚未招募！請前往「🎫 盟軍徵兵處」抽卡解鎖。');
            return;
          }
          const idx = save.loadout.indexOf(u.id);
          if (idx !== -1) {
            if (save.loadout.length <= 1) {
              this.showToast('⚠️ 至少必須保留 1 種兵種出戰！');
              return;
            }
            save.loadout.splice(idx, 1);
            this.lastDroppedUnitSlot = -1;
          } else {
            if (save.loadout.length >= 5) {
              this.showToast('💡 可直接拖曳卡片到上方 1-5 槽位替換士兵！');
              return;
            }
            save.loadout.push(u.id);
            const newIdx = save.loadout.length - 1;
            this.slotDropTimers[newIdx] = 1.35;
            this.lastDroppedUnitSlot = newIdx;
            this.playUnitEquipSound(u.id);
          }
          this.engine.persistSave();
          this.buildUnitButtons();
          this.renderCampaignAndUpgrades();
        });
        this.el.loadoutGrid.appendChild(card);
      }
    }

    this.renderActiveLoadoutDeck();

    // Constellation Strategic Tech Tree (36 Nodes)
    this.renderTechTree();
    const nvBadge = document.getElementById('named-vet-count-badge');
    if (nvBadge) nvBadge.textContent = String((save.namedVeterans || []).length);

    this.renderBarracks();
    this.renderRecruitCenter();
    this.renderPsychEncyclopedia();
  }

  initTechTreeControls() {
    if (this._techBound) return;
    this._techBound = true;
    this.selectedTechId = this.selectedTechId || 'income';
    this.techCam = this.techCam || { x: 18, y: 12, zoom: 0.86 };

    const viewport = document.getElementById('upgrade-list');
    const slider = document.getElementById('tech-zoom-slider');
    const btnIn = document.getElementById('btn-tech-zoom-in');
    const btnOut = document.getElementById('btn-tech-zoom-out');
    const btnReset = document.getElementById('btn-tech-reset-view');
    const btnResearch = document.getElementById('btn-tech-research');
    const branchTabs = document.getElementById('tech-branch-tabs');

    if (viewport) {
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let originX = 0;
      let originY = 0;
      let moved = false;

      viewport.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, input, .tech-hud-bl, .tech-hud-br')) return;
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        originX = this.techCam.x;
        originY = this.techCam.y;
        viewport.classList.add('is-dragging');
        try {
          viewport.setPointerCapture(e.pointerId);
        } catch (_) {}
      });

      viewport.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        this.techCam.x = originX + dx;
        this.techCam.y = originY + dy;
        this.applyTechTreeTransform();
      });

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        viewport.classList.remove('is-dragging');
        this._techJustDragged = moved;
        if (moved) {
          setTimeout(() => {
            this._techJustDragged = false;
          }, 80);
        }
      };
      viewport.addEventListener('pointerup', endDrag);
      viewport.addEventListener('pointercancel', endDrag);

      viewport.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          const rect = viewport.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const oldZoom = this.techCam.zoom;
          const delta = e.deltaY < 0 ? 0.08 : -0.08;
          const nextZoom = Math.max(0.58, Math.min(1.35, +(oldZoom + delta).toFixed(2)));
          if (nextZoom === oldZoom) return;
          // Zoom around cursor position
          const worldX = (mx - this.techCam.x) / oldZoom;
          const worldY = (my - this.techCam.y) / oldZoom;
          this.techCam.zoom = nextZoom;
          this.techCam.x = mx - worldX * nextZoom;
          this.techCam.y = my - worldY * nextZoom;
          this.applyTechTreeTransform();
        },
        { passive: false }
      );
    }

    if (slider) {
      slider.addEventListener('input', () => {
        this.techCam.zoom = Math.max(0.58, Math.min(1.35, Number(slider.value) / 100));
        this.applyTechTreeTransform();
      });
    }
    if (btnIn) {
      btnIn.addEventListener('click', () => {
        this.techCam.zoom = Math.min(1.35, +(this.techCam.zoom + 0.1).toFixed(2));
        this.applyTechTreeTransform();
      });
    }
    if (btnOut) {
      btnOut.addEventListener('click', () => {
        this.techCam.zoom = Math.max(0.58, +(this.techCam.zoom - 0.1).toFixed(2));
        this.applyTechTreeTransform();
      });
    }
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        this.resetTechCamera();
      });
    }
    if (branchTabs) {
      branchTabs.querySelectorAll('.tech-branch-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          const bId = tab.dataset.branch;
          this.focusTechBranch(bId);
        });
      });
    }
    if (btnResearch) {
      btnResearch.addEventListener('click', () => {
        if (!this.selectedTechId) return;
        if (this.engine.purchaseTech(this.selectedTechId)) {
          this.renderCampaignAndUpgrades();
        }
      });
    }
  }

  applyTechTreeTransform() {
    const stage = document.getElementById('tech-tree-stage');
    const slider = document.getElementById('tech-zoom-slider');
    if (stage && this.techCam) {
      // Soft clamp so the constellation never drifts completely out of sight
      this.techCam.x = Math.max(-1100, Math.min(240, this.techCam.x));
      this.techCam.y = Math.max(-860, Math.min(180, this.techCam.y));
      stage.style.transform = `translate(${Math.round(this.techCam.x)}px, ${Math.round(this.techCam.y)}px) scale(${this.techCam.zoom})`;
    }
    if (slider && this.techCam) {
      slider.value = String(Math.round(this.techCam.zoom * 100));
    }
  }

  resetTechCamera() {
    const viewport = document.getElementById('upgrade-list');
    const vw = viewport ? viewport.clientWidth || 880 : 880;
    const vh = viewport ? viewport.clientHeight || 560 : 560;
    const fitZoom = Math.max(0.58, Math.min(0.88, Math.min((vw - 24) / 1400, (vh - 30) / 1020)));
    this.techCam = {
      x: Math.round((vw - 1400 * fitZoom) * 0.45),
      y: Math.round((vh - 1020 * fitZoom) * 0.45),
      zoom: +fitZoom.toFixed(2),
    };
    this.applyTechTreeTransform();
  }

  focusTechBranch(branchId) {
    const branch = (window.WWIIStick.TECH_TREE_BRANCHES || []).find((b) => b.id === branchId);
    const viewport = document.getElementById('upgrade-list');
    if (!branch || !viewport) return;
    const vh = viewport.clientHeight || 560;
    const zoom = 0.92;
    this.techCam = {
      x: 16,
      y: Math.round(vh * 0.5 - (branch.focusY || branch.centerY || 145) * zoom),
      zoom,
    };
    this.applyTechTreeTransform();
    // Highlight active tab & select first node of that branch
    document.querySelectorAll('#tech-branch-tabs .tech-branch-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.branch === branchId);
    });
    const firstNode = (window.WWIIStick.TECH_TREE_NODES || []).find((n) => n.branch === branchId && n.tier === 1);
    if (firstNode) {
      this.selectedTechId = firstNode.id;
      this.renderTechTree();
    }
  }

  renderTechTree() {
    this.initTechTreeControls();
    const nodes = window.WWIIStick.TECH_TREE_NODES || [];
    const branches = window.WWIIStick.TECH_TREE_BRANCHES || [];
    const svg = document.getElementById('tech-tree-svg');
    const layer = document.getElementById('tech-tree-nodes-layer');
    const countEl = document.getElementById('tech-researched-count');
    if (!svg || !layer || nodes.length === 0) return;

    const branchMap = {};
    for (const b of branches) branchMap[b.id] = b;
    const nodeMap = {};
    for (const n of nodes) nodeMap[n.id] = n;

    // 1. Render SVG Constellation Prerequisite Lines & Mutual-Exclusion Arcs
    const svgParts = [];
    // Subtle horizontal branch dividers & lane watermarks
    branches.forEach((b, idx) => {
      const bandTop = idx * 255 + 16;
      svgParts.push(
        `<rect x="18" y="${bandTop}" width="1424" height="242" rx="14" fill="${b.color}" fill-opacity="0.032" stroke="${b.color}" stroke-opacity="0.12" stroke-width="1" />`
      );
      svgParts.push(
        `<text x="34" y="${bandTop + 22}" fill="${b.color}" fill-opacity="0.62" font-size="12" font-weight="800" letter-spacing="1.8">${b.name}</text>`
      );
    });

    // Prerequisite curves
    const drawnExcl = new Set();
    for (const n of nodes) {
      const st = this.engine.getTechStatus(n);
      const bCol = (branchMap[n.branch] && branchMap[n.branch].color) || '#60a5fa';
      const reqList = [...(n.requires || []), ...(n.requiresAny || [])];
      for (const req of reqList) {
        const parent = nodeMap[req.id];
        if (!parent) continue;
        const pLvl = this.engine.getTechLevel(parent.id);
        const met = pLvl >= req.level;
        const isActivePath = met && !st.excludedBy;
        const mx = (parent.x + n.x) * 0.5;
        const d = `M ${parent.x} ${parent.y} C ${mx} ${parent.y}, ${mx} ${n.y}, ${n.x} ${n.y}`;
        if (isActivePath) {
          svgParts.push(
            `<path d="${d}" fill="none" stroke="${bCol}" stroke-width="${st.lvl > 0 ? 3.2 : 2.2}" stroke-opacity="${st.lvl > 0 ? 0.92 : 0.62}" />`
          );
        } else {
          svgParts.push(
            `<path d="${d}" fill="none" stroke="#64748b" stroke-width="1.6" stroke-opacity="0.34" stroke-dasharray="5 5" />`
          );
        }
      }

      // Red dashed mutual-exclusion connector between T3 A/B and T5 A/B pairs
      if (n.exclusiveWith && nodeMap[n.exclusiveWith]) {
        const pairKey = [n.id, n.exclusiveWith].sort().join('|');
        if (!drawnExcl.has(pairKey)) {
          drawnExcl.add(pairKey);
          const other = nodeMap[n.exclusiveWith];
          const midX = (n.x + other.x) * 0.5;
          const midY = (n.y + other.y) * 0.5;
          svgParts.push(
            `<line x1="${n.x}" y1="${n.y}" x2="${other.x}" y2="${other.y}" stroke="#f87171" stroke-width="1.6" stroke-opacity="0.58" stroke-dasharray="4 4" />`
          );
          svgParts.push(
            `<rect x="${midX - 24}" y="${midY - 9}" width="48" height="18" rx="9" fill="#2a1114" stroke="#f87171" stroke-opacity="0.65" stroke-width="1" />`
          );
          svgParts.push(
            `<text x="${midX}" y="${midY + 4}" text-anchor="middle" fill="#fca5a5" font-size="10" font-weight="800">二選一</text>`
          );
        }
      }
    }
    svg.innerHTML = svgParts.join('');

    // 2. Render Minimalist Constellation Nodes (ONLY Glowing Circular Icon + Name!)
    layer.innerHTML = '';
    let researchedCount = 0;
    for (const n of nodes) {
      const st = this.engine.getTechStatus(n);
      if (st.lvl > 0) researchedCount++;
      const bCol = (branchMap[n.branch] && branchMap[n.branch].color) || '#60a5fa';
      const isSelected = n.id === this.selectedTechId;
      const ratio = st.maxLevel > 0 ? st.lvl / st.maxLevel : 0;
      const r = n.isCapstone ? 38 : 33;
      const circ = +(2 * Math.PI * r).toFixed(1);
      const dashOffset = +(circ * (1 - ratio)).toFixed(1);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tech-node is-${st.state}${isSelected ? ' is-selected' : ''}${n.isCapstone ? ' is-capstone' : ''}`;
      btn.style.left = `${n.x}px`;
      btn.style.top = `${n.y}px`;
      btn.style.setProperty('--node-col', bCol);
      btn.dataset.techId = n.id;

      const iconColor = st.excludedBy ? '#f87171' : st.maxed ? '#facc15' : st.lvl > 0 ? bCol : '#e2e8f0';
      const svgIcon = window.WWIIStick.techIcon ? window.WWIIStick.techIcon(n.id, n.isCapstone ? 29 : 24) : '';
      btn.innerHTML = `
        <div class="tech-node-orb" style="color:${iconColor};">
          <svg class="tech-node-ring" viewBox="0 0 ${(r + 4) * 2} ${(r + 4) * 2}">
            <circle cx="${r + 4}" cy="${r + 4}" r="${r}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="3" />
            ${
              ratio > 0
                ? `<circle cx="${r + 4}" cy="${r + 4}" r="${r}" fill="none" stroke="${st.maxed ? '#facc15' : bCol}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${dashOffset}" />`
                : ''
            }
          </svg>
          <span class="tech-node-icon">${svgIcon}</span>
        </div>
        <span class="tech-node-name">${n.name}</span>
      `;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this._techJustDragged) return;
        this.selectedTechId = n.id;
        this.engine.sound.playClick();
        this.renderTechTree();
      });

      layer.appendChild(btn);
    }

    if (countEl) countEl.textContent = String(researchedCount);
    this.applyTechTreeTransform();
    this.renderTechInspector();
  }

  renderTechInspector() {
    const node = this.engine.getTechNode(this.selectedTechId) || (window.WWIIStick.TECH_TREE_NODES || [])[0];
    if (!node) return;
    const st = this.engine.getTechStatus(node);
    const branch = (window.WWIIStick.TECH_TREE_BRANCHES || []).find((b) => b.id === node.branch);
    const tierLabels = { 1: 'T1 基礎', 2: 'T2 強化', 3: 'T3 戰術樞紐', 4: 'T4 分支二選一', 5: 'T5 高階樞紐', 6: 'T6 終極學說' };

    const branchEl = document.getElementById('tech-ins-branch');
    const tierEl = document.getElementById('tech-ins-tier');
    const orbEl = document.getElementById('tech-ins-orb');
    const iconEl = document.getElementById('tech-ins-icon');
    const nameEl = document.getElementById('tech-ins-name');
    const lvlEl = document.getElementById('tech-ins-level');
    const pipsEl = document.getElementById('tech-ins-pips');
    const quoteEl = document.getElementById('tech-ins-quote');
    const effectEl = document.getElementById('tech-ins-effect');
    const reqEl = document.getElementById('tech-ins-req');
    const costNoteEl = document.getElementById('tech-ins-cost-note');
    const btnResearch = document.getElementById('btn-tech-research');

    const ic = (name, sz = 14) => (window.WWIIStick.icon ? window.WWIIStick.icon(name, sz) : '');
    if (branchEl && branch) {
      const bIco = window.WWIIStick.branchIcon ? window.WWIIStick.branchIcon(branch.id, 14) : '';
      branchEl.innerHTML = `${bIco} ${branch.name}`;
      branchEl.style.borderColor = branch.color;
      branchEl.style.color = branch.color;
    }
    if (tierEl) tierEl.textContent = tierLabels[node.tier] || `T${node.tier}`;
    if (orbEl && branch) {
      const col = st.excludedBy ? '#ef4444' : st.maxed ? '#facc15' : branch.color;
      orbEl.style.borderColor = col;
      orbEl.style.color = col;
    }
    if (iconEl) {
      iconEl.innerHTML = window.WWIIStick.techIcon ? window.WWIIStick.techIcon(node.id, 30) : '';
    }
    if (nameEl) nameEl.textContent = node.name;
    if (lvlEl) lvlEl.textContent = `Lv. ${st.lvl} / ${st.maxLevel}`;
    if (pipsEl) {
      pipsEl.innerHTML = Array.from(
        { length: st.maxLevel },
        (_, i) => `<span class="pip ${i < st.lvl ? 'filled' : ''}"></span>`
      ).join('');
    }
    if (quoteEl) quoteEl.textContent = node.quote || '';
    if (effectEl) effectEl.textContent = node.effect || '';

    // Prerequisites & Mutual Exclusion pills
    if (reqEl) {
      const pills = [];
      if ((!node.requires || node.requires.length === 0) && (!node.requiresAny || node.requiresAny.length === 0)) {
        pills.push(`<div class="tech-req-pill is-ok">${ic('check', 13)} 初始基礎科技（無前置需求）</div>`);
      }
      if (node.requires && node.requires.length > 0) {
        for (const r of node.requires) {
          const rn = this.engine.getTechNode(r.id);
          const cur = this.engine.getTechLevel(r.id);
          const ok = cur >= r.level;
          pills.push(
            `<div class="tech-req-pill ${ok ? 'is-ok' : 'is-miss'}">${ic(ok ? 'check' : 'lock', 13)} 需前置：${rn ? rn.name : r.id} Lv.${r.level}（目前 Lv.${cur}）</div>`
          );
        }
      }
      if (node.requiresAny && node.requiresAny.length > 0) {
        const anyOk = node.requiresAny.some((r) => this.engine.getTechLevel(r.id) >= r.level);
        const names = node.requiresAny
          .map((r) => {
            const rn = this.engine.getTechNode(r.id);
            return `${rn ? rn.name : r.id} Lv.${r.level}`;
          })
          .join(' 或 ');
        pills.push(
          `<div class="tech-req-pill ${anyOk ? 'is-ok' : 'is-miss'}">${ic(anyOk ? 'check' : 'lock', 13)} 任一前置：${names}</div>`
        );
      }
      if (node.exclusiveWith) {
        const exNode = this.engine.getTechNode(node.exclusiveWith);
        if (st.excludedBy) {
          pills.push(
            `<div class="tech-req-pill is-excl">${ic('ban', 13)} 已選擇對立學說「${exNode ? exNode.name : node.exclusiveWith}」，若要改選請先免費洗點</div>`
          );
        } else {
          pills.push(
            `<div class="tech-req-pill is-excl">${ic('zap', 13)} 與「${exNode ? exNode.name : node.exclusiveWith}」互斥（二選一）</div>`
          );
        }
      }
      reqEl.innerHTML = pills.join('');
    }

    // Bottom Research CTA button & cost note
    if (costNoteEl && btnResearch) {
      const points = (this.engine.saveData && this.engine.saveData.upgradePoints) || 0;
      if (st.excludedBy) {
        costNoteEl.innerHTML = '此學說已被對立分支鎖定（可點左下角免費洗點重配）';
        btnResearch.innerHTML = `${ic('ban', 15)} 已選擇對立學說`;
        btnResearch.disabled = true;
      } else if (st.maxed) {
        costNoteEl.innerHTML = '此科技已達最高等級，效果已全面生效！';
        btnResearch.innerHTML = `${ic('check', 15)} 已研發滿級`;
        btnResearch.disabled = true;
      } else if (!st.prereqMet) {
        costNoteEl.innerHTML = `下級研發消耗：<strong>${st.cost}</strong> 軍備點`;
        btnResearch.innerHTML = `${ic('lock', 15)} 尚未達成前置科技`;
        btnResearch.disabled = true;
      } else if (points < st.cost) {
        costNoteEl.innerHTML = `需要 <strong>${st.cost}</strong> 軍備點（目前持有 ${points} 點）`;
        btnResearch.innerHTML = `${ic('lock', 15)} 軍備點不足（需 ${st.cost} 點）`;
        btnResearch.disabled = true;
      } else {
        costNoteEl.innerHTML = `研發消耗：<strong>${st.cost}</strong> 軍備點（研發後剩餘 ${points - st.cost} 點）`;
        btnResearch.innerHTML =
          st.lvl === 0
            ? `${ic('gear', 15)} 研發此科技（-${st.cost} 點）`
            : `${ic('arrow_up', 15)} 升級至 Lv.${st.lvl + 1}（-${st.cost} 點）`;
        btnResearch.disabled = false;
      }
    }
  }

  renderPsychEncyclopedia() {
    if (!this.el.psychEncGrid || !window.WWIIStick.PSYCH_FLAGS) return;
    const catMeta = {
      hypervigilance: {
        cat: 'stress',
        catLabel: '⚡ 急性戰逃反應',
        science: '長期暴露於砲擊與狙擊威脅下，交感神經鎖定在高度喚醒（Hyperarousal）狀態，對微小動靜極度敏感，但會加速消耗認知與體力儲備。',
        history: '二戰前線常流傳「Stay alert, stay alive（保持警覺才能活命）」。士兵能憑砲彈呼嘯的音高瞬間判斷落點，但連續數週無法放鬆的代價是嚴重失眠、手部顫抖與提前耗竭。',
        synergy: '推薦搭配「狙擊手／反戰車步槍兵」＋「鷹眼／高挑」，打造超遠距離先手秒殺防線。',
      },
      acute_panic: {
        cat: 'stress',
        catLabel: '⚡ 急性戰逃反應',
        science: '二戰稱為「急性作戰壓力反應（CSR）」，由杏仁核驅動強烈求生逃避。軍醫發現若於前線採 PIES 原則介入，多數士兵可恢復作戰能力。',
        history: '二戰軍醫拋棄了一戰「懦夫罪」的污名，建立 PIES 療法（前線鄰近 Proximity、即時 Immediacy、期待歸隊 Expectancy），讓許多恐慌撤退的士兵在短暫休整後重返陣地。',
        synergy: '推薦搭配「狙擊手／步兵」＋「矮小」，躲在塹壕裡打帶跑，殘血自動拉退保命極難陣亡。',
      },
      berserk: {
        cat: 'stress',
        catLabel: '⚡ 急性戰逃反應',
        science: '精神科醫師 Jonathan Shay (1994) 指出：當極端恐懼或喪友悲痛突破臨界點時，會反轉為喪失自我保護意識的「狂暴解離（Berserk）」狀態。',
        history: '從古希臘《伊利亞德》到二戰太平洋與歐洲戰場，軍方皆記錄過平時溫和的士兵在目睹摯友陣亡後，無視機槍掃射孤身衝毀敵方碉堡的極端心理反轉現象。',
        synergy: '推薦搭配「火焰噴射兵／突擊兵」＋「壯胖／鋼鐵體魄」，用高血量撐起殘血狂加速爆發！',
      },
      tunnel_vision: {
        cat: 'cognitive',
        catLabel: '🎯 認知注意偏移',
        science: '高腎上腺素分泌引發「知覺隧道化（Perceptual Tunneling）」，使周邊視覺收縮、注意力死鎖於單一威脅目標，同時忽略側翼與掩體。',
        history: '戰場心理學實驗顯示，心率飆破 175 BPM 時，人類周邊視野會縮窄高達 70%，只看得見準星前的敵人，這也是為何新兵在激烈交火時常忘記躲回掩體。',
        synergy: '推薦搭配「狙擊手／火箭筒兵」＋「鷹眼／天生神力」，追求極限暴擊與破甲一擊必殺。',
      },
      fatalism: {
        cat: 'cognitive',
        catLabel: '🎯 認知注意偏移',
        science: '面對無差別砲彈的隨機死亡，二戰士兵普遍透過「每顆子彈都有名字」的宿命論放棄控制錯覺，藉此緩解癱瘓性的慢性焦慮。',
        history: '盟軍老兵最常掛在嘴邊的一句話就是「If your number is up, it is up（該輪到你時躲也躲不掉）」，這種認知重評能讓士兵在砲火轟炸下仍冷靜裝填開火。',
        synergy: '推薦搭配「重機槍兵／迫擊砲手」＋「矮小／鋼鐵體魄」，站樁免疫壓制穩如泰山。',
      },
      thousand_yard: {
        cat: 'cognitive',
        catLabel: '🎯 認知注意偏移',
        science: '二戰最具代表性的創傷解離表徵「千碼凝視」：長期目睹慘劇後大腦啟動情感麻木保護機制，眼神失焦、情緒平坦但對砲火無動於衷。',
        history: '戰地畫家 Tom Lea 於 1944 年貝里琉戰役畫下著名的《兩千碼凝視》，生動記錄了一名陸戰隊員在極度創傷後靈魂抽離、對周遭爆炸毫無反應的空洞雙眼。',
        synergy: '推薦搭配「重機槍兵／步兵」＋「跛腳」，將射擊散布壓到極致精準且完全不怕擊退。',
      },
      unit_cohesion: {
        cat: 'social',
        catLabel: '🤝 群體道德動力',
        science: 'Samuel Stouffer (1949)《美國士兵》核心結論：班排同袍間的「初級群體凝聚力」是對抗戰場崩潰最強大的心理護盾。',
        history: '二戰美軍發現：隨意將單獨補充兵塞進陌生部隊會導致精神崩潰率暴增；反之，一起受訓並肩作戰的同袍連隊即使深陷包圍仍能維持驚人戰鬥力。',
        synergy: '推薦搭配「步兵／突擊兵／徵召新兵」人海推進，成群結隊觸發高額攻防加成！',
      },
      fear_of_shame: {
        cat: 'social',
        catLabel: '🤝 群體道德動力',
        science: 'Stouffer 調查顯示，前線士兵冒死衝鋒的首要動機往往不是口號，而是極度害怕在身旁戰友面前顯得懦弱、失去群體認同。',
        history: '在《美國士兵》大規模問卷中，超過半數前線老兵坦言「最怕讓身邊兄弟失望」，社會歸屬感與榮譽感往往比軍法懲處更能驅使部隊躍出塹壕。',
        synergy: '推薦搭配「突擊兵／手榴彈兵」＋「耐力健將」，高速突貫撕裂敵方前排防線。',
      },
      kill_resistance: {
        cat: 'social',
        catLabel: '🤝 群體道德動力',
        science: 'S.L.A. Marshall (1947) 與 Dave Grossman (1995) 指出人類對殺害同類具深層本能抗拒，常轉而透過搶點、補給與掩護來履行職責。',
        history: 'Marshall 訪談二戰步兵後提出：許多士兵在近距離交火時會刻意抬高槍口或轉而協助搬運彈藥、搶救傷患，顯示人性底層對奪命存在極強阻力。',
        synergy: '推薦搭配「戰地工兵／戰壕斥候」＋「纖瘦」，把佔旗速度拉到極限快速搶光 3 座據點！',
      },
      altruism: {
        cat: 'social',
        catLabel: '🤝 群體道德動力',
        science: '在高度同袍認同與集體危機下誘發的「戰地利他主義」，促使個體主動站上最危險的前線位置為隊友吸收火力。',
        history: '無數二戰榮譽勳章得主的共通點，都是在危急關頭本能地替同袍擋下破片或留守殿後，展現極端壓力下人性最光輝的自我犧牲。',
        synergy: '推薦搭配「火焰噴射兵／步兵」＋「壯胖／鋼鐵體魄」，成為幫後排狙擊與迫擊砲撐傘的肉盾！',
      },
      battle_fatigue: {
        cat: 'exhaustion',
        catLabel: '🧊 耗竭與極端適應',
        science: 'Swank & Marchand (1946) 追蹤諾曼第步兵發現，98% 士兵在持續 60 天戰鬥後都會陷入身心耗竭，動作遲緩但極度依賴掩體求生。',
        history: 'Swank 與 Marchand 劃分出戰場耗竭三階段：初戰緊張 → 30 天達到「最高戰力老兵期」 → 60 天後進入反應遲緩、只想緊貼地面的情感耗竭期。',
        synergy: '推薦搭配「重機槍兵／步兵」＋「矮小」，在塹壕裡化身為超難拔除的釘子戶。',
      },
      desensitized: {
        cat: 'exhaustion',
        catLabel: '🧊 耗竭與極端適應',
        science: '對應 Swank & Marchand 與 Grossman 討論的「2% 特例」：極少數面對暴力毫無常規心理障礙的冷酷老兵，展現極高殺傷效率。',
        history: '這 2% 的士兵在 60 天殘酷戰役後仍不會出現常規精神崩潰，但在戰場心理學視角下，他們並非「超級英雄」，而是缺乏常人同理恐懼煞車的極端人格。',
        synergy: '推薦搭配「突擊兵／狙擊手／戰壕斥候」＋「天生神力／鷹眼」，邊拉打邊收割全場！',
      },
    };

    const filter = this.activeEncCat || 'all';
    this.el.psychEncGrid.innerHTML = '';

    for (const def of Object.values(window.WWIIStick.PSYCH_FLAGS)) {
      const meta = catMeta[def.id] || { cat: 'stress', catLabel: '戰場心理', science: '', history: '', synergy: '' };
      if (filter !== 'all' && meta.cat !== filter) continue;
      const owned = this.engine.getFlagOwned('psych', def.id);
      const card = document.createElement('div');
      card.className = 'enc-card';
      card.style.borderColor = owned > 0 ? def.color : '';
      card.innerHTML = `
        <div class="enc-card-hdr">
          <div>
            <div class="enc-card-title">${def.icon} ${def.name} <small style="color:${def.color};">[${this.getFlagRarityLabel(def.rarity)}]</small></div>
            <div class="enc-card-en">${def.enName || ''}</div>
          </div>
          <span class="enc-cat-tag">${meta.catLabel}</span>
        </div>
        <div class="enc-science">${meta.science}</div>
        <div class="enc-game-box">
          <div class="trait-pros">＋ 遊戲正面：${def.pros}</div>
          <div class="trait-cons">－ 遊戲代價：${def.cons}</div>
          <div style="color:#fde047;">💬 戰場氣泡：「${def.bubble}」</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;">
          ${owned > 0 ? `<span class="enc-owned-pill">✓ 已收藏 (${owned})</span>` : '<span></span>'}
          <span class="enc-click-hint">點擊查看深度檔案 ▸</span>
        </div>
      `;
      card.addEventListener('click', () => {
        this.engine.sound.playClick();
        this.openEncDetailModal(def, meta, owned);
      });
      this.el.psychEncGrid.appendChild(card);
    }
  }

  openEncDetailModal(def, meta, owned) {
    if (!this.el.encDetailModal) return;
    if (this.el.encModalTitle) {
      this.el.encModalTitle.innerHTML = `${def.icon} ${def.name} <small style="color:${def.color};font-size:14px;">[${this.getFlagRarityLabel(def.rarity)}]</small>`;
    }
    if (this.el.encModalSubtitle) {
      this.el.encModalSubtitle.textContent = `${def.enName || ''} • ${meta.catLabel}`;
    }
    if (this.el.encModalBody) {
      this.el.encModalBody.innerHTML = `
        <div class="enc-modal-block">
          <h4>${window.WWIIStick.icon('brain', 14)} 心理學與神經科學原理</h4>
          <p>${meta.science}</p>
        </div>
        <div class="enc-modal-block enc-quote-block">
          <h4>${window.WWIIStick.icon('book', 14)} 二戰歷史脈絡與前線寫照</h4>
          <p>${meta.history}</p>
        </div>
        <div class="enc-modal-block">
          <h4>${window.WWIIStick.icon('gear', 14)} 本遊戲 AI 狀態機與數值轉譯</h4>
          <p>
            <span style="color:#86efac;font-weight:700;">＋ 正面效應：</span>${def.pros}<br/>
            <span style="color:#fca5a5;font-weight:700;">－ 負面代價：</span>${def.cons}<br/>
            <span style="color:#fde047;font-weight:700;">戰場觸發氣泡：</span>「${def.bubble}」
          </p>
        </div>
        <div class="enc-modal-block">
          <h4>${window.WWIIStick.icon('sparkles', 14)} 戰術搭配建議（身心組合）</h4>
          <p>${meta.synergy}</p>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--text-dim);">
          <span>特質商店售價：${window.WWIIStick.icon('medal', 13)} ${def.price} 勳章</span>
          <span style="color:${owned > 0 ? '#86efac' : '#9ca3af'};font-weight:700;">
            ${owned > 0 ? `✓ 目前庫存擁有 ${owned} 個（可至老兵營裝配）` : '尚未購買（可至「盟軍徵兵處 → 身心特質商店」刷新取得）'}
          </span>
        </div>
      `;
    }
    this.el.encDetailModal.classList.remove('hidden');
  }

  renderRecruitCenter() {
    this.renderSkinRecruitCenter();
    if (!this.el.recruitCollectionGrid) return;
    const save = this.engine.saveData;
    const cfg = window.WWIIStick.RECRUIT_CONFIG;
    const unlockedCount = (save.unlockedUnits || []).length;
    const pityLeft = Math.max(1, cfg.pityThreshold - (save.pityCounter || 0));

    if (this.el.recruitMedalsBadge) this.el.recruitMedalsBadge.textContent = save.medals || 0;
    const totalUnits = Object.keys(window.WWIIStick.UNIT_TYPES || {}).length || 19;
    if (this.el.recruitCollectionCount) this.el.recruitCollectionCount.textContent = unlockedCount;
    if (this.el.recruitTotalCount) this.el.recruitTotalCount.textContent = totalUnits;
    if (this.el.recruitPityLabel) {
      this.el.recruitPityLabel.textContent = `距離 ${cfg.pityThreshold} 抽保底必出 SSR：還差 ${pityLeft} 抽`;
    }

    this.el.recruitCollectionGrid.innerHTML = '';
    const getRarityTag = (uid) => {
      if ((window.WWIIStick.STARTER_UNITS || []).includes(uid)) return { lbl: '初始', col: '#9ba599' };
      for (const [k, r] of Object.entries(cfg.rarities)) {
        if (r.units.includes(uid)) return { lbl: k, col: r.color };
      }
      return { lbl: 'R', col: '#4ade80' };
    };

    for (const u of Object.values(window.WWIIStick.UNIT_TYPES)) {
      const unlocked = this.engine.isUnitUnlocked(u.id);
      const rInfo = getRarityTag(u.id);
      const chip = document.createElement('div');
      chip.className = `collection-chip ${unlocked ? '' : 'locked'}`;
      chip.innerHTML = `
        <div>${u.icon}</div>
        <div style="min-width:0;">
          <div style="font-size:12px;font-weight:700;">${unlocked ? u.name : `${window.WWIIStick.icon('lock', 11)} 未招募`}</div>
          <div style="font-size:10px;color:${rInfo.col};font-weight:800;">${rInfo.lbl} • ${unlocked ? '已入列' : u.name}</div>
        </div>
      `;
      this.el.recruitCollectionGrid.appendChild(chip);
    }

    this.renderTraitRecruitCenter();
  }

  getFlagRarityLabel(rarity) {
    const map = window.WWIIStick.FLAG_RARITY_LABELS || { R: '常見', SR: '罕見', SSR: '徵召特例' };
    return map[rarity] || rarity;
  }

  formatFlagPills(def) {
    if (!def) return '';
    const pills = [];
    const push = (txt, isPos) => pills.push(`<span class="stat-micro-pill ${isPos ? 'pos' : 'neg'}">${txt}</span>`);
    if (def.hpMult && def.hpMult !== 1) push(`HP ${def.hpMult > 1 ? '+' : ''}${Math.round((def.hpMult - 1) * 100)}%`, def.hpMult > 1);
    if (def.speedMult && def.speedMult !== 1) push(`移速 ${def.speedMult > 1 ? '+' : ''}${Math.round((def.speedMult - 1) * 100)}%`, def.speedMult > 1);
    if (def.dmgMult && def.dmgMult !== 1) push(`火力 ${def.dmgMult > 1 ? '+' : ''}${Math.round((def.dmgMult - 1) * 100)}%`, def.dmgMult > 1);
    if (def.fireRateMult && def.fireRateMult !== 1) push(`射速 ${def.fireRateMult > 1 ? '+' : ''}${Math.round((def.fireRateMult - 1) * 100)}%`, def.fireRateMult > 1);
    if (def.rangeAdd) push(`射程 +${def.rangeAdd}`, true);
    if (def.rangeMult && def.rangeMult !== 1) push(`射程 ${Math.round((def.rangeMult - 1) * 100)}%`, def.rangeMult > 1);
    if (def.critBonus) push(`爆擊 +${Math.round(def.critBonus * 100)}%`, true);
    if (def.armorAdd) push(`護甲 +${Math.round(def.armorAdd * 100)}%`, true);
    if (def.coverBonus) push(`掩體 ${def.coverBonus > 0 ? '+' : ''}${Math.round(def.coverBonus * 100)}%`, def.coverBonus > 0);
    if (def.captureMult && def.captureMult !== 1) push(`佔旗 +${Math.round((def.captureMult - 1) * 100)}%`, true);
    if (def.spreadMult && def.spreadMult !== 1) push(`${def.spreadMult < 1 ? '準度+' : '散布+'}${Math.abs(Math.round((def.spreadMult - 1) * 100))}%`, def.spreadMult < 1);
    if (def.reloadMult && def.reloadMult !== 1) push(`換彈 ${def.reloadMult < 1 ? '' : '+'}${Math.round((def.reloadMult - 1) * 100)}%`, def.reloadMult < 1);
    if (def.dmgTakenMult && def.dmgTakenMult !== 1) push(def.dmgTakenMult < 1 ? `承傷 ${Math.round((def.dmgTakenMult - 1) * 100)}%` : `承傷 +${Math.round((def.dmgTakenMult - 1) * 100)}%`, def.dmgTakenMult < 1);
    if (def.stressGainMult && def.stressGainMult !== 1) push(`增壓 ${def.stressGainMult > 1 ? '+' : ''}${Math.round((def.stressGainMult - 1) * 100)}%`, def.stressGainMult < 1);
    if (def.stressDecayMult && def.stressDecayMult > 1) push(`降壓 +${Math.round((def.stressDecayMult - 1) * 100)}%`, true);
    if (def.optimalBonusMult && def.optimalBonusMult > 1) push(`甜區 +${Math.round((def.optimalBonusMult - 1) * 100)}%`, true);
    if (def.lowStressFireMult && def.lowStressFireMult < 1) push(`低壓射速 ${Math.round((def.lowStressFireMult - 1) * 100)}%`, false);
    if (def.noDamageStress) push('受傷不增壓', true);
    if (def.suppressMult && def.suppressMult < 1) push('抗壓制+50%', true);
    if (def.immuneSuppress) push('免壓制', true);
    if (def.immuneKnockback) push('免擊退', true);
    if (def.aiMode === 'timid') push('殘血逃跑', false);
    if (def.aiMode === 'berserk') push('殘血狂速', true);
    if (def.aiMode === 'unit_cohesion') push('同袍增傷', true);
    if (def.aiMode === 'skirmisher') push('拉打', true);
    return `<div class="stat-pill-row">${pills.slice(0, 4).join('')}</div>`;
  }

  renderTraitRecruitCenter() {
    if (!this.el.flagShopShelf) return;
    const shop = this.engine.ensureFlagShop();
    this.el.flagShopShelf.innerHTML = '';

    shop.forEach((slot, idx) => {
      const def = this.engine.getFlagDict(slot.kind)[slot.id];
      if (!def) return;
      const owned = this.engine.getFlagOwned(slot.kind, slot.id);
      const card = document.createElement('div');
      card.className = `shop-flag-card ${slot.bought ? 'bought' : ''}`;
      card.style.borderColor = slot.bought ? '#333' : def.color;
      card.title = `＋${def.pros} | －${def.cons}`;
      card.innerHTML = `
        <div class="shop-flag-top">
          <strong style="font-size:13.5px;">${def.icon} ${def.name} <small style="color:${def.color};">[${this.getFlagRarityLabel(def.rarity)}]</small></strong>
          <span class="shop-flag-kind">${slot.kind === 'phys' ? `${window.WWIIStick.icon('heart_pulse', 11)} 身理` : `${window.WWIIStick.icon('brain', 11)} 心理`} • 庫${owned}</span>
        </div>
        ${this.formatFlagPills(def)}
        <button class="primary-btn shop-buy-btn" ${slot.bought ? 'disabled' : ''}>
          ${slot.bought ? '✓ 已購' : `購買 ${window.WWIIStick.icon('medal', 12)} ${def.price}`}
        </button>
      `;
      if (!slot.bought) {
        card.querySelector('.shop-buy-btn').addEventListener('click', () => {
          const r = this.engine.buyShopFlag(idx);
          if (!r.ok) {
            this.showToast(`⚠️ ${r.error}`);
          } else {
            this.renderCampaignAndUpgrades();
            this.showToast(`🛒 已購買「${def.icon} ${def.name}」並放入庫存！`);
          }
        });
      }
      this.el.flagShopShelf.appendChild(card);
    });

    const renderInv = (container, kind) => {
      if (!container) return;
      container.innerHTML = '';
      for (const def of Object.values(this.engine.getFlagDict(kind))) {
        const owned = this.engine.getFlagOwned(kind, def.id);
        const avail = this.engine.getFlagAvailable(kind, def.id);
        const card = document.createElement('div');
        card.className = `trait-inv-card ${owned > 0 ? '' : 'locked'}`;
        card.style.borderColor = owned > 0 ? def.color : '';
        card.title = `＋${def.pros} | －${def.cons}`;
        card.innerHTML = `
          <div class="trait-inv-hdr">
            <span>${def.icon} ${def.name} <small style="color:${def.color};">[${this.getFlagRarityLabel(def.rarity)}]</small></span>
            <span style="font-size:11px;color:${avail > 0 ? '#fde047' : '#9ca3af'};">${avail}/${owned}</span>
          </div>
          ${this.formatFlagPills(def)}
        `;
        container.appendChild(card);
      }
    };
    renderInv(this.el.physInventoryGrid, 'phys');
    renderInv(this.el.psychInventoryGrid, 'psych');
  }

  performRecruitDraw(count) {
    const res = this.engine.rollRecruit(count);
    if (!res.ok) {
      this.showToast(`⚠️ ${res.error}`);
      return;
    }

    const showSummaryGrid = () => {
      if (this.el.recruitResults) {
        this.el.recruitResults.classList.remove('hidden');
        this.el.recruitResults.innerHTML = '';
        res.results.forEach((item, idx) => {
          const u = window.WWIIStick.UNIT_TYPES[item.unitId];
          const card = document.createElement('div');
          card.className = `gacha-card rarity-${item.rarity}`;
          card.style.animationDelay = `${idx * 90}ms`;
          card.innerHTML = `
            <span class="gacha-rarity-tag" style="color:${item.color};">${item.rarityLabel}</span>
            <canvas class="gacha-canvas" width="110" height="82"></canvas>
            <strong style="font-size:14px;">${u ? u.name : item.unitId}</strong>
            ${
              item.isNew
                ? '<span class="gacha-new-badge">🆕 NEW! 正式入列</span>'
                : `<span class="gacha-dup-badge">重複轉化 +${item.bonusXp} XP</span>`
            }
          `;
          this.el.recruitResults.appendChild(card);
          const c = card.querySelector('.gacha-canvas');
          const vet = this.engine.getUnitVet(item.unitId);
          this.drawUnitThumbnail(c, item.unitId, vet.rank, vet.rank >= 3 ? vet.spec : null, 1.15, 0, vet.rank >= 5 ? vet.spec2 : null);
        });
      }

      this.buildUnitButtons();
      this.renderCampaignAndUpgrades();
    };

    if (this.gachaCinema) {
      this.gachaCinema.play(res.results, showSummaryGrid);
    } else {
      const hasSsr = res.results.some((r) => r.rarity === 'SSR');
      const hasNew = res.results.some((r) => r.isNew);
      if (hasSsr) this.engine.sound.playResult(true);
      else if (hasNew) this.engine.sound.playFlagCapture(true);
      else this.engine.sound.playGarandPing();
      showSummaryGrid();
    }
  }

  playUnitEquipSound(unitId) {
    const def = window.WWIIStick.UNIT_TYPES[unitId];
    if (!def) return;
    if (unitId === 'officer') this.engine.sound.playWhistle();
    else if (unitId === 'medic') this.engine.sound.playHeal();
    else if (unitId === 'rifleman') this.engine.sound.playGarandPing();
    else this.engine.sound.playShoot(def.projectileType || 'bullet');
  }

  dropUnitIntoSlot(draggedId, targetSlot) {
    const save = this.engine.saveData;
    const existingIdx = save.loadout.indexOf(draggedId);
    let landedSlot = targetSlot;

    if (existingIdx !== -1) {
      const clampedTarget = Math.min(targetSlot, save.loadout.length - 1);
      const tmp = save.loadout[clampedTarget];
      save.loadout[clampedTarget] = save.loadout[existingIdx];
      save.loadout[existingIdx] = tmp;
      landedSlot = clampedTarget;
    } else if (targetSlot < save.loadout.length) {
      save.loadout[targetSlot] = draggedId;
      landedSlot = targetSlot;
    } else {
      save.loadout.push(draggedId);
      landedSlot = save.loadout.length - 1;
    }

    this.slotDropTimers[landedSlot] = 1.45;
    this.lastDroppedUnitSlot = landedSlot;
    this.engine.persistSave();
    this.playUnitEquipSound(draggedId);
    this.buildUnitButtons();
    this.renderCampaignAndUpgrades();
  }

  renderActiveLoadoutDeck() {
    const save = this.engine.saveData;
    const loadout = save.loadout || [];
    const skillLoadout = save.skillLoadout || [];

    // 1. Render Sleek Bottom Nameplate Strip along the black ground edge (no boxes!)
    if (this.el.activeUnitSlots) {
      this.el.activeUnitSlots.innerHTML = '';
      for (let i = 0; i < 5; i++) {
        const uid = loadout[i] || null;
        const u = uid ? window.WWIIStick.UNIT_TYPES[uid] : null;
        const vet = uid ? this.engine.getUnitVet(uid) : null;
        const rankInfo = vet ? window.WWIIStick.VETERAN_RANKS[vet.rank - 1] : null;

        const plate = document.createElement('div');
        plate.className = `squad-nameplate ${u ? '' : 'empty'}`;
        if (u) {
          plate.draggable = true;
          plate.innerHTML = `
            <span class="squad-nameplate-key">${i + 1}</span>
            <span>${u.name} ${rankInfo && rankInfo.badge ? `<small style="color:#facc15">${rankInfo.badge}</small>` : ''}</span>
            <button class="squad-nameplate-rm" title="移出小隊">×</button>
          `;
          plate.addEventListener('dragstart', (e) => {
            this.dragPayload = { kind: 'unit', id: uid, fromSlot: i };
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', `unit:${uid}`);
            }
          });
          plate.addEventListener('dragend', () => {
            this.dragPayload = null;
            this.squadDragHoverSlot = -1;
            if (this.el.squadPanoramaWrap) this.el.squadPanoramaWrap.classList.remove('drag-over-stage');
          });
          plate.querySelector('.squad-nameplate-rm').addEventListener('click', (e) => {
            e.stopPropagation();
            if (save.loadout.length <= 1) {
              this.showToast('⚠️ 至少必須保留 1 種兵種出戰！');
              return;
            }
            save.loadout.splice(i, 1);
            this.engine.persistSave();
            this.engine.sound.playClick();
            this.buildUnitButtons();
            this.renderCampaignAndUpgrades();
          });
        } else {
          plate.innerHTML = `<span class="squad-nameplate-key">${i + 1}</span><span>空站位</span>`;
        }
        this.el.activeUnitSlots.appendChild(plate);
      }
      this.lastDroppedUnitSlot = -1;
    }

    // 2. Render Top-Right Floating Support Skill Slots (Q / W)
    if (this.el.activeSkillSlots) {
      this.el.activeSkillSlots.innerHTML = '';
      const keys = ['Q', 'W'];
      for (let i = 0; i < 2; i++) {
        const sid = skillLoadout[i] || null;
        const sk = sid ? window.WWIIStick.SUPPORT_SKILLS[sid] : null;
        const slot = document.createElement('div');
        slot.className = `corner-skill-slot ${sk ? 'filled' : ''} ${i === this.lastDroppedSkillSlot ? 'just-dropped' : ''}`;

        if (sk) {
          slot.draggable = true;
          slot.innerHTML = `
            <span class="corner-skill-key">${keys[i]}</span>
            <span class="corner-skill-icon">${sk.icon}</span>
            <div class="corner-skill-text">
              <strong>${sk.name}</strong>
              <small>★${sk.cost}</small>
            </div>
            <button class="squad-nameplate-rm" title="卸下技能">×</button>
          `;
          slot.addEventListener('dragstart', (e) => {
            this.dragPayload = { kind: 'skill', id: sid, fromSlot: i };
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', `skill:${sid}`);
            }
          });
          slot.addEventListener('dragend', () => {
            this.dragPayload = null;
          });
          slot.querySelector('.squad-nameplate-rm').addEventListener('click', (e) => {
            e.stopPropagation();
            if (save.skillLoadout.length <= 1) {
              this.showToast('⚠️ 至少必須保留 1 種火力支援技能！');
              return;
            }
            save.skillLoadout.splice(i, 1);
            this.lastDroppedSkillSlot = -1;
            this.engine.persistSave();
            this.engine.sound.playClick();
            this.buildSupportButtons();
            this.renderCampaignAndUpgrades();
          });
        } else {
          slot.innerHTML = `
            <span class="corner-skill-key">${keys[i]}</span>
            <div class="corner-skill-text"><small>拖曳支援技能</small></div>
          `;
        }

        slot.addEventListener('dragover', (e) => {
          if (this.dragPayload && this.dragPayload.kind === 'skill') {
            e.preventDefault();
            e.stopPropagation();
            slot.classList.add('drag-over');
          }
        });
        slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
        slot.addEventListener('drop', (e) => {
          if (!this.dragPayload || this.dragPayload.kind !== 'skill') return;
          e.preventDefault();
          e.stopPropagation();
          slot.classList.remove('drag-over');
          const draggedId = this.dragPayload.id;
          const existingIdx = save.skillLoadout.indexOf(draggedId);
          let landedSlot = i;

          if (existingIdx !== -1) {
            const targetIdx = Math.min(i, save.skillLoadout.length - 1);
            const tmp = save.skillLoadout[targetIdx];
            save.skillLoadout[targetIdx] = save.skillLoadout[existingIdx];
            save.skillLoadout[existingIdx] = tmp;
            landedSlot = targetIdx;
          } else if (i < save.skillLoadout.length) {
            save.skillLoadout[i] = draggedId;
            landedSlot = i;
          } else {
            save.skillLoadout.push(draggedId);
            landedSlot = save.skillLoadout.length - 1;
          }

          this.lastDroppedSkillSlot = landedSlot;
          this.engine.persistSave();
          this.engine.sound.playClick();
          this.buildSupportButtons();
          this.renderCampaignAndUpgrades();
        });

        this.el.activeSkillSlots.appendChild(slot);
      }
      this.lastDroppedSkillSlot = -1;
    }

    this.renderLoadoutPoseCanvases();
  }

  startLoadoutStageLoop() {
    if (this.loadoutRafId) return;
    this.loadoutLastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.loadoutLastTs) / 1000);
      this.loadoutLastTs = now;
      this.loadoutTime += dt;
      for (let i = 0; i < 5; i++) {
        this.slotDropTimers[i] = Math.max(0, (this.slotDropTimers[i] || 0) - dt);
      }
      this.renderLoadoutPoseCanvases();
      this.loadoutRafId = requestAnimationFrame(tick);
    };
    this.loadoutRafId = requestAnimationFrame(tick);
  }

  stopLoadoutStageLoop() {
    if (this.loadoutRafId) {
      cancelAnimationFrame(this.loadoutRafId);
      this.loadoutRafId = null;
    }
  }

  renderLoadoutPoseCanvases() {
    const canvas = this.el.squadStageCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) {
      const tw = Math.round(rect.width);
      const th = Math.round(rect.height);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
    }

    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const t = this.loadoutTime;
    const groundY = Math.floor(h * 0.77);

    // 1. Cover-style vintage olive-amber WWII dusk war sky
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#121814');
    sky.addColorStop(0.45, '#2c352c');
    sky.addColorStop(0.82, '#6b5e46');
    sky.addColorStop(1, '#a67a48');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, groundY);

    // 2. Sweeping anti-aircraft searchlights
    for (let i = 0; i < 2; i++) {
      const bx = w * (0.22 + i * 0.56);
      const ang = -Math.PI / 2 + Math.sin(t * (0.65 + i * 0.25) + i * 2) * 0.4;
      ctx.save();
      ctx.translate(bx, groundY);
      ctx.rotate(ang);
      const beam = ctx.createLinearGradient(0, 0, h * 1.4, 0);
      beam.addColorStop(0, 'rgba(235, 220, 175, 0.16)');
      beam.addColorStop(1, 'rgba(235, 220, 175, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(h * 1.4, -30);
      ctx.lineTo(h * 1.4, 30);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Horizon firelight glow behind the Task Force squad
    const glow = ctx.createRadialGradient(w * 0.5, groundY, 15, w * 0.5, groundY, w * 0.45);
    glow.addColorStop(0, 'rgba(235, 145, 62, 0.34)');
    glow.addColorStop(1, 'rgba(225, 130, 55, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, groundY);

    // 4. Distant dark hill ridge & ruined spire silhouette
    ctx.fillStyle = '#252822';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= w + 50; x += 45) {
      const ridge = 14 + Math.sin(x * 0.008) * 11 + Math.cos(x * 0.017) * 5;
      ctx.lineTo(x, groundY - ridge);
    }
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();

    // Solid black ground ridge (just like the title cover!)
    ctx.fillStyle = '#0e100d';
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#20241d';
    ctx.fillRect(0, groundY - 2, w, 3);

    // 5. Squad formation coordinates (5 positions spanning the unified panorama)
    const loadout = this.engine.saveData.loadout || [];
    const slotXs = [0.136, 0.318, 0.5, 0.682, 0.864].map((r) => w * r);
    const staggerY = [4, -1, 6, -1, 4]; // Subtle heroic squad formation depth!

    // Draw drag-over golden drop beacon if dragging a unit card over the stage
    if (this.squadDragHoverSlot >= 0 && this.squadDragHoverSlot < 5) {
      const hx = slotXs[this.squadDragHoverSlot];
      const hGrad = ctx.createLinearGradient(0, 0, 0, groundY + 8);
      hGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      hGrad.addColorStop(1, 'rgba(250, 204, 21, 0.28)');
      ctx.fillStyle = hGrad;
      ctx.fillRect(hx - 48, 0, 96, groundY + 8);

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(hx, groundY + 6, 42, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 6. Render all 5 Task Force squad members together on the black ridge!
    for (let slotIdx = 0; slotIdx < 5; slotIdx++) {
      const uid = loadout[slotIdx];
      const sx = slotXs[slotIdx];
      const sy = groundY + staggerY[slotIdx];
      const dropT = this.slotDropTimers[slotIdx] || 0;

      if (!uid) {
        // Subtle empty formation marker on black floor
        ctx.strokeStyle = 'rgba(212, 166, 74, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 24, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }

      // Golden landing spotlight ring when freshly dropped into squad
      if (dropT > 0) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${Math.min(1, dropT)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 3, 38 + (1.45 - dropT) * 14, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const vet = this.engine.getUnitVet(uid);
      const spec = vet.rank >= 3 ? vet.spec : null;
      const spec2 = vet.rank >= 5 ? vet.spec2 : null;
      const phase = t + slotIdx * 1.15;
      const cycle = (phase * 0.55) % 1;
      const isActionWindow = dropT > 0 || cycle < 0.36;
      const mock = this.createMockPreviewUnit(uid, vet.rank, spec, 'idle', phase, spec2);

      // Fresh drop-in landing bounce from sky
      if (dropT > 1.12) {
        const norm = (dropT - 1.12) / 0.33;
        mock.yOffset = -norm * norm * 48;
      }

      if (uid === 'tank') {
        mock.isMoving = isActionWindow;
        mock.runPhase = phase * 6;
        if (dropT > 0.75 || (cycle > 0.18 && cycle < 0.28)) {
          mock.shootAnim = dropT > 0.75 ? (dropT - 0.75) / 0.7 : 1 - (cycle - 0.18) / 0.1;
          mock.fireFlash = mock.shootAnim > 0.65 ? 0.12 : 0;
        }
      } else if (uid === 'rifleman' && spec === 'bayonet_charge') {
        if (dropT > 0.55 || (cycle > 0.12 && cycle < 0.34)) {
          const p = dropT > 0.55 ? (dropT - 0.55) / 0.9 : 1 - (cycle - 0.12) / 0.22;
          mock.bayonetAnim = Math.max(0, Math.min(1, p));
        }
      } else if (uid === 'engineer') {
        if (isActionWindow) mock.shootAnim = Math.abs(Math.sin(phase * 4.5));
      } else if (uid === 'assault' || uid === 'mg') {
        mock.crouchAmount = uid === 'mg' ? 0.45 : 0;
        if (isActionWindow) {
          mock.shootAnim = Math.abs(Math.sin(phase * 14)) * 0.65;
          mock.fireFlash = Math.sin(phase * 28) > 0.35 ? 0.1 : 0;
        }
      } else if (uid === 'sniper') {
        mock.crouchAmount = 0.85;
        if (dropT > 0.6 || (cycle > 0.2 && cycle < 0.32)) {
          mock.shootAnim = dropT > 0.6 ? (dropT - 0.6) / 0.85 : 1 - (cycle - 0.2) / 0.12;
          mock.fireFlash = mock.shootAnim > 0.72 ? 0.12 : 0;
        }
      } else if (uid === 'officer') {
        mock.aimAngle = isActionWindow ? -0.35 - Math.sin(phase * 5) * 0.15 : -0.1;
        if (dropT > 0.65) mock.fireFlash = 0.1;
      } else {
        if (isActionWindow) {
          mock.shootAnim = Math.abs(Math.sin(phase * 5)) * 0.75;
          mock.fireFlash = uid !== 'medic' && uid !== 'mortar' && Math.sin(phase * 10) > 0.65 ? 0.1 : 0;
        }
      }

      ctx.save();
      const isTank = uid === 'tank';
      const scale = isTank ? 1.12 : 1.72;
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);
      if (isTank) {
        this.engine.renderer.drawTank(ctx, mock, -mock.zOffset, false, phase);
      } else {
        this.engine.renderer.drawStickman(ctx, mock, -mock.zOffset, false, phase);
      }
      ctx.restore();
    }

    // 7. Floating glowing embers across the whole squad panorama
    ctx.fillStyle = 'rgba(245, 165, 75, 0.7)';
    for (const e of this.squadEmbers) {
      const ex = ((e.x + t * 0.02) % 1) * w;
      const ey = (1 - ((e.y + t * e.v) % 1)) * h;
      ctx.beginPath();
      ctx.arc(ex, ey, e.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  buildRankChevronSVG(rank) {
    // Classic WWII military rank chevron / ace star emblem SVG
    if (rank === 1) {
      return `<svg viewBox="0 0 32 32" class="chevron-svg"><circle cx="16" cy="16" r="12" fill="#232b24" stroke="#6c7a69" stroke-width="2"/><circle cx="16" cy="16" r="4" fill="#9ba599"/></svg>`;
    }
    if (rank === 2) {
      return `<svg viewBox="0 0 32 32" class="chevron-svg"><rect x="3" y="3" width="26" height="26" rx="6" fill="#222a21" stroke="#d4a64a" stroke-width="1.8"/><path d="M8 20 L16 11 L24 20" fill="none" stroke="#d4a64a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    if (rank === 3) {
      return `<svg viewBox="0 0 32 32" class="chevron-svg"><rect x="3" y="3" width="26" height="26" rx="6" fill="#24291d" stroke="#d4a64a" stroke-width="1.8"/><path d="M8 17 L16 9 L24 17 M8 23 L16 15 L24 23" fill="none" stroke="#d4a64a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    if (rank === 4) {
      return `<svg viewBox="0 0 32 32" class="chevron-svg"><rect x="3" y="3" width="26" height="26" rx="6" fill="#2a2717" stroke="#facc15" stroke-width="1.8"/><path d="M8 14 L16 7 L24 14 M8 19.5 L16 12.5 L24 19.5 M8 25 L16 18 L24 25" fill="none" stroke="#facc15" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    return `<svg viewBox="0 0 32 32" class="chevron-svg"><rect x="3" y="3" width="26" height="26" rx="6" fill="#322814" stroke="#fde047" stroke-width="2"/><polygon points="16,6 18.9,12.8 26,13.4 20.6,18 22.3,25 16,21.2 9.7,25 11.4,18 6,13.4 13.1,12.8" fill="#fde047"/></svg>`;
  }

  createMockPreviewUnit(unitId, vetRank, vetSpec, pose = 'idle', time = 0, vetSpec2 = null, skinIdOverride = undefined) {
    const isMoving = pose === 'move';
    const skinId =
      skinIdOverride !== undefined
        ? skinIdOverride
        : this.barracksPreviewSkinId !== undefined && this.barracksPreviewUnitId === unitId
        ? this.barracksPreviewSkinId
        : this.engine.getEquippedSkin(unitId);
    let shootAnim = 0;
    let bayonetAnim = 0;
    let katanaSlashAnim = 0;
    let katanaComboStep = 0;
    let signalFlareAnim = 0;
    let boltAnim = 0;
    let fireFlash = 0;
    let reloadTimer = 0;
    let reloadTime = 0;
    let _previewMelee = false;
    let _previewFlare = false;
    let _previewFireSweep = false;
    let _previewAmbush = false;
    let _previewDagger = false;
    let _previewGrenade = false;
    let sasAssassinateState = null;
    let sasPreviewX = 0;
    let sasPreviewFacing = 1;
    let sasPreviewMoving = isMoving;
    let sasPreviewCycle = 0;

    if (pose === 'melee') {
      const beat = time * 1.45;
      const cycle = beat % 1;
      if (skinId === 'ija_elite') {
        _previewMelee = true;
        katanaComboStep = Math.floor(beat) % 3;
        katanaSlashAnim = cycle < 0.62 ? 1 - cycle / 0.62 : 0;
      } else if (skinId === 'soviet_ppsh' || skinId === 'uk_bren') {
        reloadTime = 1.0;
        reloadTimer = Math.max(0.01, 1 - cycle);
      } else if (skinId === 'white_death') {
        _previewAmbush = true;
        shootAnim = cycle > 0.62 && cycle < 0.92 ? 1 - (cycle - 0.62) / 0.3 : 0;
        fireFlash = cycle > 0.62 && cycle < 0.72 ? 0.04 : 0;
        boltAnim = cycle >= 0.75 ? 1 - (cycle - 0.75) / 0.25 : 0;
      } else if (skinId === 'ger_officer') {
        _previewFlare = true;
        signalFlareAnim = Math.max(0.02, 1 - cycle);
      } else if (skinId === 'obsidian_flamer') {
        _previewFireSweep = true;
        shootAnim = 0.85;
        fireFlash = 0.12;
      } else if (skinId === 'ger_panzerschreck') {
        shootAnim = cycle < 0.65 ? 1 - cycle / 0.65 : 0;
        fireFlash = cycle < 0.25 ? 0.12 : 0;
      } else if (skinId === 'sas_phantom') {
        // SAS HIMSELF performs the full 4-stage assassination choreography!
        sasPreviewCycle = (time * 0.36) % 1;
        if (sasPreviewCycle < 0.24) {
          const p = sasPreviewCycle / 0.24;
          const ep = p * p * (3 - 2 * p);
          sasPreviewX = -24 + ep * 52;
          sasPreviewFacing = 1;
          sasPreviewMoving = true;
          sasAssassinateState = { phase: 'dash', phaseProg: p, dir: 1 };
        } else if (sasPreviewCycle < 0.5) {
          const p = (sasPreviewCycle - 0.24) / 0.26;
          sasPreviewX = 28;
          sasPreviewFacing = -1;
          sasPreviewMoving = false;
          sasAssassinateState = { phase: 'stab', phaseProg: p, dir: 1 };
        } else if (sasPreviewCycle < 0.78) {
          const p = (sasPreviewCycle - 0.5) / 0.28;
          sasPreviewX = 28;
          sasPreviewFacing = -1;
          sasPreviewMoving = false;
          sasAssassinateState = { phase: 'execute', phaseProg: p, dir: 1 };
        } else {
          const p = (sasPreviewCycle - 0.78) / 0.22;
          const ep = p * p * (3 - 2 * p);
          sasPreviewX = 28 - ep * 52;
          sasPreviewFacing = 1;
          sasPreviewMoving = true;
          sasAssassinateState = { phase: 'roll', phaseProg: p, dir: 1 };
        }
      } else if (skinId === 'ger_grenadier') {
        _previewGrenade = true;
      } else if (skinId === 'soviet_ptrd') {
        shootAnim = cycle < 0.78 ? 1 - cycle / 0.78 : 0;
        fireFlash = cycle < 0.16 ? 0.12 : 0;
      } else {
        bayonetAnim = cycle < 0.45 ? 1 - cycle / 0.45 : 0;
      }
    } else if (pose === 'shoot') {
      const cycle = (time * 1.35) % 1;
      if (skinId === 'ger_grenadier') {
        _previewGrenade = true;
      } else if (skinId === 'soviet_ptrd') {
        shootAnim = cycle < 0.78 ? 1 - cycle / 0.78 : 0;
        fireFlash = cycle < 0.16 ? 0.12 : 0;
      } else if (skinId === 'ija_elite' || skinId === 'white_death') {
        shootAnim = cycle < 0.25 ? 1 - cycle / 0.25 : 0;
        fireFlash = cycle < 0.11 ? (skinId === 'white_death' ? 0.035 : 0.12) : 0;
        boltAnim = cycle >= 0.32 && cycle < 0.85 ? 1 - (cycle - 0.32) / 0.53 : 0;
      } else if (skinId === 'soviet_ppsh') {
        const subCycle = (time * 5.2) % 1;
        shootAnim = subCycle < 0.5 ? 1 - subCycle / 0.5 : 0;
        fireFlash = subCycle < 0.4 ? 0.12 : 0;
      } else if (unitId === 'rifleman' && vetSpec === 'bayonet_charge') {
        bayonetAnim = cycle < 0.45 ? 1 - cycle / 0.45 : 0;
      } else {
        shootAnim = cycle < 0.42 ? 1 - cycle / 0.42 : 0;
        fireFlash = cycle < 0.14 ? 0.12 : 0;
      }
    }
    return {
      id: -1,
      type: unitId,
      faction: 'ally',
      vetRank,
      vetSpec,
      vetSpec2,
      skinId,
      x: sasPreviewX,
      yOffset: 0,
      zOffset: 24,
      facing: sasPreviewFacing,
      hp: 100,
      maxHp: 100,
      inTrench: false,
      inLowWall: false,
      requiresTrench: false,
      isMoving: sasPreviewMoving,
      runPhase: sasPreviewMoving ? time * (sasAssassinateState ? 18 : 10) : 0,
      assassinateState: sasAssassinateState,
      _sasPreviewCycle: sasPreviewCycle,
      shootAnim,
      hitAnim: 0,
      bayonetAnim,
      katanaSlashAnim,
      katanaComboStep,
      katanaDrawnTimer: _previewMelee ? 1 : 0,
      signalFlareAnim,
      _previewFlare,
      _previewFireSweep,
      _previewAmbush,
      _previewDagger,
      _previewGrenade,
      boltAnim,
      _previewMelee,
      fireFlash,
      hitFlash: 0,
      reloadTimer,
      reloadTime,
      crouchAmount:
        (skinId === 'ger_panzerschreck' && (pose === 'shoot' || pose === 'melee')) ||
        (skinId === 'ija_knee_mortar' && !isMoving) ||
        (skinId === 'soviet_ptrd' && !isMoving && pose !== 'idle')
          ? 0.94
          : unitId === 'sniper' && !isMoving
          ? skinId === 'white_death'
            ? pose === 'idle'
              ? 0
              : 1.0
            : 0.85
          : 0,
      weaponDrawn: pose === 'idle' ? 0 : 1,
      peekAmount: 1,
      suppressedTimer: 0,
      burnTimer: 0,
      adrenalineTimer: vetSpec === 'adrenaline' ? 2 : 0,
      aimAngle: 0,
      animSeed: 0,
    };
  }

  drawUnitThumbnail(canvas, unitId, vetRank, vetSpec, scale = 1.05, time = 0, vetSpec2 = null) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle ground floor line
    const floorY = h * 0.82;
    ctx.fillStyle = 'rgba(20, 17, 13, 0.55)';
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.fillStyle = 'rgba(130, 120, 96, 0.45)';
    ctx.fillRect(0, floorY - 1, w, 2);

    const mock = this.createMockPreviewUnit(unitId, vetRank, vetSpec, 'idle', time, vetSpec2);
    ctx.save();
    const isTank = unitId === 'tank';
    const actualScale = isTank ? scale * 0.62 : scale;
    ctx.translate(w * (isTank ? 0.46 : 0.45), floorY);
    ctx.scale(actualScale, actualScale);
    if (isTank) {
      this.engine.renderer.drawTank(ctx, mock, -mock.zOffset, false, time);
    } else {
      this.engine.renderer.drawStickman(ctx, mock, -mock.zOffset, false, time);
    }
    ctx.restore();
  }

  /**
   * Plays authentic in-game combat & SSR signature SFX synchronized with
   * Barracks & Battle Pass Showcase preview animations!
   */
  tickPreviewSfx(prevT, nowT, pose, unitId, skinId, vetSpec = null) {
    const snd = this.engine && this.engine.sound;
    if (!snd || snd.muted || (pose !== 'shoot' && pose !== 'melee')) return;

    const crossed = (rate, phase = 0) => {
      const a = (prevT * rate) % 1;
      const b = (nowT * rate) % 1;
      if (phase === 0) return Math.floor(nowT * rate) !== Math.floor(prevT * rate);
      return (a < phase && b >= phase) || (b < a && (phase >= a || phase <= b));
    };

    const isSsr = !!(skinId && window.WWIIStick.SkinRenderer && window.WWIIStick.SkinRenderer.isSsrSkin(skinId));

    if (pose === 'shoot') {
      if (skinId === 'soviet_ppsh') {
        if (crossed(5.2, 0)) {
          snd.playShoot('assault');
          snd.playSsrSkinSound('soviet_ppsh', 'shoot');
        }
      } else if (skinId === 'ger_grenadier') {
        if (crossed(1.15, 0.42)) snd.playShoot('grenadier');
      } else if (skinId === 'scottish_piper') {
        if (crossed(0.55, 0)) snd.playSsrSkinSound('scottish_piper', 'spawn');
      } else if (unitId === 'medic') {
        if (crossed(0.95, 0)) snd.playHeal();
      } else if (unitId === 'rifleman' && vetSpec === 'bayonet_charge') {
        if (crossed(1.35, 0)) snd.playBayonet();
      } else {
        if (crossed(1.35, 0)) {
          snd.playShoot(unitId);
          if (isSsr) snd.playSsrSkinSound(skinId, 'shoot');
        }
        if ((skinId === 'ija_elite' || skinId === 'white_death') && crossed(1.35, 0.34)) {
          snd.playReloadClick();
        }
      }
      return;
    }

    // pose === 'melee' (⚔️ 近戰 / 特殊動作展示)
    if (skinId === 'sas_phantom') {
      if (crossed(0.36, 0.02)) snd.playSsrSkinSound('sas_phantom', 'spawn');
      if (crossed(0.36, 0.28)) snd.playBayonet();
      if (crossed(0.36, 0.62)) {
        snd.playSsrSkinSound('sas_phantom', 'shoot');
        snd.playCritHit();
      }
    } else if (skinId === 'ija_elite') {
      if (crossed(1.45, 0)) {
        snd.playKatanaSlash();
        snd.playSsrSkinSound('ija_elite', 'melee');
      }
    } else if (skinId === 'soviet_ppsh' || skinId === 'uk_bren') {
      if (crossed(1.45, 0)) snd.playReloadClick();
    } else if (skinId === 'white_death') {
      if (crossed(1.45, 0.62)) {
        snd.playShoot('sniper');
        snd.playSsrSkinSound('white_death', 'shoot');
      }
      if (crossed(1.45, 0.76)) snd.playReloadClick();
    } else if (skinId === 'ger_officer') {
      if (crossed(1.45, 0)) {
        snd.playWhistle();
        snd.playSsrSkinSound('ger_officer', 'spawn');
      }
    } else if (skinId === 'obsidian_flamer') {
      if (crossed(2.1, 0)) {
        snd.playShoot('flamethrower');
        snd.playSsrSkinSound('obsidian_flamer', 'shoot');
      }
    } else if (skinId === 'ger_panzerschreck' || skinId === 'soviet_ptrd' || unitId === 'tank') {
      if (crossed(1.45, 0)) {
        snd.playShoot(unitId);
        if (isSsr) snd.playSsrSkinSound(skinId, 'shoot');
      }
    } else if (skinId === 'ger_grenadier') {
      if (crossed(1.15, 0.42)) snd.playShoot('grenadier');
    } else if (skinId === 'scottish_piper') {
      if (crossed(0.55, 0)) snd.playSsrSkinSound('scottish_piper', 'spawn');
    } else {
      if (crossed(1.45, 0)) snd.playBayonet();
    }
  }

  startBarracksPreviewLoop() {
    if (this.barracksRafId) return;
    this.barracksLastTs = performance.now();
    this.barracksWeaponDrawn = (this.barracksPose || 'idle') === 'idle' ? 0 : 1;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.barracksLastTs) / 1000);
      this.barracksLastTs = now;
      const prevT = this.barracksTime;
      this.barracksTime += dt;
      const uid = this.selectedBarracksUnitId || 'rifleman';
      const vet = this.engine.getUnitVet(uid);
      const activeSpec = this.barracksHoverSpec || (vet.rank >= 3 ? vet.spec : null);
      const skinId =
        this.barracksPreviewSkinId !== undefined && this.barracksPreviewUnitId === uid
          ? this.barracksPreviewSkinId
          : this.engine.getEquippedSkin(uid);
      this.tickPreviewSfx(prevT, this.barracksTime, this.barracksPose || 'idle', uid, skinId, activeSpec);
      const targetDrawn = (this.barracksPose || 'idle') === 'idle' ? 0 : 1;
      const curDrawn = this.barracksWeaponDrawn !== undefined ? this.barracksWeaponDrawn : targetDrawn;
      this.barracksWeaponDrawn =
        curDrawn < targetDrawn
          ? Math.min(targetDrawn, curDrawn + dt * 3.6)
          : Math.max(targetDrawn, curDrawn - dt * 3.2);
      this.renderBarracksStageCanvas();
      this.barracksRafId = requestAnimationFrame(tick);
    };
    this.barracksRafId = requestAnimationFrame(tick);
  }

  stopBarracksPreviewLoop() {
    if (this.barracksRafId) {
      cancelAnimationFrame(this.barracksRafId);
      this.barracksRafId = null;
    }
  }

  renderBarracksStageCanvas() {
    const canvas = this.el.barracksPreviewCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) {
      const targetW = Math.round(rect.width);
      const targetH = Math.round(rect.height);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }

    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const t = this.barracksTime;
    const uid = this.selectedBarracksUnitId || 'rifleman';
    const vet = this.engine.getUnitVet(uid);
    const activeSpec = this.barracksHoverSpec || (vet.rank >= 3 ? vet.spec : null);
    const activeSpec2 = this.barracksHoverSpec2 || (vet.rank >= 5 ? vet.spec2 : null);
    const displayRank = this.barracksHoverSpec2 ? 5 : this.barracksHoverSpec && vet.rank < 3 ? 3 : vet.rank;
    const floorY = Math.floor(h * 0.78);

    // 1. Vintage military inspection room backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, floorY);
    bg.addColorStop(0, '#131914');
    bg.addColorStop(0.55, '#253026');
    bg.addColorStop(1, '#3d4537');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, floorY);

    // Subtle blueprint tactical grid
    ctx.strokeStyle = 'rgba(212, 166, 74, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 28) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, floorY);
      ctx.stroke();
    }
    for (let gy = 0; gy < floorY; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // 2. Warm overhead spotlight cone
    const spot = ctx.createRadialGradient(w * 0.5, floorY - 40, 12, w * 0.5, floorY - 30, w * 0.36);
    spot.addColorStop(0, 'rgba(245, 215, 145, 0.32)');
    spot.addColorStop(0.55, 'rgba(212, 166, 74, 0.12)');
    spot.addColorStop(1, 'rgba(212, 166, 74, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, floorY);

    // 3. Stage floor + sandbag parapet silhouettes on flanks
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#443c2e');
    floorGrad.addColorStop(0.35, '#29231b');
    floorGrad.addColorStop(1, '#15120e');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.fillStyle = '#6c6048';
    ctx.fillRect(0, floorY - 2, w, 3);

    // Decorative side sandbags
    for (const side of [-1, 1]) {
      const bx = w * 0.5 + side * Math.min(w * 0.36, 175);
      for (let row = 0; row < 2; row++) {
        for (let k = -1; k <= 1; k++) {
          ctx.fillStyle = row === 0 ? '#5c523e' : '#6c6149';
          ctx.strokeStyle = '#252017';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(bx + k * 15 + row * 4, floorY - row * 6, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Platform brass spotlight ellipse
    ctx.strokeStyle = 'rgba(212, 166, 74, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, floorY + 8, 78, 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Live magnified unit rendered by BattlefieldRenderer
    const mock = this.createMockPreviewUnit(uid, displayRank, activeSpec, this.barracksPose, t, activeSpec2);
    if (this.barracksWeaponDrawn !== undefined) {
      mock.weaponDrawn = this.barracksWeaponDrawn;
      if (mock.skinId === 'soviet_ptrd' || mock.skinId === 'white_death') {
        mock.crouchAmount = this.barracksPose === 'move' ? 0 : mock.weaponDrawn * 0.94;
      }
    }
    const isTank = uid === 'tank';
    const scale = isTank ? 1.55 : 2.25;
    ctx.save();
    ctx.translate(w * (isTank ? 0.48 : 0.49), floorY + 6);
    ctx.scale(scale, scale);
    if (mock.skinId === 'sas_phantom' && mock.assassinateState && window.WWIIStick.SkinRenderer) {
      window.WWIIStick.SkinRenderer.drawSasDummyVictim(ctx, 6, mock._sasPreviewCycle || 0);
    }
    if (isTank) {
      this.engine.renderer.drawTank(ctx, mock, -mock.zOffset, false, t);
    } else {
      this.engine.renderer.drawStickman(ctx, mock, -mock.zOffset, false, t);
    }
    ctx.restore();
  }

  computePreviewStats(unitId, rank, specId) {
    const def = window.WWIIStick.UNIT_TYPES[unitId];
    const rankInfo = window.WWIIStick.VETERAN_RANKS[rank - 1] || window.WWIIStick.VETERAN_RANKS[0];
    const baseHp = def.hp;
    const basePower = def.isSupport ? def.healAmount : def.damage;
    const baseRange = def.range;
    const baseSpeed = def.speed;

    let curHp = Math.round(baseHp * rankInfo.statMult);
    let curPower = Math.round(basePower * rankInfo.statMult * 10) / 10;
    let curRange = baseRange;
    let curSpeed = Math.round(baseSpeed);

    if (specId === 'composite_armor') curHp = Math.round(curHp * 1.18);
    if (specId === 'heavy_suit') curHp = Math.round(curHp * 1.22);
    if (specId === 'marksman') curRange += 45;
    if (specId === 'precision') curRange += 80;
    if (specId === 'assault_eng' || specId === 'bayonet_charge') curSpeed = Math.round(curSpeed * 1.15);
    if (specId === 'rapid_deploy') curSpeed = Math.round(curSpeed * 1.25);

    return {
      hp: { label: '生命值', base: baseHp, cur: curHp, max: 1100 },
      power: { label: def.isSupport ? '治療量' : '單發火力', base: basePower, cur: curPower, max: 170 },
      range: { label: '有效射程', base: baseRange, cur: curRange, max: 660 },
      speed: { label: '移動速度', base: baseSpeed, cur: curSpeed, max: 120 },
    };
  }

  renderBarracks() {
    if (!this.el.barracksRoster) return;
    const ranks = window.WWIIStick.VETERAN_RANKS;

    // 1. Render Left Visual 11-Unit Roster Grid
    this.el.barracksRoster.innerHTML = '';
    for (const u of Object.values(window.WWIIStick.UNIT_TYPES)) {
      const unlocked = this.engine.isUnitUnlocked(u.id);
      const vet = this.engine.getUnitVet(u.id);
      const curRank = ranks[vet.rank - 1] || ranks[0];
      const nextRank = this.engine.getNextRankInfo(u.id);
      const canPromote = unlocked && this.engine.canPromoteUnit(u.id);
      const xpPct = nextRank ? Math.min(100, (vet.xp / nextRank.xpReq) * 100) : 100;
      const isSelected = u.id === this.selectedBarracksUnitId;

      const tile = document.createElement('button');
      tile.className = `roster-tile ${isSelected ? 'active' : ''} ${canPromote ? 'promotable' : ''} ${unlocked ? '' : 'locked-unit'}`;
      tile.innerHTML = `
        ${canPromote ? '<span class="roster-promote-tag">可晉升</span>' : ''}
        <canvas class="roster-tile-canvas" width="90" height="68"></canvas>
        <span class="roster-tile-name">${unlocked ? u.name : `${window.WWIIStick.icon('lock', 11)} ${u.name}`}</span>
        <span class="roster-tile-rank">${unlocked ? `Lv.${vet.rank} ${curRank.badge || curRank.name}` : '未招募'}</span>
        <div class="roster-tile-xp"><div style="width:${unlocked ? xpPct : 0}%"></div></div>
      `;
      tile.addEventListener('click', () => {
        if (!unlocked) {
          this.showToast('🔒 尚未招募此兵種，請至「🎫 盟軍徵兵處」招募解鎖！');
          return;
        }
        this.selectedBarracksUnitId = u.id;
        this.barracksHoverSpec = null;
        this.barracksHoverSpec2 = null;
        this.engine.sound.playClick();
        this.renderBarracks();
      });
      this.el.barracksRoster.appendChild(tile);

      // Draw actual stick-figure / tank portrait on tile canvas
      const miniCanvas = tile.querySelector('.roster-tile-canvas');
      this.drawUnitThumbnail(miniCanvas, u.id, vet.rank, vet.rank >= 3 ? vet.spec : null, 0.92, 0, vet.rank >= 5 ? vet.spec2 : null);
    }

    // 2. Render Right Inspector Details for Selected Unit
    const uid = this.selectedBarracksUnitId || 'rifleman';
    const uDef = window.WWIIStick.UNIT_TYPES[uid];
    if (!uDef) return;
    const vet = this.engine.getUnitVet(uid);
    const curRank = ranks[vet.rank - 1] || ranks[0];
    const nextRank = this.engine.getNextRankInfo(uid);
    const canPromote = this.engine.canPromoteUnit(uid);
    const xpPct = nextRank ? Math.min(100, (vet.xp / nextRank.xpReq) * 100) : 100;
    const specs = window.WWIIStick.UNIT_SPECS[uid] || [];
    const specUnlocked = vet.rank >= 3;
    const previewSpecId = this.barracksHoverSpec || (specUnlocked ? vet.spec : null);
    const previewSpecObj = specs.find((s) => s.id === previewSpecId);

    if (this.el.barracksUnitName) this.el.barracksUnitName.textContent = uDef.name;
    if (this.el.barracksUnitDesc) this.el.barracksUnitDesc.textContent = uDef.desc;
    if (this.el.barracksRankEmblem) {
      this.el.barracksRankEmblem.innerHTML = `
        ${this.buildRankChevronSVG(vet.rank)}
        <div class="emblem-text">
          <strong>Lv.${vet.rank} ${curRank.name} ${curRank.badge}</strong>
          <small>${vet.rank === 1 ? '基礎編制' : `戰力 +${Math.round((curRank.statMult - 1) * 100)}%`}</small>
        </div>
      `;
    }
    if (this.el.barracksVisualCaption) {
      const leftTxt = previewSpecObj
        ? `${window.WWIIStick.icon('palette', 13)} 專精外觀：${previewSpecObj.visual}${this.barracksHoverSpec && !specUnlocked ? '（預覽）' : ''}`
        : `${window.WWIIStick.icon('palette', 13)} 標準制式二戰裝備外觀`;
      this.el.barracksVisualCaption.innerHTML = `<span>${leftTxt}</span><span>徵召費用 ★${uDef.cost}</span>`;
    }

    if (this.el.btnBarracksPromote) {
      this.el.btnBarracksPromote.disabled = !canPromote;
      this.el.btnBarracksPromote.innerHTML = nextRank
        ? canPromote
          ? `${window.WWIIStick.icon('medal', 14)} 晉升 Lv.${nextRank.rank} (${nextRank.medalCost}枚)`
          : vet.xp >= nextRank.xpReq
          ? `勳章不足 (需 ${window.WWIIStick.icon('medal', 13)} ${nextRank.medalCost})`
          : `XP 未滿 (${vet.xp}/${nextRank.xpReq})`
        : '✦ 已達最高王牌軍階';
    }

    // 5-Rank Visual Progression Track
    if (this.el.barracksRankTrack) {
      this.el.barracksRankTrack.innerHTML = ranks
        .map((r) => {
          const cls = r.rank === vet.rank ? 'current' : r.rank < vet.rank ? 'reached' : '';
          return `<div class="rank-step ${cls}"><span>${r.badge || 'Lv.1'}</span><span>${r.name}</span></div>`;
        })
        .join('');
    }
    if (this.el.barracksXpLabel) {
      this.el.barracksXpLabel.textContent = nextRank ? `實戰經驗 ${vet.xp} / ${nextRank.xpReq} XP` : '已達最高王牌軍階 ✦';
    }
    if (this.el.barracksMedalCost) {
      this.el.barracksMedalCost.innerHTML = nextRank ? `晉升需 ${window.WWIIStick.icon('medal', 12)} ${nextRank.medalCost} 勳章` : 'MAX';
    }
    if (this.el.barracksXpFill) {
      this.el.barracksXpFill.style.width = `${xpPct}%`;
    }

    // Visual Stat Comparison Bars
    if (this.el.barracksStatBars) {
      const stats = this.computePreviewStats(uid, this.barracksHoverSpec && !specUnlocked ? 3 : vet.rank, previewSpecId);
      this.el.barracksStatBars.innerHTML = Object.values(stats)
        .map((st) => {
          const baseW = Math.min(100, (st.base / st.max) * 100);
          const bonusW = Math.max(0, Math.min(100 - baseW, ((st.cur - st.base) / st.max) * 100));
          const diff = Math.round((st.cur - st.base) * 10) / 10;
          return `
            <div class="stat-bar-item">
              <div class="stat-bar-hdr">
                <span>${st.label}</span>
                <strong>${st.cur}${diff > 0 ? ` <span class="bonus-val">(+${diff})</span>` : ''}</strong>
              </div>
              <div class="stat-bar-track">
                <div class="stat-bar-base" style="width:${baseW}%"></div>
                <div class="stat-bar-bonus" style="width:${bonusW}%"></div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // 2-Choice Specialization Visual Comparison Cards
    if (this.el.barracksSpecLabel) {
      this.el.barracksSpecLabel.innerHTML = specUnlocked
        ? `${window.WWIIStick.icon('swords', 13)} 2 選 1 專精路線（點擊免費切換，懸停上方即時檢閱外觀）`
        : `${window.WWIIStick.icon('lock', 13)} 晉升至 Lv.3 下士解鎖（滑鼠移至卡片可先預覽外觀變化！）`;
    }
    if (this.el.barracksSpecGrid) {
      this.el.barracksSpecGrid.innerHTML = '';
      for (const sp of specs) {
        const isActive = specUnlocked && vet.spec === sp.id;
        const card = document.createElement('button');
        card.className = `spec-visual-card ${isActive ? 'active' : ''} ${specUnlocked ? '' : 'locked'}`;
        card.innerHTML = `
          <canvas class="spec-mini-canvas" width="96" height="84"></canvas>
          <div class="spec-card-info">
            <strong>${sp.name} ${isActive ? '✓' : ''}</strong>
            <small>${sp.desc}</small>
            <span class="vet-spec-visual">${window.WWIIStick.icon('palette', 12)} ${sp.visual}</span>
          </div>
        `;
        card.addEventListener('mouseenter', () => {
          this.barracksHoverSpec = sp.id;
          if (this.el.barracksVisualCaption) {
            this.el.barracksVisualCaption.innerHTML = `<span>${window.WWIIStick.icon('palette', 13)} 專精外觀：${sp.visual}${specUnlocked ? '' : '（預覽）'}</span><span>徵召費用 ★${uDef.cost}</span>`;
          }
        });
        card.addEventListener('mouseleave', () => {
          this.barracksHoverSpec = null;
          const curSpecObj = specs.find((s) => s.id === (specUnlocked ? vet.spec : null));
          if (this.el.barracksVisualCaption) {
            const leftTxt = curSpecObj ? `${window.WWIIStick.icon('palette', 13)} 專精外觀：${curSpecObj.visual}` : `${window.WWIIStick.icon('palette', 13)} 標準制式二戰裝備外觀`;
            this.el.barracksVisualCaption.innerHTML = `<span>${leftTxt}</span><span>徵召費用 ★${uDef.cost}</span>`;
          }
        });
        card.addEventListener('click', () => {
          if (!specUnlocked) {
            this.showToast('🔒 需晉升至 Lv.3 下士才能啟用專精路線！');
            return;
          }
          if (this.engine.setUnitSpec(uid, sp.id)) {
            this.barracksHoverSpec = null;
            this.renderBarracks();
          }
        });
        this.el.barracksSpecGrid.appendChild(card);

        // Render mini preview of this exact specialization variant!
        const miniCanvas = card.querySelector('.spec-mini-canvas');
        this.drawUnitThumbnail(miniCanvas, uid, Math.max(3, vet.rank), sp.id, 1.12, 0, vet.rank >= 5 ? vet.spec2 : null);
      }
    }

    // Lv.5 Ace Tier-2 Specialization Visual Comparison Cards
    const specs2 = (window.WWIIStick.UNIT_SPECS_T2 && window.WWIIStick.UNIT_SPECS_T2[uid]) || [];
    const spec2Unlocked = vet.rank >= 5;
    if (this.el.barracksSpec2Label) {
      this.el.barracksSpec2Label.innerHTML = spec2Unlocked
        ? '✦ Lv.5 王牌二階專精（與 Lv.3 專精疊加生效，點擊免費切換！）'
        : `${window.WWIIStick.icon('lock', 13)} 晉升至 Lv.5 王牌老兵解鎖二階專精（滑鼠移至卡片可先預覽王牌外觀！）`;
    }
    if (this.el.barracksSpec2Grid) {
      this.el.barracksSpec2Grid.innerHTML = '';
      for (const sp2 of specs2) {
        const isActive = spec2Unlocked && vet.spec2 === sp2.id;
        const card = document.createElement('button');
        card.className = `spec-visual-card ${isActive ? 'active' : ''} ${spec2Unlocked ? '' : 'locked'}`;
        card.innerHTML = `
          <canvas class="spec-mini-canvas" width="96" height="84"></canvas>
          <div class="spec-card-info">
            <strong>✦ ${sp2.name} ${isActive ? '✓' : ''}</strong>
            <small>${sp2.desc}</small>
            <span class="vet-spec-visual">${window.WWIIStick.icon('palette', 12)} ${sp2.visual}</span>
          </div>
        `;
        card.addEventListener('mouseenter', () => {
          this.barracksHoverSpec2 = sp2.id;
          if (this.el.barracksVisualCaption) {
            this.el.barracksVisualCaption.innerHTML = `<span>${window.WWIIStick.icon('palette', 13)} 王牌外觀：${sp2.visual}${spec2Unlocked ? '' : '（預覽）'}</span><span>徵召費用 ★${uDef.cost}</span>`;
          }
        });
        card.addEventListener('mouseleave', () => {
          this.barracksHoverSpec2 = null;
          const curSpecObj = specs.find((s) => s.id === (specUnlocked ? vet.spec : null));
          if (this.el.barracksVisualCaption) {
            const leftTxt = curSpecObj ? `${window.WWIIStick.icon('palette', 13)} 專精外觀：${curSpecObj.visual}` : `${window.WWIIStick.icon('palette', 13)} 標準制式二戰裝備外觀`;
            this.el.barracksVisualCaption.innerHTML = `<span>${leftTxt}</span><span>徵召費用 ★${uDef.cost}</span>`;
          }
        });
        card.addEventListener('click', () => {
          if (!spec2Unlocked) {
            this.showToast('🔒 需晉升至 Lv.5 王牌老兵才能啟用二階王牌專精！');
            return;
          }
          if (this.engine.setUnitSpec2(uid, sp2.id)) {
            this.barracksHoverSpec2 = null;
            this.renderBarracks();
          }
        });
        this.el.barracksSpec2Grid.appendChild(card);

        const miniCanvas = card.querySelector('.spec-mini-canvas');
        this.drawUnitThumbnail(miniCanvas, uid, 5, specUnlocked ? vet.spec : null, 1.12, 0, sp2.id);
      }
    }

    // Scheme 1: Compact 5-Slot RPG Equipment Strip (2 Phys | 3 Psych) — click any slot to open Dossier Picker!
    if (this.el.barracksFlagDesk) {
      const isTank = uid === 'tank';
      if (this.el.btnBarracksAutoFlags) this.el.btnBarracksAutoFlags.classList.toggle('hidden', isTank);
      if (this.el.btnOpenTraitPicker) this.el.btnOpenTraitPicker.classList.toggle('hidden', isTank);
      if (this.el.barracksRecHint) {
        if (isTank) {
          this.el.barracksRecHint.classList.add('hidden');
        } else {
          const rec = this.engine.getRecommendedFlags(uid);
          if (rec) {
            this.el.barracksRecHint.classList.remove('hidden');
            this.el.barracksRecHint.innerHTML = `${window.WWIIStick.icon('sparkles', 13)} 推薦流派：${rec.reason}（點擊任意槽位或「更換特質」自訂）`;
          } else {
            this.el.barracksRecHint.classList.add('hidden');
          }
        }
      }
      this.el.barracksFlagDesk.innerHTML = '';
      if (isTank) {
        this.el.barracksFlagDesk.innerHTML =
          `<div class="barracks-trait-current">${window.WWIIStick.icon('shield', 14)} 戰車為重型裝甲載具，無法裝配步兵身心特質。</div>`;
      } else {
        const unitFlags = this.engine.getUnitFlags(uid);
        const strip = document.createElement('div');
        strip.className = 'barracks-slot-strip';

        const addSlotGroup = (kind, label, maxSlots) => {
          const dict = this.engine.getFlagDict(kind);
          const equipped = unitFlags[kind] || [];
          const grp = document.createElement('div');
          grp.className = `slot-group slot-group-${kind}`;
          for (let s = 0; s < maxSlots; s++) {
            const fid = equipped[s];
            const def = fid ? dict[fid] : null;
            const slot = document.createElement('div');
            slot.className = def ? 'rpg-trait-slot is-filled' : 'rpg-trait-slot is-empty';
            if (def) {
              slot.style.borderTopColor = def.color;
              slot.title = `${def.name}：＋${def.pros}｜－${def.cons}（點擊更換）`;
              slot.innerHTML = `
                <span class="rpg-slot-kind">${kind === 'phys' ? '身' : '心'}</span>
                <span class="rpg-slot-icon">${def.icon}</span>
                <span class="rpg-slot-name">${def.name}</span>
                <button class="rpg-slot-rm" title="卸下">×</button>
              `;
              slot.querySelector('.rpg-slot-rm').addEventListener('click', (e) => {
                e.stopPropagation();
                this.engine.removeUnitFlag(uid, kind, s);
                this.renderBarracks();
                this.renderTraitRecruitCenter();
              });
              slot.addEventListener('click', () => this.openTraitPickerModal(kind));
            } else {
              slot.title = `點擊裝配${label}`;
              slot.innerHTML = `
                <span class="rpg-slot-kind">${kind === 'phys' ? '身' : '心'}</span>
                <span class="rpg-slot-plus">+</span>
                <span class="rpg-slot-empty-lbl">${label}</span>
              `;
              slot.addEventListener('click', () => this.openTraitPickerModal(kind));
            }
            grp.appendChild(slot);
          }
          strip.appendChild(grp);
        };

        addSlotGroup('phys', '身理槽', 2);
        const sep = document.createElement('div');
        sep.className = 'slot-strip-sep';
        strip.appendChild(sep);
        addSlotGroup('psych', '心理槽', 3);
        this.el.barracksFlagDesk.appendChild(strip);
      }

      // Live-sync picker modal if currently open
      if (this.el.traitPickerModal && !this.el.traitPickerModal.classList.contains('hidden')) {
        this.renderTraitPickerModal();
      }
    }

    this.renderBarracksSkinStrip(uid);
    this.renderBarracksStageCanvas();
  }

  renderBarracksSkinStrip(unitId) {
    const strip = this.el.barracksSkinStrip;
    if (!strip) return;
    const skins = Object.values(window.WWIIStick.UNIT_SKINS || {}).filter((s) => s.unitId === unitId);
    if (!skins.length) {
      this.barracksPreviewSkinId = undefined;
      this.barracksPreviewUnitId = null;
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }

    const unlocked = this.engine.saveData.unlockedSkins || [];
    const equipped = this.engine.getEquippedSkin(unitId);
    if (this.barracksPreviewUnitId !== unitId) {
      this.barracksPreviewUnitId = unitId;
      this.barracksPreviewSkinId = equipped;
    }

    strip.classList.remove('hidden');
    strip.innerHTML = `<span class="barracks-skin-label">${window.WWIIStick.icon('palette', 13)} 典藏軍服：</span>`;

    const addChip = (skinId, label, isOwned, isEq) => {
      const btn = document.createElement('button');
      const isShowing = this.barracksPreviewSkinId === skinId;
      btn.className = `skin-chip-btn ${isShowing ? 'active' : ''} ${!isOwned ? 'is-locked' : ''}`;
      btn.innerHTML = `${label}${isEq ? ' <small style="color:#86efac;">✓裝備中</small>' : !isOwned ? ` <small>${window.WWIIStick.icon('lock', 11)}試穿</small>` : ''}`;
      btn.addEventListener('click', () => {
        this.engine.sound.playClick();
        this.barracksPreviewUnitId = unitId;
        this.barracksPreviewSkinId = skinId;
        if (isOwned) {
          this.engine.equipSkin(unitId, skinId);
          this.showToast(skinId ? `🎨 已換裝典藏皮膚：${label}` : '🎨 已切回原版二戰軍服');
        } else {
          const skDef = skinId && window.WWIIStick.UNIT_SKINS && window.WWIIStick.UNIT_SKINS[skinId];
          this.showToast(
            skDef && skDef.googleExclusive
              ? '🔒 預覽試穿中！綁定 Google 帳號即可免費領取特典外觀「國軍德械師」'
              : '🔒 預覽試穿中！請至「盟軍徵兵處 → 🏆 無盡模式通行證」解鎖'
          );
        }
        this.renderBarracksSkinStrip(unitId);
        this.renderBarracksStageCanvas();
      });
      strip.appendChild(btn);
    };

    addChip(null, '原版軍服', true, !equipped);
    for (const sk of skins) {
      const owned = unlocked.includes(sk.id);
      addChip(sk.id, `${sk.icon} ${sk.name}`, owned, equipped === sk.id);
    }
  }

  startBpPreviewLoop() {
    if (this.bpRafId) return;
    this.bpLastTs = performance.now();
    this.bpWeaponDrawn = (this.bpPreviewPose || 'idle') === 'idle' ? 0 : 1;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.bpLastTs) / 1000);
      this.bpLastTs = now;
      const prevT = this.bpTime;
      this.bpTime += dt;
      const sid = this.bpPreviewSkinId || 'roc_german_div';
      const sk = (window.WWIIStick.UNIT_SKINS || {})[sid];
      const uid = (sk && sk.unitId) || 'rifleman';
      this.tickPreviewSfx(prevT, this.bpTime, this.bpPreviewPose || 'idle', uid, sid, null);
      const targetDrawn = (this.bpPreviewPose || 'idle') === 'idle' ? 0 : 1;
      const curDrawn = this.bpWeaponDrawn !== undefined ? this.bpWeaponDrawn : targetDrawn;
      this.bpWeaponDrawn =
        curDrawn < targetDrawn
          ? Math.min(targetDrawn, curDrawn + dt * 3.6)
          : Math.max(targetDrawn, curDrawn - dt * 3.2);
      this.renderBpShowcaseCanvas();
      this.bpRafId = requestAnimationFrame(tick);
    };
    this.bpRafId = requestAnimationFrame(tick);
  }

  stopBpPreviewLoop() {
    if (this.bpRafId) {
      cancelAnimationFrame(this.bpRafId);
      this.bpRafId = null;
    }
  }

  renderBpShowcaseCanvas() {
    const canvas = this.el.bpShowcaseCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 20 && rect.height > 20) {
      const tw = Math.round(rect.width);
      const th = Math.round(rect.height);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
    }
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const t = this.bpTime || 0;
    const sid = this.bpPreviewSkinId || 'roc_german_div';
    const skin = (window.WWIIStick.UNIT_SKINS || {})[sid] || (window.WWIIStick.UNIT_SKINS || {}).roc_german_div;
    const unitId = (skin && skin.unitId) || 'rifleman';
    const floorY = Math.floor(h * 0.8);

    // 1. Dark hangar spotlight backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f161a');
    bg.addColorStop(0.65, '#192421');
    bg.addColorStop(1, '#101412');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle tactical blueprint grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 24) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, floorY);
      ctx.stroke();
    }
    for (let gy = 0; gy < floorY; gy += 24) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Overhead spotlight cone tinted by skin rarity
    const rColors = {
      R: 'rgba(96, 165, 250, 0.16)',
      SR: 'rgba(168, 85, 247, 0.18)',
      SSR: 'rgba(250, 204, 21, 0.19)',
      SP: 'rgba(45, 212, 191, 0.2)',
    };
    const spotCol = rColors[(skin && skin.rarity) || 'SP'] || 'rgba(250, 204, 21, 0.16)';
    const cone = ctx.createRadialGradient(w * 0.5, floorY - 70, 12, w * 0.5, floorY - 40, Math.max(w, h) * 0.55);
    cone.addColorStop(0, spotCol);
    cone.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, w, h);

    // Floor platform & glowing turntable ellipse
    ctx.fillStyle = 'rgba(12, 16, 15, 0.85)';
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, floorY + 6, 66, 13, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Render live animated unit wearing the selected skin!
    const mock = this.createMockPreviewUnit(unitId, 5, null, this.bpPreviewPose || 'idle', t, null, sid);
    if (this.bpWeaponDrawn !== undefined) {
      mock.weaponDrawn = this.bpWeaponDrawn;
      if (mock.skinId === 'soviet_ptrd' || mock.skinId === 'white_death') {
        mock.crouchAmount = this.bpPreviewPose === 'move' ? 0 : mock.weaponDrawn * 0.94;
      }
    }
    ctx.save();
    ctx.translate(w * 0.48, floorY + 2);
    const isTank = unitId === 'tank';
    const scale = isTank ? Math.min(1.55, Math.max(1.15, h / 155)) : Math.min(2.45, Math.max(1.75, h / 108));
    ctx.scale(scale, scale);
    if (mock.skinId === 'sas_phantom' && mock.assassinateState && window.WWIIStick.SkinRenderer) {
      window.WWIIStick.SkinRenderer.drawSasDummyVictim(ctx, 6, mock._sasPreviewCycle || 0);
    }
    if (isTank) {
      this.engine.renderer.drawTank(ctx, mock, -mock.zOffset, false, t);
    } else {
      this.engine.renderer.drawStickman(ctx, mock, -mock.zOffset, false, t);
    }
    ctx.restore();
  }

  updateBpPreviewMeta(info) {
    const sid = this.bpPreviewSkinId || 'roc_german_div';
    const skin = (window.WWIIStick.UNIT_SKINS || {})[sid] || Object.values(window.WWIIStick.UNIT_SKINS || {})[0];
    if (!skin) return;
    const unitDef = (window.WWIIStick.UNIT_TYPES || {})[skin.unitId] || {};
    const unlocked = this.engine.saveData.unlockedSkins || [];
    const isUnlocked = unlocked.includes(sid);
    const isEquipped = this.engine.getEquippedSkin(skin.unitId) === sid;
    const tier = (window.WWIIStick.ENDLESS_PASS_TIERS || []).find((t) => t.kind === 'skin' && t.skinId === sid);
    const rLabels = { R: '常規 R', SR: '稀有 SR', SSR: '珍藏 SSR', SP: '特典 SP' };

    if (this.el.bpPreviewBadge) {
      this.el.bpPreviewBadge.className = `skin-sc-badge rarity-${skin.rarity || 'R'} bp-stage-badge`;
      this.el.bpPreviewBadge.textContent = `${rLabels[skin.rarity] || skin.rarity} • ${unitDef.name || skin.unitId}`;
    }
    if (this.el.bpPreviewTitle) this.el.bpPreviewTitle.innerHTML = `${window.WWIIStick.icon('medal', 16)} ${skin.name}`;
    if (this.el.bpPreviewUnitTag) this.el.bpPreviewUnitTag.textContent = unitDef.name || skin.unitId;
    if (this.el.bpPreviewSub) {
      if (sid === 'roc_german_div') {
        this.el.bpPreviewSub.textContent = 'Google 帳號綁定專屬特典 • 免費領取';
      } else if (tier) {
        this.el.bpPreviewSub.textContent = `無盡通行證 Lv.${tier.level} 獎勵 • ${skin.subtitle || ''}`;
      } else {
        this.el.bpPreviewSub.textContent = skin.subtitle || '';
      }
    }
    if (this.el.bpPreviewDesc) this.el.bpPreviewDesc.textContent = skin.desc || '';

    if (this.el.bpPreviewActionBtn) {
      const btn = this.el.bpPreviewActionBtn;
      btn.disabled = false;
      if (isEquipped) {
        btn.innerHTML = `${window.WWIIStick.icon('check', 14)} 已裝備中（${unitDef.name || ''}）`;
        btn.disabled = true;
      } else if (isUnlocked) {
        btn.innerHTML = `${window.WWIIStick.icon('palette', 14)} 立即裝備此造型`;
      } else if (sid === 'roc_german_div') {
        const loggedIn = !!(this.cloud && this.cloud.user);
        btn.innerHTML = loggedIn
          ? `${window.WWIIStick.icon('gift', 14)} 免費領取並裝備國軍德械師`
          : `${window.WWIIStick.icon('link', 14)} 綁定 Google 帳號免費領取`;
      } else if (tier && info.level >= tier.level && !info.bp.claimedTiers.includes(tier.level)) {
        btn.innerHTML = `${window.WWIIStick.icon('gift', 14)} 立即領取 Lv.${tier.level} 造型`;
      } else if (tier) {
        btn.innerHTML = `${window.WWIIStick.icon('lock', 14)} 需達通行證 Lv.${tier.level} 解鎖`;
        btn.disabled = true;
      }
    }
  }

  renderSkinRecruitCenter() {
    const skins = Object.values(window.WWIIStick.UNIT_SKINS || {});
    const unlocked = this.engine.saveData.unlockedSkins || [];
    if (this.el.skinCollectionCount) this.el.skinCollectionCount.textContent = unlocked.length;
    if (this.el.skinTotalCount) this.el.skinTotalCount.textContent = skins.length;

    const info = this.engine.getEndlessPassInfo();
    const prevScrollLeft = this.el.bpTrackScroll ? this.el.bpTrackScroll.scrollLeft : 0;

    // 1. Update Top Level & XP Bar
    if (this.el.bpLevelText) this.el.bpLevelText.textContent = `LV.${info.level}`;
    if (this.el.bpLvlMax) this.el.bpLvlMax.textContent = `/ ${info.maxLvl}`;
    if (this.el.bpXpText) {
      this.el.bpXpText.textContent =
        info.level >= info.maxLvl ? 'MAX 滿級' : `${info.curXp} / ${info.perLvl}`;
    }
    if (this.el.bpXpFill) {
      this.el.bpXpFill.style.width = `${info.level >= info.maxLvl ? 100 : Math.min(100, (info.curXp / info.perLvl) * 100)}%`;
    }

    // 2. Toggle Track vs Missions View
    if (this.el.bpTrackView) this.el.bpTrackView.classList.toggle('hidden', !!this.bpShowingMissions);
    if (this.el.bpMissionsView) this.el.bpMissionsView.classList.toggle('hidden', !this.bpShowingMissions);
    let readyMissionCount = 0;
    for (const m of window.WWIIStick.ENDLESS_PASS_MISSIONS || []) {
      if (this.engine.getEndlessMissionProgress(m).canClaim) readyMissionCount++;
    }
    if (this.el.btnBpToggleMissions) {
      this.el.btnBpToggleMissions.classList.toggle('is-active', !!this.bpShowingMissions);
      const label = this.bpShowingMissions
        ? `${window.WWIIStick.icon('gift', 14)} 返回獎勵軌道`
        : `${window.WWIIStick.icon('clipboard', 14)} 通行任務`;
      this.el.btnBpToggleMissions.innerHTML = `${label}<span id="bp-mission-dot" class="bp-alert-dot ${readyMissionCount > 0 ? '' : 'hidden'}"></span>`;
      this.el.bpMissionDot = document.getElementById('bp-mission-dot');
    }

    // 3. Update Left Showcase Meta & Action Button
    this.updateBpPreviewMeta(info);

    // 4. Render 8 Repeatable Endless Missions
    if (this.el.bpMissionsGrid) {
      this.el.bpMissionsGrid.innerHTML = '';
      for (const m of window.WWIIStick.ENDLESS_PASS_MISSIONS || []) {
        const prog = this.engine.getEndlessMissionProgress(m);
        const pct = Math.min(100, (prog.cur / Math.max(1, prog.target)) * 100);
        const card = document.createElement('div');
        card.className = `bp-mission-card ${prog.canClaim ? 'is-ready' : ''}`;
        card.innerHTML = `
          <div class="bp-m-top">
            <span>${m.icon} ${m.title} <small style="color:#94a3b8;">(階段 ${prog.stage + 1})</small></span>
            <span class="bp-m-xp">+${m.xp} XP</span>
          </div>
          <div class="bp-m-desc">${m.desc}</div>
          <div class="bp-m-bar"><div style="width:${pct.toFixed(1)}%"></div></div>
          <div class="bp-m-foot">
            <span>${Math.min(prog.cur, prog.target)} / ${prog.target}</span>
            <button class="bp-claim-btn" ${prog.canClaim ? '' : 'disabled'}>${prog.canClaim ? '領取經驗' : '進行中'}</button>
          </div>
        `;
        const btn = card.querySelector('.bp-claim-btn');
        if (btn && prog.canClaim) {
          btn.addEventListener('click', () => {
            const res = this.engine.claimEndlessPassMission(m.id);
            if (res.ok) {
              this.engine.sound.playClick();
              this.showToast(`📋 完成「${res.title}」，獲得 +${res.xp} 通行證經驗！`);
              this.renderSkinRecruitCenter();
            }
          });
        }
        this.el.bpMissionsGrid.appendChild(card);
      }
    }

    // 5. Render Horizontal Draggable 30-Tier Reward Strip
    if (this.el.bpTiersGrid) {
      const tierNames = { R: '常規', SR: '稀有', SSR: '珍藏' };
      const kindLabels = { skin: '典藏造型', trait: '士兵特質', medals: '戰功勳章', points: '軍備點數' };
      this.el.bpTiersGrid.innerHTML = '';
      for (const t of window.WWIIStick.ENDLESS_PASS_TIERS || []) {
        const claimed = info.bp.claimedTiers.includes(t.level);
        const reached = info.level >= t.level;
        const canClaim = reached && !claimed;
        const rKey = t.rarity || 'R';
        const isSkin = t.kind === 'skin' && t.skinId;
        const isSelected = isSkin && this.bpPreviewSkinId === t.skinId;
        const skinObj = isSkin ? (window.WWIIStick.UNIT_SKINS || {})[t.skinId] : null;
        const iconMatch = (t.label || '').match(/^(\S+)\s+(.+)$/);
        const tileIcon = skinObj ? skinObj.icon : iconMatch ? iconMatch[1] : '🎁';
        const tileName = skinObj ? skinObj.name : iconMatch ? iconMatch[2] : t.label;

        const col = document.createElement('div');
        col.className = `bp-node-col ${reached ? 'is-reached' : ''} ${info.level === t.level ? 'is-current' : ''}`;
        col.innerHTML = `
          <div class="bp-reward-tile rarity-${rKey} ${isSkin ? 'is-skin-card' : ''} ${isSelected ? 'is-selected' : ''} ${canClaim ? 'is-claimable' : ''}">
            <div class="bp-tile-icon">${tileIcon}</div>
            <div class="bp-tile-name">${tileName}</div>
            <span class="skin-sc-badge rarity-${rKey} bp-tile-rarity">${tierNames[rKey] || rKey}</span>
            ${claimed ? '<div class="bp-claimed-stamp"><span>✓ 已領取</span></div>' : ''}
          </div>
          <div class="bp-lvl-connector">
            <div class="bp-lvl-hex"><span>${t.level}</span></div>
          </div>
          <div class="bp-node-foot">
            <span class="bp-node-kind-tag">${kindLabels[t.kind] || '獎勵'}</span>
            ${
              canClaim
                ? '<button type="button" class="bp-claim-btn">領取獎勵</button>'
                : claimed
                ? '<span style="font-size:10.5px;color:#86efac;font-weight:900;">已入庫</span>'
                : `<span style="font-size:10px;color:#64748b;">需 Lv.${t.level}</span>`
            }
          </div>
        `;

        // Clicking a skin card previews it live in the Left Showcase Stage!
        const tile = col.querySelector('.bp-reward-tile');
        if (tile) {
          tile.addEventListener('click', () => {
            if (this.bpTrackDragged) return;
            if (isSkin) {
              this.bpPreviewSkinId = t.skinId;
              this.engine.sound.playClick();
              this.renderSkinRecruitCenter();
            } else if (canClaim) {
              const res = this.engine.claimEndlessPassTier(t.level);
              if (res.ok) {
                this.engine.sound.playWhistle();
                this.showToast(`🎁 領取 Lv.${t.level} 通行證獎勵：${t.label}！`);
                this.renderCampaignAndUpgrades();
                this.renderSkinRecruitCenter();
              }
            }
          });
        }

        const btn = col.querySelector('.bp-claim-btn');
        if (btn && canClaim) {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const res = this.engine.claimEndlessPassTier(t.level);
            if (res.ok) {
              this.engine.sound.playWhistle();
              this.showToast(`🎁 領取 Lv.${t.level} 通行證獎勵：${t.label}！`);
              if (isSkin) this.bpPreviewSkinId = t.skinId;
              this.renderCampaignAndUpgrades();
              this.renderSkinRecruitCenter();
            }
          });
        }
        this.el.bpTiersGrid.appendChild(col);
      }

      if (this.el.bpTrackScroll) {
        this.el.bpTrackScroll.scrollLeft = prevScrollLeft;
      }
    }

    // 6. Sticky Right Milestone Column (Next upcoming Skin milestone: R -> SR -> SSR!)
    if (this.el.bpMilestoneCol) {
      const tiers = window.WWIIStick.ENDLESS_PASS_TIERS || [];
      const nextMilestone =
        tiers.find((t) => t.kind === 'skin' && t.level > info.level) ||
        tiers[tiers.length - 1];
      if (nextMilestone) {
        const msSkin = (window.WWIIStick.UNIT_SKINS || {})[nextMilestone.skinId];
        const rTag = nextMilestone.rarity === 'SSR' ? '★ SSR 珍藏' : nextMilestone.rarity === 'SR' ? '★ SR 稀有' : '★ R 常規';
        this.el.bpMilestoneCol.innerHTML = `
          <span class="bp-ms-kicker">${rTag}</span>
          <div class="bp-ms-card">
            <span>${msSkin ? msSkin.icon : '⚔️'}</span>
            <strong>${msSkin ? msSkin.name : nextMilestone.label}</strong>
          </div>
          <div class="bp-ms-lvl">${nextMilestone.level}</div>
          <span style="font-size:10px;font-weight:900;color:#334155;">點擊試穿＆跳轉</span>
        `;
        this.el.bpMilestoneCol.onclick = () => {
          if (nextMilestone.skinId) {
            this.bpPreviewSkinId = nextMilestone.skinId;
            this.engine.sound.playClick();
            this.renderSkinRecruitCenter();
            if (this.el.bpTrackScroll) {
              this.el.bpTrackScroll.scrollTo({
                left: Math.max(0, (nextMilestone.level - 2) * 126),
                behavior: 'smooth',
              });
            }
          }
        };
      }
    }
  }

  handleSkinPull(isMulti) {
    const res = this.engine.rollSkinGacha(isMulti);
    if (!res.ok) {
      this.showToast(`⚠️ ${res.error}`);
      return;
    }
    this.engine.sound.playWhistle();
    const box = this.el.skinGachaResults;
    if (box) {
      box.classList.remove('hidden');
      box.innerHTML = '';
      for (const r of res.results) {
        const card = document.createElement('div');
        card.className = `recruit-result-card rarity-${r.rarity}`;
        card.innerHTML = `
          <span class="rr-rarity">${r.rarity}</span>
          <div class="rr-icon" style="font-size:26px;">${r.icon}</div>
          <strong>${r.name}</strong>
          <small>${r.kind === 'skin' ? (r.isNew ? '✨ 全新典藏解鎖！' : `重複返還 +${r.refundMedals} 勳章`) : '軍備補給物資'}</small>
        `;
        box.appendChild(card);
      }
    }
    const gotNewSkin = res.results.find((r) => r.kind === 'skin' && r.isNew);
    if (gotNewSkin) {
      this.showToast(`🎉 恭喜抽中典藏軍服：${gotNewSkin.icon} ${gotNewSkin.name}（已自動穿戴）！`);
    }
    this.renderCampaignAndUpgrades();
    this.renderSkinRecruitCenter();
  }

  openTraitPickerModal(kind = 'phys') {
    const uid = this.selectedBarracksUnitId || 'rifleman';
    if (uid === 'tank' || !this.el.traitPickerModal) return;
    this.traitPickerKind = kind;
    this.el.traitPickerModal.classList.remove('hidden');
    this.renderTraitPickerModal();
  }

  renderTraitPickerModal() {
    const uid = this.selectedBarracksUnitId || 'rifleman';
    const uDef = window.WWIIStick.UNIT_TYPES[uid];
    if (!uDef || !this.el.traitPickerGrid) return;
    const kind = this.traitPickerKind || 'phys';
    const maxSlots = kind === 'phys' ? 2 : 3;
    const unitFlags = this.engine.getUnitFlags(uid);
    const physEq = unitFlags.phys || [];
    const psychEq = unitFlags.psych || [];
    const equipped = kind === 'phys' ? physEq : psychEq;
    const dict = this.engine.getFlagDict(kind);

    if (this.el.traitPickerTitle) {
      this.el.traitPickerTitle.innerHTML = `${window.WWIIStick.icon('clipboard', 16)} ${uDef.name} • 軍醫特質選配夾`;
    }
    if (this.el.traitPickerRec) {
      const rec = this.engine.getRecommendedFlags(uid);
      if (rec) {
        const pDict = this.engine.getFlagDict('phys');
        const psyDict = this.engine.getFlagDict('psych');
        const pNames = rec.phys.slice(0, 2).map((id) => (pDict[id] ? pDict[id].name : id)).join(' + ');
        const psyNames = rec.psych.slice(0, 3).map((id) => (psyDict[id] ? psyDict[id].name : id)).join(' + ');
        this.el.traitPickerRec.innerHTML = `${window.WWIIStick.icon('sparkles', 13)} 推薦（${rec.reason}）：${window.WWIIStick.icon('heart_pulse', 13)} ${pNames} ｜ ${window.WWIIStick.icon('brain', 13)} ${psyNames}`;
      } else {
        this.el.traitPickerRec.textContent = '點擊下方庫存特質裝配，或點擊已裝備槽位卸下。';
      }
    }
    if (this.el.pickerPhysCnt) this.el.pickerPhysCnt.textContent = `${physEq.length}/2`;
    if (this.el.pickerPsychCnt) this.el.pickerPsychCnt.textContent = `${psychEq.length}/3`;
    if (this.el.btnPickerTabPhys) this.el.btnPickerTabPhys.classList.toggle('active', kind === 'phys');
    if (this.el.btnPickerTabPsych) this.el.btnPickerTabPsych.classList.toggle('active', kind === 'psych');

    // Currently equipped pills for quick unequip
    if (this.el.traitPickerEquipped) {
      this.el.traitPickerEquipped.innerHTML = '';
      for (let s = 0; s < maxSlots; s++) {
        const fid = equipped[s];
        const def = fid ? dict[fid] : null;
        const pill = document.createElement('button');
        if (def) {
          pill.className = 'flag-slot-pill';
          pill.style.borderColor = def.color;
          pill.innerHTML = `<span>${def.icon} ${def.name}</span><span>×</span>`;
          pill.addEventListener('click', () => {
            this.engine.removeUnitFlag(uid, kind, s);
            this.renderBarracks();
            this.renderTraitRecruitCenter();
          });
        } else {
          pill.className = 'flag-slot-pill empty';
          pill.disabled = true;
          pill.textContent = `+ 空槽位 ${s + 1}`;
        }
        this.el.traitPickerEquipped.appendChild(pill);
      }
    }

    // Owned trait cards with clear stat pills
    this.el.traitPickerGrid.innerHTML = '';
    let anyOwned = false;
    for (const def of Object.values(dict)) {
      const owned = this.engine.getFlagOwned(kind, def.id);
      if (owned <= 0) continue;
      anyOwned = true;
      const avail = this.engine.getFlagAvailable(kind, def.id);
      const isFull = equipped.length >= maxSlots;
      const card = document.createElement('button');
      card.className = 'picker-trait-card';
      card.style.borderTopColor = def.color;
      card.disabled = avail <= 0 || isFull;
      card.innerHTML = `
        <div class="picker-card-top">
          <strong>${def.icon} ${def.name} <small style="color:${def.color};">[${this.getFlagRarityLabel(def.rarity)}]</small></strong>
          <span class="picker-card-stock" style="color:${avail > 0 ? '#86efac' : '#94a3b8'};">剩 ${avail}/${owned}</span>
        </div>
        ${this.formatFlagPills(def)}
      `;
      card.addEventListener('click', () => {
        const r = this.engine.addUnitFlag(uid, kind, def.id);
        if (!r.ok) {
          this.showToast(`⚠️ ${r.error}`);
        } else {
          this.renderBarracks();
          this.renderTraitRecruitCenter();
          this.showToast(`${def.icon} 已裝配「${def.name}」至 ${uDef.name}！`);
        }
      });
      this.el.traitPickerGrid.appendChild(card);
    }
    if (!anyOwned) {
      this.el.traitPickerGrid.innerHTML =
        `<div style="grid-column:1/-1;font-size:12px;color:var(--text-dim);padding:14px;">尚未擁有此類特質，可至「${window.WWIIStick.icon('ticket', 12)} 盟軍徵兵處 → ${window.WWIIStick.icon('brain', 12)} 軍醫精神鑑定所」進行鑑定取得！</div>`;
    }
  }

  updateHUD() {
    const s = this.engine.state;
    if (!s.running) return;

    this.el.gold.textContent = Math.floor(s.gold);
    this.el.income.textContent = `+${s.incomeRate.toFixed(1)}/s`;
    const allyFlags = s.flags.filter((f) => f.owner === 'ally').length;
    this.el.flags.textContent = `${allyFlags} / ${s.flags.length}`;
    const allyPop = this.engine.getAllyPop();
    const popCap = this.engine.getAllyPopCap();
    if (this.el.pop) this.el.pop.textContent = `${allyPop} / ${popCap}`;
    if (this.el.popPill) this.el.popPill.classList.toggle('pop-full', allyPop >= popCap);
    this.el.levelName.textContent = s.level.name;

    // Update Dynamic Stage Victory Objective Pill in Campaign Battles
    if (this.el.hudObjectivePill && this.el.hudObjectiveText && this.el.hudObjectiveFill) {
      if (s.isStealth && s.stealth) {
        this.el.hudObjectivePill.classList.remove('hidden');
        const done = (s.stealth.sabotageTargets || []).filter((t) => t.destroyed).length;
        const tot = (s.stealth.sabotageTargets || []).length || 2;
        this.el.hudObjectiveText.innerHTML =
          done >= tot
            ? `${window.WWIIStick.icon('flag', 13)} 目標已摧毀！前往右側蘇州河撤離點`
            : `${window.WWIIStick.icon('target', 13)} 潛行目標：推門破壞日軍設施（${done} / ${tot}）`;
        this.el.hudObjectiveFill.style.width = `${(done / tot) * 100}%`;
      } else if (s.isEndless || s.isTutorial) {
        this.el.hudObjectivePill.classList.add('hidden');
      } else {
        this.el.hudObjectivePill.classList.remove('hidden');
        const mode = s.victoryMode || 'destroy_bunker';
        const vCfg = s.victoryCfg || {};
        let txt = `${window.WWIIStick.icon('explosion', 13)} 總攻目標：摧毀敵軍核心碉堡`;
        let pct = Math.max(0, Math.min(100, (1 - s.enemyBunker.hp / Math.max(1, s.enemyBunker.maxHp)) * 100));

        if (mode === 'capture_hold') {
          const tgt = vCfg.holdTarget || 28;
          const cur = Math.min(tgt, s.objectiveHoldSec || 0);
          const need = Math.max(2, Math.ceil(s.flags.length * 0.67));
          const holding = allyFlags >= need;
          txt = `${window.WWIIStick.icon('flag', 13)} 奪點固守：${cur.toFixed(1)}s / ${tgt}s ${holding ? '（計時中！）' : `（需佔 ${need} 據點）`}`;
          pct = (cur / tgt) * 100;
        } else if (mode === 'survive_timer') {
          const tgt = vCfg.targetSec || 75;
          const left = Math.max(0, s.objectiveSurviveLeft || 0);
          const mm = String(Math.floor(left / 60)).padStart(2, '0');
          const ss = String(Math.ceil(left % 60)).padStart(2, '0');
          txt = `${window.WWIIStick.icon('shield', 13)} 死守防線倒數：${mm}:${ss}`;
          pct = ((tgt - left) / tgt) * 100;
        } else if (mode === 'assassinate') {
          const tgt = vCfg.hvtTarget || 2;
          const cur = s.objectiveHvtKilled || 0;
          txt = `${window.WWIIStick.icon('target', 13)} 斬首敵軍王牌目標：${cur} / ${tgt}`;
          pct = (cur / tgt) * 100;
        } else if (mode === 'breakthrough') {
          const tgt = vCfg.breakthroughTarget || 3;
          const cur = s.objectiveBreakthrough || 0;
          txt = `${window.WWIIStick.icon('swords', 13)} 地面部隊突圍：${cur} / ${tgt} 人衝過接應線`;
          pct = (cur / tgt) * 100;
        }
        this.el.hudObjectiveText.innerHTML = txt;
        this.el.hudObjectiveFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      }
    }

    if (s.controlledUnitId && this.el.controlledAmmo) {
      const cu = s.units.find((u) => u.id === s.controlledUnitId);
      if (cu) {
        if (cu.reloadTimer > 0) this.el.controlledAmmo.textContent = `裝彈中 ${cu.reloadTimer.toFixed(1)}s`;
        else if (cu.magSize > 0) this.el.controlledAmmo.textContent = `彈匣 ${cu.ammo} / ${cu.magSize}`;
        else this.el.controlledAmmo.textContent = '無限彈藥';
      }
    }
    if (this.el.terrainLabel) {
      this.el.terrainLabel.innerHTML = s.blizzardActive
        ? `${window.WWIIStick.icon('snowflake', 13)} 暴風雪來襲！`
        : s.sandstormActive
        ? `${window.WWIIStick.icon('wind', 13)} 沙塵暴來襲！`
        : s.level.terrainLabel || '標準戰場';
      this.el.terrainPill.title = s.level.terrainDesc || '';
    }

    // Active Boss HP Banner
    if (this.el.bossBanner) {
      const boss = s.activeBossId ? s.units.find((u) => u.id === s.activeBossId) : s.units.find((u) => u.isBoss);
      if (boss && boss.hp > 0) {
        this.el.bossBanner.classList.remove('hidden');
        this.el.bossNameText.innerHTML = `${window.WWIIStick.icon('skull', 14)} ${boss.name}`;
        this.el.bossHpText.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
        this.el.bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      } else {
        this.el.bossBanner.classList.add('hidden');
      }
    }

    const allyRatio = s.allyBunker.hp / Math.max(1, s.allyBunker.maxHp);
    const enemyRatio = s.enemyBunker.hp / Math.max(1, s.enemyBunker.maxHp);
    this.el.allyHpText.textContent = `${Math.ceil(s.allyBunker.hp)}`;
    this.el.allyHpFill.style.width = `${allyRatio * 100}%`;
    if (this.el.allyHpFill.parentElement) this.el.allyHpFill.parentElement.classList.toggle('hp-critical', allyRatio < 0.35);
    if (s.isEndless) {
      const waveSec = Math.max(0, Math.ceil(s.waveTimer || 0));
      const nextAirdropIn = 3 - (s.endlessWave % 3);
      const labelEl = this.el.enemyHpText && this.el.enemyHpText.parentElement;
      if (labelEl && labelEl.firstChild) {
        labelEl.firstChild.textContent = `第 ${s.endlessWave} 波 • 下波 `;
      }
      this.el.enemyHpText.textContent = `${waveSec}s (空投:${nextAirdropIn}波)`;
      const wavePct = Math.max(0, Math.min(100, ((32 - (s.waveTimer || 0)) / 32) * 100));
      this.el.enemyHpFill.style.width = `${wavePct}%`;
      if (this.el.enemyHpFill.parentElement) this.el.enemyHpFill.parentElement.classList.remove('hp-critical');
    } else if (s.enemyBunker && s.enemyBunker.disabled) {
      const vCfg = s.victoryCfg || {};
      const labelEl = this.el.enemyHpText && this.el.enemyHpText.parentElement;
      if (labelEl && labelEl.firstChild) {
        labelEl.firstChild.textContent = '任務目標 ';
      }
      this.el.enemyHpText.textContent = vCfg.badge || '進行中';
      this.el.enemyHpFill.style.width = this.el.hudObjectiveFill ? this.el.hudObjectiveFill.style.width : '0%';
      if (this.el.enemyHpFill.parentElement) this.el.enemyHpFill.parentElement.classList.remove('hp-critical');
    } else {
      const labelEl = this.el.enemyHpText && this.el.enemyHpText.parentElement;
      if (labelEl && labelEl.firstChild) {
        labelEl.firstChild.textContent = '敵軍碉堡 ';
      }
      this.el.enemyHpText.textContent = `${Math.ceil(s.enemyBunker.hp)}`;
      this.el.enemyHpFill.style.width = `${enemyRatio * 100}%`;
      if (this.el.enemyHpFill.parentElement) this.el.enemyHpFill.parentElement.classList.toggle('hp-critical', enemyRatio < 0.35);
    }

    for (const [id, ref] of Object.entries(this.unitBtnRefs)) {
      const cd = s.unitCooldowns[id] || 0;
      const popBlocked = allyPop + ref.popCost > popCap;
      ref.btn.disabled = s.gold < ref.cost || cd > 0 || popBlocked;
      ref.overlay.style.height = `${(cd / ref.cooldown) * 100}%`;
      if (ref.cdSec) ref.cdSec.textContent = cd > 0.05 ? `${cd.toFixed(1)}s` : '';
    }

    const supCdScale = Math.max(0.5, 1 - (this.engine.saveData.upgrades.support || 0) * 0.08);
    for (const [id, ref] of Object.entries(this.supportBtnRefs)) {
      const cd = s.skillCooldowns[id] || 0;
      ref.btn.disabled = s.gold < ref.cost || cd > 0;
      ref.btn.classList.toggle('targeting', s.pendingSkill === id);
      ref.overlay.style.height = `${(cd / (ref.cooldown * supCdScale)) * 100}%`;
    }

    this.updateUnitHoverCard();
  }

  updateUnitHoverCard() {
    const card = this.el.unitHoverCard;
    if (!card) return;
    const s = this.engine.state;
    const menuOpen = this.el.menuModal && !this.el.menuModal.classList.contains('hidden');
    if (!s.running || menuOpen || s.result) {
      card.classList.add('hidden');
      s.hoveredUnitId = null;
      return;
    }

    const u = this.engine.getHoveredUnit();
    if (!u) {
      card.classList.add('hidden');
      return;
    }

    const isAlly = u.faction === 'ally';
    const def = window.WWIIStick.UNIT_TYPES[u.type];
    const unitName = u.isBoss ? `${window.WWIIStick.icon('skull', 13)} ${u.name}` : def ? def.name : u.type;
    const rankObj = window.WWIIStick.VETERAN_RANKS[(u.vetRank || 1) - 1];
    const rankStr = isAlly && rankObj ? `Lv.${u.vetRank} ${rankObj.name}` : u.isBoss ? 'BOSS' : '敵軍';
    const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));

    // Physiological & Psychological Flags HTML (Concise Name-Only Display in Battle)
    let flagsHtml = '';
    if (u.physDef || u.psychDef) {
      const lines = [];
      if (u.physDef) {
        lines.push(
          `<div class="uhc-flag-line"><strong style="color:${u.physDef.color};">${window.WWIIStick.icon('heart_pulse', 12)} 身理：${u.physDef.name} [${this.getFlagRarityLabel(u.physDef.rarity)}]</strong>${u.physIsNative ? ' <small style="color:#9ca3af;">(原生)</small>' : ''}</div>`
        );
      }
      if (u.psychDef) {
        lines.push(
          `<div class="uhc-flag-line"><strong style="color:${u.psychDef.color};">${window.WWIIStick.icon('brain', 12)} 心理：${u.psychDef.name} [${this.getFlagRarityLabel(u.psychDef.rarity)}]</strong>${u.psychIsNative ? ' <small style="color:#9ca3af;">(原生)</small>' : ''}</div>`
        );
      }
      flagsHtml = `<div class="uhc-flags">${lines.join('')}</div>`;
    } else if (isAlly && u.type !== 'tank') {
      flagsHtml = `<div class="uhc-flags"><div class="uhc-flag-line" style="color:var(--text-dim);">尚未裝配身心特質</div></div>`;
    }

    // Status & Spec tags
    const tags = [];
    if (u.inTrench) tags.push(`${window.WWIIStick.icon('shield', 11)} 塹壕掩體`);
    else if (u.inLowWall) tags.push(`${window.WWIIStick.icon('armor', 11)} 矮牆掩體`);
    if (u.inSmoke) tags.push(`${window.WWIIStick.icon('wind', 11)} 煙霧隱蔽`);
    if (u.moraleBuff) tags.push(`${window.WWIIStick.icon('bugle', 11)} 士氣鼓舞`);
    if (u.suppressedTimer > 0) tags.push(`${window.WWIIStick.icon('alert', 11)} 遭壓制`);
    if (u.burnTimer > 0) tags.push(`${window.WWIIStick.icon('flame', 11)} 燃燒中`);
    if (u.vetSpec) {
      const sp = (window.WWIIStick.UNIT_SPECS[u.type] || []).find((x) => x.id === u.vetSpec);
      if (sp) tags.push(`★ ${sp.name}`);
    }
    if (u.vetSpec2) {
      const sp2 = ((window.WWIIStick.UNIT_SPECS_T2 && window.WWIIStick.UNIT_SPECS_T2[u.type]) || []).find((x) => x.id === u.vetSpec2);
      if (sp2) tags.push(`✦ ${sp2.name}`);
    }

    const ammoText =
      u.reloadTimer > 0
        ? `裝彈 ${u.reloadTimer.toFixed(1)}s`
        : u.magSize > 0
        ? `${u.ammo}/${u.magSize}`
        : '無限';

    const stressVal = Math.round(u.stress || 0);
    const stressPerf = this.engine.getStressCurveMultipliers ? this.engine.getStressCurveMultipliers(u) : null;
    const stressCol =
      stressPerf && stressPerf.zone === 'breakdown'
        ? '#ef4444'
        : stressPerf && stressPerf.zone === 'overload'
        ? '#f97316'
        : stressPerf && stressPerf.zone === 'optimal'
        ? '#facc15'
        : '#94a3b8';
    const stressHtml =
      isAlly && u.type !== 'tank' && stressPerf
        ? `<div class="uhc-hp-wrap">
            <div class="uhc-hp-meta">
              <span>${window.WWIIStick.icon('brain', 12)} 壓力 ${stressVal} / 100</span>
              <span style="color:${stressCol};font-weight:800;">${stressPerf.label}</span>
            </div>
            <div class="uhc-hp-track"><div class="uhc-hp-fill" style="width:${stressVal}%;background:${stressCol};"></div></div>
          </div>`
        : '';

    card.className = `unit-hover-card ${isAlly ? '' : 'enemy-card'}`;
    card.innerHTML = `
      <div class="uhc-hdr">
        <span class="uhc-name">${unitName}</span>
        <span class="uhc-faction ${isAlly ? '' : 'enemy'}">${rankStr}</span>
      </div>
      <div class="uhc-hp-wrap">
        <div class="uhc-hp-meta">
          <span>${window.WWIIStick.icon('heart_pulse', 12)} 生命 ${Math.ceil(u.hp)} / ${u.maxHp}</span>
          <span>彈藥：${ammoText}</span>
        </div>
        <div class="uhc-hp-track"><div class="uhc-hp-fill ${isAlly ? '' : 'enemy'}" style="width:${hpPct}%"></div></div>
      </div>
      ${stressHtml}
      ${flagsHtml}
      <div class="uhc-stats-grid">
        <div class="uhc-stat-cell"><small>${u.isSupport ? '治療' : '火力'}</small><strong>${Math.round(u.isSupport ? u.healAmount : u.damage)}</strong></div>
        <div class="uhc-stat-cell"><small>射程</small><strong>${Math.round(u.range)}</strong></div>
        <div class="uhc-stat-cell"><small>移速</small><strong>${Math.round(u.speed)}</strong></div>
        <div class="uhc-stat-cell"><small>護甲</small><strong>${Math.round((u.armor || 0) * 100)}%</strong></div>
        <div class="uhc-stat-cell"><small>佔旗</small><strong>${(u.captureMult || 1).toFixed(1)}x</strong></div>
        <div class="uhc-stat-cell"><small>攻速</small><strong>${(1 / Math.max(0.1, u.attackCooldown)).toFixed(1)}/s</strong></div>
      </div>
      ${tags.length > 0 ? `<div class="uhc-tags">${tags.map((t) => `<span class="uhc-tag">${t}</span>`).join('')}</div>` : ''}
      ${isAlly ? `<div class="uhc-footer-hint">${window.WWIIStick.icon('crosshair', 11)} 點擊此士兵可進入單兵手控模式</div>` : ''}
    `;

    // Position smartly near mouse without clipping viewport edges
    const wrapW = this.engine.canvas.width || window.innerWidth;
    const wrapH = this.engine.canvas.height || window.innerHeight;
    const mx = s.mouseScreenX || 0;
    const my = s.mouseScreenY || 0;
    const cardW = 276;
    const cardH = card.offsetHeight || 220;
    let left = mx + 20;
    let top = my - 24;
    if (left + cardW > wrapW - 12) left = mx - cardW - 16;
    if (top + cardH > wrapH - 12) top = wrapH - cardH - 12;
    if (top < 54) top = 54;
    if (left < 10) left = 10;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  onEngineEvent(event, payload) {
    if (event === 'level_start') {
      const isEnd = !!(payload && payload.isEndless);
      const isSurvive = !isEnd && payload && payload.victoryMode === 'survive_timer';
      this.updateStanceButtonLabels(isEnd);
      this.setStanceUI(isEnd ? 'attack' : isSurvive ? 'defend' : 'attack');
      this.el.controlBanner.classList.add('hidden');
      if (this.el.rogueModal) this.el.rogueModal.classList.add('hidden');
      this.renderRogueHudBar(payload.rogueRelics || []);
      if (this.el.touchControls) this.el.touchControls.classList.add('hidden');
      if (this.el.tutorialHud) this.el.tutorialHud.classList.toggle('hidden', !payload.isTutorial);
      if (payload.isTutorial && Array.isArray(payload.tutorialLoadout)) {
        this.buildUnitButtons(payload.tutorialLoadout);
      } else {
        this.buildUnitButtons();
      }
      if (this.el.tacticalPauseBanner) this.el.tacticalPauseBanner.classList.add('hidden');
      this.showToast(`⚔️ ${payload.level.name} 開始！`);
    } else if (event === 'tutorial_banner') {
      this.renderTutorialBanner(payload);
    } else if (event === 'tutorial_step') {
      this.renderTutorialStep(payload);
    } else if (event === 'tactical_pause') {
      if (this.el.tacticalPauseBanner) this.el.tacticalPauseBanner.classList.toggle('hidden', !payload);
    } else if (event === 'control_change') {
      if (payload) {
        this.el.controlledName.textContent = payload.name;
        this.el.controlBanner.classList.remove('hidden');
        const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 960;
        if (this.el.touchControls && isTouch) this.el.touchControls.classList.remove('hidden');
      } else {
        this.el.controlBanner.classList.add('hidden');
        if (this.el.touchControls) this.el.touchControls.classList.add('hidden');
      }
    } else if (event === 'save_loaded') {
      this.buildUnitButtons();
      this.buildSupportButtons();
      this.renderCampaignAndUpgrades();
    } else if (event === 'toast') {
      this.showToast(payload);
    } else if (event === 'rogue_offer') {
      this.showRogueModal(payload);
    } else if (event === 'rogue_updated') {
      this.renderRogueHudBar(payload || []);
    } else if (event === 'telegram') {
      this.showTelegram(payload.sender, payload.text, payload.urgent);
    } else if (event === 'battle_end') {
      const { win, earnedPoints, earnedMedals, battleXp, stars, state, heroCandidate } = payload;
      const promoBox = document.getElementById('result-hero-promo');
      if (promoBox) {
        if (heroCandidate) {
          promoBox.classList.remove('hidden');
          const ic = (name, sz = 14) => (window.WWIIStick.icon ? window.WWIIStick.icon(name, sz) : '');
          promoBox.innerHTML = `
            <div style="font-size:13px;font-weight:800;color:#fde047;">${ic('medal', 14)} 戰場英雄授勳提拔（規則 I）</div>
            <div style="font-size:12px;color:#e2e8f0;">
              一名 <strong>${heroCandidate.unitName}</strong> 在本戰存活${heroCandidate.kills > 0 ? `並親手擊倒 <strong>${heroCandidate.kills}</strong> 名敵軍` : ''}！是否將他正式編入「具名老兵小隊」？
            </div>
            <div class="result-hero-promo-row">
              <input type="text" id="input-hero-name" maxlength="18" value="${heroCandidate.suggestedName}" placeholder="輸入老兵姓名" />
              <button type="button" id="btn-induct-hero" class="primary-btn" style="padding:7px 14px;font-size:12.5px;">${ic('id_card', 14)} 授勳編入名冊</button>
            </div>
          `;
          const btnInduct = promoBox.querySelector('#btn-induct-hero');
          const inpName = promoBox.querySelector('#input-hero-name');
          if (btnInduct) {
            btnInduct.addEventListener('click', () => {
              const res = this.engine.inductNamedVeteran(
                heroCandidate.unitType,
                heroCandidate.kills,
                heroCandidate.stageName,
                inpName ? inpName.value : heroCandidate.suggestedName
              );
              if (res.ok) {
                promoBox.innerHTML = `<div style="font-size:13px;font-weight:800;color:#86efac;">✓ 已授勳編入：${res.vet.rankTitle} ${res.vet.name}「${res.vet.callsign}」（${heroCandidate.unitName}）！下次招募該兵種將優先出陣！</div>`;
                this.renderCampaignAndUpgrades();
              } else {
                this.showToast(`⚠️ ${res.error || '無法編入'}`);
              }
            });
          }
        } else {
          promoBox.classList.add('hidden');
          promoBox.innerHTML = '';
        }
      }
      if (this.el.resultStamp) {
        this.el.resultStamp.classList.remove('hidden', 'is-win', 'is-loss');
        void this.el.resultStamp.offsetWidth; // retrigger stampSlam animation
        if (state.isEndless) {
          this.el.resultStamp.textContent = `WAVE ${state.endlessWave}`;
          this.el.resultStamp.classList.add('is-win');
        } else {
          this.el.resultStamp.textContent = win ? 'MISSION ACCOMPLISHED' : 'LINE BREACHED';
          this.el.resultStamp.classList.add(win ? 'is-win' : 'is-loss');
        }
      }
      if (state.isEndless) {
        this.el.resultTitle.innerHTML = `${window.WWIIStick.icon('infinity', 22)} 堅守至第 ${state.endlessWave} 波`;
        this.el.resultDesc.innerHTML = `最高紀錄：第 ${this.engine.saveData.bestEndlessWave} 波！獲得 +${earnedPoints} 軍備點數、+${earnedMedals || 0} ${window.WWIIStick.icon('medal', 13)} 勳章。`;
      } else {
        const starStr = win ? ' ' + '★'.repeat(stars || 1) + '☆'.repeat(3 - (stars || 1)) : '';
        this.el.resultTitle.innerHTML = win
          ? `${window.WWIIStick.icon('trophy', 22)} 戰役勝利！${starStr}`
          : `${window.WWIIStick.icon('explosion', 22)} 陣地失守`;
        this.el.resultDesc.innerHTML = win
          ? `成功摧毀敵軍司令部碉堡！獲得 +${earnedPoints} 軍備點數、+${earnedMedals || 0} ${window.WWIIStick.icon('medal', 13)} 勳章。`
          : `我軍指揮碉堡已被摧毀${earnedMedals > 0 ? `（仍憑戰績獲得 +${earnedMedals} ${window.WWIIStick.icon('medal', 13)} 勳章）` : ''}，請重整部隊或晉升老兵後再戰。`;
      }

      const killEntries = Object.entries((state.stats && state.stats.killsByType) || {})
        .filter(([, c]) => c > 0)
        .sort((a, b) => b[1] - a[1]);
      const mvpEntry = killEntries[0];
      const mvpHtml = mvpEntry
        ? `<div class="mvp-badge-box">${window.WWIIStick.icon('medal', 14)} 本場 MVP：<strong>${
            window.WWIIStick.UNIT_TYPES[mvpEntry[0]] ? window.WWIIStick.UNIT_TYPES[mvpEntry[0]].name : mvpEntry[0]
          }</strong>（殲滅 ${mvpEntry[1]} 名敵軍）${
            killEntries.length > 1
              ? `<div class="mvp-runners">${killEntries
                  .slice(1, 4)
                  .map(([id, cnt]) => `${window.WWIIStick.UNIT_TYPES[id] ? window.WWIIStick.UNIT_TYPES[id].name : id} ${cnt}殺`)
                  .join(' • ')}</div>`
              : ''
          }</div>`
        : '';

      const xpEntries = Object.entries(battleXp || {})
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1]);
      const xpHtml =
        xpEntries.length > 0
          ? `<div class="result-xp-list"><strong>${window.WWIIStick.icon('star', 13)} 兵種實戰經驗結算：</strong><br/>${xpEntries
              .map(([uid, val]) => {
                const uDef = window.WWIIStick.UNIT_TYPES[uid];
                const ready = this.engine.canPromoteUnit(uid);
                return `${uDef ? uDef.name : uid}：+${val} XP${ready ? ' <span class="result-xp-ready">【可前往老兵營晉升！】</span>' : ''}`;
              })
              .join('<br/>')}</div>`
          : '';

      if (this.el.tacticalPauseBanner) this.el.tacticalPauseBanner.classList.add('hidden');
      this.el.resultStats.innerHTML = `
        戰鬥時間：${Math.floor(state.time)} 秒<br/>
        殲滅敵軍：${state.stats.kills} 名<br/>
        徵召部隊：${state.stats.spawned} 名 • 陣亡：${state.stats.losses} 名
        ${mvpHtml}
        ${xpHtml}
      `;
      const hasNextTut = state.isTutorial && win && (state.tutorialChapter || 1) < 3;
      const hasNext =
        hasNextTut ||
        (!state.isEndless &&
          !state.isTutorial &&
          win &&
          this.engine.getGlobalStageIndex(state.level.id, state.subStage || 1) <
            window.WWIIStick.CAMPAIGN_LEVELS.length * (window.WWIIStick.STAGES_PER_CAMPAIGN || 5));
      this.el.btnResultNext.textContent = hasNextTut ? `前往第 ${(state.tutorialChapter || 1) + 1} 課 ▸` : '下一關卡';
      this.el.btnResultNext.classList.toggle('hidden', !hasNext);
      if (this.el.radioTelegram) this.el.radioTelegram.classList.add('hidden');
      if (this.el.rogueModal) this.el.rogueModal.classList.add('hidden');
      if (this.el.hudRogueBar) this.el.hudRogueBar.classList.add('hidden');
      if (this.el.tutorialHud) this.el.tutorialHud.classList.add('hidden');
      if (this.el.touchControls) this.el.touchControls.classList.add('hidden');
      this.el.resultModal.classList.remove('hidden');
    }
  }

  openTutorialAcademy() {
    if (!this.el.tutorialSelectModal) return;
    const done = Array.isArray(this.engine.saveData.tutorialChaptersDone) ? this.engine.saveData.tutorialChaptersDone : [];
    const rewards = { 1: '+1 勳章', 2: '+1 勳章', 3: '+2 勳章' };
    [1, 2, 3].forEach((ch) => {
      const el = document.getElementById(`tut-ch${ch}-status`);
      if (el) {
        const isDone = done.includes(ch);
        el.innerHTML = isDone ? '✓ 已結業' : `${window.WWIIStick.icon('gift', 12)} ${rewards[ch]}`;
        el.classList.toggle('is-done', isDone);
      }
    });
    this.el.tutorialSelectModal.classList.remove('hidden');
  }

  renderTutorialBanner(info) {
    if (!this.el.tutorialHud || !info) return;
    this.el.tutorialHud.classList.remove('hidden');
    this.el.tutorialHud.classList.toggle('is-demo', !!info.isDemo);
    if (this.el.tutorialStepBadge) this.el.tutorialStepBadge.textContent = info.badge || '';
    if (this.el.tutorialStepText) this.el.tutorialStepText.textContent = info.text || '';
    if (this.el.btnSkipTutDemo) this.el.btnSkipTutDemo.classList.toggle('hidden', !info.isDemo);
  }

  renderTutorialStep(step) {
    if (!this.el.tutorialHud) return;
    const steps = [
      '步驟 1：點擊下方「步兵 (1)」或「工兵 (2)」徵召 2 名部隊出擊！',
      '步驟 2：維持「進攻 (X)」推進前線，奪下第 1 座戰略旗幟加速軍費！',
      '步驟 3：直接點擊場上任一我方士兵，進入「單兵手控模式」親自瞄準開火！',
      '步驟 4：按下「Q」或點擊下方火力支援，再點擊敵軍位置呼叫砲擊／傘兵！',
      '最終目標：率領部隊摧毀敵軍訓練碉堡，領取 +3 勳章前往徵兵處體驗空投抽卡！',
    ];
    const idx = Math.max(0, Math.min(steps.length - 1, step || 0));
    this.el.tutorialHud.classList.remove('hidden');
    if (this.el.tutorialStepBadge) this.el.tutorialStepBadge.textContent = `步驟 ${idx + 1} / ${steps.length}`;
    if (this.el.tutorialStepText) this.el.tutorialStepText.textContent = steps[idx];
  }

  showTelegram(sender, text, urgent = false) {
    if (!this.el.radioTelegram || !this.el.radioText) return;
    this.el.radioSender.innerHTML = `${window.WWIIStick.icon('radio', 13)} ${sender || '盟軍前線指揮部'}`;
    this.el.radioTelegram.classList.toggle('urgent', !!urgent);
    this.el.radioTelegram.classList.remove('hidden');

    clearInterval(this.telegramTypeTimer);
    clearTimeout(this.telegramTimer);

    let idx = 0;
    this.el.radioText.textContent = '';
    this.telegramTypeTimer = setInterval(() => {
      idx += 2;
      this.el.radioText.textContent = text.slice(0, idx);
      if (idx >= text.length) {
        clearInterval(this.telegramTypeTimer);
      }
    }, 28);

    this.telegramTimer = setTimeout(() => {
      this.el.radioTelegram.classList.add('hidden');
    }, 5200);
  }

  isBrandNewPlayer() {
    const s = this.engine && this.engine.saveData;
    if (!s || s.hqTourDone || s.tutorialDone) return false;
    // Detect immediately even when NOT logged in!
    const maxStage = s.unlockedStage || 1;
    const bestWave = s.bestEndlessWave || 0;
    const medals = s.medals || 0;
    const upPts = s.upgradePoints || 0;
    const stageStarsCnt = Object.keys(s.stageStars || {}).length;
    // Note: brand-new save defaults to 2 starter medals (or 0 if cleared); check no battles won yet!
    return maxStage <= 1 && bestWave === 0 && medals <= 2 && upPts === 0 && stageStarsCnt === 0;
  }

  bindHqTourEvents() {
    this.hqTourMode = null; // 'welcome' | 'tour'
    this.hqTourIndex = 0;
    this.hqTourSteps = [
      // === 循環 1：主畫面 ➔ 歐陸戰略地圖 ===
      {
        view: 'title',
        selector: '#btn-go-map',
        title: '主畫面入口：歐陸戰略地圖',
        desc: '這是 15 大二戰歷史戰役的出擊入口，我們先點進去參觀前線報紙關卡！',
        nextLabel: '點入戰略地圖 →',
      },
      {
        view: 'map',
        selector: '#news-article-1',
        title: '1944 前線報紙關卡版面',
        desc: '每份報紙對應 1 場戰役的 5 種勝利任務（奪點、堅守、斬首、突圍、決戰碉堡），點擊文章即可選關，左右可翻閱 15 期戰報！',
      },
      {
        view: 'map',
        selector: '#btn-deploy-selected',
        title: '最高司令部動員令',
        desc: '選好關卡、難度與編隊後，點擊這顆印章就能投入前線作戰！看完我們先退回主畫面。',
        nextLabel: '返回主畫面 →',
      },

      // === 循環 2：主畫面 ➔ 盟軍徵兵處 ===
      {
        view: 'title',
        selector: '#btn-go-recruit',
        title: '主畫面入口：盟軍徵兵處',
        desc: '回到主畫面！接著我們點進「盟軍徵兵處」，裡面集合了兵種招募、軍醫心理診所與 270 級外觀通行證！',
        nextLabel: '點入徵兵處 →',
      },
      {
        view: 'recruit',
        subTab: 'units',
        selector: '#btn-recruit-1',
        title: '盟軍徵兵處：兵種招募',
        desc: '消耗戰功勳章可招募全部 19 個二戰特色兵種（狙擊、噴火、反坦、戰車、突擊隊等），附保底機制！',
      },
      {
        view: 'recruit',
        subTab: 'traits',
        selector: '#rorschach-canvas',
        title: '軍醫羅夏克墨跡診所',
        desc: '透過真實羅夏克墨跡聯想與新兵體檢，為部隊發掘 16 種身理特質與 12 種心理特質！',
      },
      {
        view: 'recruit',
        subTab: 'skins',
        selector: '#bp-track-scroll',
        title: '270 級無盡通行證與試穿台',
        desc: '打無盡模式解任務拿經驗，按住可左右拖曳軌道；點擊右側任意造型卡片就能在左側即時試穿並聽實戰音效！',
        nextLabel: '返回主畫面 →',
      },

      // === 循環 3：主畫面 ➔ 老兵晉升營 ===
      {
        view: 'title',
        selector: '#btn-go-barracks',
        title: '主畫面入口：老兵晉升營',
        desc: '回到主畫面！接下來點進「老兵晉升營」看看如何強化老兵階級與裝配心理特質。',
        nextLabel: '點入老兵營 →',
      },
      {
        view: 'barracks',
        selector: '#barracks-preview-canvas',
        title: '老兵晉升營：實兵檢閱台',
        desc: '點選左側兵種可在此預覽動作與換裝典藏軍服，消耗勳章把兵種升至 Lv.5 王牌並解鎖分支專精！',
      },
      {
        view: 'barracks',
        selector: '#barracks-trait-section',
        title: '身理 × 心理特質裝配區',
        desc: '替每個兵種裝配 1 身理＋1 心理特質（支援一鍵推薦），會直接左右倒 U 壓力曲線與 9 種真實崩潰反應！',
        nextLabel: '返回主畫面 →',
      },

      // === 循環 4：主畫面 ➔ 軍備升級庫 ===
      {
        view: 'title',
        selector: '#btn-go-armory',
        title: '主畫面入口：軍備升級庫',
        desc: '回到主畫面！接著點進「軍備升級庫」，這裡是全軍永久科技強化的地方。',
        nextLabel: '點入軍備庫 →',
      },
      {
        view: 'armory',
        selector: '#upgrade-list',
        title: '軍備升級庫：永久科技',
        desc: '使用過關獲得的軍備點數，永久提升我軍碉堡血量、軍費產速與步兵／重裝基礎戰力！',
        nextLabel: '返回主畫面 →',
      },

      // === 循環 5：主畫面 ➔ 無盡模式 & 心理百科 ===
      {
        view: 'title',
        selector: '#btn-start-endless',
        title: '主畫面入口：無盡生存防線',
        desc: '回到主畫面！每 3 波三選一肉鴿空投強化、Z/X/C 切換三道塹壕縱深調防，也是賺取 270 級通行證經驗與軍銜排行的主戰場！',
        nextLabel: '查看下一個功能 →',
      },
      {
        view: 'title',
        selector: '#btn-go-guide',
        title: '主畫面入口：心理百科',
        desc: '最後我們點進「心理百科」，看看隨時可查閱的兵種圖鑑與戰爭心理學手冊！',
        nextLabel: '點入心理百科 →',
      },
      {
        view: 'guide',
        selector: '#btn-guide-tab-enc',
        title: '心理與戰術百科全書',
        desc: '隨時回來查閱全部心理特質解析、兵種剋制與操作手冊。恭喜完成完整司令部導覽，準備出擊吧！',
        nextLabel: '返回主畫面出擊！',
      },
    ];

    if (this.el.btnHqTourSkip) {
      this.el.btnHqTourSkip.addEventListener('click', () => {
        this.engine.sound.playClick();
        this.endHqTour(true);
      });
    }
    if (this.el.btnHqTourAlt) {
      this.el.btnHqTourAlt.addEventListener('click', () => {
        this.engine.sound.playClick();
        this.startHqFeatureTour();
      });
    }
    if (this.el.btnHqTourNext) {
      this.el.btnHqTourNext.addEventListener('click', () => {
        this.engine.sound.playClick();
        if (this.hqTourMode === 'welcome') {
          this.endHqTour(false);
          this.closeMenu();
          this.engine.startTutorial(1);
          return;
        }
        if (this.hqTourMode === 'tour') {
          this.hqTourIndex++;
          if (this.hqTourIndex >= this.hqTourSteps.length) {
            this.endHqTour(true);
            this.showHQView('title');
            this.showToast('🎖️ 司令部深度導覽完成！祝指揮官旗開得勝！');
          } else {
            this.renderHqTourStep();
          }
        }
      });
    }
    window.addEventListener('resize', () => {
      if (this.hqTourMode && this.el.hqTourOverlay && !this.el.hqTourOverlay.classList.contains('hidden')) {
        this.renderHqTourStep();
      }
    });
  }

  checkNewPlayerOnboarding() {
    if (!this.el.menuModal || this.el.menuModal.classList.contains('hidden')) return;
    if (this.hqTourMode) return;
    if (this.isBrandNewPlayer()) {
      this.showHQView('title');
      this.hqTourMode = 'welcome';
      this.renderHqTourStep();
    } else if (this.engine.saveData && this.engine.saveData.tutorialDone && !this.engine.saveData.hqTourDone) {
      this.showHQView('title');
      this.startHqFeatureTour();
    }
  }

  startHqFeatureTour() {
    this.hqTourMode = 'tour';
    this.hqTourIndex = 0;
    this.renderHqTourStep();
  }

  resetAllHqViewTransforms() {
    document.querySelectorAll('.hq-view').forEach((v) => {
      v.style.transition = 'none';
      v.style.transform = '';
      v.style.transformOrigin = '';
    });
  }

  renderHqTourStep() {
    const overlay = this.el.hqTourOverlay;
    const box = this.el.hqTourBox;
    const card = this.el.hqTourCard;
    if (!overlay || !box || !card) return;

    this.resetAllHqViewTransforms();

    let targetView = 'title';
    let targetSubTab = null;
    let targetSel, stepTxt, titleTxt, descTxt, nextTxt, showAlt;

    if (this.hqTourMode === 'welcome') {
      targetView = 'title';
      targetSel = '#btn-start-tutorial';
      stepTxt = '新兵報到 • 新手引導';
      titleTxt = '歡迎來到前線司令部！';
      descTxt =
        '偵測到您是首次報到的新任指揮官！建議先完成「新兵實戰演練」（贈 +3 勳章），結訓後我會親自帶您進入各個司令部介面逐一導覽！';
      nextTxt = '立即開始新手教學';
      showAlt = true;
    } else {
      const st = this.hqTourSteps[this.hqTourIndex];
      if (!st) {
        this.endHqTour(true);
        return;
      }
      targetView = st.view || 'title';
      targetSubTab = st.subTab || null;
      targetSel = st.selector;
      stepTxt = `司令部深度導覽 • ${this.hqTourIndex + 1} / ${this.hqTourSteps.length}`;
      titleTxt = st.title;
      descTxt = st.desc;
      nextTxt = st.nextLabel || (this.hqTourIndex === this.hqTourSteps.length - 1 ? '完成導覽，開始出擊！' : '下一步 →');
      showAlt = false;
    }

    // Switch into the target HQ view (and sub-tab if inside Recruit Center!)
    const activeViewEl = document.getElementById(`view-${targetView}`);
    if (!activeViewEl || !activeViewEl.classList.contains('active')) {
      this.showHQView(targetView);
    }
    if (targetView === 'recruit' && targetSubTab) {
      const tabBtn =
        targetSubTab === 'units'
          ? this.el.btnTabUnits
          : targetSubTab === 'traits'
          ? this.el.btnTabTraits
          : this.el.btnTabSkins;
      if (tabBtn && !tabBtn.classList.contains('active')) {
        tabBtn.click();
      }
    }

    const viewEl = document.getElementById(`view-${targetView}`);
    const targetEl = document.querySelector(targetSel);
    if (!viewEl || !targetEl) {
      // Skip gracefully if an element is missing on current viewport
      if (this.hqTourMode === 'tour' && this.hqTourIndex < this.hqTourSteps.length - 1) {
        this.hqTourIndex++;
        this.renderHqTourStep();
      } else {
        this.endHqTour(true);
      }
      return;
    }

    // Ensure scrollable inner panels center the target element cleanly before measuring!
    try {
      targetEl.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    } catch (_) {}

    const r = targetEl.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    // Use gentler zoom for large canvases/grids so they stay framed nicely inside viewport
    const isLargeBox = r.width > window.innerWidth * 0.45 || r.height > window.innerHeight * 0.4;
    const zoom = window.innerWidth < 680 ? 1.03 : isLargeBox ? 1.06 : 1.14;

    void viewEl.offsetWidth;
    viewEl.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
    viewEl.style.transformOrigin = `${cx}px ${cy}px`;
    viewEl.style.transform = `scale(${zoom})`;

    const zw = Math.min(window.innerWidth - 16, r.width * zoom);
    const zh = Math.min(window.innerHeight - 16, r.height * zoom);
    const zx = Math.max(8, Math.min(window.innerWidth - zw - 8, cx - zw * 0.5));
    const zy = Math.max(8, Math.min(window.innerHeight - zh - 8, cy - zh * 0.5));

    overlay.classList.remove('hidden');
    box.style.left = `${Math.max(4, zx - 6)}px`;
    box.style.top = `${Math.max(4, zy - 6)}px`;
    box.style.width = `${zw + 12}px`;
    box.style.height = `${zh + 12}px`;

    if (this.el.hqTourStep) this.el.hqTourStep.textContent = stepTxt;
    if (this.el.hqTourTitle) this.el.hqTourTitle.textContent = titleTxt;
    if (this.el.hqTourDesc) this.el.hqTourDesc.textContent = descTxt;
    if (this.el.btnHqTourNext) this.el.btnHqTourNext.textContent = nextTxt;
    if (this.el.btnHqTourAlt) this.el.btnHqTourAlt.classList.toggle('hidden', !showAlt);

    // Position guide card neatly above or below the zoomed spotlight box
    const cardW = Math.min(370, window.innerWidth - 24);
    const cardH = 190;
    let cardLeft = cx - cardW * 0.5;
    cardLeft = Math.max(12, Math.min(window.innerWidth - cardW - 12, cardLeft));
    let cardTop = zy + zh + 16;
    if (cardTop + cardH > window.innerHeight - 12) {
      cardTop = zy - cardH - 16;
    }
    if (cardTop < 12) {
      // If target fills most of the height, dock card cleanly at bottom-right
      cardTop = window.innerHeight - cardH - 16;
      cardLeft = Math.max(12, window.innerWidth - cardW - 16);
    }
    card.style.left = `${cardLeft}px`;
    card.style.top = `${cardTop}px`;
  }

  endHqTour(markDone = true) {
    this.hqTourMode = null;
    if (this.el.hqTourOverlay) this.el.hqTourOverlay.classList.add('hidden');
    this.resetAllHqViewTransforms();
    if (markDone && this.engine && this.engine.saveData) {
      this.engine.saveData.hqTourDone = true;
      this.engine.persistSave();
    }
  }

  syncSettingsUI() {
    const ic = (name) => (window.WWIIStick.icon ? window.WWIIStick.icon(name, 14) : '');
    if (this.el.btnSetSfx) {
      this.el.btnSetSfx.innerHTML = this.engine.sound.muted ? `${ic('volume_off')} 已靜音` : `${ic('volume')} 開啟中`;
    }
    if (this.el.btnSetBgm) {
      this.el.btnSetBgm.innerHTML = this.engine.sound.bgmMuted ? `${ic('music_off')} 已關閉` : `${ic('music')} 開啟中`;
    }
    if (this.el.btnSetBgmTrack && typeof this.engine.sound.getBGMTrackName === 'function') {
      const cleanTrack = this.engine.sound.getBGMTrackName().replace(/^[^\u4e00-\u9fffA-Za-z0-9]+/, '').trim();
      this.el.btnSetBgmTrack.innerHTML = `${ic('music')} ${cleanTrack}`;
    }
    if (this.el.btnSetSensory) {
      this.el.btnSetSensory.innerHTML =
        this.engine.sound.sensoryFxEnabled !== false ? `${ic('eye')} 開啟中` : `${ic('eye_off')} 已關閉`;
    }
    if (this.el.testerActiveBadge) {
      this.el.testerActiveBadge.classList.toggle('hidden', !this.testerMode);
    }
    if (this.el.testerLockBox) {
      this.el.testerLockBox.classList.toggle('hidden', this.testerMode);
    }
    if (this.el.testerPanel) {
      this.el.testerPanel.classList.toggle('hidden', !this.testerMode);
    }
  }

  attachGachaCinema(cinema) {
    this.gachaCinema = cinema;
  }

  attachCloud(cloud) {
    this.cloud = cloud;
    this.updateCloudAuthUI(cloud.user, cloud.status);
  }

  updateCloudAuthUI(user, status) {
    if (!this.el.btnGoogleLogin || !this.el.googleUserPill) return;
    if (user) {
      if (this.engine && typeof this.engine.unlockGoogleSpecialSkin === 'function') {
        const newlyWon = this.engine.unlockGoogleSpecialSkin();
        if (newlyWon) {
          this.showToast('🎉 已綁定 Google 帳號！免費獲得特典外觀「🛡️ 國軍德械師」！');
        }
      }
      this.el.btnGoogleLogin.classList.add('hidden');
      this.el.googleUserPill.classList.remove('hidden');
      this.el.googleUserName.textContent = user.displayName || '盟軍指揮官';
      this.el.googleUserAvatar.src =
        user.photoURL ||
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="%232b362b"/><text x="16" y="21" text-anchor="middle" fill="%23d4a64a" font-size="16">★</text></svg>';
      const statusHtml =
        status === 'syncing'
          ? `${window.WWIIStick.icon('refresh', 12)} 雲端同步中...`
          : status === 'error'
          ? `${window.WWIIStick.icon('alert', 12)} 同步失敗`
          : `${window.WWIIStick.icon('cloud', 12)} 雲端已同步`;
      this.el.googleSyncStatus.innerHTML = statusHtml;
    } else {
      this.el.btnGoogleLogin.classList.remove('hidden');
      this.el.googleUserPill.classList.add('hidden');
    }
  }

  showSyncConflictModal(conflict) {
    if (!this.el.syncModal || !this.cloud) return;
    this.activeSyncConflict = conflict;
    const loc = this.cloud.summarizeSave(conflict.localSave);
    const cld = this.cloud.summarizeSave(conflict.cloudSave);
    const fmt = (s) =>
      `解鎖關卡：第 ${s.stage} / ${(window.WWIIStick.CAMPAIGN_LEVELS || []).length * (window.WWIIStick.STAGES_PER_CAMPAIGN || 5) || 75} 關<br/>戰役總星數：★ ${s.stars}<br/>軍備點數：${s.points} • 勳章：${window.WWIIStick.icon('medal', 12)} ${s.medals}<br/>無盡最高：第 ${s.bestWave} 波`;
    this.el.syncLocalSummary.innerHTML = fmt(loc);
    this.el.syncCloudSummary.innerHTML = fmt(cld);
    this.el.syncModal.classList.remove('hidden');
  }

  async renderLeaderboard() {
    if (!this.el.leaderboardList) return;
    if (!this.cloud || !this.cloud.ready) {
      this.el.leaderboardList.innerHTML = `<div class="lb-row">${window.WWIIStick.icon('alert', 14)} 目前無法連線至雲端排行榜。</div>`;
      return;
    }
    this.el.leaderboardList.innerHTML = `<div class="lb-row">${window.WWIIStick.icon('refresh', 14)} 正在載入全球指揮官戰績...</div>`;
    const rows = await this.cloud.fetchLeaderboard(15);
    if (!rows || rows.length === 0) {
      this.el.leaderboardList.innerHTML =
        '<div class="lb-row">目前尚無登錄戰績，快登入 Google 挑戰「無盡生存防線」搶下第一名！</div>';
      return;
    }
    const myUid = this.cloud.user ? this.cloud.user.uid : null;
    this.el.leaderboardList.innerHTML = rows
      .map((r, idx) => {
        const medal =
          idx === 0
            ? `<span style="color:#facc15;">${window.WWIIStick.icon('trophy', 15)}</span>`
            : idx === 1
            ? `<span style="color:#cbd5e1;">${window.WWIIStick.icon('medal', 15)}</span>`
            : idx === 2
            ? `<span style="color:#d97706;">${window.WWIIStick.icon('medal', 15)}</span>`
            : `${idx + 1}`;
        const avatar =
          r.photoURL ||
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="%232b362b"/><text x="16" y="21" text-anchor="middle" fill="%23d4a64a" font-size="16">★</text></svg>';
        const safeName = String(r.displayName || '盟軍指揮官').replace(/[<>&"]/g, '');
        const rk =
          typeof window.WWIIStick.getEndlessRank === 'function'
            ? window.WWIIStick.getEndlessRank(r.bestWave || 0)
            : { title: '列兵', color: '#94a3b8' };
        return `
          <div class="lb-row ${myUid && r.uid === myUid ? 'me' : ''}">
            <span class="lb-rank">${medal}</span>
            <img class="lb-avatar" src="${avatar}" alt="" />
            <span class="lb-name">${safeName} <small style="color:${rk.color};font-weight:900;margin-left:4px;">[${rk.title}]</small></span>
            <div class="lb-stats">
              <span class="lb-wave">${window.WWIIStick.icon('infinity', 13)} 第 ${r.bestWave || 0} 波</span>
              <span>★ ${r.totalStars || 0} 星</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  showRogueModal(offer) {
    if (!this.el.rogueModal || !this.el.rogueChoicesGrid || !offer) return;
    if (this.el.rogueModalTitle) {
      this.el.rogueModalTitle.textContent = `第 ${offer.wave} 波戰術空投：三選一強化`;
    }
    this.el.rogueChoicesGrid.innerHTML = '';
    for (const relic of offer.choices || []) {
      const card = document.createElement('button');
      card.className = `rogue-card rarity-${relic.rarity || 'R'}`;
      card.innerHTML = `
        <div class="rogue-card-top">
          <span class="rogue-arch-tag">${relic.archetype || '戰術補給'}</span>
          <span class="rogue-rarity-pill">${relic.rarity || 'R'}</span>
        </div>
        <div class="rogue-card-icon">${window.WWIIStick.icon('package', 26)}</div>
        <h3>${relic.name}</h3>
        <p>${relic.desc}</p>
        <div class="rogue-card-cta">點擊領取此補給 ▸</div>
      `;
      card.addEventListener('click', () => {
        this.el.rogueModal.classList.add('hidden');
        this.engine.applyRogueRelic(relic.id);
      });
      this.el.rogueChoicesGrid.appendChild(card);
    }
    if (this.el.btnRogueReroll) {
      this.el.btnRogueReroll.disabled = !!offer.rerolled || this.engine.state.gold < (offer.rerollCost || 60);
      this.el.btnRogueReroll.innerHTML = offer.rerolled
        ? `${window.WWIIStick.icon('dice', 14)} 本次已重骰`
        : `${window.WWIIStick.icon('dice', 14)} 重骰空投（★${offer.rerollCost || 60}）`;
    }
    this.el.rogueModal.classList.remove('hidden');
  }

  renderNamedSquadRoster() {
    const save = this.engine.saveData || {};
    const activeList = save.namedVeterans || [];
    const memorialList = save.memorialWall || [];
    const perksMap = window.WWIIStick.VETERAN_SCARS || {};
    const ptsdMap = window.WWIIStick.VETERAN_PTSD_QUIRKS || {};
    const unitTypes = window.WWIIStick.UNIT_TYPES || {};

    const medEl = document.getElementById('squad-medals-badge');
    const actCnt = document.getElementById('squad-active-cnt');
    const memCnt = document.getElementById('squad-memorial-cnt');
    const nvBadge = document.getElementById('named-vet-count-badge');
    if (medEl) medEl.textContent = String(save.medals || 0);
    if (actCnt) actCnt.textContent = String(activeList.length);
    if (memCnt) memCnt.textContent = String(memorialList.length);
    if (nvBadge) nvBadge.textContent = String(activeList.length);

    const activePane = document.getElementById('squad-pane-active');
    if (activePane) {
      if (!activeList.length) {
        activePane.innerHTML = `<div class="nv-card" style="grid-column:1 / -1;text-align:center;padding:28px;color:#94a3b8;">目前尚無具名老兵。前往戰役或無盡模式作戰，存活且表現突出的新兵可在戰後結算直接授勳編入名冊！</div>`;
      } else {
        activePane.innerHTML = '';
        for (const v of activeList) {
          const uDef = unitTypes[v.unitType] || { name: v.unitType };
          const resting = (v.restBattlesLeft || 0) > 0;
          const trauma = Math.max(0, Math.min(100, v.trauma || 0));
          const traumaCol = trauma >= 65 ? '#f87171' : trauma >= 35 ? '#fbbf24' : '#4ade80';
          const ic = (name, sz = 13) => (window.WWIIStick.icon ? window.WWIIStick.icon(name, sz) : '');
          const perkIcoMap = { iron_nerves: 'snowflake', tank_hunter: 'explosion', veteran_aura: 'shield', deadeye_vet: 'target', lucky_survivor: 'clover' };
          const ptsdIcoMap = { shell_allergy: 'alert', survivor_guilt: 'wind', battle_insomnia: 'eye', trigger_shy: 'ban' };
          const perkHtml = (v.perks || [])
            .map((id) => {
              const p = perksMap[id];
              return p ? `<span class="nv-badge is-perk" title="${p.desc}">${ic(perkIcoMap[id] || 'sparkles', 12)} ${p.name}</span>` : '';
            })
            .join('');
          const ptsdHtml = (v.ptsd || [])
            .map((id) => {
              const q = ptsdMap[id];
              return q ? `<span class="nv-badge is-ptsd" title="${q.desc}">${ic(ptsdIcoMap[id] || 'alert', 12)} ${q.name}</span>` : '';
            })
            .join('');
          const diaryHtml = (v.diary || [])
            .slice(0, 6)
            .map((line) => `<li>${line}</li>`)
            .join('');
          const expPct = Math.min(24, (v.battles || 1) * 3);

          const card = document.createElement('div');
          card.className = `nv-card${resting ? ' is-resting' : ''}`;
          card.innerHTML = `
            <div class="nv-card-top">
              <div class="nv-name-block">
                <h3>${v.rankTitle || '一等兵'} ${v.name}「${v.callsign || '老兵'}」</h3>
                <div class="nv-sub">兵種：${uDef.name} • 服役 ${v.battles || 1} 場 • 擊殺 ${v.kills || 0} • 經驗 +${expPct}%</div>
              </div>
              <span class="nv-status-pill ${resting ? 'is-rest' : 'is-ready'}">${
            resting ? `${ic('hospital', 12)} 休養中 (${v.restBattlesLeft}場)` : `${ic('swords', 12)} 待命出陣`
          }</span>
            </div>
            <div class="nv-trauma-row">
              <span>心理創傷</span>
              <div class="nv-trauma-bar"><div class="nv-trauma-fill" style="width:${trauma}%;background:${traumaCol};"></div></div>
              <strong style="color:${traumaCol};font-family:var(--font-mono);">${trauma}%</strong>
            </div>
            <div class="nv-badges">
              ${perkHtml || '<span class="nv-badge" style="color:#94a3b8;border:1px dashed rgba(148,163,184,0.25);">尚未覺醒老兵印記</span>'}
              ${ptsdHtml}
            </div>
            <ul class="nv-diary-list">${diaryHtml || '<li>等待下一場戰役記錄...</li>'}</ul>
            <div class="nv-actions">
              <button type="button" class="primary-btn btn-nv-treat" ${(save.medals || 0) < 1 ? 'disabled' : ''}>${ic('stethoscope', 13)} PIES 輔導 (1 勳章)</button>
              <button type="button" class="secondary-btn btn-nv-rename">${ic('edit', 13)} 改名</button>
              <button type="button" class="secondary-btn btn-nv-dismiss" style="flex:0.55;color:#fca5a5;">退役</button>
            </div>
          `;
          card.querySelector('.btn-nv-treat').addEventListener('click', () => {
            const res = this.engine.treatNamedVeteran(v.id);
            if (res.ok) {
              this.showToast(`🩺 已為「${v.name}」完成 PIES 心理輔導${res.curedName ? `（治癒 ${res.curedName}）` : ''}！`);
              this.renderNamedSquadRoster();
              this.renderCampaignAndUpgrades();
            } else {
              this.showToast(`⚠️ ${res.error}`);
            }
          });
          card.querySelector('.btn-nv-rename').addEventListener('click', () => {
            const nextName = window.prompt('請輸入新的老兵姓名（最多 18 字）：', v.name);
            if (nextName && this.engine.renameNamedVeteran(v.id, nextName)) {
              this.renderNamedSquadRoster();
            }
          });
          card.querySelector('.btn-nv-dismiss').addEventListener('click', () => {
            if (window.confirm(`確定要讓「${v.name}」光榮退役並移出名冊嗎？`)) {
              this.engine.dismissNamedVeteran(v.id);
              this.renderNamedSquadRoster();
              this.renderCampaignAndUpgrades();
            }
          });
          activePane.appendChild(card);
        }
      }
    }

    const memPane = document.getElementById('squad-pane-memorial');
    if (memPane) {
      const tombIco = window.WWIIStick.icon ? window.WWIIStick.icon('tombstone', 15) : '';
      if (!memorialList.length) {
        memPane.innerHTML = `<div class="memorial-plaque" style="grid-column:1 / -1;text-align:center;padding:28px;color:#94a3b8;">${tombIco} 陣亡將士紀念碑目前空白——願所有前線弟兄平安歸來。</div>`;
      } else {
        memPane.innerHTML = memorialList
          .map((m) => {
            const uDef = unitTypes[m.unitType] || { name: m.unitType };
            const lastLog = (m.diary && m.diary[0]) || '';
            return `
              <article class="memorial-plaque">
                <h3>${tombIco} ${m.rankTitle || '老兵'} ${m.name}「${m.callsign || ''}」</h3>
                <div class="nv-sub">${uDef.name} • 曾服役 ${m.battles || 1} 場 • 累計擊殺 ${m.kills || 0} 敵 • 陣亡於 ${m.fallenStage || '前線'}</div>
                <p class="memorial-epitaph">${m.epitaph || '「他為戰友守住了最後一寸防線。」'}</p>
                ${lastLog ? `<div style="font-size:11.5px;color:#94a3b8;">${lastLog}</div>` : ''}
              </article>
            `;
          })
          .join('');
      }
    }
  }

  renderRogueHudBar(relics) {
    const bar = this.el.hudRogueBar;
    if (!bar) return;
    const list = Array.isArray(relics) ? relics : [];
    if (!list.length || !this.engine.state.isEndless) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    bar.classList.remove('hidden');
    bar.innerHTML = '';
    for (const r of list) {
      const chip = document.createElement('button');
      chip.className = `rogue-hud-chip rarity-${r.rarity || 'R'}`;
      chip.title = `${r.name}：${r.desc}`;
      chip.innerHTML = `<span>${r.icon}</span><span>${r.name}</span>`;
      chip.addEventListener('click', () => {
        this.showToast(`${r.icon} ${r.name}：${r.desc}`);
      });
      bar.appendChild(chip);
    }
  }

  buildWarBriefingSVG(theme) {
    const palettes = {
      beach: ['#1d2629', '#3a3425', '#524936', '#60a5fa'],
      ruins: ['#1c1e22', '#2f2d2a', '#443f39', '#d4af37'],
      snow: ['#18222a', '#2b3842', '#475569', '#93c5fd'],
      rhine: ['#162028', '#25333d', '#3a4648', '#60a5fa'],
      berlin: ['#221414', '#3b1e1b', '#522821', '#f87171'],
      desert: ['#282114', '#4d3b21', '#6e522b', '#fbbf24'],
      stalingrad: ['#1b1c1f', '#312b29', '#493c37', '#f97316'],
      warsaw: ['#201b19', '#3b2e26', '#543f31', '#facc15'],
      airraid: ['#121a24', '#1f2d3e', '#2d3f54', '#60a5fa'],
      plague: ['#142019', '#1f3426', '#2b4a33', '#4ade80'],
      volcano: ['#241512', '#3d2118', '#5c2d1f', '#fb923c'],
      blitz: ['#0f141e', '#1c2436', '#29344a', '#93c5fd'],
      kursk: ['#232117', '#3f3823', '#5a4f31', '#facc15'],
      cassino: ['#1e1f1c', '#353730', '#4c4f44', '#d4af37'],
      dunkirk: ['#192228', '#2f3d44', '#49524c', '#93c5fd'],
    };
    const [sky, mid, gnd, accent] = palettes[theme] || palettes.beach;
    return `
      <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="warPrevSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${sky}"/>
            <stop offset="70%" stop-color="${mid}"/>
            <stop offset="100%" stop-color="${gnd}"/>
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="url(#warPrevSky)"/>
        <path d="M0 132 L45 112 L96 124 L154 98 L212 118 L266 102 L320 120 L320 180 L0 180 Z" fill="rgba(12,14,15,0.65)"/>
        <path d="M0 144 L320 144 L320 180 L0 180 Z" fill="rgba(10,12,13,0.9)"/>
        <!-- Tactical trench & bunker silhouette -->
        <path d="M22 144 L22 126 L58 126 L64 144 Z" fill="#181b1c" stroke="${accent}" stroke-width="1" stroke-opacity="0.55"/>
        <line x1="58" y1="132" x2="74" y2="132" stroke="${accent}" stroke-width="1.6"/>
        <path d="M250 144 L256 122 L294 122 L300 144 Z" fill="#181b1c" stroke="#f87171" stroke-width="1" stroke-opacity="0.55"/>
        <!-- Tactical trajectory & radar arc -->
        <path d="M68 130 Q160 66 254 124" fill="none" stroke="${accent}" stroke-width="1.4" stroke-dasharray="5 4" stroke-opacity="0.75"/>
        <circle cx="160" cy="94" r="22" fill="none" stroke="${accent}" stroke-width="0.9" stroke-opacity="0.35"/>
        <circle cx="160" cy="94" r="3" fill="${accent}"/>
        <line x1="146" y1="94" x2="174" y2="94" stroke="${accent}" stroke-width="0.8" stroke-opacity="0.45"/>
        <line x1="160" y1="80" x2="160" y2="108" stroke="${accent}" stroke-width="0.8" stroke-opacity="0.45"/>
      </svg>
    `;
  }

  renderWarRoomHub() {
    if (!this.el.warChapterList || !this.el.warTimelineTrack) return;
    const isChina = this.activeWarTheater === 'china';
    if (this.el.btnTheaterEurope) {
      this.el.btnTheaterEurope.classList.toggle('active', !isChina);
      this.el.btnTheaterEurope.setAttribute('aria-selected', String(!isChina));
    }
    if (this.el.btnTheaterChina) {
      this.el.btnTheaterChina.classList.toggle('active', isChina);
      this.el.btnTheaterChina.setAttribute('aria-selected', String(isChina));
    }
    const deployBtn = document.getElementById('btn-go-map');

    if (isChina) {
      const chinaBattles = [
        {
          id: 101, num: '中01', code: 'SHANGHAI 1937', date: '1937.08.13', year: '1937',
          name: '淞滬會戰・四行倉庫', loc: '上海・蘇州河畔', theme: 'ruins',
          terrain: '蘇州河岸倉庫與租界巷戰', units: '德械第88師 / 重機槍 / 突擊兵 / 日軍海軍陸戰隊',
          desc: '日軍自吳淞口與杭州灣兩翼登陸夾擊上海！率領國軍德械精銳死守蘇州河北岸四行倉庫防線，掩護主力西撤。',
        },
        {
          id: 102, num: '中02', code: 'TAIERZHUANG', date: '1938.03.24', year: '1938',
          name: '台兒莊大捷', loc: '山東・運河古城', theme: 'warsaw',
          terrain: '運河橋頭堡與古城巷戰', units: '大刀突擊隊 / 步兵 / 迫擊砲 / 日軍磯谷・板垣師團',
          desc: '日軍精銳兩大甲種師團沿津浦線南下！以古城死守吸住敵鋒，配合外線湯恩伯軍團大迂迴反包圍殲滅敵軍。',
        },
        {
          id: 103, num: '中03', code: '3RD CHANGSHA', date: '1941.12.24', year: '1941',
          name: '第三次長沙會戰', loc: '湖南・湘江嶽麓山', theme: 'rhine',
          terrain: '嶽麓山重砲陣地與天爐口袋', units: '步兵 / 重機槍 / 迫擊砲 / 日軍第11軍主力',
          desc: '薛岳「天爐戰法」經典一役！逐次抵抗誘敵深入長沙城下，啟動嶽麓山重砲齊射並從東西兩翼合圍反殲。',
        },
        {
          id: 104, num: '中04', code: 'SONGSHAN', date: '1944.06.04', year: '1944',
          name: '滇緬遠征・松山戰役', loc: '雲南・怒江高黎貢山', theme: 'abbey',
          terrain: '高山霧障與坑道碉堡群', units: '火焰噴射兵 / 工兵 / 美援遠征軍 / 日軍第56師團',
          desc: '中國遠征軍強渡怒江、翻越高黎貢山打通滇緬公路！善用噴火兵與工兵清剿松山堅固地下坑道要塞。',
        },
        {
          id: 105, num: '中05', code: 'XUEFENGSHAN', date: '1945.04.09', year: '1945',
          name: '雪峰山大捷・湘西決戰', loc: '湖南・芷江機場', theme: 'berlin',
          terrain: '雪峰山脈峽谷與飛虎隊制空', units: '美械主力師 / 飛虎隊空援 / 日軍第20軍',
          desc: '抗戰最後一場主力會戰！日軍三路進犯芷江空軍基地，依託雪峰山天險口袋反殲，召喚飛虎隊俯衝轟炸徹底擊潰敵鋒。',
        },
      ];
      const selC = chinaBattles.find((b) => b.id === this.selectedChinaBattleId) || chinaBattles[0];
      if (this.menuBg && typeof this.menuBg.setFocusedCampaign === 'function') {
        this.menuBg.setFocusedCampaign(selC.id);
      }
      if (this.el.warPanelTitleText) {
        this.el.warPanelTitleText.innerHTML = `${window.WWIIStick.icon('map', 14)} 中國戰區（5 大會戰）`;
      }
      if (this.el.warChaptersProgress) this.el.warChaptersProgress.textContent = '1937–1945';
      if (this.el.warTlStart) this.el.warTlStart.textContent = '1937';
      if (this.el.warTlLabel) this.el.warTlLabel.textContent = 'CHINA THEATER TIMELINE';
      if (this.el.warTlEnd) this.el.warTlEnd.textContent = '1945';

      // Left Chapter Cards (with Realistic WWII Archival Photos)
      this.el.warChapterList.innerHTML = '';
      chinaBattles.forEach((b, idx) => {
        const isSelected = b.id === selC.id;
        const imgUrl = `assets/campaigns/cn${String(idx + 1).padStart(2, '0')}.jpg`;
        const card = document.createElement('button');
        card.className = `war-chapter-card ${isSelected ? 'active' : ''}`;
        card.innerHTML = `
          <img class="war-ch-bg" src="${imgUrl}" alt="" loading="lazy" />
          <div class="war-ch-scrim"></div>
          <div class="war-ch-content">
            <div class="war-ch-top">
              <span class="war-ch-date">${b.date}</span>
              <span class="war-ch-badge is-rec">戰情預覽</span>
            </div>
            <div class="war-ch-mid">
              <span class="war-ch-num">${b.num}</span>
              <span class="war-ch-name">${b.name}</span>
            </div>
            <div class="war-ch-loc">${b.loc}</div>
          </div>
        `;
        card.addEventListener('click', () => {
          this.engine.sound.playClick();
          this.selectedChinaBattleId = b.id;
          if (this.menuBg && typeof this.menuBg.setFocusedCampaign === 'function') {
            this.menuBg.setFocusedCampaign(b.id, true);
            if (this.el.btnWarResetZoom) this.el.btnWarResetZoom.classList.remove('hidden');
            if (this.el.btnWarReplayBrief) this.el.btnWarReplayBrief.classList.remove('hidden');
          }
          this.renderWarRoomHub();
        });
        this.el.warChapterList.appendChild(card);
      });

      // Bottom-left frame & Center readout
      const selIdxC = Math.max(0, chinaBattles.findIndex((b) => b.id === selC.id));
      const selImgUrlC = `assets/campaigns/cn${String(selIdxC + 1).padStart(2, '0')}.jpg`;
      const leftPreviewEl = document.getElementById('war-left-preview');
      if (leftPreviewEl) {
        let photoEl = leftPreviewEl.querySelector('.war-atmos-photo');
        if (!photoEl) {
          photoEl = document.createElement('img');
          photoEl.className = 'war-atmos-photo';
          photoEl.alt = '';
          leftPreviewEl.insertBefore(photoEl, leftPreviewEl.firstChild);
        }
        if (photoEl.getAttribute('src') !== selImgUrlC) photoEl.setAttribute('src', selImgUrlC);
      }
      if (this.el.warAtmosTitle) this.el.warAtmosTitle.textContent = `${selC.name} • ${selC.loc}`;
      if (this.el.warAtmosSub) this.el.warAtmosSub.textContent = `CHINA THEATER // ${selC.code}`;
      if (this.el.warCenterSector) {
        this.el.warCenterSector.textContent = `CHINA THEATER // ${selC.code} (${selC.date}) • LIVE TACTICAL FEED`;
      }

      // Right Briefing Panel
      if (this.el.warBriefCode) this.el.warBriefCode.textContent = `CLASSIFIED // ${selC.year}`;
      if (this.el.warBriefStars) this.el.warBriefStars.textContent = '中國戰區預覽';
      if (this.el.warBriefOpId) this.el.warBriefOpId.textContent = `CHINA THEATER • ${selC.code}`;
      if (this.el.warBriefTitle) this.el.warBriefTitle.textContent = selC.name;
      if (this.el.warBriefSvgWrap) {
        this.el.warBriefSvgWrap.innerHTML = `<img class="war-brief-photo" src="${selImgUrlC}" alt="${selC.name}" />`;
      }
      if (this.el.warBriefTerrain) {
        this.el.warBriefTerrain.innerHTML = `${window.WWIIStick.icon('terrain', 12)} ${selC.terrain}`;
      }
      if (this.el.warBriefDate) this.el.warBriefDate.textContent = selC.date;
      if (this.el.warBriefDesc) this.el.warBriefDesc.textContent = selC.desc;
      if (this.el.warBriefUnits) this.el.warBriefUnits.textContent = selC.units;
      const isPlayableStealth = selC.id === 101;
      if (deployBtn) {
        deployBtn.classList.toggle('is-preview-only', !isPlayableStealth);
        const strongEl = deployBtn.querySelector('strong');
        if (strongEl) {
          strongEl.textContent = isPlayableStealth ? '出擊：單兵秘密潛行（手感試玩）→' : '中國戰區關卡籌備中';
        }
      }
      if (this.el.warCtaSub) {
        this.el.warCtaSub.textContent = isPlayableStealth
          ? '中01-1 蘇州河夜襲滲透 • 6 項潛行手感試玩關'
          : '戰情室動態作戰圖已就緒 • 實戰關卡後續實裝';
      }

      // Bottom 1937-1945 Timeline
      this.el.warTimelineTrack.innerHTML = '';
      chinaBattles.forEach((b, idx) => {
        const isSelected = b.id === selC.id;
        const node = document.createElement('button');
        node.className = `war-tl-node ${isSelected ? 'active' : ''}`;
        node.title = `${b.num} ${b.name} (${b.date})`;
        node.innerHTML = `<span>${idx + 1}</span>`;
        node.addEventListener('click', () => {
          this.engine.sound.playClick();
          this.selectedChinaBattleId = b.id;
          if (this.menuBg && typeof this.menuBg.setFocusedCampaign === 'function') {
            this.menuBg.setFocusedCampaign(b.id, true);
            if (this.el.btnWarResetZoom) this.el.btnWarResetZoom.classList.remove('hidden');
            if (this.el.btnWarReplayBrief) this.el.btnWarReplayBrief.classList.remove('hidden');
          }
          this.renderWarRoomHub();
        });
        this.el.warTimelineTrack.appendChild(node);
      });
      return;
    }

    // Restore Europe Theater Labels & CTA
    if (this.el.warPanelTitleText) {
      this.el.warPanelTitleText.innerHTML = `${window.WWIIStick.icon('map', 14)} 戰役章節（15 大戰役）`;
    }
    if (this.el.warTlStart) this.el.warTlStart.textContent = '1944';
    if (this.el.warTlLabel) this.el.warTlLabel.textContent = 'EUROPEAN FRONT TIMELINE';
    if (this.el.warTlEnd) this.el.warTlEnd.textContent = '1945';
    if (deployBtn) {
      deployBtn.classList.remove('is-preview-only');
      const strongEl = deployBtn.querySelector('strong');
      if (strongEl) strongEl.textContent = '出擊：歐陸戰略地圖 →';
    }
    const levels = window.WWIIStick.CAMPAIGN_LEVELS || [];
    const save = this.engine.saveData;
    const perCamp = window.WWIIStick.STAGES_PER_CAMPAIGN || 5;
    const stripEmoji = (s) =>
      String(s || '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?/gu, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

    const dates = [
      '1944.06.06', '1944.07.09', '1944.12.18', '1945.03.07', '1945.04.22',
      '1942.10.23', '1942.11.19', '1944.08.01', '1944.09.17', '1944.10.12',
      '1945.02.19', '1940.09.15', '1943.07.12', '1944.05.18', '1940.05.29',
    ];
    const codes = [
      'NORMANDY', 'CAEN', 'ARDENNES', 'RHINE', 'BERLIN',
      'EL ALAMEIN', 'STALINGRAD', 'WARSAW', 'MARKET GARDEN', 'QUARANTINE',
      'IWO JIMA', 'LONDON BLITZ', 'KURSK', 'MONTE CASSINO', 'DUNKIRK',
    ];
    const locations = [
      '法國・奧馬哈灘頭', '法國・卡昂古城', '比利時・巴斯托涅雪林', '德國・雷馬根鐵橋', '德國・柏林國會大廈',
      '埃及・阿拉曼沙丘', '蘇聯・史達林格勒', '波蘭・華沙舊城區', '荷蘭・阿納姆大橋', '中歐・隔離戰壕區',
      '太平洋・硫磺島摺鉢山', '英國・倫敦泰晤士河', '蘇聯・庫爾斯克草原', '義大利・蒙特卡西諾', '法國・敦克爾克海灘',
    ];
    const getCampaignImg = (id) => `assets/campaigns/ch${String(id).padStart(2, '0')}.jpg`;

    const sel = levels.find((l) => l.id === this.selectedLevelId) || levels[0];
    if (!sel) return;
    const selIdx = Math.max(0, levels.findIndex((l) => l.id === sel.id));

    // Sync background tactical map focused node
    if (this.menuBg && typeof this.menuBg.setFocusedCampaign === 'function') {
      this.menuBg.setFocusedCampaign(sel.id);
    }

    // Commander rank badge in topbar
    if (this.el.warCommanderRank) {
      const bw = save.bestEndlessWave || 0;
      const rk = typeof window.WWIIStick.getEndlessRank === 'function' ? window.WWIIStick.getEndlessRank(bw) : null;
      this.el.warCommanderRank.innerHTML = `${window.WWIIStick.icon('medal', 11)} ${rk ? rk.title : '盟軍少尉'}`;
    }

    // Count unlocked campaigns
    let unlockedCount = 0;
    for (const lvl of levels) {
      if (this.engine.isStageUnlocked(lvl.id, 1)) unlockedCount++;
    }
    if (this.el.warChaptersProgress) {
      this.el.warChaptersProgress.textContent = `${String(unlockedCount).padStart(2, '0')} / ${levels.length}`;
    }

    // 1. Render Left Panel Chapter List (Archival Realistic Photo Banner Cards)
    this.el.warChapterList.innerHTML = '';
    levels.forEach((lvl, idx) => {
      const unlocked = this.engine.isStageUnlocked(lvl.id, 1);
      const isSelected = lvl.id === sel.id;
      let campStars = 0;
      for (let sub = 1; sub <= perCamp; sub++) {
        campStars += (save.stageStars && save.stageStars[`${lvl.id}-${sub}`]) || 0;
      }
      const cleanName = lvl.name.replace(/^第.+關：/, '');
      const imgUrl = getCampaignImg(lvl.id);
      const badgeHtml = !unlocked
        ? `<span class="war-ch-badge">${window.WWIIStick.icon('lock', 11)}</span>`
        : lvl.id === 1 && campStars === 0
        ? '<span class="war-ch-badge is-rec">推薦首玩</span>'
        : `<span class="war-ch-badge">${campStars}/15 ★</span>`;

      const card = document.createElement('button');
      card.className = `war-chapter-card ${isSelected ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <img class="war-ch-bg" src="${imgUrl}" alt="" loading="lazy" />
        <div class="war-ch-scrim"></div>
        <div class="war-ch-content">
          <div class="war-ch-top">
            <span class="war-ch-date">${dates[idx] || '1944.06.06'}</span>
            ${badgeHtml}
          </div>
          <div class="war-ch-mid">
            <span class="war-ch-num">${String(lvl.id).padStart(2, '0')}</span>
            <span class="war-ch-name">${cleanName}</span>
          </div>
          <div class="war-ch-loc">${locations[idx] || '歐洲戰區'}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        this.engine.sound.playClick();
        if (this.menuBg && typeof this.menuBg.setFocusedCampaign === 'function') {
          this.menuBg.setFocusedCampaign(lvl.id, true);
          if (this.el.btnWarResetZoom) this.el.btnWarResetZoom.classList.remove('hidden');
          if (this.el.btnWarReplayBrief) this.el.btnWarReplayBrief.classList.remove('hidden');
        }
        if (!unlocked) {
          this.showToast(`偵察中：第 ${lvl.id} 戰役尚未解鎖，請先完成前置戰役！`);
          return;
        }
        this.selectedLevelId = lvl.id;
        this.selectedSubStage = 1;
        this.renderCampaignAndUpgrades();
      });
      this.el.warChapterList.appendChild(card);
    });

    // 2. Update Bottom-Left 16:9 Atmosphere Frame & Center Sector Readout
    const cleanSelName = sel.name.replace(/^第.+關：/, '');
    const selDate = dates[selIdx] || '1944.06.06';
    const selYear = selDate.slice(0, 4);
    const selCode = codes[selIdx] || 'EUROPEAN FRONT';
    const selImgUrl = getCampaignImg(sel.id);
    const leftPreviewEl = document.getElementById('war-left-preview');
    if (leftPreviewEl) {
      let photoEl = leftPreviewEl.querySelector('.war-atmos-photo');
      if (!photoEl) {
        photoEl = document.createElement('img');
        photoEl.className = 'war-atmos-photo';
        photoEl.alt = '';
        leftPreviewEl.insertBefore(photoEl, leftPreviewEl.firstChild);
      }
      if (photoEl.getAttribute('src') !== selImgUrl) photoEl.setAttribute('src', selImgUrl);
    }
    if (this.el.warAtmosTitle) {
      this.el.warAtmosTitle.textContent = `${cleanSelName} • ${locations[selIdx] || '戰區偵察'}`;
    }
    if (this.el.warAtmosSub) {
      this.el.warAtmosSub.textContent = `SECTOR ${String(sel.id).padStart(2, '0')} // ${selCode}`;
    }
    if (this.el.warCenterSector) {
      this.el.warCenterSector.textContent = `SECTOR ${String(sel.id).padStart(2, '0')} // ${selCode} (${selDate}) • LIVE TACTICAL FEED`;
    }

    // 3. Update Right Operational Briefing Dossier
    let selStars = 0;
    for (let sub = 1; sub <= perCamp; sub++) {
      selStars += (save.stageStars && save.stageStars[`${sel.id}-${sub}`]) || 0;
    }
    if (this.el.warBriefCode) this.el.warBriefCode.textContent = `CLASSIFIED // ${selYear}`;
    if (this.el.warBriefStars) this.el.warBriefStars.textContent = `戰星 ${selStars} / ${perCamp * 3} ★`;
    if (this.el.warBriefOpId) this.el.warBriefOpId.textContent = `OPERATION ${String(sel.id).padStart(2, '0')} • ${selCode}`;
    if (this.el.warBriefTitle) this.el.warBriefTitle.textContent = sel.name;
    if (this.el.warBriefSvgWrap) {
      this.el.warBriefSvgWrap.innerHTML = `<img class="war-brief-photo" src="${selImgUrl}" alt="${cleanSelName}" />`;
    }
    if (this.el.warBriefTerrain) {
      this.el.warBriefTerrain.innerHTML = `${window.WWIIStick.icon('terrain', 12)} ${stripEmoji(sel.terrainLabel || '標準戰場')}`;
    }
    if (this.el.warBriefDate) this.el.warBriefDate.textContent = selDate;
    if (this.el.warBriefDesc) this.el.warBriefDesc.textContent = sel.desc || '';
    if (this.el.warBriefUnits) {
      this.el.warBriefUnits.textContent = (sel.allowedUnits || [])
        .map((uid) => (window.WWIIStick.UNIT_TYPES[uid] ? window.WWIIStick.UNIT_TYPES[uid].name : uid))
        .join(' / ');
    }
    if (this.el.warLoadoutSummary) {
      const loadout = save.loadout || [];
      const names = loadout
        .slice(0, 3)
        .map((uid) => (window.WWIIStick.UNIT_TYPES[uid] ? window.WWIIStick.UNIT_TYPES[uid].name : uid))
        .join('・');
      this.el.warLoadoutSummary.textContent = `${loadout.length}/5 兵種 (${names}${loadout.length > 3 ? '…' : ''}) • 75 關卡`;
    }
    if (this.el.warCtaSub) {
      this.el.warCtaSub.textContent = `展開第 ${String(sel.id).padStart(2, '0')} 期「${cleanSelName}」戰報・5 階段出擊`;
    }

    // 4. Render Bottom 1944–1945 Historical Timeline Track
    this.el.warTimelineTrack.innerHTML = '';
    levels.forEach((lvl, idx) => {
      const unlocked = this.engine.isStageUnlocked(lvl.id, 1);
      const cleared = (save.stageStars && save.stageStars[`${lvl.id}-${perCamp}`] > 0) || this.engine.isStageUnlocked(lvl.id + 1, 1);
      const isSelected = lvl.id === sel.id;
      const node = document.createElement('button');
      node.className = `war-tl-node ${isSelected ? 'active' : ''} ${cleared ? 'cleared' : ''} ${unlocked ? '' : 'locked'}`;
      node.title = `${String(lvl.id).padStart(2, '0')} ${lvl.name.replace(/^第.+關：/, '')} (${dates[idx] || ''})`;
      node.innerHTML = `<span>${lvl.id}</span>`;
      node.addEventListener('click', () => {
        this.engine.sound.playClick();
        if (this.menuBg && typeof this.menuBg.setFocusedCampaign === 'function') {
          this.menuBg.setFocusedCampaign(lvl.id, true);
          if (this.el.btnWarResetZoom) this.el.btnWarResetZoom.classList.remove('hidden');
          if (this.el.btnWarReplayBrief) this.el.btnWarReplayBrief.classList.remove('hidden');
        }
        if (!unlocked) {
          this.showToast(`偵察中：第 ${lvl.id} 戰役尚未解鎖`);
          return;
        }
        this.selectedLevelId = lvl.id;
        this.selectedSubStage = 1;
        this.renderCampaignAndUpgrades();
      });
      this.el.warTimelineTrack.appendChild(node);
    });
  }

  showToast(msg) {
    // Enforce zero Unicode Emoji in HTML UI toast dispatches
    const cleanMsg = String(msg || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    this.el.toast.textContent = cleanMsg;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, 2600);
  }
}

window.WWIIStick.GameUI = GameUI;
