import * as THREE from 'three';
import { BuildingTuple } from '../types/world';
import { WorldManager } from '../world/worldManager';
import { terrainField } from '../world/terrain';
import { GroundHit, HorizontalResolveResult, IWorldCollision, LedgeHit, WallHit } from './types';

interface CachedMeshCollider {
  mesh: THREE.Mesh;
  box: THREE.Box3;
  height: number;
  meshName: string;
}

interface CachedInstanceCollider {
  mesh: THREE.InstancedMesh;
  instanceIndex: number;
  box: THREE.Box3;
  worldMatrix: THREE.Matrix4;
  height: number;
  meshName: string;
}

interface CachedBuildingOBB {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  baseY: number;
  topY: number;
  cos: number;
  sin: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const MAX_WALKABLE_SLOPE_RAD = (50 * Math.PI) / 180;
const MIN_WALKABLE_NORMAL_Y = Math.cos(MAX_WALKABLE_SLOPE_RAD); // ~0.6428
const MAX_CLIMB_ABS_NORMAL_Y = 0.48;
const REFRESH_RADIUS = 65;
const INTERIOR_REFRESH_RADIUS = 120;
const REFRESH_MOVE_SQ = 16 * 16;
const REFRESH_INTERVAL_MS = 1500;
const EMPTY_GEOMETRY = new THREE.BufferGeometry();

const HORIZ_RAY_DIRS: readonly [number, number][] = [
  [1, 0],
  [Math.SQRT1_2, Math.SQRT1_2],
  [0, 1],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [-1, 0],
  [-Math.SQRT1_2, -Math.SQRT1_2],
  [0, -1],
  [Math.SQRT1_2, -Math.SQRT1_2],
];

const GROUND_SAMPLE_OFFSETS: readonly [number, number][] = [
  [0, 0],
  [Math.SQRT1_2, Math.SQRT1_2],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
  [-Math.SQRT1_2, -Math.SQRT1_2],
];

function isNonSolidMaterial(material: THREE.Material | THREE.Material[]): boolean {
  const isTransparentDecal = (m: THREE.Material): boolean =>
    m.transparent === true && m.opacity < 0.45 && m.depthWrite === false;
  if (Array.isArray(material)) {
    return material.length > 0 && material.every(isTransparentDecal);
  }
  return isTransparentDecal(material);
}

/**
 * High-performance local-region 3D world collision, walkable surface detection,
 * wall climbing / ledge mantling probes, and camera spring-arm raycaster.
 *
 * Works seamlessly across:
 * - All 14 handcrafted Zhucheng landmarks (city walls, ramps, terraces, bridges, stairs, roofs)
 * - All 6,002+ OSM & procedural city buildings (analytic OBB walls + walkable rooftops)
 * - Additive exterior stairs/ramps/bridges (`additiveWalkablesRoot`)
 * - Isolated enterable building interiors (`setInteriorOverride`)
 */
export class WorldCollisionEngine implements IWorldCollision {
  private readonly world: WorldManager;
  private readonly additiveWalkablesRoot: THREE.Object3D;
  private interiorOverrideRoot: THREE.Object3D | null = null;

  private readonly cachedMeshes: CachedMeshCollider[] = [];
  private readonly cachedInstances: CachedInstanceCollider[] = [];
  private readonly cachedBuildings: CachedBuildingOBB[] = [];

  private lastRefreshX = Number.NaN;
  private lastRefreshY = 0;
  private lastRefreshZ = Number.NaN;
  private lastRefreshTime = 0;
  private lastChunkCount = -1;
  private cacheDirty = true;

  // Scratch objects to keep per-frame allocations near zero
  private readonly raycaster = new THREE.Raycaster();
  private readonly scratchMesh = new THREE.Mesh(EMPTY_GEOMETRY);
  private readonly hitList: THREE.Intersection[] = [];
  private readonly focusBox = new THREE.Box3();
  private readonly tmpBox = new THREE.Box3();
  private readonly tmpSize = new THREE.Vector3();
  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly tmpInstMat4 = new THREE.Matrix4();
  private readonly tmpNormalMatrix = new THREE.Matrix3();
  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpOrigin = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpObbPoint = new THREE.Vector3();
  private readonly tmpObbNormal = new THREE.Vector3();

  constructor(world: WorldManager, additiveWalkablesRoot: THREE.Object3D) {
    this.world = world;
    this.additiveWalkablesRoot = additiveWalkablesRoot;
    this.scratchMesh.matrixAutoUpdate = false;
  }

  /** Force next focus update or query to rebuild the local spatial cache */
  invalidateCache(): void {
    this.cacheDirty = true;
  }

  /** Returns true when colliding strictly against an isolated interior scene root */
  isInteriorOverrideActive(): boolean {
    return this.interiorOverrideRoot !== null;
  }

  setInteriorOverride(root: THREE.Object3D | null): void {
    if (this.interiorOverrideRoot === root) return;
    this.interiorOverrideRoot = root;
    this.cachedMeshes.length = 0;
    this.cachedInstances.length = 0;
    this.cachedBuildings.length = 0;
    this.scratchMesh.geometry = EMPTY_GEOMETRY;
    this.cacheDirty = true;
  }

