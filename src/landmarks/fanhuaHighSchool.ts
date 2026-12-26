import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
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
    const dirX = anchor.spawn.x - anchor.x;
    const dirZ = anchor.spawn.z - anchor.z;
    root.rotation.y = Math.atan2(dirX, dirZ);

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

    // ---------------- 1. Campus Apron & Ceremonial Central Plaza (strictly y < 0) ----------------
    // Shifted cleanly west (z = -202..-8) so east gate sits ~21m clear of S220 road centerline (z = +7.6)
    addBox(232, 0.12, 198, plazaMat, 0, -0.09, -106, false);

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

    // ---------------- 2. Symmetrical East Main Gate Colonnade (facing S220 Longhua St) ----------------
    const gz = -13;
    for (const gx of [-15, -8.5, 8.5, 15]) {
      addBox(2.2, 8.8, 2.8, creamWallMat, gx, 4.4, gz);
      addBox(2.6, 1.5, 3.2, warmStoneMat, gx, 0.75, gz);
    }
    addBox(36, 2.2, 4.2, creamWallMat, 0, 9.8, gz);
    addBox(37.2, 0.65, 4.8, slateRoofMat, 0, 11.2, gz);

    // Rooftop steel-frame school name signboard (Wuhan Jiangxia style!)
    const sign = createSignboard('诸城繁华中学', 'FANHUA HIGH SCHOOL · 南湖校区', 24, 2.8, '#8a2a24', '#fff7e8', '#f5cb69');
    sign.position.set(0, 10.2, gz + 2.25);
    root.add(sign);
    signMats.push(sign.userData.signFrontMat);

    // Flanking guard pavilions & perimeter walls along S220
    for (const sx of [-1, 1]) {
      addBox(7.5, 4.2, 5.2, creamWallMat, sx * 23, 2.1, gz - 1.5);
      addBox(8.2, 0.55, 5.8, slateRoofMat, sx * 23, 4.45, gz - 1.5);
      addBox(82, 2.2, 0.65, warmStoneMat, sx * 68, 1.1, gz);
    }

    // S220 Longhua Street intersection cues: L-cantilever signal gantries, zebra crossing, median hedge, power towers
    const gantryNorth = createTrafficGantry(whiteSteelMat, darkHousingMat, redSignal, yellowSignal, greenSignal);
    gantryNorth.position.set(36, 0, -2.5);
    root.add(gantryNorth);

    const gantrySouth = createTrafficGantry(whiteSteelMat, darkHousingMat, redSignal, yellowSignal, greenSignal);
    gantrySouth.position.set(-24, 0, 15.8);
    gantrySouth.rotation.y = Math.PI;
    root.add(gantrySouth);

    const dummy = new THREE.Object3D();
    const zebraInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.014, 0.62), stripeMat, 14);
    for (let i = 0; i < 14; i++) {
      dummy.position.set(28, 0.044, 0.2 + i * 1.15);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      zebraInst.setMatrixAt(i, dummy.matrix);
    }
    zebraInst.instanceMatrix.needsUpdate = true;
    root.add(zebraInst);

    // Keep hedges cleanly aligned to the straight north section and clear of the southern road curve
    addBox(48, 0.65, 1.8, hedgeMat, 64, 0.325, -4.5);
    addBox(24, 0.65, 1.8, hedgeMat, -36, 0.325, -5.2);

    // Tall silver monopole transmission towers (distinctive S220 skyline landmarks from 02/03 street view)
    for (const tx of [-98, 98]) {
      const tower = createPowerTower(towerSteelMat);
      tower.position.set(tx, 0, -6.5);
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
    ) => {
      const mats = ridgeAlongX
        ? [narrowMat, narrowMat, flatRoofMat, flatRoofMat, wideMat, wideMat]
        : [wideMat, wideMat, flatRoofMat, flatRoofMat, narrowMat, narrowMat];
      addBox(w, h, d, mats, cx, h * 0.5, cz);
      const roof = new THREE.Mesh(
        createHippedRoof(w + 1.4, d + 1.4, ridgeAlongX ? w - 6 : 0.6, ridgeAlongX ? 0.6 : d - 6, 3.2),
        slateRoofMat,
      );
      roof.position.set(cx, h, cz);
      roof.castShadow = true;
      root.add(roof);
    };

    for (const sx of [-1, 1]) {
      // Inner teaching wing lining the ceremonial central plaza
      addPitchedBuilding(sx * 34, -56, 13.5, 58, teachH, teachLong, teachShort, false);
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
    const gymH = 12.6;
    const gymFacade = addFacade('#e9edf2', '#6a93b8', 3, 12);
    addBox(40, gymH, 40, [gymFacade, gymFacade, flatRoofMat, flatRoofMat, gymFacade, gymFacade], 0, gymH * 0.5, gymZ);
    const gymRoof = new THREE.Mesh(createHippedRoof(42.5, 42.5, 16, 16, 6.2), slateRoofMat);
    gymRoof.position.set(0, gymH, gymZ);
    gymRoof.castShadow = true;
    root.add(gymRoof);
    // Rooftop skylight monitor bands (matching 01_satellite_top.png!)
    for (const skx of [-5.2, 0, 5.2]) {
      addBox(2.2, 0.55, 13.5, skylightMat, skx, gymH + 6.35, gymZ, false);
    }

    // ---------------- 6. NW Living Zone: Canteen + 6 Student Dormitories with South-Slope Solar Panels ----------------
    // Canteen (3F flat roof with HVAC/exhaust unit grid)
    const canteenFacade = addFacade('#f2eadb', '#7094b4', 3, 10);
    addBox(34, 11.8, 22, canteenFacade, 82, 5.9, -124);
    addBox(34.6, 0.6, 22.6, flatRoofMat, 82, 12.0, -124);
    for (let hx = 0; hx < 3; hx++) {
      for (let hz = 0; hz < 2; hz++) {
        addBox(3.4, 1.4, 2.8, towerSteelMat, 72 + hx * 10, 12.9, -128 + hz * 8);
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
      addPitchedBuilding(dx, dz, 10.5, 24, dh, dormFacade, dormEnd, false);
      // Angled deep-blue solar collector panel row on south-facing (-X) roof slope!
      const solar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 18.5), solarBlueMat);
      solar.position.set(dx - 2.6, dh + 1.72, dz);
      solar.rotation.z = 0.52;
      root.add(solar);
    }

    // ---------------- 7. SW Sports Zone: 400m N-S Athletic Track + Bleachers + Multi-Sport Courts ----------------
    // Track runs N-S (along X!) at x = -72, z = -126
    const trackX = -72;
    const trackZ = -126;
    addBox(82, 0.12, 42, trackMat, trackX, 0.01, trackZ, false);
    addBox(60, 0.15, 26, turfMat, trackX, 0.03, trackZ, false);
    // West stepped bleachers overlooking the track (z = -150)
    for (let s = 0; s < 4; s++) {
      addBox(42, 0.95 + s * 0.85, 2.0, warmStoneMat, trackX, (0.95 + s * 0.85) * 0.5, trackZ - 23.5 - s * 1.9);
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
      dummy.position.set(tx, 1.3 * sc, tz);
      dummy.rotation.set(0, i * 1.4, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.55 * sc, tz);
      dummy.scale.set(sc * 1.1, sc * 0.92, sc * 1.1);
      dummy.updateMatrix();
      baseCrowns.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + Math.cos(i) * 0.6 * sc, 4.45 * sc, tz + Math.sin(i) * 0.6 * sc);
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
