/**
 * Pluggable Open Rail Data Adapter Registry.
 *
 * Anyone can contribute a regional adapter implementing:
 *   { id, name, region, pollIntervalMs, fetchTrains(): Promise<NormalizedTrain[]> }
 *
 * Built-in live keyless CORS feeds:
 *   1. Finland Digitraffic (Fintraffic): https://rata.digitraffic.fi/api/v1/train-locations.geojson/latest
 *   2. Amtraker v3 (Amtrak / Brightline / VIA Rail): https://api-v3.amtraker.com/v3/trains
 *
 * Built-in global fallback:
 *   - Curated timetable-interpolated corridors from SHOWCASE_TRAINS
 */

import { SHOWCASE_TRAINS } from '../data/showcaseTrains.js';
import { buildRouteMetrics, sampleCorridor } from './geo.js';

const COMPASS_TO_DEG = {
  N: 0,
  NNE: 22.5,
  NE: 45,
  ENE: 67.5,
  E: 90,
  ESE: 112.5,
  SE: 135,
  SSE: 157.5,
  S: 180,
  SSW: 202.5,
  SW: 225,
  WSW: 247.5,
  W: 270,
  WNW: 292.5,
  NW: 315,
  NNW: 337.5,
};

function inferAmericasBiome(lat, lon) {
  if (lat > 47) return 'nordic-boreal';
  if (lon < -102 && lat > 33 && lat < 46) return 'canyon-rockies';
  if (lon < -108 && lat <= 36) return 'desert';
  if (lat < 29 && lon > -84) return 'tropical-coast';
  return 'european-hsr';
}

function formatIsoClock(iso) {
  if (!iso) return '—';
  const match = String(iso).match(/T(\d{2}:\d{2})/);
  return match ? match[1] : String(iso).slice(0, 5);
}

/**
 * Live Adapter 1: Finland Digitraffic (real GPS positions, CC BY 4.0)
 */
export const digitrafficAdapter = {
  id: 'digitraffic-fi',
  name: 'Fintraffic / Digitraffic',
  region: 'Europe',
  country: 'Finland',
  url: 'https://rata.digitraffic.fi/api/v1/train-locations.geojson/latest',
  license: 'CC BY 4.0',
  async fetchTrains() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(this.url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const geojson = await res.json();
      const features = Array.isArray(geojson.features) ? geojson.features : [];

      return features
        .filter((f) => f?.geometry?.coordinates?.length === 2)
        .slice(0, 250)
        .map((f) => {
          const [lon, lat] = f.geometry.coordinates;
          const p = f.properties || {};
          const num = String(p.trainNumber ?? 'FI');
          const speedKmh = Math.max(0, Number(p.speed) || 0);
          return {
            id: `fi-${num}`,
            number: `VR ${num}`,
            name: `Finland Rail #${num}`,
            operator: 'VR Group (Finland)',
            region: 'Europe',
            country: 'Finland',
            scope: 'National',
            sourceType: 'live',
            sourceLabel: 'LIVE GPS · Digitraffic',
            sourceTimestamp: p.timestamp || new Date().toISOString(),
            biome: 'nordic-boreal',
            modelType: 'highspeed-aerodynamic',
            accentColor: '#10b981',
            livery: {
              body: '#f8fafc',
              stripe: '#16a34a',
              accent: '#15803d',
              nose: '#f8fafc',
              roof: '#475569',
            },
            lat,
            lon,
            headingDeg: 0,
            speedKmh,
            maxKmh: 220,
            elevationM: 45,
            progress: 0.5,
            distanceCoveredKm: 0,
            totalDistanceKm: 0,
            gradePct: 0,
            cars: 6,
            electrified: true,
            gauge: '1,524 mm (Finnish Broad)',
            traction: '25 kV AC 50 Hz',
            rollingStock: 'VR Pendolino / InterCity',
            manufacturer: 'Alstom / Škoda Transtech',
            lengthM: 185,
            capacity: 320,
            delayMinutes: 0,
            statusText: speedKmh > 2 ? 'In Transit (Live GPS)' : 'Stopped at Signal / Station',
            description:
              'Live satellite/GPS train telemetry streamed directly from Fintraffic Digitraffic open railway API across Finland.',
            stops: [
              { code: 'DEP', name: 'Origin (Open feed)', city: 'Finland', lon, lat, elevM: 40, time: p.departureDate || 'Today' },
              { code: 'NOW', name: 'Current GPS Fix', city: 'Live Telemetry', lon, lat, elevM: 45, time: formatIsoClock(p.timestamp) },
            ],
            corridor: [[lon, lat, 45]],
            metrics: buildRouteMetrics([[lon, lat, 45]]),
            isLiveDetailPending: true,
          };
        });
    } finally {
      clearTimeout(timer);
    }
  },
};

