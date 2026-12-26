import * as THREE from 'three';
import type { BuildingTuple } from '../types/world';
import { terrainField } from './terrain';

type Point = [number, number];
type Road = { pts: Point[] };
interface Segment { x: number; z: number; dx: number; dz: number; lenSq: number }

// Projecting the 2,700+ manifest segments anew for each building dominates stream
// time. Bound the search using the nearest road to the cluster centre: by the
// triangle inequality, segments further than nearest + 2*radius cannot win.
function localSegments(roads: Road[], buildings: BuildingTuple[]): Segment[] {
  if (!buildings.length) return [];
  const bounds = new THREE.Box2();
  for (const b of buildings) bounds.expandByPoint(new THREE.Vector2(b[0], b[1]));
  const { x: cx, y: cz } = bounds.getCenter(new THREE.Vector2());
  const diameter = bounds.getSize(new THREE.Vector2()).length();
  const segments = [];
  let nearest = Infinity;
  for (const road of roads) {
    for (let i = 1; i < road.pts.length; i++) {
      const [x, z] = road.pts[i - 1];
      const dx = road.pts[i][0] - x, dz = road.pts[i][1] - z;
      const lenSq = dx*dx + dz*dz;
      if (lenSq < 0.01) continue;
      const t = THREE.MathUtils.clamp(((cx - x)*dx + (cz - z)*dz)/lenSq, 0, 1);
      const distSq = (x + dx*t - cx)**2 + (z + dz*t - cz)**2;
      nearest = Math.min(nearest, distSq);
      segments.push({ x, z, dx, dz, lenSq, distSq });
    }
  }
  const limitSq = (Math.sqrt(nearest) + diameter + 0.01)**2; // include tangencies in single-building chunks
  return segments.filter(s => s.distSq <= limitSq);
}

// All floor plans use the same negative signed area convention as the OSM extrusion.
export function rectangleRing([x, z, w, d, , yaw]: BuildingTuple): Point[] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const point = (u: number, v: number): Point => [x + u * c + v * s, z - u * s + v * c];
  return [point(-w/2, -d/2), point(-w/2, d/2), point(w/2, d/2), point(w/2, -d/2)];
}

export interface Entrance {
  edge: number;
  x: number;
  z: number;
  ux: number;
  uz: number;
  span: number;
  steps: number;
  rise: number;
}

const LANDING = 0.6, TREAD = 0.34;
const DOOR = 1.1; // half clear width
const HEAD = 2.44, SILL = 0.74;
const STONE = 0x928978, FRAME = 0x39444a, OAK = 0xa5714a, CREAM = 0xffefd1;
const ACCENTS = [0x216e68, 0xa0503b, 0x556d89, 0x674837, 0x416856];

// Shared primitives/materials survive streaming. Only the merged shell and instance
// buffers belong to the chunk. The glass is solid to pedestrian rays, not a decal.
const CUBE = new THREE.BoxGeometry();
const PANE = new THREE.PlaneGeometry();
const MATTE = new THREE.MeshLambertMaterial();
const SHELL = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const GLASS = new THREE.MeshStandardMaterial({
  color: 0x7ba5ad, transparent: true, opacity: 0.47, depthWrite: false,
  side: THREE.DoubleSide, roughness: 0.26, forceSinglePass: true,
});

class Instances {
  private matrices: THREE.Matrix4[] = [];
  private colors: number[] = [];

  add(x: number, y: number, z: number, w: number, h: number, d: number, ux: number, uz: number, color: number) {
    this.matrices.push(new THREE.Matrix4().set(
      ux*w, 0, -uz*d, x,
      0, h, 0, y,
      uz*w, 0, ux*d, z,
      0, 0, 0, 1,
    ));
    this.colors.push(color);
  }

  mesh(name: string, glass = false) {
    const mesh = new THREE.InstancedMesh(glass ? PANE : CUBE, glass ? GLASS : MATTE, this.matrices.length);
    mesh.name = name;
    const tint = new THREE.Color();
    this.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (!glass) mesh.setColorAt(i, tint.setHex(this.colors[i]));
    });
    mesh.receiveShadow = !glass;
    return mesh;
  }
}

