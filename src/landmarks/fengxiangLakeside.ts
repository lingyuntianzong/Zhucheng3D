import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { LandmarkModule } from './types';

/**
 * 南锚点：枫香湖畔（诸城市密州街道南环路 / 湖东一路 · Phase 3B 滨水展示级精修版）
 * 对标 参考图/413_13.jpg 与 417_13.jpg 滨水画质：
 * - 入口石景雕塑广场与「枫香湖畔」主标牌 → 滨水石栏杆漫步道 → 190m 亲水木栈道与暖光地灯 → 双檐六角观景亭
 * - 17~24 层暖陶与米白高层住宅塔楼组团（带分层外挑阳台带、底部商业裙房、阶梯冠顶与温馨夜景窗灯）
 * - 柔和双层多簇绯红/琥珀/金橙枫香树与滨湖绿树列（全面消除尖锐多面体树冠）
 */
export const fengxiangLakesideLandmark: LandmarkModule = {
  id: 'fengxiang_lakeside',
  name: '枫香湖畔',
  excludeRadius: 112,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_fengxiang_lakeside';
    root.position.set(anchor.x, 0, anchor.z);

    // Local +Z faces 湖东一路; Local -X extends west toward Fengxiang Lake shore
    const dirX = anchor.spawn.x - anchor.x;
    const dirZ = anchor.spawn.z - anchor.z;
    root.rotation.y = Math.atan2(dirX, dirZ);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb67f52, roughness: 0.84 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xece7de, roughness: 0.84 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0xc8c0b4, roughness: 0.86 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf0ece4, roughness: 0.78 });
    const roofTerracotta = new THREE.MeshStandardMaterial({ color: 0xc26142, roughness: 0.68 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x6b4534, roughness: 0.62 });
    const poolWaterMat = new THREE.MeshStandardMaterial({ color: 0x3b96be, roughness: 0.18, metalness: 0.2 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3f8446, roughness: 0.9 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x73523b, roughness: 0.92 });
    const mapleDeep = new THREE.MeshStandardMaterial({ color: 0xc44a2c, roughness: 0.84 });
    const mapleBright = new THREE.MeshStandardMaterial({ color: 0xe3813b, roughness: 0.82 });
    const greenDeep = new THREE.MeshStandardMaterial({ color: 0x4b9d56, roughness: 0.85 });
    const greenBright = new THREE.MeshStandardMaterial({ color: 0x72c26b, roughness: 0.82 });

    const bollardLightMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: new THREE.Color(0xffc966),
      emissiveIntensity: 0.2,
      roughness: 0.3,
    });
    const podiumGlassMat = new THREE.MeshStandardMaterial({
      color: 0x325068,
      emissive: new THREE.Color(0xffd794),
      emissiveIntensity: 0.12,
      roughness: 0.22,
      metalness: 0.35,
    });

    const signMats: THREE.MeshStandardMaterial[] = [];
    const facadeMats: THREE.MeshStandardMaterial[] = [];

    const facade = (wall: string, win: string, rows: number, cols: number): THREE.MeshStandardMaterial => {
      const m = createLandmarkFacadeMaterial(wall, win, rows, cols);
      facadeMats.push(m);
      return m;
    };

    // ---------------- 1. Entrance Ceremonial Plaza & Reflecting Water Feature ----------------
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(62, 0.16, 76), stoneMat);
    plaza.position.set(-8, -0.09, 0);
    plaza.receiveShadow = true;
    root.add(plaza);

    // Reflecting landscape pool in front of community entrance wall
    const poolRim = new THREE.Mesh(new THREE.BoxGeometry(20, 0.32, 6.2), darkStoneMat);
    poolRim.position.set(0, 0.16, 29.5);
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(18.8, 0.22, 5.0), poolWaterMat);
    poolWater.position.set(0, 0.22, 29.5);
    root.add(poolRim, poolWater);

    // Curved stone entrance monument wall & signboard
    const signBase = new THREE.Mesh(new THREE.BoxGeometry(18.5, 1.4, 2.0), stoneMat);
    signBase.position.set(0, 0.7, 34.2);
    signBase.castShadow = true;
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(22.0, 4.4, 0.65), darkStoneMat);
    signBack.position.set(0, 2.2, 33.4);
    signBack.castShadow = true;
    root.add(signBase, signBack);

    const sign = createSignboard('枫香湖畔', 'FENGXIANG LAKESIDE · 诸城密州', 16.5, 3.2, '#8b3a28', '#fff8ee', '#f6cd76');
    sign.position.set(0, 3.15, 34.0);
    root.add(sign);
    signMats.push(sign.userData.signFrontMat);

    // Flanked manicured hedges at plaza entrance
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(14, 0.85, 2.2), hedgeMat);
      h.position.set(sx * 19, 0.425, 34);
      h.castShadow = true;
      root.add(h);
    }

    // ---------------- 2. Shimmering Lakeside Inlet Bay + Stone Embankment + Timber Boardwalk ----------------
    // Real OSM Fengxiang Lake shore begins at local x ≈ -210; extend an architectural granite-curbed
    // waterfront bay from x = -56 to x = -228 so the timber boardwalk & pavilion genuinely float over water!
    const bayWaterMat = new THREE.MeshStandardMaterial({
      color: 0x2e8db8,
      roughness: 0.16,
      metalness: 0.26,
      emissive: new THREE.Color(0x164a66),
      emissiveIntensity: 0.12,
    });
    const bayWater = new THREE.Mesh(new THREE.BoxGeometry(182, 0.08, 48), bayWaterMat);
    bayWater.position.set(-146, -0.06, -14);
    root.add(bayWater);

    // Crisp granite embankment walls framing the north, south & east edges of the waterfront bay
    for (const sz of [-1, 1]) {
      const curbWall = new THREE.Mesh(new THREE.BoxGeometry(184, 0.34, 2.6), stoneMat);
      curbWall.position.set(-146, -0.04, -14 + sz * 25.2);
      curbWall.receiveShadow = true;
      root.add(curbWall);
    }
    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.34, 53), stoneMat);
    eastWall.position.set(-54, -0.04, -14);
    eastWall.receiveShadow = true;
    root.add(eastWall);

    // Timber pilings supporting the boardwalk above the water bay
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(188, 0.36, 11.4), deckMat);
    boardwalk.position.set(-130, 0.22, -14);
    boardwalk.receiveShadow = true;
    boardwalk.castShadow = true;
    root.add(boardwalk);

    // Carved white stone posts & handrails along both boardwalk edges
    const dummy = new THREE.Object3D();
    const postCount = 48;
    const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1.05, 0.24), railMat, postCount * 2);
    postInst.castShadow = true;
    let pi = 0;
    for (let i = 0; i < postCount; i++) {
      const bx = -222 + i * 3.92;
      for (const sz of [-1, 1]) {
        dummy.position.set(bx, 0.79, -14 + sz * 5.45);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(pi++, dummy.matrix);
      }
    }
    postInst.instanceMatrix.needsUpdate = true;
    root.add(postInst);

    for (const sz of [-1, 1]) {
      const rz = -14 + sz * 5.45;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(188, 0.14, 0.26), railMat);
      topRail.position.set(-130, 1.26, rz);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(188, 0.42, 0.09), railMat);
      midRail.position.set(-130, 0.79, rz);
      root.add(topRail, midRail);
    }

    // Warm glowing timber promenade bollard lights every 18m
    const lampCount = 20;
    const lampPostInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 8), bronzeMat, lampCount);
    const lampBulbInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8), bollardLightMat, lampCount);
    let li = 0;
    for (let i = 0; i < 10; i++) {
      const bx = -210 + i * 19.5;
      for (const sz of [-1, 1]) {
        const bz = -14 + sz * 4.4;
        dummy.position.set(bx, 0.82, bz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPostInst.setMatrixAt(li, dummy.matrix);

        dummy.position.set(bx, 1.38, bz);
        dummy.updateMatrix();
        lampBulbInst.setMatrixAt(li, dummy.matrix);
        li++;
      }
    }
    lampPostInst.instanceMatrix.needsUpdate = true;
    lampBulbInst.instanceMatrix.needsUpdate = true;
    root.add(lampPostInst, lampBulbInst);

    // ---------------- 3. Double-Tier Hexagonal Lakeside Viewing Pavilion (湖畔双檐六角亭) ----------------
    const pav = new THREE.Group();
    pav.position.set(-222, 0.3, -14);
    const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.45, 6), deckMat);
    pavDeck.position.y = 0.22;
    pavDeck.receiveShadow = true;
    pav.add(pavDeck);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.4, 8), roofTerracotta);
      col.position.set(Math.cos(a) * 7.2, 2.4, Math.sin(a) * 7.2);
      col.castShadow = true;
      pav.add(col);

      // Perimeter wooden sitting bench between pillars
      const bAng = a + Math.PI / 6;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.72), deckMat);
      bench.position.set(Math.cos(bAng) * 6.5, 0.92, Math.sin(bAng) * 6.5);
      bench.rotation.y = -bAng + Math.PI * 0.5;
      pav.add(bench);
    }
    const lowerEave = new THREE.Mesh(new THREE.ConeGeometry(9.6, 2.2, 6), roofTerracotta);
    lowerEave.position.y = 5.5;
    lowerEave.castShadow = true;
    const pavNeck = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 1.35, 6), bronzeMat);
    pavNeck.position.y = 6.95;
    const upperEave = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.7, 6), roofTerracotta);
    upperEave.position.y = 8.8;
    upperEave.castShadow = true;
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), bollardLightMat);
    lantern.position.y = 4.1;
    pav.add(lowerEave, pavNeck, upperEave, lantern);
    root.add(pav);

    // ---------------- 4. Warm Terracotta & Travertine High-Rise Lakeside Towers (17~24F) ----------------
    const towerSpecs: { x: number; z: number; w: number; d: number; h: number; rows: number }[] = [
      { x: 18, z: -26, w: 26, d: 15.5, h: 56, rows: 17 },
      { x: 24, z: 8, w: 28, d: 16, h: 79, rows: 24 },
      { x: 15, z: 42, w: 24, d: 15, h: 66, rows: 20 },
      { x: 50, z: -4, w: 24, d: 15, h: 72, rows: 22 },
    ];
    for (const t of towerSpecs) {
      const wide = facade('#f1e2d2', '#698da8', t.rows, 8);
      const narrow = facade('#eee0cf', '#698da8', t.rows, 4);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(t.w, t.h, t.d),
        [narrow, narrow, stoneMat, stoneMat, wide, wide],
      );
      body.position.set(t.x, t.h * 0.5, t.z);
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      // Architectural balcony ribbon bands every 4 floors for realistic depth
      for (let fy = 12; fy < t.h - 4; fy += 13.2) {
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.7, 0.45, t.d + 0.7), stoneMat);
        ribbon.position.set(t.x, fy, t.z);
        root.add(ribbon);
      }

      // Ground-floor podium with glazed community lobby/retail
      const podium = new THREE.Mesh(new THREE.BoxGeometry(t.w + 3.6, 4.2, t.d + 3.6), darkStoneMat);
      podium.position.set(t.x, 2.1, t.z);
      podium.receiveShadow = true;
      const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(t.w + 3.85, 2.8, t.d + 3.85), podiumGlassMat);
      lobbyGlass.position.set(t.x, 1.8, t.z);
      root.add(podium, lobbyGlass);

      // Warm terracotta crown cornice + stepped rooftop mechanical penthouse
      const crown = new THREE.Mesh(new THREE.BoxGeometry(t.w + 1.8, 2.2, t.d + 1.8), roofTerracotta);
      crown.position.set(t.x, t.h + 1.1, t.z);
      crown.castShadow = true;
      const penthouse = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.56, 3.4, t.d * 0.56), stoneMat);
      penthouse.position.set(t.x, t.h + 3.8, t.z);
      const pentRoof = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.62, 0.7, t.d * 0.62), roofTerracotta);
      pentRoof.position.set(t.x, t.h + 5.7, t.z);
      root.add(crown, penthouse, pentRoof);
    }

    // ---------------- 5. Lush Multi-Lobe Smooth Crimson Maple (枫香) & Lakeside Trees ----------------
    // Placed cleanly along the granite waterfront embankments (z = -43 & z = +16) & entrance plaza — never inside water!
    const treePos: [number, number, boolean, number][] = [
      [-34, -24, true, 1.15],
      [-62, -43, true, 1.25],
      [-92, -43, true, 1.15],
      [-124, -43, true, 1.22],
      [-156, -43, true, 1.18],
      [-188, -43, false, 1.22],
      [-64, 15, true, 1.2],
      [-96, 15, false, 1.15],
      [-128, 15, true, 1.22],
      [-160, 15, true, 1.16],
      [-192, 15, false, 1.2],
      [-30, 22, true, 1.1],
      [-12, 22, false, 1.05],
      [12, 22, true, 1.15],
      [-34, 4, false, 1.2],
      [10, -8, true, 1.15],
    ];

    const sphereMain = new THREE.SphereGeometry(1.85, 10, 8);
    const spherePuff = new THREE.SphereGeometry(1.35, 9, 7);
    treePos.forEach(([tx, tz, isMaple, sc], idx) => {
      const t = new THREE.Group();
      t.position.set(tx, 0, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * sc, 0.32 * sc, 2.7 * sc, 7), trunkMat);
      trunk.position.y = 1.35 * sc;
      t.add(trunk);

      const c1 = new THREE.Mesh(sphereMain, isMaple ? mapleDeep : greenDeep);
      c1.position.y = 3.65 * sc;
      c1.scale.set(1.15 * sc, 0.92 * sc, 1.15 * sc);
      c1.castShadow = true;
      t.add(c1);

      const ang = idx * 1.4;
      const c2 = new THREE.Mesh(spherePuff, isMaple ? mapleBright : greenBright);
      c2.position.set(Math.cos(ang) * 0.72 * sc, 4.55 * sc, Math.sin(ang) * 0.72 * sc);
      c2.scale.set(0.96 * sc, 0.88 * sc, 0.96 * sc);
      c2.castShadow = true;
      t.add(c2);

      const c3 = new THREE.Mesh(spherePuff, isMaple ? mapleBright : greenBright);
      c3.position.set(-Math.cos(ang) * 0.65 * sc, 4.15 * sc, -Math.sin(ang) * 0.65 * sc);
      c3.scale.set(0.84 * sc, 0.8 * sc, 0.84 * sc);
      c3.castShadow = true;
      t.add(c3);

      root.add(t);
    });

    root.userData.windowMats = facadeMats;
    root.userData.podiumGlassMat = podiumGlassMat;
    root.userData.bollardLightMat = bollardLightMat;
    root.userData.bayWaterMat = bayWaterMat;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const wins = group.userData.windowMats as THREE.MeshStandardMaterial[] | undefined;
    const podium = group.userData.podiumGlassMat as THREE.MeshStandardMaterial[] | THREE.MeshStandardMaterial | undefined;
    const bollard = group.userData.bollardLightMat as THREE.MeshStandardMaterial | undefined;
    const bayWater = group.userData.bayWaterMat as THREE.MeshStandardMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;

    const e = preset === 'night' ? 1.12 : preset === 'dusk' ? 0.45 : 0.0;
    wins?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    if (podium && !Array.isArray(podium)) podium.emissiveIntensity = preset === 'night' ? 1.2 : preset === 'dusk' ? 0.52 : 0.1;
    if (bollard) bollard.emissiveIntensity = preset === 'night' ? 2.5 : preset === 'dusk' ? 1.1 : 0.16;
    if (bayWater) {
      bayWater.color.setHex(preset === 'night' ? 0x102a46 : preset === 'dusk' ? 0x3b849c : 0x2e8db8);
      bayWater.emissive.setHex(preset === 'night' ? 0x0b1c30 : preset === 'dusk' ? 0x4b5c62 : 0x164a66);
      bayWater.emissiveIntensity = preset === 'night' ? 0.18 : preset === 'dusk' ? 0.24 : 0.12;
    }
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.95 : preset === 'dusk' ? 0.48 : 0.16;
    });
  },
};
