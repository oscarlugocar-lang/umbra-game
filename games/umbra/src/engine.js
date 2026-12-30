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
  // PERSISTENT SAVE SYSTEM (localStorage — never loses chapter or checkpoint!)
  // =========================================================================
  const SAVE_KEY = 'umbra_save_v8';
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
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

  const skyCache = document.createElement('canvas');
  const vigCache = document.createElement('canvas');
  let cachedSkyKey = '';

  function rebuildStaticCaches(skyTone) {
    const key = `${Math.round(VH)}_${skyTone.join('_')}`;
    if (key === cachedSkyKey) return;
    cachedSkyKey = key;

    skyCache.width = VW; skyCache.height = Math.ceil(VH);
    const sc = skyCache.getContext('2d');
    const [s0, s1, s2, s3] = skyTone;
    const sg = sc.createLinearGradient(0, 0, 0, GROUND_Y + 60);
    sg.addColorStop(0, `rgb(${s0},${s0},${s0})`);
    sg.addColorStop(0.36, `rgb(${s1},${s1},${s1})`);
    sg.addColorStop(0.76, `rgb(${s2},${s2},${s2})`);
    sg.addColorStop(1, `rgb(${s3},${s3},${s3})`);
    sc.fillStyle = sg; sc.fillRect(0, 0, VW, skyCache.height);

    const mg = sc.createLinearGradient(0, GROUND_Y - 190, 0, GROUND_Y + 80);
    mg.addColorStop(0, 'rgba(225,225,225,0)');
    mg.addColorStop(0.62, 'rgba(235,235,235,0.34)');
    mg.addColorStop(0.75, 'rgba(246,246,246,0.44)');
    mg.addColorStop(1, 'rgba(225,225,225,0)');
    sc.fillStyle = mg; sc.fillRect(0, GROUND_Y - 190, VW, 270);

    vigCache.width = VW; vigCache.height = Math.ceil(VH);
    const vc = vigCache.getContext('2d');
    const vg = vc.createRadialGradient(VW * 0.5, GROUND_Y * 0.62, VW * 0.28, VW * 0.5, VH * 0.48, VH * 0.68);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.82)');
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
  // PROCEDURAL WEB AUDIO (Dynamic Biome Ambience + Thunder + Spring + Ending)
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
      this.bedGain.gain.value = this.muted ? 0 : 0.06;
      src.connect(this.bedFilter); this.bedFilter.connect(this.bedGain); this.bedGain.connect(c.destination);
      src.start();
      const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.value = 52;
      const dg = c.createGain(); dg.gain.value = 0.045;
      osc.connect(dg); dg.connect(this.bedGain); osc.start();
    },
    setWeather(w) {
      if (!this.bedFilter || !this.ctx) return;
      const map = { rain: 740, storm: 1120, snow: 240, ash: 195, industrial: 235, spider: 115, mist: 165, lunar: 180, eclipse: 150 };
      this.bedFilter.frequency.setTargetAtTime(map[w] || 165, this.ctx.currentTime, 0.5);
    },
    setMuted(m) {
      this.muted = m;
      if (this.bedGain && this.ctx) this.bedGain.gain.setTargetAtTime(m ? 0 : 0.06, this.ctx.currentTime, 0.06);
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
    jump()    { this.tone('sine', 180, 350, 0.12, 0.065); },
    spring()  { this.tone('sine', 155, 520, 0.22, 0.095); },
    scrape()  { this.tone('triangle', 84 + Math.random()*16, 44, 0.06, 0.024); },
    click()   { this.tone('triangle', 340, 580, 0.14, 0.085); },
    tick()    { this.tone('square', 680, 420, 0.035, 0.04); },
    slam()    { this.tone('sawtooth', 62, 26, 0.28, 0.15); },
    thunder() { this.tone('sawtooth', 46, 22, 0.85, 0.16); },
    rumble()  { this.tone('sawtooth', 54, 30, 0.4, 0.13); },
    crow()    { this.tone('sawtooth', 510, 330, 0.13, 0.032); },
    meow()    { this.tone('sine', 640, 880, 0.14, 0.05); setTimeout(() => this.tone('sine', 860, 540, 0.18, 0.045), 110); },
    spider()  { this.tone('sawtooth', 260, 72, 0.16, 0.11); },
    snap()    { this.tone('sawtooth', 580, 44, 0.21, 0.19); },
    shard()   {
      if (this.muted || !this.ctx) return;
      [587.33, 880, 1174.66].forEach((f, i) => setTimeout(() => this.tone('sine', f, f * 1.004, 0.55, 0.055), i * 75));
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

  // Deterministic parallax props + weather particles
  function mulberry32(a) {
    return () => {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(551092);
  const bgClouds  = Array.from({ length: 5 },  (_, i) => ({ x: i * 195, y: 72 + rng() * 130, w: 220 + rng() * 110, h: 52 + rng() * 34, spd: 5 + rng() * 6 }));
  const farHills  = Array.from({ length: 28 }, (_, i) => ({ x: i * 155 - 60, h: 72 + rng() * 90 }));
  const farTrees  = Array.from({ length: 34 }, (_, i) => ({ x: i * 115 + rng() * 45, w: 18 + rng() * 30, lean: (rng() - 0.5) * 28 }));
  const midTrees  = Array.from({ length: 30 }, (_, i) => ({ x: i * 165 + rng() * 55, w: 28 + rng() * 46, lean: (rng() - 0.5) * 42, br: 2 + Math.floor(rng() * 2) }));
  const fgTrees   = Array.from({ length: 18 }, (_, i) => ({ x: i * 390 + rng() * 140, w: 58 + rng() * 54 }));
  const motes     = Array.from({ length: 36 }, () => ({ x: rng() * VW, y: rng() * 620, r: 1.0 + rng() * 1.8, vx: -9 - rng() * 10, vy: -4 + rng() * 8, a: 0.18 + rng() * 0.38 }));
  const raindrops = Array.from({ length: 68 }, () => ({ x: rng() * VW, y: rng() * 680, len: 11 + rng() * 13, spd: 460 + rng() * 170 }));
  const snowflakes= Array.from({ length: 48 }, () => ({ x: rng() * VW, y: rng() * 660, r: 1.1 + rng() * 2.1, vx: -14 - rng() * 18, vy: 32 + rng() * 36, ph: rng() * 6.28 }));
  const stars     = Array.from({ length: 50 }, () => ({ x: rng() * VW, y: rng() * 360, r: 0.8 + rng() * 1.5, ph: rng() * 6.28 }));

  // Live Runtime State
  const state = {
    started: false, won: false, endingStage: 0, endingTimer: 0,
    dead: false, deathTimer: 0, transitioning: false, transTimer: 0,
    deaths: save.deaths || 0, chIdx: save.chIdx || 0, cpIdx: save.cpIdx || 0,
    zoneIdx: 0, activeWeather: 'mist', lightning: 0, nextLightning: 4.5,
    time: 0, camX: 0, camY: 0, shake: 0, fade: 0, cueTimer: 0,
    whisperTimer: 0, eclipseClear: 0,
    particles: [], ripples: []
  };

  let cur = null;

  const cat = {
    x: 92, yBottom: 2, w: 30, h: 24,
    vx: 0, vy: 0, facing: 1,
    grounded: false, coyote: 0, jumpBuffer: 0,
    pushing: false, grabbing: null, nearCrate: null,
    runPhase: 0, stepTimer: 0, blinkTimer: 2.5, blink: false,
    earTwitch: 0, squashX: 1, squashY: 1, onLift: null, onHLift: null
  };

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

  function updateHudCounters() {
    const ch = CHAPTERS[state.chIdx];
    const zName = (ch.zones && ch.zones[state.zoneIdx]) ? `Z${state.zoneIdx + 1}` : '';
    document.getElementById('hud-chapter').textContent = `${ch.roman} · ${ch.shortTitle.replace(/^[IVX]+\s*·\s*/, '')} ${zName}`.trim();
    document.getElementById('hud-shards').textContent = `✦ ${countChapterShards(state.chIdx)}/3`;
    document.getElementById('hud-deaths').textContent = `☠ ${state.deaths}`;
  }

  function updateProgressTicks() {
    const bar = document.getElementById('prog-bar');
    if (!bar || !cur) return;
    bar.querySelectorAll('.prog-cp').forEach(el => el.remove());
    const maxW = Math.max(1, cur.def.worldW - 140);
    cur.checkpoints.forEach((cp, i) => {
      if (i === 0) return;
      const dot = document.createElement('div');
      dot.className = 'prog-cp' + (cp.lit ? ' lit' : '');
      dot.style.left = Math.max(4, Math.min(96, (cp.x / maxW) * 100)) + '%';
      bar.appendChild(dot);
    });
  }

  function refreshStartScreenButtons() {
    const startBtn = document.getElementById('btn-start');
    const newBtn = document.getElementById('btn-new-game');
    if (save.startedBefore && (save.chIdx > 0 || save.cpIdx > 0)) {
      const ch = CHAPTERS[save.chIdx];
      startBtn.textContent = `Continuar · Cap. ${ch.roman} (P${save.cpIdx + 1})`;
      newBtn.style.display = 'inline-block';
    } else {
      startBtn.textContent = 'Comenzar historia';
      newBtn.style.display = 'none';
    }
  }

  function buildChapterUI() {
    const menu = document.getElementById('chapter-menu');
    const pills = document.getElementById('start-chapters');
    menu.innerHTML = ''; pills.innerHTML = '';

    // Drawer header with "Reiniciar capítulo desde inicio" button
    const head = document.createElement('div');
    head.className = 'ch-header';
    head.innerHTML = `<span>✦ ${countTotalShards()}/30 LUZ</span>`;
    const rbtn = document.createElement('button');
    rbtn.className = 'ch-reset-btn';
    rbtn.textContent = 'Reiniciar cap.';
    rbtn.onclick = () => {
      Audio.init(); menu.classList.remove('open');
      save.cpIdx = 0; persistSave();
      loadChapter(state.chIdx, 0, true);
    };
    head.appendChild(rbtn);
    menu.appendChild(head);

    CHAPTERS.forEach((ch, idx) => {
      const sh = countChapterShards(idx);
      const done = !!save.completed[idx];
      const btn = document.createElement('button');
      btn.className = 'ch-item' + (idx === state.chIdx ? ' active' : '');
      btn.innerHTML = `<span>${ch.roman} · ${ch.name}</span><span class="meta">✦${sh}/3 ${done ? '✓' : (idx === state.chIdx ? '●' : '')}</span>`;
      btn.onclick = () => {
        Audio.init(); menu.classList.remove('open');
        state.started = true; state.won = false; state.endingStage = 0;
        save.startedBefore = true; save.chIdx = idx; save.cpIdx = 0; persistSave();
        document.getElementById('start-overlay').classList.add('hidden');
        document.getElementById('ending-card').classList.remove('show');
        document.getElementById('hud-top').classList.remove('faded');
        document.getElementById('prog-bar').classList.remove('faded');
        document.getElementById('controls').classList.remove('hidden');
        loadChapter(idx, 0, true);
      };
      menu.appendChild(btn);

      const p = document.createElement('button');
      p.className = 'sc-pill' + (done ? ' done' : '');
      p.textContent = ch.roman; p.title = ch.name;
      p.onclick = () => {
        Audio.init(); state.started = true; state.won = false; state.endingStage = 0;
        save.startedBefore = true; save.chIdx = idx; save.cpIdx = 0; persistSave();
        document.getElementById('start-overlay').classList.add('hidden');
        document.getElementById('ending-card').classList.remove('show');
        document.getElementById('hud-top').classList.remove('faded');
        document.getElementById('prog-bar').classList.remove('faded');
        document.getElementById('controls').classList.remove('hidden');
        loadChapter(idx, 0, true);
      };
      pills.appendChild(p);
    });
    refreshStartScreenButtons();
  }

  function getZoneIndexForX(def, wx) {
    if (!def.zones || !def.zones.length) return 0;
    let zi = 0;
    for (let i = 0; i < def.zones.length; i++) {
      if (wx >= def.zones[i].startX) zi = i;
    }
    return zi;
  }

  function loadChapter(idx, checkpointIdx = 0, announce = true) {
    state.chIdx = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
    const def = CHAPTERS[state.chIdx];
    const cps = def.checkpoints && def.checkpoints.length ? def.checkpoints : [def.spawn];
    state.cpIdx = Math.max(0, Math.min(cps.length - 1, checkpointIdx));
    save.chIdx = state.chIdx; save.cpIdx = state.cpIdx; save.deaths = state.deaths;
    persistSave();

    const sp = cps[state.cpIdx];
    state.zoneIdx = getZoneIndexForX(def, sp.x);
    const activeZone = (def.zones && def.zones[state.zoneIdx]) || { weather: def.weather, skyTone: def.skyTone, name: def.name };
    state.activeWeather = activeZone.weather || def.weather;
    rebuildStaticCaches(activeZone.skyTone || def.skyTone);

    cur = {
      def,
      checkpoints: cps.map((c, i) => ({ ...c, lit: i <= state.cpIdx })),
      solids: def.solids.map(s => ({ ...s })),
      crates: (def.crates || []).map(c => ({ ...c, vx: 0, vy: 0, floating: false, onLift: null, onHLift: null })),
      traps: (def.traps || []).map(t => ({ ...t, snapped: false, disarmed: false })),
      boulders: (def.boulders || []).map(b => ({ ...b, state: 'hanging', vx: 0, vy: 0, rot: 0 })),
      crushers: (def.crushers || []).map(cr => ({ ...cr, yBottom: cr.baseY + cr.liftH, prevY: cr.baseY + cr.liftH, slammed: false })),
      waters: (def.waters || []).map(w => ({ ...w })),
      bridges: (def.bridges || []).map(b => ({ ...b, state: 'idle', timer: 0, vy: 0, shake: 0 })),
      lifts: (def.lifts || []).map(l => ({ ...l, yTop: l.minY, dir: 1, pause: 0.4, dy: 0 })),
      hLifts: (def.hLifts || []).map(l => ({ ...l, x: l.minX, dir: 1, pause: 0.5, dx: 0 })),
      springs: (def.springs || []).map(spg => ({ ...spg, squash: 0 })),
      icicles: (def.icicles || []).map(ic => ({ ...ic, y: ic.topY, state: 'hanging', timer: 0, vy: 0 })),
      saws: (def.saws || []).map(s => ({ ...s })),
      spiders: (def.spiders || []).map(sp2 => ({ ...sp2, state: 'idle', timer: 0, tipY: sp2.baseY + 200 })),
      plates: (def.plates || []).map(p => ({ ...p, pressed: false, wasPressed: false, latched: false, timer: 0, tickAcc: 0 })),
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
    cat.onLift = null; cat.onHLift = null; cat.grabbing = null; cat.nearCrate = null;
    state.dead = false; state.deathTimer = 0;
    state.transitioning = false; state.transTimer = 0;
    state.won = false; state.endingStage = 0; state.endingTimer = 0; state.eclipseClear = 0;
    state.fade = 0.85; state.lightning = 0;
    state.particles = []; state.ripples = [];
    document.getElementById('whisper-box').classList.remove('show');
    state.camX = Math.max(0, Math.min(def.worldW - VW, cat.x - VW * 0.44));
    state.camY = Math.max(0, cat.yBottom - 45) * 0.65;
    Audio.setWeather(state.activeWeather);
    updateHudCounters();
    updateProgressTicks();
    buildChapterUI();
    if (announce && state.started) showCue(def.num, def.name, def.story);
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

  const jumpTouchIds = new Set();
  function fireJumpVisual(on) { jumpPad.classList.toggle('active', on); }
  jumpPad.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation(); lastTouchTs = Date.now(); Audio.init();
    document.getElementById('chapter-menu').classList.remove('open');
    for (let i = 0; i < e.changedTouches.length; i++) jumpTouchIds.add(e.changedTouches[i].identifier);
    fireJumpVisual(true); cat.jumpBuffer = 0.16;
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
    fireJumpVisual(true); cat.jumpBuffer = 0.16;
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
    if (!e.repeat && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) cat.jumpBuffer = 0.16;
    if (!e.repeat && e.code === 'KeyR' && state.started && !state.won) loadChapter(state.chIdx, state.cpIdx, false);
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.keyLeft = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.keyRight = false;
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.keyGrab = false;
  });

  document.getElementById('btn-chapters').onclick = () => document.getElementById('chapter-menu').classList.toggle('open');
  document.getElementById('btn-mute').onclick = e => { Audio.init(); Audio.setMuted(!Audio.muted); e.target.textContent = Audio.muted ? '🔇' : '🔊'; };
  // Restart respawns at LATEST CHECKPOINT (never back to start of chapter!)
  document.getElementById('btn-restart').onclick = () => { Audio.init(); if (state.started && !state.won) loadChapter(state.chIdx, state.cpIdx, false); };
  document.getElementById('btn-start').onclick = () => {
    Audio.init(); state.started = true; save.startedBefore = true; persistSave();
    document.getElementById('start-overlay').classList.add('hidden');
    document.getElementById('controls').classList.remove('hidden');
    showCue(cur.def.num, cur.def.name, cur.def.story);
  };
  document.getElementById('btn-new-game').onclick = () => {
    Audio.init(); state.started = true; state.deaths = 0;
    save.chIdx = 0; save.cpIdx = 0; save.deaths = 0; save.startedBefore = true; persistSave();
    document.getElementById('start-overlay').classList.add('hidden');
    document.getElementById('controls').classList.remove('hidden');
    loadChapter(0, 0, true);
  };
  document.getElementById('btn-replay').onclick = () => {
    Audio.init(); state.won = false; state.deaths = 0;
    save.chIdx = 0; save.cpIdx = 0; save.deaths = 0; persistSave();
    document.getElementById('ending-card').classList.remove('show');
    document.getElementById('hud-top').classList.remove('faded');
    document.getElementById('prog-bar').classList.remove('faded');
    document.getElementById('controls').classList.remove('hidden');
    loadChapter(0, 0, true);
  };
  document.getElementById('btn-end-chapters').onclick = () => {
    document.getElementById('hud-top').classList.remove('faded');
    document.getElementById('chapter-menu').classList.add('open');
  };

  function spawnParticles(wx, y, count, color, speed = 135, life = 0.5) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length > 90) state.particles.shift();
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.8) * speed;
      state.particles.push({ wx, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s + 70, r: 1.3 + Math.random()*2.3, life, maxLife: life, color });
    }
  }
  function spawnRipple(wx, y) {
    if (state.ripples.length > 14) state.ripples.shift();
    state.ripples.push({ wx, y, r: 2, maxR: 22 + Math.random() * 12, a: 0.7 });
  }
  function killCat(drown = false) {
    if (state.dead || state.won || state.transitioning) return;
    state.dead = true; state.deathTimer = 0.58;
    state.deaths++; save.deaths = state.deaths; persistSave();
    state.shake = drown ? 6 : 14;
    updateHudCounters();
    if (drown) {
      Audio.splash();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + 12, 16, 'rgba(235,235,235,0.75)', 135, 0.55);
      spawnRipple(cat.x + cat.w/2, cat.yBottom + 8);
    } else {
      Audio.snap();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + cat.h/2, 20, '#050505', 195, 0.65);
      spawnParticles(cat.x + cat.w/2, cat.yBottom + cat.h/2, 9, '#ffffff', 160, 0.38);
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
    cur.lifts.forEach(l => arr.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isLift: true, ref: l }));
    cur.hLifts.forEach(l => arr.push({ x: l.x, yBottom: l.yTop - l.h, w: l.w, h: l.h, isHLift: true, ref: l }));
    cur.gates.forEach(g => {
      if (g.openAmt < 0.78) arr.push({ x: g.x, yBottom: g.yBottom + g.openAmt * 98, w: g.w, h: g.h });
    });
    cur.crates.forEach(c => { if (c !== excludeCrate) arr.push(c); });
    return arr;
  }

  // =========================================================================
  // FIXED-TIMESTEP PHYSICS, BIOME SWITCHING & STORY ENGINE (1/60s)
  // =========================================================================
  const FIXED_DT = 1 / 60;
  function step(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.lightning > 0) state.lightning = Math.max(0, state.lightning - dt * 2.8);
    if (state.fade > 0 && !state.transitioning) state.fade = Math.max(0, state.fade - dt * 1.85);
    if (state.cueTimer > 0) {
      state.cueTimer -= dt;
      if (state.cueTimer <= 0) document.getElementById('chapter-cue').classList.remove('show');
    }
    if (state.whisperTimer > 0) {
      state.whisperTimer -= dt;
      if (state.whisperTimer <= 0) document.getElementById('whisper-box').classList.remove('show');
    }

    // Dynamic Biome Weather Particles (Clouds, Rain, Storm Lightning, Snow, Spores)
    bgClouds.forEach(c => { c.x += c.spd * dt; if (c.x > VW + 180) c.x = -180; });
    motes.forEach(m => {
      const up = (state.activeWeather === 'lunar' || state.activeWeather === 'eclipse' || state.won) ? -26 : m.vy;
      m.x += m.vx * dt; m.y += up * dt + Math.sin(state.time * 1.5 + m.x * 0.02) * 4 * dt;
      if (m.x < -10) m.x = VW + 10;
      if (m.y < -10) m.y = GROUND_Y + 20;
      if (m.y > GROUND_Y + 30) m.y = -10;
    });

    if (state.activeWeather === 'rain' || state.activeWeather === 'storm') {
      const slant = state.activeWeather === 'storm' ? 0.34 : 0.22;
      raindrops.forEach(r => {
        r.x -= r.spd * slant * dt; r.y += r.spd * dt;
        if (r.y > GROUND_Y - 4) { r.y = -20; r.x = Math.random() * (VW + 150); }
      });
      if (Math.random() < 0.24 && cur.puddles.length) {
        const pd = cur.puddles[Math.floor(Math.random() * cur.puddles.length)];
        spawnRipple(pd.x + Math.random() * pd.w, pd.y);
      }
      if (state.activeWeather === 'storm') {
        state.nextLightning -= dt;
        if (state.nextLightning <= 0) {
          state.lightning = 0.72;
          state.nextLightning = 4.2 + Math.random() * 5.2;
          if (state.started) Audio.thunder();
        }
      }
    } else if (state.activeWeather === 'snow') {
      snowflakes.forEach(s => {
        s.x += (s.vx + Math.sin(state.time * 1.8 + s.ph) * 14) * dt;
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
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt; if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.vy -= 520 * dt; p.wx += p.vx * dt; p.y += p.vy * dt;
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

    // PLAYABLE CINEMATIC FINALE (Chapter X)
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
        document.getElementById('ep-stats').textContent = `10 / 10 CAPÍTULOS · ✦ ${countTotalShards()}/30 · ☠ ${state.deaths}`;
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
      // ALWAYS respawn at latest lit checkpoint inside this chapter (NEVER start of chapter!)
      if (state.deathTimer <= 0) loadChapter(state.chIdx, state.cpIdx, false);
      return;
    }

    // LIVE MULTI-ZONE BIOME TRANSITIONS INSIDE EACH MAP!
    if (cur.def.zones && cur.def.zones.length > 1) {
      const newZi = getZoneIndexForX(cur.def, cat.x);
      if (newZi !== state.zoneIdx) {
        state.zoneIdx = newZi;
        const z = cur.def.zones[newZi];
        state.activeWeather = z.weather || cur.def.weather;
        rebuildStaticCaches(z.skyTone || cur.def.skyTone);
        Audio.setWeather(state.activeWeather);
        updateHudCounters();
        showWhisper(`— ${z.name} —`);
      }
    }

    // Update subtle chapter progress rail
    const pct = Math.max(0, Math.min(100, (cat.x / Math.max(1, cur.def.worldW - 140)) * 100));
    document.getElementById('prog-fill').style.width = pct + '%';

    // Memory Stones
    cur.memories.forEach(m => {
      if (!m.read && Math.hypot((cat.x + cat.w/2) - m.x, cat.yBottom - m.y) < 38) {
        m.read = true; Audio.memory();
        spawnParticles(m.x, m.y + 22, 12, '#ffffff', 90, 0.7);
        showWhisper(m.text);
      }
    });

    // Collectible Light Shards (3 per chapter = 30 total!)
    cur.shards.forEach(sh => {
      if (!sh.collected && Math.hypot((cat.x + cat.w/2) - sh.x, (cat.yBottom + cat.h/2) - sh.y) < 26) {
        sh.collected = true;
        save.shards[`${state.chIdx}_${sh.idx}`] = true;
        persistSave();
        Audio.shard();
        spawnParticles(sh.x, sh.y, 16, '#ffffff', 135, 0.65);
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

    // 1. Vertical Lifts & Horizontal Cable Gondolas (carry BOTH cat & crates!)
    cur.lifts.forEach(l => {
      l.dy = 0;
      if (l.pause > 0) { l.pause -= dt; return; }
      const prev = l.yTop;
      l.yTop += l.dir * l.speed * dt;
      if (l.yTop >= l.maxY) { l.yTop = l.maxY; l.dir = -1; l.pause = l.pauseDur || 1.0; }
      else if (l.yTop <= l.minY) { l.yTop = l.minY; l.dir = 1; l.pause = l.pauseDur || 1.0; }
      l.dy = l.yTop - prev;
    });
    cur.hLifts.forEach(l => {
      l.dx = 0;
      if (l.pause > 0) { l.pause -= dt; return; }
      const prev = l.x;
      l.x += l.dir * l.speed * dt;
      if (l.x >= l.maxX) { l.x = l.maxX; l.dir = -1; l.pause = l.pauseDur || 0.85; }
      else if (l.x <= l.minX) { l.x = l.minX; l.dir = 1; l.pause = l.pauseDur || 0.85; }
      l.dx = l.x - prev;
    });
    if (cat.onLift) cat.yBottom += cat.onLift.dy;
    if (cat.onHLift) cat.x += cat.onHLift.dx;
    cur.crates.forEach(c => {
      if (c.onLift) c.yBottom += c.onLift.dy;
      if (c.onHLift) c.x += c.onHLift.dx;
    });

    // 2. Bouncy Forest Mushrooms (Springs!)
    cur.springs.forEach(spg => {
      if (spg.squash > 0) spg.squash = Math.max(0, spg.squash - dt * 5);
      const sBox = { x: spg.x - 16, yBottom: spg.y, w: 32, h: 16 };
      if (cat.vy <= 40 && boxOverlap(cat, sBox)) {
        cat.vy = spg.power || 755;
        cat.grounded = false; cat.coyote = 0; cat.onLift = null; cat.onHLift = null;
        cat.squashX = 0.72; cat.squashY = 1.32;
        spg.squash = 1;
        Audio.spring();
        spawnParticles(spg.x, spg.y + 12, 10, '#ffffff', 120, 0.45);
      }
    });

    // 3. Falling Cave Stalactites (Icicles!)
    cur.icicles.forEach(ic => {
      if (ic.state === 'hanging') {
        if (Math.abs((cat.x + cat.w/2) - ic.x) < 86 && cat.yBottom < ic.topY) {
          ic.state = 'tremble'; ic.timer = 0.46; Audio.rumble();
        }
      } else if (ic.state === 'tremble') {
        ic.timer -= dt;
        if (Math.random() < 0.45) spawnParticles(ic.x + (Math.random()-0.5)*10, ic.y - 26, 1, 'rgba(220,220,220,0.6)', 40, 0.35);
        if (ic.timer <= 0) { ic.state = 'falling'; ic.vy = -120; }
      } else if (ic.state === 'falling') {
        ic.vy -= 1650 * dt; ic.y += ic.vy * dt;
        const icBox = { x: ic.x - 7, yBottom: ic.y - 28, w: 14, h: 28 };
        if (boxOverlap(cat, icBox)) { killCat(false); return; }
        if (ic.y - 28 <= ic.baseY) {
          ic.state = 'broken'; state.shake = 5; Audio.slam();
          spawnParticles(ic.x, ic.baseY + 4, 10, 'rgba(215,215,215,0.65)', 120, 0.4);
        }
      }
    });
    if (state.dead) return;

    // 4. Iron Crushers
    cur.crushers.forEach(cr => {
      cr.prevY = cr.yBottom;
      const cyc = ((state.time + cr.phase) % cr.period) / cr.period;
      if (cyc < 0.42) { cr.yBottom = cr.baseY + cr.liftH; cr.slammed = false; }
      else if (cyc < 0.52) { cr.yBottom = cr.baseY + cr.liftH - Math.sin(state.time * 70) * 2.5; }
      else if (cyc < 0.60) { const t = (cyc - 0.52) / 0.08; cr.yBottom = cr.baseY + cr.liftH * (1 - t * t); }
      else if (cyc < 0.76) {
        cr.yBottom = cr.baseY;
        if (!cr.slammed) {
          cr.slammed = true;
          if (Math.abs(cat.x - cr.x) < 280) { state.shake = 7; Audio.slam(); }
          spawnParticles(cr.x + cr.w * 0.5, cr.baseY + 3, 8, 'rgba(225,225,225,0.6)', 115, 0.35);
        }
      } else { const t = (cyc - 0.76) / 0.24; cr.yBottom = cr.baseY + cr.liftH * t; }
      if (boxOverlap(cat, { x: cr.x + 3, yBottom: cr.yBottom, w: cr.w - 6, h: 95 })) { killCat(false); return; }
    });
    if (state.dead) return;

    // 5. Canopy Spider Strikes
    cur.spiders.forEach(sp => {
      const dx = Math.abs((cat.x + cat.w * 0.5) - sp.x);
      if (sp.state === 'idle') {
        sp.tipY = sp.baseY + 195 + Math.sin(state.time * 2.5 + sp.x) * 6;
        if (dx < 82) { sp.state = 'telegraph'; sp.timer = 0.56; Audio.spider(); }
      } else if (sp.state === 'telegraph') {
        sp.timer -= dt; sp.tipY = sp.baseY + 185 + Math.sin(state.time * 68) * 5;
        if (sp.timer <= 0) sp.state = 'strike';
      } else if (sp.state === 'strike') {
        sp.tipY -= 980 * dt;
        if (sp.tipY <= sp.baseY) {
          sp.tipY = sp.baseY; sp.state = 'stuck'; sp.timer = 0.55;
          state.shake = 8; Audio.slam();
          spawnParticles(sp.x, sp.baseY + 4, 10, 'rgba(220,220,220,0.65)', 125, 0.38);
        }
      } else if (sp.state === 'stuck') {
        sp.timer -= dt; if (sp.timer <= 0) sp.state = 'retract';
      } else if (sp.state === 'retract') {
        sp.tipY += 290 * dt; if (sp.tipY >= sp.baseY + 195) { sp.state = 'cooldown'; sp.timer = 0.65; }
      } else if (sp.state === 'cooldown') {
        sp.timer -= dt; if (sp.timer <= 0) sp.state = 'idle';
      }
      if (sp.state === 'strike' || sp.state === 'stuck') {
        if (boxOverlap(cat, { x: sp.x - 7, yBottom: sp.tipY, w: 14, h: 180 })) { killCat(false); return; }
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
        if (vAligned && (leftGap < 14 || rightGap < 14)) {
          cat.nearCrate = { crate: c, side: leftGap < rightGap ? 'left' : 'right' };
          break;
        }
      }
    }
    grabPad.classList.toggle('near', !!cat.nearCrate);
    cat.grabbing = ((input.touchGrab || input.keyGrab) && !!cat.nearCrate) ? cat.nearCrate : null;

    // 7. Cat Movement & Jump
    const dir = input.touchDir !== 0 ? input.touchDir : ((input.keyRight ? 1 : 0) - (input.keyLeft ? 1 : 0));
    if (dir !== 0 && !cat.grabbing) cat.facing = dir;

    const maxSpeed = cat.grabbing ? 114 : 195;
    const accel = cat.grounded ? 2050 : 1320;
    const targetVx = dir * maxSpeed;
    if (cat.vx < targetVx) cat.vx = Math.min(targetVx, cat.vx + accel * dt);
    else if (cat.vx > targetVx) cat.vx = Math.max(targetVx, cat.vx - accel * dt);

    if (cat.jumpBuffer > 0) cat.jumpBuffer -= dt;
    if (cat.grounded) cat.coyote = 0.12;
    else if (cat.coyote > 0) cat.coyote -= dt;

    if (cat.jumpBuffer > 0 && cat.coyote > 0) {
      cat.vy = 560; cat.grounded = false; cat.onLift = null; cat.onHLift = null; cat.grabbing = null;
      cat.coyote = 0; cat.jumpBuffer = 0;
      cat.squashX = 0.82; cat.squashY = 1.22;
      Audio.jump();
      spawnParticles(cat.x + cat.w/2, cat.yBottom + 2, 5, 'rgba(230,230,230,0.58)', 70, 0.28);
      if (isInPuddle(cat.x + cat.w/2, cat.yBottom)) spawnRipple(cat.x + cat.w/2, cat.yBottom);
    }

    cat.vy = Math.max(cat.vy - 1480 * dt, -840);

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
      const c = cat.grabbing.crate, dx = dir * 114 * dt;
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
            c.vx = hitLeft ? 116 : -116; c.x += c.vx * dt;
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
        if ((s.isLift || s.isHLift) && stepDiff > 0 && stepDiff <= 10) {
          cat.yBottom = s.yBottom + s.h;
          if (s.isLift) cat.onLift = s.ref;
          if (s.isHLift) cat.onHLift = s.ref;
          return;
        }
        if (cat.vx > 0) cat.x = s.x - cat.w; else if (cat.vx < 0) cat.x = s.x + s.w;
        cat.vx = 0;
      }
    });

    // 9. Vertical Move
    const wasGrounded = cat.grounded;
    cat.grounded = false; cat.onLift = null; cat.onHLift = null;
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
          if (s.state === 'idle') { s.state = 'shaking'; s.timer = s.delay || 0.42; Audio.rumble(); }
          if (s.buoyant && s.floating) { s.vy = Math.min(s.vy, -75); spawnRipple(s.x + s.w/2, -14); }
        } else { cat.yBottom = s.yBottom - cat.h; cat.vy = 0; }
      }
    });
    // Ensure flush lifts/gondolas attach reliably even when level with ground floor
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

    // 10. Crate Physics (Lifts + Water Buoyancy + Disarm Bear Traps)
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
            if (prevVy < -260) { state.shake = 10; Audio.slam(); spawnParticles(c.x + c.w/2, c.yBottom + 2, 12, 'rgba(225,225,225,0.65)', 130, 0.45); }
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
          tr.snapped = true; tr.disarmed = true; Audio.snap(); state.shake = 6;
          spawnParticles(tr.x + tr.w/2, tr.yBottom + 8, 10, '#ffffff', 130, 0.35);
        }
      });
    });

    // 11. Rolling Boulders
    cur.boulders.forEach(b => {
      if (b.state === 'hanging') {
        if (cat.x > b.triggerX) { b.state = 'falling'; b.vy = -120; Audio.rumble(); }
      } else if (b.state === 'falling') {
        b.vy -= 1480 * dt; b.y += b.vy * dt;
        const floorY = b.floorY || 0;
        if (b.y <= floorY + b.r) {
          b.y = floorY + b.r; b.vy = 0; b.state = 'rolling'; b.vx = b.dir * b.speed;
          state.shake = 10; Audio.slam();
          spawnParticles(b.x, floorY + 4, 14, 'rgba(225,225,225,0.65)', 140, 0.45);
        }
      } else if (b.state === 'rolling') {
        b.x += b.vx * dt; b.rot += (b.vx / b.r) * dt;
        if (Math.random() < 0.3) spawnParticles(b.x, (b.floorY || 0) + 2, 1, 'rgba(210,210,210,0.45)', 55, 0.28);
        if ((b.dir < 0 && b.x <= b.stopX) || (b.dir > 0 && b.x >= b.stopX)) {
          b.state = 'broken'; state.shake = 8; Audio.slam();
          spawnParticles(b.x, b.y, 18, '#0c0c0c', 180, 0.55);
        }
      }
      if (b.state === 'falling' || b.state === 'rolling') {
        if (Math.hypot((cat.x + cat.w*0.5) - b.x, (cat.yBottom + cat.h*0.5) - b.y) < b.r + 7) { killCat(false); return; }
      }
    });
    if (state.dead) return;

    // 12. Crumbling Bridges
    cur.bridges.forEach(b => {
      if (b.state === 'shaking') {
        b.timer -= dt; b.shake = Math.sin(state.time * 62) * 2.8;
        if (Math.random() < 0.32) spawnParticles(b.x + Math.random()*b.w, b.yBottom, 1, 'rgba(195,195,195,0.55)', 35, 0.42);
        if (b.timer <= 0) { b.state = 'falling'; b.vy = -55; }
      } else if (b.state === 'falling') {
        b.vy -= 1250 * dt; b.yBottom += b.vy * dt;
        if (b.yBottom < -260) b.state = 'gone';
      }
    });

    // 13. Pressure Plates, Gates, & Chapter X Finale Cage Release!
    cur.plates.forEach(pl => {
      const zone = { x: pl.x, yBottom: pl.yBottom, w: pl.w, h: pl.h + 7 };
      const stepped = boxOverlap(cat, zone) || cur.crates.some(c => boxOverlap(c, zone));
      if (pl.timed > 0) {
        if (stepped) {
          if (pl.timer <= 0.1) { Audio.click(); spawnParticles(pl.x + pl.w/2, pl.yBottom + 6, 8, '#ffffff', 95, 0.38); }
          pl.timer = pl.timed;
        } else if (pl.timer > 0) {
          pl.timer = Math.max(0, pl.timer - dt); pl.tickAcc += dt;
          if (pl.tickAcc >= 0.48) { pl.tickAcc = 0; Audio.tick(); }
        }
        pl.pressed = pl.timer > 0;
      } else {
        if (pl.latch && stepped) pl.latched = true;
        pl.pressed = pl.latched || stepped;
        if (pl.pressed && !pl.wasPressed) {
          Audio.click(); spawnParticles(pl.x + pl.w/2, pl.yBottom + 6, 12, '#ffffff', 110, 0.45);
          if (pl.isCageRelease && cur.cage && !cur.cage.released) {
            cur.cage.released = true; state.shake = 10; Audio.rumble(); Audio.meow();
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
          else gt.openAmt = Math.max(0, gt.openAmt - dt * 3.5);
        } else {
          if (pl.pressed) gt.openAmt = Math.min(1, gt.openAmt + dt * 2.6);
          else gt.openAmt = Math.max(0, gt.openAmt - dt * 1.6);
        }
        if (gt.openAmt < 0.28 && Math.abs((cat.x + cat.w/2) - (gt.x + gt.w/2)) < 14 && cat.yBottom < gt.yBottom + 40 && cat.yBottom >= gt.yBottom - 10) {
          killCat(false); return;
        }
      }
    });
    if (state.dead) return;

    // 14. Chapter X Finale Cage Lowering & Reunion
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
              document.getElementById('prog-bar').classList.add('faded');
              document.getElementById('whisper-box').classList.remove('show');
              spawnParticles((cat.x + cg.albaX) * 0.5, 18, 24, '#ffffff', 120, 1.2);
              spawnRipple((cat.x + cg.albaX) * 0.5, 0);
              return;
            }
          }
        }
      }
    }

    // 15. Hazards: Traps, Saws, Deep Water, Abyss
    for (const tr of cur.traps) {
      if (!tr.snapped && !tr.disarmed && boxOverlap(cat, tr)) { tr.snapped = true; killCat(false); return; }
    }
    for (const s of cur.saws) {
      const bp = getSawPos(s);
      if (Math.hypot((cat.x + cat.w*0.5) - bp.x, (cat.yBottom + cat.h*0.5) - bp.y) < s.r + 7) { killCat(false); return; }
      if (Math.random() < 0.12) spawnParticles(bp.x, bp.y - s.r * 0.6, 1, 'rgba(255,255,255,0.65)', 55, 0.24);
    }
    for (const w of cur.waters) {
      if ((cat.x + cat.w * 0.5) > w.x + 4 && (cat.x + cat.w * 0.5) < w.x + w.w - 4 && cat.yBottom < w.lethalY) {
        killCat(true); return;
      }
    }
    if (cat.yBottom < -150) { killCat(false); return; }

    // 16. MULTI-CHECKPOINT LANTERNS (Saves immediately to localStorage!)
    cur.checkpoints.forEach((cp, idx) => {
      if (idx > state.cpIdx && cat.x >= cp.x - 20 && Math.abs(cat.yBottom - cp.y) < 55) {
        state.cpIdx = idx; cp.lit = true;
        save.cpIdx = idx; persistSave();
        updateProgressTicks();
        Audio.chime();
        spawnParticles(cp.x, cp.y + 42, 14, '#ffffff', 95, 0.55);
        showWhisper('✦ Punto de control guardado');
      }
    });

    // 17. Chapter Exit Lantern
    if (cur.def.exit) {
      const ex = cur.def.exit;
      if (Math.abs((cat.x + cat.w/2) - ex.x) < 34 && Math.abs(cat.yBottom - ex.y) < 52) {
        save.completed[state.chIdx] = true; persistSave();
        Audio.chime();
        state.transitioning = true; state.transTimer = 0.55;
        return;
      }
    }

    // 18. Footsteps & Camera
    cat.squashX += (1 - cat.squashX) * Math.min(1, dt * 14);
    cat.squashY += (1 - cat.squashY) * Math.min(1, dt * 14);
    if (cat.grounded && Math.abs(cat.vx) > 20) {
      cat.runPhase += dt * Math.abs(cat.vx) * 0.068;
      cat.stepTimer -= dt;
      if (cat.stepTimer <= 0) {
        if (isInPuddle(cat.x + cat.w/2, cat.yBottom)) { Audio.splash(); spawnRipple(cat.x + cat.w/2, cat.yBottom); }
        else Audio.step();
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
  // LOCKED 60FPS RENDERER
  // =========================================================================
  function wxToSx(wx) { return wx - state.camX; }
  function wyToSy(wy) { return GROUND_Y - (wy - state.camY); }

  function stampGlow(cx, cy, radius, alpha = 1) {
    if (cx + radius < 0 || cx - radius > VW || cy + radius < 0 || cy - radius > VH) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(glowSprite, cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.globalAlpha = 1;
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
      if (sx < -130 || sx > VW + 130) continue;
      if (pr.type === 'ruin') {
        ctx.fillStyle = 'rgba(12,12,12,0.85)'; ctx.fillRect(sx - 14, sy - pr.h, 28, pr.h);
        ctx.beginPath(); ctx.moveTo(sx - 14, sy - pr.h); ctx.lineTo(sx - 4, sy - pr.h - 14);
        ctx.lineTo(sx + 6, sy - pr.h - 4); ctx.lineTo(sx + 14, sy - pr.h - 10);
        ctx.lineTo(sx + 14, sy - pr.h); ctx.closePath(); ctx.fill();
      } else if (pr.type === 'arch') {
        ctx.strokeStyle = 'rgba(11,11,11,0.86)'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(sx - 34, sy); ctx.lineTo(sx - 34, sy - pr.h + 34);
        ctx.arc(sx, sy - pr.h + 34, 34, Math.PI, 0); ctx.lineTo(sx + 34, sy); ctx.stroke();
      } else if (pr.type === 'fence') {
        ctx.strokeStyle = 'rgba(10,10,10,0.88)'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) { const px = sx + k * (pr.w / 3); ctx.moveTo(px, sy); ctx.lineTo(px + ((k * 7) % 5) - 2, sy - 24); }
        ctx.moveTo(sx - 4, sy - 16); ctx.lineTo(sx + pr.w + 4, sy - 14); ctx.stroke();
      } else if (pr.type === 'gear') {
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(state.time * 0.45);
        ctx.strokeStyle = 'rgba(20,20,20,0.68)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, pr.r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * (pr.r + 9), Math.sin(a) * (pr.r + 9));
        }
        ctx.stroke(); ctx.restore();
      }
    }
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

    // Bonus Silver Starlight Aura unlocked at 15+ collected Light Shards!
    if (!isReflection && countTotalShards() >= 15) {
      stampGlow(cx, feetY - 14, 34, 0.24);
    }

    ctx.save(); ctx.translate(cx, feetY);
    if (isReflection) { ctx.scale(cat.facing * cat.squashX, -cat.squashY * 0.72); ctx.globalAlpha = 0.28; }
    else {
      ctx.scale(cat.facing * cat.squashX, cat.squashY);
      if (cat.grounded) { ctx.fillStyle = 'rgba(0,0,0,0.52)'; ctx.beginPath(); ctx.ellipse(0, 0.5, 16, 2.8, 0, 0, Math.PI * 2); ctx.fill(); }
    }

    const col = isReflection ? '#d0d0d0' : '#030303';
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round';
    ctx.lineWidth = 3.6;
    const tailWag = Math.sin(state.time * (moving ? 9 : 3.2)) * 5.2;
    ctx.beginPath(); ctx.moveTo(-11, -11 - bob);
    ctx.bezierCurveTo(-20, -14 - bob, -23, -26 - bob + tailWag * 0.5, -17 + tailWag * 0.6, -32 - bob); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-8, -9 - bob); ctx.lineTo(-9 - stride * 0.85, -1); ctx.moveTo(-5, -9 - bob); ctx.lineTo(-5 + stride * 0.7, -1);
    if (cat.pushing) { ctx.moveTo(8, -10 - bob); ctx.lineTo(15, -13 - bob); ctx.moveTo(6, -9 - bob); ctx.lineTo(10, -1); }
    else { ctx.moveTo(6, -9 - bob); ctx.lineTo(6 + stride * 0.9, -1); ctx.moveTo(9, -9 - bob); ctx.lineTo(9 - stride * 0.7, -1); }
    ctx.stroke();

    ctx.beginPath(); ctx.ellipse(-1, -12 - bob, 12.8, 7.0, cat.pushing ? -0.15 : 0, 0, Math.PI * 2); ctx.fill();
    const hx = 10, hy = -19 - bob;
    ctx.beginPath(); ctx.ellipse(hx, hy, 8.4, 7.3, 0, 0, Math.PI * 2); ctx.fill();
    const tw = cat.earTwitch * 2.4;
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 4); ctx.lineTo(hx - 8 - tw, hy - 14.5); ctx.lineTo(hx - 1, hy - 6);
    ctx.moveTo(hx + 0.5, hy - 6); ctx.lineTo(hx + 4 + tw * 0.5, hy - 15); ctx.lineTo(hx + 6.5, hy - 4); ctx.closePath(); ctx.fill();

    if (!isReflection) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(hx, hy, 8.4, -Math.PI * 0.72, -Math.PI * 0.08); ctx.stroke();
    }
    if (!cat.blink) {
      if (!isReflection) ctx.drawImage(glowSprite, hx - 7, hy - 11, 22, 22);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(hx + 1.8, hy - 0.8, 1.8, 2.35, -0.1, 0, Math.PI * 2); ctx.ellipse(hx + 5.7, hy - 0.8, 1.6, 2.25, 0.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function draw() {
    resize();
    const activeZone = (cur.def.zones && cur.def.zones[state.zoneIdx]) || cur.def;
    rebuildStaticCaches(activeZone.skyTone || cur.def.skyTone);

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

    // Storm Lightning Flash illuminates the silhouette sky!
    if (state.lightning > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${state.lightning * 0.58})`;
      ctx.fillRect(0, 0, VW, GROUND_Y + 20);
    }

    // Stars (visible in snow/lunar/eclipse clearing)
    const starVis = state.activeWeather === 'snow' ? 0.45 : state.eclipseClear;
    if (starVis > 0.02) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        ctx.globalAlpha = starVis * (0.35 + 0.55 * Math.abs(Math.sin(state.time * 1.8 + st.ph)));
        ctx.fillRect(st.x, st.y, st.r, st.r);
      }
      ctx.globalAlpha = 1;
    }

    // 2. Moon + Clouds
    const moonX = VW * 0.66 - state.camX * 0.025, moonY = GROUND_Y * 0.28;
    stampGlow(moonX, moonY, state.activeWeather === 'eclipse' ? 260 : 215, 0.68 + state.eclipseClear * 0.25);
    ctx.fillStyle = 'rgba(252,252,252,0.88)';
    ctx.beginPath(); ctx.arc(moonX, moonY, cur.def.moonSize, 0, Math.PI * 2); ctx.fill();
    if (state.activeWeather === 'eclipse' && state.eclipseClear < 0.98) {
      const slide = state.eclipseClear * cur.def.moonSize * 2.2;
      ctx.fillStyle = '#141414';
      ctx.beginPath(); ctx.arc(moonX - 10 - slide, moonY, cur.def.moonSize * 0.94, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < bgClouds.length; i++) {
      const cl = bgClouds[i];
      ctx.drawImage(cloudSprite, cl.x - cl.w * 0.5, cl.y - cl.h * 0.5, cl.w, cl.h);
    }

    // 3. Distant Hills, Far Pines, God Rays, Mid Trees, Props
    drawDistantHills();
    drawTrees(farTrees, 0.2, 'rgba(38,38,38,0.72)', false);

    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const rx = ((i * 255 + 85) - state.camX * 0.3) % 765;
      const dx = rx < -160 ? rx + 765 : rx;
      ctx.moveTo(dx, 0); ctx.lineTo(dx + 64, 0);
      ctx.lineTo(dx + 180, GROUND_Y + 40); ctx.lineTo(dx + 56, GROUND_Y + 40); ctx.closePath();
    }
    ctx.fill();

    drawTrees(midTrees, 0.45, 'rgba(15,15,15,0.88)', true);
    drawProps();

    // --- WORLD GEOMETRY ---

    // Memory Stones
    cur.memories.forEach(m => {
      const sx = wxToSx(m.x), sy = wyToSy(m.y);
      if (sx < -40 || sx > VW + 40) return;
      ctx.fillStyle = '#090909';
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy); ctx.lineTo(sx - 5, sy - 24); ctx.lineTo(sx, sy - 30);
      ctx.lineTo(sx + 5, sy - 24); ctx.lineTo(sx + 7, sy); ctx.closePath(); ctx.fill();
      stampGlow(sx, sy - 20, m.read ? 14 : 26, m.read ? 0.25 : 0.72);
      ctx.fillStyle = m.read ? 'rgba(255,255,255,0.4)' : '#ffffff';
      ctx.beginPath(); ctx.arc(sx, sy - 20, 2.3, 0, Math.PI * 2); ctx.fill();
    });

    // Multi-Checkpoint Lanterns (skip index 0 spawn lantern visually or show subtle unlit pole)
    cur.checkpoints.forEach((cp, i) => {
      if (i === 0) return;
      const sx = wxToSx(cp.x), sy = wyToSy(cp.y);
      if (sx < -90 || sx > VW + 90) return;
      ctx.strokeStyle = '#060606'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 54); ctx.stroke();
      stampGlow(sx, sy - 54, cp.lit ? 64 : 24, cp.lit ? 0.92 : 0.42);
      ctx.fillStyle = cp.lit ? '#ffffff' : 'rgba(220,220,220,0.55)';
      ctx.beginPath(); ctx.arc(sx, sy - 54, 4.2, 0, Math.PI * 2); ctx.fill();
    });

    // Chapter Exit Lantern
    if (cur.def.exit) {
      const ex = cur.def.exit, ax = wxToSx(ex.x), ay = wyToSy(ex.y);
      if (ax > -160 && ax < VW + 160) {
        stampGlow(ax, ay - 46, 112, 0.9);
        const sw = Math.sin(state.time * 2.1) * 3;
        ctx.strokeStyle = '#050505'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(ax - 16, ay); ctx.lineTo(ax - 16, ay - 76); ctx.lineTo(ax + 4, ay - 76); ctx.stroke();
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax + 4, ay - 76); ctx.lineTo(ax + 4 + sw, ay - 56); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ax + 4 + sw, ay - 51, 6.2, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Collectible Light Shards (floating glowing white diamonds!)
    cur.shards.forEach(sh => {
      if (sh.collected) return;
      const sx = wxToSx(sh.x), sy = wyToSy(sh.y + Math.sin(state.time * 3.2 + sh.x) * 5);
      if (sx < -40 || sx > VW + 40) return;
      stampGlow(sx, sy, 28, 0.78);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 5.5, sy);
      ctx.lineTo(sx, sy + 8); ctx.lineTo(sx - 5.5, sy);
      ctx.closePath(); ctx.fill();
    });

    // Deep Lethal Water
    cur.waters.forEach(w => {
      const wx = wxToSx(w.x), sy = wyToSy(w.surfaceY);
      if (wx + w.w < -20 || wx > VW + 20) return;
      ctx.fillStyle = 'rgba(4,4,4,0.88)'; ctx.fillRect(wx, sy, w.w, VH - sy + 40);
      ctx.strokeStyle = 'rgba(240,240,240,0.58)'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let x = 0; x <= w.w; x += 12) {
        const wy = sy + Math.sin(state.time * 3.2 + (w.x + x) * 0.08) * 1.6;
        if (x === 0) ctx.moveTo(wx + x, wy); else ctx.lineTo(wx + x, wy);
      }
      ctx.stroke();
    });

    // Solid Terrain + SINGLE BATCHED Grass Path
    const grassSegs = [];
    cur.solids.forEach(s => {
      const sx = wxToSx(s.x), syTop = wyToSy(s.yBottom + s.h);
      const isFloating = s.h < 60;
      const drawH = isFloating ? s.h : Math.max(s.h, VH - syTop + 140);
      if (sx + s.w < -25 || sx > VW + 25) return;
      ctx.fillStyle = '#050505'; ctx.fillRect(sx, syTop, s.w, drawH);
      if (s.w >= 50 && s.yBottom + s.h >= -10) {
        ctx.fillStyle = state.activeWeather === 'snow' ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.22)';
        ctx.fillRect(sx, syTop, s.w, state.activeWeather === 'snow' ? 3 : 2);
        const startBx = Math.max(s.x + 12, Math.floor((state.camX - 10) / 22) * 22);
        const endBx = Math.min(s.x + s.w - 12, state.camX + VW + 10);
        for (let bx = startBx; bx < endBx; bx += 22) {
          grassSegs.push(wxToSx(bx), syTop, 5 + ((bx * 13) % 7), Math.sin(state.time * 2.2 + bx * 0.06) * 2.5);
        }
      }
    });
    if (grassSegs.length) {
      ctx.strokeStyle = '#050505'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < grassSegs.length; i += 4) {
        ctx.moveTo(grassSegs[i], grassSegs[i+1] + 1);
        ctx.lineTo(grassSegs[i] + grassSegs[i+3], grassSegs[i+1] - grassSegs[i+2]);
      }
      ctx.stroke();
    }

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

    // Bouncy Forest Mushrooms (Springs)
    cur.springs.forEach(spg => {
      const sx = wxToSx(spg.x), sy = wyToSy(spg.y);
      if (sx < -40 || sx > VW + 40) return;
      const sq = spg.squash * 5;
      ctx.fillStyle = '#070707';
      ctx.fillRect(sx - 5, sy - 11 + sq, 10, 11 - sq);
      ctx.beginPath();
      ctx.ellipse(sx, sy - 12 + sq, 17 + sq * 0.8, 7 - sq * 0.4, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(sx, sy - 12 + sq, 16 + sq * 0.8, 6.5 - sq * 0.4, 0, Math.PI + 0.15, -0.15); ctx.stroke();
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

    // Horizontal Moving Cable Gondolas
    cur.hLifts.forEach(l => {
      const sx = wxToSx(l.x), syTop = wyToSy(l.yTop);
      const railY = syTop - 68;
      // Overhead cable rail spanning full travel range
      ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(wxToSx(l.minX), railY); ctx.lineTo(wxToSx(l.maxX + l.w), railY); ctx.stroke();
      if (sx + l.w < -40 || sx > VW + 40) return;
      // Hanging gondola rods + deck
      ctx.beginPath(); ctx.moveTo(sx + 12, railY); ctx.lineTo(sx + 12, syTop); ctx.moveTo(sx + l.w - 12, railY); ctx.lineTo(sx + l.w - 12, syTop); ctx.stroke();
      ctx.fillStyle = '#0a0a0a'; ctx.fillRect(sx, syTop, l.w, l.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.52)'; ctx.lineWidth = 1.8; ctx.strokeRect(sx + 1, syTop + 1, l.w - 2, l.h - 2);
    });

    // Falling Stalactites (Icicles)
    cur.icicles.forEach(ic => {
      const topSx = wxToSx(ic.x), topSy = wyToSy(ic.topY);
      if (topSx >= -36 && topSx <= VW + 36) {
        // Dark cave overhang anchor so stalactites hang from stone, not thin air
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
      ctx.fillStyle = '#070707'; ctx.strokeStyle = 'rgba(255,255,255,0.44)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx - 9, sy); ctx.lineTo(sx + 9, sy); ctx.lineTo(sx, sy + 28); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });

    // Iron Crushers
    cur.crushers.forEach(cr => {
      const sx = wxToSx(cr.x), syBot = wyToSy(cr.yBottom);
      if (sx + cr.w < -20 || sx > VW + 20) return;
      ctx.fillStyle = '#080808'; ctx.fillRect(sx + cr.w * 0.35, 0, cr.w * 0.3, syBot - 52);
      ctx.fillStyle = '#070707'; ctx.fillRect(sx, syBot - 56, cr.w, 56);
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1.6; ctx.strokeRect(sx + 1, syBot - 55, cr.w - 2, 54);
      ctx.fillStyle = 'rgba(255,255,255,0.58)'; ctx.fillRect(sx + 3, syBot - 3, cr.w - 6, 3);
    });

    // Canopy Spider Leg Strikes
    cur.spiders.forEach(sp => {
      const sx = wxToSx(sp.x), syTip = wyToSy(sp.tipY);
      if (sx < -60 || sx > VW + 60) return;
      ctx.strokeStyle = sp.state === 'telegraph' ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = sp.state === 'telegraph' ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, wyToSy(sp.baseY)); ctx.stroke();

      const kneeX = sx + 24, kneeY = syTip - 95;
      ctx.strokeStyle = '#030303'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 8.5;
      ctx.beginPath(); ctx.moveTo(sx - 12, -20); ctx.lineTo(kneeX, kneeY); ctx.stroke();
      ctx.fillStyle = '#030303';
      ctx.beginPath(); ctx.moveTo(kneeX - 5, kneeY); ctx.lineTo(kneeX + 5, kneeY); ctx.lineTo(sx, syTip); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(kneeX + 3, kneeY); ctx.lineTo(sx, syTip); ctx.stroke();
      if (sp.state === 'telegraph' || sp.state === 'strike') {
        const ey = Math.max(24, syTip - 165);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 8, ey, 3, 3); ctx.fillRect(sx - 2, ey + 2, 3, 3); ctx.fillRect(sx + 4, ey, 3, 3);
      }
    });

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

    // Chapter X Finale Cage & Alba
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

    // Crates
    cur.crates.forEach(c => {
      const sx = wxToSx(c.x), sy = wyToSy(c.yBottom + c.h);
      if (sx + c.w < -20 || sx > VW + 20) return;
      ctx.fillStyle = '#0e0e0e'; ctx.fillRect(sx, sy, c.w, c.h);
      ctx.strokeStyle = c.buoyant ? 'rgba(255,255,255,0.62)' : 'rgba(245,245,245,0.46)';
      ctx.lineWidth = 1.8; ctx.strokeRect(sx + 1, sy + 1, c.w - 2, c.h - 2);
      ctx.beginPath(); ctx.moveTo(sx + 5, sy + 5); ctx.lineTo(sx + c.w - 5, sy + c.h - 5); ctx.moveTo(sx + c.w - 5, sy + 5); ctx.lineTo(sx + 5, sy + c.h - 5); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(sx + 4, sy + 4, 2.5, 2.5); ctx.fillRect(sx + c.w - 6, sy + 4, 2.5, 2.5);
      ctx.fillRect(sx + 4, sy + c.h - 6, 2.5, 2.5); ctx.fillRect(sx + c.w - 6, sy + c.h - 6, 2.5, 2.5);
    });

    // Boulders
    cur.boulders.forEach(b => {
      if (b.state === 'broken') return;
      const sx = wxToSx(b.x), cy = wyToSy(b.y);
      if (sx < -60 || sx > VW + 60) return;
      if (b.state === 'hanging') { ctx.strokeStyle = '#070707'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, cy); ctx.stroke(); }
      ctx.save(); ctx.translate(sx, cy); ctx.rotate(b.rot);
      ctx.fillStyle = '#080808'; ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-b.r * 0.6, -4); ctx.lineTo(b.r * 0.5, 6); ctx.stroke(); ctx.restore();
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
      ctx.save(); ctx.translate(bx, by); ctx.rotate(state.time * 9);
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

    // Shadow Cat Noctis!
    if (!state.dead) drawShadowCat(false, 0);

    // Particles
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(wxToSx(p.wx), wyToSy(p.y), p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Batched Weather Overlays (Rain / Storm / Snow / Spores)
    if (state.activeWeather === 'rain' || state.activeWeather === 'storm') {
      const slant = state.activeWeather === 'storm' ? 0.34 : 0.22;
      ctx.strokeStyle = state.activeWeather === 'storm' ? 'rgba(240,240,240,0.36)' : 'rgba(235,235,235,0.28)';
      ctx.lineWidth = state.activeWeather === 'storm' ? 1.3 : 1.1;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.len * slant, r.y + r.len);
      }
      ctx.stroke();
    } else if (state.activeWeather === 'snow') {
      ctx.fillStyle = 'rgba(252,252,252,0.72)';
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

    drawTrees(fgTrees, 1.38, 'rgba(3,3,3,0.9)', false);
    ctx.drawImage(vigCache, 0, 0);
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
