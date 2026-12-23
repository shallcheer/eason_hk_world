import * as THREE from 'three';
import {
  createHKBusStopTexture,
  createNeonSignTexture,
  createStreetPlaqueTexture,
} from './textures';

export interface StreetPropsHandles {
  group: THREE.Group;
  lampLights: THREE.PointLight[];
  update: (elapsed: number) => void;
}

/**
 * Builds bespoke, authentic Hong Kong Central street furniture & infrastructure:
 * - HK Black-and-white striped Traffic Lights + glowing Green/Red Pedestrian Signals
 * - HK Curved Glass Bus Stop Shelters (Citybus / KMB illuminated timetable lightbox)
 * - HK Des Voeux Rd Central Tramway Boarding Island Shelter
 * - Real-location HK MTR Station Glass & Brushed-Steel Entrances (中環站 / 香港站)
 * - Classic HK White-on-Black Street Plaques, Silver Guardrails, Orange Bins & Signal Crossings
 */
export function buildCentralStreetProps(
  neonMaterials: THREE.MeshStandardMaterial[],
  obstacle: (x: number, z: number, width: number, depth: number, angle: number) => void
): StreetPropsHandles {
  const group = new THREE.Group();
  const lampLights: THREE.PointLight[] = [];
  const signalPairs: {
    vehRedMat: THREE.MeshStandardMaterial;
    vehAmberMat: THREE.MeshStandardMaterial;
    vehGreenMat: THREE.MeshStandardMaterial;
    pedRedMat: THREE.MeshStandardMaterial;
    pedGreenMat: THREE.MeshStandardMaterial;
    phaseGroup: 0 | 1;
  }[] = [];

  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.72, roughness: 0.34 });
  const silverSteelMat = new THREE.MeshStandardMaterial({ color: 0xbac3ce, metalness: 0.82, roughness: 0.25 });
  const hkGreenMat = new THREE.MeshStandardMaterial({ color: 0x164a3b, metalness: 0.52, roughness: 0.38 });
  const whitePaintMat = new THREE.MeshStandardMaterial({ color: 0xe9e6de, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xaad4e6,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.4,
  });

  // ========================
  // 1. REAL HONG KONG TRAFFIC LIGHTS (黑白間條燈柱 + 紅黃綠車燈 + 過路小人燈)
  // ========================
  const addHKTrafficLight = (x: number, z: number, rotY: number, phaseOffset = 0) => {
    const g = new THREE.Group();

    // Classic Hong Kong alternating black & white striped lower post
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.095, 0.55, 10),
        i % 2 === 0 ? whitePaintMat : darkSteelMat
      );
      seg.position.y = 0.28 + i * 0.55;
      g.add(seg);
    }
    const upperPole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.2, 10), darkSteelMat);
    upperPole.position.y = 4.4;
    g.add(upperPole);

    // Overhead cantilevered signal arm
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.8, 8), darkSteelMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(1.35, 5.2, 0);
    g.add(arm);

    // Signal housing box (black with crisp white HK border rim)
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.18, 0.36), darkSteelMat);
    housing.position.set(2.35, 4.95, 0);
    g.add(housing);
    const whiteRim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.24, 0.06), whitePaintMat);
    whiteRim.position.set(2.35, 4.95, 0.13);
    g.add(whiteRim);

    const vehRedMat = new THREE.MeshStandardMaterial({
      color: 0x481212,
      emissive: 0xff2222,
      emissiveIntensity: 1.8,
    });
    const vehAmberMat = new THREE.MeshStandardMaterial({
      color: 0x432808,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.04,
    });
    const vehGreenMat = new THREE.MeshStandardMaterial({
      color: 0x0a291a,
      emissive: 0x10d978,
      emissiveIntensity: 0.04,
    });
    // Task C04: Dedicated pedestrian mats strictly mutually exclusive with conflicting vehicle flow
    const pedRedMat = new THREE.MeshStandardMaterial({
      color: 0x481212,
      emissive: 0xff2b2b,
      emissiveIntensity: 1.8,
    });
    const pedGreenMat = new THREE.MeshStandardMaterial({
      color: 0x0a291a,
      emissive: 0x10e588,
      emissiveIntensity: 0.04,
    });
    signalPairs.push({
      vehRedMat,
      vehAmberMat,
      vehGreenMat,
      pedRedMat,
      pedGreenMat,
      phaseGroup: phaseOffset > 1 ? 1 : 0,
    });

    const rLens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14), vehRedMat);
    rLens.position.set(2.35, 5.28, 0.19);
    g.add(rLens);
    const aLens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14), vehAmberMat);
    aLens.position.set(2.35, 4.95, 0.19);
    g.add(aLens);
    const gLens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14), vehGreenMat);
    gLens.position.set(2.35, 4.62, 0.19);
    g.add(gLens);

    // Lower pedestrian signal box (綠公仔 / 紅公仔 + yellow tactile push box)
    const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.26), darkSteelMat);
    pedBox.position.set(0, 2.55, 0.16);
    g.add(pedBox);
    // Compact standing / walking pictograms driven by dedicated pedestrian phase (mutually exclusive with conflicting vehicles!)
    for(const moving of [false,true]){
      const shape=new THREE.Shape();
      const joints=moving ? [[-.03,.063],[.03,.063],[.09,-.009],[.07,-.024],[.026,.012],[.024,-.029],[.082,-.10],[.045,-.10],[0,-.046],[-.055,-.10],[-.09,-.10],[-.025,-.02],[-.016,.018],[-.071,-.023],[-.089,-.002]]
        : [[-.055,.065],[.055,.065],[.055,-.025],[.034,-.025],[.034,-.103],[.006,-.103],[.006,-.02],[-.006,-.02],[-.006,-.103],[-.034,-.103],[-.034,-.025],[-.055,-.025]];
      joints.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
      shape.closePath();
      const mat = moving ? pedGreenMat : pedRedMat;
      const torso=new THREE.Mesh(new THREE.ShapeGeometry(shape),mat);
      torso.position.set(0,moving?2.4:2.7,.3);g.add(torso);
      const head=new THREE.Mesh(new THREE.CircleGeometry(.032,12),mat);
      head.position.copy(torso.position);head.position.y+=.105;g.add(head);
    }

    obstacle(x,z,.22,.22,rotY);
    const yellowBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.32, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })
    );
    yellowBtn.position.set(0, 1.15, 0.13);
    g.add(yellowBtn);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    group.add(g);
  };

  // Local axes along Pedder St (u, NE) and Des Voeux Rd (v, SE).
  const corner = (u: number, v: number): [number, number] =>
    [-145.45 + .8*u + .6*v, 21.35 - .6*u + .8*v];
  const axis = Math.atan2(.6,.8);
  for (const sign of [-1,1]) {
    addHKTrafficLight(...corner(9.1*sign, -8.4*sign), axis-sign*Math.PI/2, 0);
    addHKTrafficLight(...corner(10.6*sign, 5.5*sign), axis+(sign>0?Math.PI:0), Math.PI);
  }
  // Queen's Rd C & Connaught Rd C junctions
  addHKTrafficLight(-139.0, 209.5, 0.2, 0);
  addHKTrafficLight(-126.5, 222.5, Math.PI + 0.2, Math.PI);
  addHKTrafficLight(-165.0, -158.0, 0.1, 0);

  // ========================
  // 2. REAL HONG KONG BUS STOP SHELTERS (港式巴士候車亭 + 發光路線燈箱)
  // ========================
  const addHKBusStop = (
    x: number,
    z: number,
    rotY: number,
    stopZh: string,
    stopEn: string,
    routes: string
  ) => {
    const g = new THREE.Group();

    // Curved dark-green canopy roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 2.1), hkGreenMat);
    roof.position.set(0, 2.85, 0);
    g.add(roof);

    // Support columns
    for (const cx of [-2.8, 0, 2.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.85, 8), darkSteelMat);
      col.position.set(cx, 1.42, -0.78);
      g.add(col);
    }

    // Back glass windbreak panel
    const backGlass = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.15, 0.06), glassMat);
    backGlass.position.set(0, 1.5, -0.78);
    g.add(backGlass);

    // Illuminated double-sided HK Bus Route & Ad Lightbox on right side
    const busTex = createHKBusStopTexture(stopZh, stopEn, routes);
    const boxMat = new THREE.MeshStandardMaterial({
      map: busTex,
      emissiveMap: busTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    neonMaterials.push(boxMat);
    const lightbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.65, 1.95), [
      boxMat,
      boxMat,
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
    ]);
    lightbox.position.set(2.95, 1.55, 0.05);
    g.add(lightbox);

    // Stainless steel waiting bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.45), silverSteelMat);
    bench.position.set(-1.1, 0.52, -0.45);
    g.add(bench);

    // Subtle warm shelter overhead light
    const light = new THREE.PointLight(0xffe0a8, 5.5, 15, 1.8);
    light.position.set(0, 2.6, 0.2);
    g.add(light);
    lampLights.push(light);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    group.add(g);
  };

  // Authentic Central Bus Stops
  addHKBusStop(-125.0, 15.2, 0.22, '畢打街', 'Pedder Street', '101 · 104 · 111 · 905');
  addHKBusStop(-175.0, 34.5, Math.PI + 0.22, '置地廣場', 'The Landmark', '1 · 5B · 10 · 930');
  addHKBusStop(-158.0, -172.0, 0.15, '交易廣場', 'Exchange Square', '6 · 6X · 260 · A11');
  addHKBusStop(46.0, -482.0, 0.0, '中環天星碼頭', 'Central Ferry Piers', '2 · 15 · 722 · H1');

  // ========================
  // 3. REAL HONG KONG TRAM STOP PLATFORM (德輔道中 畢打街電車站)
  // ========================
  {
    const g = new THREE.Group();
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 0.24, 1.75),
      new THREE.MeshStandardMaterial({ color: 0x565c66, roughness: 0.72 })
    );
    island.position.y = 0.12;
    g.add(island);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.14, 1.65), hkGreenMat);
    roof.position.y = 2.95;
    g.add(roof);

    for (const px of [-3.6, 0, 3.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.85, 8), hkGreenMat);
      post.position.set(px, 1.5, 0);
      g.add(post);
    }

    const tramSignTex = createNeonSignTexture('畢打街電車站', 'PEDDER ST TRAM STOP', '#0d2b22', '#5be8a9', '#f7f3e8', false);
    const tramSignMat = new THREE.MeshStandardMaterial({
      map: tramSignTex,
      emissiveMap: tramSignTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.9,
    });
    neonMaterials.push(tramSignMat);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.78, 0.18), [
      hkGreenMat,
      hkGreenMat,
      hkGreenMat,
      hkGreenMat,
      tramSignMat,
      tramSignMat,
    ]);
    sign.position.set(0, 2.55, 0);
    g.add(sign);

    // Position cleanly along Des Voeux Rd C east of Pedder intersection
    g.position.set(-112.0, 0, 25.5);
    g.rotation.y = -0.24;
    group.add(g);
  }

  // ========================
  // 4. REAL HONG KONG MTR STATION ENTRANCES (按真實 OSM 座標還原中環站 / 香港站玻璃天棚入口)
  // ========================
  const addHKMTRCanopy = (
    x: number,
    z: number,
    rotY: number,
    stationZh: string,
    exitCode: string,
    subEn: string
  ) => {
    const g = new THREE.Group();

    // Only the open front is accessible. Keep the side rails and rear panel solid.
    for (const side of [-1,1]) {
      obstacle(x+side*2.35*Math.cos(rotY),z-side*2.35*Math.sin(rotY),.18,3.7,rotY);
    }
    obstacle(x-1.8*Math.sin(rotY),z-1.8*Math.cos(rotY),4.8,.18,rotY);
    // Brushed steel side pillars
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-1.8, 1.8]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.5, 0.18), silverSteelMat);
        col.position.set(sx, 1.75, sz);
        g.add(col);
      }
    }

    // Sloped architectural glass & steel canopy roof
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 4.4), silverSteelMat);
    canopy.position.set(0, 3.6, 0);
    canopy.rotation.x = 0.08;
    g.add(canopy);

    // Recessed entrance with a lit soffit, open front and two glass balustrades.
    const rear = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.45, 0.12), darkSteelMat);
    rear.position.set(0, 1.73, -1.8);
    g.add(rear);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.08, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xffe3b0 }));
    strip.position.set(0, 3.32, 0.4);
    g.add(strip);
    for (const x of [-2.35, 2.35]) {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1, 3.55), glassMat);
      glass.position.set(x, 0.55, 0);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 3.65), silverSteelMat);
      rail.position.set(x, 1.08, 0);
      g.add(glass, rail);
    }

    // Iconic Hong Kong MTR Crimson Station Fascia Signboard
    const mtrTex = createNeonSignTexture(
      `${stationZh} ${exitCode}出口`,
      `MTR ${subEn} · EXIT ${exitCode}`,
      '#7a1026',
      '#ff4d6d',
      '#ffffff',
      false
    );
    const mtrMat = new THREE.MeshStandardMaterial({
      map: mtrTex,
      emissiveMap: mtrTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.05,
    });
    neonMaterials.push(mtrMat);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.05, 0.24), [
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      mtrMat,
      mtrMat,
    ]);
    fascia.position.set(0, 3.25, 2.15);
    g.add(fascia);

    // Soft bright entrance light spilling onto the sidewalk
    const mtrLight = new THREE.PointLight(0xffe6c2, 7.5, 18, 1.7);
    mtrLight.position.set(0, 2.9, 1.5);
    g.add(mtrLight);
    lampLights.push(mtrLight);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    group.add(g);
  };

  // Real Central & Hong Kong Station MTR Entrances at verified OSM street locations!
  addHKMTRCanopy(-145.6, 41.8, Math.PI, '中環站', 'G', 'CENTRAL · LANDMARK');
  addHKMTRCanopy(-198.8, 43.1, 0.2, '中環站', 'D1', 'CENTRAL · PEDDER ST');
  addHKMTRCanopy(-168.5, -32.2, 0.1, '中環站', 'B', 'CENTRAL · WORLD-WIDE');
  addHKMTRCanopy(-178.9, -1.8, -0.3, '中環站', 'C', 'CENTRAL · DES VOEUX');
  addHKMTRCanopy(-129.9, -57.1, 0.0, '中環站', 'A', 'CENTRAL · CONNAUGHT');
  addHKMTRCanopy(35.1, 122.4, Math.PI, '中環站', 'K', 'CENTRAL · STATUE SQ');
  addHKMTRCanopy(-56.4, -214.0, 0.0, '香港站', 'D', 'HONG KONG · EXCHANGE SQ');
  addHKMTRCanopy(-75.7, -350.9, Math.PI, '香港站', 'F', 'HONG KONG · IFC MALL');

  // ========================
  // 5. PEDDER ST × DES VOEUX RD C ROAD MARKINGS (Task B03: polygonOffset + single non-flickering layer)
  // ========================
  const crossingPaint = new THREE.MeshStandardMaterial({
    color: 0xf3bd36,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    depthWrite: false,
  });
  const addSignalCrossing = (x: number, z: number, rotY: number, width = 7.4) => {
    const zg = new THREE.Group();
    const count = Math.max(4, Math.floor(width / 1.1));
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 1.05;
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 3.0), crossingPaint);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(offset, 0.095, 0);
      stripe.renderOrder = 3;
      zg.add(stripe);
      for(const k of [-1,1]){
        const stud=new THREE.Mesh(new THREE.CylinderGeometry(.073,.083,.022,8),silverSteelMat);
        stud.position.set(offset,.096,1.68*k);zg.add(stud);
      }
    }
    zg.position.set(x, 0, z);
    zg.rotation.y = rotY;
    group.add(zg);
  };

  for (const sign of [-1,1]) {
    addSignalCrossing(...corner(0, 8.4*sign), axis, 18);
    addSignalCrossing(...corner(10.6*sign, 0), axis-Math.PI/2, 7.8);
  }

  // Classic Hong Kong Silver Sidewalk Pedestrian Guardrails around the hero junction
  const addGuardrail = (x: number, z: number, rotY: number, length = 7.5) => {
    const rg = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, 0.06), silverSteelMat);
    top.position.y = 0.98;
    rg.add(top);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(length, 0.05, 0.05), silverSteelMat);
    bot.position.y = 0.24;
    rg.add(bot);
    const numPosts = Math.max(3, Math.round(length / 1.5) + 1);
    for (let i = 0; i < numPosts; i++) {
      const px = -length / 2 + (i / (numPosts - 1)) * length;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), silverSteelMat);
      post.position.set(px, 0.5, 0);
      rg.add(post);
    }
    obstacle(x,z,length,.1,rotY);
    rg.position.set(x, 0, z);
    rg.rotation.y = rotY;
    group.add(rg);
  };

  for (const sign of [-1,1]) {
    for (const side of [-1,1]) {
      addGuardrail(...corner(17*sign,4.3*side),axis,7.6);
      addGuardrail(...corner(9.05*sign,14.2*side),axis-Math.PI/2,7);
    }
  }

  const addStreetPlaque = (x: number, z: number, rotY: number, zh: string, en: string) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.5, 8), darkSteelMat);
    pole.position.set(x, 1.25, z);
    group.add(pole);
    const tex = createStreetPlaqueTexture(zh, en);
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.08), [
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      face,
      face,
    ]);
    plaque.position.set(x, 2.72, z);
    plaque.rotation.y = rotY;
    group.add(plaque);
  };

  addStreetPlaque(...corner(-10,-5.9),axis,'畢打街','PEDDER ST');
  addStreetPlaque(...corner(9.7,8.5),axis-Math.PI/2,'德輔道中','DES VOEUX RD C');
  addStreetPlaque(-245.8,89.0,-.90,'皇后大道中',"QUEEN’S RD C");
  addStreetPlaque(-285.8,48.1,.63,'德己立街',"D'AGUILAR ST");
  addStreetPlaque(-138.0, 211.0, 0.15, '皇后大道中', "QUEEN'S RD C");
  addStreetPlaque(55.0, -485.0, 0.0, '民光街', 'MAN KWONG ST');

  // Classic Iconic Hong Kong Orange Litter Bins (食物環境衞生署橙色垃圾桶!)
  const hkOrangeMat = new THREE.MeshStandardMaterial({ color: 0xe6611c, roughness: 0.45, metalness: 0.15 });
  for (const [bx, bz] of [
    corner(-10.3,11.6),
    corner(10.3,-11.6),
    corner(-15.4,-5.1),
    [52.0, -486.0],
    [238.0, -356.0],
  ]) {
    obstacle(bx,bz,.46,.46,0);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.96, 12), hkOrangeMat);
    bin.position.set(bx, 0.48, bz);
    group.add(bin);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), darkSteelMat);
    lid.position.set(bx, 0.96, bz);
    group.add(lid);
  }

  // Hero Warm Intersection Streetlight Pools (eliminates dark urban canyon!)
  for (const [lx, lz, intensity] of [
    [-149.6, 24.2, 26],
    [-132.0, 22.0, 18],
    [-168.0, 26.0, 18],
    [-149.0, 6.0, 16],
    [-149.0, 44.0, 16],
    [60.0, -486.0, 22],
    [236.0, -354.0, 20],
    [-405.0, 190.0, 18],
  ]) {
    const pool = new THREE.PointLight(0xffd79b, intensity, 42, 1.55);
    pool.position.set(lx, 7.6, lz);
    group.add(pool);
    lampLights.push(pool);
  }

  const update = (elapsed: number) => {
    // Task C04: Unified 28-second HK traffic signal phase table with amber + all-red clearance + flashing green man.
    // Conflicting vehicle streams & pedestrian crossings NEVER receive green simultaneously!
    const cycle = elapsed % 28;
    const flashOn = Math.floor(elapsed * 4) % 2 === 0;
    for (const pair of signalPairs) {
      const t = pair.phaseGroup === 0 ? cycle : (cycle + 14) % 28;
      // Vehicle phase: 0..10s green, 10..12.5s amber, 12.5..28s red (with 1.5s all-red clearance)
      const vehGreen = t < 10.0;
      const vehAmber = t >= 10.0 && t < 12.5;
      const vehRed = t >= 12.5;
      // Crossing pedestrian phase (runs ONLY while this pole's conflicting vehicles are red: 14.5..24.5s)
      const pedSolidGreen = t >= 14.5 && t < 21.5;
      const pedFlashGreen = t >= 21.5 && t < 24.5;
      const pedGreenLit = pedSolidGreen || (pedFlashGreen && flashOn);
      const pedRedLit = !pedSolidGreen && !pedFlashGreen;

      pair.vehGreenMat.color.setHex(vehGreen ? 0x159e5d : 0x0a291a);
      pair.vehGreenMat.emissiveIntensity = vehGreen ? 1.8 : 0.015;
      pair.vehAmberMat.emissiveIntensity = vehAmber ? 1.9 : 0.015;
      pair.vehRedMat.emissiveIntensity = vehRed ? 1.8 : 0.015;

      pair.pedGreenMat.color.setHex(pedGreenLit ? 0x15b86d : 0x0a291a);
      pair.pedGreenMat.emissiveIntensity = pedGreenLit ? 1.9 : 0.015;
      pair.pedRedMat.emissiveIntensity = pedRedLit ? 1.8 : 0.015;
    }
  };

  return { group, lampLights, update };
}
