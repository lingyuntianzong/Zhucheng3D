import * as THREE from 'three';
import { BuildingPolyFeature, BuildingTuple, ChunkData, RoadFeature, RoadTier } from '../types/world';
import { computeCorridorBuildingTint, computeRoofTileColor, WorldMaterials } from './materials';
import { buildChunkRoadDetails } from './roadDetails';

const ROAD_Y_OFFSET: Record<RoadTier, number> = {
  local: 0.004,
  collector: 0.014,
  secondary: 0.024,
  arterial: 0.034,
};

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
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (let itemIdx = 0; itemIdx < polylines.length; itemIdx++) {
    const item = polylines[itemIdx];
    const rawPts = item.pts;
    if (rawPts.length < 2) continue;

    // Deduplicate near-coincident consecutive vertices
    const pts: [number, number][] = [rawPts[0]];
    for (let i = 1; i < rawPts.length; i++) {
      const prev = pts[pts.length - 1];
      if (Math.hypot(rawPts[i][0] - prev[0], rawPts[i][1] - prev[1]) >= 0.25) {
        pts.push(rawPts[i]);
      }
    }
    if (pts.length < 2) continue;

    const hw = item.width * 0.5;
    // Tiny deterministic stagger within each tier prevents z-fighting if two same-tier ribbons ever graze
    const y = staggerPerItem ? yLevel + (itemIdx % 7) * 0.00026 : yLevel;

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
      positions.push(
        px - offX, y, pz - offZ,
        px + offX, y, pz + offZ,
      );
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
        positions.push(px, y - 0.0015, pz);
        normals.push(0, 1, 0);
        uvs.push(0.32, cumV[i]);
        vertOffset++;
        for (let s = 0; s <= segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          positions.push(px + Math.cos(ang) * hw * 0.96, y - 0.0015, pz + Math.sin(ang) * hw * 0.96);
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
    if (extMinus + extPlus < 0.5 || halfW < 0.5) return;
    const buf = buffers[tier];
    const nx = -uz * halfW;
    const nz = ux * halfW;
    const x1 = cx - ux * extMinus;
    const z1 = cz - uz * extMinus;
    const x2 = cx + ux * extPlus;
    const z2 = cz + uz * extPlus;

    const p0x = x1 - nx;
    const p0z = z1 - nz;
    const p1x = x1 + nx;
    const p1z = z1 + nz;
    const p2x = x2 - nx;
    const p2z = z2 - nz;
    const p3x = x2 + nx;
    const p3z = z2 + nz;

    buf.pos.push(
      p0x, y, p0z,
      p1x, y, p1z,
      p2x, y, p2z,
      p3x, y, p3z,
    );
    buf.norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    // World-space UVs so overlapping strips share seamless uniform asphalt grain
    const uvScale = 0.1;
    buf.uv.push(
      p0x * uvScale, p0z * uvScale,
      p1x * uvScale, p1z * uvScale,
      p2x * uvScale, p2z * uvScale,
      p3x * uvScale, p3z * uvScale,
    );
    const v = buf.v;
    buf.idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    buf.v += 4;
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

/** Build a merged flat ShapeGeometry for polygons (water lakes or green parks) */
export function buildPolygonsGeometry(polys: [number, number][][], yLevel: number): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (const pts of polys) {
    if (pts.length < 3) continue;
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], -pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], -pts[i][1]);
    }
    shape.closePath();

    const sg = new THREE.ShapeGeometry(shape);
    const posAttr = sg.getAttribute('position');
    const idx = sg.getIndex();
    if (!posAttr || posAttr.count < 3) {
      sg.dispose();
      continue;
    }

    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      positions.push(px, yLevel, -py);
      normals.push(0, 1, 0);
    }

    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices.push(idx.getX(i) + vertOffset);
      }
    } else {
      for (let i = 0; i < posAttr.count; i++) {
        indices.push(i + vertOffset);
      }
    }
    vertOffset += posAttr.count;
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

