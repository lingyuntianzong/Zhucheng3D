import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { LandmarkModule } from './types';

/** Add a tapered, cleanly joined limb/neck/tail segment between two 3D points */
function addSegment(
  parent: THREE.Group,
  a: THREE.Vector3,
  b: THREE.Vector3,
  rA: number,
  rB: number,
  mat: THREE.Material,
  radialSegs = 8,
): void {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.01) return;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rB, rA, len, radialSegs), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);

  // Spherical joint cap at point B so curves & elbows look smooth and never detach
  const joint = new THREE.Mesh(new THREE.SphereGeometry(rB * 0.98, radialSegs, 6), mat);
  joint.position.copy(b);
  parent.add(joint);
}

/** Add a clean architectural museum exhibition pedestal under each park sculpture */
function addSculpturePlinth(parent: THREE.Group, w: number, d: number): void {
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb9b1a2, roughness: 0.85 });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), baseMat);
  p1.position.y = 0.275;
  p1.receiveShadow = true;
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.24, d + 0.9), trimMat);
  p2.position.y = 0.12;
  p2.receiveShadow = true;
  parent.add(p1, p2);
}

/** Properly articulated low-poly Sauropod (诸城长颈龙雕塑) on a stone museum pedestal */
function makeSauropod(color: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.12, flatShading: true });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color(0xd8ccb8), 0.35),
    roughness: 0.7,
    flatShading: true,
  });

  addSculpturePlinth(g, 7.6, 13.5);
  const dino = new THREE.Group();
  dino.position.y = 0.55;

  // Multi-segment arched spine from hips to shoulders
  const pHip = new THREE.Vector3(0, 4.3, -2.0);
  const pMid = new THREE.Vector3(0, 4.9, 0.2);
  const pShoulder = new THREE.Vector3(0, 5.2, 2.5);
  addSegment(dino, pHip, pMid, 1.45, 1.85, mat, 10);
  addSegment(dino, pMid, pShoulder, 1.85, 1.65, mat, 10);

  // Subtle belly volume
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), bellyMat);
  belly.scale.set(1.55, 1.35, 2.7);
  belly.position.set(0, 4.3, 0.3);
  dino.add(belly);

  // Graceful S-curved multi-segment neck -> head (zero gaps!)
  const n1 = new THREE.Vector3(0, 6.7, 4.3);
  const n2 = new THREE.Vector3(0, 8.9, 5.7);
  const n3 = new THREE.Vector3(0, 10.6, 6.7);
  const snout = new THREE.Vector3(0, 10.45, 8.1);
  addSegment(dino, pShoulder, n1, 1.25, 0.9, mat);
  addSegment(dino, n1, n2, 0.9, 0.68, mat);
  addSegment(dino, n2, n3, 0.68, 0.58, mat);
  addSegment(dino, n3, snout, 0.62, 0.42, mat);

  // Tapered multi-segment sweeping tail
  const t1 = new THREE.Vector3(0, 3.8, -4.4);
  const t2 = new THREE.Vector3(0, 3.0, -7.2);
  const t3 = new THREE.Vector3(0, 2.3, -10.0);
  addSegment(dino, pHip, t1, 1.25, 0.82, mat);
  addSegment(dino, t1, t2, 0.82, 0.45, mat);
  addSegment(dino, t2, t3, 0.45, 0.14, mat);

  // 4 planted columnar legs with ankles & feet
  for (const [lx, lz, topY] of [
    [-1.25, 2.2, 4.9],
    [1.25, 2.2, 4.9],
    [-1.2, -1.9, 4.2],
    [1.2, -1.9, 4.2],
  ]) {
    addSegment(dino, new THREE.Vector3(lx, topY, lz), new THREE.Vector3(lx, 2.1, lz), 0.72, 0.58, mat);
    addSegment(dino, new THREE.Vector3(lx, 2.1, lz), new THREE.Vector3(lx, 0.25, lz + 0.15), 0.58, 0.62, mat);
  }

  g.add(dino);
  g.scale.setScalar(scale);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** Properly articulated low-poly Zhuchengtyrannus (诸城暴龙雕塑) with connected neck, jaw, thighs & tail */
