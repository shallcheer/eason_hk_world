import { ground, hillMesh, drape } from './grade';
import { Details, Shopfronts, bankTower, hsbc, garden, walkway, streetEdges, hillside } from './architecture';
import { buildCentralHarbourfront } from './harbourfront';
import { buildVictoriaHarbourPanorama } from './victoriaPanorama';
import { buildHongKongFoliage } from './hkFoliage';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createBuildingWindowTextures,
  loadPhotoFacadeTextures,
  loadPhotoPavingTexture,
  loadPhotoRoadTexture,
} from './textures';
import { buildCentralStreetProps } from './hkStreetProps';
import { buildCentralTraffic } from './hkTraffic';
import { buildCentralCrowd } from './hkCrowd';
import {
  BuildingStyle,
  CENTRAL_BUILDINGS,
  CENTRAL_COASTLINES,
  CENTRAL_PARKS,
  CENTRAL_PIERS,
  CENTRAL_ROADS,
  CENTRAL_TRAMS,
  Pt2,
} from '../data/realCentralGIS';
import { HK_ISLAND_BUILDINGS } from '../data/hkRealCityData';
import { SeasonType } from './hkAstronomy';
import { LocalizedText } from '../i18n/translations';

export interface PolyCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  pts: Pt2[];
}

export interface SeatSpot {
  id: string;
  x: number;
  z: number;
  yaw: number; // Direction character faces when seated (-Z is yaw=0)
  /** Multi-seat lateral offsets along bench axis (Task C07) */
  seatOffsets: number[];
  /** Preferred stand-up exit offsets [forward, lateral] relative to seat yaw; auto-fallbacks if blocked */
  exitCandidates: [number, number][];
  label: LocalizedText;
}

const DEFAULT_SEAT_OFFSETS = [-0.62, 0, 0.62];
const DEFAULT_EXITS: [number, number][] = [
  [0.72, 0],
  [0.68, 0.65],
  [0.68, -0.65],
  [0.1, 1.05],
  [0.1, -1.05],
];

const mkSeat = (
  id: string,
  x: number,
  z: number,
  yaw: number,
  label: LocalizedText,
  seatOffsets = DEFAULT_SEAT_OFFSETS,
  exitCandidates = DEFAULT_EXITS
): SeatSpot => ({ id, x, z, yaw, seatOffsets, exitCandidates, label });

export const CENTRAL_SEAT_SPOTS: SeatSpot[] = [
  mkSeat('bench_pedder_bus', -125.2, 15.6, Math.PI + 0.22, { 'zh-HK': '畢打街巴士站長椅', 'zh-CN': '毕打街巴士站长椅', en: 'Pedder St Bus Stop Bench' }),
  mkSeat('bench_landmark_bus', -174.8, 34.1, 0.22, { 'zh-HK': '置地廣場巴士站長椅', 'zh-CN': '置地广场巴士站长椅', en: 'Landmark Bus Stop Bench' }),
  mkSeat('bench_star_ferry', 152.5, -514.2, -0.38, { 'zh-HK': '天星碼頭海濱木長椅', 'zh-CN': '天星码头海滨木长椅', en: 'Star Ferry Promenade Bench' }),
  mkSeat('bench_pier7_clock', 176.0, -504.2, -0.38, { 'zh-HK': '七號碼頭鐘樓前長椅', 'zh-CN': '七号码头钟楼前长椅', en: 'Pier 7 Clock Tower Bench' }),
  mkSeat('bench_piers_plaza', 238.0, -479.8, -0.38, { 'zh-HK': '中環碼頭海濱觀景椅', 'zh-CN': '中环码头海滨观景椅', en: 'Central Piers Plaza Bench' }),
  mkSeat('bench_maritime', 256.0, -472.2, -0.38, { 'zh-HK': '海事博物館海傍長椅', 'zh-CN': '海事博物馆海傍长椅', en: 'Maritime Museum Harbour Bench' }),
  // Exact Pier 9 & Pier 10 timber canopy benches synced to harbourfront.ts local (18/38/56, ±6.9)!
  mkSeat('bench_pier9_1', 335.0, -416.6, 0.33, { 'zh-HK': '九號碼頭海景長椅', 'zh-CN': '九号码头海景长椅', en: 'Pier 9 Harbour Bench' }),
  mkSeat('bench_pier9_2', 353.9, -423.1, 0.33, { 'zh-HK': '九號碼頭玻璃長廊長椅', 'zh-CN': '九号码头玻璃长廊长椅', en: 'Pier 9 Canopy Bench' }),
  mkSeat('bench_pier9_3', 349.4, -436.2, 0.33, { 'zh-HK': '九號碼頭北側觀海椅', 'zh-CN': '九号码头北侧观海椅', en: 'Pier 9 North Harbour Bench' }),
  mkSeat('bench_pier10_1', 380.7, -344.5, 0.33, { 'zh-HK': '十號碼頭海濱長椅', 'zh-CN': '十号码头海滨长椅', en: 'Pier 10 Harbour Bench' }),
  mkSeat('bench_promenade_w', 64.5, -492.5, 0, { 'zh-HK': '維港海傍木長椅', 'zh-CN': '维港海傍木长椅', en: 'Harbour Promenade Bench' }),
  mkSeat('bench_promenade_e', 92.0, -491.5, 0, { 'zh-HK': '海濱觀景長椅', 'zh-CN': '海滨观景长椅', en: 'Waterfront Bench' }),
  mkSeat('bench_wheel_plaza', 236.0, -358.0, -0.65, { 'zh-HK': '摩天輪海濱廣場長椅', 'zh-CN': '摩天轮海滨广场长椅', en: 'Observation Wheel Bench' }),
  mkSeat('bench_chater_w', 204.2, 177.0, -Math.PI / 2, { 'zh-HK': '遮打花園水池石凳', 'zh-CN': '遮打花园水池石凳', en: 'Chater Garden Basin Ledge' }),
  mkSeat('bench_chater_e', 220.0, 177.0, Math.PI / 2, { 'zh-HK': '遮打花園石凳', 'zh-CN': '遮打花园石凳', en: 'Chater Garden Bench' }),
];

export interface CentralCuratedSpot {
  id: string;
  name: LocalizedText;
  subtitle: LocalizedText;
  x: number;
  z: number;
  yaw: number;
  pitch?: number;
  alternate?: { x: number; z: number; yaw: number; pitch: number };
  color: string;
}

