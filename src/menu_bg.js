window.WWIIStick = window.WWIIStick || {};

/**
 * Full-Screen WWII War Room Tactical Sand-Table Map Backdrop (Z-index: 0)
 * Uses real geographic (longitude, latitude) coastline polygons for Europe,
 * Great Britain, Ireland, Scandinavia, Italy, Mediterranean islands, Anatolia,
 * Black Sea, and North Africa — pre-rendered to an offscreen cache for 60 FPS,
 * with live animated offensive arrows, stick-figure squads, radar & pulsing nodes.
 */
class MenuBackdrop {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.running = false;
    this.rafId = null;
    this.time = 0;
    this.lastTs = 0;
    this.focusedCampaignId = 1;

    // Smooth War Room Camera (pan & zoom in world-screen space)
    this.camZoom = 1.0;
    this.targetZoom = 1.0;
    this.camLon = 14.0;
    this.camLat = 47.0;
    this.targetLon = 14.0;
    this.targetLat = 47.0;
    this._camInited = false;
    this._cacheScale = 2;

    // Offscreen static map cache (rebuilt only on resize or when relief raster finishes loading)
    this._cacheCanvas = document.createElement('canvas');
    this._cacheCtx = this._cacheCanvas.getContext('2d');
    this._cacheDirty = true;

    // 2K Real Natural Earth 1:50m Shaded Relief Dark Vintage WWII Parchment Map
    this.mapImg = new Image();
    this.mapImg.onload = () => {
      this._cacheDirty = true;
    };
    this.mapImg.src = 'assets/maps/europe_parchment.jpg';

    // Geographic bounding box: Western Europe + Mediterranean + Eastern Front
    // Center viewport sits nicely between Left (280px) and Right (360px) panels
    this.bounds = {
      lonMin: -14,
      lonMax: 52,
      latMin: 27,
      latMax: 61,
    };

