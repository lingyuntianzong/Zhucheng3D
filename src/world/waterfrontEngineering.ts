import * as THREE from 'three';
import { WorldManifest } from '../types/world';
import { ExclusionZone } from './chunkBuilder';
import { WorldMaterials } from './materials';

function polyAreaSigned(pts: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a * 0.5;
}

function pointInPoly(x: number, z: number, poly: [number, number][]): boolean {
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

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.001) return (px - ax) ** 2 + (pz - az) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + dx * t;
  const cz = az + dz * t;
  return (px - cx) ** 2 + (pz - cz) ** 2;
}

/**
 * Phase 4 Engineering-Grade Waterfront Embankments, Riverside Willow Belts & Weihe Skyline Infill:
 * - Zero disruption to flat y=0 cannon-es driving physics and zero loss of the 1,486 GBA heights!
 * - Builds 1 merged 3D granite revetment embankment geometry along every major Zhucheng lake & river shore
 *   (Weihe River, Nanhu/Fengxiang Lake, Dinosaur Park Lake, Cangwan Lake), skipping bridge crossings cleanly.
 * - Populates lush continuous riverside willow & poplar tree belts (matching refs/weihe_bridge/Zhucheng_banner_jpg.jpg).
 * - Fills the sparse OSM Weihe East/West Bank waterfront skyline gap with 16-24F ivory residential towers behind the tree belt.
 */