export const CENTRAL_CURATED_SPOTS: CentralCuratedSpot[] = [
  {
    id: 'pedder_des_voeux',
    name: { 'zh-HK': '畢打街 × 德輔道中', 'zh-CN': '毕打街 × 德辅道中', en: 'Pedder St & Des Voeux Rd C' },
    subtitle: { 'zh-HK': '置地廣場、歷山大廈、遮打大廈與叮叮車軌核心', 'zh-CN': '置地广场、历山大厦、遮打大厦与叮叮车轨核心', en: 'Landmark, Alexandra House & Central Tramway' },
    x: -149.6,
    z: 24.2,
    yaw: 0.15,
    alternate: { x:-169, z:38, yaw:-.96, pitch:-.08 },
    color: '#d9a760',
  },
  {
    id: 'star_ferry',
    name: { 'zh-HK': '中環天星碼頭 · 七號碼頭', 'zh-CN': '中环天星码头 · 七号码头', en: 'Central Star Ferry Pier 7' },
    subtitle: { 'zh-HK': '愛德華復興鐘樓、晨星號天星小輪與海濱花崗岩長廊', 'zh-CN': '爱德华复兴钟楼、晨星号天星小轮与海滨花岗岩长廊', en: 'Edwardian Clock Tower, Morning Star Ferry & granite promenade' },
    alternate: { x: 224, z: -486, yaw: 0.56, pitch: -0.05 },
    x: 154, z: -506, yaw: -0.92, pitch: -0.06,
    color: '#2dd4bf',
  },
  {
    id: 'central_pier_9',
    name: { 'zh-HK': '中環九號碼頭 · 玻璃拱頂長廊', 'zh-CN': '中环九号码头 · 玻璃拱顶长廊', en: 'Central Pier 9 Canopy' },
    subtitle: { 'zh-HK': '可步行白色弧形玻璃天幕公眾碼頭、海上巨人號巨錨與海事博物館', 'zh-CN': '可步行白色弧形玻璃天幕公众码头、海上巨人号巨锚与海事博物馆', en: 'Walkable white arched glass canopy pier, Anchor Plaza & Maritime Museum' },
    alternate: { x: 300, z: -435, yaw: -0.55, pitch: -0.05 },
    x: 319, z: -418.4, yaw: -1.254, pitch: -0.04,
    color: '#38bdf8',
  },
  {
    id: 'observation_wheel',
    name: { 'zh-HK': '香港摩天輪 · AIA 公園', 'zh-CN': '香港摩天轮 · AIA 公园', en: 'HK Observation Wheel' },
    subtitle: { 'zh-HK': '60 米海濱地標摩天輪與中環海濱廣場', 'zh-CN': '60 米海滨地标摩天轮与中环海滨广场', en: '60m waterfront Ferris wheel & harbour plaza' },
    alternate: { x:242, z:-320, yaw:-.424, pitch:-.52 },
    x: 267, z: -264, yaw: 0.064, pitch: -0.285,
    color: '#f5b762',
  },
  {
    id: 'two_ifc',
    name: { 'zh-HK': '國際金融中心 (Two IFC)', 'zh-CN': '国际金融中心 (Two IFC)', en: 'Two IFC & Finance St' },
    subtitle: { 'zh-HK': '415.8 米中環最高摩天大樓腳下', 'zh-CN': '415.8 米中环最高摩天大楼脚下', en: 'Beneath the 415.8m Two IFC skyscraper' },
    alternate: { x: 38, z: -415, yaw: 2.77, pitch: -0.42 },
    x: 53, z: -493, yaw: 2.86, pitch: -0.78,
    color: '#93c5fd',
  },
  {
    id: 'connaught_exchange',
    name: { 'zh-HK': '干諾道中 × 交易廣場', 'zh-CN': '干诺道中 × 交易广场', en: 'Connaught Rd C & Exchange Sq' },
    subtitle: { 'zh-HK': '怡和大廈、交易廣場一二座與金融動脈', 'zh-CN': '怡和大厦、交易广场一二座与金融动脉', en: 'Jardine House & Exchange Square Towers' },
    alternate: { x:-162, z:-109, yaw:-1.77, pitch:-.5 },
    x: -116, z: -77, yaw: -1.39, pitch: -0.28,
    color: '#60a5fa',
  },
  {
    id: 'queens_hsbc',
    name: { 'zh-HK': '皇后大道中 × 滙豐總行', 'zh-CN': '皇后大道中 × 汇丰总行', en: "Queen's Rd C & HSBC" },
    subtitle: { 'zh-HK': '滙豐總行、太子大廈與經典金融峽谷', 'zh-CN': '汇丰总行、太子大厦与经典金融峡谷', en: "HSBC Main Building & Queen's Rd C canyon" },
    alternate: { x:52, z:172, yaw:2.87, pitch:-.18 },
    x: 68, z: 128, yaw: 2.83, pitch: -0.39,
    color: '#f87171',
  },
  {
    id: 'chater_garden',
    name: { 'zh-HK': '遮打花園 · 長江與中銀', 'zh-CN': '遮打花园 · 长江与中银', en: 'Chater Garden & Admiralty' },
    subtitle: { 'zh-HK': '友邦金融中心、恒基宏峰、長江二期與力寶中心環抱', 'zh-CN': '友邦金融中心、恒基宏峰、长江二期与力宝中心环抱', en: 'Surrounded by AIA Central, The Henderson & Lippo' },
    alternate: { x:207, z:151, yaw:-2.94, pitch:-.76 },
    x: 204, z: 160, yaw: -2.71, pitch: -0.027,
    color: '#4ade80',
  },
  {
    id: 'lan_kwai_fong',
    name: { 'zh-HK': '蘭桂坊 · 德己立街', 'zh-CN': '兰桂坊 · 德己立街', en: 'Lan Kwai Fong' },
    subtitle: { 'zh-HK': '上坡街道、簷篷及垂直招牌', 'zh-CN': '上坡街道、檐篷及垂直招牌', en: 'Sloped street, awnings and projecting signs' },
    alternate: { x:-383, z:125, yaw:-.928, pitch:.13 },
    x: -350, z: 100, yaw: 2.218, pitch: -0.12,
    color: '#f472b6',
  },
  {
    id: 'man_kwong_bridge',
    name: { 'zh-HK': '民光街 · 天橋南端', 'zh-CN': '民光街 · 天桥南端', en: 'Man Kwong St · Footbridge' },
    subtitle: { 'zh-HK': '沿樓梯北行至海濱 · 試作段', 'zh-CN': '沿楼梯北行至海滨 · 试作段', en: 'Walk north towards the harbour · Prototype' },
    x: 83, z: -405, yaw: 0, pitch: -.16, color: '#53c4b5',
  },
  {
    id: 'queens_turn',
    name: { 'zh-HK': '畢打街 · 皇后大道中', 'zh-CN': '毕打街 · 皇后大道中', en: 'Pedder St · Queen’s Road Central' },
    subtitle: { 'zh-HK': '前行約 58 米左轉入德己立街', 'zh-CN': '前行约 58 米左转入德己立街', en: 'Turn left into D’Aguilar Street in 58 m' },
    x: -238.5, z: 91.2, yaw: .70, pitch: -.04, color: '#dc995a',
  },
];

// ========================
// GEOMETRY HELPERS (WORLD-SPACE METER UVS — ZERO STRETCHING!)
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

/**
 * Ensures consistent counter-clockwise winding in XZ so outward wall normals always point OUT.
 */
function normalizePolygonCCW(pts: Pt2[]): Pt2[] {
  if (pts.length < 3) return pts;
  // In XZ where +X right and +Z down (screen-like), signedArea > 0 means clockwise in 3D looking from +Y
  return signedArea2D(pts) > 0 ? [...pts].reverse() : pts;
}

/**
 * Builds an exact vertical prism mesh for a real OSM polygon footprint with crisp world-meter UVs!
 */
