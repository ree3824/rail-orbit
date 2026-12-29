import * as THREE from 'three';

/**
 * BESPOKE PHOTO-MATCHED 3D TRAIN NOSE & LIVERY BUILDERS
 *
 * Uses smooth parametric lofted cross-section meshes (watertight, outward CCW normals,
 * zero z-fighting, zero protruding corners) paired with high-DPI UV-mapped CanvasTextures
 * directly matching real-world photos of:
 *   1. JR East E5 Series Hayabusa Shinkansen (Tokiwa Green + Tsutsuji Pink + Hiun White)
 *   2. JR Central N700S Supreme Tokaido Shinkansen (Pearlescent White + Dual JR Blue + Wing Beak)
 *   3. Indian Railways Vande Bharat Express / Train 18 (Blue Horseshoe Mask + White Nose + Twin Pods)
 */

export function detectSpecialTrainType(train) {
  const id = (train?.id || '').toLowerCase();
  const name = (train?.name || '').toLowerCase();
  const stock = (train?.rollingStock || '').toLowerCase();

  if (id.includes('hayabusa') || stock.includes('e5/h5') || stock.includes('e5 series')) {
    return 'shinkansen-e5';
  }
  if (id.includes('nozomi') || stock.includes('n700') || name.includes('tokaido shinkansen')) {
    return 'shinkansen-n700s';
  }
  if (name.includes('vande bharat') || stock.includes('train 18')) {
    return 'vande-bharat';
  }
  return null;
}

function spow(v, p) {
  return Math.sign(v) * Math.pow(Math.abs(v), p);
}

/**
 * Cross-section profile generator for each special train nose along t ∈ [0..1].
 * t = 0 sits mathematically flush against the car body end face; t = 1 is the nose tip.
 */
function getNoseSection(kind, t, carWidth, innerH, noseLen) {
  const hwMax = carWidth * 0.5 + 0.08; // Matches beveled body profile width
  const hMax = innerH + 0.38;

  if (kind === 'shinkansen-e5') {
    // Famous ~15m-style long flat Tokiwa Green duck-bill with wide cheek shoulders
    const widthCurve =
      t < 0.35
        ? 1.0 - 0.08 * t
        : t < 0.78
          ? 0.972 - 0.14 * ((t - 0.35) / 0.43)
          : 0.832 * Math.sqrt(Math.max(0.002, 1 - Math.pow((t - 0.78) / 0.22, 2.0)));
    const hDrop =
      t < 0.24
        ? 1.0 - 0.16 * Math.pow(t / 0.24, 1.4)
        : t < 0.68
          ? 0.84 - 0.44 * Math.pow((t - 0.24) / 0.44, 0.85)
          : 0.4 * Math.sqrt(Math.max(0.004, 1 - Math.pow((t - 0.68) / 0.32, 1.9)));
    const y0 = t > 0.68 ? 0.02 + 0.18 * Math.pow((t - 0.68) / 0.32, 1.6) : 0.02;
    const p = 0.52 + 0.36 * t;
    return {
      z: t * noseLen,
      hw: Math.max(0.04, hwMax * widthCurve),
      y0,
      y1: Math.max(y0 + 0.14, hMax * hDrop),
      p,
      wingRidge: t > 0.22 && t < 0.82 ? Math.sin(((t - 0.22) / 0.6) * Math.PI) * 0.24 : 0,
    };
  }

  if (kind === 'shinkansen-n700s') {
    // Iconic Dual Supreme Wing long pearlescent swept beak!
    const widthCurve =
      t < 0.55
        ? 1.0 - 0.14 * Math.pow(t / 0.55, 1.2)
        : 0.86 * Math.sqrt(Math.max(0.002, 1 - Math.pow((t - 0.55) / 0.45, 1.85)));
    const hDrop =
      t < 0.2
        ? 1.0 - 0.14 * Math.pow(t / 0.2, 1.3)
        : t < 0.72
          ? 0.86 - 0.48 * Math.pow((t - 0.2) / 0.52, 0.92)
          : 0.38 * Math.sqrt(Math.max(0.004, 1 - Math.pow((t - 0.72) / 0.28, 1.8)));
    const y0 = t > 0.62 ? 0.02 + 0.24 * Math.pow((t - 0.62) / 0.38, 1.45) : 0.02;
    const p = 0.56 + 0.34 * t;
    return {
      z: t * noseLen,
      hw: Math.max(0.04, hwMax * widthCurve),
      y0,
      y1: Math.max(y0 + 0.12, hMax * hDrop),
      p,
      wingRidge: t > 0.2 && t < 0.8 ? Math.sin(((t - 0.2) / 0.6) * Math.PI) * 0.18 : 0,
    };
  }

  // Vande Bharat (Train 18): shorter bold raked trapezoidal face with rounded white snout!
  const widthCurve =
    t < 0.55
      ? 1.0 - 0.08 * Math.pow(t / 0.55, 1.3)
      : 0.92 * Math.sqrt(Math.max(0.002, 1 - Math.pow((t - 0.55) / 0.45, 2.0)));
  const hDrop =
    t < 0.32
      ? 1.0 - 0.22 * Math.pow(t / 0.32, 1.15)
      : t < 0.76
        ? 0.78 - 0.32 * ((t - 0.32) / 0.44)
        : 0.46 * Math.sqrt(Math.max(0.006, 1 - Math.pow((t - 0.76) / 0.24, 1.85)));
  const y0 = t > 0.72 ? 0.16 * Math.pow((t - 0.72) / 0.28, 1.7) : -0.1;
  const p = 0.44 + 0.3 * t;
  return {
    z: t * noseLen,
    hw: Math.max(0.05, hwMax * widthCurve),
    y0,
    y1: Math.max(y0 + 0.18, hMax * hDrop),
    p,
    wingRidge: 0,
  };
}

