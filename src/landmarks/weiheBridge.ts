import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 北锚点：潍河大桥（北环路跨潍河，潍河公园北侧）
 * OSM 桥段位于 36.0316~36.0318°N, 119.4081~119.4121°E，桥长 ~360 m。
 * 风格化表达：桥面石板人行道 + 白色石栏杆（望柱 + 栏板）+ 三球头双臂路灯 + 桥墩 + 桥头桥名牌。
 */
export const weiheBridgeLandmark: LandmarkModule = {
  id: 'weihe_bridge',
  name: '潍河大桥',
  excludeRadius: 60,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_weihe_bridge';
    root.position.set(anchor.x, 0, anchor.z);

    // Align local +X with the road direction through the anchor (from anchor.spawn.yaw)
    const yaw = anchor.spawn.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    root.rotation.y = Math.atan2(-fz, fx);

    const L = 376; // bridge deck length along local X
    const halfW = 9.6;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf2f0e9, roughness: 0.85 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb6bec7, roughness: 0.9 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0xcdd3da, roughness: 0.9 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x46505b, roughness: 0.55, metalness: 0.45 });
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfff5da,
      emissive: new THREE.Color(0xffd98a),
      emissiveIntensity: 0.15,
      roughness: 0.35,
    });
    const signMats: THREE.MeshStandardMaterial[] = [];

    // Deck slab (top sits just under the arterial road ribbon so lane markings stay crisp on top)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(L + 10, 0.08, halfW * 2), deckMat);
    deck.position.y = -0.02;
    deck.receiveShadow = true;
    root.add(deck);

    // Stone sidewalks flanking the carriageway
    for (const sz of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(L + 10, 0.1, 1.9), stoneMat);
      walk.position.set(0, 0.0, sz * (halfW - 1.0));
      walk.receiveShadow = true;
      root.add(walk);
    }

    // Balustrade: instanced posts + continuous rails/panels on both edges
    const postCount = Math.floor(L / 4) + 1;
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 1.1, 0.26), stoneMat, postCount * 2);
    posts.castShadow = true;
    const dummy = new THREE.Object3D();
    let pi = 0;
    for (let i = 0; i < postCount; i++) {
      const x = -L / 2 + i * 4;
      for (const sz of [-1, 1]) {
        dummy.position.set(x, 0.6, sz * (halfW - 0.25));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        posts.setMatrixAt(pi++, dummy.matrix);
      }
    }
    posts.instanceMatrix.needsUpdate = true;
    root.add(posts);

    for (const sz of [-1, 1]) {
      const z = sz * (halfW - 0.25);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(L + 10, 0.14, 0.3), stoneMat);
      topRail.position.set(0, 1.12, z);
      root.add(topRail);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(L + 10, 0.46, 0.08), stoneMat);
      panel.position.set(0, 0.62, z);
      root.add(panel);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(L + 10, 0.26, 0.4), stoneMat);
      curb.position.set(0, 0.15, z);
      root.add(curb);
    }

    // Bridge piers (kept clearly under the deck slab so no light band shows through the road)
    for (const px of [-150, -90, -30, 30, 90, 150]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 17.5), pierMat);
      pier.position.set(px, -0.1, 0);
      root.add(pier);
    }

    // Ornate three-globe street lamps (alternating sides every 36 m)
    const globeGeo = new THREE.SphereGeometry(0.34, 10, 8);
    for (let i = 0; i < 11; i++) {
      const x = -180 + i * 36;
      const sz = i % 2 === 0 ? 1 : -1;
      const z = sz * (halfW - 0.75);
      const lamp = new THREE.Group();
      lamp.position.set(x, 0, z);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 7.4, 8), metalMat);
      pole.position.y = 3.7;
      pole.castShadow = true;
      lamp.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.0), metalMat);
      arm.position.y = 7.25;
      lamp.add(arm);

      for (const gz of [-0.95, 0, 0.95]) {
        const globe = new THREE.Mesh(globeGeo, globeMat);
        globe.position.set(0, gz === 0 ? 8.05 : 7.5, gz);
        lamp.add(globe);
      }
      root.add(lamp);
    }

    // Bridge name plates on stone plinths at both approaches (both sides)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = sx * (L / 2 + 7);
        const bz = sz * (halfW + 1.5);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.3, 3.6), stoneMat);
        plinth.position.set(bx, 1.15, bz);
        plinth.castShadow = true;
        root.add(plinth);

        const sign = createSignboard('潍河大桥', 'WEIHE RIVER BRIDGE', 3.1, 1.05, '#274b78', '#ffffff', '#e9d8a6');
        sign.position.set(bx, 2.95, bz);
        sign.rotation.y = sz < 0 ? 0 : Math.PI;
        root.add(sign);
        signMats.push(sign.userData.signFrontMat);
      }
    }

    root.userData.globeMat = globeMat;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const globe = group.userData.globeMat as THREE.MeshStandardMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    if (globe) globe.emissiveIntensity = preset === 'night' ? 2.4 : preset === 'dusk' ? 0.9 : 0.12;
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.75 : preset === 'dusk' ? 0.4 : 0.12;
    });
  },
};