// Keep a single indexed draw for the chunk, but never test every wall of every
// building on each of the controller's cylinder/ground rays. Positions are world
// coordinates in the chunk, as in chunkBuilder's upper-storey batches.
interface Range { box: THREE.Box3; start: number; count: number }
class FloorShell extends THREE.Mesh {
  constructor(geometry: THREE.BufferGeometry, private readonly ranges: Range[]) {
    super(geometry, SHELL);
    this.name = 'street_ground_floors';
    this.castShadow = this.receiveShadow = true;
  }

  override raycast(raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
    const { origin, direction } = raycaster.ray;
    const endX = origin.x + direction.x * raycaster.far;
    const endZ = origin.z + direction.z * raycaster.far;
    const { start, count } = this.geometry.drawRange;
    try {
      for (const r of this.ranges) {
        const { min, max } = r.box;
        if (max.x < Math.min(origin.x, endX) || min.x > Math.max(origin.x, endX) ||
            max.z < Math.min(origin.z, endZ) || min.z > Math.max(origin.z, endZ)) continue;
        this.geometry.setDrawRange(r.start, r.count);
        super.raycast(raycaster, hits);
      }
    } finally {
      this.geometry.setDrawRange(start, count);
    }
  }
}

/** Select a real footprint edge, not the nearest face of the OSM bounding box.
 * A doorway requires clear space both for exterior steps and for the lobby inside. */
function chooseEntrance(
  ring: Point[], floor: number, owner: BuildingTuple, neighbors: BuildingTuple[], roads: Segment[],
  inChunk?: (x: number, z: number) => boolean,
) {
  const [cx, cz] = owner;
  let dx = 0, dz = 0, nearest = Infinity;
  for (const s of roads) {
    const t = THREE.MathUtils.clamp(((cx - s.x)*s.dx + (cz - s.z)*s.dz) / s.lenSq, 0, 1);
    const rx = s.x + s.dx*t - cx, rz = s.z + s.dz*t - cz;
    const d2 = rx*rx + rz*rz;
    if (d2 < nearest) { nearest = d2; dx = rx; dz = rz; }
  }

  let best: Entrance | undefined, bestScore = -Infinity;
  for (let edge = 0; edge < ring.length; edge++) {
    const [ax, az] = ring[edge], [bx, bz] = ring[(edge + 1) % ring.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 7.6) continue;
    const x = (ax + bx)/2, z = (az + bz)/2;
    const ux = (bx - ax)/len, uz = (bz - az)/len;
    // Local +u runs along the wall, +v points out into the street (-uz, ux).
    const span = Math.min(4.75, len/2 - 0.48);
    const outsideY = (v: number) => terrainField.getHeight(x - uz*v, z + ux*v);
    let steps = Math.max(1, Math.ceil((floor - outsideY(LANDING))/0.18));
    let run = LANDING + (steps - 1)*TREAD;
    steps = Math.max(1, Math.ceil((floor - outsideY(run))/0.18));
    run = LANDING + (steps - 1)*TREAD;
    const rise = (floor - outsideY(run))/steps;
    if (steps > 8 || rise < 0.045 || rise > 0.24 || terrainField.isInWaterBasin(x - uz*run, z + ux*run)) continue;
    // The adjacent chunk may own the other half of a shared OSM party wall.
    if (inChunk && !inChunk(x - uz*(run + 1), z + ux*(run + 1))) continue;
    const facing = (dz*ux - dx*uz) / (Math.sqrt(nearest) || 1);
    const score = facing - 0.09*steps + 0.015*Math.min(len, 18);
    if (score <= bestScore) continue;

    // Conservative projected segment bounds reject narrow wings, re-entrant
    // courtyards and returns crossing the proposed counter/approach rectangle.
    const local = ring.map(([px, pz]) => [(px - x)*ux + (pz - z)*uz, (pz - z)*ux - (px - x)*uz]);
    if (local.some(([u, v], i) => {
      if (i === edge) return false;
      const [u2, v2] = local[(i + 1) % local.length];
      return Math.min(u, u2) < 3.28 && Math.max(u, u2) > -3.28 && Math.max(v, v2) > -5.4 && Math.min(v, v2) < run + 1;
    })) continue;

    // Avoid another retained footprint or its solid pedestrian OBB at the door.
    if (neighbors.some(b => {
      if (b === owner) return false;
      const rx = b[0] - x, rz = b[1] - z;
      if (Math.max(Math.abs(rx), Math.abs(rz)) > (b[2] + b[3])/2 + 7) return false;
      const c = Math.cos(b[5]), s = Math.sin(b[5]);
      for (let v = -5; v <= run + 1.5; v += 0.75) {
        const ox = rx + uz*v, oz = rz - ux*v;
        if (Math.abs(ox*c - oz*s) < b[2]/2 + 1.55 && Math.abs(ox*s + oz*c) < b[3]/2 + 1.55) return true;
      }
      return false;
    })) continue;
    bestScore = score;
    best = { edge, x, z, ux, uz, span, steps, rise };
  }
  return best;
}

