import * as T from 'three';
import type { AnchorSpec } from '../../types/world';
import { terrainField } from '../../world/terrain';

// Survey frame: +X east, +Z south. North edge of the 12.3 m westbound ribbon,
// interpolated from the two GIS segments meeting Fuqian St. All offsets in metres.
export const curb = (x: number) => 525.98 - 6.15 + (x + 76.77) * (x < -76.77 ? 1.12 / 98.81 : 4.45 / 145.03);
export type XYZ = [number, number, number];
export const ivory = 0xeee9d9, iron = 0x444f55, glass = 0x426072, green = 0x167359;
const up = new T.Vector3(0, 1, 0);
interface Batch { geo: T.BufferGeometry; mat: T.Material; casts: boolean; solid: boolean; items: T.Matrix4[]; colors: T.Color[] }

/** One batch per shared primitive and collision policy. Never raycast leaf cards or tile seams. */
export class Kit {
  readonly root = new T.Group();
  readonly lamps = new T.MeshStandardMaterial({color: 0xfff3cd, emissive: 0xffcd76});
  readonly windows = new T.MeshStandardMaterial({ roughness: 0.35, emissive: 0xffc987 });
  private readonly batches = new Map<string, Batch>();
  private readonly base: number;
  private seed = 83104;
  constructor(private anchor: AnchorSpec) {
    this.root.name = 'renmin_east_dji04';
    this.base = terrainField.getHeight(anchor.x, anchor.z);
    const matte = new T.MeshStandardMaterial({roughness: .9});
    const cube = new T.BoxGeometry(), pole = new T.CylinderGeometry(1, 1, 1, 8);
    this.define('box', cube, matte, true, true);
    this.define('trim', cube, matte);
    this.define('flat', cube, matte, false);
    this.define('glass', cube, this.windows, false);
    this.define('pole', pole, matte, true, true);
    this.define('rod', pole, matte);
    this.define('limb', new T.CylinderGeometry(.56, 1, 1, 7), matte);
    this.define('bulb', new T.SphereGeometry(1, 10, 7), this.lamps, false);
    this.define('stone', new T.DodecahedronGeometry(1), matte);
  }
  // Ground contact survives when the sun shadow map moves away from the street.
  // A single instanced radial falloff per section, no depth writes or collision.
  shade(x:number,z:number,y:number,w:number,d:number,yaw=0) {
    if(!this.batches.has('contact')) {
      const c=document.createElement('canvas'); c.width=c.height=64;
      const g=c.getContext('2d')!;
      const a=g.createRadialGradient(32,32,0,32,32,32);
      a.addColorStop(0,'rgba(30,22,20,.68)');
      a.addColorStop(.56,'rgba(30,22,20,.43)');
      a.addColorStop(1,'rgba(30,22,20,0)');
      g.fillStyle=a; g.fillRect(0,0,64,64);
      const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      this.define('contact',new T.PlaneGeometry().rotateX(-Math.PI/2),mat,false);
    }
    this.put('contact',0xffffff,[x,y,z],[w,1,d],yaw);
  }
  rand() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  pick(a: number[]) { return a[Math.floor(this.rand() * a.length)]; }
  define(key: string, geo: T.BufferGeometry, mat: T.Material, casts = true, solid = false) {
    this.batches.set(key, {geo, mat, casts, solid, items: [], colors: []});
  }
  point([x, y, z]: XYZ) {
    return new T.Vector3(x - this.anchor.x, y + terrainField.getHeight(x, z) - this.base, z - this.anchor.z);
  }
  put(key: string, color: number, pos: XYZ, size: XYZ, rot: number | T.Quaternion = 0) {
    const b = this.batches.get(key)!;
    const q = typeof rot === 'number' ? new T.Quaternion().setFromAxisAngle(up, rot) : rot;
    b.items.push(new T.Matrix4().compose(this.point(pos), q, new T.Vector3(...size)));
    b.colors.push(new T.Color(color));
  }
  box(c: number, x:number, y:number, z:number, w:number, h:number, d:number, key='trim', yaw=0) {
    this.put(key, c, [x,y,z], [w,h,d], yaw);
  }
  // The .62 m body probe can pass under a thin middle bar as the road
  // streams in. Use one raycastable panel per bay, spanning the pickets.
  // Hide the material only. WorldCollision traverses visible objects.
  divider(x:number,z:number,width:number,rot:number|T.Quaternion=0) {
    if(!this.batches.has('divider')) {
      const mat=new T.MeshBasicMaterial();
      mat.visible=false;
      this.define('divider',new T.BoxGeometry(),mat,false,true);
    }
    this.put('divider',0xffffff,[x,.66,z],[width,.78,.063],rot);
  }
  rod(c: number, a: XYZ, b: XYZ, radius: number, key='rod') {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a));
    const mid = new T.Vector3(...a).lerp(new T.Vector3(...b), .5);
    this.put(key, c, mid.toArray(), [radius, v.length(), radius], new T.Quaternion().setFromUnitVectors(up, v.normalize()));
  }
  // Sign lettering is generated locally; the source video is never used as a facade texture.
  sign(pos: XYZ, w: number, h: number, yaw: number, draw: (g: CanvasRenderingContext2D, width: number, height: number) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = Math.round(512 * h / w);
    draw(canvas.getContext('2d')!, canvas.width, canvas.height);
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .23}));
    m.userData.nonCollidable = true;
    m.position.copy(this.point(pos)); m.rotation.y = yaw;
    this.root.add(m);
  }
  // Only ornament can be culled. Solid wall/step/glazing batches stay in the
  // collision tree even if the camera is far away from the player.
  private detail(key: string, batch: Batch, indices: number[], range: number) {
    const mesh = new T.InstancedMesh(batch.geo, batch.mat, indices.length);
    mesh.name = `renmin_${key}`;
    mesh.receiveShadow = true;
    indices.forEach((i,j) => {
      mesh.setMatrixAt(j, batch.items[i]);
      mesh.setColorAt(j, batch.colors[i]);
    });
    mesh.computeBoundingSphere();
    const bounds = mesh.boundingSphere!;
    const lod = new T.LOD();
    lod.userData.nonCollidable = true;
    lod.position.copy(bounds.center);
    mesh.position.copy(bounds.center).negate();
    lod.addLevel(mesh, 0);
    // Beyond the distance at which the holes resolve, keep the stone silhouette.
    if (key === 'fuqi_pierced') {
      const slab = new T.InstancedMesh(new T.BoxGeometry(2,.565,.15).translate(0,.29,0),batch.mat,indices.length);
      slab.instanceMatrix = mesh.instanceMatrix;
      slab.instanceColor = mesh.instanceColor;
      slab.position.copy(mesh.position);
      slab.receiveShadow = true;
      lod.addLevel(slab, range + bounds.radius, .06);
    } else {
      lod.addLevel(new T.Object3D(), range + bounds.radius, .06);
    }
    this.root.add(lod);
  }
  finish() {
    for (const [key,b] of this.batches) {
      if (!b.items.length) continue;
      const full: number[] = [];
      const cells = new Map<number, number[]>();
      const rail = key === 'fuqi_pierced' || key === 'fuqi_loop' || key === 'fuqi_medallion';
      const size = new T.Vector3();
      b.items.forEach((matrix,i) => {
        size.setFromMatrixScale(matrix);
        const fine = key === 'limb' ? size.x < .065 :
          (key === 'flat' || key === 'trim') && Math.min(size.x,size.y,size.z)<.055 &&
          Math.max(size.x*size.y,size.x*size.z,size.y*size.z)<.45;
        if (b.solid || (!rail && !fine)) { full.push(i); return; }
        const cell = Math.floor(matrix.elements[12]/72)*10000 + Math.floor(matrix.elements[14]/72);
        if (!cells.has(cell)) cells.set(cell, []);
        cells.get(cell)!.push(i);
      });
      for (const indices of cells.values()) this.detail(key,b,indices,rail ? 170 : 105);
      if (!full.length) continue;
      const mesh = new T.InstancedMesh(b.geo,b.mat,full.length);
      mesh.name = `renmin_${key}`;
      mesh.userData.nonCollidable = !b.solid;
      mesh.castShadow = b.casts; mesh.receiveShadow = true;
      full.forEach((i,j) => { mesh.setMatrixAt(j,b.items[i]); mesh.setColorAt(j,b.colors[i]); });
      this.root.add(mesh);
    }
    return this.root;
  }
}

// Small mottled grey slabs with darker aggregate, diced joints and a 4 m repeat.
export function paving(random: () => number) {
  const c = document.createElement('canvas'); c.width = c.height = 768;
  const g = c.getContext('2d')!;
  g.fillStyle = '#706d68'; g.fillRect(0,0,768,768);
  for (let i=0; i<8; i++) for (let j=0; j<8; j++) {
    const v = 168 + Math.floor(random()*11);
    g.fillStyle = `rgb(${v+2},${v+1},${v})`;
    g.fillRect(96*i+1,96*j+1,94.7,94.7);
  }
  const pixels = g.getImageData(0,0,768,768);
  for (let i=0;i<pixels.data.length;i+=4) {
    const grain = (random()-.5)*34 - (random()<.018 ? 41 : 0);
    for(let j=0;j<3;j++) pixels.data[i+j] += grain;
  }
  g.putImageData(pixels,0,0);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(.25,.25); map.anisotropy = 8;
  return new T.MeshStandardMaterial({map,roughness:.93});
}
