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

export function footprintSource(b: BuildingPolyFeature): Source | undefined {
  return (records.polygons as Record<string, Source>)[boundaryKey(b.pts.flat())];
}

export function legacyBuildings(search = globalThis.location?.search) {
  return new URLSearchParams(search).get('buildings') === 'legacy';
}

/** Single admission gate for render batches, shadow casters, both kinds of
 * colliders and entrance clearance. The source files on disk stay untouched. */
export function ordinaryBuildings(data: ChunkData, isExcluded: (x: number, z: number) => boolean, legacy: boolean) {
  const filteredPolys: BuildingPolyFeature[] = [], colliderBoxes: BuildingTuple[] = [];
  const boundaries = new Set<string>();
  for (const bp of data.buildingPolys ?? []) {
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
