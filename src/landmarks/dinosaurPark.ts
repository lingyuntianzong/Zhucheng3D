import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { LandmarkModule } from './types';

function makeSauropod(color: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), mat);
  body.scale.set(2.6, 2.2, 4.6);
  body.position.set(0, 6.2, 0);
  g.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.15, 8, 7), mat);
  neck.rotation.x = 0.8;
  neck.position.set(0, 10.2, 6.4);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 2.4), mat);
  head.position.set(0, 13.1, 10.4);
  g.add(head);

  for (const [lx, lz] of [
    [-1.7, -2.6],
    [1.7, -2.6],
    [-1.7, 2.6],
    [1.7, 2.6],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 4.4, 7), mat);
    leg.position.set(lx, 2.2, lz);
    g.add(leg);
  }

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.0, 8, 6), mat);
  tail.rotation.x = -1.82;
  tail.position.set(0, 5.0, -8.1);
  g.add(tail);

  g.scale.setScalar(scale);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
    }
  });
  return g;
}

function makeTrex(color: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), mat);
  body.scale.set(2.0, 2.2, 3.6);
  body.position.set(0, 4.4, 0);
  body.rotation.x = 0.35;
  g.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 2.9), mat);
  head.position.set(0, 6.8, 4.3);
  g.add(head);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.4, 2.3), mat);
  jaw.position.set(0, 5.85, 4.65);
  g.add(jaw);

  for (const lx of [-1.0, 1.0]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 3.4, 7), mat);
    leg.position.set(lx, 1.7, 0.4);
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 1.5), mat);
    foot.position.set(lx, 0.2, 0.8);
    g.add(foot);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.9, 0.26), mat);
    arm.position.set(lx * 0.95, 4.4, 2.8);
    arm.rotation.x = 0.5;
    g.add(arm);
  }

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.9, 6.8, 6), mat);
  tail.rotation.x = -1.75;
  tail.position.set(0, 4.3, -5.7);
  g.add(tail);

  g.scale.setScalar(scale);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
    }
  });
  return g;
}

function makeStegosaurus(color: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xb05a3a, roughness: 0.8, flatShading: true });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), mat);
  body.scale.set(1.7, 1.6, 3.4);
  body.position.set(0, 3.6, 0);
  g.add(body);

  for (const [lx, lz] of [
    [-1.1, -1.8],
    [1.1, -1.8],
    [-1.1, 1.8],
    [1.1, 1.8],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 2.7, 7), mat);
    leg.position.set(lx, 1.35, lz);
    g.add(leg);
  }

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.62, 4.6, 6), mat);
  tail.rotation.x = -1.7;
  tail.position.set(0, 3.4, -4.4);
  g.add(tail);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 1.8), mat);
  head.position.set(0, 3.5, 3.7);
  g.add(head);

  for (let i = 0; i < 5; i++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5 - Math.abs(2 - i) * 0.18, 1.25), plateMat);
    plate.position.set(0, 5.3 - Math.abs(2 - i) * 0.12, -2.2 + i * 1.1);
    g.add(plate);
  }

  g.scale.setScalar(scale);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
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

    // ---------------- Entrance half-round arch gateway on the museum approach ----------------
    const arch = new THREE.Group();
    const archT = 0.55;
    arch.position.set(18, 0, 133);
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
    void archT;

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
