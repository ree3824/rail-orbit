import * as THREE from 'three';

/**
 * VARIED REAL-WORLD RAILWAY CORRIDOR LANDMARKS
 *
 * Replaces repetitive back-to-back turnout loops with a shuffled non-repeating
 * world sequencer so every few hundred meters the train rolls past a distinct
 * real-life scene with generous open countryside breathing room in between:
 *   1. Multi-track Station Yard (extra parallel tracks, dwarf signals, parked consist)
 *   2. Train Garage / Loco Maintenance Shed (twin open lit bays, gantry crane, spare loco, oil tanks)
 *   3. Valley Descent & Highway Overpass (retaining walls, road bridge, gentle downward grade dip!)
 *   4. Rural Level Crossing (asphalt road, striped boom gates, blinking beacons, cabin & parked truck)
 *   5. Track-Changing Turnout & Maintenance Crew (existing rare maintenance site)
 */

function addSidingTrack(parent, xCenter, zLen, sleeperMat, railWebMat, railHeadMat, ballastMat) {
  const g = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.26, zLen), ballastMat);
  bed.position.y = 0.08;
  g.add(bed);
  [-0.78, 0.78].forEach((rx) => {
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, zLen), railWebMat);
    web.position.set(rx, 0.34, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, zLen), railHeadMat);
    crown.position.set(rx, 0.41, 0);
    g.add(web, crown);
  });
  const count = Math.floor(zLen / 1.45);
  const sleepers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.65, 0.14, 0.36),
    sleeperMat,
    count,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    dummy.position.set(0, 0.24, -zLen / 2 + 0.7 + i * 1.45);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  g.add(sleepers);
  g.position.x = xCenter;
  parent.add(g);
}

function addParkedConsist(parent, xCenter, zCenter) {
  const train = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.45 });
  const locoMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.38, metalness: 0.35 });
  const coachMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.34, metalness: 0.45 });
  const bandMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14, metalness: 0.4 });

  // Parked diesel locomotive
  const loco = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.2, 15.5), locoMat);
  loco.position.set(0, 2.25, 22);
  const cabW = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.16), glassMat);
  cabW.position.set(0, 2.95, 29.75);
  const underL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 14.5), darkMat);
  underL.position.set(0, 0.85, 22);
  train.add(loco, cabW, underL);

  // 3 parked passenger coaches on siding track
  for (let i = 0; i < 3; i += 1) {
    const cz = 5 - i * 17.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.1, 16.5), coachMat);
    body.position.set(0, 2.25, cz);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.45, 16.5), bandMat);
    stripe.position.set(0, 1.55, cz);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.9, 13.5), glassMat);
    win.position.set(0, 2.65, cz);
    const under = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 15.6), darkMat);
    under.position.set(0, 0.85, cz);
    train.add(body, stripe, win, under);
  }
  train.position.set(xCenter, 0, zCenter);
  parent.add(train);
}

/**
 * 1. Multi-Track Station Yard ("many tracks there near the station")
 *    5 extra parallel siding tracks (3 left + 2 right), dwarf shunting signals,
 *    floodlight towers, brick interlocking cabin, and parked trainset on a siding!
 */
