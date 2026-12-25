import * as THREE from 'three';
import { AnchorSpec, LightingPreset } from '../types/world';
import { createLandmarkFacadeMaterial, createSignboard } from './signage';
import { LandmarkModule } from './types';

/** Flat storefront signboard (no frame) matching real Chinese street signage */
function createShopSign(title: string, width: number, height: number, bg: string, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(128, Math.round((height / width) * 1024));
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = Math.round(canvas.height * 0.62);
  const setFont = () => {
    ctx.font = `800 ${fs}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  };
  setFont();
  while (ctx.measureText(title).width > canvas.width * 0.9 && fs > 18) {
    fs -= 4;
    setFont();
  }
  ctx.fillText(title, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const front = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.5,
    metalness: 0.05,
    emissive: new THREE.Color(bg),
    emissiveMap: tex,
    emissiveIntensity: 0.16,
  });
  const side = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bg).multiplyScalar(0.62),
    roughness: 0.6,
  });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.3), [side, side, side, side, front, front]);
  mesh.castShadow = true;
  mesh.userData.signFrontMat = front;
  return mesh;
}

/** Real businesses mapped in OSM around the Heping St / Renmin Rd commercial core */
const SHOP_NAMES = [
  '人民商场',
  '百盛超市',
  '诸城商厦',
  '利群超市',
  '新华书店',
  '蓝波湾购物广场',
  '苏宁易购',
  '三联家电',
  '国美电器',
  '华为授权体验店',
  '小米授权体验店',
  '荣耀体验店',
  '诸城鞋城',
  '百斯特购物广场',
  '7-Eleven便利店',
  '仁和家电',
  '鑫源金店',
  '同仁眼镜',
  '声达科技',
  '七波辉',
  '时尚巴黎',
  '沧湾数码彩扩',
  '联德手机',
  '爱儿美国际儿童摄影',
  '丽人彩扩',
  '七巧玉轩',
  'SINOER',
  '苹果授权经销商',
  '商业大厦',
  '百盛购物广场',
  '同仁眼镜店',
  '诸城商厦百货',
];

const SIGN_STYLES: [string, string][] = [
  ['#b6302a', '#fff7e6'],
  ['#1f5fa8', '#ffffff'],
  ['#f0b429', '#4a2200'],
  ['#1d6b4f', '#fffdf5'],
  ['#7a1f2b', '#ffe9c7'],
  ['#2c3e50', '#ffffff'],
];

const AWNING_COLORS = [0xb8382e, 0x2b6e4f, 0x2a5f9e, 0xd58a2a, 0x6d4a8f];

const SHOP_WIDTHS = [12, 15, 11, 14, 13, 16, 12, 15, 11, 14];

/**
 * 主城商业地标：和平街商圈（和平街 × 人民路 十字路口）
 * 四个象限沿人民路 / 和平街布置 2~4 层沿街商铺：底层玻璃店面 + 招牌 + 雨棚，
 * 招牌名称取自 OSM 在该商圈标注的真实商户。
 */
export const hepingStreetShopsLandmark: LandmarkModule = {
  id: 'heping_street',
  name: '和平街商圈',
  excludeRadius: 110,

  build(anchor: AnchorSpec): THREE.Group {
    const root = new THREE.Group();
    root.name = 'landmark_heping_street_shops';
    root.position.set(anchor.x, 0, anchor.z);

    // Local +X follows the road through the anchor (人民东路, roughly east-west)
    const yaw = anchor.spawn.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    root.rotation.y = Math.atan2(-fz, fx);

    const signMats: THREE.MeshStandardMaterial[] = [];
    const facades = new Map<string, THREE.MeshStandardMaterial>();
    const facadeMats: THREE.MeshStandardMaterial[] = [];

    const roofMat = new THREE.MeshStandardMaterial({ color: 0x6d7680, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x2e4458, roughness: 0.25, metalness: 0.3 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x1c2a36, roughness: 0.4 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xcfd5da, roughness: 0.9 });

    const getFacade = (wall: string, rows: number, cols: number): THREE.MeshStandardMaterial => {
      const key = `${wall}|${rows}|${cols}`;
      let m = facades.get(key);
      if (!m) {
        m = createLandmarkFacadeMaterial(wall, '#7ba2c4', rows, cols);
        facades.set(key, m);
        facadeMats.push(m);
      }
      return m;
    };

    const WALLS = ['#f2ede4', '#eef0f2', '#efe6d8', '#e6eaee'];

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
    const zOff = 6.15 + 4.6 + depth / 2; // road half-width + sidewalk + half depth ≈ 17.75

    // Frontage along 人民路 (local X), four quadrants inside the 110 m exclusion radius
    for (const side of [-1, 1]) {
      for (const dir of [-1, 1]) {
        let cursor = 18;
        let k = dir < 0 ? 2 : 0;
        while (cursor < 96) {
          const w = SHOP_WIDTHS[k % SHOP_WIDTHS.length];
          if (cursor + w > 100) break;
          placements.push({
            x: dir * (cursor + w / 2),
            z: side * zOff,
            rotY: side < 0 ? 0 : Math.PI,
            w,
            d: depth,
            floors: 2 + (k % 3),
          });
          cursor += w + 1.2;
          k++;
        }
      }
    }

    // Frontage along 和平街 (local Z)
    for (const side of [-1, 1]) {
      for (const dir of [-1, 1]) {
        let cursor = 26;
        let k = dir < 0 ? 4 : 1;
        while (cursor < 82) {
          const w = SHOP_WIDTHS[(k + 3) % SHOP_WIDTHS.length];
          if (cursor + w > 86) break;
          placements.push({
            x: side * zOff,
            z: dir * (cursor + w / 2),
            rotY: side < 0 ? Math.PI / 2 : -Math.PI / 2,
            w,
            d: depth,
            floors: 2 + (k % 3),
          });
          cursor += w + 1.1;
          k++;
        }
      }
    }

    placements.forEach((p, i) => {
      const shop = new THREE.Group();
      shop.position.set(p.x, 0, p.z);
      shop.rotation.y = p.rotY;

      const H = p.floors * 3.4 + 0.6;
      const cols = Math.max(2, Math.min(8, Math.round(p.w / 3.0)));
      const wallHex = WALLS[i % WALLS.length];
      const facadeMat = getFacade(wallHex, p.floors, cols);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(p.w, H, p.d),
        [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
      );
      body.position.y = H / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      shop.add(body);

      // Roof parapet cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.3, 0.3, p.d + 0.3), roofMat);
      cap.position.y = H + 0.1;
      shop.add(cap);

      // Ground-floor glass storefront + door
      const storefront = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.88, 3.1, 0.2), glassMat);
      storefront.position.set(0, 1.72, p.d / 2 + 0.06);
      shop.add(storefront);

      const door = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.26, 2.6, 0.24), doorMat);
      door.position.set(0, 1.45, p.d / 2 + 0.1);
      shop.add(door);

      // Shop sign above the storefront (real OSM business name + rotating sign palette)
      const [bg, fg] = SIGN_STYLES[i % SIGN_STYLES.length];
      const name = SHOP_NAMES[i % SHOP_NAMES.length];
      const sign = createShopSign(name, p.w * 0.9, 1.5, bg, fg);
      sign.position.set(0, 4.0, p.d / 2 + 0.28);
      shop.add(sign);
      signMats.push(sign.userData.signFrontMat);

      // Awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(p.w * 0.86, 0.1, 1.5),
        new THREE.MeshStandardMaterial({ color: AWNING_COLORS[i % AWNING_COLORS.length], roughness: 0.8 }),
      );
      awning.position.set(0, 3.18, p.d / 2 + 0.8);
      awning.rotation.x = 0.16;
      awning.castShadow = true;
      shop.add(awning);

      root.add(shop);
    });

    // Sidewalk aprons along both frontages (kept just below road level)
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xd7dce0, roughness: 0.92 });
    const apronEW = new THREE.Mesh(new THREE.BoxGeometry(204, 0.08, 15), apronMat);
    apronEW.position.set(0, -0.045, 0);
    apronEW.receiveShadow = true;
    // (thin strip under the carriageway so no z-fight; sidewalks visually read via building setbacks)

    // 和平街 / 人民东路 street-name plates at the crossing corners
    const plateDefs: { x: number; z: number; rotY: number; text: string }[] = [
      { x: -9.6, z: -10.2, rotY: 0, text: '和平街' },
      { x: 9.6, z: 10.2, rotY: Math.PI, text: '人民东路' },
    ];
    for (const pd of plateDefs) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.4, 8), curbMat);
      post.position.set(pd.x, 1.7, pd.z);
      root.add(post);
      const plate = createSignboard(pd.text, '', 2.6, 0.72, '#1f4f8f', '#ffffff', '#ffffff');
      plate.position.set(pd.x, 3.15, pd.z);
      plate.rotation.y = pd.rotY;
      root.add(plate);
      signMats.push(plate.userData.signFrontMat);
    }

    root.userData.facades = facadeMats;
    root.userData.signMats = signMats;
    return root;
  },

  onLightingChange(group: THREE.Group, preset: LightingPreset): void {
    const facades = group.userData.facades as THREE.MeshStandardMaterial[] | undefined;
    const signs = group.userData.signMats as THREE.MeshStandardMaterial[] | undefined;
    const e = preset === 'night' ? 0.9 : preset === 'dusk' ? 0.32 : 0.0;
    facades?.forEach((m) => {
      m.emissiveIntensity = e;
    });
    signs?.forEach((m) => {
      m.emissiveIntensity = preset === 'night' ? 1.25 : preset === 'dusk' ? 0.55 : 0.16;
    });
  },
};