  updateFocus(x: number, y: number, z: number, force = false): void {
    const now = performance.now();
    const isInterior = this.interiorOverrideRoot !== null;
    const chunkCount = isInterior ? -1 : this.world.getLoadedChunkCount();

    const movedFar =
      Number.isNaN(this.lastRefreshX) ||
      (x - this.lastRefreshX) * (x - this.lastRefreshX) +
        (z - this.lastRefreshZ) * (z - this.lastRefreshZ) >
        REFRESH_MOVE_SQ ||
      Math.abs(y - this.lastRefreshY) > 22;

    const chunksStreamed =
      !isInterior &&
      ((chunkCount !== this.lastChunkCount && now - this.lastRefreshTime >= 250) ||
        now - this.lastRefreshTime >= REFRESH_INTERVAL_MS);

    if (!force && !this.cacheDirty && !movedFar && !chunksStreamed) {
      return;
    }

    this.refreshCache(x, y, z, now, chunkCount);
  }

  private ensureCacheReady(x: number, y: number, z: number): void {
    if (this.cacheDirty || Number.isNaN(this.lastRefreshX)) {
      this.updateFocus(x, y, z, true);
    }
  }

  private refreshCache(cx: number, cy: number, cz: number, now: number, chunkCount: number): void {
    this.lastRefreshX = cx;
    this.lastRefreshY = cy;
    this.lastRefreshZ = cz;
    this.lastRefreshTime = now;
    this.lastChunkCount = chunkCount;
    this.cacheDirty = false;

    this.cachedMeshes.length = 0;
    this.cachedInstances.length = 0;
    this.cachedBuildings.length = 0;
    this.scratchMesh.geometry = EMPTY_GEOMETRY;

    const isInterior = this.interiorOverrideRoot !== null;
    const rad = isInterior ? INTERIOR_REFRESH_RADIUS : REFRESH_RADIUS;
    this.focusBox.min.set(cx - rad, cy - 45, cz - rad);
    this.focusBox.max.set(cx + rad, cy + 95, cz + rad);

    if (isInterior && this.interiorOverrideRoot) {
      this.interiorOverrideRoot.updateMatrixWorld(true);
      this.collectFromObject(this.interiorOverrideRoot, true);
      return;
    }

    this.world.root.updateMatrixWorld(false);
    this.additiveWalkablesRoot.updateMatrixWorld(true);

    this.collectFromObject(this.world.root, false);
    this.collectFromObject(this.additiveWalkablesRoot, false);

    // Cache nearby OSM / procedural city buildings as analytic OBBs
    const nearby: BuildingTuple[] = this.world.getNearbyBuildings(cx, cz, REFRESH_RADIUS);
    for (let i = 0; i < nearby.length; i++) {
      const [bx, bz, bw, bd, bh, rotY] = nearby[i];
      if (bw <= 0.1 || bd <= 0.1 || bh <= 0.1) continue;
      const hw = bw * 0.5;
      const hd = bd * 0.5;
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const extX = Math.abs(cos) * hw + Math.abs(sin) * hd;
      const extZ = Math.abs(sin) * hw + Math.abs(cos) * hd;
      const terrainY = terrainField.getHeight(bx, bz);
      this.cachedBuildings.push({
        cx: bx,
        cz: bz,
        hw,
        hd,
        baseY: terrainY - 4.2,
        topY: terrainY + bh,
        cos,
        sin,
        minX: bx - extX,
        maxX: bx + extX,
        minZ: bz - extZ,
        maxZ: bz + extZ,
      });
    }
  }

  private collectFromObject(obj: THREE.Object3D, isInterior: boolean): void {
    if (!obj.visible) return;
    if (obj.userData?.nonCollidable === true || obj.userData?.isPortalMarker === true) return;

    const name = obj.name;
    if (
      name === 'global_water_polys' ||
      name === 'global_water_rivers' ||
      name === 'skadi_dem_terrain' ||
      name.startsWith('global_water') ||
      name.startsWith('chunk_terrain') ||
      name.startsWith('chunk_parks')
    ) {
      return;
    }

    const maybeMesh = obj as THREE.Mesh;
    if (maybeMesh.isMesh && maybeMesh.geometry && maybeMesh.material) {
      this.tryAddMeshCollider(maybeMesh, isInterior);
    }

    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      this.collectFromObject(children[i], isInterior);
    }
  }

  private tryAddMeshCollider(mesh: THREE.Mesh, isInterior: boolean): void {
    const geom = mesh.geometry;
    const posAttr = geom.getAttribute('position');
    if (!posAttr || posAttr.count === 0) return;
    if (isNonSolidMaterial(mesh.material)) return;

    if (!geom.boundingBox) {
      geom.computeBoundingBox();
    }
    const localBox = geom.boundingBox;
    if (!localBox || localBox.isEmpty()) return;

    const maybeInst = mesh as THREE.InstancedMesh;
    if (maybeInst.isInstancedMesh) {
      this.tryAddInstancedCollider(maybeInst, localBox, isInterior);
      return;
    }

    this.tmpBox.copy(localBox).applyMatrix4(mesh.matrixWorld);
    if (!this.tmpBox.intersectsBox(this.focusBox)) return;

    this.tmpBox.getSize(this.tmpSize);
    const maxDim = Math.max(this.tmpSize.x, this.tmpSize.y, this.tmpSize.z);
    if (maxDim < 0.22) return;

    if (!isInterior) {
      const cx = (this.tmpBox.min.x + this.tmpBox.max.x) * 0.5;
      const cz = (this.tmpBox.min.z + this.tmpBox.max.z) * 0.5;
      const refY = terrainField.getHeight(cx, cz);
      const relMaxY = this.tmpBox.max.y - refY;
      const relMinY = this.tmpBox.min.y - refY;
      // Skip flat base ground plane (rel y=-0.16) and submerged regular parks (rel y=-0.115) so open water stays swimmable
      if (this.tmpSize.y < 0.05 && relMaxY <= -0.105) return;
      // Skip flat painted road markings / ground decals above asphalt while preserving stair tread caps
      if (this.tmpSize.y < 0.035 && relMaxY < 0.09 && relMinY > 0.042) return;
    }

    this.cachedMeshes.push({
      mesh,
      box: this.tmpBox.clone(),
      height: this.tmpSize.y,
      meshName: mesh.name || 'mesh',
    });
  }

