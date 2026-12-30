/**
 * Deep-space astronomical backdrop rendered behind RailOrbit's 3D Earth globe:
 *   - Diagonal Milky Way galaxy band with golden core, dust lanes & blue spiral arms
 *   - Distant spiral & irregular galaxies (Andromeda M31, Triangulum M33, Whirlpool M51,
 *     Sombrero M104, Large & Small Magellanic Clouds)
 *   - Subtle rose-violet nebula clouds & 420 twinkling multi-temperature stars
 *   - Gentle orbital parallax linked to the globe camera lng/lat
 */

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

function drawSpiralGalaxy(ctx, x, y, rx, ry, rotRad, coreHex, armHex, alpha = 0.72) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotRad);

  // Outer soft halo
  ctx.save();
  ctx.scale(1, ry / rx);
  const halo = ctx.createRadialGradient(0, 0, rx * 0.04, 0, 0, rx * 1.15);
  halo.addColorStop(0, coreHex);
  halo.addColorStop(0.22, armHex);
  halo.addColorStop(0.58, 'rgba(99, 130, 210, 0.12)');
  halo.addColorStop(1, 'rgba(3, 6, 14, 0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Delicate twin spiral arms
  ctx.globalAlpha = alpha * 0.58;
  ctx.strokeStyle = armHex;
  for (let arm = 0; arm < 2; arm += 1) {
    ctx.beginPath();
    const baseA = arm * Math.PI;
    for (let s = 0; s <= 40; s += 1) {
      const f = s / 40;
      const theta = baseA + f * 3.1;
      const px = Math.cos(theta) * rx * f;
      const py = Math.sin(theta) * ry * f;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineWidth = Math.max(1.2, rx * 0.085);
    ctx.stroke();
  }

  // Bright starlike galactic nucleus
  ctx.globalAlpha = Math.min(1, alpha * 1.25);
  const core = ctx.createRadialGradient(0, 0, 0.5, 0, 0, Math.max(4, rx * 0.28));
  core.addColorStop(0, '#fff7dc');
  core.addColorStop(0.35, coreHex);
  core.addColorStop(1, 'rgba(255, 214, 153, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(4, rx * 0.28), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawNebulaCloud(ctx, x, y, r, innerColor, outerColor) {
  const g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.55, outerColor);
  g.addColorStop(1, 'rgba(3, 6, 14, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function createSpaceBackdrop(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setActive() {}, setParallax() {}, dispose() {} };

  const rng = mulberry32(20261230);
  const starPalette = ['#f8fafc', '#e0f2fe', '#dbeafe', '#fef3c7', '#fde68a', '#fed7aa'];
  const stars = Array.from({ length: 420 }, (_, i) => ({
    u: rng(),
    v: rng(),
    r: i < 8 ? 1.6 + rng() * 0.9 : 0.45 + Math.pow(rng(), 2.2) * 1.45,
    color: starPalette[Math.floor(rng() * starPalette.length)],
    phase: rng() * Math.PI * 2,
    speed: 0.7 + rng() * 1.8,
    spike: i < 7,
  }));

  // Dense micro-stars concentrated along the Milky Way diagonal band
  const mwStars = Array.from({ length: 340 }, () => {
    const along = rng();
    const spread = (rng() + rng() + rng() - 1.5) * 0.12; // Gaussian-like band
    return {
      u: along + spread * 0.55,
      v: 0.88 - along * 0.72 + spread,
      r: 0.35 + rng() * 0.85,
      alpha: 0.25 + rng() * 0.65,
      color: rng() > 0.38 ? '#dbeafe' : '#fde68a',
    };
  });

  // Distant catalog galaxies (normalized coords placed to frame Earth around the edges!)
  const galaxies = [
    { name: 'Andromeda (M31)', u: 0.14, v: 0.18, rx: 56, ry: 20, rot: -0.58, core: 'rgba(255,226,170,0.85)', arm: 'rgba(130,175,255,0.42)', alpha: 0.82 },
    { name: 'Triangulum (M33)', u: 0.86, v: 0.19, rx: 32, ry: 20, rot: 0.42, core: 'rgba(219,234,254,0.8)', arm: 'rgba(96,165,250,0.36)', alpha: 0.72 },
    { name: 'Whirlpool (M51)', u: 0.9, v: 0.72, rx: 28, ry: 18, rot: -0.28, core: 'rgba(254,240,138,0.8)', arm: 'rgba(167,139,250,0.35)', alpha: 0.68 },
    { name: 'Sombrero (M104)', u: 0.11, v: 0.78, rx: 38, ry: 8, rot: 0.18, core: 'rgba(255,237,200,0.9)', arm: 'rgba(210,190,255,0.3)', alpha: 0.74 },
    { name: 'LMC', u: 0.24, v: 0.86, rx: 36, ry: 22, rot: 0.35, core: 'rgba(186,230,253,0.45)', arm: 'rgba(125,211,252,0.2)', alpha: 0.65 },
    { name: 'SMC', u: 0.78, v: 0.85, rx: 22, ry: 14, rot: -0.45, core: 'rgba(196,181,253,0.38)', arm: 'rgba(125,211,252,0.16)', alpha: 0.6 },
  ];

  // Offscreen static backdrop layer (Milky Way + nebulae + distant galaxies) redrawn only on resize!
  const staticLayer = document.createElement('canvas');
  let width = 1;
  let height = 1;
  let dpr = 1;
  let shiftX = 0;
  let shiftY = 0;
  let active = true;
  let rafId = null;

  function buildStaticLayer() {
    staticLayer.width = Math.max(1, Math.floor(width * dpr));
    staticLayer.height = Math.max(1, Math.floor(height * dpr));
    const sctx = staticLayer.getContext('2d');
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep obsidian-indigo space gradient
    const bg = sctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.08, width * 0.5, height * 0.5, Math.max(width, height) * 0.78);
    bg.addColorStop(0, '#071121');
    bg.addColorStop(0.5, '#040812');
    bg.addColorStop(1, '#020409');
    sctx.fillStyle = bg;
    sctx.fillRect(0, 0, width, height);

    // Diagonal Milky Way galactic band sweeping across the deep sky
    sctx.save();
    sctx.translate(width * 0.5, height * 0.46);
    sctx.rotate(-0.56);
    const bandLen = Math.hypot(width, height) * 1.15;
    const bandH = Math.max(130, Math.min(width, height) * 0.3);
    const mwGrad = sctx.createLinearGradient(0, -bandH, 0, bandH);
    mwGrad.addColorStop(0, 'rgba(30, 58, 138, 0)');
    mwGrad.addColorStop(0.28, 'rgba(59, 130, 246, 0.11)');
    mwGrad.addColorStop(0.45, 'rgba(196, 181, 253, 0.18)');
    mwGrad.addColorStop(0.52, 'rgba(253, 230, 138, 0.22)');
    mwGrad.addColorStop(0.68, 'rgba(96, 165, 250, 0.11)');
    mwGrad.addColorStop(1, 'rgba(30, 58, 138, 0)');
    sctx.fillStyle = mwGrad;
    sctx.fillRect(-bandLen / 2, -bandH, bandLen, bandH * 2);

    // Warm golden galactic bulge glow
    drawNebulaCloud(sctx, -bandLen * 0.16, 0, bandH * 1.15, 'rgba(251, 191, 36, 0.18)', 'rgba(167, 139, 250, 0.08)');
    drawNebulaCloud(sctx, bandLen * 0.2, -12, bandH * 0.9, 'rgba(125, 211, 252, 0.14)', 'rgba(99, 102, 241, 0.06)');

    // Subtle dark Great Rift dust lane bisecting the Milky Way
    sctx.fillStyle = 'rgba(2, 5, 12, 0.32)';
    sctx.beginPath();
    sctx.ellipse(-bandLen * 0.08, 4, bandLen * 0.28, bandH * 0.11, 0.05, 0, Math.PI * 2);
    sctx.fill();
    sctx.restore();

    // Faint rose & indigo emission nebulae
    drawNebulaCloud(sctx, width * 0.2, height * 0.32, Math.min(width, height) * 0.22, 'rgba(244, 114, 182, 0.08)', 'rgba(79, 70, 229, 0.03)');
    drawNebulaCloud(sctx, width * 0.82, height * 0.44, Math.min(width, height) * 0.2, 'rgba(56, 189, 248, 0.08)', 'rgba(139, 92, 246, 0.03)');

    // Micro-star dust along the Milky Way band
    for (const ms of mwStars) {
      sctx.globalAlpha = ms.alpha;
      sctx.fillStyle = ms.color;
      sctx.beginPath();
      sctx.arc(ms.u * width, ms.v * height, ms.r, 0, Math.PI * 2);
      sctx.fill();
    }
    sctx.globalAlpha = 1;

    // Distant catalog galaxies (M31 Andromeda, M33 Triangulum, M51 Whirlpool, M104 Sombrero, LMC, SMC)
    const scaleF = Math.max(0.62, Math.min(1.15, Math.min(width, height) / 720));
    for (const g of galaxies) {
      drawSpiralGalaxy(sctx, g.u * width, g.v * height, g.rx * scaleF, g.ry * scaleF, g.rot, g.core, g.arm, g.alpha);
    }
  }

  function resize() {
    const rect = canvas.parentElement?.getBoundingClientRect();
    width = Math.max(1, rect?.width || window.innerWidth);
    height = Math.max(1, rect?.height || window.innerHeight);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    buildStaticLayer();
  }

  function renderFrame(nowMs) {
    if (!active || document.hidden) {
      rafId = null;
      return;
    }
    const t = nowMs / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(staticLayer, 0, 0, width, height);

    // Subtle galaxy labels (very faint luxury astronomy touch on desktop/wide screens)
    if (width >= 640) {
      ctx.font = 'italic 10px Inter, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.34)';
      ctx.textAlign = 'center';
      ctx.fillText('Milky Way', width * 0.28, height * 0.62);
      ctx.fillText('Andromeda (M31)', width * 0.14, height * 0.18 + 34);
      ctx.fillText('Triangulum (M33)', width * 0.86, height * 0.19 + 30);
    }

    // Twinkling multi-temperature stars with subtle orbital parallax
    const px = ((shiftX % 1) + 1) % 1;
    const py = ((shiftY % 1) + 1) % 1;
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      const sx = ((s.u + px * 0.08) % 1) * width;
      const sy = ((s.v + py * 0.04) % 1) * height;
      ctx.globalAlpha = 0.32 + tw * 0.68;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.spike && tw > 0.45) {
        const len = s.r * 3.8;
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = (tw - 0.35) * 0.45;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx + len, sy);
        ctx.moveTo(sx, sy - len);
        ctx.lineTo(sx, sy + len);
        ctx.stroke();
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
    setParallax(lngDeg, latDeg) {
      shiftX = -((lngDeg || 0) / 360);
      shiftY = (latDeg || 0) / 180;
    },
    dispose() {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
