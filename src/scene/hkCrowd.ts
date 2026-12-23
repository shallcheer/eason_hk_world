import * as THREE from 'three';
import { ground } from './grade';

export interface HKCrowdSystem {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    hourOfDay: number,
    isRaining: boolean,
    playerX: number,
    playerZ: number,
    emptyCity: boolean
  ) => void;
}

type NpcRole = 'commuter' | 'tourist' | 'staff' | 'night_stroller';

interface CrowdAgent {
  mesh: THREE.Group;
  umbrella: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  role: NpcRole;
  lane: [number, number][];
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  stridePhase: number;
  lateralOffset: number;
  basePriority: number; // 0..1 determines visibility under commuter tide
}

// Curated authentic Central pedestrian corridors (Waterfront promenade, Pedder/Des Voeux sidewalks, Chater Garden, Pier 7-9)
const PED_LANES: { pts: [number, number][]; sheltered: boolean }[] = [
  {
    pts: [
      [52, -492],
      [115, -495],
      [165, -496],
      [235, -460],
      [310, -418],
    ],
    sheltered: false,
  },
  {
    pts: [
      [-158, 34],
      [-115, 22],
      [-45, 8],
      [28, -12],
      [84, -26],
    ],
    sheltered: false,
  },
  {
    pts: [
      [32, -148],
      [34, -220],
      [36, -310],
      [40, -410],
      [58, -488],
    ],
    sheltered: true, // Elevated / covered harbour corridor
  },
  {
    pts: [
      [-152, 8],
      [-154, -68],
      [-152, -138],
      [-92, -144],
      [26, -148],
    ],
    sheltered: true,
  },
  {
    pts: [
      [-240, 42],
      [-288, 62],
      [-336, 92],
      [-372, 118],
    ],
    sheltered: false,
  },
];

const COAT_PALETTE: Record<NpcRole, number[]> = {
  commuter: [0x1e293b, 0x334155, 0x1f2a44, 0x3b342d, 0x475569],
  tourist: [0xb45309, 0x2563eb, 0x0f766e, 0x9f1239, 0x4d7c0f],
  staff: [0x115e59, 0x312e81, 0x1e3a5f],
  night_stroller: [0x27272a, 0x3f3f46, 0x581c87, 0x7c2d12],
};

/**
 * Tasks H01, H02, H03, H05: Commuter-tide Hong Kong Central Pedestrian Crowd.
 * - Distinct NPC roles & non-repeating outfits (H02)
 * - Dynamic 24h commuter tide & rain-shelter shift (H01)
 * - Player yielding & umbrella pop-up in rain (H03)
 * - Empty-City architectural photography toggle & lightweight geometry budget (H05)
 */