/**
 * Live Adapter 2: Amtraker v3 (Amtrak, Brightline & VIA Rail, real GPS positions)
 */
export const amtrakerAdapter = {
  id: 'amtraker-v3',
  name: 'Amtraker v3 (US/CA)',
  region: 'Americas',
  country: 'USA / Canada',
  url: 'https://api-v3.amtraker.com/v3/trains',
  license: 'Community Open API',
  async fetchTrains() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 11000);
    try {
      const res = await fetch(this.url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const entries = Object.values(data).flat();

      return entries
        .filter((t) => t && Number.isFinite(t.lat) && Number.isFinite(t.lon) && t.trainState === 'Active')
        .slice(0, 250)
        .map((t) => {
          const speedKmh = Math.max(0, (Number(t.velocity) || 0) * 1.60934);
          const headingDeg = COMPASS_TO_DEG[t.heading] ?? 0;
          const provider = t.provider || 'Amtrak';
          const isBrightline = provider.toLowerCase().includes('brightline');
          const isVia = provider.toLowerCase().includes('via');

          const rawStations = Array.isArray(t.stations) ? t.stations : [];
          const stops = rawStations.slice(0, 24).map((s) => ({
            code: s.code || 'STN',
            name: s.name || s.code || 'Station',
            city: s.tz ? s.tz.split('/')[1]?.replace(/_/g, ' ') || '' : '',
            lon: Number.isFinite(s.lon) ? s.lon : t.lon,
            lat: Number.isFinite(s.lat) ? s.lat : t.lat,
            elevM: 0,
            time: formatIsoClock(s.estArr || s.schArr || s.estDep || s.schDep),
            status: s.status || '',
            passed: s.status === 'Departed',
          }));

          const corridor =
            rawStations.length >= 2
              ? rawStations
                  .filter((s) => Number.isFinite(s.lon) && Number.isFinite(s.lat))
                  .map((s) => [s.lon, s.lat, 0])
              : [[t.lon, t.lat, 0]];
          if (corridor.length < 1) corridor.push([t.lon, t.lat, 0]);
          const metrics = buildRouteMetrics(corridor);

          const departedCount = rawStations.filter((s) => s.status === 'Departed').length;
          const progress =
            rawStations.length > 1
              ? Math.max(0.02, Math.min(0.98, departedCount / Math.max(1, rawStations.length - 1)))
              : 0.5;

          const statusMsg = String(t.statusMsg || '').trim();
          const delayMatch = statusMsg.match(/(\d+)\s*min/i);
          const delayMinutes = statusMsg.toLowerCase().includes('late') && delayMatch ? Number(delayMatch[1]) : 0;

          return {
            id: `amtk-${t.trainID || t.trainNum}`,
            number: `${t.providerShort || 'AMTK'} ${t.trainNum}`,
            name: t.routeName || `${provider} #${t.trainNum}`,
            operator: provider,
            region: 'Americas',
            country: isVia ? 'Canada' : 'United States',
            scope: isVia && /maple|adirondack|cascades/i.test(t.routeName || '') ? 'International' : 'National',
            sourceType: 'live',
            sourceLabel: `LIVE GPS · ${t.providerShort || 'Amtraker'}`,
            sourceTimestamp: t.updatedAt || new Date().toISOString(),
            biome: inferAmericasBiome(t.lat, t.lon),
            modelType: isBrightline ? 'highspeed-aerodynamic' : 'double-decker',
            accentColor: isBrightline ? '#facc15' : isVia ? '#fb923c' : '#10b981',
            livery: isBrightline
              ? { body: '#facc15', stripe: '#0f172a', accent: '#f8fafc', nose: '#111827', roof: '#334155' }
              : isVia
                ? { body: '#e2e8f0', stripe: '#facc15', accent: '#0f172a', nose: '#1e293b', roof: '#475569' }
                : { body: '#cbd5e1', stripe: '#1d4ed8', accent: '#dc2626', nose: '#0f172a', roof: '#64748b' },
            lat: t.lat,
            lon: t.lon,
            headingDeg,
            speedKmh,
            maxKmh: isBrightline ? 200 : 177,
            elevationM: inferAmericasBiome(t.lat, t.lon) === 'canyon-rockies' ? 1420 : 110,
            progress,
            distanceCoveredKm: metrics.totalKm * progress,
            totalDistanceKm: metrics.totalKm,
            gradePct: 0,
            cars: isBrightline ? 5 : 6,
            electrified: /acela|northeast/i.test(t.routeName || ''),
            gauge: '1,435 mm (Standard)',
            traction: /acela/i.test(t.routeName || '') ? '25 kV AC Electric' : 'Diesel-Electric',
            rollingStock: isBrightline ? 'Siemens Venture' : 'Amtrak Consist',
            manufacturer: isBrightline ? 'Siemens Mobility' : 'GE / Siemens / Bombardier',
            lengthM: 210,
            capacity: 290,
            delayMinutes,
            statusText: statusMsg || (t.eventName ? `Near ${t.eventName}` : 'Active (Live GPS)'),
            description: `Live GPS position streamed via Amtraker v3 open feed. Origin: ${t.origName || t.origCode} → Destination: ${t.destName || t.destCode}.`,
            stops:
              stops.length > 0
                ? stops
                : [
                    { code: t.origCode || 'ORG', name: t.origName || 'Origin', city: '', lon: t.lon, lat: t.lat, elevM: 0, time: '—' },
                    { code: t.destCode || 'DST', name: t.destName || 'Destination', city: '', lon: t.lon, lat: t.lat, elevM: 0, time: '—' },
                  ],
            corridor,
            metrics,
            origCode: t.origCode,
            origName: t.origName,
            destCode: t.destCode,
            destName: t.destName,
          };
        });
    } finally {
      clearTimeout(timer);
    }
  },
};

