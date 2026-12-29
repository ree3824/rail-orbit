const EARTH_RADIUS_KM = 6371;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function haversineKm(a, b) {
  const lat1 = a[1] * DEG2RAD;
  const lat2 = b[1] * DEG2RAD;
  const dLat = (b[1] - a[1]) * DEG2RAD;
  const dLon = (b[0] - a[0]) * DEG2RAD;
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearingDeg(a, b) {
  const lat1 = a[1] * DEG2RAD;
  const lat2 = b[1] * DEG2RAD;
  const dLon = (b[0] - a[0]) * DEG2RAD;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * RAD2DEG) + 360) % 360;
}

export function compassLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export function buildRouteMetrics(coords) {
  const cumulativeKm = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i += 1) {
    total += haversineKm(coords[i - 1], coords[i]);
    cumulativeKm.push(total);
  }
  return { cumulativeKm, totalKm: Math.max(total, 0.001) };
}

/**
 * Sample lon, lat, elevation, heading, grade, and split index at fraction t ∈ [0, 1]
 * along a corridor polyline where each point is [lon, lat, elevM?].
 */
export function sampleCorridor(coords, metrics, t) {
  const clamped = Math.max(0, Math.min(1, t));
  if (!coords.length) {
    return { lon: 0, lat: 0, elevationM: 0, headingDeg: 0, distanceKm: 0, gradePct: 0, segmentIndex: 0 };
  }
  if (coords.length === 1) {
    return {
      lon: coords[0][0],
      lat: coords[0][1],
      elevationM: coords[0][2] || 0,
      headingDeg: 0,
      distanceKm: 0,
      gradePct: 0,
      segmentIndex: 0,
    };
  }

  const targetKm = clamped * metrics.totalKm;
  let idx = 0;
  while (idx < metrics.cumulativeKm.length - 2 && metrics.cumulativeKm[idx + 1] < targetKm) {
    idx += 1;
  }

  const startKm = metrics.cumulativeKm[idx];
  const endKm = metrics.cumulativeKm[idx + 1];
  const segLenKm = Math.max(endKm - startKm, 0.0001);
  const localT = Math.max(0, Math.min(1, (targetKm - startKm) / segLenKm));

  const a = coords[idx];
  const b = coords[idx + 1];
  const lon = a[0] + (b[0] - a[0]) * localT;
  const lat = a[1] + (b[1] - a[1]) * localT;
  const elevA = a[2] ?? 0;
  const elevB = b[2] ?? elevA;
  const elevationM = elevA + (elevB - elevA) * localT;
  const gradePct = ((elevB - elevA) / (segLenKm * 1000)) * 100;

  return {
    lon,
    lat,
    elevationM,
    headingDeg: bearingDeg(a, b),
    distanceKm: targetKm,
    gradePct,
    segmentIndex: idx,
  };
}

/**
 * Split a corridor polyline cleanly at progress t into traveled and remaining coordinate lists.
 */
export function splitCorridorAt(coords, metrics, t) {
  const sample = sampleCorridor(coords, metrics, t);
  const head = [sample.lon, sample.lat];
  const traveled = coords.slice(0, sample.segmentIndex + 1).map((c) => [c[0], c[1]]);
  traveled.push(head);
  const remaining = [head, ...coords.slice(sample.segmentIndex + 1).map((c) => [c[0], c[1]])];
  return { traveled, remaining, sample };
}

/**
 * Calculate approximate local solar hour (0-24) and solar elevation angle (deg)
 * for realistic time-of-day sky & headlights matching the train's real longitude.
 */
export function getSolarState(lat, lon, date = new Date(), overrideHour = null) {
  const utcHours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const solarHour =
    overrideHour !== null
      ? ((overrideHour % 24) + 24) % 24
      : (((utcHours + lon / 15) % 24) + 24) % 24;

  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86400000) + 1;
  const declRad = 23.44 * DEG2RAD * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const hourAngleRad = (solarHour - 12) * 15 * DEG2RAD;
  const latRad = lat * DEG2RAD;

  const sinAlt =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
  const altitudeDeg = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * RAD2DEG;

  const cosAz =
    (Math.sin(declRad) - Math.sin(latRad) * sinAlt) /
    (Math.cos(latRad) * Math.cos(altitudeDeg * DEG2RAD) + 0.0001);
  let azimuthDeg = Math.acos(Math.max(-1, Math.min(1, cosAz))) * RAD2DEG;
  if (Math.sin(hourAngleRad) > 0) azimuthDeg = 360 - azimuthDeg;

  const h = Math.floor(solarHour);
  const m = Math.floor((solarHour - h) * 60);
  const localClock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  return { solarHour, altitudeDeg, azimuthDeg, localClock };
}

export function formatCoords(lat, lon) {
  const latStr = `${Math.abs(lat).toFixed(3)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(3)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

export function formatSpeed(kmh, unit = 'metric') {
  if (unit === 'imperial') {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function formatDistance(km, unit = 'metric') {
  if (unit === 'imperial') {
    return `${(km * 0.621371).toFixed(0)} mi`;
  }
  return `${Math.round(km).toLocaleString()} km`;
}

export function formatDurationMinutes(mins) {
  const total = Math.max(0, Math.round(mins));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}
