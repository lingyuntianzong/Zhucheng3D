import * as T from 'three';
import type { AnchorSpec, BuildingTuple } from '../../types/world';
import { terrainField } from '../../world/terrain';
import { edgeZ, medianZ as median } from '../../world/renminRoad';
import { Kit, paving } from './kit';
import { bankWalls } from '../../world/fuqiWalls';
import { FUQI_CORRIDOR_WEST, fuqiNorthWallZ, fuqiSouthWallZ } from '../../world/fuqiPassage';
import { addFuqiRail } from './fuqiRail';
import { westLanding, westHousing } from './westLanding';
import { addFuqiBanks, bankTowers } from './fuqiBanks';

const west = -1106, east = -926, walkY = .164;
const sides = [-1,1];
type Axis = (x: number) => number;
// Two nonparallel OSM ribbons, sampled in the same frame as the road and its median bed.
const edge = (side: number, offset: number): Axis => x => edgeZ(x,side<0) + side*(.05+offset);
const westRailEnd = -1144;
// Inferred continuation on the approach, leaving the transverse access open.
const westMedianEnd = -1157;
const lamps = [-1094,-1064,-1034,-1004,-974,-944];

// Short world-space OBBs for the car. Walking uses the actual deck, posts and rails instead.
export const fuqiBoxes: BuildingTuple[] = [...bankTowers,...westHousing];
for (const side of [0, ...sides]) {
  const axis = side === 0 ? median : edge(side,3.05);
  for (let x=west; x<east; x+=12) {
    const dz = axis(x+12)-axis(x);
    fuqiBoxes.push([x+6,(axis(x)+axis(x+12))/2,Math.hypot(12,dz)+.05,side ? .25 : .17,
      side ? 1.24 : 1.05,-Math.atan2(dz,12),1]);
  }
  for (let x=side?westRailEnd:westMedianEnd; x<west; x+=10) {
    const end=Math.min(west,x+10), dz=axis(end)-axis(x);
    fuqiBoxes.push([(x+end)/2,(axis(x)+axis(end))/2,Math.hypot(end-x,dz)+.05,side?.25:.17,side?1.24:1.05,-Math.atan2(dz,end-x),1]);
  }
  if (side) for (const x of lamps) fuqiBoxes.push([x,edge(side,.405)(x),.414,.414,6,0,1]);
}

// Remove ordinary street furniture generated on the two bank roads as they pass below the deck.
export const fuqiMasks = [
  {x:-1066,z:522,radius:27}, {x:-945,z:526,radius:26},
  ...bankTowers.map(([x,z,w]) => ({x,z,radius:w/2+4})),
  // Remove synthetic infill at the old river-facing row and inside the courtyard.
  ...[365,411,441,475].map(z=>({x:-1085,z,radius:14})),
  {x:-1182,z:360,radius:13},
  ...westHousing.map(([x,z,w]) => ({x,z,radius:w/2+6})),
];

// The lower roads are inferred from OSM. Follow the bend at each station and
// return to dry land at the top of each ramp. Do not drape these on the deck.
function retainingWalls(k: Kit) {
  for (const {side,x,z,width,yaw,len,land,floor,top,bottom} of bankWalls()) {
    const base=terrainField.getHeight(x,z);
    k.box(0x888681,x,(top+bottom)/2-base,z,width,top-bottom,len,'box',yaw);
    k.box(0xc3bfb4,x,land-base+.16,z,.74,.16,len,'trim',yaw);
    // The road cutting can be less than 10.5 m from the river. Clip
    // its grass apron to the dry side of the GIS shore at both corners
    // and the centre, along the actual normal of this wall segment.
    const c=Math.cos(yaw), s=Math.sin(yaw);
    let span=10.5;
    for(const offset of [-len/2-.05,0,len/2+.05]) {
      const wet=(d:number)=>terrainField.isInWaterBasin(x+offset*s+side*d*c,z+offset*c-side*d*s);
      if(!wet(span))continue;
      let lo=0,hi=span;
      for(let i=0;i<9;i++) {
        const mid=(lo+hi)/2;
        if(wet(mid))hi=mid;else lo=mid;
      }
      span=lo;
    }
    if(span>.1) {
      const ox=side*c*span, oz=-side*s*span;
      const end=terrainField.getLandHeight(x+ox,z+oz);
      const q=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,Math.atan2(side*(end-land),span),'YXZ'));
      k.put('trim',0x667a50,[x+ox/2,(land+end)/2-terrainField.getHeight(x+ox/2,z+oz/2)-.18,z+oz/2],
        [Math.hypot(span,end-land),.38,len+.09],q);
    }
    if (z%8===1 && land-floor>1.1) {
      k.box(0x505355,x-side*.327,floor-base+.73,z,.075,.32,.42,'trim',yaw);
      k.box(0xffbb54,x-side*.372,floor-base+.73,z,.03,.14,.37,'lit_marker',yaw);
    }
  }
}

