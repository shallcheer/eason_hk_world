import * as T from 'three';
import { CENTRAL_BUILDINGS, CENTRAL_POIS, CENTRAL_ROADS, type Pt2, type RealBuilding } from '../data/realCentralGIS';
import { ground, bridgeX, bridgeStart, bridgeEnd, deckY } from './grade';

type V=[number,number,number];
type Placed={matrix:T.Matrix4,color:number};
const up=new T.Vector3(0,1,0);
const ink=0x28343a,steel=0x9ba6ad,stone=0xc9c2b2;
export class Details {
  private parts=new Map<string,Placed[]>();
  private obj=new T.Object3D();
  constructor(private root:T.Group,private lights:T.MeshStandardMaterial[]){}
  private put(kind:string,color:number){
    this.obj.updateMatrix();
    const batch=this.parts.get(kind)??[];
    batch.push({matrix:this.obj.matrix.clone(),color});
    this.parts.set(kind,batch);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw=0,kind='box'){
    this.obj.position.set(x,y,z);this.obj.rotation.set(0,yaw,0);
    this.obj.scale.set(w,h,d);this.put(kind,color);
  }
  gradedBox(x:number,z:number,y:number,w:number,h:number,depth:number,color:number,yaw:number) {
    const dx=w*.5*Math.cos(yaw),dz=-w*.5*Math.sin(yaw);
    const a=ground(x-dx,z-dz),b=ground(x+dx,z+dz);
    this.obj.position.set(x,(a+b)/2+y,z);
    this.obj.rotation.set(0,yaw,Math.atan2(b-a,w),'YXZ');
    this.obj.scale.set(Math.hypot(w,b-a),h,depth);
    this.put('box',color);
  }
  bar(a:V,b:V,r:number,color:number){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a));
    this.obj.position.set(...a).addScaledVector(dir,0.5);
    this.obj.scale.set(r,dir.length(),r);
    this.obj.quaternion.setFromUnitVectors(up,dir.normalize());
    this.put('bar',color);
  }
  flush(){
    for(const [kind,items] of this.parts){
      const geo=kind==='bar'?new T.CylinderGeometry(0.5,0.5,1,6):
        kind==='leaf'?new T.IcosahedronGeometry(0.5,1):new T.BoxGeometry();
      const mat=new T.MeshStandardMaterial({roughness:kind==='glass'?0.22:0.74,
        metalness:kind==='glass'?0.38:0.07,flatShading:kind==='leaf'});
      if(kind==='light'){mat.emissive.setHex(0xffdfaa);this.lights.push(mat)}
      const mesh=new T.InstancedMesh(geo,mat,items.length);
      items.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))});
      mesh.castShadow=kind!=='light';mesh.receiveShadow=true;
      this.root.add(mesh);
    }
    this.parts.clear();
  }
}

export function bankTower(root:T.Group,d:Details,mat:T.MeshStandardMaterial){
  // Four triangular shafts step down around a common spine. Highest point includes aerials.
  const base=ground(244,326),center=new T.Vector3(244,base,325.9);
  const corners=CENTRAL_BUILDINGS.find(b=>b.id===25604760)!.pts;
  const levels=[180,240,305,120];
  const positions:number[]=[],uvs:number[]=[];
  const pos=(p:Pt2,y:number):V=>[p[0],base+y,p[1]];
  const mid:Pt2=[center.x,center.z];
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4],top=levels[i];
    const slope=top===305?0:30;
    for(const [v,w,vy,wy] of [[a,b,top-slope,top],[b,mid,top,top],[mid,a,top,top-slope]] as [Pt2,Pt2,number,number][]){
      const width=Math.hypot(w[0]-v[0],w[1]-v[1])/22;
      positions.push(...pos(v,-8),...pos(w,-8),...pos(w,wy),...pos(v,-8),...pos(w,wy),...pos(v,vy));
      uvs.push(0,0,width,0,width,wy/26,0,0,width,wy/26,0,vy/26);
      d.bar(pos(v,-4),pos(v,vy),1.65,steel);
      d.bar(pos(v,vy),pos(w,wy),1.6,steel);
      const n=Math.ceil(vy/47);
      for(let j=0;j<n;j++){
        d.bar(pos(v,vy*j/n),pos(w,wy*(j+1)/n),1.35,0xe4ebef);
        d.bar(pos(w,wy*j/n),pos(v,vy*(j+1)/n),1.35,0xe4ebef);
      }
    }
    positions.push(...pos(a,top-slope),...pos(b,top),...pos(mid,top));uvs.push(0,0,1,0,0,1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();
  mat.side=T.DoubleSide;
  root.add(new T.Mesh(g,mat));
  for(const [dx,h] of [[-4,367.4],[4,351]])d.bar([244+dx,base+302,326],[244+dx,base+h,326],0.92,steel);
}

