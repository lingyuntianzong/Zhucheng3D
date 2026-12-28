import * as THREE from 'three';
import { BuildingPolyFeature, BuildingTuple, ChunkData, RoadFeature, RoadTier } from '../types/world';
import { computeCorridorBuildingTint, computeRoofTileColor, WorldMaterials } from './materials';
import { GroundFloors, rectangleRing, type Entrance } from './groundFloors';
import { footprintSource, legacyBuildings, ordinaryBuildings } from './ordinaryBuildings';
import { bicycleShelter } from './bicycleShelter';
import { OrdinaryFacades } from './ordinaryFacades';
import { buildChunkRoadDetails } from './roadDetails';
import { terrainField } from './terrain';
import { addUrbanTrees } from './urbanTrees';
import { FUQI_CORRIDOR_WEST } from './fuqiPassage';
import { medianBed, medianZ, onRenmin, underFuqi } from './renminRoad';

import { ROAD_Y_OFFSET } from './roadSurface';

const INTERSECTION_Y_OFFSET: Record<RoadTier, number> = {
  local: 0.009,
  collector: 0.019,
  secondary: 0.029,
  arterial: 0.039,
};

const TIER_RANK: Record<RoadTier, number> = {
  local: 0,
  collector: 1,
  secondary: 2,
  arterial: 3,
};

const TIER_BY_RANK: RoadTier[] = ['local', 'collector', 'secondary', 'arterial'];

/** Fraction of road half-width occupied by the outer pale granite sidewalk/curb (matches materials.ts) */
function roadCurbFraction(tier: RoadTier): number {
  return tier === 'local' ? 14 / 128 : 18 / 128;
}

export interface ExclusionZone {
  x: number;
  z: number;
  radius: number;
}

export interface BuiltChunk {
  group: THREE.Group;
  buildings: BuildingTuple[];
  /** Only closed buildings need a solid pedestrian proxy. Vehicles still use buildings. */
  footBuildings?: BuildingTuple[];
  roads: RoadFeature[];
  dispose: () => void;
}

/**
 * Build a merged ribbon BufferGeometry from multiple polylines with smooth mitered joints.
 * Mitered vertices prevent coplanar inner-corner z-fighting on road bends and keep lane lines continuous.
 */
