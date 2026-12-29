import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildTrainConsist } from './trainBuilder.js';
import { buildEnvironment } from './environmentBuilder.js';
import { fetchRealTerrainPatch } from '../services/dem.js';
import { bearingDeg, getSolarState } from '../services/geo.js';
import { classifyWeatherEffect } from '../services/weather.js';
import { detectGeoFeatureForTrain } from '../data/realGeoFeatures.js';

export class TrainSceneViewer {
  constructor(container, { onPatchStatus, onInteriorLookChange } = {}) {
    this.container = container;
    this.onPatchStatus = onPatchStatus || (() => {});
    this.onInteriorLookChange = onInteriorLookChange || (() => {});
    this.cameraMode = 'chase';
    this.hourOverride = null;
    this.weatherOverride = null;
    this.currentTrain = null;
    this.trainObj = null;
    this.envObj = null;
    this.activePatchKey = null;
    this.lastPatchLat = null;
    this.lastPatchLon = null;
    this.isActive = false;
    this.rafId = null;
    this.lastTime = 0;
    this.camTime = 0;

    // Smooth look interpolation
    this.coachIndex = 0; // index inside trainObj.coachCameraAnchors (Coach 2)
    this.lookYaw = 0;
    this.lookPitch = -0.04;
    this.targetLookYaw = 0;
    this.targetLookPitch = -0.04;
    this.draggingLook = false;
    this.dragLastX = 0;
    this.dragLastY = 0;
    this.camPosGoal = null;
    this.camLookGoal = null;
    this.camTransitionT = 1;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#bfd4e4', 135, 455);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;

    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.08, 1400);
    this.camera.position.set(22, 11, 36);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // One-time procedural sky/ground PMREM reflection map (0 per-frame cost, realistic metal & glass sheen!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#b8d4ee');
    const skyTop = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: '#6ba8e5', side: THREE.DoubleSide }),
    );
    skyTop.position.set(0, 12, 0);
    skyTop.rotation.x = Math.PI / 2;
    const sunPatch = new THREE.Mesh(
      new THREE.CircleGeometry(6, 16),
      new THREE.MeshBasicMaterial({ color: '#fff7e0', side: THREE.DoubleSide }),
    );
    sunPatch.position.set(8, 10, 6);
    sunPatch.lookAt(0, 0, 0);
    const groundBot = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: '#4f6344', side: THREE.DoubleSide }),
    );
    groundBot.position.set(0, -8, 0);
    groundBot.rotation.x = Math.PI / 2;
    envScene.add(skyTop, sunPatch, groundBot);
    this.envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    [skyTop, sunPatch, groundBot].forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.9;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 260;
    this.controls.target.set(0, 2.4, 8);
    this.controls.addEventListener('start', () => {
      // Immediately hand camera control to the user's hand/mouse!
      this.camTransitionT = 1;
      this.camPosGoal = null;
      this.camLookGoal = null;
    });

    this.#bindLookControls();
    this._onVisibility = () => {
      if (document.hidden && this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      } else if (!document.hidden && this.isActive && !this.rafId) {
        this.lastTime = performance.now();
        this.#loop();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibility);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
  }

  #bindLookControls() {
    const dom = this.renderer.domElement;
    this._onPointerDown = (e) => {
      if (this.cameraMode !== 'coach' && this.cameraMode !== 'cab') return;
      this.draggingLook = true;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      dom.style.cursor = 'grabbing';
    };
    this._onPointerMove = (e) => {
      if (!this.draggingLook) return;
      const dx = e.clientX - this.dragLastX;
      const dy = e.clientY - this.dragLastY;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;

      const maxYaw = this.cameraMode === 'cab' ? Math.PI * 0.7 : Math.PI;
      this.targetLookYaw = Math.max(-maxYaw, Math.min(maxYaw, this.targetLookYaw + dx * 0.0055));
      this.targetLookPitch = Math.max(-0.55, Math.min(0.55, this.targetLookPitch - dy * 0.0045));
      this.#emitLookState();
    };
    this._onPointerUp = () => {
      this.draggingLook = false;
      if (this.cameraMode === 'coach' || this.cameraMode === 'cab') {
        dom.style.cursor = 'grab';
      } else {
        dom.style.cursor = '';
      }
    };
    this._onKeyDown = (e) => {
      if (!this.isActive) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (this.cameraMode !== 'coach' && this.cameraMode !== 'cab') return;
      const maxYaw = this.cameraMode === 'cab' ? Math.PI * 0.7 : Math.PI;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        this.targetLookYaw = Math.min(maxYaw, this.targetLookYaw + 0.35);
        this.#emitLookState();
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        this.targetLookYaw = Math.max(-maxYaw, this.targetLookYaw - 0.35);
        this.#emitLookState();
      }
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
  }

  #emitLookState() {
    let label = 'forward';
    if (this.targetLookYaw > 0.55) label = 'left';
    else if (this.targetLookYaw < -0.55) label = 'right';
    this.onInteriorLookChange(label);
  }

  setActive(active) {
    this.isActive = active;
    if (active) {
      this.resize();
      this.lastTime = performance.now();
      if (!this.rafId) this.#loop();
    } else if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setTrain(train) {
    if (!train) return;
    const sameTrain = this.currentTrain?.id === train.id;
    this.currentTrain = train;

    if (!sameTrain) {
      if (this.trainObj) {
        this.scene.remove(this.trainObj.root);
        this.trainObj.dispose();
      }
      if (this.envObj) {
        this.scene.remove(this.envObj.root);
        this.envObj.dispose();
      }

      this.trainObj = buildTrainConsist(train);
      this.envObj = buildEnvironment(train);
      this.scene.add(this.envObj.root);
      this.scene.add(this.trainObj.root);
      this.coachIndex = 0;
      this.activePatchKey = null;
      this.lastPatchLat = null;
      this.lastPatchLon = null;

      this.setCameraMode(this.cameraMode);
      this.#loadTerrainPatch(train);
    }
  }

  getCoachOptions() {
    return (this.trainObj?.coachCameraAnchors || []).map((c, idx) => ({
      index: idx,
      label: c.label,
    }));
  }

  getStockMeta() {
    return this.trainObj?.stockMeta || null;
  }

  setCoachIndex(idx) {
    const anchors = this.trainObj?.coachCameraAnchors || [];
    if (!anchors.length) return;
    this.coachIndex = Math.max(0, Math.min(anchors.length - 1, idx));
  }

  setInteriorLook(dir) {
    if (dir === 'left') {
      this.targetLookYaw = Math.PI / 2;
      this.targetLookPitch = -0.02;
    } else if (dir === 'right') {
      this.targetLookYaw = -Math.PI / 2;
      this.targetLookPitch = -0.02;
    } else {
      this.targetLookYaw = 0;
      this.targetLookPitch = this.cameraMode === 'cab' ? -0.17 : -0.02;
    }
    this.#emitLookState();
  }

  updateTelemetry(train) {
    if (!train || !this.currentTrain || train.id !== this.currentTrain.id) return;
    this.currentTrain = train;
    if (Number.isFinite(train.lat) && Number.isFinite(train.lon)) {
      if (
        this.lastPatchLat === null ||
        Math.abs(train.lat - this.lastPatchLat) > 0.04 ||
        Math.abs(train.lon - this.lastPatchLon) > 0.04
      ) {
        this.#loadTerrainPatch(train);
      }
    }
  }

  #computeTrackState(train) {
    let deltaDeg = 0;
    const coords = train.corridor;
    if (Array.isArray(coords) && coords.length >= 2 && Number.isFinite(train.progress)) {
      const idx = Math.min(
        coords.length - 2,
        Math.max(0, Math.floor(train.progress * (coords.length - 1))),
      );
      const aheadIdx = Math.min(coords.length - 1, idx + 2);
      const here = [train.lon ?? coords[idx][0], train.lat ?? coords[idx][1]];
      const ahead = [coords[aheadIdx][0], coords[aheadIdx][1]];
      const currH = Number.isFinite(train.headingDeg)
        ? train.headingDeg
        : bearingDeg(coords[idx], coords[idx + 1]);
      if (Math.hypot(ahead[0] - here[0], ahead[1] - here[1]) > 0.01) {
        const aheadH = bearingDeg(here, ahead);
        deltaDeg = ((aheadH - currH + 540) % 360) - 180;
      }
    }
    const routeCurve = -deltaDeg * 0.0000038;
    const gentleEasement = Math.sin(this.camTime * 0.09) * 0.000036;
    const rawCurve = Math.abs(deltaDeg) > 1.5 ? routeCurve : routeCurve + gentleEasement;
    const curvature = Math.max(-0.00014, Math.min(0.00014, rawCurve));

    const gradePct = Number.isFinite(train.gradePct) ? train.gradePct : 0;
    const gradeSlope = Math.max(-0.024, Math.min(0.024, gradePct * 0.008));

    const nextStop =
      train.stops?.[train.nextStopIndex] ||
      train.stops?.find((s) => !s.passed) ||
      null;
    const geoFeature = detectGeoFeatureForTrain(train);

    return { curvature, gradeSlope, nextStop, geoFeature };
  }

  async #loadTerrainPatch(train) {
    if (!Number.isFinite(train.lat) || !Number.isFinite(train.lon)) return;
    const patchKey = `${Math.round(train.lat * 20)}:${Math.round(train.lon * 20)}`;
    this.activePatchKey = patchKey;
    this.lastPatchLat = train.lat;
    this.lastPatchLon = train.lon;

    this.onPatchStatus({ state: 'loading', text: 'Streaming real satellite & 3D DEM terrain…' });
    try {
      const patch = await fetchRealTerrainPatch(train.lat, train.lon, 13);
      if (this.currentTrain?.id !== train.id || !this.envObj) return;
      this.envObj.applyRealPatch(patch);
      if (patch.hasRealSat && patch.hasRealDem) {
        this.onPatchStatus({
          state: 'ready',
          text: `Live Esri Satellite + AWS DEM (${Math.round(patch.centerElevationM)} m)`,
        });
      } else if (patch.hasRealSat) {
        this.onPatchStatus({ state: 'ready', text: 'Live Esri Satellite + Procedural relief' });
      } else {
        this.onPatchStatus({ state: 'fallback', text: 'Procedural biome surroundings active' });
      }
    } catch {
      this.onPatchStatus({ state: 'fallback', text: 'Procedural biome surroundings active' });
    }
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    const frontZ = this.trainObj?.frontZ ?? 52;
    this.controls.enabled = mode === 'orbit';
    this.renderer.domElement.style.cursor = mode === 'coach' || mode === 'cab' ? 'grab' : '';

    if (mode === 'cab') {
      this.camera.fov = 64;
      this.camera.near = 0.08;
      this.targetLookYaw = 0;
      this.targetLookPitch = -0.17;
      this.lookYaw = 0;
      this.lookPitch = -0.17;
      this.#emitLookState();
    } else if (mode === 'coach') {
      this.camera.fov = 68;
      this.camera.near = 0.08;
      this.targetLookYaw = Math.PI / 2;
      this.targetLookPitch = -0.01;
      this.lookYaw = Math.PI / 2;
      this.lookPitch = -0.01;
      this.#emitLookState();
    } else {
      const aspect = this.camera.aspect || 1.6;
      const isPortrait = aspect < 0.85;
      this.camera.fov = isPortrait ? 60 : 48;
      this.camera.near = 0.2;
      if (mode === 'chase') {
        const pullBack = isPortrait ? 1.38 : 1;
        this.camPosGoal = new THREE.Vector3(17 * pullBack, 10.5 * (isPortrait ? 1.2 : 1), frontZ + 22 * pullBack);
        this.camLookGoal = new THREE.Vector3(0, 2.5, frontZ - 14);
      } else if (mode === 'bogie') {
        const bf = this.trainObj?.bogieFocusPosition || new THREE.Vector3(0, 1.12, frontZ - 5.5);
        this.camPosGoal = new THREE.Vector3(5.2, bf.y + 0.38, bf.z + 2.8);
        this.camLookGoal = new THREE.Vector3(0.45, bf.y - 0.04, bf.z);
      } else if (mode === 'side') {
        this.camPosGoal = new THREE.Vector3(isPortrait ? 46 : 34, 5.2, 8);
        this.camLookGoal = new THREE.Vector3(0, 2.6, 12);
      } else if (mode === 'aerial') {
        this.camPosGoal = new THREE.Vector3(58, 52, -32);
        this.camLookGoal = new THREE.Vector3(0, 2, 16);
      } else if (mode === 'orbit') {
        this.camPosGoal = new THREE.Vector3(isPortrait ? 38 : 28, 16, frontZ + (isPortrait ? 20 : 12));
        this.camLookGoal = new THREE.Vector3(0, 2.6, 0);
        this.controls.target.copy(this.camLookGoal);
        this.controls.update();
      }
      this.camTransitionT = 0;
    }
    this.camera.updateProjectionMatrix();
  }

  setHourOverride(hourOrNull) {
    this.hourOverride = hourOrNull;
  }

  setStationOverride(enabled) {
    this.stationOverride = Boolean(enabled);
  }

  setWeatherOverride(modeOrNull) {
    this.weatherOverride = modeOrNull || null;
  }

  #resolveWeatherFx(train) {
    if (this.weatherOverride === 'rain') return { kind: 'rain', intensity: 1.0, label: 'Heavy Rain', windKmh: 22 };
    if (this.weatherOverride === 'fog') return { kind: 'fog', intensity: 1.0, label: 'Dense Fog', windKmh: 4 };
    if (this.weatherOverride === 'snow') return { kind: 'snow', intensity: 1.0, label: 'Heavy Snow', windKmh: 16 };
    if (this.weatherOverride === 'clear') return { kind: 'clear', intensity: 0, label: 'Clear', windKmh: 6 };
    return classifyWeatherEffect(train?.weather);
  }

  #applyInteriorLookCamera(eyePos, rumbleY = 0) {
    this.camera.position.set(eyePos.x, eyePos.y + rumbleY, eyePos.z);
    const cosP = Math.cos(this.lookPitch);
    const dx = Math.sin(this.lookYaw) * cosP;
    const dy = Math.sin(this.lookPitch);
    const dz = Math.cos(this.lookYaw) * cosP;
    this.camera.lookAt(eyePos.x + dx * 40, eyePos.y + rumbleY + dy * 40, eyePos.z + dz * 40);
  }

  #loop() {
    if (!this.isActive) return;
    this.rafId = requestAnimationFrame(() => this.#loop());

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.camTime += dt;

    // Smooth look interpolation
    const damp = 1 - Math.exp(-dt * 9);
    const camDamp = 1 - Math.exp(-dt * 5.2);
    this.lookYaw += (this.targetLookYaw - this.lookYaw) * damp;
    this.lookPitch += (this.targetLookPitch - this.lookPitch) * damp;

    if (this.currentTrain && this.trainObj && this.envObj) {
      const solar = getSolarState(
        this.currentTrain.lat ?? 28.6,
        this.currentTrain.lon ?? 77.2,
        new Date(),
        this.hourOverride,
      );
      const isLiveStopped = (this.currentTrain.speedKmh ?? 0) <= 2 && this.currentTrain.sourceType === 'live';
      const stationActive = Boolean(this.stationOverride || isLiveStopped);
      const displaySpeed = stationActive ? 0 : Math.max(28, this.currentTrain.speedKmh || 95);
      const weatherFx = this.#resolveWeatherFx(this.currentTrain);

      this.trainObj.update(
        dt,
        displaySpeed,
        solar.altitudeDeg,
        this.currentTrain,
        this.cameraMode,
        this.coachIndex,
        weatherFx,
      );
      // Subtle realistic rail suspension body sway at speed (zero when stopped at station)
      this.trainObj.root.rotation.z = stationActive
        ? this.trainObj.root.rotation.z * (1 - damp)
        : Math.sin(this.camTime * 1.45) * 0.0038;
      const trackState = this.#computeTrackState(this.currentTrain);
      this.envObj.update(dt, displaySpeed, solar, this.scene, stationActive, trackState, weatherFx);

      const landmarkInfo = this.envObj.getLandmarkInfo?.();
      const insideTunnel = Boolean(landmarkInfo?.insideTunnel);
      const frontZ = this.trainObj.frontZ;
      if (this.cameraMode === 'chase') {
        const swayX = insideTunnel ? 0 : Math.sin(this.camTime * 0.32) * 3.8;
        const bobY = insideTunnel ? 0 : Math.sin(this.camTime * 0.6) * 0.45;
        const desiredPos = insideTunnel
          ? new THREE.Vector3(2.4, 5.1, frontZ + 18)
          : new THREE.Vector3(17 + swayX, 10.5 + bobY, frontZ + 22);
        const desiredLook = new THREE.Vector3(0, 2.6, frontZ - 14);
        this.camera.position.lerp(desiredPos, camDamp);
        this.camera.lookAt(desiredLook);
      } else if (this.cameraMode === 'bogie') {
        const bf = this.trainObj.bogieFocusPosition || new THREE.Vector3(0, 1.12, frontZ - 5.5);
        const sweepZ = Math.sin(this.camTime * 0.45) * 1.15;
        const desiredPos = new THREE.Vector3(4.55, bf.y + 0.3, bf.z + 2.15 + sweepZ);
        const desiredLook = new THREE.Vector3(0.42, bf.y - 0.05, bf.z);
        this.camera.position.lerp(desiredPos, camDamp);
        this.camera.lookAt(desiredLook);
      } else if (this.cameraMode === 'cab') {
        const eye = this.trainObj.pilotEyePosition;
        const rumble = stationActive ? 0 : Math.sin(this.camTime * 15) * 0.011;
        this.#applyInteriorLookCamera(eye, rumble);
      } else if (this.cameraMode === 'coach') {
        const anchors = this.trainObj.coachCameraAnchors || [];
        const anchor = anchors[this.coachIndex] || anchors[0];
        if (anchor) {
          const rumble = stationActive ? 0 : Math.sin(this.camTime * 12) * 0.008;
          const eye =
            this.targetLookYaw > 0.55
              ? anchor.leftWindowEye
              : this.targetLookYaw < -0.55
                ? anchor.rightWindowEye
                : anchor.position;
          this.#applyInteriorLookCamera(eye, rumble);
        }
      } else if (this.cameraMode === 'side') {
        const panZ = Math.sin(this.camTime * 0.25) * 28;
        const desiredPos = new THREE.Vector3(34, 5.2 + Math.sin(this.camTime * 0.5) * 0.3, panZ);
        this.camera.position.lerp(desiredPos, camDamp);
        this.camera.lookAt(0, 2.5, 4);
      } else if (this.cameraMode === 'aerial') {
        const ang = this.camTime * 0.14;
        const desiredPos = new THREE.Vector3(Math.sin(ang) * 86, 48 + Math.sin(ang * 2) * 4, Math.cos(ang) * 86);
        this.camera.position.lerp(desiredPos, camDamp);
        this.camera.lookAt(0, 2, 0);
      } else {
        if (this.camTransitionT < 1 && this.camPosGoal) {
          this.camera.position.lerp(this.camPosGoal, camDamp);
          this.camTransitionT = Math.min(1, this.camTransitionT + dt * 1.4);
        }
        this.controls.update();
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose() {
    this.setActive(false);
    document.removeEventListener('visibilitychange', this._onVisibility);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    this.controls.dispose();
    this.trainObj?.dispose();
    this.envObj?.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
