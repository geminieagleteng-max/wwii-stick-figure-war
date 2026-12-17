(function () {
  const canvas = document.getElementById('game-canvas');
  const wrap = document.getElementById('viewport-wrap');

  const sound = new window.WWIIStick.SoundManager();
  const cutscene = new window.WWIIStick.CutscenePlayer(sound);
  const menuBg = new window.WWIIStick.MenuBackdrop(document.getElementById('menu-bg-canvas'));
  let ui = null;

  const engine = new window.WWIIStick.GameEngine(canvas, sound, (ev, payload) => {
    if (ui) ui.onEngineEvent(ev, payload);
  });

  ui = new window.WWIIStick.GameUI(engine, cutscene, menuBg);
  const gachaCinema = window.WWIIStick.GachaCinema
    ? new window.WWIIStick.GachaCinema(engine, sound)
    : null;
  if (gachaCinema) ui.attachGachaCinema(gachaCinema);

  if (window.WWIIStick.CloudManager) {
    const cloud = new window.WWIIStick.CloudManager(engine, {
      onAuthChange: (user, status) => ui.updateCloudAuthUI(user, status),
      onSyncConflict: (conflict) => ui.showSyncConflictModal(conflict),
      onToast: (msg) => ui.showToast(msg),
    });
    engine.cloud = cloud;
    ui.attachCloud(cloud);
  }

  function resizeCanvas() {
    canvas.width = wrap.clientWidth;
    canvas.height = wrap.clientHeight;
    menuBg.resize();
    if (gachaCinema && gachaCinema.active) gachaCinema.resize();
  }
  window.WWIIStick.resizeCanvas = resizeCanvas;
  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined' && wrap) {
    new ResizeObserver(() => resizeCanvas()).observe(wrap);
  }
  resizeCanvas();

  // Periodic HUD refresh
  setInterval(() => ui.updateHUD(), 100);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    engine.keys[e.code] = true;

    // Spacebar quick tactical pause when not controlling a unit and not in menu/cutscene
    const menuOpen = !document.getElementById('menu-modal').classList.contains('hidden');
    if (
      e.code === 'Space' &&
      !e.repeat &&
      engine.state.running &&
      !engine.state.result &&
      !menuOpen &&
      !cutscene.active &&
      !(gachaCinema && gachaCinema.active) &&
      !engine.state.controlledUnitId
    ) {
      e.preventDefault();
      engine.toggleTacticalPause();
      return;
    }

    if (!engine.state.running || engine.state.paused) return;

    // Single-Soldier Stealth Mission Controls
    if (engine.state.isStealth && engine.stealth) {
      if (e.code === 'Escape') {
        canvas.style.cursor = '';
        ui.openMenu(true);
        return;
      }
      if (!e.repeat && engine.stealth.triggerKeyAction(e.code)) {
        e.preventDefault();
        return;
      }
      return;
    }

    const loadout = engine.saveData.loadout || [];
    const skillLoadout = engine.saveData.skillLoadout || ['artillery', 'paratroopers'];
    if (e.code === 'Digit1' && loadout[0]) engine.recruitUnit(loadout[0]);
    else if (e.code === 'Digit2' && loadout[1]) engine.recruitUnit(loadout[1]);
    else if (e.code === 'Digit3' && loadout[2]) engine.recruitUnit(loadout[2]);
    else if (e.code === 'Digit4' && loadout[3]) engine.recruitUnit(loadout[3]);
    else if (e.code === 'Digit5' && loadout[4]) engine.recruitUnit(loadout[4]);
    else if (e.code === 'KeyQ' && skillLoadout[0]) engine.useSupportSkill(skillLoadout[0]);
    else if (e.code === 'KeyW' && skillLoadout[1] && !engine.state.controlledUnitId) engine.useSupportSkill(skillLoadout[1]);
    else if (e.code === 'KeyZ') ui.setStanceUI('defend');
    else if (e.code === 'KeyX') ui.setStanceUI('attack');
    else if (e.code === 'KeyC') ui.setStanceUI('retreat');
    else if (e.code === 'KeyH' && !engine.state.controlledUnitId) {
      engine.jumpCamera('home');
      engine.sound.playClick();
    } else if (e.code === 'KeyF' && !engine.state.controlledUnitId) {
      engine.jumpCamera('front');
      engine.sound.playClick();
    } else if (e.code === 'Escape') {
      if (engine.state.pendingSkill) {
        engine.cancelPendingSkill();
      } else if (engine.state.controlledUnitId) {
        engine.releaseControl();
      } else {
        ui.openMenu(true);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    engine.keys[e.code] = false;
    if (engine.state.isStealth && engine.stealth) {
      engine.stealth.handleKeyUp(e.code);
    }
  });

  function syncMousePos(clientX, clientY) {
    engine.mouseClientX = clientX;
    engine.mouseClientY = clientY;
    const rect = canvas.getBoundingClientRect();
    const rx = clientX - rect.left;
    const ry = clientY - rect.top;
    if (rx >= 0 && rx <= rect.width && ry >= 0 && ry <= rect.height) {
      const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
      const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
      engine.state.mouseScreenX = rx * scaleX;
      engine.state.mouseScreenY = ry * scaleY;
    } else {
      engine.state.mouseScreenX = null;
      engine.state.mouseScreenY = null;
    }
  }

  let isDraggingMinimap = false;
  function scrubMinimap(clientX) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const mm = engine.renderer.minimapRect;
    const ratio = Math.max(0, Math.min(1, (sx - mm.x) / mm.w));
    const worldX = ratio * window.WWIIStick.CONFIG.WORLD_WIDTH;
    const maxCam = Math.max(0, window.WWIIStick.CONFIG.WORLD_WIDTH - canvas.width);
    engine.state.cameraX = Math.max(0, Math.min(maxCam, worldX - canvas.width * 0.5));
  }

  // Mouse drag camera, minimap scrub & unit click / continuous manual fire
  canvas.addEventListener('mousedown', (e) => {
    syncMousePos(e.clientX, e.clientY);
    if (e.button === 2) {
      if (engine.state.pendingSkill) engine.cancelPendingSkill();
      else if (engine.state.controlledUnitId) engine.releaseControl();
      return;
    }

    // Minimap drag-scrub check
    if (e.button === 0) {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const mm = engine.renderer.minimapRect;
      if (sx >= mm.x && sx <= mm.x + mm.w && sy >= mm.y && sy <= mm.y + mm.h) {
        isDraggingMinimap = true;
        scrubMinimap(e.clientX);
        return;
      }
    }

    if (e.button === 0 && engine.state.pendingSkill) {
      engine.handleCanvasClick(e.clientX, e.clientY);
      return;
    }
    if (e.button === 0 && engine.state.controlledUnitId) {
      if (engine.handleCanvasClick(e.clientX, e.clientY) === 'fire') {
        engine.isMouseFiring = true;
      }
      return;
    }
    engine.isDragging = true;
    engine.dragStartX = e.clientX;
    engine.cameraStartX = engine.state.cameraX;
    engine.dragMoved = false;
  });

  window.addEventListener('mousemove', (e) => {
    syncMousePos(e.clientX, e.clientY);
    if (isDraggingMinimap) {
      scrubMinimap(e.clientX);
      return;
    }
    if (!engine.isDragging) return;
    const dx = e.clientX - engine.dragStartX;
    if (Math.abs(dx) > 5) {
      engine.dragMoved = true;
      const maxCam = Math.max(0, window.WWIIStick.CONFIG.WORLD_WIDTH - canvas.width);
      engine.state.cameraX = Math.max(0, Math.min(maxCam, engine.cameraStartX - dx));
    }
  });

  canvas.addEventListener('mouseleave', () => {
    engine.state.mouseScreenX = null;
    engine.state.mouseScreenY = null;
  });

  window.addEventListener('mouseup', (e) => {
    engine.isMouseFiring = false;
    if (isDraggingMinimap) {
      isDraggingMinimap = false;
      return;
    }
    if (!engine.isDragging) return;
    engine.isDragging = false;
    if (!engine.dragMoved && e.target === canvas && e.button === 0) {
      engine.handleCanvasClick(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Mouse-wheel smooth battlefield zoom (1.0x <-> 2.4x) & middle-click instant reset
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!engine.state || !engine.state.running) return;
      e.preventDefault();
      engine.adjustCameraZoom(e.deltaY, e.clientX);
    },
    { passive: false }
  );
  canvas.addEventListener('auxclick', (e) => {
    if (e.button === 1 && engine.state && engine.state.running) {
      e.preventDefault();
      engine.state.targetZoom = 1.0;
    }
  });

  // === Mobile / Touch Camera Pan, Tap & Virtual Control Pad ===
  let touchDragActive = false;
  let touchStartX = 0;
  let touchCamStart = 0;
  let touchMoved = false;

  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      syncMousePos(t.clientX, t.clientY);
      touchDragActive = true;
      touchStartX = t.clientX;
      touchCamStart = engine.state.cameraX;
      touchMoved = false;
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (!touchDragActive || e.touches.length !== 1) return;
      const t = e.touches[0];
      syncMousePos(t.clientX, t.clientY);
      const dx = t.clientX - touchStartX;
      if (Math.abs(dx) > 8) {
        touchMoved = true;
        if (!engine.state.controlledUnitId) {
          const maxCam = Math.max(0, window.WWIIStick.CONFIG.WORLD_WIDTH - canvas.width);
          engine.state.cameraX = Math.max(0, Math.min(maxCam, touchCamStart - dx));
        }
      }
    },
    { passive: true }
  );

  canvas.addEventListener('touchend', (e) => {
    if (!touchDragActive) return;
    touchDragActive = false;
    if (!touchMoved && e.changedTouches && e.changedTouches[0]) {
      const t = e.changedTouches[0];
      syncMousePos(t.clientX, t.clientY);
      engine.handleCanvasClick(t.clientX, t.clientY);
    }
  });

  function bindHoldButton(id, onDown, onUp) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const start = (e) => {
      e.preventDefault();
      onDown();
    };
    const end = (e) => {
      e.preventDefault();
      onUp();
    };
    btn.addEventListener('touchstart', start, { passive: false });
    btn.addEventListener('touchend', end, { passive: false });
    btn.addEventListener('touchcancel', end, { passive: false });
    btn.addEventListener('mousedown', start);
    btn.addEventListener('mouseup', end);
    btn.addEventListener('mouseleave', onUp);
  }

  bindHoldButton(
    'btn-touch-up',
    () => {
      engine.keys['KeyW'] = true;
    },
    () => {
      engine.keys['KeyW'] = false;
    }
  );
  bindHoldButton(
    'btn-touch-down',
    () => {
      engine.keys['KeyS'] = true;
    },
    () => {
      engine.keys['KeyS'] = false;
    }
  );
  bindHoldButton(
    'btn-touch-left',
    () => {
      engine.keys['KeyA'] = true;
    },
    () => {
      engine.keys['KeyA'] = false;
    }
  );
  bindHoldButton(
    'btn-touch-right',
    () => {
      engine.keys['KeyD'] = true;
    },
    () => {
      engine.keys['KeyD'] = false;
    }
  );
  bindHoldButton(
    'btn-touch-fire',
    () => {
      engine.isMouseFiring = true;
    },
    () => {
      engine.isMouseFiring = false;
    }
  );
  const btnTouchRelease = document.getElementById('btn-touch-release');
  if (btnTouchRelease) {
    btnTouchRelease.addEventListener('click', () => engine.releaseControl());
  }

  // === PWA Service Worker Registration (Immediate, never missed after defer!) ===
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  }

  let deferredInstallPrompt = null;
  const btnInstallPwa = document.getElementById('btn-install-pwa');
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (btnInstallPwa && isStandalone) {
    btnInstallPwa.classList.add('hidden');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (btnInstallPwa) {
      btnInstallPwa.classList.remove('hidden');
      btnInstallPwa.textContent = '📲 一鍵安裝 App';
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (btnInstallPwa) btnInstallPwa.classList.add('hidden');
    ui.showToast('📲 已成功安裝《火柴人戰爭：二戰前線》至桌面！');
  });

  if (btnInstallPwa) {
    btnInstallPwa.addEventListener('click', async () => {
      engine.sound.playClick();
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
        }
      } else {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const isInApp = /Line|FBAN|FBAV|Instagram|MicroMessenger/i.test(navigator.userAgent);
        if (isInApp) {
          ui.showToast('⚠️ LINE / FB 內建瀏覽器無法安裝，請點選單「以 Chrome / Safari 開啟」後再安裝！');
        } else if (isIOS) {
          ui.showToast('📲 iPhone 請用 Safari 點底部「分享 ⬆️」→「加入主畫面」即可全螢幕安裝！');
        } else {
          ui.showToast('📲 請用 Chrome 開啟並點右上「⋮」→「加到主畫面 / 安裝應用程式」（首次需重整一次）');
        }
      }
    });
  }
})();
