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

    // 2K Real Natural Earth 1:50m Shaded Relief Dark Vintage WWII Parchment Maps (Dual Theater)
    this.theater = 'europe';
    this.mapImgs = {
      europe: new Image(),
      china: new Image(),
    };
    this.mapImgs.europe.onload = () => {
      if (this.theater === 'europe') this._cacheDirty = true;
    };
    this.mapImgs.china.onload = () => {
      if (this.theater === 'china') this._cacheDirty = true;
    };
    this.mapImgs.europe.src = 'assets/maps/europe_parchment.jpg';
    this.mapImgs.china.src = 'assets/maps/china_parchment.jpg';
    this.mapImg = this.mapImgs.europe;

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

    // 15 Bespoke Animated Per-Battle WWII General Staff Tactical Plans
    // Triggered automatically whenever the commander clicks a campaign in the sidebar / timeline
    this.campaignPlans = {
      // 01: Normandy D-Day — Twin Amphibious Beachhead Landings + 101st Airborne Drop + Atlantic Wall
      1: {
        zoom: 2.85,
        title: 'OP. OVERLORD • D-DAY',
        frontlines: [
          { side: 'axis', teethDir: -1, delay: 0.1, dur: 0.7, pts: [[-1.9, 49.55], [-1.1, 49.38], [-0.3, 49.3], [0.25, 49.42]] },
        ],
        zones: [
          { lon: -1.35, lat: 49.32, r: 16, side: 'ally', label: 'DZ 101ST', delay: 0.45 },
          { lon: -0.85, lat: 49.36, r: 14, side: 'ally', label: 'OMAHA', delay: 0.9 },
        ],
        arrows: [
          { from: [-1.45, 50.55], cp: [-1.55, 49.9], to: [-1.35, 49.38], side: 'ally', type: 'airborne', op: '101ST ABN', delay: 0.35, dur: 1.0 },
          { from: [-0.95, 50.65], cp: [-0.92, 49.95], to: [-0.82, 49.38], side: 'ally', type: 'amphib', op: 'OMAHA', delay: 0.65, dur: 1.1 },
          { from: [-0.15, 50.6], cp: [-0.22, 49.95], to: [-0.35, 49.32], side: 'ally', type: 'amphib', op: 'GOLD / SWORD', delay: 0.95, dur: 1.1 },
          { from: [-0.82, 49.35], cp: [-0.55, 48.9], to: [-0.15, 48.75], side: 'ally', type: 'main', op: 'OP. COBRA', delay: 1.45, dur: 1.1 },
        ],
        counters: [
          { lon: -1.5, lat: 49.05, kind: 'abn', side: 'ally', echelon: 'XX', label: '101ST ABN', delay: 0.5 },
          { lon: -0.65, lat: 49.7, kind: 'inf', side: 'ally', echelon: 'XXX', label: 'V CORPS', delay: 0.85 },
          { lon: -0.35, lat: 48.95, kind: 'arm', side: 'axis', echelon: 'XX', label: '21. PZ', delay: 1.1 },
        ],
      },
      // 02: Caen — Operation Charnwood & Goodwood Twin Pincer Encirclement
      2: {
        zoom: 2.95,
        title: 'OP. GOODWOOD • CAEN',
        frontlines: [
          { side: 'axis', teethDir: -1, delay: 0.1, dur: 0.65, pts: [[-1.1, 49.25], [-0.45, 49.2], [0.2, 49.12]] },
        ],
        zones: [
          { lon: -0.35, lat: 49.18, r: 17, side: 'axis', label: 'CAEN POCKET', delay: 0.5 },
        ],
        arrows: [
          { from: [-0.9, 49.45], cp: [-0.85, 49.15], to: [-0.48, 49.02], side: 'ally', type: 'main', op: 'OP. EPSOM', delay: 0.45, dur: 1.1 },
          { from: [0.05, 49.45], cp: [0.18, 49.22], to: [-0.12, 48.98], side: 'ally', type: 'main', op: 'OP. GOODWOOD', delay: 0.85, dur: 1.15 },
          { from: [-0.4, 48.8], cp: [-0.38, 48.96], to: [-0.36, 49.1], side: 'axis', type: 'main', op: '12. SS-PZ', delay: 1.3, dur: 0.9 },
        ],
        counters: [
          { lon: -0.95, lat: 49.5, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '2ND ARMY', delay: 0.4 },
          { lon: 0.25, lat: 49.38, kind: 'arm', side: 'ally', echelon: 'XXX', label: 'VIII CORPS', delay: 0.75 },
          { lon: -0.35, lat: 48.72, kind: 'arm', side: 'axis', echelon: 'XXX', label: 'I SS-PZ', delay: 1.05 },
        ],
      },
      // 03: Ardennes — Battle of the Bulge Panzer Thrust + Bastogne Pocket + Patton 3rd Army Relief
      3: {
        zoom: 2.85,
        title: 'WACHT AM RHEIN • BULGE',
        frontlines: [
          { side: 'ally', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[5.8, 50.7], [5.4, 50.1], [5.9, 49.55]] },
        ],
        zones: [
          { lon: 5.72, lat: 50.0, r: 16, side: 'ally', label: 'BASTOGNE', delay: 0.65 },
        ],
        arrows: [
          { from: [6.85, 50.35], cp: [6.15, 50.3], to: [5.25, 50.25], side: 'axis', type: 'main', op: '6. PZ ARMY', delay: 0.35, dur: 1.15 },
          { from: [6.75, 49.95], cp: [6.05, 49.98], to: [5.15, 49.95], side: 'axis', type: 'main', op: '5. PZ ARMY', delay: 0.65, dur: 1.15 },
          { from: [5.75, 49.05], cp: [5.72, 49.5], to: [5.72, 49.9], side: 'ally', type: 'main', op: '3RD ARMY RELIEF', delay: 1.35, dur: 1.15 },
        ],
        counters: [
          { lon: 7.1, lat: 50.2, kind: 'arm', side: 'axis', echelon: 'XXXX', label: '5. & 6. PZ', delay: 0.35 },
          { lon: 5.72, lat: 50.02, kind: 'abn', side: 'ally', echelon: 'XX', label: '101ST ABN', delay: 0.7 },
          { lon: 5.75, lat: 48.92, kind: 'arm', side: 'ally', echelon: 'XXXX', label: '3RD ARMY', delay: 1.2 },
        ],
      },
      // 04: Rhine Crossing — Operation Plunder & Remagen Bridgehead Breakout
      4: {
        zoom: 2.75,
        title: 'OP. PLUNDER • RHINE',
        frontlines: [
          { side: 'axis', teethDir: -1, delay: 0.1, dur: 0.7, pts: [[6.4, 51.7], [7.0, 50.9], [7.5, 50.1], [8.1, 49.3]] },
        ],
        zones: [
          { lon: 7.24, lat: 50.58, r: 15, side: 'ally', label: 'REMAGEN', delay: 0.5 },
        ],
        arrows: [
          { from: [5.9, 51.3], cp: [6.8, 51.55], to: [7.9, 51.65], side: 'ally', type: 'airborne', op: 'OP. VARSITY', delay: 0.45, dur: 1.05 },
          { from: [6.4, 50.55], cp: [7.2, 50.58], to: [8.45, 50.85], side: 'ally', type: 'main', op: 'REMAGEN', delay: 0.75, dur: 1.15 },
          { from: [6.8, 49.7], cp: [7.8, 49.9], to: [9.0, 50.25], side: 'ally', type: 'main', op: 'RUHR PINCER', delay: 1.15, dur: 1.15 },
        ],
        counters: [
          { lon: 6.1, lat: 50.5, kind: 'arm', side: 'ally', echelon: 'XX', label: '9TH ARMD', delay: 0.4 },
          { lon: 8.2, lat: 51.1, kind: 'inf', side: 'axis', echelon: 'XXXX', label: 'HG B', delay: 0.85 },
        ],
      },
      // 05: Berlin Final Assault — Converging Zhukov, Konev & Western Pincers
      5: {
        zoom: 2.65,
        title: 'BERLIN STRATEGIC OFF.',
        frontlines: [
          { side: 'axis', teethDir: 1, delay: 0.1, dur: 0.65, pts: [[14.3, 53.4], [14.6, 52.5], [14.7, 51.6]] },
        ],
        zones: [
          { lon: 13.4, lat: 52.52, r: 22, side: 'axis', label: 'FESTUNG BERLIN', delay: 0.4 },
        ],
        arrows: [
          { from: [15.4, 52.75], cp: [14.5, 52.85], to: [13.55, 52.6], side: 'axis', type: 'main', op: '1ST BEL. FRONT', delay: 0.45, dur: 1.15 },
          { from: [15.2, 51.75], cp: [14.2, 52.0], to: [13.45, 52.42], side: 'axis', type: 'main', op: '1ST UKR. FRONT', delay: 0.75, dur: 1.15 },
          { from: [10.6, 52.1], cp: [11.8, 52.35], to: [12.9, 52.48], side: 'ally', type: 'main', op: 'ELBE ADVANCE', delay: 1.1, dur: 1.15 },
        ],
        counters: [
          { lon: 15.8, lat: 52.85, kind: 'arm', side: 'axis', echelon: 'XXXX', label: 'ZHUKOV', delay: 0.4 },
          { lon: 15.5, lat: 51.65, kind: 'arm', side: 'axis', echelon: 'XXXX', label: 'KONEV', delay: 0.7 },
          { lon: 10.2, lat: 52.0, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '9TH ARMY', delay: 1.0 },
        ],
      },
      // 06: El Alamein — Operation Supercharge Desert Armor Breakthrough
      6: {
        zoom: 2.55,
        title: 'OP. SUPERCHARGE',
        frontlines: [
          { side: 'axis', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[28.85, 31.1], [28.6, 30.5], [28.4, 29.9]] },
        ],
        zones: [
          { lon: 28.95, lat: 30.85, r: 18, side: 'contested', label: 'EL ALAMEIN', delay: 0.45 },
        ],
        arrows: [
          { from: [30.2, 31.05], cp: [29.4, 31.12], to: [27.9, 31.18], side: 'ally', type: 'main', op: '8TH ARMY NORTH', delay: 0.45, dur: 1.2 },
          { from: [30.0, 30.25], cp: [29.2, 30.45], to: [28.1, 30.65], side: 'ally', type: 'main', op: 'X CORPS ARMOR', delay: 0.85, dur: 1.15 },
          { from: [27.6, 31.0], cp: [28.2, 30.85], to: [28.7, 30.82], side: 'axis', type: 'main', op: 'AFRIKA KORPS', delay: 1.25, dur: 0.95 },
        ],
        counters: [
          { lon: 30.5, lat: 30.85, kind: 'arm', side: 'ally', echelon: 'XXXX', label: '8TH ARMY', delay: 0.4 },
          { lon: 27.3, lat: 31.1, kind: 'arm', side: 'axis', echelon: 'XXX', label: 'DAK', delay: 0.85 },
        ],
      },
      // 07: Stalingrad — Operation Uranus Twin Pincer Encirclement
      7: {
        zoom: 2.45,
        title: 'OP. URANUS • VOLGA',
        frontlines: [
          { side: 'axis', teethDir: 1, delay: 0.1, dur: 0.65, pts: [[44.2, 49.4], [44.5, 48.7], [44.2, 48.0]] },
        ],
        zones: [
          { lon: 44.3, lat: 48.72, r: 21, side: 'axis', label: '6. ARMEE KESSEL', delay: 0.5 },
        ],
        arrows: [
          { from: [43.0, 49.8], cp: [42.6, 49.1], to: [43.55, 48.68], side: 'ally', type: 'main', op: 'SW FRONT PINCER', delay: 0.45, dur: 1.2 },
          { from: [44.9, 47.6], cp: [43.8, 47.9], to: [43.6, 48.62], side: 'ally', type: 'main', op: 'STALINGRAD FRONT', delay: 0.85, dur: 1.2 },
        ],
        counters: [
          { lon: 42.6, lat: 49.95, kind: 'arm', side: 'ally', echelon: 'XXXX', label: '5TH TANK', delay: 0.4 },
          { lon: 44.5, lat: 48.72, kind: 'inf', side: 'axis', echelon: 'XXXX', label: '6. ARMEE', delay: 0.75 },
        ],
      },
      // 08: Warsaw Uprising — Urban Resistance Pocket & Vistula Bridgehead
      8: {
        zoom: 2.75,
        title: 'OP. TEMPEST • WARSAW',
        frontlines: [
          { side: 'axis', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[21.1, 52.9], [21.05, 52.23], [21.3, 51.5]] },
        ],
        zones: [
          { lon: 21.0, lat: 52.23, r: 19, side: 'ally', label: 'HOME ARMY (AK)', delay: 0.4 },
        ],
        arrows: [
          { from: [22.6, 52.35], cp: [21.8, 52.3], to: [21.2, 52.25], side: 'ally', type: 'main', op: 'PRAGA BRIDGEHEAD', delay: 0.55, dur: 1.15 },
          { from: [19.8, 52.5], cp: [20.3, 52.35], to: [20.82, 52.26], side: 'axis', type: 'main', op: 'AXIS COUNTER', delay: 0.95, dur: 1.05 },
          { from: [19.9, 51.85], cp: [20.4, 52.05], to: [20.85, 52.18], side: 'axis', type: 'main', op: '', delay: 1.2, dur: 1.0 },
        ],
        counters: [
          { lon: 21.0, lat: 52.55, kind: 'inf', side: 'ally', echelon: 'XXX', label: 'ARMIA KRAJOWA', delay: 0.45 },
          { lon: 22.8, lat: 52.35, kind: 'arm', side: 'ally', echelon: 'XXXX', label: '1ST POLISH', delay: 0.8 },
        ],
      },
      // 09: Market Garden — XXX Corps Highway Corridor + 3 Airborne Drop Zones
      9: {
        zoom: 2.9,
        title: 'OP. MARKET GARDEN',
        frontlines: [
          { side: 'axis', teethDir: -1, delay: 0.1, dur: 0.65, pts: [[4.5, 51.45], [5.4, 51.35], [6.3, 51.4]] },
        ],
        zones: [
          { lon: 5.48, lat: 51.44, r: 11, side: 'ally', label: 'EINDHOVEN', delay: 0.45 },
          { lon: 5.85, lat: 51.84, r: 11, side: 'ally', label: 'NIJMEGEN', delay: 0.75 },
          { lon: 5.9, lat: 52.02, r: 13, side: 'ally', label: 'ARNHEM', delay: 1.05 },
        ],
        arrows: [
          { from: [4.2, 52.2], cp: [5.0, 52.15], to: [5.85, 52.02], side: 'ally', type: 'airborne', op: '1ST ABN DROP', delay: 0.4, dur: 1.1 },
          { from: [5.35, 51.0], cp: [5.65, 51.48], to: [5.88, 51.94], side: 'ally', type: 'main', op: 'XXX CORPS HWY', delay: 0.85, dur: 1.25 },
          { from: [6.7, 52.1], cp: [6.35, 52.05], to: [6.02, 52.0], side: 'axis', type: 'main', op: 'II SS-PZ', delay: 1.4, dur: 0.95 },
        ],
        counters: [
          { lon: 5.3, lat: 50.85, kind: 'arm', side: 'ally', echelon: 'XXX', label: 'XXX CORPS', delay: 0.5 },
          { lon: 5.4, lat: 52.3, kind: 'abn', side: 'ally', echelon: 'XX', label: '1ST ABN', delay: 0.8 },
          { lon: 6.85, lat: 52.15, kind: 'arm', side: 'axis', echelon: 'XXX', label: 'II SS-PZ', delay: 1.15 },
        ],
      },
      // 10: Quarantine Line — Bio-Hazard Containment Perimeter & Relief Corridor
      10: {
        zoom: 2.7,
        title: 'SECTOR 10 • QUARANTINE',
        frontlines: [
          { side: 'axis', teethDir: -1, delay: 0.1, dur: 0.7, pts: [[15.5, 48.8], [16.4, 48.2], [17.2, 47.6]] },
        ],
        zones: [
          { lon: 16.4, lat: 48.2, r: 24, side: 'axis', label: 'CONTAINMENT ZONE', delay: 0.35 },
          { lon: 16.4, lat: 48.2, r: 13, side: 'contested', label: 'BIO-HAZARD', delay: 0.75 },
        ],
        arrows: [
          { from: [14.8, 48.35], cp: [15.5, 48.3], to: [16.15, 48.22], side: 'ally', type: 'main', op: 'MED RELIEF', delay: 0.55, dur: 1.15 },
          { from: [17.9, 48.05], cp: [17.2, 48.12], to: [16.65, 48.18], side: 'axis', type: 'main', op: 'BREACH', delay: 1.0, dur: 1.05 },
        ],
        counters: [
          { lon: 14.6, lat: 48.55, kind: 'inf', side: 'ally', echelon: 'XX', label: 'MED CORPS', delay: 0.45 },
          { lon: 18.0, lat: 48.3, kind: 'inf', side: 'axis', echelon: 'XX', label: 'QUARANTINE', delay: 0.85 },
        ],
      },
      // 11: Iwo Jima — Pacific Amphibious Assault Converging on Mt. Suribachi
      11: {
        zoom: 2.6,
        title: 'OP. DETACHMENT • PACIFIC',
        frontlines: [
          { side: 'axis', teethDir: -1, delay: 0.1, dur: 0.7, pts: [[45.8, 34.1], [46.5, 33.5], [47.2, 33.0]] },
        ],
        zones: [
          { lon: 46.5, lat: 33.5, r: 18, side: 'axis', label: 'MT. SURIBACHI', delay: 0.45 },
        ],
        arrows: [
          { from: [45.0, 32.5], cp: [45.6, 33.0], to: [46.3, 33.42], side: 'ally', type: 'amphib', op: '4TH MARINES', delay: 0.45, dur: 1.15 },
          { from: [46.4, 32.2], cp: [46.5, 32.8], to: [46.52, 33.35], side: 'ally', type: 'amphib', op: '5TH MARINES', delay: 0.85, dur: 1.15 },
        ],
        counters: [
          { lon: 45.2, lat: 32.3, kind: 'inf', side: 'ally', echelon: 'XXX', label: 'V AMPHIB', delay: 0.45 },
          { lon: 46.8, lat: 33.85, kind: 'inf', side: 'axis', echelon: 'XX', label: '109TH DIV', delay: 0.85 },
        ],
      },
      // 12: Battle of Britain Night Blitz — Luftwaffe Bomber Vectors vs RAF Fighter Command
      12: {
        zoom: 2.8,
        title: 'BATTLE OF BRITAIN • BLITZ',
        frontlines: [
          { side: 'ally', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[-1.6, 50.85], [-0.1, 50.95], [1.3, 51.15]] },
        ],
        zones: [
          { lon: -0.12, lat: 51.5, r: 22, side: 'ally', label: '11 GROUP RAF', delay: 0.35 },
          { lon: -0.12, lat: 51.5, r: 11, side: 'contested', label: 'LONDON RADAR', delay: 0.7 },
        ],
        arrows: [
          { from: [1.8, 50.4], cp: [0.9, 50.95], to: [0.05, 51.44], side: 'axis', type: 'airborne', op: 'LUFTFLOTTE 2', delay: 0.45, dur: 1.15 },
          { from: [0.1, 49.8], cp: [-0.2, 50.6], to: [-0.18, 51.38], side: 'axis', type: 'airborne', op: 'NIGHT BLITZ', delay: 0.85, dur: 1.15 },
          { from: [-1.1, 51.75], cp: [-0.6, 51.6], to: [-0.1, 51.45], side: 'ally', type: 'airborne', op: 'RAF INTERCEPT', delay: 1.25, dur: 0.95 },
        ],
        counters: [
          { lon: -1.3, lat: 51.85, kind: 'abn', side: 'ally', echelon: 'XXX', label: 'RAF FIGHTER', delay: 0.45 },
          { lon: 2.1, lat: 50.3, kind: 'abn', side: 'axis', echelon: 'XXXX', label: 'LUFTFLOTTE', delay: 0.8 },
        ],
      },
      // 13: Kursk — Operation Citadel Twin German Pincers Blunted by Soviet Counteroffensive
      13: {
        zoom: 2.55,
        title: 'OP. CITADEL • KURSK',
        frontlines: [
          { side: 'ally', teethDir: -1, delay: 0.1, dur: 0.7, pts: [[35.5, 52.6], [35.1, 51.75], [35.7, 50.85]] },
        ],
        zones: [
          { lon: 36.18, lat: 51.73, r: 22, side: 'ally', label: 'KURSK SALIENT', delay: 0.4 },
        ],
        arrows: [
          { from: [35.4, 52.85], cp: [35.9, 52.45], to: [36.12, 51.95], side: 'axis', type: 'main', op: '9. ARMEE', delay: 0.45, dur: 1.1 },
          { from: [36.2, 50.55], cp: [36.5, 51.05], to: [36.32, 51.55], side: 'axis', type: 'main', op: '4. PZ ARMEE', delay: 0.75, dur: 1.1 },
          { from: [37.9, 51.75], cp: [37.1, 51.75], to: [36.35, 51.73], side: 'ally', type: 'main', op: 'STEPPE FRONT', delay: 1.3, dur: 1.1 },
        ],
        counters: [
          { lon: 35.1, lat: 52.95, kind: 'arm', side: 'axis', echelon: 'XXXX', label: 'HG MITTE', delay: 0.4 },
          { lon: 36.1, lat: 50.35, kind: 'arm', side: 'axis', echelon: 'XXXX', label: '4. PZ', delay: 0.7 },
          { lon: 38.2, lat: 51.75, kind: 'arm', side: 'ally', echelon: 'XXXX', label: '5TH GUARDS', delay: 1.15 },
        ],
      },
      // 14: Monte Cassino — Operation Diadem Breaking the Gustav Line
      14: {
        zoom: 2.85,
        title: 'OP. DIADEM • CASSINO',
        frontlines: [
          { side: 'axis', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[13.1, 41.2], [13.82, 41.5], [14.6, 42.0]] },
        ],
        zones: [
          { lon: 13.82, lat: 41.49, r: 14, side: 'axis', label: 'ABBEY HEIGHTS', delay: 0.45 },
        ],
        arrows: [
          { from: [14.3, 40.85], cp: [14.1, 41.2], to: [13.88, 41.44], side: 'ally', type: 'main', op: 'II POLISH CORPS', delay: 0.45, dur: 1.15 },
          { from: [13.4, 40.95], cp: [13.3, 41.35], to: [13.15, 41.78], side: 'ally', type: 'main', op: 'ANZI0 LINKUP', delay: 0.9, dur: 1.15 },
        ],
        counters: [
          { lon: 14.4, lat: 40.75, kind: 'inf', side: 'ally', echelon: 'XXX', label: 'II POLISH', delay: 0.45 },
          { lon: 13.9, lat: 41.8, kind: 'abn', side: 'axis', echelon: 'XX', label: '1. FJ-DIV', delay: 0.8 },
        ],
      },
      // 15: Dunkirk — Operation Dynamo Perimeter Defense & Cross-Channel Evacuation
      15: {
        zoom: 2.9,
        title: 'OP. DYNAMO • DUNKIRK',
        frontlines: [
          { side: 'ally', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[1.95, 50.95], [2.4, 50.85], [2.85, 51.05]] },
        ],
        zones: [
          { lon: 2.38, lat: 51.04, r: 16, side: 'ally', label: 'DUNKIRK PERIMETER', delay: 0.4 },
        ],
        arrows: [
          { from: [1.6, 50.55], cp: [2.0, 50.75], to: [2.25, 50.94], side: 'axis', type: 'main', op: 'PANZER PINCER', delay: 0.45, dur: 1.1 },
          { from: [3.2, 50.75], cp: [2.85, 50.88], to: [2.52, 50.98], side: 'axis', type: 'main', op: '', delay: 0.75, dur: 1.05 },
          { from: [2.35, 51.08], cp: [1.85, 51.28], to: [1.35, 51.2], side: 'ally', type: 'amphib', op: 'OP. DYNAMO', delay: 1.15, dur: 1.15 },
        ],
        counters: [
          { lon: 2.38, lat: 50.96, kind: 'inf', side: 'ally', echelon: 'XXXX', label: 'BEF', delay: 0.4 },
          { lon: 1.4, lat: 50.45, kind: 'arm', side: 'axis', echelon: 'XXX', label: 'XIX PZ', delay: 0.75 },
        ],
      },
    };

    // Active Per-Battle Tactical Replay State
    this.activeReplay = { levelId: 1, elapsed: 0, active: false };

    // Save Europe Theater Config & Define China Theater (1937-1945) Config
    this.theaterData = {
      europe: {
        bounds: this.bounds,
        defaultCam: { lon: 14.0, lat: 47.0 },
        rivers: this.rivers,
        borders: this.borders,
        watermarks: [
          { txt: 'NORTH SEA', lon: 2.8, lat: 55.6 },
          { txt: 'ENGLISH CHANNEL', lon: -2.8, lat: 49.9 },
          { txt: 'BAY OF BISCAY', lon: -5.5, lat: 45.2 },
          { txt: 'MEDITERRANEAN SEA', lon: 15.5, lat: 35.0 },
          { txt: 'BLACK SEA', lon: 33.5, lat: 43.2 },
        ],
        compassPos: [-7.2, 46.8],
        nodes: this.nodes,
        frontlines: this.frontlines,
        arrows: this.arrows,
        unitCounters: this.unitCounters,
        campaignPlans: this.campaignPlans,
      },
      china: {
        bounds: { lonMin: 88, lonMax: 144, latMin: 16, latMax: 46 },
        defaultCam: { lon: 113.5, lat: 31.5 },
        rivers: [
          // Yellow River (黃河)
          [[103.8, 36.05], [106.2, 38.5], [108.8, 40.7], [111.2, 39.8], [110.3, 34.6], [113.6, 34.9], [117.0, 36.7], [119.0, 37.75]],
          // Yangtze River (長江)
          [[102.5, 26.8], [104.6, 28.8], [106.55, 29.56], [111.3, 30.7], [114.3, 30.58], [116.0, 29.75], [118.8, 32.06], [121.8, 31.35]],
          // Pearl River (珠江)
          [[108.3, 22.8], [111.3, 23.48], [113.26, 23.12], [113.7, 22.6]],
          // Salween / Nu River (怒江)
          [[98.8, 28.0], [98.85, 25.8], [98.9, 24.75], [98.6, 23.2], [97.6, 16.5]],
        ],
        borders: [
          // 1938-1944 Sino-Japanese Approximate Frontline Arc
          [[111.5, 40.5], [112.5, 37.5], [113.5, 34.5], [113.8, 31.2], [113.2, 29.0], [116.5, 28.5], [119.5, 29.5]],
        ],
        watermarks: [
          { txt: 'YELLOW SEA', lon: 123.6, lat: 35.8 },
          { txt: 'EAST CHINA SEA', lon: 125.2, lat: 29.2 },
          { txt: 'TAIWAN STRAIT', lon: 119.4, lat: 24.3 },
          { txt: 'SOUTH CHINA SEA', lon: 115.5, lat: 19.5 },
        ],
        compassPos: [128.8, 23.5],
        nodes: [
          { id: 101, name: 'SHANGHAI', lon: 121.47, lat: 31.23, side: 'contested' },
          { id: 102, name: 'TAIERZHUANG', lon: 117.73, lat: 34.56, side: 'ally' },
          { id: 103, name: 'CHANGSHA', lon: 112.94, lat: 28.23, side: 'ally' },
          { id: 104, name: 'SONGSHAN', lon: 98.90, lat: 24.75, side: 'ally' },
          { id: 105, name: 'XUEFENGSHAN', lon: 110.20, lat: 27.45, side: 'ally' },
          { id: 191, name: 'CHONGQING HQ', lon: 106.55, lat: 29.56, side: 'ally' },
          { id: 192, name: 'WUHAN', lon: 114.30, lat: 30.58, side: 'contested' },
          { id: 193, name: 'BEIPING', lon: 116.40, lat: 39.90, side: 'axis' },
        ],
        frontlines: [
          // Central China Defense Line (Changsha - Wuhan - Dabie Mountains)
          { side: 'ally', teethDir: 1, pts: [[113.2, 33.8], [113.5, 31.5], [112.8, 29.2], [113.4, 27.2]] },
          // Yunnan Salween River Frontline
          { side: 'ally', teethDir: -1, pts: [[98.8, 26.2], [98.9, 24.75], [99.1, 23.4]] },
        ],
        arrows: [
          // IJA North China -> Xuzhou / Taierzhuang
          { from: [117.2, 38.8], cp: [117.8, 36.6], to: [117.75, 34.7], side: 'axis', type: 'main', op: 'NORTH CHINA' },
          // IJA Shanghai Amphibious Landing -> Nanjing -> Wuhan
          { from: [123.0, 31.4], cp: [122.2, 31.3], to: [121.55, 31.25], side: 'axis', type: 'amphib', op: 'SHANGHAI 1937' },
          { from: [121.2, 31.3], cp: [117.8, 31.6], to: [114.6, 30.65], side: 'axis', type: 'main', op: 'YANGTZE PUSH' },
          // IJA Wuhan -> Changsha Offensive
          { from: [114.2, 30.4], cp: [113.5, 29.3], to: [113.0, 28.4], side: 'axis', type: 'main', op: '11TH ARMY' },
          // Chinese Counter-Encirclement at Xuefengshan
          { from: [108.5, 27.6], cp: [109.4, 27.5], to: [110.1, 27.45], side: 'ally', type: 'main', op: 'WEST HUNAN' },
          // Chinese Expeditionary Force Crossing Salween (Burma Road)
          { from: [101.2, 25.0], cp: [100.0, 24.9], to: [99.05, 24.76], side: 'ally', type: 'main', op: 'BURMA ROAD' },
          // AVG Flying Tigers Air Support from Kunming -> Zhijiang
          { from: [102.7, 25.05], cp: [106.5, 26.8], to: [110.1, 27.48], side: 'ally', type: 'airborne', op: 'AVG FLYING TIGERS' },
        ],
        unitCounters: [
          { lon: 120.4, lat: 31.35, kind: 'inf', side: 'ally', echelon: 'XX', label: '88TH DIV' },
          { lon: 116.5, lat: 34.3, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '5TH WAR AREA' },
          { lon: 112.1, lat: 28.1, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '9TH WAR AREA' },
          { lon: 100.6, lat: 25.4, kind: 'arm', side: 'ally', echelon: 'XXXX', label: 'CEF YUNNAN' },
          { lon: 115.6, lat: 31.8, kind: 'inf', side: 'axis', echelon: 'XXXX', label: 'IJA 11TH ARMY' },
          { lon: 118.4, lat: 36.8, kind: 'arm', side: 'axis', echelon: 'XXXX', label: 'NORTH CHINA' },
        ],
        campaignPlans: {
          // 中-01: 淞滬會戰・四行倉庫 (1937)
          101: {
            zoom: 2.85,
            title: 'BATTLE OF SHANGHAI • 1937',
            frontlines: [
              { side: 'ally', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[121.25, 31.55], [121.38, 31.32], [121.45, 31.18], [121.15, 30.85]] },
            ],
            zones: [
              { lon: 121.47, lat: 31.23, r: 16, side: 'ally', label: 'SIHANG WAREHOUSE', delay: 0.45 },
            ],
            arrows: [
              { from: [122.4, 31.65], cp: [121.95, 31.55], to: [121.52, 31.38], side: 'axis', type: 'amphib', op: 'WUSONG LANDING', delay: 0.4, dur: 1.1 },
              { from: [122.1, 30.45], cp: [121.75, 30.65], to: [121.35, 30.82], side: 'axis', type: 'amphib', op: 'HANGZHOU BAY', delay: 0.8, dur: 1.15 },
              { from: [120.5, 31.35], cp: [120.95, 31.3], to: [121.38, 31.24], side: 'ally', type: 'main', op: '88TH / 87TH DIV', delay: 1.15, dur: 1.1 },
            ],
            counters: [
              { lon: 121.05, lat: 31.22, kind: 'inf', side: 'ally', echelon: 'XX', label: '88TH DIV (GER)' },
              { lon: 122.5, lat: 31.45, kind: 'inf', side: 'axis', echelon: 'XXXX', label: 'SEF ARMY' },
              { lon: 121.95, lat: 30.4, kind: 'inf', side: 'axis', echelon: 'XXXX', label: 'IJA 10TH ARMY' },
            ],
          },
          // 中-02: 台兒莊大捷 (1938)
          102: {
            zoom: 2.8,
            title: 'TAIERZHUANG • 1938',
            frontlines: [
              { side: 'ally', teethDir: -1, delay: 0.1, dur: 0.7, pts: [[117.2, 34.45], [117.73, 34.56], [118.25, 34.52]] },
            ],
            zones: [
              { lon: 117.73, lat: 34.56, r: 17, side: 'ally', label: 'TAIERZHUANG POCKET', delay: 0.45 },
            ],
            arrows: [
              { from: [117.45, 35.45], cp: [117.55, 35.0], to: [117.68, 34.65], side: 'axis', type: 'main', op: 'ISOGAI 10TH DIV', delay: 0.35, dur: 1.1 },
              { from: [118.55, 35.25], cp: [118.25, 34.95], to: [117.88, 34.62], side: 'axis', type: 'main', op: 'ITAGAKI 5TH DIV', delay: 0.65, dur: 1.1 },
              { from: [118.4, 34.35], cp: [118.2, 34.85], to: [117.8, 34.98], side: 'ally', type: 'main', op: '20TH CORPS ENCIRCLE', delay: 1.15, dur: 1.2 },
              { from: [117.2, 34.18], cp: [117.35, 34.55], to: [117.62, 34.88], side: 'ally', type: 'main', op: '2ND GROUP ARMY', delay: 1.4, dur: 1.15 },
            ],
            counters: [
              { lon: 117.55, lat: 34.2, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '5TH WAR AREA' },
              { lon: 118.55, lat: 34.35, kind: 'inf', side: 'ally', echelon: 'XXX', label: '20TH CORPS' },
              { lon: 117.7, lat: 35.55, kind: 'inf', side: 'axis', echelon: 'XX', label: '10TH DIV' },
            ],
          },
          // 中-03: 第三次長沙會戰・天爐戰法 (1941-1942)
          103: {
            zoom: 2.8,
            title: '3RD CHANGSHA • TIANLU',
            frontlines: [
              { side: 'ally', teethDir: -1, delay: 0.1, dur: 0.7, pts: [[112.4, 28.55], [112.94, 28.23], [113.45, 28.5]] },
            ],
            zones: [
              { lon: 112.94, lat: 28.23, r: 19, side: 'ally', label: 'TIANLU TRAP', delay: 0.45 },
            ],
            arrows: [
              { from: [113.25, 29.35], cp: [113.12, 28.85], to: [112.98, 28.34], side: 'axis', type: 'main', op: 'IJA 11TH ARMY', delay: 0.35, dur: 1.15 },
              { from: [112.15, 28.2], cp: [112.55, 28.45], to: [112.88, 28.65], side: 'ally', type: 'main', op: 'WEST PINCER', delay: 1.05, dur: 1.15 },
              { from: [113.75, 28.15], cp: [113.45, 28.48], to: [113.12, 28.72], side: 'ally', type: 'main', op: 'EAST PINCER', delay: 1.3, dur: 1.15 },
            ],
            counters: [
              { lon: 112.94, lat: 27.82, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '9TH WAR AREA' },
              { lon: 112.52, lat: 28.25, kind: 'inf', side: 'ally', echelon: 'XXX', label: '10TH CORPS' },
              { lon: 113.3, lat: 29.48, kind: 'inf', side: 'axis', echelon: 'XXXX', label: '11TH ARMY' },
            ],
          },
          // 中-04: 滇緬遠征・松山戰役 (1944)
          104: {
            zoom: 2.8,
            title: 'SALWEEN • SONGSHAN 1944',
            frontlines: [
              { side: 'axis', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[98.85, 25.5], [98.9, 24.75], [98.95, 24.0]] },
            ],
            zones: [
              { lon: 98.90, lat: 24.75, r: 17, side: 'axis', label: 'SONGSHAN FORTRESS', delay: 0.45 },
            ],
            arrows: [
              { from: [99.85, 25.25], cp: [99.35, 25.25], to: [98.75, 25.15], side: 'ally', type: 'main', op: '20TH GROUP ARMY', delay: 0.45, dur: 1.15 },
              { from: [99.75, 24.55], cp: [99.35, 24.68], to: [98.98, 24.74], side: 'ally', type: 'main', op: '11TH GROUP ARMY', delay: 0.85, dur: 1.15 },
              { from: [100.2, 24.95], cp: [99.5, 24.95], to: [98.95, 24.78], side: 'ally', type: 'airborne', op: 'HUMP AIRDROP', delay: 1.25, dur: 1.05 },
            ],
            counters: [
              { lon: 99.95, lat: 24.65, kind: 'arm', side: 'ally', echelon: 'XXXX', label: 'CEF Y-FORCE' },
              { lon: 98.55, lat: 24.75, kind: 'inf', side: 'axis', echelon: 'XX', label: '56TH DIV' },
            ],
          },
          // 中-05: 雪峰山大捷・湘西決戰 (1945)
          105: {
            zoom: 2.8,
            title: 'XUEFENGSHAN • 1945',
            frontlines: [
              { side: 'ally', teethDir: 1, delay: 0.1, dur: 0.7, pts: [[110.35, 28.2], [110.2, 27.45], [110.3, 26.7]] },
            ],
            zones: [
              { lon: 109.7, lat: 27.44, r: 15, side: 'ally', label: 'ZHIJIANG AIRBASE', delay: 0.4 },
              { lon: 110.35, lat: 27.45, r: 18, side: 'contested', label: 'XUEFENG POCKET', delay: 0.75 },
            ],
            arrows: [
              { from: [111.5, 27.9], cp: [110.95, 27.75], to: [110.42, 27.6], side: 'axis', type: 'main', op: 'IJA 20TH ARMY', delay: 0.35, dur: 1.1 },
              { from: [111.4, 26.95], cp: [110.9, 27.15], to: [110.42, 27.32], side: 'axis', type: 'main', op: 'SOUTH COLUMN', delay: 0.65, dur: 1.1 },
              { from: [109.65, 27.44], cp: [110.05, 27.48], to: [110.65, 27.45], side: 'ally', type: 'main', op: '4TH FRONT ARMY', delay: 1.15, dur: 1.2 },
              { from: [109.4, 27.95], cp: [109.95, 27.75], to: [110.55, 27.52], side: 'ally', type: 'airborne', op: 'AVG AIR STRIKE', delay: 1.45, dur: 1.05 },
            ],
            counters: [
              { lon: 109.65, lat: 27.1, kind: 'inf', side: 'ally', echelon: 'XXXX', label: '4TH FRONT' },
              { lon: 109.4, lat: 28.05, kind: 'abn', side: 'ally', echelon: 'XX', label: 'FLYING TIGERS' },
              { lon: 111.65, lat: 27.45, kind: 'inf', side: 'axis', echelon: 'XXXX', label: '20TH ARMY' },
            ],
          },
        },
      },
    };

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
        const plan = this.campaignPlans[this.focusedCampaignId];
        this.targetZoom = (plan && plan.zoom) || 2.5;
        this.activeReplay = { levelId: this.focusedCampaignId, elapsed: 0, active: true };
      }
    }
  }

  replayCurrentBattle() {
    const plan = this.campaignPlans[this.focusedCampaignId];
    const node = this.nodes.find((n) => n.id === this.focusedCampaignId);
    if (node) {
      this.targetLon = node.lon;
      this.targetLat = node.lat;
    }
    this.targetZoom = (plan && plan.zoom) || 2.5;
    this.activeReplay = { levelId: this.focusedCampaignId, elapsed: 0, active: true };
  }

  setTheater(theaterName) {
    const key = theaterName === 'china' ? 'china' : 'europe';
    if (this.theater === key) return;
    this.theater = key;
    const cfg = this.theaterData[key];
    if (!cfg) return;
    this.mapImg = this.mapImgs[key];
    this.bounds = cfg.bounds;
    this.rivers = cfg.rivers;
    this.borders = cfg.borders;
    this.nodes = cfg.nodes;
    this.frontlines = cfg.frontlines;
    this.arrows = cfg.arrows;
    this.unitCounters = cfg.unitCounters;
    this.campaignPlans = cfg.campaignPlans;
    this.focusedCampaignId = cfg.nodes[0] ? cfg.nodes[0].id : 1;
    this.activeReplay = { levelId: this.focusedCampaignId, elapsed: 0, active: false };
    this.camZoom = 1.0;
    this.targetZoom = 1.0;
    this.camLon = cfg.defaultCam.lon;
    this.camLat = cfg.defaultCam.lat;
    this.targetLon = cfg.defaultCam.lon;
    this.targetLat = cfg.defaultCam.lat;
    this._cacheDirty = true;
  }

  resetZoom() {
    const cfg = (this.theaterData && this.theaterData[this.theater]) || null;
    this.targetLon = cfg ? cfg.defaultCam.lon : 14.0;
    this.targetLat = cfg ? cfg.defaultCam.lat : 47.0;
    this.targetZoom = 1.0;
    this.activeReplay.active = false;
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
      if (this.activeReplay && this.activeReplay.active) {
        this.activeReplay.elapsed += dt;
      }
      this.render(dt);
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

    // 3. Vintage Military Chart Lat/Lon Graticule (every 5 degrees, adapts to Europe or China bounds)
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
    ctx.lineWidth = 0.85;
    const lonStart = Math.ceil(this.bounds.lonMin / 5) * 5;
    const lonEnd = Math.floor(this.bounds.lonMax / 5) * 5;
    const latStart = Math.ceil(this.bounds.latMin / 5) * 5;
    const latEnd = Math.floor(this.bounds.latMax / 5) * 5;
    ctx.beginPath();
    for (let lon = lonStart; lon <= lonEnd; lon += 5) {
      const [x0, y0] = this.project(lon, this.bounds.latMin, w, h);
      const [x1, y1] = this.project(lon, this.bounds.latMax, w, h);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    for (let lat = latStart; lat <= latEnd; lat += 5) {
      const [x0, y0] = this.project(this.bounds.lonMin, lat, w, h);
      const [x1, y1] = this.project(this.bounds.lonMax, lat, w, h);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();

    // Graticule degree labels
    ctx.fillStyle = 'rgba(218, 186, 108, 0.34)';
    ctx.font = '600 9px monospace';
    const lblLonStart = Math.ceil(this.bounds.lonMin / 10) * 10;
    for (let lon = lblLonStart; lon <= lonEnd; lon += 10) {
      const [gx] = this.project(lon, this.bounds.latMax - 2, w, h);
      if (gx > 290 && gx < w - 370) {
        const lbl = lon === 0 ? '0°' : lon < 0 ? `${Math.abs(lon)}°W` : `${lon}°E`;
        ctx.fillText(lbl, gx + 4, 74);
      }
    }
    const lblLatStart = Math.ceil(this.bounds.latMin / 10) * 10;
    for (let lat = lblLatStart; lat <= latEnd; lat += 10) {
      const [, gy] = this.project(this.bounds.lonMin, lat, w, h);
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
    const curCfg = (this.theaterData && this.theaterData[this.theater]) || {};
    const watermarks = curCfg.watermarks || [];
    for (const wm of watermarks) {
      const [wx, wy] = this.project(wm.lon, wm.lat, w, h);
      ctx.fillText(wm.txt, wx - 36, wy);
    }
    ctx.restore();

    // 7. Vintage Military Compass Rose
    const cPos = curCfg.compassPos || [-7.2, 46.8];
    this.drawCompassRose(ctx, ...this.project(cPos[0], cPos[1], w, h), 24);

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

  render(dt = 0.016) {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const t = this.time;

    if (this._cacheDirty) {
      this.rebuildMapCache();
    }

    // Smooth camera pan & zoom interpolation
    const ease = 1 - Math.exp(-5.0 * dt);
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

    // Fade theater-wide overview markings when playing a focused battle tactical replay
    const replayActive = !!(this.activeReplay && this.activeReplay.active && this.campaignPlans[this.activeReplay.levelId]);
    const overviewAlpha = replayActive ? Math.max(0.14, 1 - blend * 0.86) : 1.0;

    if (overviewAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = overviewAlpha;
      // 2. Theater-wide Fortified Defensive Frontlines
      this.drawFortifiedFrontlines(ctx, w, h);
      // 3. Theater-wide Offensive Arrows
      this.drawOffensiveArrows(ctx, w, h, t);
      // 4. Theater-wide NATO Counters
      this.drawNatoCounters(ctx, w, h);
      ctx.restore();
    }

    // 5. Choreographed Animated Per-Battle Staff Map Tactical Replay!
    if (replayActive) {
      this.drawBattleReplay(ctx, w, h, t);
    }

    // 6. Pulsing Strategic Stronghold Nodes & Focused Target Reticle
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

  /**
   * Choreographed Animated Per-Battle WWII General Staff Tactical Briefing Replay:
   * - Frontlines progressively trace with defensive teeth
   * - Tactical Zones (Drop Zones / Pockets / Radar) expand with rotating dashed perimeters
   * - Main Ribbon & Airborne/Amphibious Arrows draw themselves progressively along Bezier paths
   * - NATO Unit Counters stamp sequentially onto the map with tactile scale-in punch
   */
  drawBattleReplay(ctx, w, h, t) {
    const plan = this.campaignPlans[this.activeReplay.levelId];
    if (!plan) return;
    const elapsed = this.activeReplay.elapsed || 0;
    const inv = 1 / Math.max(1, Math.pow(this.camZoom, 0.76));
    const easeOut = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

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

    ctx.save();

    // 1. Progressive FEBA Fortified Frontlines
    for (const fl of plan.frontlines || []) {
      const p = easeOut((elapsed - (fl.delay || 0)) / (fl.dur || 0.7));
      if (p <= 0.01) continue;
      const pts = fl.pts.map(([lon, lat]) => this.project(lon, lat, w, h));
      if (pts.length < 2) continue;

      // Compute cumulative segment lengths to trace partial polyline up to p
      const segLens = [];
      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        segLens.push(l);
        totalLen += l;
      }
      const targetLen = totalLen * p;
      const isAlly = fl.side === 'ally';
      const lineCol = isAlly ? 'rgba(96, 175, 248, 0.85)' : 'rgba(225, 92, 78, 0.85)';
      const smudgeCol = isAlly ? 'rgba(72, 148, 224, 0.22)' : 'rgba(205, 68, 56, 0.22)';

      const drawnPts = [pts[0]];
      let acc = 0;
      for (let i = 0; i < segLens.length; i++) {
        if (acc + segLens[i] <= targetLen) {
          drawnPts.push(pts[i + 1]);
          acc += segLens[i];
        } else {
          const rem = Math.max(0, targetLen - acc) / (segLens[i] || 1);
          drawnPts.push([
            pts[i][0] + (pts[i + 1][0] - pts[i][0]) * rem,
            pts[i][1] + (pts[i + 1][1] - pts[i][1]) * rem,
          ]);
          break;
        }
      }

      // Grease-pencil smudge + crisp line
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = smudgeCol;
      ctx.lineWidth = 6.5 * inv;
      ctx.beginPath();
      drawnPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1.6 * inv;
      ctx.beginPath();
      drawnPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      // Defensive teeth along drawn length
      const stepPx = 10 * inv;
      const toothLen = 4.2 * inv;
      ctx.fillStyle = lineCol;
      for (let i = 0; i < drawnPts.length - 1; i++) {
        const [x0, y0] = drawnPts[i];
        const [x1, y1] = drawnPts[i + 1];
        const dx = x1 - x0;
        const dy = y1 - y0;
        const segLen = Math.hypot(dx, dy);
        if (segLen < 1) continue;
        const ux = dx / segLen;
        const uy = dy / segLen;
        const nx = -uy * (fl.teethDir || 1);
        const ny = ux * (fl.teethDir || 1);
        for (let d = stepPx * 0.45; d < segLen - stepPx * 0.2; d += stepPx) {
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

    // 2. Pulsing Operational Zones (Drop Zones / Pockets / Containment / Radar)
    for (const z of plan.zones || []) {
      const p = easeOut((elapsed - (z.delay || 0)) / 0.55);
      if (p <= 0.01) continue;
      const [zx, zy] = this.project(z.lon, z.lat, w, h);
      const r = z.r * inv * p;
      const col =
        z.side === 'ally' ? 'rgba(96, 175, 248,' : z.side === 'axis' ? 'rgba(232, 96, 86,' : 'rgba(250, 204, 21,';

      // Translucent zone fill
      ctx.fillStyle = `${col} ${(0.12 * p).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(zx, zy, r, 0, Math.PI * 2);
      ctx.fill();

      // Slowly rotating dashed perimeter ring
      ctx.save();
      ctx.translate(zx, zy);
      ctx.rotate(t * 0.35 * (z.side === 'axis' ? -1 : 1));
      ctx.strokeStyle = `${col} ${(0.78 * p).toFixed(2)})`;
      ctx.lineWidth = 1.3 * inv;
      ctx.setLineDash([4.5 * inv, 3.5 * inv]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Expanding tactical sonar pulse
      const wave = (t * 0.65) % 1;
      ctx.strokeStyle = `${col} ${((1 - wave) * 0.45 * p).toFixed(2)})`;
      ctx.lineWidth = 1.0 * inv;
      ctx.beginPath();
      ctx.arc(zx, zy, r * (0.85 + wave * 0.55), 0, Math.PI * 2);
      ctx.stroke();

      // Zone stencil label
      if (z.label) {
        ctx.fillStyle = `${col} ${(0.92 * p).toFixed(2)})`;
        ctx.font = `800 ${(7.4 * inv).toFixed(1)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(z.label, zx, zy - r - 4 * inv);
      }
    }

    // 3. Self-Drawing Progressive Offensive Arrows (Main Tapered Ribbon & Airborne/Amphibious)
    for (let i = 0; i < (plan.arrows || []).length; i++) {
      const a = plan.arrows[i];
      const drawP = easeOut((elapsed - (a.delay || 0)) / (a.dur || 1.1));
      if (drawP <= 0.02) continue;

      const [fx, fy] = this.project(a.from[0], a.from[1], w, h);
      const [cx, cy] = this.project(a.cp[0], a.cp[1], w, h);
      const [tx, ty] = this.project(a.to[0], a.to[1], w, h);

      const isAlly = a.side === 'ally';
      const inkStroke = isAlly ? 'rgba(110, 185, 255, 0.92)' : 'rgba(242, 102, 92, 0.92)';
      const inkFill = isAlly ? 'rgba(76, 152, 230, 0.24)' : 'rgba(218, 76, 68, 0.22)';
      const inkSmudge = isAlly ? 'rgba(76, 152, 230, 0.16)' : 'rgba(218, 76, 68, 0.16)';
      const inkPulse = isAlly ? 'rgba(190, 228, 255, 0.85)' : 'rgba(255, 185, 175, 0.82)';

      if (a.type === 'main') {
        const tipU = drawP;
        const headSpan = 0.16;
        const neckU = Math.max(0.02, tipU - headSpan * Math.min(1, drawP * 1.4));
        const steps = Math.max(4, Math.round(20 * drawP));
        const leftPts = [];
        const rightPts = [];

        for (let s = 0; s <= steps; s++) {
          const u = (s / steps) * neckU;
          const [px, py] = quadPt(fx, fy, cx, cy, tx, ty, u);
          const [ux, uy] = quadTan(fx, fy, cx, cy, tx, ty, u);
          const nx = -uy;
          const ny = ux;
          const halfW = (7.4 - 3.3 * u) * inv;
          leftPts.push([px + nx * halfW, py + ny * halfW]);
          rightPts.push([px - nx * halfW, py - ny * halfW]);
        }

        const [nx0, ny0] = quadPt(fx, fy, cx, cy, tx, ty, neckU);
        const [tipX, tipY] = quadPt(fx, fy, cx, cy, tx, ty, tipU);
        const [uxTip, uyTip] = quadTan(fx, fy, cx, cy, tx, ty, Math.max(0.01, tipU - 0.03));
        const pnx = -uyTip;
        const pny = uxTip;
        const wingW = 9.4 * inv * Math.min(1, drawP * 1.8);
        const leftWing = [nx0 + pnx * wingW, ny0 + pny * wingW];
        const rightWing = [nx0 - pnx * wingW, ny0 - pny * wingW];

        const traceRibbon = () => {
          ctx.beginPath();
          ctx.moveTo(leftPts[0][0], leftPts[0][1]);
          for (let s = 1; s < leftPts.length; s++) ctx.lineTo(leftPts[s][0], leftPts[s][1]);
          ctx.lineTo(leftWing[0], leftWing[1]);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(rightWing[0], rightWing[1]);
          for (let s = rightPts.length - 1; s >= 0; s--) ctx.lineTo(rightPts[s][0], rightPts[s][1]);
          ctx.closePath();
        };

        traceRibbon();
        ctx.strokeStyle = inkSmudge;
        ctx.lineWidth = 5.2 * inv;
        ctx.lineJoin = 'round';
        ctx.stroke();

        traceRibbon();
        ctx.fillStyle = inkFill;
        ctx.fill();
        ctx.strokeStyle = inkStroke;
        ctx.lineWidth = 1.45 * inv;
        ctx.stroke();

        // Flowing internal chevrons once mostly drawn
        if (drawP > 0.45) {
          for (let c = 0; c < 2; c++) {
            const pulseU = ((t * 0.28 + i * 0.27 + c * 0.5) % 1) * (neckU - 0.05) + 0.03;
            const [px, py] = quadPt(fx, fy, cx, cy, tx, ty, pulseU);
            const [ux, uy] = quadTan(fx, fy, cx, cy, tx, ty, pulseU);
            const cnx = -uy;
            const cny = ux;
            const cw = 3.5 * inv;
            ctx.strokeStyle = inkPulse;
            ctx.lineWidth = 1.4 * inv;
            ctx.beginPath();
            ctx.moveTo(px - ux * cw + cnx * cw, py - uy * cw + cny * cw);
            ctx.lineTo(px + ux * cw * 0.85, py + uy * cw * 0.85);
            ctx.lineTo(px - ux * cw - cnx * cw, py - uy * cw - cny * cw);
            ctx.stroke();
          }
        }
      } else {
        // Progressive Airborne / Amphibious short-dash curve + double-feathered V-tip
        const steps = Math.max(4, Math.round(22 * drawP));
        ctx.strokeStyle = inkSmudge;
        ctx.lineWidth = 5.5 * inv;
        ctx.setLineDash([]);
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const [px, py] = quadPt(fx, fy, cx, cy, tx, ty, (s / steps) * drawP);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.setLineDash([5.5 * inv, 4.2 * inv]);
        ctx.lineDashOffset = -t * 16 * inv;
        ctx.strokeStyle = inkStroke;
        ctx.lineWidth = 1.9 * inv;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const [px, py] = quadPt(fx, fy, cx, cy, tx, ty, (s / steps) * drawP);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const [tipX, tipY] = quadPt(fx, fy, cx, cy, tx, ty, drawP);
        const [ux, uy] = quadTan(fx, fy, cx, cy, tx, ty, drawP);
        const ang = Math.atan2(uy, ux);
        for (let k = 0; k < 2; k++) {
          const back = k * 5.2 * inv;
          const bx = tipX - Math.cos(ang) * back;
          const by = tipY - Math.sin(ang) * back;
          const len = (8.6 - k * 1.4) * inv;
          ctx.beginPath();
          ctx.moveTo(bx - Math.cos(ang - 0.52) * len, by - Math.sin(ang - 0.52) * len);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx - Math.cos(ang + 0.52) * len, by - Math.sin(ang + 0.52) * len);
          ctx.stroke();
        }
      }

      // Operation Stencil Label fades in cleanly past 45% draw
      if (a.op && drawP > 0.45) {
        const lblAlpha = Math.min(1, (drawP - 0.45) / 0.35);
        const [mx, my] = quadPt(fx, fy, cx, cy, tx, ty, 0.5);
        const [ux, uy] = quadTan(fx, fy, cx, cy, tx, ty, 0.5);
        let rot = Math.atan2(uy, ux);
        if (rot > Math.PI / 2 || rot < -Math.PI / 2) rot += Math.PI;
        ctx.save();
        ctx.globalAlpha = lblAlpha * 0.88;
        ctx.translate(mx, my);
        ctx.rotate(rot);
        ctx.font = `800 ${(8.2 * inv).toFixed(1)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isAlly ? '#cde7ff' : '#ffd2cc';
        ctx.fillText(a.op, 0, -10.5 * inv);
        ctx.restore();
      }
    }

    // 4. Sequentially Stamping NATO Unit Counters (with crisp 1.38x -> 1.0x rubber-stamp punch)
    const bw = 20 * inv;
    const bh = 12.8 * inv;
    for (const c of plan.counters || []) {
      const raw = (elapsed - (c.delay || 0)) / 0.32;
      if (raw <= 0) continue;
      const p = easeOut(raw);
      const stampScale = 1 + (1 - p) * 0.38;
      const [x, y] = this.project(c.lon, c.lat, w, h);
      const isAlly = c.side === 'ally';
      const stroke = isAlly ? 'rgba(126, 192, 255, 0.95)' : 'rgba(242, 110, 98, 0.95)';

      ctx.save();
      ctx.globalAlpha = p;
      ctx.translate(x, y);
      ctx.scale(stampScale, stampScale);

      // Brief golden stamp impact ring
      if (raw < 1.2) {
        const ringAlpha = Math.max(0, 1 - raw / 1.2) * 0.7;
        ctx.strokeStyle = `rgba(250, 204, 21, ${ringAlpha.toFixed(2)})`;
        ctx.lineWidth = 1.2 * inv;
        ctx.beginPath();
        ctx.arc(0, 0, (12 + raw * 10) * inv, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = stroke;
      ctx.font = `800 ${(6.6 * inv).toFixed(1)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(c.echelon, 0, -bh * 0.5 - 2.4 * inv);

      ctx.fillStyle = 'rgba(14, 14, 12, 0.88)';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25 * inv;
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

      ctx.beginPath();
      if (c.kind === 'inf') {
        ctx.moveTo(-bw / 2, -bh / 2);
        ctx.lineTo(bw / 2, bh / 2);
        ctx.moveTo(bw / 2, -bh / 2);
        ctx.lineTo(-bw / 2, bh / 2);
      } else if (c.kind === 'arm') {
        ctx.ellipse(0, 0, bw * 0.3, bh * 0.28, 0, 0, Math.PI * 2);
      } else if (c.kind === 'abn') {
        ctx.moveTo(-bw / 2, -bh / 2);
        ctx.lineTo(bw / 2, bh / 2);
        ctx.moveTo(bw / 2, -bh / 2);
        ctx.lineTo(-bw / 2, bh / 2);
        ctx.moveTo(-bw * 0.28, bh * 0.22);
        ctx.quadraticCurveTo(-bw * 0.14, 0, 0, bh * 0.22);
        ctx.quadraticCurveTo(bw * 0.14, 0, bw * 0.28, bh * 0.22);
      }
      ctx.stroke();

      ctx.fillStyle = '#f5eed8';
      ctx.font = `800 ${(7.2 * inv).toFixed(1)}px monospace`;
      ctx.fillText(c.label, 0, bh * 0.5 + 9 * inv);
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
      if (isFocused || this.camZoom > 1.35 || n.id >= 100 || n.id <= 5 || n.id === 7 || n.id === 8 || n.id === 12 || n.id === 14) {
        ctx.globalAlpha = isFocused ? 1 : 0.65;
        ctx.fillStyle = isFocused ? '#fef08a' : '#dfd9c7';
        ctx.fillText(n.name, nx + 8 * inv, ny + 3 * inv);
      }
    }
    ctx.restore();
  }

  drawRadarAndDust(ctx, w, h, t) {
    ctx.save();
    const [rLon, rLat] = this.theater === 'china' ? [113.5, 31.0] : [10.0, 49.0];
    const [cx, cy] = this.project(rLon, rLat, w, h);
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
