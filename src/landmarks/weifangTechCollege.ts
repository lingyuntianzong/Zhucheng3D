import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { addHallFrame, DOOR_HEIGHT, DOOR_WIDTH, HALL_LAYOUTS, hallShell } from './hallEntrances';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/** Helper: pitched 4-slope hipped roof geometry (trapezoidal ridge prism, verified CCW outward normals) */
function createHippedRoofGeometry(
  baseW: number,
  baseD: number,
  ridgeW: number,
  ridgeD: number,
  height: number,
): THREE.BufferGeometry {
  const bw = baseW * 0.5;
  const bd = baseD * 0.5;
  const rw = ridgeW * 0.5;
  const rd = ridgeD * 0.5;

  const b0: [number, number, number] = [-bw, 0, -bd];
  const b1: [number, number, number] = [bw, 0, -bd];
  const b2: [number, number, number] = [bw, 0, bd];
  const b3: [number, number, number] = [-bw, 0, bd];

  const t0: [number, number, number] = [-rw, height, -rd];
  const t1: [number, number, number] = [rw, height, -rd];
  const t2: [number, number, number] = [rw, height, rd];
  const t3: [number, number, number] = [-rw, height, rd];

  const pos: number[] = [];
  const idx: number[] = [];
  let v = 0;
  const quad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
  ) => {
    pos.push(...p0, ...p1, ...p2, ...p3);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  };
  quad(b3, b2, t2, t3);
  quad(b1, b0, t0, t1);
  quad(b2, b1, t1, t2);
  quad(b0, b3, t3, t0);
  quad(t3, t2, t1, t0);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Add a straight tubular steel strut between two 3D points */
function addTubeStrut(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  segs = 10,
): void {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.02) return;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segs), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
}

/** Dark brown monument wall displaying 4 vertical white institutional plaques (02_street_front.png) */
function createFourPlaqueWall(): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Rich warm dark-brown granite wall backdrop
  ctx.fillStyle = '#4f3a30';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = '#3b2b23';
  ctx.fillRect(0, 0, 1024, 24);
  ctx.fillRect(0, 482, 1024, 30);

  const titles = [
    '潍坊市工程技师学院',
    '诸城市高级技工学校',
    '国家级高技能人才基地',
    '山东省示范技师学院',
  ];

  const plaqueW = 148;
  const plaqueH = 385;
  const gap = 48;
  const startX = (1024 - (plaqueW * 4 + gap * 3)) * 0.5;
  const startY = 62;

  titles.forEach((txt, idx) => {
    const px = startX + idx * (plaqueW + gap);
    // White vertical signboard
    ctx.fillStyle = '#f2f4f6';
    ctx.fillRect(px, startY, plaqueW, plaqueH);
    ctx.strokeStyle = '#c8ced4';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 3, startY + 3, plaqueW - 6, plaqueH - 6);

    // Vertical dark ink characters
    ctx.fillStyle = '#1f262d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const chars = [...txt];
    const stepY = (plaqueH - 44) / chars.length;
    const fs = Math.min(34, Math.floor(stepY * 0.86));
    ctx.font = `800 ${fs}px "Microsoft YaHei", "SimHei", sans-serif`;
    chars.forEach((ch, ci) => {
      ctx.fillText(ch, px + plaqueW * 0.5, startY + 26 + ci * stepY + stepY * 0.45);
    });
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.52,
    metalness: 0.06,
    emissive: new THREE.Color('#fff5e4'),
    emissiveMap: tex,
    emissiveIntensity: 0.08,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x45332a, roughness: 0.72 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 3.6, 0.75),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, mat: frontMat };
}

/** Sculpted guardian stone lion on tall rectangular pedestal (flanking West Gate on Heping St) */
function createStoneLion(stoneMat: THREE.Material, trimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Tall rectangular stone pedestal
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 2.5), trimMat);
  base.position.y = 0.175;
  const ped = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.85, 2.15), stoneMat);
  ped.position.y = 1.275;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.24, 2.4), trimMat);
  cap.position.y = 2.3;
  g.add(base, ped, cap);

  // Stylized crouching stone lion body, mane & head
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), stoneMat);
  body.scale.set(0.88, 0.92, 1.38);
  body.position.set(0, 3.05, -0.05);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.66, 10, 8), stoneMat);
  chest.scale.set(0.95, 1.05, 0.9);
  chest.position.set(0, 3.45, 0.5);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), stoneMat);
  head.position.set(0, 4.05, 0.72);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.35), stoneMat);
  snout.position.set(0, 3.92, 1.12);
  g.add(body, chest, head, snout);

  for (const sx of [-0.38, 0.38]) {
    const foreLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.1, 7), stoneMat);
    foreLeg.position.set(sx, 2.95, 0.72);
    const hindLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.75, 7), stoneMat);
    hindLeg.position.set(sx, 2.75, -0.58);
    g.add(foreLeg, hindLeg);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

