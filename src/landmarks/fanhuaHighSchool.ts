import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { addHallFrame, DOOR_HEIGHT, DOOR_WIDTH, HALL_LAYOUTS, hallShell } from './hallEntrances';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/** Helper: cool dark-grey pitched hipped roof geometry (verified CCW outward normals) */
function createHippedRoof(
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

/** White tubular L-cantilever Chinese traffic signal gantry (S220 Longhua St ref 02 & 03) */
function createTrafficGantry(
  poleMat: THREE.Material,
  housingMat: THREE.Material,
  redLamp: THREE.Material,
  yellowLamp: THREE.Material,
  greenLamp: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 7.0, 10), poleMat);
  vert.position.y = 3.5;
  vert.castShadow = true;
  g.add(vert);

  // Horizontal cantilever arm reaching over the carriageway (+Z)
  const armLen = 9.5;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, armLen, 8), poleMat);
  arm.rotation.x = Math.PI * 0.5;
  arm.position.set(0, 6.75, armLen * 0.5);
  arm.castShadow = true;
  g.add(arm);

  // Three horizontal traffic light clusters + surveillance camera
  for (const az of [2.6, 5.5, 8.2]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 1.55), housingMat);
    box.position.set(0, 6.42, az);
    g.add(box);
    const bulbs: [number, THREE.Material][] = [
      [-0.45, redLamp],
      [0, yellowLamp],
      [0.45, greenLamp],
    ];
    for (const [dz, mat] of bulbs) {
      for (const sx of [-0.22, 0.22]) {
        const light = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 8), mat);
        light.rotation.z = Math.PI * 0.5;
        light.position.set(sx, 6.42, az + dz);
        g.add(light);
      }
    }
  }
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.42), poleMat);
  cam.position.set(0, 7.12, 4.2);
  g.add(cam);
  return g;
}

/** Champagne-sandstone ashlar triumphal gate header plaque with 3D gold calligraphy "繁华中学" (IMG_20250814_113639.jpg) */
function createFanhuaGoldHeader(): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ddd0b9';
  ctx.fillRect(0, 0, 1024, 384);
  // Subtle dry-hung limestone ashlar panel grid
  ctx.strokeStyle = 'rgba(130, 115, 92, 0.35)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 384);
    ctx.stroke();
  }
  for (let y = 0; y <= 384; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  // Drop shadow + bold embossed gold calligraphy "繁 华 中 学" cleanly inset so zero pier clipping occurs!
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 132px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
  ctx.fillStyle = 'rgba(72, 54, 24, 0.44)';
  ctx.fillText('繁  华  中  学', 517, 198);
  const grad = ctx.createLinearGradient(0, 115, 0, 275);
  grad.addColorStop(0, '#f5de8e');
  grad.addColorStop(0.5, '#d7b24d');
  grad.addColorStop(1, '#a88128');
  ctx.fillStyle = grad;
  ctx.fillText('繁  华  中  学', 512, 192);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.46,
    metalness: 0.24,
    emissive: new THREE.Color('#ffd87a'),
    emissiveMap: tex,
    emissiveIntensity: 0.14,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xd5c7af, roughness: 0.78 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 5.2, 3.8),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, mat: frontMat };
}

/** Vertical bronze pillar plaque for Fanhua High School Triumphal Gate piers */
function createVerticalBronzePlaque(chars: string[], textHex: string): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 128, 512);
  g.addColorStop(0, '#9a8b6c');
  g.addColorStop(0.5, '#7c6f55');
  g.addColorStop(1, '#685b44');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = '#c9b892';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 116, 500);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = 440 / chars.length;
  ctx.font = `900 ${Math.min(54, Math.floor(step * 0.84))}px "KaiTi", "Microsoft YaHei", serif`;
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 64, 36 + idx * step + step * 0.45);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.35,
    emissive: new THREE.Color('#c8a868'),
    emissiveMap: tex,
    emissiveIntensity: 0.08,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x62553f, roughness: 0.65 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 4.3, 0.16),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  return { mesh, mat: frontMat };
}