export function buildMultiTrackStationYard(concreteTex, sleeperTex, railWebMat, railHeadMat) {
  const yard = new THREE.Group();
  const rightSideGroup = new THREE.Group();
  const ballastMat = new THREE.MeshStandardMaterial({ color: '#474b50', roughness: 0.96 });
  const sleeperMat = new THREE.MeshStandardMaterial({ map: sleeperTex, roughness: 0.92 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.45 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const redLed = new THREE.MeshBasicMaterial({ color: '#ef4444' });

  // Wide gravel yard apron left & right
  const leftApron = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.14, 150), ballastMat);
  leftApron.position.set(-18.2, -0.05, 0);
  yard.add(leftApron);

  const rightApron = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.14, 140), ballastMat);
  rightApron.position.set(11.0, -0.05, 0);
  rightSideGroup.add(rightApron);

  // 3 extra parallel tracks on left + 2 extra tracks on right
  [-11.6, -16.2, -20.8].forEach((tx) => {
    addSidingTrack(yard, tx, 140, sleeperMat, railWebMat, railHeadMat, ballastMat);
  });
  [7.6, 12.2].forEach((tx) => {
    addSidingTrack(rightSideGroup, tx, 130, sleeperMat, railWebMat, railHeadMat, ballastMat);
  });
  yard.add(rightSideGroup);

  // Parked passenger rake waiting cleanly on far-left siding (x = -16.2)
  addParkedConsist(yard, -16.2, 6);

  // Dwarf ground shunting signals & tall yard floodlight masts
  [-9.5, -13.9, -18.5].forEach((sx, i) => {
    const dwarf = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.9, 0.4),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 }),
    );
    dwarf.position.set(sx, 0.45, -52 + i * 24);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), i % 2 === 0 ? redLed : glowMat);
    lens.position.set(sx, 0.62, -52 + i * 24 + 0.21);
    yard.add(dwarf, lens);
  });

  [-25.5, 16.5].forEach((mx, side) => {
    const target = side === 0 ? yard : rightSideGroup;
    [-40, 40].forEach((mz) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 13.5, 8), steelMat);
      pole.position.set(mx, 6.75, mz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.5), glowMat);
      head.position.set(mx, 13.4, mz);
      target.add(pole, head);
    });
  });

  // Brick interlocking signal box overlooking the multi-track throat
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 5.2, 8.8),
    new THREE.MeshStandardMaterial({ map: concreteTex, color: '#9c4b3c', roughness: 0.88 }),
  );
  box.position.set(-25.8, 2.6, 8);
  const boxRoof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.45, 9.6), steelMat);
  boxRoof.position.set(-25.8, 5.4, 8);
  const boxWin = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.4, 7.6),
    new THREE.MeshStandardMaterial({
      color: '#1e3a5f',
      emissive: new THREE.Color('#fde68a'),
      emissiveIntensity: 0.45,
    }),
  );
  boxWin.position.set(-22.95, 3.85, 8);
  yard.add(box, boxRoof, boxWin);

  yard.userData.rightSideGroup = rightSideGroup;
  return yard;
}

/**
 * 2. Train Garage / Rolling-Stock Maintenance Depot ("show sometime train garage")
 *    Twin-bay corrugated steel shed with warm glowing open service doors, gantry crane,
 *    inspection pit tracks, spare parked locomotive, and cylindrical fuel/oil tanks.
 */
