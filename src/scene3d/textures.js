import * as THREE from 'three';

/**
 * Procedural PBR CanvasTexture generator (diffuse + bump + woven fabric + rock strata
 * + brushed painted steel + crushed ballast + concrete sleepers).
 * Zero external downloads, instant 0 ms load, crisp realism at high FPS!
 */

function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBrushedSteelTexture(baseHex, stripeHex, accentHex) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = seededRng(771);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed-aluminum micro-lines & weathering gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.88, 'rgba(15,23,42,0.12)');
  grad.addColorStop(1, 'rgba(15,23,42,0.32)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = 0; i < 420; i += 1) {
    ctx.fillRect(0, rng() * h, w, 1);
  }

  // Painted body panel seams & subtle rivets
  ctx.strokeStyle = 'rgba(15,23,42,0.18)';
  ctx.lineWidth = 2;
  for (let x = 64; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();

    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    for (let y = 16; y < h; y += 32) {
      ctx.fillRect(x + 4, y, 2, 2);
      ctx.fillRect(x - 6, y, 2, 2);
    }
  }

  // Livery band + crisp pinstripe
  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, h * 0.6, w, h * 0.16);
  }
  if (accentHex) {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, h * 0.565, w, h * 0.025);
    ctx.fillRect(0, h * 0.77, w, h * 0.015);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createFabricTexture(baseHex) {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, s, s);

  for (let y = 0; y < s; y += 4) {
    for (let x = 0; x < s; x += 4) {
      const dark = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = dark ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createBallastTextures() {
  const size = 512;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const dCtx = diff.getContext('2d');

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bCtx = bump.getContext('2d');
  const rng = seededRng(2026);

  // Deep dark shadow bed between angular granite chips (matches Image 1 high-contrast ballast!)
  dCtx.fillStyle = '#1f2226';
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);

  // Multi-layer faceted angular crushed granite stones (coarse under-layer + sharp top stones)
  for (let pass = 0; pass < 2; pass += 1) {
    const count = pass === 0 ? 4800 : 5200;
    for (let i = 0; i < count; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const r = pass === 0 ? 3.2 + rng() * 5.2 : 1.9 + rng() * 3.8;
      const sides = 4 + Math.floor(rng() * 3);
      const rot = rng() * Math.PI * 2;
      const baseShade = pass === 0 ? 44 + Math.floor(rng() * 58) : 64 + Math.floor(rng() * 110);
      const isWarmPebble = rng() < 0.045;
      const cr = isWarmPebble ? Math.min(220, baseShade + 38) : baseShade;
      const cg = isWarmPebble ? Math.min(200, baseShade + 24) : baseShade + Math.floor(rng() * 4);
      const cb = isWarmPebble ? Math.max(40, baseShade - 14) : baseShade + Math.floor(rng() * 7) + 2;

      // Wrap tile draw smoothly across edges so zero tiling seam appears
      const drawPoly = (ox, oy, ctx, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (let s = 0; s < sides; s += 1) {
          const ang = rot + (s / sides) * Math.PI * 2;
          const rad = r * (0.68 + rng() * 0.45);
          const px = ox + Math.cos(ang) * rad;
          const py = oy + Math.sin(ang) * rad;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };

      const bVal = Math.min(255, (pass === 0 ? 85 : 135) + Math.floor(rng() * 120));
      drawPoly(x, y, dCtx, `rgb(${cr},${cg},${cb})`);
      drawPoly(x, y, bCtx, `rgb(${bVal},${bVal},${bVal})`);
      if (x < r * 2) {
        drawPoly(x + size, y, dCtx, `rgb(${cr},${cg},${cb})`);
        drawPoly(x + size, y, bCtx, `rgb(${bVal},${bVal},${bVal})`);
      }
      if (y < r * 2) {
        drawPoly(x, y + size, dCtx, `rgb(${cr},${cg},${cb})`);
        drawPoly(x, y + size, bCtx, `rgb(${bVal},${bVal},${bVal})`);
      }
    }
  }

  const map = new THREE.CanvasTexture(diff);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4.5, 420);

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4.5, 420);

  return { map, bumpMap };
}