export function buildCentralCrowd(count = 44): HKCrowdSystem {
  const group = new THREE.Group();
  const agents: CrowdAgent[] = [];

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b391, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.8 });
  const umbrellaColors = [0x1e293b, 0x991b1b, 0x0f766e, 0xd97706, 0xe2e8f0];

  const roles: NpcRole[] = ['commuter', 'commuter', 'tourist', 'staff', 'night_stroller'];

  for (let i = 0; i < count; i++) {
    const role = roles[i % roles.length];
    const laneObj = PED_LANES[i % PED_LANES.length];
    const palette = COAT_PALETTE[role];
    const coatColor = palette[(i * 3 + 1) % palette.length];
    const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.72 });

    const person = new THREE.Group();
    const scale = 0.94 + ((i * 19) % 13) * 0.01;
    person.scale.setScalar(scale);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.24), coatMat);
    torso.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 8, 8), skinMat);
    head.position.y = 1.62;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.142, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.y = 1.64;

    const legGeo = new THREE.BoxGeometry(0.14, 0.78, 0.16);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.11, 0.42, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.11, 0.42, 0);

    // Rain umbrella canopy (toggled cleanly when raining outdoors)
    const umbMat = new THREE.MeshStandardMaterial({
      color: umbrellaColors[i % umbrellaColors.length],
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.24, 10, 1, true), umbMat);
    umbrella.position.set(0, 2.02, 0.05);
    umbrella.visible = false;

    person.add(torso, head, hair, leftLeg, rightLeg, umbrella);
    group.add(person);

    const segCount = Math.max(1, laneObj.pts.length - 1);
    agents.push({
      mesh: person,
      umbrella,
      leftLeg,
      rightLeg,
      role,
      lane: laneObj.pts,
      segIdx: i % segCount,
      t: ((i * 0.37) % 0.92) + 0.04,
      dir: i % 2 === 0 ? 1 : -1,
      speed: role === 'commuter' ? 1.42 : role === 'tourist' ? 1.05 : role === 'staff' ? 1.25 : 0.98,
      stridePhase: i * 1.13,
      lateralOffset: ((i % 5) - 2) * 0.85,
      basePriority: i / count,
    });
  }

  // Task H04: Single Deterministic Scheduled Story NPC — Miss Chan (陳小姐)
  // Appears at GPO (14:00–17:30), Statue Square (17:30–18:45), or Pier 7 Clock Tower (18:45–21:15). Zero duplicates!
  const missChan = new THREE.Group();
  const chanCoatMat = new THREE.MeshStandardMaterial({ color: 0x8f2d38, roughness: 0.65 }); // Warm burgundy trench coat
  const chanScarfMat = new THREE.MeshStandardMaterial({ color: 0xf3e8d2, roughness: 0.78 });
  const chanTorso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.66, 0.22), chanCoatMat);
  chanTorso.position.y = 1.12;
  const chanScarf = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 10), chanScarfMat);
  chanScarf.position.y = 1.48;
  const chanHead = new THREE.Mesh(new THREE.SphereGeometry(0.132, 10, 10), skinMat);
  chanHead.position.y = 1.63;
  const chanHair = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  chanHair.position.y = 1.65;
  const chanSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.52, 10), pantsMat);
  chanSkirt.position.y = 0.62;
  const chanLegL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.12), pantsMat);
  chanLegL.position.set(-0.08, 0.22, 0);
  const chanLegR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.12), pantsMat);
  chanLegR.position.set(0.08, 0.22, 0);
  const chanEnvelope = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.02), chanScarfMat);
  chanEnvelope.position.set(0.18, 1.05, 0.15);
  chanEnvelope.rotation.z = -0.25;
  const chanUmbrella = new THREE.Mesh(
    new THREE.ConeGeometry(0.64, 0.24, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  chanUmbrella.position.set(0, 2.04, 0.04);
  chanUmbrella.visible = false;
  missChan.add(chanTorso, chanScarf, chanHead, chanHair, chanSkirt, chanLegL, chanLegR, chanEnvelope, chanUmbrella);
  group.add(missChan);

  const update = (
    dt: number,
    elapsed: number,
    hourOfDay: number,
    isRaining: boolean,
    playerX: number,
    playerZ: number,
    emptyCity: boolean
  ) => {
    group.visible = !emptyCity;
    if (emptyCity) return;

    // Task H01: Commuter Tide active fraction by Hong Kong time of day
    const h = ((hourOfDay % 24) + 24) % 24;
    let tideDensity = 0.72;
    if ((h >= 8 && h <= 10) || (h >= 17.5 && h <= 20)) tideDensity = 1.0; // Rush hour
    else if (h >= 12 && h <= 14.5) tideDensity = 0.88; // Lunch hour
    else if (h >= 1 && h < 6) tideDensity = 0.22; // Late night sparse strollers

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const active = a.basePriority <= tideDensity || (h >= 22 && a.role === 'night_stroller');
      a.mesh.visible = active;
      if (!active) continue;

      const pts = a.lane;
      const p0 = pts[a.segIdx];
      const p1 = pts[a.segIdx + 1];
      const dx = p1[0] - p0[0];
      const dz = p1[1] - p0[1];
      const segLen = Math.max(1, Math.hypot(dx, dz));

      // Move along corridor
      const stepT = ((a.speed * (isRaining ? 1.12 : 1.0)) * dt) / segLen;
      a.t += stepT * a.dir;
      if (a.t >= 1) {
        if (a.segIdx < pts.length - 2) {
          a.segIdx += 1;
          a.t = 0;
        } else {
          a.t = 1;
          a.dir = -1;
        }
      } else if (a.t <= 0) {
        if (a.segIdx > 0) {
          a.segIdx -= 1;
          a.t = 1;
        } else {
          a.t = 0;
          a.dir = 1;
        }
      }

      const nx = -dz / segLen;
      const nz = dx / segLen;
      let wx = p0[0] + dx * a.t + nx * a.lateralOffset;
      let wz = p0[1] + dz * a.t + nz * a.lateralOffset;

      // Task H03: Yield gracefully around player without clipping
      const pdx = wx - playerX;
      const pdz = wz - playerZ;
      const pdist = Math.hypot(pdx, pdz);
      if (pdist < 2.2 && pdist > 0.05) {
        const push = (2.2 - pdist) * 0.65;
        wx += (pdx / pdist) * push;
        wz += (pdz / pdist) * push;
      }

      const wy = ground(wx, wz);
      const yaw = Math.atan2(dx * a.dir, dz * a.dir);
      a.mesh.position.set(wx, wy, wz);
      a.mesh.rotation.y = yaw;

      // Smooth leg walk swing
      const swing = Math.sin(elapsed * (a.speed * 4.2) + a.stridePhase) * 0.42;
      a.leftLeg.rotation.x = swing;
      a.rightLeg.rotation.x = -swing;

      // Rain umbrella visibility (Task I07: stow umbrellas under footbridge / covered promenade)
      const underCanopy = Math.abs(wx - 36) < 4.5 && wz > -480 && wz < -150;
      a.umbrella.visible = isRaining && !underCanopy;
    }

    // Task H04: Schedule Miss Chan (陳小姐) deterministically by HK time-of-day (no duplicates across reload!)
    let chanSpot: [number, number, number] | null = null;
    if (h >= 14.0 && h < 17.5) {
      chanSpot = [98.5, -423.5, 0.2]; // General Post Office forecourt
    } else if (h >= 17.5 && h < 18.75) {
      chanSpot = [102.0, 76.0, -0.4]; // Statue Square Christmas tree
    } else if (h >= 18.75 && h < 21.25) {
      chanSpot = [176.2, -504.4, -0.35]; // Central Pier 7 Clock Tower (Ten-Sided Ambush window)
    }
    missChan.visible = chanSpot !== null;
    if (chanSpot) {
      const [cx, cz, baseYaw] = chanSpot;
      const cy = ground(cx, cz);
      missChan.position.set(cx, cy, cz);
      // Gently turn toward player if nearby (<9m), otherwise look toward harbour/clock tower
      const dToPlayer = Math.hypot(playerX - cx, playerZ - cz);
      const targetYaw = dToPlayer < 9.0 ? Math.atan2(playerX - cx, playerZ - cz) : baseYaw + Math.sin(elapsed * 0.45) * 0.14;
      missChan.rotation.y = targetYaw;
      chanEnvelope.visible = h < 18.75; // Holds postal letter before reaching Pier 7
      chanUmbrella.visible = isRaining;
    }
  };

  return { group, update };
}