/**
 * Live Adapter 3: Boston MBTA Commuter Rail v3 (real GPS positions, CORS ACAO: *)
 */
export const mbtaAdapter = {
  id: 'mbta-commuter',
  name: 'MBTA Commuter Rail (v3)',
  region: 'Americas',
  country: 'USA (MBTA)',
  url: 'https://api-v3.mbta.com/vehicles?filter[route_type]=2',
  license: 'MassDOT Open Data',
  async fetchTrains() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(this.url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      const rows = Array.isArray(payload?.data) ? payload.data : [];

      return rows
        .filter((v) => v?.attributes && Number.isFinite(v.attributes.latitude) && Number.isFinite(v.attributes.longitude))
        .slice(0, 120)
        .map((v) => {
          const a = v.attributes;
          const routeId = v.relationships?.route?.data?.id || 'CR';
          const lineName = routeId.replace(/^CR-/, '') + ' Line';
          const speedKmh = Math.max(0, (Number(a.speed) || 0) * 3.6);
          return {
            id: `mbta-${v.id}`,
            number: `MBTA ${a.label || v.id}`,
            name: `MBTA ${lineName} #${a.label || v.id}`,
            operator: 'MBTA Commuter Rail',
            region: 'Americas',
            country: 'United States',
            category: 'Commuter',
            scope: 'National',
            sourceType: 'live',
            sourceLabel: 'LIVE GPS · MBTA v3',
            sourceTimestamp: a.updated_at || new Date().toISOString(),
            biome: 'european-hsr',
            modelType: 'double-decker',
            accentColor: '#a855f7',
            livery: {
              body: '#cbd5e1',
              stripe: '#7e22ce',
              accent: '#facc15',
              nose: '#3b0764',
              roof: '#475569',
            },
            lat: a.latitude,
            lon: a.longitude,
            headingDeg: Number.isFinite(a.bearing) ? a.bearing : 0,
            speedKmh,
            maxKmh: 129,
            elevationM: 18,
            progress: 0.5,
            distanceCoveredKm: 0,
            totalDistanceKm: 0,
            gradePct: 0,
            cars: 6,
            electrified: false,
            gauge: '1,435 mm (Standard)',
            traction: 'HSP46 / MP36 Diesel-Electric',
            rollingStock: 'Kawasaki / Rotem Bi-Level',
            manufacturer: 'Hyundai Rotem / Kawasaki',
            lengthM: 195,
            capacity: 780,
            delayMinutes: 0,
            statusText: a.current_status === 'STOPPED_AT' ? 'Stopped at Station (Live GPS)' : 'In Transit (Live GPS)',
            description: `Live commuter rail GPS telemetry streamed directly from MassDOT MBTA v3 open API on ${lineName}.`,
            stops: [
              { code: 'NOW', name: lineName, city: 'Greater Boston', lon: a.longitude, lat: a.latitude, elevM: 18, time: formatIsoClock(a.updated_at) },
            ],
            corridor: [[a.longitude, a.latitude, 18]],
            metrics: buildRouteMetrics([[a.longitude, a.latitude, 18]]),
          };
        });
    } finally {
      clearTimeout(timer);
    }
  },
};

