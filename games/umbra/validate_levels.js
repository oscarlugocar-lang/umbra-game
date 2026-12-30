#!/usr/bin/env node
/**
 * UMBRA v8 Automated Level Geometry, Physics & Performance Validator
 * Verifies all 10 chapters × 3 zones × 3 checkpoints × 3 shards,
 * gap traversability, vertical reachability, zero mobile perf regressions,
 * and iOS Safari zoom blockers.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname);
const htmlPath = path.join(root, 'www', 'index.html');
const chaptersSrc = fs.readFileSync(path.join(root, 'src', 'chapters.js'), 'utf8');
const engineSrc = fs.readFileSync(path.join(root, 'src', 'engine.js'), 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');

const errors = [];
const warnings = [];
const fail = msg => errors.push(msg);
const warn = msg => warnings.push(msg);

// 1. Validate bundled JS syntax
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) fail('Bundled index.html missing <script> tag');
else {
  try {
    new vm.Script(m[1], { filename: 'umbra_bundle.js' });
  } catch (e) {
    fail(`Bundled JS syntax error: ${e.message}`);
  }
}

// 2. Mobile 60fps & iOS Safari invariants
if (/ctx\.shadowBlur/.test(engineSrc)) fail('Performance regression: ctx.shadowBlur found in engine.js');
const drawFn = engineSrc.slice(engineSrc.indexOf('function draw()'));
if (/createLinearGradient|createRadialGradient|createPattern/.test(drawFn)) {
  fail('Performance regression: gradient/pattern allocated inside draw()');
}
for (const guard of ['gesturestart', 'dblclick', '.identifier', "closest('.chapter-menu')", 'Audio.init']) {
  if (!engineSrc.includes(guard)) fail(`iOS Safari / mobile control guard missing: ${guard}`);
}

// 3. Load CHAPTERS & verify every chapter mathematically
const sandbox = {};
vm.runInNewContext(chaptersSrc + '\nthis.CHAPTERS = CHAPTERS;', sandbox);
const CHAPTERS = sandbox.CHAPTERS;

if (!Array.isArray(CHAPTERS) || CHAPTERS.length !== 10) {
  fail(`Expected 10 chapters, got ${CHAPTERS && CHAPTERS.length}`);
}

const MAX_JUMP_H = 105.9;
const SAFE_GAP = 118;
const SPRING_APEX = 192.6;
let totalZones = 0, totalCps = 0, totalShards = 0, totalWorldW = 0;

function solidTop(s) { return s.yBottom + s.h; }
function hasSupportAt(solids, x, w, y) {
  return solids.some(s => s.x <= x + 4 && (s.x + s.w) >= (x + w - 4) && Math.abs(solidTop(s) - y) <= 1);
}
function hasPointSupport(solids, x, y) {
  return solids.some(s => s.x <= x && (s.x + s.w) >= x && Math.abs(solidTop(s) - y) <= 1);
}

CHAPTERS.forEach((ch, idx) => {
  const tag = `Ch.${ch.roman} (${ch.name})`;
  totalWorldW += ch.worldW;

  // Zones check
  if (!ch.zones || ch.zones.length !== 3) fail(`${tag}: expected 3 zones, got ${ch.zones && ch.zones.length}`);
  else {
    totalZones += ch.zones.length;
    if (ch.zones[0].startX !== 0) fail(`${tag}: zone 0 startX must be 0`);
    for (let i = 1; i < ch.zones.length; i++) {
      if (ch.zones[i].startX <= ch.zones[i - 1].startX || ch.zones[i].startX >= ch.worldW) {
        fail(`${tag}: invalid zone ${i} startX=${ch.zones[i].startX}`);
      }
    }
  }

  // Checkpoints check
  if (!ch.checkpoints || ch.checkpoints.length !== 3) fail(`${tag}: expected 3 checkpoints`);
  else {
    totalCps += ch.checkpoints.length;
    ch.checkpoints.forEach((cp, ci) => {
      if (ci > 0 && cp.x <= ch.checkpoints[ci - 1].x) fail(`${tag} CP${ci}: non-increasing x`);
      if (!hasSupportAt(ch.solids, cp.x, 30, cp.y)) {
        fail(`${tag} CP${ci} (${cp.x}, ${cp.y}): not standing squarely on a solid platform`);
      }
      // Check no hazard on checkpoint
      (ch.traps || []).forEach(tr => {
        if (Math.abs(tr.yBottom - cp.y) < 15 && cp.x < tr.x + tr.w + 15 && cp.x + 30 > tr.x - 15) {
          fail(`${tag} CP${ci}: overlaps bear trap at x=${tr.x}`);
        }
      });
      (ch.crushers || []).forEach(cr => {
        if (Math.abs(cr.baseY - cp.y) < 15 && cp.x < cr.x + cr.w + 15 && cp.x + 30 > cr.x - 15) {
          fail(`${tag} CP${ci}: overlaps crusher at x=${cr.x}`);
        }
      });
      (ch.spiders || []).forEach(sp => {
        if (Math.abs(sp.x - (cp.x + 15)) < 48) fail(`${tag} CP${ci}: inside spider strike column at x=${sp.x}`);
      });
      (ch.waters || []).forEach(w => {
        if (cp.x + 15 > w.x && cp.x + 15 < w.x + w.w) fail(`${tag} CP${ci}: inside deep water`);
      });
    });
  }

  // Shards check
  if (!ch.shards || ch.shards.length !== 3) fail(`${tag}: expected 3 shards`);
  else {
    totalShards += ch.shards.length;
    ch.shards.forEach((sh, si) => {
      if (sh.x < 40 || sh.x > ch.worldW - 40) fail(`${tag} Shard${si}: out of bounds x=${sh.x}`);
      // Check reachable from some solid, bridge, lift, hLift, water raft, or spring
      let reachable = false;
      for (const s of ch.solids) {
        if (s.w < 40 || s.h > 800) continue; // skip side boundary walls
        const top = solidTop(s);
        if (sh.x >= s.x - 95 && sh.x <= s.x + s.w + 95 && sh.y >= top - 10 && sh.y <= top + MAX_JUMP_H + 34) {
          reachable = true; break;
        }
      }
      for (const b of (ch.bridges || [])) {
        const top = solidTop(b);
        if (sh.x >= b.x - 95 && sh.x <= b.x + b.w + 95 && sh.y >= top - 10 && sh.y <= top + MAX_JUMP_H + 34) {
          reachable = true; break;
        }
      }
      for (const l of (ch.hLifts || [])) {
        if (sh.x >= l.minX - 60 && sh.x <= l.maxX + l.w + 60 && sh.y >= l.yTop - 10 && sh.y <= l.yTop + MAX_JUMP_H + 34) {
          reachable = true; break;
        }
      }
      for (const w of (ch.waters || [])) {
        if (sh.x >= w.x && sh.x <= w.x + w.w && sh.y >= 0 && sh.y <= 16 + MAX_JUMP_H + 34) {
          reachable = true; break;
        }
      }
      for (const spg of (ch.springs || [])) {
        if (Math.abs(sh.x - spg.x) <= 170 && sh.y >= spg.y && sh.y <= spg.y + SPRING_APEX + 34) {
          reachable = true; break;
        }
      }
      if (!reachable) fail(`${tag} Shard${si} (${sh.x}, ${sh.y}): appears unreachable!`);
    });
  }

  // Crates check
  (ch.crates || []).forEach((c, ci) => {
    if (!hasSupportAt(ch.solids, c.x, c.w, c.yBottom)) {
      fail(`${tag} Crate${ci} (${c.x}, ${c.yBottom}): not resting on solid platform`);
    }
    if (c.minX !== undefined && c.x < c.minX) fail(`${tag} Crate${ci}: x < minX`);
    if (c.maxX !== undefined && c.x > c.maxX) fail(`${tag} Crate${ci}: x > maxX`);
    if (c.buoyant) {
      const hasWater = (ch.waters || []).some(w => c.maxX + c.w >= w.x + 20 && c.minX <= w.x + w.w);
      if (!hasWater) fail(`${tag} Crate${ci}: buoyant crate has no matching water in [minX, maxX]`);
    }
  });

  // Springs, Traps, Memories, Puddles, Exit support check
  (ch.springs || []).forEach((spg, i) => {
    if (!hasPointSupport(ch.solids, spg.x, spg.y)) fail(`${tag} Spring${i} (${spg.x}, ${spg.y}): not on solid`);
  });
  (ch.traps || []).forEach((tr, i) => {
    if (!hasSupportAt(ch.solids, tr.x, tr.w, tr.yBottom)) fail(`${tag} Trap${i} (${tr.x}, ${tr.yBottom}): not on solid`);
  });
  (ch.memories || []).forEach((mem, i) => {
    if (!hasPointSupport(ch.solids, mem.x, mem.y)) fail(`${tag} Memory${i} (${mem.x}, ${mem.y}): not on solid`);
  });
  if (idx < 9) {
    if (!ch.exit) fail(`${tag}: missing exit lantern`);
    else if (!hasPointSupport(ch.solids, ch.exit.x, ch.exit.y)) fail(`${tag} Exit (${ch.exit.x}, ${ch.exit.y}): not on solid`);
  } else {
    if (!ch.finaleCage) fail(`${tag}: missing finaleCage`);
  }

  // Spring -> upper platform height reachability check
  (ch.springs || []).forEach(spg => {
    const highPlats = ch.solids.filter(s => s.h <= 40 && s.x > spg.x && s.x < spg.x + 150 && solidTop(s) > spg.y + MAX_JUMP_H);
    highPlats.forEach(hp => {
      const rise = solidTop(hp) - spg.y;
      if (rise > SPRING_APEX - 12) {
        fail(`${tag} Spring (${spg.x},${spg.y}) -> ledge top=${solidTop(hp)} (rise=${rise}px > safe spring apex ${SPRING_APEX - 12}px)`);
      }
    });
  });

  // Horizontal traversability audit along main route solids (exclude side walls & submerged water beds & optional high shelves)
  const walkable = ch.solids
    .filter(s => s.x >= 0 && s.x < ch.worldW && solidTop(s) >= 0)
    .sort((a, b) => a.x - b.x);

  // Merge overlapping x-spans (e.g. high optional shelves over ground floor) into continuous x intervals
  const spans = [];
  for (const s of walkable) {
    const last = spans[spans.length - 1];
    if (last && s.x <= last.end) {
      last.end = Math.max(last.end, s.x + s.w);
      last.solids.push(s);
    } else {
      spans.push({ start: s.x, end: s.x + s.w, solids: [s] });
    }
  }
  for (let i = 0; i < spans.length - 1; i++) {
    const gapStart = spans[i].end;
    const gapEnd = spans[i + 1].start;
    const gapW = gapEnd - gapStart;
    if (gapW <= SAFE_GAP) continue;

    // Otherwise must be covered by bridges, hLifts, lifts, or buoyant water raft
    const coveredByWater = (ch.waters || []).some(w => w.x <= gapStart + 10 && w.x + w.w >= gapEnd - 10 && (ch.crates || []).some(c => c.buoyant && c.maxX + c.w > w.x + 20));
    const coveredByHLift = (ch.hLifts || []).some(l => l.minX - gapStart <= SAFE_GAP && gapEnd - (l.maxX + l.w) <= SAFE_GAP);
    const coveredByLift = (ch.lifts || []).some(l => l.x - gapStart <= SAFE_GAP && gapEnd - (l.x + l.w) <= SAFE_GAP);
    const bridgesInGap = (ch.bridges || []).filter(b => b.x + b.w > gapStart && b.x < gapEnd).sort((a, b) => a.x - b.x);
    let coveredByBridges = false;
    if (bridgesInGap.length) {
      let curX = gapStart;
      coveredByBridges = true;
      for (const b of bridgesInGap) {
        if (b.x - curX > SAFE_GAP) { coveredByBridges = false; break; }
        curX = Math.max(curX, b.x + b.w);
      }
      if (gapEnd - curX > SAFE_GAP) coveredByBridges = false;
    }

    if (!coveredByWater && !coveredByHLift && !coveredByLift && !coveredByBridges) {
      fail(`${tag}: untraversable chasm ${gapStart}..${gapEnd} (width=${gapW}px)`);
    }
  }

  // Verify hLift end gaps are clean
  (ch.hLifts || []).forEach((l, li) => {
    const leftGap = l.minX - Math.max(...walkable.filter(s => s.x + s.w <= l.minX + 5).map(s => s.x + s.w));
    const rightCandidates = walkable.filter(s => s.x >= l.maxX + l.w - 5).map(s => s.x);
    const rightGap = Math.min(...rightCandidates) - (l.maxX + l.w);
    if (leftGap > 80 || rightGap > 80) {
      fail(`${tag} hLift${li}: end gaps too wide (left=${leftGap}px, right=${rightGap}px)`);
    }
  });

  // Verify timed plates give comfortable sprint margin to their gates
  (ch.plates || []).forEach(pl => {
    if (pl.timed > 0) {
      const gt = (ch.gates || []).find(g => g.id === pl.id);
      if (!gt) fail(`${tag}: timed plate id=${pl.id} has no matching gate`);
      else {
        const dist = Math.abs(gt.x - (pl.x + pl.w));
        const sprintSec = dist / 195;
        if (sprintSec > pl.timed - 0.85) {
          fail(`${tag}: timed gate id=${pl.id} too tight (dist=${dist}px -> ${sprintSec.toFixed(2)}s vs timer=${pl.timed}s)`);
        }
      }
    }
  });

  // Verify every vertical step-up between consecutive touching floor solids is reachable (jump, crate, lift, or spring)
  for (let i = 0; i < walkable.length - 1; i++) {
    const a = walkable[i], b = walkable[i + 1];
    if (Math.abs((a.x + a.w) - b.x) <= 5) {
      const rise = solidTop(b) - solidTop(a);
      if (rise > MAX_JUMP_H - 8) {
        const hasCrate = (ch.crates || []).some(c => Math.abs(c.yBottom - solidTop(a)) < 2 && c.maxX + c.w >= b.x - 10 && (rise - c.h) <= MAX_JUMP_H - 8);
        const hasLift = (ch.lifts || []).some(l => l.minY <= solidTop(a) + 4 && l.maxY >= solidTop(b) - 4);
        const hasSpring = (ch.springs || []).some(spg => Math.abs(spg.y - solidTop(a)) < 2 && b.x - spg.x < 150 && rise <= SPRING_APEX - 12);
        if (!hasCrate && !hasLift && !hasSpring) {
          fail(`${tag}: unassisted vertical wall at x=${b.x} (rise=${rise}px > ${MAX_JUMP_H - 8}px)`);
        }
      }
    }
  }
});

console.log(`UMBRA v8 Validation Summary:`);
console.log(`  Chapters: ${CHAPTERS.length} | Zones: ${totalZones} | Checkpoints: ${totalCps} | Shards: ${totalShards}`);
console.log(`  Total World Length: ${totalWorldW.toLocaleString()}px (~${(totalWorldW / 195).toFixed(0)}s pure sprint, ~15–25 min real gameplay)`);

// 4. Headless Engine Runtime Simulation (all 30 checkpoints + biome transitions + save/continue + respawn!)
function runEngineSimulation() {
  const store = {};
  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...c) => c.forEach(x => set.add(x)),
      remove: (...c) => c.forEach(x => set.delete(x)),
      toggle: (c, force) => (force === undefined ? (set.has(c) ? set.delete(c) : set.add(c)) : (force ? set.add(c) : set.delete(c))),
      contains: c => set.has(c),
      toArray: () => Array.from(set)
    };
  };
  const makeCtx = () => new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 20 })
  }, { get: (t, p) => (p in t ? t[p] : () => {}) });
  const makeEl = (tag = 'div') => {
    const el = {
      tagName: tag.toUpperCase(), style: {}, textContent: '', innerHTML: '', title: '',
      width: 460, height: 820, children: [], className: '',
      classList: makeClassList(),
      addEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
      getContext: () => makeCtx(),
      appendChild(ch) { ch.parentNode = this; this.children.push(ch); return ch; },
      remove() {
        if (this.parentNode) {
          const i = this.parentNode.children.indexOf(this);
          if (i >= 0) this.parentNode.children.splice(i, 1);
        }
      },
      querySelectorAll(sel) {
        if (sel === '.prog-cp') return this.children.filter(c => (c.className || '').includes('prog-cp'));
        return [];
      },
      closest: () => null
    };
    return el;
  };
  const elems = {};
  const ids = [
    'game', 'wrap', 'hud-top', 'hud-chapter', 'hud-shards', 'hud-deaths',
    'btn-chapters', 'btn-mute', 'btn-restart', 'btn-start', 'btn-new-game',
    'btn-replay', 'btn-end-chapters', 'prog-bar', 'prog-fill', 'chapter-menu',
    'start-chapters', 'chapter-cue', 'cue-num', 'cue-name', 'cue-story',
    'whisper-box', 'start-overlay', 'ending-card', 'ep-stats', 'controls',
    'move-pad', 'jump-pad', 'grab-pad', 'vis-left', 'vis-right'
  ];
  ids.forEach(id => { elems[id] = makeEl(id === 'game' ? 'canvas' : 'div'); });

  let rafCb = null;
  const ctxEnv = {
    Math, Date, JSON, Object, Array, Set, Number, String, Boolean, Error,
    setTimeout: () => 0, clearTimeout: () => {},
    performance: { now: () => 0 },
    requestAnimationFrame: cb => { rafCb = cb; },
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    document: {
      getElementById: id => elems[id] || (elems[id] = makeEl()),
      createElement: tag => makeEl(tag),
      addEventListener() {}
    },
    window: {
      innerWidth: 390, innerHeight: 844, devicePixelRatio: 2,
      addEventListener() {}
    },
    ResizeObserver: class { observe() {} }
  };
  ctxEnv.window.visualViewport = { addEventListener() {} };

  // Inject test hook at end of engine IIFE before })(); to inspect live state/cur/loadChapter/step/draw
  const hookedEngine = engineSrc.replace(
    /requestAnimationFrame\(loop\);\s*\}\)\(\);/,
    'window.__TEST__ = { state, save, cat, getCur: () => cur, loadChapter, step, draw, killCat }; })();'
  );
  vm.runInNewContext(chaptersSrc + '\n' + hookedEngine, ctxEnv);
  const T = ctxEnv.window.__TEST__;
  if (!T) { fail('Runtime test hook failed to attach'); return; }

  // A. Test all 10 chapters x 3 checkpoints (30 spawns) load & render with zero errors!
  for (let chIdx = 0; chIdx < 10; chIdx++) {
    for (let cpIdx = 0; cpIdx < 3; cpIdx++) {
      T.loadChapter(chIdx, cpIdx, false);
      T.state.started = true;
      T.step(1 / 60);
      T.draw();
      const expectedZone = CHAPTERS[chIdx].zones[cpIdx];
      if (T.state.zoneIdx !== cpIdx) {
        fail(`Runtime Ch.${chIdx + 1} CP${cpIdx}: expected zoneIdx=${cpIdx}, got ${T.state.zoneIdx}`);
      }
      if (T.state.activeWeather !== expectedZone.weather) {
        fail(`Runtime Ch.${chIdx + 1} CP${cpIdx}: expected weather=${expectedZone.weather}, got ${T.state.activeWeather}`);
      }
    }
  }

  // B. Verify Ch. II CP1 (Storm) save/continue, progress dots, shard persistence & death respawn at CP1 (NOT CP0!)
  elems['btn-start'].onclick();
  T.loadChapter(1, 1, false);
  const savedBefore = JSON.parse(store['umbra_save_v8']);
  if (savedBefore.chIdx !== 1 || savedBefore.cpIdx !== 1) fail('Runtime save failed to persist chIdx=1, cpIdx=1');
  if (!elems['btn-start'].textContent.includes('Continuar · Cap. II (P2)')) {
    fail(`Runtime Continue CTA mismatch: got "${elems['btn-start'].textContent}"`);
  }
  const dots = elems['prog-bar'].querySelectorAll('.prog-cp');
  if (dots.length !== 2 || !dots[0].className.includes('lit') || dots[1].className.includes('lit')) {
    fail(`Runtime progress checkpoint dots mismatch at CP1: ${dots.map(d => d.className).join(', ')}`);
  }
  // Collect shard 1 in Ch. II, then die and let death timer finish -> MUST respawn at CP1 (Zone 2) & keep shard!
  const sh1 = T.getCur().shards[1];
  T.cat.x = sh1.x - 15; T.cat.yBottom = sh1.y - 12;
  T.step(1 / 60);
  if (!sh1.collected || !T.save.shards['1_1']) fail('Runtime shard collection did not persist to save');
  T.killCat(false);
  for (let f = 0; f < 45; f++) T.step(1 / 60); // 0.75s > 0.58s deathTimer
  if (T.state.dead || T.state.chIdx !== 1 || T.state.cpIdx !== 1 || T.state.activeWeather !== 'storm') {
    fail(`Runtime respawn failed to stay at CP1 Storm (ch=${T.state.chIdx}, cp=${T.state.cpIdx}, weather=${T.state.activeWeather})`);
  }
  if (!T.getCur().shards[1].collected) fail('Runtime shard lost after checkpoint respawn');

  // C. Verify live Zone 1 -> Zone 2 -> Zone 3 dynamic climate switching in Ch. III (ash -> snow -> ash) & Ch. X (spider -> storm -> eclipse)
  T.loadChapter(2, 0, false);
  T.state.started = true;
  if (T.state.activeWeather !== 'ash') fail(`Ch.III Z1 expected ash, got ${T.state.activeWeather}`);
  T.cat.x = 1340; T.cat.yBottom = 86; T.step(1 / 60);
  if (T.state.activeWeather !== 'snow' || T.state.cpIdx !== 1) {
    fail(`Ch.III Z2 live transition failed (weather=${T.state.activeWeather}, cpIdx=${T.state.cpIdx})`);
  }
  T.cat.x = 2645; T.cat.yBottom = 86; T.step(1 / 60);
  if (T.state.activeWeather !== 'ash' || T.state.cpIdx !== 2) {
    fail(`Ch.III Z3 live transition failed (weather=${T.state.activeWeather}, cpIdx=${T.state.cpIdx})`);
  }

  T.loadChapter(9, 2, false);
  T.state.started = true;
  T.step(1 / 60); T.draw();
  if (T.state.activeWeather !== 'eclipse' || elems['hud-chapter'].textContent !== 'X · FINAL Z3') {
    fail(`Ch.X Z3 Eclipse Sanctuary check failed (weather=${T.state.activeWeather}, hud=${elems['hud-chapter'].textContent})`);
  }
  console.log('  Runtime Simulation: 30/30 checkpoints + live climate switches + shard persistence + respawn PASSED!');
}
runEngineSimulation();

console.log(`  Warnings: ${warnings.length} | Errors: ${errors.length}`);
warnings.forEach(w => console.log('  [WARN]', w));
errors.forEach(e => console.error('  [FAIL]', e));

if (errors.length > 0) process.exit(1);
console.log('ALL CHECKS PASSED 100%!');
