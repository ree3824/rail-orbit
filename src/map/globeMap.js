import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { feature } from 'topojson-client';
import countriesTopo from 'world-atlas/countries-110m.json';
import { splitCorridorAt } from '../services/geo.js';
import { buildTerminatorGeoJSON } from '../services/celestial.js';

const WORLD_COUNTRIES_GEOJSON = feature(countriesTopo, countriesTopo.objects.countries);

function createSunSprite() {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;

  // Outer golden solar corona
  const corona = ctx.createRadialGradient(cx, cy, 8, cx, cy, 46);
  corona.addColorStop(0, 'rgba(255, 250, 210, 1)');
  corona.addColorStop(0.28, 'rgba(251, 191, 36, 0.92)');
  corona.addColorStop(0.55, 'rgba(245, 158, 11, 0.36)');
  corona.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();

  // Subtle solar rays
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
    ctx.lineTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.stroke();
  }

  // Crisp bright photosphere disc
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function createMoonSprite(moonState) {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;
  const r = 18;

  // Soft silver-blue earthshine halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, 42);
  halo.addColorStop(0, 'rgba(226, 232, 240, 0.52)');
  halo.addColorStop(0.55, 'rgba(148, 163, 184, 0.16)');
  halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  // Clip lunar sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Dark nightside base with faint earthshine
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, s, s);

  // Subtle sunlit lunar surface with crater/mare tone
  const elongRad = ((moonState?.elongationDeg ?? 180) * Math.PI) / 180;
  const isWaxing = Math.sin(elongRad) >= 0;
  const cosE = Math.cos(elongRad); // +1 new, 0 quarter, -1 full

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  // Outer lit semicircle (right side when waxing, left side when waning)
  if (isWaxing) {
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
    ctx.ellipse(cx, cy, Math.abs(cosE) * r, r, 0, Math.PI / 2, -Math.PI / 2, cosE < 0);
  } else {
    ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2, false);
    ctx.ellipse(cx, cy, Math.abs(cosE) * r, r, 0, -Math.PI / 2, Math.PI / 2, cosE < 0);
  }
  ctx.closePath();
  ctx.fill();

  // Faint mare shading dots for realism
  ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 4, 5, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy - 2, 4, 0, Math.PI * 2);
  ctx.arc(cx + 2, cy + 7, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp subtle rim ring
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

function createTrainSprite(bodyHex, stripeHex, roofHex = '#f8fafc') {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 68;
  const ctx = c.getContext('2d');

  // Soft drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 28, 52, 8);
  ctx.fill();

  // Crisp outer white sticker outline (matches reference map readability!)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(8, 6, 32, 54, 9);
  ctx.fill();

  // Main 3D-shaded train body
  const grad = ctx.createLinearGradient(10, 0, 38, 0);
  grad.addColorStop(0, bodyHex);
  grad.addColorStop(0.55, roofHex);
  grad.addColorStop(1, bodyHex);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(10.5, 8.5, 27, 49, 7);
  ctx.fill();

  // Center roof color panel & stripe
  ctx.fillStyle = bodyHex;
  ctx.beginPath();
  ctx.roundRect(12.5, 16, 23, 35, 4);
  ctx.fill();

  ctx.fillStyle = stripeHex;
  ctx.fillRect(18, 22, 12, 24);

  // Dark sapphire front windshield (top = heading 0° North!)
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(14, 11, 20, 9, 4);
  ctx.fill();

  // Dual glowing warm headlights
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(16.5, 9.8, 2.2, 0, Math.PI * 2);
  ctx.arc(31.5, 9.8, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Roof ribs / AC pods
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(16, 26, 16, 3.5);
  ctx.fillRect(16, 35, 16, 3.5);
  ctx.fillRect(16, 44, 16, 3.5);

  return c;
}

const BASEMAP_ATTRIB = {
  radar:
    'Powered by <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> | Esri, Maxar, USGS · Borders: Natural Earth',
  relief:
    'Powered by <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> | Esri, Airbus DS, USGS, NGA, NASA, CGIAR, N Robinson',
  roadmap:
    'Powered by <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> | Esri, TomTom, Garmin, FAO, NOAA, USGS, © OpenStreetMap',
  osm: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  satellite:
    'Powered by <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a> | Esri, Maxar, Earthstar Geographics, GIS User Community',
};

function createBaseStyle() {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      'world-fallback': {
        type: 'geojson',
        data: WORLD_COUNTRIES_GEOJSON,
      },
      'esri-radar': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: BASEMAP_ATTRIB.radar,
      },
      'esri-relief': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: BASEMAP_ATTRIB.relief,
      },
      'esri-roadmap': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: BASEMAP_ATTRIB.roadmap,
      },
      'osm-raster': {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 19,
        attribution: BASEMAP_ATTRIB.osm,
      },
      'esri-satellite': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: BASEMAP_ATTRIB.satellite,
      },
      'esri-labels': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 16,
      },
      'terrain-dem': {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 14,
        encoding: 'terrarium',
        attribution: 'Elevation © AWS Open Data / Mapzen Terrarium',
      },
      openfreemap: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution: '3D Buildings © OpenFreeMap / OpenMapTiles',
      },
      corridors: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      'selected-traveled': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      'selected-remaining': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      'trains-gpu': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      'marine-labels': {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [
            ['Bay of Bengal', 88.4, 14.6],
            ['Andaman Sea', 95.8, 10.6],
            ['Laccadive Sea', 74.2, 8.6],
            ['South China Sea', 114.2, 13.5],
            ['East China Sea', 124.8, 29.2],
            ['Sea of Japan', 135.2, 40.0],
            ['Yellow Sea', 123.3, 35.4],
            ['Tasman Sea', 161.2, -37.2],
            ['Coral Sea', 155.8, -17.8],
            ['Red Sea', 38.6, 20.6],
            ['Persian Gulf', 51.6, 26.8],
            ['Black Sea', 34.4, 43.3],
            ['Mediterranean Sea', 17.5, 35.6],
            ['North Sea', 3.4, 56.2],
            ['Baltic Sea', 19.2, 57.6],
            ['Gulf of Mexico', -90.2, 25.4],
            ['Caribbean Sea', -74.5, 15.2],
            ['Philippine Sea', 133.5, 21.0],
            ['Bering Sea', -176.0, 58.2],
          ].map(([name, lon, lat]) => ({
            type: 'Feature',
            properties: { name },
            geometry: { type: 'Point', coordinates: [lon, lat] },
          })),
        },
      },
      terminator: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      'celestial-points': {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
    },
    layers: [
      {
        id: 'bg',
        type: 'background',
        paint: { 'background-color': '#1a2c3d' },
      },
      // Instant offline-bundled Natural Earth land base (never blank!)
      {
        id: 'world-fallback-fill',
        type: 'fill',
        source: 'world-fallback',
        paint: {
          'fill-color': '#243542',
          'fill-opacity': 1,
        },
      },
      // TrainRadar-inspired dark emerald/slate shaded satellite terrain relief!
      {
        id: 'layer-radar',
        type: 'raster',
        source: 'esri-radar',
        layout: { visibility: 'visible' },
        paint: {
          'raster-fade-duration': 140,
          'raster-brightness-min': 0.04,
          'raster-brightness-max': 0.62,
          'raster-saturation': -0.34,
          'raster-contrast': 0.22,
          'raster-hue-rotate': 12,
        },
      },
      {
        id: 'layer-relief',
        type: 'raster',
        source: 'esri-relief',
        layout: { visibility: 'none' },
        paint: { 'raster-fade-duration': 140 },
      },
      {
        id: 'layer-roadmap',
        type: 'raster',
        source: 'esri-roadmap',
        layout: { visibility: 'none' },
        paint: { 'raster-fade-duration': 140 },
      },
      {
        id: 'layer-osm',
        type: 'raster',
        source: 'osm-raster',
        layout: { visibility: 'none' },
        paint: { 'raster-fade-duration': 140 },
      },
      {
        id: 'layer-satellite',
        type: 'raster',
        source: 'esri-satellite',
        layout: { visibility: 'none' },
        paint: { 'raster-fade-duration': 140, 'raster-contrast': 0.04, 'raster-saturation': 0.08 },
      },
      {
        id: 'terrain-hillshade',
        type: 'hillshade',
        source: 'terrain-dem',
        minzoom: 6.5,
        layout: { visibility: 'none' },
        paint: {
          'hillshade-exaggeration': 0.34,
          'hillshade-shadow-color': 'rgba(7, 14, 24, 0.5)',
          'hillshade-highlight-color': 'rgba(203, 213, 225, 0.32)',
        },
      },
      // Crisp glowing country border outlines ON TOP of dark Radar terrain (matches reference screenshot!)
      {
        id: 'world-fallback-borders',
        type: 'line',
        source: 'world-fallback',
        paint: {
          'line-color': '#cbd5e1',
          'line-width': 1.05,
          'line-opacity': 0.55,
        },
      },
      {
        id: 'layer-labels',
        type: 'raster',
        source: 'esri-labels',
        layout: { visibility: 'visible' },
        paint: { 'raster-opacity': 0.96 },
      },
      {
        id: 'osm-3d-buildings',
        source: 'openfreemap',
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 14,
        filter: ['!=', ['get', 'hide_3d'], true],
        layout: { visibility: 'visible' },
        paint: {
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'render_height'], 10],
            0, '#cbd5e1',
            30, '#94a3b8',
            120, '#e2e8f0',
          ],
          'fill-extrusion-height': [
            'interpolate',
            ['linear'],
            ['zoom'],
            14, 0,
            14.5, ['coalesce', ['get', 'render_height'], 10],
          ],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.72,
        },
      },
      {
        id: 'marine-labels-layer',
        type: 'symbol',
        source: 'marine-labels',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Italic'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 1.5, 10, 4, 13, 7, 15.5],
          'text-letter-spacing': 0.12,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#5eead4',
          'text-halo-color': 'rgba(7, 16, 28, 0.85)',
          'text-halo-width': 1.4,
          'text-opacity': 0.88,
        },
      },
      {
        id: 'terminator-fill',
        type: 'fill',
        source: 'terminator',
        layout: { visibility: 'visible' },
        paint: {
          'fill-color': '#020617',
          'fill-opacity': 0.34,
        },
      },
      {
        id: 'celestial-markers',
        type: 'symbol',
        source: 'celestial-points',
        maxzoom: 6.5,
        layout: {
          'icon-image': ['get', 'icon'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 1.2, 0.56, 3.5, 0.44, 6, 0.34],
          'icon-allow-overlap': true,
          'text-field': ['get', 'label'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 10.5,
          'text-offset': [0, 1.9],
          'text-anchor': 'top',
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': ['get', 'textColor'],
          'text-halo-color': 'rgba(4, 8, 16, 0.92)',
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'corridors-casing',
        type: 'line',
        source: 'corridors',
        layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'visible' },
        paint: {
          'line-color': 'rgba(15, 23, 42, 0.35)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 1.5, 1.4, 6, 3.0],
          'line-opacity': 0.45,
        },
      },
      {
        id: 'corridors-line',
        type: 'line',
        source: 'corridors',
        layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'visible' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#2563eb'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 1.5, 1.0, 6, 2.1],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 1.5, 0.48, 5, 0.72, 8, 0.9],
        },
      },
      {
        id: 'selected-remaining-casing',
        type: 'line',
        source: 'selected-remaining',
        layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'visible' },
        paint: { 'line-color': 'rgba(15, 23, 42, 0.72)', 'line-width': 6 },
      },
      {
        id: 'selected-remaining-line',
        type: 'line',
        source: 'selected-remaining',
        layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'visible' },
        paint: {
          'line-color': '#f59e0b',
          'line-width': 3.6,
          'line-dasharray': [2, 1.4],
          'line-opacity': 1,
        },
      },
      {
        id: 'selected-traveled-casing',
        type: 'line',
        source: 'selected-traveled',
        layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'visible' },
        paint: { 'line-color': 'rgba(15, 23, 42, 0.78)', 'line-width': 6.4 },
      },
      {
        id: 'selected-traveled-line',
        type: 'line',
        source: 'selected-traveled',
        layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'visible' },
        paint: { 'line-color': '#10b981', 'line-width': 3.8, 'line-opacity': 1 },
      },
      // GPU-accelerated single-draw-call layer for ALL trains (dot + heading sprite + auto-deconflicted labels!)
      {
        id: 'trains-gpu-hit',
        type: 'circle',
        source: 'trains-gpu',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1.5, 3.0, 5, 5.2, 10, 8.5],
          'circle-color': ['coalesce', ['get', 'color'], '#f59e0b'],
          'circle-opacity': 0.9,
          'circle-stroke-width': 1.0,
          'circle-stroke-color': '#f8fafc',
        },
      },
      {
        id: 'trains-gpu-sprites',
        type: 'symbol',
        source: 'trains-gpu',
        layout: {
          'icon-image': ['coalesce', ['get', 'sprite'], 'train-amber'],
          'icon-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.5, ['case', ['==', ['get', 'sourceType'], 'live'], 0.21, 0.27],
            4.5, ['case', ['==', ['get', 'sourceType'], 'live'], 0.34, 0.46],
            9, 0.68,
          ],
          'icon-rotate': ['coalesce', ['get', 'headingDeg'], 0],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      {
        id: 'trains-gpu-labels',
        type: 'symbol',
        source: 'trains-gpu',
        minzoom: 3.4,
        layout: {
          'text-field': ['get', 'shortLabel'],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 3.5, 9.5, 7, 11.5],
          'text-offset': [0, 1.35],
          'text-anchor': 'top',
          'text-allow-overlap': false,
          'text-padding': 4,
        },
        paint: {
          'text-color': '#f8fafc',
          'text-halo-color': 'rgba(8, 12, 18, 0.92)',
          'text-halo-width': 1.6,
        },
      },
    ],
  };
}

