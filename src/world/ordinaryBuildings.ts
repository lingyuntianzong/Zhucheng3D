import type { BuildingPolyFeature, BuildingTuple, ChunkData } from '../types/world';
import records from './buildingSources.json';

export type Source = {
  osm: string; type: string; use?: string; levels?: number; inner?: boolean; construction?: boolean;
  bikeShed?: boolean;
  courts?: number[][][]; // positive XZ loops; only single-outer, resolved relations
  shared?: number[]; // zero-based edges, in the original negative-area ring
};

/** Index only. The audit checks the full source geometry, and rejects key collisions. */
export function boundaryKey(values: number[]) {
  let key = 2166136261;
  for (const value of values) key = Math.imul(key ^ Math.round(value * 1000), 16777619);
  return (key >>> 0).toString(36);
}

const splitSources = new WeakMap<BuildingPolyFeature,Source>();
export function footprintSource(b: BuildingPolyFeature): Source | undefined {
  return splitSources.get(b) ?? (records.polygons as Record<string, Source>)[boundaryKey(b.pts.flat())];
}

export function legacyBuildings(search = globalThis.location?.search) {
  return new URLSearchParams(search).get('buildings') === 'legacy';
}

// Northeast of Renmin / Heping, w1526298738 is a 12-storey apartment
// footprint fully inside w834854607. Three consecutive edges coincide in
// the SAME direction: these are exterior faces, not three party walls.
// Split only this verified pair, retaining both heights and the real seam.
function hepingWings(polys:BuildingPolyFeature[], excluded:(x:number,z:number)=>boolean) {
  const parent=polys.find(b=>b.cx===-271.3 && b.cz===364.9);
  if(!parent || excluded(parent.cx,parent.cz))return polys;
  const wing=polys.find(b=>b.cx===-272.5 && b.cz===403.5);
  if(!wing || excluded(wing.cx,wing.cz))return polys;
  const a=footprintSource(parent), b=footprintSource(wing);
  if(a?.osm!=='w834854607'||b?.osm!=='w1526298738'||parent.pts.length!==8||wing.pts.length!==4||
    !wing.pts.every(([x,z],i)=>x===parent.pts[i+1][0]&&z===parent.pts[i+1][1]))return polys;
  const north={...parent,pts:[...parent.pts.slice(0,2),...parent.pts.slice(4)]};
  const south={...wing};
  splitSources.set(north,{...a,shared:[1]});
  splitSources.set(south,{...b,shared:[3]});
  return polys.map(poly=>poly===parent?north:poly===wing?south:poly);
}

/** Single admission gate for render batches, shadow casters, both kinds of
 * colliders and entrance clearance. The source files on disk stay untouched. */
export function ordinaryBuildings(data: ChunkData, isExcluded: (x: number, z: number) => boolean, legacy: boolean) {
  const filteredPolys: BuildingPolyFeature[] = [], colliderBoxes: BuildingTuple[] = [];
  const boundaries = new Set<string>();
  const packed=data.buildingPolys ?? [];
  for (const bp of legacy ? packed : hepingWings(packed,isExcluded)) {
    if (isExcluded(bp.cx, bp.cz)) continue;
    if (!legacy) {
      const source = footprintSource(bp);
      // E.g. way 606434406 is a construction parcel, not a building outline.
      if (!source || source.construction || boundaries.has(source.osm)) continue;
      // Relations 10744162/10744163 share one outer; take the first packed
      // height only, not an invented union of the two vertical extents.
      boundaries.add(source.osm);
    }
    filteredPolys.push(bp);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of bp.pts) {
      minX = Math.min(x, minX); maxX = Math.max(x, maxX);
      minZ = Math.min(z, minZ); maxZ = Math.max(z, maxZ);
    }
    colliderBoxes.push([(minX + maxX)/2, (minZ + maxZ)/2, Math.max(3, maxX - minX), Math.max(3, maxZ - minZ), bp.h, 0, bp.s]);
  }
  // Six tuples reproduce old OSM bounding boxes, not the original shapes.
  // The other 4,433 are generated. Neither is a default footprint.
  const filteredBuildings = legacy ? data.buildings.filter(([x, z]) => !isExcluded(x, z)) : [];
  colliderBoxes.push(...filteredBuildings);
  return { filteredPolys, filteredBuildings, colliderBoxes };
}
