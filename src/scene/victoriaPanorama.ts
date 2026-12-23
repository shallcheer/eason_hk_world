import * as THREE from 'three';
import { KOWLOON_BUILDINGS } from '../data/hkRealCityData';
import { northProfile, southProfile } from '../data/centralHeights';
import { SeasonType } from './hkAstronomy';

export interface VictoriaPanoramaHandles {
  group: THREE.Group;
  update: (elapsed: number, neonStrength: number, season: SeasonType) => void;
}

// Helper: crisp glowing waterfront roof signboard (HARBOUR CITY, K11 MUSEA, M+, HKCEC)
function createHarbourRoofSign(
  text: string,
  textColor: string,
  glowColor: string,
  bgColor = 'rgba(8, 16, 26, 0.72)'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 14;
  ctx.fillStyle = textColor;
  ctx.font = '700 48px "Helvetica Neue", "Arial", "Noto Sans TC", sans-serif';
  ctx.fillText(text, 256, 66, 468);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Helper: build a real 3D multi-row sculpted mountain range from an angular profile array
function buildSculptedMountainRange(
  profile: readonly number[],
  zCenter: number,
  width: number,
  depth: number,
  baseColor: THREE.Color,
  ridgeColor: THREE.Color,
  hazeColor: THREE.Color,
  seed: number
): THREE.Mesh {
  const cols = profile.length - 1;
  const rows = 14;
  const geo = new THREE.PlaneGeometry(width, depth, cols, rows);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpCol = new THREE.Color();
  const absZ = Math.abs(zCenter);

  for (let i = 0; i < pos.count; i++) {
    const colIdx = i % (cols + 1);
    const rowIdx = Math.floor(i / (cols + 1));
    // rowFrac: 0 = front (toward Victoria Harbour), 1 = back ridge/beyond
    const rowFrac = rowIdx / rows;
    // Bell-shaped ridge profile rising smoothly from waterfront foothills to main crest at rowFrac ~ 0.55
    const ridgeBell = Math.sin(Math.pow(rowFrac, 0.78) * Math.PI);
    const maxH = Math.max(12, profile[colIdx] * absZ);

    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Natural granite spur & valley relief
    const spur =
      Math.sin(x * 0.0055 + seed) * Math.cos(z * 0.009 - seed * 0.6) * 28 +
      Math.sin(x * 0.013 - z * 0.011 + seed * 1.7) * 14;

    const y = Math.max(-18, ridgeBell * maxH + spur * ridgeBell - (rowFrac < 0.08 ? 22 * (1 - rowFrac / 0.08) : 0));
    pos.setY(i, y);

    // Elevation + depth atmospheric color grading (lush dark forest foothills -> granite ridges -> coastal haze)
    const elevFrac = THREE.MathUtils.clamp(y / Math.max(180, maxH), 0, 1);
    tmpCol.copy(baseColor).lerp(ridgeColor, Math.pow(elevFrac, 0.85));
    // Slight exposed granite cliff brightening on steeper upper crests
    if (elevFrac > 0.68 && Math.sin(x * 0.017 + seed) > 0.2) {
      tmpCol.lerp(new THREE.Color(0x6d7973), 0.24);
    }
    // Back-slope / high-elevation subtle atmospheric perspective
    tmpCol.lerp(hazeColor, 0.16 + rowFrac * 0.28);
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, zCenter);
  return mesh;
}

// Helper: extrude a 2D coastal landmass polygon cleanly
function buildCoastalLandmass(pts: [number, number][], yTop: number, yBottom: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: yTop - yBottom, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yBottom, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildVictoriaHarbourPanorama(
  glassTex: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture },
  heritageTex: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture },
  neonMaterials: THREE.MeshStandardMaterial[],
  windowMaterials: THREE.MeshStandardMaterial[],
  foliageMaterials: THREE.MeshStandardMaterial[]
): VictoriaPanoramaHandles {
  const group = new THREE.Group();
  const beacons: THREE.Mesh[] = [];
  const animatedScreens: THREE.MeshStandardMaterial[] = [];

  // ---- SHARED PHOTOREALISTIC ARCHITECTURAL MATERIALS (NO FAKE POLKA-DOT CUBES!) ----
  const klnGlassMat = new THREE.MeshStandardMaterial({
    map: glassTex.map,
    emissiveMap: glassTex.emissiveMap,
    color: 0xaec6dc,
    emissive: new THREE.Color(0xffe0b2),
    emissiveIntensity: 0.68,
    roughness: 0.34,
    metalness: 0.42,
  });
  windowMaterials.push(klnGlassMat);

  const klnWarmTowerMat = new THREE.MeshStandardMaterial({
    map: heritageTex.map,
    emissiveMap: heritageTex.emissiveMap,
    color: 0xc9c6be,
    emissive: new THREE.Color(0xffd79e),
    emissiveIntensity: 0.62,
    roughness: 0.54,
    metalness: 0.18,
  });
  windowMaterials.push(klnWarmTowerMat);

  const whiteArchMat = new THREE.MeshStandardMaterial({ color: 0xe7ebf0, roughness: 0.42, metalness: 0.22 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xdccbb4, roughness: 0.62, metalness: 0.08 });
  const redBrickMat = new THREE.MeshStandardMaterial({ color: 0x8f3f30, roughness: 0.78, metalness: 0.05 });
  const copperSpireMat = new THREE.MeshStandardMaterial({ color: 0x457d6c, roughness: 0.48, metalness: 0.44 });
  const champagneGlassMat = new THREE.MeshStandardMaterial({
    map: glassTex.map,
    emissiveMap: glassTex.emissiveMap,
    color: 0xbda892,
    emissive: new THREE.Color(0xffd08a),
    emissiveIntensity: 0.75,
    roughness: 0.28,
    metalness: 0.56,
  });
  windowMaterials.push(champagneGlassMat);

  const terracottaMat = new THREE.MeshStandardMaterial({
    map: heritageTex.map,
    emissiveMap: heritageTex.emissiveMap,
    color: 0x8f4e45,
    emissive: new THREE.Color(0xffc98e),
    emissiveIntensity: 0.52,
    roughness: 0.52,
    metalness: 0.22,
  });
  windowMaterials.push(terracottaMat);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b5c,
    emissive: 0xff2244,
    emissiveIntensity: 3.0,
  });

  const warmPromenadeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b3,
    emissive: 0xffbf66,
    emissiveIntensity: 1.05,
    roughness: 0.3,
  });
  neonMaterials.push(warmPromenadeGlowMat);

  const addBeacon = (x: number, y: number, z: number, r = 2.6) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), beaconMat);
    m.position.set(x, y, z);
    group.add(m);
    beacons.push(m);
  };

  // =========================================================================
  // 1. REAL KOWLOON PENINSULA & TSIM SHA TSUI CAPE COASTLINE + WEST KOWLOON ART PARK
  // =========================================================================
  const klnCoastPts: [number, number][] = [
    [-2600, -2450],
    [-1250, -2300],
    [-580, -2170], // West Kowloon Cultural District / Palace Museum
    [-80, -2065],  // M+ Waterfront Promenade
    [260, -2050],
    [540, -1820],  // Yau Ma Tei / Jordan curve
    [740, -1470],  // Ocean Terminal / Harbour City
    [1040, -1250], // TST Star Ferry & Clock Tower Cape!
    [1345, -1235], // HK Museum of Art & Avenue of Stars
    [1695, -1330], // K11 MUSEA / Victoria Dockside
    [2080, -1530], // Hung Hom Bay
    [2950, -1420], // Whampoa / Kai Tak approach
    [3400, -3400],
    [-2600, -3400],
  ];
  const klnLandMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.88, metalness: 0.06 });
  group.add(buildCoastalLandmass(klnCoastPts, 1.4, -5.0, klnLandMat));

  // West Kowloon Art Park lush green coastal lawn right in front of M+ & ICC!
  const artParkMat = new THREE.MeshStandardMaterial({ color: 0x274c39, roughness: 0.9 });
  foliageMaterials.push(artParkMat);
  const artParkPts: [number, number][] = [
    [-560, -2160],
    [-40, -2072],
    [180, -2065],
    [140, -2260],
    [-520, -2310],
  ];
  group.add(buildCoastalLandmass(artParkPts, 1.7, 1.0, artParkMat));

  // Warm TST Avenue of Stars & West Kowloon Waterfront Promenade light strip along the true shoreline!
  const shorelinePts = klnCoastPts.slice(2, 11);
  for (let i = 0; i < shorelinePts.length - 1; i++) {
    const [x0, z0] = shorelinePts[i];
    const [x1, z1] = shorelinePts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, len), warmPromenadeGlowMat);
    seg.position.set((x0 + x1) * 0.5, 2.3, (z0 + z1) * 0.5);
    seg.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    group.add(seg);
  }

  // =========================================================================
  // 2. REAL OPENSTREETMAP KOWLOON SKYLINE (PHOTOREALISTIC TEXTURED — ZERO FAKE HARBOUR CUBES!)
  // =========================================================================
  // Exclude footprints occupied by our bespoke hero landmarks so zero overlap occurs
  const heroExclusions: [number, number, number][] = [
    [103, -2360, 75],   // ICC
    [185, -2494, 58],   // Cullinan
    [350, -2605, 58],   // The Arch
    [1658, -1380, 70],  // Rosewood / K11
    [1494, -1703, 55],  // The Masterpiece
    [1154, -1291, 70],  // HK Cultural Centre
  ];

  const lowBlocks: [number, number, number, number, number][] = [];
  const midTowers: [number, number, number, number, number][] = [];
  const tallTowers: [number, number, number, number, number][] = [];

  // Task E10: Strict point-in-polygon coastal check so zero Kowloon background buildings ever float in Victoria Harbour!
  const isOnKowloonLand = (px: number, pz: number) => {
    let inside = false;
    for (let i = 0, j = klnCoastPts.length - 1; i < klnCoastPts.length; j = i++) {
      const xi = klnCoastPts[i][0], zi = klnCoastPts[i][1];
      const xj = klnCoastPts[j][0], zj = klnCoastPts[j][1];
      if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi) {
        inside = !inside;
      }
    }
    return inside;
  };

  for (let i = 1; i < KOWLOON_BUILDINGS.length; i++) {
    const [bx, bz, bw, bh, bd] = KOWLOON_BUILDINGS[i];
    if (heroExclusions.some(([hx, hz, hr]) => Math.hypot(bx - hx, bz - hz) < hr)) continue;
    if (!isOnKowloonLand(bx, bz)) continue;
    if (bh >= 155) tallTowers.push([bx, bz, bw, bh, bd]);
    else if (bh >= 78) midTowers.push([bx, bz, bw, bh, bd]);
    else lowBlocks.push([bx, bz, bw, bh, bd]);
  }

  // Add subtle authentic TST mid-rise / Tsim Sha Tsui East & Jordan residential fill strictly ON LAND behind TST cape!
  for (let i = 0; i < 64; i++) {
    const t = i / 63;
    const x = 680 + t * 1450 + Math.sin(i * 13.7) * 32;
    const zMin = x < 1050 ? -1520 : x < 1680 ? -1410 : -1620;
    const z = zMin - 110 - (i % 6) * 95 - Math.abs(Math.cos(i * 7.3)) * 65;
    const w = 32 + (i % 4) * 9;
    const d = 28 + ((i * 3) % 4) * 8;
    const h = 52 + ((i * 23) % 72) + (i % 7 === 0 ? 48 : 0);
    if (heroExclusions.some(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) < hr)) continue;
    if (!isOnKowloonLand(x, z)) continue;
    if (h >= 155) tallTowers.push([x, z, w, h, d]);
    else if (h >= 78) midTowers.push([x, z, w, h, d]);
    else lowBlocks.push([x, z, w, h, d]);
  }

  // Build height-tiered BoxGeometries with true-scale architectural floor UV repeats (zero giant stretched windows!)
  const makeScaledBoxGeo = (uRep: number, vRep: number) => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uRep, uv.getY(i) * vRep);
    }
    uv.needsUpdate = true;
    return g;
  };

  const populateInstancedSkyline = (
    list: [number, number, number, number, number][],
    mat: THREE.Material,
    hueBase: number,
    uRep: number,
    vRep: number
  ) => {
    if (list.length === 0) return;
    const inst = new THREE.InstancedMesh(makeScaledBoxGeo(uRep, vRep), mat, list.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    list.forEach(([x, z, w, h, d], idx) => {
      const kh = Math.max(24, h);
      dummy.position.set(x, kh * 0.5, z);
      dummy.scale.set(Math.min(76, w), kh, Math.min(76, d));
      dummy.rotation.set(0, 0.08 * Math.sin(idx * 1.7), 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      col.setHSL(hueBase + ((idx % 5) - 2) * 0.015, 0.12, 0.68 + (idx % 4) * 0.06);
      inst.setColorAt(idx, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  };

  populateInstancedSkyline(tallTowers, klnGlassMat, 0.57, 1.5, 4.2);
  populateInstancedSkyline(midTowers, klnGlassMat, 0.56, 1.2, 2.3);
  populateInstancedSkyline(lowBlocks, klnWarmTowerMat, 0.09, 1.2, 1.3);

  // =========================================================================
  // 3. SCULPTED ICONIC WEST KOWLOON LANDMARKS (ICC, M+, PALACE MUSEUM, THE ARCH, CULLINAN)
  // =========================================================================

  // 3A. ICC — International Commerce Centre (環球貿易廣場 484m at real x=103, z=-2360)
  {
    const icc = new THREE.Group();
    icc.position.set(103, 0, -2360);
    group.add(icc);

    const iccMat = new THREE.MeshStandardMaterial({
      map: glassTex.map,
      emissiveMap: glassTex.emissiveMap,
      color: 0x9fc2de,
      emissive: new THREE.Color(0xbce8ff),
      emissiveIntensity: 0.92,
      roughness: 0.22,
      metalness: 0.62,
    });
    windowMaterials.push(iccMat);

    // Flared skirt base + chamfered octagonal tapered shaft (authentic KPF silhouette!)
    const baseSkirt = new THREE.Mesh(new THREE.CylinderGeometry(46, 56, 48, 8), iccMat);
    baseSkirt.rotation.y = Math.PI / 8;
    baseSkirt.position.y = 24;
    icc.add(baseSkirt);

    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(41, 46, 220, 8), iccMat);
    lowerShaft.rotation.y = Math.PI / 8;
    lowerShaft.position.y = 158;
    icc.add(lowerShaft);

    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(35, 41, 214, 8), iccMat);
    upperShaft.rotation.y = Math.PI / 8;
    upperShaft.position.y = 375;
    icc.add(upperShaft);

    // Subtle iconic ICC south-facing harbour LED louver light-show facade (architectural horizontal bands, never flat solid blue!)
    const iccLedCanvas = document.createElement('canvas');
    iccLedCanvas.width = 128;
    iccLedCanvas.height = 512;
    const lctx = iccLedCanvas.getContext('2d')!;
    lctx.clearRect(0, 0, 128, 512);
    for (let row = 0; row < 64; row++) {
      const frac = row / 64;
      const alpha = 0.25 + 0.55 * Math.sin(frac * Math.PI);
      lctx.fillStyle = row % 3 === 0 ? `rgba(110, 212, 255, ${alpha})` : `rgba(68, 152, 232, ${alpha * 0.72})`;
      lctx.fillRect(8, row * 8 + 2, 112, 3);
    }
    const iccLedTex = new THREE.CanvasTexture(iccLedCanvas);
    iccLedTex.colorSpace = THREE.SRGBColorSpace;
    const iccLedMat = new THREE.MeshStandardMaterial({
      map: iccLedTex,
      emissiveMap: iccLedTex,
      color: 0x8be2ff,
      emissive: 0x45b8f5,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.68,
      roughness: 0.2,
    });
    animatedScreens.push(iccLedMat);
    const iccLed = new THREE.Mesh(new THREE.PlaneGeometry(52, 330), iccLedMat);
    iccLed.position.set(0, 265, 41.2);
    icc.add(iccLed);

    // Luminous Sky100 observation band (393m, Task E08) + crown ring + twin aviation beacons at 484m
    const sky100Ring = new THREE.Mesh(
      new THREE.CylinderGeometry(37.4, 37.9, 6.2, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfff5db,
        emissive: 0xffcf77,
        emissiveIntensity: 1.35,
      })
    );
    sky100Ring.rotation.y = Math.PI / 8;
    sky100Ring.position.y = 393;
    icc.add(sky100Ring);

    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xe6f8ff,
      emissive: 0x70e4ff,
      emissiveIntensity: 1.6,
    });
    neonMaterials.push(crownMat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(35.8, 36.2, 5.5, 8), crownMat);
    crown.rotation.y = Math.PI / 8;
    crown.position.y = 482;
    icc.add(crown);

    // Task E08: ELEMENTS (圓方) expansive West Kowloon station podium linking ICC, Cullinan & The Arch
    const elementsPodium = new THREE.Mesh(new THREE.BoxGeometry(360, 26, 290), warmStoneMat);
    elementsPodium.position.set(115, 13, -120);
    icc.add(elementsPodium);

    addBeacon(103 - 22, 488, -2360, 3.0);
    addBeacon(103 + 22, 488, -2360, 3.0);
  }

  // 3B. M+ Museum (M+ 博物館 — iconic inverted-T LED screen slab on West Kowloon waterfront at x=-10, z=-2093)
  {
    const mplus = new THREE.Group();
    mplus.position.set(-10, 1.4, -2093);
    group.add(mplus);

    const mStoneMat = new THREE.MeshStandardMaterial({ color: 0xcfd3d1, roughness: 0.72, metalness: 0.08 });
    const mDarkTileMat = new THREE.MeshStandardMaterial({ color: 0x263532, roughness: 0.56, metalness: 0.22 });
    const podium = new THREE.Mesh(new THREE.BoxGeometry(156, 18, 54), mStoneMat);
    podium.position.y = 9;
    mplus.add(podium);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(108, 66, 16), mDarkTileMat);
    tower.position.y = 51;
    mplus.add(tower);

    // Iconic harbour-facing M+ LED media facade!
    const mTex = createHarbourRoofSign('M+', '#f4f8ff', '#6cd8ff', '#16252c');
    const mScreenMat = new THREE.MeshStandardMaterial({
      map: mTex,
      emissiveMap: mTex,
      emissive: new THREE.Color(0x9be2ff),
      emissiveIntensity: 1.1,
      roughness: 0.3,
    });
    animatedScreens.push(mScreenMat);
    const mScreen = new THREE.Mesh(new THREE.PlaneGeometry(104, 58), mScreenMat);
    mScreen.position.set(0, 51, 8.3);
    mplus.add(mScreen);
  }

  // 3C. Hong Kong Palace Museum (香港故宮文化博物館 — iconic flared golden-champagne pavilion at x=-402, z=-2171)
  {
    const palace = new THREE.Group();
    palace.position.set(-402, 1.4, -2171);
    group.add(palace);
    const goldCladMat = new THREE.MeshStandardMaterial({
      color: 0xd1b37c,
      emissive: 0x705428,
      emissiveIntensity: 0.35,
      roughness: 0.36,
      metalness: 0.52,
    });
    windowMaterials.push(goldCladMat);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(52, 36, 36, 4), goldCladMat);
    body.rotation.y = Math.PI / 4;
    body.position.y = 18;
    palace.add(body);
  }

  // 3D. The Arch (凱旋門 231m — iconic twin towers with high sky-arch at x=350, z=-2605)
  {
    const arch = new THREE.Group();
    arch.position.set(350, 0, -2605);
    group.add(arch);
    for (const sx of [-30, 30]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(28, 231, 30), klnGlassMat);
      leg.position.set(sx, 115.5, 0);
      arch.add(leg);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(88, 42, 30), klnGlassMat);
    bridge.position.set(0, 210, 0);
    arch.add(bridge);
  }

  // 3E. The Cullinan I & II (天璽 270m twin stepped towers at x=185, z=-2494)
  {
    for (const [dx, dz, h] of [
      [-26, 0, 270],
      [26, 12, 265],
    ]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(36, h, 38), champagneGlassMat);
      t.position.set(185 + dx, h * 0.5, -2494 + dz);
      group.add(t);
    }
  }

  // =========================================================================
  // 4. SCULPTED ICONIC TSIM SHA TSUI WATERFRONT LANDMARKS (RIGHT ACROSS FROM PIER 7!)
  // =========================================================================

  // 4A. Ocean Terminal & Harbour City (海運大廈 & 海港城 at x=803, z=-1447)
  {
    const hc = new THREE.Group();
    hc.position.set(803, 1.4, -1447);
    hc.rotation.y = 0.56;
    group.add(hc);

    // Cruise terminal finger pier jutting southwest into Victoria Harbour (with warm illuminated terminal windows!)
    const term = new THREE.Mesh(new THREE.BoxGeometry(38, 15, 235), klnWarmTowerMat);
    term.position.set(0, 7.5, 95);
    hc.add(term);
    const termRoof = new THREE.Mesh(new THREE.BoxGeometry(39.5, 1.8, 236), whiteArchMat);
    termRoof.position.set(0, 15.6, 95);
    hc.add(termRoof);

    // Harbour City Gateway glass slabs behind the terminal
    for (let k = 0; k < 3; k++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(42, 95 + k * 14, 52), klnGlassMat);
      slab.position.set(48 + k * 46, (95 + k * 14) * 0.5, -35);
      hc.add(slab);
    }

    const hcSignTex = createHarbourRoofSign('HARBOUR CITY 海港城', '#ffffff', '#63c5ff');
    const hcSignMat = new THREE.MeshStandardMaterial({
      map: hcSignTex,
      emissiveMap: hcSignTex,
      emissive: new THREE.Color(0x9be0ff),
      emissiveIntensity: 1.0,
    });
    neonMaterials.push(hcSignMat);
    const hcSign = new THREE.Mesh(new THREE.PlaneGeometry(52, 12), hcSignMat);
    hcSign.position.set(40, 26, 42);
    hc.add(hcSign);
  }

  // 4B. Tsim Sha Tsui Clock Tower (尖沙咀鐘樓 44m — red brick & white granite at x=1071, z=-1280)
  {
    const ct = new THREE.Group();
    ct.position.set(1071, 1.4, -1280);
    group.add(ct);

    const base = new THREE.Mesh(new THREE.BoxGeometry(11.5, 9, 11.5), warmStoneMat);
    base.position.y = 4.5;
    ct.add(base);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(9.6, 26, 9.6), redBrickMat);
    shaft.position.y = 22;
    ct.add(shaft);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.2, 11.8), warmStoneMat);
    cornice.position.y = 35.5;
    ct.add(cornice);
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(8.2, 6, 8.2), warmStoneMat);
    belfry.position.y = 39.2;
    ct.add(belfry);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 7.5, 8), copperSpireMat);
    spire.position.y = 45.8;
    ct.add(spire);

    // Glowing round white clock dial facing Central across Victoria Harbour!
    const dialMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffdf96,
      emissiveIntensity: 1.35,
    });
    neonMaterials.push(dialMat);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), dialMat);
    dial.position.set(0, 30.2, 4.95);
    ct.add(dial);
  }

  // 4C. Hong Kong Cultural Centre (香港文化中心 — unmistakable sweeping concave saddle roof at x=1154, z=-1291)
  {
    const cc = new THREE.Group();
    cc.position.set(1154, 1.4, -1291);
    cc.rotation.y = 0.08;
    group.add(cc);

    // Sculpted sweeping concave saddle-curve cross section extruded along the waterfront
    const shape = new THREE.Shape();
    shape.moveTo(-62, 0);
    shape.lineTo(-62, 34);
    shape.quadraticCurveTo(0, 14, 62, 34);
    shape.lineTo(62, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 72, bevelEnabled: false });
    geo.translate(0, 0, -36);
    const ccMesh = new THREE.Mesh(geo, warmStoneMat);
    cc.add(ccMesh);
  }

  // 4D. Hong Kong Space Museum (香港太空館 — unmistakable white geodesic egg dome at x=1308, z=-1336)
  {
    const sm = new THREE.Group();
    sm.position.set(1308, 1.4, -1336);
    group.add(sm);
    const base = new THREE.Mesh(new THREE.BoxGeometry(46, 10, 42), whiteArchMat);
    base.position.y = 5;
    sm.add(base);
    const egg = new THREE.Mesh(new THREE.SphereGeometry(22, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), whiteArchMat);
    egg.scale.set(1.22, 0.92, 1.0);
    egg.position.y = 9;
    sm.add(egg);
  }

  // 4E. Hong Kong Museum of Art (香港藝術館 — modern grey-white cantilevered gallery at x=1329, z=-1258)
  {
    const moa = new THREE.Group();
    moa.position.set(1329, 1.4, -1258);
    group.add(moa);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(64, 24, 38), whiteArchMat);
    lower.position.y = 12;
    moa.add(lower);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(58, 12, 42), klnGlassMat);
    upper.position.set(0, 30, 3);
    moa.add(upper);
  }

  // 4F. Victoria Dockside / K11 MUSEA & Rosewood Hong Kong (瑰麗酒店 284m at x=1658, z=-1380)
  {
    const vd = new THREE.Group();
    vd.position.set(1658, 1.4, -1380);
    group.add(vd);

    // Stepped luxury K11 MUSEA podium + terraced warm amber glow
    const k11Podium = new THREE.Mesh(new THREE.BoxGeometry(132, 34, 78), champagneGlassMat);
    k11Podium.position.set(-18, 17, 16);
    vd.add(k11Podium);

    // Rosewood Hong Kong 284m stepped fluted bronze-champagne tower
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(56, 155, 52), champagneGlassMat);
    r1.position.y = 77.5;
    vd.add(r1);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(46, 82, 44), champagneGlassMat);
    r2.position.y = 196;
    vd.add(r2);
    const r3 = new THREE.Mesh(new THREE.BoxGeometry(36, 47, 36), champagneGlassMat);
    r3.position.y = 260.5;
    vd.add(r3);

    const k11SignTex = createHarbourRoofSign('K11 MUSEA · VICTORIA DOCKSIDE', '#ffeec9', '#f2b862');
    const k11SignMat = new THREE.MeshStandardMaterial({
      map: k11SignTex,
      emissiveMap: k11SignTex,
      emissive: new THREE.Color(0xffc970),
      emissiveIntensity: 1.05,
    });
    neonMaterials.push(k11SignMat);
    const k11Sign = new THREE.Mesh(new THREE.PlaneGeometry(66, 14), k11SignMat);
    k11Sign.position.set(-18, 42, 56);
    vd.add(k11Sign);

    addBeacon(1658, 287, -1380, 2.5);
  }

  // 4G. The Masterpiece (名鑄 261m at x=1494, z=-1703) + Task E09: The Peninsula Hong Kong behind Cultural Centre/Space Museum
  {
    const mp = new THREE.Mesh(new THREE.BoxGeometry(44, 261, 44), klnGlassMat);
    mp.position.set(1494, 130.5, -1703);
    group.add(mp);

    // Task E09: The Peninsula Hong Kong (半島酒店 — heritage cream U-block + recessed rear office/hotel tower)
    const pen = new THREE.Group();
    pen.position.set(1210, 1.4, -1455);
    group.add(pen);
    const penWingL = new THREE.Mesh(new THREE.BoxGeometry(22, 34, 62), warmStoneMat);
    penWingL.position.set(-34, 17, 6);
    const penWingR = new THREE.Mesh(new THREE.BoxGeometry(22, 34, 62), warmStoneMat);
    penWingR.position.set(34, 17, 6);
    const penBack = new THREE.Mesh(new THREE.BoxGeometry(90, 36, 26), warmStoneMat);
    penBack.position.set(0, 18, -18);
    const penTower = new THREE.Mesh(new THREE.BoxGeometry(62, 118, 28), klnWarmTowerMat);
    penTower.position.set(0, 59, -36);
    pen.add(penWingL, penWingR, penBack, penTower);
  }

  // Task E10: Hong Kong Coliseum (紅磡體育館 — iconic inverted pyramid roof silhouette at Hung Hom x=2190, z=-1615)
  {
    const col = new THREE.Group();
    col.position.set(2190, 1.4, -1615);
    group.add(col);
    const base = new THREE.Mesh(new THREE.BoxGeometry(66, 16, 66), warmStoneMat);
    base.position.y = 8;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(58, 36, 26, 4), whiteArchMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 28;
    col.add(base, roof);
  }

  // =========================================================================
  // 5. EAST PANORAMA: WAN CHAI HARBOURFRONT (HKCEC SEABIRD WINGS, CENTRAL PLAZA 374M, HOPEWELL)
  // =========================================================================

  // 5A. Hong Kong Convention & Exhibition Centre — HKCEC (香港會議展覽中心 at x=1432, z=-134)
  {
    const hkcec = new THREE.Group();
    hkcec.position.set(1432, 0, -134);
    hkcec.rotation.y = -0.14;
    group.add(hkcec);

    // Reclamation island deck jutting out into Victoria Harbour
    const deck = new THREE.Mesh(new THREE.BoxGeometry(260, 5, 195), klnLandMat);
    deck.position.y = -1.2;
    hkcec.add(deck);

    // Glass atrium hall beneath the iconic swooping curved seabird-wing roof!
    const hall = new THREE.Mesh(new THREE.BoxGeometry(205, 32, 128), klnGlassMat);
    hall.position.y = 17;
    hkcec.add(hall);

    // 3 cascading sculptural white curved aluminum roof shells ("soaring seabird wings"!)
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      roughness: 0.36,
      metalness: 0.3,
      side: THREE.DoubleSide,
    });
    for (let tier = 0; tier < 3; tier++) {
      const w = 228 - tier * 36;
      const d = 148 - tier * 22;
      const baseH = 31 + tier * 9.5;
      const archH = 14 + tier * 3.5;
      const segs = 14;
      const wp: number[] = [];
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs, t1 = (s + 1) / segs;
        const z0 = (t0 - 0.5) * d, z1 = (t1 - 0.5) * d;
        const y0 = baseH + Math.sin(t0 * Math.PI) * archH;
        const y1 = baseH + Math.sin(t1 * Math.PI) * archH;
        wp.push(
          -w * 0.5, y0, z0, w * 0.5, y0, z0, w * 0.5, y1, z1,
          -w * 0.5, y0, z0, w * 0.5, y1, z1, -w * 0.5, y1, z1
        );
      }
      const wingGeo = new THREE.BufferGeometry();
      wingGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
      wingGeo.computeVertexNormals();
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.position.z = -tier * 10;
      hkcec.add(wing);
    }

    const hkcecSignTex = createHarbourRoofSign('HKCEC 香港會議展覽中心', '#ffffff', '#6dd5ff');
    const hkcecSignMat = new THREE.MeshStandardMaterial({
      map: hkcecSignTex,
      emissiveMap: hkcecSignTex,
      emissive: new THREE.Color(0x9be2ff),
      emissiveIntensity: 0.95,
    });
    neonMaterials.push(hkcecSignMat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(76, 15), hkcecSignMat);
    sign.position.set(-104, 24, 0);
    sign.rotation.y = -Math.PI / 2;
    hkcec.add(sign);
  }

  // 5B. Central Plaza Wan Chai (中環廣場 374m — iconic triangular prism + glowing neon spire at x=1504, z=245)
  {
    const cp = new THREE.Group();
    cp.position.set(1504, 0, 245);
    group.add(cp);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(36, 40, 272, 3), champagneGlassMat);
    shaft.position.y = 136;
    cp.add(shaft);
    const pyramid = new THREE.Mesh(new THREE.ConeGeometry(34, 58, 3), champagneGlassMat);
    pyramid.position.y = 301;
    cp.add(pyramid);
    const mastGlow = new THREE.MeshStandardMaterial({
      color: 0xffe49c,
      emissive: 0xffb84d,
      emissiveIntensity: 1.5,
    });
    neonMaterials.push(mastGlow);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.2, 48, 8), mastGlow);
    mast.position.y = 350;
    cp.add(mast);
    addBeacon(1504, 376, 245, 2.6);
  }

  // 5C. Hopewell Centre (合和中心 222m — unmistakable tall white cylinder at x=1288, z=835)
  {
    const hc = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 222, 24), whiteArchMat);
    hc.position.set(1288, 111, 835);
    group.add(hc);
  }

  // =========================================================================
  // 6. WEST PANORAMA: SHEUNG WAN (THE CENTER 346M, SHUN TAK TWIN TOWERS, STONECUTTERS BRIDGE)
  // =========================================================================

  // 6A. The Center (中環中心 346m at x=-464, z=-278)
  {
    const tc = new THREE.Group();
    tc.position.set(-464, 0, -278);
    group.add(tc);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(26, 29, 278, 8), klnGlassMat);
    body.position.y = 139;
    tc.add(body);
    const crownGlow = new THREE.MeshStandardMaterial({
      color: 0xdff6ff,
      emissive: 0x5be0ff,
      emissiveIntensity: 1.4,
    });
    neonMaterials.push(crownGlow);
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(22 - k * 5, 24 - k * 5, 8, 8), crownGlow);
      ring.position.y = 282 + k * 14;
      tc.add(ring);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 2.2, 36, 8), crownGlow);
    spire.position.y = 328;
    tc.add(spire);
    addBeacon(-464, 348, -278, 2.2);
  }

  // 6B. Shun Tak Centre (信德中心 178m — twin burgundy-terracotta HK-Macau Ferry towers at x=-762, z=-612)
  {
    const st = new THREE.Group();
    st.position.set(-762, 0, -612);
    st.rotation.y = 0.22;
    group.add(st);
    const pod = new THREE.Mesh(new THREE.BoxGeometry(118, 26, 56), warmStoneMat);
    pod.position.y = 13;
    st.add(pod);
    for (const sx of [-32, 32]) {
      const tw = new THREE.Mesh(new THREE.BoxGeometry(34, 152, 34), terracottaMat);
      tw.position.set(sx, 102, 0);
      st.add(tw);
    }
  }

  // 6C. Distant Stonecutters Bridge (昂船洲大橋 silhouette in misty far Northwest harbour!)
  {
    const br = new THREE.Group();
    br.position.set(-2350, 0, -3200);
    br.rotation.y = 0.48;
    group.add(br);
    const bridgeSteel = new THREE.MeshStandardMaterial({ color: 0xbac7d4, roughness: 0.45, metalness: 0.55 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1450, 8, 28), bridgeSteel);
    deck.position.y = 74;
    br.add(deck);
    const deckGlow = new THREE.Mesh(new THREE.BoxGeometry(1450, 2.5, 4), warmPromenadeGlowMat);
    deckGlow.position.set(0, 79, 14);
    br.add(deckGlow);
    for (const tx of [-460, 460]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 11, 298, 10), bridgeSteel);
      pylon.position.set(tx, 149, 0);
      br.add(pylon);
      addBeacon(-2350 + Math.cos(0.48) * tx, 302, -3200 - Math.sin(0.48) * tx, 2.8);
    }
  }

  // =========================================================================
  // 7. SCULPTED LAYERED 3D MOUNTAIN RANGES (LION ROCK, KOWLOON PEAK, VICTORIA PEAK + PEAK TOWER!)
  // =========================================================================
  // North Kowloon Ranges (Lion Rock 獅子山 & Kowloon Peak 飛鵝山 — layered depth, zero cardboard!)
  const klnRidgeFront = buildSculptedMountainRange(
    northProfile,
    -3250,
    9200,
    1350,
    new THREE.Color(0x2d4847),
    new THREE.Color(0x4b6a69),
    new THREE.Color(0x6e8fa3),
    1.2
  );
  group.add(klnRidgeFront);

  // Secondary misty distant New Territories range peeking behind Kowloon Peak
  const klnRidgeBack = buildSculptedMountainRange(
    northProfile.map((v, idx) => v * (0.9 + 0.28 * Math.sin(idx * 0.45))),
    -4100,
    10200,
    1400,
    new THREE.Color(0x4f6d7d),
    new THREE.Color(0x7491a3),
    new THREE.Color(0x8fabbd),
    4.7
  );
  group.add(klnRidgeBack);

  // South Victoria Peak & Mount Nicholson lush subtropical slopes behind Central!
  const peakRidge = buildSculptedMountainRange(
    southProfile,
    1580,
    6800,
    1250,
    new THREE.Color(0x1f402e),
    new THREE.Color(0x345e40),
    new THREE.Color(0x4d6b5e),
    2.9
  );
  group.add(peakRidge);

  // Iconic Wok-Shaped Peak Tower (太平山凌霄閣) glowing high on Victoria Peak!
  {
    const pt = new THREE.Group();
    pt.position.set(-640, 352, 1160);
    pt.rotation.y = 0.25;
    group.add(pt);

    const ptBase = new THREE.Mesh(new THREE.BoxGeometry(58, 22, 32), warmStoneMat);
    ptBase.position.y = 11;
    pt.add(ptBase);

    // Classic upturned crescent "wok" roof profile of Peak Tower
    const wokShape = new THREE.Shape();
    wokShape.moveTo(-42, 32);
    wokShape.quadraticCurveTo(0, 14, 42, 32);
    wokShape.lineTo(36, 40);
    wokShape.quadraticCurveTo(0, 24, -36, 40);
    wokShape.closePath();
    const wokGeo = new THREE.ExtrudeGeometry(wokShape, { depth: 36, bevelEnabled: false });
    wokGeo.translate(0, 0, -18);
    const wok = new THREE.Mesh(wokGeo, whiteArchMat);
    pt.add(wok);

    const ptGlow = new THREE.Mesh(new THREE.BoxGeometry(56, 8, 34), warmPromenadeGlowMat);
    ptGlow.position.y = 22;
    pt.add(ptGlow);
  }

  // ---- REAL-TIME ANIMATION UPDATE ----
  const update = (elapsed: number, neonStrength: number, _season: SeasonType) => {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
    beaconMat.emissiveIntensity = 1.2 + pulse * 2.8 * Math.max(0.4, neonStrength);
    const screenPulse = 0.78 + 0.22 * Math.sin(elapsed * 0.9);
    for (const sm of animatedScreens) {
      sm.emissiveIntensity = Math.max(0.18, neonStrength * 0.85 * screenPulse);
    }
  };

  return { group, update };
}
