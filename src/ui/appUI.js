import { icons } from './icons.js';
import { renderElevationChart, updateElevationChartDot } from './elevationChart.js';
import {
  compassLabel,
  formatCoords,
  formatDistance,
  formatDurationMinutes,
  formatSpeed,
  getSolarState,
} from '../services/geo.js';
import { formatTemperature, formatWind } from '../services/weather.js';
import { resolveRollingStockMeta } from '../scene3d/rollingStockMeta.js';

const REGIONS = [
  'All',
  'Live GPS',
  'India',
  'Local EMU',
  'MEMU / DEMU',
  'Passenger',
  'HSR / Express',
  'Japan',
  'USA',
  'Brazil',
  'Russia',
  'China',
  'Europe',
  'Australia / NZ',
  'International',
];

const BIOME_LABELS = {
  'indian-plains': 'Gangetic Plains',
  'tropical-coast': 'Tropical Coast & Ghats',
  alpine: 'Alpine / Himalayan Peaks',
  'japanese-urban': 'East Asian HSR Corridor',
  'european-hsr': 'European Countryside',
  'canyon-rockies': 'Rockies & Red Canyons',
  desert: 'Arid Desert / Outback',
  'nordic-boreal': 'Nordic Taiga / Boreal',
  'meghalaya-hills': 'Meghalaya Hills & Cloud Forest',
};

const INLINE_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" class="brand__logo" aria-hidden="true">
  <rect width="64" height="64" rx="16" fill="#0d131c" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>
  <circle cx="32" cy="32" r="21" stroke="#334155" stroke-width="2"/>
  <ellipse cx="32" cy="32" rx="21" ry="8.5" stroke="#eab346" stroke-width="2.2" transform="rotate(-24 32 32)"/>
  <path d="M23 23a9 9 0 0 1 18 0v14a5 5 0 0 1-5 5H28a5 5 0 0 1-5-5V23Z" fill="#f5f7fa"/>
  <rect x="26" y="21" width="12" height="9" rx="2" fill="#0d131c"/>
  <circle cx="28" cy="36" r="2" fill="#eab346"/>
  <circle cx="36" cy="36" r="2" fill="#eab346"/>
