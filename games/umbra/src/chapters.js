// =========================================================================
// UMBRA v25 — 12 EXPANSIVE MULTI-STAGE LEVELS · PROGRESSIVE DIFFICULTY (I Suave -> XII Limbo · ~45 min)
// Each level spans ~5,640–5,940px across 3 visually distinct Stages with carved Stage Archways.
// Cat Physics: w=30, h=24, maxJumpH=124.7px, maxJumpGap=168px, springApex=217px.
// =========================================================================
const CHAPTERS = [
  // =======================================================================
  // NIVEL I · EL DESPERTAR (5,640px · diff 0.00 · Bosque -> Gruta -> Lluvia)
  // =======================================================================
  {
    roman: 'I', shortTitle: 'I · DESPERTAR', num: 'NIVEL I', name: 'EL DESPERTAR',
    diff: 0.00, diffStars: '★☆☆☆☆', diffLabel: '★☆☆☆☆ SUAVE',
    story: 'La noche del eclipse partió el bosque. Al despertar, Alba ya no estaba.',
    skyTone: [14, 58, 156, 202], moonSize: 34, worldW: 5640,
    spawn: { x: 92, y: 0 },
    stages: [
      { startX: 0,    gateY: 0,   cpIdx: 0, short: 'BOSQUE',  name: 'CLARO DE NIEBLA',     theme: 'forest', skyTone: [14, 58, 156, 202], hint: 'Libera a Chispa en el santuario dorado y calma la raíz sombría con ✦ ECO.' },
      { startX: 1860, gateY: 112, cpIdx: 1, short: 'GRUTA',   name: 'GRUTA DE CRISTAL',    theme: 'cave',   skyTone: [7, 26, 72, 108],   hint: 'Envía a Chispa (✦ ECO) al sello elevado y salta la sierra de riel.' },
      { startX: 3740, gateY: 112, cpIdx: 3, short: 'LLUVIA',  name: 'PUENTE DE LLUVIA',    theme: 'rain',   skyTone: [10, 44, 126, 178], hint: 'Esquiva el chorro de vapor, baja el puente y cruza las tablas colgantes.' }
    ],
    checkpoints: [
      { x: 92,   y: 0 },
      { x: 1930, y: 112 },
      { x: 2860, y: 112 },
      { x: 3810, y: 112 }
    ],
    memories: [
      { x: 225,  y: 0,   text: '«Un eco luminoso de Alba brilla en el cristal frente a ti. ¡Libérala!»' },
      { x: 2010, y: 112, text: '«Pulsa ✦ ECO (o F) para que Chispa encienda el sello y abra el portón.»' },
      { x: 3890, y: 112, text: '«Al cruzar la tormenta suave verás a Alba más adelante.»' }
    ],
    shards: [
      { x: 1095, y: 215 }, // Stage 1: bouncy mushroom onto high branch!
      { x: 2560, y: 295 }, // Stage 2: lifted by steam updraft vent!
      { x: 4845, y: 215 }  // Stage 3: jump between swinging platforms!
    ],
    albaSighting: { x: 5260, y: 112, triggerX: 5050 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,  h: 900 },
      // STAGE 1: Misty Forest Clearing (0..1860)
      { x: 0,    yBottom: -300, w: 420, h: 300 }, // top=0 -> Chispa Crystal Shrine right at x=295!
      // Easy gap 90px (420..510)
      { x: 510,  yBottom: -300, w: 720, h: 300 }, // Shadow Vine + Mushroom + optional high shard + gentle spikes
      { x: 1030, yBottom: 158,  w: 130, h: 20 },  // High canopy shard branch top=178 (mushroom at 945!)
      // Easy gap 90px (1230..1320)
      { x: 1320, yBottom: -300, w: 380, h: 300 }, // Simple crate step-up onto Stage 2 cliff
      { x: 1700, yBottom: -300, w: 1280, h: 412 }, // top=112 -> Stage 2 Archway at x=1860 + Chispa Seal Gate + Rail Saw + CP2 at 2860!
      // STAGE 2: Crystal Cave (1860..3740)
      { x: 2495, yBottom: 232,  w: 135, h: 20 },  // High cave shard ledge top=252 (vent at 2365!)
      // Cave gap 2980..3210 bridged by 1 gentle crumbling bridge (delay 0.85s)
      { x: 3210, yBottom: -300, w: 940, h: 412 }, // Cave exit + Stage 3 Archway at x=3740! (top=112)
      // STAGE 3: Rainy Bridge & Swinging Canyon (3740..5640)
      // Ravine 4150..4380 crossed by Drawbridge Lever at x=4100!
      { x: 4380, yBottom: -300, w: 280, h: 412 }, // top=112 + Pressurized Steam Jet!
      // Misty canyon 4660..5030 (370px) crossed by Twin Swinging Timber Platforms!
      { x: 5030, yBottom: -300, w: 610, h: 412 }, // Alba sighting + Exit Lantern (top=112)
      { x: 5640, yBottom: -300, w: 80,  h: 900 }
    ],
    altars: [
      { x: 295, y: 0, type: 'echo' }
    ],
    seals: [
      { id: 0, x: 2255, y: 215, gateId: 10, panX: 2305, panY: 155 }
    ],
    cables: [
      { sealId: 0, points: [[2255, 215], [2255, 168], [2316, 168]] }
    ],
    gates: [
      { id: 10, x: 2305, yBottom: 112, w: 22, h: 112, sealIds: [0] }
    ],
    shadowVines: [
      { x: 635, y: 0, h: 82 }
    ],
    railSaws: [
      { minX: 2475, maxX: 2610, y: 112, r: 19, speed: 88, phase: 0 }
    ],
    flameJets: [
      { x: 4595, y: 112, dir: -1, len: 105, period: 3.6, phase: 0.4 }
    ],
    crates: [
      { x: 1525, yBottom: 0, w: 48, h: 48, minX: 1360, maxX: 1652, buoyant: false }
    ],
    springs: [
      { x: 945, y: 0, power: 785 }
    ],
    vents: [
      { x: 2365, y: 112, w: 68, h: 175, always: true }
    ],
    wisps: [
      { x: 2165, y: 146, ampX: 55, ampY: 20, speed: 1.25, phase: 0, r: 12 },
      { x: 3440, y: 162, ampX: 0,  ampY: 36, speed: 1.35, phase: 0.9, r: 12 }
    ],
    spikes: [
      { x: 745,  yBottom: 0,   w: 54, period: 3.5, phase: 0 },
      { x: 2680, yBottom: 112, w: 54, period: 3.5, phase: 0.6 },
      { x: 3860, yBottom: 112, w: 54, period: 3.5, phase: 0.2 }
    ],
    bridges: [
      { x: 3045, yBottom: 94, w: 105, h: 18, delay: 0.85 }
    ],
    levers: [
      { x: 4095, yBottom: 112, bridge: { x: 4150, yBottom: 94, w: 230, h: 18 } }
    ],
    swingPlats: [
      { ax: 4765, ay: 342, len: 230, maxAng: 0.18, speed: 1.25, phase: 0,       w: 96, h: 16 },
      { ax: 4925, ay: 342, len: 230, maxAng: 0.18, speed: 1.25, phase: Math.PI, w: 96, h: 16 }
    ],
    icicles: [
      { x: 3320, topY: 315, baseY: 112 }
    ],
    traps: [
      { x: 1985, yBottom: 112, w: 34, h: 12 },
      { x: 5165, yBottom: 112, w: 34, h: 12 },
      { x: 5365, yBottom: 112, w: 34, h: 12 }
    ],
    boulders: [], crushers: [], waters: [], lifts: [], hLifts: [], saws: [], spiders: [], plates: [],
    searchlights: [
      { ax: 4300, ay: 340, len: 310, spread: 0.18, maxAng: 0.48, speed: 0.60, phase: 0 }
    ],
    ropes: [
      { ax: 1275, ay: 270, len: 195, phase: 0.18 }
    ],
    puddles: [{ x: 140, y: 0, w: 125 }, { x: 3940, y: 112, w: 120 }, { x: 5175, y: 112, w: 115 }],
    crows: [{ x: 575, y: 0 }, { x: 4480, y: 112 }, { x: 5450, y: 112 }],
    props: [
      { type: 'sign', x: 195, y: 0 },
      { type: 'mural', x: 365, y: 0 },
      { type: 'arch', x: 1430, y: 0, h: 104 },
      { type: 'fence', x: 3955, y: 112, w: 80 }, { type: 'banner', x: 4220, y: 112, h: 74 },
      { type: 'ruin', x: 5120, y: 112, h: 90 }
    ],
    exit: { x: 5525, y: 112 }
  },

  // =======================================================================
  // NIVEL II · AGUAS NEGRAS (5,760px · diff 0.09 · Lluvia -> Tormenta -> Gruta)
  // =======================================================================
  {
    roman: 'II', shortTitle: 'II · AGUAS', num: 'NIVEL II', name: 'AGUAS NEGRAS',
    diff: 0.09, diffStars: '★☆☆☆☆', diffLabel: '★☆☆☆☆ TRANQUILO',
    story: 'Sus huellas brillan bajo la lluvia antes de hundirse en las aguas negras.',
    skyTone: [10, 48, 134, 184], moonSize: 30, worldW: 5760,
    spawn: { x: 92, y: 0 },
    stages: [
      { startX: 0,    gateY: 0, cpIdx: 0, short: 'LLUVIA',   name: 'ORILLA DE LLUVIA',     theme: 'rain',  skyTone: [10, 48, 134, 184], hint: 'Empuja la madera al agua profunda y calma las raíces sombrías con Chispa.' },
      { startX: 1900, gateY: 0, cpIdx: 1, short: 'TORMENTA', name: 'DIQUE EN TORMENTA',    theme: 'storm', skyTone: [8, 34, 108, 158],  hint: 'Envía a Chispa (✦ ECO) al sello elevado y esquiva el chorro de vapor.' },
      { startX: 3820, gateY: 0, cpIdx: 3, short: 'CISTERNA', name: 'CISTERNA SUBTERRÁNEA', theme: 'cave',  skyTone: [7, 24, 68, 104],   hint: 'Salta la sierra de riel y flota sobre el lago oscuro.' }
    ],
    checkpoints: [
      { x: 92,   y: 0 },
      { x: 1970, y: 0 },
      { x: 2945, y: 0 },
      { x: 3890, y: 0 }
    ],
    memories: [
      { x: 210,  y: 0, text: '«El agua profunda traga sombras. Empuja la balsa y avanza con Chispa.»' },
      { x: 2050, y: 0, text: '«Pulsa ✦ ECO para que Chispa encienda el sello lunar y abra el portón.»' },
      { x: 3970, y: 0, text: '«Bajo tierra el vapor abre caminos hacia los tesoros.»' }
    ],
    shards: [
      { x: 660,  y: 105 }, // Stage 1: above buoyant raft 1!
      { x: 2635, y: 108 }, // Stage 2: over horizontal storm gondola!
      { x: 4385, y: 198 }  // Stage 3: lifted by cavern steam vent!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,  h: 900 },
      // STAGE 1: Rainy Bank + Buoyant Raft 1 (0..1900)
      { x: 0,    yBottom: -300, w: 560, h: 300 },
      { x: 560,  yBottom: -300, w: 195, h: 195 }, // Deep water 1 (560..755)
      { x: 755,  yBottom: -300, w: 520, h: 300 }, // Spikes + Shadow Vine + wisp
      // Gap 1275..1525 bridged by crumbling bridge
      { x: 1525, yBottom: -300, w: 895, h: 300 }, // Enters Stage 2 Storm Archway at x=1900!
      // STAGE 2: Thunder Storm Dam (1900..3820)
      { x: 2420, yBottom: -300, w: 420, h: 195 },
      { x: 2840, yBottom: -300, w: 520, h: 300 }, // CP2 at 2945 + crusher + Flame Jet + Drawbridge Lever!
      // Storm spillway 3360..3590 bridged by Drawbridge Lever at x=3305!
      { x: 3590, yBottom: -300, w: 980, h: 300 }, // Enters Stage 3 Underground Cistern Cave at x=3820!
      // STAGE 3: Underground Cistern Cave (3820..5760)
      { x: 4320, yBottom: 144,  w: 130, h: 20 },  // High cavern shard ledge top=164 (vent at 4205!)
      // Deep underground lake 4570..4765 (195px) with underwater floor so buoyant raft never sinks!
      { x: 4570, yBottom: -300, w: 195, h: 195 },
      { x: 4765, yBottom: -300, w: 995, h: 300 }, // Rail Saw + Cave wisps + icicles + Exit Lantern
      { x: 5760, yBottom: -300, w: 80,  h: 900 }
    ],
    seals: [
      { id: 0, x: 2310, y: 122, gateId: 10, panX: 2360, panY: 45 }
    ],
    cables: [
      { sealId: 0, points: [[2310, 122], [2310, 60], [2371, 60]] }
    ],
    shadowVines: [
      { x: 1045, y: 0, h: 84 }
    ],
    flameJets: [
      { x: 3250, y: 0, dir: -1, len: 92, period: 3.5, phase: 0.2 }
    ],
    railSaws: [
      { minX: 4820, maxX: 4930, y: 0, r: 19, speed: 92, phase: 0.5 }
    ],
    crates: [
      { x: 415,  yBottom: 0, w: 48, h: 48, minX: 290,  maxX: 705,  buoyant: true },
      { x: 4445, yBottom: 0, w: 48, h: 48, minX: 4330, maxX: 4715, buoyant: true }
    ],
    waters: [
      { x: 560,  w: 195, surfaceY: -14, lethalY: -28 },
      { x: 2420, w: 420, surfaceY: -14, lethalY: -28 },
      { x: 4570, w: 195, surfaceY: -14, lethalY: -28 }
    ],
    hLifts: [
      { minX: 2445, maxX: 2720, yTop: 0, w: 98, h: 16, speed: 74, pauseDur: 1.0 }
    ],
    levers: [
      { x: 3305, yBottom: 0, bridge: { x: 3360, yBottom: -18, w: 230, h: 18 } }
    ],
    vents: [
      { x: 4205, y: 0, w: 68, h: 180, always: true }
    ],
    bridges: [
      { x: 1340, yBottom: -18, w: 118, h: 18, delay: 0.85 }
    ],
    spikes: [
      { x: 920,  yBottom: 0, w: 54, period: 3.4, phase: 0 },
      { x: 1885, yBottom: 0, w: 54, period: 3.4, phase: 0.5 },
      { x: 2225, yBottom: 0, w: 54, period: 3.4, phase: 0.8 },
      { x: 4065, yBottom: 0, w: 54, period: 3.4, phase: 0.3 }
    ],
    wisps: [
      { x: 1135, y: 34, ampX: 60, ampY: 16, speed: 1.25, phase: 0.2, r: 12 },
      { x: 4980, y: 48, ampX: 0,  ampY: 32, speed: 1.3,  phase: 0.5, r: 12 },
      { x: 5340, y: 34, ampX: 70, ampY: 16, speed: 1.3,  phase: 1.5, r: 12 }
    ],
    crushers: [
      { x: 3110, w: 50, baseY: 0, liftH: 106, period: 2.9, phase: 0.2 }
    ],
    icicles: [
      { x: 3985, topY: 205, baseY: 0 },
      { x: 5160, topY: 205, baseY: 0 },
      { x: 5265, topY: 205, baseY: 0 }
    ],
    traps: [
      { x: 1715, yBottom: 0, w: 34, h: 12 },
      { x: 2095, yBottom: 0, w: 34, h: 12 },
      { x: 3715, yBottom: 0, w: 34, h: 12 }
    ],
    gates: [
      { id: 10, x: 2360, yBottom: 0, w: 22, h: 112, sealIds: [0] }
    ],
    boulders: [], lifts: [], swingPlats: [], springs: [], saws: [], spiders: [], plates: [],
    puddles: [{ x: 130, y: 0, w: 120 }, { x: 2005, y: 0, w: 115 }, { x: 5480, y: 0, w: 110 }],
    crows: [{ x: 825, y: 0 }, { x: 2980, y: 0 }, { x: 5510, y: 0 }],
    props: [
      { type: 'fence', x: 150, y: 0, w: 85 },
      { type: 'cagedShadow', x: 1680, y: 0, h: 120 },
      { type: 'ruin', x: 2085, y: 0, h: 92 },
      { type: 'arch', x: 5545, y: 0, h: 108 }
    ],
    exit: { x: 5645, y: 0 }
  },

  // =======================================================================
  // NIVEL III · EL DESFILADERO ROTO (5,820px · diff 0.18 · Bosque -> Nieve -> Fábrica)
  // =======================================================================
  {
    roman: 'III', shortTitle: 'III · CUMBRES', num: 'NIVEL III', name: 'EL DESFILADERO ROTO',
    diff: 0.18, diffStars: '★★☆☆☆', diffLabel: '★★☆☆☆ MODERADO',
    story: 'El puente antiguo cedió detrás de ella. Más allá comienza el frío de las cumbres.',
    skyTone: [12, 52, 142, 190], moonSize: 36, worldW: 5820,
    spawn: { x: 88, y: 86 },
    stages: [
      { startX: 0,    gateY: 86, cpIdx: 0, short: 'ABISMO',  name: 'PUENTES DEL ABISMO',  theme: 'forest',  skyTone: [12, 52, 142, 190], hint: 'Despierta el Destello de Sombra (⚡) en el altar y cruza el abismo.' },
      { startX: 1920, gateY: 86, cpIdx: 1, short: 'NIEVE',   name: 'CUMBRE NEVADA',       theme: 'snow',    skyTone: [20, 72, 178, 228], hint: 'Rompe el muro agrietado con ⚡ SOMBRA antes de la fábrica.' },
      { startX: 3880, gateY: 86, cpIdx: 3, short: 'HIERRO',  name: 'CORREDOR DE HIERRO',  theme: 'factory', skyTone: [11, 42, 118, 168], hint: 'Cruza los chorros de brasas y corre sin dudar hacia el portón.' }
    ],
    checkpoints: [
      { x: 88,   y: 86 },
      { x: 1990, y: 86 },
      { x: 3365, y: 86 },
      { x: 3950, y: 86 }
    ],
    memories: [
      { x: 185,  y: 86, text: '«El altar despierta tu ⚡ Destello de Sombra: esquiva trampas y rompe muros frágiles.»' },
      { x: 2070, y: 86, text: '«La nieve cubre los picos. Mira arriba si oyes crujir el hielo.»' },
      { x: 4035, y: 86, text: '«La placa abre el portón de hierro por unos segundos. ¡Corre!»' }
    ],
    shards: [
      { x: 1095, y: 192 }, // Stage 1: above swinging bridge canyon!
      { x: 2635, y: 296 }, // Stage 2: snow mushroom onto snowy perch!
      { x: 4720, y: 195 }  // Stage 3: leap during timed corridor sprint!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Abyss Bridges & Swinging Canyon (0..1920)
      { x: 0,    yBottom: -300, w: 320,  h: 386 }, // top=86
      // Bridge chasm 1: 320..565
      { x: 565,  yBottom: -300, w: 320,  h: 386 }, // top=86
      // Swinging canyon: 885..1285 (400px) crossed by Twin Swinging Decks!
      { x: 1285, yBottom: -300, w: 1580, h: 386 }, // Enters Stage 2 Snowy Mountain Peak at x=1920! (top=86)
      // STAGE 2: Snowy Alpine Peak (1920..3880)
      { x: 2570, yBottom: 238,  w: 130,  h: 20 },  // High snowy shard perch top=258 (mushroom at 2480!)
      // Alpine Ravine 2865..3295 (430px) crossed by Horizontal Cable Gondola!
      { x: 3295, yBottom: -300, w: 2525, h: 386 }, // CP2 -> Stage 3 Iron Corridor at x=3880 -> Exit! (top=86)
      { x: 5820, yBottom: -300, w: 80,   h: 900 }
    ],
    altars: [
      { x: 195, y: 86, type: 'dash' }
    ],
    breakWalls: [
      { x: 3795, yBottom: 86, w: 22, h: 96, dashBreak: true }
    ],
    shadowVines: [
      { x: 1350, y: 86, h: 84 }
    ],
    railSaws: [
      { minX: 1645, maxX: 1735, y: 86, r: 19, speed: 94, phase: 0.3 }
    ],
    flameJets: [
      { x: 4435, y: 86, dir: -1, len: 102, period: 3.4, phase: 0.5 }
    ],
    bridges: [
      { x: 382, yBottom: 68, w: 118, h: 18, delay: 0.84 }
    ],
    swingPlats: [
      { ax: 1005, ay: 316, len: 230, maxAng: 0.20, speed: 1.25, phase: 0,       w: 98, h: 16 },
      { ax: 1165, ay: 316, len: 230, maxAng: 0.20, speed: 1.25, phase: Math.PI, w: 98, h: 16 }
    ],
    springs: [
      { x: 2480, y: 86, power: 785 }
    ],
    hLifts: [
      { minX: 2890, maxX: 3175, yTop: 86, w: 98, h: 16, speed: 78, pauseDur: 0.95 }
    ],
    icicles: [
      { x: 2215, topY: 285, baseY: 86 },
      { x: 2345, topY: 285, baseY: 86 },
      { x: 3560, topY: 285, baseY: 86 }
    ],
    spikes: [
      { x: 1560, yBottom: 86, w: 54, period: 3.4, phase: 0.2 },
      { x: 2730, yBottom: 86, w: 54, period: 3.4, phase: 0.9 },
      { x: 4530, yBottom: 86, w: 54, period: 3.4, phase: 0.5 }
    ],
    wisps: [
      { x: 720,  y: 120, ampX: 55, ampY: 18, speed: 1.25, phase: 0.4, r: 12 },
      { x: 2280, y: 132, ampX: 0,  ampY: 32, speed: 1.3,  phase: 1.1, r: 12 },
      { x: 3685, y: 118, ampX: 65, ampY: 18, speed: 1.25, phase: 0,   r: 12 }
    ],
    plates: [
      { id: 0, x: 4225, yBottom: 86, w: 56, h: 8, latch: false, timed: 5.8 }
    ],
    gates: [
      { id: 0, x: 4940, yBottom: 86, w: 22, h: 112 }
    ],
    crushers: [
      { x: 5060, w: 50, baseY: 86, liftH: 104, period: 2.85, phase: 0.7 },
      { x: 5215, w: 50, baseY: 86, liftH: 104, period: 2.85, phase: 0.0 },
      { x: 5390, w: 50, baseY: 86, liftH: 104, period: 2.85, phase: 1.3 }
    ],
    traps: [
      { x: 1410, yBottom: 86, w: 34, h: 12 },
      { x: 1765, yBottom: 86, w: 34, h: 12 },
      { x: 3425, yBottom: 86, w: 34, h: 12 },
      { x: 4725, yBottom: 86, w: 34, h: 12 },
      { x: 5540, yBottom: 86, w: 34, h: 12 }
    ],
    crates: [], boulders: [], waters: [], lifts: [], vents: [], levers: [], saws: [], spiders: [],
    puddles: [{ x: 120, y: 86, w: 95 }, { x: 4065, y: 86, w: 100 }],
    crows: [{ x: 640, y: 86 }, { x: 2140, y: 86 }, { x: 5080, y: 86 }],
    props: [
      { type: 'ruin', x: 145, y: 86, h: 84 },
      { type: 'mural', x: 2100, y: 86 },
      { type: 'arch', x: 2635, y: 86, h: 98 },
      { type: 'gear', x: 5305, y: 315, r: 52 }, { type: 'arch', x: 5610, y: 86, h: 106 }
    ],
    exit: { x: 5705, y: 86 }
  },

  // =======================================================================
  // NIVEL IV · LA FÁBRICA DE HIERRO (5,840px · diff 0.27 · Fábrica -> Gruta -> Tormenta)
  // =======================================================================
  {
    roman: 'IV', shortTitle: 'IV · FÁBRICA', num: 'NIVEL IV', name: 'LA FÁBRICA DE HIERRO',
    diff: 0.27, diffStars: '★★☆☆☆', diffLabel: '★★☆☆☆ CRECIENTE',
    story: 'Las viejas máquinas nunca duermen. Alguien la arrastró hacia las torres altas.',
    skyTone: [11, 44, 124, 174], moonSize: 32, worldW: 5840,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0, cpIdx: 0, short: 'VAPOR',    name: 'SALA DE VAPOR',        theme: 'factory', skyTone: [11, 44, 124, 174], hint: 'Envía a Chispa al sello eléctrico y aprovecha el vapor.' },
      { startX: 1940, gateY: 0, cpIdx: 1, short: 'CALDERAS', name: 'TÚNEL DE CALDERAS',    theme: 'cave',    skyTone: [7, 24, 66, 102],   hint: 'Sube la caja en el montacargas hasta la placa superior.' },
      { startX: 3900, gateY: 0, cpIdx: 3, short: 'TORMENTA', name: 'PASARELA DE TORMENTA', theme: 'storm',   skyTone: [8, 34, 106, 156],  hint: 'Cruza la góndola y las tablas colgantes entre relámpagos.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 2010, y: 0 },
      { x: 3060, y: 0 },
      { x: 3970, y: 0 }
    ],
    memories: [
      { x: 185,  y: 0, text: '«El vapor de las tuberías te eleva sobre los muros de hierro.»' },
      { x: 2095, y: 0, text: '«Coloca la caja sobre el montacargas y llévala arriba.»' },
      { x: 4060, y: 0, text: '«Alba dejó chispas blancas al cruzar la tormenta.»' }
    ],
    shards: [
      { x: 1120, y: 205 }, // Stage 1: lifted by steam vent onto pipe shelf!
      { x: 2630, y: 222 }, // Stage 2: jump above upper balcony plate!
      { x: 4680, y: 112 }  // Stage 3: over storm gondola!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1 + STAGE 2 continuous factory & underground boiler tunnel (0..3460)
      { x: 0,    yBottom: -300, w: 3460, h: 300 },
      { x: 1055, yBottom: 145,  w: 130,  h: 20 },  // Stage 1 pipe shelf top=165 (vent at 945!)
      { x: 2390, yBottom: 126,  w: 335,  h: 22 },  // Stage 2 upper balcony top=148 (lift at 2290!)
      // Cave ravine 3460..3690 bridged by Drawbridge Lever at x=3405!
      { x: 3690, yBottom: -300, w: 760,  h: 300 }, // Enters Stage 3 Storm Archway at x=3900!
      // STAGE 3: Storm Gondola (4450..4870) + Swinging Canyon (5140..5420)
      { x: 4870, yBottom: -300, w: 270,  h: 300 },
      { x: 5420, yBottom: -300, w: 420,  h: 300 }, // Final saw + Exit
      { x: 5840, yBottom: -300, w: 80,   h: 900 }
    ],
    seals: [
      { id: 0, x: 845, y: 115, electricId: 0 }
    ],
    cables: [
      { sealId: 0, points: [[845, 115], [845, 12]] }
    ],
    railSaws: [
      { minX: 1495, maxX: 1595, y: 0, r: 19, speed: 96, phase: 0 }
    ],
    flameJets: [
      { x: 1895, y: 0, dir: -1, len: 100, period: 3.3, phase: 0.2 },
      { x: 3355, y: 0, dir: -1, len: 105, period: 3.3, phase: 1.0 }
    ],
    vents: [
      { x: 945, y: 0, w: 68, h: 185, period: 3.6, phase: 0, activeFrac: 0.72 }
    ],
    crates: [
      { x: 2145, yBottom: 0, w: 46, h: 46, minX: 2080, maxX: 2622, buoyant: false }
    ],
    lifts: [
      { x: 2290, w: 98, h: 16, minY: 0, maxY: 148, speed: 64, pauseDur: 1.5 }
    ],
    plates: [
      { id: 0, x: 2610, yBottom: 148, w: 60, h: 8, latch: false, timed: 0 }
    ],
    gates: [
      { id: 0, x: 2790, yBottom: 0, w: 22, h: 112 }
    ],
    levers: [
      { x: 3405, yBottom: 0, bridge: { x: 3460, yBottom: -18, w: 230, h: 18 } }
    ],
    hLifts: [
      { minX: 4475, maxX: 4750, yTop: 0, w: 98, h: 16, speed: 78, pauseDur: 0.95 }
    ],
    swingPlats: [
      { ax: 5280, ay: 230, len: 230, maxAng: 0.24, speed: 1.25, phase: 0.4, w: 100, h: 16 }
    ],
    crushers: [
      { x: 380,  w: 48, baseY: 0, liftH: 104, period: 2.85, phase: 0.0 },
      { x: 540,  w: 48, baseY: 0, liftH: 104, period: 2.85, phase: 1.2 },
      { x: 700,  w: 48, baseY: 0, liftH: 104, period: 2.85, phase: 2.2 },
      { x: 3800, w: 48, baseY: 0, liftH: 104, period: 2.80, phase: 0.8 },
      { x: 4220, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 0.4 },
      { x: 4350, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 1.5 }
    ],
    spikes: [
      { x: 245,  yBottom: 0, w: 54, period: 3.4, phase: 0.3 },
      { x: 1420, yBottom: 0, w: 54, period: 3.4, phase: 0 },
      { x: 1640, yBottom: 0, w: 54, period: 3.4, phase: 1.2 },
      { x: 4985, yBottom: 0, w: 54, period: 3.4, phase: 0.6 }
    ],
    wisps: [
      { x: 1790, y: 34, ampX: 50, ampY: 18, speed: 1.3,  phase: 0.8, r: 12 },
      { x: 3205, y: 44, ampX: 0,  ampY: 32, speed: 1.3,  phase: 0.2, r: 12 },
      { x: 4625, y: 44, ampX: 50, ampY: 20, speed: 1.25, phase: 0.5, r: 12 }
    ],
    saws: [
      { ax: 1235, ay: 278, len: 236, maxAng: 0.48, speed: 1.45, phase: 0.0, r: 24 },
      { ax: 5560, ay: 278, len: 236, maxAng: 0.50, speed: 1.48, phase: 0.3, r: 24 }
    ],
    traps: [
      { x: 2945, yBottom: 0, w: 34, h: 12 },
      { x: 4110, yBottom: 0, w: 34, h: 12 }
    ],
    electrics: [
      { x: 815, y: 0, w: 68, period: 3.3, phase: 0.4 }
    ],
    coverCarts: [
      { minX: 4165, maxX: 4330, y: 0, w: 74, h: 66, speed: 52 }
    ],
    boulders: [], waters: [], bridges: [], springs: [], icicles: [], spiders: [],
    searchlights: [
      { ax: 4320, ay: 300, len: 330, spread: 0.18, maxAng: 0.52, speed: 0.72, phase: 0.6 }
    ],
    puddles: [{ x: 135, y: 0, w: 95 }, { x: 4020, y: 0, w: 105 }],
    crows: [{ x: 685, y: 0 }, { x: 2500, y: 148 }, { x: 5460, y: 0 }],
    props: [
      { type: 'gear', x: 460, y: 235, r: 48 }, { type: 'gear', x: 1530, y: 235, r: 52 },
      { type: 'cagedShadow', x: 2070, y: 0, h: 115 },
      { type: 'banner', x: 3910, y: 0, h: 78 },
      { type: 'ruin', x: 3770, y: 0, h: 86 }, { type: 'arch', x: 5640, y: 0, h: 108 }
    ],
    exit: { x: 5725, y: 0 }
  },

  // =======================================================================
  // NIVEL V · EL LAGO DEL ECO (5,860px · diff 0.36 · Bosque -> Lluvia -> Nieve)
  // =======================================================================
  {
    roman: 'V', shortTitle: 'V · LAGO', num: 'NIVEL V', name: 'EL LAGO DEL ECO',
    diff: 0.36, diffStars: '★★★☆☆', diffLabel: '★★★☆☆ DESAFIANTE',
    story: 'Bajo el agua quieta duermen los reflejos de quienes dudaron en cruzar.',
    skyTone: [12, 52, 146, 198], moonSize: 38, worldW: 5860,
    spawn: { x: 90, y: 0 },
    stages: [
      { startX: 0,    gateY: 0, cpIdx: 0, short: 'COSTA',   name: 'COSTA BRUMOSA',     theme: 'forest', skyTone: [12, 52, 146, 198], hint: 'Cruza las aguas tranquilas y las tablas colgantes.' },
      { startX: 1940, gateY: 0, cpIdx: 1, short: 'ISLA',    name: 'ISLA DEL ECO',      theme: 'rain',   skyTone: [10, 44, 128, 180], hint: 'Gira la válvula para subir el agua y empuja la balsa desde la repisa.' },
      { startX: 3920, gateY: 0, cpIdx: 3, short: 'GLACIAR', name: 'GLACIAR HELADO',    theme: 'snow',   skyTone: [20, 72, 178, 228], hint: 'Nieve, vapor ascendente y hongos entre picos blancos.' }
    ],
    checkpoints: [
      { x: 90,   y: 0 },
      { x: 2010, y: 0 },
      { x: 3145, y: 0 },
      { x: 3990, y: 0 }
    ],
    memories: [
      { x: 190,  y: 0, text: '«Alba cruzó sobre maderas rotas. Aún escucho su eco.»' },
      { x: 2095, y: 0, text: '«Usa la válvula hidráulica (o ✦ ECO) para elevar el agua del estanque.»' },
      { x: 4070, y: 0, text: '«El frío del glaciar congela el eco sobre las cumbres.»' }
    ],
    shards: [
      { x: 655,  y: 105 }, // Stage 1: over Deep Water 1
      { x: 2630, y: 112 }, // Stage 2: over Deep Water 2
      { x: 4725, y: 215 }  // Stage 3: high snow mushroom perch!
    ],
    albaSighting: { x: 2260, y: 0, triggerX: 2035 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,  h: 900 },
      // STAGE 1: Foggy Shore + Raft 1 + Swinging Inlet (0..1940)
      { x: 0,    yBottom: -300, w: 555, h: 300 },
      { x: 555,  yBottom: -300, w: 195, h: 195 }, // Deep water 1
      { x: 750,  yBottom: -300, w: 470, h: 300 }, // Spider + spikes + trap
      // Misty inlet 1220..1580 (360px) crossed by Twin Swinging Decks!
      { x: 1580, yBottom: -300, w: 950, h: 300 }, // Enters Stage 2 Rainy Island at x=1940!
      // STAGE 2: Rainy Echo Island + Drop Raft 2 + Drawbridge (1940..3920)
      { x: 2350, yBottom: 62,   w: 180, h: 22 },  // Raised shelf top=84
      { x: 2530, yBottom: -300, w: 200, h: 195 }, // Deep water 2 (valve-floodable!)
      { x: 2730, yBottom: -300, w: 690, h: 300 }, // Crusher + spikes + CP2 at 3145 + Lever at 3365!
      // Flooded moat 3420..3650 bridged by Drawbridge Lever at 3365!
      { x: 3650, yBottom: -300, w: 1470, h: 300 }, // Enters Stage 3 Frozen Glacier at x=3920!
      // STAGE 3: Frozen Snow Glacier (3920..5860)
      { x: 4660, yBottom: 152,  w: 130, h: 20 },  // High snow perch top=172 (mushroom at 4575!)
      // Glacial chasm 5120..5225 (105px)
      { x: 5225, yBottom: -300, w: 635, h: 300 }, // Crusher + saw + trap + Exit
      { x: 5860, yBottom: -300, w: 80,  h: 900 }
    ],
    valves: [
      { id: 0, x: 2280, y: 0, panX: 2630, panY: 30 }
    ],
    cables: [
      { valveId: 0, points: [[2280, 14], [2535, 14], [2535, -14]] }
    ],
    shadowVines: [
      { x: 1835, y: 0, h: 86 },
      { x: 4620, y: 0, h: 86 }
    ],
    railSaws: [
      { minX: 3825, maxX: 3915, y: 0, r: 19, speed: 98, phase: 0.4 }
    ],
    crates: [
      { x: 410,  yBottom: 0,  w: 48, h: 48, minX: 310,  maxX: 700,  buoyant: true },
      { x: 2410, yBottom: 84, w: 48, h: 48, minX: 2360, maxX: 2680, buoyant: true }
    ],
    waters: [
      { x: 555,  w: 195, surfaceY: -14, lethalY: -28 },
      { x: 2530, w: 200, surfaceY: -14, lethalY: -28, valveId: 0, raisedSurfaceY: 44 }
    ],
    swingPlats: [
      { ax: 1320, ay: 230, len: 230, maxAng: 0.17, speed: 1.25, phase: 0,       w: 96, h: 16 },
      { ax: 1480, ay: 230, len: 230, maxAng: 0.17, speed: 1.25, phase: Math.PI, w: 96, h: 16 }
    ],
    levers: [
      { x: 3365, yBottom: 0, bridge: { x: 3420, yBottom: -18, w: 230, h: 18 } }
    ],
    springs: [
      { x: 4575, y: 0, power: 785 }
    ],
    vents: [
      { x: 5030, y: 0, w: 68, h: 165, always: true }
    ],
    spiders: [
      { x: 860, baseY: 0 }
    ],
    icicles: [
      { x: 4235, topY: 205, baseY: 0 },
      { x: 4370, topY: 205, baseY: 0 },
      { x: 4475, topY: 205, baseY: 0 }
    ],
    spikes: [
      { x: 965,  yBottom: 0, w: 54, period: 3.4, phase: 0.2 },
      { x: 2150, yBottom: 0, w: 54, period: 3.4, phase: 0.5 },
      { x: 2945, yBottom: 0, w: 54, period: 3.4, phase: 0.8 },
      { x: 4735, yBottom: 0, w: 54, period: 3.4, phase: 0.4 }
    ],
    crushers: [
      { x: 2835, w: 50, baseY: 0, liftH: 104, period: 2.8,  phase: 0.2 },
      { x: 5270, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 0.8 }
    ],
    wisps: [
      { x: 1745, y: 34, ampX: 60, ampY: 18, speed: 1.25, phase: 0,   r: 12 },
      { x: 3775, y: 34, ampX: 55, ampY: 18, speed: 1.3,  phase: 0.5, r: 12 },
      { x: 4885, y: 48, ampX: 0,  ampY: 32, speed: 1.3,  phase: 1.0, r: 12 }
    ],
    saws: [
      { ax: 5510, ay: 278, len: 236, maxAng: 0.40, speed: 1.5, phase: 0.5, r: 24 }
    ],
    traps: [
      { x: 1110, yBottom: 0, w: 34, h: 12 },
      { x: 1930, yBottom: 0, w: 34, h: 12 },
      { x: 3255, yBottom: 0, w: 34, h: 12 },
      { x: 4130, yBottom: 0, w: 34, h: 12 }
    ],
    boulders: [], bridges: [], lifts: [], hLifts: [], plates: [], gates: [],
    ropes: [
      { ax: 4680, ay: 285, len: 200, phase: -0.2 }
    ],
    spiderChase: { triggerX: 340, startX: 60, stopX: 1620, baseY: 0, speed: 126 },
    puddles: [{ x: 125, y: 0, w: 110 }, { x: 2045, y: 0, w: 110 }, { x: 5600, y: 0, w: 105 }],
    crows: [{ x: 825, y: 0 }, { x: 2800, y: 0 }, { x: 5300, y: 0 }],
    props: [{ type: 'arch', x: 835, y: 0, h: 108 }, { type: 'ruin', x: 2440, y: 84, h: 72 }, { type: 'arch', x: 5650, y: 0, h: 108 }],
    exit: { x: 5745, y: 0 }
  },

  // =======================================================================
  // NIVEL VI · LOS PÉNDULOS DEL RELOJ (5,880px · diff 0.45 · Fábrica -> Tormenta -> Gruta)
  // =======================================================================
  {
    roman: 'VI', shortTitle: 'VI · RELOJ', num: 'NIVEL VI', name: 'LOS PÉNDULOS DEL RELOJ',
    diff: 0.45, diffStars: '★★★☆☆', diffLabel: '★★★☆☆ TENSO',
    story: 'El gran reloj del valle marca una sola hora desde el eclipse: la noche eterna.',
    skyTone: [10, 42, 122, 172], moonSize: 34, worldW: 5880,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0,  cpIdx: 0, short: 'RELOJ',    name: 'GALERÍA DEL RELOJ',  theme: 'factory', skyTone: [10, 42, 122, 172], hint: 'Los péndulos y tablas colgantes llevan el compás.' },
      { startX: 1960, gateY: 64, cpIdx: 1, short: 'TORMENTA', name: 'VIGAS DE TORMENTA',  theme: 'storm',   skyTone: [8, 34, 106, 156],  hint: 'Cruza la góndola y salta la roca en el barranco.' },
      { startX: 3940, gateY: 64, cpIdx: 3, short: 'BÓVEDA',   name: 'BÓVEDA DEL TIEMPO',  theme: 'cave',    skyTone: [7, 24, 68, 104],   hint: 'Apaga el arco con Chispa y rompe el muro agrietado con ⚡.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 2030, y: 64 },
      { x: 3200, y: 64 },
      { x: 4010, y: 64 }
    ],
    memories: [
      { x: 180,  y: 0,  text: '«Las agujas se detuvieron cuando se apagó la luna.»' },
      { x: 2110, y: 64, text: '«Cruza las vigas bajo los relámpagos sin perder el pulso.»' },
      { x: 4090, y: 64, text: '«La bóveda solo te da un respiro para cruzar su portón.»' }
    ],
    shards: [
      { x: 965,  y: 162 }, // Stage 1: above swinging clock platform!
      { x: 2800, y: 168 }, // Stage 2: over storm gondola!
      { x: 4680, y: 174 }  // Stage 3: during cave timed sprint!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Clock Gallery + Swinging Platforms (0..1960)
      { x: 0,    yBottom: -300, w: 720,  h: 300 }, // Twin saws (top=0)
      // Clock chasm 720..1210 (490px) crossed by Twin Swinging Decks!
      { x: 1210, yBottom: -300, w: 320,  h: 300 }, // top=0 -> jump up 64px to Stage 2 terrace!
      { x: 1530, yBottom: -300, w: 1050, h: 364 }, // top=64 -> Enters Stage 2 Storm Archway at x=1960!
      // STAGE 2: Storm Gondola (2580..3010) + Boulder Terrace (3010..3940)
      { x: 3010, yBottom: -300, w: 2210, h: 364 }, // CP2 at 3200 -> Stage 3 Cave Archway at x=3940 -> Timed Gate! (top=64)
      // STAGE 3: Cave Drawbridge (5220..5450) -> Exit (5450..5880)
      { x: 5450, yBottom: -300, w: 430,  h: 364 }, // top=64
      { x: 5880, yBottom: -300, w: 80,   h: 900 }
    ],
    seals: [
      { id: 0, x: 4945, y: 175, electricId: 0 }
    ],
    cables: [
      { sealId: 0, points: [[4945, 175], [4945, 76]] }
    ],
    breakWalls: [
      { x: 5090, yBottom: 64, w: 22, h: 96, dashBreak: true }
    ],
    railSaws: [
      { minX: 405, maxX: 495, y: 0, r: 19, speed: 100, phase: 0.2 },
      { minX: 4345, maxX: 4430, y: 64, r: 19, speed: 104, phase: 0.7 }
    ],
    flameJets: [
      { x: 2265, y: 64, dir: -1, len: 95, period: 3.2, phase: 0.4 }
    ],
    swingPlats: [
      { ax: 855,  ay: 230, len: 230, maxAng: 0.28, speed: 1.22, phase: 0,       w: 100, h: 16 },
      { ax: 1075, ay: 230, len: 230, maxAng: 0.28, speed: 1.22, phase: Math.PI, w: 100, h: 16 }
    ],
    hLifts: [
      { minX: 2605, maxX: 2890, yTop: 64, w: 98, h: 16, speed: 78, pauseDur: 0.95 }
    ],
    levers: [
      { x: 5165, yBottom: 64, bridge: { x: 5220, yBottom: 46, w: 230, h: 18 } }
    ],
    saws: [
      { ax: 305,  ay: 278, len: 236, maxAng: 0.40, speed: 1.4,  phase: 0,       r: 24 },
      { ax: 595,  ay: 278, len: 236, maxAng: 0.40, speed: 1.4,  phase: Math.PI, r: 24 },
      { ax: 1815, ay: 342, len: 236, maxAng: 0.38, speed: 1.46, phase: 0.6,     r: 24 },
      { ax: 5645, ay: 342, len: 236, maxAng: 0.44, speed: 1.5,  phase: 0.2,     r: 24 }
    ],
    crushers: [
      { x: 1585, w: 48, baseY: 64, liftH: 104, period: 2.8,  phase: 0.5 },
      { x: 2310, w: 50, baseY: 64, liftH: 104, period: 2.85, phase: 0.0 },
      { x: 2445, w: 48, baseY: 64, liftH: 104, period: 2.8,  phase: 1.4 },
      { x: 4645, w: 50, baseY: 64, liftH: 104, period: 2.85, phase: 0.6 }
    ],
    boulders: [
      { x: 3680, y: 315, r: 24, triggerX: 3390, dir: -1, speed: 162, stopX: 3040, floorY: 64 }
    ],
    spikes: [
      { x: 2175, yBottom: 64, w: 54, period: 3.4, phase: 1.1 },
      { x: 3825, yBottom: 64, w: 54, period: 3.4, phase: 0.3 },
      { x: 4465, yBottom: 64, w: 54, period: 3.4, phase: 0.9 }
    ],
    wisps: [
      { x: 3325, y: 98,  ampX: 45, ampY: 18, speed: 1.28, phase: 0.5, r: 12 },
      { x: 3785, y: 98,  ampX: 48, ampY: 18, speed: 1.3,  phase: 0.2, r: 12 },
      { x: 5015, y: 98,  ampX: 52, ampY: 18, speed: 1.25, phase: 0.4, r: 12 },
      { x: 5510, y: 112, ampX: 0,  ampY: 32, speed: 1.3,  phase: 0.8, r: 12 }
    ],
    plates: [{ id: 0, x: 4265, yBottom: 64, w: 56, h: 8, latch: false, timed: 5.8 }],
    gates: [{ id: 0, x: 4865, yBottom: 64, w: 22, h: 112 }],
    traps: [
      { x: 1365, yBottom: 0,  w: 34, h: 12 },
      { x: 3720, yBottom: 64, w: 34, h: 12 },
      { x: 4145, yBottom: 64, w: 34, h: 12 }
    ],
    electrics: [
      { x: 4915, y: 64, w: 64, period: 3.1, phase: 0.4 }
    ],
    coverCarts: [
      { minX: 4490, maxX: 4720, y: 64, w: 74, h: 66, speed: 56 }
    ],
    crates: [], waters: [], bridges: [], lifts: [], vents: [], springs: [], icicles: [], spiders: [],
    searchlights: [
      { ax: 3490, ay: 360, len: 330, spread: 0.18, maxAng: 0.52, speed: 0.84, phase: 0.3 },
      { ax: 4580, ay: 340, len: 320, spread: 0.18, maxAng: 0.56, speed: 0.80, phase: 1.2 }
    ],
    puddles: [{ x: 125, y: 0, w: 100 }, { x: 2055, y: 64, w: 90 }, { x: 5510, y: 64, w: 90 }],
    crows: [{ x: 660, y: 0 }, { x: 3100, y: 64 }, { x: 5680, y: 64 }],
    props: [
      { type: 'gear', x: 470, y: 230, r: 58 }, { type: 'gear', x: 2360, y: 295, r: 52 },
      { type: 'banner', x: 4320, y: 64, h: 82 },
      { type: 'arch', x: 5690, y: 64, h: 108 }
    ],
    exit: { x: 5770, y: 64 }
  },

  // =======================================================================
  // NIVEL VII · LA TORRE INVERTIDA (5,740px · diff 0.54 · Bosque -> Fábrica -> Nieve)
  // =======================================================================
  {
    roman: 'VII', shortTitle: 'VII · TORRE', num: 'NIVEL VII', name: 'LA TORRE INVERTIDA',
    diff: 0.54, diffStars: '★★★★☆', diffLabel: '★★★★☆ DIFÍCIL',
    story: 'Más arriba de las copas, la niebla se congela entre torres de acero.',
    skyTone: [13, 52, 146, 198], moonSize: 40, worldW: 5740,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0,   cpIdx: 0, short: 'BASE',    name: 'BASE DE LA TORRE',   theme: 'forest',  skyTone: [13, 52, 146, 198], hint: 'Usa el hongo y el vapor esquivando las arañas del dosel.' },
      { startX: 1860, gateY: 148, cpIdx: 1, short: 'TRACCIÓN',name: 'PISO DE PALANCAS',   theme: 'factory', skyTone: [11, 44, 126, 176], hint: 'Enciende ambos sellos con Chispa para abrir el portón superior.' },
      { startX: 3820, gateY: 268, cpIdx: 3, short: 'ALMENAS', name: 'ALMENAS NEVADAS',    theme: 'snow',    skyTone: [20, 72, 178, 228], hint: 'Cruza los carámbanos rápidos y las plataformas colgantes.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1930, y: 148 },
      { x: 2940, y: 148 },
      { x: 3890, y: 268 }
    ],
    memories: [
      { x: 185,  y: 0,   text: '«Un hongo gigante y el vapor te elevan hacia la torre.»' },
      { x: 2150, y: 148, text: '«Mantén ✋ JALAR (o E) para arrastrar la caja hacia la izquierda.»' },
      { x: 3970, y: 268, text: '«En las almenas nevadas el hielo cae sin apenas aviso.»' }
    ],
    shards: [
      { x: 750,  y: 222 }, // Stage 1: mushroom bounce onto tower ledge!
      { x: 2770, y: 262 }, // Stage 2: jump above factory floor spikes
      { x: 4865, y: 378 }  // Stage 3: over snowy swinging deck!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Tower Base (0..1850, top=0) -> Lift 1 at x=1745..1843!
      { x: 0,    yBottom: -300, w: 1850, h: 300 },
      { x: 685,  yBottom: 156,  w: 130,  h: 20 }, // High shard perch top=176 (mushroom at 600!)
      // STAGE 2: Mid Tower Factory Deck (1860..3700, top=148) -> Lift 2 at x=3710..3808!
      { x: 1860, yBottom: 126,  w: 1840, h: 22 }, // Stage 2 Archway at 1860 -> Pull-crate puzzle -> Spikes -> 2-Seal Gate -> Lift 2
      // STAGE 3: High Snowy Battlements (3820..5740, top=268)
      { x: 3820, yBottom: 246,  w: 840,  h: 22 }, // Stage 3 Archway at 3820 + snow icicles
      // High Snowy Canyon 4660..5080 (420px) crossed by Twin Swinging Snowy Decks!
      { x: 5080, yBottom: 246,  w: 660,  h: 22 }, // Trap + wisp + saw + Exit!
      { x: 5740, yBottom: -300, w: 80,   h: 900 }
    ],
    seals: [
      { id: 0, x: 3360, y: 260, gateId: 11 },
      { id: 1, x: 3620, y: 265, gateId: 11, panX: 3645, panY: 185 }
    ],
    cables: [
      { sealId: 0, points: [[3360, 260], [3360, 200], [3656, 200]] },
      { sealId: 1, points: [[3620, 265], [3620, 222], [3656, 222]] }
    ],
    lifts: [
      { x: 1745, w: 98, h: 16, minY: 0,   maxY: 148, speed: 64, pauseDur: 1.3 },
      { x: 3710, w: 98, h: 16, minY: 148, maxY: 268, speed: 62, pauseDur: 1.3 }
    ],
    springs: [
      { x: 600, y: 0, power: 785 }
    ],
    vents: [
      { x: 1325, y: 0, w: 68, h: 150, always: true }
    ],
    crates: [
      // Pull left with ✋ JALAR onto plate (x=2235)!
      { x: 2392, yBottom: 148, w: 46, h: 46, minX: 2240, maxX: 2394, buoyant: false }
    ],
    plates: [{ id: 0, x: 2235, yBottom: 148, w: 58, h: 8, latch: false, timed: 0 }],
    gates: [
      { id: 0, x: 2442, yBottom: 148, w: 22, h: 112 },
      { id: 11, x: 3645, yBottom: 148, w: 22, h: 112, sealIds: [0, 1] }
    ],
    shadowVines: [
      { x: 280, y: 0, h: 86 }
    ],
    railSaws: [
      { minX: 1415, maxX: 1510, y: 0, r: 19, speed: 102, phase: 0.1 }
    ],
    flameJets: [
      { x: 3395, y: 148, dir: -1, len: 96, period: 3.2, phase: 0.6 }
    ],
    swingPlats: [
      { ax: 4785, ay: 498, len: 230, maxAng: 0.21, speed: 1.22, phase: 0,       w: 98, h: 16 },
      { ax: 4955, ay: 498, len: 230, maxAng: 0.21, speed: 1.22, phase: Math.PI, w: 98, h: 16 }
    ],
    spiders: [
      { x: 840,  baseY: 0 },
      { x: 2620, baseY: 148 }
    ],
    icicles: [
      { x: 4185, topY: 465, baseY: 268 },
      { x: 4335, topY: 465, baseY: 268 },
      { x: 4485, topY: 465, baseY: 268 },
      { x: 4585, topY: 465, baseY: 268 }
    ],
    spikes: [
      { x: 1060, yBottom: 0,   w: 54, period: 3.4, phase: 0 },
      { x: 2740, yBottom: 148, w: 54, period: 3.4, phase: 0.5 },
      { x: 3255, yBottom: 148, w: 54, period: 3.4, phase: 1.2 },
      { x: 4070, yBottom: 268, w: 54, period: 3.4, phase: 0.7 }
    ],
    crushers: [
      { x: 1185, w: 50, baseY: 0,   liftH: 104, period: 2.75, phase: 0.3 },
      { x: 3440, w: 50, baseY: 148, liftH: 104, period: 2.8,  phase: 0.4 },
      { x: 3565, w: 50, baseY: 148, liftH: 104, period: 2.8,  phase: 1.5 }
    ],
    saws: [
      { ax: 1625, ay: 278, len: 236, maxAng: 0.42, speed: 1.48, phase: 0.0, r: 24 },
      { ax: 5445, ay: 546, len: 236, maxAng: 0.44, speed: 1.5,  phase: 0.5, r: 24 }
    ],
    wisps: [
      { x: 2065, y: 182, ampX: 48, ampY: 18, speed: 1.3,  phase: 0.6, r: 12 },
      { x: 5305, y: 302, ampX: 48, ampY: 18, speed: 1.25, phase: 0.3, r: 12 }
    ],
    traps: [
      { x: 375,  yBottom: 0,   w: 34, h: 12 },
      { x: 495,  yBottom: 0,   w: 34, h: 12 },
      { x: 3110, yBottom: 148, w: 34, h: 12 },
      { x: 5195, yBottom: 268, w: 34, h: 12 }
    ],
    electrics: [
      { x: 2995, y: 148, w: 62, period: 3.0, phase: 0.5 }
    ],
    risingWater: { triggerX: 1120, safeX: 1860, startY: -34, maxY: 116, riseSpeed: 10.5 },
    boulders: [], waters: [], bridges: [], hLifts: [], levers: [],
    searchlights: [
      { ax: 4460, ay: 560, len: 330, spread: 0.18, maxAng: 0.48, speed: 0.78, phase: 0.4 }
    ],
    puddles: [{ x: 125, y: 0, w: 95 }, { x: 1965, y: 148, w: 85 }],
    crows: [{ x: 475, y: 0 }, { x: 2540, y: 148 }, { x: 5155, y: 268 }],
    props: [
      { type: 'ruin', x: 235, y: 0, h: 90 }, { type: 'gear', x: 3060, y: 365, r: 48 },
      { type: 'arch', x: 5540, y: 268, h: 108 }
    ],
    exit: { x: 5625, y: 268 }
  },

  // =======================================================================
  // NIVEL VIII · LA GUARIDA (5,860px · diff 0.64 · Telarañas -> Gruta -> Tormenta)
  // =======================================================================
  {
    roman: 'VIII', shortTitle: 'VIII · GUARIDA', num: 'NIVEL VIII', name: 'LA GUARIDA',
    diff: 0.64, diffStars: '★★★★☆', diffLabel: '★★★★☆ IMPLACABLE',
    story: 'Algo antiguo teje hilos entre los troncos. Cuando tiemblen, retrocede al instante.',
    skyTone: [7, 30, 96, 148], moonSize: 28, worldW: 5860,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0, cpIdx: 0, short: 'HILOS',    name: 'BOSQUE DE TELARAÑAS', theme: 'spider', skyTone: [7, 30, 96, 148],  hint: 'Las arañas golpean rápido: atúrdelas con Chispa (✦) o esquiva.' },
      { startX: 1960, gateY: 0, cpIdx: 1, short: 'NIDO',     name: 'NIDO SUBTERRÁNEO',    theme: 'cave',   skyTone: [6, 20, 62, 98],   hint: 'Salta la roca veloz y cuídate de las estalactitas.' },
      { startX: 3920, gateY: 0, cpIdx: 3, short: 'HUIDA',    name: 'HUIDA EN TORMENTA',   theme: 'storm',  skyTone: [8, 34, 108, 158], hint: 'Escapa del nido entre sierras, prensas y tablas colgantes.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 2030, y: 0 },
      { x: 3045, y: 0 },
      { x: 3990, y: 0 }
    ],
    memories: [
      { x: 185,  y: 0, text: '«Cuando el hilo brille blanco, da un paso atrás o envía a Chispa.»' },
      { x: 2110, y: 0, text: '«Incluso en la guarida subterránea, Alba dejó fragmentos de luz.»' },
      { x: 4070, y: 0, text: '«¡Al fin aire libre! La tormenta cubre tu salida del nido.»' }
    ],
    shards: [
      { x: 965,  y: 108 }, // Stage 1: above web bridge
      { x: 3530, y: 198 }, // Stage 2: lifted by cavern steam vent!
      { x: 4780, y: 112 }  // Stage 3: over storm swinging platforms!
    ],
    albaSighting: { x: 5560, y: 0, triggerX: 5340 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Spider Web Forest (0..1960)
      { x: 0,    yBottom: -300, w: 780,  h: 300 }, // 2 well-spaced rapid canopy spiders!
      // Web chasm 780..1150 bridged by 2 rapid crumbling bridges!
      { x: 1150, yBottom: -300, w: 360,  h: 300 }, // Spikes + trap + Lever at 1455!
      // Ravine 1510..1740 bridged by Drawbridge Lever at 1455!
      { x: 1740, yBottom: -300, w: 2820, h: 300 }, // Crusher -> Stage 2 Cave at 1960 -> Boulder -> Vent -> Stage 3 Storm at 3920!
      // STAGE 2: Cave Shard Ledge
      { x: 3465, yBottom: 144,  w: 130,  h: 20 },  // top=164 (vent at 3350!)
      { x: 4040, yBottom: 158,  w: 220,  h: 22 },  // Stage 3 Lunar Gravity ceiling deck above crusher!
      // STAGE 3: Storm Escape Canyon (4560..4980) crossed by Twin Swinging Decks!
      { x: 4980, yBottom: -300, w: 880,  h: 300 }, // Saw + spider + trap + Alba sighting + Exit!
      { x: 5860, yBottom: -300, w: 80,   h: 900 }
    ],
    bridges: [
      { x: 842,  yBottom: -18, w: 112, h: 18, delay: 0.84 },
      { x: 1005, yBottom: -18, w: 86,  h: 18, delay: 0.84 }
    ],
    levers: [
      { x: 1455, yBottom: 0, bridge: { x: 1510, yBottom: -18, w: 230, h: 18 } }
    ],
    vents: [
      { x: 3350, y: 0, w: 68, h: 180, always: true }
    ],
    shadowVines: [
      { x: 465, y: 0, h: 86 },
      { x: 3115, y: 0, h: 86 }
    ],
    railSaws: [
      { minX: 5535, maxX: 5645, y: 0, r: 20, speed: 106, phase: 0.3 }
    ],
    swingPlats: [
      { ax: 4685, ay: 230, len: 230, maxAng: 0.21, speed: 1.25, phase: 0,       w: 98, h: 16 },
      { ax: 4855, ay: 230, len: 230, maxAng: 0.21, speed: 1.25, phase: Math.PI, w: 98, h: 16 }
    ],
    spiders: [
      { x: 360,  baseY: 0 },
      { x: 585,  baseY: 0 },
      { x: 2925, baseY: 0 },
      { x: 4290, baseY: 0 },
      { x: 5355, baseY: 0 }
    ],
    icicles: [
      { x: 2800, topY: 205, baseY: 0 },
      { x: 3255, topY: 205, baseY: 0 },
      { x: 3640, topY: 205, baseY: 0 }
    ],
    crushers: [
      { x: 1825, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 0.2 },
      { x: 4120, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 0.9 }
    ],
    saws: [
      { ax: 3820, ay: 278, len: 236, maxAng: 0.38, speed: 1.48, phase: 0.0, r: 24 },
      { ax: 5115, ay: 278, len: 236, maxAng: 0.38, speed: 1.5,  phase: 0.6, r: 24 }
    ],
    boulders: [
      { x: 2630, y: 265, r: 24, triggerX: 2345, dir: -1, speed: 165, stopX: 1995, floorY: 0 }
    ],
    wisps: [
      { x: 255,  y: 36, ampX: 38, ampY: 16, speed: 1.25, phase: 0.3, r: 12 },
      { x: 2240, y: 36, ampX: 50, ampY: 16, speed: 1.28, phase: 0.5, r: 12 },
      { x: 3180, y: 46, ampX: 0,  ampY: 30, speed: 1.3,  phase: 0.2, r: 12 },
      { x: 3695, y: 34, ampX: 36, ampY: 16, speed: 1.25, phase: 0.8, r: 12 },
      { x: 5245, y: 48, ampX: 0,  ampY: 32, speed: 1.32, phase: 1.2, r: 12 }
    ],
    spikes: [
      { x: 1255, yBottom: 0, w: 54, period: 3.4, phase: 0.4 },
      { x: 2675, yBottom: 0, w: 54, period: 3.4, phase: 0.8 },
      { x: 3515, yBottom: 0, w: 54, period: 3.4, phase: 0.1 },
      { x: 4420, yBottom: 0, w: 54, period: 3.4, phase: 1.0 }
    ],
    traps: [
      { x: 1365, yBottom: 0, w: 34, h: 12 },
      { x: 5475, yBottom: 0, w: 34, h: 12 }
    ],
    gravSwitches: [
      { x: 4050, y: 0,   targetDir: -1 },
      { x: 4240, y: 120, targetDir: 1 }
    ],
    crates: [], waters: [], lifts: [], hLifts: [], springs: [], plates: [], gates: [],
    searchlights: [
      { ax: 2340, ay: 310, len: 320, spread: 0.18, maxAng: 0.52, speed: 0.85, phase: 0.5 }
    ],
    spiderChase: { triggerX: 2660, startX: 2400, stopX: 3560, baseY: 0, speed: 136 },
    puddles: [{ x: 120, y: 0, w: 95 }, { x: 4035, y: 0, w: 105 }, { x: 5545, y: 0, w: 105 }],
    crows: [{ x: 265, y: 0 }, { x: 5060, y: 0 }, { x: 5625, y: 0 }],
    props: [
      { type: 'ruin', x: 495, y: 0, h: 82 },
      { type: 'cagedShadow', x: 2150, y: 0, h: 120 },
      { type: 'arch', x: 2240, y: 0, h: 108 },
      { type: 'mural', x: 4015, y: 0 },
      { type: 'ruin', x: 5085, y: 0, h: 88 }
    ],
    exit: { x: 5745, y: 0 }
  },

  // =======================================================================
  // NIVEL IX · EL PUENTE DEL ECLIPSE (5,940px · diff 0.74 · Santuario -> Fábrica -> Nieve)
  // =======================================================================
  {
    roman: 'IX', shortTitle: 'IX · PUENTE', num: 'NIVEL IX', name: 'EL PUENTE DEL ECLIPSE',
    diff: 0.74, diffStars: '★★★★☆', diffLabel: '★★★★☆ SOMBRÍO',
    story: 'Las fortalezas antiguas resguardan las cámaras secretas antes de la cima.',
    skyTone: [14, 58, 158, 210], moonSize: 48, worldW: 5940,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0, cpIdx: 0, short: 'CALZADA',  name: 'CALZADA LUNAR',      theme: 'sanctuary', skyTone: [14, 58, 158, 210], hint: 'Péndulos rápidos, arañas y rocas protegen la calzada lunar.' },
      { startX: 1980, gateY: 0, cpIdx: 1, short: 'BASTIÓN',  name: 'BASTIÓN DE HIERRO',  theme: 'factory',   skyTone: [11, 44, 126, 176], hint: 'Sube por el ascensor, deja caer la caja y apaga el cable con Chispa.' },
      { startX: 3980, gateY: 0, cpIdx: 3, short: 'MAR FRÍO', name: 'MAR LUNAR HELADO',   theme: 'snow',      skyTone: [20, 72, 180, 230], hint: 'Carámbanos veloces, lago helado y el tramo final.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 2050, y: 0 },
      { x: 3150, y: 0 },
      { x: 4050, y: 0 }
    ],
    memories: [
      { x: 180,  y: 0, text: '«Su luz me llamó desde el bastión. El rastro sigue bajo las esclusas.»' },
      { x: 2135, y: 0, text: '«Empuja el contrapeso desde el balcón sobre la placa inferior.»' },
      { x: 4135, y: 0, text: '«Un lago helado y una lluvia de cuchillas separan la noche del alba.»' }
    ],
    shards: [
      { x: 1125, y: 112 }, // Stage 1: above swinging lunar bridge!
      { x: 2745, y: 222 }, // Stage 2: jump off drop-crate balcony!
      { x: 4795, y: 115 }  // Stage 3: above lunar water raft!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Lunar Causeway (0..1980)
      { x: 0,    yBottom: -300, w: 920,  h: 300 }, // Crusher + trap + twin spaced saws
      // Lunar chasm 920..1340 (420px) crossed by Twin Swinging Decks!
      { x: 1340, yBottom: -300, w: 1960, h: 300 }, // Clean fast boulder -> Stage 2 Iron Bastion at 1980 -> Drop-crate -> CP2 at 3150!
      { x: 2080, yBottom: 160,  w: 225,  h: 22 },  // Stage 2 Lunar Gravity ceiling deck above spikes & crusher!
      { x: 2475, yBottom: 126,  w: 225,  h: 22 },  // Drop-crate balcony top=148 (ends at 2700 right over plate!)
      // Bastion chasm 3300..3740 (440px) crossed by Horizontal Cable Gondola!
      { x: 3740, yBottom: -300, w: 955,  h: 300 }, // Spider + Enters Stage 3 Frozen Lunar Sea at 3980!
      // STAGE 3: Frozen Lunar Deep Water (4695..4895) + Final Gauntlet + Exit
      { x: 4695, yBottom: -300, w: 200,  h: 195 },
      { x: 4895, yBottom: -300, w: 1045, h: 300 }, // Spider + spikes + crusher + twin spaced saws + Exit!
      { x: 5940, yBottom: -300, w: 80,   h: 900 }
    ],
    seals: [
      { id: 0, x: 2985, y: 118, electricId: 0 }
    ],
    cables: [
      { sealId: 0, points: [[2985, 118], [2985, 12]] }
    ],
    railSaws: [
      { minX: 645, maxX: 730, y: 0, r: 20, speed: 108, phase: 0.0 },
      { minX: 4385, maxX: 4475, y: 0, r: 20, speed: 108, phase: 0.6 }
    ],
    flameJets: [
      { x: 3105, y: 0, dir: -1, len: 96, period: 3.1, phase: 0.4 }
    ],
    swingPlats: [
      { ax: 1045, ay: 230, len: 230, maxAng: 0.21, speed: 1.25, phase: 0,       w: 98, h: 16 },
      { ax: 1215, ay: 230, len: 230, maxAng: 0.21, speed: 1.25, phase: Math.PI, w: 98, h: 16 }
    ],
    lifts: [{ x: 2365, w: 96, h: 16, minY: 0, maxY: 148, speed: 64, pauseDur: 1.3 }],
    hLifts: [{ minX: 3325, maxX: 3620, yTop: 0, w: 98, h: 16, speed: 78, pauseDur: 0.95 }],
    crates: [
      { x: 2545, yBottom: 148, w: 46, h: 46, minX: 2485, maxX: 2720, buoyant: false },
      { x: 4565, yBottom: 0,   w: 48, h: 48, minX: 4380, maxX: 4845, buoyant: true }
    ],
    waters: [{ x: 4695, w: 200, surfaceY: -14, lethalY: -28 }],
    plates: [{ id: 0, x: 2701, yBottom: 0, w: 68, h: 8, latch: false, timed: 0 }],
    gates: [{ id: 0, x: 2885, yBottom: 0, w: 22, h: 112 }],
    vents: [{ x: 5510, y: 0, w: 68, h: 160, always: true }],
    spiders: [
      { x: 3860, baseY: 0 },
      { x: 5005, baseY: 0 }
    ],
    boulders: [
      { x: 1910, y: 265, r: 24, triggerX: 1580, dir: -1, speed: 165, stopX: 1365, floorY: 0 }
    ],
    saws: [
      { ax: 535,  ay: 278, len: 236, maxAng: 0.38, speed: 1.46, phase: Math.PI, r: 24 },
      { ax: 810,  ay: 278, len: 236, maxAng: 0.35, speed: 1.48, phase: 0.2,     r: 24 },
      { ax: 5430, ay: 278, len: 236, maxAng: 0.35, speed: 1.5,  phase: 0.6,     r: 24 },
      { ax: 5710, ay: 278, len: 236, maxAng: 0.35, speed: 1.52, phase: 0.1,     r: 24 }
    ],
    wisps: [
      { x: 425,  y: 34, ampX: 44, ampY: 16, speed: 1.25, phase: 0,   r: 12 },
      { x: 1625, y: 48, ampX: 0,  ampY: 32, speed: 1.3,  phase: 0.8, r: 12 },
      { x: 2945, y: 46, ampX: 0,  ampY: 30, speed: 1.3,  phase: 0.3, r: 12 },
      { x: 5330, y: 36, ampX: 32, ampY: 16, speed: 1.3,  phase: 1.1, r: 12 }
    ],
    icicles: [
      { x: 4190, topY: 205, baseY: 0 },
      { x: 4295, topY: 205, baseY: 0 },
      { x: 4470, topY: 205, baseY: 0 }
    ],
    spikes: [
      { x: 2110, yBottom: 0, w: 54, period: 3.4, phase: 0.6 },
      { x: 3025, yBottom: 0, w: 54, period: 3.4, phase: 0.3 },
      { x: 5105, yBottom: 0, w: 54, period: 3.4, phase: 0.9 }
    ],
    crushers: [
      { x: 225,  w: 50, baseY: 0, liftH: 104, period: 2.8, phase: 0.0 },
      { x: 2225, w: 50, baseY: 0, liftH: 104, period: 2.8, phase: 1.2 },
      { x: 5220, w: 50, baseY: 0, liftH: 104, period: 2.8, phase: 0.4 }
    ],
    traps: [
      { x: 335,  yBottom: 0, w: 34, h: 12 },
      { x: 3205, yBottom: 0, w: 34, h: 12 },
      { x: 4365, yBottom: 0, w: 34, h: 12 }
    ],
    electrics: [
      { x: 2955, y: 0, w: 60, period: 2.9, phase: 0.3 }
    ],
    coverCarts: [
      { minX: 4510, maxX: 4655, y: 0, w: 74, h: 66, speed: 48 }
    ],
    gravSwitches: [
      { x: 2090, y: 0,   targetDir: -1 },
      { x: 2290, y: 122, targetDir: 1 }
    ],
    bridges: [], levers: [], springs: [],
    searchlights: [
      { ax: 1660, ay: 310, len: 320, spread: 0.18, maxAng: 0.50, speed: 0.84, phase: 0.2 },
      { ax: 4720, ay: 320, len: 350, spread: 0.18, maxAng: 0.50, speed: 0.82, phase: 0.9 }
    ],
    puddles: [{ x: 120, y: 0, w: 110 }, { x: 4090, y: 0, w: 95 }, { x: 5680, y: 0, w: 105 }],
    crows: [{ x: 825, y: 0 }, { x: 2610, y: 148 }, { x: 4950, y: 0 }],
    props: [{ type: 'arch', x: 175, y: 0, h: 104 }, { type: 'ruin', x: 1490, y: 0, h: 90 }, { type: 'banner', x: 4580, y: 0, h: 86 }, { type: 'arch', x: 5720, y: 0, h: 118 }],
    exit: { x: 5845, y: 0 }
  },

  // =======================================================================
  // NIVEL X · LA CÁMARA INUNDADA (5,780px · diff 0.84 · Gruta -> Lluvia -> Fábrica)
  // =======================================================================
  {
    roman: 'X', shortTitle: 'X · CÁMARA', num: 'NIVEL X', name: 'LA CÁMARA INUNDADA',
    diff: 0.84, diffStars: '★★★★★', diffLabel: '★★★★★ PROFUNDO',
    story: 'Las esclusas subterráneas guardan sellos olvidados. Inunda el foso y vuelve por las claves.',
    skyTone: [7, 26, 78, 124], moonSize: 42, worldW: 5780,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0,  cpIdx: 0, short: 'ESCLUSA', name: 'ESCLUSA OSCURA',      theme: 'cave',    skyTone: [7, 26, 78, 124],   hint: 'Empuja la balsa, gira la válvula para inundar y sube al piso alto.' },
      { startX: 1920, gateY: 76, cpIdx: 1, short: 'SELLOS',  name: 'PUENTE DE LOS SELLOS', theme: 'rain',    skyTone: [9, 38, 118, 168],  hint: 'Sube al balcón, retrocede para activar el sello 1 y abre el portón.' },
      { startX: 3840, gateY: 76, cpIdx: 3, short: 'BOMBAS',  name: 'CÁMARA DE BOMBAS',    theme: 'factory', skyTone: [11, 42, 124, 174], hint: 'Usa el carro blindado bajo el reflector y cruza el puente levadizo.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1990, y: 76 },
      { x: 3430, y: 76 },
      { x: 3910, y: 76 }
    ],
    memories: [
      { x: 180,  y: 0,  text: '«Gira la válvula para llenar la esclusa y subir flotando en la balsa.»' },
      { x: 2070, y: 76, text: '«El portón exige 2 sellos: sigue los cables luminosos y retrocede al balcón.»' },
      { x: 3990, y: 76, text: '«Acompaña al carro metálico para cruzar bajo el ojo del reflector.»' }
    ],
    shards: [
      { x: 800,  y: 132 }, // Stage 1: above flooded chamber raft!
      { x: 2380, y: 250 }, // Stage 2: backtracking upper seal balcony!
      { x: 5485, y: 185 }  // Stage 3: leap above final saw!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Floodable Sluice Chamber (0..1920)
      { x: 0,    yBottom: -300, w: 660,  h: 300 }, // top=0 -> Valve 0 + Buoyant Raft
      { x: 660,  yBottom: -300, w: 280,  h: 195 }, // Floodable water chamber (660..940, underwater floor)
      { x: 940,  yBottom: -300, w: 2000, h: 376 }, // top=76 -> Electric Seal -> Dash-Break Wall -> Stage 2 at 1920 -> 2-Seal Gate at 2770!
      // STAGE 2: Upper Backtracking Seal Balcony (2210..2530, top=192)
      { x: 2210, yBottom: 172,  w: 320,  h: 20 },
      // Gondola chasm 2940..3360 (420px) crossed by Horizontal Cable Gondola
      { x: 3360, yBottom: -300, w: 1300, h: 376 }, // top=76 -> CP2 -> Boulder -> Stage 3 at 3840 -> Cover Cart -> Lever at 4615!
      // Drawbridge chasm 4660..4890 (230px)
      { x: 4890, yBottom: -300, w: 890,  h: 376 }, // top=76 -> Spider -> Spikes -> Icicle -> Saw -> Trap -> Exit!
      { x: 5780, yBottom: -300, w: 80,   h: 900 }
    ],
    valves: [
      { id: 0, x: 575, y: 0, panX: 800, panY: 45 }
    ],
    seals: [
      { id: 0, x: 1112, y: 188, electricId: 0 },
      { id: 1, x: 2280, y: 246, gateId: 12 },
      { id: 2, x: 2710, y: 218, gateId: 12, panX: 2770, panY: 120 }
    ],
    cables: [
      { valveId: 0, points: [[575, 14], [668, 14], [668, -14]] },
      { sealId: 0, points: [[1112, 188], [1112, 88]] },
      { sealId: 1, points: [[2280, 246], [2280, 145], [2781, 145]] },
      { sealId: 2, points: [[2710, 218], [2710, 165], [2781, 165]] }
    ],
    breakWalls: [
      { x: 1815, yBottom: 76, w: 22, h: 96, dashBreak: true }
    ],
    shadowVines: [
      { x: 1015, y: 76, h: 86 }
    ],
    railSaws: [
      { minX: 1415, maxX: 1525, y: 76, r: 20, speed: 110, phase: 0.2 },
      { minX: 2575, maxX: 2685, y: 76, r: 20, speed: 112, phase: 0.8 }
    ],
    flameJets: [
      { x: 4365, y: 76, dir: -1, len: 98, period: 3.0, phase: 0.3 }
    ],
    crates: [
      { x: 515, yBottom: 0, w: 48, h: 48, minX: 485, maxX: 880, buoyant: true }
    ],
    waters: [
      { x: 660, w: 280, surfaceY: -14, lethalY: -28, valveId: 0, raisedSurfaceY: 74 }
    ],
    springs: [
      { x: 2145, y: 76, power: 785 }
    ],
    vents: [
      { x: 2570, y: 76, w: 68, h: 145, always: true }
    ],
    gates: [
      { id: 12, x: 2770, yBottom: 76, w: 22, h: 112, sealIds: [1, 2] }
    ],
    hLifts: [
      { minX: 2965, maxX: 3240, yTop: 76, w: 98, h: 16, speed: 78, pauseDur: 0.95 }
    ],
    levers: [
      { x: 4615, yBottom: 76, bridge: { x: 4660, yBottom: 58, w: 230, h: 18 } }
    ],
    boulders: [
      { x: 3820, y: 315, r: 24, triggerX: 3560, dir: -1, speed: 164, stopX: 3390, floorY: 76 }
    ],
    spiders: [
      { x: 1665, baseY: 76 },
      { x: 5035, baseY: 76 }
    ],
    saws: [
      { ax: 4465, ay: 354, len: 236, maxAng: 0.36, speed: 1.48, phase: 0.0, r: 24 },
      { ax: 5485, ay: 354, len: 236, maxAng: 0.35, speed: 1.50, phase: 0.5, r: 24 }
    ],
    crushers: [
      { x: 1340, w: 48, baseY: 76, liftH: 104, period: 2.80, phase: 0.2 },
      { x: 2495, w: 48, baseY: 76, liftH: 104, period: 2.80, phase: 0.8 },
      { x: 4225, w: 48, baseY: 76, liftH: 104, period: 2.75, phase: 0.4 }
    ],
    icicles: [
      { x: 1120, topY: 280, baseY: 76 },
      { x: 1225, topY: 280, baseY: 76 },
      { x: 5300, topY: 280, baseY: 76 }
    ],
    spikes: [
      { x: 310,  yBottom: 0,  w: 54, period: 3.4, phase: 0.2 },
      { x: 2245, yBottom: 76, w: 54, period: 3.4, phase: 0.6 },
      { x: 4080, yBottom: 76, w: 54, period: 3.4, phase: 0.4 },
      { x: 5155, yBottom: 76, w: 54, period: 3.4, phase: 0.9 }
    ],
    wisps: [
      { x: 1505, y: 110, ampX: 45, ampY: 18, speed: 1.28, phase: 0.3, r: 12 },
      { x: 2655, y: 110, ampX: 36, ampY: 16, speed: 1.28, phase: 0.9, r: 12 },
      { x: 3150, y: 120, ampX: 45, ampY: 20, speed: 1.28, phase: 0.5, r: 12 },
      { x: 5265, y: 110, ampX: 35, ampY: 18, speed: 1.30, phase: 1.1, r: 12 }
    ],
    traps: [
      { x: 445,  yBottom: 0,  w: 34, h: 12 },
      { x: 2395, yBottom: 76, w: 34, h: 12 },
      { x: 2845, yBottom: 76, w: 34, h: 12 },
      { x: 5650, yBottom: 76, w: 34, h: 12 }
    ],
    electrics: [
      { x: 1080, y: 76, w: 64, period: 2.9, phase: 0.3 }
    ],
    coverCarts: [
      { minX: 4050, maxX: 4280, y: 76, w: 74, h: 66, speed: 54 }
    ],
    searchlights: [
      { ax: 4195, ay: 375, len: 335, spread: 0.18, maxAng: 0.50, speed: 0.82, phase: 0.3 }
    ],
    bridges: [], lifts: [], swingPlats: [], plates: [],
    puddles: [{ x: 125, y: 0, w: 105 }, { x: 2030, y: 76, w: 100 }, { x: 4940, y: 76, w: 105 }],
    crows: [{ x: 245, y: 0 }, { x: 2320, y: 192 }, { x: 5580, y: 76 }],
    props: [
      { type: 'mural', x: 240, y: 0 },
      { type: 'cagedShadow', x: 1450, y: 76, h: 118 },
      { type: 'gear', x: 4320, y: 310, r: 50 },
      { type: 'arch', x: 5690, y: 76, h: 112 }
    ],
    exit: { x: 5725, y: 76 }
  },

  // =======================================================================
  // NIVEL XI · EL LABERINTO GRAVITATORIO (5,840px · diff 0.92 · Santuario -> Fábrica -> Tormenta)
  // =======================================================================
  {
    roman: 'XI', shortTitle: 'XI · GRAVEDAD', num: 'NIVEL XI', name: 'EL LABERINTO GRAVITATORIO',
    diff: 0.92, diffStars: '★★★★★', diffLabel: '★★★★★ GRAVEDAD',
    story: 'Bajo la luna llena el peso se invierte. Los bloques de hierro obedecen al cielo.',
    skyTone: [12, 50, 148, 204], moonSize: 56, worldW: 5840,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0, cpIdx: 0, short: 'NÚCLEO',    name: 'NÚCLEO LUNAR',       theme: 'sanctuary', skyTone: [12, 50, 148, 204], hint: 'Invierte la gravedad para caminar por el techo sobre las trampas.' },
      { startX: 1960, gateY: 0, cpIdx: 1, short: 'INVERTIDA', name: 'CÁMARA INVERTIDA',   theme: 'factory',   skyTone: [10, 40, 122, 174], hint: 'Invierte la gravedad para elevar el bloque de hierro hacia la placa del techo.' },
      { startX: 3900, gateY: 0, cpIdx: 3, short: 'TORRE',     name: 'TORRE DE GRAVEDAD',  theme: 'storm',     skyTone: [9, 36, 114, 166],  hint: 'Alterna gravedad, carro blindado y Destello de Sombra bajo la tormenta.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 2030, y: 0 },
      { x: 3360, y: 0 },
      { x: 3970, y: 0 }
    ],
    memories: [
      { x: 180,  y: 0, text: '«Toca el orbe lunar para caminar boca abajo sobre los abismos.»' },
      { x: 2115, y: 0, text: '«Invierte la gravedad: el bloque de hierro caerá hacia el techo y abrirá el portón.»' },
      { x: 4050, y: 0, text: '«Detrás de esta torre solo queda el Santuario del Eclipse.»' }
    ],
    shards: [
      { x: 1270, y: 112 }, // Stage 1: above twin swinging lunar decks!
      { x: 2450, y: 115 }, // Stage 2: inverted gravity ceiling walk!
      { x: 5585, y: 108 }  // Stage 3: leap over final storm saw!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Lunar Gravity Corridor (0..1960)
      { x: 0,    yBottom: -300, w: 1080, h: 300 }, // top=0
      { x: 320,  yBottom: 162,  w: 470,  h: 22 },  // Stage 1 Ceiling Deck (bottom=162)
      // Swinging Chasm 1080..1460 (380px)
      { x: 1460, yBottom: -300, w: 1400, h: 300 }, // top=0 -> Stage 2 at 1960 -> Inverted Gravity Crate Puzzle -> Gate 0 at 2675!
      { x: 2180, yBottom: 162,  w: 440,  h: 22 },  // Stage 2 Inverted Metal Crate Ceiling Deck (bottom=162)
      // Gondola Chasm 2860..3290 (430px)
      { x: 3290, yBottom: -300, w: 1400, h: 300 }, // top=0 -> CP2 -> Boulder -> Stage 3 at 3900 -> Ceiling Corridor -> Lever at 4630!
      { x: 4130, yBottom: 162,  w: 340,  h: 22 },  // Stage 3 Storm Gravity Ceiling Deck (bottom=162)
      // Drawbridge Chasm 4690..4920 (230px)
      { x: 4920, yBottom: -300, w: 920,  h: 300 }, // top=0 -> Cover Cart + Searchlight -> Spider -> Spikes -> Crusher -> Saw -> Exit!
      { x: 5840, yBottom: -300, w: 80,   h: 900 }
    ],
    gravSwitches: [
      { x: 335,  y: 0,   targetDir: -1 },
      { x: 765,  y: 124, targetDir: 1 },
      { x: 2210, y: 0,   targetDir: -1 },
      { x: 2590, y: 124, targetDir: 1 },
      { x: 4145, y: 0,   targetDir: -1 },
      { x: 4445, y: 124, targetDir: 1 }
    ],
    crates: [
      // Inverted Gravity Metal Crate! Falls UP onto ceiling deck (yBottom=116, top=162) to latch ceiling plate!
      { x: 2340, yBottom: 0, w: 46, h: 46, minX: 2230, maxX: 2540, buoyant: false, gravCrate: true }
    ],
    plates: [
      { id: 0, x: 2335, yBottom: 154, w: 60, h: 8, latch: true, timed: 0, ceiling: true }
    ],
    gates: [
      { id: 0, x: 2675, yBottom: 0, w: 22, h: 112 }
    ],
    seals: [
      { id: 0, x: 2765, y: 118, electricId: 0 }
    ],
    cables: [
      { plateId: 0, points: [[2365, 154], [2686, 154], [2686, 95]] },
      { sealId: 0,  points: [[2765, 118], [2765, 12]] }
    ],
    breakWalls: [
      { x: 4085, yBottom: 0, w: 22, h: 96, dashBreak: true }
    ],
    railSaws: [
      { minX: 790, maxX: 880, y: 0, r: 20, speed: 112, phase: 0.1 },
      { minX: 5230, maxX: 5330, y: 0, r: 20, speed: 114, phase: 0.5 }
    ],
    flameJets: [
      { x: 2425, y: 0, dir: -1, len: 92, period: 3.0, phase: 0.4 },
      { x: 4545, y: 0, dir: -1, len: 96, period: 3.0, phase: 0.9 }
    ],
    swingPlats: [
      { ax: 1185, ay: 230, len: 230, maxAng: 0.19, speed: 1.25, phase: 0,       w: 98, h: 16 },
      { ax: 1355, ay: 230, len: 230, maxAng: 0.19, speed: 1.25, phase: Math.PI, w: 98, h: 16 }
    ],
    hLifts: [
      { minX: 2885, maxX: 3170, yTop: 0, w: 98, h: 16, speed: 78, pauseDur: 0.95 }
    ],
    levers: [
      { x: 4630, yBottom: 0, bridge: { x: 4690, yBottom: -18, w: 230, h: 18 } }
    ],
    boulders: [
      { x: 3820, y: 265, r: 24, triggerX: 3530, dir: -1, speed: 168, stopX: 3315, floorY: 0 }
    ],
    spiders: [
      { x: 1610, baseY: 0 },
      { x: 5045, baseY: 0 }
    ],
    saws: [
      { ax: 5585, ay: 278, len: 236, maxAng: 0.35, speed: 1.50, phase: 0.2, r: 24 }
    ],
    crushers: [
      { x: 520,  w: 48, baseY: 0, liftH: 104, period: 2.80, phase: 0.2 },
      { x: 1745, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 0.7 },
      { x: 4320, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 0.4 },
      { x: 5365, w: 48, baseY: 0, liftH: 104, period: 2.75, phase: 0.9 }
    ],
    icicles: [
      { x: 835,  topY: 205, baseY: 0 },
      { x: 2145, topY: 205, baseY: 0 },
      { x: 4565, topY: 205, baseY: 0 },
      { x: 5290, topY: 205, baseY: 0 }
    ],
    spikes: [
      { x: 400,  yBottom: 0, w: 54, period: 3.4, phase: 0.1 },
      { x: 635,  yBottom: 0, w: 54, period: 3.4, phase: 0.7 },
      { x: 2460, yBottom: 0, w: 54, period: 3.4, phase: 0.4 },
      { x: 4200, yBottom: 0, w: 54, period: 3.4, phase: 0.2 },
      { x: 5160, yBottom: 0, w: 54, period: 3.4, phase: 0.8 }
    ],
    wisps: [
      { x: 905,  y: 34, ampX: 40, ampY: 16, speed: 1.28, phase: 0.2, r: 12 },
      { x: 1270, y: 44, ampX: 45, ampY: 18, speed: 1.28, phase: 0.7, r: 12 },
      { x: 2655, y: 38, ampX: 32, ampY: 16, speed: 1.30, phase: 0.4, r: 12 },
      { x: 3075, y: 42, ampX: 45, ampY: 18, speed: 1.28, phase: 1.0, r: 12 },
      { x: 3650, y: 46, ampX: 0,  ampY: 32, speed: 1.30, phase: 0.5, r: 12 }
    ],
    traps: [
      { x: 975,  yBottom: 0, w: 34, h: 12 },
      { x: 1855, yBottom: 0, w: 34, h: 12 }
    ],
    electrics: [
      { x: 2735, y: 0, w: 62, period: 2.8, phase: 0.5 }
    ],
    coverCarts: [
      { minX: 4990, maxX: 5210, y: 0, w: 74, h: 66, speed: 54 }
    ],
    searchlights: [
      { ax: 5110, ay: 310, len: 330, spread: 0.18, maxAng: 0.50, speed: 0.86, phase: 0.4 }
    ],
    waters: [], bridges: [], lifts: [], vents: [], springs: [],
    puddles: [{ x: 120, y: 0, w: 105 }, { x: 2065, y: 0, w: 95 }, { x: 5680, y: 0, w: 105 }],
    crows: [{ x: 265, y: 0 }, { x: 2295, y: 0 }, { x: 5475, y: 0 }],
    props: [
      { type: 'arch', x: 175, y: 0, h: 112 },
      { type: 'mural', x: 2090, y: 0 },
      { type: 'cagedShadow', x: 3945, y: 0, h: 120 },
      { type: 'gear', x: 2490, y: 275, r: 52 },
      { type: 'arch', x: 5710, y: 0, h: 118 }
    ],
    exit: { x: 5775, y: 0 }
  },

  // =======================================================================
  // NIVEL XII · EL ECLIPSE — GRAN FINAL (5,880px · diff 1.00 · Telarañas -> Tormenta -> Santuario)
  // =======================================================================
  {
    roman: 'XII', shortTitle: 'XII · FINAL', num: 'NIVEL XII · FINAL', name: 'EL ECLIPSE',
    diff: 1.00, diffStars: '★★★★★', diffLabel: '★★★★★ LIMBO',
    story: 'En la cima del valle, una jaula de hierro guarda la única luz del bosque.',
    skyTone: [9, 36, 114, 168], moonSize: 64, worldW: 5880,
    spawn: { x: 88, y: 0 },
    stages: [
      { startX: 0,    gateY: 0, cpIdx: 0, short: 'SOMBRAS',   name: 'SENDERO DE SOMBRAS',    theme: 'spider',    skyTone: [9, 36, 114, 168],  hint: 'Prueba final: arañas letales, puentes fugaces y roca veloz.' },
      { startX: 1960, gateY: 0, cpIdx: 1, short: 'CIMA',      name: 'TORMENTA DE LA CIMA',   theme: 'storm',     skyTone: [10, 40, 124, 178], hint: 'Sierras, prensas y plataformas veloces bajo los relámpagos.' },
      { startX: 3920, gateY: 0, cpIdx: 3, short: 'SANTUARIO', name: 'SANTUARIO DEL ECLIPSE', theme: 'sanctuary', skyTone: [16, 66, 172, 224], hint: 'Supera la última guardia, sube al balcón y libera a Alba.' }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 2030, y: 0 },
      { x: 3120, y: 0 },
      { x: 3990, y: 0 }
    ],
    memories: [
      { x: 180,  y: 0,   text: '«Un último viaje, Noctis. Chispa y tú llegaréis hasta Alba.»' },
      { x: 2110, y: 0,   text: '«La tormenta ruge, pero ya veo la jaula brillar arriba.»' },
      { x: 4680, y: 148, text: '«Empuja el contrapeso sobre la placa para liberar a Alba.»' }
    ],
    shards: [
      { x: 875,  y: 112 }, // Stage 1: above rapid crumbling bridge
      { x: 2635, y: 115 }, // Stage 2: over storm gondola!
      { x: 4920, y: 242 }  // Stage 3: high leap above final release balcony!
    ],
    finaleCage: { x: 5510, topY: 118, groundY: 0 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // STAGE 1: Shadow Path (0..1960)
      { x: 0,    yBottom: -300, w: 720,  h: 300 }, // 2 well-spaced spiders + spikes + wisp
      // Chasm 720..1020 bridged by rapid crumbling bridge (0.50s effective!)
      { x: 1020, yBottom: -300, w: 500,  h: 300 }, // Clean fast boulder + high wisp + Drawbridge Lever at 1465!
      // Ravine 1520..1750 bridged by Drawbridge Lever at 1465!
      { x: 1750, yBottom: -300, w: 670,  h: 300 }, // Clean spider runway -> Stage 2 Summit Storm at x=1960 -> Spider + saw!
      // STAGE 2: Summit Storm Gondola (2420..2860) + Swinging Decks (3340..3740)
      { x: 2860, yBottom: -300, w: 480,  h: 300 }, // Spikes + trap + CP2 at 3120 + fast crusher
      { x: 3740, yBottom: -300, w: 2140, h: 300 }, // Crusher -> Stage 3 Eclipse Sanctuary at 3920 -> Final Gauntlet -> Lift -> Alba!
      { x: 4045, yBottom: 162,  w: 240,  h: 22 },  // Sanctuary Lunar Gravity ceiling arch above spikes & crusher!
      { x: 4630, yBottom: 126,  w: 280,  h: 22 },  // Eclipse Release Balcony top=148
      { x: 5880, yBottom: -300, w: 80,   h: 900 }
    ],
    seals: [
      { id: 0, x: 3910, y: 115, electricId: 0 }
    ],
    cables: [
      { sealId: 0, points: [[3910, 115], [3910, 12]] }
    ],
    bridges: [{ x: 805, yBottom: -18, w: 130, h: 18, delay: 0.84 }],
    levers: [{ x: 1465, yBottom: 0, bridge: { x: 1520, yBottom: -18, w: 230, h: 18 } }],
    hLifts: [{ minX: 2445, maxX: 2740, yTop: 0, w: 98, h: 16, speed: 78, pauseDur: 0.95 }],
    shadowVines: [
      { x: 445, y: 0, h: 86 }
    ],
    railSaws: [
      { minX: 2170, maxX: 2260, y: 0, r: 20, speed: 116, phase: 0.0 },
      { minX: 4270, maxX: 4355, y: 0, r: 20, speed: 118, phase: 0.6 }
    ],
    flameJets: [
      { x: 3175, y: 0, dir: -1, len: 92, period: 2.9, phase: 0.3 }
    ],
    swingPlats: [
      { ax: 3455, ay: 230, len: 230, maxAng: 0.19, speed: 1.25, phase: 0,       w: 98, h: 16 },
      { ax: 3625, ay: 230, len: 230, maxAng: 0.19, speed: 1.25, phase: Math.PI, w: 98, h: 16 }
    ],
    lifts: [{ x: 4520, w: 96, h: 16, minY: 0, maxY: 148, speed: 64, pauseDur: 1.3 }],
    crates: [
      { x: 4695, yBottom: 148, w: 46, h: 46, minX: 4645, maxX: 4842, buoyant: false }
    ],
    plates: [
      { id: 99, x: 4835, yBottom: 148, w: 60, h: 8, latch: true, timed: 0, isCageRelease: true }
    ],
    spiders: [
      { x: 260,  baseY: 0 },
      { x: 540,  baseY: 0 },
      { x: 1865, baseY: 0 },
      { x: 2125, baseY: 0 },
      { x: 5115, baseY: 0 }
    ],
    saws: [
      { ax: 2330, ay: 278, len: 236, maxAng: 0.33, speed: 1.5,  phase: 0.0, r: 24 },
      { ax: 4400, ay: 278, len: 236, maxAng: 0.36, speed: 1.52, phase: 0.4, r: 24 }
    ],
    wisps: [
      { x: 640,  y: 36, ampX: 36, ampY: 16, speed: 1.25, phase: 0,   r: 12 },
      { x: 1275, y: 48, ampX: 0,  ampY: 32, speed: 1.3,  phase: 0.4, r: 12 },
      { x: 2640, y: 44, ampX: 55, ampY: 22, speed: 1.25, phase: 0.8, r: 12 },
      { x: 3540, y: 46, ampX: 0,  ampY: 32, speed: 1.3,  phase: 1.1, r: 12 },
      { x: 4315, y: 42, ampX: 35, ampY: 16, speed: 1.3,  phase: 0.2, r: 12 },
      { x: 4925, y: 48, ampX: 0,  ampY: 32, speed: 1.3,  phase: 0.6, r: 12 }
    ],
    boulders: [
      { x: 1410, y: 265, r: 24, triggerX: 1140, dir: -1, speed: 162, stopX: 1035, floorY: 0 }
    ],
    icicles: [
      { x: 4980, topY: 205, baseY: 0 },
      { x: 5230, topY: 205, baseY: 0 },
      { x: 5325, topY: 205, baseY: 0 }
    ],
    spikes: [
      { x: 365,  yBottom: 0, w: 54, period: 3.4, phase: 0.1 },
      { x: 2930, yBottom: 0, w: 54, period: 3.4, phase: 0.4 },
      { x: 4075, yBottom: 0, w: 54, period: 3.4, phase: 0.9 }
    ],
    crushers: [
      { x: 3220, w: 48, baseY: 0, liftH: 104, period: 2.85, phase: 0.0 },
      { x: 3810, w: 48, baseY: 0, liftH: 104, period: 2.8,  phase: 0.5 },
      { x: 4190, w: 48, baseY: 0, liftH: 104, period: 2.8,  phase: 0.2 }
    ],
    traps: [
      { x: 3040, yBottom: 0, w: 34, h: 12 }
    ],
    electrics: [
      { x: 3882, y: 0, w: 58, period: 2.8, phase: 0.4 }
    ],
    gravSwitches: [
      { x: 4050, y: 0,   targetDir: -1 },
      { x: 4265, y: 124, targetDir: 1 }
    ],
    waters: [], vents: [], springs: [], gates: [],
    searchlights: [
      { ax: 1230, ay: 320, len: 330, spread: 0.18, maxAng: 0.50, speed: 0.88, phase: 1.0 },
      { ax: 4720, ay: 340, len: 360, spread: 0.18, maxAng: 0.50, speed: 0.85, phase: 0.3 }
    ],
    puddles: [{ x: 115, y: 0, w: 105 }, { x: 5185, y: 0, w: 520 }],
    crows: [{ x: 1085, y: 0 }, { x: 4780, y: 148 }],
    props: [
      { type: 'arch', x: 165, y: 0, h: 104 },
      { type: 'cagedShadow', x: 185, y: 0, h: 120 },
      { type: 'mural', x: 4015, y: 0 },
      { type: 'banner', x: 5270, y: 0, h: 96 },
      { type: 'arch', x: 5360, y: 0, h: 142 },
      { type: 'banner', x: 5560, y: 0, h: 96 },
      { type: 'arch', x: 5645, y: 0, h: 142 }
    ],
    exit: null
  }
];
