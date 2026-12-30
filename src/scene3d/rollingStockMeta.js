/**
 * Real-world locomotive class, depot/shed, bogie architecture, and coach consist
 * metadata resolver for RailOrbit's 3D rolling stock & HUD readouts.
 *
 * When a live feed supplies real consist data (e.g., rollingStock / number), it is
 * preserved; individual road numbers & rake formations for schedule trains reflect
 * typical real-world class assignments and are transparently flagged as class specs.
 */

function hashNum(str, mod, offset = 0) {
  let h = 0;
  const s = String(str || 'rail');
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return offset + (h % mod);
}

export function resolveRollingStockMeta(train) {
  const name = (train.name || '').toLowerCase();
  const traction = (train.traction || '').toLowerCase();
  const stock = (train.rollingStock || '').toLowerCase();
  const country = train.country || 'World';
  const carCount = Math.max(4, Math.min(8, train.cars || 7));
  const isAero = train.modelType === 'highspeed-aerodynamic';
  const isPanorama = train.modelType === 'panoramic-alpine';
  const isDouble = train.modelType === 'double-decker';
  const electrified = train.electrified !== false;

  let locoClass = electrified ? 'EL-4000' : 'DE-4000';
  let locoRoadNo = String(hashNum(train.id, 899, 101));
  let shedCode = (train.operator || country).slice(0, 6).toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim();
  let bogieType = isAero ? 'Bo-Bo-2 Bolsterless Air-Spring' : 'FIAT H-Frame Primary Coil + Air-Spring';
  let wheelConfig = isAero ? 'Bo-Bo (EMU)' : 'Co-Co';
  let powerSpec = electrified ? '4,500–6,000 kW · 25 kV AC' : '3,200 kW Diesel-Electric';
  let isTypicalSpec = true;

  if (country === 'India') {
    if (name.includes('vande bharat') || stock.includes('train 18')) {
      locoClass = 'TRAIN 18 DTC';
      locoRoadNo = train.number || '22436';
      shedCode = 'IR · ICF';
      bogieType = 'Bolsterless Flexicoil · Disc Brake';
      wheelConfig = 'Bo-Bo (Distributed EMU)';
      powerSpec = '160 km/h · 25 kV AC 3-Phase';
    } else if (traction.includes('wap-5')) {
      locoClass = 'WAP-5';
      locoRoadNo = String(hashNum(train.id, 80, 30011));
      shedCode = 'NR · GZB SHED';
      bogieType = 'ABB Flexicoil Mark-IV · Disc';
      wheelConfig = 'Bo-Bo (High-Speed)';
      powerSpec = '4,000 kW (5,400 HP) · 25 kV AC';
    } else if (traction.includes('wap-7') || name.includes('rajdhani') || name.includes('vivek') || name.includes('coromandel') || name.includes('konkan')) {
      locoClass = 'WAP-7';
      locoRoadNo = String(hashNum(train.id, 700, 30201));
      shedCode = name.includes('mumbai') ? 'WR · BRC SHED' : name.includes('howrah') ? 'ER · HWH SHED' : 'IR · GZB SHED';
      bogieType = 'High-Adhesion Co-Co Flexicoil';
      wheelConfig = 'Co-Co (3-Phase IGBT)';
      powerSpec = '4,500 kW (6,125 HP) · 25 kV AC';
    } else if (traction.includes('wdp-4') || !electrified) {
      if (name.includes('kalka') || name.includes('shivalik')) {
        locoClass = 'ZDM-3';
        locoRoadNo = String(hashNum(train.id, 40, 152));
        shedCode = 'NR · KLK SHED';
        bogieType = 'Narrow-Gauge Coil Bogie (762 mm)';
        wheelConfig = 'B-B Hydraulic Diesel';
        powerSpec = '520 kW · 762 mm Gauge';
      } else if (train.category === 'Local EMU') {
        locoClass = name.includes('mmts') ? 'MMTS EMU' : 'ICF/BOMB EMU';
        locoRoadNo = train.number || String(hashNum(train.id, 900, 100));
        shedCode = (train.operator || 'IR').includes('WR') ? 'WR · BCT EMU' : (train.operator || '').includes('CR') ? 'CR · KURLA' : (train.operator || '').includes('ER') ? 'ER · SDAH' : (train.operator || '').includes('SR') ? 'SR · TBM' : 'IR · EMU';
        bogieType = 'Air-Spring Bolsterless Suburban';
        wheelConfig = 'EMU Motor+Trailer';
        powerSpec = '25 kV AC · High-Accel Commuter';
      } else if (train.category === 'MEMU') {
        locoClass = '3-PH MEMU';
        locoRoadNo = train.number || String(hashNum(train.id, 900, 100));
        shedCode = 'IR · MEMU';
        bogieType = 'Bolsterless Secondary Air-Spring';
        wheelConfig = 'MEMU 3-Phase IGBT';
        powerSpec = '25 kV AC · 100–110 km/h';
      } else if (train.category === 'DEMU') {
        locoClass = '1600HP DEMU';
        locoRoadNo = train.number || String(hashNum(train.id, 900, 100));
        shedCode = 'IR · DEMU';
        bogieType = 'Primary Coil + Secondary Air';
        wheelConfig = 'DPC + Trailer';
        powerSpec = '1,200 kW Diesel-Electric';
      } else if (train.category === 'Mountain') {
        locoClass = name.includes('nilgiri') ? 'X-CLASS RACK' : name.includes('darjeeling') ? 'B-CLASS STEAM' : 'NDM-6 / ZDM-3';
        locoRoadNo = train.number || String(hashNum(train.id, 40, 12));
        shedCode = 'IR · HERITAGE';
        bogieType = 'Hill Narrow/Meter-Gauge Bogie';
        wheelConfig = name.includes('nilgiri') ? '0-8-2T Rack' : 'B-B Mountain';
        powerSpec = train.gauge || 'Hill Railway';
      } else if (train.category === 'Passenger') {
        locoClass = electrified ? 'WAP-4 / WAG-7' : 'WDP-4D';
        locoRoadNo = String(hashNum(train.id, 900, 22201));
        shedCode = 'IR · PASS';
        bogieType = 'ICF All-Coil / LHB FIAT';
        wheelConfig = 'Co-Co Passenger';
        powerSpec = electrified ? '3,770 kW · 25 kV AC' : '3,350 kW Diesel';
      } else {
        locoClass = 'WDP-4D';
        locoRoadNo = String(hashNum(train.id, 300, 40101));
        shedCode =
          name.includes('meghalaya') || train.id?.includes('meghalaya') || name.includes('guwahati')
            ? 'NFR · SGUJ'
            : 'NWR · BGKT';
        bogieType = 'HTSC High-Tensile Co-Co Bogie';
        wheelConfig = 'Co-Co (EMD 710G3B)';
        powerSpec = '3,350 kW (4,500 HP) Diesel';
      }
    }
  } else if (name.includes('shinkansen') || country === 'Japan') {
    locoClass = stock.includes('e5') ? 'E5 SERIES' : 'N700S';
    locoRoadNo = `SET ${hashNum(train.id, 28, 1)}`;
    shedCode = name.includes('hayabusa') ? 'JR EAST' : 'JR CENTRAL';
    bogieType = 'Bolsterless Active Yaw-Damper';
    wheelConfig = 'Bo-Bo (300+ km/h EMU)';
    powerSpec = '17,080 kW Total · 25 kV 60 Hz';
  } else if (country === 'China') {
    locoClass = stock.includes('cr400') ? 'CR400AF' : 'NJ2 SNOW';
    locoRoadNo = stock.includes('cr400') ? String(hashNum(train.id, 90, 2001)) : String(hashNum(train.id, 60, 1));
    shedCode = 'CR BEIJING';
    bogieType = 'CW350D High-Speed Air-Spring';
    wheelConfig = stock.includes('cr400') ? 'Bo-Bo (EMU)' : 'Co-Co (GE High-Alt)';
    powerSpec = stock.includes('cr400') ? '10,140 kW · 25 kV AC' : '3,800 kW Pressurized';
  } else if (country === 'Switzerland') {
    locoClass = name.includes('bernina') ? 'ABe 8/12' : 'Ge 4/4 III';
    locoRoadNo = name.includes('bernina') ? String(hashNum(train.id, 15, 3501)) : String(hashNum(train.id, 12, 641));
    shedCode = 'RhB CHUR';
    bogieType = 'Meter-Gauge Flexicoil Rack/Adh';
    wheelConfig = 'Bo-Bo (Alpine)';
    powerSpec = '2,400 kW · 11 kV AC';
  } else if (name.includes('eurostar')) {
    locoClass = 'CLASS 374';
    locoRoadNo = `40${hashNum(train.id, 30, 10)}`;
    shedCode = 'EIL · LON';
    bogieType = 'Siemens SF500 Air-Spring';
    wheelConfig = 'Bo-Bo (Multi-Volt)';
    powerSpec = '16,000 kW · 25 kV / 3 kV / 1.5 kV';
  } else if (name.includes('tgv')) {
    locoClass = 'TGV 2N2';
    locoRoadNo = `47${hashNum(train.id, 29, 10)}`;
    shedCode = 'SNCF · PAR';
    bogieType = 'Alstom Y230/Jacobs Articulated';
    wheelConfig = 'Bo-Bo + Jacobs';
    powerSpec = '9,280 kW · 25 kV AC';
  } else if (name.includes('ice 4') || country === 'Germany') {
    locoClass = 'BR 412';
    locoRoadNo = `90${hashNum(train.id, 40, 10)}`;
    shedCode = 'DB · ICE';
    bogieType = 'SF500 / Air-Spring Disc Brake';
    wheelConfig = 'Power-Car Distributed';
    powerSpec = '9,900 kW · 15 kV 16.7 Hz';
  } else if (name.includes('frecciarossa')) {
    locoClass = 'ETR 1000';
    locoRoadNo = `V300-${hashNum(train.id, 45, 5)}`;
    shedCode = 'TI · MIL';
    bogieType = 'Hitachi High-Speed Disc Bogie';
    wheelConfig = 'Bo-Bo (Distributed)';
    powerSpec = '9,800 kW · Multi-System';
  } else if (name.includes('ave')) {
    locoClass = 'S-103 VELARO';
    locoRoadNo = `103-${hashNum(train.id, 25, 1)}`;
    shedCode = 'RENFE · MAD';
    bogieType = 'Siemens SF500 High-Speed';
    wheelConfig = 'Bo-Bo (310 km/h)';
    powerSpec = '8,800 kW · 25 kV AC';
  } else if (name.includes('acela')) {
    locoClass = 'AVELIA 2N';
    locoRoadNo = `21${hashNum(train.id, 28, 10)}`;
    shedCode = 'AMTK · NEC';
    bogieType = 'Tiltronix Active-Tilt Bogie';
    wheelConfig = 'Bo-Bo (Tilting)';
    powerSpec = '10,400 kW · 25 kV / 12.5 kV';
  } else if (name.includes('zephyr') || stock.includes('superliner') || country === 'United States') {
    if (train.id?.startsWith('mbta-')) {
      locoClass = 'HSP46';
      locoRoadNo = train.number.replace('MBTA ', '') || '2011';
      shedCode = 'MBTA · BOS';
      bogieType = 'GE Hi-Ad Cast-Frame Bo-Bo';
      wheelConfig = 'Bo-Bo Diesel';
      powerSpec = '3,468 kW · 1,435 mm';
      isTypicalSpec = false;
    } else {
      locoClass = stock.includes('venture') ? 'ALC-42 CHARGER' : 'GE P42DC';
      locoRoadNo = train.number?.replace(/^[A-Z ]+/, '') || String(hashNum(train.id, 180, 12));
      shedCode = 'AMTK · CHI';
      bogieType = 'GSI Cast-Steel Coil / Air-Spring';
      wheelConfig = 'Bo-Bo (Diesel-Elec)';
      powerSpec = '3,130 kW (4,200 HP) Diesel';
      isTypicalSpec = train.sourceType !== 'live';
    }
  } else if (country === 'Finland') {
    locoClass = 'Sm3 / Sr3';
    locoRoadNo = train.number?.replace('VR ', '') || '3301';
    shedCode = 'VR · HEL';
    bogieType = 'Broad-Gauge 1,524 mm Air-Spring';
    wheelConfig = 'Bo-Bo (Nordic)';
    powerSpec = '6,400 kW · 25 kV AC';
    isTypicalSpec = false;
  } else if (country === 'Australia') {
    locoClass = 'NR CLASS';
    locoRoadNo = `NR${hashNum(train.id, 95, 10)}`;
    shedCode = 'JB · ADL';
    bogieType = 'Heavy-Haul Co-Co Cast Frame';
    wheelConfig = 'Co-Co Diesel';
    powerSpec = '3,000 kW Diesel-Electric';
  } else if (name.includes('orient-express') || name.includes('orient express')) {
    locoClass = 'BB 26000';
    shedCode = 'VSOE · EUR';
    wheelConfig = 'B-B Multi-Volt';
    powerSpec = '5,600 kW · 25 kV / 1.5 kV';
  } else if (name.includes('blue train')) {
    locoClass = 'CLASS 18E';
    shedCode = 'PRASA · ZAF';
    wheelConfig = 'Bo-Bo Electric';
    powerSpec = '2,400 kW · 3 kV DC';
  } else if (name.includes('trans-siberian') || name.includes('rossiya')) {
    locoClass = 'EP20 / EP1M';
    shedCode = 'RZD · MSK';
    wheelConfig = 'Co-Co Russian Broad';
    powerSpec = '7,200 kW · 25 kV / 3 kV';
  } else if (name.includes('reunification')) {
    locoClass = 'D19E DOI MOI';
    shedCode = 'VNR · HAN';
    wheelConfig = 'Co-Co Meter-Gauge';
    powerSpec = '1,450 kW Diesel-Electric';
  } else if (name.includes('canadian')) {
    locoClass = 'EMD F40PH-2D';
    shedCode = 'VIA · TOR';
    wheelConfig = 'Bo-Bo Diesel';
    powerSpec = '2,240 kW (3,000 HP)';
  } else if (name.includes('machu picchu') || name.includes('hiram bingham')) {
    locoClass = 'EMD GT26';
    shedCode = 'PERURAIL';
    wheelConfig = 'Co-Co Narrow-Gauge';
    powerSpec = '2,200 kW Diesel-Electric';
  } else if (name.includes('nubes')) {
    locoClass = 'EMD GT22CU';
    shedCode = 'TA · SALTA';
    wheelConfig = 'Co-Co Meter-Gauge';
    powerSpec = '1,845 kW Diesel-Electric';
  } else if (name.includes('vitória') || name.includes('vitoria')) {
    locoClass = 'GE DASH 9';
    shedCode = 'VALE EFVM';
    wheelConfig = 'Co-Co Meter-Gauge';
    powerSpec = '3,280 kW Diesel-Electric';
  } else if (name.includes('tranzalpine')) {
    locoClass = 'DL CLASS';
    shedCode = 'KIWIRAIL';
    wheelConfig = 'Co-Co Cape-Gauge';
    powerSpec = '2,700 kW Diesel-Electric';
  } else if (name.includes('al boraq')) {
    locoClass = 'RGV2N2';
    shedCode = 'ONCF · MAR';
    wheelConfig = 'Bo-Bo (320 km/h)';
    powerSpec = '9,280 kW · 25 kV AC';
  } else if (name.includes('talgo')) {
    locoClass = 'TALGO 230';
    shedCode = 'ENR · CAI';
    wheelConfig = 'Bo-Bo Diesel';
    powerSpec = '3,200 kW InterCity';
  } else if (name.includes('ktx')) {
    locoClass = 'EMU-320';
    shedCode = 'KORAIL · KR';
    wheelConfig = 'Bo-Bo (EMU)';
  } else if (name.includes('taiwan')) {
    locoClass = '700T SHINK';
    shedCode = 'THSRC · TW';
    wheelConfig = 'Bo-Bo (EMU)';
  } else if (name.includes('whoosh')) {
    locoClass = 'KCIC400AF';
    shedCode = 'KCIC · ID';
    wheelConfig = 'Bo-Bo (350 km/h)';
  } else if (name.includes('haramain')) {
    locoClass = 'TALGO 350';
    shedCode = 'SAR · KSA';
    wheelConfig = 'Bo-Bo (300 km/h)';
  } else if (name.includes('azuma') || name.includes('scotsman')) {
    locoClass = 'CLASS 801';
    shedCode = 'LNER · UK';
    wheelConfig = 'Bo-Bo (Bi-Mode)';
  } else if (name.includes('railjet')) {
    locoClass = 'TAURUS 1116';
    shedCode = 'OBB · AUT';
    wheelConfig = 'Bo-Bo (230 km/h)';
  } else if (name.includes('bergen')) {
    locoClass = 'EL 18 / 73';
    shedCode = 'VY · NOR';
    wheelConfig = 'Bo-Bo (Nordic)';
  } else if (name.includes('x2000')) {
    locoClass = 'SJ X2000';
    shedCode = 'SJ · SWE';
    wheelConfig = 'Bo-Bo Tilting';
  } else if (name.includes('pendolino')) {
    locoClass = 'ED250';
    shedCode = 'PKP · POL';
    wheelConfig = 'Bo-Bo (250 km/h)';
  } else if (name.includes('yht')) {
    locoClass = 'VELARO TR';
    shedCode = 'TCDD · TUR';
    wheelConfig = 'Bo-Bo (250 km/h)';
  } else if (name.includes('tren maya')) {
    locoClass = 'XTRAPOLIS';
    shedCode = 'TM · MEX';
    wheelConfig = 'Bo-Bo Diesel/Elec';
  } else if (train.rollingStock) {
    locoClass = train.rollingStock.split(' ').slice(0, 2).join(' ').toUpperCase().slice(0, 12);
  }

  // Authentic country-matched coach codes & classes!
  const coaches = [];
  for (let i = 0; i < carCount; i += 1) {
    const isLead = i === 0;
    const isTail = i === carCount - 1;
    let code = `C-${i}`;
    let clsLabel = 'AC CHAIR CAR';
    let detail = '2+2 Seating · 78 pax';

    if (isLead) {
      code = isAero ? 'DTC-1' : 'LOCO';
      clsLabel = locoClass;
      detail = `${locoRoadNo} · ${shedCode}`;
    } else if (isTail) {
      code = isAero ? 'DTC-2' : 'EOG-2';
      clsLabel = isAero ? 'DRIVING CAB' : 'GENERATOR CAR';
      detail = isAero ? `${train.number} Tail Cab` : 'End-On-Gen Power';
    } else if (country === 'India') {
      if (name.includes('vande bharat')) {
        if (i === 1) {
          code = 'EC-1';
          clsLabel = 'EXEC CHAIR';
          detail = '2+2 Rotating · 52 pax';
        } else {
          code = `C-${i - 1}`;
          clsLabel = 'AC CHAIR CAR';
          detail = '2+3 Reclining · 78 pax';
        }
      } else if (name.includes('shatabdi') || name.includes('gatimaan')) {
        code = i === 1 ? 'EC-1' : `C-${i - 1}`;
        clsLabel = i === 1 ? 'EXEC CHAIR' : 'AC CHAIR CAR';
        detail = i === 1 ? '2+2 Lounge · 56 pax' : '2+3 AC · 78 pax';
      } else {
        const lhbOrder = [
          ['B-1', 'AC 3-TIER', '3A · 72 Berths'],
          ['B-2', 'AC 3-TIER', '3A · 72 Berths'],
          ['B-3', 'AC 3-TIER', '3A · 72 Berths'],
          ['A-1', 'AC 2-TIER', '2A · 52 Berths'],
          ['PC', 'PANTRY CAR', 'Hot Kitchen / Meals'],
          ['H-1', 'AC 1ST CLASS', '1A · 24 Cabins'],
          ['B-4', 'AC 3-TIER', '3A · 72 Berths'],
        ];
        const entry = lhbOrder[(i - 1) % lhbOrder.length];
        [code, clsLabel, detail] = entry;
      }
    } else if (isPanorama) {
      const pOrder = [
        ['PAN-1', '1ST PANORAMA', '1+2 Glass Dome'],
        ['BAR', 'BISTRO LOUNGE', 'Bar & Observation'],
        ['PAN-2', '2ND PANORAMA', '2+2 Glass Dome'],
        ['PAN-3', '2ND PANORAMA', '2+2 Glass Dome'],
      ];
      [code, clsLabel, detail] = pOrder[(i - 1) % pOrder.length];
    } else if (isDouble) {
      const dOrder = [
        ['SLPR-1', 'SLEEPER CAR', 'Bi-Level Roomettes'],
        ['DINE', 'DINING CAR', 'Upper-Deck Tables'],
        ['OBSV', 'SIGHTSEER LOUNGE', 'Floor-to-Ceiling Glass'],
        ['C-1', 'COACH UPPER', 'Wide Reclining Seats'],
        ['C-2', 'COACH UPPER', 'Wide Reclining Seats'],
      ];
      [code, clsLabel, detail] = dOrder[(i - 1) % dOrder.length];
    } else if (country === 'Japan') {
      code = `CAR ${i + 1}`;
      clsLabel = i === 1 ? 'GREEN CAR' : 'ORDINARY CAR';
      detail = i === 1 ? '2+2 First · 64 pax' : '2+3 Reserved · 85 pax';
    } else {
      const euOrder = [
        ['C-1', '1ST CLASS', '2+1 Business'],
        ['BISTRO', 'BAR / BISTRO', 'Cafe & Tables'],
        ['C-2', '2ND CLASS', '2+2 Standard'],
        ['C-3', '2ND CLASS', '2+2 Quiet Zone'],
        ['C-4', '2ND CLASS', '2+2 Standard'],
      ];
      [code, clsLabel, detail] = euOrder[(i - 1) % euOrder.length];
    }

    const orig = train.stops?.[0]?.code || 'ORG';
    const dest = train.stops?.[train.stops.length - 1]?.code || 'DST';
    coaches.push({
      index: i,
      code,
      clsLabel,
      detail,
      serialNo: `${shedCode.split(' ')[0]} ${hashNum(`${train.id}-${i}`, 89999, 10000)}`,
      routeBadge: `${train.number} · ${orig}→${dest}`,
      isLead,
      isTail,
    });
  }

  return {
    locoClass,
    locoRoadNo,
    shedCode,
    bogieType,
    wheelConfig,
    powerSpec,
    isTypicalSpec,
    coaches,
  };
}