</svg>`;

export function createAppUI(root, handlers) {
  let state = {
    viewMode: 'globe',
    cameraMode: 'chase',
    unit: 'metric',
    basemap: 'radar',
    projectionMode: 'globe',
    filter: 'All',
    search: '',
    explorerOpen: window.innerWidth > 900,
    inspectorOpen: false,
    autoFollow: false,
    hourOverride: null,
    terrain: true,
    buildings: true,
    corridors: true,
    stations: true,
    liveStatus: 'Connecting live feeds…',
    liveCount: 0,
    showcaseCount: 0,
    trains: [],
    selectedId: null,
    renderedInspectorId: null,
  };

  root.innerHTML = `
    <div class="app-shell" id="app-shell" data-view="globe">
      <div class="stage" id="stage" data-view="globe">
        <section class="map-pane" aria-label="Interactive 3D Satellite Globe">
          <canvas id="starfield-canvas" aria-hidden="true"></canvas>
          <div id="map-container"></div>
          <div class="celestial-hud" id="celestial-hud" role="toolbar" aria-label="Live Sun, Moon, and Night Shadow Status">
            <button type="button" class="celestial-chip" id="celestial-sun-btn" title="Rotate Earth to view the live Sun in deep space (coordinates show current subsolar noon point)">
              <span class="celestial-icon celestial-icon--sun">☀</span>
              <span class="mono" id="celestial-sun-text">Sun Live…</span>
            </button>
            <button type="button" class="celestial-chip" id="celestial-moon-btn" title="Rotate Earth to view the live Moon phase in deep space">
              <span class="celestial-icon celestial-icon--moon">☾</span>
              <span class="mono" id="celestial-moon-text">Moon Live…</span>
            </button>
            <button type="button" class="celestial-chip is-on" id="celestial-night-btn" title="Toggle live Day / Night shadow">
              <span class="mini-toggle__dot"></span><span>Day/Night</span>
            </button>
          </div>
        </section>

        <section class="scene-pane" aria-label="Interactive 3D Train and Surroundings Viewer">
          <div id="scene-container"></div>

          <div class="scene-hud-top">
            <div class="scene-badge-card" id="scene-badge">
              <div class="scene-badge-card__title">Select a train to inspect in 3D</div>
              <div class="scene-badge-card__sub">Real satellite imagery + AWS DEM terrain</div>
            </div>
          </div>

          <div class="scene-dock" id="scene-dock">
            <div class="scene-loading-pill is-hidden" id="scene-loading-pill">
              <span class="spinner"></span>
              <span id="scene-loading-text">Streaming satellite &amp; DEM terrain…</span>
            </div>

            <div class="interior-hud-bar is-hidden" id="interior-hud-bar" role="toolbar" aria-label="Interior Window Look Controls">
              <button type="button" class="cam-btn" data-look="left" id="look-left-btn">← Left Window</button>
              <button type="button" class="cam-btn is-active" data-look="forward" id="look-fwd-btn">Forward</button>
              <button type="button" class="cam-btn" data-look="right" id="look-right-btn">Right Window →</button>
              <select id="coach-select" class="interior-select" aria-label="Choose passenger coach"></select>
              <span class="interior-hud-hint hide-sm">Drag or A/D</span>
            </div>

            <div class="scene-hud-bottom" role="toolbar" aria-label="3D Camera Controls">
              <button type="button" class="cam-btn is-active" data-cam="chase" id="cam-chase" title="Chase view (1)">Chase</button>
              <button type="button" class="cam-btn" data-cam="cab" id="cam-cab" title="Pilot Room cockpit (2)">Pilot Room</button>
              <button type="button" class="cam-btn" data-cam="coach" id="cam-coach" title="Inside coach seat (3)">Coach Seat</button>
              <button type="button" class="cam-btn" data-cam="bogie" id="cam-bogie" title="Articulated bogie close-up (4)">Bogie</button>
              <button type="button" class="cam-btn" data-cam="side" id="cam-side" title="Trackside pass-by (5)">Trackside</button>
              <button type="button" class="cam-btn" data-cam="orbit" id="cam-orbit" title="Free orbit camera (6)">Orbit</button>
              <button type="button" class="cam-btn" data-cam="aerial" id="cam-aerial" title="Aerial overview (7)">Aerial</button>
              <span class="topbar-divider"></span>
              <button type="button" class="solar-pill-btn" id="station-toggle-btn" title="Pull into / depart railway station platform (S)">
                Station
              </button>
              <button type="button" class="solar-pill-btn" id="day-preset-btn" title="Set bright crisp daylight">
                Day
              </button>
              <button type="button" class="solar-pill-btn is-live" id="wx-cycle-btn" title="3D Weather: Live matches real location weather (click to preview Rain / Fog / Snow / Clear)">
                WX: Live
              </button>
              <label class="scene-slider-wrap" for="solar-slider">
                ${icons.sun(13)}
                <input id="solar-slider" type="range" min="0" max="24" step="0.5" value="12" aria-label="Time of day lighting override" />
              </label>
              <button type="button" class="solar-pill-btn is-live" id="solar-auto-btn" title="Click to match real local time at train">
                <span class="mono" id="solar-label">Live</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      <!-- Top Floating Navigation -->
      <header class="topbar">
        <div class="topbar-group">
          <button type="button" class="icon-btn" id="toggle-explorer-btn" title="Toggle Global Trains list" aria-label="Toggle train explorer">
            ${icons.sidebar(16)}
          </button>
          <div class="brand">
            ${INLINE_LOGO}
            <div class="brand__text">
              <h1 class="brand__title">RailOrbit</h1>
              <span class="brand__sub">Global 3D Rail Tracker</span>
            </div>
          </div>
          <span class="topbar-divider"></span>
          <div class="live-summary" id="live-summary" title="Live open rail feed status">
            <span class="live-dot live-dot--pulse"></span>
            <span id="live-summary-text">Loading feeds…</span>
          </div>
        </div>

        <div class="topbar-group">
          <nav class="segmented" aria-label="View Mode">
            <button type="button" class="segmented__btn is-active" data-view-btn="globe" id="view-globe">
              ${icons.globe(14)}<span>Map</span>
            </button>
            <button type="button" class="segmented__btn" data-view-btn="split" id="view-split">
              ${icons.split(14)}<span class="hide-sm">Split</span>
            </button>
            <button type="button" class="segmented__btn" data-view-btn="3d" id="view-3d">
              ${icons.cube(14)}<span>3D<span class="hide-sm"> Visual</span></span>
            </button>
          </nav>

          <span class="topbar-divider"></span>

          <button type="button" class="icon-btn" id="toggle-inspector-btn" title="Toggle train details drawer" aria-label="Toggle train details">
            ${icons.info(15)}
          </button>
          <button type="button" class="icon-btn" id="unit-toggle-btn" title="Switch km/h or mph">
            <span class="mono" id="unit-label">km/h</span>
          </button>
          <button type="button" class="icon-btn" id="reset-globe-btn" title="Reset global view" aria-label="Reset global view">
            ${icons.target(15)}
          </button>
          <button type="button" class="icon-btn" id="share-btn" title="Copy shareable link" aria-label="Share link">
            ${icons.share(14)}
          </button>
          <button type="button" class="icon-btn" id="about-btn" title="Open data sources & contributor guide" aria-label="Open data sources">
            ${icons.code(15)}
          </button>
        </div>
      </header>

      <!-- Left Explorer Drawer -->
      <aside class="drawer drawer--left" id="explorer-drawer" aria-label="Global Trains Explorer">
        <div class="drawer__header">
          <h2 class="drawer__title">Global Trains</h2>
          <button type="button" class="icon-btn" id="close-explorer-btn" aria-label="Collapse explorer">
            ${icons.close(14)}
          </button>
        </div>

        <div class="drawer__body">
          <div class="search-box">
            ${icons.search(14)}
            <input
              type="search"
              id="train-search-input"
              placeholder="Search train, #, city, station, country…"
              autocomplete="off"
              aria-label="Search trains"
            />
            <button type="button" class="search-clear" id="search-clear-btn" aria-label="Clear search" style="display:none">
              ${icons.close(12)}
            </button>
          </div>

          <div class="filter-row" id="filter-chips" role="tablist" aria-label="Region filters">
            ${REGIONS.map(
              (r) =>
                `<button type="button" class="chip${r === 'All' ? ' is-active' : ''}" data-filter="${r}" role="tab">${r}</button>`,
            ).join('')}
          </div>

          <div class="feed-bar">
            <span id="feed-status-text">Connecting open feeds…</span>
            <button type="button" class="icon-btn" id="refresh-feeds-btn" title="Refresh live GPS feeds" style="height:26px;min-width:26px;padding:0 6px">
              ${icons.refresh(13)}
            </button>
          </div>

          <div class="train-list" id="train-list" role="list"></div>
        </div>

        <div class="explorer-footer">
          <div class="section-label">Map Style</div>
          <div class="basemap-grid" role="group" aria-label="Basemap switcher">
            <button type="button" class="basemap-btn is-active" data-basemap="radar">Radar</button>
            <button type="button" class="basemap-btn" data-basemap="relief">Relief</button>
            <button type="button" class="basemap-btn" data-basemap="roadmap">Map</button>
            <button type="button" class="basemap-btn" data-basemap="osm">OSM</button>
            <button type="button" class="basemap-btn" data-basemap="satellite">Sat</button>
          </div>

          <div class="toggle-grid">
            <button type="button" class="mini-toggle is-on" data-projection="globe" id="projection-toggle-btn">
              <span class="mini-toggle__dot"></span><span id="projection-label">3D Globe</span>
            </button>
            <button type="button" class="mini-toggle is-on" data-layer="terrain">
              <span class="mini-toggle__dot"></span>3D Terrain
            </button>
            <button type="button" class="mini-toggle is-on" data-layer="buildings">
              <span class="mini-toggle__dot"></span>3D Buildings
            </button>
            <button type="button" class="mini-toggle is-on" data-layer="corridors">
              <span class="mini-toggle__dot"></span>Routes
            </button>
            <button type="button" class="mini-toggle is-on" data-layer="stations">
              <span class="mini-toggle__dot"></span>Stations
            </button>
          </div>
        </div>
      </aside>

      <!-- Right Train Inspector Drawer -->
      <aside class="drawer drawer--right is-collapsed" id="inspector-drawer" aria-label="Train Telemetry and Details">
        <div class="drawer__header">
          <h2 class="drawer__title">Train Details</h2>
          <button type="button" class="icon-btn" id="close-inspector-btn" aria-label="Close train details">
            ${icons.close(14)}
          </button>
        </div>
        <div class="drawer__body" id="inspector-body"></div>
      </aside>

      <div class="stage-coord-bar" id="coord-bar"></div>

      <!-- Open Data Modal -->
      <div class="modal-backdrop is-hidden" id="about-modal" role="dialog" aria-modal="true" aria-labelledby="about-modal-title">
        <div class="modal">
          <div class="modal__header">
            <h2 class="modal__title" id="about-modal-title">Open Data &amp; Architecture</h2>
            <button type="button" class="icon-btn" id="close-modal-btn" aria-label="Close modal">${icons.close(16)}</button>
          </div>
          <p>
            <strong>RailOrbit</strong> is an open-source, strictly keyless global 3D train tracking platform built with
            <code>MapLibre GL JS</code> and <code>Three.js</code>. No API keys or sign-ups are required.
          </p>

          <h3>Live &amp; Global Data Sources</h3>
          <ul>
            <li><strong>Finland Live GPS (CC BY 4.0)</strong>: Fintraffic / Digitraffic real-time GeoJSON (<code>rata.digitraffic.fi</code> — full live feed up to 250 trains).</li>
            <li><strong>Norway Live GPS (NLOD 2.0)</strong>: Entur open SIRI-VM real-time XML across Vy (<code>VYG</code>), SJ Nord (<code>SJN</code>), and Go-Ahead Nordic (<code>GOA</code>).</li>
            <li><strong>North America Live GPS</strong>: Amtraker v3 (Amtrak, Brightline, VIA Rail — up to 250 active trains) + MassDOT <strong>MBTA v3</strong> Boston Commuter Rail &amp; Subway/Light Rail.</li>
            <li><strong>India &amp; Global Timetable Atlas (200+ corridors)</strong>: Indian Railways suburban <strong>Local EMU</strong> (Mumbai, Kolkata, Chennai, Hyderabad MMTS, Delhi, Pune), <strong>MEMU / DEMU</strong>, Ordinary <strong>Passenger</strong> &amp; Heritage Mountain trains across all 18 zones — plus Japan, USA, Brazil, Russia, China, Europe, Australia, New Zealand, Asia, Middle East, Africa, and Americas — transparently labeled by category / <code>SCHEDULE</code>.</li>
            <li><strong>Why not every train on Earth live?</strong> National railway backends (Indian Railways NTES, China 12306, JR, RZD, SNCF, DB, Network Rail) require private API keys or backend servers. RailOrbit stays strictly client-side and keyless, clearly distinguishing real <strong>Live GPS</strong> trains from schedule-interpolated routes.</li>
          </ul>

          <h3>Keyless Satellite, Weather &amp; 3D Stack</h3>
          <ul>
            <li><strong>Radar / Satellite / Relief Maps</strong>: Esri World Imagery, Topo &amp; Street maps + offline-bundled Natural Earth borders (<code>world-atlas</code>).</li>
            <li><strong>3D Elevation DEM</strong>: AWS Open Data / Mapzen Terrarium tiles (decoded live for MapLibre 3D terrain &amp; Three.js surroundings).</li>
            <li><strong>3D OSM Buildings</strong>: OpenFreeMap vector planet tiles (<code>fill-extrusion</code> at zoom 14+).</li>
            <li><strong>Live Local Weather</strong>: Open-Meteo keyless API for real-time ambient temperature, feels-like, humidity, and wind at each train's coordinates.</li>
          </ul>

          <h3>Contribute Any Country Adapter</h3>
          <pre class="code-block">export const myRailAdapter = {
  id: 'country-rail',
  name: 'National Rail Live Feed',
  region: 'Europe',
  async fetchTrains() {
    // Return normalized [{ id, name, lat, lon, speedKmh, stops, corridor, ... }]
  }
};</pre>
        </div>
      </div>

      <div class="toast" id="toast" role="status" aria-live="polite"></div>
    </div>
  `;

  const $ = (id) => root.querySelector(`#${id}`);
  const appShell = $('app-shell');
  const stage = $('stage');
  const explorerDrawer = $('explorer-drawer');
  const inspectorDrawer = $('inspector-drawer');
  const inspectorBody = $('inspector-body');
  const trainListEl = $('train-list');
  const searchInput = $('train-search-input');
  const searchClear = $('search-clear-btn');
  const liveSummaryText = $('live-summary-text');
  const feedStatusText = $('feed-status-text');
  const sceneBadge = $('scene-badge');
  const sceneLoadingPill = $('scene-loading-pill');
  const sceneLoadingText = $('scene-loading-text');
  const interiorBar = $('interior-hud-bar');
  const coachSelect = $('coach-select');
  const solarSlider = $('solar-slider');
  const solarLabel = $('solar-label');
  const solarAutoBtn = $('solar-auto-btn');
  const coordBar = $('coord-bar');
  const modal = $('about-modal');
  const toastEl = $('toast');

  let toastTimer = null;
  let pillTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2500);
  }

  function applyLayoutClasses() {
    appShell.dataset.view = state.viewMode;
    stage.dataset.view = state.viewMode;
    explorerDrawer.classList.toggle('is-collapsed', !state.explorerOpen);
    inspectorDrawer.classList.toggle('is-collapsed', !state.inspectorOpen);
    appShell.classList.toggle('has-explorer', state.explorerOpen && state.viewMode !== '3d');
    appShell.classList.toggle('has-inspector', state.inspectorOpen && state.viewMode !== '3d');
    stage.classList.toggle('has-left-drawer', state.explorerOpen);

    $('toggle-explorer-btn').classList.toggle('is-active', state.explorerOpen);
    $('toggle-inspector-btn').classList.toggle('is-active', state.inspectorOpen);

    root.querySelectorAll('[data-view-btn]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.viewBtn === state.viewMode);
    });
    root.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.cam === state.cameraMode);
    });
    root.querySelectorAll('[data-basemap]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.basemap === state.basemap);
    });
    syncInteriorBar();
  }

  function syncInteriorBar() {
    const isInterior = state.cameraMode === 'cab' || state.cameraMode === 'coach';
    interiorBar.classList.toggle('is-hidden', !isInterior);
    coachSelect.style.display = state.cameraMode === 'coach' ? 'inline-block' : 'none';
  }

  let visibleListLimit = 80;

  function getFilteredTrains() {
    const q = state.search.trim().toLowerCase();
    const f = state.filter;
    return state.trains.filter((t) => {
      const cat = (t.category || '').toLowerCase();
      const ctry = (t.country || '').toLowerCase();
      const nameL = (t.name || '').toLowerCase();
      if (f === 'Live GPS' && t.sourceType !== 'live') return false;
      else if (f === 'International' && t.scope !== 'International') return false;
      else if (f === 'Local EMU' && !cat.includes('local') && !cat.includes('commuter') && !nameL.includes('local') && !nameL.includes('mmts')) return false;
      else if (f === 'MEMU / DEMU' && !cat.includes('memu') && !cat.includes('demu') && !nameL.includes('memu') && !nameL.includes('demu')) return false;
      else if (f === 'Passenger' && !cat.includes('passenger') && !cat.includes('mountain') && !nameL.includes('passenger')) return false;
      else if (f === 'HSR / Express' && !cat.includes('hsr') && !cat.includes('express') && !cat.includes('sleeper') && t.modelType !== 'highspeed-aerodynamic') return false;
      else if (f === 'Japan' && ctry !== 'japan') return false;
      else if (f === 'USA' && !ctry.includes('united states') && !ctry.includes('usa')) return false;
      else if (f === 'Brazil' && ctry !== 'brazil') return false;
      else if (f === 'Russia' && ctry !== 'russia') return false;
      else if (f === 'China' && ctry !== 'china') return false;
      else if (f === 'Australia / NZ' && ctry !== 'australia' && ctry !== 'new zealand') return false;
      else if ((f === 'India' || f === 'Europe') && t.region !== f) return false;

      if (!q) return true;
      const hay = [
        t.name,
        t.number,
        t.operator,
        t.country,
        t.region,
        t.category,
        t.origName,
        t.destName,
        ...(t.stops || []).map((s) => `${s.name} ${s.code} ${s.city || ''}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  function renderTrainList() {
    const filtered = getFilteredTrains();
    if (!filtered.length) {
      trainListEl.innerHTML = `<div class="empty-state">No trains match your filter.</div>`;
      return;
    }

    const shown = filtered.slice(0, visibleListLimit);
    const remaining = filtered.length - shown.length;
    const countBanner = `<div class="list-count mono" style="font-size:10px;color:#94a3b8;padding:0 2px 6px;">Showing ${shown.length} of ${filtered.length} trains</div>`;
    const loadMoreBtn =
      remaining > 0
        ? `<button type="button" class="chip" id="load-more-trains-btn" style="width:100%;justify-content:center;margin-top:8px;padding:8px;">Load more (${remaining} remaining)</button>`
        : '';

    trainListEl.innerHTML =
      countBanner +
      shown
        .map((t) => {
          const origin = t.stops?.[0]?.name || t.origName || t.country;
          const dest = t.stops?.[t.stops.length - 1]?.name || t.destName || '';
          const routeStr = dest && dest !== origin ? `${origin} → ${dest}` : origin;
          const isSel = t.id === state.selectedId;
          const badgeClass = t.sourceType === 'live' ? 'badge--live' : 'badge--schedule';
          const badgeText = t.sourceType === 'live' ? 'Live' : t.category || 'Sched';

          return `
            <button type="button" class="train-card${isSel ? ' is-selected' : ''}" data-train-id="${t.id}" role="listitem">
              <div class="train-card__top">
                <div class="train-card__name">
                  <span class="train-card__swatch" style="background:${t.accentColor || '#eab346'}"></span>
                  <span>${t.name}</span>
                </div>
                <span class="badge ${badgeClass}">${badgeText}</span>
              </div>
              <div class="train-card__route">${routeStr}</div>
              <div class="train-card__meta">
                <span class="mono">${t.number} · ${t.country}</span>
                <span class="mono">${formatSpeed(t.speedKmh || 0, state.unit)}</span>
              </div>
            </button>
          `;
        })
        .join('') +
      loadMoreBtn;

    trainListEl.querySelectorAll('[data-train-id]').forEach((card) => {
      card.addEventListener('click', () => handlers.onSelectTrain(card.dataset.trainId));
    });
    trainListEl.querySelector('#load-more-trains-btn')?.addEventListener('click', () => {
      visibleListLimit += 100;
      renderTrainList();
    });
  }

  function computeTelemetryFields(train) {
    const stops = train.stops || [];
    const dest = stops[stops.length - 1] || { name: train.destName || 'Destination' };
    const pct = Math.max(2, Math.min(98, Math.round((train.progress ?? 0) * 100)));
    const solar = getSolarState(train.lat || 0, train.lon || 0, new Date(), state.hourOverride);
    const elevLabel = Number.isFinite(train.elevationM) ? `${Math.round(train.elevationM)} m` : '—';
    const nextStop =
      train.nextStopIndex !== undefined && stops[train.nextStopIndex]
        ? stops[train.nextStopIndex].name
        : stops.find((s) => !s.passed)?.name || dest.name;
    const etaStr =
      train.etaRemainingMinutes !== undefined
        ? formatDurationMinutes(train.etaRemainingMinutes)
        : 'Live ETA';
    const distStr =
      train.totalDistanceKm > 1
        ? `${formatDistance(train.distanceCoveredKm || 0, state.unit)} / ${formatDistance(train.totalDistanceKm, state.unit)}`
        : 'Live GPS Tracking';
    const gradeStr = `Grade ${(train.gradePct || 0) >= 0 ? '+' : ''}${(train.gradePct || 0).toFixed(2)}%`;

    const w = train.weather;
    const tempVal = w ? formatTemperature(w.tempC, state.unit) : '—';
    const tempSub = w
      ? `${Number.isFinite(w.feelsLikeC) ? `Feels ${formatTemperature(w.feelsLikeC, state.unit)} · ` : ''}${w.condition}`
      : train.weatherStatus === 'unavailable'
        ? 'Weather unavailable'
        : 'Loading weather…';
    const windVal = w ? formatWind(w.windKmh, w.windDirDeg, state.unit) : '—';
    const windSub = w && Number.isFinite(w.humidityPct)
      ? `Humidity ${Math.round(w.humidityPct)}%`
      : train.weatherStatus === 'unavailable'
        ? 'Feed offline'
        : 'Live surface wind';

    const speedDisplayVal = state.stationActive ? 0 : train.speedKmh || 0;
    const speedStr = formatSpeed(speedDisplayVal, state.unit);
    const speedSub = state.stationActive ? 'At Station' : `Max ${formatSpeed(train.maxKmh || 160, state.unit)}`;

    return { pct, solar, elevLabel, nextStop, etaStr, distStr, gradeStr, tempVal, tempSub, windVal, windSub, speedStr, speedSub };
  }

  function renderInspectorFull(train) {
    if (!train) {
      state.renderedInspectorId = null;
      inspectorBody.innerHTML = `<div class="empty-state">Pick any train from the globe or explorer to view full route telemetry and launch the 3D view.</div>`;
      return;
    }

    state.renderedInspectorId = train.id;
    const stops = train.stops || [];
    const origin = stops[0] || { code: 'ORG', name: train.origName || 'Origin', time: '—' };
    const dest = stops[stops.length - 1] || { code: 'DST', name: train.destName || 'Destination', time: '—' };
    const { pct, solar, elevLabel, nextStop, etaStr, distStr, gradeStr, tempVal, tempSub, windVal, windSub, speedStr, speedSub } =
      computeTelemetryFields(train);
    const stockMeta = train.stockMeta || resolveRollingStockMeta(train);
    train.stockMeta = stockMeta;

    inspectorBody.innerHTML = `
      <div class="inspector-hero">
        <div class="inspector-badges">
          <span class="badge ${train.sourceType === 'live' ? 'badge--live' : 'badge--schedule'}">
            ${train.sourceType === 'live' ? 'LIVE GPS' : 'SCHEDULE'}
          </span>
          <span class="badge ${train.scope === 'International' ? 'badge--intl' : 'badge--natl'}">${train.scope}</span>
          ${train.delayMinutes > 0 ? `<span class="badge badge--delayed">+${train.delayMinutes}m delay</span>` : ''}
        </div>
        <h3 class="inspector-title">${train.name}</h3>
        <div class="inspector-subtitle">${train.operator} · <span class="mono">${train.number}</span> · ${train.country}</div>

        <div class="inspector-actions">
          <button type="button" class="btn-primary" id="watch-3d-btn">
            ${icons.cube(15)}<span data-live="watch-label">${state.viewMode === '3d' ? 'Back to Globe' : 'Watch 3D Visual'}</span>
          </button>
          <button type="button" class="btn-secondary" id="fit-route-btn" title="Fit origin to destination on globe">
            ${icons.route(15)}
          </button>
          <button type="button" class="btn-secondary${state.autoFollow ? ' is-active' : ''}" id="follow-train-btn" title="Auto-follow train on satellite globe">
            ${icons.target(15)}
          </button>
        </div>
      </div>

      <div class="journey-box">
        <div class="journey-ends">
          <div class="journey-end">
            <span class="journey-end__code">${origin.code}</span>
            <span class="journey-end__city">${origin.name}</span>
            <span class="journey-end__time">${origin.time || '—'}</span>
          </div>
          <span style="color:var(--text-muted)">${icons.arrowRight(14)}</span>
          <div class="journey-end journey-end--dest">
            <span class="journey-end__code">${dest.code}</span>
            <span class="journey-end__city">${dest.name}</span>
            <span class="journey-end__time">${dest.time || '—'}</span>
          </div>
        </div>
        <div class="progress-track" aria-label="Journey progress">
          <div class="progress-fill" data-live="progress-bar" style="width:${pct}%"></div>
          <span class="progress-head" data-live="progress-dot" style="left:${pct}%"></span>
        </div>
        <div class="journey-stats">
          <span>Next: <strong data-live="next-stop">${nextStop}</strong></span>
          <span class="mono" data-live="pct-eta">${pct}% · ${etaStr}</span>
        </div>
        <div class="journey-stats" style="color:var(--text-muted);font-size:10.5px">
          <span>${train.statusText || train.sourceLabel}</span>
          <span class="mono" data-live="dist">${distStr}</span>
        </div>
      </div>

      <div class="telemetry-grid">
        <div class="stat-cell">
          <span class="stat-cell__label">Speed</span>
          <span class="stat-cell__value" data-live="speed">${speedStr}</span>
          <span class="stat-cell__sub" data-live="speed-sub">${speedSub}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-cell__label">Elevation</span>
          <span class="stat-cell__value" data-live="elev">${elevLabel}</span>
          <span class="stat-cell__sub" data-live="grade">${gradeStr}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-cell__label">Heading</span>
          <span class="stat-cell__value" data-live="heading">${Math.round(train.headingDeg || 0)}° ${compassLabel(train.headingDeg || 0)}</span>
          <span class="stat-cell__sub" data-live="clock">Local ${solar.localClock}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-cell__label">Position (Lat/Lon)</span>
          <span class="stat-cell__value" style="font-size:11.5px" data-live="pos">${formatCoords(train.lat || 0, train.lon || 0)}</span>
          <span class="stat-cell__sub">${BIOME_LABELS[train.biome] || 'Rail Corridor'}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-cell__label">Temperature</span>
          <span class="stat-cell__value" data-live="temp">${tempVal}</span>
          <span class="stat-cell__sub" data-live="temp-sub">${tempSub}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-cell__label">Wind</span>
          <span class="stat-cell__value" style="font-size:13px" data-live="wind">${windVal}</span>
          <span class="stat-cell__sub" data-live="wind-sub">${windSub}</span>
        </div>
      </div>

      <div class="consist-card" data-live="consist-wrap">
        <div class="consist-card__meta">
          <span class="consist-card__loco">${train.stockMeta ? `${train.stockMeta.locoClass} · ${train.stockMeta.locoRoadNo}` : train.rollingStock || 'Locomotive'}</span>
          <span class="mono" style="font-size:9.5px;color:var(--text-muted)">${train.stockMeta?.isTypicalSpec === false ? 'LIVE UNIT' : 'CLASS SPEC'}</span>
        </div>
        <div class="consist-card__meta" style="font-size:10.5px">
          <span>${train.stockMeta?.bogieType || 'Articulated Disc-Brake Bogie'}</span>
          <span class="mono">${train.stockMeta?.wheelConfig || ''}</span>
        </div>
        ${
          train.stockMeta?.coaches?.length
            ? `<div class="consist-strip">${train.stockMeta.coaches
                .map(
                  (c) =>
                    `<button type="button" class="consist-chip${c.isLead ? ' is-loco' : ''}" data-car-idx="${c.index}" data-is-lead="${c.isLead}" data-is-tail="${c.isTail}" title="${c.code} · ${c.clsLabel} (${c.detail})">${c.code}</button>`,
                )
                .join('')}</div>`
            : ''
        }
      </div>

      <div class="chart-box">
        <div class="chart-box__head">
          <span>Elevation Profile</span>
          <span class="mono" data-live="elev-head">${elevLabel} live</span>
        </div>
        <div data-live="chart-wrap">${renderElevationChart(train)}</div>
      </div>

      <p class="route-note">${train.description || ''}</p>

      <div>
        <div class="section-label" style="margin-bottom:6px">Route Stops (${stops.length})</div>
        <div class="stops-list">
          ${stops
            .map((s, idx) => {
              const isNext = train.nextStopIndex === idx || (!s.passed && stops[idx - 1]?.passed);
              return `
                <button type="button" class="stop-row${s.passed ? ' is-passed' : ''}${isNext ? ' is-next' : ''}" data-stop-lon="${s.lon}" data-stop-lat="${s.lat}">
                  <span class="stop-rail"><span class="stop-node"></span></span>
                  <span class="stop-info">
                    <span class="stop-name">${s.name}</span>
                    <span class="stop-meta">${s.code}${s.city ? ` · ${s.city}` : ''}${s.elevM ? ` · ${Math.round(s.elevM)} m` : ''}</span>
                  </span>
                  <span class="stop-time">${s.time || '—'}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      <div>
        <div class="section-label" style="margin-bottom:6px">Rolling Stock &amp; Track Specs</div>
        <div class="specs-list">
          <div class="spec-item"><span class="spec-item__k">Locomotive</span><span class="spec-item__v">${train.stockMeta ? `${train.stockMeta.locoClass} #${train.stockMeta.locoRoadNo}` : train.rollingStock || '—'}</span></div>
          <div class="spec-item"><span class="spec-item__k">Bogie</span><span class="spec-item__v">${train.stockMeta?.bogieType || '—'}</span></div>
          <div class="spec-item"><span class="spec-item__k">Shed / Depot</span><span class="spec-item__v">${train.stockMeta?.shedCode || '—'}</span></div>
          <div class="spec-item"><span class="spec-item__k">Power</span><span class="spec-item__v">${train.stockMeta?.powerSpec || train.traction || '—'}</span></div>
          <div class="spec-item"><span class="spec-item__k">Builder</span><span class="spec-item__v">${train.manufacturer || '—'}</span></div>
          <div class="spec-item"><span class="spec-item__k">Gauge</span><span class="spec-item__v">${train.gauge || '—'}</span></div>
          <div class="spec-item"><span class="spec-item__k">Length</span><span class="spec-item__v">${train.lengthM ? `${train.lengthM} m` : '—'}</span></div>
          <div class="spec-item"><span class="spec-item__k">Capacity</span><span class="spec-item__v">${train.capacity ? `${train.capacity.toLocaleString()} pax` : '—'}</span></div>
        </div>
      </div>
    `;

    inspectorBody.querySelector('#watch-3d-btn')?.addEventListener('click', () => {
      handlers.onViewModeChange(state.viewMode === '3d' ? 'globe' : '3d');
    });
    inspectorBody.querySelector('#fit-route-btn')?.addEventListener('click', () => {
      if (state.viewMode === '3d') handlers.onViewModeChange('split');
      handlers.onFitRoute(train);
    });
    inspectorBody.querySelector('#follow-train-btn')?.addEventListener('click', () => {
      handlers.onToggleAutoFollow();
    });
    inspectorBody.querySelectorAll('[data-car-idx]').forEach((chip) => {
      chip.addEventListener('click', () => {
        handlers.onJumpToCar?.(
          Number(chip.dataset.carIdx),
          chip.dataset.isLead === 'true',
          chip.dataset.isTail === 'true',
        );
      });
    });
    inspectorBody.querySelectorAll('[data-stop-lon]').forEach((row) => {
      row.addEventListener('click', () => {
        const lon = Number(row.dataset.stopLon);
        const lat = Number(row.dataset.stopLat);
        if (state.viewMode === '3d') handlers.onViewModeChange('split');
        handlers.onFlyToStation(lat, lon);
      });
    });
  }

  /**
   * Zero-flicker in-place telemetry updater (keeps scroll, hover & CSS transitions silky smooth!)
   */
  function patchInspectorInPlace(train) {
    if (!train || state.renderedInspectorId !== train.id) {
      renderInspectorFull(train);
      return;
    }
    const { pct, solar, elevLabel, nextStop, etaStr, distStr, gradeStr, tempVal, tempSub, windVal, windSub, speedStr, speedSub } =
      computeTelemetryFields(train);
    const setText = (sel, txt) => {
      const el = inspectorBody.querySelector(`[data-live="${sel}"]`);
      if (el && el.textContent !== txt) el.textContent = txt;
    };
    setText('speed', speedStr);
    setText('speed-sub', speedSub);
    setText('elev', elevLabel);
    setText('elev-head', `${elevLabel} live`);
    setText('grade', gradeStr);
    setText('heading', `${Math.round(train.headingDeg || 0)}° ${compassLabel(train.headingDeg || 0)}`);
    setText('clock', `Local ${solar.localClock}`);
    setText('pos', formatCoords(train.lat || 0, train.lon || 0));
    setText('temp', tempVal);
    setText('temp-sub', tempSub);
    setText('wind', windVal);
    setText('wind-sub', windSub);
    setText('next-stop', nextStop);
    setText('pct-eta', `${pct}% · ${etaStr}`);
    setText('dist', distStr);
    setText('watch-label', state.viewMode === '3d' ? 'Back to Globe' : 'Watch 3D Visual');

    const pBar = inspectorBody.querySelector('[data-live="progress-bar"]');
    const pDot = inspectorBody.querySelector('[data-live="progress-dot"]');
    if (pBar) pBar.style.width = `${pct}%`;
    if (pDot) pDot.style.left = `${pct}%`;

    const chart = inspectorBody.querySelector('[data-live="chart-wrap"]');
    if (chart) updateElevationChartDot(chart, train);
  }

  function renderSceneBadge(train) {
    if (!train) return;
    const solar = getSolarState(train.lat || 0, train.lon || 0, new Date(), state.hourOverride);
    const speedDisplay = state.stationActive
      ? `${formatSpeed(0, state.unit)} · At Station`
      : formatSpeed(train.speedKmh || 0, state.unit);
    const w = train.weather;
    const weatherChunk = w
      ? `<span>${formatTemperature(w.tempC, state.unit)} ${w.condition}</span><span>·</span><span>Wind ${formatWind(w.windKmh, w.windDirDeg, state.unit)}</span>`
      : train.weatherStatus === 'unavailable'
        ? `<span>Weather unavailable</span>`
        : `<span>Weather loading…</span>`;
    const locoChunk = train.stockMeta
      ? `<div class="scene-badge-card__sub" style="color:var(--text-primary);opacity:0.88"><span>Loco: <strong>${train.stockMeta.locoClass} · ${train.stockMeta.locoRoadNo}</strong></span><span>·</span><span>${train.stockMeta.wheelConfig}</span><span>·</span><span>${train.stockMeta.coaches.length} Cars</span></div>`
      : '';
    sceneBadge.innerHTML = `
      <div class="scene-badge-card__title">${train.name} <span class="mono" style="color:var(--accent-soft);font-size:12px">${train.number}</span></div>
      <div class="scene-badge-card__sub">
        <span>${BIOME_LABELS[train.biome] || 'Real-world Corridor'}</span>
        <span>·</span>
        <span class="mono">${speedDisplay}</span>
        <span>·</span>
        <span class="mono">${Math.round(train.elevationM || 0)} m</span>
        <span>·</span>
        <span class="mono">${solar.localClock}</span>
      </div>
      ${locoChunk}
      <div class="scene-badge-card__weather mono">
        <span>${formatCoords(train.lat || 0, train.lon || 0)}</span>
        <span>·</span>
        ${weatherChunk}
      </div>
    `;
  }

  // Bind UI controls
  $('toggle-explorer-btn').addEventListener('click', () => {
    state.explorerOpen = !state.explorerOpen;
    applyLayoutClasses();
  });
  $('toggle-inspector-btn').addEventListener('click', () => {
    state.inspectorOpen = !state.inspectorOpen;
    if (state.inspectorOpen) {
      const sel = state.trains.find((t) => t.id === state.selectedId);
      if (sel && state.renderedInspectorId !== sel.id) renderInspectorFull(sel);
    }
    applyLayoutClasses();
  });
  $('close-explorer-btn').addEventListener('click', () => {
    state.explorerOpen = false;
    applyLayoutClasses();
  });
  $('close-inspector-btn').addEventListener('click', () => {
    state.inspectorOpen = false;
    applyLayoutClasses();
  });

  root.querySelectorAll('[data-view-btn]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onViewModeChange(btn.dataset.viewBtn));
  });

  root.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onCameraModeChange(btn.dataset.cam));
  });

  root.querySelectorAll('[data-look]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.look;
      root.querySelectorAll('[data-look]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      handlers.onInteriorLook?.(dir);
    });
  });

  coachSelect.addEventListener('change', () => {
    handlers.onCoachChange?.(Number(coachSelect.value));
  });

  solarSlider.addEventListener('input', () => {
    const val = Number(solarSlider.value);
    const hh = String(Math.floor(val)).padStart(2, '0');
    const mm = val % 1 >= 0.5 ? '30' : '00';
    solarLabel.textContent = `${hh}:${mm}`;
    solarAutoBtn.classList.remove('is-live');
    state.hourOverride = val;
    handlers.onSolarOverride(val);
  });
  solarAutoBtn.addEventListener('click', () => {
    state.hourOverride = null;
    solarLabel.textContent = 'Live';
    solarAutoBtn.classList.add('is-live');
    handlers.onSolarOverride(null);
  });

  const stationBtn = $('station-toggle-btn');
  let stationOn = false;
  stationBtn?.addEventListener('click', () => {
    stationOn = !stationOn;
    state.stationActive = stationOn;
    stationBtn.classList.toggle('is-live', stationOn);
    stationBtn.textContent = stationOn ? 'At Station' : 'Station';
    const sel = state.trains.find((t) => t.id === state.selectedId);
    if (sel) {
      renderSceneBadge(sel);
      if (state.inspectorOpen) patchInspectorInPlace(sel);
    }
    handlers.onStationToggle?.(stationOn);
  });

  const dayBtn = $('day-preset-btn');
  dayBtn?.addEventListener('click', () => {
    state.hourOverride = 13;
    solarSlider.value = '13';
    solarLabel.textContent = '13:00';
    solarAutoBtn.classList.remove('is-live');
    handlers.onSolarOverride(13);
  });

  const wxCycleBtn = $('wx-cycle-btn');
  const wxModes = [
    { key: null, label: 'WX: Live', note: '3D Weather synced to live location weather' },
    { key: 'rain', label: 'WX: Rain', note: 'Previewing heavy rain & wet rails' },
    { key: 'fog', label: 'WX: Fog', note: 'Previewing dense rolling fog' },
    { key: 'snow', label: 'WX: Snow', note: 'Previewing heavy snowfall' },
    { key: 'clear', label: 'WX: Clear', note: 'Previewing crisp clear sky' },
  ];
  let wxIdx = 0;
  wxCycleBtn?.addEventListener('click', () => {
    wxIdx = (wxIdx + 1) % wxModes.length;
    const item = wxModes[wxIdx];
    wxCycleBtn.textContent = item.label;
    wxCycleBtn.classList.toggle('is-live', item.key === null);
    state.weatherOverride = item.key;
    handlers.onWeatherOverride?.(item.key);
    showToast(item.note);
  });

  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    searchClear.style.display = state.search ? 'inline-flex' : 'none';
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderTrainList(), 100);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    searchClear.style.display = 'none';
    renderTrainList();
  });

  root.querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.filter = chip.dataset.filter;
      root.querySelectorAll('[data-filter]').forEach((c) => c.classList.toggle('is-active', c === chip));
      renderTrainList();
    });
  });

  $('refresh-feeds-btn').addEventListener('click', () => handlers.onRefreshFeeds());
  $('reset-globe-btn').addEventListener('click', () => handlers.onResetGlobe());
  $('unit-toggle-btn').addEventListener('click', () => {
    state.unit = state.unit === 'metric' ? 'imperial' : 'metric';
    $('unit-label').textContent = state.unit === 'metric' ? 'km/h' : 'mph';
    renderTrainList();
    const sel = state.trains.find((t) => t.id === state.selectedId);
    if (sel) {
      renderInspectorFull(sel);
      renderSceneBadge(sel);
    }
  });

  $('share-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Shareable tracking link copied');
    } catch {
      showToast(`Share URL ready: ${window.location.hash || window.location.href}`);
    }
  });

  $('about-btn').addEventListener('click', () => modal.classList.remove('is-hidden'));
  $('close-modal-btn').addEventListener('click', () => modal.classList.add('is-hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('is-hidden');
  });

  root.querySelectorAll('[data-basemap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.basemap = btn.dataset.basemap;
      applyLayoutClasses();
      handlers.onBasemapChange(state.basemap);
    });
  });

  const projBtn = $('projection-toggle-btn');
  const projLabel = $('projection-label');
  projBtn?.addEventListener('click', () => {
    state.projectionMode = state.projectionMode === 'globe' ? 'mercator' : 'globe';
    const isGlobe = state.projectionMode === 'globe';
    projBtn.classList.toggle('is-on', isGlobe);
    projLabel.textContent = isGlobe ? '3D Globe' : '2D Flat Map';
    handlers.onProjectionChange?.(state.projectionMode);
  });

  root.querySelectorAll('[data-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.layer;
      state[key] = !state[key];
      btn.classList.toggle('is-on', state[key]);
      handlers.onLayerToggle(key, state[key]);
    });
  });

  let nightOverlayOn = true;
  const celestialNightBtn = $('celestial-night-btn');
  $('celestial-sun-btn')?.addEventListener('click', () => handlers.onFlyToCelestial?.('sun'));
  $('celestial-moon-btn')?.addEventListener('click', () => handlers.onFlyToCelestial?.('moon'));
  celestialNightBtn?.addEventListener('click', () => {
    nightOverlayOn = !nightOverlayOn;
    celestialNightBtn.classList.toggle('is-on', nightOverlayOn);
    handlers.onToggleNightOverlay?.(nightOverlayOn);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modal.classList.add('is-hidden');
  });

  applyLayoutClasses();

  return {
    getContainers() {
      return {
        mapContainer: $('map-container'),
        sceneContainer: $('scene-container'),
        starfieldCanvas: $('starfield-canvas'),
      };
    },
    updateCelestialStatus(cel) {
      const sunEl = $('celestial-sun-text');
      const moonEl = $('celestial-moon-text');
      if (sunEl && cel?.sun) {
        const latS = `${Math.abs(cel.sun.lat).toFixed(1)}°${cel.sun.lat >= 0 ? 'N' : 'S'}`;
        const lonS = `${Math.abs(cel.sun.lon).toFixed(0)}°${cel.sun.lon >= 0 ? 'E' : 'W'}`;
        const utc = new Date(cel.timestamp || Date.now());
        const hhmm = `${String(utc.getUTCHours()).padStart(2, '0')}:${String(utc.getUTCMinutes()).padStart(2, '0')} UTC`;
        sunEl.textContent = `Noon ${latS} ${lonS} · ${hhmm}`;
      }
      if (moonEl && cel?.moon) {
        moonEl.textContent = `${cel.moon.phaseName} ${cel.moon.illuminationPct}%`;
      }
    },
    setViewMode(mode) {
      state.viewMode = mode;
      // Full-bleed cinema framing: auto-collapse sidebars in 3D Visual (and on Split <= 1400px)
      if (mode === '3d') {
        state.explorerOpen = false;
        state.inspectorOpen = false;
      } else if (mode === 'split' && window.innerWidth <= 1420) {
        state.explorerOpen = false;
        state.inspectorOpen = false;
      }
      const sel = state.trains.find((t) => t.id === state.selectedId);
      if (sel) patchInspectorInPlace(sel);
      applyLayoutClasses();
    },
    setCameraMode(mode) {
      state.cameraMode = mode;
      applyLayoutClasses();
    },
    setInteriorLookState(dir) {
      root.querySelectorAll('[data-look]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.look === dir);
      });
    },
    setCoachOptions(options, activeIdx = 0) {
      coachSelect.innerHTML = options
        .map((o) => `<option value="${o.index}"${o.index === activeIdx ? ' selected' : ''}>${o.label}</option>`)
        .join('');
    },
    setStockMeta(meta) {
      const sel = state.trains.find((t) => t.id === state.selectedId);
      if (!sel) return;
      sel.stockMeta = meta;
      renderSceneBadge(sel);
      if (state.inspectorOpen) renderInspectorFull(sel);
      else state.renderedInspectorId = null;
    },
    setAutoFollow(val) {
      state.autoFollow = val;
      const btn = inspectorBody.querySelector('#follow-train-btn');
      btn?.classList.toggle('is-active', val);
    },
    setTrains(trains, liveCount, showcaseCount, statusText) {
      state.trains = trains;
      state.liveCount = liveCount;
      state.showcaseCount = showcaseCount;
      state.liveStatus = statusText;
      liveSummaryText.innerHTML = `${liveCount} Live<span class="hide-sm"> GPS · ${showcaseCount} Corridors</span>`;
      feedStatusText.textContent = statusText;
      renderTrainList();
    },
    selectTrain(train, openInspector = true) {
      state.selectedId = train?.id || null;
      if (openInspector && state.viewMode === 'globe') {
        state.inspectorOpen = Boolean(train);
      }
      applyLayoutClasses();
      renderTrainList();
      renderInspectorFull(train);
      renderSceneBadge(train);
    },
    updateSelectedTelemetry(train) {
      if (!train || train.id !== state.selectedId) return;
      renderSceneBadge(train);
      if (state.inspectorOpen) patchInspectorInPlace(train);
    },
    setPatchStatus(status) {
      sceneLoadingText.textContent = status.text;
      sceneLoadingPill.classList.remove('is-hidden');
      clearTimeout(pillTimer);
      if (status.state !== 'loading') {
        pillTimer = setTimeout(() => sceneLoadingPill.classList.add('is-hidden'), 3000);
      }
    },
    setPointerCoord(lat, lon) {
      coordBar.textContent = formatCoords(lat, lon);
      coordBar.classList.add('is-visible');
    },
    showToast,
  };
}
