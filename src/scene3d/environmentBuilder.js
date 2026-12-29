import * as THREE from 'three';
import {
  createBallastTextures,
  createConcreteTexture,
  createRockMountainTexture,
  createSleeperTexture,
} from './textures.js';
import {
  LandmarkSequencer,
  buildLevelCrossingSite,
  buildLocoGarageSite,
  buildMajorRiverBridge,
  buildMountainTunnel,
  buildMountainViaduct,
  buildMultiTrackStationYard,
  buildValleyDescentOverpass,
} from './landmarks.js';

/**
 * PHOTOREALISTIC ENDLESS 3D RAILWAY ENVIRONMENT
 *
 * Synthesizes all 4 user-uploaded reference visuals on top of an endless,
 * fog-masked, route-matched curving track engine:
 *   1. Endless smooth formation: 1240m rails/ballast, 1040m sleepers/props,
 *      three 600m terrain chunks (always >= +-580m past fog — zero cliff edge!),
 *      C1-continuous curving track & grade easement (dead-straight |z| <= 92m),
 *      horizon emergence scaling, and smooth station glide arrival/departure.
 *   2. Double-track dark angular crushed-granite ballast bed (Image 1):
 *      parallel main (x=0) + Up/Down (x=-4.65) tracks, tightly packed weathered
 *      concrete sleepers (0.94m pitch, 2,200 instanced sleepers), rusty Vignoles
 *      webs + mirror-silver crowns, central ballast cess, concrete retaining curbs.
 *   3. Rich trackside junction & living railway corridor (Image 2):
 *      curving turnout/crossover branch track, yellow-black striped safety buffer,
 *      orange-red maintenance excavator + utility van + 4 high-vis rail crew,
 *      red-roofed depot cottage, lush grass curb tufts, vibrant blue sky & cumulus.
 *   4. Craggy snow-chute alpine mountains + falling snow + forested green hills (Images 3 & 4):
 *      steep charcoal-slate granite peaks with dark evergreen forest skirts,
 *      vertical snow-filled avalanche chutes & strata ledges, rolling green hills
 *      carpeted with dense instanced evergreen spruce trees, meandering glacial
 *      valley river with rocky/snowy banks, and drifting 3D mountain snowfall!
 */

const STRAIGHT_HALF = 92;
const MAX_CURVE_OFFSET = 24;
const MAX_GRADE_OFFSET = 7.5;
const TRACK_LEN = 1240;
const LOOP_SPAN = 1040;
const HALF_LOOP = LOOP_SPAN / 2;
const BALLAST_TILE_M = 2.2857;
const PARALLEL_TRACK_X = -4.65;

const BIOME_PRESETS = {
  'indian-plains': {
    label: 'Gangetic Plains & Agricultural Belt',
    groundBase: '#6b7758',
    groundAlt: '#8c8369',
    groundPatch: '#4c6639',
    fogDay: '#c4dbf0',
    reliefAmp: 12,
    treeType: 'broadleaf',
    buildingPalette: ['#dfd2bc', '#c8aa86', '#bd6f4e', '#d1cabd'],
    mountainColor: '#26323d',
    rockStrata: '#475563',
    foothillColor: '#2f4e2a',
    foothillLight: '#587836',
    snowCaps: true,
    ridgeHeight: 112,
    stationBoardBg: '#facc15',
    stationBoardInk: '#0f172a',
    riverWater: '#3c7a88',
    snowValley: false,
  },
  'tropical-coast': {
    label: 'Western Ghats Coast & Backwaters',
    groundBase: '#4c663d',
    groundAlt: '#877f67',
    groundPatch: '#315435',
    fogDay: '#badcef',
    reliefAmp: 20,
    treeType: 'palm',
    buildingPalette: ['#e2d7c6', '#c06246', '#cf9c58', '#ddd7ce'],
    mountainColor: '#25333d',
    rockStrata: '#435561',
    foothillColor: '#2b4d2b',
    foothillLight: '#557636',
    snowCaps: true,
    ridgeHeight: 118,
    stationBoardBg: '#facc15',
    stationBoardInk: '#0f172a',
    riverWater: '#2f7a85',
    snowValley: false,
  },
  alpine: {
    label: 'Alpine / Himalayan Mountain Corridor',
    groundBase: '#5d6b50',
    groundAlt: '#898878',
    groundPatch: '#dce6ee',
    fogDay: '#c7dbed',
    reliefAmp: 36,
    treeType: 'conifer',
    buildingPalette: ['#6c4c38', '#e2dbd0', '#583d2c', '#c8bfb2'],
    mountainColor: '#1e2832',
    rockStrata: '#3e4c59',
    foothillColor: '#223d28',
    foothillLight: '#4e6f32',
    snowCaps: true,
    ridgeHeight: 162,
    stationBoardBg: '#1e3a8a',
    stationBoardInk: '#f8fafc',
    riverWater: '#4f8f9b',
    snowValley: true,
  },
  'japanese-urban': {
    label: 'East Asian High-Speed Urban Corridor',
    groundBase: '#636c5b',
    groundAlt: '#82857b',
    groundPatch: '#4e6244',
    fogDay: '#c6dcf0',
    reliefAmp: 15,
    treeType: 'broadleaf',
    buildingPalette: ['#d5dbe3', '#b3bfcb', '#899aae', '#c9d2dd'],
    hasSoundWall: true,
    hasFuji: true,
    mountainColor: '#24303c',
    rockStrata: '#4a5a69',
    foothillColor: '#2a4a2a',
    foothillLight: '#527337',
    snowCaps: true,
    ridgeHeight: 124,
    stationBoardBg: '#f8fafc',
    stationBoardInk: '#0f172a',
    riverWater: '#3e7c8c',
    snowValley: false,
  },
  'european-hsr': {
    label: 'European Countryside & Towns',
    groundBase: '#5b6d46',
    groundAlt: '#8a856f',
    groundPatch: '#466135',
    fogDay: '#c2daf0',
    reliefAmp: 18,
    treeType: 'conifer',
    buildingPalette: ['#d8d1c4', '#c2b9aa', '#ad5d49', '#dfdbd2'],
    hasWindTurbines: true,
    mountainColor: '#232f3a',
    rockStrata: '#445361',
    foothillColor: '#2c4c28',
    foothillLight: '#577834',
    snowCaps: true,
    ridgeHeight: 128,
    stationBoardBg: '#1d4ed8',
    stationBoardInk: '#f8fafc',
    riverWater: '#438294',
    snowValley: false,
  },
  'canyon-rockies': {
    label: 'Rocky Mountains & Glacial River Valley',
    groundBase: '#6a6d56',
    groundAlt: '#918771',
    groundPatch: '#455c37',
    fogDay: '#cedce8',
    reliefAmp: 34,
    treeType: 'conifer',
    buildingPalette: ['#a47a5b', '#c4a486', '#765f4e'],
    mountainColor: '#232a33',
    rockStrata: '#4a535e',
    foothillColor: '#244229',
    foothillLight: '#517134',
    snowCaps: true,
    ridgeHeight: 158,
    stationBoardBg: '#0f172a',
    stationBoardInk: '#f8fafc',
    riverWater: '#4b8d9a',
    snowValley: true,
  },
  desert: {
    label: 'Arid Desert & Outback Mesa',
    groundBase: '#b79162',
    groundAlt: '#9c7145',
    groundPatch: '#cfa97a',
    fogDay: '#e4d6c0',
    reliefAmp: 22,
    treeType: 'shrub',
    buildingPalette: ['#dcc9b0', '#cfb492', '#c5ab87'],
    hasSolarFarm: true,
    mountainColor: '#5c4636',
    rockStrata: '#87684e',
    foothillColor: '#555d3b',
    foothillLight: '#7d7a4a',
    snowCaps: true,
    ridgeHeight: 108,
    stationBoardBg: '#0f172a',
    stationBoardInk: '#facc15',
    riverWater: null,
    snowValley: false,
  },
  'nordic-boreal': {
    label: 'Nordic Taiga & Boreal Forest',
    groundBase: '#6e7e7a',
    groundAlt: '#c9d7e2',
    groundPatch: '#3f5742',
    fogDay: '#cddce8',
    reliefAmp: 16,
    treeType: 'conifer-snow',
    buildingPalette: ['#8a2c25', '#c5cfd9', '#772c12', '#dce3ea'],
    mountainColor: '#222e3b',
    rockStrata: '#465868',
    foothillColor: '#213c2a',
    foothillLight: '#496839',
    snowCaps: true,
    ridgeHeight: 142,
    stationBoardBg: '#15803d',
    stationBoardInk: '#f8fafc',
    riverWater: '#4b8296',
    snowValley: true,
  },
  'meghalaya-hills': {
    label: 'Meghalaya Hills & Cloud Forest',
    groundBase: '#2f6a37',
    groundAlt: '#56953e',
    groundPatch: '#1f5029',
    fogDay: '#cfe2e8',
    reliefAmp: 28,
    treeType: 'palm',
    buildingPalette: ['#dfe6d8', '#c8b89d', '#b85c43', '#cbd5c0'],
    mountainColor: '#21472c',
    rockStrata: '#416c44',
    foothillColor: '#1e5026',
    foothillLight: '#559c3c',
    snowCaps: false,
    lushGreenPeaks: true,
    hasWaterfalls: true,
    hasValleyMist: true,
    ridgeHeight: 118,
    stationBoardBg: '#facc15',
    stationBoardInk: '#0f172a',
    riverWater: '#1c9aa8',
    snowValley: false,
  },
};

export function sampleTrackCurveX(z, curvature) {
  const absZ = Math.abs(z);
  if (absZ <= STRAIGHT_HALF || Math.abs(curvature) < 1e-7) return 0;
  const d = absZ - STRAIGHT_HALF;
  const raw = curvature * d * d;
  return Math.max(-MAX_CURVE_OFFSET, Math.min(MAX_CURVE_OFFSET, raw));
}

export function sampleTrackCurveSlope(z, curvature) {
  const absZ = Math.abs(z);
  if (absZ <= STRAIGHT_HALF || Math.abs(curvature) < 1e-7) return 0;
  const d = absZ - STRAIGHT_HALF;
  const raw = curvature * d * d;
  if (Math.abs(raw) >= MAX_CURVE_OFFSET) return 0;
  return 2 * curvature * d * Math.sign(z);
}