function spriteKeyForTrain(train) {
  const col = (train.accentColor || '').toLowerCase();
  if (col === '#38bdf8' || train.livery?.stripe === '#1d4ed8') return 'train-blue';
  if (col === '#10b981' || col === '#14b8a6' || train.sourceType === 'live') return 'train-teal';
  if (col === '#ef4444' || col === '#dc2626') return 'train-red';
  if (col === '#a855f7') return 'train-purple';
  return 'train-amber';
}

export class GlobeMap {
  constructor(container, { onSelectTrain, onPointerCoord } = {}) {
    this.container = container;
    this.onSelectTrain = onSelectTrain || (() => {});
    this.onPointerCoord = onPointerCoord || (() => {});
    this.selectedMarker = null;
    this.selectedEl = null;
    this.selectedDot = null;
    this.selectedLabel = null;
    this.stationMarkers = [];
    this.selectedTrainId = null;
    this.autoFollow = false;
    this.lastFollowMs = 0;
    this.lastCoordEmit = 0;
    this.isReady = false;
    this.showStations = true;
    this.nightOverlayEnabled = true;
    this.currentCelestial = null;
    this.terrainEnabled = true;
    this.terrainActiveOnMap = false;
    this.projectionMode = 'globe';
    this.currentBasemap = 'radar';

    this.map = new maplibregl.Map({
      container,
      style: createBaseStyle(),
      center: [66, 22],
      zoom: 2.38,
      pitch: 10,
      bearing: 0,
      maxPitch: 75,
      fadeDuration: 120,
      maxTileCacheSize: 64,
      canvasContextAttributes: { alpha: true },
      attributionControl: true,
    });

    this.hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: 'train-hover-popup',
    });

    this.map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true }),
      'top-right',
    );
    this.map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');

    const registerSprites = () => {
      try {
        const defs = [
          ['train-amber', '#d97706', '#fbbf24', '#fef3c7'],
          ['train-blue', '#2563eb', '#60a5fa', '#e0f2fe'],
          ['train-teal', '#0d9488', '#2dd4bf', '#ccfbf1'],
          ['train-red', '#dc2626', '#f87171', '#fee2e2'],
          ['train-purple', '#7c3aed', '#c084fc', '#f3e8ff'],
        ];
        defs.forEach(([id, body, stripe, roof]) => {
          if (this.map.hasImage(id)) return;
          const c = createTrainSprite(body, stripe, roof);
          const ctx = c.getContext('2d');
          const img = ctx.getImageData(0, 0, c.width, c.height);
          this.map.addImage(id, {
            width: c.width,
            height: c.height,
            data: new Uint8Array(img.data.buffer),
          });
        });
        if (!this.map.hasImage('sun-live')) {
          const sc = createSunSprite();
          const sImg = sc.getContext('2d').getImageData(0, 0, sc.width, sc.height);
          this.map.addImage('sun-live', {
            width: sc.width,
            height: sc.height,
            data: new Uint8Array(sImg.data.buffer),
          });
        }
      } catch {
        // Glowing circle layer remains visible even if sprite generation fails on an older WebView
      }
    };

    const initReady = () => {
      if (this.isReady) return;
      this.isReady = true;
      registerSprites();
      this.#applyAtmosphereAndTerrain();
      this.#bindGpuTrainInteractions();
      if (this._pendingCorridors) {
        this.syncCorridors(this._pendingCorridors);
        this._pendingCorridors = null;
      }
      if (this._pendingTrains) {
        this.syncTrainMarkers(this._pendingTrains.trains, this._pendingTrains.selectedId);
        this._pendingTrains = null;
      }
      if (this._pendingRoute) {
        this.syncSelectedRoute(this._pendingRoute);
        this._pendingRoute = null;
      }
      if (this._pendingCelestial) {
        this.updateCelestial(this._pendingCelestial);
        this._pendingCelestial = null;
      }
    };
    this.map.on('style.load', initReady);
    this.map.on('load', initReady);
    this.map.on('zoomend', () => this.#syncAdaptiveTerrain());

    // Throttled pointer coordinate emission (~15Hz)
    this.map.on('mousemove', (e) => {
      const now = performance.now();
      if (now - this.lastCoordEmit > 65) {
        this.lastCoordEmit = now;
        this.onPointerCoord(e.lngLat.lat, e.lngLat.lng);
      }
    });

    this.map.on('dragstart', () => {
      if (this.autoFollow) {
        this.autoFollow = false;
        this.onAutoFollowChange?.(false);
      }
    });
  }

  #bindGpuTrainInteractions() {
    this.map.on('click', 'trains-gpu-hit', (e) => {
      const feat = e.features?.[0];
      if (!feat?.properties?.id) return;
      this.onSelectTrain(feat.properties.id);
    });

    this.map.on('click', 'celestial-markers', (e) => {
      const body = e.features?.[0]?.properties?.body;
      if (body === 'sun' || body === 'moon') this.flyToCelestial(body);
    });

    this.map.on('mouseenter', 'celestial-markers', () => {
      this.map.getCanvas().style.cursor = 'pointer';
    });
    this.map.on('mouseleave', 'celestial-markers', () => {
      this.map.getCanvas().style.cursor = '';
    });

    this.map.on('mouseenter', 'trains-gpu-hit', (e) => {
      this.map.getCanvas().style.cursor = 'pointer';
      const feat = e.features?.[0];
      if (!feat) return;
      const coords = feat.geometry.coordinates.slice();
      const { name, number, country } = feat.properties;
      this.hoverPopup
        .setLngLat(coords)
        .setHTML(
          `<div style="font-size:11px;font-weight:600;color:#0f172a">${name}</div><div style="font-size:10px;color:#475569">${number} · ${country}</div>`,
        )
        .addTo(this.map);
    });

    this.map.on('mouseleave', 'trains-gpu-hit', () => {
      this.map.getCanvas().style.cursor = '';
      this.hoverPopup.remove();
    });
  }

  #applyAtmosphereAndTerrain() {
    this.setProjection(this.projectionMode);
    this.#syncSkyForBasemap();
    this.#syncAdaptiveTerrain();
  }

  #syncSkyForBasemap() {
    try {
      const isDark = this.currentBasemap === 'radar' || this.currentBasemap === 'satellite';
      const isGlobe = this.projectionMode === 'globe';
      this.map.setSky({
        'sky-color': isGlobe ? 'rgba(0, 0, 0, 0)' : isDark ? '#0e1e30' : '#8ec5eb',
        'sky-horizon-blend': isGlobe ? 0.1 : 0.5,
        'horizon-color': isDark ? '#1e4268' : '#7dd3fc',
        'horizon-fog-blend': isGlobe ? 0.25 : 0.55,
        'fog-color': isDark ? '#0c233a' : '#dcecf7',
        'fog-ground-blend': 0.25,
        'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.72, 5, 0.42, 11, 0.08],
      });
    } catch {
      // Sky optional
    }
  }

  setProjection(mode) {
    this.projectionMode = mode === 'mercator' ? 'mercator' : 'globe';
    if (!this.isReady) return;
    try {
      this.map.setProjection({ type: this.projectionMode });
      this.#syncSkyForBasemap();
    } catch {
      // ignore fallback
    }
  }

  updateCelestial(cel) {
    if (!cel?.sun || !cel?.moon) return;
    this.currentCelestial = cel;
    if (!this.isReady) {
      this._pendingCelestial = cel;
      return;
    }
    try {
      const mc = createMoonSprite(cel.moon);
      const mImg = mc.getContext('2d').getImageData(0, 0, mc.width, mc.height);
      const data = {
        width: mc.width,
        height: mc.height,
        data: new Uint8Array(mImg.data.buffer),
      };
      if (this.map.hasImage('moon-live')) this.map.updateImage('moon-live', data);
      else this.map.addImage('moon-live', data);
    } catch {
      // Moon sprite optional
    }

    const termGeo = buildTerminatorGeoJSON(cel.sun.lat, cel.sun.lon);
    this.map.getSource('terminator')?.setData(termGeo);
    this.map.setLayoutProperty(
      'terminator-fill',
      'visibility',
      this.nightOverlayEnabled ? 'visible' : 'none',
    );

    this.map.getSource('celestial-points')?.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            body: 'sun',
            icon: 'sun-live',
            label: 'Sun · Live',
            textColor: '#fde68a',
          },
          geometry: { type: 'Point', coordinates: [cel.sun.lon, cel.sun.lat] },
        },
        {
          type: 'Feature',
          properties: {
            body: 'moon',
            icon: 'moon-live',
            label: `Moon · ${cel.moon.illuminationPct}%`,
            textColor: '#e2e8f0',
          },
          geometry: { type: 'Point', coordinates: [cel.moon.lon, cel.moon.lat] },
        },
      ],
    });
  }

  setNightOverlayEnabled(enabled) {
    this.nightOverlayEnabled = Boolean(enabled);
    if (!this.isReady) return;
    this.map.setLayoutProperty(
      'terminator-fill',
      'visibility',
      this.nightOverlayEnabled ? 'visible' : 'none',
    );
  }

  flyToCelestial(body) {
    const target = body === 'moon' ? this.currentCelestial?.moon : this.currentCelestial?.sun;
    if (!target) return;
    this.map.flyTo({
      center: [target.lon, target.lat],
      zoom: 2.35,
      pitch: 8,
      duration: 1300,
    });
  }

  #syncAdaptiveTerrain() {
    if (!this.isReady) return;
    const shouldEnable = this.terrainEnabled && this.map.getZoom() >= 6.8;
    if (shouldEnable === this.terrainActiveOnMap) return;
    this.terrainActiveOnMap = shouldEnable;
    try {
      this.map.setTerrain(shouldEnable ? { source: 'terrain-dem', exaggeration: 1.35 } : null);
      this.map.setLayoutProperty('terrain-hillshade', 'visibility', shouldEnable ? 'visible' : 'none');
    } catch {
      // Terrain optional
    }
  }

  setTerrainEnabled(enabled) {
    this.terrainEnabled = enabled;
    this.#syncAdaptiveTerrain();
  }

  setBuildingsEnabled(enabled) {
    if (!this.isReady) return;
    this.map.setLayoutProperty('osm-3d-buildings', 'visibility', enabled ? 'visible' : 'none');
  }

  setCorridorsEnabled(enabled) {
    if (!this.isReady) return;
    const vis = enabled ? 'visible' : 'none';
    this.map.setLayoutProperty('corridors-casing', 'visibility', vis);
    this.map.setLayoutProperty('corridors-line', 'visibility', vis);
  }

  setStationsEnabled(enabled) {
    this.showStations = enabled;
    this.stationMarkers.forEach((m) => {
      m.getElement().style.display = enabled ? 'flex' : 'none';
    });
  }

  setBasemap(mode) {
    this.currentBasemap = mode;
    if (!this.isReady) return;
    const layers = {
      radar: 'layer-radar',
      relief: 'layer-relief',
      roadmap: 'layer-roadmap',
      osm: 'layer-osm',
      satellite: 'layer-satellite',
    };
    Object.entries(layers).forEach(([key, layerId]) => {
      this.map.setLayoutProperty(layerId, 'visibility', key === mode ? 'visible' : 'none');
    });

    const isDark = mode === 'radar' || mode === 'satellite';
    this.map.setLayoutProperty('layer-labels', 'visibility', isDark ? 'visible' : 'none');
    this.map.setPaintProperty('bg', 'background-color', mode === 'radar' ? '#1a2c3d' : mode === 'satellite' ? '#081526' : '#6ea8d4');
    this.map.setPaintProperty('world-fallback-fill', 'fill-color', isDark ? '#243542' : '#d8e3cd');
    this.map.setPaintProperty('world-fallback-borders', 'line-color', isDark ? '#cbd5e1' : '#64748b');
    this.map.setPaintProperty('world-fallback-borders', 'line-opacity', mode === 'radar' ? 0.58 : isDark ? 0.42 : 0.32);
    this.#syncSkyForBasemap();
  }

  setAutoFollow(enabled) {
    this.autoFollow = enabled;
  }

  syncCorridors(trains) {
    if (!this.isReady) {
      this._pendingCorridors = trains;
      return;
    }
    const features = trains
      .filter((t) => Array.isArray(t.corridor) && t.corridor.length >= 2)
      .map((t) => ({
        type: 'Feature',
        properties: { id: t.id, color: t.accentColor || '#2563eb' },
        geometry: {
          type: 'LineString',
          coordinates: t.corridor.map((c) => [c[0], c[1]]),
        },
      }));
    this.map.getSource('corridors')?.setData({ type: 'FeatureCollection', features });
  }

  syncSelectedRoute(train) {
    this.selectedTrainId = train?.id || null;
    if (!this.isReady) {
      this._pendingRoute = train;
      return;
    }

    const travSrc = this.map.getSource('selected-traveled');
    const remSrc = this.map.getSource('selected-remaining');

    if (!train || !train.corridor || train.corridor.length < 2) {
      travSrc?.setData({ type: 'FeatureCollection', features: [] });
      remSrc?.setData({ type: 'FeatureCollection', features: [] });
    } else {
      const { traveled, remaining } = splitCorridorAt(
        train.corridor,
        train.metrics,
        train.progress ?? 0,
      );
      travSrc?.setData({
        type: 'FeatureCollection',
        features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: traveled } }],
      });
      remSrc?.setData({
        type: 'FeatureCollection',
        features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: remaining } }],
      });
    }

    if (this._stationTrainId === this.selectedTrainId) return;
    this._stationTrainId = this.selectedTrainId;

    this.stationMarkers.forEach((m) => m.remove());
    this.stationMarkers = [];
    if (train?.stops?.length) {
      const total = train.stops.length;
      train.stops.forEach((s, idx) => {
        if (!Number.isFinite(s.lon) || !Number.isFinite(s.lat)) return;
        const el = document.createElement('div');
        const isEndpoint = idx === 0 || idx === total - 1;
        el.className = `station-marker${isEndpoint ? ' is-endpoint' : ''}${s.passed ? ' is-passed' : ''}`;
        el.style.display = this.showStations ? 'flex' : 'none';
        el.innerHTML = `<span class="station-marker__pin"></span><span class="station-marker__name">${s.code}</span>`;
        el.title = `${s.name} (${s.time || ''})`;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.map.flyTo({
            center: [s.lon, s.lat],
            zoom: Math.max(this.map.getZoom(), 11.5),
            pitch: 56,
            duration: 950,
          });
        });
        const marker = new maplibregl.Marker({ element: el, anchor: 'left' })
          .setLngLat([s.lon, s.lat])
          .addTo(this.map);
        this.stationMarkers.push(marker);
      });
    }
  }

  syncTrainMarkers(trains, selectedId) {
    const features = [];
    let selectedTrain = null;
    for (const train of trains) {
      if (!Number.isFinite(train.lon) || !Number.isFinite(train.lat)) continue;
      if (train.id === selectedId) {
        selectedTrain = train;
        continue;
      }
      const shortLabel = (train.name || train.number || '')
        .replace(/\s*\([^)]*\)\s*/g, '')
        .trim()
        .slice(0, 22);
      features.push({
        type: 'Feature',
        properties: {
          id: train.id,
          name: train.name,
          shortLabel,
          number: train.number || '',
          country: train.country || '',
          color: train.accentColor || '#d97706',
          sprite: spriteKeyForTrain(train),
          headingDeg: Math.round(train.headingDeg || 0),
          sourceType: train.sourceType || 'schedule',
        },
        geometry: { type: 'Point', coordinates: [train.lon, train.lat] },
      });
    }

    if (!this.isReady) {
      this._pendingTrains = { trains, selectedId };
    } else {
      this.map.getSource('trains-gpu')?.setData({ type: 'FeatureCollection', features });
    }

    if (selectedTrain) {
      if (!this.selectedMarker) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'train-marker is-selected';
        el.innerHTML = `
          <span class="train-marker__dot"><span class="train-marker__heading"></span></span>
          <span class="train-marker__label"></span>
        `;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (this.selectedTrainId) this.onSelectTrain(this.selectedTrainId);
        });
        this.selectedEl = el;
        this.selectedDot = el.querySelector('.train-marker__dot');
        this.selectedLabel = el.querySelector('.train-marker__label');
        this.selectedMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([selectedTrain.lon, selectedTrain.lat])
          .addTo(this.map);
      } else {
        this.selectedMarker.setLngLat([selectedTrain.lon, selectedTrain.lat]);
      }
      this.selectedLabel.textContent = selectedTrain.name;
      this.selectedDot.style.transform = `rotate(${Math.round(selectedTrain.headingDeg || 0)}deg)`;

      if (this.autoFollow && this.isReady) {
        const now = performance.now();
        if (now - this.lastFollowMs > 1800) {
          this.lastFollowMs = now;
          this.map.easeTo({ center: [selectedTrain.lon, selectedTrain.lat], duration: 1400 });
        }
      }
    } else if (this.selectedMarker) {
      this.selectedMarker.remove();
      this.selectedMarker = null;
    }
  }

  flyToTrain(train, { zoom = 11.2, pitch = 56 } = {}) {
    if (!train) return;
    this.map.flyTo({
      center: [train.lon, train.lat],
      zoom,
      pitch,
      bearing: (train.headingDeg || 0) - 24,
      speed: 1.35,
      curve: 1.25,
      essential: true,
    });
  }

  fitRoute(train) {
    if (!train?.corridor?.length) return;
    if (train.corridor.length === 1) {
      this.flyToTrain(train, { zoom: 9, pitch: 40 });
      return;
    }
    const bounds = new maplibregl.LngLatBounds();
    train.corridor.forEach((c) => bounds.extend([c[0], c[1]]));
    this.map.fitBounds(bounds, {
      padding: { top: 96, bottom: 86, left: 360, right: 390 },
      pitch: 24,
      duration: 1100,
      maxZoom: 12,
    });
  }

  resetGlobe() {
    this.autoFollow = false;
    this.map.flyTo({ center: [66, 22], zoom: 2.38, pitch: 10, bearing: 0, duration: 1150 });
  }

  resize() {
    this.map.resize();
  }

  destroy() {
    this.hoverPopup.remove();
    this.map.remove();
  }
}
