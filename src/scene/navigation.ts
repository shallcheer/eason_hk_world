import { CENTRAL_ROADS, Pt2 } from '../data/realCentralGIS';

/**
 * Walkable Street-Network A* Navigation for Central Hong Kong (Task A07).
 * Computes real street-following walking routes around buildings (never straight lines through towers)
 * and supports automatic rerouting when player deviates > 18m from the active path.
 */

interface NavNode {
  id: number;
  x: number;
  z: number;
  edges: { to: number; cost: number }[];
}

let cachedGraph: NavNode[] | null = null;

function buildWalkableRoadGraph(): NavNode[] {
  if (cachedGraph) return cachedGraph;

  const nodes: NavNode[] = [];
  const cellMap = new Map<string, number>();
  const CELL = 6; // 6m spatial merge radius connects road intersections cleanly

  const getOrAddNode = (x: number, z: number): number => {
    const gx = Math.round(x / CELL);
    const gz = Math.round(z / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${gx + dx},${gz + dz}`;
        const existing = cellMap.get(key);
        if (existing !== undefined) {
          const n = nodes[existing];
          if (Math.hypot(n.x - x, n.z - z) < 7.5) return existing;
        }
      }
    }
    const id = nodes.length;
    nodes.push({ id, x, z, edges: [] });
    cellMap.set(`${gx},${gz}`, id);
    return id;
  };

  const addUndirectedEdge = (a: number, b: number) => {
    if (a === b) return;
    const cost = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
    if (cost < 0.1 || cost > 220) return;
    if (!nodes[a].edges.some((e) => e.to === b)) nodes[a].edges.push({ to: b, cost });
    if (!nodes[b].edges.some((e) => e.to === a)) nodes[b].edges.push({ to: a, cost });
  };

  for (const road of CENTRAL_ROADS) {
    if (road.pts.length < 2) continue;
    let prev = getOrAddNode(road.pts[0][0], road.pts[0][1]);
    for (let i = 1; i < road.pts.length; i++) {
      const [x0, z0] = road.pts[i - 1];
      const [x1, z1] = road.pts[i];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      const steps = Math.max(1, Math.ceil(segLen / 24));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const cur = getOrAddNode(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
        addUndirectedEdge(prev, cur);
        prev = cur;
      }
    }
  }

  // Bridge isolated harbourfront promenade segments cleanly to Pier 7/8/9/10, Man Kwong St & Open MTR Exits (Task G01/G02/G03)
  const harbourConnectors: [Pt2, Pt2][] = [
    [[83, -410], [83, -516]], // Man Kwong St Footbridge
    [[83, -516], [154, -506]], // Footbridge north landing -> Star Ferry Pier 7 entrance
    [[154, -506], [238, -479]], // Pier 7 -> Pier 8/Maritime Plaza
    [[238, -479], [319, -418]], // Pier 8 -> Pier 9 Canopy entrance
    [[319, -418], [380, -345]], // Pier 9 -> Pier 10
    [[238, -479], [267, -264]], // Promenade -> Observation Wheel Plaza
    [[-129.9, -57.1], [-56.4, -214.0]], // Central Station Exit A <-> Hong Kong Station Exit D underground interchange
  ];
  for (const [p0, p1] of harbourConnectors) {
    addUndirectedEdge(getOrAddNode(p0[0], p0[1]), getOrAddNode(p1[0], p1[1]));
  }

  cachedGraph = nodes;
  return nodes;
}

/** Task G01: Closed / under-maintenance MTR exit coordinates excluded from walkable routing */
export const CLOSED_MTR_EXITS: { id: string; label: string; xz: Pt2; alternate: Pt2; altLabel: string }[] = [
  {
    id: 'central_exit_e',
    label: '中環站 E 出口（遮打大廈夜間維修封閉）',
    xz: [-94.5, 42.5],
    alternate: [-145.6, 41.8],
    altLabel: '請改行中環站 G 出口（置地廣場）',
  },
];

export function resolveOpenDestination(tx: number, tz: number): { xz: Pt2; reroutedFrom?: string } {
  for (const ex of CLOSED_MTR_EXITS) {
    if (Math.hypot(tx - ex.xz[0], tz - ex.xz[1]) < 9.0) {
      return { xz: ex.alternate, reroutedFrom: `${ex.label} → ${ex.altLabel}` };
    }
  }
  return { xz: [tx, tz] };
}

function findNearestNode(nodes: NavNode[], x: number, z: number): number {
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const dx = nodes[i].x - x;
    const dz = nodes[i].z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return best;
}

/** Compute an A* street-following walking polyline from (sx, sz) to (tx, tz). */
export function computeWalkingRoute(
  sx: number,
  sz: number,
  tx: number,
  tz: number
): Pt2[] {
  const safeTarget = resolveOpenDestination(tx, tz);
  const [goalX, goalZ] = safeTarget.xz;
  const nodes = buildWalkableRoadGraph();
  if (nodes.length === 0) return [[sx, sz], [goalX, goalZ]];

  const startId = findNearestNode(nodes, sx, sz);
  const goalId = findNearestNode(nodes, goalX, goalZ);
  if (startId === goalId) return [[sx, sz], [goalX, goalZ]];

  const gScore = new Float64Array(nodes.length).fill(Infinity);
  const fScore = new Float64Array(nodes.length).fill(Infinity);
  const cameFrom = new Int32Array(nodes.length).fill(-1);
  const closed = new Uint8Array(nodes.length);

  gScore[startId] = 0;
  fScore[startId] = Math.hypot(nodes[goalId].x - nodes[startId].x, nodes[goalId].z - nodes[startId].z);

  const open: number[] = [startId];
  const inOpen = new Uint8Array(nodes.length);
  inOpen[startId] = 1;

  while (open.length > 0) {
    // Pick lowest fScore node
    let bestIdx = 0;
    let bestF = fScore[open[0]];
    for (let i = 1; i < open.length; i++) {
      const f = fScore[open[i]];
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }
    const current = open[bestIdx];
    open[bestIdx] = open[open.length - 1];
    open.pop();
    inOpen[current] = 0;

    if (current === goalId) {
      const path: Pt2[] = [[tx, tz]];
      let cur = current;
      while (cur !== -1) {
        path.push([nodes[cur].x, nodes[cur].z]);
        cur = cameFrom[cur];
      }
      path.push([sx, sz]);
      path.reverse();
      return path;
    }

    closed[current] = 1;
    const curNode = nodes[current];
    for (const edge of curNode.edges) {
      if (closed[edge.to]) continue;
      const tentativeG = gScore[current] + edge.cost;
      if (tentativeG < gScore[edge.to]) {
        cameFrom[edge.to] = current;
        gScore[edge.to] = tentativeG;
        fScore[edge.to] =
          tentativeG + Math.hypot(nodes[goalId].x - nodes[edge.to].x, nodes[goalId].z - nodes[edge.to].z);
        if (!inOpen[edge.to]) {
          open.push(edge.to);
          inOpen[edge.to] = 1;
        }
      }
    }
  }

  return [[sx, sz], [tx, tz]];
}

/** Shortest distance from point (px, pz) to an active route polyline (used for off-route rerouting). */
export function distanceToRoute(px: number, pz: number, route: Pt2[]): number {
  if (route.length === 0) return Infinity;
  let best = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = Math.hypot(route[i][0] - px, route[i][1] - pz);
    if (d < best) best = d;
  }
  return best;
}
