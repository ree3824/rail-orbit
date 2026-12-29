/**
 * Real-world geographic railway crossings, mountain viaducts, and tunnels.
 * Matched against a train's live (lat, lon) coordinates so the 3D viewer renders
 * authentic river bridges, high mountain viaducts, or tunnels where they truly exist!
 */

import { haversineKm } from '../services/geo.js';

export const REAL_GEO_FEATURES = [
  // ---- MAJOR RIVER CROSSINGS (INDIA) ----
  { id: 'yamuna-delhi', type: 'major-river-bridge', name: 'Yamuna River Bridge', lat: 28.662, lon: 77.249, radiusKm: 18 },
  { id: 'ganga-kanpur', type: 'major-river-bridge', name: 'Ganga Bridge (Kanpur)', lat: 26.46, lon: 80.42, radiusKm: 22 },
  { id: 'yamuna-prayagraj', type: 'major-river-bridge', name: 'Old Naini Yamuna Bridge', lat: 25.43, lon: 81.87, radiusKm: 22 },
  { id: 'ganga-varanasi', type: 'major-river-bridge', name: 'Kashi Ganga Bridge', lat: 25.324, lon: 83.025, radiusKm: 24 },
  { id: 'farakka-bridge', type: 'major-river-bridge', name: 'Farakka Bridge (Ganga River)', lat: 24.8045, lon: 87.9344, radiusKm: 32 },
  { id: 'narmada-bharuch', type: 'major-river-bridge', name: 'Narmada River Bridge', lat: 21.70, lon: 72.99, radiusKm: 28 },
  { id: 'tapti-surat', type: 'major-river-bridge', name: 'Tapi River Bridge', lat: 21.22, lon: 72.85, radiusKm: 22 },
  { id: 'chambal-kota', type: 'major-river-bridge', name: 'Chambal River Bridge', lat: 25.22, lon: 75.86, radiusKm: 26 },
  { id: 'godavari-rajahmundry', type: 'major-river-bridge', name: 'Godavari Arch Bridge', lat: 17.00, lon: 81.77, radiusKm: 35 },
  { id: 'krishna-vijayawada', type: 'major-river-bridge', name: 'Krishna River Bridge', lat: 16.51, lon: 80.60, radiusKm: 32 },
  { id: 'mahanadi-cuttack', type: 'major-river-bridge', name: 'Mahanadi River Bridge', lat: 20.47, lon: 85.88, radiusKm: 32 },
  { id: 'brahmaputra-guwahati', type: 'major-river-bridge', name: 'Saraighat Brahmaputra Bridge', lat: 26.17, lon: 91.67, radiusKm: 35 },
  { id: 'brahmaputra-bogibeel', type: 'major-river-bridge', name: 'Bogibeel Rail-Road Bridge', lat: 27.41, lon: 94.76, radiusKm: 38 },
  { id: 'hooghly-howrah', type: 'major-river-bridge', name: 'Bally Hooghly Bridge', lat: 22.65, lon: 88.34, radiusKm: 24 },
  { id: 'sharavathi-konkan', type: 'major-river-bridge', name: 'Sharavathi Estuary Bridge', lat: 14.28, lon: 74.45, radiusKm: 28 },
  { id: 'zuari-goa', type: 'major-river-bridge', name: 'Zuari River Bridge', lat: 15.40, lon: 73.92, radiusKm: 22 },
  { id: 'vembanad-kochi', type: 'major-river-bridge', name: 'Vembanad Backwater Bridge', lat: 9.97, lon: 76.27, radiusKm: 24 },

  // ---- MAJOR MOUNTAIN BRIDGES / VIADUCTS (INDIA) ----
  { id: 'panval-viaduct', type: 'mountain-viaduct', name: 'Panval Nadi Viaduct', lat: 16.99, lon: 73.36, radiusKm: 28 },
  { id: 'chenab-bridge', type: 'mountain-viaduct', name: 'Chenab Gorge Arch Bridge', lat: 33.15, lon: 74.88, radiusKm: 36 },
  { id: 'kalka-shimla-viaduct', type: 'mountain-viaduct', name: 'Kanoh Stone Viaduct', lat: 30.94, lon: 77.08, radiusKm: 22 },
  { id: 'bhor-ghat-viaduct', type: 'mountain-viaduct', name: 'Bhor Ghat Viaduct', lat: 18.75, lon: 73.37, radiusKm: 24 },
  { id: 'araku-viaduct', type: 'mountain-viaduct', name: 'Eastern Ghats Viaduct', lat: 18.28, lon: 82.88, radiusKm: 32 },

  // ---- MAJOR TUNNELS (INDIA) ----
  { id: 'karbude-tunnel', type: 'mountain-tunnel', name: 'Karbude Tunnel (6.5 km)', lat: 17.05, lon: 73.35, radiusKm: 28 },
  { id: 'pir-panjal-tunnel', type: 'mountain-tunnel', name: 'Pir Panjal / USBRL Tunnel', lat: 33.48, lon: 75.15, radiusKm: 34 },
  { id: 'barog-tunnel', type: 'mountain-tunnel', name: 'Barog Heritage Tunnel', lat: 30.89, lon: 77.08, radiusKm: 18 },
  { id: 'natuwadi-tunnel', type: 'mountain-tunnel', name: 'Natuwadi Ghat Tunnel', lat: 17.78, lon: 73.39, radiusKm: 25 },

  // ---- MAJOR RIVER CROSSINGS (GLOBAL) ----
  { id: 'forth-bridge', type: 'major-river-bridge', name: 'Forth Rail Bridge', lat: 56.00, lon: -3.39, radiusKm: 40 },
  { id: 'rhine-cologne', type: 'major-river-bridge', name: 'Hohenzollern Rhine Bridge', lat: 50.94, lon: 6.97, radiusKm: 35 },
  { id: 'danube-vienna', type: 'major-river-bridge', name: 'Danube Rail Crossing', lat: 48.22, lon: 16.41, radiusKm: 35 },
  { id: 'yangtze-nanjing', type: 'major-river-bridge', name: 'Yangtze River Bridge', lat: 32.11, lon: 118.74, radiusKm: 48 },
  { id: 'padma-bangladesh', type: 'major-river-bridge', name: 'Padma Rail Bridge', lat: 23.45, lon: 90.26, radiusKm: 40 },
  { id: 'nile-cairo', type: 'major-river-bridge', name: 'Nile River Crossing', lat: 30.08, lon: 31.22, radiusKm: 38 },
  { id: 'murray-au', type: 'major-river-bridge', name: 'Murray River Bridge', lat: -35.12, lon: 139.28, radiusKm: 48 },
  { id: 'hudson-ny', type: 'major-river-bridge', name: 'Hudson River Crossing', lat: 41.70, lon: -73.94, radiusKm: 42 },
  { id: 'mississippi-us', type: 'major-river-bridge', name: 'Mississippi River Bridge', lat: 38.62, lon: -90.18, radiusKm: 48 },
  { id: 'st-lawrence', type: 'major-river-bridge', name: 'St. Lawrence Rail Bridge', lat: 46.75, lon: -71.29, radiusKm: 42 },
  { id: 'kiso-nagoya', type: 'major-river-bridge', name: 'Kiso River Shinkansen Bridge', lat: 35.33, lon: 136.73, radiusKm: 32 },
  { id: 'fujikawa-bridge', type: 'major-river-bridge', name: 'Fuji River Crossing', lat: 35.13, lon: 138.63, radiusKm: 28 },

  // ---- MAJOR MOUNTAIN VIADUCTS (GLOBAL) ----
  { id: 'landwasser', type: 'mountain-viaduct', name: 'Landwasser Viaduct', lat: 46.68, lon: 9.67, radiusKm: 42 },
  { id: 'albula-viaduct', type: 'mountain-viaduct', name: 'Albula Alpine Viaduct', lat: 46.58, lon: 9.75, radiusKm: 35 },
  { id: 'glenfinnan', type: 'mountain-viaduct', name: 'Glenfinnan Viaduct', lat: 56.87, lon: -5.43, radiusKm: 42 },
  { id: 'rockies-bow', type: 'mountain-viaduct', name: 'Bow River Canyon Bridge', lat: 51.40, lon: -116.16, radiusKm: 48 },
  { id: 'qinghai-bridge', type: 'mountain-viaduct', name: 'Qingshuihe High Viaduct', lat: 34.80, lon: 93.02, radiusKm: 55 },
  { id: 'semmering-viaduct', type: 'mountain-viaduct', name: 'Semmering Mountain Viaduct', lat: 47.64, lon: 15.82, radiusKm: 38 },

  // ---- MAJOR REAL-WORLD TUNNELS (GLOBAL) ----
  { id: 'channel-tunnel', type: 'mountain-tunnel', name: 'Channel Tunnel (50 km)', lat: 51.01, lon: 1.50, radiusKm: 48 },
  { id: 'gotthard-tunnel', type: 'mountain-tunnel', name: 'Gotthard Base Tunnel (57 km)', lat: 46.60, lon: 8.70, radiusKm: 42 },
  { id: 'seikan-tunnel', type: 'mountain-tunnel', name: 'Seikan Tunnel (53.8 km)', lat: 41.31, lon: 140.34, radiusKm: 58 },
  { id: 'shin-tanna', type: 'mountain-tunnel', name: 'Shin-Tanna Tunnel', lat: 35.10, lon: 139.00, radiusKm: 32 },
  { id: 'moffat-tunnel', type: 'mountain-tunnel', name: 'Moffat Rockies Tunnel', lat: 39.90, lon: -105.65, radiusKm: 46 },
  { id: 'fenghuoshan', type: 'mountain-tunnel', name: 'Fenghuoshan Permafrost Tunnel', lat: 34.67, lon: 92.92, radiusKm: 55 },
  { id: 'simplon-tunnel', type: 'mountain-tunnel', name: 'Simplon Alpine Tunnel', lat: 46.25, lon: 8.10, radiusKm: 40 },
];

/**
 * Checks if a train's current (lat, lon) lies near a real-world river crossing,
 * mountain viaduct, or major railway tunnel.
 */
export function detectGeoFeatureForTrain(train) {
  if (!train || !Number.isFinite(train.lat) || !Number.isFinite(train.lon)) return null;
  let best = null;
  let bestDist = Infinity;
  const here = [train.lon, train.lat];

  for (const feat of REAL_GEO_FEATURES) {
    const d = haversineKm(here, [feat.lon, feat.lat]);
    if (d <= feat.radiusKm && d < bestDist) {
      bestDist = d;
      best = feat;
    }
  }
  return best;
}
