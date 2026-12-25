import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 主城文化地标：超然台（诸城老城中心，苏轼知密州时所建）
 * 据公开资料：台高约 10.74 米、长 150 余米，台上四周砌 1 米多高的城墙垛口；
 * 从台东侧城墙坡道拾级而上，经台上垂花门进入重檐楼阁；景区含苏东坡纪念馆。
 */
export const chaoranTaiLandmark: LandmarkModule = {
  id: 'chaoran_tai',
  name: '超然台',
  excludeRadius: 130,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_chaoran_tai';
    root.position.set(anchor.x, 0, anchor.z);

    // Face the front (+Z local) toward the nearest road (北关街)
    const dirX = anchor.spawn.x - anchor.x;
    const dirZ = anchor.spawn.z - anchor.z;
    root.rotation.y = Math.atan2(dirX, dirZ);

    const wallStone = new THREE.MeshStandardMaterial({ color: 0xbfb6a6, roughness: 0.92 });
    const plinthStone = new THREE.MeshStandardMaterial({ color: 0xa79d8c, roughness: 0.95 });
    const parapetMat = new THREE.MeshStandardMaterial({ color: 0xb3a998, roughness: 0.9 });
    const vermilion = new THREE.MeshStandardMaterial({ color: 0xb23b32, roughness: 0.65 });
    const roofTile = new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.62 });
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xdcd6ca, roughness: 0.92 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffc86b,
      emissive: new THREE.Color(0xffaa33),
      emissiveIntensity: 0.25,
    });
    const signMats: THREE.MeshStandardMaterial[] = [];

    const TER = 10.74; // terrace height (m)
    const HALF_L = 60; // terrace half length along X (total 120 m)
    const HALF_D = 20; // terrace half depth along Z

    // Forecourt plaza (just below road level)
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(100, 0.1, 26), plazaMat);
    plaza.position.set(0, -0.07, 34);
    plaza.receiveShadow = true;
    root.add(plaza);

    // Stepped ancient terrace base
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(HALF_L * 2 + 2.4, 1.4, HALF_D * 2 + 2.4), plinthStone);
    plinth.position.set(0, 0.7, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);

    const terrace = new THREE.Mesh(new THREE.BoxGeometry(HALF_L * 2, TER - 1.4, HALF_D * 2), wallStone);
    terrace.position.set(0, 1.4 + (TER - 1.4) / 2, 0);
    terrace.castShadow = true;
    terrace.receiveShadow = true;
    root.add(terrace);

    // ---- Battlements (城墙垛口) around the terrace top ----
    const parapetH = 0.7;
    const merlonH = 0.9;
    for (const sz of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(HALF_L * 2, parapetH, 0.55), parapetMat);
      base.position.set(0, TER + parapetH / 2, sz * (HALF_D - 0.25));
      root.add(base);
    }
    for (const sx of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, parapetH, HALF_D * 2), parapetMat);
      base.position.set(sx * (HALF_L - 0.25), TER + parapetH / 2, 0);
      root.add(base);
    }

    const merlonsX: [number, number][] = [];
    for (let x = -HALF_L + 2; x <= HALF_L - 2; x += 3.0) {
      merlonsX.push([x, HALF_D - 0.25]);
      merlonsX.push([x, -(HALF_D - 0.25)]);
    }
    const merlonsZ: [number, number][] = [];
    for (let z = -HALF_D + 2.5; z <= HALF_D - 2.5; z += 3.0) {
      merlonsZ.push([HALF_L - 0.25, z]);
      merlonsZ.push([-(HALF_L - 0.25), z]);
    }
    const merlonInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.6, merlonH, 0.5),
      parapetMat,
      merlonsX.length + merlonsZ.length,
    );
    merlonInst.castShadow = true;
    const dummy = new THREE.Object3D();
    let mi = 0;
    for (const [mx, mz] of merlonsX) {
      dummy.position.set(mx, TER + parapetH + merlonH / 2, mz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      merlonInst.setMatrixAt(mi++, dummy.matrix);
    }
    for (const [mx, mz] of merlonsZ) {
      dummy.position.set(mx, TER + parapetH + merlonH / 2, mz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      merlonInst.setMatrixAt(mi++, dummy.matrix);
    }
    merlonInst.instanceMatrix.needsUpdate = true;
    root.add(merlonInst);

    // ---- East-side terraced ramp (台东侧城墙坡道) ----
    const rampLen = Math.hypot(21, TER);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.9, 7.5), wallStone);
    ramp.position.set(HALF_L + 10.2, TER / 2 + 0.1, 0);
    ramp.rotation.z = -Math.atan2(TER, 21);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    root.add(ramp);
    // ramp side curbs
    for (const sz of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.75, 0.5), parapetMat);
      curb.position.set(HALF_L + 10.2, TER / 2 + 0.6, sz * 3.6);
      curb.rotation.z = -Math.atan2(TER, 21);
      root.add(curb);
    }

    // ---- Main double-eave pavilion on the terrace ----
    const hall1 = new THREE.Mesh(new THREE.BoxGeometry(28, 6.8, 15), vermilion);
    hall1.position.set(0, TER + 3.4, -4);
    hall1.castShadow = true;
    root.add(hall1);

    const eave1 = new THREE.Mesh(new THREE.ConeGeometry(23, 4.4, 4), roofTile);
    eave1.rotation.y = Math.PI / 4;
    eave1.scale.set(1.16, 1, 0.82);
    eave1.position.set(0, TER + 6.8 + 1.5, -4);
    eave1.castShadow = true;
    root.add(eave1);

    const hall2 = new THREE.Mesh(new THREE.BoxGeometry(18, 5.0, 10), vermilion);
    hall2.position.set(0, TER + 12.3, -4);
    hall2.castShadow = true;
    root.add(hall2);

    const eave2 = new THREE.Mesh(new THREE.ConeGeometry(16.5, 4.8, 4), roofTile);
    eave2.rotation.y = Math.PI / 4;
    eave2.scale.set(1.16, 1, 0.82);
    eave2.position.set(0, TER + 17.0, -4);
    eave2.castShadow = true;
    root.add(eave2);

    // Warm night uplight band under the upper eave
    const glow = new THREE.Mesh(new THREE.BoxGeometry(19, 0.8, 11), lanternMat);
    glow.position.set(0, TER + 14.5, -4);
    root.add(glow);

    // ---- 垂花门 on the front edge of the terrace ----
    const gate = new THREE.Group();
    gate.position.set(0, TER, HALF_D - 2.2);
    for (const px of [-2.8, 2.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.4, 0.7), vermilion);
      post.position.set(px, 1.7, 0);
      post.castShadow = true;
      gate.add(post);
    }
    const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.7, 1.1), vermilion);
    gateBeam.position.set(0, 3.5, 0);
    gate.add(gateBeam);
    const gateRoof = new THREE.Mesh(new THREE.ConeGeometry(5.0, 1.9, 4), roofTile);
    gateRoof.rotation.y = Math.PI / 4;
    gateRoof.scale.set(1.1, 1, 0.6);
    gateRoof.position.set(0, 4.85, 0);
    gateRoof.castShadow = true;
    gate.add(gateRoof);
    root.add(gate);

    // ---- 苏东坡纪念馆 wing (west side of the terrace) ----
    const museum = new THREE.Mesh(new THREE.BoxGeometry(22, 5.2, 13), wallStone);
    museum.position.set(-36, TER + 2.6, -5);
    museum.castShadow = true;
    root.add(museum);
    const museumRoof = new THREE.Mesh(new THREE.ConeGeometry(16, 3.6, 4), roofTile);
    museumRoof.rotation.y = Math.PI / 4;
    museumRoof.scale.set(1.25, 1, 0.95);
    museumRoof.position.set(-36, TER + 5.2 + 1.6, -5);
    museumRoof.castShadow = true;
    root.add(museumRoof);
    const museumSign = createSignboard('苏东坡纪念馆', '', 9.5, 1.5, '#5e2a24', '#ffeec7', '#e6b85c');
    museumSign.position.set(-36, TER + 3.3, 1.7);
    root.add(museumSign);
    signMats.push(museumSign.userData.signFrontMat);

    // ---- Front staircase from the forecourt plaza up to the terrace ----
    const stepCount = 6;
    for (let i = 0; i < stepCount; i++) {
      const sh = (TER / stepCount) * (i + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 1.3), plinthStone);
      step.position.set(0, sh - 0.25 - 1.0, HALF_D + 1 + (stepCount - 1 - i) * 1.15);
      root.add(step);
    }

    // ---- Plaques: 苏轼手书「超然台」 on the terrace front & a lower gate plaque ----
    const plaque = createSignboard('超然台', 'CHAORAN TERRACE · ZHUCHENG', 9.5, 2.5, '#6d2420', '#ffe9b8', '#e6b85c');
    plaque.position.set(0, TER - 3.3, HALF_D + 0.35);
    root.add(plaque);
    signMats.push(plaque.userData.signFrontMat);

    // ---- Forecourt maple & pine trees ----
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x75523b, roughness: 0.92 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x4e8f5c, roughness: 0.88, flatShading: true });
    const mapleMat = new THREE.MeshStandardMaterial({ color: 0xc9623a, roughness: 0.86, flatShading: true });
    const treePos: [number, number, boolean][] = [
      [-40, 30, true],
      [40, 30, true],
      [-44, 38, false],
      [44, 38, false],
    ];
    for (const [tx, tz, isMaple] of treePos) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.4, 2.8, 6), trunkMat);
      trunk.position.set(tx, 1.4, tz);
      root.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 0), isMaple ? mapleMat : pineMat);
      crown.position.set(tx, 4.4, tz);
      crown.scale.set(1.05, 1.25, 1.05);
      crown.castShadow = true;
      root.add(crown);
    }

    root.userData.lanternMat = lanternMat;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const l = group.userData.lanternMat as THREE.MeshStandardMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    if (l) l.emissiveIntensity = preset === 'night' ? 1.5 : preset === 'dusk' ? 0.75 : 0.15;
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.0 : preset === 'dusk' ? 0.5 : 0.15;
    });
  },
};
