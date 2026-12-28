import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { addHallFrame, addHallSteps, DOOR_HEIGHT, DOOR_WIDTH, HALL_LAYOUTS, hallShell } from './hallEntrances';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt, buildConformingBoxStrip, localToWorld } from './terrainHelpers';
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

/** Add a clean architectural museum exhibition pedestal under each park sculpture (with -1.2m buried foundation skirt) */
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
  addFoundationSkirt(parent, 0, 0, w + 1.0, d + 1.0, 1.2, trimMat, 0.02);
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

/** Properly articulated low-poly Sinoceratops (诸城中国角龙雕塑) with iconic frill & nasal horn */
function makeSinoceratops(color: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.64, metalness: 0.12, flatShading: true });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xe8e0cf, roughness: 0.55, flatShading: true });
  const frillRimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color(0xc9623b), 0.4),
    roughness: 0.62,
    flatShading: true,
  });

  addSculpturePlinth(g, 6.0, 10.2);
  const dino = new THREE.Group();
  dino.position.y = 0.55;

  // Stocky horned-dinosaur body
  const pHip = new THREE.Vector3(0, 2.75, -1.6);
  const pChest = new THREE.Vector3(0, 2.95, 1.4);
  const pHead = new THREE.Vector3(0, 2.65, 3.2);
  const pBeak = new THREE.Vector3(0, 2.2, 4.55);
  addSegment(dino, pHip, pChest, 1.35, 1.5, mat, 10);
  addSegment(dino, pChest, pHead, 1.15, 0.92, mat, 9);
  addSegment(dino, pHead, pBeak, 0.85, 0.42, mat, 8);

  // Broad decorative bony neck frill (头盾) + nasal & brow horns
  const frill = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.45, 0.28, 8), frillRimMat);
  frill.rotation.x = 1.05;
  frill.position.set(0, 3.65, 2.35);
  dino.add(frill);

  const nasalHorn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.05, 6), hornMat);
  nasalHorn.rotation.x = 0.35;
  nasalHorn.position.set(0, 2.95, 4.05);
  dino.add(nasalHorn);

  for (const sx of [-0.45, 0.45]) {
    const browHorn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 6), hornMat);
    browHorn.rotation.x = 0.55;
    browHorn.rotation.z = sx * -0.2;
    browHorn.position.set(sx, 3.35, 3.35);
    dino.add(browHorn);
  }

  // Tapered tail & 4 sturdy legs
  addSegment(dino, pHip, new THREE.Vector3(0, 2.25, -4.1), 1.05, 0.45, mat);
  addSegment(dino, new THREE.Vector3(0, 2.25, -4.1), new THREE.Vector3(0, 1.75, -6.0), 0.45, 0.16, mat);
  for (const [lx, lz] of [
    [-1.1, 1.3],
    [1.1, 1.3],
    [-1.1, -1.5],
    [1.1, -1.5],
  ]) {
    addSegment(dino, new THREE.Vector3(lx, 2.5, lz), new THREE.Vector3(lx, 0.2, lz), 0.54, 0.44, mat);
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
 * 城市公园地标：诸城恐龙公园 + 诸城恐龙博物馆（Phase 3B 实景精修版）
 * 博物馆位于锚点东南约 188 m（OSM: 36.00988°N, 119.39008°E），
 * 三阶退台金字塔主馆配玻璃幕墙竖框、屋顶立体钢架大字、玻璃金字塔肋条与石阶入口；
 * 西侧草坪陈列诸城长颈龙、暴龙、剑龙与中国角龙，树冠升级为柔和双层多簇风格化树冠。
 */
export const dinosaurParkLandmark: LandmarkModule = {
  id: 'dinosaur_park',
  name: '恐龙公园',
  excludeRadius: 200,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_dinosaur_park';
    root.position.set(anchor.x, 0, anchor.z);

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const evalLandY = (wx: number, wz: number): number => terrainField.getLandHeight(wx, wz) - anchorY;
    const landY = (lx: number, lz: number): number => evalLandY(anchor.x + lx, anchor.z + lz);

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
    const entry = HALL_LAYOUTS.dinosaur;
    const { originX: mx, originZ: mz } = entry;
    const museum = new THREE.Group();
    // The DEM rises ~0.2m under the rear of the hall but is level at the foot of
    // the stairs. Use the park datum for both; the existing skirts absorb the grade.
    museum.position.set(mx, 0, mz);
    museum.rotation.y = entry.rotation;

    const foundMat = new THREE.MeshStandardMaterial({ color: 0xc8c3b8, roughness: 0.88 });
    addFoundationSkirt(museum, 0, 0, 46.4, 42.4, 2.8, foundMat, 0.05);
    addFoundationSkirt(museum, 0, 24.4, 17.5, 8.8, 2.8, foundMat, 0.05);
    addFoundationSkirt(museum, 0, 29.6, 21.0, 3.4, 2.4, foundMat, 0.02);

    // Move one window row from tier 2 to tier 1 so the setback and its roof
    // clear the two-level fossil gallery. Keep total height and pyramid unchanged.
    const tier1H = entry.y + entry.height + 0.36;
    const tier2H = 17 - tier1H;
    const tier1F = addFacade('#f6f8fa', '#6fa8d6', 3, 14);
    const tier1S = addFacade('#f6f8fa', '#6fa8d6', 3, 4);
    const tier2F = addFacade('#f3f6f9', '#6fa8d6', 1, 10);
    const tier2S = addFacade('#f3f6f9', '#6fa8d6', 1, 4);
    const tier3F = addFacade('#eff4f8', '#6fa8d6', 2, 7);
    const tier3S = addFacade('#eff4f8', '#6fa8d6', 2, 3);

    const lintelY = entry.y + DOOR_HEIGHT;
    const t1 = new THREE.Mesh(
      hallShell(46, tier1H, 2 * entry.z, DOOR_WIDTH, lintelY),
      [tier1S, tier1S, roofMat, roofMat, tier1F, tier1F],
    );
    t1.position.y = tier1H / 2;
    museum.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(35, tier2H, 31), [tier2S, tier2S, roofMat, roofMat, tier2F, tier2F]);
    t2.position.y = tier1H + tier2H / 2;
    museum.add(t2);
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(24, 7, 21), [tier3S, tier3S, roofMat, roofMat, tier3F, tier3F]);
    t3.position.y = 20.5;
    museum.add(t3);

    // Glass pyramid crown + white steel diagonal skylight ribs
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

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.38, metalness: 0.45 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 13.4, 0.28), steelMat);
      rib.position.set(Math.cos(a) * 5.75, 24 + 3.25, Math.sin(a) * 5.75);
      rib.rotation.y = -a;
      rib.rotation.z = 1.05;
      museum.add(rib);
    }

    // Vertical architectural curtain-wall mullions on the main entrance facade (Wuhan style!)
    for (let mxPos = -18; mxPos <= 18; mxPos += 4.5) {
      const base = mxPos === 0 ? lintelY : 0;
      const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, tier1H - base, 0.28), steelMat);
      m1.position.set(mxPos, (tier1H + base) / 2, entry.z + 0.14);
      museum.add(m1);
    }
    for (let mxPos = -14; mxPos <= 14; mxPos += 4.6) {
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, tier2H, 0.26), steelMat);
      m2.position.set(mxPos, t2.position.y, 15.6);
      museum.add(m2);
    }

    // Entrance porch, wide stone steps, steel-truss rooftop signboard
    const porch = new THREE.Mesh(new THREE.BoxGeometry(16, entry.y, 7.1), wallMat);
    porch.position.set(0, entry.y / 2 - 0.015, entry.z + 3.5);
    museum.add(porch);
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.5, 0.95), wallMat);
      pier.position.set(side * 7.25, 3.2, 27.4);
      museum.add(pier);
    }
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.65, 8), roofMat);
    porchRoof.position.set(0, 5.65, entry.z + 4);
    museum.add(porchRoof);
    addHallFrame(museum, entry, steelMat);
    addHallSteps(museum, roofMat, entry.y - 0.04, entry.z + 7, 17.5, 5, 0.65, 0.8);

    // Steel truss legs elevating the museum rooftop title sign above tier 2
    for (const lx of [-6.2, -2.0, 2.0, 6.2]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 6), steelMat);
      leg.position.set(lx, 17.8, 15.2);
      museum.add(leg);
    }
    const sign = createSignboard('诸城恐龙博物馆', 'ZHUCHENG DINOSAUR MUSEUM', 15.5, 2.4, '#1b4978', '#ffffff', '#f5cb69');
    sign.position.set(0, 19.3, 15.4);
    museum.add(sign);
    signMats.push(sign.userData.signFrontMat);

    museum.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    root.add(museum);

    // ---------------- Park paths from the anchor to the museum (segmented conforming strips!) ----------------
    const pathAGroup = new THREE.Group();
    pathAGroup.position.set(0, 0, 75);
    pathAGroup.rotation.y = -Math.PI * 0.5;
    const pathA = buildConformingBoxStrip(
      -50,
      50,
      9,
      6,
      0.24,
      0,
      -0.1,
      (lx, lz) => localToWorld(anchor.x, anchor.z + 75, -Math.PI * 0.5, lx, lz),
      evalLandY,
      pathMat,
      { receiveShadow: true, castShadow: false, nonCollidable: false },
    );
    pathAGroup.add(pathA);
    root.add(pathAGroup);

    const dxB = mx - 0;
    const dzB = mz - 125;
    const lenB = Math.hypot(dxB, dzB);
    const rotB = Math.atan2(-dzB, dxB);
    const pathBGroup = new THREE.Group();
    pathBGroup.position.set(mx / 2, 0, 125 + dzB / 2);
    pathBGroup.rotation.y = rotB;
    const pathB = buildConformingBoxStrip(
      -lenB * 0.5,
      lenB * 0.5,
      Math.max(4, Math.ceil(lenB / 12)),
      6,
      0.24,
      0,
      -0.1,
      (lx, lz) => localToWorld(anchor.x + mx / 2, anchor.z + 125 + dzB / 2, rotB, lx, lz),
      evalLandY,
      pathMat,
      { receiveShadow: true, castShadow: false, nonCollidable: false },
    );
    pathBGroup.add(pathB);
    root.add(pathBGroup);

    // Plaza in front of the museum entrance (deepened to 1.2m slab with top at localY - 0.02)
    const plazaX = mx - 0.42 * 26;
    const plazaZ = mz - 0.905 * 26;
    const plazaY = landY(plazaX, plazaZ);
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(54, 1.2, 26), pathMat);
    plaza.position.set(plazaX, plazaY - 0.62, plazaZ);
    plaza.rotation.y = museum.rotation.y;
    plaza.receiveShadow = true;
    root.add(plaza);

    // ---------------- Entrance half-round arch gateway on the museum approach (inset cleanly off road edge) ----------------
    const arch = new THREE.Group();
    arch.position.set(32, landY(32, 142), 142);
    arch.rotation.y = Math.atan2(dxB, dzB);
    for (const ax of [-9, 9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(3, 8.7, 3), archMat);
      leg.position.set(ax, 2.85, 0);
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
      g.position.set(x, landY(x, z), z);
      g.rotation.y = rotY;
      root.add(g);
    };
    addDino(makeSauropod(0x3f7a5a, 1.0), -75, -30, 0.7);
    addDino(makeTrex(0x6b4a36, 1.0), -105, 30, -0.5);
    addDino(makeStegosaurus(0x55775e, 1.0), -55, 70, 1.15);
    addDino(makeSinoceratops(0x6c5e4c, 1.05), -42, 16, 0.45);
    addDino(makeSauropod(0x4b8a63, 0.55), -118, -66, -0.3);

    // ---------------- Trees (instanced) filtered strictly against real GIS water basins & grounded to land ----------------
    const isDrySpot = (tx: number, tz: number): boolean => {
      const wx = anchor.x + tx;
      const wz = anchor.z + tz;
      if (terrainField.isInWaterBasin(wx, wz)) return false;
      if (
        terrainField.isInWaterBasin(wx + 3, wz) ||
        terrainField.isInWaterBasin(wx - 3, wz) ||
        terrainField.isInWaterBasin(wx, wz + 3) ||
        terrainField.isInWaterBasin(wx, wz - 3)
      ) {
        return false;
      }
      return true;
    };
    const trees: [number, number, number][] = [];
    for (let ix = 0; ix < 12; ix++) {
      for (let iz = 0; iz < 12; iz++) {
        const tx = -190 + ix * 34 + ((ix * 13 + iz * 7) % 11) - 5;
        const tz = -130 + iz * 34 + ((ix * 5 + iz * 11) % 9) - 4;
        if (!isDrySpot(tx, tz)) continue;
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
      const leafSmooth = new THREE.MeshStandardMaterial({ color: 0x4fa359, roughness: 0.84 });
      const leafSmoothHi = new THREE.MeshStandardMaterial({ color: 0x74c66d, roughness: 0.82 });
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 2.5, 6), trunkMat, trees.length);
      const crownBase = new THREE.InstancedMesh(new THREE.SphereGeometry(1.75, 10, 8), leafSmooth, trees.length);
      const crownTop = new THREE.InstancedMesh(new THREE.SphereGeometry(1.28, 9, 7), leafSmoothHi, trees.length);
      crownBase.castShadow = true;
      crownTop.castShadow = true;
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      trees.forEach(([tx, tz, sc], i) => {
        const baseY = landY(tx, tz) - 0.35;
        dummy.position.set(tx, baseY + 1.25 * sc, tz);
        dummy.rotation.set(0, i * 1.1, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx, baseY + 3.55 * sc, tz);
        dummy.scale.set(sc * 1.12, sc * 0.92, sc * 1.12);
        dummy.updateMatrix();
        crownBase.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx + Math.cos(i) * 0.65 * sc, baseY + 4.45 * sc, tz + Math.sin(i) * 0.65 * sc);
        dummy.scale.set(sc * 0.96, sc * 0.88, sc * 0.96);
        dummy.updateMatrix();
        crownTop.setMatrixAt(i, dummy.matrix);

        col.setHex(i % 3 === 0 ? 0x4b9e56 : i % 3 === 1 ? 0x5aa85f : 0x44914f);
        crownBase.setColorAt(i, col);
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      crownBase.instanceMatrix.needsUpdate = true;
      crownTop.instanceMatrix.needsUpdate = true;
      if (crownBase.instanceColor) crownBase.instanceColor.needsUpdate = true;
      root.add(trunkInst, crownBase, crownTop);
    }

    // ---------------- 181.6m Zhucheng Dragon Tower (诸城龙塔, OSM way/781503699 @ -1768.2, -1055.2) ----------------
    // GBA only recorded the 14.94m octagonal podium; full steel-lattice broadcast & sightseeing tower rises to 181.6m!
    const towerX = -1768.2 - anchor.x;
    const towerZ = -1055.2 - anchor.z;
    const towerBaseY = landY(towerX, towerZ);
    const tower = new THREE.Group();
    tower.name = 'zhucheng_dragon_tower';
    tower.position.set(towerX, towerBaseY, towerZ);

    const towerConcreteMat = new THREE.MeshStandardMaterial({ color: 0xe3e0d8, roughness: 0.78 });
    const towerSteelMat = new THREE.MeshStandardMaterial({ color: 0xd0d7e0, roughness: 0.42, metalness: 0.58 });
    const towerRedMat = new THREE.MeshStandardMaterial({ color: 0xc84336, roughness: 0.52, metalness: 0.28 });
    const towerGlassMat = new THREE.MeshStandardMaterial({
      color: 0x3a6f9c,
      roughness: 0.16,
      metalness: 0.52,
      emissive: new THREE.Color(0x9bd6ff),
      emissiveIntensity: 0.0,
    });
    facades.push(towerGlassMat);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2c28 });

    // Octagonal masonry podium enveloping the 32.7m OSM base (buried -3.2m for hillside clearance)
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(16.2, 17.6, 19.0, 8), towerConcreteMat);
    podium.position.y = 6.3;
    podium.rotation.y = Math.PI / 8;
    podium.castShadow = true;
    podium.receiveShadow = true;
    const podiumCap = new THREE.Mesh(new THREE.CylinderGeometry(16.8, 16.5, 1.2, 8), towerSteelMat);
    podiumCap.position.y = 15.8;
    podiumCap.rotation.y = Math.PI / 8;
    tower.add(podium, podiumCap);

    // Central elevator core rising from podium to upper saucer deck
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 118.0, 8), towerConcreteMat);
    core.position.y = 74.0;
    core.castShadow = true;
    tower.add(core);

    // 8 splayed tapered steel lattice legs + 6 horizontal bracing ring collars (y = 15.8 -> 106m)
    const legSegs = 8;
    for (let i = 0; i < legSegs; i++) {
      const ang = (i / legSegs) * Math.PI * 2 + Math.PI / 8;
      const pBot = new THREE.Vector3(Math.cos(ang) * 12.6, 15.8, Math.sin(ang) * 12.6);
      const pTop = new THREE.Vector3(Math.cos(ang) * 4.5, 106.0, Math.sin(ang) * 4.5);
      addSegment(tower, pBot, pTop, 0.72, 0.42, towerSteelMat, 6);
    }
    for (let k = 0; k < 6; k++) {
      const f = (k + 1) / 7;
      const ry = 15.8 + f * 90.2;
      const rr = 12.6 * (1 - f) + 4.5 * f;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.34, 6, 8), k % 2 === 0 ? towerSteelMat : towerRedMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.rotation.z = Math.PI / 8;
      ring.position.y = ry;
      tower.add(ring);
    }

    // Twin saucer panoramic sightseeing decks (y = 108m main lounge, y = 124m upper pod)
    const deckLower = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 7.2, 5.2, 16), towerSteelMat);
    deckLower.position.y = 109.2;
    const deckGlass = new THREE.Mesh(new THREE.CylinderGeometry(12.35, 12.0, 3.6, 16), towerGlassMat);
    deckGlass.position.y = 113.2;
    const deckCap = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 12.4, 3.8, 16), towerConcreteMat);
    deckCap.position.y = 116.8;
    const upperPod = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.6, 4.6, 12), towerSteelMat);
    upperPod.position.y = 124.2;
    const upperRing = new THREE.Mesh(new THREE.CylinderGeometry(8.9, 8.9, 1.1, 12), towerRedMat);
    upperRing.position.y = 125.0;
    tower.add(deckLower, deckGlass, deckCap, upperPod, upperRing);

    // Tapered broadcast mast reaching exact 181.6m + 3 aviation warning red beacons
    const mastBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 2.35, 28.0, 8), towerSteelMat);
    mastBase.position.y = 140.5;
    const mastTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.92, 27.6, 6), towerRedMat);
    mastTop.position.y = 167.8;
    tower.add(mastBase, mastTop);
    for (const [by, br] of [
      [117.6, 0.55],
      [152.0, 0.45],
      [181.6, 0.65],
    ] as [number, number][]) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(br, 8, 6), beaconMat);
      beacon.position.y = by;
      tower.add(beacon);
    }
    root.add(tower);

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