/**
 * Live Adapter 4: Boston MBTA Rapid Transit / Light Rail (Red/Orange/Blue/Green live GPS)
 */
export const mbtaSubwayAdapter = {
  id: 'mbta-subway',
  name: 'MBTA Subway / Light Rail (v3)',
  region: 'Americas',
  country: 'USA (MBTA Metro)',
  url: 'https://api-v3.mbta.com/vehicles?filter[route_type]=0,1',
  license: 'MassDOT Open Data',
  async fetchTrains() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(this.url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      const rows = Array.isArray(payload?.data) ? payload.data : [];

      return rows
        .filter((v) => v?.attributes && Number.isFinite(v.attributes.latitude) && Number.isFinite(v.attributes.longitude))
        .slice(0, 80)
        .map((v) => {
          const a = v.attributes;
          const routeId = v.relationships?.route?.data?.id || 'Subway';
          const col =
            routeId.includes('Red') ? '#dc2626' :
            routeId.includes('Orange') ? '#f97316' :
            routeId.includes('Blue') ? '#2563eb' : '#16a34a';
          return {
            id: `mbta-sub-${v.id}`,
            number: `T-${routeId} ${a.label || v.id}`,
            name: `Boston ${routeId} #${a.label || v.id}`,
            operator: 'MBTA Rapid Transit',
            region: 'Americas',
            country: 'United States',
            category: 'Local EMU',
            scope: 'National',
            sourceType: 'live',
            sourceLabel: 'LIVE GPS · MBTA Metro',
            sourceTimestamp: a.updated_at || new Date().toISOString(),
            biome: 'european-hsr',
            modelType: 'highspeed-aerodynamic',
            accentColor: col,
            livery: { body: '#f1f5f9', stripe: col, accent: '#facc15', nose: col, roof: '#475569' },
            lat: a.latitude,
            lon: a.longitude,
            headingDeg: Number.isFinite(a.bearing) ? a.bearing : 0,
            speedKmh: Math.max(0, (Number(a.speed) || 0) * 3.6),
            maxKmh: 88,
            elevationM: 12,
            progress: 0.5,
            distanceCoveredKm: 0,
            totalDistanceKm: 0,
            gradePct: 0,
            cars: 6,
            electrified: true,
            gauge: '1,435 mm (Standard)',
            traction: '600 V DC Third Rail / Overhead',
            rollingStock: `${routeId} EMU`,
            manufacturer: 'CRRC / CAF / Kawasaki',
            lengthM: 126,
            capacity: 640,
            delayMinutes: 0,
            statusText: a.current_status === 'STOPPED_AT' ? 'Stopped at Station (Live GPS)' : 'In Transit (Live GPS)',
            description: `Live metro/light-rail GPS telemetry streamed directly from MassDOT MBTA v3 open API (${routeId}).`,
            stops: [{ code: routeId.slice(0, 4).toUpperCase(), name: routeId, city: 'Boston', lon: a.longitude, lat: a.latitude, elevM: 12, time: formatIsoClock(a.updated_at) }],
            corridor: [[a.longitude, a.latitude, 12]],
            metrics: buildRouteMetrics([[a.longitude, a.latitude, 12]]),
          };
        });
    } finally {
      clearTimeout(timer);
    }
  },
};

function parseIsoDurationMin(str) {
  if (!str) return 0;
  const h = Number((str.match(/(\d+)H/) || [])[1] || 0);
  const m = Number((str.match(/(\d+)M/) || [])[1] || 0);
  return h * 60 + m;
}

/**
 * Live Adapter 5: Norway Entur Open SIRI-VM Rail GPS (Vy, SJ Nord & Go-Ahead Nordic, ACAO: *)
 */
