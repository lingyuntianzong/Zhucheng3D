import * as THREE from 'three';
import { AnchorSpec, BuildingTuple, ChunkData, ChunkIndexEntry, LightingPreset, WorldManifest } from '../types/world';
import { LANDMARK_MODULES } from '../landmarks';
import { LandmarkModule } from '../landmarks/types';
import {
  buildChunkMesh,
  buildPolygonsGeometry,
  buildRibbonGeometry,
  BuiltChunk,
  ExclusionZone,
} from './chunkBuilder';
import { PresetConfig } from './lighting';
import { createWorldMaterials, WorldMaterials } from './materials';
import { buildWaterfrontEngineering } from './waterfrontEngineering';
import { isCangwanCustomWaterPoly, terrainField } from './terrain';

export class WorldManager {
  readonly root = new THREE.Group();
  readonly materials: WorldMaterials;
  readonly manifest: WorldManifest;

  private readonly chunkMap = new Map<string, ChunkIndexEntry>();
  private readonly loadedChunks = new Map<string, BuiltChunk>();
  private chunkRevision = 0;
  getChunkRevision(): number { return this.chunkRevision; }
  private readonly loadingKeys = new Set<string>();
  private readonly landmarkInstances: { mod: LandmarkModule; group: THREE.Group }[] = [];
  private readonly exclusions: ExclusionZone[] = [];

  private lastCenterGx = Number.NaN;
  private lastCenterGz = Number.NaN;
  private readonly streamRadius = 2; // 5x5 chunks = 5km x 5km active window
  private readonly unloadRadius = 3;
  private onChunkCountChange?: (count: number) => void;

  constructor(manifest: WorldManifest, onChunkCountChange?: (count: number) => void) {
    this.manifest = manifest;
    this.onChunkCountChange = onChunkCountChange;
    this.materials = createWorldMaterials();

    for (const c of manifest.chunks) {
      this.chunkMap.set(`${c.gx}_${c.gz}`, c);
    }

    // Register all GIS water basins, rivers & bridges in terrainField BEFORE building water, landmarks & chunks!
    terrainField.initWorldData(manifest);

    this.buildBaseGround();
    this.buildGlobalWater();
    this.mountLandmarks();
    this.root.add(buildWaterfrontEngineering(this.manifest, this.materials, this.exclusions));
  }

  /** Always-mounted animated water layer (all lakes + rivers = 2 draw calls, conforming to unified terrain water surfaces!) */
  private buildGlobalWater(): void {
    // Skip Cangwan Lake (#7) and legacy Cangwan East Park fountain (#8) because Cangwan's bespoke landmark owns them
    const validPolys = this.manifest.minimap.waterPolys.filter((p) => !isCangwanCustomWaterPoly(p));
    if (validPolys.length > 0) {
      const polyGeom = buildPolygonsGeometry(validPolys, 0.0, true);
      if (polyGeom) {
        const mesh = new THREE.Mesh(polyGeom, this.materials.water);
        mesh.name = 'global_water_polys';
        mesh.userData.nonCollidable = true;
        this.root.add(mesh);
      }
    }
    const validRivers = this.manifest.minimap.rivers.filter((r) => r.pts.length >= 2);
    if (validRivers.length > 0) {
      const riverGeom = buildRibbonGeometry(
        validRivers.map((r) => ({ pts: r.pts, width: r.width })),
        0.004,
        20,
        false,
        true,
      );
      if (riverGeom) {
        const mesh = new THREE.Mesh(riverGeom, this.materials.water);
        mesh.name = 'global_water_rivers';
        mesh.userData.nonCollidable = true;
        this.root.add(mesh);
      }
    }
  }

  private buildBaseGround(): void {
    const b = this.manifest.boundsLocal;
    if (terrainField.isLoaded()) {
      // Distant horizon terrain backdrop seated cleanly below active 20m chunk terrain tiles
      const backdropMesh = terrainField.buildDistantTerrainBackdrop(b, this.materials.ground);
      this.root.add(backdropMesh);
    } else {
      const width = Math.max(18000, b.maxX - b.minX + 8000);
      const depth = Math.max(18000, b.maxZ - b.minZ + 8000);
      const flatMat = this.materials.ground.clone();
      flatMat.vertexColors = false;
      flatMat.color.setHex(0xd9e3d2);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), flatMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set((b.minX + b.maxX) * 0.5, -0.16, (b.minZ + b.maxZ) * 0.5);
      ground.receiveShadow = true;
      ground.userData.nonCollidable = true;
      this.root.add(ground);
    }