export function hsbc(d:Details){
  const a=-0.255,y0=ground(39,213);
  const loc=(x:number,y:number,z:number):V=>[39+x*Math.cos(a)+z*Math.sin(a),y0+y,213-x*Math.sin(a)+z*Math.cos(a)];
  for(const side of [-1,1]){
    for(const x of [-32,-12,8,28]){
      for(const offset of [-1.25,1.25])d.bar(loc(x+offset,-4,side*30),loc(x+offset,177,side*30),1.05,steel);
    }
    for(const y of [12,44,76,108,140,171]){
      d.box(...loc(0,y,side*30),70,1.2,2.4,0x9eaab2,a);
      for(let x=-32;x<28;x+=20){
        d.bar(loc(x,y+6,side*30),loc(x+10,y,side*30),0.85,steel);
        d.bar(loc(x+10,y,side*30),loc(x+20,y+6,side*30),0.85,steel);
      }
    }
    for(let i=0;i<41;i++)
      d.box(...loc(0,14+i*4,side*29.2),66,0.5,1.4,0x97a4a7,a);
    for(const x of [-21,21])d.box(...loc(x,5.3,side*9),5,16,10,ink,a);
  }
  d.box(...loc(0,11.55,0),55,0.8,45,0x848780,a);
  for(let i=-5;i<=5;i++)d.box(...loc(i*4,11.07,0),0.22,0.1,36,0xffefda,a,'light');
  for(const x of [-3,3]){
    for(let i=0;i<42;i++)d.box(...loc(x,i*0.27,-12+i*0.49),2.6,0.32,0.57,0x747f89,a);
    for(const k of [-1.4,1.4])d.bar(loc(x+k,1,-12),loc(x+k,12.4,8.3),0.18,ink);
  }
}

export function garden(d:Details){
  // Refined Chater Garden tiered granite reflecting pool, slender mist jets & manicured boxwood hedges
  const y=ground(212,177);
  d.box(212,y+0.34,177,17,0.52,10,0x1d4f57,0,'glass');
  for(const side of [-1,1]){
    d.box(212+side*8.7,y+0.32,177,0.62,0.88,11.1,stone);
    d.box(212,y+0.32,177+side*5.2,17.5,0.88,0.62,stone);
    for(const dz of [-23,-9,9,23]){
      const x=212+side*15,z=177+dz,h=ground(x,z);
      for(const k of [-1,1])d.box(x,h+0.29,z+k,0.5,0.52,0.23,ink);
      for(let i=0;i<5;i++)d.box(x-0.32+0.16*i,h+0.58,z,0.13,0.11,2.65,0x8b6246);
      d.box(x+side*0.38,h+0.88,z,0.1,0.56,2.65,0x8b6246);
    }
  }
  for(let k=0;k<3;k++)d.box(212,y+0.64+k*0.24,177,6.4-k*1.2,0.24,3.8-0.7*k,0x7d8585);
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6;
    let prev:V=[212+3.4*Math.cos(a),y+.62,177+2.2*Math.sin(a)];
    for(let j=1;j<=8;j++){
      const t=j/8;
      const end:V=[212+(3.4-2.2*t)*Math.cos(a),y+.62+5.8*t-4.9*t*t,177+(2.2-1.3*t)*Math.sin(a)];
      d.bar(prev,end,.028,0xdceff2);prev=end;
    }
  }
  for(let i=0;i<9;i++){
    const z=154+6*i;
    for(const x of [191,233]){
      const h=ground(x,z);
      d.box(x,h+0.36,z,1.8,0.72,5.6,0x2b4d30,0,'box');
    }
  }
  // Task E11: Granite tree root-planter curbs around Chater Garden palms & pool overflow trough
  for (const [px, pz] of [[188, 152], [236, 152], [188, 202], [236, 202]]) {
    const ph = ground(px, pz);
    d.box(px, ph + 0.16, pz, 2.2, 0.32, 2.2, stone);
    d.box(px, ph + 0.24, pz, 1.82, 0.22, 1.82, 0x3b2f26);
  }
  // Overflow drain channel around fountain pool perimeter
  d.box(212, y + 0.05, 177 + 5.75, 18.2, 0.06, 0.32, ink);
  d.box(212, y + 0.05, 177 - 5.75, 18.2, 0.06, 0.32, ink);
}