export function buildLocoGarageSite(concreteTex, sleeperTex, railWebMat, railHeadMat) {
  const garage = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: '#6b6f75', roughness: 0.92 });
  const ballastMat = new THREE.MeshStandardMaterial({ color: '#474b50', roughness: 0.96 });
  const sleeperMat = new THREE.MeshStandardMaterial({ map: sleeperTex, roughness: 0.92 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.45, roughness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', metalness: 0.35, roughness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.48 });
  const warmBayMat = new THREE.MeshBasicMaterial({ color: '#f5c26b' });
  const craneMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.38, metalness: 0.4 });
  const tankMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.3 });

  // Paved depot apron outside left curb
  const apron = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 128), padMat);
  apron.position.set(-21.2, -0.04, 0);
  garage.add(apron);

  // Two garage lead tracks entering the twin maintenance bays
  [-15.4, -22.2].forEach((tx) => {
    addSidingTrack(garage, tx, 120, sleeperMat, railWebMat, railHeadMat, ballastMat);
  });

  // Main twin-bay locomotive shed structure (centered at x = -18.8, length = 54m)
  const shedLen = 54;
  const shedW = 16.4;
  const shedH = 7.4;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.65, shedH, shedLen), wallMat);
  leftWall.position.set(-18.8 - shedW / 2, shedH / 2, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.65, shedH, shedLen), wallMat);
  rightWall.position.set(-18.8 + shedW / 2, shedH / 2, 0);
  const centerCol = new THREE.Mesh(new THREE.BoxGeometry(0.6, shedH, shedLen), roofMat);
  centerCol.position.set(-18.8, shedH / 2, 0);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(shedW + 1.4, 0.65, shedLen + 2), roofMat);
  roof.position.set(-18.8, shedH + 0.2, 0);
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(shedW + 1.5, 0.78, shedLen + 2.1), trimMat);
  fascia.position.set(-18.8, shedH - 0.55, 0);
  const bayGlow = new THREE.Mesh(new THREE.PlaneGeometry(shedW - 1.2, shedH - 1.4), warmBayMat);
  bayGlow.position.set(-18.8, (shedH - 1.4) / 2 + 0.2, shedLen / 2 - 2);
  const bayGlowRear = bayGlow.clone();
  bayGlowRear.rotation.y = Math.PI;
  bayGlowRear.position.z = -shedLen / 2 + 2;

  garage.add(leftWall, rightWall, centerCol, roof, fascia, bayGlow, bayGlowRear);

  // Side clerestory illuminated depot windows
  for (let wz = -18; wz <= 18; wz += 9) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 5.2), warmBayMat);
    win.position.set(-18.8 + shedW / 2, 4.9, wz);
    garage.add(win);
  }

  // Bright yellow overhead exterior gantry crane beam outside shed entrance
  const gPostL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), craneMat);
  gPostL.position.set(-11.4, 3.8, 36);
  const gPostR = gPostL.clone();
  gPostR.position.x = -26.2;
  const gBeam = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.68, 0.68), craneMat);
  gBeam.position.set(-18.8, 7.5, 36);
  garage.add(gPostL, gPostR, gBeam);

  // Spare locomotive nose peeking out of Bay 1!
  const spareLoco = new THREE.Mesh(
    new THREE.BoxGeometry(2.95, 3.3, 14),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.36, metalness: 0.35 }),
  );
  spareLoco.position.set(-15.4, 2.25, 29);
  const spareGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.9, 0.16),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14 }),
  );
  spareGlass.position.set(-15.4, 2.95, 36.02);
  garage.add(spareLoco, spareGlass);

  // Twin cylindrical diesel/oil storage tanks beside shed
  [-42, -48].forEach((tz) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 6.2, 16), tankMat);
    tank.position.set(-28.2, 3.1, tz);
    garage.add(tank);
  });

  return garage;
}

/**
 * 3. Valley Descent & Highway Overpass Bridge ("show sometime go down")
 *    Massive concrete road overpass spanning high over the double track with piers,
 *    guardrails, warm streetlamps, miniature highway vehicle, and retaining walls.
 */
export function buildValleyDescentOverpass(concreteTex) {
  const site = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: '#a8a29e', roughness: 0.86 });
  const roadMat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6, roughness: 0.4 });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

  // Elevated concrete overpass deck clearing 6.5m catenary by ~3m!
  const deck = new THREE.Mesh(new THREE.BoxGeometry(68, 1.15, 11.5), concreteMat);
  deck.position.set(-2, 9.6, 0);
  const asphalt = new THREE.Mesh(new THREE.BoxGeometry(68, 0.14, 9.8), roadMat);
  asphalt.position.set(-2, 10.22, 0);
  site.add(deck, asphalt);

  // Bridge parapet guardrails & warm streetlamps
  [-5.4, 5.4].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(68, 1.05, 0.35), concreteMat);
    rail.position.set(-2, 10.65, rz);
    site.add(rail);
  });
  [-20, -6, 8, 22].forEach((lx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 6), steelMat);
    pole.position.set(lx, 12.1, -5.2);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.3), lampMat);
    bulb.position.set(lx, 14.0, -4.9);
    site.add(pole, bulb);
  });

  // Heavy tapered support piers cleanly outside double track & right curb
  [-11.8, 7.6, -27, 23].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.45, 10.2, 9.6), concreteMat);
    pier.position.set(px, 4.4, 0);
    site.add(pier);
  });

  // Stepped retaining valley embankment wing walls along the descent
  [-10.4, 5.8].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.4, 48), concreteMat);
    wing.position.set(wx, 1.0, 0);
    site.add(wing);
  });

  // Miniature blue/white cars crossing high on the overpass!
  [
    { x: -12, z: -2.2, col: '#2563eb' },
    { x: 14, z: 2.2, col: '#f8fafc' },
  ].forEach((c) => {
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.45, 1.85),
      new THREE.MeshStandardMaterial({ color: c.col, roughness: 0.35, metalness: 0.3 }),
    );
    car.position.set(c.x, 11.0, c.z);
    site.add(car);
  });

  return site;
}

