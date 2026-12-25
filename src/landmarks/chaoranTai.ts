import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 主城文化地标：超然台（诸城老城中心）
 * 标志性高台城垣与重檐歇山式楼阁风格化体块。
 */
export const chaoranTaiLandmark: LandmarkModule = {
  id: 'chaoran_tai',
  name: '超然台',
  excludeRadius: 72,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_chaoran_tai';
    root.position.set(anchor.x, 0, anchor.z);

    const wallStone = new THREE.MeshStandardMaterial({ color: 0xc2b8a8, roughness: 0.9 });
    const vermilion = new THREE.MeshStandardMaterial({ color: 0xb23b32, roughness: 0.65 });
    const roofTile = new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.62 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffc86b,
      emissive: new THREE.Color(0xffaa33),
      emissiveIntensity: 0.25,
    });

    // Stepped ancient terrace base
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(52, 6.5, 40), wallStone);
    base1.position.set(0, 3.25, 0);
    base1.castShadow = true;
    base1.receiveShadow = true;
    root.add(base1);

    const base2 = new THREE.Mesh(new THREE.BoxGeometry(44, 4.2, 32), wallStone);
    base2.position.set(0, 8.6, 0);
    base2.castShadow = true;
    root.add(base2);

    // Main double-eave pavilion
    const hall1 = new THREE.Mesh(new THREE.BoxGeometry(26, 6.8, 18), vermilion);
    hall1.position.set(0, 14.1, 0);
    hall1.castShadow = true;
    root.add(hall1);

    const eave1 = new THREE.Mesh(new THREE.ConeGeometry(22.5, 4.4, 4), roofTile);
    eave1.rotation.y = Math.PI / 4;
    eave1.scale.set(1.12, 1, 0.85);
    eave1.position.set(0, 19.3, 0);
    eave1.castShadow = true;
    root.add(eave1);

    const hall2 = new THREE.Mesh(new THREE.BoxGeometry(17, 5.2, 12), vermilion);
    hall2.position.set(0, 22.8, 0);
    hall2.castShadow = true;
    root.add(hall2);

    const eave2 = new THREE.Mesh(new THREE.ConeGeometry(16.5, 4.8, 4), roofTile);
    eave2.rotation.y = Math.PI / 4;
    eave2.scale.set(1.12, 1, 0.85);
    eave2.position.set(0, 27.6, 0);
    eave2.castShadow = true;
    root.add(eave2);

    // Warm night uplight band under eaves
    const glow = new THREE.Mesh(new THREE.BoxGeometry(18, 0.8, 13), lanternMat);
    glow.position.set(0, 25.0, 0);
    root.add(glow);

    const plaque = createSignboard('超 然 台', 'CHAORAN TERRACE · ZHUCHENG', 12, 3.2, '#6d2420', '#ffe9b8', '#e6b85c');
    plaque.position.set(0, 11.2, 16.4);
    root.add(plaque);

    root.userData.lanternMat = lanternMat;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const l = group.userData.lanternMat as THREE.MeshStandardMaterial | undefined;
    if (l) {
      l.emissiveIntensity = preset === 'night' ? 1.5 : preset === 'dusk' ? 0.75 : 0.15;
    }
  },
};
