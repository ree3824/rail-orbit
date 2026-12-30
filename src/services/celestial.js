/**
 * Real-time offline astronomical calculations for RailOrbit's global map:
 *   - Subsolar point (live Sun lat/lon)
 *   - Sublunar point (live Moon lat/lon)
 *   - Exact Moon illumination %, age (days), and phase name
 *   - Antimeridian-safe Day / Night Earth terminator GeoJSON polygon
 *
 * Strictly keyless and computed live in-browser from UTC wall-clock time.
 */

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function wrap360(deg) {
  return ((deg % 360) + 360) % 360;
}

function wrap180(deg) {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  return d === -180 ? 180 : d;
}

function toJulianDate(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

function gmstDeg(jd) {
  const t = (jd - 2451545.0) / 36525.0;
  return wrap360(
    280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * t * t -
      (t * t * t) / 38710000,
  );
}

function eclipticToEquatorial(lonDeg, latDeg, obliquityDeg) {
  const l = lonDeg * DEG;
  const b = latDeg * DEG;
  const e = obliquityDeg * DEG;
  const sinDec = Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));
  const y = Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e);
  const x = Math.cos(l);
  const ra = wrap360(Math.atan2(y, x) * RAD);
  return { raDeg: ra, decDeg: dec * RAD };
}

export function getMoonPhaseName(elongationDeg) {
  const a = wrap360(elongationDeg);
  if (a < 22.5 || a >= 337.5) return 'New Moon';
  if (a < 67.5) return 'Waxing Crescent';
  if (a < 112.5) return 'First Quarter';
  if (a < 157.5) return 'Waxing Gibbous';
  if (a < 202.5) return 'Full Moon';
  if (a < 247.5) return 'Waning Gibbous';
  if (a < 292.5) return 'Last Quarter';
  return 'Waning Crescent';
}

export function computeCelestialState(date = new Date()) {
  const jd = toJulianDate(date);
  const d = jd - 2451545.0; // days since J2000.0
  const t = d / 36525.0;
  const gmst = gmstDeg(jd);
  const obliquity = 23.439291 - 0.0130042 * t;

  // --- Sun (low-precision astronomical almanac, ~0.02° accuracy) ---
  const sunMeanLon = wrap360(280.460 + 0.9856474 * d);
  const sunMeanAnom = wrap360(357.528 + 0.9856003 * d);
  const sunEclLon = wrap360(
    sunMeanLon + 1.915 * Math.sin(sunMeanAnom * DEG) + 0.02 * Math.sin(2 * sunMeanAnom * DEG),
  );
  const sunEq = eclipticToEquatorial(sunEclLon, 0, obliquity);
  const sunLat = sunEq.decDeg;
  const sunLon = wrap180(sunEq.raDeg - gmst);

  // --- Moon (Meeus truncated terms, ~0.3° accuracy) ---
  const moonL = wrap360(218.316 + 13.176396 * d);
  const moonM = wrap360(134.963 + 13.064993 * d);
  const moonF = wrap360(93.272 + 13.22935 * d);
  const moonD = wrap360(297.850 + 12.190749 * d);

  const moonEclLon = wrap360(
    moonL +
      6.289 * Math.sin(moonM * DEG) +
      1.274 * Math.sin((2 * moonD - moonM) * DEG) +
      0.658 * Math.sin(2 * moonD * DEG) +
      0.214 * Math.sin(2 * moonM * DEG) -
      0.186 * Math.sin(sunMeanAnom * DEG),
  );
  const moonEclLat =
    5.128 * Math.sin(moonF * DEG) +
    0.28 * Math.sin((moonM + moonF) * DEG) +
    0.277 * Math.sin((moonM - moonF) * DEG) +
    0.173 * Math.sin((2 * moonD - moonF) * DEG);

  const moonEq = eclipticToEquatorial(moonEclLon, moonEclLat, obliquity);
  const moonLat = moonEq.decDeg;
  const moonLon = wrap180(moonEq.raDeg - gmst);

  // Phase elongation & illuminated fraction
  const elongationDeg = wrap360(moonEclLon - sunEclLon);
  const illumination = (1 - Math.cos(elongationDeg * DEG)) / 2;
  const illuminationPct = Math.round(illumination * 100);
  const phaseName = getMoonPhaseName(elongationDeg);
  const moonAgeDays = (elongationDeg / 360) * 29.53059;
  const isWaxing = elongationDeg < 180;

  return {
    timestamp: date.toISOString(),
    gmstDeg: gmst,
    sun: { lat: sunLat, lon: sunLon, raDeg: sunEq.raDeg, decDeg: sunEq.decDeg },
    moon: {
      lat: moonLat,
      lon: moonLon,
      raDeg: moonEq.raDeg,
      decDeg: moonEq.decDeg,
      elongationDeg,
      illumination,
      illuminationPct,
      phaseName,
      moonAgeDays,
      isWaxing,
    },
  };
}

/**
 * Generates an accurate GeoJSON Polygon covering the Earth's night hemisphere
 * (solar altitude <= 0°) from the live subsolar latitude & longitude.
 */
export function buildTerminatorGeoJSON(sunLatDeg, sunLonDeg) {
  const latR = sunLatDeg * DEG;
  const absTan = Math.abs(Math.tan(latR));
  const coords = [];

  for (let lon = -180; lon <= 180; lon += 2) {
    const ha = (lon - sunLonDeg) * DEG;
    const termLat =
      absTan < 1e-4 ? 0 : Math.atan(-Math.cos(ha) / Math.tan(latR)) * RAD;
    coords.push([lon, Math.max(-89.9, Math.min(89.9, termLat))]);
  }

  // Close along whichever pole is currently in polar night
  const darkPoleLat = sunLatDeg >= 0 ? -89.9 : 89.9;
  const ring = [...coords, [180, darkPoleLat], [-180, darkPoleLat], coords[0]];

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { role: 'night' },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}

/**
 * Short human-readable celestial coordinate (e.g. "23.1°S, 20.9°E")
 */
export function formatShortCoord(lat, lon) {
  return `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
}