/**
 * 4. Realistic Rural Level Crossing (boom gates, blinking red beacons, road, cabin, truck)
 */
export function buildLevelCrossingSite(concreteTex, hazardTex) {
  const site = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.9 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.45 });
  const cabinMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: '#e6dfd4', roughness: 0.85 });
  const redBeaconMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const beacons = [];

  // Two-lane approach roads meeting left & right curbs cleanly
  const roadL = new THREE.Mesh(new THREE.BoxGeometry(46, 0.14, 7.6), roadMat);
  roadL.position.set(-32.4, -0.02, 0);
  const roadR = new THREE.Mesh(new THREE.BoxGeometry(46, 0.14, 7.6), roadMat);
  roadR.position.set(27.6, -0.02, 0);
  site.add(roadL, roadR);

  // Lowered striped boom gates + blinking red crossbuck beacons on both sides
  [-10.6, 5.8].forEach((gx) => {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 3.1, 0.32),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 }),
    );
    post.position.set(gx, 1.55, -4.1);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 7.8), hazardMat);
    arm.position.set(gx, 1.25, 0);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), redBeaconMat.clone());
    led.position.set(gx, 2.75, -3.9);
    beacons.push(led);
    site.add(post, arm, led);
  });

  // Gatekeeper hut beside crossing
  const hut = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.0, 4.2), cabinMat);
  hut.position.set(9.2, 1.5, -6.8);
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 0.28, 4.8),
    new THREE.MeshStandardMaterial({ color: '#9f3b2f', roughness: 0.85 }),
  );
  roof.position.set(9.2, 3.12, -6.8);
  site.add(hut, roof);

  // Waiting white delivery truck paused behind the lowered crossing gate
  const truckBody = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 2.7, 2.3),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.45 }),
  );
  truckBody.position.set(-15.5, 1.65, -1.9);
  const truckCab = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.0, 2.2),
    new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 }),
  );
  truckCab.position.set(-11.8, 1.3, -1.9);
  site.add(truckBody, truckCab);

  site.userData.beacons = beacons;
  return site;
}

/**
 * 5. Major River Crossing Steel-Truss Arch Bridge (spanning a wide 140m flowing river!)
 */