export function sampleTrackGradeY(z, gradeSlope) {
  const absZ = Math.abs(z);
  if (absZ <= STRAIGHT_HALF || Math.abs(gradeSlope) < 1e-6) return 0;
  const d = absZ - STRAIGHT_HALF;
  const raw = gradeSlope * d * Math.sign(z);
  return Math.max(-MAX_GRADE_OFFSET, Math.min(MAX_GRADE_OFFSET, raw));
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createProceduralGroundCanvas(preset, seed = 42) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = preset.groundBase;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 200; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 20 + rng() * 94;
    const h = 16 + rng() * 88;
    ctx.fillStyle = rng() > 0.48 ? preset.groundAlt : preset.groundPatch;
    ctx.globalAlpha = 0.24 + rng() * 0.34;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 1200; i += 1) {
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(rng() * size, rng() * size, 1.5 + rng() * 2.8, 1.5 + rng() * 2.8);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function createSnowflakeTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(240,248,255,0.85)');
  g.addColorStop(1, 'rgba(220,235,250,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudMistTexture() {
  const w = 256;
  const h = 96;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const rng = mulberry32(4179);
  for (let i = 0; i < 14; i += 1) {
    const cx = 42 + rng() * (w - 84);
    const cy = 28 + rng() * (h - 52);
    const rx = 38 + rng() * 48;
    const ry = 14 + rng() * 16;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, 'rgba(242,249,252,0.34)');
    g.addColorStop(0.55, 'rgba(232,244,249,0.16)');
    g.addColorStop(1, 'rgba(220,236,244,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterfallTexture() {
  const w = 64;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(225,248,255,0)');
  g.addColorStop(0.1, 'rgba(232,250,255,0.88)');
  g.addColorStop(0.75, 'rgba(210,244,252,0.72)');
  g.addColorStop(0.92, 'rgba(235,250,255,0.45)');
  g.addColorStop(1, 'rgba(235,250,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(10, 0, w - 20, h);
  // Soft vertical foamy streaks
  const rng = mulberry32(9912);
  for (let i = 0; i < 22; i += 1) {
    const sx = 12 + rng() * (w - 24);
    const sw = 1.2 + rng() * 3.2;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(255,255,255,0.52)' : 'rgba(130,210,224,0.35)';
    ctx.fillRect(sx, 8, sw, h - 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#111827';
  for (let x = -64; x < 192; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 16, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function createWaterTexture(hex = '#8caeb6') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  const rng = seededRngLocal(884);
  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(20,45,60,0.16)';
    ctx.fillRect(rng() * 256, rng() * 256, 12 + rng() * 34, 1.5 + rng() * 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 24);
  return tex;
}

function seededRngLocal(seed) {
  return mulberry32(seed);
}

function paintStationBoardCanvas(canvas, name, code, bg, ink) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = ink;
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((name || 'CENTRAL STATION').toUpperCase().slice(0, 18), 256, 54);

  ctx.font = 'bold 20px monospace';
  ctx.globalAlpha = 0.85;
  ctx.fillText(`${code || 'STN'}  ·  PLATFORM 1`, 256, 94);
  ctx.globalAlpha = 1;
}

function createStationBoardTexture(name, code, bg, ink) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  paintStationBoardCanvas(canvas, name, code, bg, ink);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, canvas };
}

function createDisplayBoardTexture(train) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090d12';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${train.number}  ON TIME`, 128, 28);
  ctx.fillStyle = '#10b981';
  ctx.font = '14px monospace';
  ctx.fillText(`PF 1 · ${train.name.slice(0, 18).toUpperCase()}`, 128, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a photorealistic Banff / Rockies-style craggy alpine massif (Images 3 & 4):
 *   - Dense deep-green conifer forest apron along lower slopes
 *   - Steep dark charcoal-slate banded granite cliffs with sharp ridgelines
 *   - Bright powdery snow streaks pouring down vertical avalanche chutes & strata ledges!
 *   - Thick sunlit white snowcap crests
 */
function buildCraggySnowMountain(radius, height, seed, preset) {
  const segs = 26;
  const geo = new THREE.PlaneGeometry(radius * 2.25, radius * 2.05, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cForestDark = new THREE.Color('#1c3024');
  const cForestMid = new THREE.Color('#2c452d');
  const cRockDark = new THREE.Color(preset.mountainColor);
  const cRockLedge = new THREE.Color(preset.rockStrata);
  const cSnow = new THREE.Color('#f4f7fb');
  const cSnowShade = new THREE.Color('#dbe7f3');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (radius * 1.12);
    const nz = z / radius;
    const dist = Math.sqrt(nx * nx + nz * nz);
    const falloff = Math.max(0, 1 - dist * dist);

    // Multi-octave sharp ridged fBM for dramatic rocky peaks & carved vertical gullies
    const n1 = 1 - Math.abs(Math.sin(nx * 2.35 + seed) * Math.cos(nz * 2.15 - seed * 0.65));
    const n2 = 1 - Math.abs(Math.sin(nx * 4.8 - seed * 1.3 + nz * 4.2));
    const n3 = 0.5 + 0.5 * Math.cos(nx * 9.8 + nz * 8.6 + seed);
    const gully = Math.abs(Math.sin(nx * 6.5 + nz * 2.2 + seed * 1.7)); // vertical chutes!
    const strata = Math.sin(n1 * 18.0 + nz * 3.0);

    const ridge = Math.pow(falloff, 1.25) * (0.58 * n1 + 0.3 * n2 + 0.12 * n3);
    // Subtle carved couloir grooves descending down steep faces
    const carved = ridge - Math.max(0, 0.32 - gully) * 0.14 * falloff * (ridge > 0.28 ? 1 : 0);
    const y = carved * height - 3;
    pos.setY(i, y);

    const hFrac = Math.max(0, Math.min(1, y / Math.max(12, height * 0.78)));
    if (preset.lushGreenPeaks) {
      // Northeast India Meghalaya lush Khasi/Garo emerald rainforest cliffs + cascading silver waterfalls!
      const cMossDeep = new THREE.Color('#0f3817');
      const cMossBright = new THREE.Color('#2c7a2c');
      const cBasaltWet = new THREE.Color('#1a3b23');
      const cWaterfall = new THREE.Color('#d2f3fb');
      if (hFrac < 0.42) {
        tmp.copy(cMossDeep).lerp(cMossBright, (hFrac / 0.42) * 0.78 + n3 * 0.22);
      } else {
        const mossMix = Math.max(0, Math.min(1, 0.45 + 0.35 * strata + 0.2 * n2));
        tmp.copy(cBasaltWet).lerp(cMossBright, mossMix * 0.8);
        tmp.lerp(new THREE.Color('#3f8f34'), smoothstep(0.65, 0.96, hFrac) * 0.46);
      }
      if (preset.hasWaterfalls && gully < 0.16 && hFrac > 0.16 && hFrac < 0.82) {
        const wfAmt = smoothstep(0.16, 0.04, gully) * (0.72 + 0.28 * n3);
        tmp.lerp(cWaterfall, wfAmt);
      }
    } else if (hFrac < 0.34) {
      // Dark lush evergreen lower mountain skirt matching Images 3 & 4!
      const t = hFrac / 0.34;
      tmp.copy(cForestDark).lerp(cForestMid, t * 0.75 + n3 * 0.25);
    } else {
      // Banded charcoal-slate limestone/granite rock strata
      const rockMix = 0.5 + 0.5 * strata;
      tmp.copy(cRockDark).lerp(cRockLedge, rockMix * 0.62);

      // Dramatic snow-filled avalanche chutes, diagonal ledges, and thick summit snowcaps!
      if (preset.snowCaps) {
        const chuteSnow = gully < 0.22 && hFrac > 0.38 ? smoothstep(0.22, 0.08, gully) : 0;
        const ledgeSnow = strata > 0.58 && hFrac > 0.44 ? smoothstep(0.58, 0.85, strata) * 0.78 : 0;
        const capSnow = smoothstep(0.58, 0.82, hFrac + (n2 - 0.5) * 0.22);
        const snowAmt = Math.max(chuteSnow * 0.92, ledgeSnow, capSnow);
        if (snowAmt > 0.02) {
          const sCol = tmp.clone().copy(cSnowShade).lerp(cSnow, Math.min(1, hFrac * 1.15));
          tmp.lerp(sCol, snowAmt);
        }
      }
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates rolling sunlit green hills carpeted with dense instanced evergreen spruce trees
 * (exact Banff lower hills matching Images 3 & 4 — 100s of crisp pine crowns in 2 draw calls!).
 */
function buildForestedGreenHill(radius, height, seed, preset, hillMat, foliageGeo, foliageMat, trunkGeo, trunkMat) {
  const group = new THREE.Group();
  const segs = 16;
  const geo = new THREE.PlaneGeometry(radius * 2.2, radius * 2.0, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cDark = new THREE.Color(preset.foothillColor);
  const cLight = new THREE.Color(preset.foothillLight);
  const tmp = new THREE.Color();

  const sampleHillY = (x, z) => {
    const nx = x / (radius * 1.1);
    const nz = z / radius;
    const dist = Math.sqrt(nx * nx + nz * nz);
    const falloff = Math.max(0, 1 - dist * dist);
    const wave =
      0.56 +
      0.24 * Math.sin(nx * 2.8 + seed) * Math.cos(nz * 2.4 - seed * 0.5) +
      0.2 * Math.cos(nx * 5.2 - nz * 4.4 + seed);
    return Math.pow(falloff, 1.3) * wave * height - 2.0;
  };

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleHillY(x, z);
    pos.setY(i, y);
    const hFrac = Math.max(0, Math.min(1, y / Math.max(8, height * 0.72)));
    tmp.copy(cDark).lerp(cLight, hFrac * 0.65 + 0.15 * Math.sin(x * 0.08 + z * 0.07));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, hillMat));

  // Blanket every green hill with 64 crisp instanced spruce/pine trees seated directly on its slope!
  const count = 64;
  const rng = mulberry32(Math.floor(seed * 1000) + 91);
  const foliageMesh = new THREE.InstancedMesh(foliageGeo, foliageMat, count);
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const dummy = new THREE.Object3D();
  const cTree = new THREE.Color();

  let placed = 0;
  for (let attempt = 0; attempt < 220 && placed < count; attempt += 1) {
    const tx = (rng() * 2 - 1) * radius * 0.92;
    const tz = (rng() * 2 - 1) * radius * 0.85;
    const ty = sampleHillY(tx, tz);
    if (ty < 2.0) continue;
    const s = 1.45 + rng() * 1.4;
    dummy.position.set(tx, ty + 2.6 * s, tz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s * 0.95, s * 1.15, s * 0.95);
    dummy.updateMatrix();
    foliageMesh.setMatrixAt(placed, dummy.matrix);

    cTree.copy(cDark).lerp(cLight, 0.25 + rng() * 0.6);
    foliageMesh.setColorAt(placed, cTree);

    dummy.position.set(tx, ty + 0.9 * s, tz);
    dummy.scale.set(s * 0.7, s * 0.85, s * 0.7);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(placed, dummy.matrix);
    placed += 1;
  }
  foliageMesh.count = placed;
  trunkMesh.count = placed;
  foliageMesh.instanceMatrix.needsUpdate = true;
  if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
  trunkMesh.instanceMatrix.needsUpdate = true;
  group.add(foliageMesh, trunkMesh);

  return group;
}

/**
 * Builds Image 2's diagonal turnout / branch crossover track + yellow-black safety barrier block
 * + orange-red track-maintenance excavator, blue van, crew workers & red-roofed depot cottage!
 */
function buildJunctionMaintenanceSite(concreteTex, sleeperTex, railWebMat, railHeadMat, hazardTex) {
  const site = new THREE.Group();

  // Compacted sunlit gravel work yard pad outside left curb (x = -9.2 .. -29)
  const yardPad = new THREE.Mesh(
    new THREE.BoxGeometry(21, 0.14, 72),
    new THREE.MeshStandardMaterial({ color: '#8f8470', roughness: 0.95 }),
  );
  yardPad.position.set(-19.5, -0.05, 0);
  site.add(yardPad);

  // Diagonal curved branch turnout track peeling left across the apron (zero collision with train!)
  const branchGroup = new THREE.Group();
  const branchLen = 46;
  const branchSleeperMat = new THREE.MeshStandardMaterial({ map: sleeperTex, roughness: 0.9 });
  const branchSlab = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.24, branchLen),
    new THREE.MeshStandardMaterial({ color: '#45484c', roughness: 0.96 }),
  );
  branchSlab.position.y = 0.08;
  branchGroup.add(branchSlab);

  [-0.78, 0.78].forEach((rx) => {
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, branchLen), railWebMat);
    web.position.set(rx, 0.36, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, branchLen), railHeadMat);
    crown.position.set(rx, 0.44, 0);
    branchGroup.add(web, crown);
  });
  for (let bz = -branchLen / 2 + 1; bz < branchLen / 2; bz += 1.25) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.14, 0.36), branchSleeperMat);
    sl.position.set(0, 0.24, bz);
    branchGroup.add(sl);
  }
  branchGroup.position.set(-13.8, 0, -4);
  branchGroup.rotation.y = 0.42;
  site.add(branchGroup);

  // Bold yellow-and-black striped concrete safety barrier / buffer block inside junction gore (Image 2!)
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55 });
  const barrier = new THREE.Group();
  const bBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 1.4), hazardMat);
  bBase.position.y = 0.46;
  const bTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.36, 0.9),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 }),
  );
  bTop.position.y = 1.05;
  barrier.add(bBase, bTop);
  barrier.position.set(-11.4, 0.02, 4.5);
  site.add(barrier);

  // Orange-red track-maintenance excavator / crane on left yard apron (Image 2!)
  const crane = new THREE.Group();
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.42, metalness: 0.3 });
  const steelDark = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6, metalness: 0.55 });
  const glassDark = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.4 });
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 3.8), orangeMat);
  cabBody.position.set(0, 1.65, 0);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 1.5), glassDark);
  cabGlass.position.set(0.65, 2.25, 0.85);
  [-1.1, 1.1].forEach((tx) => {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 4.2), steelDark);
    tread.position.set(tx, 0.34, 0);
    crane.add(tread);
  });
  // Outstretched crane boom arm & dipper stick
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 5.8), orangeMat);
  boom.position.set(-0.35, 3.55, 2.5);
  boom.rotation.x = -0.46;
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 3.8), orangeMat);
  stick.position.set(-0.35, 3.1, 5.4);
  stick.rotation.x = 0.82;
  const yellowBar = new THREE.Mesh(
    new THREE.BoxGeometry(2.68, 0.25, 0.6),
    new THREE.MeshBasicMaterial({ color: '#facc15' }),
  );
  yellowBar.position.set(0, 1.15, -1.7);
  crane.add(cabBody, cabGlass, boom, stick, yellowBar);
  crane.position.set(-19.5, 0.02, 16);
  crane.rotation.y = 1.15;
  site.add(crane);

  // Blue railway maintenance utility van parked behind crane (Image 2!)
  const van = new THREE.Group();
  const vanBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.85, 4.1),
    new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.45, metalness: 0.25 }),
  );
  vanBody.position.y = 1.25;
  const vanWind = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 0.14), glassDark);
  vanWind.position.set(0, 1.65, 2.02);
  van.add(vanBody, vanWind);
  van.position.set(-22.5, 0.02, 23.5);
  van.rotation.y = 0.15;
  site.add(van);

  // 4 miniature track crew figures in bright yellow high-vis vests & hardhats (Image 2!)
  const vestMat = new THREE.MeshBasicMaterial({ color: '#bef264' });
  const pantMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
  const helmetMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  [
    [-12.6, 8.8],
    [-13.5, 9.6],
    [-14.3, 8.4],
    [-15.2, 9.9],
  ].forEach(([wx, wz], idx) => {
    const worker = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.24), pantMat);
    legs.position.y = 0.39;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.28), vestMat);
    torso.position.y = 1.06;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshStandardMaterial({ color: '#d4a373' }));
    head.position.y = 1.5;
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), helmetMat);
    hat.position.y = 1.54;
    worker.add(legs, torso, head, hat);
    worker.position.set(wx, 0.02, wz);
    worker.rotation.y = -0.8 + idx * 0.35;
    site.add(worker);
  });

  // Red-tiled railway cottage / signal cabin tucked behind the work yard
  const cabin = new THREE.Group();
  const cWall = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 4.2, 9.5),
    new THREE.MeshStandardMaterial({ map: concreteTex, color: '#e5ddd0', roughness: 0.88 }),
  );
  cWall.position.y = 2.1;
  const cRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6.8, 2.8, 4).rotateY(Math.PI / 4),
    new THREE.MeshStandardMaterial({ color: '#9f3b2f', roughness: 0.86 }),
  );
  cRoof.position.y = 5.6;
  cabin.add(cWall, cRoof);
  cabin.position.set(-25.5, 0.02, 2);
  site.add(cabin);

  return site;
}