export const enturNorwayAdapter = {
  id: 'entur-no',
  name: 'Entur Norway Rail (Vy / SJ / Go-Ahead)',
  region: 'Europe',
  country: 'Norway',
  license: 'NLOD 2.0 (Open Data)',
  datasets: [
    ['VYG', 'Vy Group', '#16a34a'],
    ['SJN', 'SJ Nord', '#0284c7'],
    ['GOA', 'Go-Ahead Nordic', '#0d9488'],
  ],
  async fetchTrains() {
    if (typeof DOMParser === 'undefined') return [];
    const out = [];
    await Promise.allSettled(
      this.datasets.map(async ([ds, opName, color]) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        try {
          const res = await fetch(`https://api.entur.io/realtime/v1/rest/vm?datasetId=${ds}`, {
            signal: controller.signal,
          });
          if (!res.ok) return;
          const xmlText = await res.text();
          const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
          const activities = doc.getElementsByTagName('VehicleActivity');
          for (let i = 0; i < Math.min(activities.length, 60); i += 1) {
            const act = activities[i];
            const lat = Number(act.getElementsByTagName('Latitude')[0]?.textContent);
            const lon = Number(act.getElementsByTagName('Longitude')[0]?.textContent);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
            const lineRef = act.getElementsByTagName('LineRef')[0]?.textContent || '';
            const lineCode = lineRef.split(':').pop() || ds;
            const journeyRef = act.getElementsByTagName('VehicleJourneyRef')[0]?.textContent || '';
            const vehRef = act.getElementsByTagName('VehicleRef')[0]?.textContent || `${ds}-${i}`;
            const recordedAt = act.getElementsByTagName('RecordedAtTime')[0]?.textContent || '';
            const delayIso = act.getElementsByTagName('Delay')[0]?.textContent || '';
            const delayMinutes = parseIsoDurationMin(delayIso);
            const pairMatch = journeyRef.match(/(\d+)_([A-Za-z]+)-([A-Za-z]+)/);
            const trNum = pairMatch ? pairMatch[1] : vehRef.split('-')[0];
            const orig = pairMatch ? pairMatch[2].toUpperCase() : 'NOR';
            const dest = pairMatch ? pairMatch[3].toUpperCase() : '';
            out.push({
              id: `no-${ds.toLowerCase()}-${trNum}-${i}`,
              number: `${ds} ${trNum}`,
              name: `${opName} ${lineCode}${orig && dest ? ` (${orig}→${dest})` : ''}`,
              operator: opName,
              region: 'Europe',
              country: 'Norway',
              category: /^L|^R\d/.test(lineCode) ? 'Commuter' : 'Express',
              scope: 'National',
              sourceType: 'live',
              sourceLabel: `LIVE GPS · Entur ${ds}`,
              sourceTimestamp: recordedAt || new Date().toISOString(),
              biome: 'nordic-boreal',
              modelType: 'highspeed-aerodynamic',
              accentColor: color,
              livery: { body: '#f1f5f9', stripe: color, accent: '#facc15', nose: color, roof: '#334155' },
              lat,
              lon,
              headingDeg: Number(act.getElementsByTagName('Bearing')[0]?.textContent) || 0,
              speedKmh: 0,
              maxKmh: 210,
              elevationM: 120,
              progress: 0.5,
              distanceCoveredKm: 0,
              totalDistanceKm: 0,
              gradePct: 0,
              cars: 5,
              electrified: true,
              gauge: '1,435 mm (Standard)',
              traction: '15 kV 16.7 Hz AC',
              rollingStock: 'FLIRT / Class 73 EMU',
              manufacturer: 'Stadler / Adtranz',
              lengthM: 105,
              capacity: 260,
              delayMinutes,
              statusText: delayMinutes > 2 ? `Running ${delayMinutes} min late (Live GPS)` : 'On Time (Live GPS)',
              description: `Live Norwegian railway GPS telemetry from Entur open SIRI-VM feed (${opName}, line ${lineCode}).`,
              stops: [
                { code: orig, name: orig || 'Origin', city: 'Norway', lon, lat, elevM: 120, time: formatIsoClock(recordedAt) },
                ...(dest ? [{ code: dest, name: dest, city: 'Norway', lon, lat, elevM: 120, time: '—' }] : []),
              ],
              corridor: [[lon, lat, 120]],
              metrics: buildRouteMetrics([[lon, lat, 120]]),
            });
          }
        } finally {
          clearTimeout(timer);
        }
      }),
    );
    return out;
  },
};

