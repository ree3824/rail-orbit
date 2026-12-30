import './styles/tokens.css';
import './styles/main.css';
import { createAppUI } from './ui/appUI.js';
import { GlobeMap } from './map/globeMap.js';
import { createSpaceBackdrop } from './map/spaceBackdrop.js';
import { computeCelestialState } from './services/celestial.js';
import { TrainSceneViewer } from './scene3d/trainSceneViewer.js';
import {
  LIVE_ADAPTERS,
  createShowcaseState,
  hydrateDigitrafficTrain,
  updateShowcasePositions,
} from './services/liveAdapters.js';
import { fetchLocationWeather, getCachedWeather } from './services/weather.js';

function parseHashState() {
  const raw = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(raw);
  return {
    train: params.get('train'),
    view: ['globe', 'split', '3d'].includes(params.get('view')) ? params.get('view') : 'globe',
    cam: ['chase', 'cab', 'coach', 'bogie', 'side', 'orbit', 'aerial'].includes(params.get('cam'))
      ? params.get('cam')
      : 'chase',
  };
}

function writeHashState(trainId, viewMode, camMode) {
  const params = new URLSearchParams();
  if (trainId) params.set('train', trainId);
  if (viewMode && viewMode !== 'globe') params.set('view', viewMode);
  if (camMode && camMode !== 'chase') params.set('cam', camMode);
  const next = params.toString();
  const desired = next ? `#${next}` : '';
  if (window.location.hash !== desired) {
    window.history.replaceState(null, '', desired || window.location.pathname + window.location.search);
  }
}

