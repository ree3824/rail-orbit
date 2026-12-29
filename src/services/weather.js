import { compassLabel, formatSpeed } from './geo.js';

/**
 * Bulletproof strictly keyless live local weather service.
 *
 * Fixes slow/stuck "Loading weather..." states via:
 *   1. Universal AbortController timeout (no AbortSignal.timeout incompatibility on older mobile browsers/WebViews)
 *   2. Instant 0 ms spatial (~25 km) + temporal cache backed by localStorage
 *   3. In-flight request deduplication (prevents duplicate calls when clicking fast)
 *   4. Automatic backup provider fallback: Open-Meteo (primary, CORS *) -> wttr.in (backup, CORS *)
 */

const FRESH_TTL_MS = 10 * 60 * 1000;
const STALE_TTL_MS = 2 * 60 * 60 * 1000;
const STORAGE_KEY = 'railorbit_weather_cache_v1';

const weatherCache = new Map();
const inflightRequests = new Map();

// Hydrate cache from localStorage silently so reloads display weather instantly
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  const now = Date.now();
  Object.entries(saved).forEach(([k, v]) => {
    if (v && Number.isFinite(v.tempC) && now - v.fetchedAt < STALE_TTL_MS) {
      weatherCache.set(k, v);
    }
  });
} catch {
  // Ignore storage restrictions (private browsing, etc.)
}

