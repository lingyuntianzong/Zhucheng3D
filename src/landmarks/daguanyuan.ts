import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt, buildConformingBoxStrip, evalPitchAlongX, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/** Rooftop lattice steel telecom mast atop China Unicom Tower (ref 大观园/市场街与人民东路交接角.jpg!) */
function createTelecomLatticeTower(steelMat: THREE.Material, beaconMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Lower wide square steel lattice cage (6m × 9m × 6m)
  const w1 = 2.6;
  const h1 = 9.0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, h1, 6), steelMat);
      leg.position.set(sx * w1, h1 * 0.5, sz * w1);
      g.add(leg);
    }
  }
  for (let y = 2.2; y <= h1; y += 2.2) {
    for (const s of [-1, 1]) {
      const bx = new THREE.Mesh(new THREE.BoxGeometry(w1 * 2, 0.14, 0.14), steelMat);
      bx.position.set(0, y, s * w1);
      const bz = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, w1 * 2), steelMat);
      bz.position.set(s * w1, y, 0);
      g.add(bx, bz);
    }
  }

  // Upper tapered lattice pinnacle + spire + red aviation warning beacon
  const w2 = 1.15;
  const h2 = 8.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, h2, 6), steelMat);
      leg.position.set(sx * w2, h1 + h2 * 0.5, sz * w2);
      g.add(leg);
    }
  }
  for (let y = h1 + 2.0; y <= h1 + h2; y += 2.1) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(w2 * 2.1, 0.12, w2 * 2.1), steelMat);
    ring.position.y = y;
    g.add(ring);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 4.5, 6), steelMat);
  spire.position.y = h1 + h2 + 2.25;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), beaconMat);
  beacon.position.y = h1 + h2 + 4.5;
  g.add(spire, beacon);
  return g;
}

/** Upright vertical red "中国联通" corner plaque mounted cleanly on China Unicom's glass cylinder */
function createVerticalUnicomSign(): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e6eb';
  ctx.fillRect(0, 0, 160, 640);
  ctx.strokeStyle = '#c82622';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 148, 628);

  const chars = ['中', '国', '联', '通'];
  ctx.fillStyle = '#c82420';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px "Microsoft YaHei", "SimHei", sans-serif';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 80, 105 + idx * 142);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.4,
    emissive: new THREE.Color('#ff8878'),
    emissiveMap: tex,
    emissiveIntensity: 0.16,
  });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xbac2ca, roughness: 0.6 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 10.6, 0.35),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
  );
  mesh.castShadow = true;
  return { mesh, mat: frontMat };
}

/** Illuminated Daguanyuan night-market snack cart (章鱼小丸子 / 长沙臭豆腐 / 烤冷面, ref IMG_20240611_212128.jpg!) */
function createNightMarketCart(
  title: string,
  sub: string,
  bg: string,
  fg: string,
  signMats: THREE.MeshStandardMaterial[],
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.7 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x38414a, roughness: 0.5, metalness: 0.5 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.75), bodyMat);
  base.position.y = 0.72;
  base.castShadow = true;
  g.add(base);

  for (const sx of [-1.45, 1.45]) {
    for (const sz of [-0.75, 0.75]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), metalMat);
      post.position.set(sx, 1.9, sz);
      g.add(post);
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.16, 2.15), metalMat);
  roof.position.y = 3.05;
  g.add(roof);

  const sign = createSignboard(title, sub, 3.55, 0.78, bg, fg, '#ffffff');
  sign.position.set(0, 2.68, 0.96);
  g.add(sign);
  signMats.push(sign.userData.signFrontMat);

  return g;
}

