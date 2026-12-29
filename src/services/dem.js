/**
 * Keyless Elevation DEM (AWS Open Data Terrarium) + Satellite Imagery (Esri World Imagery)
 * 3x3 tile mosaic fetcher for draping real-world ground and relief into Three.js 3D scenes.
 * Both hosts return Access-Control-Allow-Origin: * on GET requests.
 */

const TERRARIUM_URL = (z, x, y) =>
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

const SATELLITE_URL = (z, x, y) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;

const mosaicCache = new Map();
const MAX_CACHE = 16;

function lonLatToTile(lon, lat, z) {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return { x, y, n };
}

function tileMetersAtLat(lat, z) {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z * 256;
}

function loadCorsImage(url, timeoutMs = 6500) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => {
      img.src = '';
      reject(new Error(`Timeout loading ${url}`));
    }, timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = (err) => {
      clearTimeout(timer);
      reject(err);
    };
    img.src = url;
  });
}

function decodeTerrariumPixel(r, g, b) {
  return r * 256 + g + b / 256 - 32768;
}

/**
 * Fetches a 3x3 mosaic centered on (lat, lon) at zoom `z` (default 13 ≈ 1.4 km × 3 ≈ 4.2 km).
 * Returns satellite canvas + Float32Array DEM grid + world metric dimensions.
 */
export async function fetchRealTerrainPatch(lat, lon, zoom = 13) {
  const { x: cx, y: cy, n } = lonLatToTile(lon, lat, zoom);
  const key = `${zoom}:${cx}:${cy}`;
  if (mosaicCache.has(key)) {
    return mosaicCache.get(key);
  }

  const tileSize = 256;
  const mosaicSize = tileSize * 3;
  const satCanvas = document.createElement('canvas');
  satCanvas.width = mosaicSize;
  satCanvas.height = mosaicSize;
  const satCtx = satCanvas.getContext('2d');
  // Pre-fill natural earth base so any single slow/missing tile never renders as a black void square
  satCtx.fillStyle = '#4e6340';
  satCtx.fillRect(0, 0, mosaicSize, mosaicSize);

  const demCanvas = document.createElement('canvas');
  demCanvas.width = mosaicSize;
  demCanvas.height = mosaicSize;
  const demCtx = demCanvas.getContext('2d', { willReadFrequently: true });

  let satLoadedCount = 0;
  let demLoadedCount = 0;

  const jobs = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const tx = ((cx + dx) % n + n) % n;
      const ty = Math.max(0, Math.min(n - 1, cy + dy));
      const ox = (dx + 1) * tileSize;
      const oy = (dy + 1) * tileSize;

      jobs.push(
        loadCorsImage(SATELLITE_URL(zoom, tx, ty))
          .then((img) => {
            satCtx.drawImage(img, ox, oy, tileSize, tileSize);
            satLoadedCount += 1;
          })
          .catch(() => null),
      );

      // Terrarium tiles are clearest up to zoom 12–13 globally
      jobs.push(
        loadCorsImage(TERRARIUM_URL(zoom, tx, ty))
          .then((img) => {
            demCtx.drawImage(img, ox, oy, tileSize, tileSize);
            demLoadedCount += 1;
          })
          .catch(() => null),
      );
    }
  }

  await Promise.all(jobs);

  const patchSpanMeters = tileMetersAtLat(lat, zoom) * 3;
  let heightSamples = null;
  let centerElevationM = 0;
  let minElev = 0;
  let maxElev = 0;

  if (demLoadedCount > 0) {
    try {
      const gridRes = 96;
      const pixels = demCtx.getImageData(0, 0, mosaicSize, mosaicSize).data;
      heightSamples = new Float32Array(gridRes * gridRes);
      minElev = Infinity;
      maxElev = -Infinity;

      for (let gy = 0; gy < gridRes; gy += 1) {
        const py = Math.min(
          mosaicSize - 1,
          Math.floor((gy / (gridRes - 1)) * (mosaicSize - 1)),
        );
        for (let gx = 0; gx < gridRes; gx += 1) {
          const px = Math.min(
            mosaicSize - 1,
            Math.floor((gx / (gridRes - 1)) * (mosaicSize - 1)),
          );
          const idx = (py * mosaicSize + px) * 4;
          const elev = decodeTerrariumPixel(pixels[idx], pixels[idx + 1], pixels[idx + 2]);
          const safeElev = Number.isFinite(elev) && elev > -500 && elev < 9000 ? elev : 0;
          heightSamples[gy * gridRes + gx] = safeElev;
          if (safeElev < minElev) minElev = safeElev;
          if (safeElev > maxElev) maxElev = safeElev;
        }
      }
      const centerIdx = Math.floor(gridRes / 2) * gridRes + Math.floor(gridRes / 2);
      centerElevationM = heightSamples[centerIdx] || 0;
    } catch {
      heightSamples = null;
    }
  }

  const result = {
    key,
    zoom,
    lat,
    lon,
    satCanvas: satLoadedCount >= 3 ? satCanvas : null,
    satLoadedCount,
    demLoadedCount,
    hasRealSat: satLoadedCount >= 3,
    hasRealDem: Boolean(heightSamples),
    gridRes: 96,
    heightSamples,
    centerElevationM,
    minElevM: Number.isFinite(minElev) ? minElev : 0,
    maxElevM: Number.isFinite(maxElev) ? maxElev : 0,
    patchSpanMeters,
  };

  if (mosaicCache.size >= MAX_CACHE) {
    const oldest = mosaicCache.keys().next().value;
    mosaicCache.delete(oldest);
  }
  mosaicCache.set(key, result);
  return result;
}
