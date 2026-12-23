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

    // Stainless steel waiting bench + Task C06: Bus queue channel rail (with bypass clearance) & yellow boarding door marker
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.45), silverSteelMat);
    bench.position.set(-1.1, 0.52, -0.45);
    g.add(bench);

    // Queue divider bar leaving >1.6m sidewalk bypass behind shelter
    const qBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.045, 0.045), silverSteelMat);
    qBar.position.set(-1.4, 0.96, 0.88);
    g.add(qBar);
    for (const qx of [-2.55, -0.25]) {
      const qPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.98, 8), silverSteelMat);
      qPost.position.set(qx, 0.49, 0.88);
      g.add(qPost);
    }
    // Kerbside yellow boarding door line & solid lightbox footing collider
    const doorMark = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf3bd36, roughness: 0.82 })
    );
    doorMark.rotation.x = -Math.PI / 2;
    doorMark.position.set(1.2, 0.04, 1.15);
    g.add(doorMark);
    // Steel mounting bracket anchoring lightbox to canopy (Task C02)
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.28), darkSteelMat);
    bracket.position.set(2.95, 2.55, 0.05);
    g.add(bracket);
    obstacle(x + Math.cos(rotY) * 2.95, z - Math.sin(rotY) * 2.95, 0.42, 1.95, rotY);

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
  // 3. REAL HONG KONG TRAM STOP PLATFORM (Task B06: Aligned to Des Voeux Rd C tramway with ramps, safety strip & entry gates)
  // ========================
  {
    const g = new THREE.Group();
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.24, 1.82),
      new THREE.MeshStandardMaterial({ color: 0x565c66, roughness: 0.72 })
    );
    island.position.y = 0.12;
    g.add(island);
    // Yellow platform edge tactile safety strips along both track-facing edges & sloped entry ramps at both ends
    const edgeYellowMat = new THREE.MeshStandardMaterial({ color: 0xf3bd36, roughness: 0.78 });
    for (const sz of [-0.78, 0.78]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.025, 0.22), edgeYellowMat);
      strip.position.set(0, 0.245, sz);
      g.add(strip);
    }
    for (const ex of [-6.35, 6.35]) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.78), new THREE.MeshStandardMaterial({ color: 0x646b75, roughness: 0.75 }));
      ramp.position.set(ex, 0.07, 0);
      ramp.rotation.z = ex < 0 ? 0.18 : -0.18;
      g.add(ramp);
    }
    // Protective stainless railing along rear half leaving clear front/rear tram door boarding bays
    const rearRail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.05, 0.05), silverSteelMat);
    rearRail.position.set(0, 0.98, -0.82);
    g.add(rearRail);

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

    // Recessed entrance with a lit soffit, open front, two glass balustrades + Task G02/G03 descending steps & paid-zone preview!
    const rear = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.45, 0.12), darkSteelMat);
    rear.position.set(0, 1.73, -1.8);
    g.add(rear);
    for (let st = 0; st < 5; st++) {
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.14, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x626870, roughness: 0.72 })
      );
      tread.position.set(0, 0.06 - st * 0.16, 0.9 - st * 0.42);
      g.add(tread);
    }
    for (const gx of [-1.25, 0, 1.25]) {
      const gateBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.65), silverSteelMat);
      gateBody.position.set(gx, 0.48, -1.22);
      g.add(gateBody);
    }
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
    if (stationZh === '香港站') {
      const hkLineTex = createNeonSignTexture(
        '機場快綫 · 東涌綫 | 步行往中環站',
        'AIRPORT EXPRESS · TUNG CHUNG LINE · LINK TO CENTRAL',
        '#0c4a55',
        '#2dd4bf',
        '#ffffff',
        false
      );
      const hkLineMat = new THREE.MeshStandardMaterial({
        map: hkLineTex,
        emissiveMap: hkLineTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.88,
      });
      neonMaterials.push(hkLineMat);
      const subFascia = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.58, 0.14), [
        darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat, hkLineMat, hkLineMat,
      ]);
      subFascia.position.set(0, 2.48, 2.08);
      g.add(subFascia);
      const trolleyBay = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.65), silverSteelMat);
      trolleyBay.position.set(3.25, 0.45, 0.6);
      g.add(trolleyBay);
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

  // Real Central & Hong Kong Station MTR Entrances at verified OSM street locations! (Tasks G01, G02, G03)
  addHKMTRCanopy(-145.6, 41.8, Math.PI, '中環站', 'G', 'CENTRAL · LANDMARK');
  addHKMTRCanopy(-198.8, 43.1, 0.2, '中環站', 'D1', 'CENTRAL · PEDDER ST');
  addHKMTRCanopy(-168.5, -32.2, 0.1, '中環站', 'B', 'CENTRAL · WORLD-WIDE');
  addHKMTRCanopy(-178.9, -1.8, -0.3, '中環站', 'C', 'CENTRAL · DES VOEUX');
  addHKMTRCanopy(-129.9, -57.1, 0.0, '中環站', 'A', 'CENTRAL · CONNAUGHT');
  addHKMTRCanopy(35.1, 122.4, Math.PI, '中環站', 'K', 'CENTRAL · STATUE SQ');
  addHKMTRCanopy(-56.4, -214.0, 0.0, '香港站', 'D', 'HONG KONG · EXCHANGE SQ');
  addHKMTRCanopy(-75.7, -350.9, Math.PI, '香港站', 'F', 'HONG KONG · IFC MALL');

  // Task G01: Closed Exit E maintenance barrier + clear bilingual alternate-route board (excluded from A* routing!)
  {
    const cg = new THREE.Group();
    cg.position.set(-94.5, 0, 42.5);
    const closedTex = createNeonSignTexture(
      '中環站 E出口暫閉 · 請改行 G出口',
      'EXIT E CLOSED · USE EXIT G (LANDMARK)',
      '#78350f',
      '#fbbf24',
      '#fef3c7',
      false
    );
    const closedMat = new THREE.MeshStandardMaterial({
      map: closedTex,
      emissiveMap: closedTex,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.72,
    });
    neonMaterials.push(closedMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.14), [
      darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat, closedMat, closedMat,
    ]);
    board.position.set(0, 1.35, 0);
    cg.add(board);
    for (const lx of [-1.15, 1.15]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.35, 8), darkSteelMat);
      leg.position.set(lx, 0.67, 0);
      cg.add(leg);
    }
    group.add(cg);
    obstacle(-94.5, 42.5, 2.7, 0.65, 0);
  }

  // ========================
  // 5. PEDDER ST × DES VOEUX RD C ROAD MARKINGS (Tasks B03, B04, B05, B08: stop lines, tactile mats, LOOK LEFT/RIGHT, refuge island & drainage gullies!)
  // ========================
  const crossingPaint = new THREE.MeshStandardMaterial({
    color: 0xf3bd36,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    depthWrite: false,
  });
  const whiteLineMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    depthWrite: false,
  });
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.72 });
  const gullyMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.62, metalness: 0.65 });

  const makeLookStencilMat = (zh: string, en: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 42px "Noto Sans TC", sans-serif';
    ctx.fillText(zh, 128, 42);
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(en, 128, 94);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      depthWrite: false,
    });
  };
  const lookLeftMat = makeLookStencilMat('← 望 左', 'LOOK LEFT');
  const lookRightMat = makeLookStencilMat('望 右 →', 'LOOK RIGHT');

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
    // Task B04: Crisp white vehicle stop line set 2.4m back from pedestrian crossing (never overlaps stripes!)
    const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.46, 0.36), whiteLineMat);
    stopLine.rotation.x = -Math.PI / 2;
    stopLine.position.set(-width * 0.24, 0.096, 3.9);
    stopLine.renderOrder = 3;
    zg.add(stopLine);

    // Task B05: Kerbside yellow tactile blister paving pads, dropped-kerb ramps & "望左 LOOK LEFT / 望右 LOOK RIGHT" markings at both ends
    for (const side of [-1, 1]) {
      const endX = side * (width * 0.5 + 0.65);
      const tactile = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.025, 2.8), tactileMat);
      tactile.position.set(endX, 0.055, 0);
      zg.add(tactile);
      const lookPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.85), side < 0 ? lookRightMat : lookLeftMat);
      lookPlane.rotation.x = -Math.PI / 2;
      lookPlane.rotation.z = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      lookPlane.position.set(side * (width * 0.5 - 0.9), 0.097, 0);
      lookPlane.renderOrder = 3;
      zg.add(lookPlane);
    }

    // Task B04: Central pedestrian refuge island with illuminated HK yellow Keep-Left bollard on wide (>12m) crossings
    if (width >= 12) {
      const refuge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 3.4), new THREE.MeshStandardMaterial({ color: 0x767c84, roughness: 0.78 }));
      refuge.position.set(0, 0.06, 0);
      zg.add(refuge);
      const keepLeft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.2, 0.86, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45 })
      );
      keepLeft.position.set(0, 0.55, 1.45);
      zg.add(keepLeft);
    }

    zg.position.set(x, 0, z);
    zg.rotation.y = rotY;
    group.add(zg);
  };

  for (const sign of [-1,1]) {
    addSignalCrossing(...corner(0, 8.4*sign), axis, 18);
    addSignalCrossing(...corner(10.6*sign, 0), axis-Math.PI/2, 7.8);
  }

  // Task B08: Kerbside cast-iron storm drainage gullies (雨水箅) & flush utility manholes (沙井蓋) at street low points (clear of tactile mats)
  for (const [gx, gz, gRot] of [
    [...corner(-13.5, 4.6), axis],
    [...corner(13.5, -4.6), axis],
    [54.5, -482.5, 0],
    [138.0, -498.5, -0.25],
    [-154.0, -42.0, 0.1],
  ] as [number, number, number][]) {
    const gully = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.025, 0.42), gullyMat);
    gully.position.set(gx, 0.068, gz);
    gully.rotation.y = gRot;
    group.add(gully);
    const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 16), gullyMat);
    manhole.position.set(gx + 1.8, 0.065, gz + 0.9);
    group.add(manhole);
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

  // Task C02 & C03: Street plaques with solid steel mounting collar, house-number range & directional arrows + road "慢駛 SLOW" markings
  const addStreetPlaque = (x: number, z: number, rotY: number, zh: string, en: string) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 10), darkSteelMat);
    base.position.set(x, 0.09, z);
    group.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.65, 8), darkSteelMat);
    pole.position.set(x, 1.32, z);
    group.add(pole);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.14), silverSteelMat);
    clamp.position.set(x, 2.72, z);
    clamp.rotation.y = rotY;
    group.add(clamp);
    const tex = createStreetPlaqueTexture(zh, en);
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 0.08), [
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
    obstacle(x, z, 0.3, 0.3, 0);
  };

  addStreetPlaque(...corner(-10,-5.9),axis,'← 畢打街 1–20','PEDDER ST →');
  addStreetPlaque(...corner(9.7,8.5),axis-Math.PI/2,'← 德輔道中 19–88','DES VOEUX RD C →');
  addStreetPlaque(-245.8,89.0,-.90,'皇后大道中 1–48',"QUEEN’S RD C →");
  addStreetPlaque(-285.8,48.1,.63,'德己立街 1–36 ↑',"D'AGUILAR ST");
  addStreetPlaque(-138.0, 211.0, 0.15, '皇后大道中 16–30', "QUEEN'S RD C");
  addStreetPlaque(55.0, -485.0, 0.0, '← 民光街 往7–10號碼頭', 'MAN KWONG ST →');

  // Task C03: Painted Hong Kong Road "慢駛 SLOW" approach markings (single non-flickering polygonOffset layer)
  const makeRoadSlowMarking = (x: number, z: number, rotY: number) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 76px "Noto Sans TC", sans-serif';
    ctx.fillText('慢 駛', 128, 92);
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.fillText('SLOW', 128, 178);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotY;
    m.position.set(x, 0.095, z);
    m.renderOrder = 3;
    group.add(m);
  };
  makeRoadSlowMarking(...corner(0, -15.5), axis);
  makeRoadSlowMarking(...corner(0, 15.5), axis + Math.PI);

  // Classic Iconic Hong Kong Orange Litter Bins (食物環境衞生署橙色垃圾桶 — Task C05: solid base plinth + clear of crossing buttons!)
  const hkOrangeMat = new THREE.MeshStandardMaterial({ color: 0xe6611c, roughness: 0.45, metalness: 0.15 });
  const hkHydrantRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.35 });
  const hkPostGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.42, metalness: 0.25 });
  for (const [bx, bz] of [
    corner(-12.2, 12.6),
    corner(12.2, -12.6),
    corner(-16.4, -5.4),
    [52.0, -486.0],
    [238.0, -356.0],
  ]) {
    obstacle(bx, bz, 0.48, 0.48, 0);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 12), darkSteelMat);
    plinth.position.set(bx, 0.04, bz);
    group.add(plinth);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.94, 12), hkOrangeMat);
    bin.position.set(bx, 0.52, bz);
    group.add(bin);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), darkSteelMat);
    lid.position.set(bx, 0.99, bz);
    group.add(lid);
  }

  // Task C05: Authentic HK Cast-Iron Red Fire Hydrants, Green Hongkong Post Pillar Boxes, Feeder Boxes & Anti-Ram Bollards
  for (const [hx, hz] of [
    corner(-13.8, -6.2),
    [66.0, -486.5],
    [-258.0, 74.0],
  ]) {
    obstacle(hx, hz, 0.42, 0.42, 0);
    const hBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.12, 10), darkSteelMat);
    hBase.position.set(hx, 0.06, hz);
    const hBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.68, 10), hkHydrantRedMat);
    hBody.position.set(hx, 0.44, hz);
    const hCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), hkHydrantRedMat);
    hCap.position.set(hx, 0.8, hz);
    const hNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8), silverSteelMat);
    hNozzle.rotation.z = Math.PI / 2;
    hNozzle.position.set(hx, 0.6, hz);
    group.add(hBase, hBody, hCap, hNozzle);
  }

  for (const [px, pz] of [
    [94.5, -422.5],
    corner(13.2, 6.4),
  ]) {
    obstacle(px, pz, 0.56, 0.56, 0);
    const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.14, 14), darkSteelMat);
    pBase.position.set(px, 0.07, pz);
    const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 1.24, 14), hkPostGreenMat);
    pBody.position.set(px, 0.74, pz);
    const pCap = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.14, 14), hkPostGreenMat);
    pCap.position.set(px, 1.4, pz);
    group.add(pBase, pBody, pCap);
  }

  for (const [ex, ez] of [
    [-162.0, -16.0],
    [76.0, -486.0],
  ]) {
    obstacle(ex, ez, 1.15, 0.62, 0);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.64), darkSteelMat);
    plinth.position.set(ex, 0.07, ez);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.38, 0.56), new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55, metalness: 0.45 }));
    cab.position.set(ex, 0.82, ez);
    group.add(plinth, cab);
  }
  for (let b = 0; b < 5; b++) {
    const bx = 148.0 + b * 2.2;
    const bz = -492.5;
    obstacle(bx, bz, 0.26, 0.26, 0);
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.86, 10), silverSteelMat);
    bol.position.set(bx, 0.43, bz);
    group.add(bol);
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
