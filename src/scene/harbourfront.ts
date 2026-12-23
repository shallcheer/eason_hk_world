import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CENTRAL_COASTLINES, CENTRAL_PIERS, Pt2 } from '../data/realCentralGIS';
import { loadPhotoFacadeTextures } from './textures';

export interface HarbourfrontHandles {
  group: THREE.Group;
  update: (elapsed: number, hourOfDay: number, neonStrength: number) => void;
}

type AddColliderFn = (x: number, z: number, w: number, d: number, angle?: number) => void;

// ========================
// CC0 POLY HAVEN PBR MATERIAL LOADER (DIFFUSE + NORMAL + ROUGHNESS, RELATIVE PATHS FOR GH PAGES)
// ========================
function loadPBRSet(
  baseName: string,
  repeatX: number,
  repeatY: number,
  opts?: {
    color?: number;
    roughness?: number;
    metalness?: number;
    normalScale?: number;
    side?: THREE.Side;
  }
): THREE.MeshStandardMaterial {
  const loader = new THREE.TextureLoader();
  const setup = (tex: THREE.Texture, isColor: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const map = setup(loader.load(`./textures/pbr/${baseName}_diff.jpg`), true);
  const normalMap = setup(loader.load(`./textures/pbr/${baseName}_nor.jpg`), false);
  const roughnessMap = setup(loader.load(`./textures/pbr/${baseName}_rough.jpg`), false);

  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(opts?.normalScale ?? 0.85, opts?.normalScale ?? 0.85),
    roughnessMap,
    color: opts?.color ?? 0xffffff,
    roughness: opts?.roughness ?? 0.85,
    metalness: opts?.metalness ?? 0.04,
    side: opts?.side ?? THREE.FrontSide,
  });
}

// ========================
// HIGH-RESOLUTION PROCEDURAL HONG KONG HERITAGE SIGNAGE & CLOCK FACE CANVASES
// ========================
function createBilingualFasciaTexture(
  zhMain: string,
  enMain: string,
  subLine: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
  starEmblem = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Deep heritage paint background with subtle vertical sheen
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#0c261f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Double gold/cream heritage border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 1000, 232);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.6;
  ctx.strokeRect(22, 22, 980, 212);
  ctx.globalAlpha = 1;

  // Optional iconic Star Ferry 5-point heritage star emblems on left & right
  if (starEmblem) {
    const drawStar = (cx: number, cy: number, r: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.42;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = borderHex;
      ctx.fill();
      ctx.restore();
    };
    drawStar(86, 128, 36);
    drawStar(938, 128, 36);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textHex;
  ctx.font = '700 66px "Noto Serif TC", "PingFang HK", "Microsoft JhengHei", serif';
  ctx.fillText(zhMain, 512, subLine ? 84 : 102, 780);

  ctx.font = '700 34px "Georgia", "Times New Roman", serif';
  ctx.fillStyle = borderHex;
  ctx.fillText(enMain, 512, subLine ? 148 : 176, 800);

  if (subLine) {
    ctx.font = '600 24px "Noto Sans TC", "PingFang HK", sans-serif';
    ctx.fillStyle = 'rgba(246, 240, 224, 0.9)';
    ctx.fillText(subLine, 512, 202, 840);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createStarFerryClockFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Warm vintage illuminated opal glass dial
  const rg = ctx.createRadialGradient(256, 256, 30, 256, 256, 248);
  rg.addColorStop(0, '#fffdf2');
  rg.addColorStop(0.76, '#f6ebd0');
  rg.addColorStop(1, '#d8c59d');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(256, 256, 248, 0, Math.PI * 2);
  ctx.fill();

  // Outer dark bronze & railway minute chapter rings
  ctx.strokeStyle = '#1d2421';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 236, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 214, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 150, 0, Math.PI * 2);
  ctx.stroke();

  // 60 minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = isHour ? 206 : 216;
    const r1 = 232;
    ctx.strokeStyle = '#181e1b';
    ctx.lineWidth = isHour ? 5.5 : 2.2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Classic Roman numerals I - XII oriented radially like the real Central Pier 7 clock tower
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#151c19';
  ctx.font = '700 42px "Times New Roman", "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  numerals.forEach((num, idx) => {
    const a = (idx / 12) * Math.PI * 2 - Math.PI / 2;
    const rx = 256 + Math.cos(a) * 182;
    const ry = 256 + Math.sin(a) * 182;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(num, 0, 0);
    ctx.restore();
  });

  // Subtle heritage crest inscription inside dial
  ctx.fillStyle = '#2a4d41';
  ctx.font = '700 18px "Georgia", serif';
  ctx.fillText('STAR FERRY', 256, 184);
  ctx.font = '600 16px "Noto Serif TC", serif';
  ctx.fillText('天星小輪 · 中環', 256, 332);

  // Center brass boss
  ctx.fillStyle = '#33291b';
  ctx.beginPath();
  ctx.arc(256, 256, 14, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createHarbourTotemTexture(titleZh: string, titleEn: string, lines: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#162029';
  ctx.fillRect(0, 0, 512, 1024);

  // Harbourfront Commission turquoise-emerald header bar
  ctx.fillStyle = '#17594a';
  ctx.fillRect(0, 0, 512, 178);
  ctx.fillStyle = '#d4aa5a';
  ctx.fillRect(0, 174, 512, 8);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8f5ec';
  ctx.font = '700 44px "Noto Sans TC", "PingFang HK", sans-serif';
  ctx.fillText(titleZh, 36, 68, 440);
  ctx.fillStyle = '#c8e6dc';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(titleEn, 36, 128, 440);

  // Directional entries
  lines.forEach((line, idx) => {
    const y = 250 + idx * 124;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(28, y - 42, 456, 98);
    ctx.fillStyle = '#f5e9ce';
    ctx.font = '600 28px "Noto Sans TC", "PingFang HK", sans-serif';
    ctx.fillText(line, 48, y + 6, 416);
  });

  // Footer
  ctx.fillStyle = '#8fa4b5';
  ctx.font = '500 20px sans-serif';
  ctx.fillText('維多利亞港海濱長廊 · VICTORIA HARBOUR', 36, 964, 440);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createFerryHullBannerTexture(nameZh: string, nameEn: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1eee4';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#154d3e';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 114, 1024, 14);

  ctx.fillStyle = '#134235';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px "Noto Serif TC", "Georgia", serif';
  ctx.fillText(`★  STAR FERRY  天星小輪  ·  ${nameZh} ${nameEn}  ★`, 512, 66, 960);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ========================
// POLYGON PRISM HELPER FOR EXACT OSM PIER DECKS & SEAWALL
// ========================
function signedArea2D(pts: Pt2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a * 0.5;
}

function normalizeCCW(pts: Pt2[]): Pt2[] {
  return signedArea2D(pts) > 0 ? [...pts].reverse() : pts;
}

function buildTexturedPierDeckAndWalls(
  rawPts: Pt2[],
  yBottom: number,
  yTop: number,
  topMat: THREE.Material,
  wallMat: THREE.Material,
  wetMat: THREE.Material,
  uvTopScale = 5.5
): THREE.Group {
  const grp = new THREE.Group();
  const pts = normalizeCCW(rawPts);
  if (pts.length < 3) return grp;

  // 1. Top surface (granite/stone pier deck)
  const contour = pts.map(([x, z]) => new THREE.Vector2(x, -z));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const topPos: number[] = [];
  const topNorm: number[] = [];
  const topUv: number[] = [];
  for (const [a, b, c] of tris) {
    const pa = pts[a], pb = pts[b], pc = pts[c];
    topPos.push(pa[0], yTop, pa[1], pb[0], yTop, pb[1], pc[0], yTop, pc[1]);
    topNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    topUv.push(
      pa[0] / uvTopScale, pa[1] / uvTopScale,
      pb[0] / uvTopScale, pb[1] / uvTopScale,
      pc[0] / uvTopScale, pc[1] / uvTopScale
    );
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
  topGeo.setAttribute('normal', new THREE.Float32BufferAttribute(topNorm, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUv, 2));
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.receiveShadow = true;
  grp.add(topMesh);

  // 2. Vertical marine concrete walls + dark tidal wet-band near water (-0.95 to -0.32)
  const wallPos: number[] = [];
  const wallNorm: number[] = [];
  const wallUv: number[] = [];
  const wetPos: number[] = [];
  const wetNorm: number[] = [];
  let perim = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) continue;
    const nx = -dz / len, nz = dx / len;
    const u0 = perim / 5.0, u1 = (perim + len) / 5.0;
    perim += len;

    wallPos.push(
      x0, yBottom, z0, x1, yBottom, z1, x1, yTop, z1,
      x0, yBottom, z0, x1, yTop, z1, x0, yTop, z0
    );
    for (let k = 0; k < 6; k++) wallNorm.push(nx, 0, nz);
    wallUv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);

    // Subtle slightly offset dark wet tidal stain band along the sea level (-0.92m to -0.30m)
    const ox = nx * 0.03, oz = nz * 0.03;
    wetPos.push(
      x0 + ox, -0.95, z0 + oz, x1 + ox, -0.95, z1 + oz, x1 + ox, -0.32, z1 + oz,
      x0 + ox, -0.95, z0 + oz, x1 + ox, -0.32, z1 + oz, x0 + ox, -0.32, z0 + oz
    );
    for (let k = 0; k < 6; k++) wetNorm.push(nx, 0, nz);
  }
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wallNorm, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
  grp.add(new THREE.Mesh(wallGeo, wallMat));

  const wetGeo = new THREE.BufferGeometry();
  wetGeo.setAttribute('position', new THREE.Float32BufferAttribute(wetPos, 3));
  wetGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wetNorm, 3));
  grp.add(new THREE.Mesh(wetGeo, wetMat));

  return grp;
}