export function walkway(d:Details){
  const x=bridgeX;
  for(let z=bridgeEnd;z<bridgeStart;z+=0.5){
    const h=deckY(z+0.25);
    d.box(x,h-0.21,z+0.25,4.6,0.42,0.505,0x929899);
    // Task C09: Expansion joint stainless steel plates every 12m along footbridge deck
    if (Math.abs((z - bridgeEnd) % 12) < 0.5) {
      d.box(x, h + 0.015, z + 0.25, 4.58, 0.025, 0.14, steel);
    }
  }
  for(const dir of [-1,1]){
    const sx=x+dir*2.2;
    for(let z=bridgeEnd;z<bridgeStart;z+=2){
      d.box(sx,deckY(z)+0.54,z,0.08,1.1,0.08,ink);
      for(const dy of [0.45,1.08])d.bar([sx,deckY(z)+dy,z],[sx,deckY(z+2)+dy,z+2],0.09,steel);
    }
    for(let z=bridgeEnd+12;z<=bridgeStart-12;z+=5){
      d.box(sx,7.55,z,0.15,3.1,0.15,ink);
      d.box(sx,9.14,z,0.28,0.28,4.98,0x306357);
    }
    // Task C09: Continuous canopy rainwater gutter eaves along both roof edges
    d.box(x + dir * 2.66, 9.04, -463, 0.16, 0.2, 83, ink);
  }
  d.box(x,9.15,-463,5.2,0.2,83,0x577873);
  for(const z of [-504,-483,-461,-439,-422]){
    d.box(x,2.9,z,1.3,5.8,1.3,0x8a8e8a);
    d.box(x,5.4,z,4.4,0.6,1.5,0xa9aaa7);
    d.box(x,8.98,z,2.8,0.1,0.3,0xffebbd,0,'light');
  }
  // Task C09: Glass & brushed-steel accessibility lift shaft landing on the exact bridge deck height (z=-455)
  const lx = x + 3.65;
  const lz = -455;
  d.box(lx, 4.3, lz, 2.35, 8.6, 2.35, 0x3b5866, 0, 'glass');
  for (const cx of [-1.15, 1.15]) {
    for (const cz of [-1.15, 1.15]) {
      d.box(lx + cx, 4.3, lz + cz, 0.14, 8.7, 0.14, steel);
    }
  }
  d.box(lx, 8.75, lz, 2.65, 0.24, 2.65, ink);
  // Task D03: Walk-in Story Venue Architectural Portals (Central Vintage Camera Shop & General Post Office foyer preview)
  for (const [vx, vz, vyaw, accent] of [
    [-205.5, 58.2, 0.22, 0xc27c38], // 中環二手相機舖 (Stanley/Pedder side)
    [98.0, -424.5, 0.0, 0x0f5132],  // 郵政總局門廳
  ] as [number, number, number, number][]) {
    const vh = ground(vx, vz);
    // Warm illuminated storefront display counter & vestibule canopy visible directly from street
    d.box(vx, vh + 3.4, vz, 5.4, 0.22, 2.2, accent, vyaw);
    d.box(vx, vh + 0.95, vz, 3.6, 0.9, 0.72, 0x6b4f35, vyaw);
    d.box(vx, vh + 2.85, vz, 3.8, 0.12, 0.3, 0xffdf9a, vyaw, 'light');
  }
}