export function buildWaterfrontEngineering(
  manifest: WorldManifest,
  materials: WorldMaterials,
  exclusions: ExclusionZone[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'waterfront_engineering_phase4';

  const validPolys = manifest.minimap.waterPolys.filter((p) => p.length >= 3);
  const allRoads = manifest.minimap.roads;

  // Spatial helper: check if (x, z) is within `margin` meters of any major road in manifest
  const isNearRoad = (x: number, z: number, margin: number): boolean => {
    const limSq = margin * margin;
    for (const r of allRoads) {
      const pts = r.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegmentSq(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < limSq) {
          return true;
        }
      }
    }
    return false;
  };

  const isInsideAnyWater = (x: number, z: number): boolean => {
    for (const wp of validPolys) {
      if (pointInPoly(x, z, wp)) return true;
    }
    return false;
  };

  const isInsideLandmark = (x: number, z: number, scale = 0.92): boolean => {
    for (const ex of exclusions) {
      const r = ex.radius * scale;
      if ((x - ex.x) ** 2 + (z - ex.z) ** 2 < r * r) return true;
    }
    return false;
  };

  // ---------------- 1. Merged 3D Pale-Granite Sloped Waterfront Revetment Embankments ----------------
  const pos: number[] = [];
  const norm: number[] = [];
  const idx: number[] = [];
  let vert = 0;

  const willowTrees: [number, number, number][] = [];
  const railPosts: [number, number, number][] = [];
  const railSpans: [number, number, number, number][] = [];
  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    nx: number,
    ny: number,
    nz: number,
  ) => {
    pos.push(...p0, ...p1, ...p2, ...p3);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    idx.push(vert, vert + 1, vert + 2, vert, vert + 2, vert + 3);
    vert += 4;
  };

  for (const rawPoly of validPolys) {
    const signed = polyAreaSigned(rawPoly);
    if (Math.abs(signed) < 4500) continue; // Only engineer major rivers & lakes
    // Ensure CW in (x, z) (signed < 0) so outward normal is (-dz/len, 0, dx/len)
    const ring = signed > 0 ? [...rawPoly].reverse() : rawPoly;
    const isMajorScenicWater = Math.abs(signed) > 80000;

    let treeAcc = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x1, z1] = ring[i];
      const [x2, z2] = ring[(i + 1) % ring.length];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1.5) continue;

      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;

      // Skip raised coping wherever a bridge or waterfront road crosses tightly over the bank
      if (isNearRoad(mx, mz, 19.0)) continue;

      // Outward (landward) unit normal for CW ring in (x, z)
      const ox = -dz / len;
      const oz = dx / len;

      // Top granite coping strip (width 2.0m landward, top y = -0.028 safely below road y >= +0.004)
      const topY = -0.028;
      const botY = -0.34;
      const outW = 2.1;
      const inW = 1.6; // Sloped granite revetment apron descending cleanly into the water

      // Top horizontal coping deck (verified CCW +Y)
      const a0: [number, number, number] = [x1, topY, z1];
      const a1: [number, number, number] = [x2, topY, z2];
      const a2: [number, number, number] = [x2 + ox * outW, topY, z2 + oz * outW];
      const a3: [number, number, number] = [x1 + ox * outW, topY, z1 + oz * outW];
      pushQuad(a0, a3, a2, a1, 0, 1, 0);

      // Sloped water-facing granite revetment wall (angled down into the water!)
      const w0: [number, number, number] = [x1 - ox * inW, botY, z1 - oz * inW];
      const w1: [number, number, number] = [x2 - ox * inW, botY, z2 - oz * inW];
      // Normal points waterward (-ox, +0.85, -oz)
      const snLen = Math.hypot(-ox * 0.52, 0.85, -oz * 0.52) || 1;
      pushQuad(w0, a0, a1, w1, (-ox * 0.52) / snLen, 0.85 / snLen, (-oz * 0.52) / snLen);

      // Scenic lakeside/riverside promenade railings along iconic Weihe & Nanhu/Dinosaur shores (ref 02:12 & 02:52!)
      const inRailZone =
        (mz >= -3650 && mz <= -2550 && mx >= -550 && mx <= 700) ||
        (mz >= 2350 && mz <= 3250 && mx >= 700 && mx <= 1450) ||
        (mz >= -1560 && mz <= -980 && mx >= -1760 && mx <= -1140);
      if (inRailZone && len >= 3.2 && railSpans.length < 420 && !isInsideLandmark(mx, mz, 0.55)) {
        const yaw = Math.atan2(-dx, -dz);
        const rx = mx + ox * 0.72;
        const rz = mz + oz * 0.72;
        railSpans.push([rx, rz, len, yaw]);
        const pCount = Math.max(1, Math.min(8, Math.floor(len / 5.5)));
        for (let pi = 0; pi < pCount && railPosts.length < 950; pi++) {
          const ft = (pi + 0.5) / pCount;
          railPosts.push([x1 + dx * ft + ox * 0.72, z1 + dz * ft + oz * 0.72, yaw]);
        }
      }

      // Continuous lush waterside weeping-willow & poplar belt along Weihe River, Nanhu & Dinosaur Park shores!
      if (isMajorScenicWater && willowTrees.length < 340) {
        treeAcc += len;
        const spacing = 22;
        while (treeAcc >= spacing && willowTrees.length < 340) {
          treeAcc -= spacing;
          const t = 1 - treeAcc / len;
          const bx = x1 + dx * t + ox * 9.5;
          const bz = z1 + dz * t + oz * 9.5;
          // Concentrate scenic riverside trees along Weihe corridor, Dinosaur Park & Nanhu north-east shores
          const inScenicZone =
            (bz >= -4300 && bz <= -2100 && bx >= -850 && bx <= 1050) ||
            (bz >= 2350 && bz <= 4400 && bx >= 250 && bx <= 1650) ||
            (bz >= -1620 && bz <= -920 && bx >= -1850 && bx <= -1050);
          if (
            inScenicZone &&
            !isInsideAnyWater(bx, bz) &&
            !isNearRoad(bx, bz, 12.5) &&
            !isInsideLandmark(bx, bz, 0.85)
          ) {
            const sc = 1.08 + ((willowTrees.length * 19) % 7) * 0.065;
            willowTrees.push([bx, bz, sc]);
          }
        }
      }
    }
  }

  if (pos.length > 0) {
    const bankGeo = new THREE.BufferGeometry();
    bankGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bankGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    bankGeo.setIndex(idx);
    const bankMat = new THREE.MeshStandardMaterial({
      color: 0xd4d0c7,
      roughness: 0.86,
      metalness: 0.04,
    });
    const bankMesh = new THREE.Mesh(bankGeo, bankMat);
    bankMesh.receiveShadow = true;
    group.add(bankMesh);
  }

  // ---------------- 1B. Scenic Waterfront Promenade Railings (InstancedMesh, 2 draw calls!) ----------------
  const dummy = new THREE.Object3D();
  if (railSpans.length > 0 && railPosts.length > 0) {
    const railWoodMat = new THREE.MeshStandardMaterial({ color: 0xb68d60, roughness: 0.78 });
    const railStoneMat = new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 0.82 });
    const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), railStoneMat, railPosts.length);
    const barInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.12, 1), railWoodMat, railSpans.length * 2);

    railPosts.forEach(([px, pz, yaw], i) => {
      dummy.position.set(px, 0.48, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
    });
    railSpans.forEach(([rx, rz, slen, yaw], i) => {
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, slen);
      dummy.position.set(rx, 0.94, rz);
      dummy.updateMatrix();
      barInst.setMatrixAt(i * 2, dummy.matrix);
      dummy.position.set(rx, 0.52, rz);
      dummy.updateMatrix();
      barInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    barInst.instanceMatrix.needsUpdate = true;
    group.add(postInst, barInst);
  }

  // ---------------- 2. Continuous Lush Riverside Willow & Poplar Tree Belt (InstancedMesh, 3 draw calls!) ----------------
  if (willowTrees.length > 0) {
    const n = willowTrees.length;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 2.9, 6), materials.treeTrunk, n);
    const baseCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(2.15, 10, 8), materials.treeFoliage, n);
    const topCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1.55, 9, 7), materials.treeFoliageHi, n);
    baseCrowns.castShadow = true;
    topCrowns.castShadow = true;
    const c1 = new THREE.Color();
    const c2 = new THREE.Color();

    for (let i = 0; i < n; i++) {
      const [tx, tz, sc] = willowTrees[i];
      const ang = i * 1.65;
      dummy.position.set(tx, 1.45 * sc, tz);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 4.15 * sc, tz);
      dummy.scale.set(sc * 1.24, sc * 0.94, sc * 1.24);
      dummy.updateMatrix();
      baseCrowns.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + Math.cos(ang) * 0.72 * sc, 5.15 * sc, tz + Math.sin(ang) * 0.72 * sc);
      dummy.scale.set(sc * 1.05, sc * 0.9, sc * 1.05);
      dummy.updateMatrix();
      topCrowns.setMatrixAt(i, dummy.matrix);

      c1.setHex(i % 3 === 0 ? 0x459952 : i % 3 === 1 ? 0x56a85c : 0x3e8c4c);
      c2.setHex(i % 3 === 0 ? 0x6dc26a : i % 3 === 1 ? 0x80cf75 : 0x60b462);
      baseCrowns.setColorAt(i, c1);
      topCrowns.setColorAt(i, c2);
    }
    trunks.instanceMatrix.needsUpdate = true;
    baseCrowns.instanceMatrix.needsUpdate = true;
    topCrowns.instanceMatrix.needsUpdate = true;
    if (baseCrowns.instanceColor) baseCrowns.instanceColor.needsUpdate = true;
    if (topCrowns.instanceColor) topCrowns.instanceColor.needsUpdate = true;
    group.add(trunks, baseCrowns, topCrowns);
  }

  // ---------------- 3. Weihe Waterfront Skyline Infill (filling OSM sparse riverbanks per Zhucheng_banner_jpg.jpg!) ----------------
  // Cleanly positioned behind the riverside roads & willow belts on both East & West Banks of Weihe River.
  const towerCandidates: [number, number, number, number, number, number][] = [];
  // East Bank modern residential towers (east of 东武北街 x≈845, z from -3420 to -2280)
  for (let row = 0; row < 2; row++) {
    const bx = 925 + row * 72;
    for (let k = 0; k < 14; k++) {
      const bz = -3410 + k * 82 + (row % 2) * 32;
      const h = 44 + ((k * 13 + row * 7) % 5) * 6; // 14~22 floors
      towerCandidates.push([bx, bz, 30, 14.5, h, 0.04]);
    }
  }
  // North-East Bank high-rises north of 北环路 (z from -3980 to -3620)
  for (let k = 0; k < 5; k++) {
    const bz = -3960 + k * 76;
    towerCandidates.push([770, bz, 28, 14, 48 + (k % 3) * 8, 0.06]);
    towerCandidates.push([845, bz + 26, 28, 14, 42 + ((k + 1) % 3) * 8, 0.06]);
  }
  // West Bank modern waterfront skyline overlooking Weihe Park (west of 和平北街 / 潍河左路)
  for (let k = 0; k < 8; k++) {
    const bz = -3330 + k * 78;
    const bx = -645 - (k % 2) * 24;
    towerCandidates.push([bx, bz, 28, 14.5, 46 + ((k * 5) % 4) * 6, -0.05]);
  }

  const validTowers = towerCandidates.filter(
    ([bx, bz]) => !isInsideAnyWater(bx, bz) && !isNearRoad(bx, bz, 24.0) && !isInsideLandmark(bx, bz, 1.05),
  );

  if (validTowers.length > 0) {
    const matArray = [
      materials.buildingSide,
      materials.buildingSide,
      materials.buildingRoof,
      materials.buildingRoof,
      materials.buildingSide,
      materials.buildingSide,
    ];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const bodies = new THREE.InstancedMesh(boxGeo, matArray, validTowers.length);
    const caps = new THREE.InstancedMesh(boxGeo, materials.buildingParapet, validTowers.length);
    bodies.castShadow = true;
    bodies.receiveShadow = true;
    caps.receiveShadow = true;

    const col = new THREE.Color();
    const tones = [0xf2efe9, 0xebe6dc, 0xe6ebf0, 0xf0e9df];

    validTowers.forEach(([bx, bz, bw, bd, bh, rotY], i) => {
      dummy.position.set(bx, bh * 0.5 - 0.15, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx, bh - 0.15 + 1.4, bz);
      dummy.scale.set(bw * 0.52, 2.8, bd * 0.56);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);

      col.setHex(tones[i % tones.length]);
      bodies.setColorAt(i, col);
    });
    bodies.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    group.add(bodies, caps);
  }

  // ---------------- 4. Parked Cars in Scenic Plaza / Campus Curb Bays (ref 00:30 & 02:40, 2 draw calls!) ----------------
  const rawParked: [number, number, number][] = [
    // Near Weifang Tech College west forecourt bays
    [-145, -4782, 0.1], [-145, -4776, 0.1], [-145, -4770, 0.1],
    [-145, -4852, 0.1], [-145, -4858, 0.1], [-145, -4864, 0.1],
    // Near Chaoran Tai west/east plaza curbside
    [-108, 214, 1.57], [-101, 214, 1.57], [-94, 214, 1.57],
    [-12, 214, 1.57], [-5, 214, 1.57], [2, 214, 1.57],
    // Near Dinosaur Museum forecourt parking strip
    [-1365, -1124, -0.45], [-1360, -1128, -0.45], [-1355, -1132, -0.45], [-1350, -1136, -0.45],
    // Near Fengxiang Lakeside entrance plaza
    [1182, 2594, 1.55], [1188, 2594, 1.55], [1194, 2594, 1.55],
    [1214, 2594, 1.55], [1220, 2594, 1.55],
    // Near Fanhua High School north/south east-gate forecourt
    [1918, 5454, 0.1], [1918, 5448, 0.1], [1918, 5538, 0.1], [1918, 5544, 0.1],
  ];
  const parkedSpecs = rawParked.filter(([px, pz]) => !isInsideAnyWater(px, pz) && !isNearRoad(px, pz, 8.5));

  if (parkedSpecs.length > 0) {
    const pBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.2 });
    const pCabinMat = new THREE.MeshStandardMaterial({ color: 0x253749, roughness: 0.18, metalness: 0.4 });
    const pBodies = new THREE.InstancedMesh(new THREE.BoxGeometry(1.86, 0.6, 4.3), pBodyMat, parkedSpecs.length);
    const pCabins = new THREE.InstancedMesh(new THREE.BoxGeometry(1.56, 0.48, 2.05), pCabinMat, parkedSpecs.length);
    pBodies.castShadow = true;
    pBodies.receiveShadow = true;
    const pCols = [0xf2f4f7, 0x2f3640, 0x326eb0, 0xd84c3c, 0x7a8594, 0xd9a132, 0xe8e4dc];
    const col = new THREE.Color();

    parkedSpecs.forEach(([px, pz, yaw], i) => {
      dummy.position.set(px, 0.52, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pBodies.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + Math.sin(yaw) * 0.16, 1.02, pz + Math.cos(yaw) * 0.16);
      dummy.updateMatrix();
      pCabins.setMatrixAt(i, dummy.matrix);

      col.setHex(pCols[i % pCols.length]);
      pBodies.setColorAt(i, col);
    });
    pBodies.instanceMatrix.needsUpdate = true;
    pCabins.instanceMatrix.needsUpdate = true;
    if (pBodies.instanceColor) pBodies.instanceColor.needsUpdate = true;
    group.add(pBodies, pCabins);
  }

  return group;
}