export function buildRibbonGeometry(
  polylines: { pts: [number, number][]; width: number }[],
  yLevel: number,
  uvRepeatMeters: number,
  staggerPerItem = false,
  isWaterSurface = false,
  sampleGround = (x:number,z:number) => terrainField.getHeight(x,z),
  maxChord = 16,
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const sampleY = (x: number, z: number, offset: number): number =>
    isWaterSurface ? terrainField.getWaterSurfaceY(x, z) + offset : sampleGround(x, z) + offset;

  for (let itemIdx = 0; itemIdx < polylines.length; itemIdx++) {
    const item = polylines[itemIdx];
    const rawPts = item.pts;
    if (rawPts.length < 2) continue;

    // Deduplicate near-coincident vertices AND subdivide long segments (> 16m) so roads & rivers hug real DEM slopes smoothly!
    const pts: [number, number][] = [rawPts[0]];
    for (let i = 1; i < rawPts.length; i++) {
      const prev = pts[pts.length - 1];
      const dx = rawPts[i][0] - prev[0];
      const dz = rawPts[i][1] - prev[1];
      const d = Math.hypot(dx, dz);
      if (d < 0.25) continue;
      if (d > maxChord && terrainField.isLoaded()) {
        const sub = Math.ceil(d / maxChord);
        for (let s = 1; s <= sub; s++) {
          pts.push([prev[0] + (dx * s) / sub, prev[1] + (dz * s) / sub]);
        }
      } else {
        pts.push(rawPts[i]);
      }
    }
    if (pts.length < 2) continue;

    const hw = item.width * 0.5;
    // Tiny deterministic stagger within each tier prevents z-fighting if two same-tier ribbons ever graze
    const yOff = staggerPerItem ? yLevel + (itemIdx % 7) * 0.00026 : yLevel;

    const segCount = pts.length - 1;
    const tx: number[] = new Array(segCount);
    const tz: number[] = new Array(segCount);
    const nx: number[] = new Array(segCount);
    const nz: number[] = new Array(segCount);
    const lens: number[] = new Array(segCount);
    const cumV: number[] = new Array(pts.length);
    cumV[0] = 0;

    for (let i = 0; i < segCount; i++) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dz = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dz);
      lens[i] = len;
      tx[i] = dx / len;
      tz[i] = dz / len;
      nx[i] = -tz[i];
      nz[i] = tx[i];
      cumV[i + 1] = cumV[i] + len / uvRepeatMeters;
    }

    // Build smooth mitered strip where bends are gentle; split with an asphalt filler disc on sharp hairpins
    let stripStartVert = vertOffset;
    const pushPair = (px: number, pz: number, offX: number, offZ: number, vCoord: number) => {
      const lx = px - offX;
      const lz = pz - offZ;
      const rx = px + offX;
      const rz = pz + offZ;
      // For water ribbons, keep cross-section level at centerline water elevation so wide rivers never tilt sideways
      const yL = isWaterSurface ? sampleY(px, pz, yOff) : sampleY(lx, lz, yOff);
      const yR = isWaterSurface ? yL : sampleY(rx, rz, yOff);
      positions.push(lx, yL, lz, rx, yR, rz);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, vCoord, 1, vCoord);
      vertOffset += 2;
    };

    pushPair(pts[0][0], pts[0][1], nx[0] * hw, nz[0] * hw, cumV[0]);

    for (let i = 1; i < pts.length; i++) {
      const isLast = i === pts.length - 1;
      const [px, pz] = pts[i];

      if (isLast) {
        pushPair(px, pz, nx[i - 1] * hw, nz[i - 1] * hw, cumV[i]);
        const v0 = vertOffset - 4;
        indices.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
        break;
      }

      const dot = tx[i - 1] * tx[i] + tz[i - 1] * tz[i];
      if (dot > 0.25) {
        // Smooth miter joint shared by segment i-1 and segment i (zero overlap, zero z-fighting!)
        const mx = nx[i - 1] + nx[i];
        const mz = nz[i - 1] + nz[i];
        const mLen = Math.hypot(mx, mz);
        const mux = mLen > 1e-4 ? mx / mLen : nx[i];
        const muz = mLen > 1e-4 ? mz / mLen : nz[i];
        const denom = Math.max(0.68, mux * nx[i] + muz * nz[i]);
        const miterScale = Math.min(hw / denom, hw * 1.42);

        pushPair(px, pz, mux * miterScale, muz * miterScale, cumV[i]);
        const v0 = vertOffset - 4;
        indices.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
      } else {
        // Very sharp corner (> 75°): finish incoming strip cleanly and start outgoing strip with subtle joint fill
        pushPair(px, pz, nx[i - 1] * hw, nz[i - 1] * hw, cumV[i]);
        const v0 = vertOffset - 4;
        indices.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);

        // Rounded asphalt cap underneath the sharp joint
        const segs = 8;
        const centerIdx = vertOffset;
        positions.push(px, sampleY(px, pz, yOff - 0.0015), pz);
        normals.push(0, 1, 0);
        uvs.push(0.32, cumV[i]);
        vertOffset++;
        for (let s = 0; s <= segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          const ax = px + Math.cos(ang) * hw * 0.96;
          const az = pz + Math.sin(ang) * hw * 0.96;
          positions.push(ax, sampleY(ax, az, yOff - 0.0015), az);
          normals.push(0, 1, 0);
          uvs.push(0.32, cumV[i]);
          if (s > 0) {
            indices.push(centerIdx, vertOffset, vertOffset - 1);
          }
          vertOffset++;
        }

        stripStartVert = vertOffset;
        pushPair(px, pz, nx[i] * hw, nz[i] * hw, cumV[i]);
        void stripStartVert;
      }
    }
  }

  if (positions.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

interface FlatRoadSeg {
  roadIdx: number;
  segIdx: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  ux: number;
  uz: number;
  len: number;
  width: number;
  tier: RoadTier;
  bridge: boolean;
  fromManifest: boolean;
}

const DEFAULT_MANIFEST_WIDTH: Record<RoadTier, number> = {
  arterial: 14.5,
  secondary: 12.0,
  collector: 9.5,
  local: 7.0,
};

/**
 * Build clean dark-asphalt intersection junction decks covering EVERY road crossing (X/T/Y/dual-carriageway)
 * across all tiers. Eliminates conflicting curbs, overlapping centerlines, and coplanar same-tier z-fighting.
 */
function buildIntersectionDecks(
  chunkRoads: RoadFeature[],
  manifestRoads: { tier: RoadTier; pts: [number, number][] }[],
): {
  decks: Partial<Record<RoadTier, THREE.BufferGeometry>>;
  crossings: [number, number][];
} {
  const segs: FlatRoadSeg[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let rIdx = 0; rIdx < chunkRoads.length; rIdx++) {
    const r = chunkRoads[rIdx];
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1.5) continue;
      if (ax < minX) minX = ax;
      if (ax > maxX) maxX = ax;
      if (bx < minX) minX = bx;
      if (bx > maxX) maxX = bx;
      if (az < minZ) minZ = az;
      if (az > maxZ) maxZ = az;
      if (bz < minZ) minZ = bz;
      if (bz > maxZ) maxZ = bz;
      segs.push({
        roadIdx: rIdx,
        segIdx: i,
        ax,
        az,
        bx,
        bz,
        ux: (bx - ax) / len,
        uz: (bz - az) / len,
        len,
        width: r.width,
        tier: r.tier,
        bridge: r.bridge,
        fromManifest: false,
      });
    }
  }

  const chunkSegCount = segs.length;
  if (chunkSegCount === 0) return { decks: {}, crossings: [] };

  // Append nearby manifest road segments so intersections sitting right on chunk boundaries are also cleaned
  const padBox = 35;
  for (let mIdx = 0; mIdx < manifestRoads.length; mIdx++) {
    const mr = manifestRoads[mIdx];
    const mw = DEFAULT_MANIFEST_WIDTH[mr.tier];
    for (let i = 0; i < mr.pts.length - 1; i++) {
      const [ax, az] = mr.pts[i];
      const [bx, bz] = mr.pts[i + 1];
      if (
        Math.max(ax, bx) < minX - padBox ||
        Math.min(ax, bx) > maxX + padBox ||
        Math.max(az, bz) < minZ - padBox ||
        Math.min(az, bz) > maxZ + padBox
      ) {
        continue;
      }
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 2.0) continue;
      segs.push({
        roadIdx: -1 - mIdx,
        segIdx: i,
        ax,
        az,
        bx,
        bz,
        ux: (bx - ax) / len,
        uz: (bz - az) / len,
        len,
        width: mw,
        tier: mr.tier,
        bridge: false,
        fromManifest: true,
      });
    }
  }

  // Fast segment-distance helper for checking which outgoing legs actually continue past an intersection
  const hasRoadAt = (px: number, pz: number, dirUx: number, dirUz: number): boolean => {
    for (let k = 0; k < segs.length; k++) {
      const s = segs[k];
      // Must be roughly aligned with the tested outgoing leg direction
      const align = Math.abs(s.ux * dirUx + s.uz * dirUz);
      if (align < 0.72) continue;
      const vx = s.bx - s.ax;
      const vz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (pz - s.az) * vz) / (s.len * s.len)));
      const cx = s.ax + vx * t;
      const cz = s.az + vz * t;
      const dx = px - cx;
      const dz = pz - cz;
      const lim = s.width * 0.5 + 1.8;
      if (dx * dx + dz * dz <= lim * lim) return true;
    }
    return false;
  };

  const distPointToSegSq = (px: number, pz: number, s: FlatRoadSeg): number => {
    const vx = s.bx - s.ax;
    const vz = s.bz - s.az;
    const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (pz - s.az) * vz) / (s.len * s.len)));
    const cx = s.ax + vx * t;
    const cz = s.az + vz * t;
    return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
  };

  const buffers: Record<RoadTier, { pos: number[]; norm: number[]; uv: number[]; idx: number[]; v: number }> = {
    local: { pos: [], norm: [], uv: [], idx: [], v: 0 },
    collector: { pos: [], norm: [], uv: [], idx: [], v: 0 },
    secondary: { pos: [], norm: [], uv: [], idx: [], v: 0 },
    arterial: { pos: [], norm: [], uv: [], idx: [], v: 0 },
  };

  const pushStrip = (
    tier: RoadTier,
    cx: number,
    cz: number,
    ux: number,
    uz: number,
    extMinus: number,
    extPlus: number,
    halfW: number,
    y: number,
  ) => {
    const totalLen = extMinus + extPlus;
    if (totalLen < 0.5 || halfW < 0.5) return;
    const buf = buffers[tier];
    const nx = -uz * halfW;
    const nz = ux * halfW;
    const uvScale = 0.1;
    // Subdivide intersection decks along length (every <= 10m) so sloped junctions never warp or clip!
    const segs = Math.max(1, Math.min(6, Math.ceil(totalLen / 10)));
    const startV = buf.v;
    for (let s = 0; s <= segs; s++) {
      const dist = -extMinus + (totalLen * s) / segs;
      const mx = cx + ux * dist;
      const mz = cz + uz * dist;
      const lx = mx - nx;
      const lz = mz - nz;
      const rx = mx + nx;
      const rz = mz + nz;
      buf.pos.push(
        lx, terrainField.getHeight(lx, lz) + y, lz,
        rx, terrainField.getHeight(rx, rz) + y, rz,
      );
      buf.norm.push(0, 1, 0, 0, 1, 0);
      buf.uv.push(lx * uvScale, lz * uvScale, rx * uvScale, rz * uvScale);
      buf.v += 2;
      if (s > 0) {
        const v0 = startV + (s - 1) * 2;
        buf.idx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
      }
    }
  };

  // Track emitted crossings to avoid duplicate overlays when 4 OSM ways meet at 1 shared intersection node
  const emitted: { x: number; z: number; ux1: number; uz1: number; ux2: number; uz2: number }[] = [];
  let crossingCounter = 0;

  for (let i = 0; i < chunkSegCount; i++) {
    const a = segs[i];
    const aMinX = Math.min(a.ax, a.bx) - a.width - 12;
    const aMaxX = Math.max(a.ax, a.bx) + a.width + 12;
    const aMinZ = Math.min(a.az, a.bz) - a.width - 12;
    const aMaxZ = Math.max(a.az, a.bz) + a.width + 12;

    for (let j = i + 1; j < segs.length; j++) {
      const b = segs[j];
      if (!b.fromManifest && a.roadIdx === b.roadIdx && Math.abs(a.segIdx - b.segIdx) <= 1) continue;

      // Fast AABB reject
      if (
        Math.max(b.ax, b.bx) < aMinX ||
        Math.min(b.ax, b.bx) > aMaxX ||
        Math.max(b.az, b.bz) < aMinZ ||
        Math.min(b.az, b.bz) > aMaxZ
      ) {
        continue;
      }

      // Skip nearly-parallel segments (dual carriageways running side by side)
      const dot = a.ux * b.ux + a.uz * b.uz;
      const absDot = Math.abs(dot);
      if (absDot > 0.92) continue;

      const rX = a.bx - a.ax;
      const rZ = a.bz - a.az;
      const sX = b.bx - b.ax;
      const sZ = b.bz - b.az;
      const denom = rX * sZ - rZ * sX;
      if (Math.abs(denom) < 1e-4) continue;

      const qpx = b.ax - a.ax;
      const qpz = b.az - a.az;
      const t = (qpx * sZ - qpz * sX) / denom;
      const u = (qpx * rZ - qpz * rX) / denom;

      const padMetersA = b.width * 0.55 + 2.0;
      const padMetersB = a.width * 0.55 + 2.0;
      const padT = padMetersA / a.len;
      const padU = padMetersB / b.len;
      if (t < -padT || t > 1 + padT || u < -padU || u > 1 + padU) continue;

      const ix = a.ax + t * rX;
      const iz = a.az + t * rZ;

      // Verify intersection lies tightly near both segments (avoids phantom distant extrapolations)
      const maxDistA = b.width * 0.55 + 2.2;
      const maxDistB = a.width * 0.55 + 2.2;
      if (distPointToSegSq(ix, iz, a) > maxDistA * maxDistA) continue;
      if (distPointToSegSq(ix, iz, b) > maxDistB * maxDistB) continue;

      if (underFuqi(ix, iz)) continue; // The two towpaths pass beneath the bridge.
      // Skip bridge over non-bridge unless they truly connect near an endpoint
      if (a.bridge !== b.bridge) {
        const nearEndA = t < 0.08 || t > 0.92;
        const nearEndB = u < 0.08 || u > 0.92;
        if (!nearEndA && !nearEndB) continue;
      }

      // Deduplicate split-way 4-node crossings at the exact same intersection point & orientation
      let dup = false;
      for (let e = 0; e < emitted.length; e++) {
        const em = emitted[e];
        const dx = em.x - ix;
        const dz = em.z - iz;
        if (dx * dx + dz * dz < 9.0) {
          const samePair =
            (Math.abs(em.ux1 * a.ux + em.uz1 * a.uz) > 0.94 && Math.abs(em.ux2 * b.ux + em.uz2 * b.uz) > 0.94) ||
            (Math.abs(em.ux1 * b.ux + em.uz1 * b.uz) > 0.94 && Math.abs(em.ux2 * a.ux + em.uz2 * a.uz) > 0.94);
          if (samePair) {
            dup = true;
            break;
          }
        }
      }
      if (dup) continue;
      emitted.push({ x: ix, z: iz, ux1: a.ux, uz1: a.uz, ux2: b.ux, uz2: b.uz });

      const winRank = Math.max(TIER_RANK[a.tier], TIER_RANK[b.tier]);
      const winTier = TIER_BY_RANK[winRank];

      const sinTheta = Math.max(0.38, Math.sqrt(Math.max(0.01, 1 - absDot * absDot)));
      const invSin = Math.min(1 / sinTheta, 2.05);

      const curbFracA = roadCurbFraction(a.tier);
      const curbFracB = roadCurbFraction(b.tier);
      // Inner asphalt half-width covers road markings & white shoulder lines while preserving outer pale curbs
      const hwInnerA = a.width * 0.5 * (1 - curbFracA);
      const hwInnerB = b.width * 0.5 * (1 - curbFracB);

      const probeDistA = b.width * 0.5 * invSin + 3.0;
      const probeDistB = a.width * 0.5 * invSin + 3.0;
      const hasPlusA = hasRoadAt(ix + a.ux * probeDistA, iz + a.uz * probeDistA, a.ux, a.uz);
      const hasMinusA = hasRoadAt(ix - a.ux * probeDistA, iz - a.uz * probeDistA, a.ux, a.uz);
      const hasPlusB = hasRoadAt(ix + b.ux * probeDistB, iz + b.uz * probeDistB, b.ux, b.uz);
      const hasMinusB = hasRoadAt(ix - b.ux * probeDistB, iz - b.uz * probeDistB, b.ux, b.uz);

      // Oblique skew compensation so angled curb openings are 100% covered without slivers
      const skewPadA = Math.min(2.2, absDot * hwInnerA * 0.55);
      const skewPadB = Math.min(2.2, absDot * hwInnerB * 0.55);

      const openExtA = b.width * 0.5 * invSin + 0.9 + skewPadA;
      const closedExtA = hwInnerB * invSin;
      const openExtB = a.width * 0.5 * invSin + 0.9 + skewPadB;
      const closedExtB = hwInnerA * invSin;

      const extPlusA = hasPlusA ? openExtA : closedExtA;
      const extMinusA = hasMinusA ? openExtA : closedExtA;
      const extPlusB = hasPlusB ? openExtB : closedExtB;
      const extMinusB = hasMinusB ? openExtB : closedExtB;

      // Tiny deterministic offset avoids any coplanar depth fighting between overlapping strips/crossings
      const baseDeckY = INTERSECTION_Y_OFFSET[winTier] + (crossingCounter % 5) * 0.00014;
      crossingCounter++;

      const aIsPrimary = TIER_RANK[a.tier] > TIER_RANK[b.tier] || (a.tier === b.tier && a.width >= b.width);
      pushStrip(winTier, ix, iz, a.ux, a.uz, extMinusA, extPlusA, hwInnerA, baseDeckY + (aIsPrimary ? 0.0006 : 0.0));
      pushStrip(winTier, ix, iz, b.ux, b.uz, extMinusB, extPlusB, hwInnerB, baseDeckY + (aIsPrimary ? 0.0 : 0.0006));
    }
  }

  const out: Partial<Record<RoadTier, THREE.BufferGeometry>> = {};
  for (const tier of TIER_BY_RANK) {
    const buf = buffers[tier];
    if (buf.pos.length === 0) continue;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    geom.setIndex(buf.idx);
    out[tier] = geom;
  }
  return {
    decks: out,
    crossings: emitted.map((e) => [e.x, e.z]),
  };
}