export function createSleeperTexture() {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = seededRng(5120);

  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, w, h);

  // Subtle concrete mottling & dust grit
  for (let i = 0; i < 650; i += 1) {
    const shade = 92 + Math.floor(rng() * 68);
    ctx.fillStyle = `rgb(${shade + 4},${shade},${shade - 6})`;
    ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 5, 2 + rng() * 4);
  }
  // Authentic oil/brake-rust darkening beneath rail seats and center drip strip (Image 1!)
  const railDark = (x) => {
    const g = ctx.createRadialGradient(x, h / 2, 4, x, h / 2, 34);
    g.addColorStop(0, 'rgba(34,26,20,0.68)');
    g.addColorStop(1, 'rgba(34,26,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 36, 0, 72, h);
  };
  railDark(w * 0.23);
  railDark(w * 0.77);
  ctx.fillStyle = 'rgba(28,26,24,0.28)';
  ctx.fillRect(w * 0.36, 0, w * 0.28, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createRockMountainTexture(baseHex, strataHex) {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  const rng = seededRng(449);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, s, s);

  // Geological rock strata bands + fractures
  for (let y = 0; y < s; y += 6) {
    ctx.fillStyle = rng() > 0.5 ? strataHex : 'rgba(15,23,42,0.18)';
    ctx.globalAlpha = 0.14 + rng() * 0.24;
    ctx.fillRect(0, y, s, 3 + rng() * 5);
  }
  for (let i = 0; i < 650; i += 1) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
    ctx.globalAlpha = 0.45;
    ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 6, 4 + rng() * 14);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

export function createConcreteTexture() {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  const rng = seededRng(909);
  ctx.fillStyle = '#9b9890';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i += 1) {
    const v = 125 + Math.floor(rng() * 60);
    ctx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
    ctx.fillRect(rng() * s, rng() * s, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createCoilSpringTexture(baseHex = '#1f2937') {
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090d12';
  ctx.fillRect(0, 0, w, h);

  // 7 crisp diagonal metallic helical spring coils with top highlight & shadow groove
  const coils = 7;
  const step = h / coils;
  for (let i = 0; i < coils; i += 1) {
    const y = i * step;
    const grad = ctx.createLinearGradient(0, y, 0, y + step);
    grad.addColorStop(0, '#05070a');
    grad.addColorStop(0.28, baseHex);
    grad.addColorStop(0.55, '#94a3b8');
    grad.addColorStop(0.82, baseHex);
    grad.addColorStop(1, '#05070a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y + 1, w, step - 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createLocoStencilTexture(locoClass, roadNo, shedCode, powerShort = '25kV AC') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#eab346';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 148);

  // Top class banner
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(locoClass || 'LOCO').toUpperCase().slice(0, 14), 256, 50);

  // Large road number
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(String(roadNo || '001').slice(0, 12), 256, 100);

  // Shed + voltage bottom strip
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`${String(shedCode || 'RAIL').slice(0, 14)} · ${powerShort}`, 256, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCoachBoardTexture(code, clsLabel, routeBadge, serialNo, accentHex = '#eab346') {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0a1019';
  ctx.fillRect(0, 0, 384, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 374, 118);

  // Left coach code badge box
  ctx.fillStyle = accentHex;
  ctx.fillRect(14, 16, 108, 96);
  ctx.fillStyle = '#090d12';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(code || 'C-1').slice(0, 6), 68, 64);

  // Right details
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 25px sans-serif';
  ctx.fillText(String(clsLabel || 'COACH').slice(0, 16), 138, 38);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(String(routeBadge || '').slice(0, 18), 138, 72);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px monospace';
  ctx.fillText(String(serialNo || '').slice(0, 18), 138, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