function buildSignalMast(aspect = 'green', numLabel = 'S-42') {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.9 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.95), concreteMat);
  plinth.position.y = 0.15;
  const relayBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.4), steelMat);
  relayBox.position.set(0.68, 0.46, 0);
  g.add(plinth, relayBox);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 6.2, 8), steelMat);
  mast.position.y = 3.2;
  g.add(mast);

  const whiteBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8),
    new THREE.MeshBasicMaterial({ color: '#f1f5f9' }),
  );
  whiteBand.position.y = 1.45;
  const blackBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.112, 0.112, 0.34, 8),
    darkMat,
  );
  blackBand.position.y = 1.1;
  g.add(whiteBand, blackBand);

  [-0.14, 0.14].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 5.4, 0.03), steelMat);
    rail.position.set(lx, 2.9, -0.22);
    g.add(rail);
  });
  for (let ry = 0.6; ry < 5.4; ry += 0.48) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.025), steelMat);
    rung.position.set(0, ry, -0.22);
    g.add(rung);
  }

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.56, 0.32), darkMat);
  head.position.set(0, 5.65, 0.14);
  g.add(head);

  const lensDefs = [
    { y: 6.18, color: '#ef4444', on: aspect === 'red' },
    { y: 5.82, color: '#facc15', on: aspect === 'double-yellow' },
    { y: 5.46, color: '#f59e0b', on: aspect === 'yellow' || aspect === 'double-yellow' },
    { y: 5.1, color: '#10b981', on: aspect === 'green' },
  ];
  const lensGeo = new THREE.CircleGeometry(0.105, 14);
  const hoodGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.24, 12, 1, true, 0, Math.PI).rotateX(Math.PI / 2);

  lensDefs.forEach((l) => {
    const lensMat = new THREE.MeshBasicMaterial({
      color: l.on ? l.color : '#1f2937',
    });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0, l.y, 0.31);
    lens.rotation.y = Math.PI;
    const hood = new THREE.Mesh(hoodGeo, darkMat);
    hood.position.set(0, l.y + 0.02, 0.38);
    hood.rotation.z = Math.PI / 2;
    g.add(lens, hood);
  });

  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 64;
  plateCanvas.height = 32;
  const pCtx = plateCanvas.getContext('2d');
  pCtx.fillStyle = '#f8fafc';
  pCtx.fillRect(0, 0, 64, 32);
  pCtx.fillStyle = '#0f172a';
  pCtx.font = 'bold 18px monospace';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText(numLabel, 32, 16);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshBasicMaterial({ map: plateTex, side: THREE.DoubleSide }),
  );
  plate.position.set(0, 4.55, 0.16);
  g.add(plate);

  return g;
}

function buildRealStation(train, preset, concreteTex) {
  const station = new THREE.Group();
  station.name = 'real-station';

  const pfLen = 148;
  const pfWidth = 9.5;
  const pfHeight = 1.12;
  const pfX = 2.0 + pfWidth / 2;

  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.9 });
  const tactileMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.55, roughness: 0.35 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.42 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: '#854d2b', roughness: 0.85 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: '#fff3cc' });

  const slabTotalH = pfHeight + 2.2;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(pfWidth, slabTotalH, pfLen), concreteMat);
  slab.position.set(pfX, pfHeight - slabTotalH / 2, 0);
  station.add(slab);

  const yellowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, pfLen), tactileMat);
  yellowStrip.position.set(pfX - pfWidth / 2 + 0.55, pfHeight + 0.01, 0);
  station.add(yellowStrip);

  const canopyLen = 84;
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(pfWidth - 0.8, 0.24, canopyLen), canopyMat);
  canopyRoof.position.set(pfX + 0.2, pfHeight + 3.9, 0);
  canopyRoof.rotation.z = -0.04;
  station.add(canopyRoof);

  for (let z = -36; z <= 36; z += 18) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.9, 8), pillarMat);
    col.position.set(pfX, pfHeight + 1.95, z);
    station.add(col);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.28), lampGlowMat);
    lamp.position.set(pfX - 0.9, pfHeight + 3.74, z);
    station.add(lamp);

    if (Math.abs(z) <= 24) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 2.4), benchWoodMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 2.4), benchWoodMat);
      back.position.set(0.24, 0.72, 0);
      bench.add(seat, back);
      bench.position.set(pfX + 1.4, pfHeight, z + 6);
      station.add(bench);
    }
  }

  [-58, -46, 46, 58].forEach((z) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5.2, 8), pillarMat);
    post.position.set(pfX - 1.2, pfHeight + 2.6, z);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.3), lampGlowMat);
    bulb.position.set(pfX - 1.5, pfHeight + 5.2, z);
    station.add(post, bulb);
  });

  const stopObj =
    train.stops?.[train.nextStopIndex] ||
    train.stops?.[Math.floor((train.stops?.length || 1) / 2)] || {
      name: train.country || 'Central Station',
      code: 'STN',
    };
  let lastBoardKey = `${stopObj.name}|${stopObj.code}`;
  const { tex: boardTex, canvas: boardCanvas } = createStationBoardTexture(
    stopObj.name,
    stopObj.code,
    preset.stationBoardBg,
    preset.stationBoardInk,
  );
  const boardMat = new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide });

  [-52, 52].forEach((bz) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 4.4), boardMat);
    board.position.set(pfX + 1.2, pfHeight + 1.85, bz);
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6), pillarMat);
    p1.position.set(pfX + 1.2, pfHeight + 0.9, bz - 1.9);
    const p2 = p1.clone();
    p2.position.z = bz + 1.9;
    station.add(board, p1, p2);
  });

  const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.2, 0.16), boardMat);
  frontBoard.position.set(pfX + 0.1, pfHeight + 4.55, canopyLen / 2 - 0.1);
  station.add(frontBoard);

  const dispTex = createDisplayBoardTexture(train);
  const disp = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.44, 0.14),
    new THREE.MeshBasicMaterial({ map: dispTex }),
  );
  disp.position.set(pfX - 2.3, pfHeight + 3.05, 8);
  station.add(disp);

  const facadeBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 5.6, 56),
    new THREE.MeshStandardMaterial({ color: '#e6dfd4', roughness: 0.86 }),
  );
  facadeBody.position.set(pfX + pfWidth / 2 + 2.9, pfHeight + 1.8, 0);
  station.add(facadeBody);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 58), pillarMat);
  roofTrim.position.set(pfX + pfWidth / 2 + 2.5, pfHeight + 4.7, 0);
  station.add(roofTrim);

  const stnWinMat = new THREE.MeshStandardMaterial({
    color: '#1e3a5f',
    metalness: 0.55,
    roughness: 0.18,
    emissive: new THREE.Color('#fde68a'),
    emissiveIntensity: 0.18,
  });
  for (let wz = -22; wz <= 22; wz += 7.3) {
    const winBay = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 4.2), stnWinMat);
    winBay.position.set(pfX + pfWidth / 2 + 0.28, pfHeight + 2.5, wz);
    station.add(winBay);
  }

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.28, 56),
    new THREE.MeshStandardMaterial({ color: preset.stationBoardBg, roughness: 0.5 }),
  );
  awning.position.set(pfX + pfWidth / 2 - 0.5, pfHeight + 3.85, 0);
  station.add(awning);

  [-28.05, 28.05].forEach((ez) => {
    const endWinL = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 0.14), stnWinMat);
    endWinL.position.set(pfX + pfWidth / 2 + 1.85, pfHeight + 2.4, ez);
    const endWinR = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 0.14), stnWinMat);
    endWinR.position.set(pfX + pfWidth / 2 + 3.95, pfHeight + 2.4, ez);
    const endBand = new THREE.Mesh(
      new THREE.BoxGeometry(5.35, 0.42, 0.16),
      new THREE.MeshStandardMaterial({ color: preset.stationBoardBg, roughness: 0.5 }),
    );
    endBand.position.set(pfX + pfWidth / 2 + 2.9, pfHeight + 3.85, ez);
    station.add(endWinL, endWinR, endBand);
  });

  const fobBridge = new THREE.Mesh(new THREE.BoxGeometry(19, 0.48, 4.2), pillarMat);
  fobBridge.position.set(-0.5, 8.4, -22);
  const fobRoof = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.22, 4.5), canopyMat);
  fobRoof.position.set(-0.5, 11.0, -22);
  station.add(fobBridge, fobRoof);

  [-9.6, 8.6].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.68, 12.2, 0.68), pillarMat);
    pier.position.set(px, 4.3, -22);
    station.add(pier);
  });
  [-20.1, -23.9].forEach((fz) => {
    const railSide = new THREE.Mesh(new THREE.BoxGeometry(18.6, 1.05, 0.14), pillarMat);
    railSide.position.set(-0.5, 9.15, fz);
    station.add(railSide);
    [-5.5, -0.5, 4.5].forEach((bx) => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), pillarMat);
      brace.position.set(bx, 9.7, fz);
      station.add(brace);
    });
  });

  return {
    group: station,
    updateBoard(newStop) {
      if (!newStop?.name) return;
      const key = `${newStop.name}|${newStop.code || 'STN'}`;
      if (key === lastBoardKey) return;
      lastBoardKey = key;
      paintStationBoardCanvas(
        boardCanvas,
        newStop.name,
        newStop.code || 'STN',
        preset.stationBoardBg,
        preset.stationBoardInk,
      );
      boardTex.needsUpdate = true;
    },
    dispose() {
      boardTex.dispose();
      dispTex.dispose();
    },
  };
}