/** White marble guardian stone lion on sculpted pedestal (flanking Fanhua Triumphal Gate) */
function createMarbleLion(stoneMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.45, 1.85), stoneMat);
  ped.position.y = 0.725;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), stoneMat);
  body.scale.set(0.85, 0.95, 1.25);
  body.position.set(0, 1.95, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 8), stoneMat);
  head.position.set(0, 2.55, 0.45);
  g.add(ped, body, head);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

/** Tall silver monopole high-voltage power transmission tower (S220 skyline cue) */
function createPowerTower(steelMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.62, 34, 8), steelMat);
  mast.position.y = 17;
  mast.castShadow = true;
  g.add(mast);

  for (const [cy, span] of [
    [22.5, 7.5],
    [27.2, 6.6],
    [31.5, 5.4],
  ] as [number, number][]) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, span), steelMat);
    cross.position.y = cy;
    g.add(cross);
  }
  return g;
}

/**
 * 南湖校区：诸城繁华中学（Phase 3B 实景高精度精修版）
 * 严格对标 refs/fanhua_high_school/01_satellite_top.png、02_street_front.png、03_street_context.png 与 notes.md：
 * - 东西中轴对称格局：东大门朝向 S220 龙华街 → 礼仪大广场 → 南北对称冷灰坡顶院落教学楼群
 * - 中轴西端“回”字形方形中庭核心楼 + 大型深灰四坡天窗体育馆
 * - 西北生活区（6 栋带南坡蓝色太阳能集热板宿舍楼 + 带屋顶设备食堂）
 * - 西南运动区（南北向 400m 标准田径场 + 西看台 + 多色篮排球场）
 * - S220 龙华街白色 L 型悬臂红绿灯龙门架、斑马线、绿化隔离带与银灰高压输电铁塔
 */