/**
 * 老城商业与跨河地标：大观园商圈 + 人民西路扶淇河大桥（Phase 7 实拍高精度重建）
 * 严格对标 refs/未分类实拍图/大观园/ 全部 6 张实拍图，严守道路退让零穿模：
 * - 中国联通大厦：9 层浅灰规整主楼 + 标志性拐角弧形青绿玻璃幕墙圆筒 + 屋顶钢桁架通信铁塔 + 2 层白色商业裙房（中国联通/小虫数码/OPPO）
 * - 珊瑚粉 4 层商业楼（白横带）+ 蓝底「公安 POLICE」警务岗亭 + 后方深灰白现代高层「FX HOTEL 富驿时尚酒店」
 * - 市场街沿街门头（天能电池诸城总代理）与标志性大观园霓虹夜市小吃餐车群（章鱼小丸子/长沙臭豆腐/烤冷面）
 * - 人民西路跨扶淇河大桥（精确对齐 OSM 双幅桥线 x=-1106..-926, z=513..535，纯白桥栏杆、桥墩与高杆 Y 形双臂灯，同步接入水体刚性桥面）
 */
export const daguanyuanLandmark: LandmarkModule = {
  id: 'daguanyuan',
  name: '大观园商圈',
  excludeRadius: 90,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_daguanyuan';
    root.position.set(anchor.x, 0, anchor.z);

    const anchorY = terrainField.getHeight(anchor.x, anchor.z);
    const landY = (wx: number, wz: number): number => terrainField.getLandHeight(wx, wz) - anchorY;

    const facades: THREE.MeshStandardMaterial[] = [];
    const signMats: THREE.MeshStandardMaterial[] = [];

    const toLocal = (wx: number, wz: number): [number, number] => [wx - anchor.x, wz - anchor.z];

    const paleConcreteMat = new THREE.MeshStandardMaterial({ color: 0xe4e6e8, roughness: 0.74 });
    const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.72 });
    const coralWallMat = new THREE.MeshStandardMaterial({ color: 0xd9877a, roughness: 0.76 });
    const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x62707d, roughness: 0.42, metalness: 0.65 });
    const whiteBridgeMat = new THREE.MeshStandardMaterial({ color: 0xedf1f5, roughness: 0.5 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0xc2c7cc, roughness: 0.86 });
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.9 });
    const redBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: new THREE.Color(0xff2a1f),
      emissiveIntensity: 1.4,
      roughness: 0.3,
    });
    const tealGlassMat = new THREE.MeshStandardMaterial({
      color: 0x3b727a,
      roughness: 0.18,
      metalness: 0.44,
      emissive: new THREE.Color(0x9be0d8),
      emissiveIntensity: 0.0,
    });
    facades.push(tealGlassMat);

    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5db,
      emissive: new THREE.Color(0xffd27a),
      emissiveIntensity: 0.14,
      roughness: 0.28,
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // ---------------- 1. Paved Commercial Plaza Aprons (deepened to 1.8m slabs, top strictly at -0.015) ----------------
    const foundMat = new THREE.MeshStandardMaterial({ color: 0xbcbab4, roughness: 0.9 });
    const addApron = (wx: number, wz: number, w: number, d: number) => {
      const [lx, lz] = toLocal(wx, wz);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, d), plazaMat);
      m.position.set(lx, landY(wx, wz) - 0.915, lz);
      m.receiveShadow = true;
      root.add(m);
    };
    // Block A (south of Renmin W Rd z=544, north of collector z=603, west of Market St x=-762)
    addApron(-808, 574, 86, 56);
    // Block B (south of collector z=618, west of Market St x=-762, east of x=-850)
    addApron(-806, 654, 80, 68);

    // ---------------- 2. Iconic China Unicom Tower + Curved Green-Glass Cylinder + Steel Lattice Mast ----------------
    // Positioned cleanly in Block A @ world (-792, 572) facing SW/SE toward Market St & Night Market!
    const [cuX, cuZ] = toLocal(-792, 572);
    const unicom = new THREE.Group();
    unicom.position.set(cuX, landY(-792, 572), cuZ);
    addFoundationSkirt(unicom, 0, 0, 22.4, 18.4, 2.5, foundMat, 0.05);
    addFoundationSkirt(unicom, -8, 4, 48.4, 22.4, 2.5, foundMat, 0.05);

    const cuW = 22;
    const cuH = 34; // 9 stories
    const cuD = 18;
    const cuF = createLandmarkFacadeMaterial('#dfe2e5', '#4c706b', 9, 6);
    facades.push(cuF);

    const cuTower = new THREE.Mesh(
      new THREE.BoxGeometry(cuW, cuH, cuD),
      [cuF, cuF, darkRoofMat, darkRoofMat, cuF, cuF],
    );
    cuTower.position.set(0, cuH * 0.5, 0);
    cuTower.castShadow = true;
    cuTower.receiveShadow = true;
    unicom.add(cuTower);

    // Signature curved green-glass cylinder bay at the NW/SW corner (exact silhouette from photo!)
    const cylGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, cuH - 0.5, 16), tealGlassMat);
    cylGlass.position.set(-cuW * 0.5 + 1.2, cuH * 0.5, cuD * 0.5 - 1.2);
    cylGlass.castShadow = true;
    unicom.add(cylGlass);

    // Upright vertical red "中国联通" sign mounted flat on the SW-facing curved glass cylinder!
    const { mesh: cuVertSign, mat: cuVertMat } = createVerticalUnicomSign();
    cuVertSign.rotation.y = -Math.PI * 0.25;
    cuVertSign.position.set(-cuW * 0.5 - 1.95, 22.0, cuD * 0.5 + 1.95);
    unicom.add(cuVertSign);
    signMats.push(cuVertMat);

    // Distinctive rooftop square steel lattice telecom tower!
    const mast = createTelecomLatticeTower(steelMat, redBeaconMat);
    mast.position.set(-2.5, cuH, 0);
    unicom.add(mast);

    // Attached 2-story white commercial podium extending east/south ("小虫数码", "中国联通", "OPPO")
    const podium = new THREE.Mesh(new THREE.BoxGeometry(48, 8.2, 22), whiteTrimMat);
    podium.position.set(-8, 4.1, 4);
    podium.castShadow = true;
    podium.receiveShadow = true;
    unicom.add(podium);

    const podSigns: [string, string, number, string, string][] = [
      ['小虫数码', 'Apple 授权服务商', -18, '#eef1f5', '#2a3542'],
      ['中国联通', 'China unicom', -2, '#f4f6f9', '#d42c28'],
      ['OPPO', '智能手机体验店', 11, '#eef1f5', '#1b7a48'],
    ];
    for (const [title, sub, sx, bg, fg] of podSigns) {
      const s = createSignboard(title, sub, 10.5, 1.85, bg, fg, fg);
      s.position.set(sx, 6.2, 15.25);
      unicom.add(s);
      signMats.push(s.userData.signFrontMat);
    }
    root.add(unicom);

    // ---------------- 3. Daguanyuan Night Market Food Carts (Block A south pedestrian apron @ z=597) ----------------
    const stallSpecs: [string, string, string, string, number][] = [
      ['章鱼小丸子', '秘制木鱼花 · 现烤', '#f2cf35', '#2c1f10', -834],
      ['长沙臭豆腐', '外酥里嫩 · 网红小吃', '#d93829', '#fff6d8', -826],
      ['正宗烤冷面', '铁板鱿鱼 · 炸串', '#f28c1f', '#ffffff', -818],
      ['老诸城烧烤', '现穿鲜肉 · 冰啤', '#1e6e48', '#fff8e0', -810],
      ['冰粉酸辣粉', '手工冰粉 · 手打柠檬茶', '#e85d22', '#fff7e6', -802],
    ];
    for (const [title, sub, bg, fg, wx] of stallSpecs) {
      const cart = createNightMarketCart(title, sub, bg, fg, signMats);
      const [lx, lz] = toLocal(wx, 597.5);
      cart.position.set(lx, landY(wx, 597.5), lz);
      addFoundationSkirt(cart, 0, 0, 3.45, 1.8, 0.6, foundMat, 0.22);
      root.add(cart);
    }

    // ---------------- 4. Block B: Coral-Pink 4F Commercial Building, Police Booth, FX Hotel & Market St Shops ----------------
    // (A) Coral-pink 4F building with horizontal white trim bands (ref 南边往东看.jpg!) @ (-792, 638)
    const [cpX, cpZ] = toLocal(-792, 638);
    const cpY = landY(-792, 638);
    const cpF = createLandmarkFacadeMaterial('#d9877a', '#4d6a82', 4, 9);
    facades.push(cpF);
    const coralBldg = new THREE.Mesh(
      new THREE.BoxGeometry(30, 14.8, 18),
      [cpF, cpF, darkRoofMat, darkRoofMat, cpF, cpF],
    );
    coralBldg.position.set(cpX, cpY + 7.4, cpZ);
    coralBldg.castShadow = true;
    coralBldg.receiveShadow = true;
    root.add(coralBldg);
    addFoundationSkirt(root, cpX, cpZ, 30.4, 18.4, 2.5, foundMat, cpY + 0.05);
    for (const bandY of [4.2, 11.4, 14.5]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(30.6, 0.58, 18.6), whiteTrimMat);
      band.position.set(cpX, cpY + bandY, cpZ);
      root.add(band);
    }
    // Iconic blue "公安 POLICE" booth right at its NW street corner
    const boothY = landY(-792 - 18.5, 638 - 5.5);
    const booth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.4, 4.2), paleConcreteMat);
    booth.position.set(cpX - 18.5, boothY + 1.7, cpZ - 5.5);
    booth.castShadow = true;
    root.add(booth);
    addFoundationSkirt(root, cpX - 18.5, cpZ - 5.5, 7.0, 4.4, 2.5, foundMat, boothY + 0.05);
    const polSign = createSignboard('公安  POLICE', '便民警务工作站', 6.8, 0.95, '#133d7a', '#ffffff', '#e8c454');
    polSign.rotation.y = Math.PI;
    polSign.position.set(cpX - 18.5, boothY + 3.0, cpZ - 7.75);
    root.add(polSign);
    signMats.push(polSign.userData.signFrontMat);

    // (B) Modern Dark-Grey & White High-Rise Hotel ("FX HOTEL 富驿时尚酒店") @ (-826, 662)
    const [fxX, fxZ] = toLocal(-826, 662);
    const fxY = landY(-826, 662);
    const fxH = 44;
    const fxF = createLandmarkFacadeMaterial('#4d5662', '#82a5c4', 13, 6);
    facades.push(fxF);
    const fxTower = new THREE.Mesh(
      new THREE.BoxGeometry(24, fxH, 20),
      [fxF, fxF, darkRoofMat, darkRoofMat, fxF, fxF],
    );
    fxTower.position.set(fxX, fxY + fxH * 0.5, fxZ);
    fxTower.castShadow = true;
    fxTower.receiveShadow = true;
    root.add(fxTower);
    addFoundationSkirt(root, fxX, fxZ, 24.4, 20.4, 2.5, foundMat, fxY + 0.05);
    const fxCrown = new THREE.Mesh(new THREE.BoxGeometry(25.2, 2.2, 21.2), whiteTrimMat);
    fxCrown.position.set(fxX, fxY + fxH + 1.1, fxZ);
    root.add(fxCrown);
    const fxSign = createSignboard('富驿时尚酒店', 'FX HOTEL', 10.5, 1.85, '#3b444f', '#f29224', '#f29224');
    fxSign.rotation.y = Math.PI;
    fxSign.position.set(fxX, fxY + fxH - 3.5, fxZ - 10.35);
    root.add(fxSign);
    signMats.push(fxSign.userData.signFrontMat);

    // Adjacent crisp white high-rise tower (visible right beside FX Hotel in photo!)
    const wtY = landY(-826 + 24, 662 + 8);
    const wTowerF = createLandmarkFacadeMaterial('#eceff3', '#607f9e', 14, 5);
    facades.push(wTowerF);
    const wTower = new THREE.Mesh(
      new THREE.BoxGeometry(18, 48, 16),
      [wTowerF, wTowerF, darkRoofMat, darkRoofMat, wTowerF, wTowerF],
    );
    wTower.position.set(fxX + 24, wtY + 24, fxZ + 8);
    wTower.castShadow = true;
    root.add(wTower);
    addFoundationSkirt(root, fxX + 24, fxZ + 8, 18.4, 16.4, 2.5, foundMat, wtY + 0.05);

    // (C) Market Street Roadside Commercial Strip ("天能电池 诸城总代理", facing +X toward Market St)
    const [mkX, mkZ] = toLocal(-769, 662);
    const mkY = landY(-769, 662);
    const mkBody = new THREE.Mesh(new THREE.BoxGeometry(10, 7.6, 30), coralWallMat);
    mkBody.position.set(mkX, mkY + 3.8, mkZ);
    mkBody.castShadow = true;
    root.add(mkBody);
    addFoundationSkirt(root, mkX, mkZ, 10.4, 30.4, 2.5, foundMat, mkY + 0.05);
    const tnSign = createSignboard('天能电池 · 诸城总代理', '大观园机电商业街', 14.0, 2.1, '#c42420', '#ffffff', '#f5c75d');
    tnSign.rotation.y = Math.PI * 0.5;
    tnSign.position.set(mkX + 5.25, mkY + 5.4, mkZ);
    root.add(tnSign);
    signMats.push(tnSign.userData.signFrontMat);

    // ---------------- 5. Renmin West Rd Fuqi River Bridge (人民西路跨扶淇河大桥, x=-1106..-926, z=513..535!) ----------------
    // Exact OSM dual-carriageway bridge alignment spanning waterPoly #0 (Fuqi River!)
    const brWorldX = -1016.0;
    const brWorldZ = 523.9;
    const brMidX = brWorldX - anchor.x;
    const brMidZ = brWorldZ - anchor.z;
    const brLen = 180.0;
    // Slight -2.2° tilt matching OSM (-1106, 513.4) -> (-925.6, 519.0)
    const brRotY = -Math.atan2(6.5, 180.0);

    const brToWorld = (lx: number, lz: number): [number, number] => localToWorld(brWorldX, brWorldZ, brRotY, lx, lz);
    const evalBrY = (wx: number, wz: number): number => terrainField.getHeight(wx, wz) - anchorY;
    const brY = (lx: number, lz: number): number => {
      const [wx, wz] = brToWorld(lx, lz);
      return evalBrY(wx, wz);
    };

    const fuqiBridge = new THREE.Group();
    fuqiBridge.position.set(brMidX, 0, brMidZ);
    fuqiBridge.rotation.y = brRotY;

    const halfW = 16.5; // Cleanly outside both 12m carriageways (north z=516, south z=531)
    const brSegs = 15; // 12m segments smoothly track Fuqi River bridge arch curve!
    const dummy = new THREE.Object3D();
    const brPostInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1.08, 0.24), whiteBridgeMat, 82);
    let bpi = 0;

    const poolGeo = new THREE.PlaneGeometry(10.5, 10.5);
    poolGeo.rotateX(-Math.PI * 0.5);

    for (const side of [-1, 1]) {
      const sz = side * halfW;
      const railZ = sz + side * 0.45;
      // Edge deck beam conforming to arched bridge deck
      const beam = buildConformingBoxStrip(
        -brLen * 0.5,
        brLen * 0.5,
        brSegs,
        1.5,
        0.5,
        sz,
        -0.27,
        brToWorld,
        evalBrY,
        pierMat,
        { castShadow: true },
      );
      fuqiBridge.add(beam);

      const topRail = buildConformingBoxStrip(
        -brLen * 0.5,
        brLen * 0.5,
        brSegs,
        0.22,
        0.14,
        railZ,
        1.06,
        brToWorld,
        evalBrY,
        whiteBridgeMat,
        { castShadow: true },
      );
      const midRail = buildConformingBoxStrip(
        -brLen * 0.5,
        brLen * 0.5,
        brSegs,
        0.14,
        0.1,
        railZ,
        0.56,
        brToWorld,
        evalBrY,
        whiteBridgeMat,
      );
      fuqiBridge.add(topRail, midRail);

      for (let i = 0; i < 41; i++) {
        const px = -brLen * 0.49 + (i / 40) * (brLen * 0.98);
        dummy.position.set(px, brY(px, railZ) + 0.55, railZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        brPostInst.setMatrixAt(bpi++, dummy.matrix);
      }

      // Tall white Y-arm bridge street lamps (matching 人民西路最东往西是一座大桥.jpg!)
      for (let lx = -72; lx <= 72; lx += 36) {
        const ly = brY(lx, sz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 8.8, 6), whiteBridgeMat);
        pole.position.set(lx, ly + 4.4, sz);
        const armIn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.3, 6), whiteBridgeMat);
        armIn.position.set(lx, ly + 8.9, sz - side * 0.85);
        armIn.rotation.x = side * 1.08;
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.3), lampBulbMat);
        bulb.position.set(lx, ly + 9.35, sz - side * 1.8);
        const poolZ = sz - side * 1.8;
        const pool = new THREE.Mesh(poolGeo, lampGlowMat);
        pool.position.set(lx, brY(lx, poolZ) + 0.06, poolZ);
        pool.rotation.z = evalPitchAlongX(lx, poolZ, brToWorld, evalBrY);
        pool.userData.nonCollidable = true;
        fuqiBridge.add(pole, armIn, bulb, pool);
      }
    }
    brPostInst.instanceMatrix.needsUpdate = true;
    fuqiBridge.add(brPostInst);

    // Concrete piers descending deeply into carved Fuqi River channel
    for (const px of [-54, -18, 18, 54]) {
      const [pwx, pwz] = brToWorld(px, 0);
      const topY = evalBrY(pwx, pwz) - 0.3;
      const botY =
        Math.min(terrainField.getWaterSurfaceY(pwx, pwz), terrainField.getTerrainMeshHeight(pwx, pwz)) -
        3.2 -
        anchorY;
      const pierH = Math.max(4.0, topY - botY);
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.35, pierH, 8), pierMat);
      pier.scale.set(1, 1, halfW * 0.65);
      pier.position.set(px, topY - pierH * 0.5, 0);
      fuqiBridge.add(pier);
    }

    // Bridgehead east entrance name plaque ("扶淇河大桥") cleanly grounded outside the south guardrail
    const brSignX = brLen * 0.48;
    const brSignZ = halfW + 2.45;
    const brSignY = brY(brSignX, brSignZ);
    const brSign = createSignboard('扶淇河大桥', '人民西路 · 大观园', 6.5, 1.5, '#19549c', '#ffffff', '#f5c75d');
    brSign.rotation.y = Math.PI * 0.5;
    brSign.position.set(brSignX, brSignY + 2.75, brSignZ);
    const brPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.6, 8), whiteBridgeMat);
    brPost.position.set(brSignX, brSignY + 0.6, brSignZ);
    fuqiBridge.add(brSign, brPost);
    signMats.push(brSign.userData.signFrontMat);

    root.add(fuqiBridge);

    root.userData.facades = facades;
    root.userData.signMats = signMats;
    root.userData.lampBulbMat = lampBulbMat;
    root.userData.lampGlowMat = lampGlowMat;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const bulb = group.userData.lampBulbMat as THREE.MeshStandardMaterial | undefined;
    const glow = group.userData.lampGlowMat as THREE.MeshBasicMaterial | undefined;

    const e = preset === 'night' ? 0.92 : preset === 'dusk' ? 0.36 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.35 : preset === 'dusk' ? 0.62 : 0.16;
    });
    if (bulb) bulb.emissiveIntensity = preset === 'night' ? 2.5 : preset === 'dusk' ? 0.95 : 0.14;
    if (glow) glow.opacity = preset === 'night' ? 0.45 : preset === 'dusk' ? 0.2 : 0.0;
  },
};
