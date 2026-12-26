import * as THREE from 'three';
import { BuildingPolyFeature, BuildingTuple, ChunkData, RoadTier } from '../types/world';
import { BUILDING_PALETTE, WorldMaterials } from './materials';

const ROAD_Y_OFFSET: Record<RoadTier, number> = {
  local: 0.004,
  collector: 0.012,
  secondary: 0.022,
  arterial: 0.032,
};

export interface ExclusionZone {
  x: number;
  z: number;
  radius: number;
}

export interface BuiltChunk {
  group: THREE.Group;
  buildings: BuildingTuple[];
  dispose: () => void;
}

/** Build a merged ribbon BufferGeometry from multiple polylines with rounded joints */
export function buildRibbonGeometry(
  polylines: { pts: [number, number][]; width: number }[],
  yLevel: number,
  uvRepeatMeters: number,
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (const item of polylines) {
    const pts = item.pts;
    if (pts.length < 2) continue;
    const hw = item.width * 0.5;
    let distAcc = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;

      const nx = (-dz / len) * hw;
      const nz = (dx / len) * hw;

      const v0 = distAcc / uvRepeatMeters;
      const v1 = (distAcc + len) / uvRepeatMeters;
      distAcc += len;

      positions.push(
        x1 - nx, yLevel, z1 - nz,
        x1 + nx, yLevel, z1 + nz,
        x2 - nx, yLevel, z2 - nz,
        x2 + nx, yLevel, z2 + nz,
      );
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uvs.push(0, v0, 1, v0, 0, v1, 1, v1);

      indices.push(
        vertOffset, vertOffset + 1, vertOffset + 2,
        vertOffset + 1, vertOffset + 3, vertOffset + 2,
      );
      vertOffset += 4;

      if (i > 0) {
        const segs = 6;
        const centerIdx = vertOffset;
        positions.push(x1, yLevel - 0.002, z1);
        normals.push(0, 1, 0);
        uvs.push(0.32, v0);
        vertOffset++;

        for (let s = 0; s <= segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          positions.push(x1 + Math.cos(ang) * hw * 0.92, yLevel - 0.002, z1 + Math.sin(ang) * hw * 0.92);
          normals.push(0, 1, 0);
          uvs.push(0.32, v0);
          if (s > 0) {
            indices.push(centerIdx, vertOffset, vertOffset - 1);
          }
          vertOffset++;
        }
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
 * Extrude real multi-vertex OSM building footprints (L-shapes, U-shapes, courtyards) into
 * 2 ultra-fast merged BufferGeometries (walls with world-scale UVs + vertex colors + subtle base AO,
 * and flat crisp roofs). Zero OBB bounding-box clipping!
 */
function buildExtrudedBuildingsGeometry(polys: BuildingPolyFeature[]): {
  walls: THREE.BufferGeometry | null;
  roofs: THREE.BufferGeometry | null;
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

  const tmpColor = new THREE.Color();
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

    const palette = BUILDING_PALETTE[b.s % BUILDING_PALETTE.length];
    const shade = 0.92 + ((Math.abs(Math.floor(b.cx * 7 + b.cz * 13)) % 14) * 0.01);
    tmpColor.copy(palette).multiplyScalar(shade);
    // Subtle ground-contact ambient occlusion darkening at building base
    const rTop = tmpColor.r;
    const gTop = tmpColor.g;
    const bTop = tmpColor.b;
    const rBot = rTop * 0.84;
    const gBot = gTop * 0.84;
    const bBot = bTop * 0.86;

    // Extruded perimeter walls
    for (let i = 0; i < ring.length; i++) {
      const [x1, z1] = ring[i];
      const [x2, z2] = ring[(i + 1) % ring.length];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.25) continue;

      // For ring with signed2 < 0 in (x, z) (e.g. (0,0)->(0,1)->(1,1)->(1,0)), outward normal is (-dz, 0, dx)
      const nx = -dz / len;
      const nz = dx / len;
      const u1 = len / TILE_W;
      const v1 = h / TILE_H;

      // Quad vertices: v0=(p1,bot), v1=(p2,bot), v2=(p2,top), v3=(p1,top)
      // Winding (v0, v1, v2) & (v0, v2, v3): cross((v1-v0),(v2-v0)) = (dx,0,dz) x (dx,h,dz) = (-h*dz, 0, h*dx) == +outward!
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

    // Triangulated flat roof cap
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

  return { walls, roofs };
}

// Shared unit geometries for InstancedMesh (created once, never disposed per chunk)
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_TRUNK = new THREE.CylinderGeometry(0.18, 0.3, 2.5, 6);
// Smooth low-poly organic spheres for lush anime-style fluffy tree canopies (no sharp jagged gems!)
const UNIT_CROWN_MAIN = new THREE.SphereGeometry(1.7, 10, 8);
const UNIT_CROWN_PUFF = new THREE.SphereGeometry(1.25, 9, 7);
const UNIT_LAMP_POLE = new THREE.CylinderGeometry(0.07, 0.12, 8.4, 6);
const UNIT_LAMP_HEAD = new THREE.BoxGeometry(1.15, 0.2, 0.36);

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
    const geom = buildRibbonGeometry(list, ROAD_Y_OFFSET[tier], 14.0);
    if (geom) {
      ownedGeoms.push(geom);
      const mesh = new THREE.Mesh(geom, materials.roads[tier]);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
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
    const { walls, roofs } = buildExtrudedBuildingsGeometry(filteredPolys);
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
  }

  // 4B. Procedural SAT-verified zero-clipping infill buildings via InstancedMesh + rooftop parapet caps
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

    // Rooftop parapet / penthouse cap gives every infill building a clean architectural skyline
    const caps = new THREE.InstancedMesh(UNIT_BOX, materials.buildingParapet, count);
    caps.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const [bx, bz, bw, bd, bh, rotY, styleIdx] = filteredBuildings[i];
      dummy.position.set(bx, bh * 0.5 - 0.15, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      // Subtle inset rooftop mechanical / stair penthouse on taller buildings, parapet rim on shorter ones
      const isTall = bh > 15;
      const capW = isTall ? bw * 0.42 : bw * 0.88;
      const capD = isTall ? bd * 0.42 : bd * 0.88;
      const capH = isTall ? 1.8 : 0.65;
      dummy.position.set(bx, bh - 0.15 + capH * 0.5, bz);
      dummy.scale.set(capW, capH, capD);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);

      const base = BUILDING_PALETTE[styleIdx % BUILDING_PALETTE.length];
      const shade = 0.93 + ((Math.abs(Math.floor(bx * 7 + bz * 13)) % 14) * 0.01);
      color.copy(base).multiplyScalar(shade);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst, caps);
  }

  // 5. Lush multi-lobe stylized trees (soft smooth crowns, never inside any road lane)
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
      if (!isInsideAnyRoad(p1x, p1z, 1.4)) treeCoords.push([p1x, p1z, 0.96]);
      if (!isInsideAnyRoad(p2x, p2z, 1.4)) treeCoords.push([p2x, p2z, 0.96]);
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
        if (!isInsideAnyRoad(lx, lz, 0.9)) {
          lampCoords.push([lx, lz, yaw]);
        }
        nextAt += LAMP_SPACING;
      }
      acc += len;
    }
  }

  if (lampCoords.length > 0) {
    const poles = new THREE.InstancedMesh(UNIT_LAMP_POLE, materials.lampPole, lampCoords.length);
    const heads = new THREE.InstancedMesh(UNIT_LAMP_HEAD, materials.lampHead, lampCoords.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lampCoords.length; i++) {
      const [lx, lz, lyaw] = lampCoords[i];
      dummy.position.set(lx, 4.2, lz);
      dummy.rotation.set(0, lyaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 8.35, lz);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    group.add(poles, heads);
  }

  return {
    group,
    buildings: colliderBoxes,
    dispose() {
      for (const g of ownedGeoms) g.dispose();
    },
  };
}