function makeTrex(color: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.14, flatShading: true });
  const crestMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.78),
    roughness: 0.65,
    flatShading: true,
  });

  addSculpturePlinth(g, 6.2, 11.2);
  const dino = new THREE.Group();
  dino.position.y = 0.55;

  // Balanced horizontal-predator spine: hips -> chest -> muscular neck -> skull
  const pHip = new THREE.Vector3(0, 3.7, -0.8);
  const pChest = new THREE.Vector3(0, 4.3, 1.5);
  const pNeck = new THREE.Vector3(0, 5.2, 3.0);
  const pHeadBase = new THREE.Vector3(0, 5.55, 3.8);
  const pSnout = new THREE.Vector3(0, 5.35, 5.55);

  addSegment(dino, pHip, pChest, 1.35, 1.45, mat, 10);
  addSegment(dino, pChest, pNeck, 1.2, 0.92, mat, 9);
  addSegment(dino, pNeck, pHeadBase, 0.92, 0.98, mat, 8);
  addSegment(dino, pHeadBase, pSnout, 0.96, 0.62, mat, 8);

  // Connected lower jaw slightly open in a roar
  addSegment(dino, new THREE.Vector3(0, 4.95, 3.85), new THREE.Vector3(0, 4.6, 5.25), 0.58, 0.34, crestMat, 7);

  // Counterbalancing segmented tail
  const t1 = new THREE.Vector3(0, 3.6, -3.1);
  const t2 = new THREE.Vector3(0, 3.4, -5.6);
  const t3 = new THREE.Vector3(0, 3.1, -8.0);
  addSegment(dino, pHip, t1, 1.15, 0.72, mat);
  addSegment(dino, t1, t2, 0.72, 0.38, mat);
  addSegment(dino, t2, t3, 0.38, 0.12, mat);

  // Articulated bird-like theropod hind legs (hip -> knee -> ankle -> clawed foot)
  for (const lx of [-1.05, 1.05]) {
    const hip = new THREE.Vector3(lx, 3.55, -0.55);
    const knee = new THREE.Vector3(lx, 2.2, 0.35);
    const ankle = new THREE.Vector3(lx, 0.95, -0.45);
    const foot = new THREE.Vector3(lx, 0.2, 0.35);
    addSegment(dino, hip, knee, 0.78, 0.56, mat);
    addSegment(dino, knee, ankle, 0.5, 0.36, mat);
    addSegment(dino, ankle, foot, 0.34, 0.42, mat);

    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 1.35), crestMat);
    toe.position.set(lx, 0.14, 0.55);
    dino.add(toe);

    // Classic tiny connected T-Rex arms
    addSegment(dino, new THREE.Vector3(lx * 0.85, 3.9, 1.9), new THREE.Vector3(lx * 0.9, 3.15, 2.55), 0.24, 0.16, mat, 6);
  }

  g.add(dino);
  g.scale.setScalar(scale);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** Properly articulated low-poly Stegosaurus (剑龙雕塑) with arched back & diamond plates */
function makeStegosaurus(color: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.1, flatShading: true });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xb85c38, roughness: 0.62, flatShading: true });

  addSculpturePlinth(g, 5.8, 9.6);
  const dino = new THREE.Group();
  dino.position.y = 0.55;

  // Arched spine
  const pTailBase = new THREE.Vector3(0, 2.6, -2.0);
  const pBack = new THREE.Vector3(0, 3.35, 0.0);
  const pFront = new THREE.Vector3(0, 2.45, 2.0);
  const pHead = new THREE.Vector3(0, 2.05, 3.6);
  addSegment(dino, pTailBase, pBack, 1.05, 1.45, mat, 9);
  addSegment(dino, pBack, pFront, 1.45, 0.95, mat, 9);
  addSegment(dino, pFront, pHead, 0.68, 0.42, mat, 8);

  // Tail with thagomizer spikes
  const t1 = new THREE.Vector3(0, 2.3, -3.9);
  const t2 = new THREE.Vector3(0, 2.0, -5.6);
  addSegment(dino, pTailBase, t1, 0.85, 0.48, mat);
  addSegment(dino, t1, t2, 0.48, 0.18, mat);

  // 4 sturdy legs
  for (const [lx, lz, topY] of [
    [-0.95, 1.65, 2.3],
    [0.95, 1.65, 2.3],
    [-1.05, -1.5, 2.8],
    [1.05, -1.5, 2.8],
  ]) {
    addSegment(dino, new THREE.Vector3(lx, topY, lz), new THREE.Vector3(lx, 0.2, lz), 0.5, 0.42, mat);
  }

  // Alternating diamond dorsal plates cleanly rooted along the arched spine
  const plateGeo = new THREE.OctahedronGeometry(0.85, 0);
  for (let i = 0; i < 6; i++) {
    const z = -2.2 + i * 0.9;
    const archY = 3.55 - (z * z) * 0.14;
    const sc = 1.05 - Math.abs(z) * 0.15;
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.scale.set(0.18, 1.15 * sc, 0.9 * sc);
    plate.position.set(i % 2 === 0 ? -0.26 : 0.26, archY + 0.45 * sc, z);
    dino.add(plate);
  }

  g.add(dino);
  g.scale.setScalar(scale);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/**
 * 城市公园地标：诸城恐龙公园 + 诸城恐龙博物馆
 * 博物馆位于锚点东南约 188 m（OSM: 36.00988°N, 119.39008°E），
 * 以白色台地金字塔造型（三阶退台 + 玻璃金字塔顶）示意“平视如金字塔、俯瞰八龙环抱”。
 */