  private tryAddInstancedCollider(
    inst: THREE.InstancedMesh,
    localBox: THREE.Box3,
    isInterior: boolean,
  ): void {
    const count = inst.count;
    if (count <= 0) return;

    if (!inst.boundingBox) {
      inst.computeBoundingBox();
    }
    if (inst.boundingBox && !inst.boundingBox.isEmpty()) {
      this.tmpBox.copy(inst.boundingBox).applyMatrix4(inst.matrixWorld);
      if (!this.tmpBox.intersectsBox(this.focusBox)) return;

      this.tmpBox.getSize(this.tmpSize);
      if (!isInterior) {
        const cx = (this.tmpBox.min.x + this.tmpBox.max.x) * 0.5;
        const cz = (this.tmpBox.min.z + this.tmpBox.max.z) * 0.5;
        const refY = terrainField.getHeight(cx, cz);
        const relMaxY = this.tmpBox.max.y - refY;
        // Skip high-count flat road markings, zebra stripes, and ground glow decals
        if (this.tmpSize.y < 0.06 && relMaxY < 0.12) return;
        if (this.tmpSize.y < 0.05 && relMaxY <= -0.105) return;
      }

      // Small localized InstancedMesh (e.g. a few bollards/pillars) can be raycast directly
      if (count <= 10 && this.tmpSize.x <= 60 && this.tmpSize.z <= 60) {
        const maxDim = Math.max(this.tmpSize.x, this.tmpSize.y, this.tmpSize.z);
        if (maxDim < 0.22) return;
        this.cachedMeshes.push({
          mesh: inst,
          box: this.tmpBox.clone(),
          height: this.tmpSize.y,
          meshName: inst.name || 'instanced_mesh',
        });
        return;
      }
    }

    // Large or wide-span InstancedMesh: extract ONLY instances overlapping focusBox with tight per-instance AABBs!
    const instName = inst.name || 'instanced';
    for (let i = 0; i < count; i++) {
      inst.getMatrixAt(i, this.tmpInstMat4);
      this.tmpMat4.multiplyMatrices(inst.matrixWorld, this.tmpInstMat4);
      this.tmpBox.copy(localBox).applyMatrix4(this.tmpMat4);
      if (!this.tmpBox.intersectsBox(this.focusBox)) continue;

      this.tmpBox.getSize(this.tmpSize);
      const maxDim = Math.max(this.tmpSize.x, this.tmpSize.y, this.tmpSize.z);
      if (maxDim < 0.22) continue;

      if (!isInterior) {
        const cx = (this.tmpBox.min.x + this.tmpBox.max.x) * 0.5;
        const cz = (this.tmpBox.min.z + this.tmpBox.max.z) * 0.5;
        const refY = terrainField.getHeight(cx, cz);
        const relMaxY = this.tmpBox.max.y - refY;
        if (this.tmpSize.y < 0.06 && relMaxY < 0.12) continue;
        if (this.tmpSize.y < 0.05 && relMaxY <= -0.105) continue;
      }

      this.cachedInstances.push({
        mesh: inst,
        instanceIndex: i,
        box: this.tmpBox.clone(),
        worldMatrix: this.tmpMat4.clone(),
        height: this.tmpSize.y,
        meshName: instName,
      });
    }
  }

  /** Fast raycast against cached meshes & extracted instanced items using segment AABB + Box3 pre-rejection */
  private raycastCachedMeshes(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    onHit: (distance: number, point: THREE.Vector3, normal: THREE.Vector3, meshName: string) => void,
  ): void {
    const endX = origin.x + dir.x * maxDist;
    const endY = origin.y + dir.y * maxDist;
    const endZ = origin.z + dir.z * maxDist;
    const segMinX = Math.min(origin.x, endX) - 0.02;
    const segMaxX = Math.max(origin.x, endX) + 0.02;
    const segMinY = Math.min(origin.y, endY) - 0.02;
    const segMaxY = Math.max(origin.y, endY) + 0.02;
    const segMinZ = Math.min(origin.z, endZ) - 0.02;
    const segMaxZ = Math.max(origin.z, endZ) + 0.02;

    this.raycaster.ray.origin.copy(origin);
    this.raycaster.ray.direction.copy(dir);
    this.raycaster.near = 0;
    this.raycaster.far = maxDist;

    // 1. Standard cached meshes
    for (let i = 0; i < this.cachedMeshes.length; i++) {
      const entry = this.cachedMeshes[i];
      const b = entry.box;
      if (
        b.max.x < segMinX ||
        b.min.x > segMaxX ||
        b.max.y < segMinY ||
        b.min.y > segMaxY ||
        b.max.z < segMinZ ||
        b.min.z > segMaxZ
      ) {
        continue;
      }
      if (!this.raycaster.ray.intersectsBox(b)) continue;

      this.hitList.length = 0;
      this.raycaster.intersectObject(entry.mesh, false, this.hitList);
      for (let h = 0; h < this.hitList.length; h++) {
        const hit = this.hitList[h];
        if (hit.distance > maxDist) continue;
        this.computeHitWorldNormal(entry.mesh, hit, dir, this.tmpNormal);
        onHit(hit.distance, hit.point, this.tmpNormal, entry.meshName);
      }
    }

    // 2. Extracted per-instance colliders from large InstancedMeshes
    for (let i = 0; i < this.cachedInstances.length; i++) {
      const inst = this.cachedInstances[i];
      const b = inst.box;
      if (
        b.max.x < segMinX ||
        b.min.x > segMaxX ||
        b.max.y < segMinY ||
        b.min.y > segMaxY ||
        b.max.z < segMinZ ||
        b.min.z > segMaxZ
      ) {
        continue;
      }
      if (!this.raycaster.ray.intersectsBox(b)) continue;

      this.scratchMesh.geometry = inst.mesh.geometry;
      this.scratchMesh.material = inst.mesh.material;
      this.scratchMesh.matrixWorld.copy(inst.worldMatrix);

      this.hitList.length = 0;
      this.raycaster.intersectObject(this.scratchMesh, false, this.hitList);
      for (let h = 0; h < this.hitList.length; h++) {
        const hit = this.hitList[h];
        if (hit.distance > maxDist) continue;
        if (hit.face) {
          this.tmpNormalMatrix.getNormalMatrix(inst.worldMatrix);
          this.tmpNormal.copy(hit.face.normal).applyMatrix3(this.tmpNormalMatrix).normalize();
          if (this.tmpNormal.dot(dir) > 0) this.tmpNormal.negate();
        } else {
          this.tmpNormal.copy(dir).negate();
        }
        onHit(hit.distance, hit.point, this.tmpNormal, inst.meshName);
      }
    }
  }