/** Cangwan Lake cutout polygon so OSM park grass never buries the sunken (-0.95m) lake basin! */
const CANGWAN_LAKE_PARK_HOLE: [number, number][] = [
  [-271.77, 785.28],
  [-298.12, 787.52],
  [-311.82, 795.86],
  [-312.76, 816.73],
  [-308.03, 834.69],
  [-299.61, 848.79],
  [-283.94, 852.6],
  [-266.61, 845.35],
  [-260.01, 829.38],
  [-264.75, 813.05],
  [-266.85, 795.8],
];

/** Clip a convex 2D polygon against half-plane a*x + b*z + c >= 0 (preserves exact winding!) */
function clipConvexPolyHalfPlane(
  poly: [number, number][],
  a: number,
  b: number,
  c: number,
): [number, number][] {
  const n = poly.length;
  if (n < 3) return [];
  const out: [number, number][] = [];
  let prev = poly[n - 1];
  let prevD = a * prev[0] + b * prev[1] + c;
  for (let i = 0; i < n; i++) {
    const curr = poly[i];
    const currD = a * curr[0] + b * curr[1] + c;
    if (currD >= -1e-6) {
      if (prevD < -1e-6) {
        const t = prevD / (prevD - currD);
        out.push([prev[0] + (curr[0] - prev[0]) * t, prev[1] + (curr[1] - prev[1]) * t]);
      }
      out.push(curr);
    } else if (prevD >= -1e-6) {
      const t = prevD / (prevD - currD);
      out.push([prev[0] + (curr[0] - prev[0]) * t, prev[1] + (curr[1] - prev[1]) * t]);
    }
    prev = curr;
    prevD = currD;
  }
  return out;
}

/** Clip a convex 2D polygon to axis-aligned box [x0, x1] x [z0, z1] */
function clipConvexPolyRect(
  poly: [number, number][],
  x0: number,
  x1: number,
  z0: number,
  z1: number,
): [number, number][] {
  let p = clipConvexPolyHalfPlane(poly, 1, 0, -x0);
  if (p.length < 3) return [];
  p = clipConvexPolyHalfPlane(p, -1, 0, x1);
  if (p.length < 3) return [];
  p = clipConvexPolyHalfPlane(p, 0, 1, -z0);
  if (p.length < 3) return [];
  p = clipConvexPolyHalfPlane(p, 0, -1, z1);
  return p.length >= 3 ? p : [];
}

/**
 * Build terrain-conforming polygons (water lakes/rivers OR green parks):
 * - Compact lakes: exact flat mirror plane at `terrainField.getWaterSurfaceY()`
 * - Multi-km sloping rivers: earcut triangles subdivided onto a 40m grid following `getWaterSurfaceY(x, z)`
 * - Park polygons: earcut triangles clipped onto the EXACT SAME 20m (and 5m water-edge) terrain grid & quad
 *   diagonal as `chunk_terrain`, seated +2.5cm above bare terrain on dry land and skipping underwater basins!
 *   Eliminates 100% of floating green park tarps over rivers, ponds, roads & cars!
 */
export function buildPolygonsGeometry(
  polys: [number, number][][],
  yLevel: number,
  isWaterSurface = false,
  isIslandPark = false,
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const emitConvexFan = (
    poly: [number, number][],
    evalY: (x: number, z: number) => number,
    skipUnderwater = false,
  ) => {
    if (poly.length < 3) return;
    if (skipUnderwater) {
      let cx = 0;
      let cz = 0;
      for (let i = 0; i < poly.length; i++) {
        cx += poly[i][0];
        cz += poly[i][1];
      }
      cx /= poly.length;
      cz /= poly.length;
      if (terrainField.isInWaterBasin(cx, cz)) return;
    }

    const p0 = poly[0];
    const y0 = evalY(p0[0], p0[1]);
    for (let i = 1; i < poly.length - 1; i++) {
      const p1 = poly[i];
      const p2 = poly[i + 1];
      // Verify non-degenerate positive upward area in (x, z)
      const area2 = (p1[1] - p0[1]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[1] - p0[1]);
      if (Math.abs(area2) < 1e-4) continue;
      const y1 = evalY(p1[0], p1[1]);
      const y2 = evalY(p2[0], p2[1]);
      if (area2 > 0) {
        positions.push(p0[0], y0, p0[1], p1[0], y1, p1[1], p2[0], y2, p2[1]);
      } else {
        positions.push(p0[0], y0, p0[1], p2[0], y2, p2[1], p1[0], y1, p1[1]);
      }
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      indices.push(vertOffset, vertOffset + 1, vertOffset + 2);
      vertOffset += 3;
    }
  };

  for (const pts of polys) {
    if (pts.length < 3) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    const maxSpan = Math.max(maxX - minX, maxZ - minZ);
    const isSlopingRiver = isWaterSurface && maxSpan >= 900;

    // For compact lakes/ponds, look up exact precomputed mirror waterY from terrainField
    let flatLakeY = yLevel;
    if (isWaterSurface && !isSlopingRiver) {
      flatLakeY = terrainField.getWaterSurfaceY(pts[0][0], pts[0][1]) + yLevel;
    }

    const outer2D = pts.map(([x, z]) => new THREE.Vector2(x, -z));
    const shape = new THREE.Shape(outer2D);

    // Punch exact cutout hole around Cangwan Lake (-286, 819) so park grass never covers its sunken basin
    if (!isWaterSurface && pointInPoly2D(-286.0, 819.0, pts)) {
      const outerCW = THREE.ShapeUtils.isClockWise(outer2D);
      const holePts = CANGWAN_LAKE_PARK_HOLE.map(([x, z]) => new THREE.Vector2(x, -z));
      if (THREE.ShapeUtils.isClockWise(holePts) === outerCW) {
        holePts.reverse();
      }
      shape.holes.push(new THREE.Path(holePts));
    }

    const sg = new THREE.ShapeGeometry(shape);
    const posAttr = sg.getAttribute('position');
    const idx = sg.getIndex();
    if (!posAttr || posAttr.count < 3) {
      sg.dispose();
      continue;
    }

    // Fast path for compact flat mirror lakes/ponds (exact horizontal plane, no grid clipping needed!)
    if (isWaterSurface && !isSlopingRiver) {
      for (let i = 0; i < posAttr.count; i++) {
        positions.push(posAttr.getX(i), flatLakeY, -posAttr.getY(i));
        normals.push(0, 1, 0);
      }
      if (idx) {
        for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + vertOffset);
      } else {
        for (let i = 0; i < posAttr.count; i++) indices.push(i + vertOffset);
      }
      vertOffset += posAttr.count;
      sg.dispose();
      continue;
    }

    // Subdivided grid-clipping path for:
    // (A) Multi-km sloping rivers (40m grid -> smooth valley water surface!)
    // (B) Parks (20m DEM-aligned grid + exact terrain quad diagonal + 5m shoreline sub-cells!)
    const gridStep = isWaterSurface ? 40 : 20;
    const triCount = idx ? idx.count / 3 : posAttr.count / 3;

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const a: [number, number] = [posAttr.getX(i0), -posAttr.getY(i0)];
      const b: [number, number] = [posAttr.getX(i1), -posAttr.getY(i1)];
      const c: [number, number] = [posAttr.getX(i2), -posAttr.getY(i2)];

      const tMinX = Math.min(a[0], b[0], c[0]);
      const tMaxX = Math.max(a[0], b[0], c[0]);
      const tMinZ = Math.min(a[1], b[1], c[1]);
      const tMaxZ = Math.max(a[1], b[1], c[1]);

      const gx0 = Math.floor(tMinX / gridStep);
      const gx1 = Math.floor((tMaxX - 1e-4) / gridStep);
      const gz0 = Math.floor(tMinZ / gridStep);
      const gz1 = Math.floor((tMaxZ - 1e-4) / gridStep);
      const baseTri: [number, number][] = [a, b, c];

      for (let gz = gz0; gz <= gz1; gz++) {
        const z0 = gz * gridStep;
        const z1 = z0 + gridStep;
        for (let gx = gx0; gx <= gx1; gx++) {
          const x0 = gx * gridStep;
          const x1 = x0 + gridStep;
          const clipped = clipConvexPolyRect(baseTri, x0, x1, z0, z1);
          if (clipped.length < 3) continue;

          if (isWaterSurface) {
            emitConvexFan(clipped, (vx, vz) => terrainField.getWaterSurfaceY(vx, vz) + yLevel, false);
          } else {
            // Park polygon: match terrain mesh exact triangle planes (and refine 4x4 on water-shore cells!)
            const needsFine = !isIslandPark && terrainField.cellNeedsWaterSubdivision(x0, z0, 20);
            if (needsFine) {
              const sStep = 5;
              for (let sz = 0; sz < 4; sz++) {
                const sz0 = z0 + sz * sStep;
                const sz1 = sz0 + sStep;
                for (let sx = 0; sx < 4; sx++) {
                  const sx0 = x0 + sx * sStep;
                  const sx1 = sx0 + sStep;
                  const subClip = clipConvexPolyRect(clipped, sx0, sx1, sz0, sz1);
                  if (subClip.length < 3) continue;
                  // Split along exact terrain diagonal (sx0,sz1) <-> (sx1,sz0)
                  const diagC = sx0 + sz0 + sStep;
                  const h1 = clipConvexPolyHalfPlane(subClip, -1, -1, diagC);
                  const h2 = clipConvexPolyHalfPlane(subClip, 1, 1, -diagC);
                  if (h1.length >= 3) {
                    emitConvexFan(h1, (vx, vz) => terrainField.getTerrainMeshHeight(vx, vz) + yLevel, true);
                  }
                  if (h2.length >= 3) {
                    emitConvexFan(h2, (vx, vz) => terrainField.getTerrainMeshHeight(vx, vz) + yLevel, true);
                  }
                }
              }
            } else {
              // Exact terrain quad diagonal (x0,z1) <-> (x1,z0): park triangle sits strictly coplanar +2.5cm above chunk_terrain!
              const diagC = x0 + z0 + gridStep;
              const h1 = clipConvexPolyHalfPlane(clipped, -1, -1, diagC);
              const h2 = clipConvexPolyHalfPlane(clipped, 1, 1, -diagC);
              const evalParkY = (vx: number, vz: number) =>
                (isIslandPark ? terrainField.getLandHeight(vx, vz) : terrainField.getTerrainMeshHeight(vx, vz)) + yLevel;
              if (h1.length >= 3) emitConvexFan(h1, evalParkY, !isIslandPark);
              if (h2.length >= 3) emitConvexFan(h2, evalParkY, !isIslandPark);
            }
          }
        }
      }
    }
    sg.dispose();
  }

  if (positions.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  return geom;
}

