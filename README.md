# RailOrbit

**Open-source global 3D train tracker** powered by strictly keyless open maps, satellite imagery, 3D DEM terrain, OSM 3D buildings, live public rail telemetry feeds, and an interactive real-life **Three.js** train & surroundings viewer.

## Features

- **Keyless Interactive Map & 3D Globe (`MapLibre GL JS`)**
  - Switchable basemaps: **Radar** (default TrainRadar-inspired dark emerald/slate shaded satellite terrain with glowing Natural Earth country borders & crisp city labels), **Relief** (Esri World Topo), **Map** (Esri World Street Map), **OSM** (OpenStreetMap), and **Sat** (Esri World Imagery). Backed by offline-bundled Natural Earth country shapes (`world-atlas/countries-110m.json`) so continents and borders render instantaneously even offline.
  - Heading-rotated, color-coded miniature **3D train coach sprites** rendered in a single GPU WebGL layer (blue HSR/EMU, amber Express, teal Live GPS/Scenic, red Premier/Alpine, purple Commuter/Luxury).
  - Toggle between true-scale **3D Globe** and **2D Flat Map** projection, plus **adaptive 3D DEM terrain** (AWS Open Data / Mapzen Terrarium, enabled at regional zoom ≥ 6.8 for zero lag) and **OpenFreeMap 3D extruded OSM buildings** (zoom 14+).
- **Interactive 3D Train & Surroundings Viewer (`Three.js`)**
  - **Endless smoothly forming double-track railway corridor**: 1,240 m subdivided dark angular crushed-granite ballast bed with concrete drainage curbs, twin parallel tracks (`2,200` tightly packed weathered concrete sleepers & Pandrol clips across 1,040 m), Vignoles rails, three seamless 600 m terrain chunks (zero horizon cliff edge), C¹ route-matched upcoming track curves & grade easements (kept dead-straight under all coaches), horizon-emergence scaling, and smooth station arrival/departure gliding.
  - **Rich trackside junction & alpine surroundings**: curving turnout/branch crossover track with yellow-black safety barrier, orange-red track-maintenance excavator, utility van, high-vis crew & red-roofed cabin; meandering glacial valley river; lush woodland treeline & grass curb tufts; **craggy snow-chute alpine peaks** with dark evergreen skirts and **animated drifting 3D mountain snowfall** above **rolling green hills carpeted with instanced spruce forests**.
  - **Bespoke photo-matched 3D trainsets** via parametric lofted nose meshes & UV-mapped liveries: **JR East E5 Hayabusa Shinkansen** (Tokiwa Green + Tsutsuji Pink + Hiun White + acoustic shark fins), **JR Central N700S Supreme** (Dual Supreme Wing beak + teardrop LED headlights), and **Indian Railways Vande Bharat Express / Train 18** (royal-blue/saffron horseshoe mask, flat-raked white nose, twin vertical headlight pods, wiper arms & emblem plaque).
  - **100% solid covered exterior locomotives, coaches & tail cars** with painted **locomotive class/road-number/shed nameplates** (`WAP-7`, `WAP-5`, `WDP-4D`, `TRAIN 18 DTC`, `E5`, `CR400AF`, `Class 374`, `Ge 4/4 III`, `GE P42DC`, etc.), **coach designation boards** on every car (`EC-1`, `C-1`, `B-1`, `A-1`, `PC`, `PAN-1`, etc.), HV roof busbars/insulators/horns, mirrors, boarding steps, brake hoses, and clickable consist chips.
  - **Detailed articulated railway bogies** beneath every car: authentic **3-axle `Co-Co` bogies** on heavy locomotives (`WAP-7`, `WDP-4D`, `NR Class`, `NJ2`) and **2-axle `Bo-Bo` bogies** on EMUs & coaches — welded H-frame sidebeams, flanged steel wheels, ventilated brake discs with red calipers, bolted axleboxes, helical coil springs, secondary rubber air-spring bellows, hydraulic vertical & yaw dampers, traction motors/gearboxes, sand pipes, and underframe air reservoirs.
  - 7 camera modes (**keys `1`–`7`**): **Chase**, **Pilot Room**, **Coach Seat** (real coach labels + left/right open windows), **Bogie** (close-up on spinning wheels, discs, springs & rail contact), **Trackside**, **Orbit**, and **Aerial**, plus **Station (`S`)**, **Day (`D`)**, and **Map (`M`)** shortcuts.
  - **Map**, **Split**, and **3D Visual** view modes.
- **Hybrid Live + Global Coverage & Local Weather**
  - **3 Live Keyless GPS Feeds (zero API keys, CORS-enabled)**:
    - **Finland**: Fintraffic / Digitraffic (`rata.digitraffic.fi`, CC BY 4.0)
    - **USA & Canada**: Amtraker v3 (Amtrak, Brightline, VIA Rail)
    - **Boston Metro (USA)**: MassDOT MBTA v3 Commuter Rail
  - **Live Local Weather (Open-Meteo → `wttr.in` backup, zero API keys)**: Real-time ambient temperature (`°C`/`°F`), feels-like, condition, humidity, wind speed (`km/h`/`mph`) & compass direction with instant `localStorage` caching and `AbortController` timeouts.
  - **53 Curated Global Flagship Corridors** (transparently marked `SCHEDULE`): 16 Indian national corridors covering North, South, East, West, Central, Desert, Coastal, Himalayan & Northeast zones + 37 major international & national routes spanning 33 countries across Asia, Europe, Americas, Africa, and Oceania. *(Major national live feeds such as Indian Railways NTES, China 12306, JR, SNCF, and DB require private API keys/server proxies and cannot be polled directly from a strictly keyless browser client.)*
- **Shareable Deep Links**
  - URL hash encodes `#train=<id>&view=<globe|split|3d>&cam=<chase|cab|coach|bogie|side|orbit|aerial>` for instant sharing.

## Run Locally

```bash
npm install
npm run dev
```

Build a portable static bundle (works with zero backend on GitHub Pages, Cloudflare Pages, Netlify, Vercel, or any static host):

```bash
npm run build
# Output is in ./dist (configured with base: './')
```

## Contributing a Country Rail Feed

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the simple adapter interface to plug in any national or regional live GTFS-RT / JSON railway feed.

## Data Attributions

- **Satellite Imagery**: Powered by [Esri](https://www.esri.com) | Esri, Maxar, Earthstar Geographics, and the GIS User Community.
- **Cloudless Satellite**: Sentinel-2 cloudless by EOX.
- **3D Elevation DEM**: AWS Open Data / Mapzen Terrarium.
- **3D Buildings & Vector Data**: OpenFreeMap / OpenMapTiles / © OpenStreetMap contributors.
- **Live Finland Rail**: Fintraffic / Digitraffic (CC BY 4.0).
- **Live US/CA Rail**: Amtraker v3 community API.
- **Local Weather**: [Open-Meteo](https://open-meteo.com/) free open weather API (CC BY 4.0).
