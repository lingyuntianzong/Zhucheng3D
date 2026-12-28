import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt } from './terrainHelpers';
import { LandmarkModule } from './types';

/** Vertical sandstone school nameplate mounted on the Lide Hall corner pier ("诸城繁华初级中学", ref 繁华初中!) */
function createVerticalSchoolPlaque(): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c4a988';
  ctx.fillRect(0, 0, 160, 640);
  ctx.strokeStyle = '#927858';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 148, 628);

  const chars = ['诸', '城', '繁', '华', '初', '级', '中', '学'];
  ctx.fillStyle = '#fff5dc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "Microsoft YaHei", "SimHei", sans-serif';
  chars.forEach((ch, i) => {
    ctx.fillText(ch, 80, 56 + i * 68);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.52,
    emissive: new THREE.Color('#ffe8be'),
    emissiveMap: tex,
    emissiveIntensity: 0.1,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x9c8264, roughness: 0.72 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 7.6, 0.36),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  mesh.castShadow = true;
  return { mesh, mat: frontMat };
}

/**
 * 校园实景地标：诸城繁华初级中学（Phase 7 实拍高精度重建）
 * 严格对标 refs/未分类实拍图/繁华初中/ 2 张实拍图与真实 OSM 校园格局（人民东路东段北侧 @ 912, 475）：
 * - 极具辨识度的暖橙珊瑚红 4 层「立德楼」主教学楼（灰色主入口雨棚、红底「不忘教育初心 牢记育人使命」横幅、拐角米石竖牌「诸城繁华初级中学」）
 * - 校门宽幅不锈钢电动伸缩门 + 暖色石材门垛 + 发光红字 LED 滚动电子屏（「生命至高无上 安全责任为天」）与球形门垛灯
 * - 东侧整洁白墙 4 层教学楼与北侧校园红跑道运动场
 */