function init() {
  const root = document.getElementById('app');
  const initialHash = parseHashState();

  const showcaseTrains = createShowcaseState();
  updateShowcasePositions(showcaseTrains, Date.now());
  let liveTrains = [];
  let selectedId = initialHash.train || null;
  let viewMode = initialHash.view;
  let cameraMode = initialHash.cam;
  let autoFollow = false;
  let weatherReqId = 0;

  const getAllTrains = () => [...showcaseTrains, ...liveTrains];
  const getSelectedTrain = () => (selectedId ? getAllTrains().find((t) => t.id === selectedId) || null : null);
  const getDefault3dTrain = () => getSelectedTrain() || showcaseTrains.find((t) => t.id === 'vande-bharat-22436') || showcaseTrains[0];

  async function syncWeatherForTrain(train, isRetry = false) {
    if (!train || !Number.isFinite(train.lat) || !Number.isFinite(train.lon)) return;
    const instant = getCachedWeather(train.lat, train.lon);
    if (instant) {
      train.weather = instant;
      train.weatherStatus = 'ready';
      ui.updateSelectedTelemetry(train);
    } else if (!train.weather) {
      train.weatherStatus = 'loading';
      ui.updateSelectedTelemetry(train);
    }
    const reqId = ++weatherReqId;
    const targetId = train.id;
    try {
      const w = await fetchLocationWeather(train.lat, train.lon);
      if (reqId !== weatherReqId || selectedId !== targetId) return;
      if (w) {
        train.weather = w;
        train.weatherStatus = 'ready';
      } else if (!train.weather) {
        train.weatherStatus = isRetry ? 'unavailable' : 'loading';
        if (!isRetry) {
          setTimeout(() => {
            if (selectedId === targetId && !train.weather) syncWeatherForTrain(train, true);
          }, 3500);
        }
      }
      ui.updateSelectedTelemetry(train);
    } catch {
      if (reqId === weatherReqId && selectedId === targetId && !train.weather) {
        train.weatherStatus = isRetry ? 'unavailable' : 'loading';
        if (!isRetry) {
          setTimeout(() => {
            if (selectedId === targetId && !train.weather) syncWeatherForTrain(train, true);
          }, 3500);
        }
        ui.updateSelectedTelemetry(train);
      }
    }
  }

  let globeMap;
  let sceneViewer;

  const ui = createAppUI(root, {
    onSelectTrain: async (id) => {
      selectedId = id;
      const train = getSelectedTrain();
      if (!train) return;

      ui.selectTrain(train, true);
      syncWeatherForTrain(train);
      sceneViewer.setTrain(train);
      ui.setCoachOptions(sceneViewer.getCoachOptions(), sceneViewer.coachIndex);
      ui.setStockMeta(sceneViewer.getStockMeta());
      globeMap.syncSelectedRoute(train);
      globeMap.syncTrainMarkers(getAllTrains(), selectedId);
      if (viewMode !== '3d') {
        globeMap.flyToTrain(train, { zoom: train.sourceType === 'live' ? 9.5 : 10.6, pitch: 60 });
      }
      writeHashState(selectedId, viewMode, cameraMode);

      if (train.isLiveDetailPending) {
        const updated = await hydrateDigitrafficTrain(train);
        if (selectedId === updated.id) {
          ui.selectTrain(updated, true);
          syncWeatherForTrain(updated);
        }
      }
    },
    onViewModeChange: (mode) => {
      viewMode = mode;
      ui.setViewMode(mode);
      const needsScene = mode === '3d' || mode === 'split';
      sceneViewer.setActive(needsScene);
      spaceBackdrop?.setActive(mode !== '3d');
      const train = getSelectedTrain();
      if (needsScene && train) {
        sceneViewer.setTrain(train);
      }
      if (mode === 'globe' || mode === 'split') {
        requestAnimationFrame(() => {
          globeMap.resize();
          globeMap.map.triggerRepaint();
        });
        setTimeout(() => {
          globeMap.resize();
          globeMap.map.triggerRepaint();
        }, 120);
      }
      writeHashState(selectedId, viewMode, cameraMode);
    },
    onCameraModeChange: (cam) => {
      cameraMode = cam;
      ui.setCameraMode(cam);
      sceneViewer.setCameraMode(cam);
      ui.setCoachOptions(sceneViewer.getCoachOptions(), sceneViewer.coachIndex);
      writeHashState(selectedId, viewMode, cameraMode);
    },
    onJumpToCar: (carIdx, isLead, isTail) => {
      viewMode = '3d';
      ui.setViewMode('3d');
      sceneViewer.setActive(true);
      if (isLead) {
        cameraMode = 'cab';
      } else if (isTail) {
        cameraMode = 'orbit';
      } else {
        cameraMode = 'coach';
        const coachList = sceneViewer.getCoachOptions();
        const foundIdx = Math.max(0, Math.min(coachList.length - 1, carIdx - 1));
        sceneViewer.setCoachIndex(foundIdx);
      }
      ui.setCameraMode(cameraMode);
      sceneViewer.setCameraMode(cameraMode);
      ui.setCoachOptions(sceneViewer.getCoachOptions(), sceneViewer.coachIndex);
      writeHashState(selectedId, viewMode, cameraMode);
    },
    onInteriorLook: (dir) => {
      sceneViewer.setInteriorLook(dir);
    },
    onCoachChange: (idx) => {
      sceneViewer.setCoachIndex(idx);
    },
    onSolarOverride: (hour) => {
      sceneViewer.setHourOverride(hour);
      const train = getSelectedTrain();
      if (train) ui.updateSelectedTelemetry(train);
    },
    onStationToggle: (enabled) => {
      sceneViewer.setStationOverride(enabled);
      ui.showToast(enabled ? 'Stopped at railway station platform' : 'Departing station onto main line');
    },
    onWeatherOverride: (mode) => {
      sceneViewer.setWeatherOverride(mode);
    },
    onBasemapChange: (mode) => globeMap.setBasemap(mode),
    onProjectionChange: (proj) => {
      globeMap.setProjection(proj);
      spaceBackdrop?.setCamera(globeMap.getCameraState());
    },
    onLayerToggle: (key, enabled) => {
      if (key === 'terrain') globeMap.setTerrainEnabled(enabled);
      else if (key === 'buildings') globeMap.setBuildingsEnabled(enabled);
      else if (key === 'corridors') globeMap.setCorridorsEnabled(enabled);
      else if (key === 'stations') globeMap.setStationsEnabled(enabled);
    },
    onResetGlobe: () => {
      if (viewMode === '3d') {
        viewMode = 'globe';
        ui.setViewMode('globe');
        sceneViewer.setActive(false);
        setTimeout(() => globeMap.resize(), 40);
      }
      autoFollow = false;
      ui.setAutoFollow(false);
      globeMap.resetGlobe();
    },
    onFitRoute: (train) => globeMap.fitRoute(train),
    onFlyToStation: (lat, lon) =>
      globeMap.map.flyTo({ center: [lon, lat], zoom: 13.5, pitch: 62, duration: 1200 }),
    onToggleAutoFollow: () => {
      autoFollow = !autoFollow;
      globeMap.setAutoFollow(autoFollow);
      ui.setAutoFollow(autoFollow);
      ui.showToast(autoFollow ? 'Auto-following train on satellite globe' : 'Free camera unlocked');
    },
    onRefreshFeeds: () => fetchLiveFeeds(true),
    onFlyToCelestial: (body) => globeMap.flyToCelestial(body),
    onToggleNightOverlay: (enabled) => globeMap.setNightOverlayEnabled(enabled),
  });

  const { mapContainer, sceneContainer, starfieldCanvas } = ui.getContainers();
  const spaceBackdrop = starfieldCanvas ? createSpaceBackdrop(starfieldCanvas) : null;

  globeMap = new GlobeMap(mapContainer, {
    onSelectTrain: (id) => {
      selectedId = id;
      const train = getSelectedTrain();
      if (!train) return;
      ui.selectTrain(train, true);
      syncWeatherForTrain(train);
      sceneViewer.setTrain(train);
      ui.setCoachOptions(sceneViewer.getCoachOptions(), sceneViewer.coachIndex);
      ui.setStockMeta(sceneViewer.getStockMeta());
      globeMap.syncSelectedRoute(train);
      globeMap.syncTrainMarkers(getAllTrains(), selectedId);
      globeMap.flyToTrain(train, { zoom: 10.8, pitch: 60 });
      writeHashState(selectedId, viewMode, cameraMode);
    },
    onPointerCoord: (lat, lon) => ui.setPointerCoord(lat, lon),
  });

  globeMap.onAutoFollowChange = (val) => {
    autoFollow = val;
    ui.setAutoFollow(val);
  };

  sceneViewer = new TrainSceneViewer(sceneContainer, {
    onPatchStatus: (status) => ui.setPatchStatus(status),
    onInteriorLookChange: (dir) => ui.setInteriorLookState(dir),
  });
  sceneViewer.setCameraMode(cameraMode);

  // Sync initial view & train once map loads
  ui.setViewMode(viewMode);
  ui.setCameraMode(cameraMode);
  ui.setTrains(showcaseTrains, 0, showcaseTrains.length, 'Loading live GPS feeds…');

  const initialTrain = getSelectedTrain();
  const initial3dTrain = getDefault3dTrain();
  if (initialTrain) {
    ui.selectTrain(initialTrain, Boolean(initialHash.train));
    syncWeatherForTrain(initialTrain);
  }
  sceneViewer.setTrain(initial3dTrain);
  ui.setCoachOptions(sceneViewer.getCoachOptions(), sceneViewer.coachIndex);
  ui.setStockMeta(sceneViewer.getStockMeta());
  sceneViewer.setActive(viewMode === '3d' || viewMode === 'split');

  // Queue initial corridors & train markers immediately so style.load paints them even before remote tiles finish!
  globeMap.syncCorridors(getAllTrains());
  globeMap.syncSelectedRoute(initialTrain);
  globeMap.syncTrainMarkers(getAllTrains(), selectedId);

  let currentCelestial = computeCelestialState(new Date());
  ui.updateCelestialStatus(currentCelestial);
  globeMap.updateCelestial(currentCelestial);
  spaceBackdrop?.setCelestial(currentCelestial);
  spaceBackdrop?.setCamera(globeMap.getCameraState());

  globeMap.map.on('move', () => {
    if (!spaceBackdrop || viewMode === '3d') return;
    spaceBackdrop.setCamera(globeMap.getCameraState());
  });

  setInterval(() => {
    if (document.hidden) return;
    currentCelestial = computeCelestialState(new Date());
    ui.updateCelestialStatus(currentCelestial);
    globeMap.updateCelestial(currentCelestial);
    spaceBackdrop?.setCelestial(currentCelestial);
  }, 30000);

  globeMap.map.on('load', () => {
    globeMap.syncCorridors(getAllTrains());
    globeMap.syncSelectedRoute(getSelectedTrain());
    globeMap.syncTrainMarkers(getAllTrains(), selectedId);
    globeMap.updateCelestial(currentCelestial);
    if (initialHash.train && initialTrain && viewMode !== '3d') {
      globeMap.flyToTrain(initialTrain, { zoom: 9.8, pitch: 58 });
    }
  });

  // Live open rail feed loader
  async function fetchLiveFeeds(manual = false) {
    if (manual) ui.showToast('Refreshing live global GPS feeds…');
    const results = await Promise.allSettled(LIVE_ADAPTERS.map((a) => a.fetchTrains()));
    const combined = [];
    const activeSources = [];

    results.forEach((res, idx) => {
      if (res.status === 'fulfilled' && Array.isArray(res.value) && res.value.length > 0) {
        combined.push(...res.value);
        activeSources.push(LIVE_ADAPTERS[idx].country);
      }
    });

    liveTrains = combined;
    const statusText =
      activeSources.length > 0
        ? `Live: ${activeSources.join(', ')} (${liveTrains.length})`
        : 'Schedule mode (live feeds unreachable)';

    ui.setTrains(getAllTrains(), liveTrains.length, showcaseTrains.length, statusText);
    globeMap.syncCorridors(getAllTrains());
    globeMap.syncTrainMarkers(getAllTrains(), selectedId);

    const active = getSelectedTrain();
    if (active) {
      ui.updateSelectedTelemetry(active);
      sceneViewer.updateTelemetry(active);
      syncWeatherForTrain(active);
    }
    if (manual && activeSources.length > 0) {
      ui.showToast(`Synced ${liveTrains.length} live GPS trains`);
    }
  }

  fetchLiveFeeds(false);
  setInterval(() => fetchLiveFeeds(false), 45000);

  // Smooth real-time position loop — skips hidden panes & background tabs for zero lag
  let tickCount = 0;
  setInterval(() => {
    if (document.hidden) return;
    tickCount += 1;
    updateShowcasePositions(showcaseTrains, Date.now());
    const all = getAllTrains();

    if (viewMode !== '3d') {
      globeMap.syncTrainMarkers(all, selectedId);
    }

    const active = getSelectedTrain();
    if (active) {
      if (viewMode === '3d' || viewMode === 'split') {
        sceneViewer.updateTelemetry(active);
      }
      if (tickCount % 3 === 0) {
        if (viewMode !== '3d') globeMap.syncSelectedRoute(active);
        ui.updateSelectedTelemetry(active);
      }
    }
  }, 2200);

  // Instant keyboard shortcuts for smooth hands-free exploration
  const CAM_KEYS = {
    1: 'chase',
    2: 'cab',
    3: 'coach',
    4: 'bogie',
    5: 'side',
    6: 'orbit',
    7: 'aerial',
  };
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (CAM_KEYS[key] && (viewMode === '3d' || viewMode === 'split')) {
      document.getElementById(`cam-${CAM_KEYS[key]}`)?.click();
    } else if (key === 's' && (viewMode === '3d' || viewMode === 'split')) {
      document.getElementById('station-toggle-btn')?.click();
    } else if (key === 'd' && (viewMode === '3d' || viewMode === 'split')) {
      document.getElementById('day-preset-btn')?.click();
    } else if (key === 'm') {
      document.getElementById('view-globe')?.click();
    }
  });

  window.addEventListener('hashchange', () => {
    const h = parseHashState();
    if (h.train && h.train !== selectedId) {
      const target = getAllTrains().find((t) => t.id === h.train);
      if (target) {
        selectedId = target.id;
        ui.selectTrain(target, true);
        syncWeatherForTrain(target);
        sceneViewer.setTrain(target);
        ui.setCoachOptions(sceneViewer.getCoachOptions(), sceneViewer.coachIndex);
        ui.setStockMeta(sceneViewer.getStockMeta());
        globeMap.syncSelectedRoute(target);
        globeMap.syncTrainMarkers(getAllTrains(), selectedId);
      }
    }
    if (h.view && h.view !== viewMode) {
      viewMode = h.view;
      ui.setViewMode(viewMode);
      sceneViewer.setActive(viewMode === '3d' || viewMode === 'split');
    }
    if (h.cam && h.cam !== cameraMode) {
      cameraMode = h.cam;
      ui.setCameraMode(cameraMode);
      sceneViewer.setCameraMode(cameraMode);
    }
  });
}

init();