    // High-detail geographic coastline polygons [lon, lat]
    this.landPolygons = [
      // 1. Continental Europe + Iberia + France + Low Countries + Germany + Denmark + Poland + Italy + Balkans + Russia
      [
        [-9.5, 37.0], [-9.2, 38.7], [-9.0, 40.5], [-8.9, 42.0], [-9.3, 43.0], [-8.0, 43.6],
        [-5.0, 43.5], [-2.0, 43.3], [-1.5, 44.5], [-1.2, 46.2], [-2.5, 47.3], [-4.6, 48.0],
        [-4.8, 48.5], [-3.0, 48.8], [-1.8, 48.6], [-1.9, 49.7], [-1.2, 49.6], [-0.4, 49.3],
        [0.1, 49.5], [1.6, 50.9], [2.4, 51.05], [3.5, 51.5], [4.4, 52.2], [4.8, 53.0],
        [6.5, 53.5], [8.5, 53.9], [8.6, 55.2], [8.2, 56.8], [10.4, 57.7], [10.9, 56.2],
        [10.0, 54.4], [12.1, 54.1], [14.2, 53.9], [16.5, 54.5], [18.8, 54.4], [20.5, 54.9],
        [21.1, 56.0], [22.5, 57.7], [24.2, 57.0], [24.8, 59.4], [28.0, 59.8], [30.2, 60.0],
        [33.0, 62.5], [54.0, 62.5], [54.0, 44.0], [47.5, 45.5], [44.0, 44.0], [39.5, 43.5],
        [37.2, 45.1], [38.9, 47.1], [36.5, 46.9], [35.0, 46.2], [36.4, 45.3], [34.2, 44.4],
        [32.6, 45.4], [33.5, 46.1], [31.0, 46.5], [29.6, 45.3], [28.6, 44.0], [27.9, 42.5],
        [29.0, 41.2], [26.3, 40.5], [24.0, 40.7], [22.8, 40.5], [23.8, 38.0], [22.5, 36.7],
        [21.5, 37.5], [20.5, 39.2], [19.4, 40.8], [18.9, 42.1], [16.4, 43.5], [14.5, 45.2],
        [13.6, 45.7], [12.4, 45.4], [12.6, 44.0], [14.1, 42.5], [16.0, 41.9], [17.3, 41.0],
        [18.5, 40.1], [17.9, 39.9], [16.6, 40.3], [17.1, 39.0], [16.1, 38.0], [15.6, 38.2],
        [15.8, 39.8], [14.2, 40.8], [12.4, 41.8], [10.4, 43.8], [8.9, 44.4], [7.5, 43.8],
        [5.4, 43.3], [3.2, 42.5], [2.1, 41.3], [0.5, 40.6], [-0.4, 38.3], [-1.0, 37.6],
        [-3.0, 36.7], [-5.4, 36.0], [-7.4, 37.2],
      ],
      // 2. Great Britain (England, Wales, Scotland)
      [
        [-5.6, 50.1], [-3.5, 50.3], [-1.5, 50.7], [1.4, 51.1], [1.7, 52.5], [0.2, 53.1],
        [-0.1, 53.7], [-1.3, 55.0], [-2.1, 55.9], [-3.2, 56.0], [-1.8, 57.5], [-3.1, 58.6],
        [-5.0, 58.5], [-5.8, 57.4], [-5.5, 56.0], [-4.8, 55.0], [-3.4, 54.4], [-3.1, 53.4],
        [-4.7, 53.2], [-4.1, 52.3], [-5.2, 51.7], [-3.2, 51.4], [-4.5, 51.1],
      ],
      // 3. Ireland
      [
        [-9.8, 51.5], [-8.0, 51.8], [-6.2, 52.3], [-6.1, 53.4], [-5.5, 54.5], [-6.5, 55.2],
        [-8.3, 55.1], [-9.9, 54.1], [-10.0, 53.3], [-9.6, 52.5], [-10.3, 52.0],
      ],
      // 4. Scandinavia (Norway & Sweden)
      [
        [5.3, 59.0], [6.5, 58.1], [8.5, 58.3], [10.6, 59.1], [11.5, 58.2], [12.9, 55.4],
        [14.5, 55.5], [16.5, 56.5], [17.9, 59.3], [18.5, 60.5], [21.0, 62.5], [4.5, 62.5],
      ],
      // 5. Sicily
      [
        [12.5, 37.8], [14.0, 38.0], [15.6, 38.2], [15.1, 36.7], [13.5, 37.2],
      ],
      // 6. Sardinia
      [
        [8.3, 40.9], [9.6, 41.1], [9.7, 39.2], [8.5, 39.0],
      ],
      // 7. Corsica
      [
        [8.7, 42.5], [9.4, 42.9], [9.4, 41.4], [8.8, 41.6],
      ],
      // 8. Crete
      [
        [23.6, 35.5], [26.2, 35.3], [25.8, 35.0], [23.7, 35.2],
      ],
      // 9. Anatolia / Turkey & Levant
      [
        [26.2, 39.9], [29.0, 41.1], [32.5, 41.8], [36.5, 41.6], [41.5, 41.5], [45.0, 39.5],
        [45.0, 34.0], [36.0, 35.5], [35.8, 36.8], [32.8, 36.1], [29.5, 36.3], [27.3, 37.0],
        [26.7, 38.4],
      ],
      // 10. North Africa (Morocco, Algeria, Tunisia, Libya, Egypt)
      [
        [-14.0, 30.0], [-9.7, 30.5], [-9.2, 32.5], [-6.8, 34.0], [-5.8, 35.8], [-3.0, 35.2],
        [0.0, 35.9], [3.1, 36.8], [7.5, 37.0], [10.4, 37.2], [11.1, 36.9], [10.8, 35.0],
        [11.5, 33.2], [13.2, 32.9], [15.3, 32.3], [16.5, 31.1], [19.8, 30.8], [20.1, 32.1],
        [22.5, 32.8], [25.1, 31.6], [27.5, 31.3], [29.0, 30.9], [30.0, 31.2], [31.5, 31.5],
        [32.5, 31.2], [34.2, 31.3], [35.0, 26.0], [-14.0, 26.0],
      ],
    ];

    // Major European WWII Rivers [lon, lat]
    this.rivers = [
      // Seine
      [[4.5, 47.6], [3.5, 48.5], [2.35, 48.85], [1.1, 49.4], [0.1, 49.45]],
      // Rhine
      [[9.2, 46.8], [7.6, 47.6], [8.2, 49.0], [7.6, 50.3], [6.9, 51.0], [5.9, 51.95], [4.3, 52.0]],
      // Elbe
      [[15.5, 50.6], [13.7, 51.1], [12.0, 52.1], [10.0, 53.55], [8.7, 53.9]],
      // Vistula
      [[19.0, 49.8], [20.0, 50.1], [21.7, 51.4], [21.0, 52.25], [18.8, 53.2], [18.9, 54.35]],
      // Danube
      [[8.5, 48.0], [11.5, 48.8], [16.3, 48.2], [19.0, 47.5], [20.5, 44.8], [26.0, 44.0], [29.6, 45.2]],
      // Volga (Eastern Front)
      [[38.0, 56.5], [44.0, 56.3], [48.5, 54.0], [46.0, 51.5], [44.5, 48.7], [48.0, 46.3]],
    ];

    // Approximate 1944 Strategic Borders (dashed tactical lines)
    this.borders = [
      // France - Germany / Benelux
      [[2.5, 51.0], [4.2, 50.1], [5.8, 49.5], [7.6, 49.0], [7.6, 47.6]],
      // Germany - Poland
      [[14.2, 53.9], [14.7, 52.5], [14.9, 51.1], [18.5, 49.7]],
      // Eastern Front 1944 Line
      [[24.5, 57.0], [23.0, 54.0], [22.0, 51.5], [24.0, 48.5], [28.0, 46.0]],
    ];

