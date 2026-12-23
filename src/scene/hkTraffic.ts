import * as THREE from 'three';
import { CENTRAL_TRAMS, Pt2 } from '../data/realCentralGIS';
import { ground } from './grade';

export interface HKTrafficSystem {
  group: THREE.Group;
  update: (dt: number, elapsed: number, isNight: boolean, isRaining: boolean) => void;
}

interface PathSample {
  x: number;
  z: number;
  yaw: number;
  dist: number;
}

interface VehicleAgent {
  mesh: THREE.Group;
  kind: 'tram' | 'bus' | 'taxi';
  path: PathSample[];
  totalLen: number;
  s: number; // distance along path
  baseSpeed: number;
  currentSpeed: number;
  stopCheckZ?: number;
  phaseGroup: 0 | 1;
}

function samplePolyline(pts: Pt2[]): { samples: PathSample[]; totalLen: number } {
  const samples: PathSample[] = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    if (i > 0) {
      total += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    }
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const prev = pts[Math.max(0, i - 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const yaw = Math.atan2(dx, dz);
    samples.push({ x, z, yaw, dist: total });
  }
  return { samples, totalLen: Math.max(1, total) };
}

function evalPath(samples: PathSample[], totalLen: number, rawS: number): { x: number; z: number; yaw: number } {
  const s = ((rawS % totalLen) + totalLen) % totalLen;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    if (s <= b.dist || i === samples.length - 1) {
      const span = Math.max(0.001, b.dist - a.dist);
      const t = Math.max(0, Math.min(1, (s - a.dist) / span));
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        yaw: a.yaw,
      };
    }
  }
  return { x: samples[0].x, z: samples[0].z, yaw: samples[0].yaw };
}

function buildDoubleDeckerTram(
  bodyColor: number,
  headMat: THREE.MeshStandardMaterial,
  tailMat: THREE.MeshStandardMaterial,
  cabinMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.6 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.36, metalness: 0.25 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.45 });

  // Lower deck + upper deck iconic narrow Hong Kong Tramway proportions (2.05m wide x 4.4m tall x 8.8m long)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.05, 8.8), bodyMat);
  lower.position.y = 1.32;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.95, 8.6), creamMat);
  upper.position.y = 3.28;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.35, 8.75), bodyMat);
  stripe.position.y = 2.42;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 8.4), darkMat);
  roof.position.y = 4.3;
  // Cabin windows band (glows warmly at night)
  const winLower = new THREE.Mesh(new THREE.BoxGeometry(2.09, 0.78, 7.6), cabinMat);
  winLower.position.y = 1.62;
  const winUpper = new THREE.Mesh(new THREE.BoxGeometry(2.07, 0.85, 7.8), cabinMat);
  winUpper.position.y = 3.45;
  // Overhead pantograph arm
  const panto = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.9), darkMat);
  panto.position.set(0, 4.9, 0);
  // Headlights & Taillights
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.08), headMat);
  hl.position.set(0, 0.95, 4.42);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.08), tailMat);
  tl.position.set(0, 0.95, -4.42);
  // Bogie chassis
  const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.45, 5.4), darkMat);
  bogie.position.y = 0.24;

  g.add(lower, upper, stripe, roof, winLower, winUpper, panto, hl, tl, bogie);
  return g;
}

function buildDoubleDeckerBus(
  livery: 'citybus' | 'kmb',
  headMat: THREE.MeshStandardMaterial,
  tailMat: THREE.MeshStandardMaterial,
  cabinMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const primary = livery === 'citybus' ? 0xeab308 : 0xb91c1c;
  const accent = livery === 'citybus' ? 0xdc2626 : 0xd6b575;
  const bodyMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.34, metalness: 0.24 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.36, metalness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4.15, 11.4), bodyMat);
  body.position.y = 2.38;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.52, 11.45), accentMat);
  band.position.y = 2.25;
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.95, 10.2), cabinMat);
  win1.position.y = 1.65;
  const win2 = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.02, 10.6), cabinMat);
  win2.position.y = 3.58;
  // Front LED route display
  const dest = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.32, 0.08), headMat);
  dest.position.set(0, 2.75, 5.72);
  // Headlights & Taillights
  for (const sx of [-0.88, 0.88]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), headMat);
    hl.position.set(sx, 0.88, 5.72);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.08), tailMat);
    tl.position.set(sx, 0.96, -5.72);
    g.add(hl, tl);
  }
  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 2.6, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-3.6, 2.4, 3.8]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(0, 0.48, wz);
    g.add(w);
  }
  g.add(body, band, win1, win2, dest);
  return g;
}

