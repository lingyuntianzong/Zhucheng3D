import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createSignboard } from './signage';
import { buildConformingBoxStrip, evalPitchAlongX, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/**
 * Ornate Chinese 5-globe magnolia bridge lamp (玉兰华灯) matching both
 * refs/weihe_bridge/濰河在諸城的部分_jpg.jpg and 参考图/417_13.jpg!
 */
function createMagnoliaLamp(
  poleMat: THREE.Material,
  goldTrimMat: THREE.Material,
  globeMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  // Ornate pedestal base + tapered cream-steel mast
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.05, 8), poleMat);
  base.position.y = 0.525;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 8), goldTrimMat);
  collar.position.y = 1.08;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 6.4, 8), poleMat);
  mast.position.y = 4.25;
  mast.castShadow = true;
  g.add(base, collar, mast);

  // Decorative crown calyx + 4 radial curving arms holding frosted globes + 1 top central globe
  const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.38, 8), goldTrimMat);
  calyx.position.y = 7.42;
  g.add(calyx);

  const globeGeo = new THREE.SphereGeometry(0.29, 10, 8);
  const topGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), globeMat);
  topGlobe.position.y = 8.45;
  const topStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 6), goldTrimMat);
  topStem.position.y = 7.9;
  g.add(topStem, topGlobe);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.15, 6), goldTrimMat);
    arm.position.set(dx * 0.5, 7.65, dz * 0.5);
    arm.rotation.z = -dx * 0.92;
    arm.rotation.x = dz * 0.92;
    g.add(arm);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.14, 8), goldTrimMat);
    cup.position.set(dx * 0.95, 7.82, dz * 0.95);
    const globe = new THREE.Mesh(globeGeo, globeMat);
    globe.position.set(dx * 0.95, 8.12, dz * 0.95);
    g.add(cup, globe);
  }

  return g;
}

/** Traditional hexagonal red-eave riverbank pavilion tucked beside the Weihe bridge abutment (ref photo) */
function createRiverbankPavilion(
  stoneMat: THREE.Material,
  pillarMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 0.5, 6), stoneMat);
  floor.position.y = 0.25;
  floor.receiveShadow = true;
  g.add(floor);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 8), pillarMat);
    col.position.set(Math.cos(a) * 3.8, 2.2, Math.sin(a) * 3.8);
    col.castShadow = true;
    g.add(col);
  }
  const eave1 = new THREE.Mesh(new THREE.ConeGeometry(5.6, 1.45, 6), roofMat);
  eave1.position.y = 4.45;
  eave1.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.9, 6), pillarMat);
  neck.position.y = 5.3;
  const eave2 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.85, 6), roofMat);
  eave2.position.y = 6.55;
  eave2.castShadow = true;
  g.add(eave1, neck, eave2);
  return g;
}

/**
 * 北锚点：潍河大桥（北环路跨潍河 · Phase 3B 实景与展示级精修版）
 * 严格融合 refs/weihe_bridge/濰河在諸城的部分_jpg.jpg 与 参考图/417_13.jpg（汤逊湖桥质感）：
 * - 汉白玉雕花望柱与栏板、暖色花岗岩人行道、厚重混凝土边梁与锥形桥墩
 * - 复古五球白玉兰华灯（两侧对称排列，黄昏/深夜暖光璀璨）+ 桥面花钵小品
 * - 桥头石质纪念碑与桥名牌 + 南岸桥头红顶六角滨水观景亭与垂柳绿荫
 */