export const fanhuaMiddleSchoolLandmark: LandmarkModule = {
  id: 'fanhua_middle_school',
  name: '繁华初级中学',
  excludeRadius: 96,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_fanhua_middle_school';
    root.position.set(anchor.x, 0, anchor.z);

    const facades: THREE.MeshStandardMaterial[] = [];
    const signMats: THREE.MeshStandardMaterial[] = [];
    const toLocal = (wx: number, wz: number): [number, number] => [wx - anchor.x, wz - anchor.z];
    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const landY = (wx: number, wz: number): number => terrainField.getLandHeight(wx, wz) - anchorY;

    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xdad7d0, roughness: 0.9 });
    const salmonTrimMat = new THREE.MeshStandardMaterial({ color: 0xd98765, roughness: 0.74 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd4cbc0, roughness: 0.82 });
    const flatRoofMat = new THREE.MeshStandardMaterial({ color: 0x626b75, roughness: 0.85 });
    const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xedf0f3, roughness: 0.72 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.3, metalness: 0.72 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xb95240, roughness: 0.88 });
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x4b9e56, roughness: 0.92 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d6,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
      roughness: 0.3,
    });

    // ---------------- 1. Campus Apron (deepened to 1.8m skirt, top strictly at -0.015) ----------------
    const [apX, apZ] = toLocal(918, 466);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(142, 1.8, 178), plazaMat);
    apron.position.set(apX, -0.915, apZ);
    apron.receiveShadow = true;
    root.add(apron);

    // ---------------- 2. Signature Warm Terracotta-Salmon 5-Story "立德楼" (IMG_20240628_184619.jpg!) ----------------
    // Placed right at OSM (888, 512) facing south (+Z) toward the main gate — verified 5F x 8 wide bays!
    const [ldX, ldZ] = toLocal(888, 512);
    const ldY = landY(888, 512);
    const lideW = 50;
    const lideH = 16.2;
    const lideD = 18;
    const lideF = createLandmarkFacadeMaterial('#dc8966', '#4c657a', 5, 8);
    const lideS = createLandmarkFacadeMaterial('#dc8966', '#4c657a', 5, 4);
    facades.push(lideF, lideS);

    const lideBody = new THREE.Mesh(
      new THREE.BoxGeometry(lideW, lideH, lideD),
      [lideS, lideS, flatRoofMat, flatRoofMat, lideF, lideF],
    );
    lideBody.position.set(ldX, ldY + lideH * 0.5, ldZ);
    lideBody.castShadow = true;
    lideBody.receiveShadow = true;
    root.add(lideBody);
    addFoundationSkirt(root, ldX, ldZ, lideW + 0.4, lideD + 0.4, 1.8, stoneMat, ldY + 0.04);

    // 9 projecting coral-salmon vertical pilasters framing the 8 wide double-window bays (IMG_20240628_184619.jpg)
    for (let i = 0; i <= 8; i++) {
      const px = ldX - lideW * 0.5 + (i / 8) * lideW;
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.68, lideH + 0.15, 0.42), salmonTrimMat);
      pilaster.position.set(px, ldY + lideH * 0.5, ldZ + lideD * 0.5 + 0.14);
      pilaster.castShadow = true;
      root.add(pilaster);
    }

    // Crisp horizontal salmon roof parapet & recessed stone entrance portico
    const lideCap = new THREE.Mesh(new THREE.BoxGeometry(lideW + 0.8, 1.1, lideD + 0.8), salmonTrimMat);
    lideCap.position.set(ldX, ldY + lideH + 0.55, ldZ);
    root.add(lideCap);

    const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(13.5, 1.35, 4.2), stoneMat);
    porticoRoof.position.set(ldX + 4, ldY + 4.6, ldZ + lideD * 0.5 + 1.8);
    porticoRoof.castShadow = true;
    root.add(porticoRoof);
    for (const sx of [-5.5, 5.5]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 1.1), stoneMat);
      col.position.set(ldX + 4 + sx, ldY + 2.2, ldZ + lideD * 0.5 + 3.1);
      root.add(col);
    }

    // Iconic red entrance slogan banner ("不忘教育初心 牢记育人使命") + gold "立德楼" sign
    const banner = createSignboard('不忘教育初心  牢记育人使命', '', 12.2, 0.95, '#b82824', '#fff5dc', '#f5c75d');
    banner.position.set(ldX + 4, ldY + 4.5, ldZ + lideD * 0.5 + 4.0);
    root.add(banner);
    signMats.push(banner.userData.signFrontMat);

    const lideTitle = createSignboard('立 德 楼', 'LIDE BUILDING', 7.2, 1.4, '#dc8966', '#b82522', '#f0c869');
    lideTitle.position.set(ldX + 4, ldY + 6.2, ldZ + lideD * 0.5 + 2.0);
    root.add(lideTitle);
    signMats.push(lideTitle.userData.signFrontMat);

    // Vertical beige stone school nameplate on SW corner pier ("诸城繁华初级中学")
    const { mesh: vPlaque, mat: vPlaqueMat } = createVerticalSchoolPlaque();
    vPlaque.position.set(ldX - lideW * 0.5 + 1.2, ldY + 8.8, ldZ + lideD * 0.5 + 0.35);
    root.add(vPlaque);
    signMats.push(vPlaqueMat);

    // ---------------- 3. East Clean White Academic Buildings (OSM 952, 498 & 955, 431) ----------------
    const eastF = createLandmarkFacadeMaterial('#eef1f4', '#587894', 4, 10);
    facades.push(eastF);
    for (const [bx, bz, bw, bh, bd] of [
      [952, 496, 42, 15.2, 22],
      [954, 434, 46, 16.0, 32],
    ] as [number, number, number, number, number][]) {
      const [lx, lz] = toLocal(bx, bz);
      const by = landY(bx, bz);
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), [eastF, eastF, flatRoofMat, flatRoofMat, eastF, eastF]);
      b.position.set(lx, by + bh * 0.5, lz);
      b.castShadow = true;
      b.receiveShadow = true;
      root.add(b);
      addFoundationSkirt(root, lx, lz, bw + 0.4, bd + 0.4, 1.8, stoneMat, by + 0.04);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.85, bd + 0.6), whiteWallMat);
      cap.position.set(lx, by + bh + 0.42, lz);
      root.add(cap);
    }

    // ---------------- 4. South Gate Forecourt, Folding Steel Gate & Glowing LED Marquee (z = 544) ----------------
    const [gX, gZ] = toLocal(902, 544);
    const gateY = landY(893, 544);
    const dummy = new THREE.Object3D();
    const gateTopRail = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.12, 0.18), steelMat);
    gateTopRail.position.set(gX - 8.9, gateY + 1.45, gZ);
    const gateBotRail = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.12, 0.18), steelMat);
    gateBotRail.position.set(gX - 8.9, gateY + 0.18, gZ);
    root.add(gateTopRail, gateBotRail);
    const gateBars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.32, 0.12), steelMat, 22);
    for (let i = 0; i < 22; i++) {
      dummy.position.set(gX - 18 + i * 0.86, gateY + 0.82, gZ);
      dummy.rotation.set(0, 0, i % 2 === 0 ? 0.2 : -0.2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      gateBars.setMatrixAt(i, dummy.matrix);
    }
    gateBars.instanceMatrix.needsUpdate = true;
    root.add(gateBars);

    // Stone gate pier topped with glowing red-on-black LED marquee ("生命至高无上 安全责任为天") + 3 warm pier lamps!
    const ledY = landY(902 + 16, 544);
    const ledPier = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.2, 1.6), stoneMat);
    ledPier.position.set(gX + 16, ledY + 1.1, gZ);
    ledPier.castShadow = true;
    root.add(ledPier);
    addFoundationSkirt(root, gX + 16, gZ, 8.7, 1.8, 1.8, stoneMat, ledY + 0.04);
    for (const ox of [-3.0, 0, 3.0]) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lampBulbMat);
      globe.position.set(gX + 16 + ox, ledY + 2.55, gZ);
      root.add(globe);
    }
    const ledSign = createSignboard('生命至高无上', '安全责任为天 · 繁华初中', 6.8, 2.1, '#1a1c20', '#ff4838', '#ff6438');
    ledSign.position.set(gX + 16, ledY + 4.1, gZ);
    root.add(ledSign);
    signMats.push(ledSign.userData.signFrontMat);

    // ---------------- 5. North Campus Athletic Track & Lush Campus Trees (OSM park 853..917, 364..476) ----------------
    const [trX, trZ] = toLocal(885, 424);
    const track = new THREE.Mesh(new THREE.BoxGeometry(58, 0.08, 98), trackMat);
    track.position.set(trX, -0.015, trZ);
    track.receiveShadow = true;
    root.add(track);
    const turf = new THREE.Mesh(new THREE.BoxGeometry(38, 0.1, 74), turfMat);
    turf.position.set(trX, -0.005, trZ);
    turf.receiveShadow = true;
    root.add(turf);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f513b, roughness: 0.94 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4b9e56, roughness: 0.84 });
    const leafHiMat = new THREE.MeshStandardMaterial({ color: 0x70c36a, roughness: 0.82 });
    const treePts: [number, number][] = [
      [862, 542],
      [874, 542],
      [932, 540],
      [948, 540],
      [964, 536],
      [924, 480],
      [924, 448],
      [924, 412],
    ];
    const tTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.32, 2.6, 6), trunkMat, treePts.length);
    const tCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1.85, 10, 8), leafMat, treePts.length);
    const tTops = new THREE.InstancedMesh(new THREE.SphereGeometry(1.3, 9, 7), leafHiMat, treePts.length);
    tCrowns.castShadow = true;
    treePts.forEach(([wx, wz], i) => {
      const [lx, lz] = toLocal(wx, wz);
      const baseY = landY(wx, wz) - 0.35;
      dummy.position.set(lx, baseY + 1.3, lz);
      dummy.rotation.set(0, i, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx, baseY + 3.8, lz);
      dummy.scale.set(1.12, 0.92, 1.12);
      dummy.updateMatrix();
      tCrowns.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx + 0.6, baseY + 4.75, lz - 0.5);
      dummy.scale.set(0.92, 0.86, 0.92);
      dummy.updateMatrix();
      tTops.setMatrixAt(i, dummy.matrix);
    });
    tTrunks.instanceMatrix.needsUpdate = true;
    tCrowns.instanceMatrix.needsUpdate = true;
    tTops.instanceMatrix.needsUpdate = true;
    root.add(tTrunks, tCrowns, tTops);

    root.userData.facades = facades;
    root.userData.signMats = signMats;
    root.userData.lampBulbMat = lampBulbMat;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const bulb = group.userData.lampBulbMat as THREE.MeshStandardMaterial | undefined;
    const e = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.34 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.2 : preset === 'dusk' ? 0.56 : 0.14;
    });
    if (bulb) bulb.emissiveIntensity = preset === 'night' ? 2.4 : preset === 'dusk' ? 0.9 : 0.2;
  },
};