// Bay widths are integral per wall. Cross-street or internal POIs never create free-floating props.
type Bay={x:number,z:number,h:number,angle:number,width:number,id:number,name:string,en:string};
const palettes=[0x203a37,0x374858,0x78372e,0x292733,0x765039,0x333634];
export class Shopfronts {
  bays: Bay[] = [];
  buckets: Record<'classic' | 'luxury' | 'local', { panels: number[]; uv: number[]; colors: number[] }> = {
    classic: { panels: [], uv: [], colors: [] },
    luxury: { panels: [], uv: [], colors: [] },
    local: { panels: [], uv: [], colors: [] },
  };
  constructor(private d: Details) {}
  build(b:RealBuilding,pts:Pt2[],top:number){
    const detail=b.cx<85 && b.cz>-240 && b.cz<270;
    for(let i=0;i<pts.length;i++){
      const [ax,az]=pts[i],[bx,bz]=pts[(i+1)%pts.length];
      const len=Math.hypot(bx-ax,bz-az);
      if(len<0.01)continue;
      const ux=(bx-ax)/len,uz=(bz-az)/len, angle=Math.atan2(-uz,ux);
      const count=Math.max(1,Math.round(len/5.8)),w=len/count;
      let prevWallKey = '';
      for(let j=0;j<count;j++){
        const x=ax+(j+.5)*w*ux,z=az+(j+.5)*w*uz,h=ground(x,z);
        // Task D05: Murmur-style integer avalanche hash eliminates constant-modulo bay repetition along walls
        let hash = (Math.imul(b.id | 0, 2654435761) ^ Math.imul(i + 1, 2246822519) ^ Math.imul(j + 1, 3266489917)) >>> 0;
        hash = Math.imul(hash ^ (hash >>> 15), 2246822519) >>> 0;
        hash = (hash ^ (hash >>> 13)) >>> 0;
        const id = hash;
        const at=(s:number,y:number,f:number):V=>[x+ux*s-uz*f,h+y,z+uz*s+ux*f];
        const box=(s:number,y:number,f:number,width:number,height:number,depth:number,c:number,kind='box')=>
          this.d.box(...at(s,y,f),width,height,depth,c,angle,kind);
        const f=detail?0.36:0.06;
        const high=top-h;
        const color=palettes[(id+(id>>>5))%6];
        const baseTint=(id&3)===0?0xbab0a0:0x82888b;
        // Individual level lintels and stepped plinths absorb the grade along each wall.
        box(0,high/2-1,-0.1,w+0.03,high+2,0.18,baseTint);
        if(w<2.5||high<3.6)continue;
        const doorH=Math.min(3.65,high-0.78);
        // Select between 3 real Hong Kong storefront sets (11 distinct shop bays!) with adjacent anti-repeat (Task D05)
        const isLocalZone = b.cx < -215 || b.style === 'lowrise';
        const isLuxuryZone = b.style === 'glass_tower' || b.style === 'ifc' || (b.cx > -205 && b.cz > -60 && b.cz < 150 && (id % 3) !== 0);
        let setKey: 'classic' | 'luxury' | 'local' =
          isLocalZone && (id % 4) !== 0
            ? 'local'
            : isLuxuryZone && (id % 3) !== 2
              ? 'luxury'
              : 'classic';
        const setBayCount = setKey === 'luxury' ? 3 : 4;
        let bay = ((id >>> 3) + j * 3) % setBayCount;
        if (`${setKey}:${bay}` === prevWallKey) {
          bay = (bay + 1) % setBayCount;
          if (`${setKey}:${bay}` === prevWallKey) {
            setKey = setKey === 'classic' ? 'local' : 'classic';
            bay = (bay + 1) % 4;
          }
        }
        prevWallKey = `${setKey}:${bay}`;
        const bucket = this.buckets[setKey];
        const dh=Math.abs(ground(x+ux*w/2,z+uz*w/2)-ground(x-ux*w/2,z-uz*w/2));
        const sill=0.14+Math.min(.48,dh*0.38);
        const w2=w/2-.11;
        bucket.panels.push(...at(-w2,sill,0.02),...at(w2,sill,0.02),...at(w2,doorH,0.02),
          ...at(-w2,sill,0.02),...at(w2,doorH,0.02),...at(-w2,doorH,0.02));
        if (setKey === 'luxury') {
          const u = [0.02, 0.345, 0.675][bay];
          bucket.uv.push(u, 0.04, u + 0.3, 0.04, u + 0.3, 0.94, u, 0.04, u + 0.3, 0.94, u, 0.94);
        } else if (setKey === 'local') {
          const u = [0.015, 0.26, 0.505, 0.755][bay];
          bucket.uv.push(u, 0.05, u + 0.23, 0.05, u + 0.23, 0.95, u, 0.05, u + 0.23, 0.95, u, 0.95);
        } else {
          const u = [0.054, 0.289, 0.525, 0.757][bay];
          const v = [0.166, 0.166, 0.166, 0.167][bay];
          const t = bay === 3 ? 0.745 : 0.47;
          bucket.uv.push(u, v, u + 0.18, v, u + 0.18, t, u, v, u + 0.18, t, u, t);
        }
        const tint=new T.Color([0xf9e9cb,0xe6eef7,0xd8e0e2,0xf0ebe6,0xcbd6d0][(id>>2)%5]);
        for(let k=0;k<6;k++)bucket.colors.push(...tint.toArray());
        if(!detail)continue;
        box(-w2,high/2-.55,f/2,.29,high+1.1,f+.18,baseTint);
        box(0,doorH+.39,f/2,w-.13,.8,f+.12,color);
        box(0,sill-.1,f/2,w-.14,.21,f+.18,0x5b5a57);
        for(const side of [-1,1])box(side*.86,(sill+doorH)/2,.14,.067,doorH-sill,.19,ink);
        box(0,doorH-.52,.14,w-.19,.08,.17,ink);
        box(0,high-.16,.14,w,.24,.4,0x57554d);
        box(0,high-.43,.13,w,.1,.31,0x363a3e);
        if(id%5!==0){
          box(0,doorH-.06,.74,w-.12,.14,1.48,color);
          box(0,doorH-.15,1.44,w-.1,.13,.075,0xb9a780);
          // Task D02: Recessed vestibule door portal & granite threshold step so oblique walking reveals real storefront depth
          box(0, sill + 0.04, 0.24, Math.min(1.9, w * 0.45), 0.1, 0.34, 0x9c988e);
          box(0, (sill + doorH) * 0.46, 0.05, Math.min(1.65, w * 0.4), doorH - sill - 0.28, 0.08, 0x1a262e, 'glass');
        }else{
          for(let k=0;k<15;k++)box(0,sill+.11+k*.20,.17,w-.24,.197,.11,k%2?0x667071:0x555f60);
        }
        // Task D07: Hong Kong lowrise / back-alley architectural details — split-AC outdoor units on brackets & vertical PVC drain pipe
        if (isLocalZone && j % 2 === 1 && high >= 4.2) {
          box(w2 - 0.55, doorH + 0.72, 0.42, 0.84, 0.56, 0.34, 0xd4d6d2);
          box(w2 - 0.55, doorH + 0.42, 0.36, 0.88, 0.06, 0.4, ink);
          this.d.bar(at(-w2 + 0.14, 0.15, 0.12), at(-w2 + 0.14, high - 0.2, 0.12), 0.075, 0x4b5358);
        }
        if(id%5!==0 && w>=3.6)this.bays.push({x,z,h:h+doorH+.4,angle,width:w-.5,id,name:'',en:''});
      }
    }
  }
  finish(
    root: T.Group,
    photos: Record<'classic' | 'luxury' | 'local', { map: T.Texture; emissiveMap: T.Texture }>,
    lights: T.MeshStandardMaterial[]
  ) {
    bladeSigns(root, this.bays, this.d, lights);
    (['classic', 'luxury', 'local'] as const).forEach((key) => {
      const b = this.buckets[key];
      if (b.panels.length === 0) return;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.panels, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(b.colors, 3));
      g.computeVertexNormals();
      const m = new T.MeshStandardMaterial({
        ...photos[key],
        vertexColors: true,
        emissive: 0xffeaca,
        roughness: key === 'luxury' ? 0.28 : 0.4,
      });
      lights.push(m);
      root.add(new T.Mesh(g, m));
    });
    // Project to the nearest outward-facing opening, never more than one shop depth.
    for(const p of CENTRAL_POIS){
      if(p.cat==='mtr')continue;
      let best:Bay|undefined,dist=9;
      for(const bay of this.bays){
        const dx=p.x-bay.x,dz=p.z-bay.z;
        if(bay.name||dx*Math.sin(bay.angle)+dz*Math.cos(bay.angle)>2)continue;
        const r=Math.hypot(dx,dz);
        if(r<dist){dist=r;best=bay}
      }
      if(best){best.name=p.zh||p.en;best.en=p.en===best.name?'':p.en}
    }
    const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=2048;
    const c=canvas.getContext('2d')!;
    const pos:number[]=[],uv:number[]=[];
    const names=[['華安冰室','WAH ON CAFE'],['永昌鐘錶','WING CHEONG WATCHES'],['信和洋服','SUN WO TAILOR'],['中環花舍','CENTRAL FLORIST'],['海港書局','HARBOUR BOOKS'],['金城茶行','KAM SHING TEA'],['南記麵家','NAM KEE NOODLES'],['明光眼鏡','MING KONG OPTICAL']];
    const seen:Bay[]=[];
    for(const b of [...this.bays].sort((a,b)=>Number(!!b.name)-Number(!!a.name) || Number(b.x<-180 && b.z>0)-Number(a.x<-180 && a.z>0))){
      if(seen.length===128)break;
      if(seen.some(q=>Math.hypot(q.x-b.x,q.z-b.z)<(b.x < -230 ? 7 : 10)))continue;
      const dx=Math.sin(b.angle),dz=Math.cos(b.angle);
      const street=CENTRAL_ROADS.some(r=>r.pts.some(([x,z])=>
        Math.hypot(x-b.x,z-b.z)<19 && (x-b.x)*dx+(z-b.z)*dz>2));
      if(!street)continue;
      const k=seen.length;seen.push(b);
      const col=k%4,row=Math.floor(k/4),x=col*512,y=row*64;
      const [zh,en]=b.name?[b.name,b.en]:names[(k+b.id)%names.length];
      c.fillStyle=['#0e3933','#182334','#782e21','#352d27'][b.id%4];c.fillRect(x,y,512,64);
      c.textAlign='center';c.fillStyle='#ffedbf';c.font='bold 34px "PingFang TC", sans-serif';
      c.fillText(zh,x+256,y+(en?36:44),460);
      c.fillStyle='#f5e7d0';c.font='600 16px Arial';c.fillText(en.toUpperCase(),x+256,y+56,464);
      const pt=(s:number,v:number)=>[b.x+.45*dx+dz*s,b.h+v,b.z+.45*dz-dx*s];
      const w=Math.min(b.width,5.2)*.5;
      pos.push(...pt(-w,-.36),...pt(w,-.36),...pt(w,.36),...pt(-w,-.36),...pt(w,.36),...pt(-w,.36));
      const u=x/2048+.001,v=1-(y+63)/2048;
      uv.push(u,v,u+.248,v,u+.248,v+.030,u,v,u+.248,v+.030,u,v+.030);
    }
    const sign=new T.BufferGeometry();
    sign.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    sign.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sign.computeVertexNormals();
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const signMat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffebce});
    lights.push(signMat);root.add(new T.Mesh(sign,signMat));
  }
}