// A closed, indexed girder with independently sampled sides. Top normals point up;
// no overlap between consecutive sections and no straight 180 m chords through the arch.
function slab(k: Kit, anchor: AnchorSpec, name: string, a: Axis, b: Axis, top: number, depth: number, mat: T.Material, start=west) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const base = terrainField.getHeight(anchor.x,anchor.z);
  const vertex = (x:number, z:number, y:number, u:number, v:number) => {
    pos.push(x-anchor.x, terrainField.getHeight(x,z)-base+y, z-anchor.z);
    uv.push(u,v);
  };
  for (let x=start; x<=east; x+=2) {
    const i = pos.length/3, l = a(x), r = b(x), u = x-west;
    vertex(x,l,top,u,0); vertex(x,r,top,u,r-l);
    vertex(x,r,top,u,0); vertex(x,r,top-depth,u,depth);
    vertex(x,r,top-depth,u,0); vertex(x,l,top-depth,u,r-l);
    vertex(x,l,top-depth,u,0); vertex(x,l,top,u,depth);
    for (let j=i; x<east && j<i+8; j+=2) idx.push(j,j+1,j+8,j+1,j+9,j+8);
    if (x===start) idx.push(i,i+5,i+1,i+1,i+5,i+4);
    if (x===east) idx.push(i,i+1,i+5,i+1,i+4,i+5);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new T.Mesh(g,mat);
  mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
  k.root.add(mesh);
}

function foundations(k: Kit, anchor: AnchorSpec) {
  const girder = new T.MeshStandardMaterial({color:0x828384,roughness:.91});
  const curb = new T.MeshStandardMaterial({color:0xbebbb5,roughness:.87});
  const pavement = paving(()=>k.rand());
  // Entire underside, including the varying gap between roads. The surface, median
  // asphalt and lane markings above are owned by the world road layer, not the bridge.
  slab(k,anchor,'fuqi_soffit',edge(-1,3.28),edge(1,3.28),-.10,.68,girder);
  for (const s of sides) {
    const inside = edge(s,0), outside = edge(s,3.25), lip = edge(s,-.075);
    slab(k,anchor,'fuqi_walk',s<0 ? outside : inside,s<0 ? inside : outside,walkY,.44,pavement,FUQI_CORRIDOR_WEST);
    slab(k,anchor,'fuqi_curb',s<0 ? inside : lip,s<0 ? lip : inside,walkY-.005,.38,curb,FUQI_CORRIDOR_WEST);
    const beamA = edge(s,2.62), beamB = edge(s,3.33);
    slab(k,anchor,'fuqi_fascia',s<0 ? beamB : beamA,s<0 ? beamA : beamB,-.061,.55,curb);
  }
  // The footage does not show the foundations: paired piers, bearing caps and
  // concrete girders are inferred and clear both north-south street alignments.
  for (const x of [-1083,-1051,-1021,-991,-961,-931]) {
    const z=median(x);
    k.box(0x918f8c,x,-.936,z,2.2,.55,30.3,'trim',-.037);
    for (const d of [-11,-4,4,11]) {
      const h = Math.max(2.8,terrainField.getHeight(x,z+d)-terrainField.getTerrainMeshHeight(x,z+d)+1.4);
      k.put('pole',0xa19d93,[x,-1.08-h/2,z+d],[.82,h,1.24]);
      k.box(0x938e85,x,-1.34,z+d,1.96,.56,3.3);
    }
  }

  // Solid west approach embankment & retaining walls (x = -1170..-1106) so the descending
  // bridge roadbed never floats above natural terrain before touching down.
  for (let x = FUQI_CORRIDOR_WEST; x < west; x += 4) {
    const cx = x + 2;
    const nz = fuqiNorthWallZ(cx), sz = fuqiSouthWallZ(cx);
    const deckY = terrainField.getHeight(cx, (nz + sz) * .5);
    const landN = terrainField.getLandHeight(cx, nz);
    const landS = terrainField.getLandHeight(cx, sz);
    const drop = deckY - Math.min(landN, landS);
    if (drop < .08) continue;
    const yaw = -Math.atan2(median(x + 4) - median(x), 4);
    const dh = terrainField.getHeight(x + 4, median(x + 4)) - terrainField.getHeight(x, median(x));
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, yaw, Math.atan2(dh, 4), 'YXZ'));
    // Solid fill prism cleanly -0.12 m beneath elevated asphalt and outer concrete retaining walls
    k.put('box', 0x908e88, [cx, -drop * .5 - .36, (nz + sz) * .5], [4.15, drop + .48, sz - nz + .04], q);
    for (const wz of [nz + .18, sz - .18]) {
      const hWall = Math.max(.4, terrainField.getHeight(cx, wz) - terrainField.getLandHeight(cx, wz) + .42);
      k.put('box', 0xb6b2a9, [cx, -hWall * .5 + .09, wz], [4.12, hWall, .40], q);
    }
  }
  // Continue white stone balustrade down the steep upper half of the west approach ramp.
  for (const s of sides) {
    const axis = edge(s, 3.05);
    addFuqiRail(k, [[westRailEnd, axis(westRailEnd)], [west, axis(west)]], walkY);
  }
}