export function buildMajorRiverBridge(concreteTex, riverHex = '#2e6f7f') {
  const bridge = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#3b4958', metalness: 0.72, roughness: 0.42 });
  const steelAccent = new THREE.MeshStandardMaterial({ color: '#526578', metalness: 0.65, roughness: 0.45 });
  const pierMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: '#8f8b84', roughness: 0.9 });
  const riverMat = new THREE.MeshStandardMaterial({
    color: riverHex,
    roughness: 0.24,
    metalness: 0.28,
  });
  const navLightMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });

  // Wide flowing river crossing perpendicular right underneath the double-track bridge!
  const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(460, 148), riverMat);
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.set(-2, 0.04, 0);
  bridge.add(riverPlane);

  // Dark riprap stone river embankments on ±Z bridge approaches
  [-78, 78].forEach((bz) => {
    const bank = new THREE.Mesh(
      new THREE.BoxGeometry(460, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: '#58534a', roughness: 0.95 }),
    );
    bank.position.set(-2, -0.04, bz);
    bridge.add(bank);
  });

  // Elevated double-track bridge deck framing girders (x = -9.6 .. +4.8, centered at -2.4)
  const deckLen = 176;
  const trussSides = [-9.65, 4.95];
  trussSides.forEach((tx) => {
    // Bottom & top chord beams of soaring steel through-truss!
    const botChord = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.9, deckLen), steelMat);
    botChord.position.set(tx, 0.6, 0);
    const topChord = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, deckLen - 16), steelMat);
    topChord.position.set(tx, 10.6, 0);
    bridge.add(botChord, topChord);

    // Repeating steel vertical posts & diagonal Pratt/Warren X-bracing bays
    const bayLen = 16;
    for (let z = -deckLen / 2 + 8; z <= deckLen / 2 - 8; z += bayLen) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.48, 10.4, 0.48), steelMat);
      post.position.set(tx, 5.6, z);
      bridge.add(post);

      if (z < deckLen / 2 - 8) {
        const diagA = new THREE.Mesh(new THREE.BoxGeometry(0.3, 14.8, 0.3), steelAccent);
        diagA.position.set(tx, 5.6, z + bayLen / 2);
        diagA.rotation.x = 0.78;
        const diagB = new THREE.Mesh(new THREE.BoxGeometry(0.3, 14.8, 0.3), steelAccent);
        diagB.position.set(tx, 5.6, z + bayLen / 2);
        diagB.rotation.x = -0.78;
        bridge.add(diagA, diagB);
      }
    }
  });

  // Overhead cross-portal truss ties high above the 6.5m catenary wires (y = 10.6!)
  for (let z = -deckLen / 2 + 8; z <= deckLen / 2 - 8; z += 16) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.56, 0.52), steelMat);
    tie.position.set(-2.35, 10.6, z);
    bridge.add(tie);
  }

  // Heavy bullnose concrete river piers grounded deep in the channel with amber navigation lights
  [-56, -18, 18, 56].forEach((pz) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(16.6, 5.2, 4.2), pierMat);
    pier.position.set(-2.35, -2.15, pz);
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), navLightMat);
    nav.position.set(6.1, 0.85, pz);
    bridge.add(pier, nav);
  });

  return bridge;
}

/**
 * 6. Major Mountain Multi-Arch Stone/Concrete Viaduct (Landwasser / Panval Nadi / Chenab style!)
 */
export function buildMountainViaduct(concreteTex, rockTex, mountainColor = '#28333e') {
  const viaduct = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: '#9c968d', roughness: 0.9 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#69655f', roughness: 0.92 });
  const gorgeMat = new THREE.MeshStandardMaterial({ map: rockTex, color: mountainColor, roughness: 0.95 });
  const streamMat = new THREE.MeshStandardMaterial({ color: '#397b8c', roughness: 0.25, metalness: 0.25 });

  // Sculpted dramatic rocky mountain gorge cutting beneath the viaduct (high flanks!)
  const gorgeStream = new THREE.Mesh(new THREE.PlaneGeometry(360, 128), streamMat);
  gorgeStream.rotation.x = -Math.PI / 2;
  gorgeStream.position.set(-2, -16.5, 0);
  viaduct.add(gorgeStream);

  [-88, 88].forEach((gz) => {
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(360, 22, 42), gorgeMat);
    cliff.position.set(-2, -10.5, gz);
    viaduct.add(cliff);
  });

  // Elevated masonry deck parapet walls flanking both tracks
  const deckLen = 172;
  [-9.55, 4.85].forEach((px) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, deckLen), stoneMat);
    wall.position.set(px, 0.68, 0);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, deckLen), darkStoneMat);
    coping.position.set(px, 1.5, 0);
    viaduct.add(wall, coping);
  });

  // Tall tapered stone viaduct piers + semicircular arched vaults dropping 18m into gorge!
  const span = 22;
  for (let z = -77; z <= 77; z += span) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(15.2, 22, 4.4), stoneMat);
    pier.position.set(-2.35, -10.8, z);
    viaduct.add(pier);

    if (z < 77) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(span * 0.42, 1.15, 8, 18, Math.PI),
        darkStoneMat,
      );
      arch.rotation.y = Math.PI / 2;
      arch.scale.set(1.0, 0.72, 13.8);
      arch.position.set(-2.35, -7.2, z + span / 2);
      viaduct.add(arch);
    }
  }

  return viaduct;
}

