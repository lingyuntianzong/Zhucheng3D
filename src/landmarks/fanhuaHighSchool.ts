import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 南湖校区：诸城繁华中学（繁华高中）
 * 地址：诸城市南湖生态区龙华街 3367 号；2019 年启用，占地约 351 亩，完全中学（初中部 + 高中部）。
 * 布局：朝路校门牌楼与警卫室 → 礼仪广场与升旗台 → 三排连廊教学楼（5F）→
 *       行政/图书馆（6F）→ 体育馆（拱顶）→ 食堂 → 西侧宿舍组团（6F）→ 南侧 200m 运动场与篮球场。
 */
export const fanhuaHighSchoolLandmark: LandmarkModule = {
  id: 'fanhua_high_school',
  name: '繁华高中',
  excludeRadius: 200,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_fanhua_high_school';
    root.position.set(anchor.x, 0, anchor.z);

    // Face the campus gate (+Z local) toward the nearest road (anchor.spawn)
    const dirX = anchor.spawn.x - anchor.x;
    const dirZ = anchor.spawn.z - anchor.z;
    const roadDist = Math.hypot(dirX, dirZ);
    root.rotation.y = Math.atan2(dirX, dirZ);

    // Offset campus cleanly behind the road so main gate (local z=26) sits ~14m off road centerline (zero clipping!)
    const campus = new THREE.Group();
    campus.position.z = Math.min(0, roadDist - 40);
    root.add(campus);

    const facades: THREE.MeshStandardMaterial[] = [];
    const signMats: THREE.MeshStandardMaterial[] = [];

    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5c6673, roughness: 0.82 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.82 });
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xb24b35, roughness: 0.78 });
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xdce0e4, roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.9 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xc4584a, roughness: 0.9 });
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x4f9f5a, roughness: 0.95 });
    const courtMat = new THREE.MeshStandardMaterial({ color: 0x3f76b8, roughness: 0.9 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5a41, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5aa85f, roughness: 0.9, flatShading: true });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe7ecf0, metalness: 0.5, roughness: 0.3 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xcc3a2f, roughness: 0.7 });

    const addBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material | THREE.Material[],
      x: number,
      y: number,
      z: number,
      castShadow = true,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      campus.add(m);
      return m;
    };

    const facade = (wall: string, win: string, rows: number, cols: number): THREE.MeshStandardMaterial => {
      const m = createLandmarkFacadeMaterial(wall, win, rows, cols);
      facades.push(m);
      return m;
    };

    // --- Campus apron (kept just below road elevation so adjacent road markings stay crisp)
    addBox(236, 0.12, 212, plazaMat, 0, -0.09, -78, false);

    // --- Main gate (facing road at local +Z)
    const gz = 26;
    for (const px of [-8.5, 8.5]) {
      addBox(3.0, 10.4, 3.0, wallMat, px, 5.2, gz);
      addBox(3.5, 1.8, 3.5, brickMat, px, 0.9, gz);
    }
    addBox(28, 2.6, 3.6, wallMat, 0, 11.5, gz);
    addBox(28.8, 0.7, 4.3, brickMat, 0, 13.15, gz);

    const sign = createSignboard('诸城繁华中学', 'FANHUA HIGH SCHOOL · 南湖校区', 21, 2.9, '#8f2f24', '#fff6e8', '#f4c76a');
    sign.position.set(0, 11.5, gz + 2.0);
    campus.add(sign);
    signMats.push(sign.userData.signFrontMat);

    // Guard room, school-name stone and front perimeter walls
    addBox(7, 4.2, 5, wallMat, 21, 2.1, gz - 4);
    addBox(7.4, 0.5, 5.4, roofMat, 21, 4.45, gz - 4);
    addBox(6.6, 2.1, 1.5, stoneMat, -21, 1.05, gz + 5);
    addBox(92, 2.0, 0.6, brickMat, -62, 1.0, gz);
    addBox(86, 2.0, 0.6, brickMat, 69, 1.0, gz);

    // --- Flagpole on the welcome plaza
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 16, 8), poleMat);
    pole.position.set(0, 8, 8);
    pole.castShadow = true;
    campus.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.3, 0.08), redMat);
    flag.position.set(1.9, 14.9, 8);
    campus.add(flag);

    // --- Three 5F teaching blocks with two connecting corridors
    const teachWide = facade('#f4f0e8', '#6f9cc4', 5, 16);
    const teachNarrow = facade('#f4f0e8', '#6f9cc4', 5, 4);
    for (const tz of [-30, -60, -90]) {
      addBox(88, 18.6, 17, [teachNarrow, teachNarrow, roofMat, roofMat, teachWide, teachWide], 0, 9.3, tz);
      addBox(90, 0.9, 19, brickMat, 0, 19.05, tz);
    }
    for (const cx of [-34, 34]) {
      addBox(6, 13.2, 48, [teachNarrow, teachNarrow, roofMat, roofMat, teachNarrow, teachNarrow], cx, 6.6, -60);
    }

    // --- Administration / library (6F) at the axis end
    const libWide = facade('#efe9de', '#6a93bd', 6, 12);
    const libNarrow = facade('#efe9de', '#6a93bd', 6, 4);
    addBox(50, 23.2, 18, [libNarrow, libNarrow, roofMat, roofMat, libWide, libWide], 0, 11.6, -126);
    addBox(52, 1.0, 20, brickMat, 0, 23.7, -126);

    // --- Gymnasium with a barrel-vault roof (east side)
    addBox(44, 11, 28, facade('#e9edf1', '#7fa6c8', 2, 12), 74, 5.5, -128);
    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 44, 18, 1, false, 0, Math.PI),
      roofMat,
    );
    vault.rotation.z = Math.PI / 2;
    vault.position.set(74, 11, -128);
    vault.castShadow = true;
    campus.add(vault);

    // --- Canteen (3F, east side near teaching zone)
    addBox(36, 12.2, 24, facade('#f3ead9', '#7da3c0', 3, 10), 74, 6.1, -52);
    addBox(38, 0.8, 26, brickMat, 74, 12.6, -52);

    // --- Dormitory group (6F, west side)
    const dormWide = facade('#f2e5d3', '#7aa0bd', 6, 10);
    const dormNarrow = facade('#f2e5d3', '#7aa0bd', 6, 5);
    for (const dz of [-34, -78, -122]) {
      addBox(22, 21.4, 38, [dormWide, dormWide, roofMat, roofMat, dormNarrow, dormNarrow], -84, 10.7, dz);
      addBox(23, 0.8, 39, brickMat, -84, 22.0, dz);
    }

    // --- Basketball courts (east, between canteen and gym)
    for (const cx of [65, 87]) {
      addBox(15, 0.08, 26, courtMat, cx, 0.02, -90, false);
    }

    // --- 200m track & football pitch (south end)
    addBox(104, 0.12, 50, trackMat, 0, 0.03, -158, false);
    addBox(82, 0.14, 30, turfMat, 0, 0.08, -158, false);

    // --- Campus trees (instanced)
    const treePos: [number, number, number][] = [];
    for (let i = 0; i < 8; i++) treePos.push([-100 + i * 28.5, 18, 0.95 + (i % 3) * 0.06]);
    for (let i = 0; i < 8; i++) {
      treePos.push([-106, 2 - i * 23, 1.0 + ((i * 7) % 4) * 0.05]);
      treePos.push([106, 2 - i * 23, 1.0 + ((i * 5) % 4) * 0.05]);
    }
    for (let i = 0; i < 7; i++) treePos.push([-90 + i * 30, -178, 1.02]);

    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.36, 2.4, 6),
      trunkMat,
      treePos.length,
    );
    const crownInst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1.9, 0),
      leafMat,
      treePos.length,
    );
    crownInst.castShadow = true;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    treePos.forEach(([tx, tz, sc], i) => {
      dummy.position.set(tx, 1.2 * sc, tz);
      dummy.rotation.set(0, i * 1.3, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.6 * sc, tz);
      dummy.scale.set(sc * 1.06, sc * 1.28, sc * 1.06);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      col.setHex(i % 3 === 0 ? 0x4e9f58 : i % 3 === 1 ? 0x5eb065 : 0x6cbf6a);
      crownInst.setColorAt(i, col);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    campus.add(trunkInst, crownInst);

    root.userData.facades = facades;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const e = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.3 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.9 : preset === 'dusk' ? 0.45 : 0.15;
    });
  },
};