function buildPolygonPrismGeometry(
  rawPts: Pt2[],
  yBottom: number,
  yTop: number,
  uMeters: number,
  vMeters: number,
  includeRoof = true
): THREE.BufferGeometry | null {
  const pts = normalizePolygonCCW(rawPts);
  const n = pts.length;
  if (n < 3 || yTop <= yBottom) return null;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  let perim = 0;
  const h = yTop - yBottom;

  // Vertical side walls
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % n];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.05) continue;

    // Outward normal for CCW ring in XZ (Y-up): (-dz, 0, dx) normalized
    const nx = -dz / segLen;
    const nz = dx / segLen;

    const u0 = perim / uMeters;
    const u1 = (perim + segLen) / uMeters;
    const v0 = 0;
    const v1 = h / vMeters;
    perim += segLen;

    // Two triangles per wall quad (CCW from outside)
    positions.push(
      x0, yBottom, z0,
      x1, yBottom, z1,
      x1, yTop, z1,

      x0, yBottom, z0,
      x1, yTop, z1,
      x0, yTop, z0
    );
    for (let k = 0; k < 6; k++) normals.push(nx, 0, nz);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }

  // Flat roof cap triangulated accurately via Three.js ShapeUtils (earcut)
  if (includeRoof) {
    const contour = pts.map(([x, z]) => new THREE.Vector2(x, -z));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const [a, b, c] of tris) {
      const pa = pts[a];
      const pb = pts[b];
      const pc = pts[c];
      positions.push(
        pa[0], yTop, pa[1],
        pb[0], yTop, pb[1],
        pc[0], yTop, pc[1]
      );
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      // Sample tiny dark corner of texture for roof cap
      uvs.push(0.01, 0.01, 0.02, 0.01, 0.01, 0.02);
    }
  }

  if (positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Builds a flat polygon surface (for parks, piers, landmass) at exact elevation y
 */
function buildFlatPolygonGeometry(
  rawPts: Pt2[],
  y: number,
  uvScale = 18
): THREE.BufferGeometry | null {
  const pts = normalizePolygonCCW(rawPts);
  if (pts.length < 3) return null;
  const contour = pts.map(([x, z]) => new THREE.Vector2(x, -z));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  if (tris.length === 0) return null;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (const [a, b, c] of tris) {
    const pa = pts[a];
    const pb = pts[b];
    const pc = pts[c];
    positions.push(pa[0], y, pa[1], pb[0], y, pb[1], pc[0], y, pc[1]);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(
      pa[0] / uvScale, pa[1] / uvScale,
      pb[0] / uvScale, pb[1] / uvScale,
      pc[0] / uvScale, pc[1] / uvScale
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return drape(geo);
}

/**
 * Builds a continuous SMOOTH MITER-JOINED road ribbon along a real OSM street polyline
 * (eliminates overlapping jagged corners & Z-fighting!)
 */
function buildRoadRibbonGeometry(
  pts: Pt2[],
  width: number,
  y: number,
  vRepeatMeters = 18
): THREE.BufferGeometry | null {
  if (pts.length < 2) return null;
  const half = width * 0.5;
  const n = pts.length;
  const leftPts: Pt2[] = [];
  const rightPts: Pt2[] = [];
  const cumDist: number[] = [0];

  for (let i = 1; i < n; i++) {
    cumDist.push(cumDist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }

  for (let i = 0; i < n; i++) {
    let tx = 0;
    let tz = 0;
    if (i > 0) {
      const dx = pts[i][0] - pts[i - 1][0];
      const dz = pts[i][1] - pts[i - 1][1];
      const l = Math.hypot(dx, dz) || 1;
      tx += dx / l;
      tz += dz / l;
    }
    if (i < n - 1) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dz = pts[i + 1][1] - pts[i][1];
      const l = Math.hypot(dx, dz) || 1;
      tx += dx / l;
      tz += dz / l;
    }
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;

    // Perpendicular normal (smooth miter capped to avoid spikes on hairpin bends)
    const nx = -tz;
    const nz = tx;
    leftPts.push([pts[i][0] - nx * half, pts[i][1] - nz * half]);
    rightPts.push([pts[i][0] + nx * half, pts[i][1] + nz * half]);
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const v0 = cumDist[i] / vRepeatMeters;
    const v1 = cumDist[i + 1] / vRepeatMeters;
    const l0 = leftPts[i];
    const r0 = rightPts[i];
    const l1 = leftPts[i + 1];
    const r1 = rightPts[i + 1];

    positions.push(
      l0[0], y, l0[1],
      r0[0], y, r0[1],
      r1[0], y, r1[1],

      l0[0], y, l0[1],
      r1[0], y, r1[1],
      l1[0], y, l1[1]
    );
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
    uvs.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
  }

  if (positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return drape(geo);
}

// ========================
// 2D POLYGON COLLISION & REAL STREET/BUILDING QUERIES
// ========================

function pointInPoly2D(x: number, z: number, pts: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// One footprint for the rendered island, player movement and destination checks.
const coastPts = CENTRAL_COASTLINES.slice().reverse().flat();
export const landPoly: Pt2[] = [
  [1200, -180], [680, -210], ...coastPts, [-1100, -610], [-1100, 1200], [1200, 1200],
];

export function onCentralGround(x: number, z: number) {
  return x >= -465 && x <= 450 && z >= -595 && z <= 460 &&
    (z > -180 || pointInPoly2D(x, z, landPoly) || CENTRAL_PIERS.some(p => pointInPoly2D(x, z, p.pts)));
}

// Bespoke harbourfront buildings replaced by high-craft Pier 7/8/9/10 module
const BESPOKE_HARBOUR_IDS = new Set([1483823685, 31821670, 1481059280, 1481059279, 1114868226, 1114868223]);
// Pier 9 & 10 canopies + elevated Pier 7/8 open-colonnade link bridges are walkable underneath!
const WALKABLE_HARBOUR_IDS = new Set([1114868226, 1114868223, 1481059280, 1481059279]);

const buildingColliders = CENTRAL_BUILDINGS.filter(
  b => b.id !== 295407347 && !WALKABLE_HARBOUR_IDS.has(b.id) && b.h >= 6.5 && b.area >= 45
).map(({ pts }) => {
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  return { pts, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
});

function block(x:number,z:number,w:number,d:number,angle=0,dest=buildingColliders){
  const pts:Pt2[]=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[
    x+a*w/2*Math.cos(angle)+b*d/2*Math.sin(angle),z-a*w/2*Math.sin(angle)+b*d/2*Math.cos(angle)]);
  const r=Math.hypot(w,d)*.5;
  dest.push({pts,minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r});
}
block(212,177,18,11);
block(260.7,-361.6,26,13,.25);
for(const sx of [-1,1]){
  for(const x of [-32,-12,8,28])block(39+.968*x-.252*sx*30,213+.252*x+.968*sx*30,4.2,2,-.255);
  for(const x of [-21,21])block(39+.968*x-.252*sx*9,213+.252*x+.968*sx*9,5,10,-.255);
  block(39+.968*sx*3+.5,213+.252*sx*3-2,3,21,-.255);
}


// Interior POIs and offshore clicks need a ground-level approach for the 8 m arrival trigger.
export function centralApproach(x: number, z: number) {
  const test = new THREE.Vector3();
  const clear = (px: number, pz: number) => {
    if (!onCentralGround(px, pz)) return false;
    test.set(px, 0, pz);
    resolvePolygonCollisions(test, buildingColliders);
    return Math.hypot(test.x - px, test.z - pz) < 0.001 &&
      !buildingColliders.some(b => px >= b.minX && px <= b.maxX && pz >= b.minZ && pz <= b.maxZ && pointInPoly2D(px, pz, b.pts));
  };
  if (clear(x, z)) return { x, z };
  let best = { x: 60, z: -490 };
  let distance = Math.hypot(best.x - x, best.z - z);
  for (const road of CENTRAL_ROADS) {
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const px = ax + t * dx, pz = az + t * dz;
      const d = Math.hypot(px - x, pz - z);
      if (d < distance && clear(px, pz)) {
        distance = d;
        best = { x: px, z: pz };
      }
    }
  }
  return best;
}

export function resolvePolygonCollisions(
  pos: THREE.Vector3,
  colliders: PolyCollider[],
  radius = 0.72
) {
  // Keep within our ~920m x 1055m real Central walkable bounds (including full Pier 7/8/9/10 decks!)
  pos.x = Math.max(-465, Math.min(450, pos.x));
  pos.z = Math.max(-595, Math.min(460, pos.z));

  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (
        pos.x < c.minX - radius ||
        pos.x > c.maxX + radius ||
        pos.z < c.minZ - radius ||
        pos.z > c.maxZ + radius
      ) {
        continue;
      }

      const inside = pointInPoly2D(pos.x, pos.z, c.pts);
      let bestDistSq = Infinity;
      let bestCx = pos.x;
      let bestCz = pos.z;

      const pts = c.pts;
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[(i + 1) % pts.length];
        const abx = bx - ax;
        const abz = bz - az;
        const abLenSq = abx * abx + abz * abz;
        if (abLenSq < 1e-5) continue;
        const t = Math.max(0, Math.min(1, ((pos.x - ax) * abx + (pos.z - az) * abz) / abLenSq));
        const cx = ax + abx * t;
        const cz = az + abz * t;
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestCx = cx;
          bestCz = cz;
        }
      }

      if (inside) {
        const dx = bestCx - pos.x;
        const dz = bestCz - pos.z;
        const d = Math.hypot(dx, dz) || 1;
        pos.x = bestCx + (dx / d) * radius;
        pos.z = bestCz + (dz / d) * radius;
      } else if (bestDistSq < radius * radius && bestDistSq > 1e-6) {
        const d = Math.sqrt(bestDistSq);
        const push = radius - d;
        pos.x += ((pos.x - bestCx) / d) * push;
        pos.z += ((pos.z - bestCz) / d) * push;
      }
    }
  }
}