/** Blue vertical Chinese road traffic warning sign: "学校驻地 减速慢行" (03_street_context.png) */
function createSchoolZoneSign(): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe3e7eb, roughness: 0.45, metalness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), poleMat);
  pole.position.y = 2.3;
  g.add(pole);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1854a8';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 228, 484);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Microsoft YaHei", sans-serif';
  const leftCol = ['学', '校', '驻', '地'];
  const rightCol = ['减', '速', '慢', '行'];
  for (let i = 0; i < 4; i++) {
    ctx.fillText(leftCol[i], 76, 95 + i * 108);
    ctx.fillText(rightCol[i], 180, 95 + i * 108);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.4,
    emissive: new THREE.Color('#1854a8'),
    emissiveMap: tex,
    emissiveIntensity: 0.14,
  });
  const backMat = new THREE.MeshStandardMaterial({ color: 0xbac2ca, roughness: 0.6 });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.9, 0.08),
    [backMat, backMat, backMat, backMat, frontMat, frontMat],
  );
  board.position.set(0, 3.65, 0);
  board.rotation.y = Math.PI * 0.5; // Visible to cars driving north/south along Heping St
  g.add(board);
  return { group: g, mat: frontMat };
}

/**
 * 北核心锚点：潍坊市工程技师学院（Phase 3B 实景高精度精修版）
 * 严格对标 refs/weifang_tech_college/01_satellite_top.png、02_street_front.png、03_street_context.png 与 notes.md：
 * - 非对称大跨度白色弧形悬挑钢拱校门 + 5 根 V 形粗白钢管斜撑 + 细钢拉索
 * - 北侧暖石材门卫室与门廊、不锈钢电动伸缩门、南侧深棕 4 竖牌墙、和平街口对称石狮与宣传展板
 * - 5 层“H / 工”字形浅砖红坡瓦顶主教学楼（中央蓝绿玻璃幕墙 + 四角攒尖红瓦阁楼）
 * - 西北 6–7 层平顶现代实训综合楼、北侧实训厂房、东侧红褐篮球场方阵、南侧 400m 东西向田径场与西南景观湖
 */
