import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ground } from './grade';
import { SeasonType } from './hkAstronomy';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * High-resolution 512x512 alpha-cutout botanical Hong Kong Banyan (細葉榕) leaf sprig cluster texture
 */
function createBanyanFoliageTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const rand = mulberry32(4207);

  // Subtle dark woody interior twigs radiating from center
  ctx.strokeStyle = '#3b2d22';
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const len = 115 + rand() * 85;
    ctx.lineWidth = 4 + rand() * 3;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.quadraticCurveTo(
      256 + Math.cos(a + 0.2) * len * 0.55,
      256 + Math.sin(a + 0.2) * len * 0.55,
      256 + Math.cos(a) * len,
      256 + Math.sin(a) * len
    );
    ctx.stroke();
  }

  // Dense layered oval banyan leaves (darker shaded core -> rich subtropical emerald -> sunlit outer tips)
  const leafCount = 260;
  for (let i = 0; i < leafCount; i++) {
    const rad = Math.pow(rand(), 0.62) * 212;
    const theta = rand() * Math.PI * 2;
    const lx = 256 + Math.cos(theta) * rad;
    const ly = 256 + Math.sin(theta) * rad;
    const angle = theta + (rand() - 0.5) * 1.1;
    const rx = 18 + rand() * 14;
    const ry = 8 + rand() * 6;

    // Color depth based on radial position (inner core shaded, outer crown catches Hong Kong sun)
    const outer = rad / 212;
    const hue = 112 + (rand() - 0.5) * 24;
    const sat = 30 + rand() * 18;
    const light = 15 + outer * 18 + rand() * 10;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle central leaf midrib highlight on larger outer leaves
    if (outer > 0.45 && i % 2 === 0) {
      ctx.strokeStyle = `hsla(${hue + 6}, ${sat + 8}%, ${light + 14}%, 0.45)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.72, 0);
      ctx.lineTo(rx * 0.72, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * High-resolution 512x512 alpha-cutout pinnate Hong Kong Royal Palm frond (大王椰子羽狀葉) texture
 */
function createPalmFrondTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Central green-olive rachis stem from bottom (y=504) to top tip (y=18)
  ctx.strokeStyle = '#4e6935';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 504);
  ctx.lineTo(256, 22);
  ctx.stroke();

  // 34 pairs of slender tapering palm leaflets fanning gracefully from stem
  const pairs = 34;
  for (let i = 0; i < pairs; i++) {
    const frac = i / (pairs - 1);
    const y = 480 - frac * 452;
    const span = Math.sin(Math.pow(frac, 0.72) * Math.PI) * 215 + 18;
    const shade = 24 + frac * 14 + (i % 3) * 3;
    for (const side of [-1, 1]) {
      ctx.fillStyle = `hsl(${104 + (i % 5) * 3}, 38%, ${shade}%)`;
      ctx.beginPath();
      ctx.moveTo(256, y);
      ctx.quadraticCurveTo(256 + side * span * 0.55, y - 16, 256 + side * span, y - 4 + frac * 18);
      ctx.quadraticCurveTo(256 + side * span * 0.52, y - 4, 256, y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Subtle organic bark texture for Banyan & Palm trunks
 */
function createBarkTexture(isPalm: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isPalm ? '#7d786e' : '#4a3f36';
  ctx.fillRect(0, 0, 128, 256);

  if (isPalm) {
    // Classic ringed grey-beige Royal Palm trunk scars
    for (let y = 0; y < 256; y += 14) {
      ctx.fillStyle = 'rgba(42, 38, 34, 0.34)';
      ctx.fillRect(0, y, 128, 3);
      ctx.fillStyle = 'rgba(220, 214, 202, 0.14)';
      ctx.fillRect(0, y + 3, 128, 2);
    }
  } else {
    // Vertical fissured Hong Kong banyan bark
    const rand = mulberry32(991);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(26, 20, 15, 0.32)' : 'rgba(130, 118, 102, 0.18)';
      ctx.fillRect(rand() * 128, rand() * 256, 2 + rand() * 5, 24 + rand() * 64);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an organic crossed-card banyan foliage canopy geometry (replaces faceted icosahedrons!)
 */
function buildBanyanCanopyClusterGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const rand = mulberry32(1337);

  // 14 overlapping tilted botanical foliage cards arranged in a natural spreading Hong Kong banyan umbrella crown
  const cardSpecs: [number, number, number, number, number, number][] = [
    [0, 1.35, 0, 3.6, 0.22, 0],
    [0, 1.35, 0, 3.6, -0.22, Math.PI / 2],
    [1.25, 0.95, 0.65, 3.0, 0.45, 0.4],
    [-1.25, 0.9, 0.72, 3.0, 0.48, -0.5],
    [0.95, 0.88, -1.15, 2.9, -0.45, 0.8],
    [-1.1, 1.0, -0.95, 3.0, -0.42, -0.9],
    [1.65, 0.35, -0.2, 2.5, 0.62, 1.3],
    [-1.6, 0.42, -0.15, 2.5, -0.58, -1.2],
    [0.15, 0.45, 1.55, 2.6, 0.65, 0.1],
    [-0.2, 0.4, -1.55, 2.6, -0.62, 3.0],
    [0.75, 1.85, 0.45, 2.5, 0.3, 1.1],
    [-0.75, 1.8, -0.45, 2.5, -0.28, -1.1],
    [0.0, 2.05, 0.0, 2.6, 0.18, 0.7],
    [0.0, 0.65, 0.0, 3.2, Math.PI * 0.44, 0.3],
  ];

  for (const [cx, cy, cz, sz, tilt, yaw] of cardSpecs) {
    const p = new THREE.PlaneGeometry(sz, sz);
    p.rotateX(tilt + (rand() - 0.5) * 0.18);
    p.rotateY(yaw + (rand() - 0.5) * 0.3);
    p.translate(cx, cy, cz);
    geos.push(p);
  }
  return mergeGeometries(geos)!;
}

/**
 * Builds a single gracefully drooping curved palm frond blade geometry
 */
function buildPalmFrondGeometry(): THREE.BufferGeometry {
  const segs = 6;
  const length = 3.25;
  const width = 1.45;
  const pos: number[] = [];
  const uv: number[] = [];

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const z0 = t0 * length;
    const z1 = t1 * length;
    // Graceful upward arch then tropical droop at tip
    const y0 = Math.sin(t0 * Math.PI * 0.78) * 0.72 - t0 * t0 * 0.55;
    const y1 = Math.sin(t1 * Math.PI * 0.78) * 0.72 - t1 * t1 * 0.55;
    const hw = width * 0.5;
    // Slight V-fold across frond width for realistic 3D sunlight catch
    const fold = 0.14;

    // Left blade half + Right blade half
    pos.push(
      0, y0, z0, -hw, y0 - fold, z0, -hw, y1 - fold, z1,
      0, y0, z0, -hw, y1 - fold, z1, 0, y1, z1,

      0, y0, z0, hw, y1 - fold, z1, hw, y0 - fold, z0,
      0, y0, z0, 0, y1, z1, hw, y1 - fold, z1
    );
    uv.push(
      0.5, t0, 0, t0, 0, t1,
      0.5, t0, 0, t1, 0.5, t1,

      0.5, t0, 1, t1, 1, t0,
      0.5, t0, 0.5, t1, 1, t1
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * Builds a complete 11-frond Royal Palm crown in 1 merged BufferGeometry for ultra-fast GPU Instancing!
 */
function buildPalmCrownGeometry(): THREE.BufferGeometry {
  const baseFrond = buildPalmFrondGeometry();
  const geos: THREE.BufferGeometry[] = [];
  // Upper ring (5 upright fronds) + Lower ring (7 gracefully drooping fronds)
  for (let i = 0; i < 5; i++) {
    const f = baseFrond.clone();
    f.rotateX(-0.34);
    f.rotateY((i / 5) * Math.PI * 2 + 0.2);
    f.translate(0, 0.25, 0);
    geos.push(f);
  }
  for (let i = 0; i < 7; i++) {
    const f = baseFrond.clone();
    f.rotateX(0.18);
    f.rotateY((i / 7) * Math.PI * 2);
    geos.push(f);
  }
  baseFrond.dispose();
  return mergeGeometries(geos)!;
}

/**
 * Builds a multi-branching sculpted Banyan trunk + limbs geometry (single merged template for instancing!)
 */
function buildBanyanTrunkGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  // Flared root buttress + main trunk
  const base = new THREE.CylinderGeometry(0.24, 0.42, 1.3, 8);
  base.translate(0, 0.65, 0);
  geos.push(base);
  const main = new THREE.CylinderGeometry(0.19, 0.26, 2.35, 8);
  main.translate(0, 2.25, 0);
  geos.push(main);

  // 4 spreading banyan scaffold limbs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.45;
    const limb = new THREE.CylinderGeometry(0.08, 0.14, 1.9, 6);
    limb.rotateZ(0.62);
    limb.rotateY(a);
    limb.translate(Math.cos(a) * 0.55, 3.65, -Math.sin(a) * 0.55);
    geos.push(limb);
  }
  return mergeGeometries(geos)!;
}

export interface HKFoliageHandles {
  group: THREE.Group;
  updateSeason: (dt: number, season: SeasonType, elapsed?: number) => void;
}

/**
 * Builds all real-botanical Hong Kong Banyan trees & Waterfront Royal Palms using GPU InstancedMesh
 * (replaces all low-poly plastic icosahedron spheres and blocky green leaf cubes!)
 */
export function buildHongKongFoliage(
  banyanCoords: [number, number, number][],
  palmCoords: [number, number, number][],
  addCollider: (x: number, z: number, w: number, d: number, angle?: number) => void
): HKFoliageHandles {
  const group = new THREE.Group();

  const banyanLeafTex = createBanyanFoliageTexture();
  const banyanLeafMat = new THREE.MeshStandardMaterial({
    map: banyanLeafTex,
    color: 0xd9e8d4,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
  });

  const palmFrondTex = createPalmFrondTexture();
  const palmLeafMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    color: 0xdcebd2,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.04,
  });

  const banyanBarkMat = new THREE.MeshStandardMaterial({
    map: createBarkTexture(false),
    color: 0xbcb3a8,
    roughness: 0.92,
  });

  const palmBarkMat = new THREE.MeshStandardMaterial({
    map: createBarkTexture(true),
    color: 0xd4cfc4,
    roughness: 0.88,
  });

  let banyanCrownRef: THREE.InstancedMesh | null = null;
  let palmCrownRef: THREE.InstancedMesh | null = null;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // 1. GPU-Instanced Hong Kong Banyan Trees (Trunks + Botanical Leaf Cluster Crowns)
  if (banyanCoords.length > 0) {
    const trunkGeo = buildBanyanTrunkGeometry();
    const crownGeo = buildBanyanCanopyClusterGeometry();

    const trunkInst = new THREE.InstancedMesh(trunkGeo, banyanBarkMat, banyanCoords.length);
    const crownInst = new THREE.InstancedMesh(crownGeo, banyanLeafMat, banyanCoords.length);
    banyanCrownRef = crownInst;
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    crownInst.castShadow = true;
    crownInst.receiveShadow = true;

    banyanCoords.forEach(([x, z, sc], idx) => {
      const y = ground(x, z);
      const yaw = (idx * 2.39996) % (Math.PI * 2);
      addCollider(x, z, 0.58 * sc, 0.58 * sc, 0);

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, y + 3.65 * sc, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sc * 1.15, sc * 1.05, sc * 1.15);
      dummy.updateMatrix();
      crownInst.setMatrixAt(idx, dummy.matrix);

      tint.setHSL(0.31 + ((idx % 5) - 2) * 0.015, 0.12, 0.88 + (idx % 3) * 0.05);
      crownInst.setColorAt(idx, tint);
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, crownInst);
  }

  // 2. GPU-Instanced Hong Kong Waterfront Royal Palms (Man Kwong St, AIA Wheel Plaza & Chater Garden!)
  if (palmCoords.length > 0) {
    const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 7.6, 10);
    palmTrunkGeo.translate(0, 3.8, 0);
    // Subtle green crownshaft collar right below the palm fronds (classic Royal Palm detail!)
    const collarGeo = new THREE.CylinderGeometry(0.17, 0.19, 1.35, 10);
    collarGeo.translate(0, 8.15, 0);
    const palmCrownGeo = buildPalmCrownGeometry();

    const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmBarkMat, palmCoords.length);
    const palmCollarMat = new THREE.MeshStandardMaterial({ color: 0x3b6334, roughness: 0.68 });
    const palmCollarInst = new THREE.InstancedMesh(collarGeo, palmCollarMat, palmCoords.length);
    const palmCrownInst = new THREE.InstancedMesh(palmCrownGeo, palmLeafMat, palmCoords.length);
    palmCrownRef = palmCrownInst;
    palmTrunkInst.castShadow = true;
    palmCrownInst.castShadow = true;

    palmCoords.forEach(([x, z, sc], idx) => {
      const y = ground(x, z);
      const yaw = (idx * 1.618) % (Math.PI * 2);
      const leanX = Math.sin(idx * 3.1) * 0.045;
      const leanZ = Math.cos(idx * 2.3) * 0.045;
      addCollider(x, z, 0.52, 0.52, 0);

      dummy.position.set(x, y, z);
      dummy.rotation.set(leanX, yaw, leanZ);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(idx, dummy.matrix);
      palmCollarInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x + leanZ * 7.8 * sc, y + 8.65 * sc, z + leanX * 7.8 * sc);
      dummy.rotation.set(leanX, yaw, leanZ);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      palmCrownInst.setMatrixAt(idx, dummy.matrix);
    });

    palmTrunkInst.instanceMatrix.needsUpdate = true;
    palmCollarInst.instanceMatrix.needsUpdate = true;
    palmCrownInst.instanceMatrix.needsUpdate = true;
    group.add(palmTrunkInst, palmCollarInst, palmCrownInst);
  }

  const seasonTints: Record<SeasonType, THREE.Color> = {
    spring: new THREE.Color('#e2f2d8'),
    summer: new THREE.Color('#cce6c5'),
    autumn: new THREE.Color('#e8d9b8'),
    winter: new THREE.Color('#cfded4'),
  };

  const updateSeason = (dt: number, season: SeasonType, elapsed = 0) => {
    const target = seasonTints[season];
    banyanLeafMat.color.lerp(target, Math.min(1, dt * 2.5));
    palmLeafMat.color.lerp(target, Math.min(1, dt * 2.5));
    // Task E11: Subtle harbour breeze sway on banyan & royal palm canopies (zero shadow flicker)
    if (banyanCrownRef) {
      banyanCrownRef.position.x = Math.sin(elapsed * 0.9) * 0.045;
      banyanCrownRef.position.z = Math.cos(elapsed * 0.72) * 0.035;
    }
    if (palmCrownRef) {
      palmCrownRef.position.x = Math.sin(elapsed * 1.35) * 0.08;
      palmCrownRef.position.z = Math.cos(elapsed * 1.1) * 0.06;
    }
  };

  return { group, updateSeason };
}
