import { RoadTier, WorldManifest } from '../types/world';

export interface WaterSample {
  inWater: boolean;
  waterSurfaceY: number;
  flowX: number;
  flowZ: number;
}

interface BBox2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface PolyEntry {
  pts: [number, number][];
  box: BBox2D;
}

interface RiverEntry {
  pts: [number, number][];
  halfWidth: number;
  box: BBox2D;
}

interface RoadFallbackEntry {
  pts: [number, number][];
  halfWidth: number;
  box: BBox2D;
}

const FALLBACK_ROAD_HALF_WIDTH: Record<RoadTier, number> = {
  arterial: 9.2,
  secondary: 7.0,
  collector: 5.5,
  local: 4.2,
};

function computeBBox(pts: [number, number][], pad = 0): BBox2D {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0];
    const z = pts[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
}

function pointInPoly2D(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distToPolylineWithDir(
  x: number,
  z: number,
  pts: [number, number][],
  maxDistSq: number,
): { hit: boolean; dirX: number; dirZ: number } {
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const vx = bx - ax;
    const vz = bz - az;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 0.01) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq));
    const px = ax + vx * t;
    const pz = az + vz * t;
    const dx = x - px;
    const dz = z - pz;
    if (dx * dx + dz * dz <= maxDistSq) {
      const len = Math.sqrt(lenSq);
      return { hit: true, dirX: vx / len, dirZ: vz / len };
    }
  }
  return { hit: false, dirX: 0, dirZ: 0 };
}

/**
 * Fast AABB-accelerated water & bridge surface classifier for Zhucheng 3D.
 * Distinguishes open rivers/lakes (19 water polygons + 22 linear rivers) from solid land,
 * bridges (Weihe Bridge + all OSM road crossings), and scenic peninsulas (Weihe Park peninsula).
 */
export class WaterPhysicsMap {
  private readonly polys: PolyEntry[] = [];
  private readonly rivers: RiverEntry[] = [];
  private readonly fallbackRoads: RoadFallbackEntry[] = [];
  private readonly isOnLoadedRoad: (x: number, z: number, margin?: number) => boolean;

  // Weihe Bridge oriented deck constants (matching src/landmarks/weiheBridge.ts exactly!)
  private readonly weiheBridgeCx = 460.8;
  private readonly weiheBridgeCz = -3518.8;
  private readonly weiheBridgeCos: number;
  private readonly weiheBridgeSin: number;
  private readonly weiheBridgeHalfLen = 191.0;
  private readonly weiheBridgeHalfW = 15.8;

  // Weihe Park circular peninsula & causeway (matching src/landmarks/weihePark.ts exactly!)
  private readonly weiheParkCenterX: number;
  private readonly weiheParkCenterZ: number;
  private readonly weiheParkRadiusSq = 119.5 * 119.5;
  private readonly causewayCx: number;
  private readonly causewayCz: number;
  private readonly causewayCos = Math.cos(0.28);
  private readonly causewaySin = Math.sin(0.28);

  // Fengxiang Lakeside boardwalk deck over bay
  private readonly fengxiangX: number;
  private readonly fengxiangZ: number;
  private readonly fengxiangCos: number;
  private readonly fengxiangSin: number;

  readonly waterSurfaceY = -0.086;

  constructor(
    manifest: WorldManifest,
    isOnLoadedRoad: (x: number, z: number, margin?: number) => boolean,
  ) {
    this.isOnLoadedRoad = isOnLoadedRoad;

    for (const wp of manifest.minimap.waterPolys) {
      if (wp.length < 3) continue;
      this.polys.push({ pts: wp, box: computeBBox(wp, 0.5) });
    }
    for (const r of manifest.minimap.rivers) {
      if (r.pts.length < 2) continue;
      const hw = r.width * 0.5;
      this.rivers.push({ pts: r.pts, halfWidth: hw, box: computeBBox(r.pts, hw + 1.0) });
    }
    for (const mr of manifest.minimap.roads) {
      if (mr.pts.length < 2) continue;
      const hw = FALLBACK_ROAD_HALF_WIDTH[mr.tier] ?? 6.5;
      this.fallbackRoads.push({ pts: mr.pts, halfWidth: hw, box: computeBBox(mr.pts, hw + 1.0) });
    }

    const bridgeRot = Math.atan2(-20.97, 355.85);
    this.weiheBridgeCos = Math.cos(bridgeRot);
    this.weiheBridgeSin = Math.sin(bridgeRot);

    const wpAnchor = manifest.anchors.find((a) => a.id === 'weihe_park');
    this.weiheParkCenterX = (wpAnchor?.x ?? -31.52) + 6;
    this.weiheParkCenterZ = (wpAnchor?.z ?? -2881.68) - 6;
    this.causewayCx = (wpAnchor?.x ?? -31.52) - 125;
    this.causewayCz = (wpAnchor?.z ?? -2881.68) - 22;

    const fxAnchor = manifest.anchors.find((a) => a.id === 'fengxiang_lakeside');
    this.fengxiangX = fxAnchor?.x ?? 1202.29;
    this.fengxiangZ = fxAnchor?.z ?? 2566.06;
    const fxRot = fxAnchor ? Math.atan2(fxAnchor.spawn.x - fxAnchor.x, fxAnchor.spawn.z - fxAnchor.z) : 0;
    this.fengxiangCos = Math.cos(fxRot);
    this.fengxiangSin = Math.sin(fxRot);
  }

