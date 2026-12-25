import * as THREE from 'three';
import { BuildingTuple, ChunkData, RoadTier } from '../types/world';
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
function buildRibbonGeometry(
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

      // Simple round cap at joints to eliminate gaps at sharp intersections (CCW upward winding)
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
function buildPolygonsGeometry(polys: [number, number][][], yLevel: number): THREE.BufferGeometry | null {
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

// Shared unit geometries for InstancedMesh (created once, never disposed per chunk)
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_TRUNK = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 5);
const UNIT_CROWN = new THREE.IcosahedronGeometry(1.75, 0);
const UNIT_LAMP_POLE = new THREE.CylinderGeometry(0.07, 0.12, 8.4, 5);
const UNIT_LAMP_HEAD = new THREE.BoxGeometry(1.1, 0.2, 0.36);

export function buildChunkMesh(
  data: ChunkData,
  materials: WorldMaterials,
  exclusions: ExclusionZone[],
): BuiltChunk {
  const group = new THREE.Group();
  const ownedGeoms: THREE.BufferGeometry[] = [];

  // 1. Water polygons + river ribbons
  if (data.waterPolys.length > 0) {
    const geom = buildPolygonsGeometry(
      data.waterPolys.map((w) => w.pts),
      -0.09,
    );
    if (geom) {
      ownedGeoms.push(geom);
      const mesh = new THREE.Mesh(geom, materials.water);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  if (data.waterways.length > 0) {
    const geom = buildRibbonGeometry(
      data.waterways.map((w) => ({ pts: w.pts, width: w.width })),
      -0.085,
      20,
    );
    if (geom) {
      ownedGeoms.push(geom);
      const mesh = new THREE.Mesh(geom, materials.water);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  // 2. Parks & green spaces
  if (data.parks.length > 0) {
    const geom = buildPolygonsGeometry(
      data.parks.map((p) => p.pts),
      -0.045,
    );
    if (geom) {
      ownedGeoms.push(geom);
      const mesh = new THREE.Mesh(geom, materials.park);
      mesh.receiveShadow = true;
      group.add(mesh);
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

  // 4. Stylized buildings via InstancedMesh (filtering out landmark exclusion zones)
  const filteredBuildings: BuildingTuple[] = [];
  for (const b of data.buildings) {
    const [bx, bz] = b;
    let excluded = false;
    for (const ex of exclusions) {
      const dx = bx - ex.x;
      const dz = bz - ex.z;
      if (dx * dx + dz * dz < ex.radius * ex.radius) {
        excluded = true;
        break;
      }
    }
    if (!excluded) {
      filteredBuildings.push(b);
    }
  }

  if (filteredBuildings.length > 0) {
    const count = filteredBuildings.length;
    // Multi-material box: sides get stylized windows, top gets clean roof cap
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

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const [bx, bz, bw, bd, bh, rotY, styleIdx] = filteredBuildings[i];
      dummy.position.set(bx, bh * 0.5 - 0.15, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      const base = BUILDING_PALETTE[styleIdx % BUILDING_PALETTE.length];
      // Subtle deterministic brightness variation so adjacent blocks separate crisply
      const shade = 0.93 + ((Math.abs(Math.floor(bx * 7 + bz * 13)) % 14) * 0.01);
      color.copy(base).multiplyScalar(shade);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }

  // 5. Stylized low-poly park trees & avenue trees via InstancedMesh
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
    // Place trees along perimeter vertices toward park interior
    const stride = Math.max(1, Math.floor(pts.length / 8));
    for (let i = 0; i < pts.length && treeCoords.length < 90; i += stride) {
      const tx = pts[i][0] * 0.72 + cx * 0.28;
      const tz = pts[i][1] * 0.72 + cz * 0.28;
      const scale = 0.85 + ((i * 37) % 10) * 0.05;
      treeCoords.push([tx, tz, scale]);
    }
  }

  // Helper: prevent roadside trees or streetlamps from landing inside ANY road lane (critical on dual carriageways!)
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

  // Add subtle street trees along arterial & secondary roads (skip bridge decks & dual-carriageway overlaps)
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
      if (!isInsideAnyRoad(p1x, p1z, 1.4)) treeCoords.push([p1x, p1z, 0.92]);
      if (!isInsideAnyRoad(p2x, p2z, 1.4)) treeCoords.push([p2x, p2z, 0.92]);
    }
  }

  if (treeCoords.length > 0) {
    const trunks = new THREE.InstancedMesh(UNIT_TRUNK, materials.treeTrunk, treeCoords.length);
    const crowns = new THREE.InstancedMesh(UNIT_CROWN, materials.treeFoliage, treeCoords.length);
    crowns.castShadow = true;
    const dummy = new THREE.Object3D();
    const tColor = new THREE.Color();

    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz, sc] = treeCoords[i];
      dummy.position.set(tx, 1.0 * sc, tz);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.2 * sc, tz);
      dummy.scale.set(sc * 1.05, sc * 1.25, sc * 1.05);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      tColor.setHex(i % 3 === 0 ? 0x56ad63 : i % 3 === 1 ? 0x6ec16e : 0x4ca05c);
      crowns.setColorAt(i, tColor);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    group.add(trunks, crowns);
  }

  // 6. Street lamps along arterial & secondary roads (instanced; heads glow at dusk/night)
  const lampCoords: [number, number, number][] = [];
  const LAMP_SPACING = 42;
  for (const r of data.roads) {
    if (r.tier !== 'arterial' && r.tier !== 'secondary') continue;
    if (r.bridge) continue; // bridge decks carry their own landmark lamps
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
    buildings: filteredBuildings,
    dispose() {
      for (const g of ownedGeoms) g.dispose();
    },
  };
}