    // Real-world (lon, lat) coordinates for all 15 WWII campaign nodes
    this.nodes = [
      { id: 1, name: 'NORMANDY', lon: -0.8, lat: 49.35, side: 'ally' },
      { id: 2, name: 'CAEN', lon: -0.35, lat: 49.18, side: 'ally' },
      { id: 3, name: 'ARDENNES', lon: 5.7, lat: 50.05, side: 'contested' },
      { id: 4, name: 'RHINE', lon: 7.25, lat: 50.58, side: 'contested' },
      { id: 5, name: 'BERLIN', lon: 13.4, lat: 52.52, side: 'axis' },
      { id: 6, name: 'EL ALAMEIN', lon: 28.95, lat: 30.85, side: 'contested' },
      { id: 7, name: 'STALINGRAD', lon: 44.5, lat: 48.7, side: 'axis' },
      { id: 8, name: 'WARSAW', lon: 21.0, lat: 52.23, side: 'contested' },
      { id: 9, name: 'ARNHEM', lon: 5.9, lat: 51.98, side: 'ally' },
      { id: 10, name: 'QUARANTINE', lon: 16.4, lat: 48.2, side: 'axis' },
      { id: 11, name: 'IWO JIMA (PAC)', lon: 46.5, lat: 33.5, side: 'axis' },
      { id: 12, name: 'LONDON', lon: -0.12, lat: 51.5, side: 'ally' },
      { id: 13, name: 'KURSK', lon: 36.18, lat: 51.73, side: 'axis' },
      { id: 14, name: 'MONTE CASSINO', lon: 13.82, lat: 41.49, side: 'contested' },
      { id: 15, name: 'DUNKIRK', lon: 2.38, lat: 51.04, side: 'ally' },
    ];

    // Authentic 1944 Fortified Frontlines (FEBA with defensive fortification teeth)
    this.frontlines = [
      // Siegfried Line (Westwall) along the Rhine
      {
        name: 'WESTWALL',
        side: 'axis',
        teethDir: -1, // facing West toward Allies
        pts: [[6.2, 51.8], [6.1, 50.8], [6.4, 49.8], [7.5, 49.0], [7.8, 47.6]],
      },
      // Gustav Line across Italy (Monte Cassino)
      {
        name: 'GUSTAV LINE',
        side: 'axis',
        teethDir: 1, // facing South
        pts: [[13.2, 41.2], [13.9, 41.55], [14.7, 42.1]],
      },
      // Eastern Front Vistula Line
      {
        name: 'VISTULA LINE',
        side: 'axis',
        teethDir: 1, // facing East
        pts: [[19.5, 54.4], [21.2, 52.8], [21.5, 51.3], [22.2, 49.8]],
      },
    ];

    // Geographic WWII General Staff Offensive Axes
    // type: 'main' (hollow tapered grease-pencil ribbon) | 'airborne' (dashed double-feather) | 'amphib' (amphibious assault)
    this.arrows = [
      { from: [-1.2, 50.8], cp: [-1.4, 50.1], to: [-0.8, 49.42], side: 'ally', type: 'amphib', op: 'OP. OVERLORD' },
      { from: [-0.1, 49.15], cp: [2.7, 49.05], to: [5.35, 49.92], side: 'ally', type: 'main', op: 'BREAKOUT' },
      { from: [3.2, 51.05], cp: [4.6, 51.65], to: [5.78, 51.96], side: 'ally', type: 'airborne', op: 'MARKET GARDEN' },
      { from: [7.5, 50.65], cp: [10.4, 51.8], to: [12.95, 52.45], side: 'ally', type: 'main', op: 'OP. PLUNDER' },
      { from: [11.2, 36.9], cp: [13.7, 38.8], to: [13.8, 41.15], side: 'ally', type: 'amphib', op: 'OP. AVALANCHE' },
      { from: [7.3, 50.45], cp: [6.5, 50.25], to: [5.95, 50.08], side: 'axis', type: 'main', op: '' },
      { from: [43.8, 48.8], cp: [39.8, 50.6], to: [36.5, 51.7], side: 'axis', type: 'main', op: '' },
      { from: [35.4, 51.75], cp: [28.4, 52.85], to: [21.5, 52.28], side: 'axis', type: 'main', op: 'OP. BAGRATION' },
      { from: [20.4, 52.22], cp: [17.0, 52.6], to: [13.9, 52.52], side: 'axis', type: 'main', op: 'BERLIN OFF.' },
    ];

    // Vintage WWII NATO Tactical Unit Counters placed along strategic flanks
    this.unitCounters = [
      { lon: 1.8, lat: 48.4, kind: 'arm', side: 'ally', echelon: 'XXX', label: '3RD ARMY' },
      { lon: 3.1, lat: 50.3, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '21ST AG' },
      { lon: 4.5, lat: 52.4, kind: 'abn', side: 'ally', echelon: 'XX', label: '101ST ABN' },
      { lon: 9.8, lat: 50.1, kind: 'arm', side: 'axis', echelon: 'XXX', label: '6. PZ' },
      { lon: 17.6, lat: 53.3, kind: 'inf', side: 'axis', echelon: 'XXXX', label: 'HG WEICHSEL' },
      { lon: 29.8, lat: 51.4, kind: 'arm', side: 'axis', echelon: 'XXXX', label: '1ST BEL. FRONT' },
      { lon: 12.2, lat: 40.3, kind: 'inf', side: 'ally', echelon: 'XXX', label: '5TH ARMY' },
    ];