export function buildEnvironment(train) {
  const preset = BIOME_PRESETS[train.biome] || BIOME_PRESETS['european-hsr'];
  const root = new THREE.Group();
  root.name = 'rail-environment';

  const rng = mulberry32((train.name || 'rail').length * 9176 + 13);
  const concreteTex = createConcreteTexture();
  const sleeperTex = createSleeperTexture();
  const hazardTex = createHazardStripeTexture();
  const snowTex = createSnowflakeTexture();

  // --- 1. Three Seamless Scrolling Terrain Chunks (covers >= +-580m past fog!) ---
  const terrainWidth = 780;
  const terrainChunkLen = 600;
  const terrainGeo = new THREE.PlaneGeometry(terrainWidth, terrainChunkLen, 42, 32);
  terrainGeo.rotateX(-Math.PI / 2);

  const groundCanvas = createProceduralGroundCanvas(preset, Math.floor(rng() * 99999));
  const groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.wrapS = THREE.MirroredRepeatWrapping;
  groundTex.wrapT = THREE.MirroredRepeatWrapping;
  groundTex.repeat.set(5, 4);

  const terrainMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0.02,
  });

  function sculptTileableTerrain() {
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const distFromTrack = Math.abs(x + 2);
      // Wide flat valley keeps double track, yard apron & river cleanly above ground
      const mask = smoothstep(56, 112, distFromTrack);
      const zPhase = (z / terrainChunkLen) * Math.PI * 2;
      const wave =
        Math.sin(x * 0.019 + 0.7) * Math.cos(zPhase * 2) * 0.55 +
        Math.cos(x * 0.036) * Math.sin(zPhase * 3) * 0.25 +
        0.35;
      pos.setY(i, mask * (preset.reliefAmp * wave) - 0.35);
    }
    pos.needsUpdate = true;
    terrainGeo.computeVertexNormals();
  }
  sculptTileableTerrain();

  const terrainChunks = [];
  for (let i = 0; i < 3; i += 1) {
    const mesh = new THREE.Mesh(terrainGeo, terrainMat);
    mesh.position.set(0, 0, (i - 1) * terrainChunkLen);
    root.add(mesh);
    terrainChunks.push(mesh);
  }

  // --- 2. Rolling Green Forested Hills (with Instanced Spruce Trees!) & Craggy Snow-Chute Peaks ---
  const rockTex = createRockMountainTexture(preset.mountainColor, preset.rockStrata);
  const mountainMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    vertexColors: true,
    roughness: 0.9,
  });
  const hillMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
  });
  const hillSpruceGeo = preset.lushGreenPeaks
    ? new THREE.DodecahedronGeometry(2.2, 1)
    : new THREE.ConeGeometry(2.05, 5.2, 6);
  const hillSpruceMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 });
  const hillTrunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.8, 5);
  const hillTrunkMat = new THREE.MeshStandardMaterial({ color: '#453022', roughness: 0.95 });

  const foothillSpan = 1120;
  const foothills = [];
  for (let i = 0; i < 16; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const h = 38 + rng() * 28;
    const hill = buildForestedGreenHill(
      62 + rng() * 26,
      h,
      i * 2.1 + 0.4,
      preset,
      hillMat,
      hillSpruceGeo,
      hillSpruceMat,
      hillTrunkGeo,
      hillTrunkMat,
    );
    hill.position.set(
      side * (142 + rng() * 38),
      -1,
      -foothillSpan / 2 + (i / 16) * foothillSpan,
    );
    root.add(hill);
    foothills.push(hill);
  }

  const mountainSpan = 1440;
  const mountains = [];
  const waterfallTex = preset.hasWaterfalls ? createWaterfallTexture() : null;
  const waterfallRibbonMat = preset.hasWaterfalls
    ? new THREE.MeshBasicMaterial({
        map: waterfallTex,
        color: '#effbff',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    : null;
  for (let i = 0; i < 16; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const h = preset.ridgeHeight * (0.9 + rng() * 0.42);
    const r = 98 + rng() * 36;
    const geo = buildCraggySnowMountain(r, h, i * 3.1 + 7.2, preset);
    const massif = new THREE.Mesh(geo, mountainMat);
    massif.position.set(
      side * (262 + rng() * 58),
      -3,
      -mountainSpan / 2 + (i / 16) * mountainSpan,
    );
    if (waterfallRibbonMat && i % 2 === 0) {
      // Tall cascading Nohkalikai / Seven Sisters style silver waterfalls plunging down green cliffs
      const wfGroup = new THREE.Group();
      const wfCount = 1 + (i % 3);
      for (let w = 0; w < wfCount; w += 1) {
        const wfH = h * (0.31 + (w % 2) * 0.08);
        const wf = new THREE.Mesh(new THREE.PlaneGeometry(5.5 + (w % 2) * 2.5, wfH), waterfallRibbonMat);
        wf.position.set(-side * (r * 0.44 + w * 5), wfH * 0.4 + 2, (w - (wfCount - 1) / 2) * 16);
        wf.rotation.y = Math.PI / 2;
        wf.rotation.z = side * 0.1;
        wfGroup.add(wf);
      }
      massif.add(wfGroup);
    }
    root.add(massif);
    mountains.push(massif);
  }

  if (preset.hasFuji) {
    const fujiGeo = buildCraggySnowMountain(160, 152, 42.5, { ...preset, snowCaps: true });
    const fuji = new THREE.Mesh(fujiGeo, mountainMat);
    fuji.position.set(-320, -3, 210);
    root.add(fuji);
    mountains.push(fuji);
  }

  // Animated gentle 3D snowfall drifting across snow-capped mountains (suppressed in lush Meghalaya!)
  const snowEnabled = !preset.hasValleyMist && preset.snowCaps !== false;
  const snowCount = preset.snowValley ? 1100 : 720;
  const snowGeo = new THREE.BufferGeometry();
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i += 1) {
    const onPeakOnly = !preset.snowValley || i % 3 !== 0;
    const side = i % 2 === 0 ? 1 : -1;
    snowPositions[i * 3] = onPeakOnly ? side * (110 + rng() * 240) : (rng() * 2 - 1) * 140;
    snowPositions[i * 3 + 1] = onPeakOnly ? 24 + rng() * 175 : 2 + rng() * 68;
    snowPositions[i * 3 + 2] = (rng() * 2 - 1) * 520;
    snowSpeeds[i] = 3.2 + rng() * 5.2;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    map: snowTex,
    color: '#ffffff',
    size: preset.snowValley ? 2.6 : 3.1,
    transparent: true,
    opacity: preset.snowValley ? 0.86 : 0.74,
    depthWrite: false,
    fog: false,
  });
  const snowParticles = new THREE.Points(snowGeo, snowMat);
  snowParticles.frustumCulled = false;
  snowParticles.visible = snowEnabled;
  root.add(snowParticles);

  // Layered wispy horizontal monsoon cloud-mist ribbons hugging Meghalaya hills ("Abode of Clouds")
  let valleyMistGroup = null;
  let valleyMistMat = null;
  let cloudMistTex = null;
  const valleyMistSheets = [];
  if (preset.hasValleyMist) {
    cloudMistTex = createCloudMistTexture();
    valleyMistMat = new THREE.MeshBasicMaterial({
      map: cloudMistTex,
      color: '#f0f8fb',
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: true,
    });
    valleyMistGroup = new THREE.Group();
    const mistSheetCount = 28;
    for (let i = 0; i < mistSheetCount; i += 1) {
      const side = i % 2 === 0 ? 1 : -1;
      const mw = 130 + rng() * 110;
      const mh = 24 + rng() * 18;
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), valleyMistMat);
      const baseX = side * (95 + rng() * 165);
      const baseY = 20 + rng() * 34;
      const baseZ = -560 + (i / mistSheetCount) * 1120;
      sheet.position.set(baseX, baseY, baseZ);
      sheet.rotation.y = Math.PI / 2 + (rng() - 0.5) * 0.3;
      sheet.userData = { baseX, phase: rng() * Math.PI * 2, drift: 4 + rng() * 6 };
      valleyMistGroup.add(sheet);
      valleyMistSheets.push(sheet);
    }
    root.add(valleyMistGroup);
  }

  // Live location RAIN & THUNDERSTORM 3D slanted streak layer (1,600 streaks in 1 draw call!)
  const rainCount = 1600;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 4); // x, y, z, fallSpeed
  for (let i = 0; i < rainCount; i += 1) {
    const rx = (rng() * 2 - 1) * 58;
    const ry = rng() * 44;
    const rz = -120 + rng() * 305;
    const rs = 28 + rng() * 14;
    rainSeeds[i * 4] = rx;
    rainSeeds[i * 4 + 1] = ry;
    rainSeeds[i * 4 + 2] = rz;
    rainSeeds[i * 4 + 3] = rs;
    const p6 = i * 6;
    rainPos[p6] = rx;
    rainPos[p6 + 1] = ry;
    rainPos[p6 + 2] = rz;
    rainPos[p6 + 3] = rx;
    rainPos[p6 + 4] = ry - 2.2;
    rainPos[p6 + 5] = rz - 0.6;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  root.add(rainLines);

  // Live location CORRIDOR SNOWFALL layer right around the tracks & coaches (900 flakes!)
  const wxSnowCount = 900;
  const wxSnowGeo = new THREE.BufferGeometry();
  const wxSnowPos = new Float32Array(wxSnowCount * 3);
  const wxSnowSpeeds = new Float32Array(wxSnowCount);
  for (let i = 0; i < wxSnowCount; i += 1) {
    wxSnowPos[i * 3] = (rng() * 2 - 1) * 62;
    wxSnowPos[i * 3 + 1] = rng() * 42;
    wxSnowPos[i * 3 + 2] = -125 + rng() * 315;
    wxSnowSpeeds[i] = 3.8 + rng() * 4.8;
  }
  wxSnowGeo.setAttribute('position', new THREE.BufferAttribute(wxSnowPos, 3));
  const wxSnowMat = new THREE.PointsMaterial({
    map: snowTex,
    color: '#f8fafc',
    size: 1.55,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const wxSnowParticles = new THREE.Points(wxSnowGeo, wxSnowMat);
  wxSnowParticles.frustumCulled = false;
  wxSnowParticles.visible = false;
  root.add(wxSnowParticles);

  // --- 3. Subdivided Double-Track Dark-Granite Ballast Bed, Curbs, Rails & Catenary (Images 1 & 2!) ---
  const ballastTextures = createBallastTextures();
  const ballastRepeatY = TRACK_LEN / BALLAST_TILE_M;
  ballastTextures.map.repeat.set(4.5, ballastRepeatY);
  ballastTextures.bumpMap.repeat.set(4.5, ballastRepeatY);

  const ballastMat = new THREE.MeshStandardMaterial({
    map: ballastTextures.map,
    bumpMap: ballastTextures.bumpMap,
    bumpScale: 0.14,
    roughness: 0.96,
  });

  const curvedMeshes = [];
  function registerCurvedMesh(mesh) {
    const pos = mesh.geometry.attributes.position;
    curvedMeshes.push({
      mesh,
      basePositions: new Float32Array(pos.array),
    });
    root.add(mesh);
    return mesh;
  }

  const trackZSegs = 64;
  // Wide trapezoidal dark crushed-granite bed supporting BOTH main (x=0) & parallel (x=-4.65) tracks!
  const ballastTopGeo = new THREE.BoxGeometry(9.6, 0.72, TRACK_LEN, 1, 1, trackZSegs);
  ballastTopGeo.translate(-2.325, -0.1, 0);
  registerCurvedMesh(new THREE.Mesh(ballastTopGeo, ballastMat));

  // Flush sloped embankment shoulders joining exact (+0.26m) top lip down to (-0.34m) ground
  const slopeGeoL = new THREE.PlaneGeometry(2.09, TRACK_LEN, 1, trackZSegs);
  slopeGeoL.rotateX(-Math.PI / 2);
  slopeGeoL.rotateZ(0.291);
  slopeGeoL.translate(-8.12, -0.04, 0);
  registerCurvedMesh(new THREE.Mesh(slopeGeoL, ballastMat));

  const slopeGeoR = new THREE.PlaneGeometry(2.09, TRACK_LEN, 1, trackZSegs);
  slopeGeoR.rotateX(-Math.PI / 2);
  slopeGeoR.rotateZ(-0.291);
  slopeGeoR.translate(3.475, -0.04, 0);
  registerCurvedMesh(new THREE.Mesh(slopeGeoR, ballastMat));

  // Concrete embankment drainage curbs along both shoulders (Image 2!)
  const curbMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: '#9c9589', roughness: 0.88 });
  [-9.15, 4.45].forEach((cx) => {
    const curbGeo = new THREE.BoxGeometry(0.38, 0.56, TRACK_LEN, 1, 1, trackZSegs);
    curbGeo.translate(cx, -0.04, 0);
    registerCurvedMesh(new THREE.Mesh(curbGeo, curbMat));
  });

  // Signaling cable trough beside parallel track
  const troughGeo = new THREE.BoxGeometry(0.42, 0.24, TRACK_LEN, 1, 1, trackZSegs);
  troughGeo.translate(-8.75, 0.04, 0);
  registerCurvedMesh(new THREE.Mesh(troughGeo, curbMat));

  // Optional meandering glacial / Dawki valley river winding beside the corridor
  let riverTex = null;
  if (preset.riverWater) {
    riverTex = createWaterTexture(preset.riverWater);
    const riverMat = new THREE.MeshStandardMaterial({
      map: riverTex,
      roughness: preset.lushGreenPeaks ? 0.56 : 0.34,
      metalness: preset.lushGreenPeaks ? 0.08 : 0.2,
    });
    const riverGeo = new THREE.PlaneGeometry(24, TRACK_LEN, 1, trackZSegs);
    riverGeo.rotateX(-Math.PI / 2);
    riverGeo.translate(-44, -0.29, 0);
    registerCurvedMesh(new THREE.Mesh(riverGeo, riverMat));

    const bankMat = new THREE.MeshStandardMaterial({
      color: preset.snowValley ? '#6b7a86' : preset.lushGreenPeaks ? '#385c36' : '#565045',
      roughness: 0.96,
    });
    const bankGeo = new THREE.PlaneGeometry(12, TRACK_LEN, 1, trackZSegs);
    bankGeo.rotateX(-Math.PI / 2);
    bankGeo.translate(-32.5, -0.31, 0);
    registerCurvedMesh(new THREE.Mesh(bankGeo, bankMat));
  }

  // Twin parallel Vignoles I-Profile steel rails (4 rails total, exact top Y = 0.56m!)
  const railWebMat = new THREE.MeshStandardMaterial({ color: '#4a3225', metalness: 0.55, roughness: 0.65 });
  const railHeadMat = new THREE.MeshStandardMaterial({ color: '#e8edf3', metalness: 0.95, roughness: 0.12 });
  [PARALLEL_TRACK_X - 0.78, PARALLEL_TRACK_X + 0.78, -0.78, 0.78].forEach((rx) => {
    const footGeo = new THREE.BoxGeometry(0.18, 0.03, TRACK_LEN, 1, 1, trackZSegs);
    footGeo.translate(rx, 0.42, 0);
    registerCurvedMesh(new THREE.Mesh(footGeo, railWebMat));

    const webGeo = new THREE.BoxGeometry(0.055, 0.1, TRACK_LEN, 1, 1, trackZSegs);
    webGeo.translate(rx, 0.48, 0);
    registerCurvedMesh(new THREE.Mesh(webGeo, railWebMat));

    const crownGeo = new THREE.BoxGeometry(0.095, 0.04, TRACK_LEN, 1, 1, trackZSegs);
    crownGeo.translate(rx, 0.54, 0);
    registerCurvedMesh(new THREE.Mesh(crownGeo, railHeadMat));
  });

  if (preset.hasSoundWall) {
    const wallMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.68 });
    [-9.5, 4.9].forEach((wx) => {
      const wallGeo = new THREE.BoxGeometry(0.22, 1.55, TRACK_LEN, 1, 1, trackZSegs);
      wallGeo.translate(wx, 0.72, 0);
      registerCurvedMesh(new THREE.Mesh(wallGeo, wallMat));
    });
  }

  // Electrified overhead wires spanning BOTH parallel tracks
  if (train.electrified !== false) {
    const wireMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
    [PARALLEL_TRACK_X, 0].forEach((wx) => {
      const contactGeo = new THREE.BoxGeometry(0.032, 0.032, TRACK_LEN, 1, 1, trackZSegs);
      contactGeo.translate(wx, 5.65, 0);
      registerCurvedMesh(new THREE.Mesh(contactGeo, wireMat));

      const messengerGeo = new THREE.BoxGeometry(0.024, 0.024, TRACK_LEN, 1, 1, trackZSegs);
      messengerGeo.translate(wx, 6.28, 0);
      registerCurvedMesh(new THREE.Mesh(messengerGeo, wireMat));
    });
  }

  // Tightly packed weathered concrete sleepers across BOTH tracks (2,200 instanced sleepers!)
  const sleepersPerTrack = 1100;
  const totalSleepers = sleepersPerTrack * 2;
  const sleeperStep = LOOP_SPAN / sleepersPerTrack;
  const sleepersMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.85, 0.16, 0.4),
    new THREE.MeshStandardMaterial({ map: sleeperTex, roughness: 0.92 }),
    totalSleepers,
  );
  sleepersMesh.frustumCulled = false;

  const clipsMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.26, 0.07, 0.24),
    railWebMat,
    totalSleepers * 2,
  );
  clipsMesh.frustumCulled = false;
  root.add(sleepersMesh, clipsMesh);

  function writeSleeperMatrices(phaseOffset, curvature, gradeSlope) {
    const sArr = sleepersMesh.instanceMatrix.array;
    const cArr = clipsMesh.instanceMatrix.array;
    for (let i = 0; i < sleepersPerTrack; i += 1) {
      let sz = -HALF_LOOP + i * sleeperStep - phaseOffset;
      if (sz < -HALF_LOOP) sz += LOOP_SPAN;
      const cx = sampleTrackCurveX(sz, curvature);
      const gy = sampleTrackGradeY(sz, gradeSlope);
      const slope = sampleTrackCurveSlope(sz, curvature);
      const yaw = Math.atan(slope);
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);

      // Track 0 = Main hero track (x=0), Track 1 = Parallel double track (x=-4.65)
      for (let t = 0; t < 2; t += 1) {
        const trackOff = t === 0 ? 0 : PARALLEL_TRACK_X;
        const tx = cx + trackOff * cos;
        const tz = sz - trackOff * sin;
        const idx = i * 2 + t;
        const si = idx * 16;
        sArr[si] = cos;
        sArr[si + 1] = 0;
        sArr[si + 2] = -sin;
        sArr[si + 3] = 0;
        sArr[si + 4] = 0;
        sArr[si + 5] = 1;
        sArr[si + 6] = 0;
        sArr[si + 7] = 0;
        sArr[si + 8] = sin;
        sArr[si + 9] = 0;
        sArr[si + 10] = cos;
        sArr[si + 11] = 0;
        sArr[si + 12] = tx;
        sArr[si + 13] = 0.33 + gy;
        sArr[si + 14] = tz;
        sArr[si + 15] = 1;

        const lx = -0.78;
        const rx = 0.78;
        const cl = idx * 32;
        cArr[cl] = cos;
        cArr[cl + 1] = 0;
        cArr[cl + 2] = -sin;
        cArr[cl + 3] = 0;
        cArr[cl + 4] = 0;
        cArr[cl + 5] = 1;
        cArr[cl + 6] = 0;
        cArr[cl + 7] = 0;
        cArr[cl + 8] = sin;
        cArr[cl + 9] = 0;
        cArr[cl + 10] = cos;
        cArr[cl + 11] = 0;
        cArr[cl + 12] = tx + lx * cos;
        cArr[cl + 13] = 0.42 + gy;
        cArr[cl + 14] = tz - lx * sin;
        cArr[cl + 15] = 1;

        const cr = cl + 16;
        cArr[cr] = cos;
        cArr[cr + 1] = 0;
        cArr[cr + 2] = -sin;
        cArr[cr + 3] = 0;
        cArr[cr + 4] = 0;
        cArr[cr + 5] = 1;
        cArr[cr + 6] = 0;
        cArr[cr + 7] = 0;
        cArr[cr + 8] = sin;
        cArr[cr + 9] = 0;
        cArr[cr + 10] = cos;
        cArr[cr + 11] = 0;
        cArr[cr + 12] = tx + rx * cos;
        cArr[cr + 13] = 0.42 + gy;
        cArr[cr + 14] = tz - rx * sin;
        cArr[cr + 15] = 1;
      }
    }
    sleepersMesh.instanceMatrix.needsUpdate = true;
    clipsMesh.instanceMatrix.needsUpdate = true;
  }

  function applyTrackRibbonCurve(curvature, gradeSlope) {
    for (const entry of curvedMeshes) {
      const pos = entry.mesh.geometry.attributes.position;
      const arr = pos.array;
      const base = entry.basePositions;
      for (let i = 0; i < arr.length; i += 3) {
        const z = base[i + 2];
        arr[i] = base[i] + sampleTrackCurveX(z, curvature);
        arr[i + 1] = base[i + 1] + sampleTrackGradeY(z, gradeSlope);
      }
      pos.needsUpdate = true;
    }
  }

  const scrollGroup = new THREE.Group();
  const scrollableItems = [];

  function registerScrollable(obj, baseX, baseY, z, { horizonFade = false, baseScale = 1 } = {}) {
    obj.userData.baseX = baseX;
    obj.userData.baseY = baseY;
    obj.userData.baseZ = z;
    obj.userData.baseScale = baseScale;
    obj.userData.horizonFade = horizonFade;
    obj.position.set(baseX, baseY, z);
    scrollGroup.add(obj);
    scrollableItems.push(obj);
  }

  // Wide double-track H-beam catenary portals
  if (train.electrified !== false) {
    const mastMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.68, roughness: 0.42 });
    const insMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.25 });
    const portalCount = 22;
    const portalStep = LOOP_SPAN / portalCount;
    for (let i = 0; i < portalCount; i += 1) {
      const portal = new THREE.Group();
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.2, 0.28), mastMat);
      postL.position.set(-8.45, 3.4, 0);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.2, 0.28), mastMat);
      postR.position.set(1.98, 3.4, 0);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.24, 0.24), mastMat);
      beam.position.set(-3.235, 6.5, 0);
      portal.add(postL, postR, beam);
      [PARALLEL_TRACK_X, 0].forEach((ix) => {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 8), insMat);
        ins.position.set(ix, 6.18, 0);
        const regArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), mastMat);
        regArm.position.set(ix, 5.88, 0);
        portal.add(ins, regArm);
      });
      registerScrollable(portal, 0, 0, -HALF_LOOP + i * portalStep, { horizonFade: true });
    }
  }

  // Varied non-repeating railway world landmarks (zero repetitive excavator cloning!)
  const stationYardGroup = buildMultiTrackStationYard(concreteTex, sleeperTex, railWebMat, railHeadMat);
  const locoGarageGroup = buildLocoGarageSite(concreteTex, sleeperTex, railWebMat, railHeadMat);
  const valleyOverpassGroup = buildValleyDescentOverpass(concreteTex);
  const levelCrossingGroup = buildLevelCrossingSite(concreteTex, hazardTex);
  const junctionMaintGroup = buildJunctionMaintenanceSite(
    concreteTex,
    sleeperTex,
    railWebMat,
    railHeadMat,
    hazardTex,
  );
  const riverBridgeGroup = buildMajorRiverBridge(concreteTex, preset.riverWater || '#2f6e7f');
  const mountainViaductGroup = buildMountainViaduct(concreteTex, rockTex, preset.mountainColor);
  const mountainTunnelGroup = buildMountainTunnel(concreteTex, rockTex, preset.mountainColor);

  const allowMountainPool =
    train.biome === 'alpine' ||
    train.biome === 'canyon-rockies' ||
    train.biome === 'nordic-boreal' ||
    train.biome === 'meghalaya-hills';

  const landmarkEntries = [
    { id: 'station-yard', group: stationYardGroup, poolEnabled: true },
    { id: 'loco-garage', group: locoGarageGroup, poolEnabled: true },
    { id: 'valley-underpass', group: valleyOverpassGroup, poolEnabled: true },
    { id: 'level-crossing', group: levelCrossingGroup, poolEnabled: true },
    { id: 'junction-maintenance', group: junctionMaintGroup, poolEnabled: true },
    { id: 'major-river-bridge', group: riverBridgeGroup, poolEnabled: Boolean(preset.riverWater) },
    { id: 'mountain-viaduct', group: mountainViaductGroup, poolEnabled: allowMountainPool },
    { id: 'mountain-tunnel', group: mountainTunnelGroup, poolEnabled: allowMountainPool },
  ];
  landmarkEntries.forEach((e) => root.add(e.group));
  const landmarks = new LandmarkSequencer(landmarkEntries, rng, allowMountainPool);

  // Staggered tall multi-aspect railway signal masts
  const aspects = ['green', 'double-yellow', 'green', 'yellow'];
  for (let i = 0; i < 4; i += 1) {
    const sig = buildSignalMast(aspects[i], `S-${40 + i * 2}`);
    registerScrollable(sig, -7.6, 0, -HALF_LOOP + 95 + i * (LOOP_SPAN / 4), { horizonFade: true });
  }

  // Trackside kilometer marker posts
  const kmPostGeo = new THREE.BoxGeometry(0.22, 0.95, 0.14);
  const kmMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 });
  for (let i = 0; i < 12; i += 1) {
    const km = new THREE.Mesh(kmPostGeo, kmMat);
    registerScrollable(km, 4.9, 0.35, -HALF_LOOP + i * (LOOP_SPAN / 12));
  }

  // --- 4. Lush Continuous Woodland Treeline, Roadside Grass Tufts & Regional Buildings ---
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4c3629', roughness: 0.94 });
  const leafDark = new THREE.MeshStandardMaterial({ color: '#244527', roughness: 0.9 });
  const leafMid = new THREE.MeshStandardMaterial({ color: '#39612d', roughness: 0.88 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#1f3f2d', roughness: 0.92 });
  const pineBrightMat = new THREE.MeshStandardMaterial({ color: '#486b32', roughness: 0.9 });
  const pineSnowMat = new THREE.MeshStandardMaterial({ color: '#d7e2ec', roughness: 0.86 });

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 3.4, 6);
  const crownGeo = new THREE.DodecahedronGeometry(2.1);
  const cone1Geo = new THREE.ConeGeometry(2.5, 5.4, 7);
  const cone2Geo = new THREE.ConeGeometry(1.8, 4.6, 7);
  const grassGeo = new THREE.ConeGeometry(0.85, 1.35, 5);

  function makeTree(type) {
    const g = new THREE.Group();
    if (type === 'palm') {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.scale.set(0.75, 2.5, 0.75);
      trunk.position.y = 4.0;
      g.add(trunk);
      const frondGeo = new THREE.BoxGeometry(0.5, 0.1, 3.2);
      for (let f = 0; f < 5; f += 1) {
        const frond = new THREE.Mesh(frondGeo, leafMid);
        frond.position.set(0, 8.0, 0);
        frond.rotation.y = (f / 5) * Math.PI * 2;
        frond.rotation.x = 0.42;
        g.add(frond);
      }
    } else if (type === 'conifer' || type === 'conifer-snow') {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.5;
      const c1 = new THREE.Mesh(cone1Geo, pineMat);
      c1.position.y = 4.2;
      const c2 = new THREE.Mesh(
        cone2Geo,
        type === 'conifer-snow' ? pineSnowMat : rng() > 0.45 ? pineBrightMat : pineMat,
      );
      c2.position.y = 6.9;
      g.add(trunk, c1, c2);
    } else if (type === 'shrub') {
      const s = new THREE.Mesh(crownGeo, leafMid);
      s.scale.set(0.6, 0.32, 0.6);
      s.position.y = 0.45;
      g.add(s);
    } else {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.6;
      const cA = new THREE.Mesh(crownGeo, leafDark);
      cA.position.set(-0.6, 4.3, 0.3);
      const cB = new THREE.Mesh(crownGeo, leafMid);
      cB.scale.setScalar(0.84);
      cB.position.set(0.7, 5.0, -0.4);
      g.add(trunk, cA, cB);
    }
    return g;
  }

  // Dense lush woodland treeline flanking both sides of the corridor (Images 2, 3 & 4!)
  const treeCount = 112;
  for (let i = 0; i < treeCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    // Keep right side clear of station building (x=+18+) and left clear of river/yard!
    const dist = side > 0 ? 20 + rng() * 78 : 60 + rng() * 54;
    const altType =
      preset.treeType === 'palm' && i % 3 === 0
        ? 'broadleaf'
        : preset.treeType === 'broadleaf' && i % 4 === 0
          ? 'conifer'
          : preset.treeType;
    const tree = makeTree(altType);
    const s = 0.9 + rng() * 1.15;
    tree.scale.setScalar(s);
    const z = -HALF_LOOP + ((i + rng() * 0.7) / treeCount) * LOOP_SPAN;
    registerScrollable(tree, side * dist, 0, z, { horizonFade: true, baseScale: s });
  }

  // Feathery roadside shrub/grass clusters hugging the left curb & right outer woodland margin (Image 2!)
  const shrubGeo = new THREE.DodecahedronGeometry(0.95, 0);
  for (let i = 0; i < 64; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const gx = side < 0 ? -(9.9 + rng() * 2.6) : 18.2 + rng() * 5.2;
    const bush = new THREE.Group();
    const gs = 0.65 + rng() * 0.72;
    const mA = new THREE.Mesh(shrubGeo, i % 3 === 0 ? pineBrightMat : leafMid);
    mA.scale.set(1.25, 0.58, 1.15);
    const mB = new THREE.Mesh(shrubGeo, leafDark);
    mB.scale.set(0.88, 0.48, 0.92);
    mB.position.set(0.65, -0.05, 0.35);
    bush.add(mA, mB);
    const gz = -HALF_LOOP + ((i + rng() * 0.8) / 64) * LOOP_SPAN;
    registerScrollable(bush, gx, 0.25 * gs, gz, { horizonFade: true, baseScale: gs });
  }

  const buildingWinMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    emissive: new THREE.Color('#ffdca2'),
    emissiveIntensity: 0.25,
  });

  const buildingCount = preset.hasSoundWall ? 24 : 14;
  for (let i = 0; i < buildingCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const dist = side < 0 ? 64 + rng() * 52 : 28 + rng() * 72;
    const w = 6 + rng() * 10;
    const d = 6 + rng() * 10;
    const h = preset.hasSoundWall ? 10 + rng() * 24 : 4.5 + rng() * 7.5;
    const col = preset.buildingPalette[Math.floor(rng() * preset.buildingPalette.length)];
    const bGroup = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.84 }),
    );
    box.position.y = h / 2;
    bGroup.add(box);
    if (!preset.hasSoundWall && h < 11) {
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.8, 4).rotateY(Math.PI / 4),
        new THREE.MeshStandardMaterial({ color: '#7c3f2c', roughness: 0.88 }),
      );
      roof.position.y = h + 1.4;
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 1.0, d + 0.08), buildingWinMat);
      winBand.position.y = Math.max(1.8, h * 0.55);
      bGroup.add(roof, winBand);
    } else {
      const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.35, 0.35, d + 0.35),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 }),
      );
      cornice.position.y = h + 0.15;
      bGroup.add(cornice);
      for (let wy = 3.2; wy < h - 1.2; wy += 4.2) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 1.15, d + 0.12), buildingWinMat);
        band.position.y = wy;
        bGroup.add(band);
      }
    }
    const z = -HALF_LOOP + ((i + rng() * 0.65) / buildingCount) * LOOP_SPAN;
    registerScrollable(bGroup, side * dist, 0, z, { horizonFade: true });
  }

  root.add(scrollGroup);

  // --- 5. Full Real-Life Railway Station (glides smoothly in from ahead & out behind!) ---
  const station = buildRealStation(train, preset, concreteTex);
  station.group.visible = false;
  station.group.position.set(0, 0, 440);
  root.add(station.group);

  // --- 6. Crisp Deep-Blue Sky Dome with Soft White Cumulus Cloud Banks (Images 2 & 4!) ---
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#1959b8') },
      horizonColor: { value: new THREE.Color(preset.fogDay) },
      bottomColor: { value: new THREE.Color('#2d3946') },
      cloudAmount: { value: 0.65 },
      time: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform float cloudAmount;
      uniform float time;
      varying vec3 vWorldPos;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.48))
          : mix(horizonColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.4));
        if (h > 0.05) {
          vec2 uv = dir.xz / (h + 0.14) * 2.1 + vec2(time * 0.011, time * 0.004);
          float c = noise(uv) * 0.56 + noise(uv * 2.4) * 0.3 + noise(uv * 5.0) * 0.14;
          float mask = smoothstep(0.47, 0.78, c) * smoothstep(0.05, 0.25, h);
          vec3 cloudCol = mix(vec3(0.82, 0.86, 0.92), vec3(1.0, 0.99, 0.97), clamp(cloudAmount, 0.0, 1.0));
          col = mix(col, cloudCol, mask * 0.76 * cloudAmount);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  root.add(new THREE.Mesh(new THREE.SphereGeometry(720, 24, 16), skyMat));

  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i += 1) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(rng() * 0.92 + 0.08);
    const r = 640;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#e2e8f0', size: 1.9, transparent: true, opacity: 0 });
  root.add(new THREE.Points(starGeo, starMat));

  const hemiLight = new THREE.HemisphereLight('#c8e1f5', '#526050', 1.12);
  const sunLight = new THREE.DirectionalLight('#fff8eb', 2.2);
  sunLight.position.set(110, 140, 80);
  root.add(hemiLight, sunLight);

  let activeSatTex = null;
  let scrollOffset = 0;
  let elapsedTime = 0;
  let currentCurvature = 0;
  let currentGrade = 0;
  let lastRibbonCurve = 99;
  let lastRibbonGrade = 99;
  let stationPhase = 'hidden';
  let stationZ = 440;

  let rainAmt = 0;
  let fogAmt = 0;
  let snowAmt = 0;
  let stormAmt = 0;
  let cloudAmt = 0;
  let lightningTimer = 4.5;
  let lightningFlash = 0;

  writeSleeperMatrices(0, 0, 0);

  return {
    root,
    preset,
    getLandmarkInfo() {
      return landmarks.getActiveInfo();
    },
    setStationVisible(visible) {
      if (visible) {
        if (stationPhase === 'hidden' || stationPhase === 'departing') {
          stationZ = stationPhase === 'hidden' ? 280 : Math.max(stationZ, 180);
          stationPhase = 'arriving';
          station.group.visible = true;
        }
      } else if (stationPhase === 'docked' || stationPhase === 'arriving') {
        stationPhase = 'departing';
      }
    },
    applyRealPatch(patch) {
      if (!patch) return;
      if (patch.hasRealSat && patch.satCanvas) {
        const satTex = new THREE.CanvasTexture(patch.satCanvas);
        satTex.colorSpace = THREE.SRGBColorSpace;
        satTex.wrapS = THREE.MirroredRepeatWrapping;
        satTex.wrapT = THREE.MirroredRepeatWrapping;
        satTex.needsUpdate = true;
        if (activeSatTex) activeSatTex.dispose();
        activeSatTex = satTex;
        terrainMat.map = satTex;
        terrainMat.color.set(preset.lushGreenPeaks ? '#74b86a' : '#ffffff');
        terrainMat.needsUpdate = true;
      }
      if (patch.hasRealDem && patch.heightSamples) {
        const pos = terrainGeo.attributes.position;
        const grid = patch.gridRes;
        const centerH = patch.centerElevationM;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const u = Math.max(0, Math.min(1, x / terrainWidth + 0.5));
          const rawV = z / terrainChunkLen + 0.5;
          const v = Math.max(0, Math.min(1, rawV));
          const edgeBlend = Math.pow(Math.sin(v * Math.PI), 1.4);
          const gx = Math.min(grid - 1, Math.floor(u * (grid - 1)));
          const gy = Math.min(grid - 1, Math.floor(v * (grid - 1)));
          const relElev = (patch.heightSamples[gy * grid + gx] - centerH) * 0.16;
          const distFromTrack = Math.abs(x + 2);
          const mask = smoothstep(56, 175, distFromTrack);
          pos.setY(i, mask * edgeBlend * Math.max(-8, Math.min(36, relElev)) - 0.35);
        }
        pos.needsUpdate = true;
        terrainGeo.computeVertexNormals();
      }
    },
    update(dt, speedKmh, solar, scene, stationActive = false, trackState = null, weatherFx = null) {
      elapsedTime += dt;
      skyMat.uniforms.time.value = elapsedTime;

      if (trackState?.nextStop) {
        station.updateBoard(trackState.nextStop);
      }

      const effectiveSpeed = stationActive ? 0 : Math.max(0, speedKmh);
      const speedMs = effectiveSpeed / 3.6;
      const deltaZ = speedMs * dt;

      if (stationActive) {
        if (stationPhase === 'hidden') {
          stationZ = 240;
          stationPhase = 'arriving';
          station.group.visible = true;
        }
        if (stationPhase === 'arriving' || stationPhase === 'departing') {
          stationZ += (0 - stationZ) * (1 - Math.exp(-dt * 2.2));
          if (Math.abs(stationZ) < 0.35) {
            stationZ = 0;
            stationPhase = 'docked';
          }
          station.group.visible = true;
        }
      } else {
        if (stationPhase === 'docked' || stationPhase === 'arriving') {
          stationPhase = 'departing';
        }
        if (stationPhase === 'departing') {
          stationZ -= Math.max(deltaZ, 18 * dt);
          if (stationZ < -420) {
            stationPhase = 'hidden';
            station.group.visible = false;
          }
        }
      }
      if (station.group.visible) {
        station.group.position.set(
          sampleTrackCurveX(stationZ, currentCurvature),
          sampleTrackGradeY(stationZ, currentGrade),
          stationZ,
        );
        station.group.rotation.y = Math.atan(sampleTrackCurveSlope(stationZ, currentCurvature));
      }

      // Trigger real-world river bridge / mountain viaduct / tunnel from live (lat, lon)!
      if (trackState?.geoFeature) {
        landmarks.triggerGeoFeature(trackState.geoFeature);
      }

      const targetCurve = stationActive
        ? 0
        : (trackState?.curvature ?? Math.sin(elapsedTime * 0.08) * 0.000045);
      const gradeBias = landmarks.getGradeBias();
      const targetGrade = stationActive ? 0 : Math.max(-0.024, Math.min(0.024, (trackState?.gradeSlope ?? 0) + gradeBias));
      const curveDamp = 1 - Math.exp(-dt * 0.9);
      currentCurvature += (targetCurve - currentCurvature) * curveDamp;
      currentGrade += (targetGrade - currentGrade) * curveDamp;

      landmarks.update(
        deltaZ,
        station.group.visible,
        currentCurvature,
        currentGrade,
        sampleTrackCurveX,
        sampleTrackGradeY,
        sampleTrackCurveSlope,
        elapsedTime,
      );

      if (
        Math.abs(currentCurvature - lastRibbonCurve) > 1e-6 ||
        Math.abs(currentGrade - lastRibbonGrade) > 5e-5
      ) {
        lastRibbonCurve = currentCurvature;
        lastRibbonGrade = currentGrade;
        applyTrackRibbonCurve(currentCurvature, currentGrade);
      }

      ballastTextures.map.offset.y -= deltaZ / BALLAST_TILE_M;
      ballastTextures.bumpMap.offset.y -= deltaZ / BALLAST_TILE_M;
      if (riverTex) {
        riverTex.offset.y -= (deltaZ * 0.35 + dt * 1.4) / 24;
      }

      scrollOffset = (scrollOffset + deltaZ) % LOOP_SPAN;
      writeSleeperMatrices(scrollOffset % sleeperStep, currentCurvature, currentGrade);

      for (const item of scrollableItems) {
        let z = item.position.z - deltaZ;
        if (z < -HALF_LOOP) z += LOOP_SPAN;
        if (z > HALF_LOOP) z -= LOOP_SPAN;
        const cx = sampleTrackCurveX(z, currentCurvature);
        const gy = sampleTrackGradeY(z, currentGrade);
        item.position.set(item.userData.baseX + cx, item.userData.baseY + gy, z);
        item.rotation.y = Math.atan(sampleTrackCurveSlope(z, currentCurvature));

        if (item.userData.horizonFade) {
          const az = Math.abs(z);
          const sFactor = 0.001 + 0.999 * smoothstep(HALF_LOOP, HALF_LOOP - 115, az);
          const bs = item.userData.baseScale;
          item.scale.set(bs, bs * sFactor, bs);
        }
      }

      for (const chunk of terrainChunks) {
        chunk.position.z -= deltaZ;
        if (chunk.position.z < -terrainChunkLen * 1.5) {
          chunk.position.z += terrainChunkLen * 3;
        }
      }

      const hillStep = deltaZ * 0.42;
      for (const hill of foothills) {
        hill.position.z -= hillStep;
        if (hill.position.z < -foothillSpan / 2) hill.position.z += foothillSpan;
      }
      const mtnStep = deltaZ * 0.16;
      for (const m of mountains) {
        m.position.z -= mtnStep;
        if (m.position.z < -mountainSpan / 2) m.position.z += mountainSpan;
      }

      // Animate soft falling mountain snowfall (only on snow-capable biomes)
      if (snowEnabled) {
        const sPos = snowGeo.attributes.position.array;
        for (let i = 0; i < snowCount; i += 1) {
          const i3 = i * 3;
          sPos[i3 + 1] -= snowSpeeds[i] * dt;
          sPos[i3] += Math.sin(elapsedTime * 0.8 + i) * 1.2 * dt;
          sPos[i3 + 2] -= deltaZ * 0.28;
          if (sPos[i3 + 1] < 2) sPos[i3 + 1] = 175 + (i % 35);
          if (sPos[i3 + 2] < -520) sPos[i3 + 2] += 1040;
        }
        snowGeo.attributes.position.needsUpdate = true;
      }

      // Gently drift layered horizontal monsoon cloud-mist ribbons across Meghalaya valleys
      if (valleyMistGroup && valleyMistSheets.length > 0) {
        for (const sheet of valleyMistSheets) {
          sheet.position.x =
            sheet.userData.baseX + Math.sin(elapsedTime * 0.14 + sheet.userData.phase) * sheet.userData.drift;
          sheet.position.z -= deltaZ * 0.2;
          if (sheet.position.z < -560) sheet.position.z += 1120;
        }
      }

      // Smoothly transition live location weather atmosphere (Clear / Cloudy / Fog / Rain / Storm / Snow)
      const wxKind = weatherFx?.kind || 'clear';
      const wxInt = Math.max(0, Math.min(1, weatherFx?.intensity ?? 0));
      const tRain = wxKind === 'rain' || wxKind === 'storm' ? Math.max(0.35, wxInt) : 0;
      const tStorm = wxKind === 'storm' ? 1 : 0;
      const tFog = wxKind === 'fog' ? Math.max(0.55, wxInt) : 0;
      const tSnow = wxKind === 'snow' ? Math.max(0.45, wxInt) : 0;
      const tCloud =
        wxKind === 'storm'
          ? 1
          : wxKind === 'rain' || wxKind === 'snow' || wxKind === 'fog'
            ? 0.92
            : wxKind === 'cloudy'
              ? Math.max(0.4, wxInt)
              : 0;
      const wxDamp = 1 - Math.exp(-dt * 1.4);
      rainAmt += (tRain - rainAmt) * wxDamp;
      stormAmt += (tStorm - stormAmt) * wxDamp;
      fogAmt += (tFog - fogAmt) * wxDamp;
      snowAmt += (tSnow - snowAmt) * wxDamp;
      cloudAmt += (tCloud - cloudAmt) * wxDamp;

      // Occasional distant thunderstorm lightning flash when storming!
      if (stormAmt > 0.25) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningFlash = 0.85 + Math.random() * 0.65;
          lightningTimer = 3.8 + Math.random() * 6.2;
        }
      }
      lightningFlash = Math.max(0, lightningFlash - dt * 5.2);

      // Animate high-speed slanted 3D rain streaks (angled by train speed & crosswind!)
      rainLines.visible = rainAmt > 0.03;
      if (rainLines.visible) {
        rainMat.opacity = Math.min(0.68, rainAmt * 0.62);
        const rArr = rainGeo.attributes.position.array;
        const streakZ = -Math.min(2.6, 0.35 + speedMs * 0.045);
        const streakX = Math.min(0.95, (weatherFx?.windKmh || 8) * 0.02);
        for (let i = 0; i < rainCount; i += 1) {
          const i4 = i * 4;
          const p6 = i * 6;
          let rx = rainSeeds[i4] - streakX * 8 * dt;
          let ry = rainSeeds[i4 + 1] - rainSeeds[i4 + 3] * (0.85 + rainAmt * 0.45) * dt;
          let rz = rainSeeds[i4 + 2] - (deltaZ * 0.72 + dt * 4);
          if (ry < 0) ry = 42 + (i % 6);
          if (rz < -120) rz += 305;
          if (rx < -58) rx += 116;
          rainSeeds[i4] = rx;
          rainSeeds[i4 + 1] = ry;
          rainSeeds[i4 + 2] = rz;
          rArr[p6] = rx;
          rArr[p6 + 1] = ry;
          rArr[p6 + 2] = rz;
          rArr[p6 + 3] = rx - streakX;
          rArr[p6 + 4] = ry - (1.8 + rainAmt * 1.1);
          rArr[p6 + 5] = rz + streakZ;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Animate dense corridor snowfall right across the train & tracks during real snow weather!
      wxSnowParticles.visible = snowAmt > 0.03;
      if (wxSnowParticles.visible) {
        wxSnowMat.opacity = Math.min(0.94, snowAmt * 0.92);
        wxSnowMat.size = 1.25 + snowAmt * 0.95;
        const wsArr = wxSnowGeo.attributes.position.array;
        const windDrift = Math.min(4.5, (weatherFx?.windKmh || 6) * 0.08);
        for (let i = 0; i < wxSnowCount; i += 1) {
          const i3 = i * 3;
          wsArr[i3] += (Math.sin(elapsedTime * 1.3 + i) * 1.6 + windDrift) * dt;
          wsArr[i3 + 1] -= wxSnowSpeeds[i] * (0.7 + snowAmt * 0.65) * dt;
          wsArr[i3 + 2] -= deltaZ * 0.52;
          if (wsArr[i3 + 1] < 0) wsArr[i3 + 1] = 40 + (i % 6);
          if (wsArr[i3 + 2] < -125) wsArr[i3 + 2] += 315;
          if (wsArr[i3] > 62) wsArr[i3] -= 124;
        }
        wxSnowGeo.attributes.position.needsUpdate = true;
      }

      // Wet darkened ballast sheen during rain/storm & cool frost tint during heavy snow
      ballastMat.roughness = 0.96 - rainAmt * 0.58;
      ballastMat.color.set('#ffffff').lerp(new THREE.Color('#707987'), rainAmt * 0.42).lerp(new THREE.Color('#dce6f2'), snowAmt * 0.25);

      const alt = solar.altitudeDeg;
      const dayT = Math.max(0, Math.min(1, (alt + 10) / 34));
      const goldenT = Math.max(0, 1 - Math.abs(alt - 4) / 14) * (1 - Math.max(rainAmt, fogAmt, snowAmt) * 0.85);
      const nightT = Math.max(0, Math.min(1, (5 - alt) / 16));

      const topCol = new THREE.Color('#0c1b33').lerp(new THREE.Color('#1959b8'), dayT);
      topCol
        .lerp(new THREE.Color('#475569'), cloudAmt * 0.68)
        .lerp(new THREE.Color('#273240'), Math.max(rainAmt, stormAmt) * 0.65)
        .lerp(new THREE.Color('#94a3b8'), fogAmt * 0.65)
        .lerp(new THREE.Color('#aebdcb'), snowAmt * 0.55);

      const horizonCol = new THREE.Color('#1f3554')
        .lerp(new THREE.Color(preset.fogDay), dayT)
        .lerp(new THREE.Color('#ea9358'), goldenT * 0.68)
        .lerp(new THREE.Color('#7c8b9c'), rainAmt * 0.72)
        .lerp(new THREE.Color('#cbd5e1'), fogAmt * 0.86)
        .lerp(new THREE.Color('#d2dee9'), snowAmt * 0.78);
      if (lightningFlash > 0.01) {
        horizonCol.lerp(new THREE.Color('#e2e8f0'), lightningFlash * 0.75);
        topCol.lerp(new THREE.Color('#cbd5e1'), lightningFlash * 0.55);
      }

      skyMat.uniforms.topColor.value.copy(topCol);
      skyMat.uniforms.horizonColor.value.copy(horizonCol);
      skyMat.uniforms.cloudAmount.value = Math.min(1, 0.28 + dayT * 0.68 + cloudAmt * 0.45);

      if (scene.fog) {
        scene.fog.color.copy(horizonCol);
        const baseNear = preset.lushGreenPeaks ? 185 : 135;
        const baseFar = preset.lushGreenPeaks ? 640 : 455;
        const targetNear =
          fogAmt > 0.05
            ? baseNear - fogAmt * (baseNear - 16)
            : Math.max(rainAmt, snowAmt) > 0.05
              ? baseNear - Math.max(rainAmt, snowAmt) * 88
              : baseNear;
        const targetFar =
          fogAmt > 0.05
            ? baseFar - fogAmt * (baseFar - 135)
            : Math.max(rainAmt, snowAmt) > 0.05
              ? baseFar - Math.max(rainAmt, snowAmt) * 250
              : baseFar;
        scene.fog.near += (targetNear - scene.fog.near) * wxDamp;
        scene.fog.far += (targetFar - scene.fog.far) * wxDamp;
      }

      const inTunnel = landmarks.isInsideTunnel();
      if (valleyMistGroup && valleyMistMat) {
        valleyMistGroup.visible = !inTunnel;
        valleyMistMat.opacity = 0.1 + dayT * 0.38 + fogAmt * 0.16;
      }
      if (inTunnel) {
        rainLines.visible = false;
        wxSnowParticles.visible = false;
      }
      const sunRad = ((solar.solarHour - 6) / 12) * Math.PI;
      sunLight.position.set(Math.cos(sunRad) * 160, Math.max(24, Math.sin(sunRad) * 155), 70);
      const sunDim = 1 - Math.max(rainAmt * 0.56, fogAmt * 0.48, snowAmt * 0.36, cloudAmt * 0.28);
      sunLight.intensity = ((0.65 + dayT * 2.05) * sunDim + lightningFlash * 2.8) * (inTunnel ? 0.16 : 1);
      sunLight.color
        .set('#fff7e6')
        .lerp(new THREE.Color('#ff9d5c'), goldenT * 0.8)
        .lerp(new THREE.Color('#dbeafe'), Math.max(rainAmt, snowAmt) * 0.5);
      hemiLight.intensity = 0.75 + dayT * 0.75 + snowAmt * 0.28 + fogAmt * 0.22 - rainAmt * 0.14;

      starMat.opacity = nightT * 0.82 * (1 - cloudAmt * 0.92);
      buildingWinMat.emissiveIntensity = Math.max(nightT * 1.35, Math.max(rainAmt, fogAmt, snowAmt) * 0.65);
    },
    dispose() {
      groundTex.dispose();
      ballastTextures.map.dispose();
      ballastTextures.bumpMap.dispose();
      concreteTex.dispose();
      sleeperTex.dispose();
      hazardTex.dispose();
      snowTex.dispose();
      if (cloudMistTex) cloudMistTex.dispose();
      if (waterfallTex) waterfallTex.dispose();
      if (riverTex) riverTex.dispose();
      rockTex.dispose();
      station.dispose();
      if (activeSatTex) activeSatTex.dispose();
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