// Projecting signs for the narrow shopping streets. Both faces are lettered separately.
function bladeSigns(root:T.Group, bays:Bay[],d:Details,lights:T.MeshStandardMaterial[]){
  const labels=['大華茶餐廳','南洋冰室','永發押','麗華賓館','金龍酒家','光明眼鏡','海風唱片','陳記麵家','新星髮廊','恆生琴行','四季花店','東方書局'];
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const c=canvas.getContext('2d')!;
  labels.forEach((name,k)=>{
    const x=k%8*128,y=Math.floor(k/8)*512;
    c.fillStyle=['#801526','#0e5148','#153349','#5e261c'][k%4];c.fillRect(x,y,128,512);
    c.lineWidth=4;c.strokeStyle=['#fbc17f','#d9ffe5','#f7ead1'][k%3];c.strokeRect(x+6,y+7,116,498);
    c.fillStyle='#fff0c7';c.textAlign='center';c.textBaseline='middle';c.font='bold 84px "PingFang TC",sans-serif';
    [...name].forEach((v,i)=>c.fillText(v,x+64,y+25+460*(i+.5)/name.length));
  });
  const placed:Bay[]=[],v:number[]=[],uv:number[]=[];
  for(const b of bays){
    if(b.x>-95||b.z< -90||b.z>226||placed.some(q=>Math.hypot(q.x-b.x,q.z-b.z)<(b.x < -260 ? 9 : 15)))continue;
    const nx=Math.sin(b.angle),nz=Math.cos(b.angle);
    const facing=CENTRAL_ROADS.some(r=>r.pts.some(([x,z])=>{
      const dx=x-b.x,dz=z-b.z;
      return dx*nx+dz*nz>3 && Math.hypot(dx,dz)<13 && Math.abs(dx*nz-dz*nx)<7;
    }));
    if(!facing)continue;
    const idx=(placed.length*7+1)%labels.length;placed.push(b);
    const mid=b.h+2.8+(idx%3)*.64;
    const at=(f:number,h:number,s=0):V=>[b.x+nx*f+nz*s,mid+h,b.z+nz*f-nx*s];
    // Task C02: Structural wall anchor plates + diagonal suspension braces tying projecting blade sign to host facade
    for(const h of [-1.34,1.34]){
      d.bar(at(-.2,h),at(1.21,h),.095,ink);
      d.box(...at(0.02,h),0.26,0.26,0.08,steel,b.angle);
    }
    d.bar(at(-.1, 1.95), at(1.21, 1.34), .055, steel);
    d.box(...at(1.18,0),.24,3.68,1,ink,b.angle);
    for(const side of [-1,1]){
      const a=at(1.18+.46*side,-1.78,.125*side),q=at(1.18-.46*side,-1.78,.125*side);
      const e=at(1.18-.46*side,1.78,.125*side),f=at(1.18+.46*side,1.78,.125*side);
      v.push(...a,...q,...e,...a,...e,...f);
      const u=idx%8/8+.001,t=1-(Math.floor(idx/8)+1)/2+.001;
      uv.push(u,t,u+.123,t,u+.123,t+.498,u,t,u+.123,t+.498,u,t+.498);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffecd9});
  lights.push(mat);root.add(new T.Mesh(g,mat));
}