    // Subtle floating war-room dust motes
    this.dust = Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: 0.003 + Math.random() * 0.006,
      vy: -0.002 + Math.random() * 0.005,
      r: 0.7 + Math.random() * 1.3,
      a: 0.12 + Math.random() * 0.22,
    }));
  }

  setFocusedCampaign(levelId, zoomIn = false) {
    this.focusedCampaignId = Number(levelId) || 1;
    const node = this.nodes.find((n) => n.id === this.focusedCampaignId);
    if (node) {
      this.targetLon = node.lon;
      this.targetLat = node.lat;
      if (zoomIn) {
        this.targetZoom = 2.25;
      }
    }
  }

  resetZoom() {
    this.targetLon = 14.0;
    this.targetLat = 47.0;
    this.targetZoom = 1.0;
  }

  isZoomedIn() {
    return this.targetZoom > 1.15;
  }

  /**
   * Mercator-adjusted projection mapping (lon, lat) into the full screen,
   * centered gently toward the visible window between Left (280px) & Right (360px) panels.
   */
  project(lon, lat, w, h) {
    const { lonMin, lonMax, latMin, latMax } = this.bounds;
    const mercY = (deg) => Math.log(Math.tan(Math.PI / 4 + (deg * Math.PI) / 360));
    const yMin = mercY(latMin);
    const yMax = mercY(latMax);

    const nx = (lon - lonMin) / (lonMax - lonMin);
    const ny = 1 - (mercY(lat) - yMin) / (yMax - yMin);
    return [nx * w, ny * h];
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    this.lastTs = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTs) / 1000);
      this.lastTs = now;
      this.time += dt;
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    const s = this._cacheScale || 2;
    this._cacheCanvas.width = Math.max(1, Math.floor(this.canvas.width * s));
    this._cacheCanvas.height = Math.max(1, Math.floor(this.canvas.height * s));
    this._cacheDirty = true;
  }

  /**
   * Pre-render the detailed European geography, bathymetry, rivers, borders,
   * Alpine contours, lat/lon graticule, and compass rose once per resize.
   */
  rebuildMapCache() {
    const ctx = this._cacheCtx;
    const s = this._cacheScale || 2;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!w || !h) return;
    ctx.save();
    ctx.setTransform(s, 0, 0, s, 0, 0);

    // 1. Real 2K Natural Earth Shaded Relief Dark Vintage WWII Parchment Base
    if (this.mapImg && this.mapImg.complete && this.mapImg.naturalWidth > 0) {
      ctx.drawImage(this.mapImg, 0, 0, w, h);
    } else {
      const sea = ctx.createRadialGradient(w * 0.48, h * 0.48, Math.min(w, h) * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      sea.addColorStop(0, '#1e1b16');
      sea.addColorStop(0.55, '#151310');
      sea.addColorStop(1, '#0c0b09');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Subtle Warm Vintage Parchment Desk-Lamp Patina
    const patina = ctx.createRadialGradient(w * 0.46, h * 0.48, w * 0.06, w * 0.48, h * 0.5, w * 0.65);
    patina.addColorStop(0, 'rgba(212, 168, 84, 0.07)');
    patina.addColorStop(0.65, 'rgba(28, 22, 14, 0.08)');
    patina.addColorStop(1, 'rgba(8, 7, 5, 0.42)');
    ctx.fillStyle = patina;
    ctx.fillRect(0, 0, w, h);

    // 3. Vintage Military Chart Lat/Lon Graticule (every 5 degrees)
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let lon = -10; lon <= 50; lon += 5) {
      const [x0, y0] = this.project(lon, this.bounds.latMin, w, h);
      const [x1, y1] = this.project(lon, this.bounds.latMax, w, h);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    for (let lat = 30; lat <= 60; lat += 5) {
      const [x0, y0] = this.project(this.bounds.lonMin, lat, w, h);
      const [x1, y1] = this.project(this.bounds.lonMax, lat, w, h);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();

    // Graticule degree labels
    ctx.fillStyle = 'rgba(218, 186, 108, 0.34)';
    ctx.font = '600 9px monospace';
    for (let lon = -10; lon <= 45; lon += 10) {
      const [gx] = this.project(lon, 59, w, h);
      if (gx > 290 && gx < w - 370) {
        const lbl = lon === 0 ? '0°' : lon < 0 ? `${Math.abs(lon)}°W` : `${lon}°E`;
        ctx.fillText(lbl, gx + 4, 74);
      }
    }
    for (let lat = 35; lat <= 55; lat += 10) {
      const [, gy] = this.project(0, lat, w, h);
      ctx.fillText(`${lat}°N`, 292, gy - 4);
    }
    ctx.restore();

    // 4. Major European Strategic Rivers (subtle vintage ink-blue)
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 165, 178, 0.28)';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const rv of this.rivers) {
      ctx.beginPath();
      rv.forEach(([lon, lat], i) => {
        const [x, y] = this.project(lon, lat, w, h);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    ctx.restore();

    // 5. 1944 Strategic Borders (Dashed antique brass)
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (const bd of this.borders) {
      ctx.beginPath();
      bd.forEach(([lon, lat], i) => {
        const [x, y] = this.project(lon, lat, w, h);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    ctx.restore();

    // 6. Geographic Sea Watermarks
    ctx.save();
    ctx.fillStyle = 'rgba(218, 198, 152, 0.22)';
    ctx.font = '700 10px monospace';
    const watermarks = [
      { txt: 'NORTH SEA', lon: 2.8, lat: 55.6 },
      { txt: 'ENGLISH CHANNEL', lon: -2.8, lat: 49.9 },
      { txt: 'BAY OF BISCAY', lon: -5.5, lat: 45.2 },
      { txt: 'MEDITERRANEAN SEA', lon: 15.5, lat: 35.0 },
      { txt: 'BLACK SEA', lon: 33.5, lat: 43.2 },
    ];
    for (const wm of watermarks) {
      const [wx, wy] = this.project(wm.lon, wm.lat, w, h);
      ctx.fillText(wm.txt, wx - 36, wy);
    }
    ctx.restore();

    // 7. Vintage Military Compass Rose (Bay of Biscay)
    this.drawCompassRose(ctx, ...this.project(-7.2, 46.8, w, h), 24);

    ctx.restore();
    this._cacheDirty = false;
  }

  drawCompassRose(ctx, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
    ctx.fillStyle = 'rgba(212, 175, 55, 0.26)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // 4-point star
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(4, -4);
    ctx.lineTo(r * 1.05, 0);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, r * 1.05);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-r * 1.05, 0);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.stroke();

    // North arrow highlight
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(3.5, -3.5);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.font = '800 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -r - 6);
    ctx.restore();
  }

  render() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const t = this.time;

    if (this._cacheDirty) {
      this.rebuildMapCache();
    }

    // Smooth camera pan & zoom interpolation
    const dt = 0.016;
    const ease = 1 - Math.exp(-5.2 * dt);
    if (!this._camInited) {
      this.camLon = this.targetLon;
      this.camLat = this.targetLat;
      this.camZoom = this.targetZoom;
      this._camInited = true;
    } else {
      this.camLon += (this.targetLon - this.camLon) * ease;
      this.camLat += (this.targetLat - this.camLat) * ease;
      this.camZoom += (this.targetZoom - this.camZoom) * ease;
    }

    // Fill outer margin background so panning near map edges stays seamless dark ocean
    ctx.fillStyle = '#090b0c';
    ctx.fillRect(0, 0, w, h);

    // Compute center of the open War Room viewport (between Left 280px & Right 360px panels)
    const viewCx = w > 900 ? (280 + (w - 360)) * 0.5 : w * 0.5;
    const viewCy = h * 0.5;
    const [focusX, focusY] = this.project(this.camLon, this.camLat, w, h);
    const blend = Math.max(0, Math.min(1, (this.camZoom - 1) / 0.8));
    const pivotX = w * 0.5 * (1 - blend) + focusX * blend;
    const pivotY = h * 0.5 * (1 - blend) + focusY * blend;
    const destX = w * 0.5 * (1 - blend) + viewCx * blend;
    const destY = h * 0.5 * (1 - blend) + viewCy * blend;

    ctx.save();
    ctx.translate(destX, destY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-pivotX, -pivotY);

    // 1. Blit pre-rendered 2x sharp European theater chart
    ctx.drawImage(this._cacheCanvas, 0, 0, w, h);

    // 2. Fortified Defensive Frontlines (FEBA with trench teeth)
    this.drawFortifiedFrontlines(ctx, w, h);

    // 3. Authentic WWII General Staff Tapered Ribbon & Airborne Offensive Arrows + Op Stamps
    this.drawOffensiveArrows(ctx, w, h, t);

    // 4. Vintage WWII NATO Tactical Unit Counters
    this.drawNatoCounters(ctx, w, h);

    // 5. Pulsing Strategic Stronghold Nodes & Focused Target Reticle
    this.drawStrategicNodes(ctx, w, h, t);

    ctx.restore();

    // 5. Screen-space Radar Sweep & Floating Dust
    this.drawRadarAndDust(ctx, w, h, t);

    // 6. Edge Vignette
    const vig = ctx.createRadialGradient(viewCx, viewCy, w * 0.18, viewCx, viewCy, w * 0.76);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 7, 8, 0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  drawFortifiedFrontlines(ctx, w, h) {
    ctx.save();
    const inv = 1 / Math.max(1, Math.pow(this.camZoom, 0.72));
    for (const fl of this.frontlines) {
      const pts = fl.pts.map(([lon, lat]) => this.project(lon, lat, w, h));
      if (pts.length < 2) continue;

      // Soft grease-pencil under-smudge
      ctx.strokeStyle = 'rgba(185, 56, 48, 0.16)';
      ctx.lineWidth = 6 * inv;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      // Main fortified line trace
      ctx.strokeStyle = 'rgba(205, 86, 72, 0.62)';
      ctx.lineWidth = 1.45 * inv;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      // Defensive fortification teeth (perpendicular semicircular/square bastions facing enemy)
      const stepPx = 11 * inv;
      const toothLen = 3.8 * inv;
      ctx.fillStyle = 'rgba(205, 86, 72, 0.55)';
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const dx = x1 - x0;
        const dy = y1 - y0;
        const segLen = Math.hypot(dx, dy);
        if (segLen < 1) continue;
        const ux = dx / segLen;
        const uy = dy / segLen;
        const nx = -uy * fl.teethDir;
        const ny = ux * fl.teethDir;

        for (let d = stepPx * 0.5; d < segLen - stepPx * 0.3; d += stepPx) {
          const mx = x0 + ux * d;
          const my = y0 + uy * d;
          ctx.beginPath();
          ctx.moveTo(mx - ux * 2.2 * inv, my - uy * 2.2 * inv);
          ctx.lineTo(mx + nx * toothLen, my + ny * toothLen);
          ctx.lineTo(mx + ux * 2.2 * inv, my + uy * 2.2 * inv);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  drawOffensiveArrows(ctx, w, h, t) {
    ctx.save();
    const inv = 1 / Math.max(1, Math.pow(this.camZoom, 0.72));

    const quadPt = (fx, fy, cx, cy, tx, ty, u) => {
      const m = 1 - u;
      return [m * m * fx + 2 * m * u * cx + u * u * tx, m * m * fy + 2 * m * u * cy + u * u * ty];
    };
    const quadTan = (fx, fy, cx, cy, tx, ty, u) => {
      const m = 1 - u;
      const dx = 2 * m * (cx - fx) + 2 * u * (tx - cx);
      const dy = 2 * m * (cy - fy) + 2 * u * (ty - cy);
      const len = Math.hypot(dx, dy) || 1;
      return [dx / len, dy / len];
    };

    for (let i = 0; i < this.arrows.length; i++) {
      const a = this.arrows[i];
      const [fx, fy] = this.project(a.from[0], a.from[1], w, h);
      const [cx, cy] = this.project(a.cp[0], a.cp[1], w, h);
      const [tx, ty] = this.project(a.to[0], a.to[1], w, h);

      const isAlly = a.side === 'ally';
      const inkStroke = isAlly ? 'rgba(92, 162, 232, 0.78)' : 'rgba(218, 86, 78, 0.76)';
      const inkFill = isAlly ? 'rgba(72, 142, 214, 0.17)' : 'rgba(205, 68, 60, 0.16)';
      const inkSmudge = isAlly ? 'rgba(72, 142, 214, 0.11)' : 'rgba(205, 68, 60, 0.11)';
      const inkPulse = isAlly ? 'rgba(147, 206, 255, 0.65)' : 'rgba(252, 146, 138, 0.6)';

      if (a.type === 'main') {
        // 1. Hollow Tapered WWII General Staff Ribbon Arrow (wide tail -> tapered neck -> flared arrowhead)
        const steps = 20;
        const neckU = 0.84;
        const leftPts = [];
        const rightPts = [];
        for (let s = 0; s <= steps; s++) {
          const u = (s / steps) * neckU;
          const [px, py] = quadPt(fx, fy, cx, cy, tx, ty, u);
          const [ux, uy] = quadTan(fx, fy, cx, cy, tx, ty, u);
          const nx = -uy;
          const ny = ux;
          const halfW = (6.6 - 3.0 * (s / steps)) * inv;
          leftPts.push([px + nx * halfW, py + ny * halfW]);
          rightPts.push([px - nx * halfW, py - ny * halfW]);
        }

        // Arrowhead wings at neckU
        const [nx0, ny0] = quadPt(fx, fy, cx, cy, tx, ty, neckU);
        const [uxTip, uyTip] = quadTan(fx, fy, cx, cy, tx, ty, 0.94);
        const pnx = -uyTip;
        const pny = uxTip;
        const wingW = 8.4 * inv;
        const leftWing = [nx0 + pnx * wingW, ny0 + pny * wingW];
        const rightWing = [nx0 - pnx * wingW, ny0 - pny * wingW];

        const traceRibbon = () => {
          ctx.beginPath();
          ctx.moveTo(leftPts[0][0], leftPts[0][1]);
          for (let s = 1; s < leftPts.length; s++) ctx.lineTo(leftPts[s][0], leftPts[s][1]);
          ctx.lineTo(leftWing[0], leftWing[1]);
          ctx.lineTo(tx, ty);
          ctx.lineTo(rightWing[0], rightWing[1]);
          for (let s = rightPts.length - 1; s >= 0; s--) ctx.lineTo(rightPts[s][0], rightPts[s][1]);
          ctx.closePath();
        };

        // Grease-pencil outer halo smudge
        traceRibbon();
        ctx.strokeStyle = inkSmudge;
        ctx.lineWidth = 4.5 * inv;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Translucent vintage ink interior + crisp double-edge contour
        traceRibbon();
        ctx.fillStyle = inkFill;
        ctx.fill();
        ctx.strokeStyle = inkStroke;
        ctx.lineWidth = 1.25 * inv;
        ctx.stroke();

        // Subtle flowing tactical chevron pulse inside ribbon
        const pulseU = ((t * 0.22 + i * 0.31) % 1) * (neckU - 0.08) + 0.06;
        const [px, py] = quadPt(fx, fy, cx, cy, tx, ty, pulseU);
        const [ux, uy] = quadTan(fx, fy, cx, cy, tx, ty, pulseU);
        const cnx = -uy;
        const cny = ux;
        const cw = 3.2 * inv;
        ctx.strokeStyle = inkPulse;
        ctx.lineWidth = 1.3 * inv;
        ctx.beginPath();
        ctx.moveTo(px - ux * cw + cnx * cw, py - uy * cw + cny * cw);
        ctx.lineTo(px + ux * cw * 0.8, py + uy * cw * 0.8);
        ctx.lineTo(px - ux * cw - cnx * cw, py - uy * cw - cny * cw);
        ctx.stroke();
      } else {
        // 2. Airborne / Amphibious Secondary Effort: Short military dash + double-feathered arrowhead
        ctx.strokeStyle = inkSmudge;
        ctx.lineWidth = 5 * inv;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(cx, cy, tx, ty);
        ctx.stroke();

        ctx.setLineDash([5.5 * inv, 4.5 * inv]);
        ctx.lineDashOffset = -t * 14 * inv;
        ctx.strokeStyle = inkStroke;
        ctx.lineWidth = 1.75 * inv;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(cx, cy, tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Double-feathered open V arrowhead (authentic airborne/assault symbol)
        const ang = Math.atan2(ty - cy, tx - cx);
        for (let k = 0; k < 2; k++) {
          const back = k * 5.2 * inv;
          const bx = tx - Math.cos(ang) * back;
          const by = ty - Math.sin(ang) * back;
          const len = (8.2 - k * 1.4) * inv;
          ctx.beginPath();
          ctx.moveTo(bx - Math.cos(ang - 0.5) * len, by - Math.sin(ang - 0.5) * len);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx - Math.cos(ang + 0.5) * len, by - Math.sin(ang + 0.5) * len);
          ctx.stroke();
        }
      }

      // 3. Angled Stencil Operation Code Label printed beside curve midpoint
      if (a.op) {
        const [mx, my] = quadPt(fx, fy, cx, cy, tx, ty, 0.5);
        const [ux, uy] = quadTan(fx, fy, cx, cy, tx, ty, 0.5);
        let rot = Math.atan2(uy, ux);
        if (rot > Math.PI / 2 || rot < -Math.PI / 2) rot += Math.PI;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(rot);
        ctx.font = `700 ${(7.5 * inv).toFixed(1)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isAlly ? 'rgba(182, 214, 245, 0.62)' : 'rgba(238, 178, 168, 0.62)';
        ctx.fillText(a.op, 0, -9.5 * inv);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  drawNatoCounters(ctx, w, h) {
    ctx.save();
    const inv = 1 / Math.max(1, Math.pow(this.camZoom, 0.72));
    const bw = 18 * inv;
    const bh = 11.5 * inv;

    for (const c of this.unitCounters) {
      const [x, y] = this.project(c.lon, c.lat, w, h);
      const isAlly = c.side === 'ally';
      const stroke = isAlly ? 'rgba(116, 180, 242, 0.82)' : 'rgba(226, 98, 88, 0.82)';

      ctx.save();
      ctx.translate(x, y);

      // Echelon pips above NATO box (XXX = Corps, XXXX = Army, XX = Division)
      ctx.fillStyle = stroke;
      ctx.font = `800 ${(6.2 * inv).toFixed(1)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(c.echelon, 0, -bh * 0.5 - 2.2 * inv);

      // Vintage dark parchment unit counter rectangle
      ctx.fillStyle = 'rgba(16, 15, 13, 0.82)';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.1 * inv;
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

      // Internal NATO tactical symbol
      ctx.beginPath();
      if (c.kind === 'inf') {
        // Infantry crossed straps X
        ctx.moveTo(-bw / 2, -bh / 2);
        ctx.lineTo(bw / 2, bh / 2);
        ctx.moveTo(bw / 2, -bh / 2);
        ctx.lineTo(-bw / 2, bh / 2);
      } else if (c.kind === 'arm') {
        // Armor tank-track oval
        ctx.ellipse(0, 0, bw * 0.3, bh * 0.28, 0, 0, Math.PI * 2);
      } else if (c.kind === 'abn') {
        // Airborne X + seagull wings at bottom
        ctx.moveTo(-bw / 2, -bh / 2);
        ctx.lineTo(bw / 2, bh / 2);
        ctx.moveTo(bw / 2, -bh / 2);
        ctx.lineTo(-bw / 2, bh / 2);
        ctx.moveTo(-bw * 0.28, bh * 0.22);
        ctx.quadraticCurveTo(-bw * 0.14, 0, 0, bh * 0.22);
        ctx.quadraticCurveTo(bw * 0.14, 0, bw * 0.28, bh * 0.22);
      }
      ctx.stroke();

      // Unit designation label beneath counter
      ctx.fillStyle = 'rgba(232, 224, 202, 0.72)';
      ctx.font = `700 ${(6.8 * inv).toFixed(1)}px monospace`;
      ctx.fillText(c.label, 0, bh * 0.5 + 8.5 * inv);

      ctx.restore();
    }
    ctx.restore();
  }

  drawMiniStickman(ctx, x, y, dir, phase, color) {
    const stride = Math.sin(phase) * 3.1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.arc(0, -10, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(0, -2);
    ctx.moveTo(0, -2);
    ctx.lineTo(stride, 3.5);
    ctx.moveTo(0, -2);
    ctx.lineTo(-stride, 3.5);
    ctx.moveTo(-1, -5.5);
    ctx.lineTo(6.2, -6.2);
    ctx.stroke();
    ctx.restore();
  }

  drawStrategicNodes(ctx, w, h, t) {
    ctx.save();
    const inv = 1 / Math.max(1, Math.pow(this.camZoom, 0.72));
    ctx.font = `700 ${(9.5 * inv).toFixed(1)}px monospace`;
    for (const n of this.nodes) {
      const [nx, ny] = this.project(n.lon, n.lat, w, h);
      const isFocused = n.id === this.focusedCampaignId;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + n.id * 0.85);

      const dotColor = isFocused
        ? '#facc15'
        : n.side === 'ally'
        ? '#60a5fa'
        : n.side === 'axis'
        ? '#f87171'
        : '#d4af37';

      // Pulsing outer ring
      ctx.strokeStyle = dotColor;
      ctx.globalAlpha = isFocused ? 0.92 : 0.26 + pulse * 0.25;
      ctx.lineWidth = (isFocused ? 1.6 : 1) * inv;
      ctx.beginPath();
      ctx.arc(nx, ny, ((isFocused ? 12 : 4.5) + pulse * (isFocused ? 8 : 4.5)) * inv, 0, Math.PI * 2);
      ctx.stroke();

      // Focused target crosshair
      if (isFocused) {
        ctx.globalAlpha = 0.96;
        ctx.beginPath();
        ctx.moveTo(nx - 19 * inv, ny);
        ctx.lineTo(nx - 9 * inv, ny);
        ctx.moveTo(nx + 9 * inv, ny);
        ctx.lineTo(nx + 19 * inv, ny);
        ctx.moveTo(nx, ny - 19 * inv);
        ctx.lineTo(nx, ny - 9 * inv);
        ctx.moveTo(nx, ny + 9 * inv);
        ctx.lineTo(nx, ny + 19 * inv);
        ctx.stroke();
      }

      // Stronghold dot
      ctx.globalAlpha = isFocused ? 1 : 0.82;
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(nx, ny, (isFocused ? 4.2 : 2.6) * inv, 0, Math.PI * 2);
      ctx.fill();

      // Readable callout label
      if (isFocused || this.camZoom > 1.35 || n.id <= 5 || n.id === 7 || n.id === 8 || n.id === 12 || n.id === 14) {
        ctx.globalAlpha = isFocused ? 1 : 0.65;
        ctx.fillStyle = isFocused ? '#fef08a' : '#dfd9c7';
        ctx.fillText(n.name, nx + 8 * inv, ny + 3 * inv);
      }
    }
    ctx.restore();
  }

  drawRadarAndDust(ctx, w, h, t) {
    ctx.save();
    const [cx, cy] = this.project(10.0, 49.0, w, h);
    const r = Math.min(w, h) * 0.38;
    const ang = (t * 0.32) % (Math.PI * 2);
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const sweep = ctx.createLinearGradient(0, 0, r, 0);
    sweep.addColorStop(0, 'rgba(212, 175, 55, 0.08)');
    sweep.addColorStop(1, 'rgba(212, 175, 55, 0)');
    ctx.fillStyle = sweep;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, -0.18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    for (const d of this.dust) {
      const dx = ((d.x + t * d.vx) % 1) * w;
      const dy = ((d.y + t * d.vy + 1) % 1) * h;
      ctx.fillStyle = `rgba(212, 175, 55, ${d.a})`;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

window.WWIIStick.MenuBackdrop = MenuBackdrop;
