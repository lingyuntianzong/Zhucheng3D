import * as T from 'three';
import type { Source } from './ordinaryBuildings';

// Local references: Beiguan Road courtyard (deep stone returns, paired mouldings),
// Fudong Mingdi and the South Ring Road streetscape (stacked divided lights and
// projecting pale sills). Construction grammar only, not surveyed bay positions.
// Each instance spans one full bay/storey. Z in metres points out of the ring.
function bayGeometry() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const face = (color: number, ...points: number[]) => {
    const n = positions.length / 3;
    positions.push(...points);
    const c = new T.Color(color);
    for (let i = 0; i < 4; i++) colors.push(c.r, c.g, c.b);
    indices.push(n,n+1,n+2, n,n+2,n+3);
  };
  const front = (c:number, l:number, b:number, r:number, t:number, z:number) =>
    face(c, l,b,z, r,b,z, r,t,z, l,t,z);
  const horizontal = (c:number, l:number, r:number, y:number, back:number, near:number) =>
    face(c, l,y,near, r,y,near, r,y,back, l,y,back);
  const vertical = (c:number, x:number, b:number, t:number, back:number, near:number) =>
    face(c, x,b,near, x,b,back, x,t,back, x,t,near);

  // The continuous structural wall remains at z=0 for shadow and climbing rays.
  // Four masonry strips form an open frame in front of it; no window map here.
  const stone = 0xf8f7f5, reveal = 0xb5aca0, frame = 0x445159;
  const l = .19, r = .81, b = .245, t = .82, skin = .185, pane = .035;
  front(stone, 0,0,1,b,skin);
  front(stone, 0,t,1,1,skin);
  front(stone, 0,b,l,t,skin);
  front(stone, r,b,1,t,skin);
  // Close the outer reveal at returns and above a recessed ground floor.
  vertical(stone,0,0,1,skin,0);
  vertical(stone,1,0,1,0,skin);
  horizontal(reveal,0,1,0,skin,0);
  vertical(reveal,l,b,t,pane,skin);
  vertical(reveal,r,b,t,skin,pane);
  horizontal(0x89867e,l,r,t,skin,pane);
  // Recessed opaque glass is closed to sight; no implied upper interior.
  front(frame,l,b,l+.019,t,pane);
  front(frame,r-.019,b,r,t,pane);
  front(frame,l+.019,b,r-.019,b+.02,pane);
  front(frame,l+.019,t-.02,r-.019,t,pane);
  front(0x68889e,l+.019,b+.02,r-.019,.65,pane);
  front(0x91adbd,l+.019,.65,r-.019,t-.02,pane);
  front(0xc3ced2,.491,b,.509,t,.085);
  vertical(frame,.491,b,t,.085,pane);
  vertical(frame,.509,b,t,pane,.085);
  front(0xc3ced2,l,.638,r,.659,.086);
  // Projecting stone sill and the continuous upper course at the slab line.
  horizontal(0xfffdf8,l-.024,r+.024,b,pane,.29);
  front(0xe1dfd9,l-.024,b-.032,r+.024,b,.29);
  horizontal(0x90897f,l-.024,r+.024,b-.032,.29,skin);
  front(0xfffdf8,0,.951,1,1,.235);
  horizontal(0xa39e95,0,1,.951,.235,skin);
  horizontal(0xf6f1e9,0,1,1,0,.235);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const BAY = bayGeometry();
const STONE = new T.MeshLambertMaterial({vertexColors:true});
const TYPES = new Set(['residential','apartments','school','hospital','kindergarten','commercial','retail']);

interface Wall {
  x:number; z:number; ux:number; uz:number; bottom:number; pitch:number; rise:number;
  cols:number; rows:number; tint:T.Color;
}

/** Bin whole edges rather than individual windows. Only the compact instance
 * buffers belong to a chunk; all streamed chunks share one untextured bay. */
export class OrdinaryFacades {
  private cells = new Map<number, Wall[]>();

  wall(source: Source, x:number, z:number, ux:number, uz:number, length:number,
       bottom:number, top:number, tint:T.Color) {
    const height = top - bottom;
    // No reliable typology on generic building=yes, yards or special structures.
    // Keep short returns, ambiguous wings and inadequate headroom plain.
    if (!TYPES.has(source.type) || source.inner || length < 6.8 || height < 2.7) return;
    const rows = source.levels !== undefined ? source.levels - 1 : Math.round(height / 3.25);
    if (rows < 1 || height/rows < 2.55 || height/rows > 4.65) return;
    const cols = Math.round(length / (source.type === 'residential' ? 3.6 : 3.95));
    const key = Math.floor((x + ux*length/2)/96)*1000 + Math.floor((z + uz*length/2)/96);
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, cell = []);
    cell.push({x,z,ux,uz,bottom,pitch:length/cols,rise:height/rows,cols,rows,tint:tint.clone()});
    return {cols,rows};
  }

  finish(group:T.Group) {
    const batches:T.InstancedMesh[] = [];
    const matrix = new T.Matrix4();
    for (const walls of this.cells.values()) {
      const count = walls.reduce((s,w) => s + w.cols*w.rows, 0);
      const mesh = new T.InstancedMesh(BAY, STONE, count);
      mesh.name = 'osm_recessed_bays';
      mesh.receiveShadow = true;
      let i = 0;
      for (const {x,z,ux,uz,bottom,pitch,rise,cols,rows,tint} of walls) {
        for (let c=0; c<cols; c++) for (let r=0; r<rows; r++) {
          matrix.set(ux*pitch,0,-uz,x+c*ux*pitch, 0,rise,0,bottom+r*rise,
            uz*pitch,0,ux,z+c*uz*pitch, 0,0,0,1);
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i++, tint);
        }
      }
      mesh.computeBoundingSphere();
      const lod = new T.LOD();
      lod.userData.nonCollidable = true;
      lod.position.copy(mesh.boundingSphere!.center);
      mesh.position.copy(lod.position).negate();
      lod.addLevel(mesh, 0);
      lod.addLevel(new T.Object3D(), mesh.boundingSphere!.radius + 65, .06);
      group.add(lod);
      batches.push(mesh);
    }
    return batches;
  }
}
