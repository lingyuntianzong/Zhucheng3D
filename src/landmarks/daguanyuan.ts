import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt } from './terrainHelpers';
import { buildFuqiBridge, fuqiBoxes, fuqiMasks } from './renmin/fuqiBridge';
import { LandmarkModule } from './types';

// 0005-462/468 and 0010-007: the lettering reads from the bridge, on the
// northwest green-glass corner. Leave clear glass visible between the red characters.
function addUnicomFront(
  group: THREE.Group,
  facades: THREE.MeshStandardMaterial[],
  signs: THREE.MeshStandardMaterial[],
) {
  const glass = new THREE.MeshStandardMaterial({color:0x387274,roughness:.27,metalness:.25,
    emissive:0x254340,emissiveIntensity:0});
  const lit = new THREE.MeshStandardMaterial({roughness:.36,emissive:0xcea36c,emissiveIntensity:0});
  facades.push(glass,lit);
  const stone = new THREE.MeshStandardMaterial({roughness:.74});
  const cube = new THREE.BoxGeometry();
  const drum = new THREE.CylinderGeometry(1,1,1,36);
  const dummy = new THREE.Object3D();
  const batches = new Map<THREE.Material,{geo: THREE.BufferGeometry; items: [THREE.Matrix4,number][]}>();
  const trim = (color:number, x:number,y:number,z:number,w:number,h:number,d:number,
    yaw=0, mat=stone, geo:THREE.BufferGeometry=cube) => {
    if (!batches.has(mat)) batches.set(mat,{geo,items:[]});
    dummy.position.set(x,y,z); dummy.scale.set(w,h,d); dummy.rotation.y=yaw; dummy.updateMatrix();
    batches.get(mat)!.items.push([dummy.matrix.clone(),color]);
  };
  const frame=0x596a6b, pale=0xdadbd6;
  // Four three-light bays on the north elevation; the green spandrels step
  // down to the right on the lower floors. Smaller ribbon windows face west.
  for (let floor=0; floor<9; floor++) {
    const y=2.05+3.69*floor;
    for(let bay=0; bay<4; bay++) {
      const x=-3.12+3.97*bay, curtain=bay+floor<5;
      const height=curtain ? 3.58 : 2.31;
      trim(frame,x,y,-9.046,3.08,height+.112,.118);
      trim(curtain ? 0x68a8a1 : (bay+floor)%3 ? 0x577773 : 0x759384,
        x,y,-9.115,2.93,height,.068,0,!curtain && (bay+floor*13)%5===1 ? lit : stone);
      for(const u of [-.49,.49]) trim(0x9fa8a2,x+u,y,-9.166,.054,height,.059);
      trim(0x99a6a4,x,y+.18,-9.168,2.99,.062,.064);
      trim(pale,x,y-height/2-.067,-9.12,3.28,.12,.35);
    }
    trim(0xbec1bd,2.88,y+1.61,-9.015,16.2,.035,.045);
    if(floor<2) continue; // South podium returns along this side.
    for (let bay=0;bay<4;bay++) {
      const z=-1.74+2.99*bay;
      trim(frame,-11.05,y,z,.12,2.07,1.97);
      trim(0x4a6a70,-11.126,y,z,.052,1.9,1.82,0,(bay*5+floor)%6===0 ? lit : stone);
      trim(0x9da7a4,-11.157,y,z,.04,1.99,.055);
      trim(0xa8afac,-11.157,y+.2,z,.041,.048,1.91);
    }
    trim(0xb0b6b7,-11.048,y+1.54,2.81,.12,.08,12.31);
  }
  trim(0xf2f0e8,2.82,33.74,-9.11,16.58,.55,.37);
  for(let j=0;j<=4;j++) trim(0xb7bab5,-5.11+j*3.97,16.75,-9.025,.045,33.5,.07);

  const cx=-9.19, cz=-7.19, r=4.28;
  const cylinder = new THREE.Mesh(drum,glass);
  cylinder.scale.set(r,33.7,r); cylinder.position.set(cx,16.85,cz);
  cylinder.castShadow=true; cylinder.receiveShadow=true; group.add(cylinder);
  const rims=new THREE.MeshStandardMaterial({roughness:.48});
  for(let j=1;j<18;j++) {
    const heavy=j<6 && j%2===0;
    trim(heavy ? pale : 0x354e50,cx,1.845*j,cz,r+.044,heavy ? .33 : .067,r+.044,0,rims,drum);
  }
  trim(pale,cx,33.41,cz,r+.081,1.08,r+.081,0,rims,drum);
  for(let j=-2;j<=11;j++) {
    const a=j*Math.PI/18;
    trim(0x344e4c,cx-r*Math.cos(a),16.45,cz-r*Math.sin(a),.103,32.86,.078,-a);
  }
  const canvas=document.createElement('canvas'); canvas.width=256; canvas.height=1024;
  const ctx=canvas.getContext('2d')!;
  ctx.font='900 218px "Microsoft YaHei", "SimHei", sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  [...'中国联通'].forEach((ch,i)=>{
    ctx.fillStyle='#611918'; ctx.fillText(ch,136,135+i*252);
    ctx.fillStyle='#da2725'; ctx.fillText(ch,128,128+i*252);
  });
  const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=8;
  const letterMat=new THREE.MeshStandardMaterial({map,alphaTest:.36,emissive:0xff7567,emissiveMap:map});
  signs.push(letterMat);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.86,11.42),letterMat);
  const angle=Math.PI/6;
  sign.rotation.y=-Math.PI/2-angle;
  sign.position.set(cx-(r+.145)*Math.cos(angle),21.39,cz-(r+.145)*Math.sin(angle));
  sign.userData.nonCollidable=true; group.add(sign);

  // Only low panel antennas are visible in the later walk-through footage.
  for(const [x,z,n] of [[7,-6.4,5],[-8,-5,3],[3,6,3]]) {
    trim(0x858986,x,34.24,z,n*.87,.48,1.35);
    for(let i=0;i<n;i++) {
      const px=x+(i-(n-1)/2)*.837, h=1.75+(i%3)*.593;
      trim(0x5a6567,px,34+h/2,z,.083,h,.083);
      trim(0xc4c6bb,px,34+h-.71,z-.13,.279,1.1,.163,i*.46);
    }
  }
  for (const [mat,{geo,items}] of batches) {
    const inst=new THREE.InstancedMesh(geo,mat,items.length);
    items.forEach(([matrix,color],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,new THREE.Color(color));});
    inst.castShadow=true; inst.receiveShadow=true; inst.userData.nonCollidable=true;
    group.add(inst);
  }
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
 * - 中国联通大厦：9 层浅灰规整主楼 + 标志性拐角弧形青绿玻璃幕墙圆筒 + 屋顶板状天线组 + 2 层白色商业裙房（中国联通/小虫数码/OPPO）
 * - 珊瑚粉 4 层商业楼（白横带）+ 蓝底「公安 POLICE」警务岗亭 + 后方深灰白现代高层「FX HOTEL 富驿时尚酒店」
 * - 市场街沿街门头（天能电池诸城总代理）与标志性大观园霓虹夜市小吃餐车群（章鱼小丸子/长沙臭豆腐/烤冷面）
 * - 人民路扶淇河桥：按两幅 OSM 桥线独立放样，石栏、步道与华灯依据 0005/0010 步行实拍。
 */
export const daguanyuanLandmark: LandmarkModule = {
  id: 'daguanyuan',
  name: '大观园商圈',
  excludeRadius: 90,
  exclusions: fuqiMasks,
  vehicleBoxes: fuqiBoxes,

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
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.9 });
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

    // ---------------- 2. China Unicom, northwest corner facing the bridge ----------------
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
      [cuF, paleConcreteMat, darkRoofMat, darkRoofMat, cuF, paleConcreteMat],
    );
    cuTower.position.set(0, cuH * 0.5, 0);
    cuTower.castShadow = true;
    cuTower.receiveShadow = true;
    unicom.add(cuTower);

    addUnicomFront(unicom,facades,signMats);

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

    // ---------------- 5. 人民路扶淇河桥 ----------------
    const bridge = buildFuqiBridge(anchor, lampGlowMat, facades);
    root.add(bridge.group);

    root.userData.facades = facades;
    root.userData.signMats = signMats;
    root.userData.lampBulbMat = bridge.lamps;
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
