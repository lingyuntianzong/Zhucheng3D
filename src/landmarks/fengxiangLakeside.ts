import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 南锚点：枫香湖畔（诸城市密州街道南环路 / 大源·枫香小镇组团，湖面位于小区西侧约 200 m）
 * 精修内容：社区入口标识 → 礼仪广场 → 滨湖木栈道（约 190 m 直抵枫香湖岸）→ 湖岸六角观景亭；
 * 东侧为暖陶色调高层住宅组团（17~24 层，对应枫香湖畔/凤庭园组团）与枫香树列。
 */
export const fengxiangLakesideLandmark: LandmarkModule = {
  id: 'fengxiang_lakeside',
  name: '枫香湖畔',
  excludeRadius: 110,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_fengxiang_lakeside';
    root.position.set(anchor.x, 0, anchor.z);

    // Face the community entrance (+Z local) toward 湖东一路
    const dirX = anchor.spawn.x - anchor.x;
    const dirZ = anchor.spawn.z - anchor.z;
    root.rotation.y = Math.atan2(dirX, dirZ);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb78458, roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.88 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xd9c9b2, roughness: 0.8 });
    const roofTerracotta = new THREE.MeshStandardMaterial({ color: 0xc86d4c, roughness: 0.72 });
    const mapleMat = new THREE.MeshStandardMaterial({ color: 0xd96b43, roughness: 0.86, flatShading: true });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x62b46b, roughness: 0.88, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x75523b, roughness: 0.92 });
    const signMats: THREE.MeshStandardMaterial[] = [];
    const facadeMats: THREE.MeshStandardMaterial[] = [];

    const facade = (wall: string, win: string, rows: number, cols: number): THREE.MeshStandardMaterial => {
      const m = createLandmarkFacadeMaterial(wall, win, rows, cols);
      facadeMats.push(m);
      return m;
    };

    // --- Waterfront plaza (top kept just under road level)
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(58, 0.28, 72), stoneMat);
    plaza.position.set(-8, -0.1, 0);
    plaza.receiveShadow = true;
    root.add(plaza);

    // --- Lakeside boardwalk running west from the plaza all the way to the lake shore (x ≈ -215)
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(186, 0.42, 11), deckMat);
    boardwalk.position.set(-130, 0.1, -14);
    boardwalk.receiveShadow = true;
    boardwalk.castShadow = true;
    root.add(boardwalk);

    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(186, 0.14, 0.18), railMat);
      rail.position.set(-130, 1.0, -14 + sz * 5.35);
      root.add(rail);
      const mid = new THREE.Mesh(new THREE.BoxGeometry(186, 0.36, 0.08), railMat);
      mid.position.set(-130, 0.6, -14 + sz * 5.35);
      root.add(mid);
    }

    // --- Hexagonal lakeside pavilion at the end of the boardwalk
    const pav = new THREE.Group();
    pav.position.set(-218, 0.35, -14);
    const pavFloor = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.6, 0.4, 6), deckMat);
    pavFloor.position.y = 0.2;
    pav.add(pavFloor);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8), roofTerracotta);
      col.position.set(Math.cos(a) * 6.6, 2.4, Math.sin(a) * 6.6);
      col.castShadow = true;
      pav.add(col);
    }
    const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 3.0, 6), roofTerracotta);
    pavRoof.position.y = 4.4 + 1.5;
    pavRoof.castShadow = true;
    pav.add(pavRoof);
    root.add(pav);

    // --- Community entrance sculpture & signage facing the road
    const signBase = new THREE.Mesh(new THREE.BoxGeometry(17, 1.4, 2.2), stoneMat);
    signBase.position.set(0, 0.7, 34);
    signBase.castShadow = true;
    root.add(signBase);

    const sign = createSignboard('枫香湖畔', 'FENGXIANG LAKESIDE · ZHUCHENG', 16, 3.4, '#8f3f2b', '#fff8ef', '#f7cf78');
    sign.position.set(0, 3.3, 34);
    root.add(sign);
    signMats.push(sign.userData.signFrontMat);

    // --- Warm-toned lakeside residential towers (realistic 17~24 storeys)
    const towerSpecs: { x: number; z: number; w: number; d: number; h: number; rows: number }[] = [
      { x: 18, z: -26, w: 26, d: 16, h: 56, rows: 17 }, // ~3.3 m per storey
      { x: 24, z: 8, w: 28, d: 16, h: 79, rows: 24 },
      { x: 14, z: 42, w: 24, d: 15, h: 66, rows: 20 },
      { x: 48, z: -4, w: 24, d: 15, h: 72, rows: 22 },
    ];
    for (const t of towerSpecs) {
      const wide = facade('#f0e0cf', '#6f92ad', t.rows, 8);
      const narrow = facade('#f0e0cf', '#6f92ad', t.rows, 4);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(t.w, t.h, t.d),
        [narrow, narrow, stoneMat, stoneMat, wide, wide],
      );
      body.position.set(t.x, t.h / 2, t.z);
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      // Warm terracotta crown roof + slim parapet
      const crown = new THREE.Mesh(new THREE.BoxGeometry(t.w + 1.6, 2.2, t.d + 1.6), roofTerracotta);
      crown.position.set(t.x, t.h + 1.1, t.z);
      crown.castShadow = true;
      root.add(crown);

      // Podium band at the base
      const podium = new THREE.Mesh(new THREE.BoxGeometry(t.w + 4, 3.2, t.d + 4), stoneMat);
      podium.position.set(t.x, 1.6, t.z);
      podium.receiveShadow = true;
      root.add(podium);
    }

    // --- Maple-accent trees lining the lakeside promenade and plaza
    const treePos: [number, number, boolean][] = [
      [-36, -24, true],
      [-58, -22, true],
      [-86, -22, true],
      [-112, -6, true],
      [-140, -22, true],
      [-168, -8, true],
      [-194, -22, false],
      [-30, 22, true],
      [-10, 22, false],
      [10, 22, true],
      [-32, 4, false],
      [14, -6, true],
    ];
    for (const [tx, tz, isMaple] of treePos) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6), trunkMat);
      trunk.position.set(tx, 1.2, tz);
      root.add(trunk);

      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 0), isMaple ? mapleMat : greenMat);
      crown.position.set(tx, 3.8, tz);
      crown.scale.set(1.05, 1.2, 1.05);
      crown.castShadow = true;
      root.add(crown);
    }

    root.userData.windowMats = facadeMats;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const wins = group.userData.windowMats as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const e = preset === 'night' ? 1.1 : preset === 'dusk' ? 0.42 : 0.0;
    wins?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.9 : preset === 'dusk' ? 0.42 : 0.16;
    });
  },
};