/**
 * Build a verified CCW outward-upward unit hipped roof geometry (ridge along X, footprint [-0.53..0.53], y in [0..1])
 * for ultra-fast InstancedMesh pitched roofs on procedural residential/industrial buildings.
 */
function createUnitHippedRoofGeometry(): THREE.BufferGeometry {
  const s = 0.53;
  const r = 0.27;
  const b0: [number, number, number] = [-s, 0, -s];
  const b1: [number, number, number] = [s, 0, -s];
  const b2: [number, number, number] = [s, 0, s];
  const b3: [number, number, number] = [-s, 0, s];
  const rL: [number, number, number] = [-r, 1, 0];
  const rR: [number, number, number] = [r, 1, 0];

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let v = 0;

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(...a, ...b, ...c);
    uvs.push(0, 0, 1, 0, 0.5, 1);
    idx.push(v, v + 1, v + 2);
    v += 3;
  };
  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
  ) => {
    pos.push(...a, ...b, ...c, ...d);
    uvs.push(0, 0, 2, 0, 1.5, 1.2, 0.5, 1.2);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  };

  // Verified CCW outward-upward faces
  pushQuad(b3, b2, rR, rL); // South (+Z)
  pushQuad(b1, b0, rL, rR); // North (-Z)
  pushTri(b2, b1, rR); // East (+X)
  pushTri(b0, b3, rL); // West (-X)

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Check if a CW-oriented 2D ring (signed2 < 0) is convex (tolerance allows slight colinearity) */
function isConvexCWRing(ring: [number, number][]): boolean {
  const n = ring.length;
  if (n < 3 || n > 8) return false;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % n];
    const [x2, z2] = ring[(i + 2) % n];
    const cross = (x1 - x0) * (z2 - z1) - (z1 - z0) * (x2 - x1);
    if (cross > 0.25) return false;
  }
  return true;
}

const SPECIAL_USES = new Set(['amenity=place_of_worship','amenity=bicycle_parking','amenity=shelter',
  'amenity=toilets','man_made=tower']);

/**
 * Extrude real multi-vertex OSM building footprints (L-shapes, U-shapes, courtyards) into
 * 3 ultra-fast merged BufferGeometries:
 * - walls (world-scale UVs + corridor-aware architectural tint + base AO)
 * - flatRoofs (for high-rises & complex non-convex footprints)
 * - pitchedRoofs (hipped terracotta/slate/industrial-blue tile roofs on 3-7F compact footprints!)
 */
