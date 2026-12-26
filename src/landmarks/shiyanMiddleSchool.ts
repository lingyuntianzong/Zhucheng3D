import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt } from './terrainHelpers';
import { LandmarkModule } from './types';

/** Iconic white-tiled gymnasium header strip with 8 crimson circular motto medallions: "习与智长 化与心成" */
function createMottoFacadeBand(): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = 'rgba(160,175,190,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 192);
    ctx.stroke();
  }

  const chars = ['习', '与', '智', '长', '化', '与', '心', '成'];
  const startX = 96;
  const stepX = (1024 - 192) / 7;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, idx) => {
    const cx = startX + idx * stepX;
    ctx.fillStyle = '#c83438';
    ctx.beginPath();
    ctx.arc(cx, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 46px "Microsoft YaHei", "SimHei", sans-serif';
    ctx.fillText(ch, cx, 98);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.55,
    emissive: new THREE.Color('#fff2e8'),
    emissiveMap: tex,
    emissiveIntensity: 0.06,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.65 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(34, 3.0, 0.3),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  return { mesh, mat: frontMat };
}

/** Striped artificial football turf texture (ref 实验初中/IMG_20260823_172203.jpg!) */
function createStripedTurfMaterial(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#429a4b' : '#52ab5a';
    ctx.fillRect(0, (i * 512) / stripes, 512, 512 / stripes + 1);
  }
  // White pitch boundary, halfway line & center circle
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.beginPath();
  ctx.moveTo(24, 256);
  ctx.lineTo(488, 256);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 256, 56, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 });
}

/**
 * 校园实景地标：诸城实验初中（Phase 7 实拍高精度重建）
 * 严格对标 refs/未分类实拍图/实验初中/ 4 张实拍图与真实 OSM 校园格局（东关大街西 / 兴华东路北）：
 * - 标准红跑道与条纹绿茵足球场（配三根不锈钢旗杆的瓷砖升旗台与绿白金属校园围栏）
 * - 标志性白瓷砖综合体艺馆（圆红八字校训徽章「习与智长 化与心成」+ 青绿弧形玻璃幕墙圆筒角楼）
 * - 5 层白瓷砖「至善楼」主教学楼与并行教学楼群 + 成排高大挺拔意杨防护林带
 */