const STREET_EN_FALLBACK: Record<string, string> = {
  '畢打街': 'Pedder Street',
  '德輔道中': 'Des Voeux Road Central',
  '皇后大道中': "Queen's Road Central",
  '干諾道中': 'Connaught Road Central',
  '德己立街': "D'Aguilar Street",
  '遮打道': 'Chater Road',
  '民光街': 'Man Kwong Street',
  '民耀街': 'Man Yiu Street',
  '民祥街': 'Man Cheung Street',
  '耀星街': 'Yiu Sing Street',
  '金融街': 'Finance Street',
  '龍和道': 'Lung Wo Road',
  '雪廠街': 'Ice House Street',
  '昃臣道': 'Jackson Road',
  '美利道': 'Murray Road',
  '紅棉路': 'Cotton Tree Drive',
};

export function findNearestCentralStreet(x: number, z: number, lang: 'zh-HK' | 'zh-CN' | 'en'): string | null {
  let bestD = 34;
  let bestName: string | null = null;
  for (const r of CENTRAL_ROADS) {
    if (!r.zh && !r.en) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const abx = bx - ax;
      const abz = bz - az;
      const lenSq = abx * abx + abz * abz + 1e-6;
      const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq));
      const d = Math.hypot(x - (ax + abx * t), z - (az + abz * t));
      if (d < bestD) {
        bestD = d;
        bestName = lang === 'en' ? r.en || STREET_EN_FALLBACK[r.zh] || r.zh : r.zh || r.en;
      }
    }
  }
  return bestName;
}

export function findNearbyCentralBuilding(x: number, z: number, lang: 'zh-HK' | 'zh-CN' | 'en'): string | null {
  // Check iconic harbourfront piers & wheel first
  if (Math.hypot(x - 204, z - -536) < 48) {
    return lang === 'en' ? 'Central Star Ferry Pier 7' : '中環天星碼頭 · 七號碼頭';
  }
  if (Math.hypot(x - 294, z - -498) < 44) {
    return lang === 'en' ? 'Hong Kong Maritime Museum (Pier 8)' : '香港海事博物館 · 八號碼頭';
  }
  if (Math.hypot(x - 350, z - -428) < 38) {
    return lang === 'en' ? 'Central Public Pier 9' : '中環九號碼頭 · 玻璃拱頂';
  }
  if (Math.hypot(x - 376, z - -350) < 38) {
    return lang === 'en' ? 'Central Public Pier 10' : '中環十號碼頭 · 公眾碼頭';
  }
  if (Math.hypot(x - 260.7, z - -361.6) < 42) {
    return lang === 'en' ? 'Hong Kong Observation Wheel' : '香港摩天輪 · 中環海濱';
  }
  let bestD = 38;
  let bestName: string | null = null;
  for (const b of CENTRAL_BUILDINGS) {
    if (!b.zh && !b.en) continue;
    const d = Math.hypot(x - b.cx, z - b.cz) - Math.sqrt(b.area) * 0.45;
    if (d < bestD) {
      bestD = d;
      bestName = lang === 'en' ? b.en || b.zh : b.zh || b.en;
    }
  }
  return bestName;
}

// ========================
// MAIN WORLD BUILDER: 1:1 REAL CARVED-OUT CENTRAL HONG KONG (~10 FOOTBALL FIELDS)
// ========================

export interface CentralWorldHandles {
  root: THREE.Group;
  colliders: PolyCollider[];
  neonMaterials: THREE.MeshStandardMaterial[];
  windowMaterials: THREE.MeshStandardMaterial[];
  roadMaterials: THREE.MeshStandardMaterial[];
  foliageMaterials: THREE.MeshStandardMaterial[];
  lampLights: THREE.PointLight[];
  update: (
    dt: number,
    elapsed: number,
    neonStrength: number,
    season: SeasonType,
    hourOfDay?: number,
    isRaining?: boolean,
    playerX?: number,
    playerZ?: number,
    emptyCity?: boolean
  ) => void;
}

