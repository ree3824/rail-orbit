/**
 * True 3D spherical deep-space sky backdrop rendered behind RailOrbit's transparent WebGL globe:
 *   - Every object lives on the celestial sphere at infinity (unit 3D direction vectors)
 *   - Camera rotation (lng, lat, bearing, pitch) rotates the ENTIRE universe in real-time
 *     relative motion: Milky Way band, distant galaxies, nebulae, 1,100 deep-field stars,
 *     live Sun (with solar corona), and live phase-accurate Moon!
 *   - Because this canvas sits behind MapLibre's globe layer, Earth naturally occludes the Sun,
 *     Moon, galaxies, and stars — nothing is ever stamped on top of continents.
 *   - Stars use restrained pinpoint radii & opacity to feel genuinely vast and far away.
 *   - Smoothly fades out when zooming close to Earth's surface or switching to flat Mercator.
 */

const DEG = Math.PI / 180;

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

function latLonToVec(latDeg, lonDeg) {
  const lat = latDeg * DEG;
  const lon = lonDeg * DEG;
  const cl = Math.cos(lat);
  return [cl * Math.cos(lon), cl * Math.sin(lon), Math.sin(lat)];
}

function raDecToEcefVec(raDeg, decDeg, gmstDeg) {
  return latLonToVec(decDeg, raDeg - gmstDeg);
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Rotate equatorial J2000 coordinates (RA, Dec) directly into ECEF using GMST around Z axis.
 * Pre-storing stars as J2000 unit vectors lets us apply a single cheap 2D Z-rotation per frame!
 */
function rotateZ(v, cosG, sinG) {
  // lon = RA - gmst => rotate (x, y) by -gmst
  return [v[0] * cosG + v[1] * sinG, -v[0] * sinG + v[1] * cosG, v[2]];
}

function makeSoftPuff(size, innerRgba, midRgba, outerRgba = 'rgba(0,0,0,0)') {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const h = size / 2;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.42, midRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeGalaxySprite(size, coreHex, armHex, tiltRatio, spiral = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const h = size / 2;
  const rx = h * 0.88;
  const ry = rx * tiltRatio;

  ctx.save();
  ctx.translate(h, h);

  // Soft outer halo
  ctx.save();
  ctx.scale(1, tiltRatio);
  const halo = ctx.createRadialGradient(0, 0, rx * 0.04, 0, 0, rx * 1.05);
  halo.addColorStop(0, coreHex);
  halo.addColorStop(0.24, armHex);
  halo.addColorStop(0.62, 'rgba(99, 130, 210, 0.08)');
  halo.addColorStop(1, 'rgba(2, 5, 12, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (spiral) {
    ctx.strokeStyle = armHex;
    ctx.globalAlpha = 0.42;
    for (let arm = 0; arm < 2; arm += 1) {
      ctx.beginPath();
      const baseA = arm * Math.PI;
      for (let s = 0; s <= 36; s += 1) {
        const f = s / 36;
        const th = baseA + f * 3.15;
        const px = Math.cos(th) * rx * f;
        const py = Math.sin(th) * ry * f;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineWidth = Math.max(1.2, rx * 0.09);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Soft luminous core bulge
  const core = ctx.createRadialGradient(0, 0, 0.5, 0, 0, Math.max(4, rx * 0.25));
  core.addColorStop(0, 'rgba(255, 248, 224, 0.92)');
  core.addColorStop(0.38, coreHex);
  core.addColorStop(1, 'rgba(255, 214, 153, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(4, rx * 0.25), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return c;
}

function buildGalacticBasis() {
  // Real J2000 North Galactic Pole & Galactic Center
  const ngp = norm(latLonToVec(27.128, 192.859));
  const gc = norm(latLonToVec(-29.008, 266.417));
  const yAxis = norm(cross(ngp, gc));
  const xAxis = norm(cross(yAxis, ngp));
  return { xAxis, yAxis, zAxis: ngp };
}

function galacticToJ2000(lRad, bRad, basis) {
  const cb = Math.cos(bRad);
  const cx = cb * Math.cos(lRad);
  const cy = cb * Math.sin(lRad);
  const cz = Math.sin(bRad);
  return norm([
    cx * basis.xAxis[0] + cy * basis.yAxis[0] + cz * basis.zAxis[0],
    cx * basis.xAxis[1] + cy * basis.yAxis[1] + cz * basis.zAxis[1],
    cx * basis.xAxis[2] + cy * basis.yAxis[2] + cz * basis.zAxis[2],
  ]);
}

function drawDeepSpaceSun(ctx, sx, sy, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Vast delicate outer coronal scatter
  const outer = ctx.createRadialGradient(sx, sy, 2, sx, sy, 108);
  outer.addColorStop(0, 'rgba(255, 249, 224, 0.92)');
  outer.addColorStop(0.08, 'rgba(253, 224, 130, 0.72)');
  outer.addColorStop(0.22, 'rgba(245, 168, 45, 0.24)');
  outer.addColorStop(0.55, 'rgba(217, 119, 6, 0.07)');
  outer.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(sx, sy, 108, 0, Math.PI * 2);
  ctx.fill();

  // Ultra-subtle optical anamorphic flare (cinematic orbital window feel)
  const flare = ctx.createLinearGradient(sx - 125, sy, sx + 125, sy);
  flare.addColorStop(0, 'rgba(254, 240, 138, 0)');
  flare.addColorStop(0.45, 'rgba(254, 240, 138, 0.14)');
  flare.addColorStop(0.5, 'rgba(255, 252, 235, 0.42)');
  flare.addColorStop(0.55, 'rgba(254, 240, 138, 0.14)');
  flare.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = flare;
  ctx.fillRect(sx - 125, sy - 1.4, 250, 2.8);

  // Crisp intense solar photosphere disc (compact & distant like real space photography)
  const core = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, 12.5);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.65, '#fff8db');
  core.addColorStop(0.92, '#fde68a');
  core.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, 12.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDeepSpaceMoon(ctx, sx, sy, moonState, sunDir2d, alpha) {
  if (alpha <= 0.01) return;
  const r = 11.5;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Faint cool lunar halo
  const halo = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, 34);
  halo.addColorStop(0, 'rgba(226, 232, 240, 0.28)');
  halo.addColorStop(0.45, 'rgba(148, 163, 184, 0.09)');
  halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();

  // Subtle dark earthshine base
  ctx.fillStyle = '#182235';
  ctx.fillRect(sx - r - 1, sy - r - 1, r * 2 + 2, r * 2 + 2);

  // Rotate lit limb to point roughly toward the Sun on screen (or default side for phase)
  const elongRad = ((moonState?.elongationDeg ?? 180) * Math.PI) / 180;
  const isWaxing = Math.sin(elongRad) >= 0;
  const cosE = Math.cos(elongRad); // +1 new, 0 quarter, -1 full
  let angle = sunDir2d !== null ? sunDir2d : isWaxing ? 0 : Math.PI;
  if (!isWaxing) angle += 0;

  ctx.translate(sx, sy);
  ctx.rotate(angle);
  ctx.fillStyle = '#dde6f2';
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
  ctx.ellipse(0, 0, Math.abs(cosE) * r, r, 0, Math.PI / 2, -Math.PI / 2, cosE > 0);
  ctx.closePath();
  ctx.fill();

  // Soft lunar maria
  ctx.fillStyle = 'rgba(71, 85, 105, 0.26)';
  ctx.beginPath();
  ctx.arc(-3, -2.5, 3.2, 0, Math.PI * 2);
  ctx.arc(3.5, -1, 2.5, 0, Math.PI * 2);
  ctx.arc(1.2, 4.2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function createSpaceBackdrop(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      setActive() {},
      setCamera() {},
      setCelestial() {},
      dispose() {},
    };
  }

  const rng = mulberry32(20261230);
  const galBasis = buildGalacticBasis();

  // Pre-rendered soft gas/dust cloud sprites (super fast 60fps drawImage blitting!)
  const puffBlue = makeSoftPuff(128, 'rgba(96, 155, 245, 0.34)', 'rgba(59, 108, 205, 0.13)');
  const puffViolet = makeSoftPuff(128, 'rgba(175, 148, 252, 0.3)', 'rgba(99, 102, 241, 0.1)');
  const puffGold = makeSoftPuff(128, 'rgba(253, 224, 150, 0.38)', 'rgba(217, 165, 92, 0.14)');
  const puffRose = makeSoftPuff(128, 'rgba(244, 114, 182, 0.24)', 'rgba(129, 140, 248, 0.08)');
  const puffDark = makeSoftPuff(128, 'rgba(2, 5, 12, 0.52)', 'rgba(2, 5, 12, 0.22)');

  // 1,100 uniform distant pinpoint stars on the 3D celestial sphere (J2000)
  const starPalette = ['#f8fafc', '#dbeafe', '#e0f2fe', '#fef3c7', '#fde68a', '#fed7aa'];
  const stars = Array.from({ length: 1100 }, (_, i) => {
    // True uniform distribution over unit sphere
    const z = rng() * 2 - 1;
    const az = rng() * Math.PI * 2;
    const xy = Math.sqrt(Math.max(0, 1 - z * z));
    const tier = i < 20 ? 2 : i < 210 ? 1 : 0;
    const r =
      tier === 2
        ? 0.95 + rng() * 0.4
        : tier === 1
          ? 0.56 + rng() * 0.32
          : 0.36 + rng() * 0.26;
    const baseA =
      tier === 2
        ? 0.78 + rng() * 0.22
        : tier === 1
          ? 0.52 + rng() * 0.32
          : 0.28 + rng() * 0.28;
    return {
      v: [xy * Math.cos(az), xy * Math.sin(az), z],
      r,
      baseA,
      color: starPalette[Math.floor(rng() * starPalette.length)],
      phase: rng() * Math.PI * 2,
      speed: 0.65 + rng() * 1.65,
      tier,
      spike: i < 5,
    };
  });

  // 650 dense micro-stars along the real J2000 Milky Way galactic plane
  const mwStars = Array.from({ length: 650 }, () => {
    // Concentrate slightly more toward galactic center (l ≈ 0)
    const u = rng();
    const l = (u < 0.4 ? (rng() + rng() - 1) * 1.2 : (rng() * 2 - 1) * Math.PI);
    const b = (rng() + rng() + rng() - 1.5) * 0.16;
    const v = galacticToJ2000(l, b, galBasis);
    const nearCore = Math.exp(-Math.pow(l / 0.85, 2) - Math.pow(b / 0.14, 2));
    return {
      v,
      r: 0.32 + rng() * (0.48 + nearCore * 0.25),
      alpha: 0.28 + rng() * (0.4 + nearCore * 0.24),
      color: nearCore > 0.42 && rng() > 0.35 ? '#fde68a' : rng() > 0.35 ? '#dbeafe' : '#f1f5f9',
    };
  });

  // 120 soft Milky Way nebula/dust puffs wrapping all 360° around the galactic plane
  const mwPuffs = [];
  for (let i = 0; i < 88; i += 1) {
    const l = (i / 88) * Math.PI * 2 - Math.PI;
    const b = (rng() - 0.5) * 0.14;
    const v = galacticToJ2000(l, b, galBasis);
    const nearCore = Math.exp(-Math.pow(l / 0.72, 2));
    const sprite = nearCore > 0.35 ? puffGold : i % 3 === 0 ? puffViolet : puffBlue;
    mwPuffs.push({
      v,
      sprite,
      angSize: 0.26 + rng() * 0.22 + nearCore * 0.14,
      alpha: 0.36 + nearCore * 0.34,
    });
  }
  // Subtle Great Rift dark dust lane along the inner Milky Way
  for (let i = 0; i < 24; i += 1) {
    const l = ((i / 24) - 0.5) * 2.2;
    const b = (rng() - 0.5) * 0.04;
    mwPuffs.push({
      v: galacticToJ2000(l, b, galBasis),
      sprite: puffDark,
      angSize: 0.16 + rng() * 0.1,
      alpha: 0.46,
    });
  }
  // Distinct faint emission nebulae along galactic plane (Orion / Carina / Cygnus feel)
  const nebulae = [
    { ra: 83.8, dec: -5.4, sprite: puffRose, angSize: 0.2, alpha: 0.34 },   // Orion
    { ra: 161.2, dec: -59.7, sprite: puffRose, angSize: 0.24, alpha: 0.3 }, // Carina
    { ra: 309.5, dec: 44.3, sprite: puffBlue, angSize: 0.24, alpha: 0.28 }, // Cygnus
    { ra: 270.9, dec: -24.4, sprite: puffGold, angSize: 0.28, alpha: 0.36 }, // Lagoon/Core
  ].map((n) => ({
    ...n,
    v: latLonToVec(n.dec, n.ra),
  }));

  // Distant catalog galaxies at real J2000 celestial coordinates!
  const galaxies = [
    {
      name: 'Andromeda · M31',
      ra: 10.68,
      dec: 41.27,
      angSize: 0.135,
      rot: -0.58,
      alpha: 0.84,
      sprite: makeGalaxySprite(128, 'rgba(255,226,170,0.85)', 'rgba(130,175,255,0.44)', 0.36, true),
    },
    {
      name: 'Triangulum · M33',
      ra: 23.46,
      dec: 30.66,
      angSize: 0.095,
      rot: 0.44,
      alpha: 0.76,
      sprite: makeGalaxySprite(96, 'rgba(219,234,254,0.82)', 'rgba(96,165,250,0.4)', 0.62, true),
    },
    {
      name: 'Whirlpool · M51',
      ra: 202.47,
      dec: 47.2,
      angSize: 0.088,
      rot: -0.32,
      alpha: 0.74,
      sprite: makeGalaxySprite(96, 'rgba(254,240,138,0.8)', 'rgba(167,139,250,0.38)', 0.65, true),
    },
    {
      name: 'Sombrero · M104',
      ra: 189.99,
      dec: -11.62,
      angSize: 0.1,
      rot: 0.2,
      alpha: 0.78,
      sprite: makeGalaxySprite(96, 'rgba(255,237,200,0.85)', 'rgba(210,190,255,0.32)', 0.22, true),
    },
    {
      name: 'LMC',
      ra: 80.89,
      dec: -69.76,
      angSize: 0.15,
      rot: 0.35,
      alpha: 0.66,
      sprite: makeGalaxySprite(112, 'rgba(186,230,253,0.58)', 'rgba(125,211,252,0.26)', 0.62, false),
    },
    {
      name: 'SMC',
      ra: 13.16,
      dec: -72.8,
      angSize: 0.1,
      rot: -0.45,
      alpha: 0.62,
      sprite: makeGalaxySprite(96, 'rgba(196,181,253,0.5)', 'rgba(125,211,252,0.22)', 0.6, false),
    },
  ].map((g) => ({
    ...g,
    v: latLonToVec(g.dec, g.ra),
  }));

  let width = 1;
  let height = 1;
  let dpr = 1;
  let active = true;
  let rafId = null;
  let cam = { lng: 66, lat: 22, bearing: 0, pitch: 10, zoom: 2.38, projection: 'globe' };
  let cel = null;

  function resize() {
    const rect = canvas.parentElement?.getBoundingClientRect();
    width = Math.max(1, rect?.width || window.innerWidth);
    height = Math.max(1, rect?.height || window.innerHeight);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  function computeCameraBasis() {
    const latR = cam.lat * DEG;
    const lonR = cam.lng * DEG;
    const bearR = cam.bearing * DEG;
    const pitchR = cam.pitch * DEG;

    const cl = Math.cos(latR);
    const sl = Math.sin(latR);
    const co = Math.cos(lonR);
    const so = Math.sin(lonR);

    // Outward radial vector pointing from Earth's center straight up at camera
    const uC = [cl * co, cl * so, sl];
    const east = [-so, co, 0];
    const north = [-sl * co, -sl * so, cl];

    const cb = Math.cos(bearR);
    const sb = Math.sin(bearR);
    const right = [
      cb * east[0] - sb * north[0],
      cb * east[1] - sb * north[1],
      cb * east[2] - sb * north[2],
    ];
    const up0 = [
      sb * east[0] + cb * north[0],
      sb * east[1] + cb * north[1],
      sb * east[2] + cb * north[2],
    ];

    const cp = Math.cos(pitchR);
    const sp = Math.sin(pitchR);
    // Forward looks inward through Earth center into the deep sky BEHIND Earth
    const forward = [
      -cp * uC[0] + sp * up0[0],
      -cp * uC[1] + sp * up0[1],
      -cp * uC[2] + sp * up0[2],
    ];
    const up = [
      sp * uC[0] + cp * up0[0],
      sp * uC[1] + cp * up0[1],
      sp * uC[2] + cp * up0[2],
    ];
    return { right, up, forward };
  }

  function renderFrame(nowMs) {
    if (!active || document.hidden) {
      rafId = null;
      return;
    }

    const t = nowMs / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // True deep obsidian cosmos background
    const cx = width * 0.5;
    const cy = height * 0.5;
    const bg = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.08, cx, cy, Math.max(width, height) * 0.85);
    bg.addColorStop(0, '#040914');
    bg.addColorStop(0.52, '#02050c');
    bg.addColorStop(1, '#010205');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Fade cosmos gracefully when zoomed close to Earth's surface or in flat Mercator mode
    const isGlobe = cam.projection !== 'mercator';
    const zoomFade = isGlobe ? Math.max(0, Math.min(1, (5.5 - cam.zoom) / 2.2)) : 0;

    if (zoomFade > 0.01) {
      const { right, up, forward } = computeCameraBasis();
      // Natural distant orbital FOV (~70–74° across the long dimension)
      const focal = Math.max(width, height) * 0.62;
      const gmstRad = (cel?.gmstDeg ?? 0) * DEG;
      const cosG = Math.cos(gmstRad);
      const sinG = Math.sin(gmstRad);

      const projectEcef = (vec) => {
        const fz = dot(vec, forward);
        if (fz <= 0.14) return null;
        const fx = dot(vec, right);
        const fy = dot(vec, up);
        const inv = focal / fz;
        const sx = cx + fx * inv;
        const sy = cy - fy * inv;
        return { sx, sy, fz, inv };
      };

      const sunVec = cel?.sun ? latLonToVec(cel.sun.lat, cel.sun.lon) : null;
      const moonVec = cel?.moon ? latLonToVec(cel.moon.lat, cel.moon.lon) : null;

      // Subtle warm atmospheric sky backlight glow on the edge facing the Sun when Sun is near limb
      if (sunVec) {
        const sfx = dot(sunVec, right);
        const sfy = dot(sunVec, up);
        const sfz = dot(sunVec, forward);
        if (sfz > -0.35) {
          const limbStrength = Math.max(0, Math.min(1, (sfz + 0.35) / 0.85)) * 0.12 * zoomFade;
          const dirLen = Math.hypot(sfx, sfy) || 1;
          const gx = cx + (sfx / dirLen) * Math.max(width, height) * 0.36;
          const gy = cy - (sfy / dirLen) * Math.max(width, height) * 0.36;
          const sunBloom = ctx.createRadialGradient(gx, gy, 8, gx, gy, Math.max(width, height) * 0.34);
          sunBloom.addColorStop(0, `rgba(253, 210, 120, ${limbStrength.toFixed(3)})`);
          sunBloom.addColorStop(0.5, `rgba(180, 120, 40, ${(limbStrength * 0.22).toFixed(3)})`);
          sunBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = sunBloom;
          ctx.fillRect(0, 0, width, height);
        }
      }

      // 1) Rotating 3D Milky Way gas & dust clouds + emission nebulae
      for (let i = 0; i < mwPuffs.length; i += 1) {
        const p = mwPuffs[i];
        const proj = projectEcef(rotateZ(p.v, cosG, sinG));
        if (!proj) continue;
        const size = p.angSize * proj.inv;
        if (
          proj.sx + size < 0 ||
          proj.sx - size > width ||
          proj.sy + size < 0 ||
          proj.sy - size > height
        ) {
          continue;
        }
        ctx.globalAlpha = p.alpha * zoomFade * Math.min(1, proj.fz * 2.2);
        ctx.drawImage(p.sprite, proj.sx - size / 2, proj.sy - size / 2, size, size);
      }

      for (let i = 0; i < nebulae.length; i += 1) {
        const n = nebulae[i];
        const proj = projectEcef(rotateZ(n.v, cosG, sinG));
        if (!proj) continue;
        const size = n.angSize * proj.inv;
        if (
          proj.sx + size < 0 ||
          proj.sx - size > width ||
          proj.sy + size < 0 ||
          proj.sy - size > height
        ) {
          continue;
        }
        ctx.globalAlpha = n.alpha * zoomFade * Math.min(1, proj.fz * 2.2);
        ctx.drawImage(n.sprite, proj.sx - size / 2, proj.sy - size / 2, size, size);
      }

      // 2) Milky Way micro-stars (dense distant star dust rotating with Earth!)
      for (let i = 0; i < mwStars.length; i += 1) {
        const ms = mwStars[i];
        const proj = projectEcef(rotateZ(ms.v, cosG, sinG));
        if (!proj || proj.sx < -4 || proj.sx > width + 4 || proj.sy < -4 || proj.sy > height + 4) {
          continue;
        }
        ctx.globalAlpha = ms.alpha * zoomFade;
        ctx.fillStyle = ms.color;
        ctx.fillRect(proj.sx, proj.sy, ms.r * 1.45, ms.r * 1.45);
      }

      // 3) Distant catalog galaxies at real J2000 coordinates (rotating WITH the sky!)
      const showLabels = width >= 540 && zoomFade > 0.45;
      if (showLabels) {
        ctx.font = 'italic 9.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
      }
      for (let i = 0; i < galaxies.length; i += 1) {
        const g = galaxies[i];
        const proj = projectEcef(rotateZ(g.v, cosG, sinG));
        if (!proj) continue;
        const size = Math.min(180, g.angSize * proj.inv * 1.3);
        if (
          proj.sx + size < 0 ||
          proj.sx - size > width ||
          proj.sy + size < 0 ||
          proj.sy - size > height
        ) {
          continue;
        }
        ctx.save();
        ctx.translate(proj.sx, proj.sy);
        ctx.rotate(g.rot + (cam.bearing * DEG) * 0.65);
        ctx.globalAlpha = g.alpha * zoomFade * Math.min(1, proj.fz * 2.1);
        ctx.drawImage(g.sprite, -size / 2, -size / 2, size, size);
        ctx.restore();
        if (showLabels) {
          ctx.globalAlpha = 0.28 * zoomFade * Math.min(1, proj.fz * 1.8);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillText(g.name, proj.sx, proj.sy + size * 0.34 + 9);
        }
      }

      // 4) 1,100 distant pinpoint stars (tiny & vast, gently twinkling)
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const proj = projectEcef(rotateZ(s.v, cosG, sinG));
        if (!proj || proj.sx < -4 || proj.sx > width + 4 || proj.sy < -4 || proj.sy > height + 4) {
          continue;
        }
        const tw = 0.62 + 0.38 * Math.sin(t * s.speed + s.phase);
        const alpha = s.baseA * tw * zoomFade;
        if (alpha < 0.03) continue;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        if (s.tier === 0) {
          ctx.fillRect(proj.sx, proj.sy, s.r * 1.45, s.r * 1.45);
        } else {
          ctx.beginPath();
          ctx.arc(proj.sx, proj.sy, s.r, 0, Math.PI * 2);
          ctx.fill();
          if (s.tier === 2 && s.spike) {
            // Very delicate pinhole glare on top 5 magnitude-0 stars only
            const len = s.r * 4.2;
            ctx.strokeStyle = s.color;
            ctx.globalAlpha = alpha * 0.2;
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(proj.sx - len, proj.sy);
            ctx.lineTo(proj.sx + len, proj.sy);
            ctx.moveTo(proj.sx, proj.sy - len);
            ctx.lineTo(proj.sx, proj.sy + len);
            ctx.stroke();
          }
        }
      }

      // 5) Live Sun in outer deep space (never stamped on top of Earth!)
      let sunScreen = null;
      if (sunVec) {
        const sp = projectEcef(sunVec);
        if (sp && sp.sx > -160 && sp.sx < width + 160 && sp.sy > -160 && sp.sy < height + 160) {
          sunScreen = sp;
          const edgeFade = Math.min(1, (sp.fz - 0.14) / 0.22);
          drawDeepSpaceSun(ctx, sp.sx, sp.sy, zoomFade * edgeFade);
        }
      }

      // 6) Live phase-accurate Moon in outer deep space (never stamped on top of Earth!)
      if (moonVec) {
        const mp = projectEcef(moonVec);
        if (mp && mp.sx > -80 && mp.sx < width + 80 && mp.sy > -80 && mp.sy < height + 80) {
          const edgeFade = Math.min(1, (mp.fz - 0.14) / 0.22);
          let sunDir2d = null;
          if (sunScreen) {
            sunDir2d = Math.atan2(sunScreen.sy - mp.sy, sunScreen.sx - mp.sx);
          } else if (sunVec) {
            const sfx = dot(sunVec, right);
            const sfy = dot(sunVec, up);
            sunDir2d = Math.atan2(-sfy, sfx);
          }
          drawDeepSpaceMoon(ctx, mp.sx, mp.sy, cel?.moon, sunDir2d, zoomFade * edgeFade);
        }
      }
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(renderFrame);
  }

  function start() {
    if (rafId || !active || document.hidden) return;
    rafId = requestAnimationFrame(renderFrame);
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
  const onVis = () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && active) {
      start();
    }
  };
  document.addEventListener('visibilitychange', onVis);

  resize();
  start();

  return {
    setActive(enabled) {
      active = Boolean(enabled);
      canvas.style.opacity = active ? '1' : '0';
      if (active) start();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    setCamera(nextCam) {
      if (!nextCam) return;
      cam = {
        lng: Number.isFinite(nextCam.lng) ? nextCam.lng : cam.lng,
        lat: Number.isFinite(nextCam.lat) ? nextCam.lat : cam.lat,
        bearing: Number.isFinite(nextCam.bearing) ? nextCam.bearing : cam.bearing,
        pitch: Number.isFinite(nextCam.pitch) ? nextCam.pitch : cam.pitch,
        zoom: Number.isFinite(nextCam.zoom) ? nextCam.zoom : cam.zoom,
        projection: nextCam.projection || cam.projection,
      };
    },
    setCelestial(nextCel) {
      cel = nextCel || null;
    },
    dispose() {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