function buildExtrudedBuildingsGeometry(
  polys: BuildingPolyFeature[], boxes: BuildingTuple[], floors: GroundFloors, facades?: OrdinaryFacades,
): {
  walls: THREE.BufferGeometry | null;
  roofs: THREE.BufferGeometry | null;
  pitchedRoofs: THREE.BufferGeometry | null;
  solarSpots: [number, number, number, number][];
} {
  const wPos: number[] = [];
  const wNorm: number[] = [];
  const wUv: number[] = [];
  const wCol: number[] = [];
  const wIdx: number[] = [];
  let wVert = 0;

  const rPos: number[] = [];
  const rNorm: number[] = [];
  const rIdx: number[] = [];
  let rVert = 0;

  const pPos: number[] = [];
  const pNorm: number[] = [];
  const pUv: number[] = [];
  const pCol: number[] = [];
  const pIdx: number[] = [];
  let pVert = 0;
  const solarSpots: [number, number, number, number][] = [];

  const tmpColor = new THREE.Color();
  const roofColor = new THREE.Color();
  // Facade tile = 16m wide × 13.6m tall (4 stories of 3.4m)
  const TILE_W = 16.0;
  const TILE_H = 13.6;

  for (const [index, b] of polys.entries()) {
    const pts = b.pts;
    if (pts.length < 3) continue;
    const source = facades && footprintSource(b);
    if (source?.bikeShed) continue; // open sides, column collisions, no extruded shell
    const h = b.h;
    // Sample real Skadi DEM elevation across footprint corners:
    // Bury base 4.5m below lowest corner so zero buildings ever float on a hillside!
    let minCornerY = Infinity;
    let maxCornerY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const cy = terrainField.getHeight(pts[i][0], pts[i][1]);
      if (cy < minCornerY) minCornerY = cy;
      if (cy > maxCornerY) maxCornerY = cy;
    }
    const topY = maxCornerY + h;

    // Ensure consistent signed area in (x, z): negative signed area means CW in (x, z) => outward normals on right
    let signed2 = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[(i + 1) % pts.length];
      signed2 += x1 * z2 - x2 * z1;
    }
    const ring = signed2 > 0 ? [...pts].reverse() : pts;

    computeCorridorBuildingTint(b.cx, b.cz, h, b.s, tmpColor);
    // No invented lobby in a garage, arena, or compound with missing inner rings.
    const closed = source && (source.inner || source.type === 'garages' || source.type === 'stadium' || SPECIAL_USES.has(source.use ?? ''));
    const ceiling = closed ? undefined : floors.add(ring, boxes[index], topY, tmpColor, true);
    const baseY = ceiling ?? minCornerY - 4.5;
    const wallH = topY - baseY;
    // No entry does not mean no upper floors. Treat the skirt below that
    // level as a separate untextured course, not as extra basement windows.
    const upper = ceiling ?? maxCornerY + 3.31;
    // Subtle ground-contact ambient occlusion darkening at building base
    const rTop = tmpColor.r;
    const gTop = tmpColor.g;
    const bTop = tmpColor.b;
    const rBot = rTop * 0.84;
    const gBot = gTop * 0.84;
    const bBot = bTop * 0.86;

    // Extruded perimeter walls
    let bestLen = 0;
    let ux = 1;
    let uz = 0;
    // Positive XZ courtyard rings reverse the outward normal and close the
    // cut all the way down to the terrain. No synthetic street connection.
    const courts = source?.courts ?? [];
    for (const loop of [ring, ...courts]) for (let i = 0; i < loop.length; i++) {
      const [x1, z1] = loop[i];
      const [x2, z2] = loop[(i + 1) % loop.length];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.25) continue;
      if (len > bestLen) {
        bestLen = len;
        ux = dx / len;
        uz = dz / len;
      }

      // For ring with signed2 < 0 in (x, z), outward normal is (-dz, 0, dx)
      const nx = -dz / len;
      const nz = dx / len;
      // Keep the cheap distant wall in the shadow/collision pass. Align its
      // six-by-four texture grid to the exact number of near bays so that the
      // LOD transition never cuts through the middle of a window or storey.
      const exposed = source && (loop !== ring || !source.shared?.includes(i));
      const grid = exposed ? facades?.wall(source, x1, z1, dx/len, dz/len, len, upper, topY, tmpColor) : undefined;
      if (exposed) facades?.edge(x1,z1,dx/len,dz/len,len,maxCornerY,baseY,topY,tmpColor,ceiling===undefined,!!grid);
      const u1 = grid ? grid.cols/6 : facades ? 0 : len/TILE_W;
      const v1 = grid ? grid.rows/4 : facades ? 0 : wallH/TILE_H;

      const split = grid && ceiling === undefined;
      const sillY = split ? upper : baseY;
      wPos.push(
        x1, sillY, z1,
        x2, sillY, z2,
        x2, topY, z2,
        x1, topY, z1,
      );
      wNorm.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
      wUv.push(0, 0, u1, 0, u1, v1, 0, v1);
      wCol.push(rBot, gBot, bBot, rBot, gBot, bBot, rTop, gTop, bTop, rTop, gTop, bTop);
      wIdx.push(wVert, wVert + 1, wVert + 2, wVert, wVert + 2, wVert + 3);
      wVert += 4;
      if (split) {
        wPos.push(x1,baseY,z1, x2,baseY,z2, x2,sillY,z2, x1,sillY,z1);
        for (let j=0;j<4;j++) {
          wNorm.push(nx,0,nz); wUv.push(0,0); wCol.push(rBot,gBot,bBot);
        }
        wIdx.push(wVert,wVert+1,wVert+2,wVert,wVert+2,wVert+3);
        wVert+=4;
      }
    }

    // Attempt pitched hipped roof for mid-low-rise compact convex OSM buildings (eliminates flat matchbox skyline!)
    let builtPitched = false;
    // Without roof tags, only infer the familiar small residential hip roof.
    if (!courts.length && (!source || source.type === 'residential') && h >= 7.5 && h <= 24.5 && isConvexCWRing(ring)) {
      const vx = -uz;
      const vz = ux;
      let uMin = Infinity;
      let uMax = -Infinity;
      let vMin = Infinity;
      let vMax = -Infinity;
      for (const [px, pz] of ring) {
        const u = px * ux + pz * uz;
        const v = px * vx + pz * vz;
        if (u < uMin) uMin = u;
        if (u > uMax) uMax = u;
        if (v < vMin) vMin = v;
        if (v > vMax) vMax = v;
      }
      const spanL = uMax - uMin;
      const spanW = vMax - vMin;
      if (spanW >= 5.0 && spanW <= 28.0 && spanL <= 95.0) {
        const isIndustrial = (b.cz <= -3650 || b.cx >= 2100) && h <= 13.5;
        const roofH = isIndustrial
          ? Math.min(2.2, Math.max(1.1, spanW * 0.11))
          : Math.min(3.8, Math.max(1.6, spanW * 0.22));
        const inset = Math.min(spanL * 0.46, spanW * 0.46);
        const rU0 = uMin + inset;
        const rU1 = uMax - inset;
        const vMid = (vMin + vMax) * 0.5;
        const ridgeY = topY + roofH;

        computeRoofTileColor(b.cx, b.cz, h, roofColor);
        const rr = roofColor.r;
        const rg = roofColor.g;
        const rb = roofColor.b;

        const ridgePt = (px: number, pz: number): [number, number, number] => {
          const u = Math.max(rU0, Math.min(rU1, px * ux + pz * uz));
          return [u * ux + vMid * vx, ridgeY, u * uz + vMid * vz];
        };

        for (let i = 0; i < ring.length; i++) {
          const [x1, z1] = ring[i];
          const [x2, z2] = ring[(i + 1) % ring.length];
          const edgeLen = Math.hypot(x2 - x1, z2 - z1);
          if (edgeLen < 0.25) continue;

          const q1 = ridgePt(x1, z1);
          const q2 = ridgePt(x2, z2);
          const ridgeDiff = Math.hypot(q2[0] - q1[0], q2[2] - q1[2]);

          // Compute crisp outward-upward face normal
          const e1x = x2 - x1;
          const e1z = z2 - z1;
          const e2x = q1[0] - x1;
          const e2y = ridgeY - topY;
          const e2z = q1[2] - z1;
          // cross(e1, e2): (0*e2z - e1z*e2y, e1z*e2x - e1x*e2z, e1x*e2y - 0*e2x)
          let fnx = -e1z * e2y;
          let fny = e1z * e2x - e1x * e2z;
          let fnz = e1x * e2y;
          const flen = Math.hypot(fnx, fny, fnz) || 1;
          fnx /= flen;
          fny /= flen;
          fnz /= flen;
          if (fny < 0) {
            fnx = -fnx;
            fny = -fny;
            fnz = -fnz;
          }

          if (ridgeDiff < 0.15) {
            // Triangle slope meeting a ridge endpoint
            pPos.push(x1, topY, z1, x2, topY, z2, q1[0], q1[1], q1[2]);
            pNorm.push(fnx, fny, fnz, fnx, fny, fnz, fnx, fny, fnz);
            pUv.push(0, 0, edgeLen / 8, 0, edgeLen / 16, spanW / 12);
            pCol.push(rr, rg, rb, rr, rg, rb, rr * 1.06, rg * 1.06, rb * 1.06);
            pIdx.push(pVert, pVert + 1, pVert + 2);
            pVert += 3;
          } else {
            // Trapezoidal slope quad along the ridge
            pPos.push(x1, topY, z1, x2, topY, z2, q2[0], q2[1], q2[2], q1[0], q1[1], q1[2]);
            pNorm.push(fnx, fny, fnz, fnx, fny, fnz, fnx, fny, fnz, fnx, fny, fnz);
            pUv.push(0, 0, edgeLen / 8, 0, ridgeDiff / 8, spanW / 12, 0, spanW / 12);
            pCol.push(
              rr, rg, rb,
              rr, rg, rb,
              rr * 1.06, rg * 1.06, rb * 1.06,
              rr * 1.06, rg * 1.06, rb * 1.06,
            );
            pIdx.push(pVert, pVert + 1, pVert + 2, pVert, pVert + 2, pVert + 3);
            pVert += 4;
          }
        }
        builtPitched = true;
        // Authentic Zhucheng rooftop solar water heater clusters on OSM residential pitched roofs
        if (!isIndustrial && h >= 10.0 && h <= 24.0 && b.cz > -3650 && solarSpots.length < 96 && spanL >= 12.0 && spanW >= 7.0) {
          const nUnits = Math.max(1, Math.min(4, Math.floor(spanL / 10.0)));
          const yaw = Math.atan2(-uz, ux);
          const uCenter = (uMin + uMax) * 0.5;
          const vSouth = vMid + (vz >= 0 ? 1 : -1) * Math.min(spanW * 0.24, 2.2);
          for (let u = 0; u < nUnits && solarSpots.length < 96; u++) {
            const along = uCenter + (u - (nUnits - 1) * 0.5) * 6.5;
            const sx = along * ux + vSouth * vx;
            const sz = along * uz + vSouth * vz;
            solarSpots.push([sx, topY + roofH * 0.52, sz, yaw]);
          }
        }
      }
    }

    // Flat roof cap for high-rises & non-convex footprints (also closes base under pitched roofs if needed)
    if (!builtPitched) {
      const shape = new THREE.Shape();
      shape.moveTo(ring[0][0], -ring[0][1]);
      for (let i = 1; i < ring.length; i++) {
        shape.lineTo(ring[i][0], -ring[i][1]);
      }
      shape.closePath();
      for (const hole of courts) {
        shape.holes.push(new THREE.Path(hole.map(([x,z]) => new THREE.Vector2(x,-z))));
      }

      const sg = new THREE.ShapeGeometry(shape);
      const posAttr = sg.getAttribute('position');
      const idx = sg.getIndex();
      if (posAttr && posAttr.count >= 3) {
        for (let i = 0; i < posAttr.count; i++) {
          rPos.push(posAttr.getX(i), topY, -posAttr.getY(i));
          rNorm.push(0, 1, 0);
        }
        if (idx) {
          for (let i = 0; i < idx.count; i++) {
            rIdx.push(idx.getX(i) + rVert);
          }
        } else {
          for (let i = 0; i < posAttr.count; i++) {
            rIdx.push(i + rVert);
          }
        }
        rVert += posAttr.count;
      }
      sg.dispose();
    }
  }

  let walls: THREE.BufferGeometry | null = null;
  if (wPos.length > 0) {
    walls = new THREE.BufferGeometry();
    walls.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    walls.setAttribute('normal', new THREE.Float32BufferAttribute(wNorm, 3));
    walls.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
    walls.setAttribute('color', new THREE.Float32BufferAttribute(wCol, 3));
    walls.setIndex(wIdx);
  }

  let roofs: THREE.BufferGeometry | null = null;
  if (rPos.length > 0) {
    roofs = new THREE.BufferGeometry();
    roofs.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    roofs.setAttribute('normal', new THREE.Float32BufferAttribute(rNorm, 3));
    roofs.setIndex(rIdx);
  }

  let pitchedRoofs: THREE.BufferGeometry | null = null;
  if (pPos.length > 0) {
    pitchedRoofs = new THREE.BufferGeometry();
    pitchedRoofs.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    pitchedRoofs.setAttribute('normal', new THREE.Float32BufferAttribute(pNorm, 3));
    pitchedRoofs.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
    pitchedRoofs.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3));
    pitchedRoofs.setIndex(pIdx);
  }

  return { walls, roofs, pitchedRoofs, solarSpots };
}

// Shared unit geometries for InstancedMesh (created once, never disposed per chunk)
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_HIP_ROOF = createUnitHippedRoofGeometry();
// Authentic Zhucheng rooftop solar water heater unit (ref 府东名邸/府东名邸高楼往南看.jpg!)
const UNIT_SOLAR_TANK = new THREE.CylinderGeometry(0.24, 0.24, 1.85, 7);
UNIT_SOLAR_TANK.rotateZ(Math.PI * 0.5);
const UNIT_SOLAR_PANEL = new THREE.BoxGeometry(1.75, 0.08, 1.45);
const SOLAR_TANK_MAT = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.35, metalness: 0.65 });
const SOLAR_PANEL_MAT = new THREE.MeshStandardMaterial({ color: 0x1d3b5e, roughness: 0.25, metalness: 0.45 });
// Authentic Zhucheng modern white Y-shaped (V-arm) arterial street lamp geometries (ref IMG_20260905_102422.jpg!)
const UNIT_LAMP_POLE = new THREE.CylinderGeometry(0.08, 0.13, 8.2, 6);
const UNIT_LAMP_BASE = new THREE.BoxGeometry(0.32, 1.35, 0.32);
const UNIT_LAMP_ARM = new THREE.CylinderGeometry(0.055, 0.075, 2.35, 6);
const UNIT_LAMP_HEAD = new THREE.BoxGeometry(0.92, 0.14, 0.28);
const UNIT_LAMP_POOL = new THREE.PlaneGeometry(11.5, 11.5);
UNIT_LAMP_POOL.rotateX(-Math.PI * 0.5);