  private computeHitWorldNormal(
    mesh: THREE.Mesh,
    hit: THREE.Intersection,
    rayDir: THREE.Vector3,
    out: THREE.Vector3,
  ): void {
    if (!hit.face) {
      out.copy(rayDir).negate();
      return;
    }
    const maybeInst = mesh as THREE.InstancedMesh;
    if (maybeInst.isInstancedMesh && hit.instanceId !== undefined) {
      maybeInst.getMatrixAt(hit.instanceId, this.tmpInstMat4);
      this.tmpMat4.multiplyMatrices(mesh.matrixWorld, this.tmpInstMat4);
      this.tmpNormalMatrix.getNormalMatrix(this.tmpMat4);
    } else {
      this.tmpNormalMatrix.getNormalMatrix(mesh.matrixWorld);
    }
    out.copy(hit.face.normal).applyMatrix3(this.tmpNormalMatrix).normalize();
    if (out.dot(rayDir) > 0) {
      out.negate();
    }
  }

  /** Analytic 3D ray vs building OBB slab intersection (returns distance >= 0 or -1 if miss) */
  private raycastBuildingOBB(
    b: CachedBuildingOBB,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    outPoint: THREE.Vector3,
    outNormal: THREE.Vector3,
  ): number {
    // Transform ray into building local space via R_y(-rotY)
    const rx = origin.x - b.cx;
    const rz = origin.z - b.cz;
    const lox = rx * b.cos - rz * b.sin;
    const loy = origin.y;
    const loz = rx * b.sin + rz * b.cos;

    const ldx = dir.x * b.cos - dir.z * b.sin;
    const ldy = dir.y;
    const ldz = dir.x * b.sin + dir.z * b.cos;

    let tMin = -Infinity;
    let tMax = Infinity;
    let hitAxis = -1;
    let hitSign = 0;

    // X slab [-hw, hw]
    if (Math.abs(ldx) < 1e-8) {
      if (lox < -b.hw || lox > b.hw) return -1;
    } else {
      const inv = 1 / ldx;
      let t1 = (-b.hw - lox) * inv;
      let t2 = (b.hw - lox) * inv;
      let sgn = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sgn = 1;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitAxis = 0;
        hitSign = sgn;
      }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return -1;
    }