// Keep the unload callback outside the builder scope so live chunks don't retain
// the temporary JS arrays/matrices after conversion to GPU attributes.
function disposeInstances(instances: THREE.InstancedMesh[]) {
  return () => { for (const mesh of instances) mesh.dispose(); };
}

/** Procedural shared lobby, not a surveyed interior or an off-map room. */
export class GroundFloors {
  private readonly opened = new Set<BuildingTuple>();
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly ranges: Range[] = [];
  private readonly solids = new Instances();
  private readonly windows = new Instances();
  private readonly detailCells = new Map<number, Instances>();

  private readonly roads: Segment[];

  constructor(
    private readonly neighbors: BuildingTuple[], roads: Road[],
    private readonly inChunk?: (x: number, z: number) => boolean,
    private readonly legacy = false,
    private readonly recordDoor?: (owner: BuildingTuple, door: Entrance, floor: number) => void,
  ) {
    this.roads = localSegments(roads, neighbors);
  }

  /** Return the new base of the unchanged upper storeys, or leave the original
   * building solid if the landing, clear height or footprint cannot be trusted. */
  add(ring: Point[], owner: BuildingTuple, topY: number, tint: THREE.Color, osm = false): number | undefined {
    if (ring.length < 3 || ring.length > 16 || Math.max(owner[2], owner[3]) > 130 ||
        terrainField.isInWaterBasin(owner[0], owner[1])) return;
    // Complex OSM wings crossing a tile edge can be nested in a larger closed
    // envelope from the neighbour. Infill rectangles already passed citywide SAT.
    const inChunk = osm ? this.inChunk : undefined;
    if (inChunk && ring.length >= 8 && ring.some(([x, z]) => !inChunk(x, z))) return;
    const faces = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, -z)), []);
    if (faces.length !== ring.length - 2) return;
    const bounds = new THREE.Box3();
    for (const [x, z] of ring) {
      if (terrainField.isInWaterBasin(x, z)) return;
      bounds.expandByPoint(new THREE.Vector3(x, terrainField.getHeight(x, z), z));
    }
    // DEM maxima need not be corners: include edges and the interiors of long
    // triangles. A level slab clears the terrain; a continuous skirt reaches below it.
    for (const [i, j, k] of faces) {
      const [x, z] = ring[i], [bx, bz] = ring[j], [cx, cz] = ring[k];
      const n = Math.ceil(Math.max(Math.hypot(bx-x, bz-z), Math.hypot(cx-x, cz-z), Math.hypot(cx-bx, cz-bz))/6);
      for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) {
        const y = terrainField.getHeight(x + ((bx-x)*s + (cx-x)*t)/n, z + ((bz-z)*s + (cz-z)*t)/n);
        bounds.min.y = Math.min(bounds.min.y, y);
        bounds.max.y = Math.max(bounds.max.y, y);
      }
    }
    const floor = bounds.max.y + 0.13;
    const ceiling = Math.min(floor + 3.18, topY - 0.25);
    if (ceiling - floor < 2.84) return;
    const door = chooseEntrance(ring, floor, owner, this.neighbors, this.roads, inChunk);
    if (!door) return;
    this.opened.add(owner);
    const start = this.indices.length;
    const vertex = (x: number, y: number, z: number, c: THREE.Color) => {
      this.positions.push(x, y, z);
      this.colors.push(c.r, c.g, c.b);
    };
    const cap = (y: number, color: number, up: boolean) => {
      const base = this.positions.length/3, c = new THREE.Color(color);
      for (const [x, z] of ring) vertex(x, y, z, c);
      for (const [i, j, k] of faces) this.indices.push(base + i, base + (up ? j : k), base + (up ? k : j));
    };
    cap(floor, 0xd2c3ae, true);
    cap(ceiling - 0.025, 0xeee8dd, false);
    const plinth = new THREE.Color(STONE), trim = tint.clone().multiplyScalar(0.60);
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i], [x2, z2] = ring[(i+1) % ring.length];
      const len = Math.hypot(x2 - x, z2 - z), ux = (x2 - x)/len, uz = (z2 - z)/len;
      const wall = (a: number, b: number, bottom: number, top: number, color: THREE.Color) => {
        const id = this.positions.length / 3;
        vertex(x + a*ux, bottom, z + a*uz, color);
        vertex(x + b*ux, bottom, z + b*uz, color);
        vertex(x + b*ux, top, z + b*uz, color);
        vertex(x + a*ux, top, z + a*uz, color);
        this.indices.push(id, id+1, id+2, id, id+2, id+3);
      };
      wall(0, len, bounds.min.y - 4.5, floor, plinth);
      if (i === door.edge) {
        const mid = len/2;
        wall(0, mid - door.span, floor, floor + HEAD, tint);
        wall(mid + door.span, len, floor, floor + HEAD, tint);
        wall(mid - door.span, mid - DOOR, floor, floor + SILL, trim);
        wall(mid + DOOR, mid + door.span, floor, floor + SILL, trim);
        wall(0, len, floor + HEAD, ceiling, tint);
      } else {
        wall(0, len, floor, floor + 0.36, trim);
        wall(0, len, floor + 0.36, ceiling, tint);
      }
    }
    this.ranges.push({ box: bounds, start, count: this.indices.length - start });
    this.recordDoor?.(owner, door, floor);
    this.fitEntrance(door, floor, ceiling, owner[6]);
    return ceiling;
  }

  private fitEntrance(door: Entrance, floor: number, ceiling: number, style: number) {
    const { x, z, ux, uz, span, steps, rise } = door;
    const key = Math.floor(x/220)*1000 + Math.floor(z/220);
    let detail = this.detailCells.get(key);
    if (!detail) { detail = new Instances(); this.detailCells.set(key, detail); }
    const hash = Math.abs(Math.floor(x*7 + z*13)) + style;
    const accent = this.legacy ? ACCENTS[hash % ACCENTS.length] : STONE;
    const box = (batch: Instances, color: number, u: number, y: number, v: number, w: number, h: number, d: number) =>
      batch.add(x + ux*u - uz*v, floor + y, z + uz*u + ux*v, w, h, d, ux, uz, color);

    // Each tread has its own solid top and riser; the stone threshold spans the
    // seam between the landing and the interior, not the air in the opening.
    for (let i = 0; i < steps; i++) {
      const depth = i ? TREAD : LANDING;
      const v = i ? LANDING + (i - 0.5)*TREAD : LANDING/2;
      const height = (steps - i)*rise + 0.65;
      box(this.solids, i % 2 ? 0xb1a99a : 0xbeb6a6, 0, -i*rise - height/2, v, 2.94, height, depth);
    }
    box(this.solids, 0x837869, 0, -0.01, 0, 2*DOOR, 0.06, 0.36);
    const windowW = span - DOOR;
    for (const side of [-1, 1]) {
      const u = side*(span + DOOR)/2;
      box(this.windows, 0xffffff, u, (HEAD + SILL)/2, -0.07, windowW, HEAD - SILL, 1);
      for (const post of [DOOR + 0.065, span - 0.065]) {
        box(this.solids, FRAME, side*post, HEAD/2, -0.03, 0.13, HEAD, 0.28);
      }
      box(this.solids, STONE, u, SILL - 0.045, -0.02, windowW - 0.26, 0.09, 0.34);
      box(detail, FRAME, u, (HEAD + SILL)/2, -0.06, 0.055, HEAD - SILL, 0.11);
      box(detail, FRAME, u, HEAD - 0.33, -0.06, windowW - 0.26, 0.05, 0.1);
    }
    box(this.solids, FRAME, 0, HEAD + 0.055, -0.035, 2*span, 0.11, 0.3);
    box(detail, accent, 0, HEAD + 0.24, 0.12, 2*span + 0.32, 0.26, 0.45);
    box(detail, CREAM, 0, HEAD + 0.20, 0.355, 2*span + 0.32, 0.038, 0.035);
    box(detail, 0x796b57, 0, 0.01, -0.88, 1.95, 0.02, 1.02);
    box(detail, 0xfff2c9, 0, ceiling - floor - 0.075, -2.4, 1.8, 0.10, 0.58);

    // The OSM shell does not establish retail use or a shop layout. Preserve
    // only a neutral shared entry; the old shop fit-out is opt-in for comparison.
    if (!this.legacy) return;
    const side = hash % 2 ? 1 : -1;
    const desk = side*1.91;
    box(this.solids, OAK, desk, 0.46, -3.55, 2.12, 0.92, 0.72);
    box(this.solids, 0xede2c9, desk, 0.97, -3.55, 2.24, 0.10, 0.81);
    box(detail, accent, desk, 0.72, -3.18, 1.96, 0.17, 0.035);
    box(detail, FRAME, desk, 1.12, -3.58, 0.14, 0.2, 0.13);
    box(detail, 0x334253, desk, 1.34, -3.58, 0.56, 0.32, 0.08);
    box(detail, 0x91c8cc, desk, 1.34, -3.53, 0.48, 0.25, 0.025);
    const shelf = -side*2.77;
    box(this.solids, 0x805439, shelf, 0.41, -2.72, 0.5, 0.82, 1.75);
    box(this.solids, OAK, shelf - side*0.21, 1.22, -2.72, 0.08, 0.8, 1.75);
    for (const y of [0.84, 1.24, 1.64]) {
      box(detail, 0xd1a371, shelf, y, -2.72, 0.52, 0.045, 1.8);
      if (y < 1.6) for (let i = 0; i < 4; i++) {
        const h = 0.17 + ((hash + i*2) % 4)*0.045;
        box(detail, [CREAM, accent, 0xb86843, 0x8ca89e][i], shelf + side*0.035, y + 0.023 + h/2,
          -3.31 + 0.39*i, 0.28, h, 0.31);
      }
    }
  }

  finish(group: THREE.Group, ownedGeoms: THREE.BufferGeometry[]) {
    const instances: THREE.InstancedMesh[] = [];
    if (this.opened.size) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
      g.setIndex(this.indices);
      g.computeVertexNormals();
      ownedGeoms.push(g);
      const solid = this.solids.mesh('street_steps_and_fittings');
      solid.castShadow = true;
      const windows = this.windows.mesh('street_glazing', true);
      group.add(new FloorShell(g, this.ranges), solid, windows);
      instances.push(solid, windows);
      // Only visual trim may disappear with camera distance: walls, glass, floors
      // and furniture collision must remain valid even in free-camera mode.
      for (const cell of this.detailCells.values()) {
        const mesh = cell.mesh('street_lobby_details');
        mesh.computeBoundingSphere();
        const lod = new THREE.LOD();
        lod.userData.nonCollidable = true;
        lod.position.copy(mesh.boundingSphere!.center);
        mesh.position.copy(lod.position).negate();
        lod.addLevel(mesh, 0);
        lod.addLevel(new THREE.Object3D(), mesh.boundingSphere!.radius + 125, 0.05);
        group.add(lod);
        instances.push(mesh);
      }
    }
    return {
      footBuildings: this.neighbors.filter(b => !this.opened.has(b)),
      disposeFloors: disposeInstances(instances),
    };
  }
}