export function streetEdges(d:Details){
  // Kerb stones follow the sampled grade. Leave openings for pedestrian crossings.
  for(const r of CENTRAL_ROADS){
    if(!['德己立街','畢打街','德輔道中'].includes(r.zh)||r.hw==='footway')continue;
    for(let i=1;i<r.pts.length;i++){
      const [ax,az]=r.pts[i-1],[bx,bz]=r.pts[i],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);
      if(l<.5)continue;
      const n=Math.ceil(l/1.2),yaw=Math.atan2(-dz,dx);
      for(const side of [-1,1]){
        // Select the edge away from the tram reservation on each carriageway.
        if(r.zh==='德輔道中' && (0.8*(ax+145.45)-0.6*(az-21.35))*side*dz>0)continue;
        const offset=side*(r.hw==='service'?2.84:r.hw==='secondary'?3.55:r.hw==='tertiary'?2.86:2.37);
        for(let j=0;j<n;j++){
          const x=ax+dx*(j+.5)/n-dz/l*offset,z=az+dz*(j+.5)/n+dx/l*offset;
          if(Math.hypot(x+145,z-21)<19 || Math.hypot(x+239,z-91)<8 ||
             Math.hypot(x+276.3,z-46.6)<6 || Math.hypot(x+346,z-96.6)<4)continue;
          d.gradedBox(x,z,.025,l/n-.009,.235,.225,j%4===1?0x888680:0xa9a8a1,yaw);
          if(r.zh==='德己立街')for(const dist of [.25,.4]){
            const ox=x+side*dz/l*dist,oz=z-side*dx/l*dist;
            d.gradedBox(ox,oz,.078,l/n+.004,.012,.085,0xdfac34,yaw);
          }
        }
      }
    }
  }
}