export const fanhuaHighSchoolLandmark: LandmarkModule = {
  id: 'fanhua_high_school',
  name: '繁华高中',
  excludeRadius: 215,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_fanhua_high_school';
    root.position.set(anchor.x, 0, anchor.z);

    // Local +Z faces EAST toward S220 龙华街 (road centerline at local z ≈ +7.6 m)
    // Local -Z goes WEST into campus; Local +X is NORTH (繁华路); Local -X is SOUTH (南湖)
    const entry = HALL_LAYOUTS.fanhua;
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

    const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.78 });
    const flatRoofMat = new THREE.MeshStandardMaterial({ color: 0x67707a, roughness: 0.85 });
    const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.78 });
    const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.86 });
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xdce0e5, roughness: 0.9 });
    const innerPlazaMat = new THREE.MeshStandardMaterial({ color: 0xe7eaee, roughness: 0.88 });
    const solarBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4b8c, roughness: 0.25, metalness: 0.45 });
    const skylightMat = new THREE.MeshStandardMaterial({ color: 0x9ac6e2, roughness: 0.2, metalness: 0.35 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0xc55c4a, roughness: 0.88 });
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x4d9e58, roughness: 0.94 });
    const greenCourtMat = new THREE.MeshStandardMaterial({ color: 0x3f8f69, roughness: 0.88 });
    const redCourtMat = new THREE.MeshStandardMaterial({ color: 0xb86250, roughness: 0.88 });
    const blueCourtMat = new THREE.MeshStandardMaterial({ color: 0x4b93c9, roughness: 0.88 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3b7a3f, roughness: 0.92 });
    const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.4, metalness: 0.35 });
    const towerSteelMat = new THREE.MeshStandardMaterial({ color: 0xc7cfd8, roughness: 0.45, metalness: 0.55 });
    const darkHousingMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.6 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.8 });

    const redSignal = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: new THREE.Color(0xff2a1f), emissiveIntensity: 0.9 });
    const yellowSignal = new THREE.MeshStandardMaterial({ color: 0x6b561c, roughness: 0.5 });
    const greenSignal = new THREE.MeshStandardMaterial({ color: 0x2fd668, emissive: new THREE.Color(0x22cc55), emissiveIntensity: 0.85 });

    const addBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material | THREE.Material[],
      x: number,
      y: number,
      z: number,
      castShadow = true,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      root.add(m);
      return m;
    };

    // ---------------- 1. Campus Apron & Ceremonial Central Plaza (deepened to 1.8m skirt, top strictly at -0.03) ----------------
    // Shifted cleanly west (z = -202..-8) so east gate sits ~21m clear of S220 road centerline (z = +7.6)
    addBox(232, 1.8, 198, plazaMat, 0, -0.93, -106, false);

    // Grand central ceremonial hardscape plaza along the East-West axis (z = -16..-98)
    addBox(46, 0.08, 84, innerPlazaMat, 0, -0.02, -57, false);

    // West-end plaza sculptural monument & circular planter (visible on satellite)
    addBox(12, 0.45, 8, warmStoneMat, 0, 0.225, -90);
    addBox(7.2, 2.8, 1.4, warmStoneMat, 0, 1.85, -90);

    // Flagpole on the ceremonial plaza with real-time wind-fluttering flag
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 16.5, 8), whiteSteelMat);
    pole.position.set(0, 8.25, -34);
    pole.castShadow = true;
    root.add(pole);
    const flagGeo = new THREE.PlaneGeometry(3.8, 2.35, 10, 4);
    flagGeo.translate(1.9, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: 0xd9352c, roughness: 0.68, side: THREE.DoubleSide }),
    );
    flag.position.set(0, 15.2, -34);
    flag.rotation.y = Math.PI * 0.5;
    flag.castShadow = true;
    root.add(flag);
    root.userData.wavingFlagGeo = flagGeo;

    // ---------------- 2. Real-Photo Triumphal Stepped Sandstone East Main Gate & Roman-Arched Colonnades (IMG_20250814_113639..113751!) ----------------
    const gz = -13;
    const sandStoneMat = new THREE.MeshStandardMaterial({ color: 0xdccfb8, roughness: 0.78 });
    const sandTrimMat = new THREE.MeshStandardMaterial({ color: 0xcabca3, roughness: 0.8 });
    const whiteMarbleMat = new THREE.MeshStandardMaterial({ color: 0xebe8e0, roughness: 0.65 });
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x575b60, roughness: 0.92, flatShading: true });
    const yellowBarrierMat = new THREE.MeshStandardMaterial({ color: 0xe6b622, roughness: 0.55 });
    const blackBarrierMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.65 });
    const foldSteelMat = new THREE.MeshStandardMaterial({ color: 0xd9e0e7, roughness: 0.3, metalness: 0.72 });

    // Central stepped monumental piers (inner main piers at ±9.2m, stepped outer buttresses at ±13.2m)
    for (const sx of [-1, 1]) {
      // Main tall inner pier
      addBox(3.4, 15.8, 4.0, sandStoneMat, sx * 9.2, 7.9, gz);
      addBox(4.0, 0.75, 4.6, sandTrimMat, sx * 9.2, 16.0, gz);
      // Mid-stepped buttress pier
      addBox(2.8, 12.6, 3.6, sandStoneMat, sx * 12.2, 6.3, gz);
      addBox(3.3, 0.65, 4.1, sandTrimMat, sx * 12.2, 12.8, gz);
      // Outer pedestrian-arch end pier
      addBox(3.4, 11.4, 3.6, sandStoneMat, sx * 21.8, 5.7, gz);
      addBox(4.0, 0.65, 4.2, sandTrimMat, sx * 21.8, 11.6, gz);
      // Side pedestrian portal header bridging inner & outer piers
      addBox(8.6, 2.8, 3.2, sandStoneMat, sx * 17.2, 9.2, gz);
      addBox(2.0, 0.9, 3.2, sandStoneMat, sx * 14.2, 7.5, gz);
      addBox(2.0, 0.9, 3.2, sandStoneMat, sx * 19.6, 7.5, gz);
    }

    // Central Triumphal Header with 3D gold calligraphy "繁华中学" cleanly centered between central piers!
    const { mesh: goldHeader, mat: goldHeaderMat } = createFanhuaGoldHeader();
    goldHeader.position.set(0, 12.8, gz + 0.12);
    root.add(goldHeader);
    signMats.push(goldHeaderMat);

    // Raised stepped crown cornice above "繁华中学"
    addBox(18.8, 1.35, 4.2, sandTrimMat, 0, 16.05, gz);
    addBox(16.4, 0.75, 3.8, sandStoneMat, 0, 17.05, gz);

    // Signature corbeled inverted-step soffits inside the central vehicle arch (exact detail from IMG_20250814_113639.jpg!)
    addBox(15.0, 1.05, 3.5, sandStoneMat, 0, 9.75, gz);
    for (const sx of [-1, 1]) {
      addBox(2.8, 0.85, 3.5, sandStoneMat, sx * 6.4, 8.85, gz);
      addBox(1.5, 0.85, 3.5, sandStoneMat, sx * 7.1, 8.05, gz);
    }

    // Flanking vertical bronze institution plaques on central piers!
    const leftPlaque = createVerticalBronzePlaque(['诸', '城', '繁', '华', '中', '学'], '#24201a');
    leftPlaque.mesh.position.set(-9.2, 3.5, gz + 2.1);
    root.add(leftPlaque.mesh);
    signMats.push(leftPlaque.mat);

    const rightPlaque = createVerticalBronzePlaque(['中', '共', '繁', '华', '中', '学', '委', '员', '会'], '#a8221e');
    rightPlaque.mesh.position.set(9.2, 3.5, gz + 2.1);
    root.add(rightPlaque.mesh);
    signMats.push(rightPlaque.mat);

    // Pair of white marble guardian stone lions flanking outer piers (IMG_20250814_113743.jpg!)
    for (const sx of [-1, 1]) {
      const lion = createMarbleLion(whiteMarbleMat);
      lion.position.set(sx * 23.6, landY(sx * 23.6, gz + 2.6), gz + 2.6);
      root.add(lion);
    }

    // 4-bay Classical Roman-Arched Stone Colonnades extending both left (+X north) & right (-X south) from the Triumphal Arch!
    const archBayW = 6.2;
    const archWallH = 7.4;
    for (const sx of [-1, 1]) {
      const startX = sx * 25.0;
      const totalSpan = archBayW * 4 + 2.4;
      const midX = startX + sx * (totalSpan * 0.5 - 1.2);
      addFoundationSkirt(root, midX, gz, totalSpan + 12, 4.4, 1.8, sandTrimMat, 0.04);
      // Continuous upper entablature beam over the 4 Roman arches
      addBox(totalSpan, 1.9, 2.2, sandStoneMat, midX, archWallH - 0.95, gz);
      addBox(totalSpan + 0.8, 0.45, 2.6, sandTrimMat, midX, archWallH + 0.2, gz);
      // 5 rhythmic classical piers forming 4 Roman arch openings
      for (let b = 0; b <= 4; b++) {
        const px = startX + sx * (b * archBayW);
        addBox(1.5, archWallH - 1.6, 2.0, sandStoneMat, px, (archWallH - 1.6) * 0.5, gz);
        if (b < 4) {
          const ax = px + sx * (archBayW * 0.5);
          // Semicircular Roman arch ring spanning between adjacent piers
          const archRing = new THREE.Mesh(
            new THREE.TorusGeometry(archBayW * 0.38, 0.42, 6, 14, Math.PI),
            sandTrimMat,
          );
          archRing.position.set(ax, 4.1, gz);
          archRing.castShadow = true;
          root.add(archRing);
        }
      }
      // Iconic bold 3D crimson rooftop slogan plaques atop the Roman colonnades!
      // Facing +Z (looking west from S220): left side is +X ("今天走进繁华" is on -X/south or +X/north -> wait: when facing -Z from +Z, viewer's LEFT is -X, RIGHT is +X!)
      const mottoText = sx < 0 ? '今天走进繁华' : '明天走向世界';
      const mottoSign = createSignboard(mottoText, '', 16.5, 2.05, '#ddd0b9', '#c42420', '#c42420');
      mottoSign.position.set(midX, archWallH + 1.45, gz + 0.6);
      root.add(mottoSign);
      signMats.push(mottoSign.userData.signFrontMat);

      // Extended perimeter fence beyond the Roman colonnades (grounded + deepened -1.8m skirt!)
      const fy = landY(sx * 79, gz);
      addBox(56, 4.0, 0.65, warmStoneMat, sx * 79, fy + 0.2, gz);
    }

    // Retract the accordion to the south pier; keep the two pedestrian arches open.
    const dummy = new THREE.Object3D();
    const gateBars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.5, 0.14), foldSteelMat, 22);
    for (let i = 0; i < 22; i++) {
      dummy.position.set(-7.3 + i * 0.18, 0.76, gz + 0.8);
      dummy.rotation.set(0, 0, i % 2 === 0 ? 0.2 : -0.2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      gateBars.setMatrixAt(i, dummy.matrix);
    }
    gateBars.instanceMatrix.needsUpdate = true;
    root.add(gateBars);

    for (const bx of [-4.4, 4.4]) {
      addBox(4.0, 0.95, 0.25, yellowBarrierMat, bx, 0.58, gz + 6.5);
      addBox(4.0, 0.18, 0.3, blackBarrierMat, bx, 0.15, gz + 6.5);
    }

    // Signature long row of pale granite sphere bollards across the entire S220 forecourt plaza!
    const bollardCount = 22;
    const bollardInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 10, 8), whiteMarbleMat, bollardCount);
    bollardInst.castShadow = true;
    let bi = 0;
    for (let i = 0; i < bollardCount; i++) {
      const bx = -44 + i * 4.2;
      if (Math.abs(bx) < 6.5) continue; // Keep central roadblock bay clear
      dummy.position.set(bx, 0.42, gz + 8.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bollardInst.setMatrixAt(bi++, dummy.matrix);
    }
    bollardInst.count = bi;
    bollardInst.instanceMatrix.needsUpdate = true;
    root.add(bollardInst);

    // Sculpted dark-grey Taishan landscape boulder (泰山景石) & black campus LED screen directly inside gate!
    const rock1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), boulderMat);
    rock1.scale.set(2.05, 0.78, 0.58);
    rock1.position.set(0, 1.55, gz - 7.5);
    rock1.castShadow = true;
    root.add(rock1);
    const ledFrame = addBox(5.6, 3.2, 0.35, darkHousingMat, -5.2, 4.6, gz - 12.5);
    void ledFrame;

    // S220 Longhua Street intersection cues: L-cantilever signal gantries, zebra crossing, median hedge, power towers
    const gantryNorth = createTrafficGantry(whiteSteelMat, darkHousingMat, redSignal, yellowSignal, greenSignal);
    gantryNorth.position.set(36, landY(36, -2.5), -2.5);
    root.add(gantryNorth);

    const gantrySouth = createTrafficGantry(whiteSteelMat, darkHousingMat, redSignal, yellowSignal, greenSignal);
    gantrySouth.position.set(-24, landY(-24, 15.8), 15.8);
    gantrySouth.rotation.y = Math.PI;
    root.add(gantrySouth);

    const zebraInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.014, 0.62), stripeMat, 14);
    zebraInst.userData.nonCollidable = true;
    for (let i = 0; i < 14; i++) {
      const zz = 0.2 + i * 1.15;
      dummy.position.set(28, roadY(28, zz) + 0.044, zz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      zebraInst.setMatrixAt(i, dummy.matrix);
    }
    zebraInst.instanceMatrix.needsUpdate = true;
    root.add(zebraInst);

    // Keep hedges cleanly aligned to the straight north section and clear of the southern road curve
    addBox(48, 1.2, 1.8, hedgeMat, 64, landY(64, -4.5) + 0.05, -4.5);
    addBox(24, 1.2, 1.8, hedgeMat, -36, landY(-36, -5.2) + 0.05, -5.2);

    // Tall silver monopole transmission towers (distinctive S220 skyline landmarks from 02/03 street view)
    for (const tx of [-98, 98]) {
      const ty = landY(tx, -6.5);
      const tower = createPowerTower(towerSteelMat);
      tower.position.set(tx, ty - 1.2, -6.5);
      root.add(tower);
    }

    // ---------------- 3. Symmetrical North & South Courtyard Teaching Clusters (Cool Dark-Slate Pitched Roofs) ----------------
    const teachLong = addFacade('#f2eee6', '#698db0', 5, 16);
    const teachShort = addFacade('#f2eee6', '#698db0', 5, 4);
    const teachH = 17.2;

    const addPitchedBuilding = (
      cx: number,
      cz: number,
      w: number,
      d: number,
      h: number,
      wideMat: THREE.Material,
      narrowMat: THREE.Material,
      ridgeAlongX: boolean,
      teachingHall = false,
    ) => {
      const by = landY(cx, cz);
      const mats = ridgeAlongX
        ? [narrowMat, narrowMat, flatRoofMat, flatRoofMat, wideMat, wideMat]
        : [wideMat, wideMat, flatRoofMat, flatRoofMat, narrowMat, narrowMat];
      if (teachingHall) {
        // Orient the open face toward the plaza (−X), swapping the long/short
        // facade materials with the axes so the original window rhythm survives.
        const wing = new THREE.Mesh(
          hallShell(d, h, w, DOOR_WIDTH, entry.y + DOOR_HEIGHT),
          [narrowMat, narrowMat, flatRoofMat, flatRoofMat, wideMat, wideMat],
        );
        wing.position.set(cx, by + h / 2, cz);
        wing.rotation.y = entry.yaw;
        wing.castShadow = wing.receiveShadow = true;
        root.add(wing);
        addHallFrame(root, entry, warmStoneMat);
        addBox(3.2, 0.25, 7, creamWallMat, entry.x - 1.55, entry.y - 0.14, entry.z);
      } else {
        addBox(w, h, d, mats, cx, by + h * 0.5, cz);
      }
      addFoundationSkirt(root, cx, cz, w + 0.4, d + 0.4, 1.8, warmStoneMat, by + 0.04);
      const roof = new THREE.Mesh(
        createHippedRoof(w + 1.4, d + 1.4, ridgeAlongX ? w - 6 : 0.6, ridgeAlongX ? 0.6 : d - 6, 3.2),
        slateRoofMat,
      );
      roof.position.set(cx, by + h, cz);
      roof.castShadow = true;
      root.add(roof);
    };

    for (const sx of [-1, 1]) {
      // Inner teaching wing lining the ceremonial central plaza
      if (sx > 0) {
        // Deepen only the court side of this wing; keep both transverse corridors
        // clear of the rear corners of the room and align the door between trees.
        const depth = entry.depth + 0.6;
        addPitchedBuilding(entry.x + depth / 2, entry.z, depth, 58, teachH, teachLong, teachShort, false, true);
      } else {
        addPitchedBuilding(-34, -56, 13.5, 58, teachH, teachLong, teachShort, false);
      }
      // Outer parallel teaching wing creating a formal courtyard
      addPitchedBuilding(sx * 64, -58, 13.5, 52, teachH, teachLong, teachShort, false);
      // Connecting east & west transverse corridor wings completing the U/courtyard cluster
      addPitchedBuilding(sx * 49, -32, 24, 10.5, 14.2, teachShort, teachShort, true);
      addPitchedBuilding(sx * 49, -82, 24, 10.5, 14.2, teachShort, teachShort, true);
    }

    // ---------------- 4. "回"-Shaped Core Library / Admin Courtyard Building (West end of central axis) ----------------
    const libZ = -124;
    const libH = 18.8;
    const libF = addFacade('#eee9df', '#5e84aa', 5, 11);
    const libS = addFacade('#eee9df', '#5e84aa', 5, 4);
    // 4 connected wings enclosing an open sunlit central green courtyard (20m x 20m inner court)
    addPitchedBuilding(0, libZ + 15.5, 40, 10, libH, libF, libS, true);
    addPitchedBuilding(0, libZ - 15.5, 40, 10, libH, libF, libS, true);
    addPitchedBuilding(15.5, libZ, 10, 32, libH, libF, libS, false);
    addPitchedBuilding(-15.5, libZ, 10, 32, libH, libF, libS, false);
    addBox(20, 0.1, 20, turfMat, 0, 0.02, libZ, false);

    // ---------------- 5. Large Square Hipped-Roof Gymnasium / Auditorium (West of Library) ----------------
    const gymZ = -172;
    const gymY = landY(0, gymZ);
    const gymH = 12.6;
    const gymFacade = addFacade('#e9edf2', '#6a93b8', 3, 12);
    addBox(40, gymH, 40, [gymFacade, gymFacade, flatRoofMat, flatRoofMat, gymFacade, gymFacade], 0, gymY + gymH * 0.5, gymZ);
    addFoundationSkirt(root, 0, gymZ, 40.4, 40.4, 1.8, warmStoneMat, gymY + 0.04);
    const gymRoof = new THREE.Mesh(createHippedRoof(42.5, 42.5, 16, 16, 6.2), slateRoofMat);
    gymRoof.position.set(0, gymY + gymH, gymZ);
    gymRoof.castShadow = true;
    root.add(gymRoof);
    // Rooftop skylight monitor bands (matching 01_satellite_top.png!)
    for (const skx of [-5.2, 0, 5.2]) {
      addBox(2.2, 0.55, 13.5, skylightMat, skx, gymY + gymH + 6.35, gymZ, false);
    }

    // ---------------- 6. NW Living Zone: Canteen + 6 Student Dormitories with South-Slope Solar Panels ----------------
    // Canteen (3F flat roof with HVAC/exhaust unit grid)
    const canteenY = landY(82, -124);
    const canteenFacade = addFacade('#f2eadb', '#7094b4', 3, 10);
    addBox(34, 11.8, 22, canteenFacade, 82, canteenY + 5.9, -124);
    addFoundationSkirt(root, 82, -124, 34.4, 22.4, 1.8, warmStoneMat, canteenY + 0.04);
    addBox(34.6, 0.6, 22.6, flatRoofMat, 82, canteenY + 12.0, -124);
    for (let hx = 0; hx < 3; hx++) {
      for (let hz = 0; hz < 2; hz++) {
        addBox(3.4, 1.4, 2.8, towerSteelMat, 72 + hx * 10, canteenY + 12.9, -128 + hz * 8);
      }
    }

    // 6 east-west parallel student dormitory slabs (south-facing roof slopes fitted with blue solar thermal arrays!)
    const dormFacade = addFacade('#f1e6d8', '#6f92b0', 6, 10);
    const dormEnd = addFacade('#f1e6d8', '#6f92b0', 6, 3);
    const dormCoords: [number, number][] = [
      [56, -158],
      [74, -158],
      [92, -158],
      [56, -186],
      [74, -186],
      [92, -186],
    ];
    for (const [dx, dz] of dormCoords) {
      const dh = 19.6;
      const dy = landY(dx, dz);
      addPitchedBuilding(dx, dz, 10.5, 24, dh, dormFacade, dormEnd, false);
      // Angled deep-blue solar collector panel row on south-facing (-X) roof slope!
      const solar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 18.5), solarBlueMat);
      solar.position.set(dx - 2.6, dy + dh + 1.72, dz);
      solar.rotation.z = 0.52;
      root.add(solar);
    }

    // ---------------- 7. SW Sports Zone: 400m N-S Athletic Track + Bleachers + Multi-Sport Courts ----------------
    // Track runs N-S (along X!) at x = -72, z = -126
    const trackX = -72;
    const trackZ = -126;
    const trackY = landY(trackX, trackZ);
    addBox(82, 0.12, 42, trackMat, trackX, trackY + 0.01, trackZ, false);
    addBox(60, 0.15, 26, turfMat, trackX, trackY + 0.03, trackZ, false);
    // West stepped bleachers overlooking the track (z = -150)
    const blY = landY(trackX, trackZ - 26);
    addFoundationSkirt(root, trackX, trackZ - 26.5, 42.4, 9.0, 1.8, warmStoneMat, blY + 0.04);
    for (let s = 0; s < 4; s++) {
      addBox(42, 0.95 + s * 0.85, 2.0, warmStoneMat, trackX, blY + (0.95 + s * 0.85) * 0.5, trackZ - 23.5 - s * 1.9);
    }

    // Multi-color basketball & volleyball courts west of track (along Huanhu East Rd) & south edge
    addBox(24, 0.08, 14, greenCourtMat, -54, 0.02, -176, false);
    addBox(24, 0.08, 14, redCourtMat, -84, 0.02, -176, false);
    addBox(12, 0.08, 18, greenCourtMat, -108, 0.02, -114, false);
    addBox(12, 0.08, 18, blueCourtMat, -108, 0.02, -138, false);

    // ---------------- 8. Lush Multi-Lobe Smooth Campus Trees (InstancedMesh) ----------------
    const treePos: [number, number, number][] = [];
    // Ceremonial central plaza double tree colonnade
    for (let i = 0; i < 6; i++) {
      const tz = -24 - i * 12.5;
      treePos.push([-20, tz, 1.05]);
      treePos.push([20, tz, 1.05]);
    }
    // Perimeter avenues along north, south & east boundaries
    for (let i = 0; i < 8; i++) {
      treePos.push([-96 + i * 27, -20, 1.0 + (i % 3) * 0.08]);
      treePos.push([108, -26 - i * 22, 1.05]);
    }

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x76563e, roughness: 0.94 });
    const crownDark = new THREE.MeshStandardMaterial({ color: 0x4b9e56, roughness: 0.84 });
    const crownHi = new THREE.MeshStandardMaterial({ color: 0x70c26b, roughness: 0.82 });

    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.32, 2.6, 6), trunkMat, treePos.length);
    const baseCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1.75, 10, 8), crownDark, treePos.length);
    const topCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1.28, 9, 7), crownHi, treePos.length);
    baseCrowns.castShadow = true;
    topCrowns.castShadow = true;

    treePos.forEach(([tx, tz, sc], i) => {
      const baseY = landY(tx, tz) - 0.35;
      dummy.position.set(tx, baseY + 1.3 * sc, tz);
      dummy.rotation.set(0, i * 1.4, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, baseY + 3.55 * sc, tz);
      dummy.scale.set(sc * 1.1, sc * 0.92, sc * 1.1);
      dummy.updateMatrix();
      baseCrowns.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + Math.cos(i) * 0.6 * sc, baseY + 4.45 * sc, tz + Math.sin(i) * 0.6 * sc);
      dummy.scale.set(sc * 0.95, sc * 0.88, sc * 0.95);
      dummy.updateMatrix();
      topCrowns.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    baseCrowns.instanceMatrix.needsUpdate = true;
    topCrowns.instanceMatrix.needsUpdate = true;
    root.add(trunks, baseCrowns, topCrowns);

    root.userData.facades = facades;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const e = preset === 'night' ? 0.88 : preset === 'dusk' ? 0.34 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 0.95 : preset === 'dusk' ? 0.45 : 0.16;
    });
  },

  updateTime(group: THREE.Group, elapsedSeconds: number): void {
    const geo = group.userData.wavingFlagGeo as THREE.BufferGeometry | undefined;
    if (!geo) return;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const t = x / 3.8;
      const wave =
        Math.sin(x * 2.3 - elapsedSeconds * 5.0) * 0.26 * t +
        Math.cos(y * 1.7 - elapsedSeconds * 3.6) * 0.06 * t;
      pos.setZ(i, wave);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  },
};
