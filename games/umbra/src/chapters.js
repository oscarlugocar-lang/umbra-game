// =========================================================================
// UMBRA v8 — 10 EXPANSIVE MULTI-ZONE CHAPTERS (30 ZONES · 30 LIGHT SHARDS)
// Each chapter spans ~3,600–4,200px with 3 dynamic zones/biomes & 3 saved checkpoints.
// Cat physics: w=30, h=24, maxJumpH=106px, maxJumpGap=148px, springJumpH=195px.
// =========================================================================
const CHAPTERS = [
  // =======================================================================
  // CAPÍTULO I · EL DESPERTAR (3,720px)
  // Z1: Niebla del Claro -> Z2: Barranco de Lluvia -> Z3: Acantilado de Ceniza
  // =======================================================================
  {
    roman: 'I', shortTitle: 'I · DESPERTAR', num: 'CAPÍTULO I', name: 'EL DESPERTAR',
    story: 'La noche del eclipse partió el bosque. Al despertar, Alba ya no estaba.',
    weather: 'mist', skyTone: [14, 58, 156, 202], moonSize: 34, worldW: 3720,
    spawn: { x: 92, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Niebla del Claro',     weather: 'mist', skyTone: [14, 58, 156, 202] },
      { startX: 1280, name: 'Zona 2 · Barranco de Lluvia',   weather: 'rain', skyTone: [10, 48, 134, 184] },
      { startX: 2490, name: 'Zona 3 · Acantilado de Ceniza', weather: 'ash',  skyTone: [15, 56, 148, 196] }
    ],
    checkpoints: [
      { x: 92,   y: 0 },
      { x: 1320, y: 56 },
      { x: 2560, y: 134 }
    ],
    memories: [
      { x: 220,  y: 0,   text: '«Alba corrió hacia la niebla. Sigue los fragmentos de luz.»' },
      { x: 1410, y: 56,  text: '«Cuando empieza a llover, las rocas se sueltan del barranco.»' },
      { x: 2630, y: 134, text: '«Un hongo gigante te impulsará a lo más alto del risco.»' }
    ],
    shards: [
      { x: 600,  y: 96 },  // Z1: above twin bear traps!
      { x: 1715, y: 102 }, // Z2: high leap over rolling boulder valley
      { x: 3045, y: 315 }  // Z3: launched by giant bouncy mushroom!
    ],
    albaSighting: { x: 3320, y: 134, triggerX: 3120 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,  h: 900 },
      // Z1: Mist Clearing (0..1280)
      { x: 0,    yBottom: -300, w: 340, h: 300 }, // top=0
      // Gap 96px (340..436)
      { x: 436,  yBottom: -300, w: 380, h: 300 }, // Twin bear traps (top=0)
      // Gap 88px (816..904)
      { x: 904,  yBottom: -300, w: 360, h: 300 }, // Falling icicles + low step (top=0)
      // Z2: Rain Ravine (1264..2490)
      { x: 1264, yBottom: -300, w: 196, h: 356 }, // CP1 + boulder refuge step (top=56)
      { x: 1460, yBottom: -300, w: 620, h: 300 }, // Boulder ambush + Crate disarms bear trap (top=0)
      { x: 2080, yBottom: -300, w: 410, h: 434 }, // Tall cliff top=134 (crate 48 -> 86 jump!)
      // Z3: Ash Cliffside (2490..3720)
      { x: 2490, yBottom: -300, w: 660, h: 434 }, // CP2 + Spring Mushroom + high optional shard branch (top=134)
      { x: 2985, yBottom: 266,  w: 120, h: 20 },  // High canopy shard branch top=286 (via mushroom at x=2900!)
      // Chasm 3150..3245 (95px)
      { x: 3245, yBottom: -300, w: 475, h: 434 }, // Alba sighting + final trap + exit (top=134)
      { x: 3720, yBottom: -300, w: 80,  h: 900 }
    ],
    crates: [
      { x: 1855, yBottom: 0, w: 48, h: 48, minX: 1480, maxX: 2032, buoyant: false }
    ],
    traps: [
      { x: 526,  yBottom: 0,   w: 34, h: 12 },
      { x: 636,  yBottom: 0,   w: 34, h: 12 },
      { x: 1965, yBottom: 0,   w: 34, h: 12 }, // Disarm with crate!
      { x: 2740, yBottom: 134, w: 34, h: 12 },
      { x: 3440, yBottom: 134, w: 34, h: 12 }
    ],
    boulders: [
      { x: 1790, y: 265, r: 24, triggerX: 1560, dir: -1, speed: 225, stopX: 1484, floorY: 0 }
    ],
    icicles: [
      { x: 1030, topY: 195, baseY: 0 },
      { x: 1135, topY: 195, baseY: 0 }
    ],
    springs: [
      { x: 2905, y: 134, power: 755 }
    ],
    crushers: [], waters: [], bridges: [], lifts: [], hLifts: [], saws: [], spiders: [], plates: [], gates: [],
    puddles: [{ x: 140, y: 0, w: 120 }, { x: 1540, y: 0, w: 130 }, { x: 3320, y: 134, w: 110 }],
    crows: [{ x: 480, y: 0 }, { x: 2220, y: 134 }, { x: 3530, y: 134 }],
    props: [
      { type: 'ruin', x: 255, y: 0, h: 82 }, { type: 'arch', x: 1590, y: 0, h: 108 },
      { type: 'fence', x: 2660, y: 134, w: 80 }, { type: 'ruin', x: 3360, y: 134, h: 92 }
    ],
    exit: { x: 3610, y: 134 }
  },

  // =======================================================================
  // CAPÍTULO II · AGUAS NEGRAS (3,920px)
  // Z1: Lluvia Baja -> Z2: Tormenta Eléctrica -> Z3: Pantano de Niebla
  // =======================================================================
  {
    roman: 'II', shortTitle: 'II · AGUAS', num: 'CAPÍTULO II', name: 'AGUAS NEGRAS',
    story: 'Sus huellas brillan bajo la lluvia antes de hundirse en las aguas negras.',
    weather: 'rain', skyTone: [10, 48, 134, 184], moonSize: 30, worldW: 3920,
    spawn: { x: 92, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Orilla de Lluvia',     weather: 'rain',  skyTone: [10, 48, 134, 184] },
      { startX: 1280, name: 'Zona 2 · Tormenta en el Dique', weather: 'storm', skyTone: [8, 36, 112, 162] },
      { startX: 2560, name: 'Zona 3 · Estanque Sumergido',   weather: 'mist',  skyTone: [12, 50, 138, 188] }
    ],
    checkpoints: [
      { x: 92,   y: 0 },
      { x: 1335, y: 0 },
      { x: 2625, y: 0 }
    ],
    memories: [
      { x: 205,  y: 0, text: '«El agua profunda traga sombras. Solo la madera flota.»' },
      { x: 1410, y: 0, text: '«Los relámpagos iluminan las prensas en la tormenta.»' },
      { x: 2700, y: 0, text: '«Cruza en la góndola colgante cuando el cable te alcance.»' }
    ],
    shards: [
      { x: 645,  y: 96 },  // Z1: floating above deep water 1!
      { x: 1965, y: 112 }, // Z2: above swinging saw in the storm
      { x: 3180, y: 98 }   // Z3: mid-air jump above horizontal gondola!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,  h: 900 },
      // Z1: Rainy Bank + Buoyant Raft 1 (0..1280)
      { x: 0,    yBottom: -300, w: 550, h: 300 },
      { x: 550,  yBottom: -300, w: 195, h: 195 }, // Deep water 1 bed (550..745)
      { x: 745,  yBottom: -300, w: 535, h: 300 }, // Crusher + trap
      // Z2: Thunder Storm Dam (1280..2560)
      { x: 1280, yBottom: -300, w: 460, h: 300 }, // CP1 + double storm crushers
      // Gap 92px (1740..1832)
      { x: 1832, yBottom: -300, w: 728, h: 300 }, // Saw + boulder + crate over water? -> straight to CP2
      // Z3: Sunken Gondola Marsh (2560..3920)
      { x: 2560, yBottom: -300, w: 420, h: 300 }, // CP2 + Bear trap
      // Wide abyss 2980..3380 (400px) crossed by Horizontal Cable Gondola!
      { x: 2980, yBottom: -300, w: 400, h: 195 }, // Deep water below gondola!
      { x: 3380, yBottom: -300, w: 540, h: 300 }, // Final saw + trap + exit
      { x: 3920, yBottom: -300, w: 80,  h: 900 }
    ],
    crates: [
      { x: 405, yBottom: 0, w: 48, h: 48, minX: 290, maxX: 695, buoyant: true }
    ],
    traps: [
      { x: 295,  yBottom: 0, w: 34, h: 12 },
      { x: 1095, yBottom: 0, w: 34, h: 12 },
      { x: 2845, yBottom: 0, w: 34, h: 12 },
      { x: 3690, yBottom: 0, w: 34, h: 12 }
    ],
    boulders: [
      { x: 2380, y: 265, r: 24, triggerX: 2145, dir: -1, speed: 235, stopX: 1855, floorY: 0 }
    ],
    crushers: [
      { x: 905,  w: 52, baseY: 0, liftH: 106, period: 2.15, phase: 0.0 },
      { x: 1505, w: 52, baseY: 0, liftH: 106, period: 2.0,  phase: 0.0 },
      { x: 1625, w: 52, baseY: 0, liftH: 106, period: 2.0,  phase: 0.9 }
    ],
    waters: [
      { x: 550,  w: 195, surfaceY: -14, lethalY: -28 },
      { x: 2980, w: 400, surfaceY: -14, lethalY: -28 }
    ],
    hLifts: [
      { minX: 3000, maxX: 3260, yTop: 0, w: 98, h: 16, speed: 78, pauseDur: 0.85 }
    ],
    saws: [
      { ax: 1985, ay: 278, len: 238, maxAng: 0.72, speed: 2.05, phase: 0.2, r: 25 },
      { ax: 3560, ay: 278, len: 238, maxAng: 0.72, speed: 2.1,  phase: 0.8, r: 25 }
    ],
    bridges: [], lifts: [], springs: [], icicles: [], spiders: [], plates: [], gates: [],
    puddles: [{ x: 130, y: 0, w: 120 }, { x: 1360, y: 0, w: 115 }, { x: 3425, y: 0, w: 105 }],
    crows: [{ x: 810, y: 0 }, { x: 2450, y: 0 }, { x: 3790, y: 0 }],
    props: [{ type: 'fence', x: 145, y: 0, w: 85 }, { type: 'ruin', x: 1435, y: 0, h: 92 }, { type: 'arch', x: 3455, y: 0, h: 108 }],
    exit: { x: 3810, y: 0 }
  },

  // =======================================================================
  // CAPÍTULO III · EL DESFILADERO ROTO (4,040px)
  // Z1: Puentes en Ceniza -> Z2: Paso Nevado -> Z3: Corredor de Hierro
  // =======================================================================
  {
    roman: 'III', shortTitle: 'III · PUENTES', num: 'CAPÍTULO III', name: 'EL DESFILADERO ROTO',
    story: 'El puente antiguo cedió detrás de ella. Más allá comienza el frío de las cumbres.',
    weather: 'ash', skyTone: [12, 52, 142, 190], moonSize: 36, worldW: 4040,
    spawn: { x: 88, y: 86 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Puentes de Ceniza',  weather: 'ash',  skyTone: [12, 52, 142, 190] },
      { startX: 1280, name: 'Zona 2 · Cornisa Nevada',     weather: 'snow', skyTone: [18, 64, 166, 218] },
      { startX: 2560, name: 'Zona 3 · Corredor de Hierro', weather: 'ash',  skyTone: [11, 46, 130, 178] }
    ],
    checkpoints: [
      { x: 88,   y: 86 },
      { x: 1340, y: 86 },
      { x: 2645, y: 86 }
    ],
    memories: [
      { x: 175,  y: 86, text: '«Cada tablón cede en un suspiro. No mires abajo.»' },
      { x: 1415, y: 86, text: '«Los carámbanos caen si te detienes bajo la cornisa.»' },
      { x: 2720, y: 86, text: '«La placa abre el portón por pocos segundos. ¡Corre!»' }
    ],
    shards: [
      { x: 525,  y: 182 }, // Z1: high jump over Pillar 1
      { x: 1945, y: 272 }, // Z2: bounced up by snow mushroom onto high ledge!
      { x: 3255, y: 182 }  // Z3: leap during timed gate sprint!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // Z1: Crumbling Bridge Gauntlet (0..1280)
      { x: 0,    yBottom: -300, w: 250,  h: 386 }, // top=86
      { x: 498,  yBottom: -300, w: 62,   h: 386 }, // Pillar 1 top=86
      { x: 802,  yBottom: -300, w: 64,   h: 386 }, // Pillar 2 under saw top=86
      { x: 1060, yBottom: -300, w: 220,  h: 386 }, // End of Z1 top=86
      // Z2: Snowy Alpine Ledge + Icicles + Mushroom (1280..2560)
      { x: 1280, yBottom: -300, w: 780,  h: 386 }, // CP1 + icicles + mushroom (top=86)
      { x: 1885, yBottom: 224,  w: 125,  h: 20 },  // High snowy shard perch top=244
      // Ravine 2060..2485 crossed by Gondola!
      { x: 2485, yBottom: -300, w: 1555, h: 386 }, // Z3 Timed Gate Sprint corridor (top=86)
      { x: 4040, yBottom: -300, w: 80,   h: 900 }
    ],
    bridges: [
      { x: 320, yBottom: 68, w: 110, h: 18, delay: 0.42 },
      { x: 626, yBottom: 68, w: 108, h: 18, delay: 0.42 },
      { x: 920, yBottom: 68, w: 88,  h: 18, delay: 0.40 }
    ],
    hLifts: [
      { minX: 2085, maxX: 2365, yTop: 86, w: 96, h: 16, speed: 82, pauseDur: 0.8 }
    ],
    springs: [
      { x: 1800, y: 86, power: 755 }
    ],
    icicles: [
      { x: 1525, topY: 275, baseY: 86 },
      { x: 1630, topY: 275, baseY: 86 },
      { x: 1715, topY: 275, baseY: 86 }
    ],
    traps: [
      { x: 3045, yBottom: 86, w: 34, h: 12 },
      { x: 3220, yBottom: 86, w: 34, h: 12 }
    ],
    crushers: [
      { x: 3670, w: 52, baseY: 86, liftH: 104, period: 1.85, phase: 0.4 },
      { x: 3785, w: 52, baseY: 86, liftH: 104, period: 1.85, phase: 1.2 }
    ],
    saws: [
      { ax: 834, ay: 364, len: 238, maxAng: 0.72, speed: 1.9, phase: 0, r: 24 }
    ],
    plates: [
      { id: 0, x: 2860, yBottom: 86, w: 54, h: 8, latch: false, timed: 4.1 }
    ],
    gates: [
      { id: 0, x: 3380, yBottom: 86, w: 22, h: 112 }
    ],
    crates: [], boulders: [], waters: [], lifts: [], spiders: [],
    puddles: [{ x: 115, y: 86, w: 95 }, { x: 2680, y: 86, w: 95 }],
    crows: [{ x: 210, y: 86 }, { x: 1465, y: 86 }, { x: 3500, y: 86 }],
    props: [{ type: 'ruin', x: 130, y: 86, h: 85 }, { type: 'arch', x: 1945, y: 86, h: 98 }, { type: 'arch', x: 3885, y: 86, h: 106 }],
    exit: { x: 3935, y: 86 }
  },

  // =======================================================================
  // CAPÍTULO IV · LA FÁBRICA DE HIERRO (4,080px)
  // Z1: Prensas de Vapor -> Z2: Montacargas -> Z3: Fundición en Tormenta
  // =======================================================================
  {
    roman: 'IV', shortTitle: 'IV · FÁBRICA', num: 'CAPÍTULO IV', name: 'LA FÁBRICA DE HIERRO',
    story: 'Las viejas máquinas nunca duermen. Alguien la arrastró hacia las torres altas.',
    weather: 'industrial', skyTone: [11, 44, 124, 174], moonSize: 32, worldW: 4080,
    spawn: { x: 88, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Prensas de Vapor',     weather: 'industrial', skyTone: [11, 44, 124, 174] },
      { startX: 1280, name: 'Zona 2 · El Montacargas',       weather: 'ash',        skyTone: [13, 48, 134, 184] },
      { startX: 2560, name: 'Zona 3 · Fundición en Tormenta',weather: 'storm',      skyTone: [8, 34, 108, 158] }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1320, y: 0 },
      { x: 2640, y: 0 }
    ],
    memories: [
      { x: 175,  y: 0, text: '«El ritmo del hierro es exacto. Observa antes de saltar.»' },
      { x: 1390, y: 0, text: '«Sube la caja en el montacargas hasta la placa superior.»' },
      { x: 2715, y: 0, text: '«Alba dejó chispas blancas entre los engranajes.»' }
    ],
    shards: [
      { x: 780,  y: 108 }, // Z1: between counter-swinging saws!
      { x: 1855, y: 215 }, // Z2: jump above upper balcony plate
      { x: 3340, y: 122 }  // Z3: over storm gondola gap
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // Z1 + Z2 continuous factory floor (0..3120)
      { x: 0,    yBottom: -300, w: 3120, h: 300 },
      { x: 1620, yBottom: 126,  w: 325,  h: 22 }, // Z2 Upper balcony top=148 (crate-on-lift puzzle!)
      // Z3 Storm chasm 3120..3510 crossed by Gondola
      { x: 3510, yBottom: -300, w: 570,  h: 300 }, // Final industrial saws + exit
      { x: 4080, yBottom: -300, w: 80,   h: 900 }
    ],
    crates: [
      { x: 1395, yBottom: 0, w: 46, h: 46, minX: 1335, maxX: 1842, buoyant: false }
    ],
    crushers: [
      { x: 265,  w: 48, baseY: 0, liftH: 104, period: 2.1, phase: 0.0 },
      { x: 372,  w: 48, baseY: 0, liftH: 104, period: 2.1, phase: 0.7 },
      { x: 479,  w: 48, baseY: 0, liftH: 104, period: 2.1, phase: 1.4 },
      { x: 2825, w: 50, baseY: 0, liftH: 104, period: 1.9, phase: 0.2 },
      { x: 2945, w: 50, baseY: 0, liftH: 104, period: 1.9, phase: 1.1 }
    ],
    lifts: [
      { x: 1520, w: 98, h: 16, minY: 0, maxY: 148, speed: 62, pauseDur: 1.5 }
    ],
    hLifts: [
      { minX: 3140, maxX: 3390, yTop: 0, w: 98, h: 16, speed: 84, pauseDur: 0.85 }
    ],
    saws: [
      { ax: 710,  ay: 278, len: 238, maxAng: 0.72, speed: 2.05, phase: 0,       r: 25 },
      { ax: 848,  ay: 278, len: 238, maxAng: 0.72, speed: 2.05, phase: Math.PI, r: 25 },
      { ax: 2180, ay: 278, len: 238, maxAng: 0.74, speed: 2.15, phase: 0.5,     r: 25 },
      { ax: 3695, ay: 278, len: 238, maxAng: 0.72, speed: 2.15, phase: 0.0,     r: 25 },
      { ax: 3825, ay: 278, len: 238, maxAng: 0.72, speed: 2.15, phase: Math.PI, r: 25 }
    ],
    plates: [
      { id: 0, x: 1835, yBottom: 148, w: 58, h: 8, latch: false, timed: 0 }
    ],
    gates: [
      { id: 0, x: 1995, yBottom: 0, w: 22, h: 112 }
    ],
    traps: [{ x: 1095, yBottom: 0, w: 34, h: 12 }, { x: 2415, yBottom: 0, w: 34, h: 12 }],
    boulders: [], waters: [], bridges: [], springs: [], icicles: [], spiders: [],
    puddles: [{ x: 135, y: 0, w: 95 }, { x: 2675, y: 0, w: 105 }],
    crows: [{ x: 585, y: 0 }, { x: 1735, y: 148 }, { x: 3560, y: 0 }],
    props: [
      { type: 'gear', x: 372, y: 235, r: 46 }, { type: 'gear', x: 778, y: 235, r: 52 },
      { type: 'gear', x: 2180, y: 235, r: 48 }, { type: 'gear', x: 3760, y: 235, r: 52 }
    ],
    exit: { x: 3970, y: 0 }
  },

  // =======================================================================
  // CAPÍTULO V · EL LAGO DEL ECO (4,060px)
  // Z1: Costa Brumosa -> Z2: Isla de la Lluvia -> Z3: Caverna de Hielo
  // =======================================================================
  {
    roman: 'V', shortTitle: 'V · LAGO', num: 'CAPÍTULO V', name: 'EL LAGO DEL ECO',
    story: 'Bajo el agua quieta duermen los reflejos de quienes dudaron en cruzar.',
    weather: 'mist', skyTone: [12, 52, 146, 198], moonSize: 38, worldW: 4060,
    spawn: { x: 90, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Costa Brumosa',     weather: 'mist', skyTone: [12, 52, 146, 198] },
      { startX: 1260, name: 'Zona 2 · Isla de la Lluvia', weather: 'rain', skyTone: [10, 46, 132, 184] },
      { startX: 2580, name: 'Zona 3 · Caverna Helada',    weather: 'snow', skyTone: [17, 62, 162, 214] }
    ],
    checkpoints: [
      { x: 90,   y: 0 },
      { x: 1320, y: 0 },
      { x: 2645, y: 0 }
    ],
    memories: [
      { x: 180,  y: 0, text: '«Alba cruzó sobre maderas rotas. Aún escucho su eco.»' },
      { x: 1395, y: 0, text: '«Sube a la repisa y lanza la segunda caja al lago.»' },
      { x: 2720, y: 0, text: '«Aquí la lluvia se congela en agujas colgantes.»' }
    ],
    shards: [
      { x: 650,  y: 102 }, // Z1: over Deep Water 1
      { x: 1945, y: 112 }, // Z2: over Deep Water 2
      { x: 3430, y: 192 }  // Z3: high spring mushroom shard!
    ],
    albaSighting: { x: 1560, y: 0, triggerX: 1345 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,  h: 900 },
      // Z1: Foggy Shore + Raft 1 (0..1260)
      { x: 0,    yBottom: -300, w: 555, h: 300 },
      { x: 555,  yBottom: -300, w: 195, h: 195 }, // Deep water 1
      { x: 750,  yBottom: -300, w: 510, h: 300 }, // Crusher + trap
      // Z2: Rainy Island + Elevated Drop Raft 2 (1260..2580)
      { x: 1260, yBottom: -300, w: 585, h: 300 }, // CP1 + Alba sighting + shelf
      { x: 1665, yBottom: 62,   w: 180, h: 22 },  // Raised shelf top=84
      { x: 1845, yBottom: -300, w: 200, h: 195 }, // Deep water 2
      { x: 2045, yBottom: -300, w: 535, h: 300 }, // Saw + bear trap
      // Z3: Frozen Cave + Icicles + Mushroom + Gondola (2580..4060)
      { x: 2580, yBottom: -300, w: 940, h: 300 }, // CP2 + icicles + mushroom
      { x: 3370, yBottom: 145,  w: 120, h: 20 },  // High ice shelf top=165
      // Final chasm 3520..3615 (95px)
      { x: 3615, yBottom: -300, w: 445, h: 300 }, // Final saw + exit
      { x: 4060, yBottom: -300, w: 80,  h: 900 }
    ],
    crates: [
      { x: 410,  yBottom: 0,  w: 48, h: 48, minX: 310,  maxX: 700,  buoyant: true },
      { x: 1725, yBottom: 84, w: 48, h: 48, minX: 1675, maxX: 1995, buoyant: true }
    ],
    waters: [
      { x: 555,  w: 195, surfaceY: -14, lethalY: -28 },
      { x: 1845, w: 200, surfaceY: -14, lethalY: -28 }
    ],
    traps: [
      { x: 270,  yBottom: 0, w: 34, h: 12 },
      { x: 1105, yBottom: 0, w: 34, h: 12 },
      { x: 2390, yBottom: 0, w: 34, h: 12 }
    ],
    crushers: [
      { x: 920,  w: 52, baseY: 0, liftH: 106, period: 1.95, phase: 0.3 },
      { x: 3125, w: 52, baseY: 0, liftH: 106, period: 1.9,  phase: 0.7 }
    ],
    icicles: [
      { x: 2810, topY: 195, baseY: 0 },
      { x: 2915, topY: 195, baseY: 0 },
      { x: 3015, topY: 195, baseY: 0 }
    ],
    springs: [{ x: 3295, y: 0, power: 755 }],
    saws: [
      { ax: 2235, ay: 278, len: 238, maxAng: 0.72, speed: 2.08, phase: 0.4, r: 25 },
      { ax: 3775, ay: 278, len: 238, maxAng: 0.72, speed: 2.12, phase: 0.9, r: 25 }
    ],
    boulders: [], bridges: [], lifts: [], hLifts: [], spiders: [], plates: [], gates: [],
    puddles: [{ x: 120, y: 0, w: 110 }, { x: 1350, y: 0, w: 110 }, { x: 2685, y: 0, w: 105 }],
    crows: [{ x: 815, y: 0 }, { x: 2110, y: 0 }, { x: 3675, y: 0 }],
    props: [{ type: 'arch', x: 825, y: 0, h: 108 }, { type: 'ruin', x: 1755, y: 84, h: 72 }, { type: 'arch', x: 3860, y: 0, h: 108 }],
    exit: { x: 3955, y: 0 }
  },

  // =======================================================================
  // CAPÍTULO VI · LOS PÉNDULOS DEL RELOJ (4,120px)
  // Z1: Péndulos -> Z2: Vigas de Tormenta -> Z3: Cámara del Tiempo
  // =======================================================================
  {
    roman: 'VI', shortTitle: 'VI · RELOJ', num: 'CAPÍTULO VI', name: 'LOS PÉNDULOS DEL RELOJ',
    story: 'El gran reloj del valle marca una sola hora desde el eclipse: la noche eterna.',
    weather: 'industrial', skyTone: [10, 42, 122, 172], moonSize: 34, worldW: 4120,
    spawn: { x: 88, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Galería de Péndulos', weather: 'industrial', skyTone: [10, 42, 122, 172] },
      { startX: 1320, name: 'Zona 2 · Vigas en Tormenta',   weather: 'storm',      skyTone: [8, 34, 108, 158] },
      { startX: 2640, name: 'Zona 3 · Cámara del Tiempo',   weather: 'industrial', skyTone: [11, 44, 128, 178] }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1380, y: 64 },
      { x: 2705, y: 64 }
    ],
    memories: [
      { x: 175,  y: 0,  text: '«Las agujas se detuvieron cuando se apagó la luna.»' },
      { x: 1455, y: 64, text: '«Cruza las vigas colgantes entre los relámpagos.»' },
      { x: 2785, y: 64, text: '«Activa el cronómetro y cruza la compuerta a toda prisa.»' }
    ],
    shards: [
      { x: 425,  y: 112 }, // Z1: above middle synced saw
      { x: 2055, y: 158 }, // Z2: over gondola in storm
      { x: 3340, y: 162 }  // Z3: leap during timed sprint!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // Z1: Triple Synced Saws + Clock Beams (0..1320)
      { x: 0,    yBottom: -300, w: 620,  h: 300 },
      { x: 685,  yBottom: 34,   w: 92,   h: 22 }, // top=56
      { x: 850,  yBottom: 42,   w: 92,   h: 22 }, // top=64
      { x: 1020, yBottom: -300, w: 300,  h: 364 }, // top=64
      // Z2: Storm Beams & Gondola (1320..2640)
      { x: 1320, yBottom: -300, w: 500,  h: 364 }, // CP1 + double storm crusher (top=64)
      // Storm chasm 1820..2260 crossed by Gondola!
      { x: 2260, yBottom: -300, w: 380,  h: 364 }, // Boulder trap (top=64)
      // Z3: Timed Gate Sprint Hall (2640..4120)
      { x: 2640, yBottom: -300, w: 1480, h: 364 }, // CP2 + Timed 4.0s sprint + final saw (top=64)
      { x: 4120, yBottom: -300, w: 80,   h: 900 }
    ],
    hLifts: [
      { minX: 1845, maxX: 2145, yTop: 64, w: 96, h: 16, speed: 84, pauseDur: 0.8 }
    ],
    crushers: [
      { x: 870,  w: 50, baseY: 64, liftH: 104, period: 2.0,  phase: 0.2 },
      { x: 1555, w: 50, baseY: 64, liftH: 104, period: 1.9,  phase: 0.0 },
      { x: 1675, w: 50, baseY: 64, liftH: 104, period: 1.9,  phase: 0.9 },
      { x: 3255, w: 50, baseY: 64, liftH: 104, period: 1.9,  phase: 0.6 }
    ],
    boulders: [
      { x: 2575, y: 325, r: 24, triggerX: 2345, dir: -1, speed: 230, stopX: 2260, floorY: 64 }
    ],
    saws: [
      { ax: 305,  ay: 278, len: 238, maxAng: 0.72, speed: 1.95, phase: 0.0, r: 24 },
      { ax: 425,  ay: 278, len: 238, maxAng: 0.72, speed: 1.95, phase: 1.5, r: 24 },
      { ax: 545,  ay: 278, len: 238, maxAng: 0.72, speed: 1.95, phase: 3.0, r: 24 },
      { ax: 3745, ay: 342, len: 238, maxAng: 0.74, speed: 2.15, phase: 0.5, r: 25 },
      { ax: 3885, ay: 342, len: 238, maxAng: 0.74, speed: 2.15, phase: 2.2, r: 25 }
    ],
    traps: [{ x: 1140, yBottom: 64, w: 34, h: 12 }, { x: 3085, yBottom: 64, w: 34, h: 12 }],
    plates: [{ id: 0, x: 2915, yBottom: 64, w: 54, h: 8, latch: false, timed: 4.1 }],
    gates: [{ id: 0, x: 3455, yBottom: 64, w: 22, h: 112 }],
    crates: [], waters: [], bridges: [], lifts: [], springs: [], icicles: [], spiders: [],
    puddles: [{ x: 125, y: 0, w: 100 }, { x: 1395, y: 64, w: 85 }, { x: 2735, y: 64, w: 85 }],
    crows: [{ x: 725, y: 56 }, { x: 2420, y: 64 }, { x: 3585, y: 64 }],
    props: [
      { type: 'gear', x: 365, y: 230, r: 58 }, { type: 'gear', x: 545, y: 215, r: 44 },
      { type: 'gear', x: 1620, y: 295, r: 54 }, { type: 'gear', x: 3815, y: 295, r: 52 }
    ],
    exit: { x: 4005, y: 64 }
  },

  // =======================================================================
  // CAPÍTULO VII · LA TORRE INVERTIDA (3,860px)
  // Z1: Base de Ceniza -> Z2: Piso de Palancas (JALAR) -> Z3: Almenas Nevadas
  // =======================================================================
  {
    roman: 'VII', shortTitle: 'VII · TORRE', num: 'CAPÍTULO VII', name: 'LA TORRE INVERTIDA',
    story: 'Más arriba de las copas, la niebla se congela entre torres de acero.',
    weather: 'ash', skyTone: [13, 52, 146, 198], moonSize: 40, worldW: 3860,
    spawn: { x: 88, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Base de la Torre',   weather: 'ash',        skyTone: [13, 52, 146, 198] },
      { startX: 1120, name: 'Zona 2 · Nivel de Tracción',  weather: 'industrial', skyTone: [11, 44, 128, 178] },
      { startX: 2460, name: 'Zona 3 · Almenas Nevadas',    weather: 'snow',       skyTone: [18, 66, 168, 222] }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1165, y: 148 },
      { x: 2545, y: 268 }
    ],
    memories: [
      { x: 185,  y: 0,   text: '«El hongo del patio te lleva directo al primer ascensor.»' },
      { x: 1410, y: 148, text: '«Usa ✋ JALAR (o E) para tirar de la caja hacia la placa.»' },
      { x: 2620, y: 268, text: '«En las almenas nevadas, el viento no perdona un mal salto.»' }
    ],
    shards: [
      { x: 645,  y: 205 }, // Z1: high bounce off mushroom!
      { x: 1875, y: 248 }, // Z2: jump over crusher on mid-tower deck
      { x: 3255, y: 372 }  // Z3: over crumbling snow bridge!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // Z1: Base Floor + Mushroom Jump + Lift 1 (0..1120)
      { x: 0,    yBottom: -300, w: 1110, h: 300 }, // top=0
      { x: 585,  yBottom: 150,  w: 120,  h: 20 },  // High Z1 shard platform top=170
      // Z2: Mid Tower Deck (1120..2460, top=148)
      { x: 1120, yBottom: 126,  w: 1230, h: 22 },  // CP1 + Pull-Crate Puzzle + Crusher + Saw (top=148)
      // Z3: High Snowy Battlement (2460..3860, top=268)
      { x: 2460, yBottom: 246,  w: 580,  h: 22 },  // CP2 + icicles (top=268)
      // Snowy Abyss 3040..3465 bridged by 2 fast crumbling bridges + narrow pillar!
      { x: 3220, yBottom: -300, w: 66,   h: 568 }, // Mid snow pillar top=268
      { x: 3465, yBottom: 246,  w: 395,  h: 22 },  // Final snow saw + exit (top=268)
      { x: 3860, yBottom: -300, w: 80,   h: 900 }
    ],
    lifts: [
      { x: 1008, w: 98, h: 16, minY: 0,   maxY: 148, speed: 64, pauseDur: 1.2 },
      { x: 2358, w: 98, h: 16, minY: 148, maxY: 268, speed: 62, pauseDur: 1.2 }
    ],
    springs: [{ x: 515, y: 0, power: 755 }],
    crates: [
      // Tucked against Gate (x=1635) -> MUST use ✋ JALAR to pull left onto Plate (x=1430)!
      { x: 1586, yBottom: 148, w: 46, h: 46, minX: 1434, maxX: 1588, buoyant: false }
    ],
    plates: [{ id: 0, x: 1430, yBottom: 148, w: 56, h: 8, latch: false, timed: 0 }],
    gates: [{ id: 0, x: 1635, yBottom: 148, w: 22, h: 112 }],
    bridges: [
      { x: 3098, yBottom: 250, w: 68, h: 18, delay: 0.42 },
      { x: 3342, yBottom: 250, w: 68, h: 18, delay: 0.40 }
    ],
    icicles: [
      { x: 2740, topY: 455, baseY: 268 },
      { x: 2845, topY: 455, baseY: 268 },
      { x: 2945, topY: 455, baseY: 268 }
    ],
    traps: [{ x: 335, yBottom: 0, w: 34, h: 12 }, { x: 840, yBottom: 0, w: 34, h: 12 }, { x: 2155, yBottom: 148, w: 34, h: 12 }],
    crushers: [{ x: 1850, w: 52, baseY: 148, liftH: 104, period: 1.9, phase: 0.4 }],
    saws: [
      { ax: 2015, ay: 426, len: 238, maxAng: 0.72, speed: 2.08, phase: 0.3, r: 25 },
      { ax: 3615, ay: 546, len: 238, maxAng: 0.72, speed: 2.12, phase: 0.8, r: 25 }
    ],
    boulders: [], waters: [], hLifts: [], spiders: [],
    puddles: [{ x: 125, y: 0, w: 95 }, { x: 1205, y: 148, w: 85 }],
    crows: [{ x: 430, y: 0 }, { x: 1710, y: 148 }, { x: 3520, y: 268 }],
    props: [{ type: 'ruin', x: 230, y: 0, h: 90 }, { type: 'gear', x: 1875, y: 365, r: 46 }, { type: 'arch', x: 3695, y: 268, h: 108 }],
    exit: { x: 3760, y: 268 }
  },

  // =======================================================================
  // CAPÍTULO VIII · LA GUARIDA (4,120px)
  // Z1: Bosque Oscuro -> Z2: Nido de Telarañas -> Z3: Huida bajo Tormenta
  // =======================================================================
  {
    roman: 'VIII', shortTitle: 'VIII · GUARIDA', num: 'CAPÍTULO VIII', name: 'LA GUARIDA',
    story: 'Algo antiguo teje hilos entre los troncos. Cuando tiemblen, retrocede o corre.',
    weather: 'spider', skyTone: [7, 30, 96, 148], moonSize: 28, worldW: 4120,
    spawn: { x: 88, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Hilos del Silencio',  weather: 'spider', skyTone: [7, 30, 96, 148] },
      { startX: 1320, name: 'Zona 2 · El Nido Profundo',    weather: 'spider', skyTone: [5, 22, 78, 128] },
      { startX: 2740, name: 'Zona 3 · Huida en la Tormenta',weather: 'storm',  skyTone: [8, 34, 108, 158] }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1370, y: 0 },
      { x: 2795, y: 0 }
    ],
    memories: [
      { x: 175,  y: 0, text: '«Ocho patas vigilan desde arriba. Provócalas y cruza.»' },
      { x: 1450, y: 0, text: '«Incluso en la guarida, Alba dejó un rastro de luz.»' },
      { x: 2875, y: 0, text: '«¡Corre! La tormenta cubre el último salto fuera del nido.»' }
    ],
    shards: [
      { x: 845,  y: 96 },  // Z1: above crumbling web bridges
      { x: 2045, y: 108 }, // Z2: between spider ambush & boulder!
      { x: 3445, y: 192 }  // Z3: bounced by mushroom above spider strike!
    ],
    albaSighting: { x: 3890, y: 0, triggerX: 3670 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // Z1: Spider Ambush + Web Chasm (0..1320)
      { x: 0,    yBottom: -300, w: 680,  h: 300 },
      // Chasm 680..1025 bridged by 2 fast crumbling bridges
      { x: 1025, yBottom: -300, w: 295,  h: 300 },
      // Z2: Deep Nest + Boulder + Spider Gauntlet (1320..2740)
      { x: 1320, yBottom: -300, w: 1420, h: 300 },
      // Z3: Storm Escape + Mushroom + Gondola (2740..4120)
      { x: 2740, yBottom: -300, w: 860,  h: 300 },
      { x: 3385, yBottom: 145,  w: 120,  h: 20 }, // High shard perch top=165
      // Gap 3600..3695 (95px)
      { x: 3695, yBottom: -300, w: 425,  h: 300 },
      { x: 4120, yBottom: -300, w: 80,   h: 900 }
    ],
    bridges: [
      { x: 742, yBottom: -18, w: 102, h: 18, delay: 0.42 },
      { x: 898, yBottom: -18, w: 72,  h: 18, delay: 0.40 }
    ],
    spiders: [
      { x: 345,  baseY: 0 },
      { x: 530,  baseY: 0 },
      { x: 1175, baseY: 0 },
      { x: 1935, baseY: 0 },
      { x: 2155, baseY: 0 },
      { x: 2370, baseY: 0 },
      { x: 3055, baseY: 0 },
      { x: 3220, baseY: 0 }
    ],
    boulders: [
      { x: 1815, y: 265, r: 24, triggerX: 1555, dir: -1, speed: 240, stopX: 1345, floorY: 0 }
    ],
    springs: [{ x: 3310, y: 0, power: 755 }],
    traps: [{ x: 2050, yBottom: 0, w: 34, h: 12 }, { x: 2560, yBottom: 0, w: 34, h: 12 }, { x: 3825, yBottom: 0, w: 34, h: 12 }],
    crushers: [{ x: 2945, w: 50, baseY: 0, liftH: 104, period: 1.9, phase: 0.3 }],
    crates: [], waters: [], lifts: [], hLifts: [], icicles: [], saws: [], plates: [], gates: [],
    puddles: [{ x: 115, y: 0, w: 95 }, { x: 1390, y: 0, w: 105 }, { x: 3740, y: 0, w: 95 }],
    crows: [{ x: 230, y: 0 }, { x: 1620, y: 0 }, { x: 3760, y: 0 }],
    props: [{ type: 'ruin', x: 435, y: 0, h: 82 }, { type: 'arch', x: 1495, y: 0, h: 108 }, { type: 'ruin', x: 3145, y: 0, h: 88 }],
    exit: { x: 4010, y: 0 }
  },

  // =======================================================================
  // CAPÍTULO IX · EL PUENTE DEL ECLIPSE (4,260px)
  // Z1: Puente Frágil -> Z2: Bastión Lunar -> Z3: Mar del Eclipse (Nieve)
  // =======================================================================
  {
    roman: 'IX', shortTitle: 'IX · ECLIPSE', num: 'CAPÍTULO IX', name: 'EL PUENTE DEL ECLIPSE',
    story: 'Ya casi la alcanzas. La luna llena aguarda tras la última fortaleza.',
    weather: 'lunar', skyTone: [14, 58, 158, 210], moonSize: 48, worldW: 4260,
    spawn: { x: 88, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Puente del Abismo',  weather: 'lunar', skyTone: [14, 58, 158, 210] },
      { startX: 1360, name: 'Zona 2 · Bastión del Eclipse',weather: 'ash',   skyTone: [12, 48, 138, 190] },
      { startX: 2820, name: 'Zona 3 · Mar Lunar Helado',   weather: 'snow',  skyTone: [18, 66, 172, 224] }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1410, y: 0 },
      { x: 2880, y: 0 }
    ],
    memories: [
      { x: 165,  y: 0, text: '«Su luz me llamó desde la cima. No me rendiré ahora.»' },
      { x: 1485, y: 0, text: '«Deja caer el contrapeso desde el balcón sobre la placa.»' },
      { x: 2965, y: 0, text: '«Un lago helado y el último puente separan la noche del alba.»' }
    ],
    shards: [
      { x: 760,  y: 112 }, // Z1: between counter-swinging saws!
      { x: 1895, y: 225 }, // Z2: high leap off drop-crate balcony!
      { x: 3425, y: 115 }  // Z3: over lunar water raft!
    ],
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // Z1: Crumbling Bridge + Twin Saws + Spider (0..1360)
      { x: 0,    yBottom: -300, w: 280,  h: 300 },
      { x: 520,  yBottom: -300, w: 840,  h: 300 },
      // Z2: Lift + Drop-Crate onto Plate + Gate + Gondola (1360..2820)
      { x: 1360, yBottom: -300, w: 940,  h: 300 },
      { x: 1630, yBottom: 126,  w: 225,  h: 22 },  // Drop-crate balcony top=148 (ends at 1855 right over plate!)
      // Chasm 2300..2740 crossed by Horizontal Gondola!
      { x: 2740, yBottom: -300, w: 585,  h: 300 }, // Z3 CP2 + Icicles + Raft Launch
      { x: 3325, yBottom: -300, w: 200,  h: 195 }, // Lunar Deep Water (3325..3525)
      { x: 3525, yBottom: -300, w: 735,  h: 300 }, // Double crushers + final saw + exit
      { x: 4260, yBottom: -300, w: 80,   h: 900 }
    ],
    bridges: [{ x: 342, yBottom: -18, w: 114, h: 18, delay: 0.39 }],
    lifts: [{ x: 1520, w: 96, h: 16, minY: 0, maxY: 148, speed: 64, pauseDur: 1.1 }],
    hLifts: [{ minX: 2325, maxX: 2625, yTop: 0, w: 96, h: 16, speed: 84, pauseDur: 0.8 }],
    crates: [
      { x: 1700, yBottom: 148, w: 46, h: 46, minX: 1640, maxX: 1874, buoyant: false },
      { x: 3220, yBottom: 0,   w: 48, h: 48, minX: 3060, maxX: 3470, buoyant: true }
    ],
    waters: [{ x: 3325, w: 200, surfaceY: -14, lethalY: -28 }],
    plates: [{ id: 0, x: 1856, yBottom: 0, w: 68, h: 8, latch: false, timed: 0 }],
    gates: [{ id: 0, x: 2015, yBottom: 0, w: 22, h: 112 }],
    saws: [
      { ax: 690,  ay: 278, len: 238, maxAng: 0.72, speed: 2.05, phase: 0,       r: 25 },
      { ax: 830,  ay: 278, len: 238, maxAng: 0.72, speed: 2.05, phase: Math.PI, r: 25 },
      { ax: 3960, ay: 278, len: 238, maxAng: 0.74, speed: 2.18, phase: 0.4,     r: 25 }
    ],
    spiders: [{ x: 1055, baseY: 0 }],
    icicles: [{ x: 3055, topY: 195, baseY: 0 }, { x: 3145, topY: 195, baseY: 0 }],
    crushers: [
      { x: 3680, w: 50, baseY: 0, liftH: 104, period: 1.85, phase: 0.0 },
      { x: 3805, w: 50, baseY: 0, liftH: 104, period: 1.85, phase: 0.9 }
    ],
    traps: [{ x: 2155, yBottom: 0, w: 34, h: 12 }],
    boulders: [], springs: [],
    puddles: [{ x: 115, y: 0, w: 110 }, { x: 2915, y: 0, w: 95 }, { x: 4045, y: 0, w: 95 }],
    crows: [{ x: 585, y: 0 }, { x: 1765, y: 148 }, { x: 3575, y: 0 }],
    props: [{ type: 'arch', x: 165, y: 0, h: 102 }, { type: 'ruin', x: 1190, y: 0, h: 90 }, { type: 'arch', x: 4085, y: 0, h: 118 }],
    exit: { x: 4155, y: 0 }
  },

  // =======================================================================
  // CAPÍTULO X · EL ECLIPSE — GRAN FINAL (3,880px)
  // Z1: Sendero de Sombras -> Z2: Tormenta de la Cima -> Z3: Santuario del Eclipse (Rescate de Alba!)
  // =======================================================================
  {
    roman: 'X', shortTitle: 'X · FINAL', num: 'CAPÍTULO X · FINAL', name: 'EL ECLIPSE',
    story: 'En la cima del valle, una jaula de hierro guarda la única luz del bosque.',
    weather: 'spider', skyTone: [9, 36, 114, 168], moonSize: 64, worldW: 3880,
    spawn: { x: 88, y: 0 },
    zones: [
      { startX: 0,    name: 'Zona 1 · Sendero de Sombras',   weather: 'spider',  skyTone: [9, 36, 114, 168] },
      { startX: 1280, name: 'Zona 2 · Tormenta de la Cima',  weather: 'storm',   skyTone: [10, 40, 124, 178] },
      { startX: 2560, name: 'Zona 3 · Santuario del Eclipse',weather: 'eclipse', skyTone: [16, 66, 172, 224] }
    ],
    checkpoints: [
      { x: 88,   y: 0 },
      { x: 1335, y: 0 },
      { x: 2635, y: 0 }
    ],
    memories: [
      { x: 165,  y: 0,   text: '«Un último viaje, Noctis. No dejes que la sombra gane.»' },
      { x: 1410, y: 0,   text: '«La tormenta ruge, pero ya veo la jaula brillar arriba.»' },
      { x: 2940, y: 148, text: '«Empuja el contrapeso sobre la placa para liberar a Alba.»' }
    ],
    shards: [
      { x: 645,  y: 108 }, // Z1: above web bridge
      { x: 1965, y: 112 }, // Z2: over storm gondola
      { x: 3145, y: 242 }  // Z3: high leap above final release balcony!
    ],
    finaleCage: { x: 3575, topY: 118, groundY: 0 },
    solids: [
      { x: -80,  yBottom: -300, w: 80,   h: 900 },
      // Z1: Final Spider Gauntlet + Crumbling Bridge (0..1280)
      { x: 0,    yBottom: -300, w: 500,  h: 300 },
      // Chasm 500..750 bridged by crumbling bridge
      { x: 750,  yBottom: -300, w: 530,  h: 300 }, // Saw + boulder
      // Z2: Summit Storm Gauntlet + Gondola (1280..2560)
      { x: 1280, yBottom: -300, w: 460,  h: 300 }, // CP1 + double storm crusher
      // Storm abyss 1740..2175 crossed by Horizontal Gondola
      { x: 2175, yBottom: -300, w: 385,  h: 300 }, // Final spider + trap
      // Z3: Lunar Summit Sanctuary + Release Balcony + Grand Mirror Pool (2560..3880)
      { x: 2560, yBottom: -300, w: 1320, h: 300 }, // CP2 + Lift + Grand Mirror Pool + Alba!
      { x: 2890, yBottom: 126,  w: 270,  h: 22 },  // Eclipse Release Balcony top=148
      { x: 3880, yBottom: -300, w: 80,   h: 900 }
    ],
    bridges: [{ x: 562, yBottom: -18, w: 118, h: 18, delay: 0.40 }],
    hLifts: [{ minX: 1765, maxX: 2060, yTop: 0, w: 96, h: 16, speed: 84, pauseDur: 0.85 }],
    lifts: [{ x: 2782, w: 96, h: 16, minY: 0, maxY: 148, speed: 64, pauseDur: 1.2 }],
    crates: [
      { x: 2955, yBottom: 148, w: 46, h: 46, minX: 2905, maxX: 3092, buoyant: false }
    ],
    plates: [
      { id: 99, x: 3085, yBottom: 148, w: 58, h: 8, latch: true, timed: 0, isCageRelease: true }
    ],
    spiders: [{ x: 260, baseY: 0 }, { x: 405, baseY: 0 }, { x: 2335, baseY: 0 }],
    saws: [{ ax: 925, ay: 278, len: 238, maxAng: 0.72, speed: 2.1, phase: 0.4, r: 25 }],
    boulders: [{ x: 1210, y: 265, r: 24, triggerX: 985, dir: -1, speed: 235, stopX: 775, floorY: 0 }],
    crushers: [
      { x: 1495, w: 50, baseY: 0, liftH: 104, period: 1.85, phase: 0.0 },
      { x: 1615, w: 50, baseY: 0, liftH: 104, period: 1.85, phase: 0.9 }
    ],
    traps: [{ x: 2445, yBottom: 0, w: 34, h: 12 }],
    waters: [], springs: [], icicles: [], gates: [],
    puddles: [{ x: 110, y: 0, w: 105 }, { x: 3295, y: 0, w: 455 }],
    crows: [{ x: 815, y: 0 }, { x: 3040, y: 148 }],
    props: [
      { type: 'arch', x: 160, y: 0, h: 104 },
      { type: 'arch', x: 3440, y: 0, h: 138 },
      { type: 'arch', x: 3700, y: 0, h: 138 }
    ],
    exit: null
  }
];