function slope(axis: Axis, x: number, half: number) {
  const z0=axis(x-half), z1=axis(x+half);
  const dh=terrainField.getHeight(x+half,z1)-terrainField.getHeight(x-half,z0);
  return new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(z1-z0,2*half),Math.atan2(dh,2*half),'YXZ'));
}

function footpath(k: Kit, side: number) {
  const rail = edge(side,3.05);
  // Last south segment continues along the eastbound approach beyond its OSM bridge tag.
  const path: [number,number][] = [[west,rail(west)],[east,rail(east)]];
  if (side>0) path.splice(1,0,[-935.09,rail(-935.09)]);
  addFuqiRail(k,path,walkY);
  const guideAxis = edge(side,side<0 ? 2 : 2.25);
  // Ease onto the east approach's tactile strip 1.62 m behind the curb.
  const guide: Axis = x => guideAxis(x) + (side<0 ? .43*T.MathUtils.smoothstep(x,east-6,east) : 0);
  for (let x=FUQI_CORRIDOR_WEST+.25; x<east; x+=.5) {
    const q = slope(guide,x,.25);
    for (let i=-2;i<=2;i++) k.put('flat',0xaca79e,[x,walkY+.004,guide(x)+i*.083],[.438,.012,.036],q);
  }
  // Expansion plates and flush cast-iron access covers as in 0005-516/522.
  const axis=edge(side,1.51);
  for (let x=west+30;x<east;x+=30) {
    const q = slope(axis,x,1);
    k.put('flat',0x4d4b49,[x,walkY+.012,axis(x)],[.082,.007,3.13],q);
    for(const sign of sides) k.put('flat',0x93908b,[x+sign*.049,walkY+.012,axis(x)],[.018,.008,3.13],q);
  }
  for (let i=0;i<lamps.length;i++) {
    const x=lamps[i]+1.05,z=edge(side,i%2 ? .59 : 1.48)(x), q=slope(axis,x,.38);
    k.put('fuqi_cover',0x514f4e,[x,walkY+.004,z],[.356,.021,.356],q);
    k.put('fuqi_cover',0x74716c,[x,walkY+.012,z],[.313,.012,.313],q);
    for (let j=-3;j<=3;j++) k.put('flat',0x494848,[x,walkY+.02,z+j*.071],[.56-j*j*.023,.005,.019],q);
  }
}

function centreFence(k: Kit) {
  const white = 0xe6e5dc;
  // The approach owns the shared end post at x=-926.
  for (let x=westMedianEnd; x<east; x+=3) {
    const z=median(x);
    k.box(0x3c4245,x,.091,z,.382,.16,.39,'trim',-.037);
    k.box(0x525758,x,.184,z,.256,.065,.256);
    k.box(white,x,.665,z,.099,1.03,.102,'box');
    k.box(0x4d90ae,x,1.134,z,.113,.057,.116);
    k.box(white,x,1.184,z,.135,.055,.135);
    const q = slope(median,x+1.5,1.5);
    k.divider(x+1.5,median(x+1.5),3.02,q);
    for (const y of [.289,1.023,.645]) {
      const h=y===.645 ? .024 : .053;
      k.put('trim',white,[x+1.5,y,median(x+1.5)],[2.97,h,.051],q);
    }
    for (let j=1; j<18; j++) {
      const px = x+j/6;
      k.box(white,px,.66,median(px),.024,.716,.027,'flat');
    }
    for (let j=0;j<3;j++) {
      const px=x+.5+j, pz=median(px);
      k.rod(white,[px,.66,pz-.043],[px,.66,pz+.043],.214,'fuqi_medallion');
      k.rod(j%2 ? 0xcdb56e : 0xb9c4bf,[px,.66,pz-.052],[px,.66,pz+.052],.149,'fuqi_medallion');
    }
  }
}

