import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt, buildConformingBoxStrip, localToWorld } from './terrainHelpers';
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
    const rotY = Math.atan2(dirX, dirZ);
    root.rotation.y = rotY;

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const toWorld = (lx: number, lz: number): [number, number] => localToWorld(anchor.x, anchor.z, rotY, lx, lz);
    const evalWalkY = (wx: number, wz: number): number =>
      Math.max(terrainField.getLandHeight(wx, wz), terrainField.getWaterSurfaceY(wx, wz) + 0.75) - anchorY + 0.25;
    const walkY = (lx: number, lz: number): number => {
      const [wx, wz] = toWorld(lx, lz);
      return evalWalkY(wx, wz);
    };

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
    addFoundationSkirt(root, -8, 0, 62.2, 76.2, 3.2, darkStoneMat, -0.04);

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

    // ---------------- 2. Hillside-Conforming Lakeside Timber Boardwalk, Granite Curbs & Support Pilings ----------------
    // Descends gracefully along the real Fengxiang hillside toward Fengxiang Lake (WP 16) at lx = -222!
    const bwStart = -222;
    const bwEnd = -40;
    const bwSegs = 18;
    const bwZ = -14;

    const boardwalk = buildConformingBoxStrip(
      bwStart,
      bwEnd,
      bwSegs,
      11.4,
      0.36,
      bwZ,
      -0.02,
      toWorld,
      evalWalkY,
      deckMat,
      { castShadow: true, receiveShadow: true },
    );
    root.add(boardwalk);

    // Flanking north & south granite retaining ledges hugging both edges of the descending boardwalk
    for (const sz of [-1, 1]) {
      const curbWall = buildConformingBoxStrip(
        bwStart,
        bwEnd,
        bwSegs,
        1.1,
        0.82,
        bwZ + sz * 6.2,
        -0.22,
        toWorld,
        evalWalkY,
        stoneMat,
        { castShadow: true, receiveShadow: true },
      );
      root.add(curbWall);
    }

    // Real vertical timber/concrete support pilings every ~10m beneath both sides of the boardwalk
    for (let bx = -218; bx <= -44; bx += 10) {
      const [mwx, mwz] = toWorld(bx, bwZ);
      const beamTopY = evalWalkY(mwx, mwz) - 0.16;
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 10.6), bronzeMat);
      crossBeam.position.set(bx, beamTopY - 0.17, bwZ);
      root.add(crossBeam);

      for (const sz of [-1, 1]) {
        const bz = bwZ + sz * 4.8;
        const [pwx, pwz] = toWorld(bx, bz);
        const topY = evalWalkY(pwx, pwz) - 0.12;
        const botY =
          Math.min(terrainField.getTerrainMeshHeight(pwx, pwz), terrainField.getWaterSurfaceY(pwx, pwz)) -
          2.0 -
          anchorY;
        const pilingH = Math.max(1.5, topY - botY);
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, pilingH, 8), darkStoneMat);
        piling.position.set(bx, topY - pilingH * 0.5, bz);
        piling.castShadow = true;
        root.add(piling);
      }
    }

    // Carved white stone posts & conforming handrails along both boardwalk edges
    const dummy = new THREE.Object3D();
    const postCount = 48;
    const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1.05, 0.24), railMat, postCount * 2);
    postInst.castShadow = true;
    let pi = 0;
    for (let i = 0; i < postCount; i++) {
      const bx = bwStart + (i / (postCount - 1)) * (bwEnd - bwStart);
      for (const sz of [-1, 1]) {
        const bz = bwZ + sz * 5.45;
        dummy.position.set(bx, walkY(bx, bz) + 0.57, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(pi++, dummy.matrix);
      }
    }
    postInst.instanceMatrix.needsUpdate = true;
    root.add(postInst);

    for (const sz of [-1, 1]) {
      const rz = bwZ + sz * 5.45;
      const topRail = buildConformingBoxStrip(
        bwStart,
        bwEnd,
        bwSegs,
        0.26,
        0.14,
        rz,
        1.04,
        toWorld,
        evalWalkY,
        railMat,
        { castShadow: true },
      );
      const midRail = buildConformingBoxStrip(
        bwStart,
        bwEnd,
        bwSegs,
        0.09,
        0.42,
        rz,
        0.57,
        toWorld,
        evalWalkY,
        railMat,
      );
      root.add(topRail, midRail);
    }

    // Warm glowing timber promenade bollard lights every ~19m
    const lampCount = 20;
    const lampPostInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 8), bronzeMat, lampCount);
    const lampBulbInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8), bollardLightMat, lampCount);
    let li = 0;
    for (let i = 0; i < 10; i++) {
      const bx = -212 + i * 18.5;
      for (const sz of [-1, 1]) {
        const bz = bwZ + sz * 4.4;
        const wy = walkY(bx, bz);
        dummy.position.set(bx, wy + 0.6, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPostInst.setMatrixAt(li, dummy.matrix);

        dummy.position.set(bx, wy + 1.16, bz);
        dummy.updateMatrix();
        lampBulbInst.setMatrixAt(li, dummy.matrix);
        li++;
      }
    }
    lampPostInst.instanceMatrix.needsUpdate = true;
    lampBulbInst.instanceMatrix.needsUpdate = true;
    root.add(lampPostInst, lampBulbInst);

    // ---------------- 3. Double-Tier Hexagonal Lakeside Viewing Pavilion (湖畔双檐六角亭) ----------------
    const pavY = walkY(-222, bwZ);
    const pav = new THREE.Group();
    pav.position.set(-222, pavY, bwZ);
    const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.45, 6), deckMat);
    pavDeck.position.y = 0.22;
    pavDeck.receiveShadow = true;
    pav.add(pavDeck);

    // 6 sturdy concrete lakefront support piers + core column descending -5.5m into Fengxiang Lake bed
    const pavCenterPier = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 5.6, 8), darkStoneMat);
    pavCenterPier.position.y = -2.75;
    pav.add(pavCenterPier);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const lakePier = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 5.6, 8), darkStoneMat);
      lakePier.position.set(Math.cos(a) * 7.8, -2.75, Math.sin(a) * 7.8);
      lakePier.castShadow = true;
      pav.add(lakePier);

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

      // Ground-floor podium with glazed community lobby/retail + -3.2m foundation skirt
      const podium = new THREE.Mesh(new THREE.BoxGeometry(t.w + 3.6, 4.2, t.d + 3.6), darkStoneMat);
      podium.position.set(t.x, 2.1, t.z);
      podium.receiveShadow = true;
      addFoundationSkirt(root, t.x, t.z, t.w + 3.6, t.d + 3.6, 3.2, darkStoneMat, 0.05);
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
      const [twx, twz] = toWorld(tx, tz);
      if (terrainField.isInWaterBasin(twx, twz)) return;
      const t = new THREE.Group();
      t.position.set(tx, terrainField.getLandHeight(twx, twz) - anchorY - 0.35, tz);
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
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const wins = group.userData.windowMats as THREE.MeshStandardMaterial[] | undefined;
    const podium = group.userData.podiumGlassMat as THREE.MeshStandardMaterial[] | THREE.MeshStandardMaterial | undefined;
    const bollard = group.userData.bollardLightMat as THREE.MeshStandardMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;

    const e = preset === 'night' ? 1.12 : preset === 'dusk' ? 0.45 : 0.0;
    wins?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    if (podium && !Array.isArray(podium)) podium.emissiveIntensity = preset === 'night' ? 1.2 : preset === 'dusk' ? 0.52 : 0.1;
    if (bollard) bollard.emissiveIntensity = preset === 'night' ? 2.5 : preset === 'dusk' ? 1.1 : 0.16;
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.95 : preset === 'dusk' ? 0.48 : 0.16;
    });
  },
};
