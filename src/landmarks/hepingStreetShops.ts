import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { terrainField } from '../world/terrain';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { addFoundationSkirt, localToWorld } from './terrainHelpers';
import { LandmarkModule } from './types';

/** Vibrant Chinese storefront fascia signboard (flat commercial lightbox, Wuhan reference style) */
function createShopSign(
  title: string,
  subtitle: string,
  width: number,
  height: number,
  bg: string,
  fg: string,
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(144, Math.round((height / width) * 1024));
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top sheen + lower shadow gradient
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = Math.round(canvas.height * (subtitle ? 0.48 : 0.62));
  const setFont = () => {
    ctx.font = `900 ${fs}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  };
  setFont();
  while (ctx.measureText(title).width > canvas.width * 0.9 && fs > 20) {
    fs -= 4;
    setFont();
  }
  ctx.fillText(title, canvas.width / 2, subtitle ? canvas.height * 0.42 : canvas.height * 0.52);

  if (subtitle) {
    ctx.globalAlpha = 0.86;
    ctx.font = `600 ${Math.round(canvas.height * 0.18)}px "Microsoft YaHei", sans-serif`;
    ctx.fillText(subtitle, canvas.width / 2, canvas.height * 0.78);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const front = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    metalness: 0.05,
    emissive: new THREE.Color(bg),
    emissiveMap: tex,
    emissiveIntensity: 0.18,
  });
  const side = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bg).multiplyScalar(0.58),
    roughness: 0.6,
  });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.34), [side, side, side, side, front, front]);
  mesh.castShadow = true;
  mesh.userData.signFrontMat = front;
  return mesh;
}

/** Protruding vertical side blade signboard (小侧招, e.g. "便利", "眼镜", "餐饮") */
function createBladeSign(label: string, bg: string, fg: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 112, 368);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = [...label].slice(0, 3);
  const step = 320 / chars.length;
  ctx.font = `900 ${Math.min(72, Math.floor(step * 0.72))}px "Microsoft YaHei", sans-serif`;
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 64, 38 + idx * step + step * 0.48);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    emissive: new THREE.Color(bg),
    emissiveMap: tex,
    emissiveIntensity: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.6 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.85, 0.62),
    [faceMat, faceMat, trimMat, trimMat, trimMat, trimMat],
  );
  mesh.castShadow = true;
  mesh.userData.signFrontMat = faceMat;
  return mesh;
}

/** Detailed ground-floor glass storefront window texture (interior shelves, warm lighting & posters) */
function createStorefrontTexture(accentHex: string): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = 512;
  em.height = 256;
  const ectx = em.getContext('2d')!;

  // Dark slate reflective shop glass
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#30475c');
  g.addColorStop(0.55, '#1e2f3f');
  g.addColorStop(1, '#14202b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  ectx.fillStyle = '#080a0e';
  ectx.fillRect(0, 0, 512, 256);

  // Subtle warm interior display shelves visible behind glass
  for (let i = 0; i < 4; i++) {
    const sx = 22 + i * 120;
    ctx.fillStyle = 'rgba(255, 224, 168, 0.16)';
    ctx.fillRect(sx, 78, 92, 140);
    ectx.fillStyle = '#d9a864';
    ectx.fillRect(sx + 6, 84, 80, 128);
    // Colorful promo poster stickers on left & right bays
    if (i === 0 || i === 3) {
      ctx.fillStyle = accentHex;
      ctx.fillRect(sx + 10, 44, 70, 58);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fillRect(sx + 18, 56, 54, 10);
      ctx.fillRect(sx + 18, 74, 42, 8);
    }
  }

  // Mullion frames & diagonal glass reflection sheen
  ctx.fillStyle = '#536270';
  for (const mx of [0, 128, 256, 384, 504]) {
    ctx.fillRect(mx, 0, 8, 256);
  }
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 244, 512, 12);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(130, 0);
  ctx.lineTo(65, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

const UNIT_BALUSTER_GEO = new THREE.CylinderGeometry(0.025, 0.025, 0.96, 5);
const UNIT_AC_GEO = new THREE.BoxGeometry(0.85, 0.58, 0.38);
const UNIT_HANDLE_GEO = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6);
const UNIT_CRATE_GEO = new THREE.BoxGeometry(1.05, 0.68, 0.65);
const UNIT_GOODS_GEO = new THREE.BoxGeometry(0.92, 0.22, 0.52);

/** Curved protruding 2F/3F balcony slab with instanced black vertical iron railings (matching 参考图/415_13.jpg!) */
function createCurvedBalcony(
  width: number,
  slabMat: THREE.Material,
  ironMat: THREE.Material,
  glassMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const radius = Math.min(width * 0.44, 4.4);
  const depth = 1.28;

  // Semi-elliptical curved balcony deck slab
  const shape = new THREE.Shape();
  shape.moveTo(-radius, 0);
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI - (i / segs) * Math.PI;
    shape.lineTo(Math.cos(a) * radius, Math.sin(a) * depth);
  }
  shape.closePath();

  const slabGeom = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false });
  slabGeom.rotateX(Math.PI * 0.5);
  const slab = new THREE.Mesh(slabGeom, slabMat);
  slab.position.y = 0.24;
  slab.castShadow = true;
  slab.receiveShadow = true;
  g.add(slab);

  // Curved top iron handrail + instanced vertical iron balusters (1 draw call instead of 11!)
  const railPts: THREE.Vector3[] = [];
  const balusterInst = new THREE.InstancedMesh(UNIT_BALUSTER_GEO, ironMat, segs - 1);
  const bDummy = new THREE.Object3D();
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI - (i / segs) * Math.PI;
    const rx = Math.cos(a) * (radius - 0.08);
    const rz = Math.sin(a) * (depth - 0.08);
    railPts.push(new THREE.Vector3(rx, 1.18, rz));
    if (i > 0 && i < segs) {
      bDummy.position.set(rx, 0.7, rz);
      bDummy.updateMatrix();
      balusterInst.setMatrixAt(i - 1, bDummy.matrix);
    }
  }
  balusterInst.instanceMatrix.needsUpdate = true;
  g.add(balusterInst);

  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const topRail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 14, 0.04, 6, false), ironMat);
  g.add(topRail);

  // Recessed sliding glass balcony window behind the railing
  const win = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.42, 2.05, 0.12), glassMat);
  win.position.set(0, 1.38, 0.04);
  g.add(win);

  return g;
}

/** Real businesses mapped in OSM around the Heping St / Renmin Rd commercial core + local specialties */
const SHOPS: { name: string; sub: string; blade: string; bg: string; fg: string }[] = [
  { name: '人民商场', sub: '百货 · 服饰 · 超市', blade: '商场', bg: '#b62d26', fg: '#fff8e8' },
  { name: '百盛超市', sub: '日用百货 · 生鲜零食', blade: '超市', bg: '#1d5ca8', fg: '#ffffff' },
  { name: '诸城烧肉老店', sub: '密州非遗风味', blade: '烧肉', bg: '#7a1f24', fg: '#ffe7b3' },
  { name: '利群超市', sub: '生活购物广场', blade: '利群', bg: '#c8342b', fg: '#ffffff' },
  { name: '新华书店', sub: '诸城中心书城', blade: '书店', bg: '#1b6b4d', fg: '#fffef5' },
  { name: '华为授权体验店', sub: 'HUAWEI 手机 · 智选', blade: '华为', bg: '#26323f', fg: '#ffffff' },
  { name: '同仁眼镜', sub: '医学验光 · 专业配镜', blade: '眼镜', bg: '#1a5396', fg: '#ffffff' },
  { name: '鑫源金店', sub: '黄金 · 珠宝 · 钻戒', blade: '金店', bg: '#d99a1e', fg: '#3b1900' },
  { name: '小米之家', sub: '手机 · 智能家居', blade: '小米', bg: '#e3641b', fg: '#ffffff' },
  { name: '7-Eleven便利店', sub: '24H 鲜食 · 咖啡', blade: '便利', bg: '#1c704f', fg: '#ffffff' },
  { name: '和平街牛肉汤', sub: '现熬骨汤 · 手工煎饼', blade: '餐饮', bg: '#5a3320', fg: '#ffe9b8' },
  { name: '苏宁易购', sub: '品质家电 · 数码', blade: '家电', bg: '#e5aa1d', fg: '#233142' },
  { name: '诸城商厦', sub: '老城商业地标', blade: '商厦', bg: '#a82824', fg: '#fff5dd' },
  { name: '三联家电', sub: '空调 · 彩电 · 厨卫', blade: '三联', bg: '#20559c', fg: '#ffffff' },
  { name: '荣耀体验店', sub: 'HONOR 旗舰体验', blade: '荣耀', bg: '#2b3a4a', fg: '#ffffff' },
  { name: '蓝波湾购物广场', sub: '时尚潮流 · 美食', blade: '购物', bg: '#276a9e', fg: '#ffffff' },
  { name: '诸城鞋城', sub: '名品运动 · 休闲鞋', blade: '鞋城', bg: '#8a2634', fg: '#ffeccf' },
  { name: '国美电器', sub: '全屋家电一站购', blade: '电器', bg: '#25394f', fg: '#ffffff' },
  { name: '时尚巴黎烘焙', sub: '鲜奶蛋糕 · 手作面包', blade: '烘焙', bg: '#6e3f52', fg: '#fff2e8' },
  { name: '仁和药房', sub: '医保定点 · 平价大药房', blade: '药房', bg: '#1e7a56', fg: '#ffffff' },
  { name: '七巧玉轩', sub: '工艺礼品 · 翡翠玉石', blade: '玉轩', bg: '#2c5c4b', fg: '#f7e5b4' },
  { name: '联德通讯', sub: '手机维修 · 配件贴膜', blade: '通讯', bg: '#2660a8', fg: '#ffffff' },
  { name: '苹果授权经销商', sub: 'Apple 全系产品', blade: '数码', bg: '#30363d', fg: '#ffffff' },
  { name: '沧湾数码彩扩', sub: '证件照 · 影像冲印', blade: '彩扩', bg: '#2a588a', fg: '#ffffff' },
];

const AWNING_COLORS = [0x266a4b, 0xb6352c, 0x265b99, 0xcc8226, 0x674785];
const SHOP_WIDTHS = [11.5, 13.5, 10.5, 12.5, 11.8, 14.0, 10.8, 13.0];

/**
 * 主城商业地标：和平街商圈（和平街 × 人民路十字路口 · Phase 3B 武汉江夏级精修版）
 * 严格对标 参考图/微信图片_20261225132225_415_13.jpg：
 * - 连续 2~4 层沿街骑楼商铺：二/三层弧形外挑阳台 + 黑色垂直铁艺栏杆 + 空调外机 + 屋顶三角形装饰山花
 * - 底层高清橱窗与双开玻璃门（银色拉手）、彩色倾斜雨棚（带前檐垂边）、悬挑竖排小侧招、人行道陈列箱与绿植槽
 * - 十字路口四向斑马线、白色 L 型悬臂红绿灯龙门架、蓝底反光路名牌与丰富夜景霓虹层次
 */
export const hepingStreetShopsLandmark: LandmarkModule = {
  id: 'heping_street',
  name: '和平街商圈',
  excludeRadius: 112,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_heping_street_shops';
    root.position.set(anchor.x, 0, anchor.z);

    // Local +X follows 人民东路 (east-west), Local +Z follows 和平街 (north-south)
    const yaw = anchor.spawn.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rotY = Math.atan2(-fz, fx);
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

    const signMats: THREE.MeshStandardMaterial[] = [];
    const facades = new Map<string, THREE.MeshStandardMaterial>();
    const facadeMats: THREE.MeshStandardMaterial[] = [];
    const storefrontMats: THREE.MeshStandardMaterial[] = [];

    const roofMat = new THREE.MeshStandardMaterial({ color: 0x6b747e, roughness: 0.85 });
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xeae7e0, roughness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x20252b, roughness: 0.45, metalness: 0.55 });
    const upperGlassLitMat = new THREE.MeshStandardMaterial({
      color: 0x4b7496,
      roughness: 0.22,
      metalness: 0.32,
      emissive: new THREE.Color(0xffdfa6),
      emissiveIntensity: 0.0,
    });
    const upperGlassDimMat = new THREE.MeshStandardMaterial({
      color: 0x3b5e7c,
      roughness: 0.22,
      metalness: 0.36,
      emissive: new THREE.Color(0x5b7c9c),
      emissiveIntensity: 0.0,
    });
    facadeMats.push(upperGlassLitMat);

    const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e2c38, roughness: 0.4 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.25, metalness: 0.85 });
    const acUnitMat = new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.65 });
    const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xedf1f5, roughness: 0.42, metalness: 0.35 });
    const darkHousingMat = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.6 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.8 });
    const crateWoodMat = new THREE.MeshStandardMaterial({ color: 0x9b7247, roughness: 0.88 });
    const crateTopMat = new THREE.MeshStandardMaterial({ color: 0xd8a238, roughness: 0.82 });
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0x4b944f, roughness: 0.9 });

    const redSignal = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: new THREE.Color(0xff2a1f), emissiveIntensity: 0.95 });
    const greenSignal = new THREE.MeshStandardMaterial({ color: 0x2fd668, emissive: new THREE.Color(0x22cc55), emissiveIntensity: 0.9 });

    // Pre-build 4 vibrant storefront glass materials to reuse across all 32 shops (low draw-call / memory)
    const sfPalettes = ['#d94b3b', '#2c7ac9', '#e2a328', '#2c8e63'];
    const sharedStorefronts = sfPalettes.map((hex) => {
      const { map, emissiveMap } = createStorefrontTexture(hex);
      const m = new THREE.MeshStandardMaterial({
        map,
        emissive: new THREE.Color(0xffdfa6),
        emissiveMap,
        emissiveIntensity: 0.08,
        roughness: 0.25,
        metalness: 0.25,
      });
      storefrontMats.push(m);
      return m;
    });

    const getFacade = (wall: string, rows: number, cols: number): THREE.MeshStandardMaterial => {
      const key = `${wall}|${rows}|${cols}`;
      let m = facades.get(key);
      if (!m) {
        m = createLandmarkFacadeMaterial(wall, '#6f96b8', rows, cols);
        facades.set(key, m);
        facadeMats.push(m);
      }
      return m;
    };

    const WALLS = ['#f2eee6', '#eceff2', '#efe7da', '#e7ebef'];

    interface ShopPlacement {
      x: number;
      z: number;
      rotY: number;
      w: number;
      d: number;
      floors: number;
    }

    const placements: ShopPlacement[] = [];
    const depth = 14;
    const zOff = 6.2 + 4.8 + depth / 2; // 18.0 m

    // Tighter continuous Chinese street rows along 人民东路 (local X)
    for (const side of [-1, 1]) {
      for (const dir of [-1, 1]) {
        let cursor = 17.5;
        let k = dir < 0 ? 3 : 0;
        while (cursor < 96) {
          const w = SHOP_WIDTHS[k % SHOP_WIDTHS.length];
          if (cursor + w > 101) break;
          placements.push({
            x: dir * (cursor + w / 2),
            z: side * zOff,
            rotY: side < 0 ? 0 : Math.PI,
            w,
            d: depth,
            floors: 2 + (k % 3),
          });
          cursor += w + 0.22;
          k++;
        }
      }
    }

    // Continuous street rows along 和平街 (local Z)
    for (const side of [-1, 1]) {
      for (const dir of [-1, 1]) {
        let cursor = 25.5;
        let k = dir < 0 ? 5 : 2;
        while (cursor < 84) {
          const w = SHOP_WIDTHS[(k + 2) % SHOP_WIDTHS.length];
          if (cursor + w > 88) break;
          placements.push({
            x: side * zOff,
            z: dir * (cursor + w / 2),
            rotY: side < 0 ? Math.PI / 2 : -Math.PI / 2,
            w,
            d: depth,
            floors: 2 + (k % 3),
          });
          cursor += w + 0.22;
          k++;
        }
      }
    }

    const sharedAwningMats = AWNING_COLORS.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78 }));

    placements.forEach((p, i) => {
      const shop = new THREE.Group();
      shop.position.set(p.x, landY(p.x, p.z), p.z);
      shop.rotation.y = p.rotY;
      addFoundationSkirt(shop, 0, 0, p.w, p.d, 1.8, slabMat, 0.04);

      const floorH = 3.55;
      const H = 4.2 + (p.floors - 1) * floorH;
      const cols = Math.max(2, Math.min(6, Math.round(p.w / 3.2)));
      const wallHex = WALLS[i % WALLS.length];
      const facadeMat = getFacade(wallHex, p.floors, cols);

      // Main building mass
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(p.w, H, p.d),
        [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
      );
      body.position.y = H * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      shop.add(body);

      // Roof cornice & decorative triangular gable pediment on alternating shops (Wuhan street silhouette!)
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.28, 0.34, p.d + 0.36), slabMat);
      cap.position.y = H + 0.14;
      shop.add(cap);

      if (i % 2 === 0) {
        const gable = new THREE.Mesh(new THREE.ConeGeometry(p.w * 0.36, 1.55, 3), slabMat);
        gable.rotation.y = Math.PI * 0.5;
        gable.scale.set(0.18, 1, 1);
        gable.position.set(0, H + 1.0, p.d * 0.5 - 0.1);
        shop.add(gable);
      }

      // ---- 2F / 3F Curved Protruding Balconies with Black Iron Railings (参考图/415_13!) ----
      for (let f = 1; f < p.floors; f++) {
        const fy = 4.65 + (f - 1) * floorH;
        const isLit = (i * 3 + f * 5) % 5 < 3;
        const balc = createCurvedBalcony(p.w * 0.86, slabMat, ironMat, isLit ? upperGlassLitMat : upperGlassDimMat);
        balc.position.set(0, fy, p.d * 0.5 - 0.02);
        shop.add(balc);

        // White AC outdoor unit mounted beside balcony (shared unit geometry)
        const ac = new THREE.Mesh(UNIT_AC_GEO, acUnitMat);
        ac.position.set(p.w * 0.42, fy + 0.85, p.d * 0.5 + 0.18);
        shop.add(ac);
      }

      // ---- Detailed Ground-Floor Commercial Storefront ----
      const frontZ = p.d * 0.5;
      const sfMat = sharedStorefronts[i % sharedStorefronts.length];
      const storefront = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.92, 3.25, 0.16), sfMat);
      storefront.position.set(0, 1.72, frontZ + 0.05);
      shop.add(storefront);

      // Recessed double glass entrance door + silver vertical pull handles
      const doorW = Math.min(2.8, p.w * 0.26);
      const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, 2.55, 0.24), doorFrameMat);
      door.position.set(0, 1.32, frontZ + 0.1);
      shop.add(door);
      for (const hx of [-0.14, 0.14]) {
        const handle = new THREE.Mesh(UNIT_HANDLE_GEO, handleMat);
        handle.position.set(hx, 1.25, frontZ + 0.26);
        shop.add(handle);
      }

      // Vibrant shop fascia signboard
      const spec = SHOPS[i % SHOPS.length];
      const sign = createShopSign(spec.name, i % 3 === 0 ? spec.sub : '', p.w * 0.96, 1.48, spec.bg, spec.fg);
      sign.position.set(0, 4.02, frontZ + 0.22);
      shop.add(sign);
      signMats.push(sign.userData.signFrontMat);

      // Protruding vertical side blade sign (小侧招) on alternating edges!
      if (i % 2 === 0 || i % 3 === 0) {
        const blade = createBladeSign(spec.blade, spec.bg, spec.fg);
        blade.position.set(-p.w * 0.46, 3.65, frontZ + 0.52);
        shop.add(blade);
        signMats.push(blade.userData.signFrontMat);
      }

      // Sloped fabric awning + crisp front valance lip (shared material!)
      const awningMat = sharedAwningMats[i % sharedAwningMats.length];
      const awning = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.88, 0.08, 1.55), awningMat);
      awning.position.set(0, 3.16, frontZ + 0.82);
      awning.rotation.x = 0.22;
      awning.castShadow = true;
      shop.add(awning);

      const valance = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.88, 0.28, 0.05), awningMat);
      valance.position.set(0, 2.86, frontZ + 1.56);
      shop.add(valance);

      // Sidewalk display boxes / planter crates flanking storefront (shared geometries!)
      if (i % 2 === 1) {
        for (const sx of [-1, 1]) {
          const crate = new THREE.Mesh(UNIT_CRATE_GEO, crateWoodMat);
          crate.position.set(sx * (p.w * 0.36), 0.34, frontZ + 0.55);
          crate.castShadow = true;
          const goods = new THREE.Mesh(
            UNIT_GOODS_GEO,
            i % 4 === 1 ? crateTopMat : shrubMat,
          );
          goods.position.set(sx * (p.w * 0.36), 0.74, frontZ + 0.55);
          shop.add(crate, goods);
        }
      }

      root.add(shop);
    });

    // ---------------- Setback Corner Commercial Towers (matching refs/heping_street/ & 人民东路与和平街交接站在东北角拍的.jpg!) ----------------
    // 人民商场 / 商业大厦·鑫源金店(金黄竖百叶实景地标!) / 利群 / 商业中心 setback mid-high-rise towers
    const cornerTowers: { x: number; z: number; w: number; d: number; h: number; wall: string; label: string; isGoldenMall?: boolean }[] = [
      { x: -46, z: -46, w: 30, d: 24, h: 38, wall: '#ece4d7', label: '人民商场大厦' },
      { x: 46, z: -44, w: 26, d: 24, h: 34, wall: '#dce4ec', label: '诸城商业中心' },
      { x: -48, z: 46, w: 28, d: 22, h: 42, wall: '#e5ebf0', label: '利群广场' },
      { x: 44, z: 42, w: 28, d: 22, h: 30, wall: '#c7a254', label: '商业大厦 · 鑫源金店', isGoldenMall: true },
    ];
    const goldLouverMat = new THREE.MeshStandardMaterial({ color: 0xc29e52, roughness: 0.42, metalness: 0.45 });
    for (const ct of cornerTowers) {
      const ctY = landY(ct.x, ct.z);
      const rows = Math.round(ct.h / 3.5);
      const tf = getFacade(ct.wall, rows, 7);
      const tBody = new THREE.Mesh(
        new THREE.BoxGeometry(ct.w, ct.h, ct.d),
        [tf, tf, roofMat, roofMat, tf, tf],
      );
      tBody.position.set(ct.x, ctY + ct.h * 0.5, ct.z);
      tBody.castShadow = true;
      tBody.receiveShadow = true;
      root.add(tBody);
      addFoundationSkirt(root, ct.x, ct.z, ct.w, ct.d, 1.8, slabMat, ctY + 0.04);

      const crown = new THREE.Mesh(new THREE.BoxGeometry(ct.w + 0.9, 1.2, ct.d + 0.9), ct.isGoldenMall ? goldLouverMat : slabMat);
      crown.position.set(ct.x, ctY + ct.h + 0.6, ct.z);
      root.add(crown);

      if (ct.isGoldenMall) {
        // Vertical golden metallic louver ribs + iconic crimson-gold "鑫源金店 / 商业大厦" corner signage!
        for (let lx = -ct.w * 0.45; lx <= ct.w * 0.45; lx += 1.6) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, ct.h - 4.5, 0.42), goldLouverMat);
          fin.position.set(ct.x + lx, ctY + ct.h * 0.5 + 2.0, ct.z - ct.d * 0.5 - 0.15);
          root.add(fin);
        }
        const mallTopSign = createSignboard('商  业  大  厦', '亚洲品牌500强', 18.0, 2.3, '#b89444', '#8e1c1a', '#fff0be');
        mallTopSign.rotation.y = Math.PI;
        mallTopSign.position.set(ct.x, ctY + ct.h + 2.2, ct.z - ct.d * 0.5 - 0.2);
        root.add(mallTopSign);
        signMats.push(mallTopSign.userData.signFrontMat);

        const goldShopSign = createSignboard('鑫 源 金 店', 'XIN YUAN JIN DIAN', 16.0, 2.8, '#b59042', '#7a1916', '#ffe49e');
        goldShopSign.rotation.y = Math.PI;
        goldShopSign.position.set(ct.x, ctY + ct.h * 0.55, ct.z - ct.d * 0.5 - 0.55);
        root.add(goldShopSign);
        signMats.push(goldShopSign.userData.signFrontMat);
      }
    }

    // Iconic corner curved-glass underground pedestrian passage entrance (地下通道 + 汉白玉栏杆, ref 人民东路与和平街东北角.jpg!)
    const subway = new THREE.Group();
    subway.position.set(22, landY(22, 14.5), 14.5);
    addFoundationSkirt(subway, 0, 0, 9.6, 3.8, 1.4, slabMat, 0.04);
    const subCanopy = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 9.2, 12, 1, false, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: 0x90c0db, roughness: 0.22, metalness: 0.35, transparent: true, opacity: 0.78 }),
    );
    subCanopy.rotation.z = Math.PI * 0.5;
    subCanopy.rotation.x = -0.3;
    subCanopy.position.set(0, 1.2, 0);
    subway.add(subCanopy);
    for (const sz of [-1.7, 1.7]) {
      const mRail = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.95, 0.22), slabMat);
      mRail.position.set(0, 0.48, sz);
      subway.add(mRail);
    }
    root.add(subway);

    // ---------------- Central Crossroads Urban Details (Zebra Crossings, Stop Bars, Traffic Gantries, Street Plates) ----------------
    const dummy = new THREE.Object3D();
    // Crisp white intersection stop bars behind all 4 pedestrian zebra crossings
    for (const sx of [-16.2, 16.2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.015, 9.8), stripeMat);
      bar.position.set(sx, roadY(sx, 0) + 0.044, 0);
      bar.userData.nonCollidable = true;
      root.add(bar);
    }
    for (const sz of [-16.2, 16.2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.015, 0.55), stripeMat);
      bar.position.set(0, roadY(0, sz) + 0.044, sz);
      bar.userData.nonCollidable = true;
      root.add(bar);
    }
    // 4-way white pedestrian zebra crossings framing the Heping St × Renmin East Rd intersection
    const zebraPerSide = 8;
    const zebraInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.014, 0.55), stripeMat, zebraPerSide * 4);
    zebraInst.userData.nonCollidable = true;
    let zi = 0;
    // East & West crossings (spanning Z across Renmin Rd at x = ±12.5)
    for (const sx of [-12.5, 12.5]) {
      for (let k = 0; k < zebraPerSide; k++) {
        const zz = -4.4 + k * 1.25;
        dummy.position.set(sx, roadY(sx, zz) + 0.044, zz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        zebraInst.setMatrixAt(zi++, dummy.matrix);
      }
    }
    // North & South crossings (spanning X across Heping St at z = ±12.5)
    for (const sz of [-12.5, 12.5]) {
      for (let k = 0; k < zebraPerSide; k++) {
        const xx = -4.4 + k * 1.25;
        dummy.position.set(xx, roadY(xx, sz) + 0.044, sz);
        dummy.rotation.set(0, Math.PI * 0.5, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        zebraInst.setMatrixAt(zi++, dummy.matrix);
      }
    }
    zebraInst.instanceMatrix.needsUpdate = true;
    root.add(zebraInst);

    // Opposite-corner white L-cantilever traffic signal gantries
    for (const [gx, gz, rotY] of [
      [-10.2, 10.2, 0],
      [10.2, -10.2, Math.PI],
    ] as [number, number, number][]) {
      const g = new THREE.Group();
      g.position.set(gx, landY(gx, gz), gz);
      g.rotation.y = rotY;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 6.4, 8), whiteSteelMat);
      pole.position.y = 3.2;
      pole.castShadow = true;
      g.add(pole);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 7.6, 8), whiteSteelMat);
      arm.rotation.z = Math.PI * 0.5;
      arm.position.set(3.8, 6.15, 0);
      g.add(arm);
      for (const ax of [2.6, 5.4]) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.45, 0.36), darkHousingMat);
        box.position.set(ax, 5.85, 0);
        g.add(box);
        const rDot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), redSignal);
        rDot.position.set(ax - 0.38, 5.85, 0.18);
        const gDot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), greenSignal);
        gDot.position.set(ax + 0.38, 5.85, 0.18);
        g.add(rDot, gDot);
      }
      root.add(g);
    }

    // Blue reflective street-name plates at the crossing corners
    const plateDefs: { x: number; z: number; rotY: number; text: string }[] = [
      { x: -10.2, z: -10.2, rotY: 0, text: '和平街' },
      { x: 10.2, z: 10.2, rotY: Math.PI, text: '人民东路' },
    ];
    for (const pd of plateDefs) {
      const py = landY(pd.x, pd.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.5, 8), whiteSteelMat);
      post.position.set(pd.x, py + 1.75, pd.z);
      root.add(post);
      const plate = createSignboard(pd.text, 'ZHUCHENG', 2.6, 0.78, '#1b4f94', '#ffffff', '#ffffff');
      plate.position.set(pd.x, py + 3.2, pd.z);
      plate.rotation.y = pd.rotY;
      root.add(plate);
      signMats.push(plate.userData.signFrontMat);
    }

    root.userData.facades = facadeMats;
    root.userData.storefrontMats = storefrontMats;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const storefronts = group.userData.storefrontMats as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;

    const e = preset === 'night' ? 0.92 : preset === 'dusk' ? 0.34 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    storefronts?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.15 : preset === 'dusk' ? 0.48 : 0.08;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.35 : preset === 'dusk' ? 0.6 : 0.18;
    });
  },
};
