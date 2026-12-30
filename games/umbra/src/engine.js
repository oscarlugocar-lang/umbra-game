(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });

  // Native Portrait 9:16 Virtual Stage (locked 60fps, DPR capped at 1.5)
  const VW = 460;
  let VH = 820;
  let GROUND_Y = 535;
  let dpr = 1, scale = 1, frameOffX = 0, frameW = 460, frameH = 820;
  let lastW = 0, lastH = 0;

  // =========================================================================
  // PERSISTENT SAVE SYSTEM (localStorage — saves level, stage, checkpoint & shards)
  // =========================================================================
  const SAVE_KEY = 'umbra_save_v10';
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('umbra_save_v9');
      if (raw) {
        const d = JSON.parse(raw);
        return {
          chIdx: Math.max(0, Math.min(CHAPTERS.length - 1, d.chIdx || 0)),
          cpIdx: Math.max(0, d.cpIdx || 0),
          deaths: d.deaths || 0,
          shards: d.shards && typeof d.shards === 'object' ? d.shards : {},
          completed: d.completed && typeof d.completed === 'object' ? d.completed : {},
          startedBefore: !!d.startedBefore
        };
      }
    } catch {}
    return { chIdx: 0, cpIdx: 0, deaths: 0, shards: {}, completed: {}, startedBefore: false };
  }
  const save = loadSave();
  function persistSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  }
  function countTotalShards() { return Object.keys(save.shards).length; }
  function countChapterShards(chIdx) {
    let n = 0;
    for (let i = 0; i < 3; i++) if (save.shards[`${chIdx}_${i}`]) n++;
    return n;
  }

  // Progressive difficulty curve (D = 0.0 on Level I -> 1.0 on Level X Limbo-hard)
  const lerp = (a, b, t) => a + (b - a) * t;
  function getDifficultyProfile(dVal) {
    const D = Math.max(0, Math.min(1, Number(dVal) || 0));
    return {
      D,
      bridgeDelayMul:   lerp(1.00, 0.60, D), // 0.85s -> 0.50s (fair Limbo sprint!)
      spiderTelegraph:  lerp(0.95, 0.48, D), // 0.95s -> 0.48s
      spiderStrikeSpd:  lerp(740,  1080, D), // 740 -> 1080 px/s
      spiderStuck:      lerp(0.72, 0.46, D), // 0.72s -> 0.46s
      spiderRetractSpd: lerp(290,  440,  D),
      spiderCooldown:   lerp(0.85, 0.42, D),
      spiderTriggerDx:  lerp(84,   112,  D),
      spiderHalfW:      lerp(5.0,  8.5,  D),
      icicleTremble:    lerp(0.85, 0.40, D), // 0.85s -> 0.40s
      icicleGrav:       lerp(1220, 1780, D),
      icicleTriggerDx:  lerp(92,   124,  D),
      icicleHalfW:      lerp(5.0,  8.0,  D),
      crusherPeriodMul: lerp(1.00, 0.66, D), // 2.85s -> 1.88s
      crusherIdleEnd:   lerp(0.46, 0.36, D),
      crusherWarnEnd:   lerp(0.58, 0.44, D),
      crusherDropEnd:   lerp(0.66, 0.52, D),
      crusherSlamEnd:   lerp(0.78, 0.68, D),
      crusherInset:     lerp(7.0,  2.5,  D),
      sawSpeedMul:      lerp(1.00, 1.48, D),
      sawAngMul:        lerp(1.00, 1.04, D),
      sawHitPad:        lerp(2.0,  5.5,  D),
      boulderSpeedMul:  lerp(1.00, 1.50, D), // 162 -> 243 px/s
      boulderHitPad:    lerp(2.0,  5.0,  D),
      spikePeriodMul:   lerp(1.00, 0.65, D), // 3.4s -> 2.21s
      spikeSafeEnd:     lerp(0.54, 0.42, D),
      spikeWarnEnd:     lerp(0.70, 0.56, D),
      spikeInset:       lerp(5.0,  2.0,  D),
      wispSpeedMul:     lerp(1.00, 1.62, D),
      wispAmpMul:       lerp(1.00, 1.22, D),
      wispHitPad:       lerp(2.0,  5.0,  D),
      swingSpeedMul:    lerp(1.00, 1.38, D),
      hLiftSpeedMul:    lerp(1.00, 1.38, D),
      liftSpeedMul:     lerp(1.00, 1.28, D),
      pauseMul:         lerp(1.00, 0.62, D),
      timedMul:         lerp(1.00, 0.80, D),
      trapInset:        lerp(5.0,  1.5,  D),
      coyoteTime:       lerp(0.16, 0.11, D),
      jumpBufferTime:   lerp(0.20, 0.15, D)
    };
  }

  const THEME_ICON = {
    forest: '🌲', rain: '🌧️', storm: '⛈️', cave: '🪨',
    snow: '❄️', factory: '⚙️', spider: '🕸️', sanctuary: '🌙'
  };

  // =========================================================================
  // PRE-RENDERED SPRITES & CACHED SKY/VIGNETTE (ZERO shadowBlur, 60fps!)
  // =========================================================================
  function makeRadialSprite(size, stops) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    const half = size * 0.5;
    const g = x.createRadialGradient(half, half, 0, half, half, half);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return c;
  }
  const glowSprite = makeRadialSprite(128, [
    [0, 'rgba(255,255,255,0.95)'],
    [0.22, 'rgba(245,245,245,0.52)'],
    [0.58, 'rgba(220,220,220,0.14)'],
    [1, 'rgba(220,220,220,0)']
  ]);
  const cloudSprite = makeRadialSprite(128, [
    [0, 'rgba(210,210,210,0.16)'],
    [0.55, 'rgba(195,195,195,0.06)'],
    [1, 'rgba(195,195,195,0)']
  ]);
  const fogSprite = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const x = c.getContext('2d');
    x.save(); x.scale(2.0, 0.75);
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(235,235,240,0.20)');
    g.addColorStop(0.55, 'rgba(220,220,225,0.09)');
    g.addColorStop(1, 'rgba(220,220,225,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.restore();
    return c;
  })();
  const beamSprite = (() => {
    const c = document.createElement('canvas');
    c.width = 96; c.height = 256;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0.24)');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(32, 0); x.lineTo(64, 0); x.lineTo(96, 256); x.lineTo(0, 256); x.closePath(); x.fill();
    return c;
  })();
  const grainSprite = (() => {
    const c = document.createElement('canvas');
    c.width = 180; c.height = 180;
    const x = c.getContext('2d');
    let s = 41337;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 650; i++) {
      const bright = r() > 0.5;
      x.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      x.fillRect(Math.floor(r() * 180), Math.floor(r() * 180), 2, 2);
    }
    return c;
  })();

  // =========================================================================
  // v13 PROCEDURAL BIOME TEXTURES & ATMOSPHERIC COLOR GRADING (PRE-BAKED!)
  // =========================================================================
  const BIOME_PALETTE = {
    forest:    { skyShift: [-4, 5, 2],   mist: [215, 232, 220], rim: 'rgba(195,224,206,0.46)', subRim: 'rgba(140,175,155,0.11)', glow: 'white', water: 'rgba(8,14,12,0.86)',  accent: 'rgba(175,228,195,0.75)' },
    rain:      { skyShift: [-9, 0, 14],  mist: [204, 222, 242], rim: 'rgba(186,218,246,0.52)', subRim: 'rgba(120,165,210,0.12)', glow: 'ice',   water: 'rgba(6,11,18,0.86)',  accent: 'rgba(165,212,250,0.78)' },
    spider:    { skyShift: [6, -5, 11],  mist: [224, 214, 236], rim: 'rgba(218,204,238,0.44)', subRim: 'rgba(160,135,195,0.10)', glow: 'white', water: 'rgba(10,8,16,0.88)',  accent: 'rgba(216,195,245,0.75)' },
    cave:      { skyShift: [-10, 7, 15], mist: [168, 224, 240], rim: 'rgba(142,226,248,0.52)', subRim: 'rgba(80,180,215,0.14)',  glow: 'cyan',  water: 'rgba(4,14,20,0.86)',  accent: 'rgba(120,232,255,0.86)' },
    factory:   { skyShift: [14, 5, -7],  mist: [236, 206, 174], rim: 'rgba(248,198,136,0.50)', subRim: 'rgba(215,140,70,0.13)',  glow: 'amber', water: 'rgba(16,10,6,0.88)',  accent: 'rgba(255,192,115,0.84)' },
    snow:      { skyShift: [-4, 6, 17],  mist: [224, 238, 255], rim: 'rgba(235,248,255,0.90)', subRim: 'rgba(175,215,248,0.22)', glow: 'ice',   water: 'rgba(8,16,26,0.84)',  accent: 'rgba(208,236,255,0.90)' },
    storm:     { skyShift: [-8, 1, 17],  mist: [204, 220, 246], rim: 'rgba(204,228,255,0.60)', subRim: 'rgba(140,178,235,0.14)', glow: 'ice',   water: 'rgba(5,9,18,0.88)',   accent: 'rgba(185,220,255,0.86)' },
    sanctuary: { skyShift: [9, 6, 15],   mist: [242, 236, 220], rim: 'rgba(248,238,210,0.58)', subRim: 'rgba(215,198,158,0.14)', glow: 'gold',  water: 'rgba(11,10,16,0.86)', accent: 'rgba(255,238,192,0.88)' }
  };

  const glowTintSprites = {
    white: glowSprite,
    amber: makeRadialSprite(128, [
      [0, 'rgba(255,236,198,0.96)'],
      [0.24, 'rgba(255,192,115,0.54)'],
      [0.60, 'rgba(225,135,55,0.15)'],
      [1, 'rgba(225,135,55,0)']
    ]),
    cyan: makeRadialSprite(128, [
      [0, 'rgba(225,252,255,0.96)'],
      [0.24, 'rgba(128,228,255,0.52)'],
      [0.60, 'rgba(62,178,220,0.15)'],
      [1, 'rgba(62,178,220,0)']
    ]),
    ice: makeRadialSprite(128, [
      [0, 'rgba(242,250,255,0.96)'],
      [0.24, 'rgba(180,218,255,0.50)'],
      [0.60, 'rgba(120,170,235,0.14)'],
      [1, 'rgba(120,170,235,0)']
    ]),
    gold: makeRadialSprite(128, [
      [0, 'rgba(255,252,235,0.96)'],
      [0.24, 'rgba(250,232,178,0.52)'],
      [0.60, 'rgba(220,192,125,0.14)'],
      [1, 'rgba(220,192,125,0)']
    ])
  };

  function makeTilePattern(size, seed, drawFn) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const x = c.getContext('2d');
    let s = seed >>> 0;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    drawFn(x, size, r);
    return ctx.createPattern(c, 'repeat') || '#060608';
  }

  const terrainPatterns = {
    forest: makeTilePattern(128, 10101, (x, sz, r) => {
      x.fillStyle = '#070908'; x.fillRect(0, 0, sz, sz);
      // Stratified damp loam bands
      for (let y = 0; y < sz; y += 16) {
        x.fillStyle = y % 32 === 0 ? 'rgba(28,38,32,0.34)' : 'rgba(14,18,16,0.45)';
        x.fillRect(0, y, sz, 7);
      }
      // Embedded dark roots
      x.strokeStyle = 'rgba(42,56,46,0.32)'; x.lineWidth = 1.6;
      for (let i = 0; i < 9; i++) {
        const rx = r() * sz, ry = r() * sz;
        x.beginPath(); x.moveTo(rx, ry);
        x.quadraticCurveTo(rx + (r() - 0.5) * 34, ry + 14, rx + (r() - 0.5) * 28, ry + 30);
        x.stroke();
      }
      // Pebbles & soil grain
      for (let i = 0; i < 95; i++) {
        x.fillStyle = r() > 0.72 ? 'rgba(115,142,124,0.13)' : 'rgba(0,0,0,0.42)';
        x.beginPath(); x.ellipse(r() * sz, r() * sz, 1.5 + r() * 3.5, 1 + r() * 2, r() * Math.PI, 0, Math.PI * 2); x.fill();
      }
    }),
    rain: makeTilePattern(128, 20202, (x, sz, r) => {
      x.fillStyle = '#07090d'; x.fillRect(0, 0, sz, sz);
      for (let y = 0; y < sz; y += 14) {
        x.fillStyle = y % 28 === 0 ? 'rgba(32,46,64,0.30)' : 'rgba(12,18,28,0.42)';
        x.fillRect(0, y, sz, 6);
      }
      // Slick wet slate fractures & runoff glints
      x.strokeStyle = 'rgba(140,180,220,0.12)'; x.lineWidth = 1;
      for (let i = 0; i < 14; i++) {
        const rx = r() * sz, ry = r() * sz;
        x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - 3, ry + 16 + r() * 14); x.stroke();
      }
      for (let i = 0; i < 85; i++) {
        x.fillStyle = r() > 0.78 ? 'rgba(155,192,228,0.12)' : 'rgba(0,0,0,0.45)';
        x.fillRect(r() * sz, r() * sz, 2 + r() * 4, 1.5 + r() * 2);
      }
    }),
    spider: makeTilePattern(128, 30303, (x, sz, r) => {
      x.fillStyle = '#08070b'; x.fillRect(0, 0, sz, sz);
      // Gnarled bark/chitin fissures
      x.strokeStyle = 'rgba(55,44,68,0.34)'; x.lineWidth = 1.8;
      for (let i = 0; i < 12; i++) {
        const rx = r() * sz;
        x.beginPath(); x.moveTo(rx, 0);
        x.bezierCurveTo(rx + 10, sz * 0.33, rx - 10, sz * 0.66, rx, sz);
        x.stroke();
      }
      // Fine pale silk threads embedded in rock
      x.strokeStyle = 'rgba(215,205,235,0.11)'; x.lineWidth = 0.8;
      for (let i = 0; i < 10; i++) {
        x.beginPath(); x.moveTo(r() * sz, r() * sz); x.lineTo(r() * sz, r() * sz); x.stroke();
      }
      for (let i = 0; i < 70; i++) {
        x.fillStyle = r() > 0.8 ? 'rgba(180,165,205,0.10)' : 'rgba(0,0,0,0.44)';
        x.fillRect(r() * sz, r() * sz, 2 + r() * 3, 2);
      }
    }),
    cave: makeTilePattern(128, 40404, (x, sz, r) => {
      x.fillStyle = '#06090c'; x.fillRect(0, 0, sz, sz);
      // Angular basalt rock strata
      for (let i = 0; i < 14; i++) {
        const rx = r() * sz, ry = r() * sz, w = 22 + r() * 36, h = 10 + r() * 18;
        x.fillStyle = i % 2 === 0 ? 'rgba(24,42,54,0.34)' : 'rgba(10,18,24,0.52)';
        x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + w, ry - 4); x.lineTo(rx + w - 6, ry + h); x.lineTo(rx - 4, ry + h - 2); x.closePath(); x.fill();
      }
      // Deep fault cracks
      x.strokeStyle = 'rgba(0,0,0,0.65)'; x.lineWidth = 1.4;
      for (let i = 0; i < 10; i++) {
        const rx = r() * sz, ry = r() * sz;
        x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + 18, ry + 11); x.lineTo(rx + 32, ry + 7); x.stroke();
      }
      // Tiny bioluminescent mineral flecks
      for (let i = 0; i < 24; i++) {
        x.fillStyle = r() > 0.45 ? 'rgba(120,224,250,0.19)' : 'rgba(180,242,255,0.12)';
        x.fillRect(r() * sz, r() * sz, 2, 2);
      }
    }),
    factory: makeTilePattern(128, 50505, (x, sz, r) => {
      x.fillStyle = '#0b0908'; x.fillRect(0, 0, sz, sz);
      // Brushed metal grain
      for (let i = 0; i < 90; i++) {
        x.fillStyle = r() > 0.5 ? 'rgba(255,210,165,0.045)' : 'rgba(0,0,0,0.28)';
        x.fillRect(r() * sz, r() * sz, 14 + r() * 26, 1.5);
      }
      // Welded steel plate seams (64x64 grid)
      x.strokeStyle = 'rgba(0,0,0,0.75)'; x.lineWidth = 2;
      x.strokeRect(1, 1, 62, 62); x.strokeRect(65, 1, 62, 62);
      x.strokeRect(1, 65, 62, 62); x.strokeRect(65, 65, 62, 62);
      x.strokeStyle = 'rgba(245,190,130,0.13)'; x.lineWidth = 1;
      x.beginPath();
      x.moveTo(2, 2); x.lineTo(62, 2); x.moveTo(66, 2); x.lineTo(126, 2);
      x.moveTo(2, 66); x.lineTo(62, 66); x.moveTo(66, 66); x.lineTo(126, 66);
      x.stroke();
      // Corner rivets
      const rv = [7, 57, 71, 121];
      for (const ry of rv) {
        for (const rx of rv) {
          x.fillStyle = 'rgba(248,195,135,0.24)';
          x.beginPath(); x.arc(rx, ry, 2, 0, Math.PI * 2); x.fill();
        }
      }
    }),
    snow: makeTilePattern(128, 60606, (x, sz, r) => {
      x.fillStyle = '#080c12'; x.fillRect(0, 0, sz, sz);
      // Glacial rock + frost veins
      for (let i = 0; i < 16; i++) {
        x.fillStyle = i % 2 === 0 ? 'rgba(42,64,88,0.28)' : 'rgba(18,28,42,0.44)';
        x.fillRect(r() * sz, r() * sz, 24 + r() * 34, 8 + r() * 14);
      }
      x.strokeStyle = 'rgba(195,232,255,0.16)'; x.lineWidth = 1.1;
      for (let i = 0; i < 12; i++) {
        const rx = r() * sz, ry = r() * sz;
        x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + 16, ry + 14); x.lineTo(rx + 8, ry + 26); x.stroke();
      }
      for (let i = 0; i < 55; i++) {
        x.fillStyle = 'rgba(220,242,255,0.14)';
        x.fillRect(r() * sz, r() * sz, 2, 2);
      }
    }),
    storm: makeTilePattern(128, 70707, (x, sz, r) => {
      x.fillStyle = '#06080d'; x.fillRect(0, 0, sz, sz);
      // Sharp obsidian cliff ledges
      for (let y = 0; y < sz; y += 16) {
        x.fillStyle = y % 32 === 0 ? 'rgba(30,42,62,0.34)' : 'rgba(10,14,22,0.48)';
        x.fillRect(0, y, sz, 7);
      }
      x.strokeStyle = 'rgba(185,215,255,0.14)'; x.lineWidth = 1.1;
      for (let i = 0; i < 14; i++) {
        const rx = r() * sz, ry = r() * sz;
        x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + (r() - 0.5) * 20, ry + 22); x.stroke();
      }
    }),
    sanctuary: makeTilePattern(128, 80808, (x, sz, r) => {
      x.fillStyle = '#09090e'; x.fillRect(0, 0, sz, sz);
      // Staggered carved ashlar temple stone blocks
      const rows = 4, rh = sz / rows;
      for (let row = 0; row < rows; row++) {
        const y = row * rh, off = (row % 2) * 32;
        for (let col = -1; col < 3; col++) {
          const bx = col * 64 + off;
          x.fillStyle = (row + col) % 2 === 0 ? 'rgba(42,40,52,0.32)' : 'rgba(22,22,30,0.38)';
          x.fillRect(bx + 2, y + 2, 60, rh - 4);
          x.strokeStyle = 'rgba(245,234,200,0.10)'; x.lineWidth = 1;
          x.beginPath(); x.moveTo(bx + 2, y + 2); x.lineTo(bx + 62, y + 2); x.stroke();
        }
      }
      // Subtle weathered pitting & moon-rune specks
      for (let i = 0; i < 65; i++) {
        x.fillStyle = r() > 0.82 ? 'rgba(245,232,192,0.13)' : 'rgba(0,0,0,0.40)';
        x.fillRect(r() * sz, r() * sz, 2 + r() * 3, 2);
      }
    })
  };

  const woodPattern = makeTilePattern(64, 90909, (x, sz, r) => {
    x.fillStyle = '#14110f'; x.fillRect(0, 0, sz, sz);
    for (let y = 0; y < sz; y += 16) {
      x.fillStyle = y % 32 === 0 ? 'rgba(65,50,38,0.28)' : 'rgba(32,25,20,0.36)';
      x.fillRect(0, y, sz, 14);
      x.fillStyle = 'rgba(0,0,0,0.65)'; x.fillRect(0, y + 14, sz, 2);
    }
    for (let i = 0; i < 36; i++) {
      x.fillStyle = 'rgba(215,185,150,0.08)';
      x.fillRect(r() * sz, r() * sz, 12 + r() * 20, 1);
    }
  });

  const skyCache = document.createElement('canvas');
  const vigCache = document.createElement('canvas');
  let cachedSkyKey = '';

  function rebuildStaticCaches(skyTone, theme) {
    const th = theme || 'forest';
    const key = `${Math.round(VH)}_${skyTone.join('_')}_${th}`;
    if (key === cachedSkyKey) return;
    cachedSkyKey = key;

    const pal = BIOME_PALETTE[th] || BIOME_PALETTE.forest;
    const [dr, dg, db] = pal.skyShift;
    const tint = (v, mult = 1) => `rgb(${Math.max(0, Math.min(255, Math.round(v + dr * mult)))},${Math.max(0, Math.min(255, Math.round(v + dg * mult)))},${Math.max(0, Math.min(255, Math.round(v + db * mult)))})`;

    skyCache.width = VW; skyCache.height = Math.ceil(VH);
    const sc = skyCache.getContext('2d');
    const [s0, s1, s2, s3] = skyTone;
    const sg = sc.createLinearGradient(0, 0, 0, GROUND_Y + 60);
    sg.addColorStop(0, tint(s0, 0.9));
    sg.addColorStop(0.36, tint(s1, 1.0));
    sg.addColorStop(0.76, tint(s2, 0.85));
    sg.addColorStop(1, tint(s3, 0.65));
    sc.fillStyle = sg; sc.fillRect(0, 0, VW, skyCache.height);

    // Biome-tinted Horizon Mist Glow
    const mistAlpha = th === 'cave' ? 0.22 : (th === 'snow' || th === 'sanctuary' ? 0.50 : 0.38);
    const [mr, mg2, mb] = pal.mist;
    const mg = sc.createLinearGradient(0, GROUND_Y - 195, 0, GROUND_Y + 85);
    mg.addColorStop(0, `rgba(${mr},${mg2},${mb},0)`);
    mg.addColorStop(0.62, `rgba(${mr},${mg2},${mb},${mistAlpha})`);
    mg.addColorStop(0.76, `rgba(${Math.min(255, mr + 12)},${Math.min(255, mg2 + 12)},${Math.min(255, mb + 12)},${mistAlpha + 0.09})`);
    mg.addColorStop(1, `rgba(${mr},${mg2},${mb},0)`);
    sc.fillStyle = mg; sc.fillRect(0, GROUND_Y - 195, VW, 280);

    vigCache.width = VW; vigCache.height = Math.ceil(VH);
    const vc = vigCache.getContext('2d');
    const vigEdge = th === 'cave' ? 0.90 : 0.80;
    const vg = vc.createRadialGradient(VW * 0.5, GROUND_Y * 0.62, VW * 0.28, VW * 0.5, VH * 0.48, VH * 0.68);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${vigEdge})`);
    vc.fillStyle = vg; vc.fillRect(0, 0, VW, vigCache.height);
  }

  function resize() {
    const wrap = document.getElementById('wrap');
    const rect = wrap ? wrap.getBoundingClientRect() : null;
    const w = Math.max(1, Math.round((rect && rect.width) || window.innerWidth || 460));
    const h = Math.max(1, Math.round((rect && rect.height) || window.innerHeight || 820));
    if (w === lastW && h === lastH) return;
    lastW = w; lastH = h;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    if (w / h <= 0.78) {
      frameW = w; frameH = h; frameOffX = 0;
      scale = w / VW; VH = h / scale;
    } else {
      frameH = h;
      frameW = Math.min(w, Math.round(h * 0.5625));
      frameOffX = Math.round((w - frameW) * 0.5);
      scale = frameW / VW; VH = h / scale;
    }
    GROUND_Y = Math.round(VH * 0.65);
    cachedSkyKey = '';
  }
  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(document.getElementById('wrap'));
  resize();

  // =========================================================================
  // PROCEDURAL WEB AUDIO (Dynamic Stage Biome Ambience + New Mechanics SFX)
  // =========================================================================
  const Audio = {
    ctx: null, muted: false, started: false,
    init() {
      if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch {} }
      if (this.started) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC(); this.started = true; this.startAmbience();
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch {}
    },
    startAmbience() {
      const c = this.ctx;
      const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      this.bedFilter = c.createBiquadFilter();
      this.bedFilter.type = 'lowpass'; this.bedFilter.frequency.value = 165;
      this.bedGain = c.createGain();
      this.bedGain.gain.value = this.muted ? 0 : 0.058;
      src.connect(this.bedFilter); this.bedFilter.connect(this.bedGain); this.bedGain.connect(c.destination);
      src.start();
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.value = 52;
      const dg = c.createGain(); dg.gain.value = 0.042;
      osc.connect(dg); dg.connect(this.bedGain); osc.start();
    },
    setTheme(th) {
      if (!this.bedFilter || !this.ctx) return;
      const map = { forest: 170, rain: 760, storm: 1150, cave: 95, snow: 260, factory: 235, spider: 118, sanctuary: 155 };
      this.bedFilter.frequency.setTargetAtTime(map[th] || 170, this.ctx.currentTime, 0.5);
    },
    setMuted(m) {
      this.muted = m;
      if (this.bedGain && this.ctx) this.bedGain.gain.setTargetAtTime(m ? 0 : 0.058, this.ctx.currentTime, 0.06);
    },
    tone(type, f1, f2, dur, vol) {
      if (this.muted || !this.ctx) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    },
    step()    { this.tone('triangle', 110 + Math.random()*22, 46, 0.04, 0.032); },
    splash()  { this.tone('sine', 420 + Math.random()*130, 175, 0.075, 0.04); },
    jump()    { this.tone('sine', 180, 355, 0.12, 0.062); },
    spring()  { this.tone('sine', 160, 540, 0.24, 0.09); },
    vent()    { this.tone('sine', 240, 420, 0.18, 0.035); },
    lever()   { this.tone('triangle', 220, 440, 0.18, 0.085); setTimeout(() => this.tone('triangle', 330, 620, 0.22, 0.075), 95); },
    scrape()  { this.tone('triangle', 84 + Math.random()*16, 44, 0.06, 0.024); },
    click()   { this.tone('triangle', 340, 580, 0.14, 0.082); },
    tick()    { this.tone('square', 680, 420, 0.035, 0.036); },
    slam()    { this.tone('sawtooth', 62, 26, 0.26, 0.13); },
    thunder() { this.tone('sawtooth', 46, 22, 0.85, 0.15); },
    rumble()  { this.tone('sawtooth', 54, 30, 0.36, 0.11); },
    crow()    { this.tone('sawtooth', 510, 330, 0.13, 0.03); },
    meow()    { this.tone('sine', 640, 880, 0.14, 0.05); setTimeout(() => this.tone('sine', 860, 540, 0.18, 0.045), 110); },
    spider()  { this.tone('sawtooth', 260, 72, 0.16, 0.1); },
    snap()    { this.tone('sawtooth', 560, 46, 0.2, 0.16); },
    shard()   {
      if (this.muted || !this.ctx) return;
      [587.33, 880, 1174.66].forEach((f, i) => setTimeout(() => this.tone('sine', f, f * 1.004, 0.55, 0.055), i * 75));
    },
    stageClear() {
      if (this.muted || !this.ctx) return;
      [293.66, 369.99, 440, 587.33].forEach((f, i) => setTimeout(() => this.tone('sine', f, f * 1.003, 0.9, 0.055), i * 95));
    },
    memory()  {
      if (this.muted || !this.ctx) return;
      [392, 493.88, 587.33].forEach((f, i) => setTimeout(() => this.tone('sine', f, f * 1.003, 0.85, 0.045), i * 115));
    },
    chime()   {
      if (this.muted || !this.ctx) return;
      [261.6, 329.6, 392, 523.25].forEach((f, i) => setTimeout(() => this.tone('sine', f, f * 1.005, 1.05, 0.06), i * 100));
    },
    endingTheme() {
      if (this.muted || !this.ctx) return;
      const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 523.25, 440.0, 392.0, 329.63, 392.0, 523.25, 659.25];
      notes.forEach((f, i) => setTimeout(() => this.tone('sine', f, f * 1.002, 1.6, 0.058), i * 240));
    }
  };

  // Deterministic parallax props scaled for 6,200px expansive multi-stage chapters!
  function mulberry32(a) {
    return () => {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(902145);
  const bgClouds   = Array.from({ length: 5 },  (_, i) => ({ x: i * 195, y: 72 + rng() * 125, w: 220 + rng() * 110, h: 52 + rng() * 34, spd: 5 + rng() * 6 }));
  const farHills   = Array.from({ length: 42 }, (_, i) => ({ x: i * 155 - 60, h: 72 + rng() * 90 }));
  const snowPeaks  = Array.from({ length: 34 }, (_, i) => ({ x: i * 180 - 90, w: 170 + rng() * 110, h: 165 + rng() * 125 }));
  const farTrees   = Array.from({ length: 50 }, (_, i) => ({ x: i * 115 + rng() * 45, w: 18 + rng() * 30, lean: (rng() - 0.5) * 26 }));
  const midTrees   = Array.from({ length: 44 }, (_, i) => ({ x: i * 165 + rng() * 55, w: 28 + rng() * 46, lean: (rng() - 0.5) * 40, br: 2 + Math.floor(rng() * 2) }));
  const fgTrees    = Array.from({ length: 26 }, (_, i) => ({ x: i * 390 + rng() * 140, w: 56 + rng() * 52 }));
  const caveStals  = Array.from({ length: 46 }, (_, i) => ({ x: i * 135 + rng() * 55, w: 26 + rng() * 38, h: 55 + rng() * 78 }));
  const cavePillars= Array.from({ length: 30 }, (_, i) => ({ x: i * 210 + rng() * 70, w: 28 + rng() * 34 }));
  const bgGears    = Array.from({ length: 18 }, (_, i) => ({ x: i * 260 + 90, y: 120 + rng() * 240, r: 44 + rng() * 54, dir: i % 2 === 0 ? 1 : -1 }));
  const motes      = Array.from({ length: 36 }, () => ({ x: rng() * VW, y: rng() * 620, r: 1.0 + rng() * 1.8, vx: -9 - rng() * 10, vy: -4 + rng() * 8, a: 0.18 + rng() * 0.38 }));
  const raindrops  = Array.from({ length: 70 }, () => ({ x: rng() * VW, y: rng() * 680, len: 12 + rng() * 13, spd: 460 + rng() * 170 }));
  const snowflakes = Array.from({ length: 56 }, () => ({ x: rng() * VW, y: rng() * 660, r: 1.3 + rng() * 2.3, vx: -15 - rng() * 20, vy: 34 + rng() * 38, ph: rng() * 6.28 }));
  const stars      = Array.from({ length: 54 }, () => ({ x: rng() * VW, y: rng() * 360, r: 0.9 + rng() * 1.6, ph: rng() * 6.28 }));
  const fogBanks   = Array.from({ length: 7 },  (_, i) => ({ x: i * 115 - 60, yOff: -28 + (i % 3) * 16, w: 230 + rng() * 110, h: 64 + rng() * 28, spd: 11 + rng() * 10 }));
  const fireflies  = Array.from({ length: 16 }, () => ({ x: rng() * VW, y: 180 + rng() * 340, ph: rng() * 6.28, spd: 0.9 + rng() * 1.2, vx: -6 + rng() * 12, vy: -5 + rng() * 10 }));
  const sanctuarySpires = Array.from({ length: 24 }, (_, i) => ({ x: i * 240 + rng() * 65, w: 32 + rng() * 26, h: 120 + rng() * 110 }));
  const factoryStacks   = Array.from({ length: 20 }, (_, i) => ({ x: i * 280 + 40 + rng() * 60, w: 18 + rng() * 14, h: 140 + rng() * 85 }));

  // Live Runtime State
  const state = {
    started: false, won: false, endingStage: 0, endingTimer: 0,
    dead: false, deathTimer: 0, transitioning: false, transTimer: 0,
    deaths: save.deaths || 0, chIdx: save.chIdx || 0, cpIdx: save.cpIdx || 0,
    stageIdx: 0, activeTheme: 'forest', lightning: 0, boltX: 230, nextLightning: 3.8,
    time: 0, camX: 0, camY: 0, shake: 0, fade: 0, cueTimer: 0,
    whisperTimer: 0, eclipseClear: 0, ventSfxCd: 0, deathFlash: 0,
    particles: [], ripples: [], shockwaves: [], catTrail: []
  };

  let cur = null;

  const cat = {
    x: 92, yBottom: 2, w: 30, h: 24,
    vx: 0, vy: 0, facing: 1,
    grounded: false, coyote: 0, jumpBuffer: 0,
    pushing: false, grabbing: null, nearCrate: null,
    runPhase: 0, stepTimer: 0, blinkTimer: 2.5, blink: false,
    earTwitch: 0, squashX: 1, squashY: 1,
    lightExposure: 0, inLight: false, tailAng: 0, tailVel: 0,
    tilt: 0, ropeAngle: 0,
    onLift: null, onHLift: null, onSwing: null, onRope: null, ropeCd: 0
  };
  function haptic(ms = 12) { try { if (navigator && navigator.vibrate) navigator.vibrate(ms); } catch (_) {} }

  function showCue(num, name, story) {
    document.getElementById('cue-num').textContent = num;
    document.getElementById('cue-name').textContent = name;
    document.getElementById('cue-story').textContent = story || '';
    document.getElementById('chapter-cue').classList.add('show');
    state.cueTimer = 3.6;
  }

  function showWhisper(text) {
    const el = document.getElementById('whisper-box');
    el.textContent = text;
    el.classList.add('show');
    state.whisperTimer = 3.2;
  }

  function getStageIndexForX(def, wx) {
    if (!def.stages || !def.stages.length) return 0;
    let si = 0;
    for (let i = 0; i < def.stages.length; i++) {
      if (wx >= def.stages[i].startX) si = i;
    }
    return si;
  }

  function updateStageStrip() {
    if (!cur) return;
    const def = cur.def;
    const stages = def.stages || [];
    for (let i = 0; i < 3; i++) {
      const seg = document.getElementById(`st-seg-${i}`);
      const lbl = document.getElementById(`st-lbl-${i}`);
      const fill = document.getElementById(`st-fill-${i}`);
      if (!seg || !lbl || !fill) continue;
      const st = stages[i];
      if (st) {
        const icon = THEME_ICON[st.theme] || '';
        lbl.textContent = `${i + 1} · ${icon} ${st.short}`;
      }
      seg.classList.toggle('active', i === state.stageIdx);
      seg.classList.toggle('done', i < state.stageIdx);
      const sStart = st ? st.startX : 0;
      const sEnd = (stages[i + 1] ? stages[i + 1].startX : def.worldW - 120);
      let pct = 0;
      if (i < state.stageIdx) pct = 100;
      else if (i === state.stageIdx) pct = Math.max(0, Math.min(100, ((cat.x - sStart) / Math.max(1, sEnd - sStart)) * 100));
      fill.style.width = pct + '%';
    }
  }

  function updateHudCounters() {
    const ch = CHAPTERS[state.chIdx];
    document.getElementById('hud-chapter').textContent = `${ch.roman} · STAGE ${state.stageIdx + 1}/3`;
    document.getElementById('hud-shards').textContent = `✦ ${countChapterShards(state.chIdx)}/3`;
    document.getElementById('hud-deaths').textContent = `☠ ${state.deaths}`;
    updateStageStrip();
  }

  function refreshStartScreenButtons() {
    const startBtn = document.getElementById('btn-start');
    const newBtn = document.getElementById('btn-new-game');
    if (save.startedBefore && (save.chIdx > 0 || save.cpIdx > 0)) {
      const ch = CHAPTERS[save.chIdx];
      const cp = (ch.checkpoints && ch.checkpoints[save.cpIdx]) || ch.spawn;
      const stIdx = getStageIndexForX(ch, cp.x);
      startBtn.textContent = `Continuar · Niv. ${ch.roman} (Stage ${stIdx + 1}/3)`;
      newBtn.style.display = 'inline-block';
    } else {
      startBtn.textContent = 'Comenzar historia';
      newBtn.style.display = 'none';
    }
  }

  function startAtChapterCheckpoint(chIdx, cpIdx) {
    Audio.init();
    document.getElementById('chapter-menu').classList.remove('open');
    state.started = true; state.won = false; state.endingStage = 0;
    save.startedBefore = true; save.chIdx = chIdx; save.cpIdx = cpIdx; persistSave();
    document.getElementById('start-overlay').classList.add('hidden');
    document.getElementById('ending-card').classList.remove('show');
    document.getElementById('hud-top').classList.remove('faded');
    document.getElementById('stage-strip').classList.remove('faded');
    document.getElementById('controls').classList.remove('hidden');
    loadChapter(chIdx, cpIdx, true);
  }

  function buildChapterUI() {
    const menu = document.getElementById('chapter-menu');
    const pills = document.getElementById('start-chapters');
    menu.innerHTML = ''; pills.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'ch-header';
    head.innerHTML = `<span>30 STAGES · ✦ ${countTotalShards()}/30</span>`;
    const rbtn = document.createElement('button');
    rbtn.className = 'ch-reset-btn';
    rbtn.textContent = 'Reiniciar nivel';
    rbtn.onclick = () => startAtChapterCheckpoint(state.chIdx, 0);
    head.appendChild(rbtn);
    menu.appendChild(head);

    CHAPTERS.forEach((ch, idx) => {
      const sh = countChapterShards(idx);
      const done = !!save.completed[idx];
      const card = document.createElement('div');
      card.className = 'ch-card' + (idx === state.chIdx ? ' active' : '');

      const row = document.createElement('button');
      row.className = 'ch-row';
      const diffStars = ch.diffStars || '';
      row.innerHTML = `<span>${ch.roman} · ${ch.name}</span><span class="meta">${diffStars ? `<span class="diff-stars">${diffStars}</span> ` : ''}✦${sh}/3 ${done ? '✓' : (idx === state.chIdx ? '●' : '')}</span>`;
      row.onclick = () => startAtChapterCheckpoint(idx, 0);
      card.appendChild(row);

      // 3 Clickable Stage buttons right inside each Level card!
      const stRow = document.createElement('div');
      stRow.className = 'ch-stages';
      (ch.stages || []).forEach((st, si) => {
        const sb = document.createElement('button');
        sb.className = 'st-btn' + (idx === state.chIdx && si === state.stageIdx ? ' active' : '');
        const icon = THEME_ICON[st.theme] || '';
        sb.textContent = `S${si + 1} ${icon} ${st.short}`;
        sb.title = st.name;
        const cpTarget = st.cpIdx !== undefined ? st.cpIdx : si;
        sb.onclick = () => startAtChapterCheckpoint(idx, cpTarget);
        stRow.appendChild(sb);
      });
      card.appendChild(stRow);
      menu.appendChild(card);

      const p = document.createElement('button');
      p.className = 'sc-pill' + (done ? ' done' : '');
      p.textContent = ch.roman; p.title = `${ch.name}${ch.diffLabel ? ' · ' + ch.diffLabel : ''}`;
      p.onclick = () => startAtChapterCheckpoint(idx, 0);
      pills.appendChild(p);
    });
    refreshStartScreenButtons();
  }

  function loadChapter(idx, checkpointIdx = 0, announce = true) {
    state.chIdx = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
    const def = CHAPTERS[state.chIdx];
    const diff = getDifficultyProfile(def.diff);
    const cps = def.checkpoints && def.checkpoints.length ? def.checkpoints : [def.spawn];
    state.cpIdx = Math.max(0, Math.min(cps.length - 1, checkpointIdx));
    save.chIdx = state.chIdx; save.cpIdx = state.cpIdx; save.deaths = state.deaths;
    persistSave();

    const sp = cps[state.cpIdx];
    state.stageIdx = getStageIndexForX(def, sp.x);
    const activeStage = (def.stages && def.stages[state.stageIdx]) || { theme: 'forest', skyTone: def.skyTone, name: def.name };
    state.activeTheme = activeStage.theme || 'forest';
    rebuildStaticCaches(activeStage.skyTone || def.skyTone, state.activeTheme);

    cur = {
      def,
      diff,
      checkpoints: cps.map((c, i) => ({ ...c, lit: i <= state.cpIdx })),
      solids: def.solids.map(s => ({ ...s })),
      crates: (def.crates || []).map(c => ({ ...c, vx: 0, vy: 0, floating: false, onLift: null, onHLift: null })),
      traps: (def.traps || []).map(t => ({ ...t, snapped: false, disarmed: false })),
      boulders: (def.boulders || []).map(b => ({ ...b, speed: b.speed * diff.boulderSpeedMul, state: 'hanging', vx: 0, vy: 0, rot: 0 })),
      crushers: (def.crushers || []).map(cr => ({ ...cr, period: cr.period * diff.crusherPeriodMul, yBottom: cr.baseY + cr.liftH, prevY: cr.baseY + cr.liftH, slammed: false })),
      waters: (def.waters || []).map(w => ({ ...w })),
      bridges: (def.bridges || []).map(b => ({ ...b, delay: (b.delay || 0.84) * diff.bridgeDelayMul, state: 'idle', timer: 0, vy: 0, shake: 0 })),
      lifts: (def.lifts || []).map(l => ({ ...l, speed: l.speed * diff.liftSpeedMul, pauseDur: (l.pauseDur || 1.2) * diff.pauseMul, yTop: l.minY, dir: 1, pause: 0.35, dy: 0 })),
      hLifts: (def.hLifts || []).map(l => ({ ...l, speed: l.speed * diff.hLiftSpeedMul, pauseDur: (l.pauseDur || 1.0) * diff.pauseMul, x: l.minX, dir: 1, pause: 0.4, dx: 0 })),
      swingPlats: (def.swingPlats || []).map(sp2 => {
        const speed = sp2.speed * diff.swingSpeedMul;
        const ang = Math.sin(sp2.phase || 0) * sp2.maxAng;
        const cx = sp2.ax + Math.sin(ang) * sp2.len;
        const yTop = sp2.ay - Math.cos(ang) * sp2.len;
        return { ...sp2, speed, x: cx - sp2.w * 0.5, yTop, dx: 0, dy: 0 };
      }),
      vents: (def.vents || []).map(v => ({ ...v, active: !!v.always })),
      wisps: (def.wisps || []).map(w => ({
        ...w,
        speed: (w.speed || 1.3) * diff.wispSpeedMul,
        ampX: (w.ampX || 0) * diff.wispAmpMul,
        ampY: (w.ampY || 0) * diff.wispAmpMul,
        wx: w.x, wy: w.y
      })),
      spikes: (def.spikes || []).map(sk => ({ ...sk, period: (sk.period || 3.4) * diff.spikePeriodMul, ext: 0, warning: false })),
      levers: (def.levers || []).map(lv => ({ ...lv, pulled: lv.x < sp.x - 40, bridgeAmt: lv.x < sp.x - 40 ? 1 : 0 })),
      springs: (def.springs || []).map(spg => ({ ...spg, squash: 0 })),
      icicles: (def.icicles || []).map(ic => ({ ...ic, y: ic.topY, state: 'hanging', timer: 0, vy: 0 })),
      saws: (def.saws || []).map(s => ({ ...s, speed: s.speed * diff.sawSpeedMul, maxAng: s.maxAng * diff.sawAngMul })),
      spiders: (def.spiders || []).map(sp2 => ({ ...sp2, state: 'idle', timer: 0, tipY: sp2.baseY + 205, crackAlpha: 0 })),
      searchlights: (def.searchlights || []).map(sl => ({ ...sl, curAng: 0, alert: 0 })),
      ropes: (def.ropes || []).map(rp => ({ ...rp, ang: (rp.phase || 0), angVel: 0 })),
      spiderChase: def.spiderChase ? { ...def.spiderChase, x: def.spiderChase.startX, active: sp.x >= def.spiderChase.triggerX && sp.x < def.spiderChase.stopX, done: sp.x >= def.spiderChase.stopX, legPhase: 0, roarCd: 0 } : null,
      plates: (def.plates || []).map(p => ({ ...p, timed: p.timed > 0 ? +(p.timed * diff.timedMul).toFixed(2) : 0, pressed: false, wasPressed: false, latched: false, timer: 0, tickAcc: 0 })),
      gates: (def.gates || []).map(g => ({ ...g, openAmt: 0 })),
      puddles: (def.puddles || []).map(p => ({ ...p })),
      crows: (def.crows || []).map(c => ({ ...c, flying: false, vx: 0, vy: 0, wing: Math.random() * 6 })),
      props: (def.props || []).map(p => ({ ...p })),
      memories: (def.memories || []).map(m => ({ ...m, read: m.x < sp.x - 40 })),
      shards: (def.shards || []).map((sh, i) => ({ ...sh, idx: i, collected: !!save.shards[`${state.chIdx}_${i}`] })),
      albaSighting: def.albaSighting ? { ...def.albaSighting, fled: def.albaSighting.triggerX < sp.x - 80, vx: 0 } : null,
      cage: def.finaleCage ? { ...def.finaleCage, y: def.finaleCage.topY, released: false, openAmt: 0, albaX: def.finaleCage.x, albaY: def.finaleCage.topY, albaFree: false } : null
    };

    cat.x = sp.x; cat.yBottom = sp.y + 2;
    cat.vx = 0; cat.vy = 0; cat.facing = 1;
    cat.grounded = false; cat.coyote = 0; cat.jumpBuffer = 0;
    cat.lightExposure = 0; cat.inLight = false; cat.tailAng = 0; cat.tailVel = 0;
    cat.onLift = null; cat.onHLift = null; cat.onSwing = null; cat.onRope = null; cat.ropeCd = 0; cat.grabbing = null; cat.nearCrate = null;
    state.dead = false; state.deathTimer = 0;
    state.transitioning = false; state.transTimer = 0;
    state.won = false; state.endingStage = 0; state.endingTimer = 0; state.eclipseClear = 0;
    state.fade = 0.85; state.lightning = 0; state.deathFlash = 0;
    state.particles = []; state.ripples = []; state.shockwaves = []; state.catTrail = [];
    document.getElementById('whisper-box').classList.remove('show');
    state.camX = Math.max(0, Math.min(def.worldW - VW, cat.x - VW * 0.44));
    state.camY = Math.max(0, cat.yBottom - 45) * 0.65;
    Audio.setTheme(state.activeTheme);
    updateHudCounters();
    buildChapterUI();
    if (announce && state.started) {
      const diffTag = def.diffLabel ? ` · ${def.diffLabel}` : '';
      if (state.stageIdx === 0) showCue(`${def.num}${diffTag}`, def.name, def.story);
      else showCue(`${def.num} · STAGE ${state.stageIdx + 1} / 3`, activeStage.name, activeStage.hint || def.story);
    }
  }
  loadChapter(save.chIdx, save.cpIdx, false);

  // =========================================================================
  // iOS SAFARI ZOOM BLOCKERS + NATIVE MULTI-TOUCH + MOUSE/KEYBOARD CONTROLS
  // =========================================================================
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(evt => {
    document.addEventListener(evt, e => e.preventDefault(), { passive: false });
  });
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
  document.addEventListener('touchstart', e => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', e => {
    if (e.target.closest('.chapter-menu')) return;
    e.preventDefault();
  }, { passive: false });
  let lastDocTouchEnd = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastDocTouchEnd <= 350 && !e.target.closest('button, .overlay, .chapter-menu, .hud-top, .ending-card')) {
      e.preventDefault();
    }
    lastDocTouchEnd = now;
  }, { passive: false });

  const input = { keyLeft: false, keyRight: false, keyGrab: false, touchDir: 0, touchGrab: false };
  const movePad = document.getElementById('move-pad');
  const jumpPad = document.getElementById('jump-pad');
  const grabPad = document.getElementById('grab-pad');
  const visLeft = document.getElementById('vis-left');
  const visRight = document.getElementById('vis-right');

  let lastTouchTs = 0;
  const isTouchGhostMouse = () => (Date.now() - lastTouchTs) < 650;

  let activeMoveTouchId = null, mouseMoving = false;
  function updateMoveX(clientX) {
    const r = movePad.getBoundingClientRect();
    input.touchDir = clientX < (r.left + r.width * 0.5) ? -1 : 1;
    visLeft.classList.toggle('active', input.touchDir === -1);
    visRight.classList.toggle('active', input.touchDir === 1);
  }
  function stopMoveInput() {
    activeMoveTouchId = null; mouseMoving = false; input.touchDir = 0;
    visLeft.classList.remove('active'); visRight.classList.remove('active');
  }

  movePad.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); Audio.init();
    document.getElementById('chapter-menu').classList.remove('open');
    const t = e.changedTouches[0];
    if (t) { activeMoveTouchId = t.identifier; updateMoveX(t.clientX); }
  }, { passive: false });
  movePad.addEventListener('touchmove', e => {
    e.preventDefault(); e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === activeMoveTouchId) { updateMoveX(t.clientX); break; }
    }
  }, { passive: false });
  const endMoveTouch = e => {
    e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeMoveTouchId) { stopMoveInput(); break; }
    }
  };
  movePad.addEventListener('touchend', endMoveTouch, { passive: false });
  movePad.addEventListener('touchcancel', endMoveTouch, { passive: false });

  movePad.addEventListener('mousedown', e => {
    if (isTouchGhostMouse()) return;
    e.preventDefault(); Audio.init();
    document.getElementById('chapter-menu').classList.remove('open');
    mouseMoving = true; updateMoveX(e.clientX);
  });
  window.addEventListener('mousemove', e => { if (mouseMoving) updateMoveX(e.clientX); });
  window.addEventListener('mouseup', () => { if (mouseMoving) stopMoveInput(); });

  const getJumpBuf = () => (cur && cur.diff ? cur.diff.jumpBufferTime : 0.20);
  const jumpTouchIds = new Set();
  function fireJumpVisual(on) { jumpPad.classList.toggle('active', on); }
  jumpPad.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); Audio.init();
    document.getElementById('chapter-menu').classList.remove('open');
    for (let i = 0; i < e.changedTouches.length; i++) jumpTouchIds.add(e.changedTouches[i].identifier);
    fireJumpVisual(true); cat.jumpBuffer = getJumpBuf();
  }, { passive: false });
  jumpPad.addEventListener('touchmove', e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  const endJumpTouch = e => {
    e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now();
    for (let i = 0; i < e.changedTouches.length; i++) jumpTouchIds.delete(e.changedTouches[i].identifier);
    if (jumpTouchIds.size === 0) fireJumpVisual(false);
  };
  jumpPad.addEventListener('touchend', endJumpTouch, { passive: false });
  jumpPad.addEventListener('touchcancel', endJumpTouch, { passive: false });

  jumpPad.addEventListener('mousedown', e => {
    if (isTouchGhostMouse()) return;
    e.preventDefault(); Audio.init();
    document.getElementById('chapter-menu').classList.remove('open');
    fireJumpVisual(true); cat.jumpBuffer = getJumpBuf();
  });
  jumpPad.addEventListener('mouseup', () => fireJumpVisual(false));
  jumpPad.addEventListener('mouseleave', () => fireJumpVisual(false));

  const grabTouchIds = new Set();
  grabPad.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); Audio.init();
    for (let i = 0; i < e.changedTouches.length; i++) grabTouchIds.add(e.changedTouches[i].identifier);
    input.touchGrab = true; grabPad.classList.add('active');
  }, { passive: false });
  grabPad.addEventListener('touchmove', e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  const endGrabTouch = e => {
    e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now();
    for (let i = 0; i < e.changedTouches.length; i++) grabTouchIds.delete(e.changedTouches[i].identifier);
    if (grabTouchIds.size === 0) { input.touchGrab = false; grabPad.classList.remove('active'); }
  };
  grabPad.addEventListener('touchend', endGrabTouch, { passive: false });
  grabPad.addEventListener('touchcancel', endGrabTouch, { passive: false });

  grabPad.addEventListener('mousedown', e => {
    if (isTouchGhostMouse()) return;
    e.preventDefault(); Audio.init();
    input.touchGrab = true; grabPad.classList.add('active');
  });
  const endGrabMouse = () => { if (grabTouchIds.size === 0) { input.touchGrab = false; grabPad.classList.remove('active'); } };
  grabPad.addEventListener('mouseup', endGrabMouse);
  grabPad.addEventListener('mouseleave', endGrabMouse);

  canvas.addEventListener('touchstart', e => { e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchmove', e => { e.preventDefault(); }, { passive: false });

  window.addEventListener('keydown', e => {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp'].includes(e.code)) e.preventDefault();
    Audio.init();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.keyLeft = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.keyRight = true;
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.keyGrab = true;
    if (!e.repeat && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) cat.jumpBuffer = getJumpBuf();
    if (!e.repeat && e.code === 'KeyR' && state.started && !state.won) loadChapter(state.chIdx, state.cpIdx, false);
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.keyLeft = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.keyRight = false;
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.keyGrab = false;
  });

  document.getElementById('btn-chapters').onclick = () => document.getElementById('chapter-menu').classList.toggle('open');
  document.getElementById('btn-mute').onclick = e => { Audio.init(); Audio.setMuted(!Audio.muted); e.target.textContent = Audio.muted ? '🔇' : '🔊'; };
  document.getElementById('btn-restart').onclick = () => { Audio.init(); if (state.started && !state.won) loadChapter(state.chIdx, state.cpIdx, false); };
  document.getElementById('btn-start').onclick = () => {
    Audio.init(); state.started = true; save.startedBefore = true; persistSave();
    document.getElementById('start-overlay').classList.add('hidden');
    document.getElementById('controls').classList.remove('hidden');
    const st = cur.def.stages[state.stageIdx];
    const diffTag = cur.def.diffLabel ? ` · ${cur.def.diffLabel}` : '';
    showCue(
      state.stageIdx === 0 ? `${cur.def.num}${diffTag}` : `${cur.def.num} · STAGE ${state.stageIdx + 1} / 3`,
      state.stageIdx === 0 ? cur.def.name : st.name,
      state.stageIdx === 0 ? cur.def.story : (st.hint || cur.def.story)
    );
  };
  document.getElementById('btn-new-game').onclick = () => {
    state.deaths = 0; save.deaths = 0;
    startAtChapterCheckpoint(0, 0);
  };
  document.getElementById('btn-replay').onclick = () => {
    state.deaths = 0; save.deaths = 0;
    startAtChapterCheckpoint(0, 0);
  };
  document.getElementById('btn-end-chapters').onclick = () => {
    document.getElementById('hud-top').classList.remove('faded');
    document.getElementById('chapter-menu').classList.add('open');
  };

  function spawnParticles(wx, y, count, color, speed = 135, life = 0.5) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length > 96) state.particles.shift();
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.8) * speed;
      state.particles.push({ wx, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s + 70, r: 1.3 + Math.random()*2.3, life, maxLife: life, color });
    }
  }
  function spawnRipple(wx, y) {
    if (state.ripples.length > 14) state.ripples.shift();
    state.ripples.push({ wx, y, r: 2, maxR: 22 + Math.random() * 12, a: 0.7 });
  }
  function spawnShockwave(wx, y, maxR = 46, a = 0.65) {
    if (state.shockwaves.length > 10) state.shockwaves.shift();
    state.shockwaves.push({ wx, y, r: 4, maxR, a, maxA: a });
  }
  function killCat(drown = false) {
    if (state.dead || state.won || state.transitioning) return;
    state.dead = true; state.deathTimer = 0.52; state.deathFlash = 0.65;
    state.deaths++; save.deaths = state.deaths; persistSave();
    state.shake = drown ? 6 : 13;
    updateHudCounters();
    spawnShockwave(cat.x + cat.w/2, cat.yBottom + cat.h/2, drown ? 38 : 64, 0.78);
    if (drown) {
      Audio.splash();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + 12, 16, 'rgba(235,235,235,0.75)', 135, 0.52);
      spawnRipple(cat.x + cat.w/2, cat.yBottom + 8);
    } else {
      Audio.snap();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + cat.h/2, 22, '#050505', 195, 0.62);
      spawnParticles(cat.x + cat.w/2, cat.yBottom + cat.h/2, 12, '#ffffff', 165, 0.38);
    }
  }

  function boxOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.yBottom < b.yBottom + b.h && a.yBottom + a.h > b.yBottom;
  }
  function getSawPos(s) {
    const ang = Math.sin(state.time * s.speed + s.phase) * s.maxAng;
    return { x: s.ax + Math.sin(ang) * s.len, y: s.ay - Math.cos(ang) * s.len };
  }
  function isInPuddle(wx, y) {
    return cur.puddles.some(p => wx >= p.x && wx <= p.x + p.w && Math.abs(y - p.y) < 4);
  }
  function getAllSolids(excludeCrate = null) {
    const arr = cur.solids.slice();
    cur.bridges.forEach(b => { if (b.state !== 'gone') arr.push(b); });
    cur.levers.forEach(lv => {
      if (lv.bridge && lv.bridgeAmt > 0.72) arr.push(lv.bridge);
    });
    cur.lifts.forEach(l => arr.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isLift: true, ref: l }));
    cur.hLifts.forEach(l => arr.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isHLift: true, ref: l }));
    cur.swingPlats.forEach(sp => arr.push({ x: sp.x, yBottom: sp.yTop - sp.h, w: sp.w, h: sp.h, isSwing: true, ref: sp }));
    cur.gates.forEach(g => {
      if (g.openAmt < 0.78) arr.push({ x: g.x, yBottom: g.yBottom + g.openAmt * 98, w: g.w, h: g.h });
    });
    cur.crates.forEach(c => { if (c !== excludeCrate) arr.push(c); });
    return arr;
  }

  // =========================================================================
  // FIXED-TIMESTEP PHYSICS, 30-STAGE BIOME ENGINE & NEW MECHANICS (1/60s)
  // =========================================================================
  const FIXED_DT = 1 / 60;
  function step(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.lightning > 0) state.lightning = Math.max(0, state.lightning - dt * 2.5);
    if (state.deathFlash > 0) state.deathFlash = Math.max(0, state.deathFlash - dt * 2.8);
    if (state.fade > 0 && !state.transitioning) state.fade = Math.max(0, state.fade - dt * 1.9);
    if (state.ventSfxCd > 0) state.ventSfxCd -= dt;
    if (state.cueTimer > 0) {
      state.cueTimer -= dt;
      if (state.cueTimer <= 0) document.getElementById('chapter-cue').classList.remove('show');
    }
    if (state.whisperTimer > 0) {
      state.whisperTimer -= dt;
      if (state.whisperTimer <= 0) document.getElementById('whisper-box').classList.remove('show');
    }

    // Dynamic Stage Biome Weather Particles & Ground Fog
    bgClouds.forEach(c => { c.x += c.spd * dt; if (c.x > VW + 180) c.x = -180; });
    fogBanks.forEach(f => { f.x -= f.spd * dt; if (f.x < -f.w) f.x = VW + 140; });
    if (state.activeTheme === 'forest' || state.activeTheme === 'cave' || state.activeTheme === 'sanctuary') {
      fireflies.forEach(ff => {
        ff.x += (ff.vx + Math.sin(state.time * 1.3 + ff.ph) * 8) * dt;
        ff.y += (ff.vy + Math.cos(state.time * 1.1 + ff.ph) * 6) * dt;
        if (ff.x < -20) ff.x = VW + 20; else if (ff.x > VW + 20) ff.x = -20;
        if (ff.y < 100) ff.y = GROUND_Y - 12; else if (ff.y > GROUND_Y) ff.y = 110;
      });
    }
    motes.forEach(m => {
      const up = (state.activeTheme === 'sanctuary' || state.activeTheme === 'cave' || state.won) ? -22 : m.vy;
      m.x += m.vx * dt; m.y += up * dt + Math.sin(state.time * 1.5 + m.x * 0.02) * 4 * dt;
      if (m.x < -10) m.x = VW + 10;
      if (m.y < -10) m.y = GROUND_Y + 20;
      if (m.y > GROUND_Y + 30) m.y = -10;
    });

    if (state.activeTheme === 'rain' || state.activeTheme === 'storm') {
      const slant = state.activeTheme === 'storm' ? 0.34 : 0.22;
      raindrops.forEach(r => {
        r.x -= r.spd * slant * dt; r.y += r.spd * dt;
        if (r.y > GROUND_Y - 4) { r.y = -20; r.x = Math.random() * (VW + 150); }
      });
      if (Math.random() < 0.24 && cur.puddles.length) {
        const pd = cur.puddles[Math.floor(Math.random() * cur.puddles.length)];
        spawnRipple(pd.x + Math.random() * pd.w, pd.y);
      }
      if (state.activeTheme === 'storm') {
        state.nextLightning -= dt;
        if (state.nextLightning <= 0) {
          state.lightning = 0.85;
          state.boltX = 80 + Math.random() * (VW - 160);
          state.nextLightning = 3.8 + Math.random() * 4.5;
          if (state.started) Audio.thunder();
        }
      }
    } else if (state.activeTheme === 'snow') {
      snowflakes.forEach(s => {
        s.x += (s.vx + Math.sin(state.time * 1.8 + s.ph) * 16) * dt;
        s.y += s.vy * dt;
        if (s.x < -10) s.x = VW + 10;
        if (s.y > GROUND_Y - 2) { s.y = -12; s.x = Math.random() * VW; }
      });
    }

    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += 28 * dt; rp.a -= 1.35 * dt;
      if (rp.a <= 0 || rp.r > rp.maxR) state.ripples.splice(i, 1);
    }
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 8.5) + 45 * dt;
      sw.a = sw.maxA * Math.max(0, 1 - sw.r / sw.maxR);
      if (sw.r >= sw.maxR || sw.a <= 0.01) state.shockwaves.splice(i, 1);
    }
    for (let i = state.catTrail.length - 1; i >= 0; i--) {
      const tr = state.catTrail[i];
      tr.life -= dt;
      tr.y += 10 * dt;
      if (tr.life <= 0) state.catTrail.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt; if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.vy -= 480 * dt; p.wx += p.vx * dt; p.y += p.vy * dt;
    }

    cur.crows.forEach(cr => {
      if (!cr.flying && state.started && Math.hypot(cat.x - cr.x, cat.yBottom - cr.y) < 130) {
        cr.flying = true;
        cr.vx = (cr.x >= cat.x ? 1 : -1) * (98 + Math.random() * 45);
        cr.vy = 115 + Math.random() * 45;
        Audio.crow();
      }
      if (cr.flying) { cr.x += cr.vx * dt; cr.y += cr.vy * dt; cr.wing += dt * 16; }
    });

    cat.blinkTimer -= dt;
    if (cat.blinkTimer <= 0) {
      cat.blink = true;
      if (cat.blinkTimer <= -0.11) { cat.blink = false; cat.blinkTimer = 2.4 + Math.random() * 2.8; }
    }
    cat.earTwitch = Math.max(0, cat.earTwitch - dt * 5);
    if (Math.random() < 0.004) cat.earTwitch = 1;

    if (!state.started) return;

    // PLAYABLE CINEMATIC FINALE (Level X)
    if (state.won) {
      state.endingTimer += dt;
      state.eclipseClear = Math.min(1, state.eclipseClear + dt * 0.45);
      const pairX = cur.cage ? (cat.x + cur.cage.albaX) * 0.5 : cat.x;
      const targetCamX = Math.max(0, Math.min(cur.def.worldW - VW, pairX - VW * 0.5));
      state.camX += (targetCamX - state.camX) * dt * 2.2;
      state.camY += (24 - state.camY) * dt * 1.4;
      if (Math.random() < 0.25) spawnParticles(pairX + (Math.random() - 0.5) * 160, 8, 1, 'rgba(255,255,255,0.75)', 45, 1.4);
      if (state.endingStage === 1 && state.endingTimer > 2.2) {
        state.endingStage = 2;
        document.getElementById('ep-stats').textContent = `10 / 10 NIVELES · ✦ ${countTotalShards()}/30 · ☠ ${state.deaths}`;
        document.getElementById('ending-card').classList.add('show');
      }
      return;
    }

    if (state.transitioning) {
      state.fade = Math.min(1, state.fade + dt * 2.3);
      state.transTimer -= dt;
      if (state.transTimer <= 0) loadChapter(state.chIdx + 1, 0, true);
      return;
    }
    if (state.dead) {
      state.deathTimer -= dt;
      if (state.deathTimer <= 0) loadChapter(state.chIdx, state.cpIdx, false);
      return;
    }

    // LIVE STAGE TRANSITIONS INSIDE EACH LEVEL!
    if (cur.def.stages && cur.def.stages.length > 1) {
      const newSi = getStageIndexForX(cur.def, cat.x);
      if (newSi !== state.stageIdx) {
        const enteringForward = newSi > state.stageIdx;
        state.stageIdx = newSi;
        const st = cur.def.stages[newSi];
        state.activeTheme = st.theme || 'forest';
        rebuildStaticCaches(st.skyTone || cur.def.skyTone, state.activeTheme);
        Audio.setTheme(state.activeTheme);
        updateHudCounters();
        buildChapterUI();
        if (enteringForward) {
          Audio.stageClear();
          showCue(`${cur.def.num} · STAGE ${newSi + 1} / 3`, st.name, st.hint || '');
        }
      }
    }
    updateStageStrip();

    // Memory Stones
    cur.memories.forEach(m => {
      if (!m.read && Math.hypot((cat.x + cat.w/2) - m.x, cat.yBottom - m.y) < 40) {
        m.read = true; Audio.memory();
        spawnParticles(m.x, m.y + 22, 12, '#ffffff', 90, 0.7);
        showWhisper(m.text);
      }
    });

    // Collectible Light Shards (generous 30px pickup radius!)
    cur.shards.forEach(sh => {
      if (!sh.collected && Math.hypot((cat.x + cat.w/2) - sh.x, (cat.yBottom + cat.h/2) - sh.y) < 30) {
        sh.collected = true;
        save.shards[`${state.chIdx}_${sh.idx}`] = true;
        persistSave();
        Audio.shard();
        spawnShockwave(sh.x, sh.y, 44, 0.72);
        spawnParticles(sh.x, sh.y, 18, '#ffffff', 145, 0.65);
        updateHudCounters();
        buildChapterUI();
      }
    });

    // Alba Sightings
    if (cur.albaSighting) {
      const a = cur.albaSighting;
      if (!a.fled && cat.x > a.triggerX) {
        a.fled = true; a.vx = 185; Audio.meow();
        spawnParticles(a.x, a.y + 12, 8, '#ffffff', 95, 0.5);
      }
      if (a.fled) a.x += a.vx * dt;
    }

    // 1. Vertical Lifts, Horizontal Gondolas & NEW Swinging Hanging Platforms!
    cur.lifts.forEach(l => {
      l.dy = 0;
      if (l.pause > 0) { l.pause -= dt; return; }
      const prev = l.yTop;
      l.yTop += l.dir * l.speed * dt;
      if (l.yTop >= l.maxY) { l.yTop = l.maxY; l.dir = -1; l.pause = l.pauseDur || 1.2; }
      else if (l.yTop <= l.minY) { l.yTop = l.minY; l.dir = 1; l.pause = l.pauseDur || 1.2; }
      l.dy = l.yTop - prev;
    });
    cur.hLifts.forEach(l => {
      l.dx = 0;
      if (l.pause > 0) { l.pause -= dt; return; }
      const prev = l.x;
      l.x += l.dir * l.speed * dt;
      if (l.x >= l.maxX) { l.x = l.maxX; l.dir = -1; l.pause = l.pauseDur || 1.0; }
      else if (l.x <= l.minX) { l.x = l.minX; l.dir = 1; l.pause = l.pauseDur || 1.0; }
      l.dx = l.x - prev;
    });
    cur.swingPlats.forEach(sp => {
      const prevX = sp.x, prevY = sp.yTop;
      const ang = Math.sin(state.time * sp.speed + (sp.phase || 0)) * sp.maxAng;
      const cx = sp.ax + Math.sin(ang) * sp.len;
      sp.yTop = sp.ay - Math.cos(ang) * sp.len;
      sp.x = cx - sp.w * 0.5;
      sp.dx = sp.x - prevX; sp.dy = sp.yTop - prevY;
    });
    if (cat.onLift) cat.yBottom += cat.onLift.dy;
    if (cat.onHLift) cat.x += cat.onHLift.dx;
    if (cat.onSwing) { cat.x += cat.onSwing.dx; cat.yBottom += cat.onSwing.dy; }
    cur.crates.forEach(c => {
      if (c.onLift) c.yBottom += c.onLift.dy;
      if (c.onHLift) c.x += c.onHLift.dx;
    });

    // NEW: Drawbridge Levers!
    cur.levers.forEach(lv => {
      if (!lv.pulled && Math.abs((cat.x + cat.w * 0.5) - lv.x) < 28 && Math.abs(cat.yBottom - lv.yBottom) < 42) {
        lv.pulled = true; Audio.lever(); state.shake = 5;
        spawnParticles(lv.x, lv.yBottom + 24, 14, '#ffffff', 110, 0.5);
        showWhisper('✦ Puente levadizo activado');
      }
      if (lv.pulled && lv.bridgeAmt < 1) {
        lv.bridgeAmt = Math.min(1, lv.bridgeAmt + dt * 1.9);
      }
    });

    // NEW: Steam Updraft Vents (non-lethal fun vertical boost!)
    cur.vents.forEach(v => {
      if (v.always) v.active = true;
      else {
        const period = v.period || 3.4;
        const cyc = ((state.time + (v.phase || 0)) % period) / period;
        v.active = cyc < (v.activeFrac || 0.65);
      }
      if (v.active) {
        const vBox = { x: v.x, yBottom: v.y, w: v.w, h: v.h };
        if (boxOverlap(cat, vBox)) {
          cat.vy = Math.min(345, cat.vy + 2350 * dt);
          cat.grounded = false; cat.coyote = 0; cat.onLift = null; cat.onHLift = null; cat.onSwing = null;
          if (state.ventSfxCd <= 0) { Audio.vent(); state.ventSfxCd = 0.24; }
          if (Math.random() < 0.45) spawnParticles(cat.x + cat.w * 0.5, cat.yBottom, 1, 'rgba(245,245,245,0.6)', 50, 0.35);
        }
      }
    });

    // 2. Bouncy Forest Mushrooms (Springs — generous 785 power!)
    cur.springs.forEach(spg => {
      if (spg.squash > 0) spg.squash = Math.max(0, spg.squash - dt * 5);
      const sBox = { x: spg.x - 18, yBottom: spg.y, w: 36, h: 16 };
      if (cat.vy <= 45 && boxOverlap(cat, sBox)) {
        cat.vy = spg.power || 785;
        cat.grounded = false; cat.coyote = 0; cat.onLift = null; cat.onHLift = null; cat.onSwing = null;
        cat.squashX = 0.72; cat.squashY = 1.32;
        spg.squash = 1;
        Audio.spring();
        spawnParticles(spg.x, spg.y + 12, 10, '#ffffff', 120, 0.45);
      }
    });

    const P = cur.diff;

    // NEW: Drifting Ghost Wisps (scaled by level difficulty!)
    cur.wisps.forEach(w => {
      const t = state.time * (w.speed || 1.35) + (w.phase || 0);
      w.wx = w.x + Math.sin(t) * (w.ampX || 0);
      w.wy = w.y + Math.cos(t) * (w.ampY || 0);
      if (Math.hypot((cat.x + cat.w * 0.5) - w.wx, (cat.yBottom + cat.h * 0.5) - w.wy) < (w.r || 13) + P.wispHitPad) {
        killCat(false); return;
      }
    });
    if (state.dead) return;

    // NEW: Retractable Floor Spikes (rhythmic, faster & tighter in later levels!)
    cur.spikes.forEach(sk => {
      const period = sk.period || 3.4;
      const cyc = ((state.time + (sk.phase || 0)) % period) / period;
      if (cyc < P.spikeSafeEnd) { sk.ext = 0; sk.warning = false; }
      else if (cyc < P.spikeWarnEnd) { sk.ext = 0.14; sk.warning = true; }
      else if (cyc < 0.90) { sk.ext = Math.min(1, sk.ext + dt * 13); sk.warning = false; }
      else { sk.ext = Math.max(0, sk.ext - dt * 9); sk.warning = false; }
      if (sk.ext > 0.52) {
        if (boxOverlap(cat, { x: sk.x + P.spikeInset, yBottom: sk.yBottom, w: sk.w - P.spikeInset * 2, h: 19 * sk.ext })) {
          killCat(false); return;
        }
      }
    });
    if (state.dead) return;

    // 3. Falling Cave Stalactites (0.85s Lv.I -> 0.40s Lv.X!)
    cur.icicles.forEach(ic => {
      if (ic.state === 'hanging') {
        if (Math.abs((cat.x + cat.w/2) - ic.x) < P.icicleTriggerDx && cat.yBottom < ic.topY) {
          ic.state = 'tremble'; ic.timer = P.icicleTremble; Audio.rumble();
        }
      } else if (ic.state === 'tremble') {
        ic.timer -= dt;
        if (Math.random() < 0.5) spawnParticles(ic.x + (Math.random()-0.5)*12, ic.y - 26, 1, 'rgba(235,235,235,0.72)', 40, 0.4);
        if (ic.timer <= 0) { ic.state = 'falling'; ic.vy = -105; }
      } else if (ic.state === 'falling') {
        ic.vy -= P.icicleGrav * dt; ic.y += ic.vy * dt;
        const icBox = { x: ic.x - P.icicleHalfW, yBottom: ic.y - 26, w: P.icicleHalfW * 2, h: 24 };
        if (boxOverlap(cat, icBox)) { killCat(false); return; }
        if (ic.y - 28 <= ic.baseY) {
          ic.state = 'broken'; state.shake = 4; Audio.slam();
          spawnParticles(ic.x, ic.baseY + 4, 10, 'rgba(215,215,215,0.65)', 120, 0.4);
        }
      }
    });
    if (state.dead) return;

    // 4. Iron Crushers (progressive cadence & hitbox precision!)
    cur.crushers.forEach(cr => {
      cr.prevY = cr.yBottom;
      const cyc = ((state.time + cr.phase) % cr.period) / cr.period;
      if (cyc < P.crusherIdleEnd) { cr.yBottom = cr.baseY + cr.liftH; cr.slammed = false; }
      else if (cyc < P.crusherWarnEnd) { cr.yBottom = cr.baseY + cr.liftH - Math.sin(state.time * 74) * 3.0; }
      else if (cyc < P.crusherDropEnd) {
        const t = (cyc - P.crusherWarnEnd) / Math.max(0.02, P.crusherDropEnd - P.crusherWarnEnd);
        cr.yBottom = cr.baseY + cr.liftH * (1 - t * t);
      } else if (cyc < P.crusherSlamEnd) {
        cr.yBottom = cr.baseY;
        if (!cr.slammed) {
          cr.slammed = true;
          if (Math.abs(cat.x - cr.x) < 280) { state.shake = 6; Audio.slam(); spawnShockwave(cr.x + cr.w * 0.5, cr.baseY + 4, 48, 0.52); }
          spawnParticles(cr.x + cr.w * 0.5, cr.baseY + 3, 10, 'rgba(225,225,225,0.65)', 125, 0.38);
          // Hydraulic side steam bursts
          spawnParticles(cr.x + 2, cr.baseY + 14, 4, 'rgba(248,225,190,0.58)', 90, 0.42);
          spawnParticles(cr.x + cr.w - 2, cr.baseY + 14, 4, 'rgba(248,225,190,0.58)', 90, 0.42);
        }
      } else {
        const t = (cyc - P.crusherSlamEnd) / Math.max(0.02, 1 - P.crusherSlamEnd);
        cr.yBottom = cr.baseY + cr.liftH * t;
      }
      if (boxOverlap(cat, { x: cr.x + P.crusherInset, yBottom: cr.yBottom, w: cr.w - P.crusherInset * 2, h: 92 })) { killCat(false); return; }
    });
    if (state.dead) return;

    // 5. Canopy Spider Strikes (0.95s telegraph Lv.I -> 0.48s Limbo-fast Lv.X!)
    cur.spiders.forEach(sp => {
      if (sp.crackAlpha > 0) sp.crackAlpha = Math.max(0, sp.crackAlpha - dt * 0.35);
      const dx = Math.abs((cat.x + cat.w * 0.5) - sp.x);
      if (sp.state === 'idle') {
        sp.tipY = sp.baseY + 205 + Math.sin(state.time * 2.3 + sp.x) * 6;
        if (dx < P.spiderTriggerDx) { sp.state = 'telegraph'; sp.timer = P.spiderTelegraph; Audio.spider(); }
      } else if (sp.state === 'telegraph') {
        sp.timer -= dt; sp.tipY = sp.baseY + 195 + Math.sin(state.time * 72) * 5;
        if (Math.random() < 0.45) spawnParticles(sp.x + (Math.random() - 0.5) * 18, sp.baseY + 225, 1, 'rgba(225,220,235,0.62)', 40, 0.55);
        if (sp.timer <= 0) sp.state = 'strike';
      } else if (sp.state === 'strike') {
        sp.tipY -= P.spiderStrikeSpd * dt;
        if (sp.tipY <= sp.baseY) {
          sp.tipY = sp.baseY; sp.state = 'stuck'; sp.timer = P.spiderStuck; sp.crackAlpha = 1.0;
          state.shake = 7; Audio.slam();
          spawnShockwave(sp.x, sp.baseY + 4, 46, 0.58);
          spawnParticles(sp.x, sp.baseY + 4, 12, 'rgba(220,220,220,0.68)', 135, 0.42);
        }
      } else if (sp.state === 'stuck') {
        sp.timer -= dt; if (sp.timer <= 0) sp.state = 'retract';
      } else if (sp.state === 'retract') {
        sp.tipY += P.spiderRetractSpd * dt; if (sp.tipY >= sp.baseY + 205) { sp.state = 'cooldown'; sp.timer = P.spiderCooldown; }
      } else if (sp.state === 'cooldown') {
        sp.timer -= dt; if (sp.timer <= 0) sp.state = 'idle';
      }
      if (sp.state === 'strike' || sp.state === 'stuck') {
        if (boxOverlap(cat, { x: sp.x - P.spiderHalfW, yBottom: sp.tipY, w: P.spiderHalfW * 2, h: 180 })) { killCat(false); return; }
      }
    });
    if (state.dead) return;

    // 6. Nearby Crate & Grab/Pull
    cat.nearCrate = null;
    if (cat.grounded) {
      for (const c of cur.crates) {
        const vAligned = Math.abs(cat.yBottom - c.yBottom) < 22;
        const leftGap = Math.abs((cat.x + cat.w) - c.x);
        const rightGap = Math.abs(cat.x - (c.x + c.w));
        if (vAligned && (leftGap < 16 || rightGap < 16)) {
          cat.nearCrate = { crate: c, side: leftGap < rightGap ? 'left' : 'right' };
          break;
        }
      }
    }
    grabPad.classList.toggle('near', !!cat.nearCrate);
    cat.grabbing = ((input.touchGrab || input.keyGrab) && !!cat.nearCrate) ? cat.nearCrate : null;

    // 7. Cat Movement & Jump (crisp, responsive — coyote scales smoothly with difficulty!)
    const dir = input.touchDir !== 0 ? input.touchDir : ((input.keyRight ? 1 : 0) - (input.keyLeft ? 1 : 0));
    if (dir !== 0 && !cat.grabbing) cat.facing = dir;
    if (cat.ropeCd > 0) cat.ropeCd -= dt;
    if (cat.jumpBuffer > 0) cat.jumpBuffer -= dt;

    // 7a. Swinging Ropes / Vines (smooth, natural Limbo pendulum physics!)
    if (cur.ropes && cur.ropes.length) {
      cur.ropes.forEach(rp => {
        if (cat.onRope === rp) {
          rp.angVel += (-Math.sin(rp.ang) * 7.8 + dir * 6.2) * dt;
          rp.angVel *= Math.pow(0.42, dt);
          rp.ang = Math.max(-0.78, Math.min(0.78, rp.ang + rp.angVel * dt));
        } else {
          rp.angVel += (-Math.sin(rp.ang) * 5.2) * dt;
          rp.angVel *= Math.pow(0.26, dt);
          rp.ang += rp.angVel * dt;
        }
      });
    }
    if (cat.onRope) {
      const rp = cat.onRope;
      const grabLen = rp.grabFrac ? rp.len * rp.grabFrac : rp.len * 0.84;
      cat.x = rp.ax + Math.sin(rp.ang) * grabLen - cat.w * 0.5;
      cat.yBottom = rp.ay - Math.cos(rp.ang) * grabLen - cat.h * 0.55;
      cat.ropeAngle += (rp.ang * 0.85 - cat.ropeAngle) * Math.min(1, dt * 12);
      cat.vx = 0; cat.vy = 0; cat.grounded = false; cat.coyote = 0;
      if (cat.jumpBuffer > 0) {
        cat.jumpBuffer = 0; cat.ropeCd = 0.48;
        const swingMom = rp.angVel * rp.len * 0.65;
        cat.vx = Math.max(-240, Math.min(240, swingMom + dir * 145));
        cat.vy = 545; cat.squashX = 0.88; cat.squashY = 1.15;
        cat.onRope = null; cat.ropeAngle = 0; Audio.jump(); haptic(14);
        spawnParticles(cat.x + cat.w * 0.5, cat.yBottom + 10, 6, 'rgba(225,235,220,0.68)', 85, 0.34);
      }
      // Fair rubber-banded chase even while swinging!
      if (cur.spiderChase && cur.spiderChase.active && !cur.spiderChase.done) {
        const sc = cur.spiderChase, gap = cat.x - sc.x;
        const rMul = gap < 110 ? 0.58 : (gap > 270 ? 1.18 : 1.0);
        sc.x += sc.speed * rMul * dt; sc.legPhase += dt * (8 + rMul * 3);
        if (gap < 40 && cat.yBottom < sc.baseY + 88) { haptic(45); killCat(false); return; }
      }
      const lookR = cat.facing * 26;
      const tcxR = Math.max(0, Math.min(cur.def.worldW - VW, cat.x + cat.w * 0.5 + lookR - VW * 0.48));
      const tcyR = Math.max(0, cat.yBottom - 45) * 0.68;
      state.camX += (tcxR - state.camX) * Math.min(1, dt * 6.5);
      state.camY += (tcyR - state.camY) * Math.min(1, dt * 5.2);
      return;
    } else {
      cat.ropeAngle *= Math.pow(0.02, dt);
      if (cur.ropes && cur.ropes.length && cat.ropeCd <= 0 && !cat.grounded) {
        const catCxR = cat.x + cat.w * 0.5, catCyR = cat.yBottom + cat.h * 0.6;
        for (const rp of cur.ropes) {
          // Forgiving grab anywhere along lower 45% of the rope!
          let bestFrac = 0, bestD = 999;
          for (const f of [0.58, 0.70, 0.82, 0.92]) {
            const ex = rp.ax + Math.sin(rp.ang) * rp.len * f;
            const ey = rp.ay - Math.cos(rp.ang) * rp.len * f;
            const d = Math.hypot(catCxR - ex, catCyR - ey);
            if (d < bestD) { bestD = d; bestFrac = f; }
          }
          if (bestD < 30) {
            rp.grabFrac = bestFrac;
            cat.onRope = rp; rp.angVel = Math.max(-1.6, Math.min(1.6, rp.angVel + cat.vx * 0.0055));
            cat.vx = 0; cat.vy = 0;
            cat.onLift = null; cat.onHLift = null; cat.onSwing = null; cat.grabbing = null;
            Audio.click(); haptic(12); break;
          }
        }
      }
    }

    // 7b. Giant Shadow Spider Chase Set-Piece (Fair rubber-banded Limbo tension!)
    if (cur.spiderChase && !cur.spiderChase.done) {
      const sc = cur.spiderChase;
      if (!sc.active && cat.x >= sc.triggerX && cat.x < sc.stopX) {
        sc.active = true; sc.x = Math.min(sc.startX, cat.x - 245);
        state.shake = 9; Audio.spider(); haptic(32);
        showWhisper('⚠ ¡CORRE! Te persigue la sombra');
      }
      if (sc.active) {
        const gap = cat.x - sc.x;
        // Smart fair rubber-banding: slows when close so jumps aren't unfair, speeds up when far to keep drama!
        const rMul = gap < 105 ? 0.60 : (gap > 265 ? 1.18 : 1.0);
        sc.x += sc.speed * rMul * dt;
        sc.legPhase += dt * (8 + rMul * 3.2);
        sc.roarCd -= dt;
        if (sc.roarCd <= 0) { sc.roarCd = 2.8; Audio.spider(); state.shake = Math.max(state.shake, gap < 150 ? 5.5 : 3); }
        if (cat.x >= sc.stopX) { sc.done = true; sc.active = false; Audio.chime(); haptic(18); showWhisper('✦ Estás a salvo...'); }
        else if (gap < 36 && cat.yBottom < sc.baseY + 86) { haptic(45); killCat(false); return; }
      }
    }

    const maxSpeed = cat.grabbing ? 118 : 200;
    const accel = cat.grounded ? 2150 : 1420;
    const targetVx = dir * maxSpeed;
    if (cat.vx < targetVx) cat.vx = Math.min(targetVx, cat.vx + accel * dt);
    else if (cat.vx > targetVx) cat.vx = Math.max(targetVx, cat.vx - accel * dt);

    if (cat.grounded) cat.coyote = P.coyoteTime;
    else if (cat.coyote > 0) cat.coyote -= dt;

    if (cat.jumpBuffer > 0 && cat.coyote > 0) {
      cat.vy = 595; cat.grounded = false; cat.onLift = null; cat.onHLift = null; cat.onSwing = null; cat.grabbing = null;
      cat.coyote = 0; cat.jumpBuffer = 0;
      cat.squashX = 0.82; cat.squashY = 1.22;
      Audio.jump();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + 2, 5, 'rgba(230,230,230,0.58)', 70, 0.28);
      if (isInPuddle(cat.x + cat.w/2, cat.yBottom)) spawnRipple(cat.x + cat.w/2, cat.yBottom);
    }

    cat.vy = Math.max(cat.vy - 1420 * dt, -820);

    // 8. Horizontal Move + Grab/Push Crates
    cat.pushing = false;
    const resolveCrateWalls = (c, moveDx) => {
      const walls = cur.solids.slice();
      cur.gates.forEach(g => { if (g.openAmt < 0.78) walls.push(g); });
      walls.forEach(s => {
        if (boxOverlap(c, s)) {
          const stepDiff = (s.yBottom + s.h) - c.yBottom;
          if (stepDiff > 0 && stepDiff <= 4) { c.yBottom = s.yBottom + s.h; return; }
          if (moveDx > 0) c.x = s.x - c.w; else c.x = s.x + s.w;
        }
      });
    };
    if (cat.grabbing && dir !== 0) {
      const c = cat.grabbing.crate, dx = dir * 118 * dt;
      c.x += dx;
      if (c.minX !== undefined) c.x = Math.max(c.minX, c.x);
      if (c.maxX !== undefined) c.x = Math.min(c.maxX, c.x);
      resolveCrateWalls(c, dx);
      cat.x = (cat.grabbing.side === 'left') ? (c.x - cat.w - 1) : (c.x + c.w + 1);
      cat.facing = (cat.grabbing.side === 'left') ? 1 : -1;
      cat.pushing = true;
      if (Math.random() < 0.2) Audio.scrape();
    } else {
      cat.x += cat.vx * dt;
      cur.crates.forEach(c => {
        if (boxOverlap(cat, c)) {
          const hitLeft  = cat.vx > 0 && (cat.x + cat.w - c.x) < 22 && cat.yBottom < c.yBottom + c.h - 6;
          const hitRight = cat.vx < 0 && (c.x + c.w - cat.x) < 22 && cat.yBottom < c.yBottom + c.h - 6;
          if (hitLeft || hitRight) {
            c.vx = hitLeft ? 118 : -118; c.x += c.vx * dt;
            if (c.minX !== undefined) c.x = Math.max(c.minX, c.x);
            if (c.maxX !== undefined) c.x = Math.min(c.maxX, c.x);
            cat.pushing = true;
            if (Math.random() < 0.18) Audio.scrape();
            resolveCrateWalls(c, c.vx);
            if (hitLeft) cat.x = c.x - cat.w; else cat.x = c.x + c.w;
          }
        }
      });
    }

    const solidsNow = getAllSolids();
    solidsNow.forEach(s => {
      if (boxOverlap(cat, s)) {
        const stepDiff = (s.yBottom + s.h) - cat.yBottom;
        if ((s.isLift || s.isHLift || s.isSwing) && stepDiff > 0 && stepDiff <= 12) {
          cat.yBottom = s.yBottom + s.h;
          if (s.isLift) cat.onLift = s.ref;
          if (s.isHLift) cat.onHLift = s.ref;
          if (s.isSwing) cat.onSwing = s.ref;
          return;
        }
        if (cat.vx > 0) cat.x = s.x - cat.w; else if (cat.vx < 0) cat.x = s.x + s.w;
        cat.vx = 0;
      }
    });

    // 9. Vertical Move
    const wasGrounded = cat.grounded;
    cat.grounded = false; cat.onLift = null; cat.onHLift = null; cat.onSwing = null;
    cat.yBottom += cat.vy * dt;
    solidsNow.forEach(s => {
      if (boxOverlap(cat, s)) {
        if (cat.vy <= 0) {
          cat.yBottom = s.yBottom + s.h;
          if (!wasGrounded && cat.vy < -230) {
            cat.squashX = 1.24; cat.squashY = 0.78;
            if (isInPuddle(cat.x + cat.w/2, cat.yBottom)) {
              Audio.splash(); spawnRipple(cat.x + cat.w/2, cat.yBottom);
              spawnParticles(cat.x + cat.w/2, cat.yBottom + 2, 6, 'rgba(240,240,240,0.65)', 85, 0.3);
            } else {
              Audio.step();
              spawnParticles(cat.x + cat.w/2, cat.yBottom + 1, 5, 'rgba(215,215,215,0.48)', 60, 0.25);
            }
          }
          cat.vy = 0; cat.grounded = true;
          if (s.isLift) cat.onLift = s.ref;
          if (s.isHLift) cat.onHLift = s.ref;
          if (s.isSwing) cat.onSwing = s.ref;
          if (s.state === 'idle') { s.state = 'shaking'; s.timer = s.delay || 0.80; Audio.rumble(); }
          if (s.buoyant && s.floating) { s.vy = Math.min(s.vy, -70); spawnRipple(s.x + s.w/2, -14); }
        } else { cat.yBottom = s.yBottom - cat.h; cat.vy = 0; }
      }
    });
    if (cat.grounded && !cat.onLift) {
      cur.lifts.forEach(l => {
        if (cat.x + cat.w > l.x + 2 && cat.x < l.x + l.w - 2 && Math.abs(cat.yBottom - l.yTop) <= 2) cat.onLift = l;
      });
    }
    if (cat.grounded && !cat.onHLift) {
      cur.hLifts.forEach(l => {
        if (cat.x + cat.w > l.x + 2 && cat.x < l.x + l.w - 2 && Math.abs(cat.yBottom - l.yTop) <= 2) cat.onHLift = l;
      });
    }
    if (cat.grounded && !cat.onSwing) {
      cur.swingPlats.forEach(sp => {
        if (cat.x + cat.w > sp.x + 2 && cat.x < sp.x + sp.w - 2 && Math.abs(cat.yBottom - sp.yTop) <= 3) cat.onSwing = sp;
      });
    }

    // 10. Crate Physics
    cur.crates.forEach(c => {
      const prevVy = c.vy; c.onLift = null; c.onHLift = null;
      const wPool = cur.waters.find(w => (c.x + c.w * 0.5) > w.x + 6 && (c.x + c.w * 0.5) < w.x + w.w - 6);
      if (c.buoyant && wPool && c.yBottom <= wPool.surfaceY - 4) {
        if (!c.floating) {
          c.floating = true; Audio.splash();
          spawnParticles(c.x + c.w/2, wPool.surfaceY + 4, 14, 'rgba(235,235,235,0.75)', 140, 0.5);
          spawnRipple(c.x + c.w/2, wPool.surfaceY);
        }
        const targetY = wPool.surfaceY - 18 + Math.sin(state.time * 2.6 + c.x * 0.04) * 2.2;
        c.vy += (targetY - c.yBottom) * 32 * dt; c.vy *= 0.88; c.yBottom += c.vy * dt;
        const centerTarget = wPool.x + wPool.w * 0.5 - c.w * 0.5;
        if (Math.abs(c.x - centerTarget) > 4 && !cat.pushing) c.x += Math.sign(centerTarget - c.x) * 42 * dt;
      } else {
        c.floating = false;
        c.vy = Math.max(c.vy - 1420 * dt, -780); c.yBottom += c.vy * dt;
        const crateFloors = [];
        cur.lifts.forEach(l => crateFloors.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isLift: true, ref: l }));
        cur.hLifts.forEach(l => crateFloors.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isHLift: true, ref: l }));
        cur.solids.forEach(s => crateFloors.push(s));
        crateFloors.forEach(s => {
          if (boxOverlap(c, s) && c.vy <= 0) {
            c.yBottom = s.yBottom + s.h;
            if (prevVy < -260) { state.shake = 8; Audio.slam(); spawnParticles(c.x + c.w/2, c.yBottom + 2, 12, 'rgba(225,225,225,0.65)', 130, 0.45); }
            c.vy = 0; if (s.isLift) c.onLift = s.ref; if (s.isHLift) c.onHLift = s.ref;
          }
        });
        if (!c.onLift) {
          cur.lifts.forEach(l => {
            if (c.x + c.w > l.x + 2 && c.x < l.x + l.w - 2 && Math.abs(c.yBottom - l.yTop) <= 2) c.onLift = l;
          });
        }
        if (!c.onHLift) {
          cur.hLifts.forEach(l => {
            if (c.x + c.w > l.x + 2 && c.x < l.x + l.w - 2 && Math.abs(c.yBottom - l.yTop) <= 2) c.onHLift = l;
          });
        }
      }
      c.vx = 0;
      cur.traps.forEach(tr => {
        if (!tr.snapped && !tr.disarmed && boxOverlap(c, tr)) {
          tr.snapped = true; tr.disarmed = true; Audio.snap(); state.shake = 5;
          spawnParticles(tr.x + tr.w/2, tr.yBottom + 8, 10, '#ffffff', 130, 0.35);
        }
      });
    });

    // 11. Rolling Boulders (slower, fairer radius!)
    cur.boulders.forEach(b => {
      if (b.state === 'hanging') {
        if (cat.x > b.triggerX) { b.state = 'falling'; b.vy = -80; Audio.rumble(); }
      } else if (b.state === 'falling') {
        b.vy -= 1250 * dt; b.y += b.vy * dt;
        const floorY = b.floorY || 0;
        if (b.y <= floorY + b.r) {
          b.y = floorY + b.r; b.vy = 0; b.state = 'rolling'; b.vx = b.dir * b.speed;
          state.shake = 8; Audio.slam();
          spawnParticles(b.x, floorY + 4, 14, 'rgba(225,225,225,0.65)', 140, 0.45);
        }
      } else if (b.state === 'rolling') {
        b.x += b.vx * dt; b.rot += (b.vx / b.r) * dt;
        if (Math.random() < 0.3) spawnParticles(b.x, (b.floorY || 0) + 2, 1, 'rgba(210,210,210,0.45)', 55, 0.28);
        if ((b.dir < 0 && b.x <= b.stopX) || (b.dir > 0 && b.x >= b.stopX)) {
          b.state = 'broken'; state.shake = 7; Audio.slam();
          spawnParticles(b.x, b.y, 18, '#0c0c0c', 180, 0.55);
        }
      }
      if (b.state === 'falling' || b.state === 'rolling') {
        if (Math.hypot((cat.x + cat.w*0.5) - b.x, (cat.yBottom + cat.h*0.5) - b.y) < b.r + P.boulderHitPad) { killCat(false); return; }
      }
    });
    if (state.dead) return;

    // 12. Crumbling Bridges (generous 0.78–0.88s!)
    cur.bridges.forEach(b => {
      if (b.state === 'shaking') {
        b.timer -= dt; b.shake = Math.sin(state.time * 58) * 2.5;
        if (Math.random() < 0.32) spawnParticles(b.x + Math.random()*b.w, b.yBottom, 1, 'rgba(195,195,195,0.55)', 35, 0.42);
        if (b.timer <= 0) { b.state = 'falling'; b.vy = -50; }
      } else if (b.state === 'falling') {
        b.vy -= 1200 * dt; b.yBottom += b.vy * dt;
        if (b.yBottom < -260) b.state = 'gone';
      }
    });

    // 13. Pressure Plates, Gates & Finale Cage Release
    cur.plates.forEach(pl => {
      const zone = { x: pl.x, yBottom: pl.yBottom, w: pl.w, h: pl.h + 7 };
      const stepped = boxOverlap(cat, zone) || cur.crates.some(c => boxOverlap(c, zone));
      if (pl.timed > 0) {
        if (stepped) {
          if (pl.timer <= 0.1) { Audio.click(); spawnParticles(pl.x + pl.w/2, pl.yBottom + 6, 8, '#ffffff', 95, 0.38); }
          pl.timer = pl.timed;
        } else if (pl.timer > 0) {
          pl.timer = Math.max(0, pl.timer - dt); pl.tickAcc += dt;
          if (pl.tickAcc >= 0.55) { pl.tickAcc = 0; Audio.tick(); }
        }
        pl.pressed = pl.timer > 0;
      } else {
        if (pl.latch && stepped) pl.latched = true;
        pl.pressed = pl.latched || stepped;
        if (pl.pressed && !pl.wasPressed) {
          Audio.click(); spawnParticles(pl.x + pl.w/2, pl.yBottom + 6, 12, '#ffffff', 110, 0.45);
          if (pl.isCageRelease && cur.cage && !cur.cage.released) {
            cur.cage.released = true; state.shake = 9; Audio.rumble(); Audio.meow();
            showWhisper('«¡La jaula baja! Baja al espejo de agua con Alba.»');
          }
        }
      }
      pl.wasPressed = pl.pressed;

      const gt = cur.gates.find(g => g.id === pl.id);
      if (gt) {
        if (pl.timed > 0) {
          if (pl.timer > 1.35) gt.openAmt = Math.min(1, gt.openAmt + dt * 5.0);
          else if (pl.timer > 0) gt.openAmt = Math.min(gt.openAmt, pl.timer / 1.35);
          else gt.openAmt = Math.max(0, gt.openAmt - dt * 3.2);
        } else {
          if (pl.pressed) gt.openAmt = Math.min(1, gt.openAmt + dt * 2.6);
          else gt.openAmt = Math.max(0, gt.openAmt - dt * 1.6);
        }
        if (gt.openAmt < 0.24 && Math.abs((cat.x + cat.w/2) - (gt.x + gt.w/2)) < 12 && cat.yBottom < gt.yBottom + 38 && cat.yBottom >= gt.yBottom - 10) {
          killCat(false); return;
        }
      }
    });
    if (state.dead) return;

    // 14. Level X Finale Cage Lowering & Reunion
    if (cur.cage) {
      const cg = cur.cage;
      if (cg.released) {
        state.eclipseClear = Math.min(0.45, state.eclipseClear + dt * 0.25);
        if (cg.y > cg.groundY) {
          cg.y = Math.max(cg.groundY, cg.y - 68 * dt);
          cg.albaY = cg.y;
          if (cg.y === cg.groundY) {
            state.shake = 7; Audio.splash(); spawnRipple(cg.x, 0);
            spawnParticles(cg.x, 12, 16, '#ffffff', 130, 0.65);
          }
        } else {
          cg.openAmt = Math.min(1, cg.openAmt + dt * 1.6);
          if (cg.openAmt >= 0.85) {
            cg.albaFree = true;
            if (cat.yBottom < 30 && cat.x > cg.x - 320 && cg.albaX > cat.x + 34) cg.albaX -= 75 * dt;
            if (cat.yBottom < 30 && Math.abs((cat.x + cat.w) - cg.albaX) < 34) {
              state.won = true; state.endingStage = 1; state.endingTimer = 0;
              save.completed[state.chIdx] = true; persistSave();
              cat.vx = 0; cat.facing = 1; stopMoveInput();
              Audio.meow(); Audio.endingTheme();
              document.getElementById('controls').classList.add('hidden');
              document.getElementById('hud-top').classList.add('faded');
              document.getElementById('stage-strip').classList.add('faded');
              document.getElementById('whisper-box').classList.remove('show');
              spawnParticles((cat.x + cg.albaX) * 0.5, 18, 24, '#ffffff', 120, 1.2);
              spawnRipple((cat.x + cg.albaX) * 0.5, 0);
              return;
            }
          }
        }
      }
    }

    // 15. Hazards: Progressive Traps, Saws, Deep Water, Abyss
    for (const tr of cur.traps) {
      if (!tr.snapped && !tr.disarmed && boxOverlap(cat, { x: tr.x + P.trapInset, yBottom: tr.yBottom, w: tr.w - P.trapInset * 2, h: 11 })) {
        tr.snapped = true; killCat(false); return;
      }
    }
    for (const s of cur.saws) {
      const bp = getSawPos(s);
      if (Math.hypot((cat.x + cat.w*0.5) - bp.x, (cat.yBottom + cat.h*0.5) - bp.y) < s.r + P.sawHitPad) { killCat(false); return; }
      if (Math.random() < 0.22) spawnParticles(bp.x + (Math.random() - 0.5) * s.r * 0.6, bp.y - s.r * 0.55, 1, state.activeTheme === 'factory' ? 'rgba(255,212,135,0.85)' : 'rgba(255,255,255,0.72)', 85, 0.28);
    }

    // 15b. NEW Limbo Signature Mechanic: Sweeping Searchlights (Shadow Stealth!)
    cat.inLight = false;
    if (cur.searchlights && cur.searchlights.length) {
      const catCx = cat.x + cat.w * 0.5, catCy = cat.yBottom + cat.h * 0.5;
      for (const sl of cur.searchlights) {
        sl.curAng = Math.sin(state.time * (sl.speed || 0.72) + (sl.phase || 0)) * (sl.maxAng || 0.55);
        const dirX = Math.sin(sl.curAng), dirY = -Math.cos(sl.curAng);
        const vx = catCx - sl.ax, vy = catCy - sl.ay;
        const proj = vx * dirX + vy * dirY;
        const reach = sl.len || 360;
        const halfSpread = (sl.spread || 0.16);
        let hit = false;
        if (proj > 20 && proj < reach) {
          const perp = Math.abs(vx * -dirY + vy * dirX);
          if (perp < proj * Math.tan(halfSpread)) {
            // Check shadow cover: crates or overhanging solid ledges shield Noctis!
            let shielded = false;
            for (const c of cur.crates) {
              const ccx = c.x + c.w * 0.5;
              if (catCy < c.yBottom + c.h + 10 && Math.abs(catCx - ccx) < c.w * 0.5 + 16 && (sl.ax - catCx) * (ccx - catCx) >= -14) {
                shielded = true; break;
              }
            }
            if (!shielded) {
              for (const s2 of cur.solids) {
                if (s2.h < 60 && s2.yBottom > cat.yBottom + cat.h && s2.yBottom < sl.ay && catCx > s2.x - 4 && catCx < s2.x + s2.w + 4) {
                  shielded = true; break;
                }
              }
            }
            if (!shielded) hit = true;
          }
        }
        sl.alert = Math.max(0, Math.min(1, sl.alert + (hit ? dt * 3.8 : -dt * 2.2)));
        if (hit) cat.inLight = true;
      }
    }
    if (cat.inLight) {
      cat.lightExposure = Math.min(1, cat.lightExposure + dt * 0.98);
      if (Math.random() < 0.28) spawnParticles(cat.x + cat.w * 0.5, cat.yBottom + 14, 1, 'rgba(255,244,200,0.85)', 55, 0.25);
      if (cat.lightExposure >= 1) { killCat(false); return; }
    } else {
      cat.lightExposure = Math.max(0, cat.lightExposure - dt * 1.45);
    }

    for (const w of cur.waters) {
      if ((cat.x + cat.w * 0.5) > w.x + 6 && (cat.x + cat.w * 0.5) < w.x + w.w - 6 && cat.yBottom < w.lethalY) {
        killCat(true); return;
      }
    }
    if (cat.yBottom < -150) { killCat(false); return; }

    // 16. MULTI-CHECKPOINT LANTERNS (4 per level = 40 saved checkpoints!)
    cur.checkpoints.forEach((cp, idx) => {
      if (idx > state.cpIdx && cat.x >= cp.x - 24 && Math.abs(cat.yBottom - cp.y) < 62) {
        state.cpIdx = idx; cp.lit = true;
        save.cpIdx = idx; save.startedBefore = true; persistSave();
        refreshStartScreenButtons();
        Audio.chime();
        spawnShockwave(cp.x, cp.y + 44, 56, 0.72);
        spawnParticles(cp.x, cp.y + 42, 16, '#ffffff', 105, 0.6);
        showWhisper('✦ Punto de control guardado');
      }
    });

    // 17. Level Exit Lantern
    if (cur.def.exit) {
      const ex = cur.def.exit;
      if (Math.abs((cat.x + cat.w/2) - ex.x) < 38 && Math.abs(cat.yBottom - ex.y) < 56) {
        save.completed[state.chIdx] = true; persistSave();
        Audio.chime();
        state.transitioning = true; state.transTimer = 0.55;
        return;
      }
    }

    // 18. Footsteps (Surface-Specific Particles!), Tail Spring Physics, Trail & Camera
    cat.squashX += (1 - cat.squashX) * Math.min(1, dt * 14);
    cat.squashY += (1 - cat.squashY) * Math.min(1, dt * 14);
    const tailTarget = (-cat.vx * 0.0022) + (cat.grounded ? 0 : Math.max(-0.55, Math.min(0.55, -cat.vy * 0.0012)));
    cat.tailVel += (tailTarget - cat.tailAng) * 42 * dt;
    cat.tailVel *= Math.pow(0.08, dt);
    cat.tailAng = Math.max(-0.85, Math.min(0.85, cat.tailAng + cat.tailVel * dt));

    if ((Math.abs(cat.vx) > 90 || Math.abs(cat.vy) > 140) && Math.random() < 0.36) {
      if (state.catTrail.length > 10) state.catTrail.shift();
      state.catTrail.push({
        wx: cat.x + cat.w * 0.5 - cat.facing * 8 + (Math.random() - 0.5) * 6,
        y: cat.yBottom + 10 + (Math.random() - 0.5) * 6,
        r: 3.5 + Math.random() * 3.5,
        life: 0.28, maxLife: 0.28
      });
    }
    if (cat.grounded && Math.abs(cat.vx) > 20) {
      cat.runPhase += dt * Math.abs(cat.vx) * 0.068;
      cat.stepTimer -= dt;
      if (cat.stepTimer <= 0) {
        if (isInPuddle(cat.x + cat.w/2, cat.yBottom)) {
          Audio.splash(); spawnRipple(cat.x + cat.w/2, cat.yBottom);
          spawnParticles(cat.x + cat.w/2, cat.yBottom + 2, 3, 'rgba(205,232,255,0.72)', 65, 0.28);
        } else {
          Audio.step();
          const pCol = state.activeTheme === 'snow' ? 'rgba(240,248,255,0.78)'
            : state.activeTheme === 'factory' ? 'rgba(255,204,132,0.58)'
            : state.activeTheme === 'cave' ? 'rgba(135,228,248,0.52)'
            : 'rgba(195,212,198,0.40)';
          if (Math.random() < 0.65) spawnParticles(cat.x + cat.w/2 - cat.facing * 6, cat.yBottom + 2, 2, pCol, 42, 0.28);
        }
        cat.stepTimer = cat.pushing ? 0.34 : 0.23;
      }
    }

    const look = cat.facing * 26;
    const targetCamX = Math.max(0, Math.min(cur.def.worldW - VW, cat.x + cat.w * 0.5 + look - VW * 0.48));
    const targetCamY = Math.max(0, cat.yBottom - 45) * 0.68;
    state.camX += (targetCamX - state.camX) * Math.min(1, dt * 6.5);
    state.camY += (targetCamY - state.camY) * Math.min(1, dt * 5.2);
  }

  // =========================================================================
  // LOCKED 60FPS MULTI-BIOME RENDERER (ZERO shadowBlur!)
  // =========================================================================
  function wxToSx(wx) { return wx - state.camX; }
  function wyToSy(wy) { return GROUND_Y - (wy - state.camY); }

  function stampGlow(cx, cy, radius, alpha = 1, tint = 'white', additive = false) {
    if (cx + radius < 0 || cx - radius > VW || cy + radius < 0 || cy - radius > VH) return;
    const sp = glowTintSprites[tint] || glowSprite;
    if (additive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(sp, cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.globalAlpha = 1;
    if (additive) ctx.globalCompositeOperation = 'source-over';
  }

  function drawForegroundParallax(th) {
    const px = 1.38;
    if (th === 'cave') {
      // Framing dark foreground stalactites (top) & stalagmites (bottom)
      ctx.fillStyle = 'rgba(2,4,6,0.92)';
      for (let i = 0; i < fgTrees.length; i++) {
        const t = fgTrees[i], sx = t.x - state.camX * px;
        if (sx < -120 || sx > VW + 120) continue;
        const topH = 44 + (i * 29) % 72;
        ctx.beginPath();
        ctx.moveTo(sx - t.w * 0.45, -10);
        ctx.lineTo(sx - t.w * 0.12, topH * 0.65);
        ctx.lineTo(sx, topH);
        ctx.lineTo(sx + t.w * 0.18, topH * 0.55);
        ctx.lineTo(sx + t.w * 0.48, -10);
        ctx.closePath(); ctx.fill();
        if (i % 2 === 0) {
          const botH = 52 + (i * 23) % 64;
          ctx.beginPath();
          ctx.moveTo(sx - t.w * 0.42, VH + 10);
          ctx.lineTo(sx - 6, VH - botH);
          ctx.lineTo(sx + t.w * 0.36, VH + 10);
          ctx.closePath(); ctx.fill();
        }
      }
      return;
    }
    if (th === 'factory') {
      // Foreground dark steel I-beams & silhouetted hanging chains
      ctx.fillStyle = 'rgba(4,3,3,0.92)';
      ctx.strokeStyle = 'rgba(248,198,136,0.12)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < fgTrees.length; i++) {
        const t = fgTrees[i], sx = t.x - state.camX * px;
        if (sx < -110 || sx > VW + 110) continue;
        const bw = Math.max(22, t.w * 0.42);
        ctx.fillRect(sx - bw * 0.5, 0, bw, VH);
        ctx.beginPath(); ctx.moveTo(sx + bw * 0.5, 0); ctx.lineTo(sx + bw * 0.5, VH); ctx.stroke();
        // Hanging foreground chain beside beam
        if (i % 2 === 1) {
          const sw = Math.sin(state.time * 1.4 + i) * 7;
          ctx.strokeStyle = 'rgba(4,3,3,0.88)'; ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.moveTo(sx + bw, 0); ctx.quadraticCurveTo(sx + bw + sw, 110, sx + bw + sw * 1.3, 210); ctx.stroke();
          ctx.strokeStyle = 'rgba(248,198,136,0.12)'; ctx.lineWidth = 1.2;
        }
      }
      return;
    }
    if (th === 'snow') {
      // Frost-laden foreground pine boughs & jagged glacial corner ridges
      ctx.fillStyle = 'rgba(4,7,12,0.88)';
      for (let i = 0; i < fgTrees.length; i++) {
        const t = fgTrees[i], sx = t.x - state.camX * px;
        if (sx < -130 || sx > VW + 130) continue;
        const boughY = 48 + (i * 31) % 68;
        ctx.beginPath();
        ctx.moveTo(sx - t.w * 0.85, -10);
        ctx.lineTo(sx + t.w * 0.1, boughY);
        ctx.lineTo(sx + t.w * 0.75, boughY - 22);
        ctx.lineTo(sx + t.w * 0.4, -10);
        ctx.closePath(); ctx.fill();
        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(sx - t.w * 0.55, VH + 10);
          ctx.lineTo(sx - 4, VH - 68 - (i * 19) % 45);
          ctx.lineTo(sx + t.w * 0.45, VH + 10);
          ctx.closePath(); ctx.fill();
        }
      }
      return;
    }
    if (th === 'sanctuary') {
      // Broken gothic foreground stone pillars with pointed arch capitals
      ctx.fillStyle = 'rgba(4,4,7,0.90)';
      ctx.strokeStyle = 'rgba(248,238,210,0.13)'; ctx.lineWidth = 1.3;
      for (let i = 0; i < fgTrees.length; i++) {
        const t = fgTrees[i], sx = t.x - state.camX * px;
        if (sx < -120 || sx > VW + 120) continue;
        const pw = Math.max(28, t.w * 0.52);
        ctx.fillRect(sx - pw * 0.5, 0, pw, VH);
        ctx.beginPath();
        ctx.moveTo(sx - pw * 0.7, 90); ctx.lineTo(sx + pw * 0.7, 90);
        ctx.lineTo(sx + pw * 0.5, 112); ctx.lineTo(sx - pw * 0.5, 112);
        ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx - pw * 0.5, 0); ctx.lineTo(sx - pw * 0.5, VH); ctx.stroke();
      }
      return;
    }
    // Forest / Rain / Storm / Spider: foreground trunks + bottom swaying ferns
    drawTrees(fgTrees, px, 'rgba(3,4,4,0.90)', false);
    ctx.fillStyle = 'rgba(3,4,4,0.92)';
    for (let i = 0; i < fgTrees.length; i++) {
      const t = fgTrees[i], sx = t.x + 125 - state.camX * px;
      if (sx < -90 || sx > VW + 90) continue;
      const sway = Math.sin(state.time * 1.9 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(sx - 26, VH + 8);
      ctx.quadraticCurveTo(sx - 8 + sway, VH - 66, sx + 18 + sway * 1.4, VH - 82);
      ctx.quadraticCurveTo(sx + 6 + sway, VH - 46, sx + 22, VH + 8);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawDistantHills() {
    ctx.fillStyle = 'rgba(26,26,26,0.52)';
    ctx.beginPath(); ctx.moveTo(-20, VH);
    for (let i = 0; i < farHills.length; i++) {
      const h = farHills[i], sx = h.x - state.camX * 0.1, py = GROUND_Y - h.h;
      if (i === 0) ctx.lineTo(sx, py);
      else ctx.quadraticCurveTo(sx - 65, py - 10, sx, py + (i % 2 === 0 ? 16 : -6));
    }
    ctx.lineTo(VW + 40, VH); ctx.closePath(); ctx.fill();
  }

  function drawSnowPeaks() {
    for (let i = 0; i < snowPeaks.length; i++) {
      const pk = snowPeaks[i], sx = pk.x - state.camX * 0.14;
      if (sx + pk.w < -40 || sx - pk.w > VW + 40) continue;
      const topY = GROUND_Y - pk.h;
      ctx.fillStyle = 'rgba(24,24,28,0.72)';
      ctx.beginPath();
      ctx.moveTo(sx - pk.w * 0.55, VH);
      ctx.lineTo(sx, topY);
      ctx.lineTo(sx + pk.w * 0.55, VH);
      ctx.closePath(); ctx.fill();
      // Bright snowy ridge highlight
      ctx.fillStyle = 'rgba(245,245,255,0.42)';
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx + pk.w * 0.16, topY + pk.h * 0.28);
      ctx.lineTo(sx + pk.w * 0.04, topY + pk.h * 0.22);
      ctx.lineTo(sx - pk.w * 0.12, topY + pk.h * 0.26);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawCaveBackdrop() {
    // Distant dark stone cavern pillars
    ctx.fillStyle = 'rgba(14,14,16,0.82)';
    for (let i = 0; i < cavePillars.length; i++) {
      const pl = cavePillars[i], sx = pl.x - state.camX * 0.28;
      if (sx < -60 || sx > VW + 60) continue;
      ctx.fillRect(sx - pl.w * 0.5, 0, pl.w, VH);
    }
    // Solid jagged cave roof ceiling with hanging background stalactites!
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, VW, 46);
    ctx.beginPath();
    ctx.moveTo(-20, 44);
    for (let i = 0; i < caveStals.length; i++) {
      const st = caveStals[i], sx = st.x - state.camX * 0.52;
      if (sx < -80 || sx > VW + 80) continue;
      ctx.lineTo(sx - st.w * 0.5, 44);
      ctx.lineTo(sx, 44 + st.h);
      ctx.lineTo(sx + st.w * 0.5, 44);
    }
    ctx.lineTo(VW + 40, 44); ctx.lineTo(VW + 40, 0); ctx.lineTo(-20, 0); ctx.closePath(); ctx.fill();
  }

  function drawFactoryBackdrop() {
    // Massive slowly turning background cogwheels + hanging iron chains!
    ctx.strokeStyle = 'rgba(18,18,18,0.62)';
    for (let i = 0; i < bgGears.length; i++) {
      const g = bgGears[i], sx = g.x - state.camX * 0.22;
      if (sx < -120 || sx > VW + 120) continue;
      ctx.save(); ctx.translate(sx, g.y); ctx.rotate(state.time * 0.25 * g.dir);
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * (g.r + 12), Math.sin(a) * (g.r + 12));
      }
      ctx.stroke(); ctx.restore();
    }
    // Overhead factory girders + hanging chains
    ctx.fillStyle = 'rgba(10,10,10,0.88)';
    ctx.fillRect(0, 0, VW, 26);
    ctx.strokeStyle = 'rgba(20,20,20,0.75)'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const cx = ((i * 125) - state.camX * 0.55) % (VW + 180);
      const dx = cx < -40 ? cx + VW + 180 : cx;
      ctx.moveTo(dx, 26); ctx.lineTo(dx, 135 + (i % 3) * 48);
    }
    ctx.stroke();
  }

  function drawSpiderWebs() {
    ctx.strokeStyle = 'rgba(235,235,235,0.13)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < midTrees.length - 1; i += 2) {
      const t1 = midTrees[i], t2 = midTrees[i + 1];
      const x1 = t1.x - state.camX * 0.45, x2 = t2.x - state.camX * 0.45;
      if (x2 < -60 || x1 > VW + 60) continue;
      for (let r = 0; r < 4; r++) {
        const y = 78 + r * 42;
        ctx.moveTo(x1, y);
        ctx.quadraticCurveTo((x1 + x2) * 0.5, y + 24, x2, y + 6);
      }
    }
    ctx.stroke();
  }

  function drawTrees(trees, parallax, color, detailed) {
    ctx.fillStyle = color;
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i], sx = t.x - state.camX * parallax;
      if (sx < -140 || sx > VW + 140) continue;
      ctx.beginPath();
      ctx.moveTo(sx - t.w * 0.56, VH + 40);
      ctx.lineTo(sx - t.w * 0.24 + t.lean * 0.45, GROUND_Y * 0.48);
      ctx.lineTo(sx - t.w * 0.13 + t.lean, -40);
      ctx.lineTo(sx + t.w * 0.13 + t.lean, -40);
      ctx.lineTo(sx + t.w * 0.24 + t.lean * 0.45, GROUND_Y * 0.48);
      ctx.lineTo(sx + t.w * 0.56, VH + 40);
      ctx.closePath(); ctx.fill();
      if (detailed) {
        ctx.strokeStyle = color; ctx.lineCap = 'round';
        for (let b = 0; b < t.br; b++) {
          const by = 85 + b * 112 + (t.w % 24);
          const dir = ((Math.floor(t.x) + b) % 2 === 0) ? 1 : -1, reach = 64 + b * 18;
          ctx.lineWidth = 5.4 - b * 1.4;
          ctx.beginPath(); ctx.moveTo(sx + t.lean * 0.5, by);
          ctx.quadraticCurveTo(sx + dir * reach * 0.48, by - 2, sx + dir * reach, by - 28);
          ctx.stroke();
        }
      }
    }
  }

  function drawProps() {
    for (let i = 0; i < cur.props.length; i++) {
      const pr = cur.props[i], sx = wxToSx(pr.x), sy = wyToSy(pr.y);
      if (sx < -140 || sx > VW + 140) continue;
      if (pr.type === 'ruin') {
        ctx.fillStyle = 'rgba(12,12,15,0.88)'; ctx.fillRect(sx - 15, sy - pr.h, 30, pr.h);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(sx - 15, sy - pr.h, 3, pr.h);
        ctx.fillStyle = 'rgba(12,12,15,0.88)';
        ctx.beginPath(); ctx.moveTo(sx - 15, sy - pr.h); ctx.lineTo(sx - 5, sy - pr.h - 15);
        ctx.lineTo(sx + 6, sy - pr.h - 5); ctx.lineTo(sx + 15, sy - pr.h - 12);
        ctx.lineTo(sx + 15, sy - pr.h); ctx.closePath(); ctx.fill();
        ctx.fillRect(sx - 20, sy - 6, 40, 6);
      } else if (pr.type === 'arch') {
        ctx.strokeStyle = 'rgba(10,11,14,0.90)'; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(sx - 36, sy); ctx.lineTo(sx - 36, sy - pr.h + 36);
        ctx.arc(sx, sy - pr.h + 36, 36, Math.PI, 0); ctx.lineTo(sx + 36, sy); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(sx, sy - pr.h + 36, 41, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      } else if (pr.type === 'fence') {
        ctx.strokeStyle = 'rgba(9,10,12,0.90)'; ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) { const px = sx + k * (pr.w / 3); ctx.moveTo(px, sy); ctx.lineTo(px + ((k * 7) % 5) - 2, sy - 26); }
        ctx.moveTo(sx - 5, sy - 18); ctx.lineTo(sx + pr.w + 5, sy - 15);
        ctx.moveTo(sx - 4, sy - 9); ctx.lineTo(sx + pr.w + 4, sy - 11); ctx.stroke();
      } else if (pr.type === 'gear') {
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(state.time * 0.45);
        ctx.strokeStyle = 'rgba(22,19,17,0.78)'; ctx.lineWidth = 6.5;
        ctx.beginPath(); ctx.arc(0, 0, pr.r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(248,198,136,0.14)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, pr.r + 3, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(22,19,17,0.78)'; ctx.lineWidth = 6;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * (pr.r + 10), Math.sin(a) * (pr.r + 10));
        }
        ctx.stroke(); ctx.restore();
      } else if (pr.type === 'banner') {
        const sw = Math.sin(state.time * 2.4 + pr.x * 0.03) * 6;
        ctx.fillStyle = 'rgba(10,10,14,0.92)'; ctx.fillRect(sx - 2, sy - (pr.h || 78), 4, pr.h || 78);
        ctx.beginPath();
        ctx.moveTo(sx, sy - (pr.h || 78) + 6);
        ctx.quadraticCurveTo(sx + 18, sy - (pr.h || 78) + 12 + sw * 0.4, sx + 26 + sw, sy - (pr.h || 78) + 28);
        ctx.lineTo(sx + 18 + sw * 0.8, sy - (pr.h || 78) + 42);
        ctx.lineTo(sx, sy - (pr.h || 78) + 34);
        ctx.closePath(); ctx.fill();
      } else if (pr.type === 'sign') {
        ctx.strokeStyle = 'rgba(10,10,12,0.92)'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 2, sy - 38); ctx.stroke();
        ctx.fillStyle = 'rgba(12,12,15,0.92)';
        ctx.beginPath(); ctx.moveTo(sx - 10, sy - 34); ctx.lineTo(sx + 18, sy - 30); ctx.lineTo(sx + 24, sy - 24); ctx.lineTo(sx + 17, sy - 19); ctx.lineTo(sx - 10, sy - 22); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
  }

  function drawStageGates() {
    // Draw majestic carved Stone Stage Gate Archways at Stage 2 & Stage 3 entrances!
    (cur.def.stages || []).forEach((st, i) => {
      if (i === 0) return;
      const gx = st.startX, gy = st.gateY || 0;
      const sx = wxToSx(gx), sy = wyToSy(gy);
      if (sx < -100 || sx > VW + 100) return;
      const passed = state.stageIdx >= i;
      // Twin stone pillars + gothic lintel
      ctx.fillStyle = '#060606';
      ctx.fillRect(sx - 34, sy - 118, 12, 118);
      ctx.fillRect(sx + 22, sy - 118, 12, 118);
      ctx.fillRect(sx - 42, sy - 128, 84, 14);
      ctx.strokeStyle = passed ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sx - 41, sy - 127, 82, 12);
      // Hanging glowing Stage Lantern right in archway center
      stampGlow(sx, sy - 96, passed ? 56 : 36, passed ? 0.85 : 0.52);
      ctx.strokeStyle = '#060606'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy - 114); ctx.lineTo(sx, sy - 101); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sx, sy - 96, 5, 0, Math.PI * 2); ctx.fill();
    });
  }

  function drawAlba(wx, yBottom, facing = -1, moving = false, isReflection = false, reflectY = 0) {
    const cx = wxToSx(wx), feetY = isReflection ? reflectY : wyToSy(yBottom);
    if (cx < -60 || cx > VW + 60) return;
    if (!isReflection) stampGlow(cx, feetY - 12, 34, 0.58);
    ctx.save(); ctx.translate(cx, feetY);
    if (isReflection) { ctx.scale(facing * 0.84, -0.62); ctx.globalAlpha = 0.34; }
    else ctx.scale(facing * 0.84, 0.84);

    const stride = moving ? Math.sin(state.time * 13) * 6.5 : 0;
    const bob = moving ? Math.abs(Math.sin(state.time * 13)) * 2 : Math.sin(state.time * 2.6 + 1) * 0.8;
    const tailWag = Math.sin(state.time * (moving ? 10 : 3.4) + 1) * 5;

    ctx.strokeStyle = '#f5f5f5'; ctx.fillStyle = '#f5f5f5'; ctx.lineCap = 'round'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-10, -10 - bob);
    ctx.bezierCurveTo(-18, -14 - bob, -20, -24 - bob + tailWag * 0.5, -14 + tailWag * 0.5, -29 - bob); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7, -8 - bob); ctx.lineTo(-8 - stride, -1); ctx.moveTo(-4, -8 - bob); ctx.lineTo(-4 + stride, -1);
    ctx.moveTo(5, -8 - bob); ctx.lineTo(5 + stride, -1); ctx.moveTo(8, -8 - bob); ctx.lineTo(8 - stride, -1); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-1, -11 - bob, 11.5, 6.4, 0, 0, Math.PI * 2); ctx.fill();
    const hx = 9, hy = -18 - bob;
    ctx.beginPath(); ctx.ellipse(hx, hy, 7.6, 6.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 5, hy - 4); ctx.lineTo(hx - 7, hy - 13.5); ctx.lineTo(hx - 1, hy - 6);
    ctx.moveTo(hx + 0.5, hy - 6); ctx.lineTo(hx + 3.5, hy - 14); ctx.lineTo(hx + 6, hy - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#181818';
    ctx.beginPath(); ctx.ellipse(hx + 1.8, hy - 0.6, 1.5, 2.0, 0, 0, Math.PI * 2); ctx.ellipse(hx + 5.2, hy - 0.6, 1.4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawShadowCat(isReflection = false, reflectY = 0) {
    const cx = wxToSx(cat.x + cat.w * 0.5);
    const feetY = isReflection ? reflectY : wyToSy(cat.yBottom);
    const moving = cat.grounded && Math.abs(cat.vx) > 15;
    const stride = moving ? Math.sin(cat.runPhase) * 7.8 : (!cat.grounded ? 5.5 : 0);
    const bob = moving ? Math.abs(Math.sin(cat.runPhase)) * 2.2 : Math.sin(state.time * 2.2) * 0.8;

    if (!isReflection && countTotalShards() >= 15) {
      stampGlow(cx, feetY - 14, 34, 0.24);
    }

    ctx.save(); ctx.translate(cx, feetY);
    if (isReflection) { ctx.scale(cat.facing * cat.squashX, -cat.squashY * 0.72); ctx.globalAlpha = 0.28; }
    else {
      ctx.scale(cat.facing * cat.squashX, cat.squashY);
      // Smooth dynamic rotation: cling to rope angle OR subtle acceleration/air lean
      const airTilt = cat.grounded ? (Math.max(-0.14, Math.min(0.14, cat.vx * 0.00055 * cat.facing)))
        : (cat.onRope ? cat.ropeAngle * cat.facing : Math.max(-0.24, Math.min(0.24, -cat.vy * 0.00038)));
      ctx.rotate(airTilt);
      if (cat.grounded) { ctx.fillStyle = 'rgba(0,0,0,0.52)'; ctx.beginPath(); ctx.ellipse(0, 0.5, 16, 2.8, 0, 0, Math.PI * 2); ctx.fill(); }
    }

    const col = isReflection ? '#d0d0d0' : '#030303';
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round';
    ctx.lineWidth = 3.8;
    const tailWag = Math.sin(state.time * (moving ? 9.5 : 3.2)) * 4.8;
    const tailBend = cat.tailAng * 18 * cat.facing;
    ctx.beginPath(); ctx.moveTo(-11, -11 - bob);
    ctx.bezierCurveTo(-20 - tailBend * 0.35, -14 - bob, -23 - tailBend * 0.75, -26 - bob + tailWag * 0.5, -17 + tailWag * 0.6 - tailBend, -32 - bob + Math.abs(tailBend) * 0.25);
    ctx.stroke();

    // 3 distinct mid-air Limbo poses: rising (stretched), apex (tucked), falling (braced)
    ctx.beginPath();
    if (cat.onRope) {
      ctx.moveTo(-8, -9 - bob); ctx.lineTo(-10, -2); ctx.moveTo(-4, -9 - bob); ctx.lineTo(-2, -1);
      ctx.moveTo(6, -12 - bob); ctx.lineTo(12, -24 - bob); ctx.moveTo(8, -11 - bob); ctx.lineTo(10, -22 - bob);
    } else if (!cat.grounded) {
      if (cat.vy > 140) {
        // Rising leap: front paws forward, back legs stretched back
        ctx.moveTo(-8, -9 - bob); ctx.lineTo(-14, 1); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-9, 2);
        ctx.moveTo(6, -9 - bob); ctx.lineTo(13, -5); ctx.moveTo(9, -9 - bob); ctx.lineTo(15, -3);
      } else if (cat.vy < -140) {
        // Falling brace: paws angled down ready to land
        ctx.moveTo(-8, -9 - bob); ctx.lineTo(-10, 3); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-6, 4);
        ctx.moveTo(6, -9 - bob); ctx.lineTo(9, 4); ctx.moveTo(9, -9 - bob); ctx.lineTo(12, 3);
      } else {
        // Apex tucked
        ctx.moveTo(-8, -9 - bob); ctx.lineTo(-6, -2); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-2, -1);
        ctx.moveTo(6, -9 - bob); ctx.lineTo(9, -2); ctx.moveTo(9, -9 - bob); ctx.lineTo(11, -3);
      }
    } else if (cat.pushing) {
      ctx.moveTo(-8, -9 - bob); ctx.lineTo(-9 - stride * 0.85, -1); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-5 + stride * 0.7, -1);
      ctx.moveTo(8, -10 - bob); ctx.lineTo(15, -13 - bob); ctx.moveTo(6, -9 - bob); ctx.lineTo(10, -1);
    } else {
      ctx.moveTo(-8, -9 - bob); ctx.lineTo(-9 - stride * 0.85, -1); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-5 + stride * 0.7, -1);
      ctx.moveTo(6, -9 - bob); ctx.lineTo(6 + stride * 0.9, -1); ctx.moveTo(9, -9 - bob); ctx.lineTo(9 - stride * 0.7, -1);
    }
    ctx.stroke();

    ctx.beginPath(); ctx.ellipse(-1, -12 - bob, 12.8, 7.0, cat.pushing ? -0.15 : (moving ? 0.06 : 0), 0, Math.PI * 2); ctx.fill();
    const hx = 10, hy = -19 - bob;
    ctx.beginPath(); ctx.ellipse(hx, hy, 8.4, 7.3, 0, 0, Math.PI * 2); ctx.fill();
    const tw = cat.earTwitch * 2.4 + (moving ? 1.8 : 0);
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 4); ctx.lineTo(hx - 8 - tw, hy - 14.5); ctx.lineTo(hx - 1, hy - 6);
    ctx.moveTo(hx + 0.5, hy - 6); ctx.lineTo(hx + 4 + tw * 0.5, hy - 15); ctx.lineTo(hx + 6.5, hy - 4); ctx.closePath(); ctx.fill();

    if (!isReflection) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(hx, hy, 8.4, -Math.PI * 0.72, -Math.PI * 0.08); ctx.stroke();
    }
    if (!cat.blink) {
      if (!isReflection) ctx.drawImage(glowSprite, hx - 7, hy - 11, 22, 22);
      ctx.fillStyle = cat.inLight ? '#fff2b8' : '#ffffff';
      ctx.beginPath(); ctx.ellipse(hx + 1.8, hy - 0.8, 1.8, 2.35, -0.1, 0, Math.PI * 2); ctx.ellipse(hx + 5.7, hy - 0.8, 1.6, 2.25, 0.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Limbo Searchlight Exposure Ring (diegetic stealth meter around Noctis!)
    if (!isReflection && cat.lightExposure > 0.02) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,246,195,0.28)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx, feetY - 14, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = cat.lightExposure > 0.65 ? '#ffe899' : '#fff8dc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, feetY - 14, 24, -Math.PI * 0.5, -Math.PI * 0.5 + cat.lightExposure * Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function draw() {
    resize();
    const activeStage = (cur.def.stages && cur.def.stages[state.stageIdx]) || cur.def;
    const th = state.activeTheme;
    const pal = BIOME_PALETTE[th] || BIOME_PALETTE.forest;
    const tex = terrainPatterns[th] || terrainPatterns.forest;
    rebuildStaticCaches(activeStage.skyTone || cur.def.skyTone, th);

    const cw = canvas.width, ch = canvas.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#040404'; ctx.fillRect(0, 0, cw / dpr, ch / dpr);

    ctx.save();
    const shX = (Math.random() - 0.5) * state.shake, shY = (Math.random() - 0.5) * state.shake;
    ctx.translate(frameOffX + shX, shY);
    ctx.scale(scale, scale);
    ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.clip();

    // 1. Baked Sky + Horizon Mist
    ctx.drawImage(skyCache, 0, 0);

    // Storm Lightning Flash + REAL Branched Sky Bolt!
    if (state.lightning > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${state.lightning * 0.45})`;
      ctx.fillRect(0, 0, VW, GROUND_Y + 20);
      if (state.lightning > 0.22) {
        const bx = state.boltX;
        const a = Math.min(1, state.lightning * 1.15);
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(bx, 0); ctx.lineTo(bx - 16, 82); ctx.lineTo(bx + 12, 145);
        ctx.lineTo(bx - 22, 238); ctx.lineTo(bx + 8, 315);
        ctx.stroke();
        // Secondary lightning forks
        ctx.strokeStyle = `rgba(235,242,255,${a * 0.65})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(bx - 16, 82); ctx.lineTo(bx - 48, 134); ctx.lineTo(bx - 36, 178);
        ctx.moveTo(bx + 12, 145); ctx.lineTo(bx + 44, 198); ctx.lineTo(bx + 62, 240);
        ctx.stroke();
      }
    }

    // Twinkling Stars (visible in snow, sanctuary, or eclipse clearing)
    const starVis = th === 'snow' ? 0.72 : (th === 'sanctuary' ? Math.max(0.52, state.eclipseClear) : state.eclipseClear);
    if (starVis > 0.02 && th !== 'cave') {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        ctx.globalAlpha = starVis * (0.35 + 0.55 * Math.abs(Math.sin(state.time * 1.8 + st.ph)));
        ctx.fillRect(st.x, st.y, st.r, st.r);
      }
      ctx.globalAlpha = 1;
    }

    // 2. Moon + Eclipse Corona + Craters + Clouds (hidden underground in 'cave' stages!)
    if (th !== 'cave') {
      const moonX = VW * 0.66 - state.camX * 0.022, moonY = GROUND_Y * 0.28;
      const mR = cur.def.moonSize;
      stampGlow(moonX, moonY, th === 'sanctuary' ? 275 : 225, 0.72 + state.eclipseClear * 0.24);
      // Subtle rotating corona rays in Sanctuary / high levels
      if (th === 'sanctuary' || cur.def.diff >= 0.75) {
        ctx.save(); ctx.translate(moonX, moonY); ctx.rotate(state.time * 0.06);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6;
          const len = mR + 24 + (k % 2) * 18;
          ctx.moveTo(Math.cos(a) * (mR + 4), Math.sin(a) * (mR + 4));
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        }
        ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = 'rgba(252,252,252,0.90)';
      ctx.beginPath(); ctx.arc(moonX, moonY, mR, 0, Math.PI * 2); ctx.fill();
      // Subtle lunar maria craters
      ctx.fillStyle = 'rgba(185,188,195,0.22)';
      ctx.beginPath();
      ctx.arc(moonX - mR * 0.28, moonY - mR * 0.16, mR * 0.22, 0, Math.PI * 2);
      ctx.arc(moonX + mR * 0.22, moonY + mR * 0.20, mR * 0.16, 0, Math.PI * 2);
      ctx.arc(moonX + mR * 0.08, moonY - mR * 0.32, mR * 0.11, 0, Math.PI * 2);
      ctx.fill();
      if (th === 'sanctuary' && cur.cage && state.eclipseClear < 0.98) {
        const slide = state.eclipseClear * mR * 2.2;
        ctx.fillStyle = '#141414';
        ctx.beginPath(); ctx.arc(moonX - 10 - slide, moonY, mR * 0.94, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < bgClouds.length; i++) {
        const cl = bgClouds[i];
        ctx.drawImage(cloudSprite, cl.x - cl.w * 0.5, cl.y - cl.h * 0.5, cl.w, cl.h);
      }
    }

    // 3. DISTINCT BIOME ARCHITECTURE PER STAGE!
    if (th === 'cave') {
      drawCaveBackdrop();
      // Glowing bioluminescent cyan cave crystal clusters on distant pillars
      for (let i = 0; i < cavePillars.length; i += 2) {
        const pl = cavePillars[i], sx = pl.x - state.camX * 0.28;
        if (sx < -45 || sx > VW + 45) continue;
        const cy = 115 + (i * 37) % 190;
        const pulse = 0.22 + 0.14 * Math.sin(state.time * 2.1 + i);
        stampGlow(sx, cy - 3, 28, pulse, 'cyan', true);
        ctx.fillStyle = 'rgba(150,235,255,0.44)';
        ctx.beginPath();
        ctx.moveTo(sx - 5, cy); ctx.lineTo(sx, cy - 15); ctx.lineTo(sx + 5, cy); ctx.lineTo(sx, cy + 8);
        ctx.closePath(); ctx.fill();
      }
    } else if (th === 'snow') {
      drawSnowPeaks();
      drawTrees(farTrees, 0.24, 'rgba(28,36,48,0.58)', false);
    } else if (th === 'factory') {
      drawDistantHills();
      // Distant industrial smokestacks + warm amber furnace horizon glow
      ctx.fillStyle = 'rgba(14,12,12,0.78)';
      for (let i = 0; i < factoryStacks.length; i++) {
        const fs2 = factoryStacks[i], sx = fs2.x - state.camX * 0.16;
        if (sx < -45 || sx > VW + 45) continue;
        if (i % 3 === 0) stampGlow(sx, GROUND_Y - 12, 72, 0.22 + Math.sin(state.time * 3 + i) * 0.05, 'amber', true);
        ctx.fillRect(sx - fs2.w * 0.5, GROUND_Y - fs2.h, fs2.w, fs2.h + 40);
        ctx.fillRect(sx - fs2.w * 0.72, GROUND_Y - fs2.h, fs2.w * 1.44, 7);
      }
      drawFactoryBackdrop();
    } else {
      drawDistantHills();
      // Distant ruined gothic spires in Sanctuary biome!
      if (th === 'sanctuary') {
        ctx.fillStyle = 'rgba(18,18,24,0.72)';
        for (let i = 0; i < sanctuarySpires.length; i++) {
          const sp2 = sanctuarySpires[i], sx = sp2.x - state.camX * 0.15;
          if (sx < -60 || sx > VW + 60) continue;
          const topY = GROUND_Y - sp2.h;
          ctx.beginPath();
          ctx.moveTo(sx - sp2.w * 0.5, GROUND_Y + 40);
          ctx.lineTo(sx - sp2.w * 0.35, topY + 28);
          ctx.lineTo(sx, topY);
          ctx.lineTo(sx + sp2.w * 0.35, topY + 28);
          ctx.lineTo(sx + sp2.w * 0.5, GROUND_Y + 40);
          ctx.closePath(); ctx.fill();
        }
      }
      drawTrees(farTrees, 0.2, 'rgba(34,36,40,0.72)', false);
      ctx.fillStyle = pal.subRim;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const rx = ((i * 255 + 85) - state.camX * 0.3) % 765;
        const dx = rx < -160 ? rx + 765 : rx;
        ctx.moveTo(dx, 0); ctx.lineTo(dx + 64, 0);
        ctx.lineTo(dx + 180, GROUND_Y + 40); ctx.lineTo(dx + 56, GROUND_Y + 40); ctx.closePath();
      }
      ctx.fill();
      drawTrees(midTrees, 0.45, 'rgba(14,15,17,0.88)', true);
      if (th === 'spider') drawSpiderWebs();
    }

    // Volumetric Rolling Ground Fog Layer (behind world geometry)
    if (th !== 'factory') {
      ctx.globalAlpha = th === 'cave' ? 0.36 : 0.64;
      for (let i = 0; i < fogBanks.length; i++) {
        const fb = fogBanks[i];
        ctx.drawImage(fogSprite, fb.x, GROUND_Y - fb.h * 0.72 + fb.yOff, fb.w, fb.h);
      }
      ctx.globalAlpha = 1;
    }

    drawProps();
    drawStageGates();

    // --- WORLD GEOMETRY ---

    // Memory Stones
    cur.memories.forEach(m => {
      const sx = wxToSx(m.x), sy = wyToSy(m.y);
      if (sx < -40 || sx > VW + 40) return;
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy); ctx.lineTo(sx - 5, sy - 24); ctx.lineTo(sx, sy - 30);
      ctx.lineTo(sx + 5, sy - 24); ctx.lineTo(sx + 7, sy); ctx.closePath(); ctx.fill();
      stampGlow(sx, sy - 20, m.read ? 16 : 30, m.read ? 0.25 : 0.72, pal.glow, true);
      ctx.fillStyle = m.read ? 'rgba(255,255,255,0.4)' : '#ffffff';
      ctx.beginPath(); ctx.arc(sx, sy - 20, 2.3, 0, Math.PI * 2); ctx.fill();
    });

    // Multi-Checkpoint Lanterns (volumetric light beam + warm ground light pool!)
    cur.checkpoints.forEach((cp, i) => {
      if (i === 0) return;
      const sx = wxToSx(cp.x), sy = wyToSy(cp.y);
      if (sx < -90 || sx > VW + 90) return;
      const lanternTint = th === 'cave' ? 'cyan' : (th === 'snow' ? 'ice' : 'amber');
      if (cp.lit) {
        ctx.globalAlpha = 0.36 + Math.sin(state.time * 2.5 + i) * 0.08;
        ctx.drawImage(beamSprite, sx - 32, sy - 240, 64, 240);
        ctx.globalAlpha = 1;
        stampGlow(sx, sy - 2, 56, 0.26, lanternTint, true);
      }
      ctx.strokeStyle = '#060608'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 54); ctx.stroke();
      stampGlow(sx, sy - 54, cp.lit ? 74 : 26, cp.lit ? 0.92 : 0.42, lanternTint, true);
      ctx.fillStyle = cp.lit ? '#fffcf2' : 'rgba(220,220,220,0.55)';
      ctx.beginPath(); ctx.arc(sx, sy - 54, 4.2, 0, Math.PI * 2); ctx.fill();
      if (cp.lit) {
        ctx.fillStyle = 'rgba(255,248,225,0.85)';
        for (let m = 0; m < 3; m++) {
          const ang = state.time * (2.6 + m * 0.7) + m * 2.1;
          const mx = sx + Math.cos(ang) * (12 + m * 5);
          const my = sy - 54 + Math.sin(ang * 1.4) * (8 + m * 3);
          ctx.fillRect(mx - 1, my - 1, 2, 2);
        }
      }
    });

    // Level Exit Lantern
    if (cur.def.exit) {
      const ex = cur.def.exit, ax = wxToSx(ex.x), ay = wyToSy(ex.y);
      if (ax > -160 && ax < VW + 160) {
        stampGlow(ax, ay - 46, 120, 0.88, th === 'cave' ? 'cyan' : 'gold', true);
        const sw = Math.sin(state.time * 2.1) * 3;
        ctx.strokeStyle = '#050507'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(ax - 16, ay); ctx.lineTo(ax - 16, ay - 76); ctx.lineTo(ax + 4, ay - 76); ctx.stroke();
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax + 4, ay - 76); ctx.lineTo(ax + 4 + sw, ay - 56); ctx.stroke();
        ctx.fillStyle = '#fffdf5'; ctx.beginPath(); ctx.arc(ax + 4 + sw, ay - 51, 6.2, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Collectible Light Shards
    cur.shards.forEach(sh => {
      if (sh.collected) return;
      const sx = wxToSx(sh.x), sy = wyToSy(sh.y + Math.sin(state.time * 3.2 + sh.x) * 5);
      if (sx < -40 || sx > VW + 40) return;
      stampGlow(sx, sy, 32, 0.78, pal.glow, true);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 5.5, sy);
      ctx.lineTo(sx, sy + 8); ctx.lineTo(sx - 5.5, sy);
      ctx.closePath(); ctx.fill();
    });

    // NEW: Steam Updraft Vents!
    cur.vents.forEach(v => {
      const sx = wxToSx(v.x), sy = wyToSy(v.y);
      if (sx + v.w < -20 || sx > VW + 20) return;
      // Stone floor vent grate
      ctx.fillStyle = '#080808'; ctx.fillRect(sx - 2, sy - 6, v.w + 4, 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(sx - 1, sy - 5, v.w + 2, 6);
      if (v.active) {
        // Rising white steam column ribbons (batched!)
        ctx.fillStyle = 'rgba(240,240,245,0.14)';
        ctx.fillRect(sx + 2, sy - v.h, v.w - 4, v.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.46)'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const rx = sx + (k + 0.5) * (v.w / 3);
          const off = ((state.time * 135 + k * 55) % v.h);
          const y1 = sy - off;
          const y2 = Math.max(sy - v.h, y1 - 36);
          ctx.moveTo(rx + Math.sin(state.time * 6 + k) * 3, y1);
          ctx.lineTo(rx - Math.sin(state.time * 6 + k) * 3, y2);
        }
        ctx.stroke();
      }
    });

    // Deep Lethal Water (biome tint + real-time Moon/Lantern/Noctis reflections + double crest!)
    const moonSx = VW * 0.66 - state.camX * 0.022;
    cur.waters.forEach(w => {
      const wx = wxToSx(w.x), sy = wyToSy(w.surfaceY);
      if (wx + w.w < -20 || wx > VW + 20) return;
      const wh = VH - sy + 40;
      ctx.fillStyle = pal.water; ctx.fillRect(wx, sy, w.w, wh);
      // Real-time clipped reflections (Moon shimmer column, nearby checkpoints, Noctis)
      ctx.save(); ctx.beginPath(); ctx.rect(wx, sy, w.w, Math.min(120, wh)); ctx.clip();
      if (th !== 'cave' && moonSx > wx - 40 && moonSx < wx + w.w + 40) {
        ctx.fillStyle = pal.rim;
        for (let row = 0; row < 7; row++) {
          const rw = Math.max(8, 36 - row * 4);
          const rx = moonSx - rw * 0.5 + Math.sin(state.time * 3.1 + row * 1.3) * (3 + row * 0.9);
          ctx.globalAlpha = 0.28 - row * 0.032;
          ctx.fillRect(rx, sy + 5 + row * 7, rw, 2.2);
        }
        ctx.globalAlpha = 1;
      }
      if (!state.dead && cat.x + cat.w > w.x - 16 && cat.x < w.x + w.w + 16 && cat.yBottom > w.surfaceY - 20 && cat.yBottom < w.surfaceY + 135) {
        ctx.globalAlpha = 0.34;
        drawShadowCat(true, sy + (cat.yBottom - w.surfaceY) * 0.45 + 6);
        ctx.globalAlpha = 1;
      }
      // Shimmering underwater caustic ribbons
      ctx.fillStyle = pal.subRim;
      for (let k = 0; k < 5; k++) {
        const cx = wx + ((k * 56 + state.time * 20) % Math.max(24, w.w - 28));
        ctx.fillRect(cx, sy + 10 + (k % 3) * 9, 26, 2);
      }
      ctx.restore();
      // Double surface wave crests
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w.w; x += 12) {
        const wy = sy + Math.sin(state.time * 3.2 + (w.x + x) * 0.08) * 1.7;
        if (x === 0) ctx.moveTo(wx + x, wy); else ctx.lineTo(wx + x, wy);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(235,242,255,0.22)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w.w; x += 16) {
        const wy = sy + 5 + Math.cos(state.time * 2.5 + (w.x + x) * 0.09) * 1.2;
        if (x === 0) ctx.moveTo(wx + x, wy); else ctx.lineTo(wx + x, wy);
      }
      ctx.stroke();
    });

    // Solid Terrain (world-locked procedural biome textures + organic rim-light + micro-details!)
    const grassSegs = [];
    const rootSegs = [];
    const detailSegs = [];
    cur.solids.forEach(s => {
      const sx = wxToSx(s.x), syTop = wyToSy(s.yBottom + s.h);
      const isFloating = s.h < 60;
      const drawH = isFloating ? s.h : Math.max(s.h, VH - syTop + 140);
      if (sx + s.w < -25 || sx > VW + 25) return;

      // World-locked procedural texture fill (zero swimming as camera moves!)
      ctx.save();
      ctx.translate(-state.camX, state.camY);
      ctx.fillStyle = tex;
      ctx.fillRect(s.x, GROUND_Y - (s.yBottom + s.h), s.w, drawH);
      ctx.restore();

      // Subtle side-cliff edge shading + bottom bevel on floating ledges
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(sx, syTop, 3, drawH);
      ctx.fillRect(sx + s.w - 3, syTop, 3, drawH);
      if (isFloating) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(sx, syTop + s.h - 4, s.w, 4);
      }

      // Organic hanging roots / chains / icicles under floating shelves
      if (isFloating && s.w >= 70) {
        for (let rx = s.x + 18; rx < s.x + s.w - 14; rx += 30) {
          const rLen = 10 + ((rx * 17) % 18);
          rootSegs.push(wxToSx(rx), syTop + s.h, rLen, Math.sin(state.time * 1.6 + rx * 0.05) * 2.2);
        }
      }

      if (s.w >= 45 && s.yBottom + s.h >= -10) {
        if (th === 'snow') {
          // Crisp snow crust + subtle frozen mirror reflection strip
          ctx.fillStyle = 'rgba(242,250,255,0.90)';
          ctx.fillRect(sx, syTop, s.w, 4.5);
          ctx.fillStyle = pal.subRim;
          ctx.fillRect(sx, syTop + 4.5, s.w, 7);
          if (!state.dead && cat.x + cat.w > s.x && cat.x < s.x + s.w && Math.abs(cat.yBottom - (s.yBottom + s.h)) < 44) {
            ctx.save(); ctx.beginPath(); ctx.rect(sx, syTop + 2, s.w, 18); ctx.clip();
            ctx.globalAlpha = 0.22;
            drawShadowCat(true, syTop + 4);
            ctx.globalAlpha = 1;
            ctx.restore();
          }
        } else {
          // Crisp biome-tinted rim-light + subsurface scatter strip
          ctx.fillStyle = pal.rim;
          ctx.fillRect(sx, syTop, s.w, 2.4);
          ctx.fillStyle = pal.subRim;
          ctx.fillRect(sx, syTop + 2.4, s.w, 6);

          const startBx = Math.max(s.x + 12, Math.floor((state.camX - 10) / 22) * 22);
          const endBx = Math.min(s.x + s.w - 12, state.camX + VW + 10);
          if (th === 'factory') {
            for (let bx = startBx; bx < endBx; bx += 28) detailSegs.push(wxToSx(bx), syTop + 7, 1);
          } else if (th === 'cave') {
            for (let bx = startBx; bx < endBx; bx += 44) detailSegs.push(wxToSx(bx), syTop + 5, 2);
          } else if (th === 'sanctuary') {
            for (let bx = startBx; bx < endBx; bx += 36) detailSegs.push(wxToSx(bx), syTop + 6, 3);
          } else {
            const catCxW = cat.x + cat.w * 0.5;
            for (let bx = startBx; bx < endBx; bx += 20) {
              let bend = Math.sin(state.time * 2.2 + bx * 0.06) * 2.6;
              const dist = bx - catCxW;
              if (Math.abs(dist) < 34 && Math.abs(cat.yBottom - (s.yBottom + s.h)) < 26) {
                const push = (1 - Math.abs(dist) / 34) * 11;
                bend += (dist >= 0 ? push : -push);
              }
              grassSegs.push(wxToSx(bx), syTop, 6 + ((bx * 13) % 8), bend);
            }
          }
        }
      }
    });
    if (detailSegs.length) {
      if (th === 'factory') {
        ctx.fillStyle = 'rgba(248,198,136,0.34)';
        for (let i = 0; i < detailSegs.length; i += 3) ctx.fillRect(detailSegs[i] - 1.5, detailSegs[i + 1], 3, 3);
      } else if (th === 'cave') {
        ctx.fillStyle = 'rgba(142,226,248,0.42)';
        for (let i = 0; i < detailSegs.length; i += 3) {
          ctx.beginPath(); ctx.moveTo(detailSegs[i] - 3, detailSegs[i + 1]); ctx.lineTo(detailSegs[i], detailSegs[i + 1] - 7); ctx.lineTo(detailSegs[i] + 3, detailSegs[i + 1]); ctx.closePath(); ctx.fill();
        }
      } else if (th === 'sanctuary') {
        ctx.fillStyle = 'rgba(248,238,210,0.22)';
        for (let i = 0; i < detailSegs.length; i += 3) ctx.fillRect(detailSegs[i] - 4, detailSegs[i + 1], 8, 2);
      }
    }
    if (grassSegs.length) {
      ctx.strokeStyle = '#050606'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < grassSegs.length; i += 4) {
        ctx.moveTo(grassSegs[i], grassSegs[i+1] + 1);
        ctx.lineTo(grassSegs[i] + grassSegs[i+3], grassSegs[i+1] - grassSegs[i+2]);
      }
      ctx.stroke();
    }
    if (rootSegs.length) {
      ctx.strokeStyle = th === 'snow' || th === 'cave' ? pal.rim : 'rgba(8,9,11,0.92)';
      ctx.lineWidth = th === 'factory' ? 2.0 : 1.6; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < rootSegs.length; i += 4) {
        ctx.moveTo(rootSegs[i], rootSegs[i+1] - 1);
        ctx.quadraticCurveTo(rootSegs[i] + rootSegs[i+3], rootSegs[i+1] + rootSegs[i+2] * 0.5, rootSegs[i] + rootSegs[i+3] * 0.6, rootSegs[i+1] + rootSegs[i+2]);
      }
      ctx.stroke();
    }

    // NEW: Drawbridge Levers & Rotating Stone Bridges!
    cur.levers.forEach(lv => {
      const lx = wxToSx(lv.x), ly = wyToSy(lv.yBottom);
      if (lx > -50 && lx < VW + 50) {
        ctx.fillStyle = '#08080a'; ctx.fillRect(lx - 10, ly - 6, 20, 6);
        const ang = lv.pulled ? 0.55 : -0.55;
        const hx = lx + Math.sin(ang) * 24, hy = ly - 6 - Math.cos(ang) * 24;
        ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(lx, ly - 6); ctx.lineTo(hx, hy); ctx.stroke();
        stampGlow(hx, hy, lv.pulled ? 24 : 34, lv.pulled ? 0.55 : 0.85, pal.glow, true);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
      }
      if (lv.bridge) {
        const b = lv.bridge;
        const bx = wxToSx(b.x), by = wyToSy(b.yBottom + b.h);
        if (bx + b.w > -40 && bx < VW + 40) {
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(-(1 - lv.bridgeAmt) * Math.PI * 0.48);
          ctx.fillStyle = woodPattern; ctx.fillRect(0, 0, b.w, b.h);
          ctx.fillStyle = pal.rim; ctx.fillRect(0, 0, b.w, 2.2);
          ctx.strokeStyle = lv.pulled ? pal.accent : 'rgba(255,255,255,0.34)';
          ctx.lineWidth = 1.6; ctx.strokeRect(1, 1, b.w - 2, b.h - 2);
          ctx.restore();
        }
      }
    });

    // Reflective Puddles
    cur.puddles.forEach(pd => {
      const px = wxToSx(pd.x), py = wyToSy(pd.y);
      if (px + pd.w < -20 || px > VW + 20) return;
      ctx.fillStyle = 'rgba(205,205,205,0.24)'; ctx.fillRect(px, py, pd.w, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.52)'; ctx.fillRect(px + 4, py, pd.w - 8, 1.5);
      ctx.save(); ctx.beginPath(); ctx.rect(px, py, pd.w, 34); ctx.clip();
      if (!state.dead && cat.x + cat.w > pd.x - 10 && cat.x < pd.x + pd.w + 10 && Math.abs(cat.yBottom - pd.y) < 40) {
        drawShadowCat(true, py + (cat.yBottom - pd.y) * 0.6 + 2);
      }
      if (cur.cage && cur.cage.albaY < 24 && cur.cage.albaX > pd.x - 10 && cur.cage.albaX < pd.x + pd.w + 10) {
        drawAlba(cur.cage.albaX, 0, -1, false, true, py + 2);
      }
      ctx.restore();
    });

    if (state.ripples.length) {
      ctx.lineWidth = 1.2;
      state.ripples.forEach(rp => {
        ctx.strokeStyle = `rgba(255,255,255,${rp.a * 0.55})`;
        ctx.beginPath(); ctx.ellipse(wxToSx(rp.wx), wyToSy(rp.y) + 2, rp.r, rp.r * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
      });
    }

    // Bouncy Forest Mushrooms
    cur.springs.forEach(spg => {
      const sx = wxToSx(spg.x), sy = wyToSy(spg.y);
      if (sx < -40 || sx > VW + 40) return;
      const sq = spg.squash * 5;
      ctx.fillStyle = '#070707';
      ctx.fillRect(sx - 5, sy - 11 + sq, 10, 11 - sq);
      ctx.beginPath();
      ctx.ellipse(sx, sy - 12 + sq, 18 + sq * 0.8, 7.5 - sq * 0.4, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(sx, sy - 12 + sq, 17 + sq * 0.8, 7 - sq * 0.4, 0, Math.PI + 0.15, -0.15); ctx.stroke();
    });

    // NEW: Retractable Floor Spikes!
    cur.spikes.forEach(sk => {
      const sx = wxToSx(sk.x), sy = wyToSy(sk.yBottom);
      if (sx + sk.w < -20 || sx > VW + 20) return;
      ctx.fillStyle = '#090909'; ctx.fillRect(sx, sy - 3, sk.w, 4);
      ctx.fillStyle = sk.warning ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.34)';
      ctx.fillRect(sx + 2, sy - 3, sk.w - 4, 2);
      if (sk.ext > 0.05) {
        const count = Math.max(3, Math.floor(sk.w / 11));
        const stepW = sk.w / count;
        const tipH = 22 * sk.ext;
        const wob = sk.warning ? Math.sin(state.time * 80) * 1.5 : 0;
        ctx.fillStyle = '#060606'; ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let k = 0; k < count; k++) {
          const px = sx + k * stepW + wob;
          ctx.moveTo(px + 1, sy - 2);
          ctx.lineTo(px + stepW * 0.5, sy - 2 - tipH);
          ctx.lineTo(px + stepW - 1, sy - 2);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    });

    // Crumbling Bridges
    cur.bridges.forEach(b => {
      if (b.state === 'gone') return;
      const sx = wxToSx(b.x) + b.shake, sy = wyToSy(b.yBottom + b.h);
      ctx.fillStyle = '#0d0d0d'; ctx.fillRect(sx, sy, b.w, b.h);
      ctx.fillStyle = 'rgba(255,255,255,0.36)'; ctx.fillRect(sx, sy, b.w, 2.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 1; i < 4; i++) { ctx.moveTo(sx + (i * b.w) / 4, sy); ctx.lineTo(sx + (i * b.w) / 4, sy + b.h); }
      ctx.stroke();
    });

    // Vertical Lifts
    cur.lifts.forEach(l => {
      const sx = wxToSx(l.x), syTop = wyToSy(l.yTop);
      if (sx + l.w < -40 || sx > VW + 40) return;
      ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx + 10, 0); ctx.lineTo(sx + 10, syTop); ctx.moveTo(sx + l.w - 10, 0); ctx.lineTo(sx + l.w - 10, syTop); ctx.stroke();
      ctx.fillStyle = '#0a0a0a'; ctx.fillRect(sx, syTop, l.w, l.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.46)'; ctx.lineWidth = 1.8; ctx.strokeRect(sx + 1, syTop + 1, l.w - 2, l.h - 2);
    });

    // Horizontal Cable Gondolas
    cur.hLifts.forEach(l => {
      const sx = wxToSx(l.x), syTop = wyToSy(l.yTop);
      const railY = syTop - 68;
      ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(wxToSx(l.minX), railY); ctx.lineTo(wxToSx(l.maxX + l.w), railY); ctx.stroke();
      if (sx + l.w < -40 || sx > VW + 40) return;
      ctx.beginPath(); ctx.moveTo(sx + 12, railY); ctx.lineTo(sx + 12, syTop); ctx.moveTo(sx + l.w - 12, railY); ctx.lineTo(sx + l.w - 12, syTop); ctx.stroke();
      ctx.fillStyle = '#0a0a0a'; ctx.fillRect(sx, syTop, l.w, l.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.52)'; ctx.lineWidth = 1.8; ctx.strokeRect(sx + 1, syTop + 1, l.w - 2, l.h - 2);
    });

    // NEW: Swinging Hanging Platforms!
    cur.swingPlats.forEach(sp => {
      const sx = wxToSx(sp.x), syTop = wyToSy(sp.yTop);
      const ax = wxToSx(sp.ax), ay = wyToSy(sp.ay);
      if (sx + sp.w < -60 || sx > VW + 60) return;
      ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(sx + 10, syTop);
      ctx.moveTo(ax, ay); ctx.lineTo(sx + sp.w - 10, syTop);
      ctx.stroke();
      ctx.fillStyle = '#0c0c0c'; ctx.fillRect(sx, syTop, sp.w, sp.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.62)'; ctx.lineWidth = 1.8; ctx.strokeRect(sx + 1, syTop + 1, sp.w - 2, sp.h - 2);
    });

    // Falling Stalactites
    cur.icicles.forEach(ic => {
      const topSx = wxToSx(ic.x), topSy = wyToSy(ic.topY);
      if (topSx >= -36 && topSx <= VW + 36) {
        ctx.fillStyle = '#050505';
        ctx.beginPath();
        ctx.moveTo(topSx - 20, topSy - 16); ctx.lineTo(topSx + 20, topSy - 16);
        ctx.lineTo(topSx + 13, topSy + 2); ctx.lineTo(topSx - 13, topSy + 2);
        ctx.closePath(); ctx.fill();
      }
      if (ic.state === 'broken') return;
      const sx = wxToSx(ic.x) + (ic.state === 'tremble' ? Math.sin(state.time * 75) * 2.5 : 0);
      const sy = wyToSy(ic.y);
      if (sx < -30 || sx > VW + 30) return;
      ctx.fillStyle = '#070707'; ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx - 9, sy); ctx.lineTo(sx + 9, sy); ctx.lineTo(sx, sy + 28); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });

    // NEW: Drifting Ghost Wisps!
    cur.wisps.forEach(w => {
      const sx = wxToSx(w.wx), sy = wyToSy(w.wy);
      if (sx < -50 || sx > VW + 50) return;
      const r = w.r || 13;
      stampGlow(sx, sy, r * 2.6, 0.72);
      ctx.fillStyle = 'rgba(250,250,255,0.92)';
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.52, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.68)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.88 + Math.sin(state.time * 6 + w.x) * 1.4, 0, Math.PI * 2); ctx.stroke();
    });

    // Iron Crushers (riveted steel head + amber warning slit!)
    cur.crushers.forEach(cr => {
      const sx = wxToSx(cr.x), syBot = wyToSy(cr.yBottom);
      if (sx + cr.w < -20 || sx > VW + 20) return;
      ctx.fillStyle = '#0a0909'; ctx.fillRect(sx + cr.w * 0.35, 0, cr.w * 0.3, syBot - 52);
      ctx.fillStyle = 'rgba(248,198,136,0.16)'; ctx.fillRect(sx + cr.w * 0.38, 0, 2, syBot - 52);
      ctx.fillStyle = terrainPatterns.factory; ctx.fillRect(sx, syBot - 56, cr.w, 56);
      ctx.strokeStyle = 'rgba(248,210,165,0.48)'; ctx.lineWidth = 1.6; ctx.strokeRect(sx + 1, syBot - 55, cr.w - 2, 54);
      ctx.fillStyle = 'rgba(255,212,145,0.72)'; ctx.fillRect(sx + 6, syBot - 11, cr.w - 12, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.68)'; ctx.fillRect(sx + 3, syBot - 3, cr.w - 6, 3);
    });

    // Canopy Spider Leg Strikes (chitin specular + ground crack mark!)
    cur.spiders.forEach(sp => {
      const sx = wxToSx(sp.x), syTip = wyToSy(sp.tipY), syBase = wyToSy(sp.baseY);
      if (sx < -70 || sx > VW + 70) return;
      if (sp.crackAlpha > 0.02) {
        ctx.strokeStyle = `rgba(255,255,255,${sp.crackAlpha * 0.65})`; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 20, syBase + 1); ctx.lineTo(sx - 8, syBase + 7); ctx.lineTo(sx, syBase + 2);
        ctx.lineTo(sx + 10, syBase + 8); ctx.lineTo(sx + 22, syBase + 1);
        ctx.stroke();
      }
      ctx.strokeStyle = sp.state === 'telegraph' ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = sp.state === 'telegraph' ? 2.0 : 1;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, syBase); ctx.stroke();

      const kneeX = sx + 24, kneeY = syTip - 95;
      ctx.strokeStyle = '#030305'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(sx - 12, -20); ctx.lineTo(kneeX, kneeY); ctx.stroke();
      ctx.fillStyle = '#030305';
      ctx.beginPath(); ctx.moveTo(kneeX - 5.5, kneeY); ctx.lineTo(kneeX + 5.5, kneeY); ctx.lineTo(sx, syTip); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(225,215,245,0.44)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(kneeX + 3, kneeY); ctx.lineTo(sx, syTip); ctx.stroke();
      if (sp.state === 'telegraph' || sp.state === 'strike') {
        const ey = Math.max(24, syTip - 165);
        stampGlow(sx, ey + 1, 20, 0.55, 'white', true);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 8, ey, 3, 3); ctx.fillRect(sx - 2, ey + 2, 3, 3); ctx.fillRect(sx + 4, ey, 3, 3);
      }
    });

    // NEW Limbo Signature Mechanic: Sweeping Volumetric Searchlights!
    if (cur.searchlights && cur.searchlights.length) {
      cur.searchlights.forEach(sl => {
        const ax = wxToSx(sl.ax), ay = wyToSy(sl.ay);
        if (ax < -420 || ax > VW + 420) return;
        const reach = sl.len || 360;
        const spread = sl.spread || 0.16;
        const a1 = sl.curAng - spread, a2 = sl.curAng + spread;
        const x1 = ax + Math.sin(a1) * reach, y1 = ay + Math.cos(a1) * reach;
        const x2 = ax + Math.sin(a2) * reach, y2 = ay + Math.cos(a2) * reach;
        // Beam cone (additive light, zero per-frame gradients!)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = sl.alert > 0.2 ? `rgba(255,228,150,${0.18 + sl.alert * 0.16})` : 'rgba(255,246,205,0.14)';
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = sl.alert > 0.2 ? 'rgba(255,235,160,0.46)' : 'rgba(255,248,215,0.22)';
        ctx.lineWidth = 1.3; ctx.stroke();
        ctx.restore();
        // Emitter housing lamp
        stampGlow(ax, ay, 36, 0.72 + sl.alert * 0.25, sl.alert > 0.2 ? 'amber' : 'gold', true);
        ctx.fillStyle = '#09090b'; ctx.beginPath(); ctx.arc(ax, ay - 4, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = sl.alert > 0.2 ? '#ffe599' : '#fff8dc'; ctx.beginPath(); ctx.arc(ax, ay + 2, 5, 0, Math.PI * 2); ctx.fill();
      });
    }

    // Limbo Swinging Ropes / Vines (flexible catenary curve with weight sag!)
    if (cur.ropes && cur.ropes.length) {
      cur.ropes.forEach(rp => {
        const ax = wxToSx(rp.ax), ay = wyToSy(rp.ay);
        const ex = wxToSx(rp.ax + Math.sin(rp.ang) * rp.len);
        const ey = wyToSy(rp.ay - Math.cos(rp.ang) * rp.len);
        if (Math.min(ax, ex) > VW + 60 || Math.max(ax, ex) < -60) return;
        const lag = (rp.angVel || 0) * -14;
        const mx = (ax + ex) * 0.5 + lag;
        const my = (ay + ey) * 0.5 + (cat.onRope === rp ? 10 : 4);
        ctx.strokeStyle = '#080a08'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
        ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.moveTo(ax + 1.5, ay); ctx.quadraticCurveTo(mx + 1.5, my, ex + 1.5, ey); ctx.stroke();
        // Rope grip knots along the lower half for instant visual clarity
        const t = rp.grabFrac || 0.84;
        const kx = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * ex;
        const ky = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * ey;
        stampGlow(kx, ky, cat.onRope === rp ? 24 : 18, cat.onRope === rp ? 0.55 : 0.36, pal.glow, true);
        ctx.fillStyle = '#09090b'; ctx.beginPath(); ctx.arc(kx, ky, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.4; ctx.stroke();
      });
    }

    // NEW Limbo Set-Piece: Giant Shadow Spider Chase Monster!
    if (cur.spiderChase && cur.spiderChase.active && !cur.spiderChase.done) {
      const sc = cur.spiderChase;
      const sx = wxToSx(sc.x), sy = wyToSy(sc.baseY);
      if (sx > -260 && sx < VW + 120) {
        ctx.save(); ctx.translate(sx, sy);
        // 4 massive articulated stalking legs reaching forward/backward
        ctx.strokeStyle = '#030305'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let k = 0; k < 4; k++) {
          const swing = Math.sin(sc.legPhase + k * 1.65) * 28;
          const kneeX = -58 + k * 28 + swing * 0.45;
          const kneeY = -128 - (k % 2) * 32;
          const footX = -32 + k * 26 + swing;
          ctx.lineWidth = 11 - (k % 2) * 2;
          ctx.beginPath(); ctx.moveTo(-24, -76); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(225,215,245,0.22)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(kneeX + 2, kneeY); ctx.lineTo(footX + 2, 2); ctx.stroke();
          ctx.strokeStyle = '#030305';
        }
        // Colossal hunched body silhouette
        ctx.fillStyle = '#030305';
        ctx.beginPath(); ctx.ellipse(-28, -82, 56, 42, -0.18, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(18, -68, 28, 24, 0.1, 0, Math.PI * 2); ctx.fill();
        // Terrifying glowing eye cluster
        stampGlow(30, -72, 42, 0.72, 'white', true);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(20, -78, 5, 5); ctx.fillRect(29, -74, 4, 4); ctx.fillRect(24, -67, 4, 4);
        ctx.fillRect(36, -77, 3.5, 3.5); ctx.fillRect(33, -69, 3, 3);
        ctx.restore();
      }
    }

    // Wires & Plates
    cur.plates.forEach(pl => {
      const px = wxToSx(pl.x + pl.w/2), py = wyToSy(pl.yBottom);
      const gt = cur.gates.find(g => g.id === pl.id);
      if (gt) {
        const gx = wxToSx(gt.x + gt.w/2), gy = wyToSy(gt.yBottom + gt.h + 16);
        ctx.strokeStyle = pl.pressed ? 'rgba(255,255,255,0.94)' : 'rgba(255,255,255,0.34)';
        ctx.lineWidth = pl.pressed ? 2.6 : 1.6;
        ctx.beginPath(); ctx.moveTo(px, py + 2); ctx.lineTo(px, py + 15); ctx.lineTo(gx, py + 15); ctx.lineTo(gx, gy); ctx.stroke();
      } else if (pl.isCageRelease && cur.cage) {
        const cx = wxToSx(cur.cage.x);
        ctx.strokeStyle = pl.pressed ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.38)';
        ctx.lineWidth = pl.pressed ? 2.4 : 1.5;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, 28); ctx.lineTo(cx, 28); ctx.stroke();
      }
      const sx = wxToSx(pl.x), sy = wyToSy(pl.yBottom + (pl.pressed ? 3 : 8));
      ctx.fillStyle = pl.pressed ? '#ffffff' : 'rgba(240,240,240,0.72)';
      ctx.fillRect(sx, sy, pl.w, pl.pressed ? 3 : 8);
      if (pl.timed > 0 && pl.timer > 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy - 9, pl.w * (pl.timer / pl.timed), 3); }
    });

    // Gates
    cur.gates.forEach(g => {
      const sx = wxToSx(g.x), lift = g.openAmt * 98, syTop = wyToSy(g.yBottom + lift + g.h);
      if (sx < -40 || sx > VW + 40) return;
      ctx.fillStyle = '#050505'; ctx.fillRect(sx - 7, 0, g.w + 14, wyToSy(g.yBottom + g.h + 14));
      ctx.fillStyle = '#0c0c0c'; ctx.fillRect(sx, syTop, g.w, g.h);
      ctx.strokeStyle = g.openAmt > 0.2 ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1.6; ctx.strokeRect(sx + 1, syTop + 1, g.w - 2, g.h - 2);
    });

    // Level X Finale Cage & Alba
    if (cur.cage) {
      const cg = cur.cage, cx = wxToSx(cg.x), cy = wyToSy(cg.y);
      const albaMoving = cg.albaFree && !state.won && cat.yBottom < 30 && cat.x > cg.x - 320 && cg.albaX > cat.x + 34;
      drawAlba(cg.albaX, cg.albaY, -1, albaMoving, false, 0);
      if (cx > -90 && cx < VW + 90) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, cy - 58); ctx.stroke();
        const barLift = cg.openAmt * 56;
        ctx.strokeStyle = 'rgba(235,235,235,0.62)'; ctx.fillStyle = '#090909'; ctx.lineWidth = 2;
        ctx.fillRect(cx - 28, cy - 60, 56, 6); ctx.fillRect(cx - 28, cy - 3, 56, 4);
        if (cg.openAmt < 0.95) {
          ctx.beginPath();
          for (let bx = -24; bx <= 24; bx += 12) { ctx.moveTo(cx + bx, cy - 56); ctx.lineTo(cx + bx, cy - 3 - barLift); }
          ctx.stroke();
        }
      }
    }

    if (cur.albaSighting) {
      const a = cur.albaSighting;
      drawAlba(a.x, a.y, a.fled ? 1 : -1, a.fled, false, 0);
    }

    // Crates (textured timber planks + cross-brace + rivets)
    cur.crates.forEach(c => {
      const sx = wxToSx(c.x), sy = wyToSy(c.yBottom + c.h);
      if (sx + c.w < -20 || sx > VW + 20) return;
      ctx.save(); ctx.translate(sx, sy);
      ctx.fillStyle = woodPattern; ctx.fillRect(0, 0, c.w, c.h);
      ctx.fillStyle = pal.rim; ctx.fillRect(0, 0, c.w, 2.2);
      ctx.strokeStyle = c.buoyant ? pal.accent : 'rgba(245,245,245,0.46)';
      ctx.lineWidth = 1.8; ctx.strokeRect(1, 1, c.w - 2, c.h - 2);
      ctx.beginPath(); ctx.moveTo(5, 5); ctx.lineTo(c.w - 5, c.h - 5); ctx.moveTo(c.w - 5, 5); ctx.lineTo(5, c.h - 5); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.fillRect(4, 4, 2.5, 2.5); ctx.fillRect(c.w - 6, 4, 2.5, 2.5);
      ctx.fillRect(4, c.h - 6, 2.5, 2.5); ctx.fillRect(c.w - 6, c.h - 6, 2.5, 2.5);
      ctx.restore();
    });

    // Boulders (textured basalt rock + faceted cracks + rim highlight)
    cur.boulders.forEach(b => {
      if (b.state === 'broken') return;
      const sx = wxToSx(b.x), cy = wyToSy(b.y);
      if (sx < -60 || sx > VW + 60) return;
      if (b.state === 'hanging') { ctx.strokeStyle = '#070709'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, cy); ctx.stroke(); }
      ctx.save(); ctx.translate(sx, cy); ctx.rotate(b.rot);
      ctx.fillStyle = terrainPatterns.cave; ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-b.r * 0.6, -4); ctx.lineTo(b.r * 0.5, 6); ctx.moveTo(0, -b.r * 0.55); ctx.lineTo(b.r * 0.2, b.r * 0.35); ctx.stroke();
      ctx.restore();
    });

    // Bear Traps
    cur.traps.forEach(tr => {
      const sx = wxToSx(tr.x), sy = wyToSy(tr.yBottom);
      if (sx + tr.w < -20 || sx > VW + 20) return;
      ctx.fillStyle = '#050505'; ctx.fillRect(sx, sy - 4, tr.w, 5);
      ctx.strokeStyle = tr.disarmed ? 'rgba(180,180,180,0.3)' : 'rgba(255,255,255,0.68)'; ctx.lineWidth = 1.5;
      const jaw = (tr.snapped || tr.disarmed) ? 0.14 : 0.96;
      for (const dir of [-1, 1]) {
        ctx.save(); ctx.translate(sx + tr.w/2 + dir * 12, sy - 3); ctx.rotate(dir * (Math.PI/2 - jaw));
        ctx.fillStyle = '#050505'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-3.5, -14); ctx.lineTo(3.5, -14); ctx.closePath();
        ctx.fill(); ctx.stroke(); ctx.restore();
      }
    });

    // Saws
    cur.saws.forEach(s => {
      const bp = getSawPos(s), ax = wxToSx(s.ax), ay = wyToSy(s.ay), bx = wxToSx(bp.x), by = wyToSy(bp.y);
      if (bx < -70 || bx > VW + 70) return;
      ctx.strokeStyle = '#080808'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.save(); ctx.translate(bx, by); ctx.rotate(state.time * 8);
      ctx.fillStyle = '#050505'; ctx.strokeStyle = 'rgba(255,255,255,0.56)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12, r = i % 2 === 0 ? s.r : s.r * 0.74;
        if (i === 0) ctx.moveTo(Math.cos(a)*r, Math.sin(a)*r); else ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.38)'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });

    // Crows
    cur.crows.forEach(cr => {
      const cx = wxToSx(cr.x), cy = wyToSy(cr.y);
      if (cx < -50 || cx > VW + 50) return;
      ctx.fillStyle = '#040404'; ctx.strokeStyle = '#040404'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      if (!cr.flying) {
        ctx.beginPath(); ctx.ellipse(cx, cy - 7, 6.5, 4.2, -0.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 5, cy - 11, 3.2, 0, Math.PI * 2); ctx.fill();
      } else {
        const fl = Math.sin(cr.wing) * 9;
        ctx.beginPath(); ctx.moveTo(cx - 10, cy + fl); ctx.quadraticCurveTo(cx - 4, cy - 5, cx, cy); ctx.quadraticCurveTo(cx + 4, cy - 5, cx + 10, cy + fl); ctx.stroke();
      }
    });

    // Noctis Shadow-Wisp Motion Trail
    if (state.catTrail.length) {
      ctx.fillStyle = '#050505';
      for (let i = 0; i < state.catTrail.length; i++) {
        const tr = state.catTrail[i];
        const frac = Math.max(0, tr.life / tr.maxLife);
        ctx.globalAlpha = frac * 0.42;
        ctx.beginPath(); ctx.arc(wxToSx(tr.wx), wyToSy(tr.y), tr.r * frac, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Shadow Cat Noctis!
    if (!state.dead) drawShadowCat(false, 0);

    // Impact & Activation Shockwave Rings
    if (state.shockwaves.length) {
      ctx.lineWidth = 2;
      for (let i = 0; i < state.shockwaves.length; i++) {
        const sw = state.shockwaves[i];
        ctx.strokeStyle = `rgba(255,255,255,${sw.a})`;
        ctx.beginPath(); ctx.arc(wxToSx(sw.wx), wyToSy(sw.y), sw.r, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Particles
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(wxToSx(p.wx), wyToSy(p.y), p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Bioluminescent Fireflies / Spores (Forest, Cave, Factory Embers & Sanctuary)
    if (th === 'forest' || th === 'cave' || th === 'sanctuary' || th === 'factory') {
      const ffTint = th === 'cave' ? 'cyan' : (th === 'factory' ? 'amber' : (th === 'sanctuary' ? 'gold' : 'white'));
      for (let i = 0; i < fireflies.length; i++) {
        const ff = fireflies[i];
        const pulse = 0.25 + 0.65 * Math.abs(Math.sin(state.time * ff.spd + ff.ph));
        stampGlow(ff.x, ff.y, 14, pulse * 0.62, ffTint, true);
        ctx.fillStyle = `rgba(255,255,255,${pulse * 0.85})`;
        ctx.fillRect(ff.x - 1, ff.y - 1, 2, 2);
      }
    }

    // Batched Weather Overlays
    if (th === 'rain' || th === 'storm') {
      const slant = th === 'storm' ? 0.34 : 0.22;
      ctx.strokeStyle = th === 'storm' ? 'rgba(225,238,255,0.44)' : 'rgba(215,230,248,0.32)';
      ctx.lineWidth = th === 'storm' ? 1.35 : 1.1;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.len * slant, r.y + r.len);
      }
      ctx.stroke();
    } else if (th === 'snow') {
      ctx.fillStyle = 'rgba(242,250,255,0.88)';
      ctx.beginPath();
      for (let i = 0; i < snowflakes.length; i++) {
        const s = snowflakes[i];
        ctx.moveTo(s.x + s.r, s.y); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(250,250,250,0.34)';
    ctx.beginPath();
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      ctx.moveTo(m.x + m.r, m.y); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    }
    ctx.fill();

    // 2.5D All-Biome Foreground Parallax Layer (1.38x)
    drawForegroundParallax(th);
    ctx.drawImage(vigCache, 0, 0);

    // Subtle Limbo Cinema Film Grain (pre-rendered sprite, zero per-frame allocations!)
    const gx = -((Math.floor(state.time * 18) * 37) % 90);
    const gy = -((Math.floor(state.time * 18) * 53) % 90);
    ctx.globalAlpha = 0.55;
    for (let tx = gx; tx < VW; tx += 180) {
      for (let ty = gy; ty < VH; ty += 180) {
        ctx.drawImage(grainSprite, tx, ty);
      }
    }
    ctx.globalAlpha = 1;

    if (state.deathFlash > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${state.deathFlash * 0.24})`;
      ctx.fillRect(0, 0, VW, VH);
    }
    if (state.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${state.fade})`; ctx.fillRect(0, 0, VW, VH); }
    ctx.restore();
  }

  let lastT = performance.now(), acc = 0;
  function loop(now) {
    const rawDt = Math.min((now - lastT) / 1000, 0.06); lastT = now;
    acc += rawDt;
    while (acc >= FIXED_DT) { step(FIXED_DT); acc -= FIXED_DT; }
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