function persistCache() {
  try {
    const obj = {};
    const entries = [...weatherCache.entries()].slice(-40);
    entries.forEach(([k, v]) => {
      obj[k] = v;
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

const WMO_LABELS = {
  0: 'Clear',
  1: 'Mostly Clear',
  2: 'Partly Cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime Fog',
  51: 'Light Drizzle',
  53: 'Drizzle',
  55: 'Dense Drizzle',
  56: 'Freezing Drizzle',
  57: 'Freezing Drizzle',
  61: 'Light Rain',
  63: 'Rain',
  65: 'Heavy Rain',
  66: 'Freezing Rain',
  67: 'Freezing Rain',
  71: 'Light Snow',
  73: 'Snow',
  75: 'Heavy Snow',
  77: 'Snow Grains',
  80: 'Light Showers',
  81: 'Showers',
  82: 'Heavy Showers',
  85: 'Snow Showers',
  86: 'Heavy Snow Showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm',
  99: 'Severe Storm',
};

function cacheKeyFor(lat, lon) {
  return `${Math.round(lat * 4) / 4}:${Math.round(lon * 4) / 4}`;
}

async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromOpenMeteo(lat, lon, baseUrl = 'https://api.open-meteo.com') {
  const url =
    `${baseUrl}/v1/forecast` +
    `?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
    `&current=temperature_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,weather_code,relative_humidity_2m` +
    `&wind_speed_unit=kmh`;

  const data = await fetchJsonWithTimeout(url, 7500);
  const c = data?.current;
  if (!c || !Number.isFinite(Number(c.temperature_2m))) return null;

  const wmoCode = Number(c.weather_code);
  return {
    tempC: Number(c.temperature_2m),
    feelsLikeC: Number.isFinite(Number(c.apparent_temperature)) ? Number(c.apparent_temperature) : null,
    windKmh: Number.isFinite(Number(c.wind_speed_10m)) ? Number(c.wind_speed_10m) : null,
    windDirDeg: Number.isFinite(Number(c.wind_direction_10m)) ? Number(c.wind_direction_10m) : null,
    humidityPct: Number.isFinite(Number(c.relative_humidity_2m)) ? Number(c.relative_humidity_2m) : null,
    wmoCode: Number.isFinite(wmoCode) ? wmoCode : null,
    condition: WMO_LABELS[wmoCode] || 'Fair',
    provider: baseUrl.startsWith('http') ? 'Open-Meteo' : 'Open-Meteo (Relay)',
    fetchedAt: Date.now(),
  };
}

/**
 * Classifies live weather telemetry (Open-Meteo WMO code or wttr.in text) into
 * structured 3D atmospheric effect state: clear | cloudy | fog | rain | storm | snow.
 */
export function classifyWeatherEffect(weather) {
  if (!weather) return { kind: 'clear', intensity: 0, label: 'Clear', windKmh: 0 };
  const code = Number.isFinite(weather.wmoCode) ? weather.wmoCode : null;
  const txt = String(weather.condition || '').toLowerCase();
  const windKmh = Number.isFinite(weather.windKmh) ? weather.windKmh : 0;

  if (code === 95 || code === 96 || code === 99 || /thunder|lightning|squall|severe storm/.test(txt)) {
    return { kind: 'storm', intensity: 1.0, label: 'Storm', windKmh };
  }
  if (code === 75 || code === 86 || /heavy snow|blizzard|blowing snow/.test(txt)) {
    return { kind: 'snow', intensity: 1.0, label: 'Heavy Snow', windKmh };
  }
  if (
    (code !== null && [71, 73, 77, 85].includes(code)) ||
    /snow|sleet|flurr|ice pellet|freezing/.test(txt)
  ) {
    return { kind: 'snow', intensity: code === 71 ? 0.48 : 0.78, label: 'Snow', windKmh };
  }
  if (code === 65 || code === 67 || code === 82 || /heavy rain|torrential|heavy shower|downpour/.test(txt)) {
    return { kind: 'rain', intensity: 1.0, label: 'Heavy Rain', windKmh };
  }
  if ((code !== null && [63, 81, 55, 57, 66].includes(code)) || /moderate rain|\brain\b|shower/.test(txt)) {
    const isLight = /light|patchy/.test(txt);
    return { kind: 'rain', intensity: isLight ? 0.45 : 0.78, label: isLight ? 'Light Rain' : 'Rain', windKmh };
  }
  if ((code !== null && [51, 53, 56, 61, 80].includes(code)) || /drizzle|sprinkle/.test(txt)) {
    return { kind: 'rain', intensity: 0.42, label: 'Drizzle', windKmh };
  }
  if (code === 45 || code === 48 || /fog|mist|haze|smoke/.test(txt)) {
    const dense = code === 48 || /dense|heavy|rime|freezing fog|thick/.test(txt);
    const mildHaze = /haze|smoke/.test(txt) && !/fog|mist/.test(txt);
    return {
      kind: 'fog',
      intensity: dense ? 1.0 : mildHaze ? 0.34 : 0.82,
      label: dense ? 'Dense Fog' : mildHaze ? 'Haze' : 'Fog',
      windKmh,
    };
  }
  if (code === 3 || /overcast/.test(txt)) {
    return { kind: 'cloudy', intensity: 0.65, label: 'Overcast', windKmh };
  }
  if (code === 2 || /cloud/.test(txt)) {
    return { kind: 'cloudy', intensity: 0.35, label: 'Cloudy', windKmh };
  }
  return { kind: 'clear', intensity: 0, label: 'Clear', windKmh };
}

async function fetchFromWttr(lat, lon, baseUrl = 'https://wttr.in') {
  const url = `${baseUrl}/${lat.toFixed(2)},${lon.toFixed(2)}?format=j1`;
  const data = await fetchJsonWithTimeout(url, 7500);
  const c = data?.current_condition?.[0];
  if (!c || !Number.isFinite(Number(c.temp_C))) return null;

  return {
    tempC: Number(c.temp_C),
    feelsLikeC: Number.isFinite(Number(c.FeelsLikeC)) ? Number(c.FeelsLikeC) : null,
    windKmh: Number.isFinite(Number(c.windspeedKmph)) ? Number(c.windspeedKmph) : null,
    windDirDeg: Number.isFinite(Number(c.winddirDegree)) ? Number(c.winddirDegree) : null,
    humidityPct: Number.isFinite(Number(c.humidity)) ? Number(c.humidity) : null,
    wmoCode: null,
    condition: String(c.weatherDesc?.[0]?.value || 'Fair').trim() || 'Fair',
    provider: baseUrl.startsWith('http') ? 'wttr.in' : 'wttr.in (Relay)',
    fetchedAt: Date.now(),
  };
}

export function getCachedWeather(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const cached = weatherCache.get(cacheKeyFor(lat, lon));
  if (cached && Date.now() - cached.fetchedAt < STALE_TTL_MS) {
    return cached;
  }
  return null;
}

export function formatTemperature(tempC, unit = 'metric') {
  if (!Number.isFinite(tempC)) return '—';
  if (unit === 'imperial') return `${((tempC * 9) / 5 + 32).toFixed(1)}°F`;
  return `${tempC.toFixed(1)}°C`;
}

export function formatWind(windKmh, windDirDeg, unit = 'metric') {
  if (!Number.isFinite(windKmh)) return '—';
  const speed = formatSpeed(windKmh, unit);
  const dir = Number.isFinite(windDirDeg) ? ` ${compassLabel(windDirDeg)}` : '';
  return `${speed}${dir}`;
}

async function resolveFirstValid(jobs) {
  const validPromises = jobs.map((p) =>
    p.then((val) => {
      if (val && Number.isFinite(val.tempC)) return val;
      throw new Error('empty');
    }),
  );
  return Promise.any(validPromises);
}

export async function fetchLocationWeather(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const key = cacheKeyFor(lat, lon);
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < FRESH_TTL_MS) {
    return cached;
  }

  if (inflightRequests.has(key)) {
    return inflightRequests.get(key);
  }

  const job = (async () => {
    try {
      // Race both keyless direct providers in parallel (instant response from whichever wins!)
      let result = await resolveFirstValid([
        fetchFromOpenMeteo(lat, lon),
        fetchFromWttr(lat, lon),
      ]).catch(() => null);

      // Silent same-origin Vite preview proxy fallback (only when running locally, never on static hosts)
      const isLocalProxyHost =
        typeof window !== 'undefined' &&
        /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname || '');
      if (!result && isLocalProxyHost) {
        result = await resolveFirstValid([
          fetchFromOpenMeteo(lat, lon, '/wx-open-meteo'),
          fetchFromWttr(lat, lon, '/wx-wttr'),
        ]).catch(() => null);
      }

      if (result) {
        weatherCache.set(key, result);
        persistCache();
        return result;
      }
      return cached || null;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, job);
  return job;
}