function sampleNosePoint(kind, t, s, carWidth, innerH, floorY, noseLen) {
  const sec = getNoseSection(kind, t, carWidth, innerH, noseLen);
  const midY = (sec.y0 + sec.y1) * 0.5;
  const hh = (sec.y1 - sec.y0) * 0.5;

  // s=0 bottom (0, y0) -> s=0.25 left (-hw) -> s=0.5 top (0, y1) -> s=0.75 right (+hw) -> s=1 bottom
  const phi = -Math.PI / 2 - s * Math.PI * 2;
  const x = spow(Math.cos(phi), sec.p) * sec.hw;
  let y = midY + spow(Math.sin(phi), sec.p) * hh;

  // Subtle side-shoulder wing sculpting for E5 & N700S noses!
  if (sec.wingRidge > 0 && Math.sin(phi) > 0.15) {
    const cheek = Math.exp(-Math.pow((Math.abs(Math.cos(phi)) - 0.62) / 0.25, 2));
    y += cheek * sec.wingRidge * Math.pow(Math.sin(phi), 1.4);
  }

  return new THREE.Vector3(x, floorY + y, sec.z);
}

function createLoftedNoseGeometry(kind, carWidth, innerH, floorY, noseLen) {
  const slices = 26;
  const ringSegs = 36;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= slices; i += 1) {
    const t = i / slices;
    for (let j = 0; j <= ringSegs; j += 1) {
      const s = j / ringSegs;
      const pt = sampleNosePoint(kind, t, s, carWidth, innerH, floorY, noseLen);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(s, t);
    }
  }

  const stride = ringSegs + 1;
  for (let i = 0; i < slices; i += 1) {
    for (let j = 0; j < ringSegs; j += 1) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      // Outward CCW winding verified: (+t) x (+s) = outward normal!
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Watertight flush nose tip cap
  const tipCenterIdx = positions.length / 3;
  const tipSec = getNoseSection(kind, 1, carWidth, innerH, noseLen);
  positions.push(0, floorY + (tipSec.y0 + tipSec.y1) * 0.5, tipSec.z + 0.005);
  uvs.push(0.5, 1.0);
  const lastRow = slices * stride;
  for (let j = 0; j < ringSegs; j += 1) {
    indices.push(lastRow + j, tipCenterIdx, lastRow + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * UV coordinates:
 *   x = u * W   (0.25 = left flank, 0.50 = top/front center, 0.75 = right flank)
 *   y = (1-t)*H (bottom y=H = coach join t=0, top y=0 = nose tip t=1)
 */
function createE5NoseTexture() {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Hiun White lower body base
  ctx.fillStyle = '#eef3f6';
  ctx.fillRect(0, 0, w, h);

  // Iconic Tokiwa Green upper crown & sweeping duck-bill snout
  ctx.fillStyle = '#11a68c';
  ctx.beginPath();
  ctx.moveTo(w * 0.21, h);
  ctx.lineTo(w * 0.79, h);
  ctx.quadraticCurveTo(w * 0.84, h * 0.35, w * 0.66, h * 0.08);
  ctx.quadraticCurveTo(w * 0.5, h * 0.02, w * 0.34, h * 0.08);
  ctx.quadraticCurveTo(w * 0.16, h * 0.35, w * 0.21, h);
  ctx.closePath();
  ctx.fill();

  // Signature glossy highlight gradient along green duck-bill crown
  const grad = ctx.createLinearGradient(0, h * 0.06, 0, h * 0.9);
  grad.addColorStop(0, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.5, 'rgba(17,166,140,0.0)');
  grad.addColorStop(1, 'rgba(0,40,36,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(w * 0.22, 0, w * 0.56, h);

  // Signature Tsutsuji Pink racing stripes curving gracefully along both nose flanks!
  ctx.strokeStyle = '#e11d74';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(w * 0.205, h);
  ctx.quadraticCurveTo(w * 0.18, h * 0.5, w * 0.27, h * 0.24);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.795, h);
  ctx.quadraticCurveTo(w * 0.82, h * 0.5, w * 0.73, h * 0.24);
  ctx.stroke();

  // Crisp black curved coupler-cover split seam arc at front nose tip (matches Photo 1!)
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.14, w * 0.19, h * 0.075, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle white chin split panel inside coupler arc lower lip
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.095, w * 0.15, h * 0.042, 0, 0, Math.PI);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createN700SNoseTexture() {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Pearlescent pure white shell
  ctx.fillStyle = '#f2f5f9';
  ctx.fillRect(0, 0, w, h);

  // Subtle grey lower splitter belly around edges (u near 0 and 1)
  ctx.fillStyle = '#7e8894';
  ctx.fillRect(0, 0, w * 0.13, h);
  ctx.fillRect(w * 0.87, 0, w * 0.13, h);
  ctx.fillRect(0, 0, w, h * 0.05);

  // Fine authentic micro-speckled nose cone weathering on front tip (Photo 2!)
  ctx.fillStyle = 'rgba(100,116,139,0.22)';
  for (let i = 0; i < 650; i += 1) {
    const sx = w * (0.28 + Math.sin(i * 12.9898) * 0.22 + 0.22);
    const sy = ((i * 37.3) % 100) * 0.002 * h + h * 0.05;
    ctx.fillRect(sx % w, sy, 1.5, 1.5);
  }

  // Iconic JR Central Dual Blue pinstripes sweeping along the sides and dipping forward!
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineCap = 'round';
  [0, 1].forEach((side) => {
    const sx0 = side === 0 ? w * 0.22 : w * 0.78;
    const sx1 = side === 0 ? w * 0.27 : w * 0.73;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(sx0, h);
    ctx.quadraticCurveTo(sx0, h * 0.62, sx1, h * 0.44);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side === 0 ? w * 0.2 : w * 0.8, h);
    ctx.quadraticCurveTo(side === 0 ? w * 0.2 : w * 0.8, h * 0.64, side === 0 ? w * 0.25 : w * 0.75, h * 0.46);
    ctx.stroke();
  });

  // Crisp elliptical coupler-cover seam line near tip
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.14, w * 0.17, 0.2 * Math.PI, 0.8 * Math.PI, true);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVandeBharatNoseTexture(maskHex = '#18369b') {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Clean pearl-white body & front panel
  ctx.fillStyle = '#eff2f5';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical center coupler-cover split seam on lower white nose
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.04);
  ctx.lineTo(w * 0.5, h * 0.48);
  ctx.stroke();

  // ICONIC BOLD HORSESHOE MASK framing the clean white nose panel (Photos 1–3!)
  ctx.fillStyle = maskHex;
  // Left cheek arc
  ctx.beginPath();
  ctx.moveTo(w * 0.19, h);
  ctx.lineTo(w * 0.34, h);
  ctx.quadraticCurveTo(w * 0.35, h * 0.45, w * 0.29, h * 0.04);
  ctx.lineTo(w * 0.13, h * 0.04);
  ctx.quadraticCurveTo(w * 0.15, h * 0.52, w * 0.19, h);
  ctx.closePath();
  ctx.fill();
  // Right cheek arc
  ctx.beginPath();
  ctx.moveTo(w * 0.81, h);
  ctx.lineTo(w * 0.66, h);
  ctx.quadraticCurveTo(w * 0.65, h * 0.45, w * 0.71, h * 0.04);
  ctx.lineTo(w * 0.87, h * 0.04);
  ctx.quadraticCurveTo(w * 0.85, h * 0.52, w * 0.81, h);
  ctx.closePath();
  ctx.fill();
  // Upper brow arch joining both cheeks cleanly over the windshield
  ctx.fillRect(w * 0.22, h * 0.86, w * 0.56, h * 0.14);

  // Charcoal-dark recessed windshield bezel mask across upper front slope
  ctx.fillStyle = '#17202e';
  ctx.beginPath();
  ctx.roundRect(w * 0.31, h * 0.46, w * 0.38, h * 0.34, 18);
  ctx.fill();

  // Lower dark splitter chin & white center guard lip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h * 0.06);
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(w * 0.36, 0, w * 0.28, h * 0.05);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVandeBharatHatchTexture(maskHex = '#1d3b9f') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eef2f5';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);

  // Red & gold circular Indian Railways emblem
  ctx.beginPath();
  ctx.arc(128, 34, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IR', 128, 34);

  ctx.fillStyle = maskHex;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('VANDE BHARAT', 128, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCustomAeroNose(
  kind,
  { carWidth, innerH, floorY, noseZStart, destMat, isTail = false, maskHex = '#18369b' },
) {
  const group = new THREE.Group();
  const textures = [];
  const noseLen = kind === 'shinkansen-e5' ? 6.6 : kind === 'shinkansen-n700s' ? 7.1 : 3.35;

  const geo = createLoftedNoseGeometry(kind, carWidth, innerH, floorY, noseLen);
  const noseTex =
    kind === 'shinkansen-e5'
      ? createE5NoseTexture()
      : kind === 'shinkansen-n700s'
        ? createN700SNoseTexture()
        : createVandeBharatNoseTexture(maskHex);
  textures.push(noseTex);

  const shellMat = new THREE.MeshStandardMaterial({
    map: noseTex,
    metalness: kind === 'shinkansen-n700s' ? 0.28 : 0.24,
    roughness: kind === 'shinkansen-n700s' ? 0.14 : 0.18,
  });
  const shell = new THREE.Mesh(geo, shellMat);
  group.add(shell);

  const darkGlassMat = new THREE.MeshStandardMaterial({
    color: '#091524',
    metalness: 0.35,
    roughness: 0.06,
    emissive: new THREE.Color('#0c1f36'),
    emissiveIntensity: 0.18,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.55, roughness: 0.45 });
  const ledWhiteMat = new THREE.MeshBasicMaterial({ color: '#fffef0' });
  const ledWarmMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const tailRedMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

  if (kind === 'shinkansen-e5') {
    // Raised glossy teardrop cockpit canopy perched right behind the long green duck-bill!
    const cp = sampleNosePoint(kind, 0.22, 0.5, carWidth, innerH, floorY, noseLen);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
      darkGlassMat,
    );
    canopy.rotation.x = Math.PI * 0.42;
    canopy.scale.set(0.96, 1.38, 0.62);
    canopy.position.set(0, cp.y - 0.18, cp.z - 0.15);
    group.add(canopy);

    // 4 signature glowing LED brow headlights across top of E5 canopy!
    [-0.32, -0.11, 0.11, 0.32].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), isTail ? tailRedMat : ledWhiteMat);
      lamp.position.set(lx, cp.y + 0.34, cp.z + 0.32);
      group.add(lamp);
    });

    // Dual front angled cockpit wipers
    [-0.34, 0.34].forEach((wx) => {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.48, 0.03), darkMetalMat);
      wiper.position.set(wx, cp.y + 0.02, cp.z + 0.64);
      wiper.rotation.x = -0.58;
      wiper.rotation.z = wx > 0 ? 0.15 : -0.15;
      group.add(wiper);
    });

    // Twin subtle under-chin LED fog lamps on lower snout
    [-0.55, 0.55].forEach((fx) => {
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.12), isTail ? tailRedMat : ledWarmMat);
      fog.position.set(fx, floorY + 0.38, noseLen - 0.72);
      group.add(fog);
    });
  } else if (kind === 'shinkansen-n700s') {
    // Sleek recessed arched dark cockpit canopy set back behind the Dual Supreme Wing beak!
    const cp = sampleNosePoint(kind, 0.2, 0.5, carWidth, innerH, floorY, noseLen);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      darkGlassMat,
    );
    canopy.rotation.x = Math.PI * 0.38;
    canopy.scale.set(0.95, 1.32, 0.56);
    canopy.position.set(0, cp.y - 0.18, cp.z - 0.08);
    group.add(canopy);

    // Center wiper blade
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.52, 0.03), darkMetalMat);
    wiper.position.set(0, cp.y - 0.02, cp.z + 0.62);
    wiper.rotation.x = -0.68;
    group.add(wiper);

    // Iconic swept-back glowing warm teardrop LED headlights on the LEFT & RIGHT nose shoulders (Photo 2!)
    [-0.78, 0.78].forEach((hx) => {
      const pod = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 10),
        isTail ? tailRedMat : ledWarmMat,
      );
      pod.scale.set(0.75, 0.38, 2.25);
      pod.position.set(hx, floorY + 1.56, noseLen * 0.6);
      pod.rotation.x = 0.26;
      pod.rotation.y = hx > 0 ? -0.18 : 0.18;
      group.add(pod);
    });
  } else {
    // Vande Bharat (Train 18) — exact photo-matched flat-raked face details!
    // Large wide panoramic dark tinted windshield set high across the nose slope
    const shield = new THREE.Mesh(new THREE.BoxGeometry(carWidth * 0.66, 0.96, 0.16), darkGlassMat);
    shield.position.set(0, floorY + 2.42, noseLen * 0.43);
    shield.rotation.x = -0.34;
    group.add(shield);

    // Twin heavy angled wipers anchored cleanly at lower windshield sill (Photos 1–3!)
    [-0.56, 0.56].forEach((wx) => {
      const wp = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.82, 0.045), darkMetalMat);
      wp.position.set(wx, floorY + 2.32, noseLen * 0.52);
      wp.rotation.x = -0.34;
      wp.rotation.z = wx > 0 ? 0.24 : -0.24;
      group.add(wp);
    });

    // LED Destination matrix + central upper brow headlight
    if (destMat) {
      const dest = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.22), destMat);
      dest.position.set(0, floorY + 3.04, noseLen * 0.31);
      dest.rotation.x = -0.36;
      group.add(dest);
    }
    const browLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12).rotateX(Math.PI / 2), isTail ? tailRedMat : ledWhiteMat);
    browLamp.position.set(0, floorY + 3.28, noseLen * 0.23);
    browLamp.rotation.x = -0.4;
    group.add(browLamp);

    // Twin black vertical triangular cheek headlight pods housing stacked LED projector beams!
    [-1.08, 1.08].forEach((lx) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.66, 0.32), darkMetalMat);
      pod.position.set(lx, floorY + 1.56, noseLen * 0.67);
      pod.rotation.x = -0.26;
      pod.rotation.z = lx > 0 ? 0.14 : -0.14;
      const hi = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.14, 10).rotateX(Math.PI / 2), isTail ? tailRedMat : ledWhiteMat);
      hi.position.set(lx, floorY + 1.68, noseLen * 0.72);
      const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.14, 10).rotateX(Math.PI / 2), isTail ? tailRedMat : ledWarmMat);
      lo.position.set(lx, floorY + 1.46, noseLen * 0.75);
      group.add(pod, hi, lo);
    });

    // Crisp right-side-up "VANDE BHARAT" + Indian Railways circular emblem plaque below windshield!
    const hatchTex = createVandeBharatHatchTexture(maskHex);
    textures.push(hatchTex);
    const hatch = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 0.52),
      new THREE.MeshBasicMaterial({ map: hatchTex }),
    );
    hatch.position.set(0, floorY + 1.68, noseLen * 0.79);
    hatch.rotation.x = -0.44;
    group.add(hatch);

    // Twin rounded roof air horns right above brow (Photos 1 & 3!)
    [-0.58, 0.58].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.36, 10).rotateX(Math.PI / 2), darkMetalMat);
      horn.position.set(hx, floorY + innerH + 0.44, 0.25);
      group.add(horn);
    });
  }

  group.position.set(0, 0, noseZStart);
  if (isTail) {
    group.rotation.y = Math.PI;
  }

  return {
    group,
    lightZ: isTail ? noseZStart - noseLen * 0.72 : noseZStart + noseLen * 0.72,
    textures,
  };
}