export const weifangTechCollegeLandmark: LandmarkModule = {
  id: 'weifang_tech_college',
  name: '潍坊市工程技师学院',
  excludeRadius: 145,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_weifang_tech_college';
    root.position.set(anchor.x, 0, anchor.z);

    // Local +Z faces WEST toward 和平街 (road centerline at local z ≈ +43 m)
    // Local -X is NORTH (left when facing gate), Local +X is SOUTH (right when facing gate)
    const entry = HALL_LAYOUTS.tech;
    const rotY = entry.rotation;
    root.rotation.y = rotY;

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const toWorld = (lx: number, lz: number): [number, number] => localToWorld(anchor.x, anchor.z, rotY, lx, lz);
    const landY = (lx: number, lz: number): number => {
      const [wx, wz] = toWorld(lx, lz);
      return terrainField.getLandHeight(wx, wz) - anchorY;
    };
    const roadY = (lx: number, lz: number): number => {
      const [wx, wz] = toWorld(lx, lz);
      return terrainField.getHeight(wx, wz) - anchorY;
    };

    const facades: THREE.MeshStandardMaterial[] = [];
    const signMats: THREE.MeshStandardMaterial[] = [];
    const addFacade = (wall: string, win: string, rows: number, cols: number): THREE.MeshStandardMaterial => {
      const m = createLandmarkFacadeMaterial(wall, win, rows, cols);
      facades.push(m);
      return m;
    };

    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e7, roughness: 0.9 });
    const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.34, metalness: 0.32 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xd0d7df, roughness: 0.35, metalness: 0.65 });
    const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0x9b8d7e, roughness: 0.84 });
    const lionStoneMat = new THREE.MeshStandardMaterial({ color: 0xd9d7d0, roughness: 0.78 });
    const lionTrimMat = new THREE.MeshStandardMaterial({ color: 0xbcb9b0, roughness: 0.85 });
    const redRoofMat = new THREE.MeshStandardMaterial({ color: 0xc9624e, roughness: 0.68 });
    const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.82 });
    const paleWallMat = new THREE.MeshStandardMaterial({ color: 0xf0f2f5, roughness: 0.75 });
    const curtainGlassMat = new THREE.MeshStandardMaterial({
      color: 0x5ea2be,
      roughness: 0.18,
      metalness: 0.42,
      emissive: new THREE.Color(0x8bcbe6),
      emissiveIntensity: 0.0,
    });
    const mullionMat = new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.4, metalness: 0.3 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xc45e4b, roughness: 0.88 });
    const courtMat = new THREE.MeshStandardMaterial({ color: 0xb96854, roughness: 0.88 });
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x4f9f5a, roughness: 0.92 });
    const pondMat = new THREE.MeshStandardMaterial({ color: 0x3b8fb8, roughness: 0.22, metalness: 0.15 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.8 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff7e2,
      emissive: new THREE.Color(0xffda8f),
      emissiveIntensity: 0.1,
      roughness: 0.3,
    });

    // ---------------- 1. Campus Apron (deepened to 1.8m skirt, top strictly at -0.03) ----------------
    const apron = new THREE.Mesh(new THREE.BoxGeometry(195, 1.8, 185), plazaMat);
    apron.position.set(8, -0.93, -58);
    apron.receiveShadow = true;
    root.add(apron);

    // Circular green welcome island & driveway directly inside West Gate
    const lawnDisc = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.8, 0.14, 24), turfMat);
    lawnDisc.position.set(0, 0.01, 2.5);
    lawnDisc.receiveShadow = true;
    root.add(lawnDisc);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 15.5, 8), whiteSteelMat);
    pole.position.set(0, 7.75, 2.5);
    root.add(pole);
    // Animated fluttering cloth flag (vertices wave along +X in updateTime!)
    const flagGeo = new THREE.PlaneGeometry(3.6, 2.25, 10, 4);
    flagGeo.translate(1.8, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: 0xd9362e, roughness: 0.68, side: THREE.DoubleSide }),
    );
    flag.position.set(0, 14.3, 2.5);
    flag.castShadow = true;
    root.add(flag);
    root.userData.wavingFlagGeo = flagGeo;

    // ---------------- 2. Iconic Sweeping White Cantilevered Flying Arch West Gate ----------------
    const gateZ = 25.5;
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, gateZ);

    // Sweeping asymmetric rainbow arch rising from NORTH (-X) high over the gate toward SOUTH (+X)
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-14.6, 0.3, 0),
      new THREE.Vector3(-11.4, 6.2, 0),
      new THREE.Vector3(-6.0, 11.1, 0),
      new THREE.Vector3(0.6, 13.9, 0),
      new THREE.Vector3(7.6, 14.9, 0),
      new THREE.Vector3(13.8, 14.3, 0),
    ]);

    // IMG_20240628_165632/3: broad cantilevered canopy. Trace both
    // edges along the arch normal to retain thickness at the rising end.
    const profile = new THREE.Shape();
    for (const side of [-1, 1]) {
      for (let j = 0; j <= 36; j++) {
        const t = side < 0 ? j / 36 : 1 - j / 36;
        const point = archCurve.getPoint(t);
        const tangent = archCurve.getTangent(t);
        const offset = side * (0.46 - 0.22 * t);
        const x = point.x - tangent.y * offset;
        const y = point.y + tangent.x * offset;
        if (side < 0 && j === 0) profile.moveTo(x, y);
        else profile.lineTo(x, y);
      }
    }
    profile.closePath();
    const canopyWing = new THREE.Mesh(
      new THREE.ExtrudeGeometry(profile, { depth: 4.4, bevelEnabled: false }).translate(0, 0, -2.2),
      whiteSteelMat,
    );
    canopyWing.castShadow = true;
    gateGroup.add(canopyWing);

    // 5 crisp white tubular V-struts fanning cleanly from the north pier foundation (\ \ | / / fan)
    const pierAnchor = new THREE.Vector3(-5.8, 0.25, 0);
    const pierBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.72, 2.4), lionTrimMat);
    pierBase.position.set(-5.8, 0.36, 0);
    gateGroup.add(pierBase);

    const strutTargets = [0.19, 0.29, 0.39, 0.5, 0.62];
    for (const t of strutTargets) {
      const pt = archCurve.getPoint(t);
      for (const sz of [-0.42, 0.42]) {
        addTubeStrut(
          gateGroup,
          new THREE.Vector3(pierAnchor.x + (t - 0.39) * 3.2, 0.42, sz * 0.65),
          new THREE.Vector3(pt.x, pt.y - 0.1, sz),
          0.19,
          whiteSteelMat,
          8,
        );
      }
    }

    // Thin diagonal tension steel cables from outer cantilevered span back to north base
    for (const t of [0.55, 0.68, 0.81, 0.93]) {
      const pt = archCurve.getPoint(t);
      addTubeStrut(
        gateGroup,
        new THREE.Vector3(-3.8, 0.45, 0),
        new THREE.Vector3(pt.x, pt.y - 0.12, 0),
        0.04,
        cableMat,
        6,
      );
    }

    // North-side warm tan stone guardhouse & pedestrian portal frame (left of arch in 02_street_front.png)
    const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.4, 4.6), warmStoneMat);
    portalFrame.position.set(-18.5, 2.2, -0.6);
    portalFrame.castShadow = true;
    portalFrame.receiveShadow = true;
    gateGroup.add(portalFrame);
    const portalRoof = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.65, 5.4), warmStoneMat);
    portalRoof.position.set(-18.5, 4.6, -0.6);
    portalRoof.castShadow = true;
    gateGroup.add(portalRoof);
    const guardWindow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.9, 4.72), curtainGlassMat);
    guardWindow.position.set(-17.8, 2.1, -0.6);
    gateGroup.add(guardWindow);

    // Fold the gate toward the plaque wall so the drive stays open to pedestrians.
    for (const y of [0.35, 1.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.12, 0.18), cableMat);
      rail.position.set(8.35, y, -0.4);
      gateGroup.add(rail);
    }
    const barInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.35, 0.12), cableMat, 26);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 26; i++) {
      dummy.position.set(5.725 + i * 0.21, 1.0, -0.4);
      dummy.rotation.set(0, 0, i % 2 === 0 ? 0.22 : -0.22);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      barInst.setMatrixAt(i, dummy.matrix);
    }
    barInst.instanceMatrix.needsUpdate = true;
    gateGroup.add(barInst);

    // South-side dark brown 4-plaque wall (right of gate in 02_street_front.png)
    const { mesh: plaqueWall, mat: plaqueMat } = createFourPlaqueWall();
    plaqueWall.position.set(16.2, 1.8, -0.3);
    gateGroup.add(plaqueWall);
    signMats.push(plaqueMat);

    // Low perimeter walls + red-background campus banners flanking both sides (deepened -1.4m skirt!)
    for (const sx of [-1, 1]) {
      const fence = new THREE.Mesh(new THREE.BoxGeometry(36, 3.2, 0.55), warmStoneMat);
      fence.position.set(sx * 40, 0.2, -0.2);
      gateGroup.add(fence);

      const bannerText = sx < 0 ? '厚德强技 · 匠心筑梦' : '技能成才 · 技能报国';
      const banner = createSignboard(bannerText, '潍坊市工程技师学院', 10.5, 2.35, '#b82522', '#fff6dc', '#f5cb66');
      banner.position.set(sx * 32, 2.3, 0.45);
      gateGroup.add(banner);
      signMats.push(banner.userData.signFrontMat);
    }

    root.add(gateGroup);

    // Pair of grand guardian stone lions flanking Heping St forecourt (03_street_context.png)
    for (const sx of [-1, 1]) {
      const lion = createStoneLion(lionStoneMat, lionTrimMat);
      lion.position.set(sx * 21.5, landY(sx * 21.5, 31.4), 31.4);
      root.add(lion);
    }

    // Blue vertical "学校驻地 减速慢行" sign on south sidewalk + white T-arm street lamps
    const schoolSign = createSchoolZoneSign();
    schoolSign.group.position.set(27.5, landY(27.5, 33.4), 33.4);
    root.add(schoolSign.group);
    signMats.push(schoolSign.mat);

    for (const lx of [-46, -24, 24, 46]) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, landY(lx, 32.8), 32.8);
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 9.2, 8), whiteSteelMat);
      lp.position.y = 4.6;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.8), whiteSteelMat);
      arm.position.y = 9.05;
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.72), lampBulbMat);
      b1.position.set(0, 8.92, 1.3);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.72), lampBulbMat);
      b2.position.set(0, 8.92, -1.3);
      lamp.add(lp, arm, b1, b2);
      root.add(lamp);
    }

    // Pedestrian zebra crossing across Heping St north of West Gate (x = -26, z = 43)
    const zebraInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.014, 0.58), stripeMat, 14);
    zebraInst.userData.nonCollidable = true;
    for (let i = 0; i < 14; i++) {
      const zz = 35.2 + i * 1.15;
      dummy.position.set(-28, roadY(-28, zz) + 0.044, zz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      zebraInst.setMatrixAt(i, dummy.matrix);
    }
    zebraInst.instanceMatrix.needsUpdate = true;
    root.add(zebraInst);

    // ---------------- 3. Iconic 5-Story "H / 工"-Shaped Red-Tile Main Academic Hall ----------------
    const mainH = 17.5; // 5 floors
    const hallZ = entry.z - 9;
    const spineFacadeW = addFacade('#c7b49b', '#7ea3be', 5, 18);
    const wingFacadeL = addFacade('#c7b49b', '#7ea3be', 5, 11);
    const wingFacadeEnd = addFacade('#c7b49b', '#7ea3be', 5, 4);

    // The atrium projects 2 m beyond the original facade. The opening in the
    // spine must clear the full room, not just the door in the glass out front.
    const atriumW = entry.width + 0.8;
    const spineBody = new THREE.Mesh(
      hallShell(68, mainH, 14, atriumW - 0.2, entry.y + entry.height + 0.2),
      [wingFacadeEnd, wingFacadeEnd, paleWallMat, paleWallMat, spineFacadeW, spineFacadeW],
    );
    spineBody.position.set(0, mainH * 0.5, hallZ);
    spineBody.castShadow = true;
    spineBody.receiveShadow = true;
    root.add(spineBody);
    addFoundationSkirt(root, 0, hallZ, 68.4, 14.4, 1.8, warmStoneMat, 0.04);

    // Bright salmon/brick-red pitched hipped roof on central spine
    const spineRoof = new THREE.Mesh(createHippedRoofGeometry(70.5, 16.5, 56, 0.6, 4.4), redRoofMat);
    spineRoof.position.set(0, mainH, hallZ);
    spineRoof.castShadow = true;
    root.add(spineRoof);

    // Central blue-green glass curtain wall atrium + white mullions + triangular pediment
    const atriumH = 19.2;
    const lintelY = entry.y + DOOR_HEIGHT;
    const atrium = new THREE.Mesh(hallShell(atriumW, atriumH, 3.6, DOOR_WIDTH, lintelY, 'front'), curtainGlassMat);
    atrium.position.set(0, atriumH * 0.5, entry.z - 1.8);
    atrium.castShadow = true;
    root.add(atrium);
    addHallFrame(root, entry, mullionMat);
    const landing = new THREE.Mesh(new THREE.BoxGeometry(7, 0.25, 3.2), paleWallMat);
    landing.position.set(0, entry.y - 0.14, entry.z + 1.55);
    landing.receiveShadow = true;
    root.add(landing);
    // Crisp white vertical aluminum mullions on atrium curtain wall
    for (let i = -4; i <= 4; i++) {
      const base = i === 0 ? lintelY : 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, atriumH - base, 0.22), mullionMat);
      m.position.set(i * 2.25, (atriumH + base) / 2, entry.z + 0.11);
      root.add(m);
    }
    const pediment = new THREE.Mesh(createHippedRoofGeometry(atriumW + 1.5, 6.2, 0.6, 3.8, 3.4), redRoofMat);
    pediment.position.set(0, atriumH, hallZ + 6.4);
    pediment.castShadow = true;
    root.add(pediment);

    const hallSign = createSignboard('潍坊市工程技师学院', '', 14.5, 2.0, '#b62d26', '#fff6dc', '#f6cd6d');
    hallSign.position.set(0, atriumH - 1.1, hallZ + 9.35);
    root.add(hallSign);
    signMats.push(hallSign.userData.signFrontMat);

    // North (-X) & South (+X) projecting E-W wings completing the exact "H / 工" satellite footprint
    for (const sx of [-1, 1]) {
      const wx = sx * 33;
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(14, mainH, 40),
        [wingFacadeL, wingFacadeL, paleWallMat, paleWallMat, wingFacadeEnd, wingFacadeEnd],
      );
      wing.position.set(wx, mainH * 0.5, hallZ);
      wing.castShadow = true;
      wing.receiveShadow = true;
      root.add(wing);
      addFoundationSkirt(root, wx, hallZ, 14.4, 40.4, 1.8, warmStoneMat, 0.04);

      const wingRoof = new THREE.Mesh(createHippedRoofGeometry(16.4, 42.4, 0.6, 28, 4.2), redRoofMat);
      wingRoof.position.set(wx, mainH, hallZ);
      wingRoof.castShadow = true;
      root.add(wingRoof);

      // Pyramidal red-tile corner pavilion roofs seated solidly on white attic collar (zero gap!)
      for (const sz of [-1, 1]) {
        const attic = new THREE.Mesh(new THREE.BoxGeometry(14.6, 1.2, 14.6), paleWallMat);
        attic.position.set(wx, mainH + 0.5, hallZ + sz * 13.2);
        attic.castShadow = true;
        root.add(attic);

        const cap = new THREE.Mesh(createHippedRoofGeometry(16.8, 16.8, 0.4, 0.4, 4.9), redRoofMat);
        cap.position.set(wx, mainH + 1.05, hallZ + sz * 13.2);
        cap.castShadow = true;
        root.add(cap);
      }
    }

    // ---------------- 4. Satellite-Matched Campus Zones (NW Complex, North Workshops, Courts, Track, Pond) ----------------
    // NW 6-7F modern flat-roof training complex (visible in left distance of 03_street_context.png)
    const nwH = 23.5;
    const nwY = landY(-64, -18);
    const nwFacade = addFacade('#e7ecef', '#6d94b5', 7, 12);
    const nwBlock = new THREE.Mesh(
      new THREE.BoxGeometry(20, nwH, 46),
      [nwFacade, nwFacade, darkRoofMat, darkRoofMat, nwFacade, nwFacade],
    );
    nwBlock.position.set(-64, nwY + nwH * 0.5, -18);
    nwBlock.castShadow = true;
    nwBlock.receiveShadow = true;
    root.add(nwBlock);
    addFoundationSkirt(root, -64, -18, 20.4, 46.4, 1.8, warmStoneMat, nwY + 0.04);
    const nwParapet = new THREE.Mesh(new THREE.BoxGeometry(20.6, 1.2, 46.6), paleWallMat);
    nwParapet.position.set(-64, nwY + nwH + 0.6, -18);
    root.add(nwParapet);

    // North industrial training workshop halls
    const workshopFacade = addFacade('#dde2e6', '#728ea6', 2, 14);
    for (const wz of [-62, -92]) {
      const wsY = landY(-68, wz);
      const ws = new THREE.Mesh(
        new THREE.BoxGeometry(22, 10.5, 22),
        [workshopFacade, workshopFacade, darkRoofMat, darkRoofMat, workshopFacade, workshopFacade],
      );
      ws.position.set(-68, wsY + 5.25, wz);
      ws.castShadow = true;
      ws.receiveShadow = true;
      root.add(ws);
      addFoundationSkirt(root, -68, wz, 22.4, 22.4, 1.8, warmStoneMat, wsY + 0.04);
      const wsRoof = new THREE.Mesh(createHippedRoofGeometry(23, 23, 21, 0.5, 2.4), darkRoofMat);
      wsRoof.position.set(-68, wsY + 10.5, wz);
      root.add(wsRoof);
    }

    // East outdoor red-brown basketball court matrix (3 x 4 = 12 courts between H-hall and real OSM east courtyard)
    const courtBase = new THREE.Mesh(new THREE.BoxGeometry(52, 0.1, 34), courtMat);
    courtBase.position.set(-2, 0.01, -72);
    courtBase.receiveShadow = true;
    root.add(courtBase);
    const lineInst = new THREE.InstancedMesh(new THREE.BoxGeometry(12.2, 0.02, 0.14), stripeMat, 12);
    let li = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        dummy.position.set(-19 + r * 17, 0.07, -84 + c * 7.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lineInst.setMatrixAt(li++, dummy.matrix);
      }
    }
    lineInst.instanceMatrix.needsUpdate = true;
    root.add(lineInst);

    // Note: Real OSM east courtyard block sits cleanly behind z ≈ -105, so we preserve it without synthetic overlap!

    // South-East E-W athletic track & green soccer pitch (cleanly clear of OSM east courtyard wing)
    const trackX = 68;
    const trackZ = -62;
    const trackOuter = new THREE.Mesh(new THREE.BoxGeometry(36, 0.12, 62), trackMat);
    trackOuter.position.set(trackX, 0.01, trackZ);
    trackOuter.receiveShadow = true;
    root.add(trackOuter);
    const soccerPitch = new THREE.Mesh(new THREE.BoxGeometry(22, 0.15, 44), turfMat);
    soccerPitch.position.set(trackX, 0.03, trackZ);
    soccerPitch.receiveShadow = true;
    root.add(soccerPitch);

    // Real-photo athletic grandstand with billowing white tensile fabric-membrane roof canopy, steel trusses,
    // central raised VIP podium with dual stairs & stainless railings + "立德树人" banner (ref 技校操场主席台.jpg!)
    const grandstand = new THREE.Group();
    const gsY = landY(trackX + 20.5, trackZ);
    grandstand.position.set(trackX + 20.5, gsY, trackZ);
    const graniteStepMat = new THREE.MeshStandardMaterial({ color: 0x9b9995, roughness: 0.86 });
    addFoundationSkirt(grandstand, 2.8, 0, 8.2, 36.4, 1.8, graniteStepMat, 0.04);
    const podiumWallMat = new THREE.MeshStandardMaterial({ color: 0x676b74, roughness: 0.82 });
    const membraneMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2ea,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    for (let step = 0; step < 5; step++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55 + step * 0.55, 36), graniteStepMat);
      bl.position.set(step * 1.35, (0.55 + step * 0.55) * 0.5, 0);
      bl.castShadow = true;
      bl.receiveShadow = true;
      grandstand.add(bl);
    }
    // Central raised VIP podium box + dual flanking staircases + stainless rail
    const vipBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.35, 13.5), podiumWallMat);
    vipBox.position.set(1.8, 1.18, 0);
    vipBox.castShadow = true;
    grandstand.add(vipBox);
    const vipRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 13.4), cableMat);
    vipRail.position.set(-0.25, 2.8, 0);
    grandstand.add(vipRail);

    // Sports-meet backdrop ("潍坊市工程技师学院") & flanking crimson "立德树人" banners
    const stageBackdrop = createSignboard('潍坊市工程技师学院', '师生运动会主席台 · 技能成才', 13.6, 2.6, '#2e7d78', '#fff8e0', '#f5cb66');
    stageBackdrop.rotation.y = -Math.PI * 0.5;
    stageBackdrop.position.set(4.1, 4.1, 0);
    grandstand.add(stageBackdrop);
    signMats.push(stageBackdrop.userData.signFrontMat);

    for (const sz of [-12.5, 12.5]) {
      const motto = createSignboard(sz < 0 ? '立 德 树 人' : '匠 心 筑 梦', '', 9.5, 1.75, '#b62b26', '#fff5dc', '#f5c75d');
      motto.rotation.y = -Math.PI * 0.5;
      motto.position.set(4.8, 3.6, sz);
      grandstand.add(motto);
      signMats.push(motto.userData.signFrontMat);
    }

    // Steel truss mast columns & 5-bay billowing tensile fabric canopy arching cleanly over the grandstand!
    for (let i = 0; i < 6; i++) {
      const cz = -17.5 + i * 7.0;
      const rearCol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 9.2, 8), whiteSteelMat);
      rearCol.position.set(6.2, 4.6, cz);
      rearCol.castShadow = true;
      grandstand.add(rearCol);
      // Forward cantilevered truss boom
      addTubeStrut(grandstand, new THREE.Vector3(6.2, 8.9, cz), new THREE.Vector3(-2.6, 8.1, cz), 0.14, whiteSteelMat, 6);
      addTubeStrut(grandstand, new THREE.Vector3(6.2, 6.2, cz), new THREE.Vector3(-1.4, 8.2, cz), 0.1, whiteSteelMat, 6);
    }
    // Scalloped billowing tensile fabric roof canopy (gentle sine arches across the 5 bays)
    const canopyGeo = new THREE.PlaneGeometry(10.5, 36.5, 8, 25);
    canopyGeo.rotateX(-Math.PI * 0.5);
    const cPos = canopyGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const cx = cPos.getX(i);
      const cz = cPos.getZ(i);
      const bayWave = Math.abs(Math.sin((cz + 17.5) * (Math.PI / 7.0))) * 0.65;
      const slope = -cx * 0.08;
      cPos.setY(i, 8.45 + slope + bayWave);
    }
    canopyGeo.computeVertexNormals();
    const canopyMesh = new THREE.Mesh(canopyGeo, membraneMat);
    canopyMesh.position.set(1.8, 0, 0);
    canopyMesh.castShadow = true;
    grandstand.add(canopyMesh);
    root.add(grandstand);

    // ---------------- 4B. Opposite-Street Context Across West Gate (ref 技校正门对面的烂尾楼 / 格林公馆 / 绿化带!) ----------------
    // Placed cleanly at local z = +66 .. +106 (safely west of the gate road at z = +43 and clear of outer local roads!)
    // (A) Iconic Unfinished Concrete & Blue-Glass High-Rise Skeleton (技校正门对面的烂尾楼.jpg!)
    const rawConcreteMat = new THREE.MeshStandardMaterial({ color: 0x9b9891, roughness: 0.92 });
    const rawPilasterMat = new THREE.MeshStandardMaterial({ color: 0x6f6e6b, roughness: 0.9 });
    const voidWindowMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.95 });
    const blueShaftMat = new THREE.MeshStandardMaterial({
      color: 0x2c68a6,
      roughness: 0.22,
      metalness: 0.45,
      emissive: new THREE.Color(0x3a72aa),
      emissiveIntensity: 0.0,
    });
    const unfGroup = new THREE.Group();
    unfGroup.position.set(-4, landY(-4, 86), 86);
    const unfH = 38;
    const unfCore = new THREE.Mesh(new THREE.BoxGeometry(44, unfH, 22), rawConcreteMat);
    unfCore.position.y = unfH * 0.5;
    unfCore.castShadow = true;
    unfCore.receiveShadow = true;
    unfGroup.add(unfCore);
    addFoundationSkirt(unfGroup, 0, 0, 44.4, 22.4, 2.2, rawConcreteMat, 0.04);
    // Lower unfinished 4F concrete annex wing on south side
    const unfAnnex = new THREE.Mesh(new THREE.BoxGeometry(14, 14, 20), rawConcreteMat);
    unfAnnex.position.set(27, 7, 1);
    unfAnnex.castShadow = true;
    unfGroup.add(unfAnnex);
    addFoundationSkirt(unfGroup, 27, 1, 14.4, 20.4, 2.2, rawConcreteMat, 0.04);
    // Vertical dark precast pilasters + unglazed dark window voids + signature bright-blue vertical glass shafts!
    for (let i = -5; i <= 5; i++) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.95, unfH, 0.75), rawPilasterMat);
      pil.position.set(i * 4.1, unfH * 0.5, -11.2);
      unfGroup.add(pil);
    }
    for (const bx of [-16, 4]) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.2, unfH - 4, 0.5), blueShaftMat);
      shaft.position.set(bx, unfH * 0.5 + 1.5, -11.15);
      unfGroup.add(shaft);
    }
    for (let fl = 0; fl < 9; fl++) {
      for (const vx of [-8, 12]) {
        const vWin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 0.4), voidWindowMat);
        vWin.position.set(vx, 3.2 + fl * 3.8, -11.15);
        unfGroup.add(vWin);
      }
    }
    // Weathered concrete perimeter wall around the unfinished lot (extended -1.8m below base)
    const lotWall = new THREE.Mesh(new THREE.BoxGeometry(58, 4.2, 0.5), rawConcreteMat);
    lotWall.position.set(4, 0.3, -22);
    unfGroup.add(lotWall);
    root.add(unfGroup);

    // (B) Green Mansion (格林公馆) warm-tan residential towers south-west across the road (站在正门南边看正门对面.jpg!)
    const glF = addFacade('#d8c8b4', '#566b7d', 11, 7);
    for (const [gx, gz, gh] of [
      [42, 82, 34],
      [68, 92, 30],
    ] as [number, number, number][]) {
      const glY = landY(gx, gz);
      const gl = new THREE.Mesh(
        new THREE.BoxGeometry(22, gh, 16),
        [glF, glF, darkRoofMat, darkRoofMat, glF, glF],
      );
      gl.position.set(gx, glY + gh * 0.5, gz);
      gl.castShadow = true;
      gl.receiveShadow = true;
      root.add(gl);
      addFoundationSkirt(root, gx, gz, 22.4, 16.4, 2.2, rawConcreteMat, glY + 0.04);
      const glRoof = new THREE.Mesh(createHippedRoofGeometry(23, 17, 14, 0.6, 3.0), redRoofMat);
      glRoof.position.set(gx, glY + gh, gz);
      root.add(glRoof);
    }
    // Cute orange-red roadside campus snack cart parked cleanly on the opposite curb (ref 站在正门南边看正门对面.jpg!)
    const snackCart = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 1.6), new THREE.MeshStandardMaterial({ color: 0xd95634, roughness: 0.65 }));
    snackCart.position.set(34, landY(34, 56) + 1.1, 56);
    snackCart.castShadow = true;
    root.add(snackCart);

    // (C) North-Side Shaded Greenway Grove & Winding Park Path (ref 正门北边往东看的绿化带.jpg!)
    const gwY = landY(-46, 72);
    const greenwayBelt = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 46), turfMat);
    greenwayBelt.position.set(-46, gwY - 0.74, 72);
    greenwayBelt.receiveShadow = true;
    root.add(greenwayBelt);
    const beltPath = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 40), plazaMat);
    beltPath.position.set(-46, gwY - 0.01, 72);
    beltPath.rotation.y = 0.22;
    root.add(beltPath);
    const greenwayTrees = new THREE.InstancedMesh(new THREE.SphereGeometry(1.85, 10, 8), new THREE.MeshStandardMaterial({ color: 0x45924d, roughness: 0.85 }), 12);
    const greenwayTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.26, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x6f513b, roughness: 0.92 }), 12);
    let gti = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const tx = -58 + r * 12 + (c % 2) * 2.5;
        const tz = 55 + c * 11;
        const ty = landY(tx, tz) - 0.35;
        dummy.position.set(tx, ty + 1.3, tz);
        dummy.rotation.set(0, gti, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        greenwayTrunks.setMatrixAt(gti, dummy.matrix);
        dummy.position.set(tx, ty + 3.6, tz);
        dummy.scale.set(1.15, 0.9, 1.15);
        dummy.updateMatrix();
        greenwayTrees.setMatrixAt(gti, dummy.matrix);
        gti++;
      }
    }
    greenwayTrunks.instanceMatrix.needsUpdate = true;
    greenwayTrees.instanceMatrix.needsUpdate = true;
    root.add(greenwayTrunks, greenwayTrees);

    // South-West organic landscape pond & garden lawn (south of main H-hall)
    const pondY = landY(66, -16);
    const pondLawn = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 46), turfMat);
    pondLawn.position.set(66, pondY - 0.72, -16);
    pondLawn.receiveShadow = true;
    root.add(pondLawn);
    const pond1 = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.5, 0.16, 18), pondMat);
    pond1.scale.set(0.85, 1, 1.45);
    pond1.position.set(66, pondY + 0.02, -16);
    root.add(pond1);
    const pond2 = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8.0, 0.16, 16), pondMat);
    pond2.position.set(61, pondY + 0.02, -26);
    root.add(pond2);

    // ---------------- 5. Tall Conifers/Cedars Behind Fence & Lush Campus Trees ----------------
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f513b, roughness: 0.92 });
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x2f683a, roughness: 0.88 });
    const cedarHiMat = new THREE.MeshStandardMaterial({ color: 0x3f7f48, roughness: 0.85 });

    const cedarCoords: [number, number, number][] = [
      [-48, 22, 1.3],
      [-40, 21, 1.45],
      [-32, 22, 1.25],
      [-26, 20, 1.35],
      [25, 22, 1.2],
      [33, 21, 1.4],
      [42, 22, 1.55],
      [50, 21, 1.35],
      [56, 20, 1.5],
      [48, -10, 1.15],
      [52, -32, 1.2],
    ];

    for (const [cx, cz, sc] of cedarCoords) {
      const tree = new THREE.Group();
      tree.position.set(cx, landY(cx, cz) - 0.35, cz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * sc, 0.34 * sc, 2.8 * sc, 6), trunkMat);
      tr.position.y = 1.4 * sc;
      tree.add(tr);
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((2.4 - tier * 0.55) * sc, (3.2 - tier * 0.35) * sc, 8),
          tier === 2 ? cedarHiMat : cedarMat,
        );
        cone.position.y = (3.4 + tier * 2.0) * sc;
        cone.castShadow = true;
        tree.add(cone);
      }
      root.add(tree);
    }

    root.userData.facades = facades;
    root.userData.curtainGlassMat = curtainGlassMat;
    root.userData.lampBulbMat = lampBulbMat;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const curtain = group.userData.curtainGlassMat as THREE.MeshStandardMaterial | undefined;
    const lampBulb = group.userData.lampBulbMat as THREE.MeshStandardMaterial | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;

    const e = preset === 'night' ? 0.85 : preset === 'dusk' ? 0.32 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    if (curtain) curtain.emissiveIntensity = preset === 'night' ? 0.55 : preset === 'dusk' ? 0.22 : 0.0;
    if (lampBulb) lampBulb.emissiveIntensity = preset === 'night' ? 2.4 : preset === 'dusk' ? 0.85 : 0.1;
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.88 : preset === 'dusk' ? 0.42 : 0.12;
    });
  },

  updateTime(group: THREE.Group, elapsedSeconds: number): void {
    const geo = group.userData.wavingFlagGeo as THREE.BufferGeometry | undefined;
    if (!geo) return;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); // 0 at pole -> 3.6 at free tip
      const y = pos.getY(i);
      const t = x / 3.6;
      const wave =
        Math.sin(x * 2.4 - elapsedSeconds * 5.2) * 0.24 * t +
        Math.cos(y * 1.8 - elapsedSeconds * 3.8) * 0.06 * t;
      pos.setZ(i, wave);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  },
};