export const dinosaurParkLandmark: LandmarkModule = {
  id: 'dinosaur_park',
  name: '恐龙公园',
  excludeRadius: 200,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_dinosaur_park';
    root.position.set(anchor.x, 0, anchor.z);

    const facades: THREE.MeshStandardMaterial[] = [];
    const signMats: THREE.MeshStandardMaterial[] = [];

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5f7f9, roughness: 0.75 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xd7dee5, roughness: 0.8 });
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xe2dccd, roughness: 0.92 });
    const archMat = new THREE.MeshStandardMaterial({ color: 0xeae7df, roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5a41, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x59a562, roughness: 0.9, flatShading: true });

    const addFacade = (wall: string, win: string, rows: number, cols: number): THREE.MeshStandardMaterial => {
      const m = createLandmarkFacadeMaterial(wall, win, rows, cols);
      facades.push(m);
      return m;
    };

    // ---------------- Museum (anchor-local offset from OSM museum coordinates) ----------------
    const mx = 79.7;
    const mz = 169.7;
    const museum = new THREE.Group();
    museum.position.set(mx, 0, mz);
    // Front (+Z local) faces back toward the park anchor
    museum.rotation.y = Math.atan2(-mx, -mz);

    const tier1F = addFacade('#f6f8fa', '#6fa8d6', 2, 14);
    const tier1S = addFacade('#f6f8fa', '#6fa8d6', 2, 4);
    const tier2F = addFacade('#f3f6f9', '#6fa8d6', 2, 10);
    const tier2S = addFacade('#f3f6f9', '#6fa8d6', 2, 4);
    const tier3F = addFacade('#eff4f8', '#6fa8d6', 2, 7);
    const tier3S = addFacade('#eff4f8', '#6fa8d6', 2, 3);

    const t1 = new THREE.Mesh(new THREE.BoxGeometry(46, 9, 42), [tier1S, tier1S, roofMat, roofMat, tier1F, tier1F]);
    t1.position.y = 4.5;
    museum.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(35, 8, 31), [tier2S, tier2S, roofMat, roofMat, tier2F, tier2F]);
    t2.position.y = 13;
    museum.add(t2);
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(24, 7, 21), [tier3S, tier3S, roofMat, roofMat, tier3F, tier3F]);
    t3.position.y = 20.5;
    museum.add(t3);

    // Glass pyramid crown
    const pyramid = new THREE.Mesh(
      new THREE.ConeGeometry(11.5, 6.5, 4),
      new THREE.MeshStandardMaterial({
        color: 0x8fc3e6,
        roughness: 0.2,
        metalness: 0.3,
        flatShading: true,
        emissive: new THREE.Color(0x6fb0dd),
        emissiveIntensity: 0.0,
      }),
    );
    pyramid.rotation.y = Math.PI / 4;
    pyramid.position.y = 24 + 3.25;
    museum.add(pyramid);

    // Entrance porch + museum signboard
    const porch = new THREE.Mesh(new THREE.BoxGeometry(15, 5.4, 7), wallMat);
    porch.position.set(0, 2.7, 24);
    museum.add(porch);
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.6, 8.4), roofMat);
    porchRoof.position.set(0, 5.6, 24);
    museum.add(porchRoof);

    const sign = createSignboard('诸城恐龙博物馆', 'ZHUCHENG DINOSAUR MUSEUM', 13.5, 2.2, '#1f4d7a', '#ffffff', '#f0c869');
    sign.position.set(0, 8.1, 21.4);
    museum.add(sign);
    signMats.push(sign.userData.signFrontMat);

    museum.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    root.add(museum);

    // ---------------- Park paths from the anchor to the museum ----------------
    const pathA = new THREE.Mesh(new THREE.BoxGeometry(6, 0.08, 100), pathMat);
    pathA.position.set(0, -0.04, 75);
    pathA.receiveShadow = true;
    root.add(pathA);

    const dxB = mx - 0;
    const dzB = mz - 125;
    const lenB = Math.hypot(dxB, dzB);
    const pathB = new THREE.Mesh(new THREE.BoxGeometry(6, 0.08, lenB), pathMat);
    pathB.position.set(mx / 2, -0.04, 125 + dzB / 2);
    pathB.rotation.y = Math.atan2(dxB, dzB);
    pathB.receiveShadow = true;
    root.add(pathB);

    // Plaza in front of the museum entrance
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(54, 0.08, 26), pathMat);
    plaza.position.set(mx - 0.42 * 26, -0.04, mz - 0.905 * 26);
    plaza.rotation.y = museum.rotation.y;
    plaza.receiveShadow = true;
    root.add(plaza);

    // ---------------- Entrance half-round arch gateway on the museum approach (inset cleanly off road edge) ----------------
    const arch = new THREE.Group();
    arch.position.set(32, 0, 142);
    arch.rotation.y = Math.atan2(dxB, dzB);
    for (const ax of [-9, 9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(3, 7.2, 3), archMat);
      leg.position.set(ax, 3.6, 0);
      leg.castShadow = true;
      arch.add(leg);
    }
    const torus = new THREE.Mesh(new THREE.TorusGeometry(9, 1.15, 8, 16, Math.PI), archMat);
    torus.position.set(0, 7.1, 0);
    torus.castShadow = true;
    arch.add(torus);
    const archSign = createSignboard('恐龙公园', 'DINOSAUR PARK', 5.6, 1.5, '#1f4d7a', '#ffffff', '#f0c869');
    archSign.position.set(0, 10.4, 1.2);
    arch.add(archSign);
    signMats.push(archSign.userData.signFrontMat);
    root.add(arch);

    // ---------------- Dinosaur sculptures on the west lawn (away from the pond) ----------------
    const addDino = (g: THREE.Group, x: number, z: number, rotY: number) => {
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      root.add(g);
    };
    addDino(makeSauropod(0x3f7a5a, 1.0), -75, -30, 0.7);
    addDino(makeTrex(0x6b4a36, 1.0), -105, 30, -0.5);
    addDino(makeStegosaurus(0x55775e, 1.0), -55, 70, 1.15);
    addDino(makeSauropod(0x4b8a63, 0.55), -118, -66, -0.3);

    // ---------------- Trees (instanced) avoiding pond & paths ----------------
    const inPond = (x: number, z: number) => x > -25 && x < 170 && z > -195 && z < 110;
    const trees: [number, number, number][] = [];
    for (let ix = 0; ix < 12; ix++) {
      for (let iz = 0; iz < 12; iz++) {
        const tx = -190 + ix * 34 + ((ix * 13 + iz * 7) % 11) - 5;
        const tz = -130 + iz * 34 + ((ix * 5 + iz * 11) % 9) - 4;
        if (inPond(tx, tz)) continue;
        if (Math.hypot(tx, tz) < 14) continue;
        if (Math.hypot(tx - mx, tz - mz) < 38) continue;
        if (Math.abs(tx) < 6 && tz > 20 && tz < 130) continue; // path A
        if ((ix * 7 + iz * 3) % 5 === 0) continue;
        trees.push([tx, tz, 0.9 + ((ix * 3 + iz) % 5) * 0.06]);
        if (trees.length >= 64) break;
      }
      if (trees.length >= 64) break;
    }

    if (trees.length > 0) {
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.36, 2.4, 6), trunkMat, trees.length);
      const crownInst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.0, 0), leafMat, trees.length);
      crownInst.castShadow = true;
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      trees.forEach(([tx, tz, sc], i) => {
        dummy.position.set(tx, 1.2 * sc, tz);
        dummy.rotation.set(0, i * 1.1, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx, 3.7 * sc, tz);
        dummy.scale.set(sc * 1.05, sc * 1.25, sc * 1.05);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);

        col.setHex(i % 3 === 0 ? 0x4e9f58 : i % 3 === 1 ? 0x5eb065 : 0x6cbf6a);
        crownInst.setColorAt(i, col);
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      root.add(trunkInst, crownInst);
    }

    root.userData.facades = facades;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const e = preset === 'night' ? 0.9 : preset === 'dusk' ? 0.32 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.95 : preset === 'dusk' ? 0.45 : 0.15;
    });
  },
};