/**
 * Extrude real multi-vertex OSM building footprints (L-shapes, U-shapes, courtyards) into
 * 3 ultra-fast merged BufferGeometries:
 * - walls (world-scale UVs + corridor-aware architectural tint + base AO)
 * - flatRoofs (for high-rises & complex non-convex footprints)
 * - pitchedRoofs (hipped terracotta/slate/industrial-blue tile roofs on 3-7F compact footprints!)
 */
function buildExtrudedBuildingsGeometry(polys: BuildingPolyFeature[]): {
  walls: THREE.BufferGeometry | null;
  roofs: THREE.BufferGeometry | null;
  pitchedRoofs: THREE.BufferGeometry | null;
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

  const tmpColor = new THREE.Color();
  const roofColor = new THREE.Color();
  const baseY = -0.15;
  // Facade tile = 16m wide × 13.6m tall (4 stories of 3.4m)
  const TILE_W = 16.0;
  const TILE_H = 13.6;

  for (const b of polys) {
    const pts = b.pts;
    if (pts.length < 3) continue;
    const h = b.h;
    const topY = baseY + h;

    // Ensure consistent signed area in (x, z): negative signed area means CW in (x, z) => outward normals on right
    let signed2 = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[(i + 1) % pts.length];
      signed2 += x1 * z2 - x2 * z1;
    }
    const ring = signed2 > 0 ? [...pts].reverse() : pts;

    computeCorridorBuildingTint(b.cx, b.cz, h, b.s, tmpColor);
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
    for (let i = 0; i < ring.length; i++) {
      const [x1, z1] = ring[i];
      const [x2, z2] = ring[(i + 1) % ring.length];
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
      const u1 = len / TILE_W;
      const v1 = h / TILE_H;

      wPos.push(
        x1, baseY, z1,
        x2, baseY, z2,
        x2, topY, z2,
        x1, topY, z1,
      );
      wNorm.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
      wUv.push(0, 0, u1, 0, u1, v1, 0, v1);
      wCol.push(rBot, gBot, bBot, rBot, gBot, bBot, rTop, gTop, bTop, rTop, gTop, bTop);
      wIdx.push(wVert, wVert + 1, wVert + 2, wVert, wVert + 2, wVert + 3);
      wVert += 4;
    }

    // Attempt pitched hipped roof for mid-low-rise compact convex OSM buildings (eliminates flat matchbox skyline!)
    let builtPitched = false;
    if (h >= 7.5 && h <= 24.5 && isConvexCWRing(ring)) {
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

  return { walls, roofs, pitchedRoofs };
}

// Shared unit geometries for InstancedMesh (created once, never disposed per chunk)
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_HIP_ROOF = createUnitHippedRoofGeometry();
const UNIT_TRUNK = new THREE.CylinderGeometry(0.18, 0.3, 2.5, 6);
// Smooth low-poly organic spheres for lush anime-style fluffy tree canopies (no sharp jagged gems!)
const UNIT_CROWN_MAIN = new THREE.SphereGeometry(1.7, 10, 8);
const UNIT_CROWN_PUFF = new THREE.SphereGeometry(1.25, 9, 7);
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

export function buildChunkMesh(
  data: ChunkData,
  materials: WorldMaterials,
  exclusions: ExclusionZone[],
  globalWaterPolys: [number, number][][] = [],
  globalManifestRoads: { tier: RoadTier; pts: [number, number][] }[] = [],
): BuiltChunk {
  const group = new THREE.Group();
  const ownedGeoms: THREE.BufferGeometry[] = [];

  const isExcluded = (bx: number, bz: number): boolean => {
    for (const ex of exclusions) {
      const dx = bx - ex.x;
      const dz = bz - ex.z;
      if (dx * dx + dz * dz < ex.radius * ex.radius) return true;
    }
    return false;
  };

  // 1. Water is rendered globally in WorldManager (all 19 lakes + 22 rivers always visible, zero chunk pop-out!)
  // 2. Parks & green spaces: regular parks sit cleanly BELOW water (y=-0.115) so lakes inside parks
  //    (Weihe River, Dinosaur Park Lake, Fengxiang Lake / Nanhu) shimmer unobstructed;
  //    genuine small island parks inside water bodies stay above water (y=-0.055).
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
          if (wp.length >= 3 && pointInPoly2D(cx, cz, wp)) {
            isIsland = true;
            break;
          }
        }
      }
      if (isIsland) islandParks.push(pk.pts);
      else regularParks.push(pk.pts);
    }

    if (regularParks.length > 0) {
      const geom = buildPolygonsGeometry(regularParks, -0.115);
      if (geom) {
        ownedGeoms.push(geom);
        const mesh = new THREE.Mesh(geom, materials.park);
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    if (islandParks.length > 0) {
      const geom = buildPolygonsGeometry(islandParks, -0.055);
      if (geom) {
        ownedGeoms.push(geom);
        const mesh = new THREE.Mesh(geom, materials.park);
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
  for (const r of data.roads) {
    roadsByTier[r.tier].push({ pts: r.pts, width: r.width });
  }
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

  // 4A. Real OSM multi-vertex building polygons (merged extruded BufferGeometry — zero OBB clipping!)
  const colliderBoxes: BuildingTuple[] = [];
  const rawPolys = data.buildingPolys ?? [];
  const filteredPolys: BuildingPolyFeature[] = [];
  for (const bp of rawPolys) {
    if (isExcluded(bp.cx, bp.cz)) continue;
    filteredPolys.push(bp);
    // Compute lightweight collider tuple from polygon bbox for vehicle physics
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [px, pz] of bp.pts) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    colliderBoxes.push([
      (minX + maxX) * 0.5,
      (minZ + maxZ) * 0.5,
      Math.max(3, maxX - minX),
      Math.max(3, maxZ - minZ),
      bp.h,
      0,
      bp.s,
    ]);
  }

  if (filteredPolys.length > 0) {
    const { walls, roofs, pitchedRoofs } = buildExtrudedBuildingsGeometry(filteredPolys);
    if (walls) {
      ownedGeoms.push(walls);
      const wallMesh = new THREE.Mesh(walls, materials.buildingPolySide);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      group.add(wallMesh);
    }
    if (roofs) {
      ownedGeoms.push(roofs);
      const roofMesh = new THREE.Mesh(roofs, materials.buildingRoof);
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

  // 4B. Procedural SAT-verified zero-clipping infill buildings via InstancedMesh
  //     Mid-low-rise residential/industrial get pitched tile roofs (terracotta / slate / industrial blue);
  //     High-rises get crisp rooftop architectural penthouses & corridor-matched crown accents!
  const filteredBuildings: BuildingTuple[] = [];
  for (const b of data.buildings) {
    if (!isExcluded(b[0], b[1])) {
      filteredBuildings.push(b);
      colliderBoxes.push(b);
    }
  }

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
      const [bx, bz, bw, bd, bh, rotY, styleIdx] = filteredBuildings[i];
      dummy.position.set(bx, bh * 0.5 - 0.15, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      computeCorridorBuildingTint(bx, bz, bh, styleIdx, color);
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
        const ridgeAlongW = bw >= bd;
        const longSide = ridgeAlongW ? bw : bd;
        const shortSide = ridgeAlongW ? bd : bw;
        const isIndustrial = (bz <= -3650 || bx >= 2100) && bh <= 13.5;
        const roofH = isIndustrial
          ? Math.min(2.1, Math.max(1.1, shortSide * 0.11))
          : Math.min(3.6, Math.max(1.6, shortSide * 0.22));
        dummy.position.set(bx, bh - 0.16, bz);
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
    }

    if (capList.length > 0) {
      const caps = new THREE.InstancedMesh(UNIT_BOX, materials.buildingParapet, capList.length);
      caps.receiveShadow = true;
      for (let i = 0; i < capList.length; i++) {
        const [bx, bz, bw, bd, bh, rotY] = capList[i];
        const isTall = bh > 24.5;
        const capW = isTall ? bw * 0.44 : bw * 0.88;
        const capD = isTall ? bd * 0.44 : bd * 0.88;
        const capH = isTall ? 2.2 : 0.65;
        dummy.position.set(bx, bh - 0.15 + capH * 0.5, bz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(capW, capH, capD);
        dummy.updateMatrix();
        caps.setMatrixAt(i, dummy.matrix);
      }
      caps.instanceMatrix.needsUpdate = true;
      group.add(caps);
    }
  }

  const isInsideAnyWater = (px: number, pz: number): boolean => {
    for (const wp of globalWaterPolys) {
      if (wp.length >= 3 && pointInPoly2D(px, pz, wp)) return true;
    }
    return false;
  };

  // 5. Lush multi-lobe stylized trees (soft smooth crowns, never inside any road lane OR water body!)
  const treeCoords: [number, number, number][] = [];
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
      if (isInsideAnyWater(tx, tz)) continue;
      const scale = 0.88 + ((i * 37) % 10) * 0.05;
      treeCoords.push([tx, tz, scale]);
    }
  }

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
    return false;
  };

  for (const r of data.roads) {
    if (r.tier !== 'arterial' && r.tier !== 'secondary') continue;
    if (r.bridge) continue;
    if (r.pts.length < 2 || treeCoords.length >= 160) continue;
    const hw = r.width * 0.5 + 2.8;
    for (let i = 0; i < r.pts.length - 1 && treeCoords.length < 160; i++) {
      const [x1, z1] = r.pts[i];
      const [x2, z2] = r.pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 28) continue;
      const nx = -(z2 - z1) / len;
      const nz = (x2 - x1) / len;
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      const p1x = mx + nx * hw;
      const p1z = mz + nz * hw;
      const p2x = mx - nx * hw;
      const p2z = mz - nz * hw;
      // Avoid scattering generic chunk roadside trees inside bespoke landmark frontages (prevents duplicate trees!)
      const nearLandmark = (tx: number, tz: number) =>
        exclusions.some((ex) => (tx - ex.x) ** 2 + (tz - ex.z) ** 2 < (ex.radius * 0.72) ** 2);
      if (!isInsideAnyRoad(p1x, p1z, 1.4) && !isInsideAnyWater(p1x, p1z) && !nearLandmark(p1x, p1z)) {
        treeCoords.push([p1x, p1z, 0.96]);
      }
      if (!isInsideAnyRoad(p2x, p2z, 1.4) && !isInsideAnyWater(p2x, p2z) && !nearLandmark(p2x, p2z)) {
        treeCoords.push([p2x, p2z, 0.96]);
      }
    }
  }

  if (treeCoords.length > 0) {
    const n = treeCoords.length;
    const trunks = new THREE.InstancedMesh(UNIT_TRUNK, materials.treeTrunk, n);
    const crownBase = new THREE.InstancedMesh(UNIT_CROWN_MAIN, materials.treeFoliage, n);
    const crownTop = new THREE.InstancedMesh(UNIT_CROWN_PUFF, materials.treeFoliageHi, n * 2);
    crownBase.castShadow = true;
    crownTop.castShadow = true;
    const dummy = new THREE.Object3D();
    const c1 = new THREE.Color();
    const c2 = new THREE.Color();

    for (let i = 0; i < n; i++) {
      const [tx, tz, sc] = treeCoords[i];
      const rot = i * 1.37;
      dummy.position.set(tx, 1.15 * sc, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      // Main lower rounded canopy
      dummy.position.set(tx, 3.35 * sc, tz);
      dummy.scale.set(sc * 1.12, sc * 0.92, sc * 1.12);
      dummy.updateMatrix();
      crownBase.setMatrixAt(i, dummy.matrix);

      // Two overlapping sunlit upper puffs for organic anime silhouette
      dummy.position.set(tx + Math.cos(rot) * 0.65 * sc, 4.3 * sc, tz + Math.sin(rot) * 0.65 * sc);
      dummy.scale.set(sc * 1.0, sc * 0.92, sc * 1.0);
      dummy.updateMatrix();
      crownTop.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(tx - Math.cos(rot) * 0.72 * sc, 3.85 * sc, tz - Math.sin(rot) * 0.72 * sc);
      dummy.scale.set(sc * 0.88, sc * 0.82, sc * 0.88);
      dummy.updateMatrix();
      crownTop.setMatrixAt(i * 2 + 1, dummy.matrix);

      c1.setHex(i % 3 === 0 ? 0x4b9e56 : i % 3 === 1 ? 0x5aa85f : 0x43914f);
      c2.setHex(i % 3 === 0 ? 0x73c46c : i % 3 === 1 ? 0x82cf75 : 0x67b863);
      crownBase.setColorAt(i, c1);
      crownTop.setColorAt(i * 2, c2);
      crownTop.setColorAt(i * 2 + 1, c2);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crownBase.instanceMatrix.needsUpdate = true;
    crownTop.instanceMatrix.needsUpdate = true;
    if (crownBase.instanceColor) crownBase.instanceColor.needsUpdate = true;
    if (crownTop.instanceColor) crownTop.instanceColor.needsUpdate = true;
    group.add(trunks, crownBase, crownTop);
  }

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
        const lx = x1 + dx * t + nx * side * hw;
        const lz = z1 + dz * t + nz * side * hw;
        const inLandmarkCore = exclusions.some((ex) => (lx - ex.x) ** 2 + (lz - ex.z) ** 2 < (ex.radius * 0.72) ** 2);
        const nearIntersection = intersectionCenters.some(([ix, iz]) => (lx - ix) ** 2 + (lz - iz) ** 2 < 20 * 20);
        if (!isInsideAnyRoad(lx, lz, 1.2) && !isInsideAnyWater(lx, lz) && !inLandmarkCore && !nearIntersection) {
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
    const dummy = new THREE.Object3D();

    for (let i = 0; i < n; i++) {
      const [lx, lz, lyaw] = lampCoords[i];
      // Perpendicular vector across road width: right = (cos(yaw), 0, -sin(yaw))
      const rx = Math.cos(lyaw);
      const rz = -Math.sin(lyaw);

      dummy.position.set(lx, 4.1, lz);
      dummy.rotation.set(0, lyaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      // Sleek decorative lower plinth collar (matching Zhucheng Y-lamp bases!)
      dummy.position.set(lx, 0.68, lz);
      dummy.updateMatrix();
      bases.setMatrixAt(i, dummy.matrix);

      // Twin symmetric upward-swept V-arms forming the iconic Zhucheng Y-lamp crown!
      for (let side = 0; side < 2; side++) {
        const sgn = side === 0 ? 1 : -1;
        const idx = i * 2 + side;
        dummy.position.set(lx + rx * sgn * 0.92, 8.58, lz + rz * sgn * 0.92);
        dummy.rotation.set(0, lyaw, sgn * -1.16);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        arms.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(lx + rx * sgn * 1.98, 9.02, lz + rz * sgn * 1.98);
        dummy.rotation.set(0, lyaw, sgn * -0.18);
        dummy.updateMatrix();
        heads.setMatrixAt(idx, dummy.matrix);
      }

      // Soft warm ground light pool beneath street lamp (visible at dusk & night)
      dummy.position.set(lx, 0.056, lz);
      dummy.rotation.set(0, 0, 0);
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
    buildings: colliderBoxes,
    roads: data.roads,
    dispose() {
      for (const g of ownedGeoms) g.dispose();
    },
  };
}