/** Compute unsigned 2D polygon area */
function polygonArea(pts: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return Math.abs(a) * 0.5;
}

function pointInPoly2D(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function isMasked(exclusions: ExclusionZone[], x: number, z: number) {
  return exclusions.some(ex => (x-ex.x)**2 + (z-ex.z)**2 < ex.radius**2);
}

/** Also used by the offline audit: same selection, terrain, door planner, and
 * actual render batches as the game. No synthetic copy of the mask or rules. */
export function buildOrdinaryBlock(
  data: ChunkData, materials: WorldMaterials, exclusions: ExclusionZone[],
  globalManifestRoads: { pts: [number,number][] }[], chunkSize: number,
  gx: number | undefined, gz: number | undefined, group: THREE.Group, ownedGeoms: THREE.BufferGeometry[],
  legacy = legacyBuildings(), recordDoor?: (owner: BuildingTuple, door: Entrance, floor: number) => void,
) {
  const { filteredPolys, filteredBuildings, colliderBoxes } = ordinaryBuildings(data, (x,z) => isMasked(exclusions,x,z), legacy);
  const floors = new GroundFloors(
    colliderBoxes, globalManifestRoads.length ? globalManifestRoads : data.roads,
    gx === undefined || gz === undefined ? undefined :
      (x, z) => Math.floor(x / chunkSize) === gx && Math.floor(z / chunkSize) === gz,
    legacy, recordDoor,
  );
  const facades = legacy ? undefined : new OrdinaryFacades();
  const osmSolarSpots: [number, number, number, number][] = [];
  if (filteredPolys.length > 0) {
    const { walls, roofs, pitchedRoofs, solarSpots } = buildExtrudedBuildingsGeometry(filteredPolys, colliderBoxes, floors, facades);
    osmSolarSpots.push(...solarSpots);
    if (walls) {
      ownedGeoms.push(walls);
      const wallMesh = new THREE.Mesh(walls, materials.buildingPolySide);
      wallMesh.name = 'osm_upper_walls';
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      group.add(wallMesh);
    }
    if (roofs) {
      ownedGeoms.push(roofs);
      const roofMesh = new THREE.Mesh(roofs, materials.buildingRoof);
      roofMesh.name = 'osm_flat_roofs';
      roofMesh.receiveShadow = true;
      group.add(roofMesh);
    }
    if (pitchedRoofs) {
      ownedGeoms.push(pitchedRoofs);
      const pitchedMesh = new THREE.Mesh(pitchedRoofs, materials.buildingPitchedRoof);
      pitchedMesh.castShadow = true;
      pitchedMesh.receiveShadow = true;
      group.add(pitchedMesh);
    }
  }

  // Emit rooftop solar water heaters for OSM pitched roofs even when legacy infill is disabled!
  if (osmSolarSpots.length > 0) {
    const dummy = new THREE.Object3D();
    const tankInst = new THREE.InstancedMesh(UNIT_SOLAR_TANK, SOLAR_TANK_MAT, osmSolarSpots.length);
    const panelInst = new THREE.InstancedMesh(UNIT_SOLAR_PANEL, SOLAR_PANEL_MAT, osmSolarSpots.length);
    tankInst.name = 'osm_rooftop_solar_tanks';
    panelInst.name = 'osm_rooftop_solar_panels';
    tankInst.userData.nonCollidable = true;
    panelInst.userData.nonCollidable = true;
    osmSolarSpots.forEach(([sx, sy, sz, yaw], idx) => {
      dummy.position.set(sx, sy + 0.62, sz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tankInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(sx + Math.sin(yaw) * 0.48, sy + 0.16, sz + Math.cos(yaw) * 0.48);
      dummy.rotation.set(0.55, yaw, 0);
      dummy.updateMatrix();
      panelInst.setMatrixAt(idx, dummy.matrix);
    });
    tankInst.instanceMatrix.needsUpdate = true;
    panelInst.instanceMatrix.needsUpdate = true;
    group.add(tankInst, panelInst);
  }

  // Legacy-only bounding boxes and roadside infill via InstancedMesh
  //     Mid-low-rise residential/industrial get pitched tile roofs (terracotta / slate / industrial blue);
  //     High-rises get crisp rooftop architectural penthouses & corridor-matched crown accents!
  if (filteredBuildings.length > 0) {
    const count = filteredBuildings.length;
    const matArray = [
      materials.buildingSide,
      materials.buildingSide,
      materials.buildingRoof,
      materials.buildingRoof,
      materials.buildingSide,
      materials.buildingSide,
    ];
    const inst = new THREE.InstancedMesh(UNIT_BOX, matArray, count);
    inst.name = 'legacy_building_boxes';
    inst.castShadow = true;
    inst.receiveShadow = true;

    const pitchedList: BuildingTuple[] = [];
    const capList: BuildingTuple[] = [];
    for (const b of filteredBuildings) {
      const bh = b[4];
      if (bh >= 7.5 && bh <= 24.5) pitchedList.push(b);
      else capList.push(b);
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const b = filteredBuildings[i];
      const [bx, bz, bw, bd, bh, rotY, styleIdx] = b;
      const gy = terrainField.getHeight(bx, bz);
      const topY = gy + bh;
      computeCorridorBuildingTint(bx, bz, bh, styleIdx, color);
      const baseY = floors.add(rectangleRing(b), b, topY, color) ?? gy - 4.2;
      dummy.position.set(bx, (baseY + topY) * 0.5, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(bw, topY - baseY, bd);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);

    if (pitchedList.length > 0) {
      const hipInst = new THREE.InstancedMesh(UNIT_HIP_ROOF, materials.buildingPitchedRoofInst, pitchedList.length);
      hipInst.castShadow = true;
      hipInst.receiveShadow = true;
      const rCol = new THREE.Color();
      for (let i = 0; i < pitchedList.length; i++) {
        const [bx, bz, bw, bd, bh, rotY] = pitchedList[i];
        const gy = terrainField.getHeight(bx, bz);
        const ridgeAlongW = bw >= bd;
        const longSide = ridgeAlongW ? bw : bd;
        const shortSide = ridgeAlongW ? bd : bw;
        const isIndustrial = (bz <= -3650 || bx >= 2100) && bh <= 13.5;
        const roofH = isIndustrial
          ? Math.min(2.1, Math.max(1.1, shortSide * 0.11))
          : Math.min(3.6, Math.max(1.6, shortSide * 0.22));
        dummy.position.set(bx, gy + bh - 0.04, bz);
        dummy.rotation.set(0, ridgeAlongW ? rotY : rotY + Math.PI * 0.5, 0);
        dummy.scale.set(longSide, roofH, shortSide);
        dummy.updateMatrix();
        hipInst.setMatrixAt(i, dummy.matrix);

        computeRoofTileColor(bx, bz, bh, rCol);
        hipInst.setColorAt(i, rCol);
      }
      hipInst.instanceMatrix.needsUpdate = true;
      if (hipInst.instanceColor) hipInst.instanceColor.needsUpdate = true;
      group.add(hipInst);

      // Authentic Zhucheng rooftop solar water heater clusters on old-town/residential pitched roofs (ref 府东名邸!)
      const solarSpots: [number, number, number, number][] = [];
      for (let i = 0; i < pitchedList.length && solarSpots.length < 72; i++) {
        const [bx, bz, bw, bd, bh, rotY] = pitchedList[i];
        if (bh < 10.5 || bh > 22.5 || bz <= -3650) continue;
        if (((Math.abs(Math.floor(bx + bz)) + i) % 3) !== 0) continue;
        const gy = terrainField.getHeight(bx, bz);
        const ridgeAlongW = bw >= bd;
        const shortSide = ridgeAlongW ? bd : bw;
        const roofH = Math.min(3.6, Math.max(1.6, shortSide * 0.22));
        const yaw = ridgeAlongW ? rotY : rotY + Math.PI * 0.5;
        const nUnits = Math.max(1, Math.min(3, Math.floor((ridgeAlongW ? bw : bd) / 14)));
        for (let u = 0; u < nUnits && solarSpots.length < 72; u++) {
          const along = (u - (nUnits - 1) * 0.5) * 6.5;
          const sx = bx + Math.cos(yaw) * along;
          const sz = bz - Math.sin(yaw) * along;
          solarSpots.push([sx, gy + bh + roofH * 0.58, sz, yaw]);
        }
      }
      if (solarSpots.length > 0) {
        const tankInst = new THREE.InstancedMesh(UNIT_SOLAR_TANK, SOLAR_TANK_MAT, solarSpots.length);
        const panelInst = new THREE.InstancedMesh(UNIT_SOLAR_PANEL, SOLAR_PANEL_MAT, solarSpots.length);
        solarSpots.forEach(([sx, sy, sz, yaw], idx) => {
          dummy.position.set(sx, sy + 0.62, sz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          tankInst.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(sx + Math.sin(yaw) * 0.48, sy + 0.16, sz + Math.cos(yaw) * 0.48);
          dummy.rotation.set(0.55, yaw, 0);
          dummy.updateMatrix();
          panelInst.setMatrixAt(idx, dummy.matrix);
        });
        tankInst.instanceMatrix.needsUpdate = true;
        panelInst.instanceMatrix.needsUpdate = true;
        group.add(tankInst, panelInst);
      }
    }

    if (capList.length > 0) {
      const caps = new THREE.InstancedMesh(UNIT_BOX, materials.buildingParapet, capList.length);
      caps.receiveShadow = true;
      for (let i = 0; i < capList.length; i++) {
        const [bx, bz, bw, bd, bh, rotY] = capList[i];
        const gy = terrainField.getHeight(bx, bz);
        const isTall = bh > 24.5;
        const capW = isTall ? bw * 0.44 : bw * 0.88;
        const capD = isTall ? bd * 0.44 : bd * 0.88;
        const capH = isTall ? 2.2 : 0.65;
        dummy.position.set(bx, gy + bh + capH * 0.5, bz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(capW, capH, capD);
        dummy.updateMatrix();
        caps.setMatrixAt(i, dummy.matrix);
      }
      caps.instanceMatrix.needsUpdate = true;
      group.add(caps);
    }
  }
  const { footBuildings, disposeFloors } = floors.finish(group, ownedGeoms);
  // The sealed outer and inward-facing walls already collide. A pedestrian
  // box over them would add an invisible floor and block the open courtyard.
  const facadeBatches = facades?.finish(group) ?? [];
  // Keep the original footprint for planting and entrance setbacks. Only the
  // actual pillars should obstruct a car or walker under an open shelter.
  let vehicleBoxes = colliderBoxes;
  if (!legacy) for (let i=0; i<filteredPolys.length; i++) {
    const source = footprintSource(filteredPolys[i]);
    if (source?.bikeShed) {
      const {mesh, columns} = bicycleShelter(filteredPolys[i]);
      group.add(mesh);
      facadeBatches.push(mesh);
      vehicleBoxes = vehicleBoxes.filter(b => b !== colliderBoxes[i]).concat(columns);
    } else if (!source?.courts?.length) continue;
    const j = footBuildings.indexOf(colliderBoxes[i]);
    if (j >= 0) footBuildings.splice(j,1);
  }

  return {
    colliderBoxes, vehicleBoxes, footBuildings, filteredPolys, filteredBuildings,
    disposeBuildings() {
      disposeFloors();
      for (const batch of facadeBatches) batch.dispose();
    },
  };
}

export function buildChunkMesh(
  data: ChunkData,
  materials: WorldMaterials,
  exclusions: ExclusionZone[],
  globalWaterPolys: [number, number][][] = [],
  globalManifestRoads: { tier: RoadTier; pts: [number, number][] }[] = [],
  chunkSize = 1000,
  gx?: number,
  gz?: number,
): BuiltChunk {
  const group = new THREE.Group();
  const ownedGeoms: THREE.BufferGeometry[] = [];

  // 0. High-resolution DEM-aligned 20m chunk terrain tile (with 5m water-shoreline carving & Cangwan cutout!)
  if (terrainField.isLoaded() && gx !== undefined && gz !== undefined) {
    const terrainTile = terrainField.buildChunkTerrainMesh(gx, gz, chunkSize, materials.ground);
    ownedGeoms.push(terrainTile.geometry);
    group.add(terrainTile);
  }

  const isExcluded = (x:number, z:number) => isMasked(exclusions,x,z);

  // 1. Water is rendered globally in WorldManager (all lakes + rivers always visible, conforming to unified water surfaces!)
  // 2. Parks & green spaces: clipped onto the EXACT SAME 20m (5m near water) terrain grid & quad diagonal
  //    as `chunk_terrain`, seated at -0.075m (+2.5cm above chunk_terrain at -0.10m, cleanly below roads at +0.004..+0.034m)
  //    and skipping underwater carved basins!
  if (data.parks.length > 0) {
    const regularParks: [number, number][][] = [];
    const islandParks: [number, number][][] = [];
    for (const pk of data.parks) {
      if (pk.pts.length < 3) continue;
      const area = polygonArea(pk.pts);
      let isIsland = false;
      if (area < 12000 && globalWaterPolys.length > 0) {
        let cx = 0;
        let cz = 0;
        for (const [px, pz] of pk.pts) {
          cx += px;
          cz += pz;
        }
        cx /= pk.pts.length;
        cz /= pk.pts.length;
        for (const wp of globalWaterPolys) {
          if (wp.length < 3) continue;
          if (area >= polygonArea(wp) * 0.35) continue;
          if (!pointInPoly2D(cx, cz, wp)) continue;
          let insideVerts = 0;
          for (const [px, pz] of pk.pts) {
            if (pointInPoly2D(px, pz, wp)) insideVerts++;
          }
          if (insideVerts >= Math.ceil(pk.pts.length * 0.75)) {
            isIsland = true;
            break;
          }
        }
      }
      if (isIsland) islandParks.push(pk.pts);
      else regularParks.push(pk.pts);
    }

    if (regularParks.length > 0) {
      const geom = buildPolygonsGeometry(regularParks, -0.075, false, false);
      if (geom) {
        ownedGeoms.push(geom);
        const mesh = new THREE.Mesh(geom, materials.park);
        mesh.name = 'chunk_parks';
        mesh.userData.nonCollidable = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    if (islandParks.length > 0) {
      const geom = buildPolygonsGeometry(islandParks, -0.055, false, true);
      if (geom) {
        ownedGeoms.push(geom);
        const mesh = new THREE.Mesh(geom, materials.park);
        mesh.name = 'chunk_parks_island';
        mesh.userData.nonCollidable = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
  }

  // 3. Roads grouped by tier (1 draw call per tier)
  const roadsByTier: Record<RoadTier, { pts: [number, number][]; width: number }[]> = {
    arterial: [],
    secondary: [],
    collector: [],
    local: [],
  };
  const divided: RoadFeature[] = [], towpaths: RoadFeature[] = [];
  for (const r of data.roads) {
    const heping = (r.name === '和平街' && r.pts.every(([,z]) => z <= 1172)) || (r.name === '和平北街' && (r.bridge || r.pts.every(([,z]) => z >= -5073)));
    if ((onRenmin(r) || heping) && r.tier === 'secondary') divided.push(r);
    else if (!r.name && r.tier === 'collector' && r.pts.some(([x,z]) => underFuqi(x,z))) towpaths.push(r);
    else roadsByTier[r.tier].push({ pts: r.pts, width: r.width });
  }
  const addRoad = (geom:THREE.BufferGeometry|null,mat:THREE.Material,name:string) => {
    if (!geom) return;
    ownedGeoms.push(geom);
    const mesh = new THREE.Mesh(geom,mat);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  if (divided.length) addRoad(buildRibbonGeometry(divided,ROAD_Y_OFFSET.secondary,8,true,false,undefined,3),materials.oneWay,'renmin_lanes');
  if (gx === -1 && gz === 0) addRoad(buildRibbonGeometry([medianBed()],.016,10),materials.intersections.secondary,'renmin_median_bed');
  if (towpaths.length) addRoad(buildRibbonGeometry(towpaths,ROAD_Y_OFFSET.collector,14,false,false,
    (x,z) => terrainField.getBankHeight(x,z),2),materials.roads.collector,'fuqi_towpath');
  (['local', 'collector', 'secondary', 'arterial'] as RoadTier[]).forEach((tier) => {
    const list = roadsByTier[tier];
    if (list.length === 0) return;
    const geom = buildRibbonGeometry(list, ROAD_Y_OFFSET[tier], 14.0, true);
    if (geom) {
      ownedGeoms.push(geom);
      const mesh = new THREE.Mesh(geom, materials.roads[tier]);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  });

  // 3B. Clean dark-asphalt intersection junction decks (eliminates crossing lane lines, blocking curbs & z-fighting!)
  const { decks: intersectionDecks, crossings: intersectionCenters } = buildIntersectionDecks(
    data.roads,
    globalManifestRoads,
  );
  (['local', 'collector', 'secondary', 'arterial'] as RoadTier[]).forEach((tier) => {
    const deckGeom = intersectionDecks[tier];
    if (!deckGeom) return;
    ownedGeoms.push(deckGeom);
    const mesh = new THREE.Mesh(deckGeom, materials.intersections[tier]);
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  const { colliderBoxes, vehicleBoxes, footBuildings, disposeBuildings } = buildOrdinaryBlock(
    data, materials, exclusions, globalManifestRoads, chunkSize, gx, gz, group, ownedGeoms,
  );

  const isInsideAnyWater = (px: number, pz: number): boolean => {
    if (terrainField.isInWaterBasin(px, pz)) return true;
    for (const wp of globalWaterPolys) {
      if (wp.length >= 3 && pointInPoly2D(px, pz, wp)) return true;
    }
    return false;
  };

  // 5. Shared road-clearance test for trees, street lighting and intersection details.
  const isInsideAnyRoad = (px: number, pz: number, extraMargin: number): boolean => {
    for (const road of data.roads) {
      const rpts = road.pts;
      const limit = road.width * 0.5 + extraMargin;
      const limSq = limit * limit;
      for (let j = 0; j < rpts.length - 1; j++) {
        const ax = rpts[j][0];
        const az = rpts[j][1];
        const bx = rpts[j + 1][0];
        const bz = rpts[j + 1][1];
        const dx = bx - ax;
        const dz = bz - az;
        const lenSq = dx * dx + dz * dz;
        if (lenSq < 0.01) continue;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
        const cx = ax + dx * t;
        const cz = az + dz * t;
        const ddx = px - cx;
        const ddz = pz - cz;
        if (ddx * ddx + ddz * ddz < limSq) return true;
      }
    }
    // Also check manifest roads so trees/lamps near chunk boundaries (e.g. x=0) never spawn in an adjacent chunk's carriageway!
    for (const mRoad of globalManifestRoads) {
      const rpts = mRoad.pts;
      const mw = DEFAULT_MANIFEST_WIDTH[mRoad.tier] ?? 9.5;
      const limit = mw * 0.5 + extraMargin;
      const limSq = limit * limit;
      for (let j = 0; j < rpts.length - 1; j++) {
        const ax = rpts[j][0];
        const az = rpts[j][1];
        const bx = rpts[j + 1][0];
        const bz = rpts[j + 1][1];
        if (
          px < Math.min(ax, bx) - limit ||
          px > Math.max(ax, bx) + limit ||
          pz < Math.min(az, bz) - limit ||
          pz > Math.max(az, bz) + limit
        ) {
          continue;
        }
        const dx = bx - ax;
        const dz = bz - az;
        const lenSq = dx * dx + dz * dz;
        if (lenSq < 0.01) continue;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
        const cx = ax + dx * t;
        const cz = az + dz * t;
        const ddx = px - cx;
        const ddz = pz - cz;
        if (ddx * ddx + ddz * ddz < limSq) return true;
      }
    }
    return false;
  };

  const treeCoords: [number, number, number][] = [];
  const plant = (x: number, z: number, scale: number) => {
    if (treeCoords.length >= 160 || isExcluded(x, z)) return;
    if (intersectionCenters.some(([ix, iz]) => (x - ix) ** 2 + (z - iz) ** 2 < 18 ** 2)) return;
    if (treeCoords.some(([tx, tz]) => (x - tx) ** 2 + (z - tz) ** 2 < 5.5 ** 2)) return;
    if (isInsideAnyRoad(x, z, 1.4) || isInsideAnyWater(x, z)) return;
    // Leave the facade and its ground-floor approach clear even on concave park boundaries.
    for (const [bx, bz, w, d, , yaw] of colliderBoxes) {
      const dx = x - bx, dz = z - bz, c = Math.cos(yaw), s = Math.sin(yaw);
      if (Math.abs(dx * c - dz * s) < w / 2 + 3.6 * scale &&
          Math.abs(dx * s + dz * c) < d / 2 + 3.6 * scale) return;
    }
    treeCoords.push([x, z, scale]);
  };

  for (const pk of data.parks) {
    const pts = pk.pts;
    if (pts.length < 3) continue;
    let cx = 0;
    let cz = 0;
    for (const [px, pz] of pts) {
      cx += px;
      cz += pz;
    }
    cx /= pts.length;
    cz /= pts.length;
    const stride = Math.max(1, Math.floor(pts.length / 8));
    for (let i = 0; i < pts.length && treeCoords.length < 90; i += stride) {
      const tx = pts[i][0] * 0.72 + cx * 0.28;
      const tz = pts[i][1] * 0.72 + cz * 0.28;
      if (pointInPoly2D(tx, tz, pts)) plant(tx, tz, 0.88 + ((i * 37) % 10) * 0.05);
    }
  }

  // Short, regularly planted runs around the existing verge sites, not an
  // unbounded number of trees along multi-kilometre OSM ways. Leave the
  // hand-modelled Renmin corridor and bridge approaches to the landmarks.
  for (const r of data.roads) {
    if (r.bridge || (r.tier !== 'arterial' && r.tier !== 'secondary')) continue;
    const hw = r.width * 0.5 + 2.8;
    for (let i = 1; i < r.pts.length && treeCoords.length < 160; i++) {
      const [x1, z1] = r.pts[i - 1];
      const [x2, z2] = r.pts[i];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 28) continue;
      const ux = (x2 - x1) / len, uz = (z2 - z1) / len;
      const halfRun = len >= 48 ? 1 : 0;
      for (let j = -halfRun; j <= halfRun; j++) {
        const x = (x1 + x2) * 0.5 + ux * j * 8.2;
        const z = (z1 + z2) * 0.5 + uz * j * 8.2;
        if (onRenmin(r) && x >= -1107 && x <= 0) continue;
        plant(x - uz * hw, z + ux * hw, 0.96);
        plant(x + uz * hw, z - ux * hw, 0.96);
      }
    }
  }

  const treeBatches = addUrbanTrees(group, treeCoords);

  // 6. Street lamps along arterial & secondary roads (never inside any road lane)
  const lampCoords: [number, number, number][] = [];
  const LAMP_SPACING = 42;
  for (const r of data.roads) {
    if (r.tier !== 'arterial' && r.tier !== 'secondary') continue;
    if (r.bridge) continue;
    if (r.pts.length < 2 || lampCoords.length >= 64) continue;
    const hw = r.width * 0.5 + 1.65;
    let acc = 0;
    let nextAt = 20;
    for (let i = 0; i < r.pts.length - 1 && lampCoords.length < 64; i++) {
      const [x1, z1] = r.pts[i];
      const [x2, z2] = r.pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1.0) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const yaw = Math.atan2(-dx, -dz);
      while (nextAt <= acc + len && lampCoords.length < 64) {
        const t = (nextAt - acc) / len;
        const side = Math.round(nextAt / LAMP_SPACING) % 2 === 0 ? 1 : -1;
        // Same curb-side lamp line as the bridge. Automatic half-width + 1.65 m
        // otherwise places the plinth in the middle of the west approach walk.
        const ramp = onRenmin(r) && x1+dx*t >= FUQI_CORRIDOR_WEST && x1+dx*t < -1106;
        // On these two directional ribbons only the outer edge is a sidewalk.
        if(ramp && nz*side*(z1+dz*t-medianZ(x1+dx*t))<0) { nextAt+=LAMP_SPACING; continue; }
        const offset = ramp ? r.width*.5+.53 : hw;
        const lx = x1 + dx * t + nx * side * offset;
        const lz = z1 + dz * t + nz * side * offset;
        const inLandmarkCore = exclusions.some((ex) => (lx - ex.x) ** 2 + (lz - ex.z) ** 2 < (ex.radius * 0.98) ** 2);
        const nearIntersection = intersectionCenters.some(([ix, iz]) => (lx - ix) ** 2 + (lz - iz) ** 2 < 20 * 20);
        if (!isInsideAnyRoad(lx, lz, ramp ? .32 : 1.2) && !isInsideAnyWater(lx, lz) && !inLandmarkCore && !nearIntersection) {
          lampCoords.push([lx, lz, yaw]);
        }
        nextAt += LAMP_SPACING;
      }
      acc += len;
    }
  }

  if (lampCoords.length > 0) {
    const n = lampCoords.length;
    const poles = new THREE.InstancedMesh(UNIT_LAMP_POLE, materials.lampPole, n);
    const bases = new THREE.InstancedMesh(UNIT_LAMP_BASE, materials.lampPole, n);
    const arms = new THREE.InstancedMesh(UNIT_LAMP_ARM, materials.lampPole, n * 2);
    const heads = new THREE.InstancedMesh(UNIT_LAMP_HEAD, materials.lampHead, n * 2);
    const pools = new THREE.InstancedMesh(UNIT_LAMP_POOL, materials.lampGlowPool, n);
    pools.userData.nonCollidable = true;
    const dummy = new THREE.Object3D();
    const upVec = new THREE.Vector3(0, 1, 0);
    const slopeNorm = new THREE.Vector3();

    for (let i = 0; i < n; i++) {
      const [lx, lz, lyaw] = lampCoords[i];
      const gy = terrainField.getLandHeight(lx, lz);
      // Perpendicular vector across road width: right = (cos(yaw), 0, -sin(yaw))
      const rx = Math.cos(lyaw);
      const rz = -Math.sin(lyaw);

      // Embed mast & plinth 0.55m into terrain so street lamps never float above ground mesh on slopes!
      dummy.position.set(lx, gy + 3.82, lz);
      dummy.rotation.set(0, lyaw, 0);
      dummy.scale.set(1, 1.07, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      // Sleek decorative lower plinth collar (matching Zhucheng Y-lamp bases!)
      dummy.position.set(lx, gy + 0.42, lz);
      dummy.scale.set(1, 1.45, 1);
      dummy.updateMatrix();
      bases.setMatrixAt(i, dummy.matrix);

      // Twin symmetric upward-swept V-arms forming the iconic Zhucheng Y-lamp crown!
      for (let side = 0; side < 2; side++) {
        const sgn = side === 0 ? 1 : -1;
        const idx = i * 2 + side;
        dummy.position.set(lx + rx * sgn * 0.92, gy + 8.58, lz + rz * sgn * 0.92);
        dummy.rotation.set(0, lyaw, sgn * -1.16);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        arms.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(lx + rx * sgn * 1.98, gy + 9.02, lz + rz * sgn * 1.98);
        dummy.rotation.set(0, lyaw, sgn * -0.18);
        dummy.updateMatrix();
        heads.setMatrixAt(idx, dummy.matrix);
      }

      // Soft warm ground light pool aligned with terrain surface normal (never clips half-underground on hills!)
      terrainField.getNormal(lx, lz, slopeNorm);
      dummy.position.set(lx, gy + 0.08, lz);
      dummy.quaternion.setFromUnitVectors(upVec, slopeNorm);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pools.setMatrixAt(i, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    bases.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    pools.instanceMatrix.needsUpdate = true;
    group.add(poles, bases, arms, heads, pools);
  }

  // 7. Phase 3C City-wide intersection zebra crossings, stop lines, L-cantilever signal gantries & blue overhead signs
  const roadDetails = buildChunkRoadDetails(data, materials, exclusions, isInsideAnyRoad);
  if (roadDetails) {
    group.add(roadDetails);
  }

  return {
    group,
    buildings: vehicleBoxes,
    footBuildings,
    roads: data.roads,
    dispose() {
      disposeBuildings();
      for (const batch of treeBatches) batch.dispose(); // per-chunk instance buffers, not shared tree geometry
      for (const g of ownedGeoms) g.dispose();
    },
  };
}
