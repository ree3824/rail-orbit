/**
 * Renders a crisp inline SVG elevation profile for a train's corridor
 * with the live position indicator dot along the route.
 */
export function renderElevationChart(train) {
  const pts = (train?.corridor || []).map((c, idx, arr) => ({
    t: arr.length > 1 ? idx / (arr.length - 1) : 0,
    e: Number.isFinite(c[2]) ? c[2] : 0,
  }));

  if (pts.length < 2) {
    return `<div class="empty-state" style="padding:12px 0">Live GPS feed — elevation sampled dynamically in 3D view.</div>`;
  }

  const W = 320;
  const H = 68;
  const padX = 6;
  const padY = 8;
  const elevs = pts.map((p) => p.e);
  const minE = Math.min(...elevs);
  const maxE = Math.max(...elevs);
  const span = Math.max(maxE - minE, 10);

  const sx = (t) => padX + t * (W - padX * 2);
  const sy = (e) => H - padY - ((e - minE) / span) * (H - padY * 2);

  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.t).toFixed(1)},${sy(p.e).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${sx(1).toFixed(1)},${H - 2} L${sx(0).toFixed(1)},${H - 2} Z`;

  const tNow = Math.max(0, Math.min(1, train.progress ?? 0));
  const eNow = Number.isFinite(train.elevationM) ? train.elevationM : minE;
  const dotX = sx(tNow).toFixed(1);
  const dotY = sy(eNow).toFixed(1);

  return `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Route elevation profile from ${Math.round(minE)} m to ${Math.round(maxE)} m">
      <defs>
        <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <path d="${areaPath}" fill="url(#elevFill)" />
      <path d="${linePath}" fill="none" stroke="#eab346" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <line data-elev-line x1="${dotX}" y1="${padY}" x2="${dotX}" y2="${H - 2}" stroke="rgba(255,255,255,0.28)" stroke-dasharray="2 2"/>
      <circle data-elev-dot cx="${dotX}" cy="${dotY}" r="4.2" fill="#f8fafc" stroke="#eab346" stroke-width="2.2"/>
    </svg>
  `;
}

export function updateElevationChartDot(container, train) {
  const pts = (train?.corridor || []).map((c, idx, arr) => ({
    t: arr.length > 1 ? idx / (arr.length - 1) : 0,
    e: Number.isFinite(c[2]) ? c[2] : 0,
  }));
  if (pts.length < 2) return;
  const dot = container.querySelector('[data-elev-dot]');
  const line = container.querySelector('[data-elev-line]');
  if (!dot || !line) return;

  const W = 320;
  const H = 68;
  const padX = 6;
  const padY = 8;
  const elevs = pts.map((p) => p.e);
  const minE = Math.min(...elevs);
  const maxE = Math.max(...elevs);
  const span = Math.max(maxE - minE, 10);

  const tNow = Math.max(0, Math.min(1, train.progress ?? 0));
  const eNow = Number.isFinite(train.elevationM) ? train.elevationM : minE;
  const dotX = (padX + tNow * (W - padX * 2)).toFixed(1);
  const dotY = (H - padY - ((eNow - minE) / span) * (H - padY * 2)).toFixed(1);

  dot.setAttribute('cx', dotX);
  dot.setAttribute('cy', dotY);
  line.setAttribute('x1', dotX);
  line.setAttribute('x2', dotX);
}