// Indicative Pier 7 massing. The long axis follows the existing pier polygon.
export function ferryTerminal(root: T.Group, d: Details) {
  const cream = 0xe7d8b3, pine = 0x235649, bronze = 0x493e32;
  const yaw = -.39;
  const at = (u: number, y: number, v: number): V => [
    207 + Math.cos(yaw)*u + Math.sin(yaw)*v, y,
    -544 + Math.cos(yaw)*v - Math.sin(yaw)*u
  ];
  const part = (u:number,y:number,v:number,w:number,h:number,l:number,c:number) =>
    d.box(...at(u,y,v),w,h,l,c,yaw);
  part(0,4.8,0,21,9.6,60,0x324249);
  for (const y of [1,4.7,5.5,9.2]) part(0,y,0,23.8,.65,62,cream);
  for (const y of [4.28,9.72]) part(0,y,0,25,.25,63,pine);
  for (const side of [-1,1]) {
    for (let i=-30;i<=30;i+=5) {
      part(11.3*side,4.8,i,.85,9.6,.78,cream);
      if (i<30) {
        part(11.3*side,8.55,i+2.5,.68,.95,4.4,cream);
        for (let k=1;k<5;k++) part(11.2*side,6.8,i+k,.16,3,.13,pine);
      }
    }
    for(let u=-10;u<=10;u+=5) part(u,4.8,side*30.4,.8,9.6,1.1,cream);
  }
  for (let i=0;i<8;i++) part(0,9.94+i*.34,0,24-i*3,.37,62-i*2.8,pine);
  part(0,15,29,6,11,6,cream);
  for (const h of [13.4,14,20.2,21]) part(0,h,29,7,.36,7,bronze);
  for (let i=0;i<10;i++) part(0,21.32+i*.38,29,7-i*.68,.4,7-i*.68,pine);
  part(0,25,29,.18,2.3,.18,bronze);
  const face = new T.CircleGeometry(2.25,48);
  const material = new T.MeshStandardMaterial({color:0xfff8db,emissive:0x6b6044});
  for(let i=0;i<4;i++){
    const angle=yaw+i*Math.PI/2;
    const [x,y,z]=at(0,17,29);
    const point=(u:number,v:number,dist:number):V=>[
      x+Math.cos(angle)*u+Math.sin(angle)*dist,y+v,z-Math.sin(angle)*u+Math.cos(angle)*dist];
    const dial=new T.Mesh(face,material);
    dial.position.set(...point(0,0,3.02));dial.rotation.y=angle;root.add(dial);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      d.bar(point(1.76*Math.sin(a),1.76*Math.cos(a),3.08),point(2.13*Math.sin(a),2.13*Math.cos(a),3.08),.13,bronze);
    }
    d.bar(point(0,0,3.12),point(-.94,.63,3.12),.19,bronze);
    d.bar(point(0,0,3.12),point(1.38,.84,3.12),.13,bronze);
  }
}