    // Subtle terrain-conforming visual boundary markers around city exploration perimeter
    const borderMat = new THREE.MeshBasicMaterial({
      color: 0x3b8ed6,
      transparent: true,
      opacity: 0.28,
    });
    const borderPts: { pts: [number, number][]; width: number }[] = [
      { pts: [[b.minX, b.minZ], [b.maxX, b.minZ]], width: 3 },
      { pts: [[b.minX, b.maxZ], [b.maxX, b.maxZ]], width: 3 },
      { pts: [[b.minX, b.minZ], [b.minX, b.maxZ]], width: 3 },
      { pts: [[b.maxX, b.minZ], [b.maxX, b.maxZ]], width: 3 },
    ];
    const borderGeom = buildRibbonGeometry(borderPts, 0.25, 40, false, false);
    if (borderGeom) {
      const m = new THREE.Mesh(borderGeom, borderMat);
      m.userData.nonCollidable = true;
      this.root.add(m);
    }
  }

  private mountLandmarks(): void {
    const anchorById = new Map<string, AnchorSpec>();
    for (const a of this.manifest.anchors) {
      anchorById.set(a.id, a);
    }

    for (const mod of LANDMARK_MODULES) {
      const anchor = anchorById.get(mod.id);
      if (!anchor) continue;
      this.exclusions.push({ x: anchor.x, z: anchor.z, radius: mod.excludeRadius }, ...(mod.exclusions ?? []));
      const group = mod.build(anchor);
      // Anchor each landmark cleanly onto the real Skadi DEM terrace elevation!
      group.position.y = terrainField.getHeight(anchor.x, anchor.z);
      this.root.add(group);
      this.landmarkInstances.push({ mod, group });
    }
  }

  applyLighting(preset: LightingPreset, cfg: PresetConfig, sunDir: THREE.Vector3): void {
    this.materials.updateLighting(cfg, preset, sunDir);
    for (const { mod, group } of this.landmarkInstances) {
      mod.onLightingChange?.(group, preset);
    }
  }

  updateTime(elapsedSeconds: number): void {
    this.materials.updateTime(elapsedSeconds);
    for (const { mod, group } of this.landmarkInstances) {
      mod.updateTime?.(group, elapsedSeconds);
    }
  }

  getLoadedChunkCount(): number {
    return this.loadedChunks.size;
  }

  /** Stream chunks around position (x, z) and unload distant chunks */
  updateStreaming(x: number, z: number, force = false): void {
    const cs = this.manifest.chunkSize;
    const cgx = Math.floor(x / cs);
    const cgz = Math.floor(z / cs);
    if (!force && cgx === this.lastCenterGx && cgz === this.lastCenterGz) {
      return;
    }
    this.lastCenterGx = cgx;
    this.lastCenterGz = cgz;

    // Request chunks within streamRadius (closest first)
    const candidates: { key: string; entry: ChunkIndexEntry; distSq: number }[] = [];
    for (let dx = -this.streamRadius; dx <= this.streamRadius; dx++) {
      for (let dz = -this.streamRadius; dz <= this.streamRadius; dz++) {
        const key = `${cgx + dx}_${cgz + dz}`;
        const entry = this.chunkMap.get(key);
        if (entry && !this.loadedChunks.has(key) && !this.loadingKeys.has(key)) {
          candidates.push({ key, entry, distSq: dx * dx + dz * dz });
        }
      }
    }
    candidates.sort((a, b) => a.distSq - b.distSq);
    for (const item of candidates) {
      void this.loadChunk(item.key, item.entry);
    }

    // Unload distant chunks
    let changed = false;
    for (const [key, built] of this.loadedChunks.entries()) {
      const [gxStr, gzStr] = key.split('_');
      const gx = Number(gxStr);
      const gz = Number(gzStr);
      if (Math.abs(gx - cgx) > this.unloadRadius || Math.abs(gz - cgz) > this.unloadRadius) {
        this.root.remove(built.group);
        built.dispose();
        this.loadedChunks.delete(key);
        this.chunkRevision++;
        changed = true;
      }
    }
    if (changed) {
      this.onChunkCountChange?.(this.loadedChunks.size);
    }
  }

  private async loadChunk(key: string, entry: ChunkIndexEntry): Promise<void> {
    this.loadingKeys.add(key);
    try {
      const resp = await fetch(`/data/${entry.file}`);
      if (!resp.ok) return;
      const data = (await resp.json()) as ChunkData;
      // Check if player moved far away while fetching
      if (
        Math.abs(entry.gx - this.lastCenterGx) > this.unloadRadius ||
        Math.abs(entry.gz - this.lastCenterGz) > this.unloadRadius
      ) {
        return;
      }
      const built = buildChunkMesh(
        data,
        this.materials,
        this.exclusions,
        this.manifest.minimap.waterPolys,
        this.manifest.minimap.roads,
        this.manifest.chunkSize,
        entry.gx,
        entry.gz,
      );
      this.root.add(built.group);
      this.loadedChunks.set(key, built);
      this.chunkRevision++;
      this.onChunkCountChange?.(this.loadedChunks.size);
    } catch (err) {
      console.warn(`[World] Failed loading chunk ${key}:`, err);
    } finally {
      this.loadingKeys.delete(key);
    }
  }

  /** Return true if (x, z) lies on any loaded road/bridge deck (used by water physics to keep bridges solid!) */
  isPointOnLoadedRoad(x: number, z: number, extraMargin = 0.7): boolean {
    const cs = this.manifest.chunkSize;
    const cgx = Math.floor(x / cs);
    const cgz = Math.floor(z / cs);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const built = this.loadedChunks.get(`${cgx + dx}_${cgz + dz}`);
        if (!built) continue;
        for (const r of built.roads) {
          const pts = r.pts;
          if (pts.length < 2) continue;
          const lim = r.width * 0.5 + extraMargin;
          const limSq = lim * lim;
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
            if ((x - px) * (x - px) + (z - pz) * (z - pz) <= limSq) {
              return true;
            }
          }
        }
      }
    }
    return false;
  }

  /** Return nearby buildings (within radius meters) from currently loaded chunks for collision checks */
  getNearbyBuildings(x: number, z: number, radius = 90, includeVehicleBoxes = false): BuildingTuple[] {
    const cs = this.manifest.chunkSize;
    const cgx = Math.floor(x / cs);
    const cgz = Math.floor(z / cs);
    const rSq = radius * radius;
    const out: BuildingTuple[] = [];
    if (includeVehicleBoxes) {
      for (const { mod } of this.landmarkInstances) {
        if (!mod.vehicleBoxes) continue;
        for (const b of mod.vehicleBoxes) {
          if ((b[0] - x) ** 2 + (b[1] - z) ** 2 <= rSq) out.push(b);
        }
      }
    }

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const built = this.loadedChunks.get(`${cgx + dx}_${cgz + dz}`);
        if (!built) continue;
        // A car still meets a solid footprint. On foot, open lobbies contribute
        // their actual walls and floors via the streamed collision geometry.
        const colliders = includeVehicleBoxes ? built.buildings : (built.footBuildings ?? built.buildings);
        for (const b of colliders) {
          const ddx = b[0] - x;
          const ddz = b[1] - z;
          if (ddx * ddx + ddz * ddz <= rSq) {
            out.push(b);
          }
        }
      }
    }
    return out;
  }

  /** Find nearest anchor to a given local coordinate */
  findNearestAnchor(x: number, z: number): { anchor: AnchorSpec; distance: number } {
    let best = this.manifest.anchors[0];
    let bestDist = Infinity;
    for (const a of this.manifest.anchors) {
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return { anchor: best, distance: bestDist };
  }

  /** Detect current Zhucheng road name & district corridor from loaded chunks near (x, z) */
  findNearestRoadInfo(x: number, z: number): { roadName: string; district: string } {
    const district =
      z < -3700
        ? '经济开发区'
        : z < -2100
          ? '潍河滨水带'
          : x < -950 && z < -450
            ? '城西恐龙文化区'
            : z > 2000
              ? '南湖生态区'
              : z >= 250 && z <= 1450 && x >= -850 && x <= 950
                ? '老城核心商圈'
                : '密州主城区';

    const cs = this.manifest.chunkSize;
    const cgx = Math.floor(x / cs);
    const cgz = Math.floor(z / cs);
    let bestName = '';
    let bestDistSq = 95 * 95;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const built = this.loadedChunks.get(`${cgx + dx}_${cgz + dz}`);
        if (!built) continue;
        for (const r of built.roads) {
          if (!r.name || r.pts.length < 2) continue;
          const pts = r.pts;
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
            const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestName = r.name;
            }
          }
        }
      }
    }

    // Baidu's 西关大街 / 市场街 junction labels and the westbound street plates put
    // the name change at 市场街, not 和平街 as in the older GIS export.
    if (bestName === '人民西路' && x > -754) bestName = '人民东路';
    return { roadName: bestName || '诸城城区道路', district };
  }
}