export const weiheBridgeLandmark: LandmarkModule = {
  id: 'weihe_bridge',
  name: '潍河大桥',
  excludeRadius: 65,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_weihe_bridge';
    // Center directly on the true OSM dual-carriageway Weihe Bridge centerline
    // (Northbound [283.16,-3534.8]->[641.56,-3516.42] & Southbound [281.33,-3523.84]->[637.18,-3502.87])
    const rootX = 460.8;
    const rootZ = -3518.8;
    const rotY = Math.atan2(-20.97, 355.85); // Exact bridge heading along local +X
    root.position.set(rootX, 0, rootZ);
    root.rotation.y = rotY;

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const toWorld = (lx: number, lz: number): [number, number] => localToWorld(rootX, rootZ, rotY, lx, lz);
    const evalBridgeY = (wx: number, wz: number): number => terrainField.getHeight(wx, wz) - anchorY;
    const bridgeY = (lx: number, lz: number): number => {
      const [wx, wz] = toWorld(lx, lz);
      return evalBridgeY(wx, wz);
    };
    const landY = (lx: number, lz: number): number => {
      const [wx, wz] = toWorld(lx, lz);
      return terrainField.getLandHeight(wx, wz) - anchorY;
    };

    const L = 364;
    const halfW = 15.6; // Cleanly spans both dual carriageways (25.9m total) + 2.5m outer granite walkways!
    const segs = 32; // ~11.8m per segment smoothly hugs C1-continuous cos^2 arch curve!

    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.78 });
    const marbleCarvedMat = new THREE.MeshStandardMaterial({ color: 0xe7e2d8, roughness: 0.84 });
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xe6c8a8, roughness: 0.88 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb6bec7, roughness: 0.9 });
    const girderMat = new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.88 });
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0xebe6db, roughness: 0.45, metalness: 0.35 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xc89b4b, roughness: 0.38, metalness: 0.65 });
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x7b6352, roughness: 0.82 });
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0x4b9955, roughness: 0.86 });
    const redPillarMat = new THREE.MeshStandardMaterial({ color: 0x9b2d26, roughness: 0.65 });
    const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x5c3632, roughness: 0.68 });
    const dividerMat = new THREE.MeshStandardMaterial({ color: 0xe9b836, roughness: 0.6 });

    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfff7e2,
      emissive: new THREE.Color(0xffd782),
      emissiveIntensity: 0.16,
      roughness: 0.28,
    });
    const signMats: THREE.MeshStandardMaterial[] = [];

    // 1. Structural deck slab (strictly under arterial road ribbon y=+0.034 so lane markings stay razor crisp)
    const deck = buildConformingBoxStrip(
      -(L * 0.5 + 7),
      L * 0.5 + 7,
      segs,
      halfW * 2,
      0.2,
      0,
      -0.11,
      toWorld,
      evalBridgeY,
      deckMat,
      { receiveShadow: true, castShadow: false },
    );
    root.add(deck);

    // Outer concrete fascia beams flanking the bridge edge + tapered piers extending into Weihe River
    for (const sz of [-1, 1]) {
      const fascia = buildConformingBoxStrip(
        -(L * 0.5 + 7),
        L * 0.5 + 7,
        segs,
        0.58,
        0.78,
        sz * (halfW + 0.12),
        -0.34,
        toWorld,
        evalBridgeY,
        girderMat,
        { receiveShadow: true, castShadow: true },
      );
      root.add(fascia);
    }

    // Tapered reinforced-concrete bridge piers + graceful shallow haunched arch soffits between spans
    const pierXs = [-144, -108, -72, -36, 0, 36, 72, 108, 144];
    for (let i = 0; i < pierXs.length; i++) {
      const px = pierXs[i];
      const py = bridgeY(px, 0);
      const pierCap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, halfW * 2.04), girderMat);
      pierCap.position.set(px, py - 0.44, 0);
      root.add(pierCap);
      for (const pz of [-halfW + 1.4, 0, halfW - 1.4]) {
        const [pwx, pwz] = toWorld(px, pz);
        const topY = py - 0.44;
        const botY =
          Math.min(terrainField.getWaterSurfaceY(pwx, pwz), terrainField.getTerrainMeshHeight(pwx, pwz)) -
          2.5 -
          anchorY;
        const colH = Math.max(2.2, topY - botY);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.48, colH, 10), girderMat);
        col.position.set(px, topY - colH * 0.5, pz);
        root.add(col);
      }
      // Subtle cantilevered concrete arch haunches bridging adjacent spans (engineering bridge silhouette!)
      if (i < pierXs.length - 1) {
        const midX = (px + pierXs[i + 1]) * 0.5;
        for (const sz of [-1, 1]) {
          const hz = sz * (halfW - 0.1);
          const lxL = px + 5.2;
          const lxR = pierXs[i + 1] - 5.2;
          const haunchL = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 0.52), girderMat);
          haunchL.position.set(lxL, bridgeY(lxL, hz) - 0.68, hz);
          haunchL.rotation.z = 0.08 + evalPitchAlongX(lxL, hz, toWorld, evalBridgeY);
          const haunchR = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 0.52), girderMat);
          haunchR.position.set(lxR, bridgeY(lxR, hz) - 0.68, hz);
          haunchR.rotation.z = -0.08 + evalPitchAlongX(lxR, hz, toWorld, evalBridgeY);
          const spanRib = new THREE.Mesh(new THREE.BoxGeometry(16, 0.36, 0.48), girderMat);
          spanRib.position.set(midX, bridgeY(midX, hz) - 0.48, hz);
          spanRib.rotation.z = evalPitchAlongX(midX, hz, toWorld, evalBridgeY);
          root.add(haunchL, haunchR, spanRib);
        }
      }
    }

    // Crisp white pedestrian zebra crossings at West & East bridge approaches (matching 01_satellite_top.png!)
    const approachStripeMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.8 });
    const approachZebra = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.015, 0.56), approachStripeMat, 32);
    approachZebra.userData.nonCollidable = true;
    const zDummy = new THREE.Object3D();
    let azi = 0;
    for (const ax of [-(L * 0.5 + 14), L * 0.5 + 14]) {
      for (let k = 0; k < 16; k++) {
        const az = -10.8 + k * 1.44;
        zDummy.position.set(ax, bridgeY(ax, az) + 0.044, az);
        zDummy.rotation.set(0, 0, evalPitchAlongX(ax, az, toWorld, evalBridgeY));
        zDummy.scale.set(1, 1, 1);
        zDummy.updateMatrix();
        approachZebra.setMatrixAt(azi++, zDummy.matrix);
      }
    }
    approachZebra.instanceMatrix.needsUpdate = true;
    root.add(approachZebra);

    // Sloped stone riverbank embankments + waterside steel safety railings at both abutments
    // (Directly grounded in refs/weihe_bridge/濰河在諸城的部分_jpg.jpg!)
    const bankSlopeMat = new THREE.MeshStandardMaterial({ color: 0xaeb3b8, roughness: 0.9 });
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.45, metalness: 0.55 });
    for (const sx of [-1, 1]) {
      const bankX = sx * (L * 0.5 + 4);
      // Wide granite abutment wingwalls & sloped stone revetment descending into the water
      for (const sz of [-1, 1]) {
        const wingX = bankX + sx * 6;
        const wingZ = sz * (halfW + 17);
        const wing = new THREE.Mesh(new THREE.BoxGeometry(16, 2.8, 34), bankSlopeMat);
        wing.position.set(wingX, landY(wingX, wingZ) - 1.15, wingZ);
        wing.rotation.z = sx * -0.18;
        wing.receiveShadow = true;
        root.add(wing);

        // Waterside steel safety railing segmented along embankment promenade to hug bank slope
        const railX = bankX - sx * 1.2;
        for (let k = 0; k < 4; k++) {
          const zMid = sz * (halfW + 5 + k * 8);
          const yA = landY(railX, zMid - 4);
          const yB = landY(railX, zMid + 4);
          const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 8.05), railSteelMat);
          railBar.position.set(railX, (yA + yB) * 0.5 + 0.45, zMid);
          railBar.rotation.x = -Math.atan2(yB - yA, 8);
          root.add(railBar);
        }
      }
    }

    // Warm sunlit granite pedestrian sidewalks along both edges (reference image 417_13!)
    for (const sz of [-1, 1]) {
      const walk = buildConformingBoxStrip(
        -(L * 0.5 + 7),
        L * 0.5 + 7,
        segs,
        2.35,
        0.14,
        sz * (halfW - 1.2),
        0.03,
        toWorld,
        evalBridgeY,
        sidewalkMat,
        { receiveShadow: true, castShadow: false },
      );
      root.add(walk);

      const curb = buildConformingBoxStrip(
        -(L * 0.5 + 7),
        L * 0.5 + 7,
        segs,
        0.24,
        0.16,
        sz * (halfW - 2.35),
        0.06,
        toWorld,
        evalBridgeY,
        marbleMat,
      );
      root.add(curb);
    }

    // Low reflective dashed yellow central median bumpers seated cleanly in the gap between the dual decks
    const dummy = new THREE.Object3D();
    const bumperCount = 44;
    const bumpers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.1, 0.45), dividerMat, bumperCount);
    for (let i = 0; i < bumperCount; i++) {
      const bx = -L * 0.48 + i * 8.0;
      dummy.position.set(bx, bridgeY(bx, -1.1) + 0.05, -1.1);
      dummy.rotation.set(0, 0, evalPitchAlongX(bx, -1.1, toWorld, evalBridgeY));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bumpers.setMatrixAt(i, dummy.matrix);
    }
    bumpers.instanceMatrix.needsUpdate = true;
    root.add(bumpers);

    // 2. Carved White Marble Balustrade (汉白玉望柱 + 柱头莲花帽 + 雕花栏板)
    const postSpacing = 3.2;
    const postCount = Math.floor(L / postSpacing) + 1;
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 1.18, 0.28), marbleMat, postCount * 2);
    const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 8, 6), marbleMat, postCount * 2);
    posts.castShadow = true;

    let pi = 0;
    for (let i = 0; i < postCount; i++) {
      const x = -L * 0.5 + i * postSpacing;
      for (const sz of [-1, 1]) {
        const z = sz * (halfW - 0.22);
        const by = bridgeY(x, z);
        dummy.position.set(x, by + 0.65, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        posts.setMatrixAt(pi, dummy.matrix);

        dummy.position.set(x, by + 1.32, z);
        dummy.scale.set(1, 0.82, 1);
        dummy.updateMatrix();
        caps.setMatrixAt(pi, dummy.matrix);
        pi++;
      }
    }
    posts.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    root.add(posts, caps);

    for (const sz of [-1, 1]) {
      const z = sz * (halfW - 0.22);
      const topRail = buildConformingBoxStrip(
        -(L * 0.5 + 5),
        L * 0.5 + 5,
        segs,
        0.3,
        0.15,
        z,
        1.16,
        toWorld,
        evalBridgeY,
        marbleMat,
        { castShadow: true },
      );
      const panel = buildConformingBoxStrip(
        -(L * 0.5 + 5),
        L * 0.5 + 5,
        segs,
        0.11,
        0.54,
        z,
        0.66,
        toWorld,
        evalBridgeY,
        marbleCarvedMat,
      );
      const plinth = buildConformingBoxStrip(
        -(L * 0.5 + 5),
        L * 0.5 + 5,
        segs,
        0.38,
        0.28,
        z,
        0.18,
        toWorld,
        evalBridgeY,
        marbleMat,
      );
      root.add(topRail, panel, plinth);
    }

    // 3. Ornate 5-Globe Magnolia Bridge Lamps (symmetric pairs every 34m on both edges!)
    // Plus warm additive glow pools painted on the deck sidewalks at dusk & night
    const poolCanvas = document.createElement('canvas');
    poolCanvas.width = 128;
    poolCanvas.height = 128;
    const pctx = poolCanvas.getContext('2d')!;
    const pgrad = pctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    pgrad.addColorStop(0, 'rgba(255, 224, 148, 0.9)');
    pgrad.addColorStop(0.45, 'rgba(255, 196, 102, 0.36)');
    pgrad.addColorStop(1, 'rgba(255, 170, 72, 0.0)');
    pctx.fillStyle = pgrad;
    pctx.fillRect(0, 0, 128, 128);
    const poolTex = new THREE.CanvasTexture(poolCanvas);
    poolTex.colorSpace = THREE.SRGBColorSpace;
    const bridgePoolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const poolPlane = new THREE.PlaneGeometry(13.5, 13.5);
    poolPlane.rotateX(-Math.PI * 0.5);
    const poolPositions: [number, number][] = [];

    for (let x = -170; x <= 170; x += 34) {
      for (const sz of [-1, 1]) {
        const lz = sz * (halfW - 0.85);
        const lamp = createMagnoliaLamp(lampPoleMat, goldTrimMat, globeMat);
        lamp.position.set(x, bridgeY(x, lz) + 0.08, lz);
        root.add(lamp);
        poolPositions.push([x, sz * (halfW - 2.6)]);
      }
    }
    const bridgePools = new THREE.InstancedMesh(poolPlane, bridgePoolMat, poolPositions.length);
    bridgePools.userData.nonCollidable = true;
    poolPositions.forEach(([px, pz], idx) => {
      dummy.position.set(px, bridgeY(px, pz) + 0.11, pz);
      dummy.rotation.set(0, 0, evalPitchAlongX(px, pz, toWorld, evalBridgeY));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bridgePools.setMatrixAt(idx, dummy.matrix);
    });
    bridgePools.instanceMatrix.needsUpdate = true;
    root.add(bridgePools);

    // Decorative classical stone flower urns lining the sidewalk between lamps (参考图/417_13!)
    const urnCoords: [number, number][] = [];
    for (let x = -153; x <= 153; x += 34) {
      urnCoords.push([x, halfW - 1.95]);
      urnCoords.push([x, -(halfW - 1.95)]);
    }
    const urnBase = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.24, 0.52, 10), planterMat, urnCoords.length);
    const urnFoliage = new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 8, 6), shrubMat, urnCoords.length);
    urnCoords.forEach(([ux, uz], i) => {
      const by = bridgeY(ux, uz);
      dummy.position.set(ux, by + 0.36, uz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      urnBase.setMatrixAt(i, dummy.matrix);

      dummy.position.set(ux, by + 0.72, uz);
      dummy.scale.set(1.15, 0.72, 1.15);
      dummy.updateMatrix();
      urnFoliage.setMatrixAt(i, dummy.matrix);
    });
    urnBase.instanceMatrix.needsUpdate = true;
    urnFoliage.instanceMatrix.needsUpdate = true;
    root.add(urnBase, urnFoliage);

    // 4. Bridge-head Stone Monuments & Nameplates at all 4 approaches (steles extended -1.8m below deck!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = sx * (L * 0.5 + 8.5);
        const bz = sz * (halfW + 1.4);
        const by = bridgeY(bx, bz);
        const stele = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.0, 4.0), marbleMat);
        stele.position.set(bx, by + 0.7, bz);
        stele.castShadow = true;
        const steleCap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 4.4), marbleCarvedMat);
        steleCap.position.set(bx, by + 3.35, bz);
        root.add(stele, steleCap);

        const sign = createSignboard('潍河大桥', 'WEIHE RIVER BRIDGE · 诸城', 3.4, 1.15, '#1e4a7a', '#fffaf0', '#ecc978');
        sign.position.set(bx, by + 2.25, bz + sz * -0.01);
        sign.rotation.y = sz < 0 ? 0 : Math.PI;
        root.add(sign);
        signMats.push(sign.userData.signFrontMat);
      }
    }

    // 5. Riverside Hexagonal Pavilion & Lush Weeping Willows beside West Bank Abutment (from real Wikimedia photo!)
    const pavX = -L * 0.5 + 16;
    const pavZ = halfW + 16;
    const pavilion = createRiverbankPavilion(marbleCarvedMat, redPillarMat, roofTileMat);
    const pavPlinth = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 2.0, 6), marbleCarvedMat);
    pavPlinth.position.y = -0.98;
    pavPlinth.receiveShadow = true;
    pavilion.add(pavPlinth);
    pavilion.position.set(pavX, landY(pavX, pavZ), pavZ);
    root.add(pavilion);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x73553d, roughness: 0.92 });
    const willowDark = new THREE.MeshStandardMaterial({ color: 0x4a9b53, roughness: 0.85 });
    const willowHi = new THREE.MeshStandardMaterial({ color: 0x73c46c, roughness: 0.82 });
    const willowCoords: [number, number, number][] = [
      [-L * 0.5 + 4, halfW + 14, 1.35],
      [-L * 0.5 - 2, halfW + 24, 1.25],
      [-L * 0.5 - 6, halfW + 18, 1.4],
      [-L * 0.5 - 16, halfW + 28, 1.35],
      [-L * 0.5 - 12, halfW + 44, 1.45],
      [-L * 0.5 + 8, -(halfW + 15), 1.3],
      [-L * 0.5 - 8, -(halfW + 26), 1.4],
      [-L * 0.5 - 14, -(halfW + 42), 1.35],
      [L * 0.5 - 6, halfW + 15, 1.3],
      [L * 0.5 + 10, halfW + 26, 1.4],
      [L * 0.5 + 12, halfW + 42, 1.35],
      [L * 0.5 - 6, -(halfW + 15), 1.3],
      [L * 0.5 + 8, -(halfW + 28), 1.38],
      [L * 0.5 + 14, -(halfW + 45), 1.32],
    ];
    const sphereMain = new THREE.SphereGeometry(2.1, 10, 8);
    const spherePuff = new THREE.SphereGeometry(1.5, 9, 7);
    for (const [lx, lz, sc] of willowCoords) {
      const [wwx, wwz] = toWorld(lx, lz);
      if (terrainField.isInWaterBasin(wwx, wwz)) continue;
      const t = new THREE.Group();
      t.position.set(lx, terrainField.getLandHeight(wwx, wwz) - anchorY - 0.45, lz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * sc, 0.36 * sc, 3.2 * sc, 6), trunkMat);
      tr.position.y = 1.6 * sc;
      const c1 = new THREE.Mesh(sphereMain, willowDark);
      c1.position.y = 4.2 * sc;
      c1.scale.set(1.25 * sc, 0.95 * sc, 1.25 * sc);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(spherePuff, willowHi);
      c2.position.set(0.8 * sc, 5.1 * sc, 0.5 * sc);
      c2.scale.set(sc, 0.9 * sc, sc);
      c2.castShadow = true;
      t.add(tr, c1, c2);
      root.add(t);
    }

    root.userData.globeMat = globeMat;
    root.userData.bridgePoolMat = bridgePoolMat;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const globe = group.userData.globeMat as THREE.MeshStandardMaterial | undefined;
    const pool = group.userData.bridgePoolMat as THREE.MeshBasicMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    if (globe) globe.emissiveIntensity = preset === 'night' ? 2.6 : preset === 'dusk' ? 1.1 : 0.14;
    if (pool) pool.opacity = preset === 'night' ? 0.65 : preset === 'dusk' ? 0.28 : 0.0;
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.45 : 0.14;
    });
  },
};