// Landscaped terrace between the two streets at the western edge of the walking area.
export function hillside(d:Details, wall:(x:number,z:number,w:number,depth:number,angle:number)=>void) {
  const path: Pt2[]=[[-439,118],[-441,135],[-438,153],[-435,164],[-428,178],[-418,194]];
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1], [bx,bz]=path[i];
    const l=Math.hypot(bx-ax,bz-az),n=Math.ceil(l/2),yaw=Math.atan2(az-bz,bx-ax);
    wall((ax+bx)/2,(az+bz)/2,l,.65,yaw);
    for(let k=0;k<n;k++){
      const t=(k+.5)/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t,h=ground(x,z);
      d.gradedBox(x,z,-.66,l/n+.04,3.2,.65,0x8a8173,yaw);
      d.gradedBox(x,z,.99,l/n+.04,.19,.77,stone,yaw);
      d.gradedBox(x-1,z,1.35,l/n+.25,.73,1.3,0x3c583a,yaw);
      if(k%4===0){
        d.bar([x-2,h,z],[x-2,h+5,z],.36,0x4b4033);
        for(let j=0;j<8;j++){
          const a=j*2.4;
          d.box(x-2+Math.sin(a)*1.65,h+5+Math.cos(j)*1.4,z+Math.cos(a)*1.8,
            4.3,3.8,4.7,[0x41622c,0x284931,0x5f773f][j%3],a,'leaf');
        }
      }
    }
  }
}
