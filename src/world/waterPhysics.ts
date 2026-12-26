import { RoadTier, WorldManifest } from '../types/world';
import { isCangwanCustomWaterPoly, terrainField } from './terrain';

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

  // Phase 7: Heping North St Weihe Arch Bridge (matching src/landmarks/zhuchengMuseum.ts)
  private readonly hepingBridgeCx = -564.9;
  private readonly hepingBridgeCz = -2384.4;
  private readonly hepingBridgeCos: number;
  private readonly hepingBridgeSin: number;

  // Phase 7: Renmin West Rd Fuqi River Bridge (matching src/landmarks/daguanyuan.ts)
  private readonly fuqiBridgeCx = -1016.0;
  private readonly fuqiBridgeCz = 523.9;
  private readonly fuqiBridgeCos: number;
  private readonly fuqiBridgeSin: number;

  readonly waterSurfaceY = -0.086;

  constructor(
    manifest: WorldManifest,
    isOnLoadedRoad: (x: number, z: number, margin?: number) => boolean,
  ) {
    this.isOnLoadedRoad = isOnLoadedRoad;

    for (const wp of manifest.minimap.waterPolys) {
      if (wp.length < 3) continue;
      // Keep Cangwan Lake (#7) liquid in physics, but skip legacy #8 "音乐喷泉" inside Cangwan's East Park Lawn
      let cx = 0;
      let cz = 0;
      for (const [px, pz] of wp) {
        cx += px;
        cz += pz;
      }
      cx /= wp.length;
      cz /= wp.length;
      if (cx > -195 && cx < -165 && cz > 825 && cz < 895) continue;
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

    const hepingRot = -Math.atan2(354.7, 205.6);
    this.hepingBridgeCos = Math.cos(hepingRot);
    this.hepingBridgeSin = Math.sin(hepingRot);

    const fuqiRot = -Math.atan2(6.5, 180.0);
    this.fuqiBridgeCos = Math.cos(fuqiRot);
    this.fuqiBridgeSin = Math.sin(fuqiRot);
  }

  private isOnSolidLandmarkOrBridge(x: number, z: number): boolean {
    // 0. All registered cross-river bridges in terrainField (Weihe, Heping, Fuqi, Nanhu, West Ring, Lishan, etc.)
    if (terrainField.isOnBridge(x, z)) return true;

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

    // 1B. Phase 7: Heping North St Multi-Span Weihe Arch Bridge (zhuchengMuseum.ts)
    const hdx = x - this.hepingBridgeCx;
    const hdz = z - this.hepingBridgeCz;
    if (hdx * hdx + hdz * hdz < 230 * 230) {
      const hlx = hdx * this.hepingBridgeCos - hdz * this.hepingBridgeSin;
      const hlz = hdx * this.hepingBridgeSin + hdz * this.hepingBridgeCos;
      if (Math.abs(hlx) <= 212 && Math.abs(hlz) <= 20.5) {
        return true;
      }
    }

    // 1C. Phase 7: Renmin West Rd Fuqi River Bridge (daguanyuan.ts)
    const qdx = x - this.fuqiBridgeCx;
    const qdz = z - this.fuqiBridgeCz;
    if (qdx * qdx + qdz * qdz < 110 * 110) {
      const qlx = qdx * this.fuqiBridgeCos - qdz * this.fuqiBridgeSin;
      const qlz = qdx * this.fuqiBridgeSin + qdz * this.fuqiBridgeCos;
      if (Math.abs(qlx) <= 95 && Math.abs(qlz) <= 18.0) {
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

    // 3. Fengxiang Lakeside granite plaza & lakeside hillside boardwalk + viewing pavilion deck
    const fdx = x - this.fengxiangX;
    const fdz = z - this.fengxiangZ;
    if (fdx * fdx + fdz * fdz < 250 * 250) {
      const flx = fdx * this.fengxiangCos - fdz * this.fengxiangSin;
      const flz = fdx * this.fengxiangSin + fdz * this.fengxiangCos;
      // Entrance plaza solid
      if (flx >= -42 && flx <= 26 && flz >= -40 && flz <= 40) return true;
      // Hillside timber boardwalk & pavilion deck over Fengxiang Lake shore
      if (flx >= -234 && flx <= -42 && Math.abs(flz - -14) <= 7.5) return true;
      if ((flx + 222) ** 2 + (flz + 14) ** 2 <= 10.2 * 10.2) return true;
    }

    // 4. Phase 8: Cangwan Park Hexagonal Yangyue Pavilion, 4 Steps, Nine-Turn Marble Bridge, West Boardwalk & Curved Terraces
    if (x >= -322 && x <= -248 && z >= 780 && z <= 862) {
      // Yangyue Hexagonal Water Pavilion terrace (-276.6, 827.9, R_DECK = 5.48m + margin)
      if ((x + 276.6) ** 2 + (z - 827.9) ** 2 <= 6.2 * 6.2) return true;
      // Exact 4 steps + 3-segment Nine-Turn Carved Marble Bridge polyline
      const bPts: [number, number][] = [
        [-272.6, 830.5],
        [-264.0, 836.0],
        [-267.0, 845.0],
        [-261.5, 853.5],
      ];
      if (distToPolylineWithDir(x, z, bPts, 2.2 * 2.2).hit) return true;
      // Continuous west cantilevered concrete boardwalk & polygonal busker viewing terrace prow
      if (x >= -320.2 && x <= -309.0 && z >= 785.5 && z <= 852.5) return true;
      if (x >= -316.0 && x <= -304.6 && z >= 804.0 && z <= 826.0) return true;
      // NE & East curved 4-step granite amphitheater shoreline terraces
      if ((x + 265.8) ** 2 + (z - 796.2) ** 2 <= 5.2 * 5.2) return true;
      if ((x + 261.8) ** 2 + (z - 821.5) ** 2 <= 5.2 * 5.2) return true;
    }

    // 5. Genuine small landscaped islands inside Dinosaur Park Lake (chunk_-2_-2 & chunk_-2_-1)
    if ((x + 1734.2) ** 2 + (z + 1302.4) ** 2 <= 24 * 24) return true;
    if ((x + 1506.9) ** 2 + (z + 991.7) ** 2 <= 23 * 23) return true;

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

    const localWaterY = terrainField.getWaterSurfaceY(x, z);

    if (!inWaterBody) {
      return { inWater: false, waterSurfaceY: localWaterY, flowX: 0, flowZ: 0 };
    }

    // Bridges, roads crossing water, and landscaped peninsulas keep the car solidly supported!
    if (this.isOnSolidLandmarkOrBridge(x, z) || this.isOnAnyRoadOrBridge(x, z)) {
      return { inWater: false, waterSurfaceY: localWaterY, flowX: 0, flowZ: 0 };
    }

    void isCangwanCustomWaterPoly;
    return { inWater: true, waterSurfaceY: localWaterY, flowX, flowZ };
  }
}