/**
 * 7. Major Real-World Mountain Tunnel (rock mass, concrete portals, dark lit arched vault!)
 */
export function buildMountainTunnel(concreteTex, rockTex, mountainColor = '#28333e') {
  const tunnel = new THREE.Group();
  const len = 152;
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    color: mountainColor,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: '#6b7280',
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const vaultMat = new THREE.MeshStandardMaterial({
    color: '#11161d',
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
  const greenSig = new THREE.MeshBasicMaterial({ color: '#10b981' });

  // Inner vaulted reinforced-concrete bore clearing BOTH tracks (center x = -2.35, radius = 8.4m!)
  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(8.4, 8.4, len, 22, 1, true, 0, Math.PI),
    vaultMat,
  );
  bore.rotation.z = Math.PI / 2;
  bore.rotation.y = Math.PI / 2;
  bore.position.set(-2.35, 0.3, 0);
  tunnel.add(bore);

  // Warm recessed LED sodium tunnel wall lighting strips inside BOTH walls!
  for (let lz = -len / 2 + 8; lz <= len / 2 - 8; lz += 14) {
    [-10.4, 5.7].forEach((lx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 2.8), lampMat);
      strip.position.set(lx, 4.1, lz);
      tunnel.add(strip);
    });
  }

  // Twin thick rock mountain flanks & towering overhead mountain saddle!
  const flankL = new THREE.Mesh(new THREE.BoxGeometry(48, 36, len - 4), rockMat);
  flankL.position.set(-34.8, 17, 0);
  const flankR = new THREE.Mesh(new THREE.BoxGeometry(48, 36, len - 4), rockMat);
  flankR.position.set(30.0, 17, 0);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(114, 24, len - 8), rockMat);
  crown.position.set(-2.4, 21.6, 0);
  tunnel.add(flankL, flankR, crown);

  // Sculpted rugged ridge peaks atop tunnel mountain
  [-32, -8, 22, 42].forEach((px, i) => {
    const crag = new THREE.Mesh(new THREE.ConeGeometry(22 + (i % 2) * 8, 26 + (i % 3) * 8, 7), rockMat);
    crag.position.set(px, 39, -20 + i * 16);
    tunnel.add(crag);
  });

  // Reinforced concrete arched tunnel portals facing both +Z and -Z with green clear signal!
  [-len / 2, len / 2].forEach((pz) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.9, 10, 22, Math.PI), concreteMat);
    ring.position.set(-2.35, 0.3, pz);
    const headWall = new THREE.Mesh(new THREE.BoxGeometry(22, 5.2, 1.4), concreteMat);
    headWall.position.set(-2.35, 11.4, pz);
    const beacon = new THREE.Mesh(new THREE.CircleGeometry(0.32, 10), greenSig);
    beacon.position.set(-2.35, 10.6, pz + (pz > 0 ? 0.75 : -0.75));
    if (pz < 0) beacon.rotation.y = Math.PI;
    tunnel.add(ring, headWall, beacon);
  });

  tunnel.userData.tunnelHalfLen = len / 2;
  return tunnel;
}

export class LandmarkSequencer {
  constructor(entries, rng, allowMountainFallback = false) {
    this.entries = entries; // [{ id, group, gradeBias, poolEnabled }]
    this.rng = rng;
    this.allowMountainFallback = allowMountainFallback;
    this.queue = [];
    this.lastId = null;
    this.active = null;
    this.activeLabel = null;
    this.activeZ = 520;
    this.cooldownDist = 420;
    this.lastGeoFeatureId = null;
    this.entries.forEach((e) => {
      e.group.visible = false;
    });
    // Start with multi-track station yard ahead so variety is immediate
    this.#spawnById('station-yard', 380, null);
  }

  #refillQueue() {
    const ids = this.entries
      .filter((e) => e.poolEnabled !== false)
      .map((e) => e.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    if (ids.length > 1 && ids[0] === this.lastId) {
      [ids[0], ids[1]] = [ids[1], ids[0]];
    }
    this.queue = ids;
  }