export const shiyanMiddleSchoolLandmark: LandmarkModule = {
  id: 'shiyan_middle_school',
  name: '诸城实验初中',
  excludeRadius: 118,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_shiyan_middle_school';
    root.position.set(anchor.x, 0, anchor.z);

    const facades: THREE.MeshStandardMaterial[] = [];
    const signMats: THREE.MeshStandardMaterial[] = [];
    const toLocal = (wx: number, wz: number): [number, number] => [wx - anchor.x, wz - anchor.z];
    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const landY = (wx: number, wz: number): number => terrainField.getLandHeight(wx, wz) - anchorY;

    const apronMat = new THREE.MeshStandardMaterial({ color: 0xdce0e5, roughness: 0.9 });
    const whiteTileMat = new THREE.MeshStandardMaterial({ color: 0xf1f4f7, roughness: 0.65 });
    const flatRoofMat = new THREE.MeshStandardMaterial({ color: 0x67707a, roughness: 0.85 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xb8493b, roughness: 0.88 });
    const turfMat = createStripedTurfMaterial();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdfe5ec, roughness: 0.25, metalness: 0.78 });
    const fenceGreenMat = new THREE.MeshStandardMaterial({ color: 0x266b43, roughness: 0.6 });
    const podiumTileMat = new THREE.MeshStandardMaterial({ color: 0xcbbba6, roughness: 0.75 });
    const darkGreenGlassMat = new THREE.MeshStandardMaterial({
      color: 0x2f5e5c,
      roughness: 0.2,
      metalness: 0.42,
      emissive: new THREE.Color(0x9be2d8),
      emissiveIntensity: 0.0,
    });
    facades.push(darkGreenGlassMat);

    // ---------------- 1. Campus Apron (deepened to 1.8m skirt, top strictly at -0.015) ----------------
    const [apX, apZ] = toLocal(256, 1044);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(196, 1.8, 226), apronMat);
    apron.position.set(apX, -0.915, apZ);
    apron.receiveShadow = true;
    root.add(apron);

    // ---------------- 2. Red Athletic Track + Striped Green Pitch + Triple Flagpole Platform ----------------
    const [trX, trZ] = toLocal(278, 998);
    const track = new THREE.Mesh(new THREE.BoxGeometry(108, 0.08, 114), trackMat);
    track.position.set(trX, -0.015, trZ);
    track.receiveShadow = true;
    root.add(track);

    const pitch = new THREE.Mesh(new THREE.BoxGeometry(68, 0.1, 86), turfMat);
    pitch.position.set(trX, -0.005, trZ);
    pitch.receiveShadow = true;
    root.add(pitch);

    // Raised tile flagpole podium on east track edge with 3 gleaming stainless-steel flagpoles (IMG_20260823_172203.jpg!)
    const [fpX, fpZ] = toLocal(336, 998);
    const fpY = landY(336, 998);
    const fpBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 7.6), podiumTileMat);
    fpBase.position.set(fpX, fpY + 0.425, fpZ);
    fpBase.castShadow = true;
    root.add(fpBase);
    addFoundationSkirt(root, fpX, fpZ, 4.6, 7.8, 1.4, podiumTileMat, fpY + 0.04);
    for (let i = -1; i <= 1; i++) {
      const h = i === 0 ? 15.5 : 13.8;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, h, 8), steelMat);
      pole.position.set(fpX, fpY + 0.85 + h * 0.5, fpZ + i * 2.1);
      pole.castShadow = true;
      root.add(pole);
    }
    const flagGeo = new THREE.PlaneGeometry(3.2, 2.0, 8, 4);
    flagGeo.translate(1.6, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: 0xd9352c, roughness: 0.68, side: THREE.DoubleSide }),
    );
    flag.position.set(fpX, fpY + 15.1, fpZ);
    flag.castShadow = true;
    root.add(flag);
    root.userData.wavingFlagGeo = flagGeo;

    // Green & white vertical metal trackside fence (matching IMG_20240603_092115.jpg!)
    const dummy = new THREE.Object3D();
    const fenceBars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), steelMat, 60);
    for (let i = 0; i < 60; i++) {
      const barWz = 998 - 54 + i * 1.82;
      const barY = landY(336 + 4.5, barWz);
      dummy.position.set(fpX + 4.5, barY + 0.9, trZ - 54 + i * 1.82);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fenceBars.setMatrixAt(i, dummy.matrix);
    }
    fenceBars.instanceMatrix.needsUpdate = true;
    root.add(fenceBars);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 110), fenceGreenMat);
    topRail.position.set(fpX + 4.5, fpY + 1.65, trZ);
    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.8, 110), flatRoofMat);
    lowWall.position.set(fpX + 4.5, fpY - 0.45, trZ);
    root.add(topRail, lowWall);

    // ---------------- 3. Iconic White-Tiled Gymnasium Hall ("习与智长 化与心成", IMG_20240603_092136.jpg!) ----------------
    const [gyX, gyZ] = toLocal(196, 988);
    const gyY = landY(196, 988);
    const gymF = createLandmarkFacadeMaterial('#f1f4f7', '#2e5854', 2, 8);
    facades.push(gymF);
    const gymBody = new THREE.Mesh(
      new THREE.BoxGeometry(26, 11.2, 54),
      [gymF, gymF, flatRoofMat, flatRoofMat, whiteTileMat, whiteTileMat],
    );
    gymBody.position.set(gyX, gyY + 5.6, gyZ);
    gymBody.castShadow = true;
    gymBody.receiveShadow = true;
    root.add(gymBody);
    addFoundationSkirt(root, gyX, gyZ, 26.4, 54.4, 1.8, apronMat, gyY + 0.04);

    // Signature curved dark-green glass stair cylinder at south-east corner (extended -1.8m below base)
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 14.0, 14), darkGreenGlassMat);
    cyl.position.set(gyX + 12.6, gyY + 5.2, gyZ + 17.5);
    cyl.castShadow = true;
    root.add(cyl);

    // Iconic 8-circle red motto band facing east (+X) across the athletic track!
    const { mesh: mottoMesh, mat: mottoMat } = createMottoFacadeBand();
    mottoMesh.rotation.y = Math.PI * 0.5;
    mottoMesh.position.set(gyX + 13.2, gyY + 9.4, gyZ - 2);
    root.add(mottoMesh);
    signMats.push(mottoMat);

    // ---------------- 4. 5-Story White-Tiled Main Teaching Buildings ("至善楼" + South Wing) ----------------
    const teachF = createLandmarkFacadeMaterial('#eff2f6', '#4a6e8c', 5, 14);
    const teachS = createLandmarkFacadeMaterial('#eff2f6', '#4a6e8c', 5, 3);
    facades.push(teachF, teachS);

    const blocks: [number, number, number, number, number][] = [
      [252, 1114, 68, 17.5, 14], // Main 5F Zhishan Hall (matching OSM 251, 1115!)
      [252, 1144, 68, 14.5, 13], // South 4F wing (matching OSM 252, 1144!)
      [184, 1114, 48, 16.5, 14], // West 5F wing (matching OSM 183, 1114!)
    ];
    for (const [bx, bz, bw, bh, bd] of blocks) {
      const [lx, lz] = toLocal(bx, bz);
      const by = landY(bx, bz);
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        [teachS, teachS, flatRoofMat, flatRoofMat, teachF, teachF],
      );
      b.position.set(lx, by + bh * 0.5, lz);
      b.castShadow = true;
      b.receiveShadow = true;
      root.add(b);
      addFoundationSkirt(root, lx, lz, bw + 0.4, bd + 0.4, 1.8, apronMat, by + 0.04);
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.9, bd + 0.6), whiteTileMat);
      parapet.position.set(lx, by + bh + 0.45, lz);
      root.add(parapet);
    }

    // Red rooftop school title sign on main teaching building
    const [mSignX, mSignZ] = toLocal(252, 1106.5);
    const roofSign = createSignboard('至善楼 · 诸城实验初中', 'ZHUCHENG EXPERIMENTAL MIDDLE SCHOOL', 20, 2.3, '#f0f3f7', '#c42622', '#c42622');
    roofSign.rotation.y = Math.PI;
    roofSign.position.set(mSignX, landY(252, 1114) + 19.2, mSignZ);
    root.add(roofSign);
    signMats.push(roofSign.userData.signFrontMat);

    // Campus South Entrance Signboard safely north of Xinghua E Rd (z = 1160)
    const [gX, gZ] = toLocal(252, 1160);
    const gateSign = createSignboard('诸城实验初级中学', '兴华东路校区', 14, 2.2, '#1d5494', '#ffffff', '#f5c75d');
    gateSign.position.set(gX, landY(252, 1160) + 4.6, gZ);
    root.add(gateSign);
    signMats.push(gateSign.userData.signFrontMat);

    // ---------------- 5. Signature Tall Poplar Windbreak Line Behind Gymnasium & Campus Trees ----------------
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f513b, roughness: 0.94 });
    const poplarMat = new THREE.MeshStandardMaterial({ color: 0x357640, roughness: 0.88 });
    const poplarHiMat = new THREE.MeshStandardMaterial({ color: 0x4b9453, roughness: 0.85 });

    const poplarCoords: [number, number][] = [];
    for (let i = 0; i < 16; i++) {
      poplarCoords.push([174, 932 + i * 7.8]);
    }
    const pTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6), trunkMat, poplarCoords.length);
    const pCrowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.85, 11.5, 8), poplarMat, poplarCoords.length);
    const pTips = new THREE.InstancedMesh(new THREE.ConeGeometry(1.25, 5.5, 8), poplarHiMat, poplarCoords.length);
    pCrowns.castShadow = true;
    poplarCoords.forEach(([wx, wz], i) => {
      const [lx, lz] = toLocal(wx, wz);
      const baseY = landY(wx, wz) - 0.35;
      const sc = 0.95 + (i % 3) * 0.12;
      dummy.position.set(lx, baseY + 1.6 * sc, lz);
      dummy.rotation.set(0, i, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx, baseY + 8.2 * sc, lz);
      dummy.updateMatrix();
      pCrowns.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx, baseY + 12.2 * sc, lz);
      dummy.updateMatrix();
      pTips.setMatrixAt(i, dummy.matrix);
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    pCrowns.instanceMatrix.needsUpdate = true;
    pTips.instanceMatrix.needsUpdate = true;
    root.add(pTrunks, pCrowns, pTips);

    root.userData.facades = facades;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const e = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.34 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.1 : preset === 'dusk' ? 0.5 : 0.12;
    });
  },

  updateTime(group: THREE.Group, elapsedSeconds: number): void {
    const geo = group.userData.wavingFlagGeo as THREE.BufferGeometry | undefined;
    if (!geo) return;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const t = x / 3.2;
      pos.setZ(i, Math.sin(x * 2.5 - elapsedSeconds * 5.0) * 0.22 * t + Math.cos(y * 1.8 - elapsedSeconds * 3.5) * 0.05 * t);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  },
};
