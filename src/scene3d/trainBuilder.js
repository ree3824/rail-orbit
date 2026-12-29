import * as THREE from 'three';
import {
  createBrushedSteelTexture,
  createCoachBoardTexture,
  createCoilSpringTexture,
  createFabricTexture,
  createLocoStencilTexture,
} from './textures.js';
import { resolveRollingStockMeta } from './rollingStockMeta.js';
import { buildCustomAeroNose, detectSpecialTrainType } from './customTrains.js';

/**
 * REAL-LIFE SOLID + WALK-INSIDE 3D TRAIN CONSIST BUILDER
 *
 * View-dependent architecture gives the BEST of both worlds:
 *   1. Exterior views (Chase / Trackside / Orbit / Aerial):
 *      100% SOLID, sleek, gleaming metallic real-life locomotive & coaches — sculpted
 *      aerodynamic beveled nose cone, dark glossy tinted windshield & side windows,
 *      buffer beam, coupler, cooling grilles, glowing LED destination matrix, side doors,
 *      bogie suspension springs, rooftop HVAC shrouds, ceramic pantograph insulators.
 *      ZERO hollow skeleton boxes!
 *   2. Interior views (Pilot Room / Coach Seat):
 *      Smoothly toggles open the clear cockpit glass + upright ATP speedometer console
 *      + levers + wipers inside the Pilot Room, OR the warm ivory executive Coach interior
 *      with real transparent left/right windows, 2+2 seats, armrests, racks, and vestibule door!
 */

function createCabDisplayCanvas(train) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, train };
}

