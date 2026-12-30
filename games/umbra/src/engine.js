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
          medals: d.medals && typeof d.medals === 'object' ? d.medals : {},
          unlocks: d.unlocks && typeof d.unlocks === 'object' ? d.unlocks : {},
          startedBefore: !!d.startedBefore
        };
      }
    } catch {}
    return { chIdx: 0, cpIdx: 0, deaths: 0, shards: {}, completed: {}, medals: {}, unlocks: {}, startedBefore: false };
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
  function countTotalMedals() {
    let n = 0;
    for (let i = 0; i < CHAPTERS.length; i++) {
      const m = save.medals && save.medals[i];
      if (!m) continue;
      if (m.shards) n++;
      if (m.noDeath) n++;
      if (m.speed) n++;
    }
    return n;
  }
  function awardChapterMedals(chIdx) {
    if (!save.medals) save.medals = {};
    const m = save.medals[chIdx] || (save.medals[chIdx] = { shards: false, noDeath: false, speed: false });
    let earnedNew = false;
    if (countChapterShards(chIdx) >= 3 && !m.shards) { m.shards = true; earnedNew = true; }
    if (state.chDeaths === 0 && !m.noDeath) { m.noDeath = true; earnedNew = true; }
    const parTime = 115 + chIdx * 6;
    if (state.chTimer > 1 && state.chTimer <= parTime && !m.speed) { m.speed = true; earnedNew = true; }
    if (earnedNew) Audio.medal();
  }
  function hasEcho() { return state.chIdx >= 1 || !!(save.unlocks && save.unlocks.echo); }
  function hasDash() { return state.chIdx >= 3 || (state.chIdx >= 2 && !!(save.unlocks && save.unlocks.dash)); }
  function syncAbilityPads() {
    const dp = document.getElementById('dash-pad');
    const ep = document.getElementById('echo-pad');
    if (dp) dp.classList.toggle('locked', !hasDash());
    if (ep) {
      ep.classList.toggle('locked', !hasEcho());
      ep.classList.toggle('cd', chispa.cd > 0);
    }
  }

  // Progressive difficulty curve (D = 0.0 on Level I -> 1.0 on Level X Limbo-hard)
  const lerp = (a, b, t) => a + (b - a) * t;
  function getDifficultyProfile(dVal) {
    const D = Math.max(0, Math.min(1, Number(dVal) || 0));
    return {
      D,
      bridgeDelayMul:   lerp(0.95, 0.50, D), // 0.81s -> 0.43s (tense yet always crossable!)
      spiderTelegraph:  lerp(0.68, 0.38, D), // 0.68s -> 0.38s (can't sleepwalk past!)
      spiderStrikeSpd:  lerp(900,  1280, D), // 900 -> 1280 px/s
      spiderStuck:      lerp(0.62, 0.38, D), // 0.62s -> 0.38s
      spiderRetractSpd: lerp(340,  510,  D),
      spiderCooldown:   lerp(0.72, 0.32, D),
      spiderTriggerDx:  lerp(136,  168,  D), // triggers early enough that blind sprint gets caught!
      spiderHalfW:      lerp(6.0,  9.0,  D),
      icicleTremble:    lerp(0.60, 0.32, D), // 0.60s -> 0.32s
      icicleGrav:       lerp(1480, 2060, D),
      icicleTriggerDx:  lerp(140,  174,  D), // forces pause or jump instead of auto-passing!
      icicleHalfW:      lerp(5.8,  8.4,  D),
      crusherPeriodMul: lerp(0.96, 0.58, D), // 2.74s -> 1.65s
      crusherIdleEnd:   lerp(0.44, 0.33, D),
      crusherWarnEnd:   lerp(0.56, 0.41, D),
      crusherDropEnd:   lerp(0.64, 0.49, D),
      crusherSlamEnd:   lerp(0.77, 0.66, D),
      crusherInset:     lerp(6.5,  2.0,  D),
      sawSpeedMul:      lerp(1.06, 1.62, D),
      sawAngMul:        lerp(1.00, 1.05, D),
      sawHitPad:        lerp(2.5,  5.8,  D),
      boulderSpeedMul:  lerp(1.06, 1.62, D), // 172 -> 262 px/s
      boulderHitPad:    lerp(2.5,  5.2,  D),
      spikePeriodMul:   lerp(0.96, 0.58, D), // 3.26s -> 1.97s
      spikeSafeEnd:     lerp(0.52, 0.39, D),
      spikeWarnEnd:     lerp(0.68, 0.53, D),
      spikeInset:       lerp(4.5,  1.8,  D),
      wispSpeedMul:     lerp(1.08, 1.76, D),
      wispAmpMul:       lerp(1.00, 1.24, D),
      wispHitPad:       lerp(2.5,  5.2,  D),
      swingSpeedMul:    lerp(1.04, 1.46, D),
      hLiftSpeedMul:    lerp(1.04, 1.46, D),
      liftSpeedMul:     lerp(1.04, 1.34, D),
      pauseMul:         lerp(0.96, 0.56, D),
      timedMul:         lerp(0.96, 0.76, D),
      trapInset:        lerp(4.5,  1.2,  D),
      searchlightSpdMul: lerp(1.00, 1.34, D),
      lightExposeRate:  lerp(1.28, 1.88, D),
      coyoteTime:       lerp(0.15, 0.095, D),
      jumpBufferTime:   lerp(0.19, 0.13, D)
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
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');
  const LIGHT_DIV = 4;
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

    lightCanvas.width = Math.max(1, Math.ceil(VW / LIGHT_DIV));
    lightCanvas.height = Math.max(1, Math.ceil(VH / LIGHT_DIV));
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
  // PROCEDURAL WEB AUDIO (Layered Biome Music, Tension Pulse & Mechanics SFX)
  // =========================================================================
  const BIOME_SCALES = {
    forest:    [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
    cave:      [146.83, 174.61, 196.0, 220.0, 261.63, 293.66],
    rain:      [196.0, 233.08, 261.63, 293.66, 349.23, 392.0],
    storm:     [164.81, 196.0, 220.0, 246.94, 293.66, 329.63],
    snow:      [329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    factory:   [130.81, 155.56, 174.61, 196.0, 233.08],
    spider:    [138.59, 164.81, 174.61, 207.65, 220.0],
    sanctuary: [261.63, 293.66, 329.63, 392.0, 493.88, 523.25]
  };
  const Audio = {
    ctx: null, muted: false, started: false,
    musicTimer: 1.8, pulseTimer: 0.6, noteIdx: 0, curTheme: 'forest',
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
      this.bedGain.gain.value = this.muted ? 0 : 0.056;
      src.connect(this.bedFilter); this.bedFilter.connect(this.bedGain); this.bedGain.connect(c.destination);
      src.start();
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.value = 52;
      const dg = c.createGain(); dg.gain.value = 0.038;
      osc.connect(dg); dg.connect(this.bedGain); osc.start();
      // Music bus with biome-reactive lowpass (muffled underwater/cave feel!)
      this.musicFilter = c.createBiquadFilter();
      this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 920;
      this.musicGain = c.createGain();
      this.musicGain.gain.value = this.muted ? 0 : 0.85;
      this.musicFilter.connect(this.musicGain); this.musicGain.connect(c.destination);
    },
    setTheme(th) {
      this.curTheme = th || 'forest';
      if (!this.bedFilter || !this.ctx) return;
      const map = { forest: 170, rain: 760, storm: 1150, cave: 95, snow: 260, factory: 235, spider: 118, sanctuary: 155 };
      const mMap = { forest: 980, rain: 860, storm: 780, cave: 420, snow: 1650, factory: 540, spider: 490, sanctuary: 1480 };
      this.bedFilter.frequency.setTargetAtTime(map[th] || 170, this.ctx.currentTime, 0.5);
      if (this.musicFilter) this.musicFilter.frequency.setTargetAtTime(mMap[th] || 920, this.ctx.currentTime, 0.6);
    },
    setMuted(m) {
      this.muted = m;
      if (this.bedGain && this.ctx) this.bedGain.gain.setTargetAtTime(m ? 0 : 0.056, this.ctx.currentTime, 0.06);
      if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.06);
    },
    musicNote(freq, dur, vol, type = 'sine') {
      if (this.muted || !this.ctx || !this.musicFilter) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.996, t + dur);
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(this.musicFilter); o.start(t); o.stop(t + dur + 0.03);
    },
    updateMusic(dt, th, tension) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        const sc = BIOME_SCALES[th] || BIOME_SCALES.forest;
        const pick = sc[(this.noteIdx * 3 + Math.floor(Math.random() * 2)) % sc.length];
        this.noteIdx++;
        const isDark = th === 'cave' || th === 'spider' || th === 'factory';
        this.musicNote(pick, isDark ? 2.4 : 1.9, isDark ? 0.028 : 0.024, th === 'snow' || th === 'sanctuary' ? 'sine' : 'triangle');
        if (Math.random() < 0.42) {
          this.musicNote(pick * 0.5, 2.8, 0.018, 'sine');
        }
        this.musicTimer = (tension > 0.35 ? 1.25 : 2.1) + Math.random() * 1.4;
      }
      if (tension > 0.22) {
        this.pulseTimer -= dt;
        if (this.pulseTimer <= 0) {
          const v = Math.min(0.085, 0.032 + tension * 0.055);
          this.tone('sine', 76, 38, 0.16, v);
          this.pulseTimer = Math.max(0.28, 0.62 - tension * 0.30);
        }
      }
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
    mantle()  { this.tone('triangle', 195, 310, 0.09, 0.055); },
    dash()    { this.tone('sawtooth', 320, 88, 0.16, 0.075); this.tone('sine', 640, 210, 0.14, 0.05); },
    zap()     { this.tone('sawtooth', 980, 260, 0.09, 0.055); },
    windGust(){ this.tone('sine', 140, 280, 0.45, 0.038); },
    gravFlip(){ this.tone('sine', 240, 620, 0.28, 0.075); setTimeout(() => this.tone('triangle', 520, 280, 0.24, 0.055), 85); },
    medal()   {
      if (this.muted || !this.ctx) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => this.tone('sine', f, f * 1.003, 0.45, 0.055), i * 65));
    },
    spring()  { this.tone('sine', 160, 540, 0.24, 0.09); },
    vent()    { this.tone('sine', 240, 420, 0.18, 0.035); },
    rustle()  { this.tone('triangle', 165, 92, 0.14, 0.055); },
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
    dead: false, deathTimer: 0, deathSlow: 0, hitStop: 0,
    transitioning: false, transTimer: 0,
    deaths: save.deaths || 0, chIdx: save.chIdx || 0, cpIdx: save.cpIdx || 0,
    chDeaths: 0, chTimer: 0,
    stageIdx: 0, activeTheme: 'forest', lightning: 0, boltX: 230, nextLightning: 3.8,
    windForce: 0, windPhase: 0, windActive: false,
    time: 0, camX: 0, camY: 0, camZoom: 1, targetZoom: 1, camPan: null, shake: 0, fade: 0, cueTimer: 0,
    whisperTimer: 0, eclipseClear: 0, ventSfxCd: 0, deathFlash: 0,
    particles: [], ripples: [], shockwaves: [], catTrail: [], rainSplashes: []
  };
  function startCamPan(wx, wy, dur = 1.15) {
    if (!cur || !state.started) return;
    const tx = Math.max(0, Math.min(cur.def.worldW - VW, wx - VW * 0.5));
    const ty = Math.max(0, wy - 45) * 0.68;
    state.camPan = { tx, ty, timer: dur, maxTimer: dur };
  }

  let cur = null;

  const cat = {
    x: 92, yBottom: 2, w: 30, h: 24,
    vx: 0, vy: 0, facing: 1,
    grounded: false, coyote: 0, jumpBuffer: 0,
    pushing: false, grabbing: null, nearCrate: null,
    crouching: false, inCover: false,
    dashTimer: 0, dashCd: 0, dashDir: 1,
    gravDir: 1, gravCd: 0, wallSlide: 0, wallJumpCd: 0, mantleTimer: 0,
    runPhase: 0, stepTimer: 0, blinkTimer: 2.5, blink: false,
    earTwitch: 0, earBack: 0, lookAng: 0, reformTimer: 0,
    squashX: 1, squashY: 1,
    lightExposure: 0, inLight: false, tailAng: 0, tailVel: 0,
    tilt: 0, ropeAngle: 0,
    onLift: null, onHLift: null, onSwing: null, onRope: null, ropeCd: 0
  };
  const chispa = {
    x: 70, y: 44, vx: 0, vy: 0, mode: 'follow', target: null,
    cd: 0, pulseT: 0, idleTime: 0, wingPh: 0, hasTarget: false, trail: []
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
      startBtn.textContent = `Continuar · Capítulo ${ch.roman}`;
      newBtn.textContent = 'Nueva partida';
      newBtn.style.display = 'inline-block';
    } else {
      startBtn.textContent = 'Nueva partida';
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

  function buildDiaryUI() {
    const list = document.getElementById('diary-list');
    const sub = document.getElementById('diary-sub');
    if (!list) return;
    list.innerHTML = '';
    const tot = CHAPTERS.length * 3;
    if (sub) sub.textContent = `✦ ${countTotalShards()}/${tot} Fragmentos · 🏅 ${countTotalMedals()}/${tot} Medallas`;
    CHAPTERS.forEach((ch, idx) => {
      const sh = countChapterShards(idx);
      const unlocked = idx === 0 || !!save.completed[idx] || !!save.completed[idx - 1] || sh > 0 || idx <= save.chIdx;
      const m = (save.medals && save.medals[idx]) || {};
      const entry = document.createElement('div');
      entry.className = 'diary-entry' + (unlocked ? '' : ' locked');
      const memText = unlocked
        ? `${ch.story}${(ch.memories && ch.memories[0]) ? ' ' + ch.memories[0].text : ''}`
        : '«Avanza por el eclipse para revelar este recuerdo...»';
      entry.innerHTML = `<div class="diary-entry-head"><span>${ch.roman} · ${ch.name}</span><span>✦${sh}/3 ${m.noDeath ? '◈' : ''} ${m.speed ? '⏱' : ''}</span></div><div class="diary-entry-text">${memText}</div>`;
      list.appendChild(entry);
    });
  }
  function openDiary() {
    buildDiaryUI();
    document.getElementById('chapter-menu').classList.remove('open');
    const dm = document.getElementById('diary-modal');
    if (dm) dm.classList.add('open');
  }
  const btnDiary = document.getElementById('btn-diary');
  const btnStartDiary = document.getElementById('btn-start-diary');
  const btnDiaryClose = document.getElementById('btn-diary-close');
  if (btnDiary) btnDiary.onclick = () => { Audio.init(); openDiary(); };
  if (btnStartDiary) btnStartDiary.onclick = () => { Audio.init(); openDiary(); };
  if (btnDiaryClose) btnDiaryClose.onclick = () => { const dm = document.getElementById('diary-modal'); if (dm) dm.classList.remove('open'); };

  function buildChapterUI() {
    const menu = document.getElementById('chapter-menu');
    const pills = document.getElementById('start-chapters');
    menu.innerHTML = ''; pills.innerHTML = '';

    const tot = CHAPTERS.length * 3;
    const head = document.createElement('div');
    head.className = 'ch-header';
    head.innerHTML = `<span>✦ ${countTotalShards()}/${tot} · 🏅 ${countTotalMedals()}/${tot}</span>`;
    const rbtn = document.createElement('button');
    rbtn.className = 'ch-reset-btn';
    rbtn.textContent = 'Reiniciar nivel';
    rbtn.onclick = () => startAtChapterCheckpoint(state.chIdx, 0);
    head.appendChild(rbtn);
    menu.appendChild(head);

    CHAPTERS.forEach((ch, idx) => {
      const sh = countChapterShards(idx);
      const done = !!save.completed[idx];
      const m = (save.medals && save.medals[idx]) || {};
      const card = document.createElement('div');
      card.className = 'ch-card' + (idx === state.chIdx ? ' active' : '');

      const row = document.createElement('button');
      row.className = 'ch-row';
      const diffStars = ch.diffStars || '';
      row.innerHTML = `<span>${ch.roman} · ${ch.name}</span><span class="meta">${diffStars ? `<span class="diff-stars">${diffStars}</span> ` : ''}✦${sh}/3 ${done ? '✓' : (idx === state.chIdx ? '●' : '')}</span>`;
      row.onclick = () => startAtChapterCheckpoint(idx, 0);
      card.appendChild(row);

      // 3 Replayability Medals per Chapter: Shards 3/3, No-Death, Speedrun Par!
      const mRow = document.createElement('div');
      mRow.className = 'ch-medals';
      mRow.innerHTML = `<span class="medal${(m.shards || sh >= 3) ? ' earned' : ''}">✦ 3/3</span><span class="medal${m.noDeath ? ' earned' : ''}">◈ Sin morir</span><span class="medal${m.speed ? ' earned' : ''}">⏱ Rápido</span>`;
      card.appendChild(mRow);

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
      waters: (def.waters || []).map(w => ({ ...w, baseSurfaceY: w.surfaceY, baseLethalY: w.lethalY })),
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
        wx: w.x, wy: w.y, stunTimer: 0
      })),
      spikes: (def.spikes || []).map(sk => ({ ...sk, period: (sk.period || 3.4) * diff.spikePeriodMul, ext: 0, warning: false })),
      levers: (def.levers || []).map(lv => ({ ...lv, pulled: lv.x < sp.x - 40, bridgeAmt: lv.x < sp.x - 40 ? 1 : 0 })),
      springs: (def.springs || []).map(spg => ({ ...spg, squash: 0 })),
      icicles: (def.icicles || []).map(ic => ({ ...ic, y: ic.topY, state: 'hanging', timer: 0, vy: 0 })),
      saws: (def.saws || []).map(s => ({ ...s, speed: s.speed * diff.sawSpeedMul, maxAng: s.maxAng * diff.sawAngMul })),
      spiders: (def.spiders || []).map(sp2 => ({ ...sp2, state: 'idle', timer: 0, tipY: sp2.baseY + 205, crackAlpha: 0, stunTimer: 0 })),
      searchlights: (def.searchlights || []).map(sl => ({ ...sl, curAng: 0, alert: 0 })),
      ropes: (def.ropes || []).map(rp => ({ ...rp, ang: (rp.phase || 0), angVel: 0 })),
      electrics: (def.electrics || []).map(el => ({ ...el, on: false, warning: false, disabled: false, sealDisabled: false, zapCd: 0 })),
      railSaws: (def.railSaws || []).map(rs => ({ ...rs, x: (rs.minX + rs.maxX) * 0.5, r: rs.r || 20, speed: (rs.speed || 105) * diff.sawSpeedMul, phase: rs.phase || 0, rot: 0 })),
      flameJets: (def.flameJets || []).map(fj => ({ ...fj, period: (fj.period || 3.4) * diff.spikePeriodMul, on: false, warning: false, amt: 0, hissCd: 0 })),
      shadowVines: (def.shadowVines || []).map(sv => ({ ...sv, state: 'idle', timer: 0, ext: 0, stunTimer: 0, h: sv.h || 84 })),
      coverCarts: (def.coverCarts || []).map(cc => ({ ...cc, x: cc.minX, dir: 1, dx: 0 })),
      risingWater: def.risingWater ? { ...def.risingWater, y: def.risingWater.startY, active: false, done: sp.x >= def.risingWater.safeX } : null,
      gravSwitches: (def.gravSwitches || []).map(gs => ({ ...gs, cd: 0, pulse: 0 })),
      seals: (def.seals || []).map(sl => ({ ...sl, lit: sl.x < sp.x - 160 && !sl.backtrack })),
      cables: (def.cables || []).map(cb => ({ ...cb })),
      valves: (def.valves || []).map(vl => ({ ...vl, turned: false, spin: 0, cd: 0 })),
      breakWalls: (def.breakWalls || []).map(bw => ({ ...bw, broken: false })),
      altars: (def.altars || []).map(al => ({
        ...al,
        claimed: (al.type === 'echo' && hasEcho()) || (al.type === 'dash' && hasDash())
      })),
      spiderChase: def.spiderChase ? { ...def.spiderChase, x: def.spiderChase.startX, active: sp.x >= def.spiderChase.triggerX && sp.x < def.spiderChase.stopX, done: sp.x >= def.spiderChase.stopX, legPhase: 0, roarCd: 0 } : null,
      plates: (def.plates || []).map(p => ({ ...p, timed: p.timed > 0 ? +(p.timed * diff.timedMul).toFixed(2) : 0, pressed: false, wasPressed: false, latched: false, timer: 0, tickAcc: 0 })),
      gates: (def.gates || []).map(g => ({ ...g, openAmt: 0, openedPan: false })),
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
    cat.crouching = false; cat.inCover = false;
    cat.dashTimer = 0; cat.dashCd = 0; cat.dashDir = 1;
    cat.gravDir = 1; cat.gravCd = 0; cat.wallSlide = 0; cat.wallJumpCd = 0; cat.mantleTimer = 0;
    cat.lookAng = 0; cat.earBack = 0; cat.reformTimer = state.started ? 0.28 : 0;
    cat.lightExposure = 0; cat.inLight = false; cat.tailAng = 0; cat.tailVel = 0;
    cat.onLift = null; cat.onHLift = null; cat.onSwing = null; cat.onRope = null; cat.ropeCd = 0; cat.grabbing = null; cat.nearCrate = null;
    chispa.x = cat.x + 34; chispa.y = cat.yBottom + 54; chispa.vx = 0; chispa.vy = 0;
    chispa.mode = 'follow'; chispa.target = null; chispa.cd = 0; chispa.pulseT = 0; chispa.idleTime = 0; chispa.trail = [];
    if (checkpointIdx === 0 && announce) { state.chDeaths = 0; state.chTimer = 0; }
    state.dead = false; state.deathTimer = 0; state.deathSlow = 0; state.hitStop = 0; state.camPan = null;
    state.transitioning = false; state.transTimer = 0;
    state.won = false; state.endingStage = 0; state.endingTimer = 0; state.eclipseClear = 0;
    state.windForce = 0; state.windActive = false;
    state.fade = 0.85; state.lightning = 0; state.deathFlash = 0;
    state.particles = []; state.ripples = []; state.shockwaves = []; state.catTrail = []; state.rainSplashes = [];
    if (cat.reformTimer > 0) {
      spawnShockwave(cat.x + cat.w * 0.5, cat.yBottom + cat.h * 0.5, 42, 0.55);
      spawnParticles(cat.x + cat.w * 0.5, cat.yBottom + cat.h * 0.5, 14, '#050505', 110, 0.34);
    }
    document.getElementById('whisper-box').classList.remove('show');
    state.camX = Math.max(0, Math.min(def.worldW - VW, cat.x - VW * 0.44));
    state.camY = Math.max(0, cat.yBottom - 45) * 0.65;
    state.camZoom = 1; state.targetZoom = 1;
    Audio.setTheme(state.activeTheme);
    syncAbilityPads();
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
    if (e.target.closest('.chapter-menu') || e.target.closest('.diary-list')) return;
    e.preventDefault();
  }, { passive: false });
  let lastDocTouchEnd = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastDocTouchEnd <= 350 && !e.target.closest('button, .overlay, .chapter-menu, .diary-modal, .hud-top, .ending-card')) {
      e.preventDefault();
    }
    lastDocTouchEnd = now;
  }, { passive: false });

  const input = { keyLeft: false, keyRight: false, keyDown: false, keyGrab: false, touchDir: 0, touchGrab: false };
  const movePad = document.getElementById('move-pad');
  const moveKnob = document.getElementById('move-knob');
  const jumpPad = document.getElementById('jump-pad');
  const dashPad = document.getElementById('dash-pad');
  const grabPad = document.getElementById('grab-pad');
  const visLeft = document.getElementById('vis-left');
  const visRight = document.getElementById('vis-right');

  let lastTouchTs = 0;
  const isTouchGhostMouse = () => (Date.now() - lastTouchTs) < 650;

  let activeMoveTouchId = null, mouseMoving = false;
  function updateMoveX(clientX) {
    const r = movePad.getBoundingClientRect();
    const rel = Math.max(-1, Math.min(1, (clientX - (r.left + r.width * 0.5)) / (r.width * 0.45)));
    input.touchDir = clientX < (r.left + r.width * 0.5) ? -1 : 1;
    visLeft.classList.toggle('active', input.touchDir === -1);
    visRight.classList.toggle('active', input.touchDir === 1);
    if (moveKnob) {
      moveKnob.classList.add('show');
      moveKnob.style.transform = `translateX(${Math.round(rel * 46)}px) scale(1)`;
    }
  }
  function stopMoveInput() {
    activeMoveTouchId = null; mouseMoving = false; input.touchDir = 0;
    visLeft.classList.remove('active'); visRight.classList.remove('active');
    if (moveKnob) { moveKnob.classList.remove('show'); moveKnob.style.transform = 'translateX(0) scale(0.85)'; }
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

  // Shadow Dash (Destello de Sombra): 0.18s shadow-smoke burst with invulnerability & 1.35s cooldown!
  function triggerDash() {
    if (!state.started || state.dead || state.won || !hasDash() || cat.dashCd > 0 || cat.onRope || cat.grabbing) return;
    const d = input.touchDir !== 0 ? input.touchDir : ((input.keyRight ? 1 : 0) - (input.keyLeft ? 1 : 0));
    cat.dashDir = d !== 0 ? d : cat.facing;
    cat.facing = cat.dashDir;
    cat.dashTimer = 0.18;
    cat.dashCd = 1.35;
    cat.vy = 0; cat.crouching = false;
    cat.squashX = 1.34; cat.squashY = 0.72;
    state.hitStop = 0.024;
    state.shake = Math.max(state.shake, 4.2);
    Audio.dash(); haptic(16);
    spawnShockwave(cat.x + cat.w * 0.5, cat.yBottom + cat.h * 0.5, 44, 0.70);
    spawnParticles(cat.x + cat.w * 0.5, cat.yBottom + cat.h * 0.5, 14, '#050505', 165, 0.36);
    spawnParticles(cat.x + cat.w * 0.5, cat.yBottom + cat.h * 0.5, 8, 'rgba(178,236,255,0.85)', 125, 0.28);
  }
  if (dashPad) {
    dashPad.addEventListener('touchstart', e => {
      e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); Audio.init();
      dashPad.classList.add('active'); triggerDash();
    }, { passive: false });
    dashPad.addEventListener('touchmove', e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
    const endDash = e => { e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); dashPad.classList.remove('active'); };
    dashPad.addEventListener('touchend', endDash, { passive: false });
    dashPad.addEventListener('touchcancel', endDash, { passive: false });
    dashPad.addEventListener('mousedown', e => { if (isTouchGhostMouse()) return; e.preventDefault(); Audio.init(); dashPad.classList.add('active'); triggerDash(); });
    dashPad.addEventListener('mouseup', () => dashPad.classList.remove('active'));
    dashPad.addEventListener('mouseleave', () => dashPad.classList.remove('active'));
  }

  // Chispa Companion Action (✦ ECO / F): activates remote Lunar Seals & Valves, stuns Spiders/Wisps, or emits reveal pulse!
  const echoPad = document.getElementById('echo-pad');
  function findChispaTarget() {
    if (!cur) return null;
    const cx = cat.x + cat.w * 0.5, cy = cat.yBottom + cat.h * 0.5;
    let best = null, bestD = 340;
    (cur.seals || []).forEach(sl => {
      if (sl.lit) return;
      const d = Math.hypot(sl.x - cx, sl.y - cy);
      if (d < bestD) { bestD = d; best = { kind: 'seal', ref: sl, x: sl.x, y: sl.y }; }
    });
    if (best) return best;
    bestD = 285;
    (cur.valves || []).forEach(vl => {
      if (vl.cd > 0) return;
      const d = Math.hypot(vl.x - cx, vl.y + 18 - cy);
      if (d < bestD) { bestD = d; best = { kind: 'valve', ref: vl, x: vl.x, y: vl.y + 18 }; }
    });
    if (best) return best;
    bestD = 250;
    (cur.spiders || []).forEach(sp => {
      if (sp.stunTimer > 0.2) return;
      const d = Math.hypot(sp.x - cx, sp.baseY + 40 - cy);
      if (d < bestD) { bestD = d; best = { kind: 'spider', ref: sp, x: sp.x, y: Math.min(sp.tipY, sp.baseY + 95) }; }
    });
    if (best) return best;
    bestD = 250;
    (cur.shadowVines || []).forEach(sv => {
      if (sv.stunTimer > 0.2) return;
      const d = Math.hypot(sv.x - cx, (sv.y + 32) - cy);
      if (d < bestD) { bestD = d; best = { kind: 'vine', ref: sv, x: sv.x, y: sv.y + 34 }; }
    });
    if (best) return best;
    bestD = 230;
    (cur.wisps || []).forEach(w => {
      if (w.stunTimer > 0.2) return;
      const d = Math.hypot(w.wx - cx, w.wy - cy);
      if (d < bestD) { bestD = d; best = { kind: 'wisp', ref: w, x: w.wx, y: w.wy }; }
    });
    return best;
  }
  function triggerEcho() {
    if (!state.started || state.dead || state.won || !hasEcho() || chispa.cd > 0) return;
    if (Math.hypot((cat.x + cat.w * 0.5) - chispa.x, (cat.yBottom + 44) - chispa.y) > 360) {
      chispa.x = cat.x + cat.w * 0.5 + cat.facing * 28;
      chispa.y = cat.yBottom + 54;
    }
    const tgt = findChispaTarget();
    chispa.cd = 1.45;
    chispa.pulseT = 1.8;
    Audio.shard(); haptic(14);
    if (tgt) {
      chispa.mode = 'dart';
      chispa.target = tgt;
      spawnParticles(chispa.x, chispa.y, 12, 'rgba(255,244,195,0.95)', 125, 0.42);
    } else {
      spawnShockwave(chispa.x, chispa.y, 92, 0.78);
      spawnParticles(chispa.x, chispa.y, 16, 'rgba(255,245,198,0.92)', 130, 0.52);
    }
  }
  if (echoPad) {
    echoPad.addEventListener('touchstart', e => {
      e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); Audio.init();
      echoPad.classList.add('active'); triggerEcho();
    }, { passive: false });
    echoPad.addEventListener('touchmove', e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
    const endEcho = e => { e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); echoPad.classList.remove('active'); };
    echoPad.addEventListener('touchend', endEcho, { passive: false });
    echoPad.addEventListener('touchcancel', endEcho, { passive: false });
    echoPad.addEventListener('mousedown', e => { if (isTouchGhostMouse()) return; e.preventDefault(); Audio.init(); echoPad.classList.add('active'); triggerEcho(); });
    echoPad.addEventListener('mouseup', () => echoPad.classList.remove('active'));
    echoPad.addEventListener('mouseleave', () => echoPad.classList.remove('active'));
  }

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
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    Audio.init();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.keyLeft = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.keyRight = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.keyDown = true;
    if (e.code === 'KeyE') input.keyGrab = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (cat.nearCrate) input.keyGrab = true;
      else if (!e.repeat) triggerDash();
    }
    if (!e.repeat && (e.code === 'KeyK' || e.code === 'KeyX')) triggerDash();
    if (!e.repeat && e.code === 'KeyF') triggerEcho();
    if (!e.repeat && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) cat.jumpBuffer = getJumpBuf();
    if (!e.repeat && e.code === 'KeyR' && state.started && !state.won) loadChapter(state.chIdx, state.cpIdx, false);
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.keyLeft = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.keyRight = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.keyDown = false;
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.keyGrab = false;
  });

  document.getElementById('btn-chapters').onclick = () => document.getElementById('chapter-menu').classList.toggle('open');
  document.getElementById('btn-mute').onclick = e => { Audio.init(); Audio.setMuted(!Audio.muted); e.target.textContent = Audio.muted ? '🔇' : '🔊'; };
  document.getElementById('btn-restart').onclick = () => { Audio.init(); if (state.started && !state.won) loadChapter(state.chIdx, state.cpIdx, false); };
  document.getElementById('btn-start').onclick = () => {
    Audio.init(); state.started = true; save.startedBefore = true; persistSave();
    syncAbilityPads();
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
    state.deaths = 0; save.deaths = 0; save.unlocks = {}; persistSave();
    startAtChapterCheckpoint(0, 0);
  };
  document.getElementById('btn-replay').onclick = () => {
    state.deaths = 0; save.deaths = 0; save.unlocks = {}; persistSave();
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
  function spawnRainSplash(wx, y) {
    if (state.rainSplashes.length > 34) state.rainSplashes.shift();
    state.rainSplashes.push({ wx, y, life: 0.22, maxLife: 0.22, spread: 4 + Math.random() * 5 });
  }
  function killCat(drown = false) {
    if (state.dead || state.won || state.transitioning) return;
    state.dead = true; state.deathTimer = 0.50; state.deathSlow = 0.22; state.deathFlash = 0.70;
    state.hitStop = drown ? 0.025 : 0.042;
    state.deaths++; state.chDeaths++; save.deaths = state.deaths; persistSave();
    state.shake = drown ? 7 : 15;
    updateHudCounters();
    spawnShockwave(cat.x + cat.w/2, cat.yBottom + cat.h/2, drown ? 42 : 72, 0.82);
    if (drown) {
      Audio.splash();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + 12, 18, 'rgba(235,235,235,0.78)', 135, 0.52);
      spawnRipple(cat.x + cat.w/2, cat.yBottom + 8);
    } else {
      Audio.snap();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + cat.h/2, 26, '#050505', 195, 0.64);
      spawnParticles(cat.x + cat.w/2, cat.yBottom + cat.h/2, 14, '#ffffff', 165, 0.42);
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
    (cur.breakWalls || []).forEach(bw => {
      if (!bw.broken) arr.push({ x: bw.x, yBottom: bw.yBottom, w: bw.w, h: bw.h, isBreakWall: true, ref: bw });
    });
    cur.crates.forEach(c => { if (c !== excludeCrate) arr.push(c); });
    return arr;
  }

  // =========================================================================
  // FIXED-TIMESTEP PHYSICS, 30-STAGE BIOME ENGINE & NEW MECHANICS (1/60s)
  // =========================================================================
  const FIXED_DT = 1 / 60;
  function step(dt) {
    // Tactile Hit-Stop (35–42ms freeze-frame on heavy impacts while keeping screen shake alive!)
    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 18);
      return;
    }
    // Brief slow-motion dissolve right on death for Limbo cinematic weight
    const effDt = (state.dead && state.deathSlow > 0) ? dt * 0.35 : dt;
    if (state.dead && state.deathSlow > 0) state.deathSlow = Math.max(0, state.deathSlow - dt);

    state.time += effDt;
    if (state.started && !state.won && !state.dead && !state.transitioning) state.chTimer += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.lightning > 0) state.lightning = Math.max(0, state.lightning - dt * 2.5);
    if (state.deathFlash > 0) state.deathFlash = Math.max(0, state.deathFlash - dt * 2.8);
    if (state.fade > 0 && !state.transitioning) state.fade = Math.max(0, state.fade - dt * 1.9);
    if (state.ventSfxCd > 0) state.ventSfxCd -= dt;
    if (cat.reformTimer > 0) cat.reformTimer = Math.max(0, cat.reformTimer - dt);
    if (state.cueTimer > 0) {
      state.cueTimer -= dt;
      if (state.cueTimer <= 0) document.getElementById('chapter-cue').classList.remove('show');
    }
    if (state.whisperTimer > 0) {
      state.whisperTimer -= dt;
      if (state.whisperTimer <= 0) document.getElementById('whisper-box').classList.remove('show');
    }

    // Layered Adaptive Music + Tension Heartbeat Pulse
    const tension = Math.max(
      cat.lightExposure || 0,
      (cur.spiderChase && cur.spiderChase.active) ? 0.85 : 0,
      (cur.risingWater && cur.risingWater.active) ? 0.78 : 0
    );
    if (state.started) Audio.updateMusic(dt, state.activeTheme, tension);

    // Dynamic Wind Gusts in Storm & Snow biomes (periodic push felt mid-air + angled weather!)
    if (state.activeTheme === 'storm' || state.activeTheme === 'snow') {
      state.windPhase += effDt * (state.activeTheme === 'storm' ? 0.82 : 0.65);
      const wWave = Math.sin(state.windPhase);
      const wasWind = state.windActive;
      state.windActive = wWave > 0.52;
      const maxWind = (state.activeTheme === 'storm' ? -68 : -54) * (0.7 + cur.diff.D * 0.45);
      const targetWind = state.windActive ? maxWind * Math.min(1, (wWave - 0.52) / 0.25) : 0;
      state.windForce += (targetWind - state.windForce) * Math.min(1, dt * 4.5);
      if (state.windActive && !wasWind && state.started) Audio.windGust();
    } else {
      state.windActive = false;
      state.windForce *= Math.pow(0.08, dt);
    }

    // Dynamic Stage Biome Weather Particles & Ground Fog
    const windMul = 1 + Math.abs(state.windForce) * 0.025;
    bgClouds.forEach(c => { c.x += c.spd * windMul * effDt; if (c.x > VW + 180) c.x = -180; });
    fogBanks.forEach(f => { f.x -= f.spd * windMul * effDt; if (f.x < -f.w) f.x = VW + 140; });
    if (state.activeTheme === 'forest' || state.activeTheme === 'cave' || state.activeTheme === 'sanctuary') {
      fireflies.forEach(ff => {
        ff.x += (ff.vx + Math.sin(state.time * 1.3 + ff.ph) * 8) * effDt;
        ff.y += (ff.vy + Math.cos(state.time * 1.1 + ff.ph) * 6) * effDt;
        if (ff.x < -20) ff.x = VW + 20; else if (ff.x > VW + 20) ff.x = -20;
        if (ff.y < 100) ff.y = GROUND_Y - 12; else if (ff.y > GROUND_Y) ff.y = 110;
      });
    }
    motes.forEach(m => {
      const up = (state.activeTheme === 'sanctuary' || state.activeTheme === 'cave' || state.won) ? -22 : m.vy;
      m.x += (m.vx + state.windForce * 0.85) * effDt;
      m.y += up * effDt + Math.sin(state.time * 1.5 + m.x * 0.02) * 4 * effDt;
      if (m.x < -10) m.x = VW + 10; else if (m.x > VW + 10) m.x = -10;
      if (m.y < -10) m.y = GROUND_Y + 20;
      if (m.y > GROUND_Y + 30) m.y = -10;
    });

    if (state.activeTheme === 'rain' || state.activeTheme === 'storm') {
      const slant = (state.activeTheme === 'storm' ? 0.34 : 0.22) + Math.abs(state.windForce) * 0.0055;
      raindrops.forEach(r => {
        r.x -= r.spd * slant * effDt; r.y += r.spd * effDt;
        if (r.y > GROUND_Y - 4) {
          // Spawn crisp rain splash on visible platform surface!
          if (Math.random() < 0.32) {
            const wx = r.x + state.camX;
            let hitY = null;
            for (let i = 0; i < cur.solids.length; i++) {
              const s = cur.solids[i];
              if (s.h <= 420 && wx >= s.x && wx <= s.x + s.w) { hitY = s.yBottom + s.h; break; }
            }
            if (hitY !== null) spawnRainSplash(wx, hitY);
          }
          r.y = -20; r.x = Math.random() * (VW + 180);
        }
      });
      // Occasional micro-splash off Noctis's back/head in rain!
      if (!state.dead && Math.random() < 0.16) {
        spawnRainSplash(cat.x + 6 + Math.random() * 18, cat.yBottom + cat.h);
      }
      if (Math.random() < 0.24 && cur.puddles.length) {
        const pd = cur.puddles[Math.floor(Math.random() * cur.puddles.length)];
        spawnRipple(pd.x + Math.random() * pd.w, pd.y);
      }
      if (state.activeTheme === 'storm') {
        state.nextLightning -= dt;
        if (state.nextLightning <= 0) {
          state.lightning = 0.88;
          state.boltX = 80 + Math.random() * (VW - 160);
          state.nextLightning = 3.8 + Math.random() * 4.5;
          if (state.started) Audio.thunder();
        }
      }
    } else if (state.activeTheme === 'snow') {
      snowflakes.forEach(s => {
        s.x += (s.vx + state.windForce * 1.4 + Math.sin(state.time * 1.8 + s.ph) * 16) * effDt;
        s.y += s.vy * effDt;
        if (s.x < -10) s.x = VW + 10; else if (s.x > VW + 10) s.x = -10;
        if (s.y > GROUND_Y - 2) { s.y = -12; s.x = Math.random() * VW; }
      });
    }
    for (let i = state.rainSplashes.length - 1; i >= 0; i--) {
      state.rainSplashes[i].life -= effDt;
      if (state.rainSplashes[i].life <= 0) state.rainSplashes.splice(i, 1);
    }

    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += 28 * effDt; rp.a -= 1.35 * effDt;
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
        document.getElementById('ep-stats').textContent = `${CHAPTERS.length} / ${CHAPTERS.length} NIVELES · ✦ ${countTotalShards()}/${CHAPTERS.length * 3} · 🏅 ${countTotalMedals()}/${CHAPTERS.length * 3} · ☠ ${state.deaths}`;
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

    // NEW: Drifting Ghost Wisps (scaled by level difficulty + Chispa stun freeze!)
    cur.wisps.forEach(w => {
      if (w.stunTimer > 0) {
        w.stunTimer = Math.max(0, w.stunTimer - dt);
        return;
      }
      const t = state.time * (w.speed || 1.35) + (w.phase || 0);
      w.wx = w.x + Math.sin(t) * (w.ampX || 0);
      w.wy = w.y + Math.cos(t) * (w.ampY || 0);
      if (cat.dashTimer <= 0 && Math.hypot((cat.x + cat.w * 0.5) - w.wx, (cat.yBottom + cat.h * 0.5) - w.wy) < (w.r || 13) + P.wispHitPad) {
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
      if (sk.ext > 0.52 && cat.dashTimer <= 0) {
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
        if (cat.dashTimer <= 0 && boxOverlap(cat, icBox)) { killCat(false); return; }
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

    // 5. Canopy Spider Strikes (+ Chispa blinding stun!)
    cur.spiders.forEach(sp => {
      if (sp.crackAlpha > 0) sp.crackAlpha = Math.max(0, sp.crackAlpha - dt * 0.35);
      if (sp.stunTimer > 0) {
        sp.stunTimer = Math.max(0, sp.stunTimer - dt);
        sp.tipY = Math.min(sp.baseY + 205, sp.tipY + 380 * dt);
        sp.state = 'idle';
        return;
      }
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
      if ((sp.state === 'strike' || sp.state === 'stuck') && cat.dashTimer <= 0) {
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
        const rMul = gap < 92 ? 0.68 : (gap > 245 ? 1.24 : 1.0);
        sc.x += sc.speed * rMul * dt; sc.legPhase += dt * (8.5 + rMul * 3.2);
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

    // 7b. Giant Shadow Spider Chase Set-Piece (Tense yet fair rubber-banded Limbo chase!)
    if (cur.spiderChase && !cur.spiderChase.done) {
      const sc = cur.spiderChase;
      if (!sc.active && cat.x >= sc.triggerX && cat.x < sc.stopX) {
        sc.active = true; sc.x = Math.min(sc.startX, cat.x - 220);
        state.shake = 9; Audio.spider(); haptic(32);
        showWhisper('⚠ ¡CORRE! Te persigue la sombra');
      }
      if (sc.active) {
        const gap = cat.x - sc.x;
        // Responsive rubber-banding: slows slightly when very close so jumps are fair, surges when far to keep pressure!
        const rMul = gap < 92 ? 0.68 : (gap > 245 ? 1.24 : 1.0);
        sc.x += sc.speed * rMul * dt;
        sc.legPhase += dt * (8.5 + rMul * 3.4);
        sc.roarCd -= dt;
        if (sc.roarCd <= 0) { sc.roarCd = 2.6; Audio.spider(); state.shake = Math.max(state.shake, gap < 145 ? 6 : 3.2); }
        if (cat.x >= sc.stopX) { sc.done = true; sc.active = false; Audio.chime(); haptic(18); showWhisper('✦ Estás a salvo...'); }
        else if (gap < 38 && cat.yBottom < sc.baseY + 86) { haptic(45); killCat(false); return; }
      }
    }

    if (cat.dashCd > 0) cat.dashCd = Math.max(0, cat.dashCd - dt);
    if (cat.gravCd > 0) cat.gravCd = Math.max(0, cat.gravCd - dt);
    if (cat.wallJumpCd > 0) cat.wallJumpCd = Math.max(0, cat.wallJumpCd - dt);
    if (cat.mantleTimer > 0) cat.mantleTimer = Math.max(0, cat.mantleTimer - dt);
    if (dashPad) dashPad.classList.toggle('cd', cat.dashCd > 0);

    cat.crouching = !!(input.keyDown && cat.grounded && !cat.grabbing && cat.dashTimer <= 0);
    if (cat.dashTimer > 0) {
      cat.dashTimer = Math.max(0, cat.dashTimer - dt);
      cat.vx = cat.dashDir * 440;
      cat.vy = 0;
      cat.wallSlide = 0;
    } else {
      const maxSpeed = cat.grabbing ? 118 : (cat.crouching ? 105 : 200);
      const accel = cat.grounded ? 2150 : (cat.wallJumpCd > 0 ? 780 : 1420);
      const targetVx = dir * maxSpeed;
      if (cat.vx < targetVx) cat.vx = Math.min(targetVx, cat.vx + accel * dt);
      else if (cat.vx > targetVx) cat.vx = Math.max(targetVx, cat.vx - accel * dt);

      if (cat.grounded) cat.coyote = P.coyoteTime;
      else if (cat.coyote > 0) cat.coyote -= dt;

      if (cat.jumpBuffer > 0 && cat.coyote > 0) {
        cat.vy = 595 * cat.gravDir; cat.grounded = false; cat.onLift = null; cat.onHLift = null; cat.onSwing = null; cat.grabbing = null;
        cat.coyote = 0; cat.jumpBuffer = 0; cat.wallSlide = 0;
        cat.squashX = 0.80; cat.squashY = 1.24;
        Audio.jump();
        spawnParticles(cat.x + cat.w/2, cat.gravDir === 1 ? cat.yBottom + 2 : cat.yBottom + cat.h - 2, 5, 'rgba(230,230,230,0.58)', 70, 0.28);
        if (cat.gravDir === 1 && isInPuddle(cat.x + cat.w/2, cat.yBottom)) spawnRipple(cat.x + cat.w/2, cat.yBottom);
      } else if (cat.jumpBuffer > 0 && cat.wallSlide !== 0 && !cat.grounded && cat.gravDir === 1) {
        // Crisp Feline Wall-Jump!
        cat.vx = -cat.wallSlide * 235;
        cat.facing = -cat.wallSlide;
        cat.vy = 555;
        cat.jumpBuffer = 0; cat.wallSlide = 0; cat.wallJumpCd = 0.16;
        cat.squashX = 0.80; cat.squashY = 1.24;
        Audio.jump(); haptic(12);
        spawnParticles(cat.x + (cat.facing > 0 ? 0 : cat.w), cat.yBottom + 12, 7, 'rgba(235,235,235,0.68)', 90, 0.30);
      }

      if (cat.gravDir === 1) {
        cat.vy = Math.max(cat.vy - 1420 * dt, cat.wallSlide !== 0 ? -115 : -820);
      } else {
        cat.vy = Math.min(cat.vy + 1420 * dt, 820);
      }
    }

    // 8. Horizontal Move + Wind Push + Grab/Push Crates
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
      const windDx = (!cat.grounded && cat.dashTimer <= 0 && Math.abs(state.windForce) > 5) ? state.windForce * 0.40 * dt : 0;
      cat.x += cat.vx * dt + windDx;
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
    let newWallSlide = 0;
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
        // Auto Ledge Mantle (feline lip grab when a jump falls slightly short!)
        if (!cat.grounded && cat.gravDir === 1 && !cat.pushing && stepDiff > 2 && stepDiff <= 20 && cat.vy <= 130 && ((dir > 0 && cat.vx > 0) || (dir < 0 && cat.vx < 0))) {
          cat.yBottom = s.yBottom + s.h + 1;
          cat.vy = 205; cat.mantleTimer = 0.14;
          cat.squashX = 0.86; cat.squashY = 1.18;
          Audio.mantle(); haptic(10);
          spawnParticles(cat.x + cat.w * 0.5, s.yBottom + s.h + 2, 5, 'rgba(225,225,225,0.55)', 60, 0.25);
          return;
        }
        if (cat.vx > 0) {
          cat.x = s.x - cat.w;
          if (!cat.grounded && cat.gravDir === 1 && s.h >= 60 && dir > 0 && cat.vy < 40) newWallSlide = 1;
        } else if (cat.vx < 0) {
          cat.x = s.x + s.w;
          if (!cat.grounded && cat.gravDir === 1 && s.h >= 60 && dir < 0 && cat.vy < 40) newWallSlide = -1;
        }
        cat.vx = 0;
      }
    });
    cat.wallSlide = newWallSlide;

    // 9. Vertical Move (Supports Normal Gravity + Inverted Lunar Gravity!)
    const wasGrounded = cat.grounded;
    cat.grounded = false; cat.onLift = null; cat.onHLift = null; cat.onSwing = null;
    cat.yBottom += cat.vy * dt;
    solidsNow.forEach(s => {
      if (boxOverlap(cat, s)) {
        if (cat.gravDir === 1) {
          if (cat.vy <= 0) {
            cat.yBottom = s.yBottom + s.h;
            if (!wasGrounded && cat.vy < -210) {
              const imp = Math.min(1, Math.abs(cat.vy) / 680);
              cat.squashX = 1.16 + imp * 0.18; cat.squashY = 0.84 - imp * 0.14;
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
        } else {
          // Inverted Lunar Gravity: land on ceiling underside when vy >= 0!
          if (cat.vy >= 0) {
            cat.yBottom = s.yBottom - cat.h;
            if (!wasGrounded && cat.vy > 210) {
              cat.squashX = 1.24; cat.squashY = 0.78; Audio.step();
              spawnParticles(cat.x + cat.w/2, cat.yBottom + cat.h, 5, 'rgba(210,232,255,0.62)', 60, 0.25);
            }
            cat.vy = 0; cat.grounded = true;
          } else { cat.yBottom = s.yBottom + s.h; cat.vy = 0; }
        }
      }
    });
    if (cat.gravDir === -1 && cat.yBottom > 460) {
      cat.gravDir = 1; cat.vy = 0; Audio.gravFlip();
    }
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

    // 10. Crate Physics (Supports Buoyant Rafts in Valve-Flooded Water + Inverted Gravity Metal Crates!)
    cur.crates.forEach(c => {
      const prevVy = c.vy; c.onLift = null; c.onHLift = null;
      const cGrav = c.gravCrate ? cat.gravDir : 1;
      const wPool = cur.waters.find(w => (c.x + c.w * 0.5) > w.x + 6 && (c.x + c.w * 0.5) < w.x + w.w - 6);
      if (c.buoyant && cGrav === 1 && wPool && c.yBottom <= wPool.surfaceY + 4) {
        if (!c.floating) {
          c.floating = true; Audio.splash();
          spawnParticles(c.x + c.w/2, wPool.surfaceY + 4, 14, 'rgba(235,235,235,0.75)', 140, 0.5);
          spawnRipple(c.x + c.w/2, wPool.surfaceY);
        }
        const targetY = wPool.surfaceY - 14 + Math.sin(state.time * 2.6 + c.x * 0.04) * 2.0;
        c.vy += (targetY - c.yBottom) * 32 * dt; c.vy *= 0.88; c.yBottom += c.vy * dt;
        const centerTarget = wPool.x + wPool.w * 0.5 - c.w * 0.5;
        if (wPool.valveId === undefined && Math.abs(c.x - centerTarget) > 4 && !cat.pushing) c.x += Math.sign(centerTarget - c.x) * 42 * dt;
      } else {
        c.floating = false;
        if (cGrav === 1) c.vy = Math.max(c.vy - 1420 * dt, -780);
        else c.vy = Math.min(c.vy + 1420 * dt, 780);
        c.yBottom += c.vy * dt;
        const crateFloors = [];
        cur.lifts.forEach(l => crateFloors.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isLift: true, ref: l }));
        cur.hLifts.forEach(l => crateFloors.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isHLift: true, ref: l }));
        cur.solids.forEach(s => crateFloors.push(s));
        crateFloors.forEach(s => {
          if (boxOverlap(c, s)) {
            if (cGrav === 1 && c.vy <= 0) {
              c.yBottom = s.yBottom + s.h;
              if (prevVy < -260) { state.shake = 8; Audio.slam(); spawnParticles(c.x + c.w/2, c.yBottom + 2, 12, 'rgba(225,225,225,0.65)', 130, 0.45); }
              c.vy = 0; if (s.isLift) c.onLift = s.ref; if (s.isHLift) c.onHLift = s.ref;
            } else if (cGrav === -1 && c.vy >= 0) {
              c.yBottom = s.yBottom - c.h;
              if (prevVy > 260) { state.shake = 8; Audio.slam(); spawnParticles(c.x + c.w/2, c.yBottom + c.h, 12, 'rgba(195,232,255,0.75)', 130, 0.45); }
              c.vy = 0;
            }
          }
        });
        if (cGrav === 1 && !c.onLift) {
          cur.lifts.forEach(l => {
            if (c.x + c.w > l.x + 2 && c.x < l.x + l.w - 2 && Math.abs(c.yBottom - l.yTop) <= 2) c.onLift = l;
          });
        }
        if (cGrav === 1 && !c.onHLift) {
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

    // 11. Rolling Boulders (+ Shattering Cracked Breakable Walls!)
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
        // Shatter any cracked wall along the boulder's path!
        (cur.breakWalls || []).forEach(bw => {
          if (!bw.broken && Math.abs(b.x - (bw.x + bw.w * 0.5)) < b.r + bw.w * 0.5 + 8 && Math.abs(b.y - (bw.yBottom + bw.h * 0.5)) < bw.h * 0.65) {
            bw.broken = true; state.hitStop = 0.036; state.shake = 12; Audio.slam(); haptic(24);
            spawnShockwave(bw.x + bw.w * 0.5, bw.yBottom + bw.h * 0.5, 62, 0.82);
            spawnParticles(bw.x + bw.w * 0.5, bw.yBottom + bw.h * 0.5, 22, '#161a22', 200, 0.65);
            showWhisper('✦ ¡Muro agrietado derrumbado!');
          }
        });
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

    // 11b. Dash-Breakable Cracked Walls (shatter cleanly when Noctis Shadow-Dashes into them!)
    if (cur.breakWalls && cur.breakWalls.length && cat.dashTimer > 0) {
      const dashBox = { x: cat.x - 10, yBottom: cat.yBottom - 4, w: cat.w + 20, h: cat.h + 8 };
      cur.breakWalls.forEach(bw => {
        if (!bw.broken && bw.dashBreak && boxOverlap(dashBox, bw)) {
          bw.broken = true; state.hitStop = 0.036; state.shake = 11; Audio.slam(); haptic(22);
          spawnShockwave(bw.x + bw.w * 0.5, bw.yBottom + bw.h * 0.5, 58, 0.8);
          spawnParticles(bw.x + bw.w * 0.5, bw.yBottom + bw.h * 0.5, 20, '#181c26', 190, 0.6);
          showWhisper('✦ ¡Camino oculto despejado!');
        }
      });
    }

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

    // 13. Pressure Plates (Floor & Ceiling!), Multi-Seal Eclipse Gates & Finale Cage Release
    cur.plates.forEach(pl => {
      const zone = pl.ceiling
        ? { x: pl.x, yBottom: pl.yBottom - 10, w: pl.w, h: pl.h + 12 }
        : { x: pl.x, yBottom: pl.yBottom, w: pl.w, h: pl.h + 7 };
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
            startCamPan(cur.cage.x, cur.cage.topY, 1.1);
            showWhisper('«¡La jaula baja! Baja al espejo de agua con Alba.»');
          }
          const gtPan = cur.gates.find(g => g.id === pl.id && !g.openedPan && Math.abs(g.x - pl.x) > 160);
          if (gtPan) { gtPan.openedPan = true; startCamPan(gtPan.x, gtPan.yBottom + 48, 1.05); }
        }
      }
      pl.wasPressed = pl.pressed;

      const gt = cur.gates.find(g => g.id === pl.id && !g.sealIds);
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
    // Multi-Seal Eclipse Gates (require all linked seals lit — opens with dramatic camera pan!)
    cur.gates.forEach(gt => {
      if (!gt.sealIds || !gt.sealIds.length) return;
      const allLit = gt.sealIds.every(sid => (cur.seals || []).some(s => s.id === sid && s.lit));
      if (allLit) {
        if (!gt.openedPan) {
          gt.openedPan = true; Audio.stageClear(); state.shake = 6;
          startCamPan(gt.x, gt.yBottom + 54, 1.2);
          showWhisper('✦ ¡Portón del Eclipse abierto!');
        }
        gt.openAmt = Math.min(1, gt.openAmt + dt * 2.4);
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
              save.completed[state.chIdx] = true; awardChapterMedals(state.chIdx); persistSave();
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

    // 15. Hazards: Progressive Traps, Saws, Electric Arcs, Cover Carts, Searchlights, Rising Water & Lunar Gravity!
    const dashInvuln = cat.dashTimer > 0;
    for (const tr of cur.traps) {
      if (!dashInvuln && !tr.snapped && !tr.disarmed && boxOverlap(cat, { x: tr.x + P.trapInset, yBottom: tr.yBottom, w: tr.w - P.trapInset * 2, h: 11 })) {
        tr.snapped = true; killCat(false); return;
      }
    }
    for (const s of cur.saws) {
      const bp = getSawPos(s);
      if (!dashInvuln && Math.hypot((cat.x + cat.w*0.5) - bp.x, (cat.yBottom + cat.h*0.5) - bp.y) < s.r + P.sawHitPad) { killCat(false); return; }
      if (Math.random() < 0.22) spawnParticles(bp.x + (Math.random() - 0.5) * s.r * 0.6, bp.y - s.r * 0.55, 1, state.activeTheme === 'factory' ? 'rgba(255,212,135,0.85)' : 'rgba(255,255,255,0.72)', 85, 0.28);
    }

    // 15a. Electric Arcs / Broken Cables (Limbo-style cycling arcs — insulated by crates or disabled by Chispa Seal!)
    if (cur.electrics && cur.electrics.length) {
      for (const el of cur.electrics) {
        const period = (el.period || 3.2) * (P.spikePeriodMul || 1);
        const cyc = ((state.time + (el.phase || 0)) % period) / period;
        const insulated = el.sealDisabled
          || cur.crates.some(c => boxOverlap(c, { x: el.x - 4, yBottom: el.y, w: el.w + 8, h: 26 }))
          || (el.cutByPlate !== undefined && cur.plates.some(p => p.id === el.cutByPlate && p.pressed));
        el.disabled = insulated;
        el.warning = !insulated && cyc >= 0.46 && cyc < 0.66;
        el.on = !insulated && cyc >= 0.66;
        if (el.zapCd > 0) el.zapCd -= dt;
        if (el.on) {
          if (Math.random() < 0.36) spawnParticles(el.x + Math.random() * el.w, el.y + 8 + Math.random() * 14, 1, 'rgba(170,242,255,0.92)', 95, 0.24);
          if (el.zapCd <= 0 && Math.abs((cat.x + cat.w * 0.5) - (el.x + el.w * 0.5)) < 250) {
            el.zapCd = 0.42; Audio.zap();
          }
          if (!dashInvuln && boxOverlap(cat, { x: el.x + 5, yBottom: el.y, w: el.w - 10, h: 24 })) {
            killCat(false); return;
          }
        } else if (el.warning && Math.random() < 0.16) {
          spawnParticles(el.x + Math.random() * el.w, el.y + 6, 1, 'rgba(195,245,255,0.75)', 60, 0.18);
        }
      }
    }

    // 15a2. v25 Signature Obstacles: Rail Buzzsaws, Pressurized Steam/Ember Jets & Living Shadow Vines!
    if (cur.railSaws && cur.railSaws.length) {
      for (const rs of cur.railSaws) {
        const span = Math.max(10, rs.maxX - rs.minX);
        const omega = (rs.speed || 105) / (span * 0.5);
        const u = 0.5 + 0.5 * Math.sin(state.time * omega + (rs.phase || 0));
        rs.x = rs.minX + u * span;
        rs.rot = (rs.rot || 0) + dt * 11 * (Math.cos(state.time * omega + (rs.phase || 0)) >= 0 ? 1 : -1);
        const syCenter = rs.y + rs.r * 0.38;
        if (Math.random() < 0.32) spawnParticles(rs.x + (Math.random() - 0.5) * 8, rs.y + 3, 1, 'rgba(255,218,145,0.88)', 95, 0.24);
        if (!dashInvuln && Math.hypot((cat.x + cat.w * 0.5) - rs.x, (cat.yBottom + cat.h * 0.5) - syCenter) < rs.r * 0.88) {
          killCat(false); return;
        }
      }
    }
    if (cur.flameJets && cur.flameJets.length) {
      for (const fj of cur.flameJets) {
        const cyc = ((state.time + (fj.phase || 0)) % fj.period) / fj.period;
        fj.warning = cyc >= 0.48 && cyc < 0.68;
        fj.on = cyc >= 0.68;
        fj.amt = fj.on ? Math.min(1, fj.amt + dt * 10) : Math.max(0, fj.amt - dt * 8);
        if (fj.hissCd > 0) fj.hissCd -= dt;
        const jDir = fj.dir || -1;
        const jLen = (fj.len || 110) * fj.amt;
        if (fj.warning && Math.random() < 0.25) {
          spawnParticles(fj.x + jDir * 10, fj.y + 18, 1, 'rgba(235,240,250,0.68)', 70, 0.25);
        }
        if (fj.on) {
          if (Math.random() < 0.48) spawnParticles(fj.x + jDir * (12 + Math.random() * jLen * 0.85), fj.y + 16 + (Math.random() - 0.5) * 10, 1, 'rgba(255,198,118,0.88)', 115, 0.24);
          if (fj.hissCd <= 0 && Math.abs((cat.x + cat.w * 0.5) - fj.x) < 260) { fj.hissCd = 0.55; Audio.vent(); }
          if (!dashInvuln && fj.amt > 0.5) {
            const jx = jDir < 0 ? (fj.x - jLen) : fj.x;
            if (boxOverlap(cat, { x: jx + 6, yBottom: fj.y + 6, w: Math.max(8, jLen - 12), h: 22 })) {
              killCat(false); return;
            }
          }
        }
      }
    }
    if (cur.shadowVines && cur.shadowVines.length) {
      for (const sv of cur.shadowVines) {
        if (sv.stunTimer > 0) {
          sv.stunTimer = Math.max(0, sv.stunTimer - dt);
          sv.ext = Math.max(0, sv.ext - dt * 4.5);
          sv.state = 'idle';
          continue;
        }
        const dxV = Math.abs((cat.x + cat.w * 0.5) - sv.x);
        const dyV = Math.abs(cat.yBottom - sv.y);
        if (sv.state === 'idle') {
          sv.ext = Math.max(0, sv.ext - dt * 3.5);
          if (dxV < 92 && dyV < 90) { sv.state = 'telegraph'; sv.timer = Math.max(0.42, 0.62 - P.D * 0.16); Audio.rustle(); }
        } else if (sv.state === 'telegraph') {
          sv.timer -= dt;
          sv.ext = 0.16 + Math.sin(state.time * 48) * 0.04;
          if (Math.random() < 0.25) spawnParticles(sv.x + (Math.random() - 0.5) * 14, sv.y + 8, 1, 'rgba(215,205,245,0.68)', 55, 0.25);
          if (sv.timer <= 0) { sv.state = 'whip'; sv.timer = 0.36; Audio.snap(); state.shake = Math.max(state.shake, 3); }
        } else if (sv.state === 'whip') {
          sv.timer -= dt;
          sv.ext = Math.min(1, sv.ext + dt * 11);
          if (!dashInvuln && sv.ext > 0.45 && boxOverlap(cat, { x: sv.x - 10, yBottom: sv.y, w: 20, h: sv.h * sv.ext })) {
            killCat(false); return;
          }
          if (sv.timer <= 0) { sv.state = 'retract'; sv.timer = 0.85; }
        } else if (sv.state === 'retract') {
          sv.timer -= dt;
          sv.ext = Math.max(0, sv.ext - dt * 3.2);
          if (sv.timer <= 0) sv.state = 'idle';
        }
      }
    }

    // 15b. Moving Shadow Cover Carts (INSIDE-style mobile shelter under sweeping searchlights!)
    cat.inCover = false;
    if (cur.coverCarts && cur.coverCarts.length) {
      const catCxC = cat.x + cat.w * 0.5;
      for (const cc of cur.coverCarts) {
        const prevX = cc.x;
        cc.x += cc.dir * (cc.speed || 54) * dt;
        if (cc.x >= cc.maxX) { cc.x = cc.maxX; cc.dir = -1; }
        else if (cc.x <= cc.minX) { cc.x = cc.minX; cc.dir = 1; }
        cc.dx = cc.x - prevX;
        if (catCxC > cc.x + 6 && catCxC < cc.x + cc.w - 6 && Math.abs(cat.yBottom - cc.y) < 20) {
          cat.inCover = true;
        }
      }
    }

    // 15c. Sweeping Searchlights (Shadow Stealth — shielded by Cover Carts, Crates, Overhangs & Shadow Dash!)
    cat.inLight = false;
    if (cur.searchlights && cur.searchlights.length) {
      const catCx = cat.x + cat.w * 0.5, catCy = cat.yBottom + cat.h * 0.5;
      for (const sl of cur.searchlights) {
        sl.curAng = Math.sin(state.time * (sl.speed || 0.72) * (P.searchlightSpdMul || 1) + (sl.phase || 0)) * (sl.maxAng || 0.55);
        const dirX = Math.sin(sl.curAng), dirY = -Math.cos(sl.curAng);
        const vx = catCx - sl.ax, vy = catCy - sl.ay;
        const proj = vx * dirX + vy * dirY;
        const reach = sl.len || 360;
        const halfSpread = (sl.spread || 0.16);
        let hit = false;
        if (!dashInvuln && !cat.inCover && proj > 20 && proj < reach) {
          const perp = Math.abs(vx * -dirY + vy * dirX);
          if (perp < proj * Math.tan(halfSpread)) {
            let shielded = false;
            for (const c of cur.crates) {
              const ccx = c.x + c.w * 0.5;
              if (catCy < c.yBottom + c.h + 10 && Math.abs(catCx - ccx) < c.w * 0.5 + 18 && (sl.ax - catCx) * (ccx - catCx) >= -16) {
                shielded = true; cat.inCover = true; break;
              }
            }
            if (!shielded) {
              for (const s2 of cur.solids) {
                if (s2.h < 60 && s2.yBottom > cat.yBottom + cat.h && s2.yBottom < sl.ay && catCx > s2.x - 4 && catCx < s2.x + s2.w + 4) {
                  shielded = true; cat.inCover = true; break;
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
      cat.lightExposure = Math.min(1, cat.lightExposure + dt * (P.lightExposeRate || 1.05));
      if (Math.random() < 0.28) spawnParticles(cat.x + cat.w * 0.5, cat.yBottom + 14, 1, 'rgba(255,244,200,0.85)', 55, 0.25);
      if (cat.lightExposure >= 1) { killCat(false); return; }
    } else {
      cat.lightExposure = Math.max(0, cat.lightExposure - dt * 1.45);
    }

    // 15d. Rising Dark Water Set-Piece (Urgent vertical escape climb!)
    if (cur.risingWater && !cur.risingWater.done) {
      const rw = cur.risingWater;
      if (!rw.active && cat.x >= rw.triggerX && cat.x < rw.safeX) {
        rw.active = true; rw.y = rw.startY;
        state.shake = 7; Audio.rumble(); haptic(24);
        showWhisper('⚠ ¡El agua negra sube! Escala hacia arriba');
      }
      if (rw.active) {
        rw.y = Math.min(rw.maxY, rw.y + (rw.riseSpeed || 12) * dt);
        if (Math.random() < 0.22) spawnRipple(state.camX + 40 + Math.random() * (VW - 80), rw.y);
        if (cat.x >= rw.safeX && cat.yBottom >= rw.maxY + 8) {
          rw.done = true; rw.active = false;
          Audio.chime(); haptic(16);
          showWhisper('✦ A salvo sobre la marea...');
        } else if (cat.yBottom + 10 < rw.y && !dashInvuln) {
          killCat(true); return;
        }
      }
    }

    // 15e. Lunar Gravity Switches (Limbo finale-style ceiling walk & gravity flip!)
    if (cur.gravSwitches && cur.gravSwitches.length) {
      const catCxG = cat.x + cat.w * 0.5, catCyG = cat.yBottom + cat.h * 0.5;
      for (const gs of cur.gravSwitches) {
        if (gs.cd > 0) gs.cd -= dt;
        gs.pulse += dt * 3.2;
        if (gs.cd <= 0 && cat.gravCd <= 0 && Math.hypot(catCxG - gs.x, catCyG - (gs.y + 18)) < 28) {
          const nextDir = gs.targetDir !== undefined ? gs.targetDir : -cat.gravDir;
          if (nextDir !== cat.gravDir) {
            cat.gravDir = nextDir;
            cat.gravCd = 0.42; gs.cd = 0.72;
            cat.vy = 185 * cat.gravDir; cat.grounded = false;
            state.shake = 6; Audio.gravFlip(); haptic(22);
            spawnShockwave(gs.x, gs.y + 18, 54, 0.85);
            spawnParticles(gs.x, gs.y + 18, 14, 'rgba(205,232,255,0.9)', 140, 0.42);
            showWhisper(cat.gravDir === -1 ? '☾ Gravedad lunar invertida' : '☀ Gravedad restaurada');
          }
        }
      }
    }

    // 15f. Ability Awakening Altars, Lunar Seals, Water Valves & Chispa Companion AI!
    const catCxI = cat.x + cat.w * 0.5, catCyI = cat.yBottom + cat.h * 0.5;

    // Ability Awakening Altars (unlock Chispa in Lv.II & Shadow Dash in Lv.III!)
    if (cur.altars && cur.altars.length) {
      cur.altars.forEach(al => {
        if (al.claimed) return;
        if (Math.hypot(catCxI - al.x, catCyI - (al.y + 24)) < 36) {
          al.claimed = true;
          if (!save.unlocks) save.unlocks = {};
          if (al.type === 'echo') {
            save.unlocks.echo = true; persistSave();
            chispa.x = al.x; chispa.y = al.y + 38;
            Audio.stageClear(); haptic(24);
            spawnShockwave(al.x, al.y + 32, 76, 0.92);
            spawnParticles(al.x, al.y + 32, 22, 'rgba(255,244,190,0.95)', 160, 0.65);
            showWhisper('✦ Chispa despierta: toca ✦ ECO (o F) para activar sellos y cegar arañas');
          } else if (al.type === 'dash') {
            save.unlocks.dash = true; persistSave();
            Audio.stageClear(); haptic(24);
            spawnShockwave(al.x, al.y + 32, 76, 0.92);
            spawnParticles(al.x, al.y + 32, 22, 'rgba(170,235,255,0.95)', 160, 0.65);
            showWhisper('⚡ Destello de Sombra: toca ⚡ SOMBRA (o Shift/K) para cruzar peligros');
          }
        }
      });
    }

    // Helper to light a Lunar Seal (by Noctis OR by Chispa remotely!)
    const activateSeal = sl => {
      if (sl.lit) return;
      sl.lit = true;
      Audio.shard(); haptic(16);
      spawnShockwave(sl.x, sl.y, 58, 0.85);
      spawnParticles(sl.x, sl.y, 16, 'rgba(255,246,198,0.92)', 130, 0.5);
      if (sl.electricId !== undefined && cur.electrics[sl.electricId]) {
        cur.electrics[sl.electricId].sealDisabled = true;
        cur.electrics[sl.electricId].disabled = true;
        showWhisper('✦ Cable eléctrico desactivado');
      } else if (sl.gateId !== undefined) {
        const gt = cur.gates.find(g => g.id === sl.gateId);
        if (gt && gt.sealIds) {
          const litN = gt.sealIds.filter(sid => cur.seals.some(s => s.id === sid && s.lit)).length;
          if (litN < gt.sealIds.length) showWhisper(`✦ Sello lunar encendido (${litN}/${gt.sealIds.length})`);
        }
      }
      if (sl.panX !== undefined) startCamPan(sl.panX, sl.panY || 40, 1.05);
    };

    // Direct touch activation of Lunar Seals by Noctis
    if (cur.seals && cur.seals.length) {
      cur.seals.forEach(sl => {
        if (!sl.lit && Math.hypot(catCxI - sl.x, catCyI - sl.y) < 30) activateSeal(sl);
      });
    }

    // Helper to spin a Water Valve (floods/drains linked water chamber & floats crates!)
    const turnValve = vl => {
      if (vl.cd > 0) return;
      vl.turned = !vl.turned;
      vl.cd = 1.25;
      Audio.lever(); haptic(18);
      spawnShockwave(vl.x, vl.y + 18, 48, 0.72);
      spawnParticles(vl.x, vl.y + 18, 12, 'rgba(205,235,255,0.85)', 105, 0.45);
      if (vl.panX !== undefined) startCamPan(vl.panX, vl.panY || 40, 1.15);
      showWhisper(vl.turned ? '✦ Válvula abierta: la cámara se inunda' : '✦ Válvula cerrada: el agua desciende');
    };
    if (cur.valves && cur.valves.length) {
      cur.valves.forEach(vl => {
        if (vl.cd > 0) vl.cd = Math.max(0, vl.cd - dt);
        if (vl.turned) vl.spin += dt * 2.2;
        if (vl.cd <= 0 && Math.hypot(catCxI - vl.x, catCyI - (vl.y + 18)) < 26) turnValve(vl);
      });
    }

    // Smoothly flood/drain valve-linked water chambers!
    cur.waters.forEach(w => {
      if (w.valveId === undefined) return;
      const vl = (cur.valves || []).find(v => v.id === w.valveId);
      const tgtSurf = (vl && vl.turned) ? (w.raisedSurfaceY !== undefined ? w.raisedSurfaceY : w.baseSurfaceY + 84) : w.baseSurfaceY;
      const tgtLeth = (vl && vl.turned) ? (tgtSurf - 16) : w.baseLethalY;
      w.surfaceY += (tgtSurf - w.surfaceY) * Math.min(1, dt * 2.2);
      w.lethalY += (tgtLeth - w.lethalY) * Math.min(1, dt * 2.2);
      if (Math.abs(tgtSurf - w.surfaceY) > 2 && Math.random() < 0.25) spawnRipple(w.x + 14 + Math.random() * (w.w - 28), w.surfaceY);
    });

    // Companion Chispa AI (Prominent golden spirit guiding Noctis forward, darting to Seals/Valves/Spiders/Vines/Wisps!)
    const echoUnlocked = hasEcho();
    syncAbilityPads();
    if (echoUnlocked) {
      chispa.wingPh += dt * 16;
      if (chispa.cd > 0) chispa.cd = Math.max(0, chispa.cd - dt);
      if (chispa.pulseT > 0) chispa.pulseT = Math.max(0, chispa.pulseT - dt);
      const availTarget = findChispaTarget();
      chispa.hasTarget = !!availTarget;
      chispa.hintTarget = availTarget;
      if (echoPad) echoPad.classList.toggle('pulse', chispa.hasTarget && chispa.cd <= 0);

      if (chispa.mode === 'dart' && chispa.target) {
        const tx = chispa.target.x, ty = chispa.target.y;
        const dx = tx - chispa.x, dy = ty - chispa.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 18) {
          const tgt = chispa.target;
          if (tgt.kind === 'seal') activateSeal(tgt.ref);
          else if (tgt.kind === 'valve') turnValve(tgt.ref);
          else if (tgt.kind === 'spider') {
            tgt.ref.stunTimer = 2.6; Audio.chime();
            spawnShockwave(tx, ty, 58, 0.88);
            spawnParticles(tx, ty, 16, 'rgba(255,245,190,0.95)', 140, 0.45);
            showWhisper('✦ Chispa cegó a la araña');
          } else if (tgt.kind === 'vine') {
            tgt.ref.stunTimer = 2.8; Audio.chime();
            spawnShockwave(tx, ty, 54, 0.86);
            spawnParticles(tx, ty, 16, 'rgba(255,244,185,0.95)', 135, 0.45);
            showWhisper('✦ Chispa calmó la raíz sombría');
          } else if (tgt.kind === 'wisp') {
            tgt.ref.stunTimer = 2.6; Audio.chime();
            spawnShockwave(tx, ty, 48, 0.85);
            spawnParticles(tx, ty, 14, 'rgba(255,245,190,0.95)', 115, 0.40);
          }
          chispa.mode = 'follow'; chispa.target = null;
        } else {
          const spd = 560;
          chispa.x += (dx / dist) * spd * dt;
          chispa.y += (dy / dist) * spd * dt;
        }
      } else {
        if (cat.grounded && Math.abs(cat.vx) < 10) chispa.idleTime += dt;
        else chispa.idleTime = 0;
        const perching = chispa.idleTime > 3.2;
        chispa.mode = perching ? 'perch' : 'follow';
        const tx = perching
          ? (cat.x + cat.w * 0.5 + cat.facing * 14)
          : (cat.x + cat.w * 0.5 + cat.facing * 34 + Math.sin(state.time * 2.1) * 7);
        const ty = perching
          ? (cat.yBottom + cat.h + 18 + Math.sin(state.time * 2.6) * 2.5)
          : (cat.yBottom + 56 + Math.cos(state.time * 3.3) * 7);
        chispa.x += (tx - chispa.x) * Math.min(1, dt * 5.6);
        chispa.y += (ty - chispa.y) * Math.min(1, dt * 5.6);
      }
      if (Math.random() < (chispa.mode === 'dart' ? 0.92 : 0.42)) {
        if (chispa.trail.length > 18) chispa.trail.shift();
        chispa.trail.push({ x: chispa.x, y: chispa.y, life: 0.44, maxLife: 0.44 });
      }
      for (let i = chispa.trail.length - 1; i >= 0; i--) {
        chispa.trail[i].life -= dt;
        if (chispa.trail[i].life <= 0) chispa.trail.splice(i, 1);
      }
    }

    for (const w of cur.waters) {
      if ((cat.x + cat.w * 0.5) > w.x + 6 && (cat.x + cat.w * 0.5) < w.x + w.w - 6 && cat.yBottom < w.lethalY) {
        killCat(true); return;
      }
    }
    if (cat.yBottom < -150) { killCat(false); return; }

    // 16. MULTI-CHECKPOINT LANTERNS (4 per level!)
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

    // 17. Level Exit Lantern + Chapter Medals Award!
    if (cur.def.exit) {
      const ex = cur.def.exit;
      if (Math.abs((cat.x + cat.w/2) - ex.x) < 38 && Math.abs(cat.yBottom - ex.y) < 56) {
        save.completed[state.chIdx] = true;
        awardChapterMedals(state.chIdx);
        persistSave();
        Audio.chime();
        state.transitioning = true; state.transTimer = 0.55;
        return;
      }
    }

    // 18. Footsteps (Surface-Specific Particles!), Expressive Feline Look-At, Tail Spring, Trail & Cinematic Camera
    cat.squashX += (1 - cat.squashX) * Math.min(1, dt * 14);
    cat.squashY += (1 - cat.squashY) * Math.min(1, dt * 14);
    const tailTarget = (-cat.vx * 0.0022) + (cat.grounded ? 0 : Math.max(-0.55, Math.min(0.55, -cat.vy * 0.0012 * cat.gravDir)));
    cat.tailVel += (tailTarget - cat.tailAng) * 42 * dt;
    cat.tailVel *= Math.pow(0.08, dt);
    cat.tailAng = Math.max(-0.85, Math.min(0.85, cat.tailAng + cat.tailVel * dt));

    // Expressive ear pin-back when sprinting/dashing + gaze tracking toward closest threat or Alba!
    const earTarget = cat.dashTimer > 0 ? 1.0 : (Math.abs(cat.vx) > 135 ? 0.65 : (cat.crouching ? 0.85 : 0));
    cat.earBack += (earTarget - cat.earBack) * Math.min(1, dt * 10);
    let lookTarget = 0, bestDist = 250;
    const catCxL = cat.x + cat.w * 0.5, catCyL = cat.yBottom + cat.h * 0.6;
    const checkLook = (tx, ty) => {
      const dx = (tx - catCxL) * cat.facing, dy = ty - catCyL;
      const d = Math.hypot(dx, dy);
      if (d < bestDist && dx > -40) { bestDist = d; lookTarget = Math.max(-0.55, Math.min(0.55, Math.atan2(-dy, Math.max(24, dx)))); }
    };
    if (cur.albaSighting && !cur.albaSighting.fled) checkLook(cur.albaSighting.x, cur.albaSighting.y + 18);
    if (cur.cage && Math.abs(cur.cage.x - catCxL) < 280) checkLook(cur.cage.x, cur.cage.y + 16);
    cur.spiders.forEach(sp => checkLook(sp.x, sp.tipY));
    cur.saws.forEach(s => { const p = getSawPos(s); checkLook(p.x, p.y); });
    cur.boulders.forEach(b => { if (b.state !== 'hanging') checkLook(b.x, b.y); });
    cur.electrics.forEach(el => { if (el.on || el.warning) checkLook(el.x + el.w * 0.5, el.y + 12); });
    cat.lookAng += (lookTarget - cat.lookAng) * Math.min(1, dt * 8);

    if ((Math.abs(cat.vx) > 90 || Math.abs(cat.vy) > 140 || cat.dashTimer > 0) && Math.random() < (cat.dashTimer > 0 ? 0.92 : 0.36)) {
      if (state.catTrail.length > 16) state.catTrail.shift();
      state.catTrail.push({
        wx: cat.x + cat.w * 0.5 - cat.facing * 8 + (Math.random() - 0.5) * 6,
        y: cat.yBottom + 10 + (Math.random() - 0.5) * 6,
        r: (cat.dashTimer > 0 ? 6.5 : 3.5) + Math.random() * 3.5,
        life: cat.dashTimer > 0 ? 0.34 : 0.28, maxLife: cat.dashTimer > 0 ? 0.34 : 0.28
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
        cat.stepTimer = cat.pushing ? 0.34 : (cat.crouching ? 0.32 : 0.23);
      }
    }

    // Cinematic Look-Ahead + Camera Pan to Remote Unlocks + Dynamic Context Zoom!
    const look = cat.facing * 28 + Math.max(-24, Math.min(24, cat.vx * 0.12));
    let targetCamX = Math.max(0, Math.min(cur.def.worldW - VW, cat.x + cat.w * 0.5 + look - VW * 0.48));
    let targetCamY = Math.max(0, cat.yBottom - 45) * 0.68;
    let camLerp = 6.5;
    if (state.camPan) {
      state.camPan.timer -= dt;
      if (state.camPan.timer <= 0) state.camPan = null;
      else { targetCamX = state.camPan.tx; targetCamY = state.camPan.ty; camLerp = 4.2; }
    }
    state.camX += (targetCamX - state.camX) * Math.min(1, dt * camLerp);
    state.camY += (targetCamY - state.camY) * Math.min(1, dt * 5.2);

    let tZoom = 1.0;
    if ((cur.spiderChase && cur.spiderChase.active) || (cur.risingWater && cur.risingWater.active)) tZoom = 0.91;
    else if (cur.albaSighting && !cur.albaSighting.fled && Math.abs(cat.x - cur.albaSighting.x) < 230) tZoom = 1.06;
    else if (cur.cage && Math.abs(cat.x - cur.cage.x) < 240) tZoom = 1.05;
    state.targetZoom = tZoom;
    state.camZoom += (state.targetZoom - state.camZoom) * Math.min(1, dt * 2.6);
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
      ctx.fillStyle = 'rgba(4,5,9,0.56)';
      ctx.strokeStyle = 'rgba(248,238,210,0.13)'; ctx.lineWidth = 1.3;
      for (let i = 0; i < fgTrees.length; i++) {
        const t = fgTrees[i], sx = t.x - state.camX * px;
        if (sx < -120 || sx > VW + 120) continue;
        const pw = Math.max(18, t.w * 0.34);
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
    // Far misty ridge layer (0.06x)
    ctx.fillStyle = 'rgba(34,36,42,0.36)';
    ctx.beginPath(); ctx.moveTo(-20, VH);
    for (let i = 0; i < farHills.length; i++) {
      const h = farHills[i], sx = h.x * 1.15 - state.camX * 0.06, py = GROUND_Y - h.h * 1.24 - 18;
      if (i === 0) ctx.lineTo(sx, py);
      else ctx.quadraticCurveTo(sx - 80, py - 18, sx, py + (i % 2 === 0 ? 18 : -10));
    }
    ctx.lineTo(VW + 40, VH); ctx.closePath(); ctx.fill();
    // Nearer hill silhouette (0.11x)
    ctx.fillStyle = 'rgba(20,22,26,0.58)';
    ctx.beginPath(); ctx.moveTo(-20, VH);
    for (let i = 0; i < farHills.length; i++) {
      const h = farHills[i], sx = h.x - state.camX * 0.11, py = GROUND_Y - h.h * 0.92;
      if (i === 0) ctx.lineTo(sx, py);
      else ctx.quadraticCurveTo(sx - 65, py - 12, sx, py + (i % 2 === 0 ? 16 : -6));
    }
    ctx.lineTo(VW + 40, VH); ctx.closePath(); ctx.fill();
    if (state.lightning > 0.08) {
      ctx.strokeStyle = `rgba(220,236,255,${Math.min(0.65, state.lightning * 0.72)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < farHills.length; i++) {
        const h = farHills[i], sx = h.x - state.camX * 0.11, py = GROUND_Y - h.h * 0.92;
        if (i === 0) ctx.moveTo(sx, py);
        else ctx.quadraticCurveTo(sx - 65, py - 12, sx, py + (i % 2 === 0 ? 16 : -6));
      }
      ctx.stroke();
    }
  }

  function drawSnowPeaks() {
    for (let i = 0; i < snowPeaks.length; i++) {
      const pk = snowPeaks[i], sx = pk.x - state.camX * 0.14;
      if (sx + pk.w < -50 || sx - pk.w > VW + 50) continue;
      const topY = GROUND_Y - pk.h;
      const midX = sx - pk.w * 0.08, midY = topY + pk.h * 0.42;
      // Jagged dark alpine face
      ctx.fillStyle = 'rgba(18,22,30,0.78)';
      ctx.beginPath();
      ctx.moveTo(sx - pk.w * 0.58, VH);
      ctx.lineTo(sx - pk.w * 0.28, topY + pk.h * 0.44);
      ctx.lineTo(sx - pk.w * 0.16, topY + pk.h * 0.34);
      ctx.lineTo(sx, topY);
      ctx.lineTo(sx + pk.w * 0.22, topY + pk.h * 0.38);
      ctx.lineTo(sx + pk.w * 0.56, VH);
      ctx.closePath(); ctx.fill();
      // Moonlit eastern snow slope (3D facet shading!)
      ctx.fillStyle = 'rgba(222,238,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx + pk.w * 0.22, topY + pk.h * 0.38);
      ctx.lineTo(sx + pk.w * 0.36, GROUND_Y + 20);
      ctx.lineTo(midX, GROUND_Y + 20);
      ctx.lineTo(midX + 6, midY);
      ctx.closePath(); ctx.fill();
      // Crisp upper snow crest
      ctx.fillStyle = 'rgba(245,250,255,0.52)';
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx + pk.w * 0.17, topY + pk.h * 0.28);
      ctx.lineTo(sx + pk.w * 0.05, topY + pk.h * 0.21);
      ctx.lineTo(sx - pk.w * 0.09, topY + pk.h * 0.26);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawCaveBackdrop() {
    // Sculpted jagged natural stone cavern columns (not plain rectangles!)
    for (let i = 0; i < cavePillars.length; i++) {
      const pl = cavePillars[i], sx = pl.x - state.camX * 0.28;
      if (sx < -75 || sx > VW + 75) continue;
      const hw = pl.w * 0.52;
      ctx.fillStyle = 'rgba(10,14,18,0.84)';
      ctx.beginPath();
      ctx.moveTo(sx - hw * 1.35, 0);
      ctx.lineTo(sx - hw * 0.85, VH * 0.26);
      ctx.lineTo(sx - hw * 1.05, VH * 0.54);
      ctx.lineTo(sx - hw * 1.45, VH);
      ctx.lineTo(sx + hw * 1.4, VH);
      ctx.lineTo(sx + hw * 0.9, VH * 0.58);
      ctx.lineTo(sx + hw * 1.1, VH * 0.28);
      ctx.lineTo(sx + hw * 1.3, 0);
      ctx.closePath(); ctx.fill();
      // Subtle cyan rim-light on one rock face
      ctx.strokeStyle = 'rgba(128,220,248,0.14)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx - hw * 1.35, 0); ctx.lineTo(sx - hw * 0.85, VH * 0.26);
      ctx.lineTo(sx - hw * 1.05, VH * 0.54); ctx.lineTo(sx - hw * 1.45, VH);
      ctx.stroke();
    }
    // Layered organic cavern roof with jagged stalactite clusters
    ctx.fillStyle = '#040608';
    ctx.beginPath();
    ctx.moveTo(-20, 48);
    for (let i = 0; i < caveStals.length; i++) {
      const st = caveStals[i], sx = st.x - state.camX * 0.52;
      if (sx < -90 || sx > VW + 90) continue;
      ctx.lineTo(sx - st.w * 0.6, 44);
      ctx.lineTo(sx - st.w * 0.22, 44 + st.h * 0.55);
      ctx.lineTo(sx, 44 + st.h);
      ctx.lineTo(sx + st.w * 0.24, 44 + st.h * 0.48);
      ctx.lineTo(sx + st.w * 0.58, 44);
    }
    ctx.lineTo(VW + 40, 48); ctx.lineTo(VW + 40, 0); ctx.lineTo(-20, 0); ctx.closePath(); ctx.fill();
  }

  function drawToothedGear(r, teeth, fillCol, rimCol) {
    // True industrial cogwheel silhouette with beveled trapezoidal teeth & hollow spoke cutouts!
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let k = 0; k < teeth; k++) {
      const a0 = k * step;
      const a1 = a0 + step * 0.20;
      const a2 = a0 + step * 0.34;
      const a3 = a0 + step * 0.66;
      const a4 = a0 + step * 0.80;
      const rIn = r, rOut = r + Math.max(7, r * 0.17);
      if (k === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      else ctx.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
      ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
      ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
      ctx.lineTo(Math.cos(a4) * rIn, Math.sin(a4) * rIn);
    }
    ctx.closePath();
    // Hollow center ring using even-odd fill rule!
    const innerR = r * 0.66;
    ctx.moveTo(innerR, 0);
    ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    if (rimCol) {
      ctx.strokeStyle = rimCol; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.stroke();
    }
    // 5 sturdy tapered industrial spokes + central axle hub
    ctx.strokeStyle = fillCol; ctx.lineWidth = Math.max(4, r * 0.11);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5;
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (innerR + 3), Math.sin(a) * (innerR + 3));
    }
    ctx.stroke();
    ctx.fillStyle = fillCol;
    ctx.beginPath(); ctx.arc(0, 0, Math.max(8, r * 0.22), 0, Math.PI * 2); ctx.fill();
    if (rimCol) {
      ctx.strokeStyle = rimCol; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(4, r * 0.11), 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawFactoryBackdrop() {
    // Massive slowly turning toothed cogwheels
    for (let i = 0; i < bgGears.length; i++) {
      const g = bgGears[i], sx = g.x - state.camX * 0.22;
      if (sx < -140 || sx > VW + 140) continue;
      ctx.save(); ctx.translate(sx, g.y); ctx.rotate(state.time * 0.22 * g.dir);
      drawToothedGear(g.r, Math.max(10, Math.round(g.r * 0.24)), 'rgba(16,13,12,0.72)', 'rgba(248,198,136,0.12)');
      ctx.restore();
    }
    // Overhead riveted steel truss girder (not a plain bar!)
    ctx.fillStyle = 'rgba(10,9,9,0.92)';
    ctx.fillRect(0, 0, VW, 8);
    ctx.fillRect(0, 24, VW, 7);
    ctx.strokeStyle = 'rgba(14,12,11,0.92)'; ctx.lineWidth = 3.2;
    ctx.beginPath();
    const tOff = -((state.camX * 0.55) % 44);
    for (let x = tOff - 44; x < VW + 44; x += 44) {
      ctx.moveTo(x, 7); ctx.lineTo(x + 22, 25); ctx.lineTo(x + 44, 7);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(248,198,136,0.16)';
    ctx.fillRect(0, 30, VW, 1.5);
    // Swaying linked iron chains (ovals, not rigid sticks!)
    ctx.strokeStyle = 'rgba(18,15,14,0.78)'; ctx.lineWidth = 2.0;
    for (let i = 0; i < 12; i++) {
      const cx = ((i * 155) - state.camX * 0.55) % (VW + 180);
      const dx = cx < -40 ? cx + VW + 180 : cx;
      const chainLen = 96 + (i % 3) * 44;
      const sway = Math.sin(state.time * 1.1 + i) * 5;
      for (let y = 32; y < 32 + chainLen; y += 11) {
        const t = (y - 32) / chainLen;
        ctx.beginPath();
        ctx.ellipse(dx + sway * t * t, y, 2.5, 5.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawSpiderWebs() {
    ctx.strokeStyle = 'rgba(235,235,245,0.14)'; ctx.lineWidth = 1;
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
      if (sx < -160 || sx > VW + 160) continue;
      const knot = Math.sin(t.x * 0.03) * 7;
      // Organic curved trunk with flared roots!
      ctx.beginPath();
      ctx.moveTo(sx - t.w * 0.72, VH + 40);
      ctx.quadraticCurveTo(sx - t.w * 0.34, GROUND_Y + 8, sx - t.w * 0.23 + t.lean * 0.4 + knot, GROUND_Y * 0.52);
      ctx.quadraticCurveTo(sx - t.w * 0.16 + t.lean * 0.8, GROUND_Y * 0.20, sx - t.w * 0.12 + t.lean, -40);
      ctx.lineTo(sx + t.w * 0.12 + t.lean, -40);
      ctx.quadraticCurveTo(sx + t.w * 0.17 + t.lean * 0.8, GROUND_Y * 0.22, sx + t.w * 0.23 + t.lean * 0.4 + knot, GROUND_Y * 0.52);
      ctx.quadraticCurveTo(sx + t.w * 0.34, GROUND_Y + 8, sx + t.w * 0.72, VH + 40);
      ctx.closePath(); ctx.fill();
      if (detailed) {
        ctx.strokeStyle = color; ctx.lineCap = 'round';
        for (let b = 0; b < t.br; b++) {
          const by = 78 + b * 108 + (t.w % 24);
          const dir = ((Math.floor(t.x) + b) % 2 === 0) ? 1 : -1, reach = 70 + b * 20;
          const bx0 = sx + t.lean * 0.48 + knot * 0.5;
          const tipX = sx + dir * reach, tipY = by - 32;
          ctx.lineWidth = Math.max(2.6, 6.2 - b * 1.4);
          ctx.beginPath();
          ctx.moveTo(bx0, by);
          ctx.quadraticCurveTo(bx0 + dir * reach * 0.45, by + 4, tipX, tipY);
          ctx.stroke();
          // Forked secondary twig + dark leafy canopy cluster!
          ctx.lineWidth = Math.max(1.5, 3.0 - b * 0.6);
          ctx.beginPath();
          ctx.moveTo(bx0 + dir * reach * 0.52, by - 5);
          ctx.quadraticCurveTo(bx0 + dir * reach * 0.72, by - 28, bx0 + dir * reach * 0.85, by - 46);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(tipX, tipY - 4, 24 + b * 4, 11 + b * 2, dir * -0.22, 0, Math.PI * 2);
          ctx.ellipse(tipX - dir * 16, tipY - 12, 18, 9, dir * 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawProps() {
    for (let i = 0; i < cur.props.length; i++) {
      const pr = cur.props[i], sx = wxToSx(pr.x), sy = wyToSy(pr.y);
      if (sx < -140 || sx > VW + 140) continue;
      if (pr.type === 'ruin') {
        // Weathered fluted stone column with stepped plinth & jagged break
        ctx.fillStyle = 'rgba(11,12,15,0.90)';
        ctx.beginPath();
        ctx.moveTo(sx - 22, sy); ctx.lineTo(sx - 18, sy - 8); ctx.lineTo(sx - 14, sy - 8);
        ctx.lineTo(sx - 13, sy - pr.h); ctx.lineTo(sx - 5, sy - pr.h - 15);
        ctx.lineTo(sx + 4, sy - pr.h - 6); ctx.lineTo(sx + 13, sy - pr.h - 12);
        ctx.lineTo(sx + 14, sy - 8); ctx.lineTo(sx + 18, sy - 8); ctx.lineTo(sx + 22, sy);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(sx - 13, sy - 8); ctx.lineTo(sx - 13, sy - pr.h); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx - 4, sy - 10); ctx.lineTo(sx - 4, sy - pr.h + 4); ctx.moveTo(sx + 4, sy - 10); ctx.lineTo(sx + 4, sy - pr.h + 2); ctx.stroke();
      } else if (pr.type === 'arch') {
        // Carved Gothic pointed stone arch with plinths & keystone
        const topY = sy - pr.h;
        ctx.strokeStyle = 'rgba(10,11,14,0.92)'; ctx.lineWidth = 11; ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(sx - 36, sy); ctx.lineTo(sx - 36, topY + 38);
        ctx.quadraticCurveTo(sx - 32, topY + 6, sx, topY);
        ctx.quadraticCurveTo(sx + 32, topY + 6, sx + 36, topY + 38);
        ctx.lineTo(sx + 36, sy); ctx.stroke();
        ctx.fillStyle = 'rgba(10,11,14,0.94)';
        ctx.fillRect(sx - 44, sy - 8, 18, 8); ctx.fillRect(sx + 26, sy - 8, 18, 8);
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(sx - 39, topY + 36); ctx.quadraticCurveTo(sx - 34, topY + 2, sx, topY - 4); ctx.quadraticCurveTo(sx + 34, topY + 2, sx + 39, topY + 36); ctx.stroke();
      } else if (pr.type === 'fence') {
        ctx.strokeStyle = 'rgba(9,10,12,0.92)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const px = sx + k * (pr.w / 4);
          const lean = ((k * 7) % 5) - 2;
          ctx.moveTo(px, sy); ctx.lineTo(px + lean, sy - 27 + (k % 2) * 3);
        }
        ctx.moveTo(sx - 5, sy - 19); ctx.quadraticCurveTo(sx + pr.w * 0.5, sy - 16, sx + pr.w + 5, sy - 18);
        ctx.moveTo(sx - 4, sy - 9); ctx.quadraticCurveTo(sx + pr.w * 0.5, sy - 11, sx + pr.w + 4, sy - 10);
        ctx.stroke();
      } else if (pr.type === 'gear') {
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(state.time * 0.45);
        drawToothedGear(pr.r, Math.max(10, Math.round(pr.r * 0.25)), 'rgba(20,17,15,0.82)', 'rgba(248,198,136,0.20)');
        ctx.restore();
      } else if (pr.type === 'banner') {
        const sw = Math.sin(state.time * 2.4 + pr.x * 0.03) * 6;
        const bh = pr.h || 78;
        ctx.fillStyle = 'rgba(10,10,14,0.92)'; ctx.fillRect(sx - 2, sy - bh, 4, bh);
        ctx.fillRect(sx - 6, sy - bh, 14, 3);
        ctx.beginPath();
        ctx.moveTo(sx + 1, sy - bh + 4);
        ctx.quadraticCurveTo(sx + 18, sy - bh + 11 + sw * 0.4, sx + 28 + sw, sy - bh + 27);
        ctx.lineTo(sx + 20 + sw * 0.7, sy - bh + 34);
        ctx.lineTo(sx + 24 + sw * 0.9, sy - bh + 45);
        ctx.lineTo(sx + 10 + sw * 0.4, sy - bh + 39);
        ctx.lineTo(sx + 1, sy - bh + 46);
        ctx.closePath(); ctx.fill();
      } else if (pr.type === 'sign') {
        ctx.strokeStyle = 'rgba(10,10,12,0.94)'; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 2, sy - 40); ctx.stroke();
        ctx.fillStyle = 'rgba(12,12,15,0.94)';
        ctx.beginPath(); ctx.moveTo(sx - 12, sy - 35); ctx.lineTo(sx + 19, sy - 31); ctx.lineTo(sx + 26, sy - 25); ctx.lineTo(sx + 18, sy - 19); ctx.lineTo(sx - 11, sy - 22); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1; ctx.stroke();
      } else if (pr.type === 'mural') {
        // Carved Eclipse Stone Stele depicting the darkened moon & Alba
        const mw = 46, mh = 76;
        ctx.fillStyle = 'rgba(11,13,18,0.88)';
        ctx.beginPath();
        ctx.moveTo(sx - mw * 0.5, sy); ctx.lineTo(sx - mw * 0.44, sy - mh + 12);
        ctx.quadraticCurveTo(sx, sy - mh - 8, sx + mw * 0.44, sy - mh + 12);
        ctx.lineTo(sx + mw * 0.5, sy); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(220,234,252,0.26)'; ctx.lineWidth = 1.2; ctx.stroke();
        // Etched eclipse & silhouette runes
        ctx.strokeStyle = 'rgba(255,244,205,0.34)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(sx, sy - mh + 28, 10, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,244,205,0.30)';
        ctx.beginPath(); ctx.arc(sx + 4, sy - mh + 28, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx - 12, sy - 22); ctx.lineTo(sx + 12, sy - 22); ctx.moveTo(sx - 8, sy - 14); ctx.lineTo(sx + 8, sy - 14); ctx.stroke();
      } else if (pr.type === 'cagedShadow') {
        // Background hanging iron cage with tiny shadow spirit whose eyes track Noctis!
        const sw = Math.sin(state.time * 1.4 + pr.x * 0.02) * 4;
        const cy = sy - (pr.h || 115);
        ctx.strokeStyle = 'rgba(10,11,15,0.86)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, cy - 85); ctx.lineTo(sx + sw, cy - 20); ctx.stroke();
        ctx.fillStyle = 'rgba(8,9,13,0.90)';
        ctx.fillRect(sx + sw - 14, cy - 20, 28, 3);
        ctx.fillRect(sx + sw - 14, cy + 12, 28, 4);
        for (let b = -12; b <= 12; b += 6) {
          ctx.fillRect(sx + sw + b - 1, cy - 18, 2, 30);
        }
        // Tiny captive shadow cat silhouette inside + blinking eyes following Noctis
        ctx.fillStyle = '#040406';
        ctx.beginPath(); ctx.arc(sx + sw, cy + 4, 6.5, 0, Math.PI * 2); ctx.fill();
        if (Math.sin(state.time * 0.9 + pr.x) > -0.92) {
          const lookDx = Math.max(-2, Math.min(2, (cat.x - pr.x) * 0.015));
          ctx.fillStyle = 'rgba(248,250,255,0.82)';
          ctx.beginPath();
          ctx.arc(sx + sw - 2 + lookDx, cy + 3, 1.3, 0, Math.PI * 2);
          ctx.arc(sx + sw + 2.2 + lookDx, cy + 3, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawStageGates() {
    // Ornate carved Gothic Stone Archways at Stage 2 & Stage 3 entrances!
    (cur.def.stages || []).forEach((st, i) => {
      if (i === 0) return;
      const gx = st.startX, gy = st.gateY || 0;
      const sx = wxToSx(gx), sy = wyToSy(gy);
      if (sx < -110 || sx > VW + 110) return;
      const passed = state.stageIdx >= i;
      const th = st.theme || state.activeTheme;
      const tint = th === 'cave' ? 'cyan' : (th === 'snow' ? 'ice' : 'amber');
      const sw = Math.sin(state.time * 2.2 + i) * 2.5;
      // Stepped stone bases + tapered twin pillars
      ctx.fillStyle = '#070709';
      ctx.beginPath();
      ctx.moveTo(sx - 44, sy); ctx.lineTo(sx - 38, sy - 10); ctx.lineTo(sx - 34, sy - 10);
      ctx.lineTo(sx - 32, sy - 108); ctx.lineTo(sx - 40, sy - 114); ctx.lineTo(sx - 40, sy - 120);
      ctx.quadraticCurveTo(sx - 24, sy - 144, sx, sy - 150);
      ctx.quadraticCurveTo(sx + 24, sy - 144, sx + 40, sy - 120);
      ctx.lineTo(sx + 40, sy - 114); ctx.lineTo(sx + 32, sy - 108);
      ctx.lineTo(sx + 34, sy - 10); ctx.lineTo(sx + 38, sy - 10); ctx.lineTo(sx + 44, sy);
      ctx.lineTo(sx + 18, sy); ctx.lineTo(sx + 22, sy - 10); ctx.lineTo(sx + 22, sy - 104);
      ctx.quadraticCurveTo(sx + 16, sy - 128, sx, sy - 134);
      ctx.quadraticCurveTo(sx - 16, sy - 128, sx - 22, sy - 104);
      ctx.lineTo(sx - 22, sy - 10); ctx.lineTo(sx - 18, sy);
      ctx.closePath(); ctx.fill();
      // Carved moonlit arch rim & keystone
      ctx.strokeStyle = passed ? 'rgba(255,244,214,0.72)' : 'rgba(220,228,240,0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - 40, sy - 118); ctx.quadraticCurveTo(sx - 24, sy - 144, sx, sy - 150);
      ctx.quadraticCurveTo(sx + 24, sy - 144, sx + 40, sy - 118);
      ctx.stroke();
      // Keystone diamond glyph at apex
      ctx.fillStyle = passed ? '#fff6dc' : 'rgba(220,225,235,0.42)';
      ctx.beginPath(); ctx.moveTo(sx, sy - 145); ctx.lineTo(sx + 4, sy - 140); ctx.lineTo(sx, sy - 135); ctx.lineTo(sx - 4, sy - 140); ctx.closePath(); ctx.fill();
      // Hanging wrought-iron lantern cage in arch center
      const lx = sx + sw, ly = sy - 100;
      stampGlow(lx, ly, passed ? 62 : 36, passed ? 0.88 : 0.48, tint, true);
      ctx.strokeStyle = '#070709'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy - 133); ctx.lineTo(lx, ly - 8); ctx.stroke();
      // Lantern hood + cage bars
      ctx.fillStyle = '#070709';
      ctx.beginPath(); ctx.moveTo(lx - 8, ly - 5); ctx.lineTo(lx, ly - 12); ctx.lineTo(lx + 8, ly - 5); ctx.closePath(); ctx.fill();
      ctx.fillRect(lx - 6, ly + 5, 12, 3);
      ctx.fillStyle = passed ? '#fffcf0' : 'rgba(230,235,245,0.75)';
      ctx.beginPath(); ctx.ellipse(lx, ly, 4.2, 5.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#070709'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(lx - 5, ly - 5); ctx.lineTo(lx - 4, ly + 5); ctx.moveTo(lx + 5, ly - 5); ctx.lineTo(lx + 4, ly + 5); ctx.stroke();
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
    const feetY = isReflection ? reflectY : (cat.gravDir === -1 ? wyToSy(cat.yBottom + cat.h) : wyToSy(cat.yBottom));
    const moving = cat.grounded && Math.abs(cat.vx) > 15;
    const stride = moving ? Math.sin(cat.runPhase) * (cat.crouching ? 5.2 : 7.8) : (!cat.grounded ? 5.5 : 0);
    const bob = moving ? Math.abs(Math.sin(cat.runPhase)) * (cat.crouching ? 1.1 : 2.2) : Math.sin(state.time * 2.2) * 0.8;

    if (!isReflection && (countTotalShards() >= 15 || cat.dashTimer > 0)) {
      stampGlow(cx, feetY - 14 * cat.gravDir, cat.dashTimer > 0 ? 48 : 34, cat.dashTimer > 0 ? 0.52 : 0.24, cat.dashTimer > 0 ? 'cyan' : 'white', cat.dashTimer > 0);
    }

    ctx.save(); ctx.translate(cx, feetY);
    if (cat.reformTimer > 0 && !isReflection) {
      const rf = 1 - cat.reformTimer / 0.28;
      ctx.globalAlpha = 0.25 + rf * 0.75;
    }
    if (cat.dashTimer > 0 && !isReflection) {
      ctx.globalAlpha = 0.62;
    }
    if (isReflection) { ctx.scale(cat.facing * cat.squashX, -cat.squashY * 0.72); ctx.globalAlpha = 0.28; }
    else {
      const cSx = cat.crouching ? 1.14 : (cat.dashTimer > 0 ? 1.28 : 1);
      const cSy = cat.crouching ? 0.68 : (cat.dashTimer > 0 ? 0.78 : 1);
      ctx.scale(cat.facing * cat.squashX * cSx, cat.squashY * cSy * cat.gravDir);
      const airTilt = cat.grounded ? (Math.max(-0.14, Math.min(0.14, cat.vx * 0.00055 * cat.facing)))
        : (cat.onRope ? cat.ropeAngle * cat.facing : Math.max(-0.24, Math.min(0.24, -cat.vy * 0.00038 * cat.gravDir)));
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

    // Distinct Limbo poses: rope, wall-slide, rising, apex, falling, pushing, crouch/run
    ctx.beginPath();
    if (cat.onRope || cat.wallSlide !== 0) {
      ctx.moveTo(-8, -9 - bob); ctx.lineTo(-10, -2); ctx.moveTo(-4, -9 - bob); ctx.lineTo(-2, -1);
      ctx.moveTo(6, -12 - bob); ctx.lineTo(12, -24 - bob); ctx.moveTo(8, -11 - bob); ctx.lineTo(10, -22 - bob);
    } else if (!cat.grounded) {
      const upVel = cat.vy * cat.gravDir;
      if (upVel > 140) {
        ctx.moveTo(-8, -9 - bob); ctx.lineTo(-14, 1); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-9, 2);
        ctx.moveTo(6, -9 - bob); ctx.lineTo(13, -5); ctx.moveTo(9, -9 - bob); ctx.lineTo(15, -3);
      } else if (upVel < -140) {
        ctx.moveTo(-8, -9 - bob); ctx.lineTo(-10, 3); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-6, 4);
        ctx.moveTo(6, -9 - bob); ctx.lineTo(9, 4); ctx.moveTo(9, -9 - bob); ctx.lineTo(12, 3);
      } else {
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

    // Subtle glowing shadow-collar indicator when Shadow Dash is ready!
    if (!isReflection && cat.dashCd <= 0.02) {
      ctx.strokeStyle = cat.gravDir === -1 ? 'rgba(185,220,255,0.62)' : 'rgba(220,238,255,0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(4, -15 - bob); ctx.lineTo(8, -11 - bob); ctx.stroke();
    }

    // Expressive Head: tracks threats / Alba + pins ears back at sprint!
    const hx = 10, hy = -19 - bob;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(cat.lookAng * 0.32);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, 0, 8.4, 7.3, 0, 0, Math.PI * 2); ctx.fill();
    const tw = cat.earTwitch * 2.4 + (moving ? 1.4 : 0) + cat.earBack * 3.6;
    ctx.beginPath();
    ctx.moveTo(-6, -4); ctx.lineTo(-8 - tw, -14.5 + cat.earBack * 3.5); ctx.lineTo(-1, -6);
    ctx.moveTo(0.5, -6); ctx.lineTo(4 - cat.earBack * 4.5 + tw * 0.25, -15 + cat.earBack * 3.5); ctx.lineTo(6.5, -4); ctx.closePath(); ctx.fill();

    if (!isReflection) {
      ctx.strokeStyle = cat.inCover ? 'rgba(140,180,210,0.22)' : 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, 8.4, -Math.PI * 0.72, -Math.PI * 0.08); ctx.stroke();
    }
    if (!cat.blink) {
      const lookY = Math.sin(cat.lookAng) * 1.4;
      if (!isReflection) ctx.drawImage(glowSprite, -7, -11 + lookY, 22, 22);
      ctx.fillStyle = cat.dashTimer > 0 ? '#a8f0ff' : (cat.inLight ? '#fff2b8' : (cat.inCover ? '#b8d8ee' : '#ffffff'));
      ctx.beginPath();
      ctx.ellipse(1.8, -0.8 + lookY, 1.8, cat.crouching ? 1.7 : 2.35, -0.1, 0, Math.PI * 2);
      ctx.ellipse(5.7, -0.8 + lookY, 1.6, cat.crouching ? 1.6 : 2.25, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    // Limbo Searchlight Exposure Ring (diegetic stealth meter around Noctis!)
    if (!isReflection && cat.lightExposure > 0.02) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,246,195,0.28)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx, feetY - 14 * cat.gravDir, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = cat.lightExposure > 0.65 ? '#ffe899' : '#fff8dc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, feetY - 14 * cat.gravDir, 24, -Math.PI * 0.5, -Math.PI * 0.5 + cat.lightExposure * Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  // Real-Time 1/4-Resolution Dynamic Lightmap (60fps, zero per-frame allocations!)
  function renderDynamicLightmap(th) {
    const lw = lightCanvas.width, lh = lightCanvas.height;
    const inv = 1 / LIGHT_DIV;
    let dark = th === 'cave' ? 0.56
      : th === 'spider' ? 0.48
      : th === 'storm' ? Math.max(0.04, 0.40 - state.lightning * 0.40)
      : th === 'factory' ? 0.36
      : th === 'rain' ? 0.30
      : th === 'forest' ? 0.25
      : th === 'sanctuary' ? Math.max(0.04, 0.28 * (1 - state.eclipseClear * 0.85))
      : 0.19; // snow
    if (dark <= 0.03) return;

    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, lw, lh);
    const fillCol = th === 'cave' ? `rgba(2,7,14,${dark})`
      : th === 'factory' ? `rgba(10,6,3,${dark})`
      : th === 'spider' ? `rgba(5,3,10,${dark})`
      : `rgba(3,5,10,${dark})`;
    lightCtx.fillStyle = fillCol;
    lightCtx.fillRect(0, 0, lw, lh);

    lightCtx.globalCompositeOperation = 'destination-out';
    const punch = (sx, sy, rad, a = 1) => {
      if (sx + rad < -20 || sx - rad > VW + 20 || sy + rad < -20 || sy - rad > VH + 20) return;
      const r = rad * inv;
      lightCtx.globalAlpha = a;
      lightCtx.drawImage(glowSprite, sx * inv - r, sy * inv - r, r * 2, r * 2);
    };

    // Moon ambient cut at top sky (non-cave)
    if (th !== 'cave') {
      const moonX = VW * 0.66 - state.camX * 0.022, moonY = GROUND_Y * 0.28;
      punch(moonX, moonY, 210, 0.72);
    }
    // Noctis glowing eyes & aura
    if (!state.dead) {
      const nR = (th === 'cave' || th === 'spider') ? 105 : 82;
      punch(wxToSx(cat.x + cat.w * 0.5 + cat.facing * 8), wyToSy(cat.yBottom + cat.h * 0.65), cat.dashTimer > 0 ? nR * 1.35 : nR, 0.92);
    }
    // Companion Chispa warm golden light cutout (expands hugely during Reveal Pulse!)
    if (hasEcho()) {
      const cRad = chispa.pulseT > 0 ? 225 : 148;
      punch(wxToSx(chispa.x), wyToSy(chispa.y), cRad, 0.98);
    }
    // Ability Altars & Lunar Seals
    (cur.altars || []).forEach(al => punch(wxToSx(al.x), wyToSy(al.y + 38), al.claimed ? 65 : 165, al.claimed ? 0.55 : 0.98));
    (cur.seals || []).forEach(sl => punch(wxToSx(sl.x), wyToSy(sl.y), sl.lit ? 115 : 64, sl.lit ? 0.95 : 0.68));
    // Checkpoints
    cur.checkpoints.forEach(cp => {
      punch(wxToSx(cp.x), wyToSy(cp.y + 42), cp.lit ? 132 : 60, cp.lit ? 0.96 : 0.52);
    });
    // Shards
    cur.shards.forEach(sh => {
      if (!sh.collected) punch(wxToSx(sh.x), wyToSy(sh.y), 68, 0.85);
    });
    // Wisps
    cur.wisps.forEach(w => punch(wxToSx(w.wx), wyToSy(w.wy), 64, 0.82));
    // Exit Shrine / Alba / Finale Cage
    if (cur.def.exit) punch(wxToSx(cur.def.exit.x), wyToSy(cur.def.exit.y + 44), 148, 0.98);
    if (cur.albaSighting && !cur.albaSighting.fled) punch(wxToSx(cur.albaSighting.x), wyToSy(cur.albaSighting.y + 18), 110, 0.9);
    if (cur.cage) punch(wxToSx(cur.cage.albaX), wyToSy(cur.cage.albaY + 22), 155, 0.98);
    // Electric Arcs, Flame Jets & Rail Saws
    cur.electrics.forEach(el => {
      if (!el.disabled && (el.on || el.warning)) punch(wxToSx(el.x + el.w * 0.5), wyToSy(el.y + 12), el.on ? 118 : 66, el.on ? 0.98 : 0.55);
    });
    (cur.flameJets || []).forEach(fj => {
      if (fj.on || fj.warning) {
        const jDir = fj.dir || -1;
        punch(wxToSx(fj.x + jDir * (fj.on ? (fj.len || 110) * 0.45 : 14)), wyToSy(fj.y + 18), fj.on ? 128 : 62, fj.on ? 0.94 : 0.55);
      }
    });
    (cur.railSaws || []).forEach(rs => punch(wxToSx(rs.x), wyToSy(rs.y + 12), 54, 0.52));
    // Lunar Gravity Switches
    cur.gravSwitches.forEach(gs => punch(wxToSx(gs.x), wyToSy(gs.y + 20), 76, 0.85));
    // Sweeping Searchlight Cones punch real shafts through darkness!
    cur.searchlights.forEach(sl => {
      const sx = wxToSx(sl.ax), sy = wyToSy(sl.ay);
      if (sx < -340 || sx > VW + 340) return;
      const x1 = sx + Math.sin(sl.curAng - sl.spread) * sl.len;
      const y1 = sy + Math.cos(sl.curAng - sl.spread) * sl.len;
      const x2 = sx + Math.sin(sl.curAng + sl.spread) * sl.len;
      const y2 = sy + Math.cos(sl.curAng + sl.spread) * sl.len;
      lightCtx.globalAlpha = 0.88;
      lightCtx.fillStyle = '#ffffff';
      lightCtx.beginPath();
      lightCtx.moveTo(sx * inv, sy * inv);
      lightCtx.lineTo(x1 * inv, y1 * inv);
      lightCtx.lineTo(x2 * inv, y2 * inv);
      lightCtx.closePath();
      lightCtx.fill();
    });

    lightCtx.globalAlpha = 1;
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0, VW, VH);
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

    // Cinematic Dynamic Camera Zoom around focal point
    if (Math.abs(state.camZoom - 1) > 0.002) {
      ctx.translate(VW * 0.5, GROUND_Y * 0.72);
      ctx.scale(state.camZoom, state.camZoom);
      ctx.translate(-VW * 0.5, -GROUND_Y * 0.72);
    }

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

    // Memory Stones (carved weathered runic obelisk with stepped base!)
    cur.memories.forEach(m => {
      const sx = wxToSx(m.x), sy = wyToSy(m.y);
      if (sx < -40 || sx > VW + 40) return;
      ctx.fillStyle = '#08090c';
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy); ctx.lineTo(sx - 9, sy - 5); ctx.lineTo(sx - 7, sy - 5);
      ctx.lineTo(sx - 5.5, sy - 27); ctx.lineTo(sx - 1, sy - 35); ctx.lineTo(sx + 5, sy - 28);
      ctx.lineTo(sx + 4, sy - 22); ctx.lineTo(sx + 6.5, sy - 20); ctx.lineTo(sx + 7, sy - 5);
      ctx.lineTo(sx + 9, sy - 5); ctx.lineTo(sx + 12, sy); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();
      stampGlow(sx, sy - 20, m.read ? 16 : 32, m.read ? 0.25 : 0.74, pal.glow, true);
      // Etched glowing rune vertical glyph
      ctx.strokeStyle = m.read ? 'rgba(255,255,255,0.38)' : '#ffffff'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 26); ctx.lineTo(sx, sy - 14);
      ctx.moveTo(sx - 3, sy - 21); ctx.lineTo(sx, sy - 24); ctx.lineTo(sx + 3, sy - 21);
      ctx.stroke();
    });

    // Multi-Checkpoint Lanterns (ornate crooked wrought-iron streetlamp + lantern cage!)
    cur.checkpoints.forEach((cp, i) => {
      if (i === 0) return;
      const sx = wxToSx(cp.x), sy = wyToSy(cp.y);
      if (sx < -95 || sx > VW + 95) return;
      const lanternTint = th === 'cave' ? 'cyan' : (th === 'snow' ? 'ice' : 'amber');
      const sw = Math.sin(state.time * 2.4 + i * 1.7) * 2.2;
      const lx = sx + 12 + sw, ly = sy - 49;
      if (cp.lit) {
        ctx.globalAlpha = 0.34 + Math.sin(state.time * 2.5 + i) * 0.07;
        ctx.drawImage(beamSprite, lx - 30, sy - 240, 60, 240);
        ctx.globalAlpha = 1;
        stampGlow(lx, sy - 2, 58, 0.28, lanternTint, true);
      }
      // Tiered stone plinth + curved iron swan-neck post
      ctx.fillStyle = '#060709';
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy); ctx.lineTo(sx - 6, sy - 6); ctx.lineTo(sx + 6, sy - 6); ctx.lineTo(sx + 9, sy); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#060709'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 5); ctx.lineTo(sx, sy - 56);
      ctx.quadraticCurveTo(sx, sy - 67, sx + 12, sy - 65);
      ctx.quadraticCurveTo(sx + 17, sy - 64, sx + 14, sy - 59);
      ctx.stroke();
      // Decorative scroll bracket
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(sx, sy - 48); ctx.quadraticCurveTo(sx + 7, sy - 54, sx + 9, sy - 62); ctx.stroke();
      // Hanging lantern chain + hexagonal cage + flickering core
      ctx.beginPath(); ctx.moveTo(sx + 12, sy - 62); ctx.lineTo(lx, ly - 7); ctx.stroke();
      stampGlow(lx, ly, cp.lit ? 76 : 26, cp.lit ? 0.90 : 0.40, lanternTint, true);
      ctx.fillStyle = '#060709';
      ctx.beginPath(); ctx.moveTo(lx - 7, ly - 4); ctx.lineTo(lx, ly - 10); ctx.lineTo(lx + 7, ly - 4); ctx.closePath(); ctx.fill();
      ctx.fillRect(lx - 5, ly + 5, 10, 2.5);
      ctx.fillStyle = cp.lit ? '#fffcf2' : 'rgba(215,220,230,0.52)';
      ctx.beginPath(); ctx.ellipse(lx, ly, 3.6, 4.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#060709'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(lx - 4.5, ly - 4); ctx.lineTo(lx - 3.5, ly + 5); ctx.moveTo(lx + 4.5, ly - 4); ctx.lineTo(lx + 3.5, ly + 5); ctx.stroke();
      if (cp.lit) {
        ctx.fillStyle = 'rgba(255,248,225,0.86)';
        for (let m = 0; m < 3; m++) {
          const ang = state.time * (2.6 + m * 0.7) + m * 2.1;
          const mx = lx + Math.cos(ang) * (12 + m * 5);
          const my = ly + Math.sin(ang * 1.4) * (8 + m * 3);
          ctx.fillRect(mx - 1, my - 1, 2, 2);
        }
      }
    });

    // Level Exit Shrine Arch Lantern (curved torii/sanctuary eaves + hanging brazier!)
    if (cur.def.exit) {
      const ex = cur.def.exit, ax = wxToSx(ex.x), ay = wyToSy(ex.y);
      if (ax > -160 && ax < VW + 160) {
        const sw = Math.sin(state.time * 2.1) * 3.5;
        const lx = ax + sw, ly = ay - 52;
        stampGlow(lx, ly, 128, 0.88, th === 'cave' ? 'cyan' : 'gold', true);
        // Twin tapered shrine posts + flared curved roof beam
        ctx.fillStyle = '#060609';
        ctx.beginPath();
        ctx.moveTo(ax - 30, ay); ctx.lineTo(ax - 24, ay - 84); ctx.lineTo(ax - 17, ay - 84); ctx.lineTo(ax - 21, ay); ctx.closePath();
        ctx.moveTo(ax + 30, ay); ctx.lineTo(ax + 24, ay - 84); ctx.lineTo(ax + 17, ay - 84); ctx.lineTo(ax + 21, ay); ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ax - 38, ay - 89); ctx.quadraticCurveTo(ax, ay - 80, ax + 38, ay - 89);
        ctx.lineTo(ax + 34, ay - 78); ctx.quadraticCurveTo(ax, ay - 73, ax - 34, ay - 78); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,244,210,0.45)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(ax - 38, ay - 89); ctx.quadraticCurveTo(ax, ay - 80, ax + 38, ay - 89); ctx.stroke();
        // Hanging iron brazier cage
        ctx.strokeStyle = '#060609'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(ax, ay - 76); ctx.lineTo(lx, ly - 10); ctx.stroke();
        ctx.fillStyle = '#060609';
        ctx.beginPath(); ctx.moveTo(lx - 10, ly - 7); ctx.lineTo(lx, ly - 15); ctx.lineTo(lx + 10, ly - 7); ctx.closePath(); ctx.fill();
        ctx.fillRect(lx - 7, ly + 7, 14, 3);
        ctx.fillStyle = '#fffef2'; ctx.beginPath(); ctx.ellipse(lx, ly, 5.5, 7, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Collectible Light Shards (faceted rotating crystal prism + micro-orbit!)
    cur.shards.forEach(sh => {
      if (sh.collected) return;
      const sx = wxToSx(sh.x), sy = wyToSy(sh.y + Math.sin(state.time * 3.2 + sh.x) * 5);
      if (sx < -40 || sx > VW + 40) return;
      stampGlow(sx, sy, 34, 0.80, pal.glow, true);
      const wScale = 0.55 + 0.45 * Math.abs(Math.cos(state.time * 2.2 + sh.x));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 10); ctx.lineTo(sx + 6.5 * wScale, sy);
      ctx.lineTo(sx, sy + 10); ctx.lineTo(sx - 6.5 * wScale, sy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 10); ctx.lineTo(sx + 6.5 * wScale, sy); ctx.lineTo(sx, sy + 1); ctx.closePath(); ctx.fill();
      const ox = sx + Math.cos(state.time * 4 + sh.x) * 11, oy = sy + Math.sin(state.time * 4 + sh.x) * 5;
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(ox - 1, oy - 1, 2, 2);
    });

    // Steam Updraft Vents (beveled cast-iron louver grate + soft volumetric steam plumes!)
    cur.vents.forEach(v => {
      const sx = wxToSx(v.x), sy = wyToSy(v.y);
      if (sx + v.w < -30 || sx > VW + 30) return;
      if (v.active) {
        // Soft rising volumetric cloud puffs (pre-baked cloudSprite — zero allocations!)
        ctx.save();
        for (let k = 0; k < 6; k++) {
          const prog = ((state.time * 1.15 + k / 6) % 1);
          const py = sy - 8 - prog * v.h;
          const px = sx + v.w * 0.5 + Math.sin(state.time * 3.8 + k * 1.9) * (6 + prog * 10);
          const sz = (v.w * 0.72) + prog * 34;
          ctx.globalAlpha = (1 - prog) * 0.58;
          ctx.drawImage(cloudSprite, px - sz * 0.5, py - sz * 0.5, sz, sz * 0.78);
        }
        ctx.restore();
      }
      // Beveled cast-iron vent nozzle housing with louver ribs
      ctx.fillStyle = '#090a0d';
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy + 2); ctx.lineTo(sx - 2, sy - 8); ctx.lineTo(sx + v.w + 2, sy - 8); ctx.lineTo(sx + v.w + 5, sy + 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let gx = sx + 6; gx < sx + v.w - 4; gx += 7) { ctx.moveTo(gx, sy - 7); ctx.lineTo(gx, sy - 1); }
      ctx.stroke();
    });

    // Deep Lethal Water (biome tint + real-time Moon/Lantern/Noctis reflections + double crest!)
    const moonSx = VW * 0.66 - state.camX * 0.022;
    cur.waters.forEach(w => {
      const wx = wxToSx(w.x), sy = wyToSy(w.surfaceY);
      if (wx + w.w < -20 || wx > VW + 20) return;
      const wh = VH - sy + 40;
      ctx.fillStyle = pal.water; ctx.fillRect(wx, sy, w.w, wh);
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
      ctx.fillStyle = pal.subRim;
      for (let k = 0; k < 5; k++) {
        const cx = wx + ((k * 56 + state.time * 20) % Math.max(24, w.w - 28));
        ctx.fillRect(cx, sy + 10 + (k % 3) * 9, 26, 2);
      }
      ctx.restore();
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

    // Solid Terrain (world-locked biome textures + sculpted cliff shoulders + organic floating undersides!)
    const grassSegs = [];
    const rootSegs = [];
    const detailSegs = [];
    cur.solids.forEach(s => {
      const sx = wxToSx(s.x), syTop = wyToSy(s.yBottom + s.h);
      const isFloating = s.h < 60;
      const drawH = isFloating ? s.h : Math.max(s.h, VH - syTop + 140);
      if (sx + s.w < -30 || sx > VW + 30) return;

      // Sculpted silhouette path (beveled shoulders & jagged floating underside!)
      ctx.save();
      ctx.beginPath();
      const ch = Math.min(7, s.w * 0.12);
      ctx.moveTo(sx + ch, syTop);
      ctx.lineTo(sx + s.w - ch, syTop);
      ctx.lineTo(sx + s.w, syTop + ch);
      if (isFloating) {
        ctx.lineTo(sx + s.w - 3, syTop + s.h);
        // Sculpted rocky / architectural underside instead of a flat box bottom!
        const segs = Math.max(3, Math.min(12, Math.floor(s.w / 32)));
        for (let k = segs - 1; k >= 1; k--) {
          const ux = sx + (k / segs) * s.w;
          const jag = th === 'factory' ? (k % 2 === 0 ? 4 : 0) : (4 + ((Math.floor(s.x) + k * 29) % 10));
          ctx.lineTo(ux, syTop + s.h + jag);
        }
        ctx.lineTo(sx + 3, syTop + s.h);
      } else {
        ctx.lineTo(sx + s.w, syTop + drawH);
        ctx.lineTo(sx, syTop + drawH);
      }
      ctx.lineTo(sx, syTop + ch);
      ctx.closePath();
      ctx.clip();

      // World-locked procedural texture fill (zero swimming!)
      ctx.save();
      ctx.translate(-state.camX, state.camY);
      ctx.fillStyle = tex;
      ctx.fillRect(s.x - 4, GROUND_Y - (s.yBottom + s.h) - 4, s.w + 8, drawH + 22);
      ctx.restore();

      // Side cliff ambient occlusion shading
      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.fillRect(sx, syTop, 4, drawH + 14);
      ctx.fillRect(sx + s.w - 4, syTop, 4, drawH + 14);
      if (isFloating) {
        ctx.fillStyle = 'rgba(0,0,0,0.58)';
        ctx.fillRect(sx, syTop + s.h - 4, s.w, 18);
      }
      ctx.restore();

      // Organic hanging roots / chains / icicles under floating shelves
      if (isFloating && s.w >= 70) {
        for (let rx = s.x + 18; rx < s.x + s.w - 14; rx += 30) {
          const rLen = 12 + ((rx * 17) % 18);
          rootSegs.push(wxToSx(rx), syTop + s.h + 2, rLen, Math.sin(state.time * 1.6 + rx * 0.05) * 2.2);
        }
      }

      if (s.w >= 45 && s.yBottom + s.h >= -10) {
        if (th === 'snow') {
          // Sculpted undulating snowdrift crust + frozen mirror reflection strip
          ctx.fillStyle = 'rgba(242,250,255,0.92)';
          ctx.beginPath();
          ctx.moveTo(sx + ch, syTop);
          ctx.lineTo(sx + s.w - ch, syTop);
          ctx.lineTo(sx + s.w, syTop + 5);
          for (let dx = s.w - 16; dx > 12; dx -= 24) {
            ctx.quadraticCurveTo(sx + dx + 10, syTop + 8 + ((Math.floor(s.x + dx) * 7) % 5), sx + dx, syTop + 5);
          }
          ctx.lineTo(sx, syTop + 5);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = pal.subRim;
          ctx.fillRect(sx + 2, syTop + 5, s.w - 4, 7);
          if (!state.dead && cat.x + cat.w > s.x && cat.x < s.x + s.w && Math.abs(cat.yBottom - (s.yBottom + s.h)) < 44) {
            ctx.save(); ctx.beginPath(); ctx.rect(sx, syTop + 2, s.w, 18); ctx.clip();
            ctx.globalAlpha = 0.22;
            drawShadowCat(true, syTop + 4);
            ctx.globalAlpha = 1;
            ctx.restore();
          }
        } else {
          // Crisp biome-tinted beveled rim-light + subsurface scatter
          ctx.strokeStyle = pal.rim; ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(sx, syTop + ch); ctx.lineTo(sx + ch, syTop + 1);
          ctx.lineTo(sx + s.w - ch, syTop + 1); ctx.lineTo(sx + s.w, syTop + ch);
          ctx.stroke();
          ctx.fillStyle = pal.subRim;
          ctx.fillRect(sx + ch, syTop + 2.5, Math.max(0, s.w - ch * 2), 6);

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
            for (let bx = startBx; bx < endBx; bx += 18) {
              let bend = Math.sin(state.time * 2.2 + bx * 0.06) * 2.6;
              const dist = bx - catCxW;
              if (Math.abs(dist) < 34 && Math.abs(cat.yBottom - (s.yBottom + s.h)) < 26) {
                const push = (1 - Math.abs(dist) / 34) * 11;
                bend += (dist >= 0 ? push : -push);
              }
              grassSegs.push(wxToSx(bx), syTop, 6 + ((bx * 13) % 9), bend);
            }
          }
        }
      }
    });
    if (detailSegs.length) {
      if (th === 'factory') {
        ctx.fillStyle = 'rgba(248,198,136,0.38)';
        for (let i = 0; i < detailSegs.length; i += 3) {
          ctx.beginPath(); ctx.arc(detailSegs[i], detailSegs[i + 1], 1.8, 0, Math.PI * 2); ctx.fill();
        }
      } else if (th === 'cave') {
        ctx.fillStyle = 'rgba(142,226,248,0.46)';
        for (let i = 0; i < detailSegs.length; i += 3) {
          ctx.beginPath(); ctx.moveTo(detailSegs[i] - 3.5, detailSegs[i + 1]); ctx.lineTo(detailSegs[i], detailSegs[i + 1] - 8); ctx.lineTo(detailSegs[i] + 3.5, detailSegs[i + 1]); ctx.closePath(); ctx.fill();
        }
      } else if (th === 'sanctuary') {
        ctx.fillStyle = 'rgba(248,238,210,0.24)';
        for (let i = 0; i < detailSegs.length; i += 3) ctx.fillRect(detailSegs[i] - 4, detailSegs[i + 1], 8, 2);
      }
    }
    if (grassSegs.length) {
      ctx.strokeStyle = '#050606'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < grassSegs.length; i += 4) {
        ctx.moveTo(grassSegs[i], grassSegs[i+1] + 1);
        ctx.quadraticCurveTo(grassSegs[i] + grassSegs[i+3] * 0.4, grassSegs[i+1] - grassSegs[i+2] * 0.55, grassSegs[i] + grassSegs[i+3], grassSegs[i+1] - grassSegs[i+2]);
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

    // Drawbridge Levers (mechanical iron ratchet switchbox!) & Planks Drawbridge
    cur.levers.forEach(lv => {
      const lx = wxToSx(lv.x), ly = wyToSy(lv.yBottom);
      if (lx > -55 && lx < VW + 55) {
        // Semicircular iron ratchet housing + mounting bolts
        ctx.fillStyle = '#07080a';
        ctx.beginPath(); ctx.arc(lx, ly - 3, 12, Math.PI, 0); ctx.lineTo(lx + 14, ly); ctx.lineTo(lx - 14, ly); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.2; ctx.stroke();
        const ang = lv.pulled ? 0.58 : -0.58;
        const hx = lx + Math.sin(ang) * 26, hy = ly - 5 - Math.cos(ang) * 26;
        ctx.strokeStyle = '#d8dce2'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(lx, ly - 5); ctx.lineTo(hx, hy); ctx.stroke();
        stampGlow(hx, hy, lv.pulled ? 24 : 36, lv.pulled ? 0.55 : 0.85, pal.glow, true);
        ctx.fillStyle = '#08080a'; ctx.beginPath(); ctx.arc(hx, hy, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx, hy, 3.2, 0, Math.PI * 2); ctx.fill();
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
          // Iron hinge bracket & plank bolts
          ctx.fillStyle = '#07080a'; ctx.beginPath(); ctx.arc(5, b.h * 0.5, 5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = lv.pulled ? pal.accent : 'rgba(255,255,255,0.34)';
          ctx.lineWidth = 1.6; ctx.strokeRect(1, 1, b.w - 2, b.h - 2);
          ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let px = 24; px < b.w - 12; px += 24) { ctx.moveTo(px, 1); ctx.lineTo(px, b.h - 1); }
          ctx.stroke();
          ctx.restore();
        }
      }
    });

    // Reflective Puddles (tapered organic shoreline — NO grey rectangle!)
    cur.puddles.forEach(pd => {
      const px = wxToSx(pd.x), py = wyToSy(pd.y);
      if (px + pd.w < -20 || px > VW + 20) return;
      const cx = px + pd.w * 0.5;
      // Tapered glossy elliptical water film
      ctx.fillStyle = 'rgba(185,205,225,0.18)';
      ctx.beginPath(); ctx.ellipse(cx, py + 3.5, pd.w * 0.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px + 8, py + 0.8); ctx.quadraticCurveTo(cx, py - 0.5, px + pd.w - 8, py + 0.8); ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, py + 12, pd.w * 0.48, 22, 0, 0, Math.PI * 2); ctx.clip();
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

    // Bouncy Forest Mushrooms (curved stalk, underside gills, spotted luminous cap!)
    cur.springs.forEach(spg => {
      const sx = wxToSx(spg.x), sy = wyToSy(spg.y);
      if (sx < -40 || sx > VW + 40) return;
      const sq = spg.squash * 5;
      // Flared organic stalk
      ctx.fillStyle = '#07080a';
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy); ctx.quadraticCurveTo(sx - 4, sy - 7 + sq, sx - 4, sy - 12 + sq);
      ctx.lineTo(sx + 4, sy - 12 + sq); ctx.quadraticCurveTo(sx + 4, sy - 7 + sq, sx + 7, sy);
      ctx.closePath(); ctx.fill();
      // Glowing cap underside gills
      ctx.fillStyle = pal.subRim;
      ctx.beginPath(); ctx.ellipse(sx, sy - 11 + sq, 17 + sq * 0.7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      // Sculpted mushroom dome cap + bioluminescent spots
      ctx.fillStyle = '#08090c';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 12 + sq, 19 + sq * 0.8, 9 - sq * 0.4, 0, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.ellipse(sx, sy - 12 + sq, 18 + sq * 0.8, 8.4 - sq * 0.4, 0, Math.PI + 0.14, -0.14); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.arc(sx - 7, sy - 16 + sq, 1.8, 0, Math.PI * 2);
      ctx.arc(sx + 1, sy - 18 + sq, 2.2, 0, Math.PI * 2);
      ctx.arc(sx + 8, sy - 15 + sq, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Retractable Floor Spikes (beveled iron slot plate + 3D dual-shaded steel blades!)
    cur.spikes.forEach(sk => {
      const sx = wxToSx(sk.x), sy = wyToSy(sk.yBottom);
      if (sx + sk.w < -20 || sx > VW + 20) return;
      // Beveled iron floor grate housing
      ctx.fillStyle = '#08090b';
      ctx.beginPath(); ctx.moveTo(sx - 3, sy + 1); ctx.lineTo(sx, sy - 4); ctx.lineTo(sx + sk.w, sy - 4); ctx.lineTo(sx + sk.w + 3, sy + 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sk.warning ? 'rgba(255,220,165,0.85)' : 'rgba(220,230,245,0.34)';
      ctx.fillRect(sx + 2, sy - 3.5, sk.w - 4, 1.8);
      if (sk.ext > 0.05) {
        const count = Math.max(3, Math.floor(sk.w / 11));
        const stepW = sk.w / count;
        const tipH = 23 * sk.ext;
        const wob = sk.warning ? Math.sin(state.time * 80) * 1.5 : 0;
        for (let k = 0; k < count; k++) {
          const px = sx + k * stepW + wob;
          const mid = px + stepW * 0.5;
          // Dark shadow facet (left)
          ctx.fillStyle = '#060709';
          ctx.beginPath(); ctx.moveTo(px + 1, sy - 3); ctx.lineTo(mid, sy - 3 - tipH); ctx.lineTo(mid, sy - 3); ctx.closePath(); ctx.fill();
          // Moonlit metallic bevel facet (right)
          ctx.fillStyle = 'rgba(205,216,232,0.42)';
          ctx.beginPath(); ctx.moveTo(mid, sy - 3); ctx.lineTo(mid, sy - 3 - tipH); ctx.lineTo(px + stepW - 1, sy - 3); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.68)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(px + 1, sy - 3); ctx.lineTo(mid, sy - 3 - tipH); ctx.lineTo(px + stepW - 1, sy - 3); ctx.stroke();
        }
      }
    });

    // Crumbling Bridges (weathered uneven wooden planks + rope lashings + stress cracks!)
    cur.bridges.forEach(b => {
      if (b.state === 'gone') return;
      const sx = wxToSx(b.x) + b.shake, sy = wyToSy(b.yBottom + b.h);
      if (sx + b.w < -30 || sx > VW + 30) return;
      const planks = Math.max(4, Math.floor(b.w / 22));
      const pw = b.w / planks;
      // Underside rope support beam
      ctx.strokeStyle = 'rgba(8,8,10,0.92)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(sx, sy + b.h - 2); ctx.quadraticCurveTo(sx + b.w * 0.5, sy + b.h + 5, sx + b.w, sy + b.h - 2); ctx.stroke();
      for (let i = 0; i < planks; i++) {
        const px = sx + i * pw + 1;
        const drop = b.state === 'shake' ? Math.sin(state.time * 40 + i * 2) * 1.4 : ((i * 7) % 3) * 0.4;
        ctx.fillStyle = woodPattern;
        ctx.fillRect(px, sy + drop, pw - 2.2, b.h - 1);
        ctx.fillStyle = pal.rim;
        ctx.fillRect(px, sy + drop, pw - 2.2, 2);
        // Plank end nails
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(px + 3, sy + drop + 4, 1.8, 1.8);
        ctx.fillRect(px + pw - 6.5, sy + drop + 4, 1.8, 1.8);
      }
      // Iron end brackets
      ctx.fillStyle = '#07080a';
      ctx.fillRect(sx - 2, sy, 4, b.h + 2); ctx.fillRect(sx + b.w - 2, sy, 4, b.h + 2);
    });

    // Vertical Lifts (riveted steel elevator deck + guardrails + pulley sheaves!)
    cur.lifts.forEach(l => {
      const sx = wxToSx(l.x), syTop = wyToSy(l.yTop);
      if (sx + l.w < -45 || sx > VW + 45) return;
      // Twin braided steel cables
      ctx.strokeStyle = 'rgba(220,228,240,0.34)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(sx + 10, 0); ctx.lineTo(sx + 10, syTop - 6); ctx.moveTo(sx + l.w - 10, 0); ctx.lineTo(sx + l.w - 10, syTop - 6); ctx.stroke();
      // Diagonal iron yoke struts + side guardrails
      ctx.strokeStyle = '#090a0d'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx + 10, syTop - 16); ctx.lineTo(sx + 3, syTop);
      ctx.moveTo(sx + l.w - 10, syTop - 16); ctx.lineTo(sx + l.w - 3, syTop);
      ctx.moveTo(sx + 10, syTop - 16); ctx.lineTo(sx + l.w - 10, syTop - 16);
      ctx.stroke();
      // Pulley wheels on top beam
      ctx.fillStyle = '#08090c'; ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.2;
      for (const px of [sx + 10, sx + l.w - 10]) {
        ctx.beginPath(); ctx.arc(px, syTop - 16, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // Riveted steel platform deck + underside truss
      ctx.fillStyle = terrainPatterns.factory; ctx.fillRect(sx, syTop, l.w, l.h);
      ctx.fillStyle = pal.rim; ctx.fillRect(sx, syTop, l.w, 2.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1.4; ctx.strokeRect(sx + 1, syTop + 1, l.w - 2, l.h - 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(sx + 4, syTop + l.h); ctx.lineTo(sx + l.w * 0.5, syTop + l.h + 7); ctx.lineTo(sx + l.w - 4, syTop + l.h); ctx.stroke();
    });

    // Horizontal Cable Gondolas (overhead steel I-beam rail + rolling trolley wheels + guide lamp!)
    cur.hLifts.forEach(l => {
      const sx = wxToSx(l.x), syTop = wyToSy(l.yTop);
      const railY = syTop - 68;
      // Overhead steel I-beam rail
      const rL = wxToSx(l.minX - 8), rR = wxToSx(l.maxX + l.w + 8);
      ctx.fillStyle = '#08090b'; ctx.fillRect(rL, railY - 3, rR - rL, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(rL, railY - 3, rR - rL, 1.4);
      if (sx + l.w < -45 || sx > VW + 45) return;
      // Rolling trolley carriage + twin wheels
      const cx = sx + l.w * 0.5;
      ctx.fillStyle = '#08090b'; ctx.fillRect(sx + 8, railY - 5, l.w - 16, 10);
      ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.2;
      for (const wx2 of [sx + 14, sx + l.w - 14]) {
        ctx.beginPath(); ctx.arc(wx2, railY, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // Diagonal suspension rods
      ctx.strokeStyle = 'rgba(220,228,240,0.44)'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx + 14, railY + 4); ctx.lineTo(sx + 6, syTop);
      ctx.moveTo(sx + l.w - 14, railY + 4); ctx.lineTo(sx + l.w - 6, syTop);
      ctx.moveTo(cx, railY + 5); ctx.lineTo(cx, railY + 18);
      ctx.stroke();
      // Tiny glowing guide lamp under trolley
      stampGlow(cx, railY + 20, 18, 0.58, pal.glow, true);
      ctx.fillStyle = '#fffcf0'; ctx.beginPath(); ctx.arc(cx, railY + 20, 2.5, 0, Math.PI * 2); ctx.fill();
      // Timber & iron gondola deck
      ctx.fillStyle = woodPattern; ctx.fillRect(sx, syTop, l.w, l.h);
      ctx.fillStyle = pal.rim; ctx.fillRect(sx, syTop, l.w, 2.4);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.5; ctx.strokeRect(sx + 1, syTop + 1, l.w - 2, l.h - 2);
    });

    // Swinging Hanging Platforms (iron anchor ring, twin chains, timber deck with iron brackets!)
    cur.swingPlats.forEach(sp => {
      const sx = wxToSx(sp.x), syTop = wyToSy(sp.yTop);
      const ax = wxToSx(sp.ax), ay = wyToSy(sp.ay);
      if (sx + sp.w < -65 || sx > VW + 65) return;
      // Overhead pivot bolt ring
      ctx.fillStyle = '#08090b'; ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ax, ay, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Twin iron hanger cables with decorative chain ticks
      ctx.strokeStyle = 'rgba(225,232,244,0.44)'; ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(sx + 9, syTop);
      ctx.moveTo(ax, ay); ctx.lineTo(sx + sp.w - 9, syTop);
      ctx.stroke();
      // Timber plank deck + iron corner straps
      ctx.fillStyle = woodPattern; ctx.fillRect(sx, syTop, sp.w, sp.h);
      ctx.fillStyle = pal.rim; ctx.fillRect(sx, syTop, sp.w, 2.4);
      ctx.fillStyle = '#07080a'; ctx.fillRect(sx + 5, syTop, 7, sp.h); ctx.fillRect(sx + sp.w - 12, syTop, 7, sp.h);
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.5; ctx.strokeRect(sx + 1, syTop + 1, sp.w - 2, sp.h - 2);
    });

    // Falling Stalactites (jagged rock ceiling cluster + faceted crystalline ice dagger!)
    cur.icicles.forEach(ic => {
      const topSx = wxToSx(ic.x), topSy = wyToSy(ic.topY);
      if (topSx >= -40 && topSx <= VW + 40) {
        ctx.fillStyle = '#06080b';
        ctx.beginPath();
        ctx.moveTo(topSx - 22, topSy - 18); ctx.lineTo(topSx + 22, topSy - 18);
        ctx.lineTo(topSx + 16, topSy - 2); ctx.lineTo(topSx + 9, topSy + 5);
        ctx.lineTo(topSx + 2, topSy); ctx.lineTo(topSx - 8, topSy + 6); ctx.lineTo(topSx - 15, topSy - 1);
        ctx.closePath(); ctx.fill();
      }
      if (ic.state === 'broken') return;
      const sx = wxToSx(ic.x) + (ic.state === 'tremble' ? Math.sin(state.time * 75) * 2.5 : 0);
      const sy = wyToSy(ic.y);
      if (sx < -30 || sx > VW + 30) return;
      // Dark shadow half + translucent crystalline highlight facet
      ctx.fillStyle = th === 'snow' ? '#101c28' : '#080b0f';
      ctx.beginPath(); ctx.moveTo(sx - 9, sy); ctx.lineTo(sx + 9, sy); ctx.lineTo(sx + 4, sy + 14); ctx.lineTo(sx, sy + 30); ctx.lineTo(sx - 5, sy + 15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = th === 'snow' ? 'rgba(205,236,255,0.44)' : 'rgba(185,220,240,0.28)';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 9, sy); ctx.lineTo(sx + 4, sy + 14); ctx.lineTo(sx, sy + 30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(235,246,255,0.68)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(sx - 9, sy); ctx.lineTo(sx - 5, sy + 15); ctx.lineTo(sx, sy + 30); ctx.lineTo(sx + 4, sy + 14); ctx.lineTo(sx + 9, sy); ctx.stroke();
    });

    // Drifting Ghost Wisps (ethereal swirling flame spirit with drifting ribbon tail + golden stun ring!)
    cur.wisps.forEach(w => {
      const sx = wxToSx(w.wx), sy = wyToSy(w.wy);
      if (sx < -55 || sx > VW + 55) return;
      const r = w.r || 13;
      const stunned = w.stunTimer > 0;
      const wTint = stunned ? 'gold' : (th === 'factory' ? 'amber' : (th === 'cave' ? 'cyan' : 'ice'));
      stampGlow(sx, sy, r * 2.8, stunned ? 0.92 : 0.78, wTint, true);
      if (stunned) {
        ctx.strokeStyle = 'rgba(255,244,185,0.88)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(sx, sy, r + 4 + Math.sin(state.time * 12) * 1.5, 0, Math.PI * 2); ctx.stroke();
      }
      // Swirling tail flame
      const wag = Math.sin(state.time * (stunned ? 2 : 8) + w.x) * 6;
      ctx.fillStyle = stunned ? 'rgba(255,242,190,0.52)' : 'rgba(235,246,255,0.42)';
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.65, sy);
      ctx.quadraticCurveTo(sx + wag * 0.5, sy - r * 1.4, sx + wag, sy - r * 2.1);
      ctx.quadraticCurveTo(sx + r * 0.3, sy - r * 1.1, sx + r * 0.65, sy);
      ctx.arc(sx, sy, r * 0.65, 0, Math.PI);
      ctx.closePath(); ctx.fill();
      // Inner luminous core + dark haunting eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#090c12';
      ctx.fillRect(sx - 3.5, sy - 1.5, 2, 2.8); ctx.fillRect(sx + 1.5, sy - 1.5, 2, 2.8);
    });

    // Iron Crushers (ribbed hydraulic piston + bolted anvil head + serrated crushing teeth!)
    cur.crushers.forEach(cr => {
      const sx = wxToSx(cr.x), syBot = wyToSy(cr.yBottom);
      if (sx + cr.w < -25 || sx > VW + 25) return;
      // Ribbed hydraulic piston cylinder
      const px = sx + cr.w * 0.34, pw = cr.w * 0.32, ph = Math.max(0, syBot - 54);
      ctx.fillStyle = '#0b0a0a'; ctx.fillRect(px, 0, pw, ph);
      ctx.fillStyle = 'rgba(248,198,136,0.20)'; ctx.fillRect(px + 2, 0, 2.5, ph);
      ctx.fillStyle = 'rgba(248,198,136,0.16)';
      for (let ry = 18; ry < ph - 6; ry += 18) ctx.fillRect(px - 2, ry, pw + 4, 3);
      // Heavy riveted anvil block with beveled upper shoulders
      ctx.fillStyle = terrainPatterns.factory;
      ctx.beginPath();
      ctx.moveTo(sx + 6, syBot - 58); ctx.lineTo(sx + cr.w - 6, syBot - 58);
      ctx.lineTo(sx + cr.w, syBot - 50); ctx.lineTo(sx + cr.w, syBot - 7);
      // Serrated crushing teeth along bottom!
      const teeth = Math.max(4, Math.floor(cr.w / 10));
      const tw = cr.w / teeth;
      for (let k = teeth - 1; k >= 0; k--) {
        ctx.lineTo(sx + (k + 0.5) * tw, syBot);
        ctx.lineTo(sx + k * tw, syBot - 7);
      }
      ctx.lineTo(sx, syBot - 50); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(248,210,165,0.52)'; ctx.lineWidth = 1.5; ctx.stroke();
      // Glowing amber warning slit & corner bolts
      ctx.fillStyle = 'rgba(255,204,122,0.82)'; ctx.fillRect(sx + 8, syBot - 17, cr.w - 16, 3);
      ctx.fillStyle = 'rgba(255,235,200,0.48)';
      ctx.fillRect(sx + 5, syBot - 48, 3, 3); ctx.fillRect(sx + cr.w - 8, syBot - 48, 3, 3);
    });

    // Canopy Spider Leg Strikes (chitin specular + articulated joint + ground crack mark!)
    cur.spiders.forEach(sp => {
      const sx = wxToSx(sp.x), syTip = wyToSy(sp.tipY), syBase = wyToSy(sp.baseY);
      if (sx < -70 || sx > VW + 70) return;
      if (sp.crackAlpha > 0.02) {
        ctx.strokeStyle = `rgba(255,255,255,${sp.crackAlpha * 0.68})`; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 22, syBase + 1); ctx.lineTo(sx - 8, syBase + 8); ctx.lineTo(sx, syBase + 2);
        ctx.lineTo(sx + 10, syBase + 9); ctx.lineTo(sx + 24, syBase + 1);
        ctx.stroke();
      }
      ctx.strokeStyle = sp.state === 'telegraph' ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = sp.state === 'telegraph' ? 2.0 : 1;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, syBase); ctx.stroke();

      const kneeX = sx + 24, kneeY = syTip - 95;
      ctx.strokeStyle = '#030305'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 9.5;
      ctx.beginPath(); ctx.moveTo(sx - 12, -20); ctx.lineTo(kneeX, kneeY); ctx.stroke();
      // Articulated knee bulge + sharp chitin blade
      ctx.fillStyle = '#030305';
      ctx.beginPath(); ctx.arc(kneeX, kneeY, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(kneeX - 5.5, kneeY); ctx.lineTo(kneeX + 5.5, kneeY); ctx.lineTo(sx, syTip); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(225,215,245,0.48)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(kneeX + 3, kneeY); ctx.lineTo(sx, syTip); ctx.stroke();
      if (sp.state === 'telegraph' || sp.state === 'strike') {
        const ey = Math.max(24, syTip - 165);
        stampGlow(sx, ey + 1, 22, 0.58, 'white', true);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 8, ey, 3, 3); ctx.fillRect(sx - 2, ey + 2, 3, 3); ctx.fillRect(sx + 4, ey, 3, 3);
      }
    });

    // Sweeping Volumetric Searchlights (articulated iron spotlight turret + layered cone!)
    if (cur.searchlights && cur.searchlights.length) {
      cur.searchlights.forEach(sl => {
        const ax = wxToSx(sl.ax), ay = wyToSy(sl.ay);
        if (ax < -420 || ax > VW + 420) return;
        const reach = sl.len || 360;
        const spread = sl.spread || 0.16;
        const a1 = sl.curAng - spread, a2 = sl.curAng + spread;
        const x1 = ax + Math.sin(a1) * reach, y1 = ay + Math.cos(a1) * reach;
        const x2 = ax + Math.sin(a2) * reach, y2 = ay + Math.cos(a2) * reach;
        // Layered soft volumetric beam cone (outer + concentrated inner core)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = sl.alert > 0.2 ? `rgba(255,222,138,${0.15 + sl.alert * 0.15})` : 'rgba(255,246,205,0.11)';
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
        const ia1 = sl.curAng - spread * 0.52, ia2 = sl.curAng + spread * 0.52;
        ctx.fillStyle = sl.alert > 0.2 ? `rgba(255,238,175,${0.12 + sl.alert * 0.12})` : 'rgba(255,250,224,0.09)';
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + Math.sin(ia1) * reach * 0.88, ay + Math.cos(ia1) * reach * 0.88); ctx.lineTo(ax + Math.sin(ia2) * reach * 0.88, ay + Math.cos(ia2) * reach * 0.88); ctx.closePath(); ctx.fill();
        ctx.restore();
        // Articulated steel ceiling bracket + pivoting hooded spotlight housing
        ctx.strokeStyle = '#08090c'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(ax, ay - 10); ctx.stroke();
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(-sl.curAng);
        ctx.fillStyle = '#08090c';
        ctx.beginPath(); ctx.moveTo(-7, -11); ctx.lineTo(7, -11); ctx.lineTo(12, 4); ctx.lineTo(-12, 4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,242,205,0.34)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = sl.alert > 0.2 ? '#ffe285' : '#fff8dc';
        ctx.beginPath(); ctx.ellipse(0, 4, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        stampGlow(ax, ay + 4, 38, 0.72 + sl.alert * 0.25, sl.alert > 0.2 ? 'amber' : 'gold', true);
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
        const t = rp.grabFrac || 0.84;
        const kx = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * ex;
        const ky = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * ey;
        stampGlow(kx, ky, cat.onRope === rp ? 24 : 18, cat.onRope === rp ? 0.55 : 0.36, pal.glow, true);
        ctx.fillStyle = '#09090b'; ctx.beginPath(); ctx.arc(kx, ky, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.4; ctx.stroke();
      });
    }

    // Giant Shadow Spider Chase Monster!
    if (cur.spiderChase && cur.spiderChase.active && !cur.spiderChase.done) {
      const sc = cur.spiderChase;
      const sx = wxToSx(sc.x), sy = wyToSy(sc.baseY);
      if (sx > -260 && sx < VW + 120) {
        ctx.save(); ctx.translate(sx, sy);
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
        ctx.fillStyle = '#030305';
        ctx.beginPath(); ctx.ellipse(-28, -82, 56, 42, -0.18, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(18, -68, 28, 24, 0.1, 0, Math.PI * 2); ctx.fill();
        stampGlow(30, -72, 42, 0.72, 'white', true);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(20, -78, 5, 5); ctx.fillRect(29, -74, 4, 4); ctx.fillRect(24, -67, 4, 4);
        ctx.fillRect(36, -77, 3.5, 3.5); ctx.fillRect(33, -69, 3, 3);
        ctx.restore();
      }
    }

    // Wires (with traveling energy pulse!) & Beveled Mechanical Pressure Plates
    cur.plates.forEach(pl => {
      const px = wxToSx(pl.x + pl.w/2), py = wyToSy(pl.yBottom);
      const gt = cur.gates.find(g => g.id === pl.id);
      if (gt) {
        const gx = wxToSx(gt.x + gt.w/2), gy = wyToSy(gt.yBottom + gt.h + 16);
        ctx.strokeStyle = pl.pressed ? pal.accent : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = pl.pressed ? 2.6 : 1.5;
        ctx.beginPath(); ctx.moveTo(px, py + 2); ctx.lineTo(px, py + 15); ctx.lineTo(gx, py + 15); ctx.lineTo(gx, gy); ctx.stroke();
        if (pl.pressed) {
          const pulseX = px + (gx - px) * ((state.time * 1.8) % 1);
          stampGlow(pulseX, py + 15, 14, 0.82, pal.glow, true);
        }
      } else if (pl.isCageRelease && cur.cage) {
        const cx = wxToSx(cur.cage.x);
        ctx.strokeStyle = pl.pressed ? pal.accent : 'rgba(255,255,255,0.34)';
        ctx.lineWidth = pl.pressed ? 2.4 : 1.5;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, 28); ctx.lineTo(cx, 28); ctx.stroke();
      }
      const sx = wxToSx(pl.x), ph = pl.pressed ? 3 : 8, sy = wyToSy(pl.yBottom + ph);
      // Recessed stone/iron frame
      ctx.fillStyle = '#07080a'; ctx.fillRect(sx - 4, wyToSy(pl.yBottom) - 3, pl.w + 8, 4);
      // Beveled mechanical switch pad
      ctx.fillStyle = pl.pressed ? '#fffcf2' : 'rgba(220,228,240,0.74)';
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy); ctx.lineTo(sx + pl.w - 3, sy);
      ctx.lineTo(sx + pl.w, sy + ph); ctx.lineTo(sx, sy + ph);
      ctx.closePath(); ctx.fill();
      if (pl.timed > 0 && pl.timer > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(sx, sy - 10, pl.w, 4);
        ctx.fillStyle = pal.accent; ctx.fillRect(sx, sy - 10, pl.w * (pl.timer / pl.timed), 4);
      }
    });

    // Heavy Iron Portcullis Gates (stone lintel + forged vertical bars + crossbeams + glowing lock rune!)
    cur.gates.forEach(g => {
      const sx = wxToSx(g.x), lift = g.openAmt * 98, syTop = wyToSy(g.yBottom + lift + g.h);
      if (sx < -45 || sx > VW + 45) return;
      const topHousingY = wyToSy(g.yBottom + g.h + 14);
      // Stone overhead gatehouse housing
      ctx.fillStyle = '#060709';
      ctx.fillRect(sx - 9, 0, g.w + 18, topHousingY);
      ctx.fillStyle = pal.rim; ctx.fillRect(sx - 9, topHousingY - 2, g.w + 18, 2);
      // Portcullis forged iron slab & bars
      ctx.fillStyle = terrainPatterns.factory; ctx.fillRect(sx, syTop, g.w, g.h);
      ctx.strokeStyle = g.openAmt > 0.2 ? pal.accent : 'rgba(220,228,240,0.44)';
      ctx.lineWidth = 1.6; ctx.strokeRect(sx + 1, syTop + 1, g.w - 2, g.h - 2);
      // Forged cross-bars & vertical iron rods
      ctx.fillStyle = '#050608';
      ctx.fillRect(sx + 4, syTop + 4, 3, g.h - 8); ctx.fillRect(sx + g.w - 7, syTop + 4, 3, g.h - 8);
      for (let by = syTop + 18; by < syTop + g.h - 10; by += 22) {
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(sx + 2, by, g.w - 4, 2.5);
      }
      // Lock rune indicator on lintel
      const lockY = topHousingY - 12;
      stampGlow(sx + g.w * 0.5, lockY, 18, g.openAmt > 0.2 ? 0.85 : 0.35, g.openAmt > 0.2 ? 'gold' : 'white', true);
      ctx.fillStyle = g.openAmt > 0.2 ? '#fff8dc' : 'rgba(200,210,225,0.55)';
      ctx.beginPath(); ctx.arc(sx + g.w * 0.5, lockY, 3, 0, Math.PI * 2); ctx.fill();
    });

    // Level X Finale Cage & Alba
    if (cur.cage) {
      const cg = cur.cage, cx = wxToSx(cg.x), cy = wyToSy(cg.y);
      const albaMoving = cg.albaFree && !state.won && cat.yBottom < 30 && cat.x > cg.x - 320 && cg.albaX > cat.x + 34;
      drawAlba(cg.albaX, cg.albaY, -1, albaMoving, false, 0);
      if (cx > -90 && cx < VW + 90) {
        ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, cy - 60); ctx.stroke();
        const barLift = cg.openAmt * 56;
        ctx.strokeStyle = 'rgba(235,235,245,0.68)'; ctx.fillStyle = '#08090c'; ctx.lineWidth = 2;
        // Arched cage crown + base plate
        ctx.beginPath(); ctx.arc(cx, cy - 56, 28, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillRect(cx - 28, cy - 3, 56, 4.5);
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

    // Crates (textured timber planks + diagonal braces + corner iron straps & rivets!)
    cur.crates.forEach(c => {
      const sx = wxToSx(c.x), sy = wyToSy(c.yBottom + c.h);
      if (sx + c.w < -20 || sx > VW + 20) return;
      ctx.save(); ctx.translate(sx, sy);
      ctx.fillStyle = woodPattern; ctx.fillRect(0, 0, c.w, c.h);
      ctx.fillStyle = pal.rim; ctx.fillRect(0, 0, c.w, 2.4);
      // Heavy outer timber frame
      ctx.strokeStyle = '#070606'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, c.w - 4, c.h - 4);
      ctx.strokeStyle = c.buoyant ? pal.accent : 'rgba(240,235,225,0.52)';
      ctx.lineWidth = 1.6; ctx.strokeRect(1, 1, c.w - 2, c.h - 2);
      // Diagonal timber cross-braces
      ctx.strokeStyle = 'rgba(255,248,235,0.28)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(c.w - 6, c.h - 6); ctx.moveTo(c.w - 6, 6); ctx.lineTo(6, c.h - 6); ctx.stroke();
      // Corner iron bolts
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fillRect(4, 4, 2.6, 2.6); ctx.fillRect(c.w - 6.6, 4, 2.6, 2.6);
      ctx.fillRect(4, c.h - 6.6, 2.6, 2.6); ctx.fillRect(c.w - 6.6, c.h - 6.6, 2.6, 2.6);
      ctx.restore();
    });

    // Boulders (craggy 10-sided faceted rock silhouette — NO smooth circle!)
    cur.boulders.forEach(b => {
      if (b.state === 'broken') return;
      const sx = wxToSx(b.x), cy = wyToSy(b.y);
      if (sx < -60 || sx > VW + 60) return;
      if (b.state === 'hanging') { ctx.strokeStyle = '#070709'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, cy); ctx.stroke(); }
      ctx.save(); ctx.translate(sx, cy); ctx.rotate(b.rot);
      const pts = [1.02, 0.88, 1.04, 0.92, 0.99, 0.86, 1.03, 0.91, 0.98, 0.89];
      ctx.fillStyle = terrainPatterns.cave; ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const a = (i * Math.PI * 2) / pts.length, rr = b.r * pts[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Deep rock fracture lines
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-b.r * 0.55, -5); ctx.lineTo(-2, 2); ctx.lineTo(b.r * 0.5, 6); ctx.moveTo(-2, 2); ctx.lineTo(b.r * 0.15, -b.r * 0.55); ctx.stroke();
      ctx.restore();
    });

    // Bear Traps (curved serrated steel jaws + central trigger pan!)
    cur.traps.forEach(tr => {
      const sx = wxToSx(tr.x), sy = wyToSy(tr.yBottom);
      if (sx + tr.w < -20 || sx > VW + 20) return;
      const cx = sx + tr.w * 0.5;
      // Forged iron base frame + trigger pan
      ctx.fillStyle = '#060709'; ctx.fillRect(sx - 1, sy - 4, tr.w + 2, 5);
      ctx.fillStyle = tr.disarmed ? 'rgba(180,180,180,0.24)' : 'rgba(255,220,165,0.68)';
      ctx.fillRect(cx - 5, sy - 5.5, 10, 2);
      ctx.strokeStyle = tr.disarmed ? 'rgba(180,180,180,0.3)' : 'rgba(240,245,255,0.78)'; ctx.lineWidth = 1.5;
      const jaw = (tr.snapped || tr.disarmed) ? 0.12 : 0.94;
      for (const dir of [-1, 1]) {
        ctx.save(); ctx.translate(cx + dir * 13, sy - 3); ctx.rotate(dir * (Math.PI/2 - jaw));
        ctx.fillStyle = '#060709';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-4, -5); ctx.lineTo(-1, -7); ctx.lineTo(-4, -10); ctx.lineTo(-1, -12);
        ctx.lineTo(0, -16); ctx.lineTo(3.5, -13); ctx.lineTo(3.5, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    });

    // Pendulum Buzzsaws (heavy riveted iron arm + vented steel blade + glowing center hub!)
    cur.saws.forEach(s => {
      const bp = getSawPos(s), ax = wxToSx(s.ax), ay = wyToSy(s.ay), bx = wxToSx(bp.x), by = wyToSy(bp.y);
      if (bx < -70 || bx > VW + 70) return;
      // Heavy iron pendulum arm with metallic rim
      ctx.strokeStyle = '#07080a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(ax + 1.5, ay); ctx.lineTo(bx + 1.5, by); ctx.stroke();
      ctx.save(); ctx.translate(bx, by); ctx.rotate(state.time * 8.5);
      // Curved directional buzzsaw teeth!
      ctx.fillStyle = '#07080b'; ctx.strokeStyle = 'rgba(235,242,255,0.72)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      const nTeeth = 14;
      for (let i = 0; i < nTeeth; i++) {
        const a0 = (i * Math.PI * 2) / nTeeth;
        const aTip = a0 + 0.14, aDip = a0 + (Math.PI * 2) / nTeeth * 0.56;
        if (i === 0) ctx.moveTo(Math.cos(a0) * s.r * 0.74, Math.sin(a0) * s.r * 0.74);
        else ctx.lineTo(Math.cos(a0) * s.r * 0.74, Math.sin(a0) * s.r * 0.74);
        ctx.lineTo(Math.cos(aTip) * s.r, Math.sin(aTip) * s.r);
        ctx.lineTo(Math.cos(aDip) * s.r * 0.74, Math.sin(aDip) * s.r * 0.74);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Inner metallic sheen ring + 3 cooling holes + axle bolt
      ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, s.r * 0.52, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let h = 0; h < 3; h++) {
        const ha = (h * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.arc(Math.cos(ha) * s.r * 0.36, Math.sin(ha) * s.r * 0.36, 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,232,190,0.68)'; ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#050608'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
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

    // Moving Shadow Cover Carts (INSIDE-style mobile shelter under sweeping searchlights!)
    if (cur.coverCarts && cur.coverCarts.length) {
      cur.coverCarts.forEach(cc => {
        const sx = wxToSx(cc.x), sy = wyToSy(cc.y);
        if (sx + cc.w < -40 || sx > VW + 40) return;
        const rMin = wxToSx(cc.minX), rMax = wxToSx(cc.maxX + cc.w);
        // Steel track rail
        ctx.strokeStyle = 'rgba(180,195,210,0.22)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(rMin, sy - 1); ctx.lineTo(rMax, sy - 1); ctx.stroke();
        // Dark shadow interior veil (visual cue of stealth cover!)
        ctx.fillStyle = cat.inCover ? 'rgba(8,14,22,0.52)' : 'rgba(6,8,12,0.34)';
        ctx.fillRect(sx + 4, sy - cc.h + 10, cc.w - 8, cc.h - 14);
        // Iron uprights + riveted canopy roof
        ctx.fillStyle = '#090b0f';
        ctx.fillRect(sx + 2, sy - cc.h + 8, 5, cc.h - 12);
        ctx.fillRect(sx + cc.w - 7, sy - cc.h + 8, 5, cc.h - 12);
        ctx.fillRect(sx - 4, sy - cc.h, cc.w + 8, 10);
        ctx.strokeStyle = 'rgba(215,228,242,0.42)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(sx - 4, sy - cc.h); ctx.lineTo(sx + cc.w + 4, sy - cc.h); ctx.stroke();
        // Rolling wheels
        ctx.fillStyle = '#12161e'; ctx.strokeStyle = 'rgba(220,230,242,0.48)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(sx + 12, sy - 4, 5, 0, Math.PI * 2); ctx.arc(sx + cc.w - 12, sy - 4, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
    }

    // Broken Electric Arc Rails (Limbo-style cyan crackling arcs!)
    if (cur.electrics && cur.electrics.length) {
      cur.electrics.forEach(el => {
        const sx = wxToSx(el.x), sy = wyToSy(el.y);
        if (sx + el.w < -40 || sx > VW + 40) return;
        // Twin riveted iron ceramic insulators
        ctx.fillStyle = '#080a0e';
        ctx.fillRect(sx - 4, sy - 18, 9, 18);
        ctx.fillRect(sx + el.w - 5, sy - 18, 9, 18);
        ctx.strokeStyle = el.disabled ? 'rgba(130,145,160,0.28)' : 'rgba(175,235,255,0.58)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx - 4, sy - 12); ctx.lineTo(sx + 5, sy - 12);
        ctx.moveTo(sx + el.w - 5, sy - 12); ctx.lineTo(sx + el.w + 4, sy - 12);
        ctx.stroke();
        if (!el.disabled && el.on) {
          stampGlow(sx + el.w * 0.5, sy - 11, el.w * 0.95, 0.58, 'cyan', true);
          ctx.strokeStyle = 'rgba(110,225,255,0.68)'; ctx.lineWidth = 4.2;
          ctx.beginPath();
          const segs = 7;
          ctx.moveTo(sx + 3, sy - 12);
          for (let k = 1; k < segs; k++) {
            const j = Math.sin(state.time * 48 + k * 2.9 + el.x) * 7;
            ctx.lineTo(sx + 3 + ((el.w - 6) * k) / segs, sy - 12 + j);
          }
          ctx.lineTo(sx + el.w - 3, sy - 12); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (!el.disabled && el.warning) {
          stampGlow(sx + el.w * 0.5, sy - 11, 28, 0.28, 'cyan', true);
          ctx.strokeStyle = 'rgba(175,240,255,0.65)'; ctx.lineWidth = 1.2;
          ctx.beginPath();
          const p = (Math.sin(state.time * 32) > 0) ? 1 : -1;
          ctx.moveTo(sx + 3, sy - 12); ctx.lineTo(sx + 12, sy - 12 + p * 4);
          ctx.moveTo(sx + el.w - 3, sy - 12); ctx.lineTo(sx + el.w - 12, sy - 12 - p * 4);
          ctx.stroke();
        }
      });
    }

    // Lunar Gravity Switches (Floating silver crescent sigils!)
    if (cur.gravSwitches && cur.gravSwitches.length) {
      cur.gravSwitches.forEach(gs => {
        const sx = wxToSx(gs.x), sy = wyToSy(gs.y + 18 + Math.sin(gs.pulse) * 3.5);
        if (sx < -50 || sx > VW + 50) return;
        stampGlow(sx, sy, 48, 0.48, 'cyan', true);
        // Rotating orbital ring
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(state.time * 1.4);
        ctx.strokeStyle = 'rgba(205,235,255,0.62)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 1.5); ctx.stroke();
        ctx.restore();
        // Crescent Moon Sigil + Up/Down chevron
        ctx.fillStyle = '#edf6ff';
        ctx.beginPath(); ctx.arc(sx, sy, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#080c14';
        ctx.beginPath(); ctx.arc(sx + 3.2, sy - 1.5, 6.2, 0, Math.PI * 2); ctx.fill();
        const arrowDir = (gs.targetDir !== undefined ? gs.targetDir : -cat.gravDir) === -1 ? -1 : 1;
        ctx.strokeStyle = 'rgba(225,244,255,0.88)'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 5, sy + arrowDir * 19); ctx.lineTo(sx, sy + arrowDir * 24); ctx.lineTo(sx + 5, sy + arrowDir * 19);
        ctx.stroke();
      });
    }

    // Luminous Guide Cables (visual puzzle traces linking seals/valves/plates to gates!)
    if (cur.cables && cur.cables.length) {
      cur.cables.forEach(cb => {
        if (!cb.points || cb.points.length < 2) return;
        const powered = (cb.sealId !== undefined && (cur.seals || []).some(s => s.id === cb.sealId && s.lit))
          || (cb.valveId !== undefined && (cur.valves || []).some(v => v.id === cb.valveId && v.turned))
          || (cb.plateId !== undefined && (cur.plates || []).some(p => p.id === cb.plateId && p.pressed));
        ctx.strokeStyle = powered ? 'rgba(255,238,170,0.68)' : 'rgba(155,195,220,0.22)';
        ctx.lineWidth = powered ? 2.2 : 1.4;
        ctx.beginPath();
        cb.points.forEach((pt, pi) => {
          const px = wxToSx(pt[0]), py = wyToSy(pt[1]);
          if (pi === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
        if (powered) {
          const seg = Math.floor(state.time * 2.2) % (cb.points.length - 1);
          const frac = (state.time * 2.2) % 1;
          const p0 = cb.points[seg], p1 = cb.points[seg + 1];
          const dx = wxToSx(p0[0] + (p1[0] - p0[0]) * frac);
          const dy = wyToSy(p0[1] + (p1[1] - p0[1]) * frac);
          stampGlow(dx, dy, 16, 0.75, 'gold', true);
        }
      });
    }

    // Ability Awakening Altars (Unmissable Suspended Golden Crystal Shrine for Chispa + Obsidian Shadow Monolith for ⚡!)
    if (cur.altars && cur.altars.length) {
      cur.altars.forEach(al => {
        const sx = wxToSx(al.x), sy = wyToSy(al.y);
        if (sx < -90 || sx > VW + 90) return;
        const isEcho = al.type === 'echo';
        const tint = isEcho ? 'gold' : 'cyan';
        stampGlow(sx, sy - 42, al.claimed ? 44 : 112, al.claimed ? 0.28 : 0.88, tint, true);
        // Carved stone pedestal & arched rune frame
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.moveTo(sx - 20, sy); ctx.lineTo(sx - 15, sy - 48); ctx.lineTo(sx, sy - 64);
        ctx.lineTo(sx + 15, sy - 48); ctx.lineTo(sx + 20, sy); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = isEcho ? 'rgba(255,236,165,0.72)' : 'rgba(170,235,255,0.72)';
        ctx.lineWidth = 1.6; ctx.stroke();
        if (!al.claimed) {
          const pulseR = 16 + ((state.time * 26) % 28);
          const pulseA = Math.max(0, 1 - (pulseR - 16) / 28) * 0.65;
          ctx.strokeStyle = isEcho ? `rgba(255,240,175,${pulseA})` : `rgba(170,235,255,${pulseA})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(sx, sy - 58, pulseR, 0, Math.PI * 2); ctx.stroke();
          if (isEcho) {
            // Chispa visibly trapped & fluttering inside a luminous golden crystal cage calling Noctis!
            const fy = sy - 58 + Math.sin(state.time * 4.5) * 4;
            const fw = Math.sin(state.time * 18) * 6;
            ctx.strokeStyle = 'rgba(255,242,185,0.85)'; ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(sx, fy - 14); ctx.lineTo(sx + 11, fy); ctx.lineTo(sx, fy + 14); ctx.lineTo(sx - 11, fy); ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,244,185,0.92)';
            ctx.beginPath();
            ctx.ellipse(sx - 6.5, fy - fw * 0.28, 7.5, 3.6, -0.4 + fw * 0.06, 0, Math.PI * 2);
            ctx.ellipse(sx + 6.5, fy - fw * 0.28, 7.5, 3.6, 0.4 - fw * 0.06, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, fy, 4.4, 0, Math.PI * 2); ctx.fill();
          } else {
            // Swirling cyan-white lightning rune above Shadow Dash monolith!
            const fy = sy - 64 + Math.sin(state.time * 3.6) * 4;
            ctx.fillStyle = '#dff7ff';
            ctx.beginPath();
            ctx.moveTo(sx + 2, fy - 11); ctx.lineTo(sx - 6, fy + 1); ctx.lineTo(sx, fy + 1);
            ctx.lineTo(sx - 2, fy + 11); ctx.lineTo(sx + 6, fy - 1); ctx.lineTo(sx, fy - 1);
            ctx.closePath(); ctx.fill();
          }
        }
      });
    }

    // v25 Signature Obstacles: Rail Buzzsaws, Pressurized Flame/Steam Jets & Living Shadow Vines!
    if (cur.railSaws && cur.railSaws.length) {
      cur.railSaws.forEach(rs => {
        const x1 = wxToSx(rs.minX), x2 = wxToSx(rs.maxX), sy = wyToSy(rs.y);
        if (x2 < -60 || x1 > VW + 60) return;
        // Embedded riveted steel track with bumper stops
        ctx.fillStyle = '#07090d'; ctx.fillRect(x1 - 8, sy - 4, (x2 - x1) + 16, 7);
        ctx.fillStyle = 'rgba(215,228,245,0.42)'; ctx.fillRect(x1 - 6, sy - 3, (x2 - x1) + 12, 1.8);
        ctx.fillStyle = '#0e1118';
        ctx.fillRect(x1 - 10, sy - 10, 6, 11); ctx.fillRect(x2 + 4, sy - 10, 6, 11);
        // Spinning saw blade riding the steel slot
        const bx = wxToSx(rs.x), by = wyToSy(rs.y + rs.r * 0.38);
        stampGlow(bx, sy - 2, 26, 0.38, 'amber', true);
        ctx.save(); ctx.translate(bx, by); ctx.rotate(rs.rot || state.time * 10);
        ctx.fillStyle = '#090b10'; ctx.strokeStyle = 'rgba(240,246,255,0.82)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        const nt = 12;
        for (let k = 0; k < nt; k++) {
          const a0 = (k * Math.PI * 2) / nt;
          const aT = a0 + 0.16, aD = a0 + (Math.PI * 2) / nt * 0.58;
          if (k === 0) ctx.moveTo(Math.cos(a0) * rs.r * 0.72, Math.sin(a0) * rs.r * 0.72);
          else ctx.lineTo(Math.cos(a0) * rs.r * 0.72, Math.sin(a0) * rs.r * 0.72);
          ctx.lineTo(Math.cos(aT) * rs.r, Math.sin(aT) * rs.r);
          ctx.lineTo(Math.cos(aD) * rs.r * 0.72, Math.sin(aD) * rs.r * 0.72);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,214,132,0.85)'; ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // Protective lower rail collar clipping bottom edge cleanly
        ctx.fillStyle = '#07090d'; ctx.fillRect(bx - rs.r * 0.85, sy - 3, rs.r * 1.7, 5);
      });
    }
    if (cur.flameJets && cur.flameJets.length) {
      cur.flameJets.forEach(fj => {
        const sx = wxToSx(fj.x), sy = wyToSy(fj.y), jDir = fj.dir || -1;
        if (sx < -160 || sx > VW + 160) return;
        // Heavy riveted cast-iron nozzle pedestal
        ctx.fillStyle = '#080a0e'; ctx.fillRect(sx - 9, sy - 28, 18, 28);
        ctx.strokeStyle = fj.on ? 'rgba(255,195,112,0.88)' : (fj.warning ? 'rgba(255,225,165,0.65)' : 'rgba(195,210,230,0.34)');
        ctx.lineWidth = 1.4; ctx.strokeRect(sx - 9, sy - 28, 18, 28);
        ctx.fillStyle = '#050608'; ctx.fillRect(sx + (jDir > 0 ? 6 : -14), sy - 23, 8, 12);
        if (fj.warning) {
          stampGlow(sx + jDir * 12, sy - 17, 26, 0.52, 'amber', true);
        }
        if (fj.amt > 0.05) {
          const jLen = (fj.len || 110) * fj.amt;
          const xStart = sx + jDir * 10, xEnd = sx + jDir * jLen, yMid = sy - 17;
          const flk = Math.sin(state.time * 42 + fj.x) * 3.2;
          stampGlow(sx + jDir * (jLen * 0.45), yMid, 52, 0.65 * fj.amt, 'amber', true);
          // Outer glowing scalding ember cone
          ctx.fillStyle = `rgba(255,168,78,${0.55 * fj.amt})`;
          ctx.beginPath();
          ctx.moveTo(xStart, yMid - 4);
          ctx.quadraticCurveTo(xStart + jDir * jLen * 0.55, yMid - 14 + flk, xEnd, yMid + flk * 0.4);
          ctx.quadraticCurveTo(xStart + jDir * jLen * 0.55, yMid + 14 - flk, xStart, yMid + 4);
          ctx.closePath(); ctx.fill();
          // Bright white-gold pressurized core jet
          ctx.fillStyle = `rgba(255,244,215,${0.86 * fj.amt})`;
          ctx.beginPath();
          ctx.moveTo(xStart, yMid - 2.2);
          ctx.quadraticCurveTo(xStart + jDir * jLen * 0.5, yMid - 6 - flk * 0.5, xStart + jDir * jLen * 0.85, yMid);
          ctx.quadraticCurveTo(xStart + jDir * jLen * 0.5, yMid + 6 + flk * 0.5, xStart, yMid + 2.2);
          ctx.closePath(); ctx.fill();
        }
      });
    }
    if (cur.shadowVines && cur.shadowVines.length) {
      cur.shadowVines.forEach(sv => {
        const sx = wxToSx(sv.x), sy = wyToSy(sv.y);
        if (sx < -60 || sx > VW + 60) return;
        const stunned = sv.stunTimer > 0;
        // Dark thorny root mound embedded in floor
        ctx.fillStyle = '#060508';
        ctx.beginPath(); ctx.ellipse(sx, sy, 18, 7, 0, Math.PI, Math.PI * 2); ctx.fill();
        if (stunned) {
          stampGlow(sx, sy - 10, 32, 0.55, 'gold', true);
          ctx.strokeStyle = 'rgba(255,242,180,0.8)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(sx, sy - 10, 9 + Math.sin(state.time * 8) * 1.5, 0, Math.PI * 2); ctx.stroke();
        }
        const vineH = Math.max(12, sv.h * sv.ext);
        const sway = Math.sin(state.time * (sv.state === 'telegraph' ? 42 : 7) + sv.x) * (sv.state === 'telegraph' ? 5 : 8 * sv.ext);
        ctx.strokeStyle = stunned ? 'rgba(210,195,145,0.55)' : '#050408';
        ctx.lineWidth = 5.5; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + sway, sy - vineH * 0.5, sx - sway * 0.5, sy - vineH);
        ctx.stroke();
        ctx.strokeStyle = stunned ? 'rgba(255,245,195,0.65)' : (sv.state === 'telegraph' ? 'rgba(245,215,255,0.88)' : 'rgba(185,170,220,0.45)');
        ctx.lineWidth = 1.4; ctx.stroke();
        // Thorny barbs + glowing pale bud tip
        if (sv.ext > 0.12 && !stunned) {
          for (let b = 0.25; b <= 0.85; b += 0.22) {
            const by = sy - vineH * b, bx = sx + sway * (1 - b) * 0.6;
            const side = (Math.round(b * 10) % 2 === 0) ? 1 : -1;
            ctx.fillStyle = '#060409';
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + side * 9, by - 4); ctx.lineTo(bx, by - 6); ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = sv.state === 'telegraph' ? '#ffffff' : 'rgba(225,205,255,0.85)';
          ctx.beginPath(); ctx.arc(sx - sway * 0.5, sy - vineH, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      });
    }

    // Lunar Seals (Activatable by Noctis OR remotely by Chispa ✦ ECO!)
    if (cur.seals && cur.seals.length) {
      cur.seals.forEach(sl => {
        const sx = wxToSx(sl.x), sy = wyToSy(sl.y);
        if (sx < -60 || sx > VW + 60) return;
        stampGlow(sx, sy, sl.lit ? 56 : 36, sl.lit ? 0.72 : 0.38, sl.lit ? 'gold' : 'cyan', true);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(state.time * (sl.lit ? 1.8 : 0.7));
        ctx.strokeStyle = sl.lit ? '#fff4be' : 'rgba(190,230,255,0.72)'; ctx.lineWidth = 1.6;
        ctx.strokeRect(-8, -8, 16, 16);
        ctx.fillStyle = sl.lit ? '#ffffff' : 'rgba(170,220,248,0.45)';
        ctx.beginPath(); ctx.arc(0, 0, sl.lit ? 4.5 : 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }

    // Water Valves (Spoked Brass/Iron Wheel that floods/drains linked water chambers!)
    if (cur.valves && cur.valves.length) {
      cur.valves.forEach(vl => {
        const sx = wxToSx(vl.x), sy = wyToSy(vl.y);
        if (sx < -50 || sx > VW + 50) return;
        ctx.fillStyle = '#0a0c10'; ctx.fillRect(sx - 3, sy - 22, 6, 22);
        ctx.save(); ctx.translate(sx, sy - 22); ctx.rotate(vl.spin);
        ctx.strokeStyle = vl.turned ? 'rgba(175,235,255,0.88)' : 'rgba(235,205,155,0.78)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        }
        ctx.stroke();
        ctx.restore();
      });
    }

    // Breakable Cracked Masonry Walls (shattered by boulders or Shadow Dash!)
    if (cur.breakWalls && cur.breakWalls.length) {
      cur.breakWalls.forEach(bw => {
        if (bw.broken) return;
        const sx = wxToSx(bw.x), sy = wyToSy(bw.yBottom + bw.h);
        if (sx + bw.w < -40 || sx > VW + 40) return;
        ctx.fillStyle = '#14171e'; ctx.fillRect(sx, sy, bw.w, bw.h);
        ctx.strokeStyle = 'rgba(225,235,250,0.34)'; ctx.lineWidth = 1.2;
        ctx.strokeRect(sx, sy, bw.w, bw.h);
        ctx.strokeStyle = bw.dashBreak ? 'rgba(165,232,255,0.78)' : 'rgba(255,220,160,0.68)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sx + bw.w * 0.25, sy + 6);
        ctx.lineTo(sx + bw.w * 0.65, sy + bw.h * 0.34);
        ctx.lineTo(sx + bw.w * 0.30, sy + bw.h * 0.62);
        ctx.lineTo(sx + bw.w * 0.72, sy + bw.h - 8);
        ctx.stroke();
      });
    }

    // Multi-Seal Gate Rune Sockets & Gravity Metal Crate Lunar Cores
    cur.gates.forEach(g => {
      if (!g.sealIds || !g.sealIds.length || g.openAmt >= 0.78) return;
      const gx = wxToSx(g.x + g.w * 0.5), gy = wyToSy(g.yBottom + g.openAmt * 98 + g.h * 0.55);
      if (gx < -40 || gx > VW + 40) return;
      g.sealIds.forEach((sid, idx) => {
        const isLit = (cur.seals || []).some(s => s.id === sid && s.lit);
        const ry = gy - (g.sealIds.length - 1) * 9 + idx * 18;
        if (isLit) stampGlow(gx, ry, 20, 0.75, 'gold', true);
        ctx.fillStyle = isLit ? '#fff4be' : 'rgba(170,210,235,0.28)';
        ctx.beginPath(); ctx.arc(gx, ry, 4.2, 0, Math.PI * 2); ctx.fill();
      });
    });
    cur.crates.forEach(c => {
      if (!c.gravCrate) return;
      const cx = wxToSx(c.x + c.w * 0.5), cy = wyToSy(c.yBottom + c.h * 0.5);
      if (cx < -50 || cx > VW + 50) return;
      stampGlow(cx, cy, 34, 0.45, 'cyan', true);
      ctx.strokeStyle = 'rgba(185,235,255,0.82)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#dff6ff'; ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.fill();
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

    // Companion Chispa (Iconic 4-Winged Golden Spirit Echo of Alba + Target Tether!)
    if (hasEcho() && !state.dead) {
      const chx = wxToSx(chispa.x), chy = wyToSy(chispa.y);
      // Pulsing golden targeting arc & reticle when a Seal, Valve, Spider, Vine or Wisp is in range!
      if (chispa.hintTarget && chispa.cd <= 0 && chispa.mode !== 'dart') {
        const tx = wxToSx(chispa.hintTarget.x), ty = wyToSy(chispa.hintTarget.y);
        if (tx > -40 && tx < VW + 40) {
          const pulseA = 0.34 + Math.sin(state.time * 6) * 0.16;
          ctx.save();
          ctx.setLineDash([4, 6]);
          ctx.strokeStyle = `rgba(255,240,175,${pulseA})`; ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(chx, chy);
          ctx.quadraticCurveTo((chx + tx) * 0.5, Math.min(chy, ty) - 24, tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = `rgba(255,244,185,${pulseA + 0.28})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(tx, ty, 13 + Math.sin(state.time * 7) * 2.2, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
      // Rich golden comet stardust trail
      for (let i = 0; i < chispa.trail.length; i++) {
        const tr = chispa.trail[i], f = tr.life / tr.maxLife;
        ctx.fillStyle = `rgba(255,238,168,${f * 0.78})`;
        ctx.beginPath(); ctx.arc(wxToSx(tr.x), wyToSy(tr.y), 3.6 * f, 0, Math.PI * 2); ctx.fill();
      }
      stampGlow(chx, chy, chispa.pulseT > 0 ? 78 : 54, chispa.pulseT > 0 ? 0.94 : 0.78, 'gold', true);
      const wing = Math.sin(chispa.wingPh) * 6.5;
      // Lower butterfly wing pair (warm gold)
      ctx.fillStyle = 'rgba(255,220,132,0.82)';
      ctx.beginPath();
      ctx.ellipse(chx - 5.2, chy + 3.2 - wing * 0.2, 5.8, 3.0, 0.35 + wing * 0.05, 0, Math.PI * 2);
      ctx.ellipse(chx + 5.2, chy + 3.2 - wing * 0.2, 5.8, 3.0, -0.35 - wing * 0.05, 0, Math.PI * 2);
      ctx.fill();
      // Upper luminous wing pair (pale gold-white)
      ctx.fillStyle = 'rgba(255,248,210,0.95)';
      ctx.beginPath();
      ctx.ellipse(chx - 7.4, chy - 2.2 - wing * 0.35, 8.6, 4.2, -0.45 + wing * 0.08, 0, Math.PI * 2);
      ctx.ellipse(chx + 7.4, chy - 2.2 - wing * 0.35, 8.6, 4.2, 0.45 - wing * 0.08, 0, Math.PI * 2);
      ctx.fill();
      // Delicate glowing antennae
      ctx.strokeStyle = 'rgba(255,246,205,0.82)'; ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(chx - 1.5, chy - 4); ctx.quadraticCurveTo(chx - 4, chy - 11, chx - 6, chy - 12);
      ctx.moveTo(chx + 1.5, chy - 4); ctx.quadraticCurveTo(chx + 4, chy - 11, chx + 6, chy - 12);
      ctx.stroke();
      // Warm gold body + pure white star core
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath(); ctx.arc(chx, chy, 5.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(chx, chy, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    // Rising Dark Water Set-Piece (Ominous ink tide with ghostly silver crest!)
    if (cur.risingWater && cur.risingWater.active) {
      const wy = wyToSy(cur.risingWater.y);
      ctx.fillStyle = 'rgba(3,7,14,0.88)';
      ctx.beginPath();
      ctx.moveTo(-20, VH + 40);
      for (let x = -20; x <= VW + 20; x += 24) {
        const wave = Math.sin(state.time * 4.2 + (x + state.camX) * 0.032) * 3.5;
        ctx.lineTo(x, wy + wave);
      }
      ctx.lineTo(VW + 20, VH + 40); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(210,235,255,0.62)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -20; x <= VW + 20; x += 24) {
        const wave = Math.sin(state.time * 4.2 + (x + state.camX) * 0.032) * 3.5;
        if (x === -20) ctx.moveTo(x, wy + wave); else ctx.lineTo(x, wy + wave);
      }
      ctx.stroke();
    }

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

    // Batched Weather Overlays + Platform Rain Splashes + Wind Gust Streaks
    if (th === 'rain' || th === 'storm') {
      const slant = (th === 'storm' ? 0.34 : 0.22) + Math.abs(state.windForce) * 0.0055;
      ctx.strokeStyle = th === 'storm' ? 'rgba(225,238,255,0.44)' : 'rgba(215,230,248,0.32)';
      ctx.lineWidth = th === 'storm' ? 1.35 : 1.1;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.len * slant, r.y + r.len);
      }
      ctx.stroke();
      if (state.rainSplashes.length) {
        ctx.strokeStyle = 'rgba(225,240,255,0.52)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        for (let i = 0; i < state.rainSplashes.length; i++) {
          const sp = state.rainSplashes[i];
          const p = 1 - sp.life / sp.maxLife;
          const sx = wxToSx(sp.wx), sy = wyToSy(sp.y);
          const dx = sp.spread * p, dy = Math.sin(p * Math.PI) * 5.5;
          ctx.moveTo(sx, sy); ctx.lineTo(sx - dx, sy - dy);
          ctx.moveTo(sx, sy); ctx.lineTo(sx + dx, sy - dy);
        }
        ctx.stroke();
      }
    } else if (th === 'snow') {
      ctx.fillStyle = 'rgba(242,250,255,0.88)';
      ctx.beginPath();
      for (let i = 0; i < snowflakes.length; i++) {
        const s = snowflakes[i];
        ctx.moveTo(s.x + s.r, s.y); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Dynamic Wind Gust Streaks when Storm / Snow gusts blow!
    if (Math.abs(state.windForce) > 14) {
      const wa = Math.min(0.45, Math.abs(state.windForce) * 0.0055);
      ctx.strokeStyle = th === 'snow' ? `rgba(228,244,255,${wa})` : `rgba(200,224,248,${wa})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const wy = 90 + ((k * 73 + Math.floor(state.time * 40)) % Math.max(120, GROUND_Y - 40));
        const wx = VW - (((state.time * 420 + k * 143) % (VW + 160)) - 80);
        const len = 36 + (k % 3) * 22;
        ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx - len * 0.5, wy - 4, wx - len, wy + 2);
      }
      ctx.stroke();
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

    // Real-Time 1/4-Res Dynamic Lightmap (lanterns, Noctis eyes, searchlights & electric arcs cut the dark!)
    renderDynamicLightmap(th);

    // Undo dynamic zoom before screen-space vignette, film grain & flashes
    if (Math.abs(state.camZoom - 1) > 0.002) {
      ctx.translate(VW * 0.5, GROUND_Y * 0.72);
      ctx.scale(1 / state.camZoom, 1 / state.camZoom);
      ctx.translate(-VW * 0.5, -GROUND_Y * 0.72);
    }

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