  private isOnSolidLandmarkOrBridge(x: number, z: number): boolean {
    // 1. Weihe Bridge dual-carriageway deck (keeps driving across North Ring Road rock-solid!)
    const bdx = x - this.weiheBridgeCx;
    const bdz = z - this.weiheBridgeCz;
    if (bdx * bdx + bdz * bdz < 210 * 210) {
      // Three.js rotationY(rot): localX = dx*cos - dz*sin, localZ = dx*sin + dz*cos
      const lx = bdx * this.weiheBridgeCos - bdz * this.weiheBridgeSin;
      const lz = bdx * this.weiheBridgeSin + bdz * this.weiheBridgeCos;
      if (Math.abs(lx) <= this.weiheBridgeHalfLen && Math.abs(lz) <= this.weiheBridgeHalfW) {
        return true;
      }
    }

    // 2. Weihe Park stone-revetted circular peninsula & land causeway inside Weihe River polygon
    const pdx = x - this.weiheParkCenterX;
    const pdz = z - this.weiheParkCenterZ;
    if (pdx * pdx + pdz * pdz <= this.weiheParkRadiusSq) {
      return true;
    }
    const cdx = x - this.causewayCx;
    const cdz = z - this.causewayCz;
    if (cdx * cdx + cdz * cdz < 75 * 75) {
      const clx = cdx * this.causewayCos - cdz * this.causewaySin;
      const clz = cdx * this.causewaySin + cdz * this.causewayCos;
      if (Math.abs(clx) <= 56 && Math.abs(clz) <= 18) {
        return true;
      }
    }

    // 3. Fengxiang Lakeside granite plaza & main boardwalk deck (keeping the bay water itself liquid!)
    const fdx = x - this.fengxiangX;
    const fdz = z - this.fengxiangZ;
    if (fdx * fdx + fdz * fdz < 245 * 245) {
      const flx = fdx * this.fengxiangCos - fdz * this.fengxiangSin;
      const flz = fdx * this.fengxiangSin + fdz * this.fengxiangCos;
      // Entrance plaza solid
      if (flx >= -42 && flx <= 26 && flz >= -40 && flz <= 40) return true;
      // North/south granite curbs flanking bay & timber boardwalk strip (width ~7m)
      if (flx >= -236 && flx <= -54 && Math.abs(flz - -14) >= 22 && Math.abs(flz - -14) <= 27) return true;
    }

    return false;
  }

  private isOnAnyRoadOrBridge(x: number, z: number): boolean {
    if (this.isOnLoadedRoad(x, z, 0.75)) return true;

    // Fallback against manifest major roads if a chunk is still streaming in at 1000 km/h
    for (let i = 0; i < this.fallbackRoads.length; i++) {
      const r = this.fallbackRoads[i];
      const b = r.box;
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      if (distToPolylineWithDir(x, z, r.pts, r.halfWidth * r.halfWidth).hit) {
        return true;
      }
    }
    return false;
  }

  /** Fast check if (x, z) is open liquid water (river/lake) rather than solid ground, road, or bridge */
  sample(x: number, z: number): WaterSample {
    // Quick rejection: check if inside any water polygon or linear river ribbon first
    let inWaterBody = false;
    let flowX = 0.0;
    let flowZ = 0.0;

    for (let i = 0; i < this.rivers.length; i++) {
      const r = this.rivers[i];
      const b = r.box;
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      const res = distToPolylineWithDir(x, z, r.pts, r.halfWidth * r.halfWidth);
      if (res.hit) {
        inWaterBody = true;
        flowX = res.dirX * 1.15;
        flowZ = res.dirZ * 1.15;
        break;
      }
    }

    if (!inWaterBody) {
      for (let i = 0; i < this.polys.length; i++) {
        const p = this.polys[i];
        const b = p.box;
        if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
        if (pointInPoly2D(x, z, p.pts)) {
          inWaterBody = true;
          // Gentle natural wind-driven lake/river drift
          flowX = 0.35;
          flowZ = -0.45;
          break;
        }
      }
    }

    // Also make Fengxiang Lakeside's sculpted inlet bay liquid water!
    if (!inWaterBody) {
      const fdx = x - this.fengxiangX;
      const fdz = z - this.fengxiangZ;
      if (fdx * fdx + fdz * fdz < 245 * 245) {
        const flx = fdx * this.fengxiangCos - fdz * this.fengxiangSin;
        const flz = fdx * this.fengxiangSin + fdz * this.fengxiangCos;
        if (flx >= -236 && flx <= -56 && flz >= -36 && flz <= 8) {
          inWaterBody = true;
          flowX = -0.3;
          flowZ = 0.1;
        }
      }
    }

    if (!inWaterBody) {
      return { inWater: false, waterSurfaceY: this.waterSurfaceY, flowX: 0, flowZ: 0 };
    }

    // Bridges, roads crossing water, and landscaped peninsulas keep the car solidly supported!
    if (this.isOnSolidLandmarkOrBridge(x, z) || this.isOnAnyRoadOrBridge(x, z)) {
      return { inWater: false, waterSurfaceY: this.waterSurfaceY, flowX: 0, flowZ: 0 };
    }

    return { inWater: true, waterSurfaceY: this.waterSurfaceY, flowX, flowZ };
  }
}