export function buildCentralWorld(): CentralWorldHandles {
  const root = new THREE.Group();
  const pods: THREE.Mesh[] = [];
  const colliders = [...buildingColliders];
  const neonMaterials: THREE.MeshStandardMaterial[] = [];
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const roadMaterials: THREE.MeshStandardMaterial[] = [];
  const foliageMaterials: THREE.MeshStandardMaterial[] = [];
  const lampLights: THREE.PointLight[] = [];
  const details = new Details(root,neonMaterials);
  let wheelRotor: THREE.Group | null = null;

  // ========================
  // 1. REAL CENTRAL COASTLINE LANDMASS + GRANITE SEAWALL + 4 REAL CENTRAL PIERS
  // ========================
  const sidewalkTex = loadPhotoPavingTexture('./textures/hk_sidewalk.jpg');
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    color: 0xd4d2cc,
    roughness: 0.44,
    metalness: 0.12,
  });
  roadMaterials.push(sidewalkMat);

  const landGeo = buildPolygonPrismGeometry(landPoly, -4.5, 0.0, 5.5, 5.5, true);
  if (landGeo) {
    // Re-scale roof cap UVs for real HK interlocking granite paving blocks (every 4.2m)
    const posAttr = landGeo.attributes.position;
    const normAttr = landGeo.attributes.normal;
    const uvAttr = landGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      if (normAttr.getY(i) > 0.5) {
        uvAttr.setXY(i, posAttr.getX(i) / 4.2, posAttr.getZ(i) / 4.2);
      }
    }
    uvAttr.needsUpdate = true;
    const landMesh = new THREE.Mesh(landGeo, sidewalkMat);
    landMesh.receiveShadow = true;
    root.add(landMesh);
    root.add(new THREE.Mesh(hillMesh(),sidewalkMat));
  }

  // High-craft Central Harbourfront (Piers 7/8/9/10, Clock Tower, Moored Star Ferry, Granite Promenade, Seawall & Railings)
  const harbourfront = buildCentralHarbourfront(
    neonMaterials,
    windowMaterials,
    roadMaterials,
    lampLights,
    (x, z, w, d, angle) => block(x, z, w, d, angle, colliders)
  );
  root.add(harbourfront.group);

  // ========================
  // 2. REAL CENTRAL ROAD NETWORK (REALISTIC HK WIDTHS + SMOOTH MITERED PHOTOREALISTIC ASPHALT)
  // ========================
  const majorGeos: THREE.BufferGeometry[] = [];
  const secondaryGeos: THREE.BufferGeometry[] = [];
  const pedGeos: THREE.BufferGeometry[] = [];

  for (const r of CENTRAL_ROADS) {
    // True-to-life Central HK widths so granite sidewalks stay realistically wide beside shops
    if (r.hw === 'trunk' || r.hw === 'primary' || r.hw === 'secondary') {
      const realW = r.hw === 'trunk' ? 9.6 : r.hw === 'primary' ? 8.2 : 7.0;
      const g = buildRoadRibbonGeometry(r.pts, realW, 0.055, 16);
      if (g) majorGeos.push(g);
    } else if (r.hw === 'tertiary' || r.hw === 'unclassified' || r.hw === 'residential' || r.hw === 'service') {
      const realW = r.hw === 'service' ? r.w : r.hw === 'tertiary' ? 5.6 : 4.6;
      const g = buildRoadRibbonGeometry(r.pts, realW, 0.042, 14);
      if (g) secondaryGeos.push(g);
    } else {
      const g = buildRoadRibbonGeometry(r.pts, 3.6, 0.026, 10);
      if (g) pedGeos.push(g);
    }
  }

  const majorRoadTex = loadPhotoRoadTexture('./textures/hk_asphalt.jpg', true);
  // Task B03: Explicit tiered polygonOffset across road layers prevents low-angle & overhead Z-fighting
  const majorRoadMat = new THREE.MeshStandardMaterial({
    map: majorRoadTex,
    color: 0xced4dc,
    roughness: 0.36,
    metalness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  roadMaterials.push(majorRoadMat);

  if (majorGeos.length > 0) {
    const merged = mergeGeometries(majorGeos);
    if (merged) {
      const m = new THREE.Mesh(merged, majorRoadMat);
      m.renderOrder = 1;
      root.add(m);
    }
  }

  const secRoadTex = loadPhotoRoadTexture('./textures/hk_asphalt.jpg', false);
  const secRoadMat = new THREE.MeshStandardMaterial({
    map: secRoadTex,
    color: 0xbac0c9,
    roughness: 0.42,
    metalness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  roadMaterials.push(secRoadMat);
  if (secondaryGeos.length > 0) {
    const merged = mergeGeometries(secondaryGeos);
    if (merged) root.add(new THREE.Mesh(merged, secRoadMat));
  }

  const pedMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    color: 0xc2c6cc,
    roughness: 0.48,
    metalness: 0.12,
  });
  roadMaterials.push(pedMat);
  if (pedGeos.length > 0) {
    const merged = mergeGeometries(pedGeos);
    if (merged) root.add(new THREE.Mesh(merged, pedMat));
  }

  // Real Hong Kong Tramway Steel Rails along Des Voeux Rd C!
  const tramGeos: THREE.BufferGeometry[] = [];
  // Continuous inset track bed across gaps between OSM carriageways.
  const trackBeds: THREE.BufferGeometry[] = [];
  for (const line of CENTRAL_TRAMS) {
    let gap=30;
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[x1,z1]=line[i];
      const l=Math.hypot(x1-x,z1-z);
      if(l<.1)continue;
      details.bar([x,ground(x,z)+5.8,z],[x1,ground(x1,z1)+5.8,z1],.038,0x242928);
      if(gap>28){
        // Task B07: Place overhead tramway catenary span masts cleanly outside carriageway clearance envelope (11.4m lateral kerb offset)
        const nx=(z1-z)/l,nz=(x-x1)/l;
        const left:[number,number,number]=[x+nx*11.4,ground(x,z)+6.6,z+nz*11.4];
        const right:[number,number,number]=[x-nx*11.4,ground(x,z)+6.6,z-nz*11.4];
        details.bar(left,[x,ground(x,z)+5.8,z],.032,0x293638);
        details.bar(right,[x,ground(x,z)+5.8,z],.032,0x293638);
        for(const a of [left,right]){
          details.bar([a[0],ground(a[0],a[2]),a[2]],a,.105,0x364648);
          block(a[0], a[2], 0.3, 0.3, 0, colliders);
        }
        gap=0;
      }
      gap+=l;
    }
    const bed = buildRoadRibbonGeometry(line, 3.85, 0.049, 9);
    if (bed) trackBeds.push(bed);
    for (const offset of [-0.55, 0.55]) {
      const shifted: Pt2[] = line.map((pt, idx) => {
        const next = line[Math.min(line.length - 1, idx + 1)];
        const prev = line[Math.max(0, idx - 1)];
        const dx = next[0] - prev[0];
        const dz = next[1] - prev[1];
        const len = Math.hypot(dx, dz) || 1;
        return [pt[0] + (-dz / len) * offset, pt[1] + (dx / len) * offset];
      });
      const tg = buildRoadRibbonGeometry(shifted, 0.14, 0.08, 12);
      if (tg) tramGeos.push(tg);
    }
  }
  if (trackBeds.length) root.add(new THREE.Mesh(mergeGeometries(trackBeds), secRoadMat));
  if (tramGeos.length > 0) {
    const mergedTrams = mergeGeometries(tramGeos);
    if (mergedTrams) {
      const tm = new THREE.Mesh(
        mergedTrams,
        new THREE.MeshStandardMaterial({
          color: 0x9ca5af,
          metalness: 0.45,
          roughness: 0.32,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      tm.renderOrder = 2;
      root.add(tm);
    }
  }

  // ========================
  // 3. REAL PARKS & PLAZAS + GPU-INSTANCED SEASONAL HK TREES
  // ========================
  const parkGeos: THREE.BufferGeometry[] = [];
  const treeCoords: [number, number, number][] = [];

  for (const park of CENTRAL_PARKS) {
    if(park.zh.includes('碼頭海濱')||park.zh.includes('摩天輪')) continue;
    const pg = buildFlatPolygonGeometry(park.pts, 0.022, 14);
    if (pg) parkGeos.push(pg);

    // Scatter trees inside real park bounding boxes
    const xs = park.pts.map((p) => p[0]);
    const zs = park.pts.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    if(park.zh==='遮打花園'){
      for(const line of [[[206,135],[201,166],[201,192],[210,234]],[[159,193],[201,192],[223,192],[260,199]],[[195,131],[223,160],[223,192],[218,234]],[[164,166],[201,166],[223,166],[266,160]]] as Pt2[][]){
        const path=buildRoadRibbonGeometry(line,4.4,0.082,5);
        if(path)root.add(new THREE.Mesh(path,sidewalkMat));
      }
      garden(details);
    }
    for (let tx = minX + 7; tx < maxX - 5; tx += 15) {
      for (let tz = minZ + 7; tz < maxZ - 5; tz += 15) {
        if (pointInPoly2D(tx, tz, park.pts)) {
          // Keep Hong Kong Observation Wheel plaza wide open
          if (Math.hypot(tx - 260.7, tz - -361.6) < 46) continue;
          if(park.zh==='遮打花園' && (Math.abs(tx-212)<23 || Math.abs(tz-192)<6 || Math.abs(tz-166)<5))continue;
          const x=tx+3*Math.sin(tx*7+tz),z=tz+4*Math.cos(tx+tz*6);
          if(!pointInPoly2D(x,z,park.pts)||!onCentralGround(x,z))continue;
          const size=1.08+.36*Math.sin(x*z);
          treeCoords.push([x,z,size]);
        }
      }
    }
  }

  if (parkGeos.length > 0) {
    const mergedParks = mergeGeometries(parkGeos);
    if (mergedParks) {
      const parkMat = new THREE.MeshStandardMaterial({ color: 0x1e382c, roughness: 0.88 });
      foliageMaterials.push(parkMat);
      root.add(new THREE.Mesh(mergedParks, parkMat));
    }
  }

  // Real Botanical Hong Kong Banyan Trees & Waterfront Royal Palms (ZERO plastic icosahedron spheres!)
  const palmCoords: [number, number, number][] = [
    // Hong Kong Observation Wheel / AIA Vitality Park waterfront palms
    [226, -340, 1.05], [238, -325, 1.12], [254, -314, 1.0], [274, -314, 1.08], [290, -326, 1.02],
    [296, -348, 1.1], [295, -372, 1.05], [284, -392, 1.0], [234, -384, 1.08], [224, -364, 1.02],
    // Man Kwong Street & Central Harbourfront Promenade palm accents
    [136, -514, 0.96], [116, -522, 1.02], [96, -528, 0.98], [58, -538, 1.05],
    [252, -456, 0.96], [298, -424, 1.02], [322, -378, 1.04],
    // Chater Garden stately palm accents
    [188, 152, 1.0], [236, 152, 1.02], [188, 202, 0.98], [236, 202, 1.0],
  ];
  const hkFoliage = buildHongKongFoliage(
    treeCoords,
    palmCoords,
    (x, z, w, d, angle) => block(x, z, w, d, angle, colliders)
  );
  root.add(hkFoliage.group);

  // ========================
  // 4. 340 REAL CENTRAL HONG KONG EXTRUDED POLYGON BUILDINGS + LIT GROUND-FLOOR SHOP SKIRTS
  // ========================
  const styleBuckets: Record<BuildingStyle, THREE.BufferGeometry[]> = {
    ifc: [],
    jardine: [],
    hsbc: [],
    boc: [],
    glass_tower: [],
    heritage: [],
    commercial: [],
    lowrise: [],
    pier: [],
  };
  const fronts=new Shopfronts(details);
  for (const b of CENTRAL_BUILDINGS) {
    if (b.id === 25604760 || BESPOKE_HARBOUR_IDS.has(b.id)) continue;
    const levels=b.pts.map(([x,z])=>ground(x,z));
    const yMin=Math.min(...levels), yMax=Math.max(...levels);
    const base=ground(b.cx,b.cz);
    const retail=b.h>=14 && b.style!=='pier' && b.style!=='heritage' && b.style!=='hsbc' && b.cz>-330 && b.cz<320;
    const podiumH=b.style==='hsbc'?base+12:retail?Math.min(yMax+5.3,base+b.h-1):yMin-3;
    if(retail)fronts.build(b,normalizePolygonCCW(b.pts),podiumH);
    const uScale =
      b.style === 'jardine'
        ? 14
        : b.style === 'heritage' || b.style === 'commercial'
          ? 20
          : b.style === 'lowrise'
            ? 16
            : 22;
    const vScale =
      b.style === 'jardine'
        ? 22
        : b.style === 'heritage' || b.style === 'commercial'
          ? 22
          : b.style === 'lowrise'
            ? 20
            : 26;
    const shaft = buildPolygonPrismGeometry(b.pts, podiumH, base+(b.id===25589595?396:b.h), uScale, vScale, true);
    if (shaft) {
      if(b.style==='commercial' && b.h>=38 && b.id%3!==0){
        const uv=shaft.attributes.uv;
        for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*.55,uv.getY(j)*.26);
      }
      const style=b.style==='commercial' && (b.h<38||b.id%3===0)?'heritage':b.style;
      styleBuckets[style].push(shaft);
      // Task D04: Architectural rooftop mechanical penthouses, HVAC louver chillers, BMU window-cleaning davits & lightning spires
      if (b.h >= 48 && b.area >= 320 && b.id !== 25589595 && b.id !== 25604760) {
        const roofY = base + b.h;
        const pw = Math.min(18, Math.sqrt(b.area) * 0.38);
        const pd = Math.min(14, Math.sqrt(b.area) * 0.3);
        const ph = 3.2 + (b.id % 4) * 0.85;
        details.box(b.cx, roofY + ph * 0.5, b.cz, pw, ph, pd, 0x5c646d);
        details.box(b.cx + pw * 0.22, roofY + ph + 0.9, b.cz - pd * 0.15, pw * 0.38, 1.8, pd * 0.36, 0x7b848e);
        if (b.h >= 90) {
          details.bar([b.cx, roofY + ph, b.cz], [b.cx, roofY + ph + 9.5, b.cz], 0.14, 0xb8c2cc);
        }
      }
    }
  }

  // Photorealistic Hong Kong Architectural Facade Materials (with real matched window Emissive Maps!)
  // Only outside the walking bounds, excluding sculpted East/West hero landmarks in victoriaPanorama.ts.
  const outerHeroExclusions: [number, number, number][] = [
    [-464, -278, 52],   // The Center
    [-762, -612, 75],   // Shun Tak Centre
    [1504, 245, 65],    // Central Plaza
    [1288, 835, 50],    // Hopewell Centre
  ];
  for (const [x, z, w, h, d] of HK_ISLAND_BUILDINGS) {
    const a = w / 2, b = d / 2;
    if (x + a >= -465 && x - a <= 450 && z - b <= 460) continue;
    if (outerHeroExclusions.some(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) < hr)) continue;
    const ring: Pt2[] = [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
    const prism = buildPolygonPrismGeometry(ring, -4, ground(x, z) + h, 22, 25, true);
    if (prism) styleBuckets[h > 145 ? 'glass_tower' : 'lowrise'].push(prism);
  }
  const glassTex = loadPhotoFacadeTextures('./textures/hk_glass_tower.jpg', 105);
  const heritageTex = loadPhotoFacadeTextures('./textures/hk_heritage_landmark.jpg', 112, THREE.RepeatWrapping, 0.03, 0.04);
  const tongLauTex = loadPhotoFacadeTextures('./textures/hk_tong_lau.jpg', 110);
  const jardineTex = createBuildingWindowTextures(178, 'jardine');

  const makePhotoMat = (
    pair: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture },
    tint: number,
    emColor: number,
    roughness: number,
    metalness: number
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      map: pair.map,
      emissiveMap: pair.emissiveMap,
      color: tint,
      emissive: new THREE.Color(emColor),
      emissiveIntensity: 0.92,
      roughness,
      metalness,
    });
    windowMaterials.push(mat);
    return mat;
  };

  // Use real photorealistic architectural facade textures for commercial towers (eliminates black-box daytime yellow squares!)
  const styleMaterials: Record<BuildingStyle, THREE.MeshStandardMaterial> = {
    ifc: makePhotoMat(glassTex, 0xdcecf8, 0xfff0d4, 0.22, 0.54),
    jardine: makePhotoMat(jardineTex, 0xe8ecf0, 0xffe4b3, 0.34, 0.44),
    hsbc: makePhotoMat(glassTex, 0xcad9e6, 0xf0f6ff, 0.24, 0.6),
    boc: makePhotoMat(glassTex, 0xb6d0e8, 0xd8efff, 0.18, 0.64),
    glass_tower: makePhotoMat(glassTex, 0xcfdbe6, 0xffe6bd, 0.26, 0.46),
    heritage: makePhotoMat(heritageTex, 0xf2ece2, 0xffe0aa, 0.62, 0.14),
    commercial: makePhotoMat(glassTex, 0xd8d7d2, 0xffe2b3, 0.38, 0.32),
    lowrise: makePhotoMat(tongLauTex, 0xe6e0d6, 0xffd599, 0.58, 0.12),
    pier: makePhotoMat(heritageTex, 0xd4dde6, 0xe0f0ff, 0.48, 0.22),
  };

  (Object.keys(styleBuckets) as BuildingStyle[]).forEach((st) => {
    const list = styleBuckets[st];
    if (list.length === 0) return;
    const merged = mergeGeometries(list);
    if (merged) {
      const m = new THREE.Mesh(merged, styleMaterials[st]);
      root.add(m);
    }
  });

  // 3 Distinct Photorealistic Central HK Storefront Sets (11 varied real shop bays!)
  const storefrontClassic = loadPhotoFacadeTextures('./textures/hk_storefronts.jpg', 88, THREE.ClampToEdgeWrapping, 0.0, 0.02);
  const storefrontLuxury = loadPhotoFacadeTextures('./textures/hk_storefronts_luxury.jpg', 92, THREE.ClampToEdgeWrapping, 0.01, 0.02);
  const storefrontLocal = loadPhotoFacadeTextures('./textures/hk_storefronts_local.jpg', 92, THREE.ClampToEdgeWrapping, 0.01, 0.04);
  fronts.finish(
    root,
    { classic: storefrontClassic, luxury: storefrontLuxury, local: storefrontLocal },
    neonMaterials
  );

  // Add sculpted wooden & cast-iron HK waterfront promenade benches matching CENTRAL_SEAT_SPOTS
  const benchWood = 0x5c3e2a;
  const benchIron = 0x1d232b;
  for (const [bx, bz, byaw] of [
    [64.5, -492.5, 0],
    [92.0, -491.5, 0],
    [236.0, -358.0, -0.65],
  ]) {
    const bh = ground(bx, bz);
    details.box(bx, bh + 0.46, bz, 2.4, 0.09, 0.56, benchWood, byaw);
    details.box(
      bx + Math.sin(byaw) * 0.24,
      bh + 0.78,
      bz + Math.cos(byaw) * 0.24,
      2.4,
      0.38,
      0.08,
      benchWood,
      byaw
    );
    details.box(bx - Math.cos(byaw) * 0.95, bh + 0.24, bz + Math.sin(byaw) * 0.95, 0.1, 0.48, 0.52, benchIron, byaw);
    details.box(bx + Math.cos(byaw) * 0.95, bh + 0.24, bz - Math.sin(byaw) * 0.95, 0.1, 0.48, 0.52, benchIron, byaw);
    block(bx, bz, 2.35, 0.58, byaw, colliders);
  }
  hsbc(details);bankTower(root,details,styleMaterials.boc);walkway(details);
  hillside(details, (x,z,w,d,angle) => block(x,z,w,d,angle,colliders));

  // Luminous crown accents on real Two IFC (11.0, -346.6, h=415.8)
  {
    const ifcCrownMat = new THREE.MeshStandardMaterial({
      color: 0xe6f4ff,
      emissive: 0x99d4ff,
      emissiveIntensity: 1.5,
    });
    neonMaterials.push(ifcCrownMat);
    for(let i=0;i<5;i++){
      const ring=new THREE.Mesh(new THREE.CylinderGeometry(26-i,27-i,3.96,16),i%2===1?ifcCrownMat:styleMaterials.ifc);
      ring.position.set(11,397.98+i*3.96,-346.6);root.add(ring);
    }
    for(let i=0;i<36;i++){
      const a=i*Math.PI/18;
      details.box(11+25*Math.sin(a),405.9,-346.6+25*Math.cos(a),.55,19.8,.85,0xabc8ce,a);
    }
  }

  // ========================
  // 5. SCULPTED 60M HONG KONG OBSERVATION WHEEL (香港摩天輪) AT REAL (260.7, -361.6)
  // Authentic pearl-white panoramic glass capsules, twin truss rim, central hub ring & AIA plaza!
  // ========================
  {
    const wx = 260.7;
    const wz = -361.6;
    const wheelGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.68, roughness: 0.28 });
    const glowRimMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d6,
      emissive: 0xe5b869,
      emissiveIntensity: 0.72,
      roughness: 0.32,
      metalness: 0.45,
    });
    neonMaterials.push(glowRimMat);

    // Manicured AIA Vitality Park landscaped circular lawn apron surrounding the wheel plaza
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x2f5a38, roughness: 0.9 });
    foliageMaterials.push(lawnMat);
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(36, 36.5, 0.08, 36), lawnMat);
    lawn.position.set(0, 0.03, 0);
    lawn.receiveShadow = true;
    wheelGroup.add(lawn);
    const plazaDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 20.4, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0xc9c7c0, roughness: 0.75 })
    );
    plazaDeck.position.set(0, 0.06, 0);
    plazaDeck.receiveShadow = true;
    wheelGroup.add(plazaDeck);

    // Sleek tapered white tubular A-frame support legs
    for (const side of [-4.6, 4.6]) {
      for (const tilt of [-0.27, 0.27]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 36.2, 12), steelMat);
        leg.position.set(tilt * 26, 17, side);
        leg.rotation.z = tilt;
        wheelGroup.add(leg);
      }
    }

    // Rotating wheel rim, central hub, slender tension spokes & 42 authentic Hong Kong white panoramic glass capsules!
    const rotor = new THREE.Group();
    rotor.position.set(0, 33, 0);
    for (const zOff of [-1.4, 1.4]) {
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(27, 0.34, 10, 56), glowRimMat);
      outerRim.position.z = zOff;
      rotor.add(outerRim);
    }
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(21.5, 0.24, 8, 42), steelMat);
    rotor.add(innerRim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 7.6, 20), steelMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    const hubGlow = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.18, 8, 24), glowRimMat);
    hubGlow.position.z = 3.85;
    rotor.add(hubGlow);
    const hubGlowBack = hubGlow.clone();
    hubGlowBack.position.z = -3.85;
    rotor.add(hubGlowBack);

    // Authentic HK Observation Wheel pearl-white body + panoramic tinted glass wrap + warm night cabin glow
    const cabinShellMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.28, metalness: 0.24 });
    const cabinGlassMat = new THREE.MeshStandardMaterial({
      color: 0x1f3644,
      emissive: 0xffd89e,
      emissiveIntensity: 0.55,
      metalness: 0.58,
      roughness: 0.16,
    });
    windowMaterials.push(cabinGlassMat);

    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 27, 5), steelMat);
      spoke.position.set(Math.cos(ang) * 13.5, Math.sin(ang) * 13.5, 0);
      spoke.rotation.z = ang - Math.PI / 2;
      rotor.add(spoke);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.05, 0.72, 12), cabinShellMat);
      pod.position.set(Math.cos(ang) * 27.15, Math.sin(ang) * 27.15, 0);
      // Panoramic curved tinted glass middle band
      const glassBand = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 1.22, 12), cabinGlassMat);
      glassBand.position.y = 0.08;
      pod.add(glassBand);
      // Rounded pearl-white roof cap & slim suspension yoke
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.16, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), cabinShellMat);
      cap.scale.set(1, 0.48, 1);
      cap.position.y = 0.65;
      pod.add(cap);
      const bottomBowl = new THREE.Mesh(new THREE.SphereGeometry(1.06, 12, 6, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), cabinShellMat);
      bottomBowl.scale.set(1, 0.42, 1);
      bottomBowl.position.y = -0.34;
      pod.add(bottomBowl);

      pods.push(pod);
      rotor.add(pod);
    }

    // Sleek modern glass boarding pavilion, ticket kiosk & queue barrier beneath the wheel (Task E12)
    details.box(wx, 1.9, wz, 26.5, 3.6, 13.2, 0x3b5460, 0.25, 'glass');
    details.box(wx, 3.85, wz, 28.4, 0.36, 14.8, 0xe8e9eb, 0.25);
    // Ticket booth kiosk & stanchion queue rail at wheel plaza entrance
    details.box(wx - 16.2, 1.5, wz + 11.8, 4.4, 2.9, 3.2, 0x26323e, 0.25);
    details.box(wx - 16.2, 3.05, wz + 11.8, 5.1, 0.22, 3.9, 0xd9a760, 0.25);
    block(wx - 16.2, wz + 11.8, 4.5, 3.3, 0.25, colliders);
    for (let q = -2; q <= 2; q++) {
      details.box(wx - 8 + q * 2.4, 0.55, wz + 13.2, 0.08, 1.05, 0.08, 0xbac3ce, 0.25);
    }
    details.box(wx - 8, 0.96, wz + 13.2, 10.2, 0.06, 0.06, 0xbac3ce, 0.25);
    wheelGroup.add(rotor);
    wheelGroup.position.set(wx, 0, wz);
    wheelGroup.rotation.y = 0.25;
    root.add(wheelGroup);
    wheelRotor = rotor;
  }

  // Warm Hong Kong Nightlife Streetlamp Pools along sloped Lan Kwai Fong (D'Aguilar St) so uphill carriageway never goes pitch-black!
  for (const [lx, lz] of [
    [-286, 56],
    [-318, 79],
    [-352, 102],
    [-388, 127],
  ]) {
    const lkfLight = new THREE.PointLight(0xffcb80, 14, 34, 1.65);
    lkfLight.position.set(lx, ground(lx, lz) + 5.8, lz);
    root.add(lkfLight);
    lampLights.push(lkfLight);
  }

  // ========================
  streetEdges(details);
  details.flush();
  const streetProps = buildCentralStreetProps(neonMaterials, (x,z,w,d,angle) => block(x,z,w,d,angle,colliders));
  for(const prop of streetProps.group.children)prop.position.y+=ground(prop.position.x,prop.position.z);
  root.add(streetProps.group);
  lampLights.push(...streetProps.lampLights);

  // ========================
  // 7. WARM STREETLAMPS ALONG KEY CENTRAL AVENUES & WATERFRONT (GPU-INSTANCED POLES + BULBS!)
  // ========================
  const lampPts: Pt2[] = [];
  const carriageways = CENTRAL_ROADS.filter(r =>
    ['trunk', 'primary', 'secondary', 'service', 'tertiary', 'residential', 'unclassified'].includes(r.hw));
  const lanes = [
    ...carriageways.map(r => ({ pts: r.pts, margin: r.w * 0.45 })),
    ...CENTRAL_TRAMS.map(pts => ({ pts, margin: 2.6 })),
  ];
  const onLane = (x: number, z: number) => lanes.some(({ pts, margin }) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      if (x < Math.min(ax, bx) - margin || x > Math.max(ax, bx) + margin ||
          z < Math.min(az, bz) - margin || z > Math.max(az, bz) + margin) continue;
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - t * dx, z - az - t * dz) < margin) return true;
    }
    return false;
  });
  for (const r of CENTRAL_ROADS) {
    if (r.hw !== 'primary' && r.hw !== 'secondary' && r.hw !== 'trunk') continue;
    for (let i = 0; i < r.pts.length; i += 2) {
      // Pole placement follows the kerb, not the OSM carriageway centreline.
      const [ax, az] = r.pts[Math.max(0, i - 1)];
      const [bx, bz] = r.pts[Math.min(r.pts.length - 1, i + 1)];
      const scale = (r.w * 0.5 + 0.35) / (Math.hypot(bx - ax, bz - az) || 1);
      const lx = r.pts[i][0] - (bz - az) * scale;
      const lz = r.pts[i][1] + (bx - ax) * scale;
      if (!onCentralGround(lx, lz) || colliders.some(b => lx >= b.minX && lx <= b.maxX &&
        lz >= b.minZ && lz <= b.maxZ && pointInPoly2D(lx, lz, b.pts))) continue;
      if (Math.abs(lx) > 440 || Math.abs(lz) > 490) continue;
      // Keep Pedder St × Des Voeux Rd C hero intersection center clear of stray middle-of-road poles
      if (Math.hypot(lx - -149.6, lz - 24.2) < 16) continue;
      if (lampPts.some(([ox, oz]) => Math.hypot(lx - ox, lz - oz) < 38)) continue;
      if (!onLane(lx, lz)) lampPts.push([lx, lz]);
    }
  }
  if (lampPts.length > 0) {
    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.07, 0.12, 6.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x222831, metalness: 0.72, roughness: 0.35 }),
      lampPts.length
    );
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffebb8,
      emissive: 0xffcf7d,
      emissiveIntensity: 1.5,
    });
    neonMaterials.push(bulbMat);
    const bulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), bulbMat, lampPts.length);
    const dummy = new THREE.Object3D();
    lampPts.forEach(([lx, lz], idx) => {
      dummy.position.set(lx, 3.4+ground(lx,lz), lz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);
      // Task C01: Register solid lamp column collider so players slide around poles instead of walking through!
      block(lx, lz, 0.28, 0.28, 0, colliders);

      dummy.position.set(lx, 6.9+ground(lx,lz), lz);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(idx, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    root.add(poleInst);
    root.add(bulbInst);
  }

  // ========================
  // 8. 360° REAL HONG KONG VICTORIA HARBOUR PANORAMA
  // (Tsim Sha Tsui Cape, West Kowloon ICC/M+/Arch, Wan Chai HKCEC/Central Plaza, Sheung Wan & Sculpted Mountains!)
  // ========================
  const panorama = buildVictoriaHarbourPanorama(
    glassTex,
    heritageTex,
    neonMaterials,
    windowMaterials,
    foliageMaterials
  );
  root.add(panorama.group);

  // Tasks G09, G10, G12 & H01-H05: Living Central HK Traffic (Trams, Buses, Red Taxis) & Commuter-Tide Crowd
  const traffic = buildCentralTraffic(neonMaterials);
  root.add(traffic.group);
  const crowd = buildCentralCrowd(44);
  root.add(crowd.group);

  root.traverse(o=>{
    if(o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)){
      o.receiveShadow=true;
      o.castShadow=o.geometry.type!=='PlaneGeometry' && o.position.z>-1000 && !roadMaterials.includes(o.material);
    }
  });

  const seasonLeafColors: Record<SeasonType, THREE.Color> = {
    spring: new THREE.Color('#2d6b4f'),
    summer: new THREE.Color('#1f573d'),
    autumn: new THREE.Color('#6b532e'),
    winter: new THREE.Color('#27403e'),
  };

  const update = (
    dt: number,
    elapsed: number,
    neonStrength: number,
    season: SeasonType,
    hourOfDay = 17.5,
    isRaining = false,
    playerX = 0,
    playerZ = 0,
    emptyCity = false
  ) => {
    streetProps.update(elapsed);
    harbourfront.update(elapsed, hourOfDay, neonStrength);
    panorama.update(elapsed, neonStrength, season);
    traffic.group.visible = !emptyCity;
    if (!emptyCity) traffic.update(dt, elapsed, neonStrength > 0.4, isRaining);
    crowd.update(dt, elapsed, hourOfDay, isRaining, playerX, playerZ, emptyCity);
    // Smoothly turn the real Hong Kong Observation Wheel!
    if (wheelRotor) {
      wheelRotor.rotation.z = elapsed * 0.036;
      for(const pod of pods)pod.rotation.z=-wheelRotor.rotation.z;
    }
    const targetLeaf = seasonLeafColors[season];
    for (const fm of foliageMaterials) {
      fm.color.lerp(targetLeaf, Math.min(1, dt * 2.5));
    }
    hkFoliage.updateSeason(dt, season, elapsed);
  };

  return {
    root,
    colliders,
    neonMaterials,
    windowMaterials,
    roadMaterials,
    foliageMaterials,
    lampLights,
    update,
  };
}