    // Y slab [baseY - 0.2, topY]
    const yMin = b.baseY - 0.2;
    const yMax = b.topY;
    if (Math.abs(ldy) < 1e-8) {
      if (loy < yMin || loy > yMax) return -1;
    } else {
      const inv = 1 / ldy;
      let t1 = (yMin - loy) * inv;
      let t2 = (yMax - loy) * inv;
      let sgn = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sgn = 1;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitAxis = 1;
        hitSign = sgn;
      }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return -1;
    }

    // Z slab [-hd, hd]
    if (Math.abs(ldz) < 1e-8) {
      if (loz < -b.hd || loz > b.hd) return -1;
    } else {
      const inv = 1 / ldz;
      let t1 = (-b.hd - loz) * inv;
      let t2 = (b.hd - loz) * inv;
      let sgn = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sgn = 1;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitAxis = 2;
        hitSign = sgn;
      }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return -1;
    }

    if (tMin < 0 || tMin > maxDist || tMax < 0) return -1;

    outPoint.set(
      origin.x + dir.x * tMin,
      origin.y + dir.y * tMin,
      origin.z + dir.z * tMin,
    );

    if (hitAxis === 0) {
      // Local normal (hitSign, 0, 0) rotated by +rotY
      outNormal.set(hitSign * b.cos, 0, -hitSign * b.sin);
    } else if (hitAxis === 1) {
      outNormal.set(0, hitSign, 0);
    } else {
      // Local normal (0, 0, hitSign) rotated by +rotY
      outNormal.set(hitSign * b.sin, 0, hitSign * b.cos);
    }

    return tMin;
  }

  sampleGround(
    x: number,
    footY: number,
    z: number,
    maxStepUp = 0.58,
    radius = 0.3,
  ): GroundHit {
    this.ensureCacheReady(x, footY, z);

    const startY = footY + maxStepUp;
    const maxRayDist = maxStepUp + 8.0;
    const maxAcceptY = startY + 0.005;
    const sampleSpread = radius * 0.72;
    const isInterior = this.interiorOverrideRoot !== null;

    let bestWalkableHit = false;
    let bestWalkableY = -Infinity;
    let bestWalkableNormalY = 1;
    let bestWalkableSlope = 0;
    let bestWalkableName = '';

    let bestSteepHit = false;
    let bestSteepY = -Infinity;
    let bestSteepNormalY = 0;
    let bestSteepSlope = Math.PI * 0.5;
    let bestSteepName = '';

    this.tmpDir.set(0, -1, 0);

    // 1. Cast 5 vertical rays (center + 4 diagonal points at radius * 0.72) against cached meshes
    for (let s = 0; s < GROUND_SAMPLE_OFFSETS.length; s++) {
      const ox = GROUND_SAMPLE_OFFSETS[s][0] * sampleSpread;
      const oz = GROUND_SAMPLE_OFFSETS[s][1] * sampleSpread;
      this.tmpOrigin.set(x + ox, startY, z + oz);

      this.raycastCachedMeshes(this.tmpOrigin, this.tmpDir, maxRayDist, (_dist, pt, norm, name) => {
        if (pt.y > maxAcceptY) return;
        // Double-guard against base ground or submerged lakebeds when outdoors
        const localTerrainBase = isInterior ? -9999 : terrainField.getHeight(pt.x, pt.z) - 0.105;
        if (!isInterior && pt.y <= localTerrainBase && norm.y > 0.98) return;

        const ny = THREE.MathUtils.clamp(norm.y, -1, 1);
        const slopeRad = Math.acos(ny);
        const walkable = ny >= MIN_WALKABLE_NORMAL_Y;

        if (walkable) {
          if (!bestWalkableHit || pt.y > bestWalkableY) {
            bestWalkableHit = true;
            bestWalkableY = pt.y;
            bestWalkableNormalY = ny;
            bestWalkableSlope = slopeRad;
            bestWalkableName = name;
          }
        } else if (ny > 0.05) {
          if (!bestSteepHit || pt.y > bestSteepY) {
            bestSteepHit = true;
            bestSteepY = pt.y;
            bestSteepNormalY = ny;
            bestSteepSlope = slopeRad;
            bestSteepName = name;
          }
        }
      });
    }

    // 2. Check nearby OSM / procedural city building flat rooftops (y = topY)
    if (!isInterior) {
      for (let i = 0; i < this.cachedBuildings.length; i++) {
        const b = this.cachedBuildings[i];
        if (footY + maxStepUp < b.topY || footY < b.topY - 1.2) continue;
        if (
          x + sampleSpread < b.minX ||
          x - sampleSpread > b.maxX ||
          z + sampleSpread < b.minZ ||
          z - sampleSpread > b.maxZ
        ) {
          continue;
        }

        // Check if center or any of the 4 diagonal foot points falls on this rooftop
        let onRoof = false;
        for (let s = 0; s < GROUND_SAMPLE_OFFSETS.length; s++) {
          const px = x + GROUND_SAMPLE_OFFSETS[s][0] * sampleSpread;
          const pz = z + GROUND_SAMPLE_OFFSETS[s][1] * sampleSpread;
          const dx = px - b.cx;
          const dz = pz - b.cz;
          const lx = dx * b.cos - dz * b.sin;
          const lz = dx * b.sin + dz * b.cos;
          if (Math.abs(lx) <= b.hw && Math.abs(lz) <= b.hd) {
            onRoof = true;
            break;
          }
        }

        if (onRoof && b.topY <= maxAcceptY && (!bestWalkableHit || b.topY > bestWalkableY)) {
          bestWalkableHit = true;
          bestWalkableY = b.topY;
          bestWalkableNormalY = 1;
          bestWalkableSlope = 0;
          bestWalkableName = 'building_rooftop';
        }
      }
    }

    if (bestWalkableHit) {
      return {
        hit: true,
        y: bestWalkableY,
        normalY: bestWalkableNormalY,
        slopeRad: bestWalkableSlope,
        walkable: true,
        meshName: bestWalkableName,
      };
    }

    if (bestSteepHit) {
      return {
        hit: true,
        y: bestSteepY,
        normalY: bestSteepNormalY,
        slopeRad: bestSteepSlope,
        walkable: false,
        meshName: bestSteepName,
      };
    }

    return {
      hit: false,
      y: 0,
      normalY: 1,
      slopeRad: 0,
      walkable: false,
      meshName: '',
    };
  }

  resolveHorizontal(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    footY: number,
    radius: number,
    height: number,
  ): HorizontalResolveResult {
    this.ensureCacheReady(toX, footY, toZ);

    let curX = toX;
    let curZ = toZ;
    let collided = false;
    let accNx = 0;
    let accNz = 0;

    // Two body probe heights strictly above maxStepUp (0.58m) so stairs/curbs never snag walking
    const probeY1 = footY + Math.min(0.62, height * 0.42);
    const probeY2 = footY + Math.min(1.38, height * 0.82);
    const probeYs = [probeY1, probeY2];
    const isInterior = this.interiorOverrideRoot !== null;

    // Helper: analytic circle-vs-OBB push-out against cached city buildings
    const resolveBuildingOBBs = () => {
      if (isInterior) return;
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < this.cachedBuildings.length; i++) {
          const b = this.cachedBuildings[i];
          // If player is standing on or stepping onto rooftop, building wall doesn't block
          if (b.topY < probeY1 || footY + height < b.baseY - 0.2) continue;
          if (
            curX + radius < b.minX ||
            curX - radius > b.maxX ||
            curZ + radius < b.minZ ||
            curZ - radius > b.maxZ
          ) {
            continue;
          }

          const dx = curX - b.cx;
          const dz = curZ - b.cz;
          const lx = dx * b.cos - dz * b.sin;
          const lz = dx * b.sin + dz * b.cos;

          const clx = THREE.MathUtils.clamp(lx, -b.hw, b.hw);
          const clz = THREE.MathUtils.clamp(lz, -b.hd, b.hd);
          const dlx = lx - clx;
          const dlz = lz - clz;
          const distSq = dlx * dlx + dlz * dlz;

          if (distSq >= radius * radius) continue;

          let nlx = 0;
          let nlz = 0;
          let pen = 0;

          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            nlx = dlx / dist;
            nlz = dlz / dist;
            pen = radius - dist + 0.004;
          } else {
            // Player center slipped inside OBB: push out along nearest face
            const penX = b.hw - Math.abs(lx);
            const penZ = b.hd - Math.abs(lz);
            if (penX < penZ) {
              nlx = lx >= 0 ? 1 : -1;
              pen = penX + radius + 0.004;
            } else {
              nlz = lz >= 0 ? 1 : -1;
              pen = penZ + radius + 0.004;
            }
          }

          const wnx = nlx * b.cos + nlz * b.sin;
          const wnz = -nlx * b.sin + nlz * b.cos;
          curX += wnx * pen;
          curZ += wnz * pen;
          accNx += wnx;
          accNz += wnz;
          collided = true;
        }
      }
    };

    // 1. Initial building OBB resolution
    resolveBuildingOBBs();

    // 2. Swept movement-direction ray check against meshes (prevents tunneling through thin walls!)
    const moveX = curX - fromX;
    const moveZ = curZ - fromZ;
    const moveDist = Math.hypot(moveX, moveZ);
    if (moveDist > 1e-4) {
      const mDirX = moveX / moveDist;
      const mDirZ = moveZ / moveDist;
      const sweepMax = moveDist + radius + 0.03;

      let closestHitDist = Infinity;
      let closestNx = 0;
      let closestNz = 0;

      this.tmpDir.set(mDirX, 0, mDirZ);
      for (let p = 0; p < probeYs.length; p++) {
        this.tmpOrigin.set(fromX, probeYs[p], fromZ);
        this.raycastCachedMeshes(this.tmpOrigin, this.tmpDir, sweepMax, (dist, _pt, norm) => {
          // Ignore walkable ramps/slopes so walking up Chaoran Tai ramp never snags!
          if (norm.y >= MIN_WALKABLE_NORMAL_Y || Math.abs(norm.y) >= 0.72) return;
          if (dist < closestHitDist) {
            closestHitDist = dist;
            const hLen = Math.hypot(norm.x, norm.z);
            if (hLen > 1e-4) {
              closestNx = norm.x / hLen;
              closestNz = norm.z / hLen;
            } else {
              closestNx = -mDirX;
              closestNz = -mDirZ;
            }
          }
        });
      }

      if (closestHitDist < moveDist + radius) {
        // Ensure wall normal opposes approach direction
        if (closestNx * mDirX + closestNz * mDirZ > 0) {
          closestNx = -closestNx;
          closestNz = -closestNz;
        }
        const safeAdvance = Math.max(0, closestHitDist - radius - 0.008);
        const hitX = fromX + mDirX * safeAdvance;
        const hitZ = fromZ + mDirZ * safeAdvance;

        // Smoothly project remaining motion along the wall tangent for crisp wall sliding
        const remX = curX - hitX;
        const remZ = curZ - hitZ;
        const intoWall = remX * closestNx + remZ * closestNz;
        if (intoWall < 0) {
          curX = hitX + (remX - closestNx * intoWall);
          curZ = hitZ + (remZ - closestNz * intoWall);
        } else {
          curX = hitX + remX;
          curZ = hitZ + remZ;
        }
        accNx += closestNx;
        accNz += closestNz;
        collided = true;
      }
    }

    // 3. 8-directional radial push-out around body cylinder at both probe heights
    const rayLen = radius + 0.03;
    for (let iter = 0; iter < 2; iter++) {
      let pushedThisIter = false;
      for (let d = 0; d < HORIZ_RAY_DIRS.length; d++) {
        const dx = HORIZ_RAY_DIRS[d][0];
        const dz = HORIZ_RAY_DIRS[d][1];
        this.tmpDir.set(dx, 0, dz);

        let minHit = Infinity;
        let hitNx = -dx;
        let hitNz = -dz;

        for (let p = 0; p < probeYs.length; p++) {
          this.tmpOrigin.set(curX, probeYs[p], curZ);
          this.raycastCachedMeshes(this.tmpOrigin, this.tmpDir, rayLen, (dist, _pt, norm) => {
            if (norm.y >= MIN_WALKABLE_NORMAL_Y || Math.abs(norm.y) >= 0.72) return;
            if (dist < minHit) {
              minHit = dist;
              const hLen = Math.hypot(norm.x, norm.z);
              if (hLen > 1e-4) {
                hitNx = norm.x / hLen;
                hitNz = norm.z / hLen;
              } else {
                hitNx = -dx;
                hitNz = -dz;
              }
            }
          });
        }

        if (minHit < radius) {
          if (hitNx * dx + hitNz * dz > 0) {
            hitNx = -dx;
            hitNz = -dz;
          }
          const pen = Math.min(radius * 1.05, radius - minHit + 0.004);
          curX += hitNx * pen;
          curZ += hitNz * pen;
          accNx += hitNx;
          accNz += hitNz;
          collided = true;
          pushedThisIter = true;
        }
      }
      if (!pushedThisIter) break;
    }

    // 4. Final building OBB pass so mesh push-out cannot push player inside a nearby building
    resolveBuildingOBBs();

    const nLen = Math.hypot(accNx, accNz);
    return {
      x: curX,
      z: curZ,
      collided,
      normalX: nLen > 1e-4 ? accNx / nLen : 0,
      normalZ: nLen > 1e-4 ? accNz / nLen : 0,
    };
  }

  probeClimbWall(
    x: number,
    footY: number,
    z: number,
    dirX: number,
    dirZ: number,
    maxDist = 0.95,
  ): WallHit {
    this.ensureCacheReady(x, footY, z);

    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-4) {
      return {
        hit: false,
        distance: maxDist,
        point: new THREE.Vector3(),
        normal: new THREE.Vector3(),
        climbable: false,
      };
    }

    const ux = dirX / len;
    const uz = dirZ / len;
    this.tmpDir.set(ux, 0, uz);

    const probeHeights = [footY + 1.05, footY + 1.48];
    const isInterior = this.interiorOverrideRoot !== null;

    let bestDist = Infinity;
    let found = false;
    const bestPoint = new THREE.Vector3();
    const bestNormal = new THREE.Vector3();

    for (let p = 0; p < probeHeights.length; p++) {
      const py = probeHeights[p];
      this.tmpOrigin.set(x, py, z);

      // 1. Cached landmark / interior meshes
      this.raycastCachedMeshes(this.tmpOrigin, this.tmpDir, maxDist, (dist, pt, norm) => {
        if (dist < 0.05 || dist > maxDist) return;
        if (Math.abs(norm.y) >= MAX_CLIMB_ABS_NORMAL_Y) return;
        // Surface must face back toward player
        if (norm.x * ux + norm.z * uz > -0.18) return;
        if (dist < bestDist) {
          bestDist = dist;
          bestPoint.copy(pt);
          bestNormal.copy(norm);
          found = true;
        }
      });

      // 2. Nearby city building exterior walls
      if (!isInterior) {
        for (let i = 0; i < this.cachedBuildings.length; i++) {
          const b = this.cachedBuildings[i];
          if (py < b.baseY - 0.1 || py > b.topY) continue;
          if (
            x + maxDist < b.minX ||
            x - maxDist > b.maxX ||
            z + maxDist < b.minZ ||
            z - maxDist > b.maxZ
          ) {
            continue;
          }
          const d = this.raycastBuildingOBB(
            b,
            this.tmpOrigin,
            this.tmpDir,
            maxDist,
            this.tmpObbPoint,
            this.tmpObbNormal,
          );
          if (d >= 0.05 && d <= maxDist && d < bestDist && Math.abs(this.tmpObbNormal.y) < MAX_CLIMB_ABS_NORMAL_Y) {
            if (this.tmpObbNormal.x * ux + this.tmpObbNormal.z * uz <= -0.18) {
              bestDist = d;
              bestPoint.copy(this.tmpObbPoint);
              bestNormal.copy(this.tmpObbNormal);
              found = true;
            }
          }
        }
      }
    }

    if (!found) {
      return {
        hit: false,
        distance: maxDist,
        point: bestPoint,
        normal: bestNormal,
        climbable: false,
      };
    }

    // Flatten tiny vertical normal jitter on nearly vertical walls
    const hLen = Math.hypot(bestNormal.x, bestNormal.z);
    if (hLen > 1e-4) {
      bestNormal.x /= hLen;
      bestNormal.z /= hLen;
      bestNormal.y = 0;
    }

    return {
      hit: true,
      distance: bestDist,
      point: bestPoint,
      normal: bestNormal,
      climbable: true,
    };
  }

  probeLedge(
    x: number,
    footY: number,
    z: number,
    dirX: number,
    dirZ: number,
    minHeight = 0.45,
    maxHeight = 2.45,
  ): LedgeHit {
    this.ensureCacheReady(x, footY, z);

    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-4) {
      return { hit: false, landingPos: new THREE.Vector3(), ledgeHeight: 0 };
    }

    const ux = dirX / len;
    const uz = dirZ / len;
    const isInterior = this.interiorOverrideRoot !== null;

    // Test primary forward offset (0.72m) and secondary offset (0.98m) to cleanly clear thick parapets/battlements
    const probeOffsets = [0.72, 0.98];

    for (let o = 0; o < probeOffsets.length; o++) {
      const distAhead = probeOffsets[o];
      const lx = x + ux * distAhead;
      const lz = z + uz * distAhead;

      const minLandingY = footY + minHeight;
      const maxLandingY = footY + maxHeight;
      const rayStartY = maxLandingY + 0.15;
      const rayLen = maxHeight - minHeight + 0.25;

      let bestY = -Infinity;
      let foundLanding = false;

      // 1. Downward raycast against meshes for walkable landing surface
      this.tmpOrigin.set(lx, rayStartY, lz);
      this.tmpDir.set(0, -1, 0);
      this.raycastCachedMeshes(this.tmpOrigin, this.tmpDir, rayLen, (_dist, pt, norm) => {
        if (pt.y < minLandingY || pt.y > maxLandingY) return;
        if (norm.y < MIN_WALKABLE_NORMAL_Y) return;
        if (pt.y > bestY) {
          bestY = pt.y;
          foundLanding = true;
        }
      });

      // 2. Check nearby city building flat rooftops
      if (!isInterior) {
        for (let i = 0; i < this.cachedBuildings.length; i++) {
          const b = this.cachedBuildings[i];
          if (b.topY < minLandingY || b.topY > maxLandingY) continue;
          if (lx < b.minX || lx > b.maxX || lz < b.minZ || lz > b.maxZ) continue;
          const dx = lx - b.cx;
          const dz = lz - b.cz;
          const blx = dx * b.cos - dz * b.sin;
          const blz = dx * b.sin + dz * b.cos;
          if (Math.abs(blx) <= b.hw && Math.abs(blz) <= b.hd && b.topY > bestY) {
            bestY = b.topY;
            foundLanding = true;
          }
        }
      }

      if (!foundLanding) continue;

      // 3. Verify headroom (>= 1.65m clear above landing spot) and clear pull-up path
      if (!this.hasHeadroomAt(lx, bestY, lz, 1.65, isInterior)) continue;

      // Ensure landing point is not buried inside a taller building OBB
      if (!isInterior && this.isPointInsideBuilding(lx, bestY + 0.75, lz, 0.24)) continue;

      // Ensure no solid ceiling right above player's current head blocks rising to the ledge
      const riseClearDist = bestY + 0.45 - (footY + 1.45);
      if (riseClearDist > 0.15 && !this.isSegmentClear(x, footY + 1.45, z, 0, 1, 0, riseClearDist, isInterior)) {
        continue;
      }

      return {
        hit: true,
        landingPos: new THREE.Vector3(lx, bestY, lz),
        ledgeHeight: bestY - footY,
      };
    }

    return { hit: false, landingPos: new THREE.Vector3(), ledgeHeight: 0 };
  }

  private hasHeadroomAt(x: number, surfaceY: number, z: number, requiredHeight: number, isInterior: boolean): boolean {
    const startY = surfaceY + 0.12;
    const checkDist = Math.max(0.2, requiredHeight - 0.12);
    return this.isSegmentClear(x, startY, z, 0, 1, 0, checkDist, isInterior);
  }

  private isSegmentClear(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    isInterior: boolean,
  ): boolean {
    this.tmpOrigin.set(ox, oy, oz);
    this.tmpDir.set(dx, dy, dz);
    let blocked = false;

    this.raycastCachedMeshes(this.tmpOrigin, this.tmpDir, maxDist, (dist) => {
      if (dist > 0.02 && dist < maxDist) {
        blocked = true;
      }
    });
    if (blocked) return false;

    if (!isInterior) {
      for (let i = 0; i < this.cachedBuildings.length; i++) {
        const b = this.cachedBuildings[i];
        if (ox + maxDist < b.minX || ox - maxDist > b.maxX || oz + maxDist < b.minZ || oz - maxDist > b.maxZ) {
          continue;
        }
        const d = this.raycastBuildingOBB(
          b,
          this.tmpOrigin,
          this.tmpDir,
          maxDist,
          this.tmpObbPoint,
          this.tmpObbNormal,
        );
        if (d > 0.02 && d < maxDist) return false;
      }
    }

    return true;
  }

  private isPointInsideBuilding(x: number, y: number, z: number, pad: number): boolean {
    for (let i = 0; i < this.cachedBuildings.length; i++) {
      const b = this.cachedBuildings[i];
      if (y < b.baseY || y > b.topY - 0.05) continue;
      if (x + pad < b.minX || x - pad > b.maxX || z + pad < b.minZ || z - pad > b.maxZ) continue;
      const dx = x - b.cx;
      const dz = z - b.cz;
      const lx = dx * b.cos - dz * b.sin;
      const lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) {
        return true;
      }
    }
    return false;
  }

  raycastCamera(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number {
    this.ensureCacheReady(origin.x, origin.y, origin.z);

    this.tmpDir.copy(dir);
    const lenSq = this.tmpDir.lengthSq();
    if (lenSq < 1e-8) return maxDist;
    this.tmpDir.multiplyScalar(1 / Math.sqrt(lenSq));

    let bestDist = maxDist;

    // 1. Test cached meshes & instanced colliders
    this.raycastCachedMeshes(origin, this.tmpDir, maxDist, (dist) => {
      if (dist >= 0.06 && dist < bestDist) {
        bestDist = dist;
      }
    });

    // 2. Test nearby city building OBBs
    if (!this.interiorOverrideRoot) {
      const endX = origin.x + this.tmpDir.x * maxDist;
      const endZ = origin.z + this.tmpDir.z * maxDist;
      const segMinX = Math.min(origin.x, endX) - 0.1;
      const segMaxX = Math.max(origin.x, endX) + 0.1;
      const segMinZ = Math.min(origin.z, endZ) - 0.1;
      const segMaxZ = Math.max(origin.z, endZ) + 0.1;

      for (let i = 0; i < this.cachedBuildings.length; i++) {
        const b = this.cachedBuildings[i];
        if (b.maxX < segMinX || b.minX > segMaxX || b.maxZ < segMinZ || b.minZ > segMaxZ) {
          continue;
        }
        const d = this.raycastBuildingOBB(
          b,
          origin,
          this.tmpDir,
          bestDist,
          this.tmpObbPoint,
          this.tmpObbNormal,
        );
        if (d >= 0.06 && d < bestDist) {
          bestDist = d;
        }
      }
    }

    return Math.min(maxDist, Math.max(0.45, bestDist));
  }
}
