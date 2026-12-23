import * as THREE from 'three';
import { grade } from '../data/centralHeights';
import { CENTRAL_PIERS, Pt2 } from '../data/realCentralGIS';

function pointInPoly(x: number, z: number, pts: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function pierDeckY(x: number, z: number): number {
  if (z > -320 || x < 160) return 0;
  for (let idx = 0; idx < CENTRAL_PIERS.length; idx++) {
    if (pointInPoly(x, z, CENTRAL_PIERS[idx].pts)) {
      // Piers 9 & 10 (indices 0, 1) have a 2.5cm raised timber boardwalk over the 0.20m granite pier deck
      return idx <= 1 ? 0.225 : 0.2;
    }
  }
  return 0;
}

// Uniform cubic B-spline. The same surface drives feet, roads, props and foundations.
function blend(a: number,b: number,c: number,d: number,t: number) {
  return (a*(1-t)**3 + b*(4-6*t*t+3*t**3) + c*(1+3*t+3*t*t-3*t**3) + d*t**3)/6;
}
export function ground(x: number,z: number) {
  if (z<=-210) return pierDeckY(x, z);
  const u=THREE.MathUtils.clamp((x+600)/30,1,38.99);
  const v=THREE.MathUtils.clamp((z+240)/30,1,28.99);
  const i=Math.floor(u), j=Math.floor(v);
  const row=(r:number)=>blend(grade[r][i-1],grade[r][i],grade[r][i+1],grade[r][i+2],u-i);
  return blend(row(j-1),row(j),row(j+1),row(j+2),v-j);
}

export function hillMesh() {
  const mesh=new THREE.PlaneGeometry(1140,810,285,203).rotateX(-Math.PI/2).translate(0,0,195);
  const p=mesh.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,ground(x,z)+0.009);
    mesh.attributes.uv.setXY(i,x/4.2,z/4.2);
  }
  mesh.computeVertexNormals();
  return mesh;
}

// Adaptively split long triangles on sloping streets and park lawns.
export function drape(g: THREE.BufferGeometry) {
  const {position:p,uv}=g.attributes;
  const points:number[]=[],tex:number[]=[];
  type V=[number,number,number,number,number];
  const vertex=(i:number):V=>[p.getX(i),p.getY(i),p.getZ(i),uv.getX(i),uv.getY(i)];
  const sq=(a:V,b:V)=>(a[0]-b[0])**2+(a[2]-b[2])**2;
  function add(a:V,b:V,c:V,depth=0) {
    const ab=sq(a,b),bc=sq(b,c),ca=sq(c,a), longest=Math.max(ab,bc,ca);
    if (depth<15 && Math.max(a[2],b[2],c[2])>-200 && longest>18) {
      if(bc===longest) [a,b,c]=[b,c,a];
      else if(ca===longest) [a,b,c]=[c,a,b];
      const m=a.map((v,k)=>(v+b[k])/2) as V;
      add(a,m,c,depth+1);add(m,b,c,depth+1);
    } else {
      for(const [x,y,z,u,v] of [a,b,c]){
        points.push(x,y+ground(x,z),z);tex.push(u,v);
      }
    }
  }
  for(let i=0;i<p.count;i+=3)add(vertex(i),vertex(i+1),vertex(i+2));
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  g.deleteAttribute('normal');g.computeVertexNormals();
  return g;
}

// Prototype covered footbridge crossing Man Kwong St. Only enter via either landing (Task C08).
export type FloorLayer = 'ground' | 'bridge';

export const bridgeX = 83, bridgeStart = -410, bridgeEnd = -516;
export function deckY(z: number) {
  return Math.max(0, Math.min(6, (bridgeStart - z) * 0.5, (z - bridgeEnd) * 0.5));
}

/**
 * Explicit floor-layer state machine (Task C08):
 * - Jumping under the 6m footbridge (e.g. X=83, Z=-455) NEVER ascends onto 'bridge'.
 * - Only entering via the two ramp landings (0 < deckY <= 0.42 while grounded) switches ground -> bridge.
 * - Leaving the bridge bounds or walking down the landing switches bridge -> ground.
 */
export function resolveFloorLayer(
  x: number,
  z: number,
  currentLayer: FloorLayer,
  isAirborne: boolean
): FloorLayer {
  const y = deckY(z);
  const withinSpan = Math.abs(x - bridgeX) < 2.15 && y > 0;
  if (currentLayer === 'bridge') {
    if (!withinSpan || y <= 0.04) return 'ground';
    return 'bridge';
  }
  // On ground: only ramp landing entry while grounded can ascend to bridge
  if (withinSpan && !isAirborne && y <= 0.42) {
    return 'bridge';
  }
  return 'ground';
}

export function walkHeightForLayer(x: number, z: number, layer: FloorLayer): number {
  if (layer === 'bridge') {
    const y = deckY(z);
    if (Math.abs(x - bridgeX) < 2.15 && y > 0) return y;
  }
  return ground(x, z);
}

export function walkHeight(x: number, z: number, previousY: number, layer?: FloorLayer) {
  if (layer) return walkHeightForLayer(x, z, layer);
  const y = deckY(z);
  if (Math.abs(x - bridgeX) < 2.15 && y > 0 && (previousY > 0.25 || y < 0.32)) return y;
  return ground(x, z);
}