// ========================
// MAIN CENTRAL HARBOURFRONT BUILDER
// ========================
export function buildCentralHarbourfront(
  neonMaterials: THREE.MeshStandardMaterial[],
  windowMaterials: THREE.MeshStandardMaterial[],
  roadMaterials: THREE.MeshStandardMaterial[],
  lampLights: THREE.PointLight[],
  addCollider: AddColliderFn
): HarbourfrontHandles {
  const group = new THREE.Group();

  // ---- 1. SHARED CC0 POLY HAVEN PBR MATERIALS ----
  const granitePromenadeMat = loadPBRSet('granite_promenade', 1, 1, {
    color: 0xe8e7e2,
    roughness: 0.78,
    metalness: 0.05,
    normalScale: 0.75,
  });
  roadMaterials.push(granitePromenadeMat);

  const graniteCopingMat = loadPBRSet('granite_promenade', 2, 1, {
    color: 0xc9cac6,
    roughness: 0.66,
    metalness: 0.06,
    normalScale: 0.8,
  });

  const seawallConcreteMat = loadPBRSet('seawall_concrete', 1, 1, {
    color: 0x9b9e9c,
    roughness: 0.92,
    metalness: 0.02,
    normalScale: 1.1,
  });

  const wetTideMat = new THREE.MeshStandardMaterial({
    color: 0x1b2b27,
    roughness: 0.28,
    metalness: 0.14,
  });

  const pierTimberMat = loadPBRSet('pier_timber', 2, 14, {
    color: 0xb99474,
    roughness: 0.74,
    metalness: 0.04,
    normalScale: 0.95,
  });

  const benchTimberMat = loadPBRSet('pier_timber', 1, 1, {
    color: 0x9e7452,
    roughness: 0.68,
    metalness: 0.05,
    normalScale: 0.8,
  });

  const heritagePlasterMat = loadPBRSet('heritage_plaster', 2, 2, {
    color: 0xf1e8d6,
    roughness: 0.84,
    metalness: 0.02,
    normalScale: 0.75,
  });

  const heritageGreenRoofMat = loadPBRSet('pier_roof', 6, 2, {
    color: 0x265e4d,
    roughness: 0.62,
    metalness: 0.2,
    normalScale: 1.0,
    side: THREE.DoubleSide,
  });

  const heritageGreenTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1a493c,
    roughness: 0.48,
    metalness: 0.25,
  });

  const copperPatinaMat = new THREE.MeshStandardMaterial({
    color: 0x457c6b,
    roughness: 0.52,
    metalness: 0.42,
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x352e27,
    roughness: 0.42,
    metalness: 0.64,
  });

  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7de,
    roughness: 0.28,
    metalness: 0.84,
  });

  const charcoalSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262d35,
    roughness: 0.45,
    metalness: 0.65,
  });

  const whiteCanopySteelMat = new THREE.MeshStandardMaterial({
    color: 0xf3f5f7,
    roughness: 0.34,
    metalness: 0.38,
  });

  const canopyGlassMat = new THREE.MeshStandardMaterial({
    color: 0xd8eef7,
    emissive: 0x264452,
    emissiveIntensity: 0.18,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
  });

  const rubberFenderMat = new THREE.MeshStandardMaterial({
    color: 0x181a1d,
    roughness: 0.9,
    metalness: 0.04,
  });

  const hazardYellowMat = new THREE.MeshStandardMaterial({
    color: 0xdba82e,
    roughness: 0.65,
    metalness: 0.05,
  });

  const lifebuoyRedMat = new THREE.MeshStandardMaterial({
    color: 0xc92c25,
    roughness: 0.42,
    metalness: 0.08,
  });

  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cf,
    emissive: 0xffcb78,
    emissiveIntensity: 1.3,
    roughness: 0.25,
  });
  neonMaterials.push(warmGlowMat);

  // Bespoke photorealistic orthographic Pier 7 & Pier 8 facade textures (with matched warm window emissives!)
  const pier7Pair = loadPhotoFacadeTextures('./textures/hk_pier7_facade.jpg', 96, THREE.RepeatWrapping, 0.0, 0.0);
  const pier7FacadeMat = new THREE.MeshStandardMaterial({
    map: pier7Pair.map,
    emissiveMap: pier7Pair.emissiveMap,
    color: 0xf5efe4,
    emissive: new THREE.Color(0xffd794),
    emissiveIntensity: 0.85,
    roughness: 0.58,
    metalness: 0.08,
  });
  windowMaterials.push(pier7FacadeMat);

  const pier8Pair = loadPhotoFacadeTextures('./textures/hk_pier8_museum_facade.jpg', 98, THREE.RepeatWrapping, 0.0, 0.0);
  const pier8FacadeMat = new THREE.MeshStandardMaterial({
    map: pier8Pair.map,
    emissiveMap: pier8Pair.emissiveMap,
    color: 0xf2f4f6,
    emissive: new THREE.Color(0xffdfa8),
    emissiveIntensity: 0.85,
    roughness: 0.46,
    metalness: 0.14,
  });
  windowMaterials.push(pier8FacadeMat);

  // Helper: create a wall box with proper tiling UV scale on its 4 vertical faces
  const makeTiledFacadeMesh = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    uTileMeters: number
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    // BoxGeometry faces: 0:+X(d×h), 1:-X(d×h), 2:+Y, 3:-Y, 4:+Z(w×h), 5:-Z(w×h)
    const setFaceU = (faceIdx: number, span: number) => {
      const rep = Math.max(1, Math.round(span / uTileMeters));
      for (let i = 0; i < 4; i++) {
        const idx = faceIdx * 4 + i;
        uv.setX(idx, uv.getX(idx) * rep);
      }
    };
    setFaceU(0, d);
    setFaceU(1, d);
    setFaceU(4, w);
    setFaceU(5, w);
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Helper: create a pitched hipped heritage roof prism (auto-orients ridge along longer axis + solid soffit underside!)
  const makeHippedRoof = (w: number, l: number, rise: number, overhang = 0.9): THREE.Group => {
    const rg = new THREE.Group();
    const swapAxes = w > l;
    const rw = (swapAxes ? l : w) * 0.5 + overhang;
    const rl = (swapAxes ? w : l) * 0.5 + overhang;
    const ridgeL = Math.max(1.2, rl - rw * 0.78);
    const ridgeW = 0.22;

    const inner = new THREE.Group();
    if (swapAxes) inner.rotation.y = Math.PI / 2;
    rg.add(inner);

    // Solid dark pine-green eaves soffit slab so zero sky ever leaks under the overhanging roof!
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(rw * 2, 0.28, rl * 2), heritageGreenTrimMat);
    soffit.position.y = 0.08;
    inner.add(soffit);

    const v: number[] = [];
    const uv: number[] = [];
    const pushQuad = (a: number[], b: number[], c: number[], d: number[], uSpan: number, vSpan: number) => {
      v.push(...a, ...b, ...c, ...a, ...c, ...d);
      uv.push(0, 0, uSpan, 0, uSpan, vSpan, 0, 0, uSpan, vSpan, 0, vSpan);
    };
    const bl = [-rw, 0.2, rl], br = [rw, 0.2, rl], tr = [rw, 0.2, -rl], tl = [-rw, 0.2, -rl];
    const rbl = [-ridgeW, rise, ridgeL], rbr = [ridgeW, rise, ridgeL];
    const rtr = [ridgeW, rise, -ridgeL], rtl = [-ridgeW, rise, -ridgeL];

    const uL = (rl * 2) / 5;
    const uW = (rw * 2) / 5;
    pushQuad(tl, bl, rbl, rtl, uL, 1.6); // West (-X) slope
    pushQuad(br, tr, rtr, rbr, uL, 1.6); // East (+X) slope
    pushQuad(bl, br, rbr, rbl, uW, 1.6); // South (+Z) hip
    pushQuad(tr, tl, rtl, rtr, uW, 1.6); // North (-Z) hip
    pushQuad(rbl, rbr, rtr, rtl, 0.5, 1); // Top ridge cap

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, heritageGreenRoofMat);
    m.castShadow = true;
    m.receiveShadow = true;
    inner.add(m);
    return rg;
  };

  // Helper: mount a glowing bilingual signboard on a flat backing frame
  const makeSignboard = (
    w: number,
    h: number,
    tex: THREE.CanvasTexture,
    frameMat: THREE.Material = darkBronzeMat
  ): THREE.Group => {
    const sg = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.14, 0.16), frameMat);
    sg.add(back);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffe8c2),
      emissiveIntensity: 0.78,
      roughness: 0.32,
      metalness: 0.08,
    });
    neonMaterials.push(faceMat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
    face.position.z = 0.088;
    sg.add(face);
    return sg;
  };

  // Helper: marine edge props (rubber D-fender + cast-iron twin bollard)
  const addMarineFendersAndBollards = (
    parent: THREE.Group,
    edgeX: number,
    zStart: number,
    zEnd: number,
    outwardSign: number,
    step = 9.5
  ) => {
    const dir = zEnd > zStart ? 1 : -1;
    const total = Math.abs(zEnd - zStart);
    const count = Math.max(2, Math.floor(total / step));
    for (let i = 0; i <= count; i++) {
      const lz = zStart + dir * (i / count) * total;
      // Heavy black marine rubber D-fender on vertical seawall face
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 2.2), rubberFenderMat);
      fender.position.set(edgeX + outwardSign * 0.2, -0.25, lz);
      parent.add(fender);

      // Cast-iron mooring bollard on pier apron edge
      if (i % 2 === 0) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.14, 10), charcoalSteelMat);
        base.position.set(edgeX - outwardSign * 0.55, 0.27, lz);
        parent.add(base);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.44, 10), charcoalSteelMat);
        post.position.set(edgeX - outwardSign * 0.55, 0.54, lz);
        parent.add(post);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.1, 10), charcoalSteelMat);
        cap.position.set(edgeX - outwardSign * 0.55, 0.78, lz);
        parent.add(cap);
      }
    }
    // Yellow-black marine coping warning stripe along pier edge
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, total), hazardYellowMat);
    stripe.position.set(edgeX - outwardSign * 0.16, 0.22, (zStart + zEnd) * 0.5);
    parent.add(stripe);
  };

  // Helper: authentic Hong Kong waterfront lifebuoy station
  const makeLifebuoyStation = (): THREE.Group => {
    const lg = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.08), stainlessMat);
    post.position.y = 0.67;
    lg.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.18), lifebuoyRedMat);
    box.position.set(0, 1.02, 0.06);
    lg.add(box);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.065, 8, 20), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.45 }));
    ring.position.set(0, 1.02, 0.16);
    lg.add(ring);
    // 4 orange bands around lifebuoy
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), lifebuoyRedMat);
      band.position.set(Math.cos(a) * 0.26, 1.02 + Math.sin(a) * 0.26, 0.16);
      lg.add(band);
    }
    return lg;
  };

  // ---- 2. ALL 4 REAL OSM PIER DECKS WITH POLY HAVEN GRANITE + SEAWALL CONCRETE + TIDAL LINE ----
  for (const pier of CENTRAL_PIERS) {
    group.add(
      buildTexturedPierDeckAndWalls(
        pier.pts,
        -3.8,
        0.2,
        granitePromenadeMat,
        seawallConcreteMat,
        wetTideMat,
        5.0
      )
    );
  }

  // ---- 3. CENTRAL STAR FERRY PIER (PIER 7 — 中環天星碼頭) + LIVE HK TIME CLOCK TOWER + MOORED FERRY ----
  const clockHandPivots: { hour: THREE.Object3D; minute: THREE.Object3D }[] = [];
  let mooredFerryGroup: THREE.Group | null = null;
  let mooredFerryBaseY = -0.78;

  {
    const pier7 = new THREE.Group();
    pier7.position.set(207.7, 0, -544.7);
    pier7.rotation.y = -0.39;
    group.add(pier7);

    // Exact building collider matching the terminal core (leaves 2.8m walkable harbour apron on sides & tip!)
    addCollider(207.7, -544.7, 21.8, 60.2, -0.39);

    const bw = 21.4;
    const bl = 59.6;
    const bh = 10.6;

    // Photorealistic Edwardian Revival 2-storey colonnaded facade
    const mainBody = makeTiledFacadeMesh(bw, bh, bl, pier7FacadeMat, 11.8);
    mainBody.position.set(0, 0.2 + bh * 0.5, 0);
    pier7.add(mainBody);

    // Sculpted 3D Poly Haven heritage plaster classical cornice belts, plinth & pilasters
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.65, bl + 0.5), graniteCopingMat);
    plinth.position.set(0, 0.52, 0);
    pier7.add(plinth);

    const midCornice = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.72, 0.42, bl + 0.72), heritagePlasterMat);
    midCornice.position.set(0, 5.45, 0);
    pier7.add(midCornice);

    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.0, 0.52, bl + 1.0), heritagePlasterMat);
    topCornice.position.set(0, 10.72, 0);
    pier7.add(topCornice);

    const fasciaBand = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.34, 0.96, bl + 0.34), heritageGreenTrimMat);
    fasciaBand.position.set(0, 4.78, 0);
    pier7.add(fasciaBand);

    // Rhythmic classical plaster pilasters along both harbour sides & ends
    const pilasterGeos: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      for (let z = -29; z <= 29; z += 5.8) {
        const p = new THREE.BoxGeometry(0.45, bh, 0.72);
        p.translate(sx * (bw * 0.5 + 0.14), 0.2 + bh * 0.5, z);
        pilasterGeos.push(p);
      }
    }
    for (const sz of [-1, 1]) {
      for (let x = -10; x <= 10; x += 5) {
        const p = new THREE.BoxGeometry(0.72, bh, 0.45);
        p.translate(x, 0.2 + bh * 0.5, sz * (bl * 0.5 + 0.14));
        pilasterGeos.push(p);
      }
    }
    const mergedPilasters = mergeGeometries(pilasterGeos);
    if (mergedPilasters) {
      const pilMesh = new THREE.Mesh(mergedPilasters, heritagePlasterMat);
      pilMesh.castShadow = true;
      pier7.add(pilMesh);
    }

    // Authentic deep pine-green hipped tiled roof + ventilated heritage clerestory lantern
    const roof = makeHippedRoof(bw, bl, 4.1, 1.15);
    roof.position.set(0, 10.95, 0);
    pier7.add(roof);

    const lantern = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 34), heritagePlasterMat);
    lantern.position.set(0, 14.3, -4);
    pier7.add(lantern);
    const lanternRoof = makeHippedRoof(4.4, 34, 1.1, 0.45);
    lanternRoof.position.set(0, 14.88, -4);
    pier7.add(lanternRoof);
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 34.8), copperPatinaMat);
    ridgeCap.position.set(0, 16.02, -4);
    pier7.add(ridgeCap);

    // Landward Entrance Forecourt Canopy & Warm Illuminated Turnstile Concourse Arch
    const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.34, 4.6), heritageGreenTrimMat);
    entranceCanopy.position.set(0, 4.65, bl * 0.5 + 2.2);
    pier7.add(entranceCanopy);
    for (const ex of [-6.2, -2.2, 2.2, 6.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.45, 10), heritageGreenTrimMat);
      col.position.set(ex, 2.42, bl * 0.5 + 4.1);
      pier7.add(col);
    }
    // Recessed architectural ticket/turnstile concourse interior (Task E02: open passageways, ticket window & upper/lower deck split!)
    const lobbyBackMat = new THREE.MeshStandardMaterial({
      color: 0x263236,
      emissive: 0xc89a56,
      emissiveIntensity: 0.28,
      roughness: 0.65,
    });
    windowMaterials.push(lobbyBackMat);
    const lobbyBack = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 3.85), lobbyBackMat);
    lobbyBack.position.set(0, 2.22, bl * 0.5 + 0.08);
    pier7.add(lobbyBack);
    // Open upper/lower concourse portals flanking the central ticket office (replaces solid brown wall feel)
    const portalVoidMat = new THREE.MeshStandardMaterial({ color: 0x0f181c, roughness: 0.85 });
    for (const px of [-3.8, 3.8]) {
      const openArch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.1, 0.24), portalVoidMat);
      openArch.position.set(px, 1.75, bl * 0.5 + 0.12);
      pier7.add(openArch);
      const archFrame = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.18, 0.32), heritageGreenTrimMat);
      archFrame.position.set(px, 3.35, bl * 0.5 + 0.16);
      pier7.add(archFrame);
    }
    // Central Heritage Ticket Booth & Upper/Lower Deck Directional Plaques (Task E02)
    const ticketBooth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.55, 1.1), heritageGreenTrimMat);
    ticketBooth.position.set(0, 1.48, bl * 0.5 + 0.48);
    pier7.add(ticketBooth);
    const ticketGlass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 0.08), canopyGlassMat);
    ticketGlass.position.set(0, 1.85, bl * 0.5 + 1.05);
    pier7.add(ticketGlass);
    const deckSplitTex = createBilingualFasciaTexture(
      '← 下層候船室 LOWER DECK   |   上層登船梯級 UPPER DECK →',
      'TICKETS & OCTOPUS GATES · TO TSIM SHA TSUI',
      '關閘可由此返回民光街 · RETURN TO MAN KWONG ST',
      '#133d32',
      '#e5c47b',
      '#fff9eb',
      false
    );
    const deckSplitSign = makeSignboard(10.6, 1.05, deckSplitTex, darkBronzeMat);
    deckSplitSign.position.set(0, 3.85, bl * 0.5 + 0.34);
    pier7.add(deckSplitSign);
    // Warm architectural ceiling strip lights under the entrance canopy + dark bronze glass door mullions
    const canopyStrip = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.08, 0.22), warmGlowMat);
    canopyStrip.position.set(0, 4.44, bl * 0.5 + 2.2);
    pier7.add(canopyStrip);
    for (let mx = -5.5; mx <= 5.5; mx += 2.2) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.85, 0.14), darkBronzeMat);
      mullion.position.set(mx, 2.22, bl * 0.5 + 0.14);
      pier7.add(mullion);
    }
    // Classic green-and-silver Star Ferry Octopus turnstile gates across both concourse portals
    for (let tx = -4.8; tx <= 4.8; tx += 1.2) {
      if (Math.abs(tx) < 1.1) continue; // leave central ticket booth window unobstructed
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.72), heritageGreenTrimMat);
      gate.position.set(tx, 0.74, bl * 0.5 + 1.15);
      pier7.add(gate);
      const readerPad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.18), hazardYellowMat);
      readerPad.position.set(tx, 1.28, bl * 0.5 + 1.38);
      pier7.add(readerPad);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.055), stainlessMat);
      bar.position.set(tx + 0.34, 0.92, bl * 0.5 + 1.15);
      pier7.add(bar);
    }

    // Crisp Bilingual Heritage Signage (Landward front, East side, West side, Seaward tip)
    const mainSignTex = createBilingualFasciaTexture(
      '天星小輪  中環七號碼頭',
      'STAR FERRY  ·  CENTRAL PIER NO. 7',
      '往尖沙咀 TO TSIM SHA TSUI   |   上層 UPPER DECK · 下層 LOWER DECK',
      '#15483b',
      '#e5c47b',
      '#fff9eb',
      true
    );
    const sideSignTex = createBilingualFasciaTexture(
      '天星小輪  STAR FERRY',
      'CENTRAL PIER NO. 7  ·  WATERMARK UPPER DECK',
      '百年維港渡海小輪 · SINCE 1888',
      '#15483b',
      '#e5c47b',
      '#fff9eb',
      true
    );

    // Mount main front heritage signboard high on the Clock Tower pediment (100% unobstructed above the link bridge!)
    // plus a second entrance fascia right on the West waterfront approach facing the promenade spawn!
    const frontSign = makeSignboard(14.8, 2.25, mainSignTex, darkBronzeMat);
    frontSign.position.set(0, 10.15, bl * 0.5 + 0.55);
    pier7.add(frontSign);

    const canopyEdgeSign = makeSignboard(11.8, 1.45, mainSignTex, darkBronzeMat);
    canopyEdgeSign.position.set(-4.6, 4.15, bl * 0.5 + 4.45);
    pier7.add(canopyEdgeSign);

    const seawardSign = makeSignboard(13.2, 2.05, mainSignTex, darkBronzeMat);
    seawardSign.rotation.y = Math.PI;
    seawardSign.position.set(0, 5.15, -bl * 0.5 - 0.25);
    pier7.add(seawardSign);

    const westSign = makeSignboard(15.0, 1.95, sideSignTex, darkBronzeMat);
    westSign.rotation.y = -Math.PI / 2;
    westSign.position.set(-bw * 0.5 - 0.28, 5.05, -2);
    pier7.add(westSign);

    const eastSign = makeSignboard(15.0, 1.95, sideSignTex, darkBronzeMat);
    eastSign.rotation.y = Math.PI / 2;
    eastSign.position.set(bw * 0.5 + 0.28, 5.05, -2);
    pier7.add(eastSign);

    // ---- ICONIC PIER 7 HERITAGE CLOCK TOWER (LIVE HONG KONG TIME HANDS!) ----
    const towerZ = bl * 0.5 - 2.6;
    const towerGroup = new THREE.Group();
    towerGroup.position.set(0, 10.6, towerZ);
    pier7.add(towerGroup);

    // Lower tower shaft + decorative corner quoins + louvers
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(6.4, 10.6, 6.4), heritagePlasterMat);
    shaft.position.y = 5.3;
    shaft.castShadow = true;
    towerGroup.add(shaft);

    for (const cy of [0.4, 3.6, 4.1, 9.8, 10.5]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.34, 7.25), cy === 3.6 || cy === 10.5 ? darkBronzeMat : heritagePlasterMat);
      band.position.y = cy;
      towerGroup.add(band);
    }

    // Dark green louver vents below the clock faces on all 4 sides
    for (let f = 0; f < 4; f++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.18), heritageGreenTrimMat);
      const a = (f * Math.PI) / 2;
      louver.position.set(Math.sin(a) * 3.22, 2.0, Math.cos(a) * 3.22);
      louver.rotation.y = a;
      towerGroup.add(louver);
    }

    // Copper-green pyramidal spire + bronze weathervane finial
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.75, 5.4, 4), copperPatinaMat);
    spire.position.y = 13.35;
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    towerGroup.add(spire);

    const finialPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 2.4, 8), darkBronzeMat);
    finialPole.position.y = 16.9;
    towerGroup.add(finialPole);
    const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd9b364, metalness: 0.78, roughness: 0.25 }));
    finialOrb.position.y = 16.2;
    towerGroup.add(finialOrb);

    // 4 Illuminated Vintage Roman-Numeral Clock Faces + 3D Rotating Hour/Minute Hands
    const clockTex = createStarFerryClockFaceTexture();
    const clockMat = new THREE.MeshStandardMaterial({
      map: clockTex,
      emissiveMap: clockTex,
      emissive: new THREE.Color(0xffe9b5),
      emissiveIntensity: 0.75,
      roughness: 0.32,
    });
    neonMaterials.push(clockMat);
    // Task E01: Crisp night-readable clock hands (deep charcoal silhouette against backlit vintage dial)
    const handMat = new THREE.MeshStandardMaterial({
      color: 0x090c0b,
      roughness: 0.28,
      metalness: 0.72,
    });

    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      const dialAnchor = new THREE.Group();
      dialAnchor.position.set(Math.sin(a) * 3.26, 6.95, Math.cos(a) * 3.26);
      dialAnchor.rotation.y = a;
      towerGroup.add(dialAnchor);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.14, 10, 36), darkBronzeMat);
      dialAnchor.add(bezel);
      const face = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), clockMat);
      dialAnchor.add(face);

      // 3D Hour hand pivot
      const hourPivot = new THREE.Group();
      hourPivot.position.z = 0.06;
      const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.04), handMat);
      hourHand.position.y = 0.48;
      hourPivot.add(hourHand);
      dialAnchor.add(hourPivot);

      // 3D Minute hand pivot
      const minPivot = new THREE.Group();
      minPivot.position.z = 0.1;
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.78, 0.04), handMat);
      minHand.position.y = 0.72;
      minPivot.add(minHand);
      dialAnchor.add(minPivot);

      clockHandPivots.push({ hour: hourPivot, minute: minPivot });
    }

    // Marine rubber fenders, bollards, warning stripes & lifebuoys around Pier 7's apron
    addMarineFendersAndBollards(pier7, -13.5, -34, 33, -1, 9.5);
    addMarineFendersAndBollards(pier7, 13.5, -34, 33, 1, 9.5);
    const pier7Buoy = makeLifebuoyStation();
    pier7Buoy.position.set(-12.6, 0.2, 24);
    pier7Buoy.rotation.y = Math.PI / 2;
    pier7.add(pier7Buoy);

    // Warm architectural uplight pool at Pier 7 entrance forecourt
    const pier7Light = new THREE.PointLight(0xffcb82, 16, 36, 1.7);
    pier7Light.position.set(0, 6.2, bl * 0.5 + 5.8);
    pier7.add(pier7Light);
    lampLights.push(pier7Light);

    // ---- QUIETLY MOORED HERITAGE STAR FERRY VESSEL ("MORNING STAR 晨星號") AT PIER 7 WEST BERTH ----
    const ferry = new THREE.Group();
    ferry.position.set(-18.4, mooredFerryBaseY, -4.5);
    pier7.add(ferry);
    mooredFerryGroup = ferry;

    const hullGreenMat = new THREE.MeshStandardMaterial({ color: 0x11493a, roughness: 0.38, metalness: 0.24 });
    const hullWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f8f5, roughness: 0.38, metalness: 0.08 });
    const funnelCreamMat = new THREE.MeshStandardMaterial({ color: 0xebd18c, roughness: 0.44, metalness: 0.18 });
    const cabinGlassMat = new THREE.MeshStandardMaterial({
      color: 0x263840,
      emissive: 0xffc670,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.35,
    });
    windowMaterials.push(cabinGlassMat);

    // Task E03: Sculpted smooth double-ended Star Ferry steel hull with curved bow/stern, waterline boot-top & tyre fenders
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -15.6);
    hullShape.bezierCurveTo(2.9, -14.2, 4.0, -10.4, 4.0, -6.0);
    hullShape.lineTo(4.0, 6.0);
    hullShape.bezierCurveTo(4.0, 10.4, 2.9, 14.2, 0, 15.6);
    hullShape.bezierCurveTo(-2.9, 14.2, -4.0, 10.4, -4.0, 6.0);
    hullShape.lineTo(-4.0, -6.0);
    hullShape.bezierCurveTo(-4.0, -10.4, -2.9, -14.2, 0, -15.6);
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 2.15,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.12,
      bevelSegments: 2,
      curveSegments: 16,
    });
    hullGeo.rotateX(Math.PI / 2);
    const hullMesh = new THREE.Mesh(hullGeo, hullGreenMat);
    hullMesh.position.y = 2.02;
    ferry.add(hullMesh);

    // Anti-fouling crimson-oxide waterline draft stripe (shows load draft clearly at harbour level)
    const waterlineMat = new THREE.MeshStandardMaterial({ color: 0x6b1d1b, roughness: 0.65 });
    const draftGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.45, bevelEnabled: false, curveSegments: 16 });
    draftGeo.rotateX(Math.PI / 2);
    const draftMesh = new THREE.Mesh(draftGeo, waterlineMat);
    draftMesh.scale.set(1.008, 1, 1.004);
    draftMesh.position.y = 0.52;
    ferry.add(draftMesh);

    // Lower deck heavy rubber rub-rail & hung side tyre fenders along hull flanks
    const rubGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.24, bevelEnabled: false, curveSegments: 16 });
    rubGeo.rotateX(Math.PI / 2);
    const lowerRub = new THREE.Mesh(rubGeo, rubberFenderMat);
    lowerRub.scale.set(1.04, 1, 1.015);
    lowerRub.position.y = 2.12;
    ferry.add(lowerRub);
    for (const sx of [-4.08, 4.08]) {
      for (const tz of [-8.5, -3.2, 3.2, 8.5]) {
        const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.13, 8, 14), rubberFenderMat);
        tyre.rotation.y = Math.PI / 2;
        tyre.position.set(sx, 1.28, tz);
        ferry.add(tyre);
      }
    }

    // Lower deck warm passenger cabin with subdivided mullions & visible reversible timber benches
    const lowerCabin = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.2, 19.5), cabinGlassMat);
    lowerCabin.position.y = 3.05;
    ferry.add(lowerCabin);
    // Lower deck white stanchions + subdivided window mullions + mounted red/white lifebuoys
    for (const sx of [-3.65, 3.65]) {
      for (let z = -9.5; z <= 9.5; z += 2.38) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.16), hullWhiteMat);
        st.position.set(sx, 3.1, z);
        ferry.add(st);
      }
      // Classic Star Ferry reversible bench rows glimpsed along outer deck apron
      for (let bz = -6.5; bz <= 6.5; bz += 2.6) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 1.35), benchTimberMat);
        bench.position.set(sx * 0.9, 2.42, bz);
        ferry.add(bench);
      }
      // Lifebuoy mounted on upper deck waist railing
      for (const lz of [-7.5, 7.5]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 16), lifebuoyRedMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(sx * 1.07, 5.15, lz);
        ferry.add(ring);
      }
    }

    // Iconic ivory-white Upper Deck body & subdivided panoramic upper cabin windows
    const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.32, 24.4), hullWhiteMat);
    upperFloor.position.y = 4.25;
    ferry.add(upperFloor);
    const upperWaist = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.15, 22.8), hullWhiteMat);
    upperWaist.position.y = 4.95;
    ferry.add(upperWaist);
    const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.65, 20.4), cabinGlassMat);
    upperCabin.position.y = 6.2;
    ferry.add(upperCabin);
    for (const sx of [-3.64, 3.64]) {
      for (let wz = -9.6; wz <= 9.6; wz += 1.92) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.66, 0.12), hullWhiteMat);
        mullion.position.set(sx, 6.2, wz);
        ferry.add(mullion);
      }
    }
    const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.34, 24.6), hullWhiteMat);
    upperRoof.position.y = 7.18;
    ferry.add(upperRoof);

    // Classic Star Ferry lettering banners on both upper-deck sides
    const ferryBannerTex = createFerryHullBannerTexture('晨星號', 'MORNING STAR');
    const ferryBannerMat = new THREE.MeshStandardMaterial({ map: ferryBannerTex, roughness: 0.42 });
    for (const side of [-1, 1]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 0.92), ferryBannerMat);
      banner.position.set(side * 3.94, 4.95, 0);
      banner.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      ferry.add(banner);
    }

    // Twin symmetrical wheelhouses at both ends + classic yellow/green funnel in the center!
    for (const end of [-1, 1]) {
      const wh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 2.4), hullWhiteMat);
      wh.position.set(0, 8.1, end * 9.8);
      ferry.add(wh);
      const whGlass = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.72, 2.48), cabinGlassMat);
      whGlass.position.set(0, 8.25, end * 9.8);
      ferry.add(whGlass);
      const whRoof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 2.8), hullGreenMat);
      whRoof.position.set(0, 8.98, end * 9.8);
      ferry.add(whRoof);
      // Mast pole
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 2.6, 6), hullWhiteMat);
      mast.position.set(0, 10.2, end * 8.6);
      ferry.add(mast);
    }

    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 3.1, 14), funnelCreamMat);
    funnel.scale.set(0.72, 1, 1.18);
    funnel.position.set(0, 8.8, 0);
    ferry.add(funnel);
    const funnelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.04, 0.72, 14), hullGreenMat);
    funnelBand.scale.set(0.73, 1, 1.2);
    funnelBand.position.set(0, 9.75, 0);
    ferry.add(funnelBand);

    // Lowered steel-and-timber boarding gangplank linking Pier 7 West edge to the moored Star Ferry
    const gangplank = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 2.4), benchTimberMat);
    gangplank.position.set(-13.8, 0.72, -4.5);
    gangplank.rotation.z = 0.16;
    pier7.add(gangplank);
  }

  // ---- 4. CENTRAL PIER 7–8 CONNECTING ARCADE (中環碼頭連接大樓) + COVERED LINK BRIDGES ----
  {
    const arcade = new THREE.Group();
    arcade.position.set(225.2, 0, -459.5);
    arcade.rotation.y = -0.373;
    group.add(arcade);

    const aw = 122.0;
    const ah = 9.6;
    const ad = 13.4;

    const arcadeBody = makeTiledFacadeMesh(aw, ah, ad, pier7FacadeMat, 12.2);
    arcadeBody.position.set(0, ah * 0.5, 0);
    arcade.add(arcadeBody);

    const arcadeCornice = new THREE.Mesh(new THREE.BoxGeometry(aw + 0.8, 0.45, ad + 0.8), heritagePlasterMat);
    arcadeCornice.position.set(0, ah + 0.15, 0);
    arcade.add(arcadeCornice);

    const arcadeRoof = makeHippedRoof(aw, ad, 2.9, 0.9);
    arcadeRoof.position.set(0, ah + 0.35, 0);
    arcade.add(arcadeRoof);

    // Directional bilingual wayfinding fascia facing Man Kwong St & the waterfront plaza
    const arcadeSignTex = createBilingualFasciaTexture(
      '← 中環七號碼頭 天星小輪   |   八號碼頭 香港海事博物館 →',
      'PIER 7 STAR FERRY   ·   CENTRAL PIERS CONCOURSE   ·   PIER 8 MARITIME MUSEUM',
      '上層海濱觀景長廊  UPPER DECK HARBOUR VIEWING GALLERY',
      '#15483b',
      '#e5c47b',
      '#fff9eb',
      false
    );
    const arcadeSouthSign = makeSignboard(22.0, 2.1, arcadeSignTex, darkBronzeMat);
    arcadeSouthSign.position.set(0, 4.95, ad * 0.5 + 0.22);
    arcade.add(arcadeSouthSign);

    const arcadeNorthSign = makeSignboard(22.0, 2.1, arcadeSignTex, darkBronzeMat);
    arcadeNorthSign.rotation.y = Math.PI;
    arcadeNorthSign.position.set(0, 4.95, -ad * 0.5 - 0.22);
    arcade.add(arcadeNorthSign);

    // Two elevated covered pedestrian link bridges cleanly spanning Arcade ↔ Pier 7 and Arcade ↔ Pier 8 (shifted slightly East so Pier 7's West waterfront approach & signboards stay 100% open!)
    for (const [lx, lz, spanLen] of [
      [193.2, -496.8, 34.0],
      [281.8, -460.8, 34.5],
    ]) {
      const link = new THREE.Group();
      link.position.set(lx, 0, lz);
      link.rotation.y = -0.39;

      // Solid Edwardian cream-plaster upper bridge enclosure with horizontal green trim & recessed dark bronze windows
      const bridgeBody = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.8, spanLen), heritagePlasterMat);
      bridgeBody.position.y = 6.25;
      bridgeBody.castShadow = true;
      bridgeBody.receiveShadow = true;
      link.add(bridgeBody);

      const bridgeFloorSlab = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.48, spanLen + 0.4), heritagePlasterMat);
      bridgeFloorSlab.position.y = 4.28;
      link.add(bridgeFloorSlab);

      const bridgeFascia = new THREE.Mesh(new THREE.BoxGeometry(9.95, 0.56, spanLen + 0.1), heritageGreenTrimMat);
      bridgeFascia.position.y = 4.78;
      link.add(bridgeFascia);

      const bridgeCornice = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.38, spanLen + 0.4), heritagePlasterMat);
      bridgeCornice.position.y = 8.22;
      link.add(bridgeCornice);

      // Sleek recessed dark-glazed heritage gallery windows with vertical & horizontal mullions (natural dusk glow, zero flat yellow blocks!)
      const bridgeWinMat = new THREE.MeshStandardMaterial({
        color: 0x162229,
        emissive: 0xc29356,
        emissiveIntensity: 0.22,
        roughness: 0.22,
        metalness: 0.48,
      });
      windowMaterials.push(bridgeWinMat);
      for (const sx of [-1, 1]) {
        for (let wz = -spanLen * 0.41; wz <= spanLen * 0.41; wz += 4.2) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.28, 3.1), darkBronzeMat);
          frame.position.set(sx * 4.82, 6.45, wz);
          link.add(frame);
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.06, 2.86), bridgeWinMat);
          win.position.set(sx * 4.84, 6.45, wz);
          link.add(win);
          const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.2, 0.1), darkBronzeMat);
          mullV.position.set(sx * 4.86, 6.45, wz);
          link.add(mullV);
          const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 2.95), darkBronzeMat);
          mullH.position.set(sx * 4.86, 6.85, wz);
          link.add(mullH);
        }
      }

      const bridgeRoof = makeHippedRoof(10.0, spanLen, 1.8, 0.6);
      bridgeRoof.position.y = 8.35;
      link.add(bridgeRoof);

      // Sculpted Edwardian plaster colonnade pillars with granite bases & moulded capitals (walkable open plaza underneath!)
      const cosL = Math.cos(-0.39), sinL = Math.sin(-0.39);
      for (const sx of [-4.0, 4.0]) {
        for (const sz of [-10.0, 0, 10.0]) {
          const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.55, 1.14), graniteCopingMat);
          plinthBase.position.set(sx, 0.28, sz);
          link.add(plinthBase);
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 3.55, 0.82), heritagePlasterMat);
          pillar.position.set(sx, 2.25, sz);
          pillar.castShadow = true;
          link.add(pillar);
          const capital = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 1.18), heritagePlasterMat);
          capital.position.set(sx, 4.02, sz);
          link.add(capital);
          // Solid pillar collider so player walks cleanly BETWEEN colonnade pillars!
          const wx = lx + cosL * sx + sinL * sz;
          const wz = lz - sinL * sx + cosL * sz;
          addCollider(wx, wz, 1.15, 1.15, -0.39);
        }
      }
      group.add(link);
    }
  }

  // ---- 5. CENTRAL PIER 8 — HONG KONG MARITIME MUSEUM (香港海事博物館) ----
  {
    const pier8 = new THREE.Group();
    pier8.position.set(297.7, 0, -505.4);
    pier8.rotation.y = -0.39;
    group.add(pier8);

    const mw = 21.6;
    const ml = 60.4;
    const mh = 11.4;

    const museumBody = makeTiledFacadeMesh(mw, mh, ml, pier8FacadeMat, 12.0);
    museumBody.position.set(0, 0.2 + mh * 0.5, 0);
    pier8.add(museumBody);

    // Clean modern maritime architectural horizontal fins & roof parapet
    for (const cy of [5.85, 11.65]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.9, 0.36, ml + 0.9), whiteCanopySteelMat);
      fin.position.set(0, cy, 0);
      pier8.add(fin);
    }
    const museumRoof = makeHippedRoof(mw, ml, 3.6, 1.0);
    museumRoof.position.set(0, 11.82, 0);
    pier8.add(museumRoof);

    // Task E04: Distinct Maritime Museum glazed foyer vestibule clearly separated from side arcade
    const cafeCanopy = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.3, 4.4), charcoalSteelMat);
    cafeCanopy.position.set(0, 4.75, ml * 0.5 + 2.1);
    pier8.add(cafeCanopy);
    const foyerGlass = new THREE.Mesh(new THREE.BoxGeometry(11.4, 4.3, 2.2), canopyGlassMat);
    foyerGlass.position.set(0, 2.35, ml * 0.5 + 1.0);
    pier8.add(foyerGlass);
    for (const fx of [-5.8, -2.0, 2.0, 5.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.55, 10), stainlessMat);
      col.position.set(fx, 2.48, ml * 0.5 + 4.0);
      pier8.add(col);
    }
    const foyerStrip = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.08, 0.25), warmGlowMat);
    foyerStrip.position.set(0, 4.55, ml * 0.5 + 2.4);
    pier8.add(foyerStrip);

    const museumSignTex = createBilingualFasciaTexture(
      '香港海事博物館  ·  中環八號碼頭',
      'HONG KONG MARITIME MUSEUM  ·  CENTRAL PIER NO. 8',
      'MUSEUM CAFÉ 8  海事咖啡室  ·  常設展覽廳 GALLERIES',
      '#183044',
      '#e4c88c',
      '#ffffff',
      false
    );
    const mFront = makeSignboard(15.2, 2.2, museumSignTex, charcoalSteelMat);
    mFront.position.set(0, 5.75, ml * 0.5 + 0.25);
    pier8.add(mFront);

    const mWest = makeSignboard(15.2, 2.0, museumSignTex, charcoalSteelMat);
    mWest.rotation.y = -Math.PI / 2;
    mWest.position.set(-mw * 0.5 - 0.26, 5.95, 0);
    pier8.add(mWest);

    const mEast = makeSignboard(15.2, 2.0, museumSignTex, charcoalSteelMat);
    mEast.rotation.y = Math.PI / 2;
    mEast.position.set(mw * 0.5 + 0.26, 5.95, 0);
    pier8.add(mEast);

    addMarineFendersAndBollards(pier8, -13.5, -34, 33, -1, 9.5);
    addMarineFendersAndBollards(pier8, 13.5, -34, 33, 1, 9.5);

    const pier8Light = new THREE.PointLight(0xffdca0, 14, 34, 1.7);
    pier8Light.position.set(0, 6.0, ml * 0.5 + 4.8);
    pier8.add(pier8Light);
    lampLights.push(pier8Light);
  }

  // ---- 6. JOCKEY CLUB ANCHOR PLAZA (Task E04: Sculpted Seawise Giant 36-tonne anchor, flukes, chain links & standalone plinth!) ----
  {
    const anchorPlaza = new THREE.Group();
    // Standalone plaza position well clear of waterfront railing
    anchorPlaza.position.set(308.5, 0.04, -432.5);
    anchorPlaza.rotation.y = 0.34;
    group.add(anchorPlaza);

    const pedestalOuter = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 0.36, 28), graniteCopingMat);
    pedestalOuter.position.y = 0.18;
    anchorPlaza.add(pedestalOuter);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.58, 24), seawallConcreteMat);
    pedestal.position.y = 0.52;
    anchorPlaza.add(pedestal);
    // Low bronze museum perimeter rail around plinth
    const plinthRail = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.035, 8, 32), darkBronzeMat);
    plinthRail.rotation.x = Math.PI / 2;
    plinthRail.position.y = 0.92;
    anchorPlaza.add(plinthRail);

    const anchorMat = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.58, metalness: 0.64 });
    const shank = new THREE.Mesh(new THREE.BoxGeometry(0.56, 6.0, 0.46), anchorMat);
    shank.position.set(0, 3.65, 0);
    shank.rotation.z = -0.14;
    anchorPlaza.add(shank);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.84, 0.68), anchorMat);
    crown.position.set(0.38, 1.32, 0);
    crown.rotation.z = -0.14;
    anchorPlaza.add(crown);

    // Sculpted tapered Hall-type anchor flukes + pointed bill tips
    for (const side of [-1, 1]) {
      const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.85, 4), anchorMat);
      fluke.scale.set(0.82, 1.0, 0.56);
      fluke.position.set(0.38 + side * 1.95, 2.28, 0);
      fluke.rotation.z = side * 0.38 - 0.14;
      fluke.rotation.y = Math.PI / 4;
      anchorPlaza.add(fluke);
    }
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.15, 10, 22), anchorMat);
    shackle.position.set(-0.44, 6.62, 0);
    anchorPlaza.add(shackle);

    // Heavy forged stud-link anchor chain draping down onto the granite pedestal
    for (let c = 0; c < 11; c++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.068, 8, 14), anchorMat);
      link.position.set(-0.55 - c * 0.18, Math.max(0.86, 5.95 - c * 0.62), 0.28 + Math.sin(c * 0.7) * 0.25);
      link.rotation.y = c % 2 === 0 ? 0.3 : Math.PI / 2 + 0.3;
      link.rotation.x = 0.25;
      anchorPlaza.add(link);
    }

    addCollider(308.5, -432.5, 6.8, 6.8, 0.34);
  }

  // ---- 7. WALKABLE CENTRAL PUBLIC PIERS 9 & 10 (Task E05: Pier 9 Six Landing Steps | Task E06: Distinct Pier 10 Canopy Rhythm) ----
  const buildPublicCanopyPier = (
    pierNum: '9' | '10',
    baseX: number,
    baseZ: number,
    yaw: number,
    length: number
  ) => {
    const isPier10 = pierNum === '10';
    const pg = new THREE.Group();
    pg.position.set(baseX, 0.2, baseZ);
    pg.rotation.y = yaw; // Local +X runs seaward out over Victoria Harbour!
    group.add(pg);

    // Central timber boardwalk inlay (Pier 10 uses slightly wider dual-toned deck layout)
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(length - 4, 0.03, isPier10 ? 10.6 : 9.4), pierTimberMat);
    boardwalk.position.set(length * 0.5, 0.02, 0);
    boardwalk.receiveShadow = true;
    pg.add(boardwalk);

    // Distinct architectural portal rhythm: Pier 9 = 12 slender white arches; Pier 10 = 9 wider double-chord ribs + teal skylight spine (Task E06)
    const archCount = isPier10 ? 9 : 12;
    const ribGeos: THREE.BufferGeometry[] = [];
    const spanZ = isPier10 ? 14.4 : 13.6;
    const eaveY = isPier10 ? 4.95 : 4.65;
    const crownY = isPier10 ? 7.65 : 7.05;
    const segs = 12;

    const cosP = Math.cos(yaw), sinP = Math.sin(yaw);
    for (let i = 0; i < archCount; i++) {
      const lx = 4.5 + (i / (archCount - 1)) * (length - 10.5);
      for (const sz of [-1, 1]) {
        const colZ = sz * (spanZ * 0.5);
        const col = new THREE.CylinderGeometry(isPier10 ? 0.17 : 0.14, isPier10 ? 0.22 : 0.18, eaveY, 8);
        col.translate(lx, eaveY * 0.5, colZ);
        ribGeos.push(col);
        addCollider(
          baseX + cosP * lx + sinP * colZ,
          baseZ - sinP * lx + cosP * colZ,
          0.46,
          0.46,
          yaw
        );
      }
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const z0 = (t0 - 0.5) * spanZ;
        const z1 = (t1 - 0.5) * spanZ;
        const y0 = eaveY + Math.sin(t0 * Math.PI) * (crownY - eaveY);
        const y1 = eaveY + Math.sin(t1 * Math.PI) * (crownY - eaveY);
        const dz = z1 - z0, dy = y1 - y0;
        const segLen = Math.hypot(dz, dy);
        const beam = new THREE.BoxGeometry(isPier10 ? 0.34 : 0.24, isPier10 ? 0.28 : 0.22, segLen + 0.05);
        beam.rotateX(-Math.atan2(dy, dz));
        beam.translate(lx, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        ribGeos.push(beam);
      }
    }
    const purlinFracs = isPier10 ? [0.12, 0.32, 0.44, 0.56, 0.68, 0.88] : [0.15, 0.35, 0.5, 0.65, 0.85];
    for (const frac of purlinFracs) {
      const pz = (frac - 0.5) * spanZ;
      const py = eaveY + Math.sin(frac * Math.PI) * (crownY - eaveY);
      const purlin = new THREE.BoxGeometry(length - 9.5, 0.14, 0.14);
      purlin.translate(length * 0.5 - 0.7, py, pz);
      ribGeos.push(purlin);
    }

    const mergedRibs = mergeGeometries(ribGeos);
    if (mergedRibs) {
      const ribMesh = new THREE.Mesh(mergedRibs, whiteCanopySteelMat);
      ribMesh.castShadow = true;
      pg.add(ribMesh);
    }

    if (isPier10) {
      // Pier 10 signature twin teal architectural fascia beams along eaves & seaward observation overhang
      for (const sz of [-1, 1]) {
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(length - 8.5, 0.36, 0.22), heritageGreenTrimMat);
        fascia.position.set(length * 0.5 - 0.4, eaveY - 0.04, sz * (spanZ * 0.5 + 0.14));
        pg.add(fascia);
      }
    }

    const cPos: number[] = [];
    const cUv: number[] = [];
    const x0 = 4.3;
    const x1 = length - 6.0;
    const archSegs = 16;
    for (let s = 0; s < archSegs; s++) {
      const t0 = s / archSegs;
      const t1 = (s + 1) / archSegs;
      const z0 = (t0 - 0.5) * spanZ;
      const z1 = (t1 - 0.5) * spanZ;
      const y0 = eaveY + Math.sin(t0 * Math.PI) * (crownY - eaveY) + 0.09;
      const y1 = eaveY + Math.sin(t1 * Math.PI) * (crownY - eaveY) + 0.09;
      cPos.push(
        x0, y0, z0, x1, y0, z0, x1, y1, z1,
        x0, y0, z0, x1, y1, z1, x0, y1, z1
      );
      cUv.push(0, t0, 1, t0, 1, t1, 0, t0, 1, t1, 0, t1);
    }
    const canopyGeo = new THREE.BufferGeometry();
    canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    canopyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    canopyGeo.computeVertexNormals();
    const canopyMesh = new THREE.Mesh(canopyGeo, canopyGlassMat);
    pg.add(canopyMesh);

    for (const sz of [-1, 1]) {
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(length - 10, 0.09, 0.14), warmGlowMat);
      ledStrip.position.set(length * 0.5 - 0.7, eaveY - 0.12, sz * (spanZ * 0.48));
      pg.add(ledStrip);
    }

    // Task E05: Six numbered public landing steps along Pier 9 (and open berthing bays on Pier 10) — NEVER sealed shut by railings!
    const landingCenters = [15.5, 34.5, 53.5]; // 3 on west (-Z), 3 on east (+Z) = 6 numbered landing steps!
    const landingHalfW = 2.6;
    const railGeos: THREE.BufferGeometry[] = [];
    for (const sz of [-1, 1]) {
      // Build segmented railing leaving genuine 5.2m walkable openings at each landing step
      const segments: [number, number][] = [
        [2.0, landingCenters[0] - landingHalfW],
        [landingCenters[0] + landingHalfW, landingCenters[1] - landingHalfW],
        [landingCenters[1] + landingHalfW, landingCenters[2] - landingHalfW],
        [landingCenters[2] + landingHalfW, length - 2.0],
      ];
      for (const [sa, sb] of segments) {
        const segLen = sb - sa;
        if (segLen < 0.4) continue;
        const midX = (sa + sb) * 0.5;
        for (const ry of [0.35, 0.68, 1.05]) {
          const bar = new THREE.BoxGeometry(segLen, 0.045, 0.045);
          bar.translate(midX, ry, sz * 8.6);
          railGeos.push(bar);
        }
        const steps = Math.max(2, Math.ceil(segLen / 3.0));
        for (let j = 0; j <= steps; j++) {
          const rx = sa + (j / steps) * segLen;
          const post = new THREE.BoxGeometry(0.06, 1.08, 0.06);
          post.translate(rx, 0.54, sz * 8.6);
          railGeos.push(post);
        }
        // Continuous perimeter edge collider along closed railing runs (Task E06)
        addCollider(
          baseX + cosP * midX + sinP * (sz * 8.65),
          baseZ - sinP * midX + cosP * (sz * 8.65),
          segLen,
          0.24,
          yaw
        );
      }

      // Build the 3 recessed public landing stair bays on this side (total 6 per pier)
      landingCenters.forEach((lx, idx) => {
        const stepNo = sz < 0 ? idx + 1 : idx + 4;
        // Yellow tactile & tidal hazard coping stripe at landing opening
        const edgeWarn = new THREE.Mesh(new THREE.BoxGeometry(landingHalfW * 2, 0.04, 0.34), hazardYellowMat);
        edgeWarn.position.set(lx, 0.03, sz * 8.55);
        pg.add(edgeWarn);
        // Descending marine concrete landing treads + lower tidal platform
        for (let st = 0; st < 4; st++) {
          const tread = new THREE.Mesh(new THREE.BoxGeometry(landingHalfW * 1.82, 0.24, 0.44), seawallConcreteMat);
          tread.position.set(lx, -0.14 - st * 0.26, sz * (8.95 + st * 0.34));
          pg.add(tread);
        }
        // Stainless descent handrails flanking the opening
        for (const ex of [-landingHalfW + 0.12, landingHalfW - 0.12]) {
          const handPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.06), stainlessMat);
          handPost.position.set(lx + ex, 0.52, sz * 8.8);
          pg.add(handPost);
        }
        // Numbered Landing Step Sign Plaque (e.g. "1號登岸梯級 LANDING STEP 1")
        const stepTex = createBilingualFasciaTexture(
          `${stepNo}號登岸梯級`,
          `LANDING STEP ${stepNo} · PIER ${pierNum}`,
          '公眾靠泊上落處 · PUBLIC BERTH',
          isPier10 ? '#14444a' : '#142a3a',
          '#f2d388',
          '#ffffff',
          false
        );
        const stepSign = makeSignboard(2.1, 0.62, stepTex, stainlessMat);
        stepSign.position.set(lx, 1.55, sz * 8.45);
        stepSign.rotation.y = sz > 0 ? Math.PI : 0;
        pg.add(stepSign);
      });
    }
    const mergedPierRail = mergeGeometries(railGeos);
    if (mergedPierRail) pg.add(new THREE.Mesh(mergedPierRail, stainlessMat));

    // Built-in timber benches facing Victoria Harbour along the pier sides + solid bench colliders
    for (const bx of [24.5, 44.0, 60.5]) {
      for (const sz of [-1, 1]) {
        const bLocalZ = sz * 6.9;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.62), benchTimberMat);
        seat.position.set(bx, 0.46, bLocalZ);
        pg.add(seat);
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.55), stainlessMat);
        legL.position.set(bx - 1.2, 0.22, bLocalZ);
        pg.add(legL);
        const legR = legL.clone();
        legR.position.x = bx + 1.2;
        pg.add(legR);
        addCollider(
          baseX + cosP * bx + sinP * bLocalZ,
          baseZ - sinP * bx + cosP * bLocalZ,
          3.1,
          0.65,
          yaw
        );
      }
    }

    // Crisp illuminated Pier 9 / Pier 10 Entrance Portal Signboard
    const pierSignTex = createBilingualFasciaTexture(
      `中環${pierNum === '9' ? '九' : '十'}號碼頭`,
      `CENTRAL PUBLIC PIER NO. ${pierNum}`,
      isPier10 ? '1–6號公眾登岸梯級 · 東翼拱頂長廊' : '1–6號公眾登岸梯級 · 經典玻璃拱頂',
      isPier10 ? '#113d42' : '#142a3a',
      '#e2eef7',
      '#ffffff',
      false
    );
    const portalSign = makeSignboard(8.6, 1.65, pierSignTex, stainlessMat);
    portalSign.rotation.y = -Math.PI / 2;
    portalSign.position.set(4.3, isPier10 ? 5.45 : 5.1, 0);
    pg.add(portalSign);

    const pierBuoy = makeLifebuoyStation();
    pierBuoy.position.set(length - 5, 0.02, -7.8);
    pg.add(pierBuoy);

    const canopyLight = new THREE.PointLight(0xffe1b0, 14, 34, 1.65);
    canopyLight.position.set(28, 5.6, 0);
    pg.add(canopyLight);
    lampLights.push(canopyLight);
  };

  buildPublicCanopyPier('9', 315.7, -417.25, 0.3326, 68.5);
  buildPublicCanopyPier('10', 342.55, -338.6, 0.334, 69.0);

  // ---- 8. FULL CENTRAL WATERFRONT PROMENADE: SEAWALL COPING, GRANITE PAVING, STAINLESS-TEAK RAILINGS, LAMPS & TOTEMS ----
  const coastPts = CENTRAL_COASTLINES.slice().reverse().flat();
  const copingGeos: THREE.BufferGeometry[] = [];
  const seawallFaceGeos: THREE.BufferGeometry[] = [];
  const wetBandGeos: THREE.BufferGeometry[] = [];
  const promenadeSlabGeos: THREE.BufferGeometry[] = [];
  const railPostGeos: THREE.BufferGeometry[] = [];
  const railCableGeos: THREE.BufferGeometry[] = [];
  const railTimberGeos: THREE.BufferGeometry[] = [];
  const lampLocations: { x: number; z: number; nx: number; nz: number }[] = [];

  const isInsideAnyPier = (x: number, z: number) =>
    CENTRAL_PIERS.some((p) => {
      let inside = false;
      const pts = p.pts;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) inside = !inside;
      }
      return inside;
    });

  let accumDist = 0;
  let nextLampDist = 14;
  let nextBuoyDist = 26;

  for (let i = 0; i < coastPts.length - 1; i++) {
    const [x0, z0] = coastPts[i];
    const [x1, z1] = coastPts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 1.2) continue;

    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    // Skip coastline segments spanned by a pier deck entrance
    if (isInsideAnyPier(midX, midZ)) continue;

    // Outward sea normal (coastPts goes East->West along north shore, so right-hand normal points landward, left-hand seawards)
    // Verify using sign: Victoria Harbour is at -Z / +X-NE; test landward direction toward (0, 0)
    let seaNx = dz / len;
    let seaNz = -dx / len;
    // Ensure seaN points away from Central core (0, 0)
    if (seaNx * -midX + seaNz * -midZ > 0) {
      seaNx = -seaNx;
      seaNz = -seaNz;
    }
    const landNx = -seaNx;
    const landNz = -seaNz;
    const segYaw = Math.atan2(dx, dz);

    // 1. Weathered marine concrete seawall facing Victoria Harbour + wet tidal waterline + Task E07 marine bollards & rubber fenders
    const sw = new THREE.BoxGeometry(0.55, 4.15, len + 0.45);
    sw.rotateY(segYaw);
    sw.translate(midX + seaNx * 0.12, -2.02, midZ + seaNz * 0.12);
    seawallFaceGeos.push(sw);

    const wb = new THREE.BoxGeometry(0.62, 0.72, len + 0.48);
    wb.rotateY(segYaw);
    wb.translate(midX + seaNx * 0.15, -0.64, midZ + seaNz * 0.15);
    wetBandGeos.push(wb);

    if (len >= 7 && i % 2 === 0 && midX > -120 && midX < 400) {
      const shoreFender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 1.85), rubberFenderMat);
      shoreFender.rotation.y = segYaw;
      shoreFender.position.set(midX + seaNx * 0.44, -0.35, midZ + seaNz * 0.44);
      group.add(shoreFender);

      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.48, 8), charcoalSteelMat);
      bollard.position.set(midX + landNx * 0.32, 0.36, midZ + landNz * 0.32);
      group.add(bollard);
    }

    // 2. Beveled Granite Seawall Coping Curb (0.68m wide × 0.24m high)
    const cope = new THREE.BoxGeometry(0.68, 0.24, len + 0.15);
    cope.rotateY(segYaw);
    cope.translate(midX + landNx * 0.26, 0.12, midZ + landNz * 0.26);
    copingGeos.push(cope);

    // 3. Dedicated 10.5m-wide Poly Haven Granite Promenade Walk Belt with TRUE WORLD-METER UVs (zero stretched blocks!)
    const prom = new THREE.BoxGeometry(10.5, 0.05, len + 0.4);
    const pUv = prom.attributes.uv;
    const pPos = prom.attributes.position;
    for (let vi = 0; vi < pPos.count; vi++) {
      pUv.setXY(vi, pPos.getX(vi) / 3.2, pPos.getZ(vi) / 3.2);
    }
    pUv.needsUpdate = true;
    prom.rotateY(segYaw);
    prom.translate(midX + landNx * 5.4, 0.025, midZ + landNz * 5.4);
    promenadeSlabGeos.push(prom);

    // 4. Sleek Modern Central Harbourfront Railing (Brushed stainless posts + 4 tension cables + warm teak top handrail!)
    const railOffset = 0.56;
    const rx = midX + landNx * railOffset;
    const rz = midZ + landNz * railOffset;
    // Teak top handrail
    const topBar = new THREE.BoxGeometry(0.11, 0.065, len + 0.08);
    topBar.rotateY(segYaw);
    topBar.translate(rx, 1.08, rz);
    railTimberGeos.push(topBar);

    // 4 slender stainless-steel horizontal tension cables
    for (const cy of [0.28, 0.48, 0.68, 0.88]) {
      const cable = new THREE.BoxGeometry(0.028, 0.028, len + 0.04);
      cable.rotateY(segYaw);
      cable.translate(rx, cy, rz);
      railCableGeos.push(cable);
    }

    const postSteps = Math.max(1, Math.ceil(len / 2.2));
    for (let j = 0; j <= postSteps; j++) {
      const frac = j / postSteps;
      const px = x0 + dx * frac + landNx * railOffset;
      const pz = z0 + dz * frac + landNz * railOffset;
      const post = new THREE.BoxGeometry(0.065, 1.08, 0.065);
      post.rotateY(segYaw);
      post.translate(px, 0.54, pz);
      railPostGeos.push(post);
    }

    // 5. Waterfront Contemporary Architectural Lamp Posts (every 24m) & Lifebuoy Stations (every 42m)
    let localPos = 0;
    while (accumDist + len >= nextLampDist) {
      const t = (nextLampDist - accumDist) / len;
      if (t >= 0 && t <= 1) {
        const lx = x0 + dx * t + landNx * 3.4;
        const lz = z0 + dz * t + landNz * 3.4;
        if (lx > -260 && lx < 420) {
          lampLocations.push({ x: lx, z: lz, nx: seaNx, nz: seaNz });
        }
      }
      nextLampDist += 24;
      localPos += 1;
      if (localPos > 20) break;
    }

    if (accumDist + len >= nextBuoyDist) {
      const t = Math.max(0.1, Math.min(0.9, (nextBuoyDist - accumDist) / len));
      const bx = x0 + dx * t + landNx * 1.15;
      const bz = z0 + dz * t + landNz * 1.15;
      if (bx > -160 && bx < 400) {
        const buoy = makeLifebuoyStation();
        buoy.position.set(bx, 0.04, bz);
        buoy.rotation.y = Math.atan2(landNx, landNz);
        group.add(buoy);
      }
      nextBuoyDist += 48;
    }

    accumDist += len;
  }

  const pushMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material, castShadow = false) => {
    if (geos.length === 0) return;
    const m = mergeGeometries(geos);
    if (!m) return;
    const mesh = new THREE.Mesh(m, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    group.add(mesh);
  };

  pushMerged(seawallFaceGeos, seawallConcreteMat);
  pushMerged(wetBandGeos, wetTideMat);
  pushMerged(copingGeos, graniteCopingMat);
  pushMerged(promenadeSlabGeos, granitePromenadeMat);
  pushMerged(railPostGeos, stainlessMat, true);
  pushMerged(railCableGeos, stainlessMat);
  pushMerged(railTimberGeos, benchTimberMat, true);

  // Build sleek contemporary Hong Kong Harbourfront LED architectural lamp columns
  if (lampLocations.length > 0) {
    const poleGeos: THREE.BufferGeometry[] = [];
    const glowGeos: THREE.BufferGeometry[] = [];
    lampLocations.forEach(({ x, z, nx, nz }, idx) => {
      const yaw = Math.atan2(nx, nz);
      const col = new THREE.CylinderGeometry(0.075, 0.125, 5.8, 8);
      col.translate(x, 2.9, z);
      poleGeos.push(col);
      addCollider(x, z, 0.34, 0.34, 0);

      // Curved sleek cantilevered luminaire arm pointing toward the harbour walk
      const arm = new THREE.BoxGeometry(0.11, 0.11, 1.35);
      arm.rotateY(yaw);
      arm.translate(x + nx * 0.58, 5.78, z + nz * 0.58);
      poleGeos.push(arm);

      const hood = new THREE.BoxGeometry(0.36, 0.09, 0.65);
      hood.rotateY(yaw);
      hood.translate(x + nx * 1.12, 5.82, z + nz * 1.12);
      poleGeos.push(hood);

      const lens = new THREE.BoxGeometry(0.28, 0.06, 0.52);
      lens.rotateY(yaw);
      lens.translate(x + nx * 1.12, 5.74, z + nz * 1.12);
      glowGeos.push(lens);

      // Add real dynamic PointLight to key hero promenade spots (kept compact for 60fps!)
      if (idx % 3 === 0 && x > 40 && x < 360) {
        const pl = new THREE.PointLight(0xffd28e, 13, 28, 1.75);
        pl.position.set(x + nx * 1.1, 5.2, z + nz * 1.1);
        group.add(pl);
        lampLights.push(pl);
      }
    });
    pushMerged(poleGeos, charcoalSteelMat, true);
    pushMerged(glowGeos, warmGlowMat);
  }

  // ---- 9. AUTHENTIC HONG KONG HARBOURFRONT WAYFINDING TOTEMS & SLOPED TIMBER PROMENADE BENCHES ----
  const totems: { x: number; z: number; yaw: number; zh: string; en: string; lines: string[] }[] = [
    {
      x: 164.5,
      z: -508.5,
      yaw: -0.68,
      zh: '中環海濱長廊',
      en: 'CENTRAL HARBOURFRONT PROMENADE',
      lines: [
        '↗ 7號碼頭 天星小輪 (往尖沙咀)',
        '→ 8號碼頭 香港海事博物館',
        '→ 9 & 10號碼頭 公眾碼頭',
        '→ 香港摩天輪 · AIA 公園',
        '↙ 國際金融中心 (IFC) / 港鐵香港站',
      ],
    },
    {
      x: 245.5,
      z: -474.0,
      yaw: -0.4,
      zh: '中環碼頭廣場',
      en: 'CENTRAL PIERS PLAZA',
      lines: [
        '← 7號碼頭 天星小輪 · 鐘樓',
        '↗ 8號碼頭 香港海事博物館',
        '→ 海上巨人號巨錨廣場',
        '→ 9 & 10號碼頭 玻璃拱頂長廊',
        '↓ 中環海濱活動空間',
      ],
    },
    {
      x: 306.0,
      z: -414.5,
      yaw: -1.1,
      zh: '九號及十號碼頭',
      en: 'CENTRAL PIERS 9 & 10',
      lines: [
        '→ 9號碼頭 公眾登岸碼頭',
        '↘ 10號碼頭 公眾登岸碼頭',
        '↓ 香港摩天輪 (步行 2 分鐘)',
        '← 8號碼頭 香港海事博物館',
        '← 7號碼頭 天星小輪',
      ],
    },
  ];

  for (const t of totems) {
    const tg = new THREE.Group();
    tg.position.set(t.x, 0.04, t.z);
    tg.rotation.y = t.yaw;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.34), stainlessMat);
    base.position.y = 0.07;
    tg.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.35, 0.18), charcoalSteelMat);
    body.position.y = 1.28;
    body.castShadow = true;
    tg.add(body);

    const tex = createHarbourTotemTexture(t.zh, t.en, t.lines);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xdbeeff),
      emissiveIntensity: 0.45,
      roughness: 0.32,
    });
    neonMaterials.push(faceMat);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 2.18), faceMat);
      p.position.set(0, 1.3, side * 0.098);
      if (side < 0) p.rotation.y = Math.PI;
      tg.add(p);
    }
    group.add(tg);
    addCollider(t.x, t.z, 0.9, 0.4, t.yaw);
  }

  // Sculpted Hong Kong Harbourfront Timber Promenade Benches (synced with CENTRAL_SEAT_SPOTS!)
  for (const [bx, bz, byaw] of [
    [152.5, -514.2, -0.38],
    [176.0, -504.2, -0.38],
    [238.0, -479.8, -0.38],
    [256.0, -472.2, -0.38],
  ]) {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.05, bz);
    bg.rotation.y = byaw;
    // Slatted teak seat & contoured backrest on brushed stainless frame
    for (let s = 0; s < 4; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.055, 0.12), benchTimberMat);
      slat.position.set(0, 0.46, -0.2 + s * 0.14);
      slat.castShadow = true;
      bg.add(slat);
    }
    for (let s = 0; s < 3; s++) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.11, 0.055), benchTimberMat);
      back.position.set(0, 0.64 + s * 0.14, 0.28 + s * 0.03);
      back.rotation.x = -0.18;
      bg.add(back);
    }
    for (const lx of [-1.15, 0, 1.15]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.56), stainlessMat);
      leg.position.set(lx, 0.23, 0.02);
      bg.add(leg);
    }
    group.add(bg);
    addCollider(bx, bz, 2.75, 0.62, byaw);
  }

  // ---- 10. REAL-TIME ANIMATION UPDATE (LIVE HK CLOCK HANDS + GENTLE STAR FERRY HARBOUR SWELL) ----
  const update = (elapsed: number, hourOfDay: number, _neonStrength: number) => {
    const hrs = ((hourOfDay % 12) + 12) % 12;
    const mins = ((hourOfDay - Math.floor(hourOfDay)) * 60 + 60) % 60;
    const hourAngle = -(hrs / 12) * Math.PI * 2;
    const minAngle = -(mins / 60) * Math.PI * 2;
    for (const { hour, minute } of clockHandPivots) {
      hour.rotation.z = hourAngle;
      minute.rotation.z = minAngle;
    }
    // Gentle authentic harbour swell bobbing on the moored Star Ferry
    if (mooredFerryGroup) {
      mooredFerryGroup.position.y = mooredFerryBaseY + Math.sin(elapsed * 1.15) * 0.055;
      mooredFerryGroup.rotation.z = Math.sin(elapsed * 0.82) * 0.011;
      mooredFerryGroup.rotation.x = Math.cos(elapsed * 0.65) * 0.004;
    }
  };

  return { group, update };
}
