# Contributing to RailOrbit

No single public satellite API broadcasts live GPS positions for every train in the world, so RailOrbit uses a **pluggable adapter registry** (`src/services/liveAdapters.js`). Contributions that connect additional open regional/national feeds (India NTES/open GTFS-RT, Switzerland SBB, Germany DB, France SNCF, UK Network Rail, Japan JR, etc.) are warmly welcomed.

## Adapter Interface

Add an object to `LIVE_ADAPTERS` in `src/services/liveAdapters.js`:

```js
export const myCountryAdapter = {
  id: 'my-country-rail',
  name: 'National Rail Open Feed',
  region: 'Europe', // 'India' | 'Asia' | 'Europe' | 'Americas' | 'Oceania/Africa'
  country: 'Country Name',
  url: 'https://example.org/trains.json',
  license: 'CC BY 4.0',
  async fetchTrains() {
    const res = await fetch(this.url);
    const data = await res.json();
    return data.map((t) => ({
      id: `my-${t.id}`,
      number: String(t.number),
      name: t.name,
      operator: t.operator,
      region: 'Europe',
      country: 'Country Name',
      scope: 'National', // or 'International'
      sourceType: 'live',
      sourceLabel: 'LIVE GPS · Provider',
      biome: 'european-hsr',
      modelType: 'highspeed-aerodynamic', // | 'lhb-express' | 'panoramic-alpine' | 'double-decker'
      accentColor: '#10b981',
      lat: t.lat,
      lon: t.lon,
      headingDeg: t.heading || 0,
      speedKmh: t.speedKmh || 0,
      maxKmh: 200,
      elevationM: t.elevationM || 0,
      progress: 0.5,
      electrified: true,
      stops: [{ code: 'ORG', name: 'Origin', lon: t.lon, lat: t.lat, time: '08:00' }],
      corridor: [[t.lon, t.lat, 0]],
    }));
  },
};
```

> **Note**: Direct browser calls require the API endpoint to emit `Access-Control-Allow-Origin: *`. For feeds without CORS headers, include a small optional proxy server script in `contrib/proxy/`.
