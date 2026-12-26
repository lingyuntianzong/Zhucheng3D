import * as T from 'three';
import type { Source } from './ordinaryBuildings';

// Local references: Beiguan Road courtyard (deep stone returns, paired mouldings),
// Fudong Mingdi and the South Ring Road streetscape (stacked divided lights and
// projecting pale sills). Construction grammar only, not surveyed bay positions.
// Each instance spans one full bay/storey. Z in metres points out of the ring.
type Profile = 'standard' | 'ribbon' | 'civic';
function bayGeometry(profile:Profile) {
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
  // IMG_20250807_181324: broad, divided lights over a narrow warm course.
  // 府东名邸站在楼上往东看: pale institutional walls, darker vertical panes.
  const ribbon = profile==='ribbon', civic = profile==='civic';
  const l = ribbon ? .105 : civic ? .235 : .19, r = 1-l;
  const b = ribbon ? .28 : .245, t = civic ? .858 : .82;
  const skin = civic ? .14 : .185, pane = .035, sill = ribbon ? .34 : .29;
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
  const transom = civic ? .71 : .65;
  front(civic?0x43586a:0x68889e,l+.019,b+.02,r-.019,transom,pane);
  front(civic?0x617687:0x91adbd,l+.019,transom,r-.019,t-.02,pane);
  const metal = civic ? 0x394752 : 0xc3ced2;
  const divisions = ribbon ? 4 : 2;
  for (let i=1;i<divisions;i++) {
    const x = l+(r-l)*i/divisions;
    front(metal,x-.009,b,x+.009,t,.085);
    vertical(frame,x-.009,b,t,.085,pane);
    vertical(frame,x+.009,b,t,pane,.085);
  }
  front(metal,l,transom-.012,r,transom+.009,.086);
  // Projecting stone sill with closed end cheeks and a slab-edge drip.
  horizontal(0xfffdf8,l-.024,r+.024,b,pane,sill);
  front(0xe1dfd9,l-.024,b-.032,r+.024,b,sill);
  horizontal(0x90897f,l-.024,r+.024,b-.032,sill,skin);
  vertical(reveal,l-.024,b-.032,b,sill,skin);
  vertical(reveal,r+.024,b-.032,b,skin,sill);
  const course = ribbon ? .21 : .235;
  front(ribbon?0xc37f60:0xfffdf8,0,.951,1,1,course);
  horizontal(0xa39e95,0,1,.951,course,skin);
  horizontal(0xf6f1e9,0,1,1,0,course);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const BAYS = {standard:bayGeometry('standard'),ribbon:bayGeometry('ribbon'),civic:bayGeometry('civic')};
const TRIM = new T.BoxGeometry();
const FINISH = new T.MeshLambertMaterial();
const USES = new Set(['tourism=hotel','amenity=bank','amenity=library','amenity=police']);
const STONE = new T.MeshLambertMaterial({vertexColors:true});
const TYPES = new Set(['residential','apartments','school','hospital','kindergarten','commercial','retail']);

interface Wall {
  x:number; z:number; ux:number; uz:number; bottom:number; pitch:number; rise:number;
  cols:number; rows:number; tint:T.Color; profile:Profile;
}

/** Bin whole edges rather than individual windows. Only the compact instance
 * buffers belong to a chunk; all streamed chunks share one untextured bay. */
export class OrdinaryFacades {
  private cells = new Map<string, Wall[]>();
  private trim = new Map<number, {matrix:T.Matrix4; color:T.Color}[]>();

  // A neutral treatment for exposed returns and unresolved uses. No simulated
  // apartment grid. Contacts, doors and climbing remain on the original shell.
  edge(x:number, z:number, ux:number, uz:number, length:number, ground:number,
       bottom:number, top:number, tint:T.Color, sealed:boolean, glazed:boolean) {
    if (length < .8 || (glazed && !sealed)) return;
    const key = Math.floor((x + ux*length/2)/192)*1000 + Math.floor((z + uz*length/2)/192);
    let cell = this.trim.get(key);
    if (!cell) this.trim.set(key, cell = []);
    const add = (u:number,y:number,w:number,h:number,d:number,shade:number) => {
      const out = d/2-.008;
      const matrix = new T.Matrix4().set(
        ux*w,0,-uz*d,x+ux*u-uz*out, 0,h,0,y,
        uz*w,0,ux*d,z+uz*u+ux*out, 0,0,0,1);
      cell.push({matrix,color:tint.clone().multiplyScalar(shade)});
    };
    const mid=length/2;
    if (sealed) {
      // On a slope the plinth has to reach below the lower end of the edge.
      const foot=ground+.46;
      add(mid,(foot+bottom)/2,length,foot-bottom,.077,.46);
      add(mid,foot+.065,length,.13,.142,.72);
    }
    if (glazed) return;
    add(mid,top-.11,length,.22,.226,1.04);
    add(mid,top-.28,length,.105,.126,.57);
    const start=sealed ? ground+.56 : bottom;
    const height=top-.34-start;
    if (height<.38) return;
    if (!sealed) add(mid,start+.07,length,.14,.128,.73);
    // Beiguan stone returns and joints. Only span the solid wall above any entry.
    const count=Math.ceil(length/5.6);
    for(let i=0;i<=count;i++) {
      const end=i===0||i===count;
      add(.105+(length-.21)*i/count,start+height/2,end ? .21 : .055,height,end ? .104 : .046,end ? .91 : .70);
    }
  }

  wall(source: Source, x:number, z:number, ux:number, uz:number, length:number,
       bottom:number, top:number, tint:T.Color) {
    const height = top - bottom;
    // No reliable typology on generic building=yes, yards or special structures.
    // Keep short returns, ambiguous wings and inadequate headroom plain.
    const suitable = TYPES.has(source.type) || source.use?.startsWith('office=') || USES.has(source.use ?? '');
    if (!suitable || (source.inner && !source.courts) || length < 6.8 || height < 2.7) return;
    const rows = source.levels !== undefined ? source.levels - 1 : Math.round(height / 3.25);
    if (rows < 1 || height/rows < 2.55 || height/rows > 4.65) return;
    const cols = Math.round(length / (source.type === 'residential' ? 3.6 : 3.95));
    // Avoid broad openings on short returns or tall apartment towers.
    const home = source.type==='residential' || source.type==='apartments';
    const profile:Profile = home ? (rows<=6 && length>=14 ? 'ribbon' : 'standard') : 'civic';
    const key = `${profile}:${Math.floor((x + ux*length/2)/96)}:${Math.floor((z + uz*length/2)/96)}`;
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, cell = []);
    cell.push({profile,x,z,ux,uz,bottom,pitch:length/cols,rise:height/rows,cols,rows,tint:tint.clone()});
    return {cols,rows};
  }

  finish(group:T.Group) {
    const batches:T.InstancedMesh[] = [];
    const matrix = new T.Matrix4();
    const attach = (mesh:T.InstancedMesh) => {
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      const lod = new T.LOD();
      lod.userData.nonCollidable = true;
      lod.position.copy(mesh.boundingSphere!.center);
      mesh.position.copy(lod.position).negate();
      lod.addLevel(mesh, 0);
      lod.addLevel(new T.Object3D(), mesh.boundingSphere!.radius + 65, .06);
      group.add(lod);
      batches.push(mesh);
    };
    for (const cell of this.trim.values()) {
      const mesh = new T.InstancedMesh(TRIM, FINISH, cell.length);
      mesh.name = 'osm_edge_trim';
      cell.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      attach(mesh);
    }
    for (const walls of this.cells.values()) {
      const count = walls.reduce((s,w) => s + w.cols*w.rows, 0);
      const mesh = new T.InstancedMesh(BAYS[walls[0].profile], STONE, count);
      mesh.userData.profile = walls[0].profile;
      mesh.name = 'osm_recessed_bays';
      let i = 0;
      for (const {x,z,ux,uz,bottom,pitch,rise,cols,rows,tint} of walls) {
        for (let c=0; c<cols; c++) for (let r=0; r<rows; r++) {
          matrix.set(ux*pitch,0,-uz,x+c*ux*pitch, 0,rise,0,bottom+r*rise,
            uz*pitch,0,ux,z+c*uz*pitch, 0,0,0,1);
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i++, tint);
        }
      }
      attach(mesh);
    }
    return batches;
  }
}