function buildHongKongRedTaxi(
  headMat: THREE.MeshStandardMaterial,
  tailMat: THREE.MeshStandardMaterial,
  cabinMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.28, metalness: 0.36 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.26, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.72 });

  // Classic Crown Comfort Hong Kong urban red taxi + silver roof!
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.76, 4.55), redMat);
  lower.position.y = 0.68;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.62, 2.35), silverMat);
  cabin.position.set(0, 1.32, -0.15);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.46, 2.05), cabinMat);
  glass.position.set(0, 1.3, -0.15);
  // Glowing TAXI roof dome
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.22), headMat);
  sign.position.set(0, 1.72, 0.15);
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.07), headMat);
    hl.position.set(sx, 0.72, 2.29);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.07), tailMat);
    tl.position.set(sx, 0.76, -2.29);
    g.add(hl, tl);
  }
  const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 1.84, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-1.35, 1.35]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(0, 0.31, wz);
    g.add(w);
  }
  g.add(lower, cabin, glass, sign);
  return g;
}

/**
 * Tasks G09, G10, G12: Authentic Hong Kong Central living traffic system.
 * - Double-decker HK Trams along real Des Voeux Rd Central tracks (CENTRAL_TRAMS)
 * - Double-decker Citybus/KMB buses & Red Taxis on left-hand-drive Connaught Rd C / Chater Rd / Des Voeux Rd
 * - Synchronized with the unified 28s Central traffic light phase table to avoid intersection collisions!
 */