function paintCabDisplay(display, speedKmh, train, nextStopName) {
  const { ctx, canvas } = display;
  ctx.fillStyle = '#07111a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 224, 176);
  ctx.strokeRect(242, 8, 262, 176);

  const cx = 120;
  const cy = 108;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, Math.PI * 0.78, Math.PI * 2.22);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 10;
  ctx.stroke();

  const ratio = Math.max(0, Math.min(1, speedKmh / Math.max(40, train.maxKmh || 160)));
  ctx.beginPath();
  ctx.arc(cx, cy, 62, Math.PI * 0.78, Math.PI * (0.78 + ratio * 1.44));
  ctx.strokeStyle = ratio > 0.9 ? '#f59e0b' : '#10b981';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(speedKmh)}`, cx, cy + 12);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px monospace';
  ctx.fillText('KM/H', cx, cy + 34);
  ctx.fillText(`MAX ${Math.round(train.maxKmh || 160)}`, cx, 32);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`ATP · ${train.number || 'RAIL'}`, 258, 34);

  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(474, 30, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`NEXT: ${(nextStopName || 'Clear Track').slice(0, 22)}`, 258, 72);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px monospace';
  ctx.fillText(`TRACTION: ${train.electrified !== false ? '25kV AC OK' : 'DIESEL OK'}`, 258, 108);
  ctx.fillText('BRAKE PIPE: 5.0 BAR', 258, 132);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('SIGNAL: CLEAR (PROCEED)', 258, 162);
}

function createDestSignTexture(train) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090d12';
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const orig = train.stops?.[0]?.code || 'EXP';
  const dest = train.stops?.[train.stops.length - 1]?.code || '';
  ctx.fillText(`${train.number} ${orig}${dest ? `→${dest}` : ''}`.slice(0, 18), 128, 25);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a smooth chamfered rectangular extrusion profile for solid real-life train noses & bodies.
 */
function createCarProfileShape(w, h, r = 0.28) {
  const hw = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, 0);
  s.lineTo(hw - r, 0);
  s.quadraticCurveTo(hw, 0, hw, r);
  s.lineTo(hw, h - r * 1.4);
  s.quadraticCurveTo(hw, h, hw - r * 1.6, h);
  s.lineTo(-hw + r * 1.6, h);
  s.quadraticCurveTo(-hw, h, -hw, h - r * 1.4);
  s.lineTo(-hw, r);
  s.quadraticCurveTo(-hw, 0, -hw + r, 0);
  return s;
}

export function buildTrainConsist(train) {
  const root = new THREE.Group();
  root.name = 'train-consist';

  const livery = train.livery || {
    body: '#f1f5f9',
    stripe: '#1d4ed8',
    accent: '#eab346',
    nose: '#1e3a8a',
    roof: '#64748b',
  };

  const modelType = train.modelType || 'highspeed-aerodynamic';
  const specialKind = detectSpecialTrainType(train);
  const isShinkansen = specialKind === 'shinkansen-e5' || specialKind === 'shinkansen-n700s';
  const vbMaskHex =
    specialKind === 'vande-bharat' && (train.rollingStock || '').toLowerCase().includes('saffron')
      ? '#ea580c'
      : '#18369b';
  const isDouble = modelType === 'double-decker';
  const isPanorama = modelType === 'panoramic-alpine';
  const isAero = modelType === 'highspeed-aerodynamic' || Boolean(specialKind);
  const isLhb = modelType === 'lhb-express';
  const electrified = train.electrified !== false;

  const carCount = Math.max(4, Math.min(8, train.cars || 7));
  const carLength = isPanorama ? 15.2 : 18.8;
  const carWidth = isPanorama ? 2.78 : 3.08;
  const carHeight = isDouble ? 4.45 : isPanorama ? 3.55 : 3.68;
  const wallThickness = 0.14;
  const railTopY = 0.56;
  const floorY = railTopY + 0.92;
  const innerFloorY = floorY + 0.08;
  const gap = 0.68;
  const pitch = carLength + gap;

  const steelTex = createBrushedSteelTexture(livery.body, livery.stripe, livery.accent);
  const fabricTex = createFabricTexture(
    isLhb ? '#1e3a5f' : isPanorama ? '#7f1d1d' : '#1d4ed8',
  );

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: steelTex,
    metalness: isDouble ? 0.58 : 0.34,
    roughness: isDouble ? 0.24 : 0.28,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: livery.stripe,
    metalness: 0.25,
    roughness: 0.32,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: livery.accent,
    metalness: 0.35,
    roughness: 0.28,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: livery.nose,
    metalness: 0.36,
    roughness: 0.24,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: livery.roof,
    metalness: 0.42,
    roughness: 0.42,
  });
  const underMat = new THREE.MeshStandardMaterial({
    color: '#1b222c',
    metalness: 0.55,
    roughness: 0.58,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: '#a3b1c2',
    metalness: 0.88,
    roughness: 0.22,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.65,
    roughness: 0.55,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({ color: '#e8e2d8', roughness: 0.84 });
  const seatMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: fabricTex,
    roughness: 0.9,
  });
  const seatHeadMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.92 });
  const floorCarpetMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.94 });
  const aisleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
  const deskMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.62, metalness: 0.2 });
  const ceilingLightMat = new THREE.MeshStandardMaterial({
    color: '#fff9e6',
    emissive: new THREE.Color('#fff1c7'),
    emissiveIntensity: 0.55,
  });
  // Solid glossy dark sapphire-black tinted exterior windshield glass (NEVER flat tan!)
  const cabWindshieldMat = new THREE.MeshStandardMaterial({
    color: '#0a1626',
    metalness: 0.25,
    roughness: 0.08,
    emissive: new THREE.Color('#0c2138'),
    emissiveIntensity: 0.14,
  });
  // Coach exterior glass (deep tinted sapphire by day, warm golden interior glow at night)
  const extGlassMat = new THREE.MeshStandardMaterial({
    color: '#0f2035',
    metalness: 0.28,
    roughness: 0.08,
    emissive: new THREE.Color('#ffdca2'),
    emissiveIntensity: 0,
  });
  // Clear transparent glass (only visible inside Coach / Pilot Room!)
  const clearWindowMat = new THREE.MeshStandardMaterial({
    color: '#a5cce8',
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fffef2',
    emissive: new THREE.Color('#fff5cc'),
    emissiveIntensity: 2.0,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: new THREE.Color('#ef4444'),
    emissiveIntensity: 1.5,
  });
  const bellowsMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });

  const destTex = createDestSignTexture(train);
  const destMat = new THREE.MeshBasicMaterial({ map: destTex });

  const cabDisplay = createCabDisplayCanvas(train);
  paintCabDisplay(cabDisplay, train.speedKmh || 100, train, train.stops?.[1]?.name || 'Clear');
  const cabDisplayTex = new THREE.CanvasTexture(cabDisplay.canvas);
  cabDisplayTex.colorSpace = THREE.SRGBColorSpace;
  const cabDisplayMat = new THREE.MeshBasicMaterial({ map: cabDisplayTex });

  const wheels = [];
  const headBeams = [];
  const pantographs = [];
  const wipers = [];
  const coachCameraAnchors = [];
  const passengerHeads = [];

  // Shared passenger materials & geometries (lively realistic cabin, near-zero GPU cost!)
  const paxTorsoGeo = new THREE.BoxGeometry(0.38, 0.48, 0.24);
  const paxLegGeo = new THREE.BoxGeometry(0.15, 0.14, 0.42);
  const paxShinGeo = new THREE.BoxGeometry(0.13, 0.36, 0.14);
  const paxHeadGeo = new THREE.SphereGeometry(0.125, 10, 8);
  const paxHairGeo = new THREE.SphereGeometry(0.132, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const paxBagGeo = new THREE.BoxGeometry(0.36, 0.48, 0.22);
  const paxClothingMats = [
    '#1e3a8a',
    '#b91c1c',
    '#0f766e',
    '#ca8a04',
    '#4c1d95',
    '#334155',
    '#9a3412',
    '#be185d',
    '#3f6212',
  ].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const paxSkinMats = ['#f1c7a5', '#e0ac82', '#c68b59', '#8d5524', '#d8a47f'].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 }),
  );
  const paxHairMats = ['#111827', '#2b1d14', '#4a3222', '#64748b'].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }),
  );
  const paxPantMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.88 });
  const paxBagMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.6, metalness: 0.25 });

  // View-switched groups so outside looks 100% solid & real while inside is open & crystal-clear!
  const exteriorLeadShells = [];
  const interiorLeadCabGroups = [];
  const coachExteriorShells = [];
  const coachInteriorGroups = [];

  const gasketMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, metalness: 0.35 });
  const doorMetalMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.65, roughness: 0.25 });

  const totalLength = carCount * carLength + (carCount - 1) * gap;
  const startZ = totalLength * 0.5 - carLength * 0.5;

  // Shared geometries & rolling stock metadata
  const stockMeta = resolveRollingStockMeta(train);
  const ownedTextures = [];
  const coilTex = createCoilSpringTexture('#334155');
  ownedTextures.push(coilTex);
  const powerShort = electrified ? '25kV AC' : 'DIESEL';
  const locoPlateTex = createLocoStencilTexture(
    stockMeta.locoClass,
    stockMeta.locoRoadNo,
    stockMeta.shedCode,
    powerShort,
  );
  ownedTextures.push(locoPlateTex);
  const locoPlateMat = new THREE.MeshBasicMaterial({ map: locoPlateTex, side: THREE.DoubleSide });

  const pedGeo = new THREE.BoxGeometry(0.14, 0.34, 0.2);
  const cushionGeo = new THREE.BoxGeometry(0.48, 0.14, 0.5);
  const backGeo = new THREE.BoxGeometry(0.48, 0.72, 0.12);
  const headGeo = new THREE.BoxGeometry(0.36, 0.18, 0.05);
  const armGeo = new THREE.BoxGeometry(0.06, 0.06, 0.44);

  // Detailed bogie shared geometries & materials (zero extra draw-call waste!)
  const bogieFrameMat = new THREE.MeshStandardMaterial({ color: '#1a222d', metalness: 0.65, roughness: 0.48 });
  const axleSteelMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.82, roughness: 0.32 });
  const discRotorMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.25 });
  const caliperRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.35, roughness: 0.38 });
  const damperBlueMat = new THREE.MeshStandardMaterial({ color: '#0284c7', metalness: 0.45, roughness: 0.32 });
  const yawYellowMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.3, roughness: 0.38 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: '#11161d', roughness: 0.92, metalness: 0.05 });
  const springCoilMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    map: coilTex,
    metalness: 0.78,
    roughness: 0.3,
  });

  const treadGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 24).rotateZ(Math.PI / 2);
  const flangeGeo = new THREE.CylinderGeometry(0.475, 0.475, 0.032, 24).rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.285, 0.285, 0.045, 18).rotateZ(Math.PI / 2);
  const caliperGeo = new THREE.BoxGeometry(0.11, 0.19, 0.16);
  const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.18, 12).rotateZ(Math.PI / 2);
  const coilGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.31, 12);
  const airSpringGeo = new THREE.CylinderGeometry(0.23, 0.21, 0.24, 14);
  const axleBoxGeo = new THREE.BoxGeometry(0.2, 0.24, 0.28);
  const axleCapGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10).rotateZ(Math.PI / 2);
  const damperTubeGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.36, 8);
  const yawDamperGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.76, 8).rotateX(Math.PI / 2);
  const sandPipeGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6);
  const reservoirGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.35, 12).rotateX(Math.PI / 2);

  const isCoCoLoco = (stockMeta.wheelConfig || '').startsWith('Co-Co');

  function addBogie(parent, zPos, isPowered = false, isCoCo = false) {
    const bogie = new THREE.Group();
    bogie.position.set(0, railTopY + 0.42, zPos);

    const axleOffsets = isCoCo ? [-1.42, 0, 1.42] : [-1.04, 1.04];
    const frameLen = isCoCo ? 3.92 : 2.95;
    const beamZ = isCoCo ? 1.98 : 1.48;
    const pushLen = isCoCo ? 3.1 : 2.2;
    const airZ = isCoCo ? 0.72 : 0;

    // Articulated welded H-frame sidebeams (left & right outside wheels!)
    [-1.02, 1.02].forEach((sx) => {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, frameLen), bogieFrameMat);
      sideBeam.position.set(sx, 0.14, 0);
      const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, isCoCo ? 2.1 : 1.1), bogieFrameMat);
      lowerBar.position.set(sx, -0.09, 0);
      // Secondary ribbed rubber air-spring bellows
      const airBellow = new THREE.Mesh(airSpringGeo, rubberMat);
      airBellow.position.set(sx * 0.92, 0.34, airZ);
      const airRing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 14), discRotorMat);
      airRing.position.set(sx * 0.92, 0.34, airZ);
      if (isCoCo) {
        const airBellow2 = airBellow.clone();
        airBellow2.position.z = -airZ;
        const airRing2 = airRing.clone();
        airRing2.position.z = -airZ;
        bogie.add(airBellow2, airRing2);
      }
      // Horizontal hydraulic yaw damper connecting bogie to car body!
      const yawDamper = new THREE.Mesh(yawDamperGeo, isPowered ? caliperRedMat : damperBlueMat);
      yawDamper.position.set(sx + Math.sign(sx) * 0.11, 0.24, isCoCo ? -0.68 : -0.35);
      yawDamper.rotation.y = Math.sign(sx) * 0.05;
      // Vertical primary hydraulic shock absorbers
      (isCoCo ? [-0.95, 0.95] : [-0.55, 0.55]).forEach((dz) => {
        const damper = new THREE.Mesh(damperTubeGeo, damperBlueMat);
        damper.position.set(sx + Math.sign(sx) * 0.08, 0.08, dz);
        bogie.add(damper);
      });
      // Brake pushrod linkage bar along sideframe
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, pushLen, 6).rotateX(Math.PI / 2), axleSteelMat);
      rod.position.set(sx * 0.88, -0.14, 0);
      bogie.add(sideBeam, lowerBar, airBellow, airRing, yawDamper, rod);
    });

    // Cross bolster transom beam + end headstocks
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.22, isCoCo ? 0.68 : 0.52), bogieFrameMat);
    bolster.position.y = 0.2;
    const pivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 10), axleSteelMat);
    pivotPin.position.y = 0.38;
    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.11, 0.14), bogieFrameMat);
    frontBeam.position.set(0, 0.02, beamZ);
    const rearBeam = frontBeam.clone();
    rearBeam.position.z = -beamZ;
    bogie.add(bolster, pivotPin, frontBeam, rearBeam);

    // Powered locomotive traction motor housings & gearboxes between axles
    if (isPowered) {
      const motorPositions = isCoCo ? [-0.72, 0.72] : [-0.45, 0.45];
      motorPositions.forEach((mz) => {
        const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 12).rotateZ(Math.PI / 2), bogieFrameMat);
        motor.position.set(0, 0.0, mz);
        const gearBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.46), axleSteelMat);
        gearBox.position.set(0.45, -0.02, mz + (mz > 0 ? 0.25 : -0.25));
        bogie.add(motor, gearBox);
      });
    }

    // 2 (Bo-Bo) or 3 (Co-Co) rotating flanged wheelsets with ventilated discs, calipers, axleboxes & helical springs!
    axleOffsets.forEach((az) => {
      const axleGroup = new THREE.Group();
      axleGroup.position.set(0, 0, az);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.088, 2.08, 12).rotateZ(Math.PI / 2),
        axleSteelMat,
      );
      axleGroup.add(shaft);

      [-1, 1].forEach((side) => {
        const wx = side * 0.78;
        const tread = new THREE.Mesh(treadGeo, wheelMat);
        tread.position.x = wx;
        const flange = new THREE.Mesh(flangeGeo, wheelMat);
        flange.position.x = wx - side * 0.068;
        const hub = new THREE.Mesh(hubGeo, bogieFrameMat);
        hub.position.x = wx;
        // Ventilated steel brake disc rotor inside wheel
        const rotor = new THREE.Mesh(discGeo, discRotorMat);
        rotor.position.x = wx - side * 0.16;
        axleGroup.add(tread, flange, hub, rotor);

        // Non-rotating red brake caliper gripping the ventilated disc!
        const caliper = new THREE.Mesh(caliperGeo, caliperRedMat);
        caliper.position.set(wx - side * 0.16, 0.18, az + (az >= 0 ? -0.18 : 0.18));
        bogie.add(caliper);

        // Outer bolted axlebox housing + circular bearing cap + twin flanking helical coil springs!
        const ab = new THREE.Mesh(axleBoxGeo, bogieFrameMat);
        ab.position.set(side * 1.02, 0.0, az);
        const cap = new THREE.Mesh(axleCapGeo, yawYellowMat);
        cap.position.set(side * 1.13, 0.0, az);
        bogie.add(ab, cap);

        const cOuter = new THREE.Mesh(coilGeo, springCoilMat);
        cOuter.position.set(side * 1.02, 0.08, az + 0.24);
        const cInner = new THREE.Mesh(coilGeo, springCoilMat);
        cInner.position.set(side * 1.02, 0.08, az - 0.24);
        bogie.add(cOuter, cInner);

        // Sand pipes aimed at outer wheel-rail contact points on powered locos
        if (isPowered && az !== 0) {
          const pipe = new THREE.Mesh(sandPipeGeo, axleSteelMat);
          pipe.position.set(wx, -0.2, az + Math.sign(az) * 0.44);
          pipe.rotation.x = Math.sign(az) * 0.35;
          bogie.add(pipe);
        }
      });

      bogie.add(axleGroup);
      wheels.push(axleGroup);
    });

    parent.add(bogie);
    return bogie;
  }

  function addPantograph(parent, yTop, zPos, raised = true) {
    const group = new THREE.Group();
    group.position.set(0, yTop, zPos);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 1.25), underMat);
    base.position.y = 0.09;
    group.add(base);

    // White ceramic high-voltage insulators
    [-0.58, 0.58].forEach((ix) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.24, 8), seatHeadMat);
      ins.position.set(ix, 0.18, -0.4);
      group.add(ins);
    });

    const h = raised ? Math.max(0.75, 5.65 - yTop) : 0.35;
    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, h * 0.65, 0.11), wheelMat);
    lowerArm.position.set(0, h * 0.28, -0.35);
    lowerArm.rotation.x = raised ? 0.55 : 1.35;
    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, h * 0.65, 0.09), wheelMat);
    upperArm.position.set(0, h * 0.72, -0.18);
    upperArm.rotation.x = raised ? -0.48 : -1.3;
    const headBow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.26), underMat);
    headBow.position.set(0, h, 0);

    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0 }),
    );
    spark.position.set(0, h + 0.06, 0);
    group.add(lowerArm, upperArm, headBow, spark);
    parent.add(group);
    pantographs.push({ group, spark, raised });
  }

  /**
   * 100% SOLID, REAL-LIFE ENGINE EXTERIOR SHELL (NO skeleton sticks, NO floating roof!)
   * Paired with an interior Pilot Room group shown seamlessly when cameraMode === 'cab'.
   */
  function buildRealEngineLeadCar(car, cz) {
    const innerH = carHeight - 0.5;
    const bodyLen =
      specialKind === 'shinkansen-e5'
        ? carLength - 5.8
        : specialKind === 'shinkansen-n700s'
          ? carLength - 6.2
          : specialKind === 'vande-bharat'
            ? carLength - 3.0
            : isAero
              ? carLength - 2.6
              : carLength - 0.4;
    const bodyCenterZ = -(carLength - bodyLen) * 0.5;
    const roofTopY = floorY + innerH + 0.34;
    const cabFrontZ = carLength / 2 - 0.65;

    // Compact underframe equipment strictly BETWEEN bogies so BOTH articulated bogies remain 100% visible!
    const skirtLen = isCoCoLoco ? carLength - 13.0 : carLength - 11.4;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.16, 0.44, skirtLen), underMat);
    skirt.position.set(0, floorY - 0.18, 0);
    car.add(skirt);
    [-0.96, 0.96].forEach((rx) => {
      const tank = new THREE.Mesh(reservoirGeo, bogieFrameMat);
      tank.position.set(rx, floorY - 0.34, 0.25);
      car.add(tank);
    });

    // ===== SOLID EXTERIOR REAL-LIFE ENGINE SHELL (shown in Chase / Trackside / Orbit / Aerial) =====
    const extGroup = new THREE.Group();
    const profile = createCarProfileShape(carWidth, innerH + 0.3, isAero ? 0.38 : 0.24);
    const bodyGeo = new THREE.ExtrudeGeometry(profile, {
      depth: bodyLen,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    bodyGeo.translate(0, floorY, bodyCenterZ - bodyLen / 2);

    const extMain = new THREE.Mesh(bodyGeo, isLhb ? noseMat : bodyMat);
    extGroup.add(extMain);

    // Side bold livery band + accent pinstripe wrapping the solid engine body
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(carWidth + 0.19, isShinkansen ? 0.32 : 0.48, bodyLen + 0.05),
      stripeMat,
    );
    stripe.position.set(0, floorY + (isShinkansen ? 1.38 : 0.88), bodyCenterZ);
    extGroup.add(stripe);

    if (!isShinkansen) {
      const pin = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth + 0.2, 0.11, bodyLen + 0.06),
        accentMat,
      );
      pin.position.set(0, floorY + 1.22, bodyCenterZ);
      extGroup.add(pin);
    } else if (specialKind === 'shinkansen-e5') {
      // Signature Tokiwa Green upper roof/shoulder wrap across E5 lead body
      const crownBand = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth + 0.12, 0.42, bodyLen + 0.04),
        accentMat,
      );
      crownBand.position.set(0, floorY + innerH + 0.14, bodyCenterZ);
      extGroup.add(crownBand);
    }

    // High-voltage roof equipment (25kV busbar, ceramic ribbed insulators, VCB box & twin chime air horns!)
    if (!specialKind) {
      const hornMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.22 });
      [-0.36, 0.36].forEach((hx) => {
        const horn = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.1, 0.62, 10).rotateX(Math.PI / 2),
          hornMat,
        );
        horn.position.set(hx, roofTopY + 0.14, bodyCenterZ + bodyLen / 2 - 1.15);
        extGroup.add(horn);
      });
    }
    if (electrified && !isShinkansen) {
      const busbar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, Math.max(2, bodyLen - 4.8), 6).rotateX(Math.PI / 2),
        caliperRedMat,
      );
      busbar.position.set(0.55, roofTopY + 0.22, bodyCenterZ - 0.6);
      const vcbBox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.32, 1.35), bogieFrameMat);
      vcbBox.position.set(0, roofTopY + 0.16, bodyCenterZ - 0.6);
      extGroup.add(busbar, vcbBox);
      [-3.2, 0.2, 3.0].forEach((iz) => {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.22, 8), seatHeadMat);
        ins.position.set(0.55, roofTopY + 0.11, bodyCenterZ + iz);
        extGroup.add(ins);
      });
    }

    // Side dark recessed cooling grilles + painted locomotive nameplate + steps + mirrors
    const noseZStart = bodyCenterZ + bodyLen / 2;
    const sideCabWinZ = isAero ? noseZStart - 1.2 : cabFrontZ - 1.55;
    // Place side door & boarding steps cleanly BEHIND the front bogie (incl. 3-axle Co-Co!) — zero clipping!
    const sideDoorZ = isShinkansen
      ? noseZStart - 3.05
      : isAero
        ? noseZStart - 3.05
        : isCoCoLoco
          ? cabFrontZ - 5.95
          : cabFrontZ - 5.25;
    [-1, 1].forEach((side) => {
      const gx = side * (carWidth / 2 + 0.095);
      if (!isShinkansen) {
        const grille = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 2.9), grilleMat);
        grille.position.set(gx, floorY + 2.15, -2.4);
        extGroup.add(grille);
      }

      // Authentic painted locomotive class/number/shed nameplate prominently mounted on both flanks!
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 0.82), locoPlateMat);
      plate.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      plate.position.set(
        gx + side * 0.015,
        floorY + (isShinkansen ? 0.86 : 1.05),
        isShinkansen ? -3.4 : isAero ? sideDoorZ - 3.05 : cabFrontZ - 7.8,
      );
      extGroup.add(plate);

      // Flush recessed side cab glass window (strictly INSIDE solid body length — ZERO protruding ears!)
      const cabFrame = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.96, 1.62), gasketMat);
      cabFrame.position.set(gx, floorY + 2.1, sideCabWinZ);
      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.84, 1.48), cabWindshieldMat);
      cabWin.position.set(gx, floorY + 2.1, sideCabWinZ);
      extGroup.add(cabFrame, cabWin);

      // Rear-view cab side mirror folded tightly alongside front pillar (skip on streamlined bullet EMUs)
      if (!isShinkansen) {
        const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.035), bogieFrameMat);
        mirrorArm.position.set(gx + side * 0.12, floorY + 2.28, sideCabWinZ + 0.78);
        const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.14), bogieFrameMat);
        mirrorHead.position.set(gx + side * 0.24, floorY + 2.22, sideCabWinZ + 0.78);
        extGroup.add(mirrorArm, mirrorHead);
      }

      // Side passenger/crew door + vertical chrome handrail + boarding footstep ladder (clears bogie!)
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 2.15, 0.96),
        specialKind === 'vande-bharat' ? doorMetalMat : isShinkansen ? bodyMat : accentMat,
      );
      door.position.set(gx, floorY + 1.18, sideDoorZ);
      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 6), wheelMat);
      grab.position.set(gx + side * 0.04, floorY + 1.28, sideDoorZ + 0.56);
      const stepLow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.78), yawYellowMat);
      stepLow.position.set(gx - side * 0.02, floorY - 0.26, sideDoorZ);
      const stepMid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.78), bogieFrameMat);
      stepMid.position.set(gx - side * 0.02, floorY - 0.08, sideDoorZ);
      extGroup.add(door, grab, stepLow, stepMid);
    });

    // Side passenger windows on EMU lead coach behind cooling grille (zero overlap!)
    if (!isLhb) {
      const winPositions = isShinkansen ? [-7.4, -5.6, -3.8] : [-7.6, -5.6];
      winPositions.forEach((wz) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(carWidth + 0.19, 1.0, 1.46), gasketMat);
        frame.position.set(0, floorY + 2.08, wz);
        const win = new THREE.Mesh(new THREE.BoxGeometry(carWidth + 0.21, 0.88, 1.34), extGlassMat);
        win.position.set(0, floorY + 2.08, wz);
        extGroup.add(frame, win);
      });
    }

    // Solid sculpted REAL-LIFE NOSE CONE (bespoke lofted geometry for E5, N700S & Vande Bharat!)
    let customLightZ = null;
    if (specialKind) {
      const customNose = buildCustomAeroNose(specialKind, {
        carWidth,
        innerH,
        floorY,
        noseZStart,
        destMat,
        isTail: false,
        maskHex: vbMaskHex,
      });
      extGroup.add(customNose.group);
      ownedTextures.push(...customNose.textures);
      customLightZ = customNose.lightZ;
    } else if (isAero) {
      // Smooth painted transitional collar starting cleanly ahead of body face (ZERO coplanar Z-fighting!)
      const collar = new THREE.Mesh(
        new THREE.ExtrudeGeometry(profile, {
          depth: 0.42,
          bevelEnabled: true,
          bevelSegments: 3,
          steps: 1,
          bevelSize: 0.08,
          bevelThickness: 0.06,
        }),
        noseMat,
      );
      collar.geometry.translate(0, floorY, noseZStart + 0.04);
      extGroup.add(collar);

      // Sleek solid aerodynamic Vande Bharat / Shinkansen bullet nose cone
      const noseBody = new THREE.Mesh(
        new THREE.SphereGeometry(carWidth * 0.525, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.52),
        noseMat,
      );
      noseBody.rotation.x = Math.PI / 2;
      noseBody.scale.set(0.985, 1.78, 0.93);
      noseBody.position.set(0, floorY + 1.32, noseZStart - 0.14);
      extGroup.add(noseBody);

      // Lower front cowling / splitter skirt seated cleanly above chassis edge (no poking rim!)
      const skirtNose = new THREE.Mesh(
        new THREE.CylinderGeometry(carWidth * 0.43, carWidth * 0.46, 1.06, 24),
        bodyMat,
      );
      skirtNose.scale.set(0.98, 1.0, 1.12);
      skirtNose.position.set(0, floorY + 0.64, noseZStart + 1.05);
      extGroup.add(skirtNose);

      // Curved spherical dark reflective visor hugging nose slope seamlessly
      const shield = new THREE.Mesh(
        new THREE.SphereGeometry(
          carWidth * 0.533,
          24,
          14,
          Math.PI * 1.23,
          Math.PI * 0.54,
          Math.PI * 0.16,
          Math.PI * 0.25,
        ),
        cabWindshieldMat,
      );
      shield.rotation.x = Math.PI / 2;
      shield.scale.set(0.985, 1.78, 0.93);
      shield.position.set(0, floorY + 1.32, noseZStart - 0.14);
      extGroup.add(shield);

      // Exterior center wiper arm seated flush on curved windshield
      const extWiper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), gasketMat);
      extWiper.position.set(0, floorY + 2.24, noseZStart + 1.66);
      extWiper.rotation.x = -0.62;
      extWiper.rotation.z = 0.18;
      extGroup.add(extWiper);

      // Curved nose accent band wrapped snugly around the trimmed bumper skirt
      const noseStripe = new THREE.Mesh(
        new THREE.CylinderGeometry(carWidth * 0.445, carWidth * 0.455, 0.16, 24),
        accentMat,
      );
      noseStripe.scale.set(0.98, 1.0, 1.13);
      noseStripe.position.set(0, floorY + 0.72, noseZStart + 1.05);
      extGroup.add(noseStripe);

      // Flush recessed LED destination matrix housing & top headlight integrated into brow
      const destHousing = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.26, 0.42), underMat);
      destHousing.position.set(0, floorY + 2.9, noseZStart + 0.18);
      const destBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.2), destMat);
      destBoard.position.set(0, floorY + 2.9, noseZStart + 0.4);
      extGroup.add(destHousing, destBoard);

      const topLamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.18), headlightMat);
      topLamp.position.set(0, floorY + 3.12, noseZStart + 0.08);
      extGroup.add(topLamp);

      // Flush recessed dual headlights embedded right into the tapered nose cone
      [-0.64, 0.64].forEach((lx) => {
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.24, 14).rotateX(Math.PI / 2), underMat);
        bezel.position.set(lx, floorY + 1.08, noseZStart + 2.08);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 14).rotateX(Math.PI / 2), headlightMat);
        lamp.position.set(lx, floorY + 1.08, noseZStart + 2.1);
        extGroup.add(bezel, lamp);
      });

      // Front coupler cover hatch + compact class plate below nose tip
      const couplerCap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.28), underMat);
      couplerCap.position.set(0, floorY + 0.2, noseZStart + 2.52);
      extGroup.add(couplerCap);
    } else {
      // Solid heavy classic electric/diesel locomotive front face (Glacier / WAP-7 / Superliner!)
      const noseBlock = new THREE.Mesh(new THREE.BoxGeometry(carWidth + 0.04, innerH + 0.12, 0.95), noseMat);
      noseBlock.position.set(0, floorY + innerH / 2 + 0.05, cabFrontZ + 0.18);
      extGroup.add(noseBlock);

      // Front locomotive number plate & pneumatic brake jumper hoses flanking coupler
      const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.36), locoPlateMat);
      frontPlate.position.set(0, floorY + 0.54, cabFrontZ + 0.68);
      extGroup.add(frontPlate);
      [-0.45, 0.45].forEach((hx, hi) => {
        const hose = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 0.52, 8),
          hi === 0 ? caliperRedMat : yawYellowMat,
        );
        hose.position.set(hx, floorY - 0.06, cabFrontZ + 0.72);
        hose.rotation.x = 0.24;
        extGroup.add(hose);
      });
      // Twin exterior windshield wipers on armored front glass
      [-0.68, 0.68].forEach((wx) => {
        const wp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.04), gasketMat);
        wp.position.set(wx - 0.12, floorY + 2.02, cabFrontZ + 0.76);
        wp.rotation.z = 0.22;
        extGroup.add(wp);
      });

      // Two crisp armored dark reflective front windshields separated by center steel mullion
      [-0.68, 0.68].forEach((wx) => {
        const wPane = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.95, 0.14), cabWindshieldMat);
        wPane.position.set(wx, floorY + 2.18, cabFrontZ + 0.66);
        extGroup.add(wPane);
      });

      const guard = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.1, 0.68, 0.72), underMat);
      guard.position.set(0, railTopY + 0.44, cabFrontZ + 0.62);
      guard.rotation.x = 0.28;
      const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.72), wheelMat);
      coupler.position.set(0, floorY + 0.18, cabFrontZ + 0.9);
      extGroup.add(guard, coupler);

      [-0.88, 0.88].forEach((bx) => {
        const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.45, 12).rotateX(Math.PI / 2), underMat);
        buf.position.set(bx, floorY + 0.22, cabFrontZ + 0.82);
        extGroup.add(buf);
      });

      const destBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.26), destMat);
      destBoard.position.set(0, floorY + innerH - 0.16, cabFrontZ + 0.68);
      extGroup.add(destBoard);

      [-0.84, 0.84].forEach((lx) => {
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.16, 12).rotateX(Math.PI / 2), underMat);
        bezel.position.set(lx, floorY + 0.98, cabFrontZ + 0.66);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 12).rotateX(Math.PI / 2), headlightMat);
        lamp.position.set(lx, floorY + 0.98, cabFrontZ + 0.69);
        extGroup.add(bezel, lamp);
      });
      const topLamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.14), headlightMat);
      topLamp.position.set(0, floorY + innerH + 0.08, cabFrontZ + 0.66);
      extGroup.add(topLamp);
    }

    const lightZ = customLightZ !== null ? customLightZ : cabFrontZ + (isAero ? 2.25 : 0.71);

    car.add(extGroup);
    exteriorLeadShells.push(extGroup);

    // ===== DETAILED INTERIOR PILOT'S ROOM (shown cleanly when cameraMode === 'cab') =====
    const cabGroup = new THREE.Group();
    const cabDepth = 4.1;
    const cabBackZ = cabFrontZ - cabDepth;

    const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.04, 0.14, cabDepth + 0.5), deskMat);
    cabFloor.position.set(0, floorY + 0.03, (cabBackZ + cabFrontZ) / 2);
    cabGroup.add(cabFloor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.08, innerH, 0.16), interiorWallMat);
    backWall.position.set(0, floorY + innerH / 2, cabBackZ);
    cabGroup.add(backWall);

    const roofIn = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.12, 0.12, cabDepth + 0.5), interiorWallMat);
    roofIn.position.set(0, floorY + innerH + 0.02, (cabBackZ + cabFrontZ) / 2);
    cabGroup.add(roofIn);

    const sillH = 1.08;
    const winH = 1.3;
    [-1, 1].forEach((side) => {
      const wx = side * (carWidth / 2 - wallThickness / 2);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(wallThickness, sillH, cabDepth + 0.4), noseMat);
      sill.position.set(wx, floorY + sillH / 2, (cabBackZ + cabFrontZ) / 2);
      const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(cabDepth - 0.7, winH), clearWindowMat);
      sideGlass.rotation.y = Math.PI / 2;
      sideGlass.position.set(wx, floorY + sillH + winH / 2, (cabBackZ + cabFrontZ) / 2 + 0.1);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, winH + 0.15, 0.16), noseMat);
      pillar.position.set(side * (carWidth / 2 - 0.12), floorY + sillH + winH / 2, cabFrontZ - 0.1);
      cabGroup.add(sill, sideGlass, pillar);
    });

    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(carWidth, 1.08, 0.9), noseMat);
    frontApron.position.set(0, floorY + 0.54, cabFrontZ + 0.15);
    const cabShield = new THREE.Mesh(new THREE.PlaneGeometry(carWidth - 0.28, 1.45), clearWindowMat);
    cabShield.position.set(0, floorY + 1.72, cabFrontZ - 0.12);
    cabShield.rotation.x = isAero ? -0.3 : -0.06;
    cabGroup.add(frontApron, cabShield);

    // Moving windshield wiper
    const wiperPivot = new THREE.Group();
    wiperPivot.position.set(-0.2, floorY + 1.12, cabFrontZ + 0.02);
    const wiperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.04), underMat);
    wiperBlade.position.y = 0.44;
    wiperPivot.add(wiperBlade);
    cabGroup.add(wiperPivot);
    wipers.push(wiperPivot);

    // Control desk + elevated unified ATP speedometer display pod
    const desk = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.36, 0.72, 1.05), deskMat);
    desk.position.set(0, floorY + 0.66, cabFrontZ - 0.65);
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.36, 0.12, 1.15), grilleMat);
    deskTop.position.set(0, floorY + 1.02, cabFrontZ - 0.62);
    deskTop.rotation.x = -0.18;
    cabGroup.add(desk, deskTop);

    const displayPod = new THREE.Group();
    displayPod.position.set(-0.28, floorY + 1.38, cabFrontZ - 0.8);
    displayPod.rotation.x = 0.2;
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.48, 0.045),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.72, roughness: 0.3 }),
    );
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.41), cabDisplayMat);
    screen.position.z = -0.028;
    screen.rotation.y = Math.PI;
    displayPod.add(bezel, screen);
    cabGroup.add(displayPod);

    // Amber throttle & red brake levers clearly beside the console
    const throttleBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), underMat);
    throttleBase.position.set(0.46, floorY + 1.12, cabFrontZ - 0.84);
    const throttleLever = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8), wheelMat);
    throttleLever.position.set(0.46, floorY + 1.28, cabFrontZ - 0.78);
    throttleLever.rotation.x = 0.36;
    const throttleKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.16, 10).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.32 }),
    );
    throttleKnob.position.set(0.46, floorY + 1.4, cabFrontZ - 0.73);

    const brakeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 8), wheelMat);
    brakeStem.position.set(0.72, floorY + 1.24, cabFrontZ - 0.82);
    const brakeKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.32 }),
    );
    brakeKnob.position.set(0.72, floorY + 1.36, cabFrontZ - 0.82);
    cabGroup.add(throttleBase, throttleLever, throttleKnob, brakeStem, brakeKnob);

    // Hidden initially until cameraMode === 'cab'
    cabGroup.visible = false;
    car.add(cabGroup);
    interiorLeadCabGroups.push(cabGroup);

    // Volumetric headlight cone beam (always active at dusk/night)
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fff6d6',
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(4.2, 28, 16, 1, true), beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, floorY + 0.55, lightZ + 14.5);
    car.add(beam);
    headBeams.push(beam);

    return {
      roofTopY,
      pilotEyePosition: new THREE.Vector3(-0.28, floorY + 1.62, cz + cabFrontZ - 1.68),
    };
  }

  /**
   * Walk-inside passenger coach with open left/right windows, executive 2+2 seating,
   * warm ivory ceiling LED strips, gold aisle runner, and framed frosted-glass vestibule door.
   */
  function buildPassengerCoach(car, carIdx, bodyLen, cz) {
    const innerH = carHeight - 0.55;
    const halfW = carWidth / 2;
    const sillH = 1.04;
    const winH = isPanorama ? 1.56 : 1.12;
    const headerH = Math.max(0.32, innerH - sillH - winH);
    const roofTopY = floorY + innerH + 0.36;

    // ===== 100% SOLID, COVERED REAL-LIFE EXTERIOR COACH SHELL (Chase / Trackside / Orbit / Aerial / Cab!) =====
    const extCoachGroup = new THREE.Group();
    const coachProfile = createCarProfileShape(carWidth, innerH + 0.3, isAero ? 0.38 : 0.24);
    const coachGeo = new THREE.ExtrudeGeometry(coachProfile, {
      depth: bodyLen - 0.16,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.06,
      bevelThickness: 0.06,
    });
    coachGeo.translate(0, floorY, -(bodyLen - 0.16) / 2);
    extCoachGroup.add(new THREE.Mesh(coachGeo, bodyMat));

    // Continuous bold side livery band & gold/accent pinstripe
    const extStripe = new THREE.Mesh(
      new THREE.BoxGeometry(carWidth + 0.14, 0.44, bodyLen - 0.06),
      stripeMat,
    );
    extStripe.position.set(0, floorY + 0.78, 0);
    const extPin = new THREE.Mesh(
      new THREE.BoxGeometry(carWidth + 0.15, 0.09, bodyLen - 0.06),
      accentMat,
    );
    extPin.position.set(0, floorY + 1.08, 0);
    extCoachGroup.add(extStripe, extPin);

    // Anodized dark rubber window gasket ribbon + flush dark sapphire reflective tinted passenger windows!
    const winBandH = isPanorama ? 1.48 : 0.98;
    const winBandY = floorY + (isPanorama ? 2.04 : 1.98);
    const winBelt = new THREE.Mesh(
      new THREE.BoxGeometry(carWidth + 0.14, winBandH + 0.08, bodyLen - 3.2),
      gasketMat,
    );
    winBelt.position.set(0, winBandY, 0);
    extCoachGroup.add(winBelt);

    const extWinCount = isPanorama ? 6 : 7;
    const extWinSpan = bodyLen - 3.8;
    const extWinStep = extWinSpan / extWinCount;
    for (let w = 0; w < extWinCount; w += 1) {
      const wz = -extWinSpan / 2 + extWinStep * (w + 0.5);
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth + 0.165, winBandH - 0.06, extWinStep - 0.24),
        extGlassMat,
      );
      pane.position.set(0, winBandY, wz);
      extCoachGroup.add(pane);
    }

    // Flush panoramic glass skylight roof on alpine observation coaches
    if (isPanorama) {
      const skyGlass = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth - 0.9, 0.08, bodyLen - 3.0),
        cabWindshieldMat,
      );
      skyGlass.position.set(0, roofTopY - 0.02, 0);
      extCoachGroup.add(skyGlass);
    } else {
      // Subtle painted roof stiffening ribs
      [-0.75, 0, 0.75].forEach((rx) => {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, bodyLen - 1.2), roofMat);
        rib.position.set(rx, roofTopY + 0.01, 0);
        extCoachGroup.add(rib);
      });
    }

    // Flush end sliding passenger doors + porthole window + vertical chrome grab handrails
    [-carWidth / 2 - 0.075, carWidth / 2 + 0.075].forEach((dx) => {
      [-bodyLen / 2 + 1.0, bodyLen / 2 - 1.0].forEach((dz) => {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.25, 1.05), doorMetalMat);
        door.position.set(dx, floorY + 1.18, dz);
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.42), cabWindshieldMat);
        port.position.set(dx, floorY + 1.66, dz);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.0, 6), wheelMat);
        bar.position.set(dx + Math.sign(dx) * 0.035, floorY + 1.26, dz + 0.56);
        extCoachGroup.add(door, port, bar);
      });
    });

    // Painted real-life coach code, class & route designation board on BOTH side flanks!
    const coachMeta = stockMeta.coaches[carIdx] || {
      code: `C-${carIdx}`,
      clsLabel: 'PASSENGER',
      routeBadge: train.number || '',
      serialNo: `${train.country || ''}`,
    };
    const boardTex = createCoachBoardTexture(
      coachMeta.code,
      coachMeta.clsLabel,
      coachMeta.routeBadge,
      coachMeta.serialNo,
      livery.accent || '#eab346',
    );
    ownedTextures.push(boardTex);
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide });
    [-1, 1].forEach((side) => {
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.7), boardMat);
      plaque.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      plaque.position.set(side * (carWidth / 2 + 0.085), floorY + 0.92, 0);
      extCoachGroup.add(plaque);
    });

    // Underframe equipment & twin brake air reservoirs strictly BETWEEN bogies (bogies 100% exposed!)
    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(carWidth - 0.14, 0.42, Math.max(4, bodyLen - 9.8)),
      underMat,
    );
    shroud.position.set(0, floorY - 0.18, 0);
    extCoachGroup.add(shroud);
    [-0.92, 0.92].forEach((rx) => {
      const tank = new THREE.Mesh(reservoirGeo, bogieFrameMat);
      tank.position.set(rx, floorY - 0.34, 0.4);
      extCoachGroup.add(tank);
    });

    car.add(extCoachGroup);
    coachExteriorShells.push(extCoachGroup);

    // ===== WALK-INSIDE PASSENGER COACH INTERIOR (ONLY visible when sitting inside THIS coach!) =====
    const intCoachGroup = new THREE.Group();
    intCoachGroup.visible = false;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.04, 0.12, bodyLen - 0.04), floorCarpetMat);
    floor.position.set(0, floorY + 0.02, 0);
    const aisle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, bodyLen - 0.6), aisleMat);
    aisle.position.set(0, innerFloorY + 0.01, 0);
    intCoachGroup.add(floor, aisle);

    const winBayLen = 2.25;
    const bayCount = Math.floor((bodyLen - 2.6) / winBayLen);
    const pillarWidth = 0.44;
    const winOpenLen = winBayLen - pillarWidth;
    const usedLen = bayCount * winBayLen;
    const sideEndPad = (bodyLen - usedLen) / 2;

    [-1, 1].forEach((side) => {
      const wx = side * (halfW - wallThickness / 2);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(wallThickness, sillH, bodyLen), bodyMat);
      sill.position.set(wx, floorY + sillH / 2, 0);
      const liner = new THREE.Mesh(new THREE.BoxGeometry(0.02, sillH - 0.08, bodyLen - 0.1), interiorWallMat);
      liner.position.set(wx - side * (wallThickness / 2 + 0.005), floorY + sillH / 2, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, bodyLen - 0.02), stripeMat);
      stripe.position.set(wx + side * (wallThickness / 2 + 0.01), floorY + 0.64, 0);
      const header = new THREE.Mesh(new THREE.BoxGeometry(wallThickness, headerH, bodyLen), bodyMat);
      header.position.set(wx, floorY + sillH + winH + headerH / 2, 0);
      intCoachGroup.add(sill, liner, stripe, header);

      [-bodyLen / 2 + sideEndPad / 2, bodyLen / 2 - sideEndPad / 2].forEach((ez) => {
        const endSeg = new THREE.Mesh(
          new THREE.BoxGeometry(wallThickness, winH, Math.max(0.2, sideEndPad)),
          accentMat,
        );
        endSeg.position.set(wx, floorY + sillH + winH / 2, ez);
        intCoachGroup.add(endSeg);
      });

      for (let b = 0; b <= bayCount; b += 1) {
        const pz = -usedLen / 2 + b * winBayLen;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(wallThickness, winH, pillarWidth), bodyMat);
        pillar.position.set(wx, floorY + sillH + winH / 2, pz);
        intCoachGroup.add(pillar);

        if (b < bayCount) {
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(winOpenLen + 0.04, winH + 0.02), clearWindowMat);
          pane.rotation.y = Math.PI / 2;
          pane.position.set(wx, floorY + sillH + winH / 2, pz + winBayLen / 2);
          intCoachGroup.add(pane);
        }
      }

      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, bodyLen - 2.4), wheelMat);
      rack.position.set(side * (halfW - 0.38), floorY + sillH + winH + 0.06, 0);
      intCoachGroup.add(rack);
    });

    // End bulkheads + framed frosted-glass vestibule door (bellows stay flush outside!)
    [-bodyLen / 2 + 0.08, bodyLen / 2 - 0.08].forEach((ez) => {
      [-0.86, 0.86].forEach((bx) => {
        const bulk = new THREE.Mesh(new THREE.BoxGeometry(0.86, innerH, 0.14), interiorWallMat);
        bulk.position.set(bx, floorY + innerH / 2, ez);
        intCoachGroup.add(bulk);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.8, 0.14), interiorWallMat);
      lintel.position.set(0, floorY + innerH - 0.4, ez);
      intCoachGroup.add(lintel);

      const doorH = innerH - 0.8;
      const endDoorPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, doorH, 0.06),
        new THREE.MeshStandardMaterial({
          color: '#cbd5e1',
          metalness: 0.45,
          roughness: 0.28,
          emissive: new THREE.Color('#fff2d6'),
          emissiveIntensity: 0.16,
        }),
      );
      endDoorPanel.position.set(0, floorY + doorH / 2, ez);
      const endDoorWindow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, doorH * 0.48),
        new THREE.MeshBasicMaterial({ color: '#e6f0f8', side: THREE.DoubleSide }),
      );
      endDoorWindow.position.set(0, floorY + doorH * 0.62, ez - Math.sign(ez) * 0.04);
      const doorBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.09), wheelMat);
      doorBar.position.set(0.28, floorY + doorH * 0.48, ez - Math.sign(ez) * 0.03);
      intCoachGroup.add(endDoorPanel, endDoorWindow, doorBar);
    });

    if (isPanorama) {
      [-halfW + 0.42, halfW - 0.42].forEach((rx) => {
        const railRoof = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.3, bodyLen), roofMat);
        railRoof.position.set(rx, roofTopY - 0.15, 0);
        intCoachGroup.add(railRoof);
      });
      const skyRoof = new THREE.Mesh(new THREE.PlaneGeometry(carWidth - 1.1, bodyLen - 1.4), clearWindowMat);
      skyRoof.rotation.x = Math.PI / 2;
      skyRoof.position.set(0, roofTopY - 0.08, 0);
      intCoachGroup.add(skyRoof);
    } else {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.08, 0.36, bodyLen), roofMat);
      roof.position.set(0, roofTopY - 0.18, 0);
      const ceilingLiner = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth - 0.24, 0.04, bodyLen - 0.2),
        new THREE.MeshStandardMaterial({
          color: '#ece6da',
          roughness: 0.85,
          emissive: new THREE.Color('#fff5e0'),
          emissiveIntensity: 0.1,
        }),
      );
      ceilingLiner.position.set(0, floorY + innerH - 0.01, 0);
      intCoachGroup.add(roof, ceilingLiner);

      [-0.52, 0.52].forEach((lx) => {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, bodyLen - 2.0), ceilingLightMat);
        led.position.set(lx, floorY + innerH - 0.04, 0);
        intCoachGroup.add(led);
      });
      [-0.36, 0.36].forEach((ax) => {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.02, bodyLen - 1.4),
          new THREE.MeshBasicMaterial({ color: '#f5ca6b' }),
        );
        strip.position.set(ax, innerFloorY + 0.02, 0);
        intCoachGroup.add(strip);
      });
    }

    const rowSpacing = 1.68;
    const rowCount = Math.floor((bodyLen - 3.4) / rowSpacing);
    const firstRowZ = -((rowCount - 1) * rowSpacing) / 2;
    for (let r = 0; r < rowCount; r += 1) {
      const rz = firstRowZ + r * rowSpacing;
      [-1.06, -0.56, 0.56, 1.06].forEach((sx) => {
        const seat = new THREE.Group();
        seat.position.set(sx, innerFloorY, rz);
        const pedestal = new THREE.Mesh(pedGeo, underMat);
        pedestal.position.y = 0.17;
        const cushion = new THREE.Mesh(cushionGeo, seatMat);
        cushion.position.set(0, 0.39, 0.06);
        const backrest = new THREE.Mesh(backGeo, seatMat);
        backrest.position.set(0, 0.74, -0.16);
        backrest.rotation.x = -0.12;
        const antimacassar = new THREE.Mesh(headGeo, seatHeadMat);
        antimacassar.position.set(0, 0.99, -0.1);
        const armL = new THREE.Mesh(armGeo, wheelMat);
        armL.position.set(-0.24, 0.56, 0.02);
        const armR = new THREE.Mesh(armGeo, wheelMat);
        armR.position.set(0.24, 0.56, 0.02);
        seat.add(pedestal, cushion, backrest, antimacassar, armL, armR);
        intCoachGroup.add(seat);

        // Seat varied realistic passengers in ~65% of seats (leave camera lens row clear!)
        const isCamZone = Math.abs(rz - 0.35) < 0.95 && Math.abs(sx) < 0.72;
        const seedHash = (carIdx * 73 + r * 31 + Math.round((sx + 2) * 17)) % 13;
        if (!isCamZone && seedHash < 9) {
          const pax = new THREE.Group();
          pax.position.set(sx, innerFloorY, rz);
          const clothMat = paxClothingMats[seedHash % paxClothingMats.length];
          const skinMat = paxSkinMats[(carIdx + r + seedHash) % paxSkinMats.length];
          const hairMat = paxHairMats[(r * 3 + seedHash) % paxHairMats.length];

          const torso = new THREE.Mesh(paxTorsoGeo, clothMat);
          torso.position.set(0, 0.78, -0.06);
          torso.rotation.x = -0.08;

          const thighL = new THREE.Mesh(paxLegGeo, paxPantMat);
          thighL.position.set(-0.09, 0.49, 0.16);
          const thighR = new THREE.Mesh(paxLegGeo, paxPantMat);
          thighR.position.set(0.09, 0.49, 0.16);
          const shinL = new THREE.Mesh(paxShinGeo, paxPantMat);
          shinL.position.set(-0.09, 0.25, 0.33);
          const shinR = new THREE.Mesh(paxShinGeo, paxPantMat);
          shinR.position.set(0.09, 0.25, 0.33);

          const headGroup = new THREE.Group();
          headGroup.position.set(0, 1.18, -0.08);
          const head = new THREE.Mesh(paxHeadGeo, skinMat);
          const hair = new THREE.Mesh(paxHairGeo, hairMat);
          hair.position.y = 0.025;
          headGroup.add(head, hair);
          passengerHeads.push({ head: headGroup, phase: (carIdx * 1.7 + r * 0.9 + sx) });

          pax.add(torso, thighL, thighR, shinL, shinR, headGroup);
          intCoachGroup.add(pax);
        }
      });
    }

    // Luggage suitcases stowed cleanly near the vestibule end & rack edges
    [-0.95, 0.95].forEach((lx, li) => {
      const bag = new THREE.Mesh(paxBagGeo, paxBagMat);
      bag.position.set(lx, innerFloorY + 0.24, (li === 0 ? 1 : -1) * (bodyLen / 2 - 1.1));
      intCoachGroup.add(bag);
    });

    car.add(intCoachGroup);
    coachInteriorGroups.push(intCoachGroup);

    coachCameraAnchors.push({
      carIndex: carIdx,
      label: `${coachMeta.code} · ${coachMeta.clsLabel}`,
      position: new THREE.Vector3(0, innerFloorY + 1.38, cz + 0.35),
      leftWindowEye: new THREE.Vector3(0.55, innerFloorY + 1.38, cz + 0.35),
      rightWindowEye: new THREE.Vector3(-0.55, innerFloorY + 1.38, cz + 0.35),
    });

    return roofTopY;
  }

  let pilotEyePosition = new THREE.Vector3(0, floorY + 1.7, startZ + carLength * 0.35);
  const bogieFocusPosition = new THREE.Vector3(0, railTopY + 0.56, startZ + carLength * 0.31);

  for (let i = 0; i < carCount; i += 1) {
    const isLead = i === 0;
    const isTail = i === carCount - 1;
    const car = new THREE.Group();
    const cz = startZ - i * pitch;
    car.position.set(0, 0, cz);

    // Slimmer high-clearance chassis sill reveals 100% of articulated bogies, brake discs & coil springs!
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(carWidth - 0.14, 0.24, carLength - 0.2), underMat);
    chassis.position.set(0, floorY - 0.04, 0);
    car.add(chassis);
    addBogie(car, carLength * 0.31, isLead || (isAero && isTail), isLead && isCoCoLoco);
    addBogie(car, -carLength * 0.31, isLead, isLead && isCoCoLoco);

    let roofTopY;
    if (isLead) {
      const res = buildRealEngineLeadCar(car, cz);
      roofTopY = res.roofTopY;
      pilotEyePosition = res.pilotEyePosition;
    } else if (!isTail) {
      roofTopY = buildPassengerCoach(car, i, carLength, cz);
    } else {
      // Solid sculpted tail car with red marker taillights & coach designation board
      const innerH = carHeight - 0.55;
      const bodyLen =
        specialKind === 'shinkansen-e5'
          ? carLength - 5.8
          : specialKind === 'shinkansen-n700s'
            ? carLength - 6.2
            : specialKind === 'vande-bharat'
              ? carLength - 3.0
              : isAero
                ? carLength - 2.6
                : carLength - 0.6;
      const bodyOffsetZ = specialKind ? (carLength - bodyLen) * 0.5 : isAero ? 1.25 : 0.2;
      const tailProfile = createCarProfileShape(carWidth, innerH + 0.3, isAero ? 0.34 : 0.22);
      const tailGeo = new THREE.ExtrudeGeometry(tailProfile, {
        depth: bodyLen,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.06,
        bevelThickness: 0.06,
      });
      tailGeo.translate(0, floorY, bodyOffsetZ - bodyLen / 2);
      car.add(new THREE.Mesh(tailGeo, bodyMat));

      roofTopY = floorY + innerH + 0.36;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth + 0.16, isShinkansen ? 0.32 : 0.44, bodyLen),
        stripeMat,
      );
      stripe.position.set(0, floorY + (isShinkansen ? 1.38 : 0.78), bodyOffsetZ);
      car.add(stripe);
      if (!isShinkansen) {
        const pin = new THREE.Mesh(new THREE.BoxGeometry(carWidth + 0.17, 0.09, bodyLen), accentMat);
        pin.position.set(0, floorY + 1.08, bodyOffsetZ);
        car.add(pin);
      } else if (specialKind === 'shinkansen-e5') {
        const crownBand = new THREE.Mesh(
          new THREE.BoxGeometry(carWidth + 0.12, 0.42, bodyLen + 0.04),
          accentMat,
        );
        crownBand.position.set(0, floorY + innerH + 0.14, bodyOffsetZ);
        car.add(crownBand);
      }

      const tailMeta = stockMeta.coaches[i] || { code: 'EOG', clsLabel: 'TAIL CAR', routeBadge: train.number || '', serialNo: '' };
      const tBoardTex = createCoachBoardTexture(
        tailMeta.code,
        tailMeta.clsLabel,
        tailMeta.routeBadge,
        tailMeta.serialNo,
        livery.accent || '#eab346',
      );
      ownedTextures.push(tBoardTex);
      const tBoardMat = new THREE.MeshBasicMaterial({ map: tBoardTex, side: THREE.DoubleSide });
      [-1, 1].forEach((side) => {
        const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.7), tBoardMat);
        plaque.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        plaque.position.set(side * (carWidth / 2 + 0.095), floorY + 0.92, bodyOffsetZ);
        car.add(plaque);
      });

      // Matching dark sapphire tinted windows & gasket belt on tail car
      const tBelt = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth + 0.14, 1.06, Math.max(4, bodyLen - 3.6)),
        gasketMat,
      );
      tBelt.position.set(0, floorY + 1.98, bodyOffsetZ);
      car.add(tBelt);
      const tSpan = Math.max(3, bodyLen - 4.2);
      const tWinCount = isShinkansen ? 4 : 5;
      const tStep = tSpan / tWinCount;
      for (let tw = 0; tw < tWinCount; tw += 1) {
        const tz = bodyOffsetZ - tSpan / 2 + tStep * (tw + 0.5);
        const pane = new THREE.Mesh(
          new THREE.BoxGeometry(carWidth + 0.165, 0.92, tStep - 0.24),
          extGlassMat,
        );
        pane.position.set(0, floorY + 1.98, tz);
        car.add(pane);
      }

      if (specialKind) {
        const tailCustom = buildCustomAeroNose(specialKind, {
          carWidth,
          innerH,
          floorY,
          noseZStart: bodyOffsetZ - bodyLen / 2,
          destMat,
          isTail: true,
          maskHex: vbMaskHex,
        });
        car.add(tailCustom.group);
        ownedTextures.push(...tailCustom.textures);
      } else {
        if (isAero) {
          const tailNose = new THREE.Mesh(
            new THREE.SphereGeometry(carWidth * 0.525, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
            noseMat,
          );
          tailNose.rotation.x = -Math.PI / 2;
          tailNose.scale.set(0.98, 1.72, 0.92);
          tailNose.position.set(0, floorY + 1.32, -carLength / 2 + 2.45);
          car.add(tailNose);
        }

        [-0.86, 0.86].forEach((lx) => {
          const lamp = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12).rotateX(Math.PI / 2),
            tailMat,
          );
          lamp.position.set(lx, floorY + 0.95, -carLength / 2 - 0.16);
          car.add(lamp);
        });
      }
    }

    if (!isPanorama && !(isShinkansen && (isLead || isTail))) {
      [-carLength * 0.28, carLength * 0.22].forEach((hz) => {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.26, 2.3), roofMat);
        pod.position.set(0, roofTopY + 0.12, hz);
        car.add(pod);
      });
    }

    if (electrified && (i === 1 || i === carCount - 2 || (isLead && isLhb))) {
      addPantograph(car, roofTopY, -2.2, i === 1 || (isLead && isLhb));
      // Twin tall white acoustic pantograph noise-shield shark fins on JR East E5 Hayabusa (Photo 1!)
      if (specialKind === 'shinkansen-e5') {
        const finMat = new THREE.MeshStandardMaterial({ color: '#eef3f6', roughness: 0.24, metalness: 0.18 });
        const finGeo = new THREE.BoxGeometry(0.16, 0.92, 4.4);
        [-1.12, 1.12].forEach((fx) => {
          const fin = new THREE.Mesh(finGeo, finMat);
          fin.position.set(fx, roofTopY + 0.44, -2.2);
          car.add(fin);
        });
      }
    }

    if (i < carCount - 1) {
      // Sleek full-height accordion gangway connecting cars seamlessly
      const bellow = new THREE.Mesh(
        new THREE.BoxGeometry(carWidth * 0.82, carHeight - 0.72, gap + 0.04),
        bellowsMat,
      );
      bellow.position.set(0, floorY + (carHeight - 0.72) / 2, -carLength / 2 - gap / 2);
      car.add(bellow);
    }

    root.add(car);
  }

  // Single shared interior fill light — follows active coach or Pilot Room
  const sharedInteriorLight = new THREE.PointLight('#ffebd0', 4.6, 22, 1.15);
  sharedInteriorLight.position.set(0, floorY + 2.6, 0);
  root.add(sharedInteriorLight);

  let displayTimer = 0;
  let lastPaintedSpeed = -1;
  let lastPaintedStop = '';
  let lastCameraMode = '';
  let lastCoachIndex = -1;

  return {
    root,
    totalLength,
    frontZ: totalLength * 0.5,
    pilotEyePosition,
    bogieFocusPosition,
    coachCameraAnchors,
    stockMeta,
    update(dt, speedKmh, solarAltitudeDeg, activeTrain, cameraMode = 'chase', coachIndex = 0, weatherFx = null) {
      // Smoothly swap solid exterior shells vs. walk-inside cab / active coach!
      if (cameraMode !== lastCameraMode || coachIndex !== lastCoachIndex) {
        lastCameraMode = cameraMode;
        lastCoachIndex = coachIndex;
        const inCab = cameraMode === 'cab';
        const inCoach = cameraMode === 'coach';
        exteriorLeadShells.forEach((g) => {
          g.visible = !inCab;
        });
        interiorLeadCabGroups.forEach((g) => {
          g.visible = inCab;
        });
        coachExteriorShells.forEach((g, idx) => {
          g.visible = !(inCoach && idx === coachIndex);
        });
        coachInteriorGroups.forEach((g, idx) => {
          g.visible = inCoach && idx === coachIndex;
        });
      }

      const speedMs = Math.max(0, speedKmh) / 3.6;
      const angularVel = speedMs / 0.42;
      for (const axle of wheels) axle.rotation.x += angularVel * dt;

      if (cameraMode === 'cab') {
        const wiperTime = performance.now() / 1000;
        const wiperFreq =
          weatherFx?.kind === 'storm' ? 4.4 : weatherFx?.kind === 'rain' ? 3.2 : weatherFx?.kind === 'snow' ? 2.4 : 1.7;
        for (const w of wipers) w.rotation.z = Math.sin(wiperTime * wiperFreq) * 0.72;
        sharedInteriorLight.position.set(0, pilotEyePosition.y + 0.55, pilotEyePosition.z + 0.5);
        sharedInteriorLight.visible = true;

        displayTimer += dt;
        if (displayTimer > 0.35) {
          displayTimer = 0;
          const speedInt = Math.round(speedKmh);
          const nextStop =
            activeTrain?.stops?.[activeTrain.nextStopIndex]?.name ||
            activeTrain?.stops?.find((s) => !s.passed)?.name ||
            activeTrain?.destName ||
            'Clear Track';
          if (speedInt !== lastPaintedSpeed || nextStop !== lastPaintedStop) {
            lastPaintedSpeed = speedInt;
            lastPaintedStop = nextStop;
            paintCabDisplay(cabDisplay, speedKmh, activeTrain || train, nextStop);
            cabDisplayTex.needsUpdate = true;
          }
        }
      } else if (cameraMode === 'coach') {
        const anchor = coachCameraAnchors[coachIndex] || coachCameraAnchors[0];
        if (anchor) {
          sharedInteriorLight.position.set(0, anchor.position.y + 0.72, anchor.position.z);
          sharedInteriorLight.visible = true;
        }
        const pt = performance.now() / 1000;
        for (let i = 0; i < passengerHeads.length; i += 1) {
          const item = passengerHeads[i];
          item.head.rotation.y = Math.sin(pt * 0.55 + item.phase) * 0.22;
          item.head.rotation.x = Math.sin(pt * 0.8 + item.phase * 1.4) * 0.04;
        }
      } else {
        sharedInteriorLight.visible = false;
      }

      const lowVis =
        weatherFx && ['rain', 'storm', 'fog', 'snow'].includes(weatherFx.kind)
          ? 0.45 + 0.55 * (weatherFx.intensity || 0.7)
          : 0;
      const nightFactor = Math.max(0, Math.min(1, (8 - solarAltitudeDeg) / 18));
      const beamVis = Math.max(nightFactor, lowVis * 0.65);
      extGlassMat.emissiveIntensity = Math.max(nightFactor * 1.15, lowVis * 0.48);
      ceilingLightMat.emissiveIntensity = 0.55 + Math.max(nightFactor, lowVis * 0.45) * 1.0;
      sharedInteriorLight.intensity = 3.8 + nightFactor * 4.2;
      headBeams.forEach((b) => {
        b.visible = beamVis > 0.05;
        if (b.material) b.material.opacity = beamVis * 0.11;
      });

      const isFast = speedKmh > 60;
      pantographs.forEach((p) => {
        if (p.raised && isFast && Math.random() < dt * 2.2) {
          p.spark.material.opacity = 0.45 + Math.random() * 0.45;
          p.spark.scale.setScalar(0.8 + Math.random() * 0.8);
        } else {
          p.spark.material.opacity = Math.max(0, p.spark.material.opacity - dt * 12);
        }
      });
    },
    dispose() {
      cabDisplayTex.dispose();
      destTex.dispose();
      steelTex.dispose();
      fabricTex.dispose();
      ownedTextures.forEach((t) => t.dispose());
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
