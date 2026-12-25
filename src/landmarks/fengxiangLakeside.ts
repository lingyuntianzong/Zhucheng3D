import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 南锚点：枫香湖畔（诸城市密州街道南环路 / 枫香湖东岸）
 * Phase 1 参数化地标模型：滨湖木栈道观景台、枫香湖畔标识牌、暖陶色调滨湖住宅组团与枫红景观树。
 */
export const fengxiangLakesideLandmark: LandmarkModule = {
  id: 'fengxiang_lakeside',
  name: '枫香湖畔',
  excludeRadius: 110,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_fengxiang_lakeside';
    root.position.set(anchor.x, 0, anchor.z);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb78458, roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.88 });
    const towerWarm = new THREE.MeshStandardMaterial({ color: 0xf0dfd0, roughness: 0.76 });
    const roofTerracotta = new THREE.MeshStandardMaterial({ color: 0xc86d4c, roughness: 0.72 });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x7396b3,
      roughness: 0.3,
      metalness: 0.2,
      emissive: new THREE.Color(0xffd996),
      emissiveIntensity: 0.0,
    });
    const mapleMat = new THREE.MeshStandardMaterial({ color: 0xd96b43, roughness: 0.86, flatShading: true });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x62b46b, roughness: 0.88, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x75523b, roughness: 0.92 });

    // Waterfront plaza facing west toward Fengxiang Lake (湖面在西侧约 -X 方向)
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(58, 0.28, 72), stoneMat);
    plaza.position.set(-8, -0.02, 0);
    plaza.receiveShadow = true;
    root.add(plaza);

    // Timber lakeside viewing boardwalk jutting west toward the lake
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(28, 0.45, 22), deckMat);
    boardwalk.position.set(-46, 0.14, -4);
    boardwalk.receiveShadow = true;
    boardwalk.castShadow = true;
    root.add(boardwalk);

    // Lakeside viewing pavilion on boardwalk
    const pavGroup = new THREE.Group();
    pavGroup.position.set(-51, 0.35, -4);
    for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8), roofTerracotta);
      col.position.set(px, 2.2, pz);
      col.castShadow = true;
      pavGroup.add(col);
    }
    const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), roofTerracotta);
    pavRoof.rotation.y = Math.PI / 4;
    pavRoof.position.set(0, 5.7, 0);
    pavRoof.castShadow = true;
    pavGroup.add(pavRoof);
    root.add(pavGroup);

    // Community entrance sculpture & signage facing road
    const signBase = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 2.2), stoneMat);
    signBase.position.set(-18, 0.7, 26);
    root.add(signBase);

    const sign = createSignboard(
      '枫香湖畔',
      'FENGXIANG LAKESIDE · ZHUCHENG',
      15.5,
      3.4,
      '#8f3f2b',
      '#fff8ef',
      '#f7cf78',
    );
    sign.position.set(-18, 3.1, 26);
    sign.rotation.y = -0.35;
    root.add(sign);

    // Stylized lakeside residential towers (3 staggered warm-toned buildings)
    const towers: [number, number, number, number, number][] = [
      [16, -22, 28, 15, 32],
      [20, 6, 30, 15, 26],
      [12, 34, 26, 14, 22],
    ];
    for (const [tx, tz, tw, td, th] of towers) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), towerWarm);
      body.position.set(tx, th * 0.5, tz);
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      // Clean architectural glass facade strip
      const glass = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.74, th * 0.78, td + 0.3), windowMat);
      glass.position.set(tx, th * 0.52, tz);
      root.add(glass);

      // Warm terracotta crown roof
      const crown = new THREE.Mesh(new THREE.BoxGeometry(tw + 1.4, 1.5, td + 1.4), roofTerracotta);
      crown.position.set(tx, th + 0.75, tz);
      crown.castShadow = true;
      root.add(crown);
    }

    // Maple-accent trees lining the lakeside promenade
    const treePos: [number, number, boolean][] = [
      [-32, -24, true],
      [-34, -12, false],
      [-35, 10, true],
      [-30, 22, true],
      [-12, -28, false],
      [-8, 14, true],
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

    root.userData.windowMat = windowMat;
    root.userData.signMat = sign.userData.signFrontMat;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const win = group.userData.windowMat as THREE.MeshStandardMaterial | undefined;
    const sign = group.userData.signMat as THREE.MeshStandardMaterial | undefined;
    if (win) {
      win.emissiveIntensity = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.32 : 0.0;
    }
    if (sign) {
      sign.emissiveIntensity = preset === 'night' ? 0.9 : preset === 'dusk' ? 0.42 : 0.16;
    }
  },
};