export function buildCentralTraffic(neonMaterials: THREE.MeshStandardMaterial[]): HKTrafficSystem {
  const group = new THREE.Group();
  const agents: VehicleAgent[] = [];

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    emissive: 0xffdf99,
    emissiveIntensity: 1.4,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xff2626,
    emissiveIntensity: 1.2,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c3a,
    emissive: 0xffdfa8,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.4,
  });
  neonMaterials.push(headMat, tailMat);

  // 1. Two iconic HK Trams gliding along the longest Des Voeux Rd C real tram tracks
  const sortedTracks = [...CENTRAL_TRAMS].sort((a, b) => b.length - a.length);
  const tramColors = [0x14532d, 0x991b1b, 0x1e3a8a];
  for (let i = 0; i < Math.min(3, sortedTracks.length); i++) {
    const pts = sortedTracks[i];
    if (pts.length < 3) continue;
    const sampled = samplePolyline(pts);
    if (sampled.totalLen < 60) continue;
    const tram = buildDoubleDeckerTram(tramColors[i % tramColors.length], headMat, tailMat, cabinMat);
    group.add(tram);
    agents.push({
      mesh: tram,
      kind: 'tram',
      path: sampled.samples,
      totalLen: sampled.totalLen,
      s: (sampled.totalLen * i) / 3,
      baseSpeed: 5.4, // ~19.5 km/h authentic Central tram cruising speed
      currentSpeed: 5.4,
      phaseGroup: 0,
    });
  }

  // 2. Left-hand-drive Central Bus & Red Taxi arterial loops (Connaught Rd C & Chater Rd / Queensway)
  const connaughtEastbound: Pt2[] = [
    [-340, -162],
    [-220, -158],
    [-120, -156],
    [10, -158],
    [140, -166],
    [290, -172],
  ];
  const connaughtWestbound: Pt2[] = [
    [290, -182],
    [140, -176],
    [10, -168],
    [-120, -166],
    [-220, -168],
    [-340, -172],
  ];
  const chaterLoop: Pt2[] = [
    [-150, 20],
    [-40, 32],
    [70, 44],
    [195, 58],
    [265, 68],
  ];

  const roadDefs: { pts: Pt2[]; kind: 'bus' | 'taxi'; livery?: 'citybus' | 'kmb'; offset: number; speed: number; pg: 0 | 1 }[] = [
    { pts: connaughtEastbound, kind: 'bus', livery: 'citybus', offset: 20, speed: 8.8, pg: 1 },
    { pts: connaughtWestbound, kind: 'bus', livery: 'kmb', offset: 140, speed: 8.4, pg: 1 },
    { pts: chaterLoop, kind: 'bus', livery: 'citybus', offset: 60, speed: 7.2, pg: 0 },
    { pts: connaughtEastbound, kind: 'taxi', offset: 190, speed: 11.2, pg: 1 },
    { pts: connaughtEastbound, kind: 'taxi', offset: 360, speed: 10.6, pg: 1 },
    { pts: connaughtWestbound, kind: 'taxi', offset: 60, speed: 11.0, pg: 1 },
    { pts: connaughtWestbound, kind: 'taxi', offset: 280, speed: 10.4, pg: 1 },
    { pts: chaterLoop, kind: 'taxi', offset: 170, speed: 9.2, pg: 0 },
  ];

  for (const rd of roadDefs) {
    const sampled = samplePolyline(rd.pts);
    const mesh =
      rd.kind === 'bus'
        ? buildDoubleDeckerBus(rd.livery ?? 'citybus', headMat, tailMat, cabinMat)
        : buildHongKongRedTaxi(headMat, tailMat, cabinMat);
    group.add(mesh);
    agents.push({
      mesh,
      kind: rd.kind,
      path: sampled.samples,
      totalLen: sampled.totalLen,
      s: rd.offset % sampled.totalLen,
      baseSpeed: rd.speed,
      currentSpeed: rd.speed,
      phaseGroup: rd.pg,
    });
  }

  const update = (dt: number, elapsed: number, isNight: boolean, isRaining: boolean) => {
    cabinMat.emissiveIntensity = isNight ? 0.95 : 0.14;
    headMat.emissiveIntensity = isNight || isRaining ? 2.1 : 0.45;
    tailMat.emissiveIntensity = isNight || isRaining ? 1.8 : 0.5;

    // Unified 28s Hong Kong traffic signal phase table (matches hkStreetProps.ts Task C04!)
    const cycle = elapsed % 28;
    const phase0Green = cycle < 10.5;
    const phase1Green = cycle >= 14 && cycle < 24.5;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const pos = evalPath(a.path, a.totalLen, a.s);
      let wantSpeed = a.baseSpeed * (isRaining ? 0.82 : 1.0);

      // Stop politely at Pedder St × Des Voeux / Connaught junctions when red light applies
      const nearPedderJunction = Math.hypot(pos.x - -145.5, pos.z - 21.4) < 16 || Math.hypot(pos.x - -165, pos.z - -158) < 15;
      const myGreen = a.phaseGroup === 0 ? phase0Green : phase1Green;
      if (nearPedderJunction && !myGreen) {
        wantSpeed = 0;
      }

      // Tram briefly pauses at Pedder Street boarding island every ~24s
      if (a.kind === 'tram' && Math.hypot(pos.x - -110, pos.z - 46) < 8 && (elapsed % 24) < 3.5) {
        wantSpeed = 0;
      }

      // Simple headway spacing against same-kind/nearby vehicles ahead
      for (let j = 0; j < agents.length; j++) {
        if (i === j) continue;
        const other = agents[j];
        const op = evalPath(other.path, other.totalLen, other.s);
        const dx = op.x - pos.x;
        const dz = op.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 14 && dist > 0.1) {
          const fwdDot = (dx * Math.sin(pos.yaw) + dz * Math.cos(pos.yaw)) / dist;
          if (fwdDot > 0.72) {
            wantSpeed = Math.min(wantSpeed, other.currentSpeed * 0.4);
          }
        }
      }

      a.currentSpeed += (wantSpeed - a.currentSpeed) * Math.min(1, dt * 4.5);
      a.s = (a.s + a.currentSpeed * dt) % a.totalLen;

      const nextPos = evalPath(a.path, a.totalLen, a.s);
      const y = ground(nextPos.x, nextPos.z);
      a.mesh.position.set(nextPos.x, y, nextPos.z);
      a.mesh.rotation.y = nextPos.yaw;
    }
  };

  return { group, update };
}
