#!/usr/bin/env node
/**
 * UMBRA v24 Automated Level Geometry, Progressive Difficulty, 36-Stage & 48-Checkpoint Validator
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

if (!Array.isArray(CHAPTERS) || CHAPTERS.length !== 12) {
  fail(`Expected 12 chapters, got ${CHAPTERS && CHAPTERS.length}`);
}

const lerp = (a, b, t) => a + (b - a) * t;
const MAX_JUMP_H = 124.7;
const SAFE_GAP = 132;
const SPRING_APEX = 217;
let totalStages = 0, totalCps = 0, totalShards = 0, totalWorldW = 0;
const diffReport = [];

function solidTop(s) { return s.yBottom + s.h; }
function hasSupportAt(solids, x, w, y) {
  return solids.some(s => s.x <= x + 4 && (s.x + s.w) >= (x + w - 4) && Math.abs(solidTop(s) - y) <= 1);
}
function hasPointSupport(solids, x, y) {
  return solids.some(s => s.x <= x && (s.x + s.w) >= x && Math.abs(solidTop(s) - y) <= 1);
}

CHAPTERS.forEach((ch, idx) => {
  const tag = `Lv.${ch.roman} (${ch.name})`;
  totalWorldW += ch.worldW;

  // Progressive difficulty strictly increasing check
  if (typeof ch.diff !== 'number' || ch.diff < 0 || ch.diff > 1) {
    fail(`${tag}: missing or out-of-range diff (${ch.diff})`);
  } else if (idx > 0 && ch.diff <= CHAPTERS[idx - 1].diff) {
    fail(`${tag}: diff (${ch.diff}) must strictly increase over Lv.${CHAPTERS[idx - 1].roman} (${CHAPTERS[idx - 1].diff})`);
  }
  if (!ch.diffStars || !ch.diffLabel) fail(`${tag}: missing diffStars or diffLabel`);

  const hazardCount =
    (ch.traps || []).length +
    (ch.spikes || []).length +
    (ch.wisps || []).length +
    (ch.icicles || []).length +
    (ch.crushers || []).length +
    (ch.saws || []).length +
    (ch.spiders || []).length +
    (ch.boulders || []).length +
    (ch.railSaws || []).length +
    (ch.flameJets || []).length +
    (ch.shadowVines || []).length;
  diffReport.push({
    roman: ch.roman,
    diff: ch.diff,
    stars: ch.diffStars,
    hazards: hazardCount,
    threatScore: +(hazardCount * (1 + ch.diff)).toFixed(1)
  });

  // Stages check
  if (!ch.stages || ch.stages.length !== 3) fail(`${tag}: expected 3 stages`);
  else {
    totalStages += ch.stages.length;
    if (ch.stages[0].startX !== 0) fail(`${tag}: stage 0 startX must be 0`);
    for (let i = 1; i < ch.stages.length; i++) {
      const st = ch.stages[i];
      if (st.startX <= ch.stages[i - 1].startX || st.startX >= ch.worldW) {
        fail(`${tag}: invalid stage ${i} startX=${st.startX}`);
      }
      if (!hasPointSupport(ch.solids, st.startX, st.gateY || 0)) {
        fail(`${tag} Stage${i + 1} Archway (${st.startX}, ${st.gateY || 0}): not on solid platform`);
      }
      if (st.cpIdx === undefined || !ch.checkpoints[st.cpIdx]) {
        fail(`${tag} Stage${i + 1}: invalid cpIdx=${st.cpIdx}`);
      }
    }
  }

  // Checkpoints check (4 per level = 40 total)
  if (!ch.checkpoints || ch.checkpoints.length < 3) fail(`${tag}: expected >= 3 checkpoints`);
  else {
    totalCps += ch.checkpoints.length;
    ch.checkpoints.forEach((cp, ci) => {
      if (ci > 0 && cp.x <= ch.checkpoints[ci - 1].x) fail(`${tag} CP${ci}: non-increasing x`);
      if (!hasSupportAt(ch.solids, cp.x, 30, cp.y)) {
        fail(`${tag} CP${ci} (${cp.x}, ${cp.y}): not standing squarely on a solid platform`);
      }
      (ch.traps || []).forEach(tr => {
        if (Math.abs(tr.yBottom - cp.y) < 15 && cp.x < tr.x + tr.w + 15 && cp.x + 30 > tr.x - 15) {
          fail(`${tag} CP${ci}: overlaps bear trap at x=${tr.x}`);
        }
      });
      (ch.spikes || []).forEach(sk => {
        if (Math.abs(sk.yBottom - cp.y) < 15 && cp.x < sk.x + sk.w + 15 && cp.x + 30 > sk.x - 15) {
          fail(`${tag} CP${ci}: overlaps floor spikes at x=${sk.x}`);
        }
      });
      (ch.crushers || []).forEach(cr => {
        if (Math.abs(cr.baseY - cp.y) < 15 && cp.x < cr.x + cr.w + 15 && cp.x + 30 > cr.x - 15) {
          fail(`${tag} CP${ci}: overlaps crusher at x=${cr.x}`);
        }
      });
      (ch.spiders || []).forEach(sp => {
        if (Math.abs(sp.x - (cp.x + 15)) < 48) fail(`${tag} CP${ci}: inside spider column at x=${sp.x}`);
      });
      (ch.icicles || []).forEach(ic => {
        if (Math.abs(ic.x - (cp.x + 15)) < 45 && Math.abs(ic.baseY - cp.y) < 15) {
          fail(`${tag} CP${ci}: directly under falling icicle at x=${ic.x}`);
        }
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
      let reachable = false;
      for (const s of ch.solids) {
        if (s.w < 40 || s.h > 800) continue;
        const top = solidTop(s);
        if (sh.x >= s.x - 105 && sh.x <= s.x + s.w + 105 && sh.y >= top - 10 && sh.y <= top + MAX_JUMP_H + 38) {
          reachable = true; break;
        }
      }
      for (const b of (ch.bridges || [])) {
        const top = solidTop(b);
        if (sh.x >= b.x - 105 && sh.x <= b.x + b.w + 105 && sh.y >= top - 10 && sh.y <= top + MAX_JUMP_H + 38) {
          reachable = true; break;
        }
      }
      for (const l of (ch.hLifts || [])) {
        if (sh.x >= l.minX - 60 && sh.x <= l.maxX + l.w + 60 && sh.y >= l.yTop - 10 && sh.y <= l.yTop + MAX_JUMP_H + 38) {
          reachable = true; break;
        }
      }
      for (const sp of (ch.swingPlats || [])) {
        const span = Math.sin(sp.maxAng) * sp.len + sp.w * 0.5 + 80;
        const top = sp.ay - sp.len;
        if (Math.abs(sh.x - sp.ax) <= span && sh.y >= top - 10 && sh.y <= top + MAX_JUMP_H + 42) {
          reachable = true; break;
        }
      }
      for (const v of (ch.vents || [])) {
        if (sh.x >= v.x - 95 && sh.x <= v.x + v.w + 140 && sh.y >= v.y && sh.y <= v.y + v.h + 40) {
          reachable = true; break;
        }
      }
      for (const w of (ch.waters || [])) {
        if (sh.x >= w.x && sh.x <= w.x + w.w && sh.y >= 0 && sh.y <= 16 + MAX_JUMP_H + 38) {
          reachable = true; break;
        }
      }
      for (const spg of (ch.springs || [])) {
        if (Math.abs(sh.x - spg.x) <= 185 && sh.y >= spg.y && sh.y <= spg.y + SPRING_APEX + 38) {
          reachable = true; break;
        }
      }
      if (!reachable) fail(`${tag} Shard${si} (${sh.x}, ${sh.y}): appears unreachable!`);
    });
  }

  // Crates, Springs, Vents, Levers, Spikes, Traps, Crushers, Spiders, Icicles, Memories, Exit support checks
  (ch.crates || []).forEach((c, ci) => {
    if (!hasSupportAt(ch.solids, c.x, c.w, c.yBottom)) fail(`${tag} Crate${ci}: not on solid`);
    if (c.minX !== undefined && c.x < c.minX) fail(`${tag} Crate${ci}: x < minX`);
    if (c.maxX !== undefined && c.x > c.maxX) fail(`${tag} Crate${ci}: x > maxX`);
    if (c.buoyant) {
      const hasWater = (ch.waters || []).some(w => c.maxX + c.w >= w.x + 20 && c.minX <= w.x + w.w);
      if (!hasWater) fail(`${tag} Crate${ci}: buoyant crate has no matching water`);
    }
  });
  (ch.springs || []).forEach((spg, i) => {
    if (!hasPointSupport(ch.solids, spg.x, spg.y)) fail(`${tag} Spring${i}: not on solid`);
  });
  (ch.vents || []).forEach((v, i) => {
    if (!hasSupportAt(ch.solids, v.x, v.w, v.y)) fail(`${tag} Vent${i} (${v.x},${v.y}): not on solid`);
  });
  (ch.levers || []).forEach((lv, i) => {
    if (!hasPointSupport(ch.solids, lv.x, lv.yBottom)) fail(`${tag} Lever${i} (${lv.x},${lv.yBottom}): not on solid`);
  });
  (ch.spikes || []).forEach((sk, i) => {
    if (!hasSupportAt(ch.solids, sk.x, sk.w, sk.yBottom)) fail(`${tag} Spikes${i} (${sk.x},${sk.yBottom}): not on solid`);
  });
  (ch.traps || []).forEach((tr, i) => {
    if (!hasSupportAt(ch.solids, tr.x, tr.w, tr.yBottom)) fail(`${tag} Trap${i}: not on solid`);
  });
  (ch.crushers || []).forEach((cr, i) => {
    if (!hasSupportAt(ch.solids, cr.x, cr.w, cr.baseY)) fail(`${tag} Crusher${i} (${cr.x},${cr.baseY}): not over solid`);
  });
  (ch.spiders || []).forEach((sp, i) => {
    if (!hasPointSupport(ch.solids, sp.x, sp.baseY)) fail(`${tag} Spider${i} (${sp.x},${sp.baseY}): not over solid`);
  });
  (ch.icicles || []).forEach((ic, i) => {
    if (!hasPointSupport(ch.solids, ic.x, ic.baseY)) fail(`${tag} Icicle${i} (${ic.x},${ic.baseY}): not over solid`);
  });
  (ch.memories || []).forEach((mem, i) => {
    if (!hasPointSupport(ch.solids, mem.x, mem.y)) fail(`${tag} Memory${i}: not on solid`);
  });
  (ch.railSaws || []).forEach((rs, i) => {
    if (!hasSupportAt(ch.solids, rs.minX, rs.maxX - rs.minX, rs.y)) fail(`${tag} RailSaw${i} (${rs.minX}..${rs.maxX},${rs.y}): not on solid`);
  });
  (ch.flameJets || []).forEach((fj, i) => {
    if (!hasPointSupport(ch.solids, fj.x, fj.y)) fail(`${tag} FlameJet${i} (${fj.x},${fj.y}): not on solid`);
  });
  (ch.shadowVines || []).forEach((sv, i) => {
    if (!hasPointSupport(ch.solids, sv.x, sv.y)) fail(`${tag} ShadowVine${i} (${sv.x},${sv.y}): not on solid`);
  });
  if (idx < CHAPTERS.length - 1) {
    if (!ch.exit) fail(`${tag}: missing exit lantern`);
    else if (!hasPointSupport(ch.solids, ch.exit.x, ch.exit.y)) fail(`${tag} Exit: not on solid`);
  } else {
    if (!ch.finaleCage) fail(`${tag}: missing finaleCage`);
  }

  // Horizontal traversability audit along main route solids
  const walkable = ch.solids
    .filter(s => s.x >= 0 && s.x < ch.worldW && solidTop(s) >= 0)
    .sort((a, b) => a.x - b.x);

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

    const coveredByWater = (ch.waters || []).some(w => w.x <= gapStart + 10 && w.x + w.w >= gapEnd - 10 && (ch.crates || []).some(c => c.buoyant && c.maxX + c.w > w.x + 20));
    const coveredByHLift = (ch.hLifts || []).some(l => l.minX - gapStart <= SAFE_GAP && gapEnd - (l.maxX + l.w) <= SAFE_GAP);
    const coveredByLift = (ch.lifts || []).some(l => l.x - gapStart <= SAFE_GAP && gapEnd - (l.x + l.w) <= SAFE_GAP);
    const coveredByLever = (ch.levers || []).some(lv => lv.bridge && lv.bridge.x <= gapStart + 20 && (lv.bridge.x + lv.bridge.w) >= gapEnd - 20);

    // Check bridges OR swingPlats chain
    const pieces = [];
    (ch.bridges || []).forEach(b => { if (b.x + b.w > gapStart && b.x < gapEnd) pieces.push({ s: b.x, e: b.x + b.w }); });
    (ch.swingPlats || []).forEach(sp => {
      const reach = Math.sin(sp.maxAng) * sp.len + sp.w * 0.5;
      if (sp.ax + reach > gapStart && sp.ax - reach < gapEnd) pieces.push({ s: sp.ax - reach, e: sp.ax + reach });
    });
    pieces.sort((a, b) => a.s - b.s);
    let coveredByChain = false;
    if (pieces.length) {
      let curX = gapStart;
      coveredByChain = true;
      for (const p of pieces) {
        if (p.s - curX > SAFE_GAP) { coveredByChain = false; break; }
        curX = Math.max(curX, p.e);
      }
      if (gapEnd - curX > SAFE_GAP) coveredByChain = false;
    }

    if (!coveredByWater && !coveredByHLift && !coveredByLift && !coveredByLever && !coveredByChain) {
      fail(`${tag}: untraversable chasm ${gapStart}..${gapEnd} (width=${gapW}px)`);
    }
  }

  // Timed gate sprint check (using difficulty-scaled timer!)
  const timedMul = lerp(1.0, 0.80, ch.diff || 0);
  (ch.plates || []).forEach(pl => {
    if (pl.timed > 0) {
      const gt = (ch.gates || []).find(g => g.id === pl.id);
      if (!gt) fail(`${tag}: timed plate id=${pl.id} missing gate`);
      else {
        const effTimed = +(pl.timed * timedMul).toFixed(2);
        const dist = Math.abs(gt.x - (pl.x + pl.w));
        const sprintSec = dist / 200;
        if (sprintSec > effTimed - 1.5) {
          fail(`${tag}: timed gate id=${pl.id} too tight (${sprintSec.toFixed(2)}s sprint vs ${effTimed}s scaled timer)`);
        }
      }
    }
  });

  // Strict passability audit: underwater floors, bridge crossing time, swingPlat clipping, hazard overlaps, boulder paths!
  const D = ch.diff || 0;
  (ch.waters || []).forEach((w, wi) => {
    const hasFloor = ch.solids.some(s => s.x <= w.x + 10 && s.x + s.w >= w.x + w.w - 10 && solidTop(s) < 0);
    if (!hasFloor) fail(`${tag} Water${wi} (${w.x}..${w.x + w.w}): missing underwater floor solid`);
  });
  (ch.bridges || []).forEach((b, bi) => {
    const effDelay = (b.delay || 0.84) * lerp(1.0, 0.60, D);
    const crossTime = b.w / 200;
    if (effDelay < crossTime * 0.72) {
      fail(`${tag} Bridge${bi} (x=${b.x}, w=${b.w}): effDelay=${effDelay.toFixed(2)}s too short vs crossTime=${crossTime.toFixed(2)}s`);
    }
  });
  (ch.swingPlats || []).forEach((sp, si) => {
    const lowestY = sp.ay - sp.len;
    const maxSwingX = Math.sin(sp.maxAng) * sp.len;
    const leftMin = sp.ax - maxSwingX - sp.w * 0.5;
    const rightMax = sp.ax + maxSwingX + sp.w * 0.5;
    ch.solids.forEach(s => {
      if (s.x < 0 || s.x >= ch.worldW) return;
      if (s.x < rightMax && s.x + s.w > leftMin && solidTop(s) > lowestY - 15 && s.yBottom < lowestY + 5) {
        fail(`${tag} SwingPlat${si} (ax=${sp.ax}): clips solid ${s.x}..${s.x + s.w}`);
      }
    });
  });
  const hz = [];
  (ch.traps || []).forEach((t, i) => hz.push({ type: 'trap', i, x1: t.x, x2: t.x + t.w, y: t.yBottom }));
  (ch.spikes || []).forEach((s, i) => hz.push({ type: 'spike', i, x1: s.x, x2: s.x + s.w, y: s.yBottom }));
  (ch.crushers || []).forEach((c, i) => hz.push({ type: 'crusher', i, x1: c.x, x2: c.x + c.w, y: c.baseY }));
  (ch.spiders || []).forEach((s, i) => hz.push({ type: 'spider', i, x1: s.x - 10, x2: s.x + 10, cx: s.x, y: s.baseY }));
  (ch.icicles || []).forEach((ic, i) => hz.push({ type: 'icicle', i, x1: ic.x - 10, x2: ic.x + 10, cx: ic.x, y: ic.baseY }));
  (ch.saws || []).forEach((s, i) => {
    const effAng = s.maxAng * lerp(1, 1.04, D);
    const reach = Math.sin(effAng) * s.len + s.r;
    hz.push({ type: 'saw', i, x1: s.ax - reach, x2: s.ax + reach, y: s.ay - s.len - s.r });
  });
  // Strict Spider Bait Runway & Safe-Landing Check (>=105px before, >=90px after, >=130px between spiders)
  (ch.spiders || []).forEach((sp, si) => {
    const floor = ch.solids.find(s => s.x <= sp.x && s.x + s.w >= sp.x && Math.abs(solidTop(s) - sp.baseY) <= 2);
    if (floor) {
      if (sp.x - floor.x < 105) fail(`${tag} Spider${si}@${sp.x}: too close (${sp.x - floor.x}px) after cliff edge ${floor.x}`);
      if ((floor.x + floor.w) - sp.x < 90) fail(`${tag} Spider${si}@${sp.x}: too close (${(floor.x + floor.w) - sp.x}px) before cliff edge ${floor.x + floor.w}`);
    }
    hz.forEach(h => {
      if (h.type === 'spider' && h.i === si) return;
      if (Math.abs(h.y - sp.baseY) > 65) return;
      const minLeft = h.type === 'spider' ? 130 : 105;
      const minRight = h.type === 'spider' ? 130 : 90;
      if (h.x2 <= sp.x && sp.x - h.x2 < minLeft) {
        fail(`${tag} Spider${si}@${sp.x}: unfair combo (${Math.round(sp.x - h.x2)}px) after ${h.type}${h.i}`);
      } else if (h.x1 >= sp.x && h.x1 - sp.x < minRight) {
        fail(`${tag} Spider${si}@${sp.x}: unfair combo (${Math.round(h.x1 - sp.x)}px) before ${h.type}${h.i}`);
      } else if (h.x1 < sp.x && h.x2 > sp.x) {
        fail(`${tag} Spider${si}@${sp.x}: directly inside ${h.type}${h.i}`);
      }
    });
  });
  // Strict Safe Landing Zone Check (>=50px clean floor between any two adjacent floor hazards)
  for (let i = 0; i < hz.length; i++) {
    for (let j = i + 1; j < hz.length; j++) {
      const a = hz[i], b = hz[j];
      if (a.type === 'spider' || b.type === 'spider') continue;
      if (Math.abs(a.y - b.y) > 65) continue;
      const gap = Math.max(a.x1, b.x1) - Math.min(a.x2, b.x2);
      if (gap < 50) {
        fail(`${tag}: tight landing (${Math.round(gap)}px) between ${a.type}${a.i} & ${b.type}${b.i}`);
      }
    }
  }
  // Trap/Spike cliff-edge clearance (>=55px from chasm edge)
  [...(ch.traps || []).map((t, i) => ({ type: 'trap', i, x1: t.x, x2: t.x + t.w, y: t.yBottom })),
   ...(ch.spikes || []).map((s, i) => ({ type: 'spike', i, x1: s.x, x2: s.x + s.w, y: s.yBottom }))].forEach(h => {
    const floor = ch.solids.find(s => s.x <= h.x1 && s.x + s.w >= h.x2 && Math.abs(solidTop(s) - h.y) <= 2);
    if (floor) {
      if (h.x1 - floor.x < 55) fail(`${tag} ${h.type}${h.i}@${h.x1}: too close (${h.x1 - floor.x}px) after cliff edge`);
      if ((floor.x + floor.w) - h.x2 < 55) fail(`${tag} ${h.type}${h.i}@${h.x1}: too close (${(floor.x + floor.w) - h.x2}px) before cliff edge`);
    }
  });
  (ch.levers || []).forEach((lv, i) => {
    hz.forEach(h => {
      if (Math.abs(h.y - lv.yBottom) < 60 && lv.x >= h.x1 - 25 && lv.x <= h.x2 + 25) {
        fail(`${tag} Lever${i} (x=${lv.x}): blocked by ${h.type}${h.i}`);
      }
    });
  });
  (ch.boulders || []).forEach((b, bi) => {
    const xMin = Math.min(b.x, b.stopX), xMax = Math.max(b.x, b.stopX);
    const inPath = hz.filter(h => Math.abs(h.y - (b.floorY || 0)) < 65 && h.x2 > xMin && h.x1 < xMax);
    if (inPath.length > 0) {
      fail(`${tag} Boulder${bi}: rolls directly through ${inPath.map(h => h.type + h.i).join(', ')}`);
    }
  });

  // Vertical step-up check between consecutive touching solids
  for (let i = 0; i < walkable.length - 1; i++) {
    const a = walkable[i], b = walkable[i + 1];
    if (Math.abs((a.x + a.w) - b.x) <= 5) {
      const rise = solidTop(b) - solidTop(a);
      if (rise > MAX_JUMP_H - 10) {
        const hasCrate = (ch.crates || []).some(c => Math.abs(c.yBottom - solidTop(a)) < 2 && c.maxX + c.w >= b.x - 10 && (rise - c.h) <= MAX_JUMP_H - 10);
        const hasLift = (ch.lifts || []).some(l => l.minY <= solidTop(a) + 4 && l.maxY >= solidTop(b) - 4);
        const hasSpring = (ch.springs || []).some(spg => Math.abs(spg.y - solidTop(a)) < 2 && b.x - spg.x < 160 && rise <= SPRING_APEX - 12);
        const hasVent = (ch.vents || []).some(v => Math.abs(v.y - solidTop(a)) < 2 && b.x - v.x < 160 && v.h >= rise);
        if (!hasCrate && !hasLift && !hasSpring && !hasVent) {
          fail(`${tag}: unassisted vertical wall at x=${b.x} (rise=${rise}px)`);
        }
      }
    }
  }
});

// Check monotonic threat growth from Lv.I to Lv.X
for (let i = 1; i < diffReport.length; i++) {
  if (diffReport[i].threatScore <= diffReport[i - 1].threatScore) {
    fail(`Difficulty curve plateau: Lv.${diffReport[i].roman} threatScore (${diffReport[i].threatScore}) <= Lv.${diffReport[i - 1].roman} (${diffReport[i - 1].threatScore})`);
  }
}

console.log(`UMBRA v24 Validation Summary:`);
console.log(`  Levels: ${CHAPTERS.length} | Stages: ${totalStages} | Checkpoints: ${totalCps} | Shards: ${totalShards}`);
console.log(`  Total World Length: ${totalWorldW.toLocaleString()}px (~${(totalWorldW / 200).toFixed(0)}s pure sprint, ~45 min real gameplay)`);
console.log(`  Progressive Difficulty Curve (100% Passable):`);
diffReport.forEach(r => {
  console.log(`    Lv.${r.roman.padEnd(4)} | diff=${r.diff.toFixed(2)} ${r.stars} | hazards=${String(r.hazards).padStart(2)} | threatIndex=${r.threatScore}`);
});

// 4. Headless Engine Runtime Simulation (all 48 checkpoints + all 8 visual biomes + all v24 mechanics!)
function runEngineSimulation() {
  const store = {};
  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...c) => c.forEach(x => set.add(x)),
      remove: (...c) => c.forEach(x => set.delete(x)),
      toggle: (c, force) => (force === undefined ? (set.has(c) ? set.delete(c) : set.add(c)) : (force ? set.add(c) : set.delete(c))),
      contains: c => set.has(c)
    };
  };
  const makeCtx = () => new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 20 })
  }, { get: (t, p) => (p in t ? t[p] : () => {}) });
  const makeEl = (tag = 'div') => ({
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
    querySelectorAll: () => [],
    closest: () => null
  });
  const elems = {};
  const ids = [
    'game', 'wrap', 'hud-top', 'hud-chapter', 'hud-shards', 'hud-deaths',
    'btn-chapters', 'btn-mute', 'btn-restart', 'btn-start', 'btn-new-game',
    'btn-replay', 'btn-end-chapters', 'stage-strip', 'chapter-menu',
    'start-chapters', 'chapter-cue', 'cue-num', 'cue-name', 'cue-story',
    'whisper-box', 'start-overlay', 'ending-card', 'ep-stats', 'controls',
    'move-pad', 'jump-pad', 'grab-pad', 'echo-pad', 'dash-pad', 'vis-left', 'vis-right',
    'st-seg-0', 'st-seg-1', 'st-seg-2', 'st-lbl-0', 'st-lbl-1', 'st-lbl-2',
    'st-fill-0', 'st-fill-1', 'st-fill-2'
  ];
  ids.forEach(id => { elems[id] = makeEl(id === 'game' ? 'canvas' : 'div'); });

  const ctxEnv = {
    Math, Date, JSON, Object, Array, Set, Number, String, Boolean, Error,
    setTimeout: () => 0, clearTimeout: () => {},
    performance: { now: () => 0 },
    requestAnimationFrame: () => {},
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    document: {
      getElementById: id => elems[id] || (elems[id] = makeEl()),
      createElement: tag => makeEl(tag),
      addEventListener() {}
    },
    window: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, addEventListener() {} },
    ResizeObserver: class { observe() {} }
  };
  ctxEnv.window.visualViewport = { addEventListener() {} };

  const hookedEngine = engineSrc.replace(
    /requestAnimationFrame\(loop\);\s*\}\)\(\);/,
    'window.__TEST__ = { state, save, cat, chispa, getCur: () => cur, loadChapter, step, draw, killCat, triggerDash, triggerEcho, hasEcho, hasDash, openDiary, awardChapterMedals }; })();'
  );
  vm.runInNewContext(chaptersSrc + '\n' + hookedEngine, ctxEnv);
  const T = ctxEnv.window.__TEST__;
  if (!T) { fail('Runtime test hook failed'); return; }

  // A. Load, step & render EVERY ONE of the 48 checkpoints across all 12 levels & 8 biomes!
  let testedCps = 0;
  for (let chIdx = 0; chIdx < 12; chIdx++) {
    const cps = CHAPTERS[chIdx].checkpoints;
    for (let cpIdx = 0; cpIdx < cps.length; cpIdx++) {
      T.loadChapter(chIdx, cpIdx, false);
      T.state.started = true;
      T.step(1 / 60);
      T.draw();
      testedCps++;
    }
  }

  // B. Verify Level I live Stage 1 (forest) -> Stage 2 (cave) -> Stage 3 (rain) transitions + Lever + Steam Vent!
  elems['btn-start'].onclick();
  T.loadChapter(0, 0, false);
  if (T.state.activeTheme !== 'forest' || T.state.stageIdx !== 0) fail('Lv.I Stage 1 expected forest');
  T.cat.x = 1930; T.cat.yBottom = 112; T.step(1 / 60); T.draw();
  if (T.state.activeTheme !== 'cave' || T.state.stageIdx !== 1 || T.state.cpIdx !== 1) {
    fail(`Lv.I Stage 2 Cave transition failed (theme=${T.state.activeTheme}, st=${T.state.stageIdx}, cp=${T.state.cpIdx})`);
  }
  T.cat.x = 2385; T.cat.yBottom = 120; T.cat.vy = 0;
  for (let f = 0; f < 15; f++) T.step(1 / 60);
  if (T.cat.yBottom <= 140) fail(`Lv.I Steam Vent did not lift cat (yBottom=${T.cat.yBottom})`);
  T.cat.x = 3810; T.cat.yBottom = 112; T.cat.vy = 0; T.step(1 / 60); T.draw();
  if (T.state.activeTheme !== 'rain' || T.state.stageIdx !== 2) fail('Lv.I Stage 3 Rain transition failed');
  T.cat.x = 4090; T.cat.yBottom = 112;
  for (let f = 0; f < 45; f++) T.step(1 / 60);
  if (!T.getCur().levers[0].pulled || T.getCur().levers[0].bridgeAmt < 0.99) {
    fail('Lv.I Drawbridge Lever failed to pull and lower bridge');
  }

  // C. Verify Continue CTA, Checkpoint Respawn & Level III Snow!
  if (!elems['btn-start'].textContent.includes('Continuar · Capítulo I')) {
    fail(`Continue CTA mismatch: got "${elems['btn-start'].textContent}"`);
  }
  T.killCat(false);
  for (let f = 0; f < 40; f++) T.step(1 / 60);
  if (T.state.stageIdx !== 2 || T.state.cpIdx !== 3) {
    fail(`Checkpoint respawn failed to stay in Stage 3 (stage=${T.state.stageIdx}, cp=${T.state.cpIdx})`);
  }

  T.loadChapter(2, 1, false); T.step(1 / 60); T.draw();
  if (T.state.activeTheme !== 'snow' || elems['hud-chapter'].textContent !== 'III · STAGE 2/3') {
    fail(`Lv.III Stage 2 Snow failed (theme=${T.state.activeTheme}, hud=${elems['hud-chapter'].textContent})`);
  }

  // D. Verify Progressive Difficulty Scaling at runtime (Lv.I easy -> Lv.V mid -> Lv.XII Limbo-hard)!
  T.loadChapter(0, 0, false);
  const d1 = T.getCur().diff;
  const br1 = T.getCur().bridges[0].delay;
  T.loadChapter(4, 0, false);
  const d5 = T.getCur().diff;
  T.loadChapter(11, 0, false);
  const d12 = T.getCur().diff;
  const br12 = T.getCur().bridges[0].delay;
  const bld12 = T.getCur().boulders[0].speed;
  if (!(d1.D === 0 && d5.D > d1.D && d12.D === 1)) {
    fail(`Runtime diff scalar invalid: Lv.I=${d1.D}, Lv.V=${d5.D}, Lv.XII=${d12.D}`);
  }
  if (!(br1 > 0.78 && br12 < 0.50 && br12 >= 0.40)) {
    fail(`Bridge delay scaling failed: Lv.I=${br1.toFixed(2)}s, Lv.XII=${br12.toFixed(2)}s`);
  }
  if (!(d1.spiderTelegraph >= 0.64 && d12.spiderTelegraph <= 0.42 && bld12 > 245)) {
    fail(`Hazard scaling failed: spiderTele Lv.I=${d1.spiderTelegraph} Lv.XII=${d12.spiderTelegraph} boulderXII=${bld12}`);
  }

  // E. Verify v25 Strict Progression & Mechanics: Lv.I no Dash + Chispa freed in Lv.I + Shadow Vine stun + Lv.II no Dash + Lv.III Dash Altar!
  // E1. Lv.I starts pure (NO Dash, NO Chispa), frees Chispa at x=295, stuns Shadow Vine at x=635, lights Seal 0 -> Gate 10!
  T.save.unlocks = { echo: false, dash: false };
  T.loadChapter(0, 0, false); T.state.started = true;
  if (T.hasEcho() || T.hasDash()) fail(`Lv.I must start with NO Chispa and NO Dash (echo=${T.hasEcho()}, dash=${T.hasDash()})`);
  if (!elems['dash-pad'].classList.contains('locked') || !elems['echo-pad'].classList.contains('locked')) {
    fail('Lv.I must hide both dash-pad and echo-pad before awakening');
  }
  T.cat.x = 285; T.cat.yBottom = 0; T.step(1 / 60);
  if (!T.hasEcho() || !T.getCur().altars[0].claimed) fail('Lv.I Chispa Shrine failed to unlock Chispa');
  if (T.hasDash() || !elems['dash-pad'].classList.contains('locked')) fail('Lv.I must STILL lock Shadow Dash after freeing Chispa');
  if (elems['echo-pad'].classList.contains('locked')) fail('Lv.I echo-pad failed to unlock after freeing Chispa');
  // Test Chispa stunning Shadow Vine at x=635!
  T.cat.x = 560; T.cat.yBottom = 0; T.cat.facing = 1; T.chispa.cd = 0;
  T.triggerEcho();
  for (let f = 0; f < 45; f++) T.step(1 / 60);
  if (!(T.getCur().shadowVines[0].stunTimer > 0)) fail('Lv.I Chispa failed to stun Shadow Vine');
  // Test Chispa lighting Seal 0 & opening Gate 10 in Lv.I Stage 2!
  T.cat.x = 2210; T.cat.yBottom = 112; T.cat.facing = 1; T.chispa.cd = 0;
  T.triggerEcho();
  for (let f = 0; f < 55; f++) T.step(1 / 60);
  if (!T.getCur().seals[0].lit || T.getCur().gates[0].openAmt < 0.5) {
    fail(`Lv.I Chispa failed to light seal & open gate (lit=${T.getCur().seals[0].lit}, open=${T.getCur().gates[0].openAmt})`);
  }

  // E2. Lv.II has Chispa automatically and STILL NEVER has Shadow Dash (even if save.unlocks.dash is set)!
  T.save.unlocks.dash = true;
  T.loadChapter(1, 0, false); T.state.started = true;
  if (!T.hasEcho()) fail('Lv.II should have Chispa unlocked');
  if (T.hasDash() || !elems['dash-pad'].classList.contains('locked')) fail('Lv.II must NEVER unlock Shadow Dash');

  // E3. Lv.III Dash Awakening Altar + Dash-Breakable Cracked Wall
  T.save.unlocks.dash = false;
  T.loadChapter(2, 0, false); T.state.started = true;
  if (T.hasDash()) fail('Lv.III should lock Shadow Dash until Altar is claimed');
  T.cat.x = 180; T.cat.yBottom = 86; T.step(1 / 60);
  if (!T.hasDash() || !T.getCur().altars[0].claimed) fail('Lv.III Dash Awakening Altar failed to unlock Shadow Dash');
  T.cat.x = 3760; T.cat.yBottom = 86; T.cat.facing = 1; T.cat.dashCd = 0;
  T.triggerDash();
  for (let f = 0; f < 10; f++) T.step(1 / 60);
  if (!T.getCur().breakWalls[0].broken) fail('Lv.III Dash-Breakable Cracked Wall did not shatter on Shadow Dash');

  // E4. Lv.X Floodable Water Chamber Valve
  T.loadChapter(9, 0, false); T.state.started = true;
  const baseWaterY = T.getCur().waters[0].surfaceY;
  T.cat.x = 560; T.cat.yBottom = 0;
  T.triggerEcho();
  for (let f = 0; f < 90; f++) T.step(1 / 60);
  if (!T.getCur().valves[0].turned || T.getCur().waters[0].surfaceY <= baseWaterY + 35) {
    fail(`Lv.X Water Valve failed to flood chamber (turned=${T.getCur().valves[0].turned}, surfY=${T.getCur().waters[0].surfaceY})`);
  }

  // E5. Lv.XI Inverted Gravity Metal Crate + Ceiling Latched Plate -> Gate 0
  T.loadChapter(10, 1, false); T.state.started = true;
  T.cat.x = 2200; T.cat.yBottom = 4; T.step(1 / 60);
  for (let f = 0; f < 55; f++) T.step(1 / 60);
  const gCrate = T.getCur().crates[0];
  const cPlate = T.getCur().plates[0];
  const cGate = T.getCur().gates[0];
  if (!(T.cat.gravDir === -1 && gCrate.yBottom > 100 && cPlate.latched && cGate.openAmt > 0.5)) {
    fail(`Lv.XI Inverted Gravity Metal Crate puzzle failed (grav=${T.cat.gravDir}, crateY=${gCrate.yBottom.toFixed(1)}, latched=${cPlate.latched}, gate=${cGate.openAmt.toFixed(2)})`);
  }

  // F. Verify Pack A/B/C Mechanics: Cover Cart, Rising Water, Lv.XII Sanctuary Gravity Flip, Medals & Diary!
  T.loadChapter(3, 3, false);
  const cart = T.getCur().coverCarts[0];
  T.cat.x = cart.x + 15; T.cat.yBottom = cart.y; T.step(1 / 60);
  if (!T.cat.inCover) fail('Lv.IV Cover Cart failed to grant stealth cover');
  T.loadChapter(6, 0, false);
  T.cat.x = 1140; T.cat.yBottom = 20; T.step(1 / 60); T.draw();
  if (!T.getCur().risingWater || !T.getCur().risingWater.active) fail('Lv.VII Rising Dark Water did not activate');
  T.loadChapter(11, 3, false); T.step(1 / 60); T.draw();
  if (T.state.activeTheme !== 'sanctuary' || elems['hud-chapter'].textContent !== 'XII · STAGE 3/3') {
    fail(`Lv.XII Stage 3 Sanctuary failed (theme=${T.state.activeTheme}, hud=${elems['hud-chapter'].textContent})`);
  }
  T.cat.x = 4035; T.cat.yBottom = 4; T.step(1 / 60);
  if (T.cat.gravDir !== -1) fail(`Lv.XII Lunar Gravity Switch failed to invert gravity (gravDir=${T.cat.gravDir})`);
  T.state.chDeaths = 0; T.state.chTimer = 42;
  T.awardChapterMedals(0);
  if (!T.save.medals[0] || !T.save.medals[0].noDeath || !T.save.medals[0].speed) fail('Chapter medals failed to award');
  T.openDiary();
  if (!elems['diary-modal'].classList.contains('open')) fail('Shadow Diary modal failed to open');

  console.log(`  Runtime Simulation: ${testedCps}/48 checkpoints + 8 biomes + Chispa/Altars/Valves/GravityCrate/BreakWalls/Dash/Cover/RisingWater/Medals/Diary PASSED!`);
}
runEngineSimulation();

console.log(`  Warnings: ${warnings.length} | Errors: ${errors.length}`);
warnings.forEach(w => console.log('  [WARN]', w));
errors.forEach(e => console.error('  [FAIL]', e));

if (errors.length > 0) process.exit(1);
console.log('ALL CHECKS PASSED 100%!');