export const LIVE_ADAPTERS = [
  digitrafficAdapter,
  enturNorwayAdapter,
  amtrakerAdapter,
  mbtaAdapter,
  mbtaSubwayAdapter,
];

/**
 * Prepare curated global showcase trains with precomputed corridor metrics (deduplicated by ID).
 */
export function createShowcaseState() {
  const seen = new Set();
  const out = [];
  for (const train of SHOWCASE_TRAINS) {
    if (!train?.id || seen.has(train.id)) continue;
    seen.add(train.id);
    const metrics = buildRouteMetrics(train.corridor);
    out.push({
      ...train,
      metrics,
      totalDistanceKm: metrics.totalKm,
      delayMinutes: 0,
      statusText: 'On Time (Schedule)',
    });
  }
  return out;
}

/**
 * Advance schedule-interpolated showcase trains smoothly along their corridor
 * using real elapsed wall-clock time (accelerated slightly for pleasant live motion).
 */
export function updateShowcasePositions(showcaseTrains, nowMs, timeScale = 6) {
  for (const train of showcaseTrains) {
    const tripDurationMs = train.durationMinutes * 60 * 1000;
    // Travel strictly forward from listed origin (stops[0]) -> destination (stops[last])
    // so arrow heading, green traveled line, amber remaining line, stops & grade always agree!
    const t = ((train.phaseOffset + (nowMs * timeScale) / tripDurationMs) % 1 + 1) % 1;

    const sample = sampleCorridor(train.corridor, train.metrics, t);
    const speedWave = 0.88 + 0.12 * Math.sin(nowMs / 14000 + train.phaseOffset * 12);

    train.lat = sample.lat;
    train.lon = sample.lon;
    train.elevationM = sample.elevationM;
    train.headingDeg = sample.headingDeg;
    train.speedKmh = Math.min(train.maxKmh, train.cruiseKmh * speedWave);
    train.progress = t;
    train.distanceCoveredKm = sample.distanceKm;
    train.gradePct = sample.gradePct;
    train.directionLabel = `${train.stops[0]?.code || 'ORG'} → ${train.stops[train.stops.length - 1]?.code || 'DST'}`;

    const stopCount = train.stops.length;
    const nextIdx = Math.min(
      stopCount - 1,
      Math.max(1, Math.ceil(t * (stopCount - 1))),
    );
    train.stops.forEach((s, i) => {
      s.passed = i < nextIdx;
    });
    train.nextStopIndex = nextIdx;
    train.etaRemainingMinutes = (1 - t) * train.durationMinutes;
  }
}

/**
 * Optionally fetch full route timetable for a selected Finland Digitraffic train on demand.
 */
export async function hydrateDigitrafficTrain(train) {
  if (!train?.id?.startsWith('fi-') || !train.isLiveDetailPending) return train;
  const num = train.id.replace('fi-', '');
  try {
    const res = await fetch(`https://rata.digitraffic.fi/api/v1/trains/latest/${encodeURIComponent(num)}`);
    if (!res.ok) return train;
    const rows = await res.json();
    const t = Array.isArray(rows) ? rows[0] : null;
    if (!t?.timeTableRows?.length) return train;

    const commercial = t.timeTableRows.filter((r) => r.commercialStop && r.type === 'DEPARTURE' || r.commercialStop && r.type === 'ARRIVAL');
    const unique = [];
    const seen = new Set();
    for (const r of commercial) {
      if (!seen.has(r.stationShortCode)) {
        seen.add(r.stationShortCode);
        unique.push({
          code: r.stationShortCode,
          name: r.stationShortCode,
          city: 'Finland',
          lon: train.lon,
          lat: train.lat,
          elevM: 45,
          time: formatIsoClock(r.liveEstimateTime || r.scheduledTime),
          passed: Boolean(r.actualTime),
        });
      }
    }
    if (unique.length >= 2) {
      train.stops = unique;
      train.name = `${t.trainType || 'VR'} ${t.trainNumber} (${unique[0].code} → ${unique[unique.length - 1].code})`;
      train.isLiveDetailPending = false;
    }
  } catch {
    // keep lightweight GPS data silently
  }
  return train;
}