  #spawnById(id, startZ = 520, label = null) {
    if (this.active) this.active.group.visible = false;
    const found = this.entries.find((e) => e.id === id) || this.entries[0];
    if (!found) return;
    this.active = found;
    this.activeLabel = label;
    this.lastId = found.id;
    this.activeZ = startZ;
    this.active.group.visible = true;
  }

  #spawnNext(startZ = 520) {
    if (!this.queue.length) this.#refillQueue();
    const nextId = this.queue.shift();
    if (nextId) this.#spawnById(nextId, startZ, null);
  }

  /**
   * Immediately queues a REAL-WORLD geographic river bridge, mountain viaduct, or tunnel
   * when the train's live (lat, lon) approaches it on the globe!
   */
  triggerGeoFeature(feature) {
    if (!feature) {
      this.lastGeoFeatureId = null;
      return;
    }
    if (feature.id === this.lastGeoFeatureId) return;
    this.lastGeoFeatureId = feature.id;
    const exists = this.entries.some((e) => e.id === feature.type);
    if (!exists) return;
    // Spawn smoothly ahead at +430m (never popping on top of the train!)
    this.#spawnById(feature.type, 430, feature.name);
  }

  isInsideTunnel() {
    if (!this.active || this.active.id !== 'mountain-tunnel') return false;
    const half = this.active.group.userData.tunnelHalfLen || 76;
    return Math.abs(this.activeZ) < half + 32;
  }

  getActiveInfo() {
    if (!this.active) return null;
    const labels = {
      'station-yard': 'Multi-Track Station Yard',
      'loco-garage': 'Train Garage / Loco Shed',
      'valley-underpass': 'Valley Descent & Overpass',
      'level-crossing': 'Railway Level Crossing',
      'junction-maintenance': 'Turnout Maintenance',
      'major-river-bridge': 'Major River Crossing',
      'mountain-viaduct': 'Mountain Viaduct',
      'mountain-tunnel': 'Mountain Tunnel',
    };
    return {
      id: this.active.id,
      label: this.activeLabel || labels[this.active.id] || this.active.id,
      z: this.activeZ,
      insideTunnel: this.isInsideTunnel(),
    };
  }

  getGradeBias() {
    if (!this.active) return 0;
    if (this.active.id === 'valley-underpass') {
      if (this.activeZ > 90 && this.activeZ < 490) return -0.017;
      if (this.activeZ < -70 && this.activeZ > -420) return 0.012;
    }
    if (this.active.id === 'mountain-viaduct') {
      if (this.activeZ > 110 && this.activeZ < 460) return 0.01;
    }
    return this.active.gradeBias || 0;
  }

  update(deltaZ, stationVisible, curvature, gradeSlope, sampleX, sampleY, sampleSlope, elapsedTime) {
    if (!this.active) {
      if (stationVisible) return;
      this.cooldownDist -= deltaZ;
      if (this.cooldownDist <= 0) {
        this.#spawnNext(530);
      }
      return;
    }

    this.activeZ -= deltaZ;
    if (this.activeZ < -540) {
      this.active.group.visible = false;
      this.active = null;
      this.activeLabel = null;
      this.cooldownDist = 420 + this.rng() * 340;
      return;
    }

    if (this.active.group.userData.rightSideGroup) {
      this.active.group.userData.rightSideGroup.visible = !stationVisible;
    }
    if (this.active.group.userData.beacons) {
      const blink = Math.sin(elapsedTime * 7.5) > 0;
      this.active.group.userData.beacons.forEach((led, idx) => {
        const on = idx % 2 === 0 ? blink : !blink;
        led.material.color.set(on ? '#ff3b30' : '#3b1515');
      });
    }

    this.active.group.position.set(
      sampleX(this.activeZ, curvature),
      sampleY(this.activeZ, gradeSlope),
      this.activeZ,
    );
    this.active.group.rotation.y = Math.atan(sampleSlope(this.activeZ, curvature));
  }
}