function fixtures(k: Kit, glow: T.MeshBasicMaterial) {
  // Pair of gold return loops on each small pear-shaped globe around an eight-sided lantern.
  const gold=0xb58b4f, pale=0xe6dbc1;
  const bronze=new T.MeshStandardMaterial({roughness:.46,metalness:.42});
  k.define('fuqi_brass',new T.CylinderGeometry(.65,1,1,8),bronze);
  const loop = new T.CatmullRomCurve3([[.31,8.96,0],[.55,9.04,0],[.87,8.46,0],[1.096,8.43,0],[1.14,8.65,0]]
    .map(p=>new T.Vector3(...p)));
  k.define('fuqi_loop',new T.TubeGeometry(loop,12,.019,5,false),bronze);
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d')!, fade=ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#fff'); fade.addColorStop(.5,'#ffffff66'); fade.addColorStop(1,'#ffffff00');
  ctx.fillStyle=fade; ctx.fillRect(0,0,128,128);
  glow.map = new T.CanvasTexture(canvas);
  k.define('fuqi_pool',new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),glow,false);
  for (const side of sides) for (const x of lamps) {
    const axis=edge(side,.405), z=axis(x);
    k.box(0x706354,x,.203,z,.54,.082,.54,'box');
    k.put('fuqi_brass',gold,[x,.613,z],[.243,.756,.243]);
    k.rod(0xdddcd3,[x,.93,z],[x,7.45,z],.102,'pole');
    k.put('fuqi_brass',gold,[x,7.86,z],[.189,1.05,.189],new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI));
    for (const [y,r,h] of [[.945,.181,.081],[7.36,.135,.134],[8.36,.333,.134],[9.14,.407,.113],[9.245,.18,.107]])
      k.rod(gold,[x,y-h/2,z],[x,y+h/2,z],r);
    k.rod(pale,[x,8.4,z],[x,9.14,z],.349,'fuqi_lantern');
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4, dx=Math.cos(a), dz=Math.sin(a);
      k.rod(0x8c6739,[x+dx*.35,8.38,z+dz*.35],[x+dx*.35,9.15,z+dz*.35],.028);
      const r=i%2 ? .87 : 1.14, y=i%2 ? 8.609 : 8.914;
      k.put('fuqi_loop',gold,[x,0,z],[r/1.14,1,1],-a);
      k.put('fuqi_loop',gold,[x,.31,z],[r/1.14,.979,1],-a);
      k.rod(gold,[x+r*dx,8.554,z+r*dz],[x+r*dx,y-.096,z+r*dz],.067);
      k.put('bulb',0xfff6da,[x+r*dx,y,z+r*dz],[.144,.171,.144]);
    }
    k.put('fuqi_pool',0xffffff,[x,walkY+.028,edge(side,1.43)(x)],[9.8,1,2.93],slope(axis,x,3));
  }
}

export function buildFuqiBridge(anchor: AnchorSpec, glow: T.MeshBasicMaterial, facades: T.MeshStandardMaterial[]) {
  const k = new Kit(anchor);
  k.root.name='fuqi_bridge';
  k.define('fuqi_cover',new T.CylinderGeometry(1,1,1,24),new T.MeshStandardMaterial({roughness:.79}),false);
  k.define('fuqi_medallion',new T.CylinderGeometry(1,1,1,12),new T.MeshStandardMaterial(),false);
  k.define('fuqi_lantern',new T.CylinderGeometry(1.06,.95,1,8),k.lamps,false);
  k.define('lit_marker',new T.BoxGeometry(),k.lamps,false);
  retainingWalls(k);
  foundations(k,anchor);
  for (const side of sides) footpath(k,side);
  centreFence(k); fixtures(k,glow);
  addFuqiBanks(k,facades);
  westLanding(k);
  return {group:k.finish(),lamps:k.lamps};
}
