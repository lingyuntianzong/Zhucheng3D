import * as THREE from 'three';
import { LightingPreset } from '../../types/world';
import { createSignboard } from '../signage';
import {
  addCylinderBetween,
  CANGWAN_LAKE_WORLD,
  CangwanModuleBundle,
  createStoneGrainTexture,
  createWarmGlowTexture,
  toLocal,
  Y_LAKE_BED,
  Y_LAKE_WATER,
  Y_WALK,
} from './shared';

// ============================================================================
// 1. Deterministic PRNG & Instancing Helpers
// ============================================================================

function makeRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface InstanceTransform {
  pos: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

function buildInstancedMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  transforms: InstanceTransform[],
  castShadow = true,
  receiveShadow = false,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, transforms.length));
  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.pos[0], t.pos[1], t.pos[2]);
    if (t.rot) dummy.rotation.set(t.rot[0], t.rot[1], t.rot[2]);
    else dummy.rotation.set(0, 0, 0);
    if (t.scale) dummy.scale.set(t.scale[0], t.scale[1], t.scale[2]);
    else dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

// ============================================================================
// 2. Procedural Surface Micro-Textures & Architectural Signage Helpers
// ============================================================================

/** Zhucheng interlocking warm terracotta-pink/grey park paver bricks (ref 不知名角落.jpg) */
function createParkBrickTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(91423);

  ctx.fillStyle = '#7e716d';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 16;
  const bw = 512 / cols;
  const bh = 512 / rows;
  const palette = ['#b7928d', '#a98581', '#c29f99', '#9f827f', '#b28e88'];

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + off;
      const y = r * bh;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.fillStyle = `rgba(255,245,240,${0.03 + rand() * 0.06})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Authentic Chinese civic park tree trunk: dark fissured bark above + lime whitewash below */
function createBarkWhitewashTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(40519);

  // Upper dark brownish-grey bark
  ctx.fillStyle = '#4e453b';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const w = 2 + rand() * 6;
    const h = 16 + rand() * 56;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(36,30,24,0.34)' : 'rgba(104,95,82,0.28)';
    ctx.fillRect(x, y, w, h);
  }

  // Lower 42% lime-whitewash coating (y = 296..512 in canvas = bottom of cylinder UV)
  const washTop = 296;
  ctx.fillStyle = '#e2e0d8';
  ctx.fillRect(0, washTop + 14, 256, 512 - (washTop + 14));
  // Mottled brush-stroke transition line
  for (let x = 0; x < 256; x += 4) {
    const jitter = (rand() - 0.5) * 18;
    ctx.fillStyle = '#dfddd4';
    ctx.fillRect(x, washTop + jitter, 5, 26);
  }
  // Bark texture flecks showing subtly through whitewash
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(88,82,72,${0.08 + rand() * 0.22})`;
    ctx.fillRect(rand() * 256, washTop + rand() * (512 - washTop), 2 + rand() * 4, 8 + rand() * 26);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Alpha-cutout drooping weeping-willow frond curtain strip (hanging lanceolate leaves) */
function createWillowFrondTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(77213);

  ctx.clearRect(0, 0, 256, 512);

  const strandCount = 8;
  const greens = ['#345c27', '#437030', '#54843a', '#3b652b', '#629342'];
  for (let s = 0; s < strandCount; s++) {
    const baseX = 24 + (s / (strandCount - 1)) * 208 + (rand() - 0.5) * 14;
    const len = 340 + rand() * 160;
    const sway = (rand() - 0.5) * 28;

    // Slender drooping willow twig
    ctx.strokeStyle = '#4e6931';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(baseX, 0);
    ctx.quadraticCurveTo(baseX + sway * 0.5, len * 0.5, baseX + sway, len);
    ctx.stroke();

    // Cascading slender lanceolate willow leaves along twig
    const leafPairs = 34;
    for (let i = 1; i <= leafPairs; i++) {
      const t = i / leafPairs;
      const lx = baseX + sway * t * t;
      const ly = len * t;
      for (const side of [-1, 1]) {
        const lLen = 14 + (1 - Math.abs(t - 0.45)) * 14 + rand() * 6;
        const lWid = 2.8 + rand() * 1.8;
        const angle = Math.PI * 0.5 + side * (0.28 + rand() * 0.34);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(angle);
        ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
        ctx.beginPath();
        ctx.ellipse(lLen * 0.5, 0, lLen * 0.5, lWid * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Subtle organic pond ripple tint texture for Cangwan Lake mirror surface */
function createLakeWaterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(31109);

  ctx.fillStyle = '#2d4d37';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 320; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rw = 24 + rand() * 84;
    const rh = 2 + rand() * 5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92,136,104,0.09)' : 'rgba(20,42,28,0.12)';
    ctx.fillRect(x, y, rw, rh);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create true 3D raised architectural lettering mounted directly onto stone/fascia
 * (transparent canvas front + recessed metallic depth extrusion plane behind).
 */
function createRaisedSignLetters(
  text: string,
  width: number,
  height: number,
  colorHex: string,
  emissiveHex: string,
  options?: {
    vertical?: boolean;
    subText?: string;
    fontWeight?: string;
    strokeHex?: string;
  },
): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const vertical = options?.vertical ?? false;
  const cw = vertical ? 256 : 1024;
  const ch = vertical ? 1024 : Math.max(192, Math.round((height / width) * 1024));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, cw, ch);

  const weight = options?.fontWeight ?? '900';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = Array.from(text);
    const step = (ch * 0.88) / Math.max(1, chars.length);
    const fs = Math.min(cw * 0.68, step * 0.82);
    ctx.font = `${weight} ${Math.round(fs)}px "KaiTi", "STKaiti", "FangSong", "Microsoft YaHei", serif`;
    for (let i = 0; i < chars.length; i++) {
      const cy = ch * 0.08 + step * (i + 0.5);
      if (options?.strokeHex) {
        ctx.lineWidth = 8;
        ctx.strokeStyle = options.strokeHex;
        ctx.strokeText(chars[i], cw * 0.5, cy);
      }
      ctx.fillStyle = colorHex;
      ctx.fillText(chars[i], cw * 0.5, cy);
    }
  } else {
    const mainFs = Math.round(ch * (options?.subText ? 0.52 : 0.68));
    ctx.font = `${weight} ${mainFs}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    const mainY = options?.subText ? ch * 0.42 : ch * 0.52;
    if (options?.strokeHex) {
      ctx.lineWidth = 8;
      ctx.strokeStyle = options.strokeHex;
      ctx.strokeText(text, cw * 0.5, mainY);
    }
    ctx.fillStyle = colorHex;
    ctx.fillText(text, cw * 0.5, mainY);

    if (options?.subText) {
      ctx.font = `700 ${Math.round(ch * 0.2)}px "Segoe UI", "Microsoft YaHei", sans-serif`;
      ctx.fillStyle = colorHex;
      ctx.fillText(options.subText, cw * 0.5, ch * 0.78);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.14,
    roughness: 0.34,
    metalness: 0.35,
    emissive: new THREE.Color(emissiveHex),
    emissiveMap: tex,
    emissiveIntensity: 0.24,
  });

  const backMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: new THREE.Color(colorHex).multiplyScalar(0.35),
    transparent: true,
    alphaTest: 0.18,
    roughness: 0.55,
    metalness: 0.45,
  });

  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(width, height);
  // Subtle 3-layer extruded thickness off the stone pier
  const back = new THREE.Mesh(geo, backMat);
  back.position.z = 0.02;
  const mid = new THREE.Mesh(geo, backMat);
  mid.position.z = 0.07;
  const front = new THREE.Mesh(geo, frontMat);
  front.position.z = 0.12;
  g.add(back, mid, front);

  return { group: g, mat: frontMat };
}

/** Crisp dark-blue stainless-framed warning plaque (ref IMG_20250701_181346.jpg) */
function createWarningSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 280;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#173e7c';
  ctx.fillRect(0, 0, 512, 280);
  ctx.strokeStyle = '#eaf0f8';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 256);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Microsoft YaHei", "SimHei", sans-serif';
  ctx.fillText('水深危险', 256, 98);
  ctx.fillText('请勿嬉水', 256, 194);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Colorful multi-tenant illuminated commercial directory column on Grand Theater left pier */
function createTenantLightboxTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, 256, 512);

  const panels: { y: number; h: number; bg: string; fg: string; title: string; sub: string }[] = [
    { y: 12, h: 112, bg: '#f48024', fg: '#ffffff', title: '影城票房', sub: '1F GRAND CINEMA' },
    { y: 136, h: 112, bg: '#1d6fb8', fg: '#fff6d0', title: '登阁电竞', sub: '6F ESPORTS CLUB' },
    { y: 260, h: 112, bg: '#ffffff', fg: '#c42428', title: '遇见宴会', sub: '5F WEDDING HALL' },
    { y: 384, h: 116, bg: '#c62828', fg: '#ffe999', title: '6平方教育', sub: 'TEL 6077333' },
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of panels) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(10, p.y, 236, p.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, p.y, 236, p.h);
    ctx.fillStyle = p.fg;
    ctx.font = '900 40px "Microsoft YaHei", sans-serif';
    ctx.fillText(p.title, 128, p.y + p.h * 0.42);
    ctx.font = '700 18px "Segoe UI", sans-serif';
    ctx.fillText(p.sub, 128, p.y + p.h * 0.76);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Matte-black outdoor LED billboard screen with subtle cinema ambient evening display */
function createLedBillboardTexture(): { map: THREE.CanvasTexture; emMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#17191d';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle LED cabinet panel grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const em = document.createElement('canvas');
  em.width = 512;
  em.height = 256;
  const ectx = em.getContext('2d')!;
  const grad = ectx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#0f2342');
  grad.addColorStop(0.5, '#1d365c');
  grad.addColorStop(1, '#3b1c26');
  ectx.fillStyle = grad;
  ectx.fillRect(0, 0, 512, 256);
  ectx.fillStyle = '#f8d27a';
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  ectx.font = '800 44px "Microsoft YaHei", sans-serif';
  ectx.fillText('诸城影剧院 · 巨幕影厅', 256, 108);
  ectx.fillStyle = '#9ec7f0';
  ectx.font = '600 24px "Segoe UI", "Microsoft YaHei", sans-serif';
  ectx.fillText('ZHUCHENG GRAND THEATER · IMAX & STAGE', 256, 166);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emMap = new THREE.CanvasTexture(em);
  emMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emMap };
}

/** Dongying Bank iconic golden swirl emblem on transparent background (ref 在亭子里往北看.jpg) */
function createDongyingEmblemTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Outer golden swirl C-ring
  ctx.strokeStyle = '#f5be48';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(256, 256, 164, -Math.PI * 0.85, Math.PI * 0.72);
  ctx.stroke();

  // Inner counter-swirl flame wave
  ctx.strokeStyle = '#ffd56b';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(262, 256, 98, Math.PI * 0.12, Math.PI * 1.58);
  ctx.stroke();

  // Center luminous golden teardrop core
  ctx.fillStyle = '#ffe285';
  ctx.beginPath();
  ctx.arc(258, 256, 40, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Park cultural bulletin display graphic behind NE curved amphitheater (ref IMG_20260727_190034.jpg) */
function createParkNoticeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#b92622';
  ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 28px "Microsoft YaHei", sans-serif';
  ctx.fillText('沧湾公园文明游园公约', 256, 28);
  ctx.fillStyle = '#2d4b37';
  ctx.font = '600 20px "Microsoft YaHei", sans-serif';
  ctx.fillText('爱护花草树木 · 严禁下湖游泳', 256, 114);
  ctx.fillStyle = '#4c5750';
  ctx.font = '500 18px "Microsoft YaHei", sans-serif';
  ctx.fillText('共建生态宜居美丽诸城 · 平安沧湾', 256, 168);
  ctx.fillStyle = '#2a7b4f';
  ctx.fillRect(36, 208, 440, 14);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// 3. Curved 4-Step Granite Amphitheater Shoreline Terrace Builder
// ============================================================================

function buildCurvedAmphitheaterTerrace(
  wx: number,
  wz: number,
  facingAngleXZ: number, // angle in radians where cos = +X, sin = +Z (pointing INTO lake)
  graniteMat: THREE.Material,
  stepNosingMat: THREE.Material,
  underwaterMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const [lx, lz] = toLocal(wx, wz);
  g.position.set(lx, 0, lz);

  const arcSpan = Math.PI * 1.12;
  const segs = 28;

  // Helper to build a solid flat-topped semicircular stepped sector ring from rIn to rOut, topY to botY
  const makeSectorStep = (rIn: number, rOut: number, topY: number, botY: number, mat: THREE.Material) => {
    const shape = new THREE.Shape();
    const startA = -facingAngleXZ - arcSpan * 0.5;
    const endA = -facingAngleXZ + arcSpan * 0.5;
    // Shape XY -> rotation.x = -PI/2 maps (x, y) to (x, -y) in XZ!
    // So angle alpha in XZ = (cos a, sin a) maps to shape (cos a, -sin a) = angle (-a) in shape XY!
    if (rIn <= 0.01) {
      shape.moveTo(0, 0);
      for (let i = 0; i <= segs; i++) {
        const a = startA + (i / segs) * (endA - startA);
        shape.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      }
      shape.closePath();
    } else {
      for (let i = 0; i <= segs; i++) {
        const a = startA + (i / segs) * (endA - startA);
        const px = Math.cos(a) * rOut;
        const py = Math.sin(a) * rOut;
        if (i === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      }
      for (let i = segs; i >= 0; i--) {
        const a = startA + (i / segs) * (endA - startA);
        shape.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      shape.closePath();
    }

    const depth = Math.max(0.05, topY - botY);
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    // ExtrudeGeometry extrudes from z=0 to z=+depth. After rotateX(-PI/2), z becomes +Y!
    geo.rotateX(-Math.PI * 0.5);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = botY;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Top semicircular landing deck at Y_WALK = 0.00 (blending into shore behind with full disk)
  const topDisk = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 0.32, 32), graniteMat);
  topDisk.position.y = Y_WALK - 0.15;
  topDisk.receiveShadow = true;
  g.add(topDisk);

  // 4 concentric curved descending granite steps from 0.00 down to Y_LAKE_WATER + 0.08 = -0.87m
  const steps: { rIn: number; rOut: number; topY: number; botY: number }[] = [
    { rIn: 2.95, rOut: 3.62, topY: -0.22, botY: -0.46 },
    { rIn: 3.55, rOut: 4.24, topY: -0.44, botY: -0.68 },
    { rIn: 4.18, rOut: 4.86, topY: -0.66, botY: -0.90 },
    { rIn: 4.80, rOut: 5.52, topY: Y_LAKE_WATER + 0.08, botY: Y_LAKE_BED },
  ];

  for (const st of steps) {
    g.add(makeSectorStep(st.rIn, st.rOut, st.topY, st.botY, graniteMat));
    // Crisp darker granite step bullnose edge strip
    g.add(makeSectorStep(st.rOut - 0.09, st.rOut + 0.02, st.topY + 0.008, st.topY - 0.05, stepNosingMat));
  }

  // Solid submerged masonry drum underneath the top deck down to lake bed
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(4.82, 4.95, Math.abs(Y_LAKE_BED - -0.68), 28),
    underwaterMat,
  );
  drum.position.y = (Y_LAKE_BED + -0.68) * 0.5;
  g.add(drum);

  return g;
}

// ============================================================================
// 4. 诸城影剧院 (Zhucheng Grand Theater) — True 3D Cubist Stone Portal
// ============================================================================

function buildZhuchengGrandTheater(
  nightWindowMats: THREE.MeshStandardMaterial[],
  warmLightMats: THREE.MeshStandardMaterial[],
  signMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
  glowTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const [lx, lz] = toLocal(-210, 756);
  g.position.set(lx, 0, lz);
  // Face South-Southwest toward Cangwan Lake while keeping north corner >= z=736 (> 728 clearance!)
  g.rotation.y = -0.20;

  const W = 46;
  const H = 25;
  const D = 30;
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  const stoneTex = createStoneGrainTexture('#cdc6b8', '#958e80', 12, 8);
  stoneTex.repeat.set(3, 2);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.78, metalness: 0.04 });
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x9c9587, roughness: 0.82, metalness: 0.05 });
  const mullionMat = new THREE.MeshStandardMaterial({ color: 0x2b333d, roughness: 0.36, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4dde5, roughness: 0.24, metalness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x45494e, roughness: 0.86 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x35628a,
    roughness: 0.14,
    metalness: 0.14,
    transparent: true,
    opacity: 0.72,
  });
  const lobbyGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3f719c,
    roughness: 0.12,
    metalness: 0.12,
    transparent: true,
    opacity: 0.44,
  });

  const interiorLitMat = new THREE.MeshStandardMaterial({
    color: 0x4e5866,
    emissive: new THREE.Color(0xffdba0),
    emissiveIntensity: 0.0,
    roughness: 0.7,
  });
  nightWindowMats.push(interiorLitMat);

  const lobbyWarmMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d2,
    emissive: new THREE.Color(0xffd280),
    emissiveIntensity: 0.08,
    roughness: 0.4,
  });
  nightWindowMats.push(lobbyWarmMat);

  const lobbyLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: new THREE.Color(0xffdb90),
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });
  warmLightMats.push(lobbyLampMat);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  // Foundation skirt down to -3m
  addBox(W + 0.6, 3.0, D + 0.6, 0, -1.5, 0, stoneDarkMat, false);

  // Rear auditorium & main body behind the 3.5m recessed portal (z = -15.0 .. +11.5)
  const backD = D - 3.5;
  addBox(W, H, backD, 0, H * 0.5, -halfD + backD * 0.5, stoneMat);

  // Massive Portal Frame: Left Pier (x = -23 .. -15.5), Right Pier (x = +15 .. +23), Top Lintel (y = 20.8 .. 25)
  const leftPierW = 7.5;
  const rightPierW = 8.0;
  const portalDepth = 3.5;
  const portalZ = halfD - portalDepth * 0.5;
  addBox(leftPierW, H, portalDepth, -halfW + leftPierW * 0.5, H * 0.5, portalZ, stoneMat);
  addBox(rightPierW, H, portalDepth, halfW - rightPierW * 0.5, H * 0.5, portalZ, stoneMat);
  addBox(W - leftPierW - rightPierW + 0.2, 4.2, portalDepth, -0.25, H - 2.1, portalZ, stoneMat);

  // Crisp architectural cornice band & vertical stone reveal grooves on portal frame
  addBox(W + 0.5, 0.55, D + 0.5, 0, H + 0.25, 0, stoneDarkMat);
  for (const gy of [5.5, 11.0, 16.5, 20.8]) {
    addBox(leftPierW + 0.08, 0.14, 0.16, -halfW + leftPierW * 0.5, gy, halfD + 0.04, stoneDarkMat, false);
    addBox(rightPierW + 0.08, 0.14, 0.16, halfW - rightPierW * 0.5, gy, halfD + 0.04, stoneDarkMat, false);
  }
  addBox(W + 0.1, 0.18, 0.18, 0, 24.4, halfD + 0.04, stoneDarkMat, false);

  // --- LEFT RECESSED BAY (x = -15.5 .. -3.0, y = 0 .. 20.8): 6-Story Structural Glass Atrium ---
  const atriumLeft = -15.5;
  const atriumRight = -3.0;
  const atriumW = atriumRight - atriumLeft; // 12.5m
  const atriumCX = (atriumLeft + atriumRight) * 0.5;
  const atriumGlassZ = 11.75;

  // Interior glowing room backing & 5 real 3D interior floor slabs visible behind glass
  addBox(atriumW - 0.3, 15.8, 0.4, atriumCX, 12.7, 10.6, interiorLitMat, false);
  const floorHeights = [4.4, 7.7, 11.0, 14.3, 17.6];
  for (const fy of floorHeights) {
    addBox(atriumW, 0.36, 1.8, atriumCX, fy, 11.0, stoneDarkMat, false);
    // Warm ceiling strip behind each floor glass
    addBox(atriumW - 0.8, 0.14, 0.6, atriumCX, fy - 0.24, 11.15, lobbyLampMat, false);
  }

  // Structural reflective dark-blue curtain wall glass pane (upper 5 floors)
  const upperGlass = new THREE.Mesh(new THREE.PlaneGeometry(atriumW, 16.4), glassMat);
  upperGlass.position.set(atriumCX, 12.6, atriumGlassZ);
  g.add(upperGlass);

  // 3D Curtain-Wall Mullions (InstancedMesh: verticals + horizontals + diagonal atrium bracing!)
  const mullionTransforms: InstanceTransform[] = [];
  const vCols = 8;
  for (let i = 0; i <= vCols; i++) {
    const mx = atriumLeft + (i / vCols) * atriumW;
    mullionTransforms.push({
      pos: [mx, 10.4, atriumGlassZ + 0.08],
      scale: [0.11, 20.8, 0.2],
    });
  }
  for (let i = 0; i <= 10; i++) {
    const my = 4.4 + (i / 10) * 16.4;
    mullionTransforms.push({
      pos: [atriumCX, my, atriumGlassZ + 0.08],
      scale: [atriumW, 0.12, 0.22],
    });
  }

  // Subtle diagonal structural X-bracing struts inside the 6-story glass atrium
  for (let seg = 0; seg < 2; seg++) {
    const y0 = 4.5 + seg * 8.0;
    const y1 = y0 + 8.0;
    addCylinderBetween(
      g,
      new THREE.Vector3(atriumLeft + 0.4, y0, atriumGlassZ - 0.22),
      new THREE.Vector3(atriumRight - 0.4, y1, atriumGlassZ - 0.22),
      0.09,
      0.09,
      mullionMat,
      6,
      false,
    );
    addCylinderBetween(
      g,
      new THREE.Vector3(atriumRight - 0.4, y0, atriumGlassZ - 0.22),
      new THREE.Vector3(atriumLeft + 0.4, y1, atriumGlassZ - 0.22),
      0.09,
      0.09,
      mullionMat,
      6,
      false,
    );
  }

  // Ground-level glowing cinema lobby (y = 0 .. 4.4)
  addBox(atriumW - 0.2, 4.3, 0.4, atriumCX, 2.15, 9.6, lobbyWarmMat, false);
  // Interior lobby ticket counter & glowing soffit light panels
  addBox(6.8, 1.15, 1.1, atriumCX, 0.58, 10.6, stoneDarkMat, false);
  addBox(atriumW - 1.2, 0.16, 1.6, atriumCX, 4.18, 10.8, lobbyLampMat, false);
  const lobbyPane = new THREE.Mesh(new THREE.PlaneGeometry(atriumW, 4.3), lobbyGlassMat);
  lobbyPane.position.set(atriumCX, 2.15, atriumGlassZ);
  g.add(lobbyPane);
  // Crisp stainless steel cinema entrance double-door portal & projecting canopy
  addBox(5.2, 0.26, 0.45, atriumCX, 3.15, atriumGlassZ + 0.16, chromeMat, false);
  addBox(0.22, 3.15, 0.45, atriumCX - 2.6, 1.57, atriumGlassZ + 0.16, chromeMat, false);
  addBox(0.22, 3.15, 0.45, atriumCX + 2.6, 1.57, atriumGlassZ + 0.16, chromeMat, false);
  addBox(0.08, 3.1, 0.16, atriumCX, 1.55, atriumGlassZ + 0.12, chromeMat, false);
  addBox(atriumW + 0.6, 0.38, 2.6, atriumCX, 4.45, atriumGlassZ + 1.3, mullionMat);

  // Crimson cinema lobby marquee "诸城影剧院" over the glass entrance doors
  const marquee = createRaisedSignLetters('诸城影剧院', 8.4, 1.35, '#ff3a30', '#ff281e', {
    fontWeight: '900',
    strokeHex: '#590d0a',
  });
  marquee.group.position.set(atriumCX, 5.25, atriumGlassZ + 0.42);
  g.add(marquee.group);
  signMats.push(marquee.mat);

  // Lobby entrance warm glow pool
  const lobbyGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffd58a,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(lobbyGlowMat);
  const lobbyPool = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), lobbyGlowMat);
  lobbyPool.rotation.x = -Math.PI * 0.5;
  lobbyPool.position.set(atriumCX, 0.04, halfD + 1.5);
  g.add(lobbyPool);

  // --- RIGHT RECESSED BAY (x = -3.0 .. +15.0, z = +12.3): Ribbon Window, 5F Wedding Sign & Huge LED Billboard ---
  const rightBayLeft = -3.0;
  const rightBayRight = 15.0;
  const rightBayW = rightBayRight - rightBayLeft; // 18.0m
  const rightBayCX = (rightBayLeft + rightBayRight) * 0.5; // +6.0
  const rightWallZ = 12.25;

  // Stone wall backing in recessed right bay (y = 0 .. 16.4)
  addBox(rightBayW, 16.4, 1.5, rightBayCX, 8.2, rightWallZ - 0.75, stoneMat);

  // Upper recessed blue glass ribbon window (y = 16.4 .. 20.8)
  addBox(rightBayW - 0.2, 4.2, 0.35, rightBayCX, 18.5, rightWallZ - 1.1, interiorLitMat, false);
  const ribbonGlass = new THREE.Mesh(new THREE.PlaneGeometry(rightBayW, 4.35), glassMat);
  ribbonGlass.position.set(rightBayCX, 18.6, rightWallZ - 0.3);
  g.add(ribbonGlass);
  for (let i = 0; i <= 10; i++) {
    mullionTransforms.push({
      pos: [rightBayLeft + (i / 10) * rightBayW, 18.6, rightWallZ - 0.22],
      scale: [0.1, 4.4, 0.18],
    });
  }
  mullionTransforms.push(
    { pos: [rightBayCX, 18.6, rightWallZ - 0.22], scale: [rightBayW, 0.12, 0.18] },
    { pos: [rightBayCX, 16.45, rightWallZ - 0.22], scale: [rightBayW, 0.18, 0.24] },
  );

  // Glowing crimson 3D lettering "遇见婚礼宴会中心 5F" on stone fascia (y = 14.7)
  const weddingSign = createRaisedSignLetters('遇见婚礼宴会中心 5F', 15.6, 1.9, '#ff2d28', '#ff221a', {
    fontWeight: '900',
    strokeHex: '#630b08',
  });
  weddingSign.group.position.set(rightBayCX - 0.2, 14.65, rightWallZ + 0.15);
  g.add(weddingSign.group);
  signMats.push(weddingSign.mat);

  // Huge recessed matte-black outdoor LED billboard screen (13.4m x 6.6m)
  const ledW = 13.4;
  const ledH = 6.6;
  const ledY = 9.0;
  // Dark metallic recessed bezel frame
  addBox(ledW + 0.65, ledH + 0.65, 0.55, rightBayCX + 0.5, ledY, rightWallZ + 0.22, mullionMat);
  const { map: ledMap, emMap: ledEmMap } = createLedBillboardTexture();
  const ledScreenMat = new THREE.MeshStandardMaterial({
    map: ledMap,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: ledEmMap,
    emissiveIntensity: 0.06,
    roughness: 0.58,
    metalness: 0.12,
  });
  signMats.push(ledScreenMat);
  const ledMesh = new THREE.Mesh(new THREE.PlaneGeometry(ledW, ledH), ledScreenMat);
  ledMesh.position.set(rightBayCX + 0.5, ledY, rightWallZ + 0.52);
  g.add(ledMesh);

  // Lower right stone colonnade & warm ground shopfronts (y = 0 .. 5.2)
  addBox(rightBayW - 1.0, 4.6, 0.4, rightBayCX, 2.3, rightWallZ - 0.4, interiorLitMat, false);
  const shopGlass = new THREE.Mesh(new THREE.PlaneGeometry(rightBayW - 1.2, 4.5), lobbyGlassMat);
  shopGlass.position.set(rightBayCX, 2.25, rightWallZ + 0.05);
  g.add(shopGlass);
  for (let i = 0; i < 4; i++) {
    const px = rightBayLeft + 1.8 + i * 4.8;
    addBox(0.75, 5.2, 0.9, px, 2.6, rightWallZ + 0.35, stoneMat);
  }

  // --- ICONIC PORTAL FRAME SIGNAGE (exact match to IMG_20260727_190034.jpg) ---
  // 1. Top stone lintel: glowing golden 3D letters "登阁电竞俱乐部 6F"
  const esportsSign = createRaisedSignLetters('登阁电竞俱乐部 6F', 22.0, 3.0, '#ffdc52', '#ffc629', {
    fontWeight: '900',
    strokeHex: '#8a5d0a',
  });
  esportsSign.group.position.set(-1.5, 22.8, halfD + 0.14);
  g.add(esportsSign.group);
  signMats.push(esportsSign.mat);

  // 2. Top-right stone corner: crimson "6平方教育"
  const eduSign = createRaisedSignLetters('6平方教育', 7.4, 2.1, '#a62628', '#d62e2e', {
    subText: '电话 6077333',
    fontWeight: '900',
  });
  eduSign.group.position.set(19.0, 22.85, halfD + 0.12);
  g.add(eduSign.group);
  signMats.push(eduSign.mat);

  // 3. Left stone pier upper: vertical embossed golden calligraphy "诸城影剧院"
  const vertTheater = createRaisedSignLetters('诸城影剧院', 2.6, 10.6, '#d9ab48', '#f7c84d', {
    vertical: true,
    fontWeight: '900',
    strokeHex: '#694a12',
  });
  vertTheater.group.position.set(-19.25, 16.5, halfD + 0.12);
  g.add(vertTheater.group);
  signMats.push(vertTheater.mat);

  // 4. Left stone pier mid: bright red "6楼招租" signboard
  const rentBoard = createSignboard('6楼招租', '详询 18663689171', 5.0, 2.15, '#c82022', '#ffef85', '#ffdc58');
  rentBoard.position.set(-19.25, 8.8, halfD + 0.22);
  g.add(rentBoard);
  signMats.push(rentBoard.userData.signFrontMat as THREE.MeshStandardMaterial);

  // 5. Left stone pier lower: glowing colorful multi-tenant lightbox column
  const tenantTex = createTenantLightboxTexture();
  const tenantFrontMat = new THREE.MeshStandardMaterial({
    map: tenantTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tenantTex,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  signMats.push(tenantFrontMat);
  const tenantBox = new THREE.Mesh(
    new THREE.BoxGeometry(4.9, 5.2, 0.36),
    [mullionMat, mullionMat, mullionMat, mullionMat, tenantFrontMat, mullionMat],
  );
  tenantBox.position.set(-19.25, 4.4, halfD + 0.2);
  g.add(tenantBox);

  // --- EAST & WEST SIDE FACADES (True 3D recessed window bays + triangular shading fins!) ---
  const sideBayZ = [-9.5, -2.5, 4.5];
  for (const side of [-1, 1]) {
    const sx = side * halfW;
    for (const fy of [10.0, 15.2, 20.2]) {
      // Recessed glazing strip
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.5, 21.0), glassMat);
      strip.position.set(sx - side * 0.12, fy, -2.2);
      g.add(strip);
      // Warm interior back strip
      const backLit = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 20.2), interiorLitMat);
      backLit.position.set(sx - side * 0.38, fy, -2.2);
      g.add(backLit);
      // Stone horizontal sill & lintel ledges
      addBox(0.55, 0.26, 21.6, sx + side * 0.14, fy - 1.32, -2.2, stoneDarkMat, false);
      addBox(0.55, 0.26, 21.6, sx + side * 0.14, fy + 1.32, -2.2, stoneDarkMat, false);
    }
    // Signature angled architectural shading fins seen on the right wall in IMG_20260727_190034.jpg
    for (const sz of sideBayZ) {
      addBox(0.55, 14.5, 0.36, sx + side * 0.16, 15.2, sz, stoneMat, false);
    }
  }

  // Rooftop dark membrane cap, mechanical penthouse & parapet wall
  addBox(W - 1.0, 0.24, D - 1.0, 0, H + 0.12, 0, roofMat, false);
  addBox(18.0, 2.8, 12.0, 4.0, H + 1.4, -5.0, stoneDarkMat);
  addBox(W - 0.6, 0.9, 0.6, 0, H + 0.65, -halfD + 0.4, stoneMat, false);
  addBox(W - 0.6, 0.9, 0.6, 0, H + 0.65, halfD - 0.4, stoneMat, false);
  addBox(0.6, 0.9, D - 0.6, -halfW + 0.4, H + 0.65, 0, stoneMat, false);
  addBox(0.6, 0.9, D - 0.6, halfW - 0.4, H + 0.65, 0, stoneMat, false);

  // Attach instanced curtain-wall mullions
  g.add(buildInstancedMesh(new THREE.BoxGeometry(1, 1, 1), mullionMat, mullionTransforms, false, false));

  return g;
}

// ============================================================================
// 5. 东营银行 (Dongying Bank) — True 3D Modern Grooved White Corner Bank
// ============================================================================

function buildDongyingBank(
  nightWindowMats: THREE.MeshStandardMaterial[],
  warmLightMats: THREE.MeshStandardMaterial[],
  signMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
  glowTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const [lx, lz] = toLocal(-262, 754);
  g.position.set(lx, 0, lz);

  const W = 28;
  const H = 16.5;
  const D = 22;
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  const whiteTex = createStoneGrainTexture('#edece7', '#c8c6be', 10, 6);
  whiteTex.repeat.set(2, 2);
  const whiteMat = new THREE.MeshStandardMaterial({ map: whiteTex, roughness: 0.68, metalness: 0.05 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.72, metalness: 0.15 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2f353c, roughness: 0.35, metalness: 0.75 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xc22b26, roughness: 0.42, metalness: 0.12 });
  const tealGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1d7572,
    roughness: 0.14,
    metalness: 0.14,
    emissive: new THREE.Color(0x144c4d),
    emissiveIntensity: 0.18,
  });
  const sideGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38668a,
    roughness: 0.14,
    metalness: 0.14,
    transparent: true,
    opacity: 0.76,
  });
  const lobbyGlassMat = new THREE.MeshStandardMaterial({
    color: 0x457599,
    roughness: 0.12,
    metalness: 0.12,
    transparent: true,
    opacity: 0.42,
  });

  const officeLitMat = new THREE.MeshStandardMaterial({
    color: 0x5c646e,
    emissive: new THREE.Color(0xffe0a6),
    emissiveIntensity: 0.0,
    roughness: 0.65,
  });
  nightWindowMats.push(officeLitMat);

  const lobbyGlowWallMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d8,
    emissive: new THREE.Color(0xffd788),
    emissiveIntensity: 0.1,
    roughness: 0.4,
  });
  nightWindowMats.push(lobbyGlowWallMat);

  const bankLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: new THREE.Color(0xffd98a),
    emissiveIntensity: 0.25,
    roughness: 0.22,
  });
  warmLightMats.push(bankLightMat);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  // Foundation skirt to -3m
  addBox(W + 0.5, 3.0, D + 0.5, 0, -1.5, 0, grooveMat, false);

  // Main upper body core (full width W, recessed behind front cladding by 1.2m for real teal-bay depth!)
  addBox(W, H, D - 1.2, 0, H * 0.5, -0.6, whiteMat);

  // Front crisp white stone surround framing the deep central teal-green square bay (x = -4.7 .. +4.7, y = 6.2 .. 15.2)
  const bayW = 9.4;
  const bayH = 9.0;
  const bayBot = 6.2;
  const bayTop = bayBot + bayH; // 15.2
  const flankW = (W - bayW) * 0.5; // 9.3m

  // Left & right white front wings (depth 1.25m, flush to z = +halfD)
  addBox(flankW, H - 5.4, 1.25, -halfW + flankW * 0.5, 5.4 + (H - 5.4) * 0.5, halfD - 0.625, whiteMat);
  addBox(flankW, H - 5.4, 1.25, halfW - flankW * 0.5, 5.4 + (H - 5.4) * 0.5, halfD - 0.625, whiteMat);
  // Top white lintel over teal bay (y = 15.2 .. 16.5)
  addBox(bayW + 0.1, H - bayTop, 1.25, 0, bayTop + (H - bayTop) * 0.5, halfD - 0.625, whiteMat);
  // Bottom white sill band between crimson fascia & teal bay (y = 5.4 .. 6.2)
  addBox(W, 0.8, 1.25, 0, 5.8, halfD - 0.625, whiteMat);

  // REAL 3D HORIZONTAL ARCHITECTURAL REVEAL GROOVES wrapping front & sides (ref 在亭子里往北看.jpg!)
  const grooveYs = [6.4, 7.6, 8.8, 10.0, 11.2, 12.4, 13.6, 14.8, 15.9];
  for (const gy of grooveYs) {
    // Front left & right horizontal grooves (skipping central teal bay except top strip)
    if (gy > bayTop) {
      addBox(W + 0.08, 0.11, 0.12, 0, gy, halfD + 0.03, grooveMat, false);
    } else {
      addBox(flankW + 0.04, 0.11, 0.12, -halfW + flankW * 0.5, gy, halfD + 0.03, grooveMat, false);
      addBox(flankW + 0.04, 0.11, 0.12, halfW - flankW * 0.5, gy, halfD + 0.03, grooveMat, false);
    }
    // East & West side horizontal grooves
    addBox(0.12, 0.11, D + 0.06, -halfW - 0.02, gy, 0, grooveMat, false);
    addBox(0.12, 0.11, D + 0.06, halfW + 0.02, gy, 0, grooveMat, false);
  }

  // --- DEEP CENTRAL RECESSED TEAL-GREEN GLASS SQUARE BAY + GOLDEN SWIRL EMBLEM ---
  const tealZ = halfD - 1.12;
  const tealPane = new THREE.Mesh(new THREE.PlaneGeometry(bayW, bayH), tealGlassMat);
  tealPane.position.set(0, bayBot + bayH * 0.5, tealZ);
  g.add(tealPane);
  // Dark bronze frame trim around recessed teal bay
  addBox(bayW + 0.24, 0.22, 0.45, 0, bayBot + 0.1, tealZ + 0.18, darkMetalMat, false);
  addBox(bayW + 0.24, 0.22, 0.45, 0, bayTop - 0.1, tealZ + 0.18, darkMetalMat, false);
  addBox(0.22, bayH, 0.45, -bayW * 0.5 + 0.1, bayBot + bayH * 0.5, tealZ + 0.18, darkMetalMat, false);
  addBox(0.22, bayH, 0.45, bayW * 0.5 - 0.1, bayBot + bayH * 0.5, tealZ + 0.18, darkMetalMat, false);
  // Fine 3D teal curtain-wall mullions
  const bankMullions: InstanceTransform[] = [];
  for (let i = 1; i <= 5; i++) {
    bankMullions.push({
      pos: [-bayW * 0.5 + (i / 6) * bayW, bayBot + bayH * 0.5, tealZ + 0.06],
      scale: [0.08, bayH, 0.12],
    });
  }
  for (let i = 1; i <= 4; i++) {
    bankMullions.push({
      pos: [0, bayBot + (i / 5) * bayH, tealZ + 0.06],
      scale: [bayW, 0.08, 0.12],
    });
  }

  // GLOWING GOLDEN SWIRL DONGYING BANK EMBLEM centered in the teal bay!
  const emblemTex = createDongyingEmblemTexture();
  const emblemMat = new THREE.MeshStandardMaterial({
    map: emblemTex,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.24,
    metalness: 0.65,
    emissive: new THREE.Color(0xffc94d),
    emissiveMap: emblemTex,
    emissiveIntensity: 0.32,
  });
  signMats.push(emblemMat);
  const emblemDisc = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), emblemMat);
  emblemDisc.position.set(0, bayBot + bayH * 0.52, tealZ + 0.26);
  g.add(emblemDisc);
  // 3D sculptural golden torus backing ring behind the swirl emblem
  const goldRingMat = new THREE.MeshStandardMaterial({
    color: 0xf0b840,
    emissive: new THREE.Color(0xffbd38),
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.78,
  });
  warmLightMats.push(goldRingMat);
  const goldTorus = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.09, 10, 28, Math.PI * 1.65), goldRingMat);
  goldTorus.position.set(0, bayBot + bayH * 0.52, tealZ + 0.18);
  goldTorus.rotation.z = 0.65;
  g.add(goldTorus);

  // --- REAL 3D RECESSED SIDE WINDOWS (East & West facades) ---
  for (const side of [-1, 1]) {
    const sx = side * halfW;
    for (const wy of [7.6, 11.2, 14.4]) {
      for (const wz of [-6.0, 0.0, 6.0]) {
        // Projecting dark bronze window surround framing recessed glass
        addBox(0.24, 2.04, 3.84, sx + side * 0.06, wy, wz, darkMetalMat, false);
        // Warm interior office plane behind glass
        const lit = new THREE.Mesh(new THREE.PlaneGeometry(3.48, 1.72), officeLitMat);
        lit.position.set(sx + side * 0.08, wy, wz);
        lit.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        g.add(lit);
        // Reflective glass pane inside dark frame
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.54, 1.78), sideGlassMat);
        pane.position.set(sx + side * 0.14, wy, wz);
        pane.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        g.add(pane);
        // Center mullion
        addBox(0.14, 1.85, 0.08, sx + side * 0.15, wy, wz, darkMetalMat, false);
      }
    }
  }

  // --- GROUND-FLOOR CANTILEVERED CRIMSON "东营银行" FASCIA CANOPY & BANKING HALL ---
  const canopyW = 26.2;
  const canopyH = 1.85;
  const canopyY = 4.65;
  const canopyD = 2.0;
  // Bold crimson cantilevered canopy beam
  addBox(canopyW, canopyH, canopyD, 0, canopyY, halfD + 0.65, crimsonMat);
  // Crisp illuminated white lettering "东 营 银 行" mounted proud on crimson fascia
  const bankTitle = createRaisedSignLetters('东 营 银 行', 14.8, 1.45, '#ffffff', '#fff6e0', {
    fontWeight: '900',
  });
  bankTitle.group.position.set(0.9, canopyY, halfD + 1.66);
  g.add(bankTitle.group);
  signMats.push(bankTitle.mat);
  // Small golden logo disc on left side of crimson fascia (matching 在亭子里往北看.jpg!)
  const fasciaEmblem = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), emblemMat);
  fasciaEmblem.position.set(-7.6, canopyY, halfD + 1.72);
  g.add(fasciaEmblem);

  // Recessed glowing ground banking hall under crimson canopy (y = 0 .. 3.72)
  const hallW = 19.6;
  const hallZ = halfD - 0.85;
  // Ground flanking masonry piers & ATM vestibule
  addBox(4.2, 3.8, 1.6, -halfW + 2.1, 1.9, halfD - 0.8, whiteMat);
  addBox(4.2, 3.8, 1.6, halfW - 2.1, 1.9, halfD - 0.8, whiteMat);
  // Glowing warm banking hall interior & counter
  addBox(hallW, 3.7, 0.4, 0, 1.85, hallZ - 2.2, lobbyGlowWallMat, false);
  addBox(11.0, 1.05, 0.9, 0, 0.52, hallZ - 1.1, whiteMat, false);
  addBox(hallW - 1.0, 0.14, 1.4, 0, 3.62, hallZ - 0.8, bankLightMat, false);
  // Frameless glass banking storefront & automatic stainless double doors
  const hallGlass = new THREE.Mesh(new THREE.PlaneGeometry(hallW, 3.7), lobbyGlassMat);
  hallGlass.position.set(0, 1.85, hallZ);
  g.add(hallGlass);
  for (let i = -3; i <= 3; i++) {
    bankMullions.push({ pos: [i * 2.8, 1.85, hallZ + 0.04], scale: [0.09, 3.7, 0.14] });
  }
  // Entrance granite steps
  addBox(7.2, 0.18, 1.4, 0, 0.09, halfD + 0.2, whiteMat, false);
  addBox(6.4, 0.32, 0.7, 0, 0.16, halfD - 0.25, whiteMat, false);

  // Warm banking entrance ground glow pool
  const bankGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffd58a,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(bankGlowMat);
  const bankPool = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), bankGlowMat);
  bankPool.rotation.x = -Math.PI * 0.5;
  bankPool.position.set(0, 0.04, halfD + 2.4);
  g.add(bankPool);

  // Rooftop parapet trim & slender decorative tubular rooftop railing frame (ref 在亭子里往北看.jpg!)
  addBox(W + 0.3, 0.42, D + 0.3, 0, H + 0.2, 0, darkMetalMat);
  addBox(W - 0.4, 0.09, 0.09, 0, H + 1.15, halfD - 0.2, darkMetalMat, false);
  addBox(W - 0.4, 0.08, 0.08, 0, H + 0.75, halfD - 0.2, darkMetalMat, false);
  for (let i = 0; i <= 10; i++) {
    const px = -halfW + 0.5 + (i / 10) * (W - 1.0);
    addBox(0.08, 0.95, 0.08, px, H + 0.72, halfD - 0.2, darkMetalMat, false);
  }

  g.add(buildInstancedMesh(new THREE.BoxGeometry(1, 1, 1), darkMetalMat, bankMullions, false, false));
  return g;
}

// ============================================================================
// 6. South-West Park Landmarks: Book Kiosk, Taihu Rockery & Stepped Telecom Tower
// ============================================================================

/** Traditional Red-Framed Cultural Book Kiosk (沧湾公园书屋 / 青少年志愿服务站, ref 亭子里往西南角看.jpg) */
function buildCulturalBookKiosk(
  nightWindowMats: THREE.MeshStandardMaterial[],
  warmLightMats: THREE.MeshStandardMaterial[],
  signMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
  glowTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const [lx, lz] = toLocal(-306, 855);
  g.position.set(lx, 0, lz);
  // Face North-East toward Cangwan Lake & Yangyue Pavilion
  g.rotation.y = Math.PI * 0.82;

  const W = 5.4;
  const D = 3.4;
  const wallH = 3.0;

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9b968c, roughness: 0.85 });
  const redWoodMat = new THREE.MeshStandardMaterial({ color: 0x7a1f1c, roughness: 0.52, metalness: 0.08 });
  const darkTileMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.62, metalness: 0.14 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd8e8f0,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.34,
  });
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.72 });

  const kioskRoomMat = new THREE.MeshStandardMaterial({
    color: 0xf7e3b6,
    emissive: new THREE.Color(0xffc96e),
    emissiveIntensity: 0.15,
    roughness: 0.55,
  });
  nightWindowMats.push(kioskRoomMat);

  const kioskBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d4,
    emissive: new THREE.Color(0xffd27a),
    emissiveIntensity: 0.3,
    roughness: 0.2,
  });
  warmLightMats.push(kioskBulbMat);

  // Raised granite plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.26, D + 0.5), plinthMat);
  plinth.position.y = 0.13;
  plinth.receiveShadow = true;
  g.add(plinth);

  const baseY = 0.26;
  // Crimson timber corner & mid columns
  const colPositions: [number, number][] = [
    [-W * 0.5, -D * 0.5],
    [0, -D * 0.5],
    [W * 0.5, -D * 0.5],
    [-W * 0.5, D * 0.5],
    [-W * 0.18, D * 0.5],
    [W * 0.18, D * 0.5],
    [W * 0.5, D * 0.5],
  ];
  for (const [cx, cz] of colPositions) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, wallH, 0.18), redWoodMat);
    col.position.set(cx, baseY + wallH * 0.5, cz);
    col.castShadow = true;
    g.add(col);
  }

  // Lower crimson wainscot skirt (0.85m tall) & upper fascia beam
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.85, D + 0.04), redWoodMat);
  wainscot.position.y = baseY + 0.425;
  g.add(wainscot);

  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.28, 0.54, D + 0.28), redWoodMat);
  beam.position.y = baseY + wallH - 0.24;
  beam.castShadow = true;
  g.add(beam);

  // TRUE 3D Wooden Lattice Window Frames around front, back, and sides!
  const latticeTransforms: InstanceTransform[] = [];
  const winMidY = baseY + 1.65;
  const winH = 1.6;
  // Front & back lattice muntins
  for (const sz of [-D * 0.5, D * 0.5]) {
    for (let i = -5; i <= 5; i++) {
      latticeTransforms.push({ pos: [i * 0.48, winMidY, sz], scale: [0.055, winH, 0.07] });
    }
    for (const ry of [-0.52, 0.0, 0.52]) {
      latticeTransforms.push({ pos: [0, winMidY + ry, sz], scale: [W, 0.055, 0.07] });
    }
  }
  // Left & right lattice muntins
  for (const sx of [-W * 0.5, W * 0.5]) {
    for (let i = -3; i <= 3; i++) {
      latticeTransforms.push({ pos: [sx, winMidY, i * 0.48], scale: [0.07, winH, 0.055] });
    }
    for (const ry of [-0.52, 0.0, 0.52]) {
      latticeTransforms.push({ pos: [sx, winMidY + ry, 0], scale: [0.07, 0.055, D] });
    }
  }
  g.add(buildInstancedMesh(new THREE.BoxGeometry(1, 1, 1), redWoodMat, latticeTransforms, false, false));

  // Glass enclosure & warm glowing interior reading room with 3D wooden bookshelves
  const glassBox = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, winH, D - 0.1), glassMat);
  glassBox.position.y = winMidY;
  g.add(glassBox);

  const innerCore = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, wallH - 0.4, D - 0.7), kioskRoomMat);
  innerCore.position.y = baseY + (wallH - 0.4) * 0.5;
  g.add(innerCore);

  // Visible 3D bookshelf rows inside against rear wall
  for (const sy of [1.1, 1.55, 2.0]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(W - 1.0, 0.07, 0.36), shelfMat);
    shelf.position.set(0, baseY + sy, -D * 0.5 + 0.55);
    g.add(shelf);
  }
  const ceilingLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), kioskBulbMat);
  ceilingLamp.position.set(0, baseY + wallH - 0.56, 0);
  g.add(ceilingLamp);

  // Traditional overhanging upturned Chinese dark-tile hip roof
  const eaveY = baseY + wallH;
  const eaveW = W + 1.55;
  const eaveD = D + 1.45;
  const ridgeW = 2.4;
  const roofH = 1.42;

  const roofPos: number[] = [];
  const roofIdx: number[] = [];
  let rv = 0;
  const addQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
  ) => {
    roofPos.push(...a, ...b, ...c, ...d);
    roofIdx.push(rv, rv + 1, rv + 2, rv, rv + 2, rv + 3);
    rv += 4;
  };
  const addTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
  ) => {
    roofPos.push(...a, ...b, ...c);
    roofIdx.push(rv, rv + 1, rv + 2);
    rv += 3;
  };

  // 4 upturned corners (+0.16m flare) & ridge line
  const cFL: [number, number, number] = [-eaveW * 0.5, eaveY + 0.15, eaveD * 0.5];
  const cFR: [number, number, number] = [eaveW * 0.5, eaveY + 0.15, eaveD * 0.5];
  const cBR: [number, number, number] = [eaveW * 0.5, eaveY + 0.15, -eaveD * 0.5];
  const cBL: [number, number, number] = [-eaveW * 0.5, eaveY + 0.15, -eaveD * 0.5];
  const rL: [number, number, number] = [-ridgeW * 0.5, eaveY + roofH, 0];
  const rR: [number, number, number] = [ridgeW * 0.5, eaveY + roofH, 0];

  // Outward CCW faces
  addQuad(cFL, cFR, rR, rL);
  addQuad(cBR, cBL, rL, rR);
  addTri(cFR, cBR, rR);
  addTri(cBL, cFL, rL);

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
  roofGeo.setIndex(roofIdx);
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, darkTileMat);
  roofMesh.castShadow = true;
  g.add(roofMesh);

  // Decorative dark ridge beam & corner eave ribs
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(ridgeW + 0.35, 0.2, 0.2), darkTileMat);
  ridgeBeam.position.set(0, eaveY + roofH + 0.08, 0);
  g.add(ridgeBeam);
  // Under-eave red soffit ceiling
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(eaveW - 0.3, 0.14, eaveD - 0.3), redWoodMat);
  soffit.position.y = eaveY + 0.04;
  g.add(soffit);

  // Traditional crimson & gold fascia plaque "沧湾公园书屋 · 青少年志愿服务站"
  const kioskSign = createSignboard(
    '沧湾公园书屋',
    '青少年志愿服务站 · VOLUNTEER STATION',
    4.6,
    0.72,
    '#7c1a18',
    '#ffebae',
    '#f2be54',
  );
  kioskSign.position.set(0, baseY + wallH - 0.22, D * 0.5 + 0.16);
  g.add(kioskSign);
  signMats.push(kioskSign.userData.signFrontMat as THREE.MeshStandardMaterial);

  // Cozy ground glow pool
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffcc70,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(glowMat);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 7.0), glowMat);
  pool.rotation.x = -Math.PI * 0.5;
  pool.position.set(0, 0.045, 0.4);
  g.add(pool);

  return g;
}

/** Sculpted Perforated Taihu Scholar's Rockery (太湖石假山, ref 亭子里往西南角看.jpg) */
function buildTaihuRockery(
  warmLightMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
  glowTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const [lx, lz] = toLocal(-296, 858);
  g.position.set(lx, 0, lz);

  const rockTex = createStoneGrainTexture('#d2d0c8', '#898882', 0, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    roughness: 0.86,
    metalness: 0.04,
    // Subtle dark-warm emissive base so warmLightMats night multiplier (~2.4x) creates a natural spotlight wash!
    emissive: new THREE.Color(0x2d261c),
    emissiveIntensity: 0.05,
  });
  warmLightMats.push(rockMat);

  const pedMat = new THREE.MeshStandardMaterial({ color: 0x7c7972, roughness: 0.88 });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.25, 0.34, 14), pedMat);
  ped.position.y = 0.17;
  ped.receiveShadow = true;
  g.add(ped);

  // Multi-lobe perforated Taihu limestone composition (瘦、皱、漏、透 with real arched hollow!)
  const rand = makeRand(88317);
  const lobes: { pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }[] = [
    // Left base pier & right base pier framing a genuine central pass-through arch hollow
    { pos: [-0.85, 0.82, 0.15], scale: [0.82, 0.72, 0.74], rot: [0.3, 0.5, 0.2] },
    { pos: [0.92, 0.78, -0.1], scale: [0.85, 0.68, 0.78], rot: [-0.2, 0.9, -0.3] },
    { pos: [-1.05, 1.55, 0.05], scale: [0.68, 0.74, 0.62], rot: [0.4, 1.2, -0.4] },
    { pos: [0.76, 1.52, -0.18], scale: [0.62, 0.72, 0.65], rot: [-0.5, 0.4, 0.5] },
    // Bridging sculptural arch across top of central hollow
    { pos: [-0.15, 2.12, 0.0], scale: [1.18, 0.56, 0.68], rot: [0.2, -0.3, 0.18] },
    // Dramatic jutting Taihu right "wing" overhang (distinct silhouette in 亭子里往西南角看.jpg!)
    { pos: [0.68, 2.28, 0.18], scale: [0.92, 0.48, 0.58], rot: [0.1, 0.6, -0.35] },
    { pos: [1.22, 2.02, 0.12], scale: [0.56, 0.34, 0.44], rot: [0.3, 0.2, -0.6] },
    // Upper craggy slender crest & secondary perforation
    { pos: [-0.45, 2.82, -0.05], scale: [0.72, 0.66, 0.54], rot: [-0.3, 0.8, 0.25] },
    { pos: [0.12, 3.28, 0.06], scale: [0.64, 0.58, 0.48], rot: [0.4, -0.5, -0.2] },
    { pos: [-0.12, 3.68, -0.02], scale: [0.44, 0.42, 0.36], rot: [0.2, 1.1, 0.3] },
    // Craggy side buttress stones
    { pos: [-1.42, 0.62, -0.38], scale: [0.58, 0.48, 0.52], rot: [0.5, 0.3, 0.7] },
    { pos: [1.45, 0.58, 0.35], scale: [0.54, 0.42, 0.48], rot: [-0.4, 1.4, -0.2] },
    { pos: [0.05, 0.52, -0.62], scale: [0.78, 0.45, 0.46], rot: [0.1, 0.5, 0.1] },
  ];

  const baseGeo = new THREE.DodecahedronGeometry(1.0, 1);
  // Subtle organic facet perturbation
  const posAttr = baseGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const n = 0.84 + 0.32 * Math.sin(vx * 3.7 + vy * 2.9) * Math.cos(vz * 4.1);
    const jitter = 0.92 + rand() * 0.16;
    posAttr.setXYZ(i, vx * n * jitter, vy * n * jitter, vz * n * jitter);
  }
  baseGeo.computeVertexNormals();

  for (const lobe of lobes) {
    const m = new THREE.Mesh(baseGeo, rockMat);
    m.position.set(lobe.pos[0], lobe.pos[1], lobe.pos[2]);
    m.scale.set(lobe.scale[0], lobe.scale[1], lobe.scale[2]);
    m.rotation.set(lobe.rot[0], lobe.rot[1], lobe.rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }

  // Dedicated ground uplight spotlight fixture at base
  const spotHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.45, metalness: 0.7 }),
  );
  spotHousing.position.set(0.3, 0.42, 1.55);
  spotHousing.rotation.x = -0.45;
  g.add(spotHousing);

  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: new THREE.Color(0xffe5aa),
    emissiveIntensity: 0.35,
  });
  warmLightMats.push(lensMat);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), lensMat);
  lens.position.set(0.3, 0.52, 1.49);
  lens.rotation.x = -Math.PI * 0.5 - 0.45;
  g.add(lens);

  const rockGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffebb8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(rockGlowMat);
  const rockPool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), rockGlowMat);
  rockPool.rotation.x = -Math.PI * 0.5;
  rockPool.position.set(0, 0.05, 0.5);
  g.add(rockPool);

  return g;
}

/**
 * South-West Stepped Telecom / Office Tower (通信大厦, ref IMG_20250701_181346.jpg)
 * Centered at world (-311, 899), width 19m -> west edge at -320.5 (> -322 Peace St!) & north edge at 891 (> 889!).
 */
function buildTelecomTower(
  nightWindowMats: THREE.MeshStandardMaterial[],
  warmLightMats: THREE.MeshStandardMaterial[],
  signMats: THREE.MeshStandardMaterial[],
): THREE.Group {
  const g = new THREE.Group();
  const [lx, lz] = toLocal(-311, 899);
  g.position.set(lx, 0, lz);

  const stoneTex = createStoneGrainTexture('#cfc4b2', '#9e927f', 8, 8);
  stoneTex.repeat.set(2, 4);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.76, metalness: 0.05 });
  const corniceMat = new THREE.MeshStandardMaterial({ color: 0xb7ab98, roughness: 0.78 });
  const mullionMat = new THREE.MeshStandardMaterial({ color: 0x38434f, roughness: 0.4, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x355c7c,
    roughness: 0.14,
    metalness: 0.55,
    transparent: true,
    opacity: 0.82,
  });
  const silverSpireMat = new THREE.MeshStandardMaterial({
    color: 0xd6dfe8,
    roughness: 0.2,
    metalness: 0.88,
  });

  const officeLitMat = new THREE.MeshStandardMaterial({
    color: 0x4b5663,
    emissive: new THREE.Color(0xffe0a2),
    emissiveIntensity: 0.0,
    roughness: 0.7,
  });
  nightWindowMats.push(officeLitMat);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: new THREE.Color(0xff2818),
    emissiveIntensity: 0.4,
  });
  warmLightMats.push(beaconMat);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  // Foundation skirt to -3m
  addBox(19.6, 3.0, 16.6, 0, -1.5, 0, corniceMat, false);

  // Lower 4-story podium (w=19, d=16, y=0..12)
  addBox(17.8, 12.0, 14.8, 0, 6.0, 0, officeLitMat, false);
  // Glass band wrapping podium
  addBox(18.3, 10.6, 15.3, 0, 6.0, 0, glassMat, false);
  // Projecting vertical stone pilasters & horizontal floor spandrels around podium
  const podPiersX = [-9.0, -5.4, -1.8, 1.8, 5.4, 9.0];
  for (const px of podPiersX) {
    addBox(1.15, 12.2, 0.8, px, 6.1, -7.7, stoneMat);
    addBox(1.15, 12.2, 0.8, px, 6.1, 7.7, stoneMat);
  }
  const podPiersZ = [-7.5, -3.75, 0, 3.75, 7.5];
  for (const pz of podPiersZ) {
    addBox(0.8, 12.2, 1.15, -9.2, 6.1, pz, stoneMat);
    addBox(0.8, 12.2, 1.15, 9.2, 6.1, pz, stoneMat);
  }
  for (const fy of [0.35, 4.2, 8.1, 11.9]) {
    addBox(19.4, 0.68, 16.4, 0, fy, 0, corniceMat);
  }

  // Main Art-Deco vertical-pilaster shaft (w=17, d=14, y=12..31)
  addBox(15.6, 19.0, 12.6, 0, 21.5, 0, officeLitMat, false);
  addBox(16.1, 18.6, 13.1, 0, 21.5, 0, glassMat, false);

  const mullionTransforms: InstanceTransform[] = [];
  // Bold projecting stone piers along North/South & East/West faces creating recessed vertical blue glass bands!
  const shaftPiersX = [-8.1, -5.4, -2.7, 0.0, 2.7, 5.4, 8.1];
  for (const px of shaftPiersX) {
    addBox(1.1, 19.2, 0.82, px, 21.6, -6.7, stoneMat);
    addBox(1.1, 19.2, 0.82, px, 21.6, 6.7, stoneMat);
  }
  const shaftPiersZ = [-6.5, -3.25, 0.0, 3.25, 6.5];
  for (const pz of shaftPiersZ) {
    addBox(0.82, 19.2, 1.1, -8.2, 21.6, pz, stoneMat);
    addBox(0.82, 19.2, 1.1, 8.2, 21.6, pz, stoneMat);
  }

  // Horizontal recessed floor spandrels & cornice accent ledges every floor
  for (let fl = 0; fl < 6; fl++) {
    const fy = 15.0 + fl * 3.1;
    mullionTransforms.push(
      { pos: [0, fy, -6.65], scale: [16.6, 0.42, 0.3] },
      { pos: [0, fy, 6.65], scale: [16.6, 0.42, 0.3] },
      { pos: [-8.15, fy, 0], scale: [0.3, 0.42, 13.6] },
      { pos: [8.15, fy, 0], scale: [0.3, 0.42, 13.6] },
    );
  }
  addBox(17.5, 0.85, 14.5, 0, 31.1, 0, corniceMat);

  // Stepped Art-Deco Crown Tier 1 (w=13.6, d=11.0, y=31..34.8)
  addBox(13.6, 3.8, 11.0, 0, 32.9, 0, stoneMat);
  addBox(14.0, 1.5, 11.4, 0, 32.8, 0, glassMat, false);
  for (const px of [-6.4, -3.2, 0, 3.2, 6.4]) {
    addBox(0.85, 3.9, 0.6, px, 32.95, -5.55, stoneMat, false);
    addBox(0.85, 3.9, 0.6, px, 32.95, 5.55, stoneMat, false);
  }
  addBox(14.2, 0.55, 11.6, 0, 34.85, 0, corniceMat);

  // Crimson rooftop parapet sign "通信大厦" facing North toward Cangwan Lake!
  const towerSign = createRaisedSignLetters('通信大厦', 8.4, 1.7, '#d92622', '#ff342e', {
    fontWeight: '900',
    strokeHex: '#ffffff',
  });
  towerSign.group.position.set(0, 35.8, -5.6);
  towerSign.group.rotation.y = Math.PI;
  g.add(towerSign.group);
  signMats.push(towerSign.mat);

  // Stepped Art-Deco Crown Tier 2 Cupola (w=8.4, d=7.4, y=34.8..38.0)
  addBox(8.4, 3.2, 7.4, 0, 36.4, 0, stoneMat);
  addBox(8.8, 0.5, 7.8, 0, 38.0, 0, corniceMat);

  // Sculpted Silver Rooftop Spire (y = 38.0 .. 46.5m, ref IMG_20250701_181346.jpg!)
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.55, 2.2, 8), silverSpireMat);
  spireBase.position.y = 39.1;
  g.add(spireBase);
  const spireMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.36, 6.6, 10), silverSpireMat);
  spireMast.position.y = 43.2;
  g.add(spireMast);
  // 4 sculpted metallic architectural fin ribs rising along the spire base
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    addCylinderBetween(
      g,
      new THREE.Vector3(Math.cos(a) * 1.45, 38.2, Math.sin(a) * 1.45),
      new THREE.Vector3(Math.cos(a) * 0.24, 42.4, Math.sin(a) * 0.24),
      0.08,
      0.16,
      silverSpireMat,
      6,
      false,
    );
  }
  // 2 concentric decorative silver collar rings
  for (const [ry, rr] of [
    [40.6, 1.05],
    [42.5, 0.62],
  ]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.065, 8, 20), silverSpireMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = ry;
    g.add(ring);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), beaconMat);
  beacon.position.y = 46.55;
  g.add(beacon);

  g.add(buildInstancedMesh(new THREE.BoxGeometry(1, 1, 1), mullionMat, mullionTransforms, false, false));
  return g;
}

// ============================================================================
// 7. Ornate 4-Tier Tubular Chinese Lantern Cluster Lamps (ref 湖西对面街道高楼.jpg)
// ============================================================================

function buildOrnateTubularLamps(
  worldCoords: [number, number][],
  warmLightMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
  glowTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe6e5df, roughness: 0.42, metalness: 0.28 });
  const pedMat = new THREE.MeshStandardMaterial({ color: 0x8d8e8a, roughness: 0.72, metalness: 0.15 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9b7c42, roughness: 0.34, metalness: 0.76 });
  const tubeBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: new THREE.Color(0xffda88),
    emissiveIntensity: 0.24,
    roughness: 0.24,
  });
  warmLightMats.push(tubeBulbMat);

  const lampGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(lampGlowMat);

  // 4 tiered concentric rings of vertical glowing frosted-glass lantern tubes
  const tiers: { y: number; rad: number; count: number; h: number; r: number }[] = [
    { y: 4.55, rad: 0.36, count: 6, h: 0.62, r: 0.052 },
    { y: 5.25, rad: 0.52, count: 8, h: 0.74, r: 0.056 },
    { y: 5.98, rad: 0.42, count: 6, h: 0.66, r: 0.052 },
    { y: 6.62, rad: 0.24, count: 5, h: 0.52, r: 0.046 },
  ];

  const tubeTransforms: InstanceTransform[] = [];
  const capTransforms: InstanceTransform[] = [];
  const armTransforms: InstanceTransform[] = [];

  const pedGeo = new THREE.CylinderGeometry(0.16, 0.25, 0.85, 8);
  const mastGeo = new THREE.CylinderGeometry(0.08, 0.13, 5.9, 10);
  const collarGeo = new THREE.TorusGeometry(0.18, 0.035, 6, 12);
  const poolGeo = new THREE.PlaneGeometry(11.5, 11.5);

  for (const [wx, wz] of worldCoords) {
    const [lx, lz] = toLocal(wx, wz);
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.set(lx, 0.425, lz);
    ped.castShadow = true;
    g.add(ped);

    const mast = new THREE.Mesh(mastGeo, poleMat);
    mast.position.set(lx, 3.8, lz);
    mast.castShadow = true;
    g.add(mast);

    const collar = new THREE.Mesh(collarGeo, bronzeMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(lx, 0.86, lz);
    g.add(collar);

    // 4 tiers of vertical glowing lantern tubes + radial brackets + bronze end-caps
    for (let ti = 0; ti < tiers.length; ti++) {
      const t = tiers[ti];
      for (let i = 0; i < t.count; i++) {
        const a = (i / t.count) * Math.PI * 2 + ti * 0.38;
        const tx = lx + Math.cos(a) * t.rad;
        const tz = lz + Math.sin(a) * t.rad;
        tubeTransforms.push({ pos: [tx, t.y, tz], scale: [t.r, t.h, t.r] });
        capTransforms.push(
          { pos: [tx, t.y + t.h * 0.52, tz], scale: [t.r * 1.18, 0.05, t.r * 1.18] },
          { pos: [tx, t.y - t.h * 0.52, tz], scale: [t.r * 1.18, 0.05, t.r * 1.18] },
        );
        armTransforms.push({
          pos: [lx + Math.cos(a) * t.rad * 0.5, t.y - t.h * 0.36, lz + Math.sin(a) * t.rad * 0.5],
          rot: [0, -a, 0],
          scale: [t.rad, 0.032, 0.032],
        });
      }
    }
    // Crown central vertical tube & bronze spire tip
    tubeTransforms.push({ pos: [lx, 7.12, lz], scale: [0.072, 0.56, 0.072] });
    capTransforms.push({ pos: [lx, 7.46, lz], scale: [0.085, 0.14, 0.085] });

    const pool = new THREE.Mesh(poolGeo, lampGlowMat);
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(lx, 0.045, lz);
    g.add(pool);
  }

  g.add(buildInstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), tubeBulbMat, tubeTransforms, false, false));
  g.add(buildInstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), bronzeMat, capTransforms, false, false));
  g.add(buildInstancedMesh(new THREE.BoxGeometry(1, 1, 1), poleMat, armTransforms, false, false));

  return g;
}

// ============================================================================
// 8. Bionic Illuminated Lotus Sculptures & Natural Floating Lotus Colonies
// ============================================================================

function buildLotusInstallations(
  warmLightMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
  glowTex: THREE.CanvasTexture,
): {
  group: THREE.Group;
  bionicClusters: THREE.Group[];
  naturalColonies: THREE.Group[];
} {
  const g = new THREE.Group();
  const bionicClusters: THREE.Group[] = [];
  const naturalColonies: THREE.Group[] = [];
  const rand = makeRand(60412);

  // Materials for bionic sculpted water-lily installations (ref IMG_20260727_190029.jpg & 在亭子里往北看.jpg)
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x1e4d34, roughness: 0.45, metalness: 0.52 });
  const metalLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2e8c5a,
    roughness: 0.34,
    metalness: 0.38,
    side: THREE.DoubleSide,
  });
  const lotusBudMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: new THREE.Color(0xffe09c),
    emissiveIntensity: 0.3,
    roughness: 0.22,
  });
  warmLightMats.push(lotusBudMat);

  const waterGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffe09c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(waterGlowMat);

  // Sculpted ruffled cupped bionic metal lotus leaf geometry
  const bionicLeafGeo = new THREE.ConeGeometry(0.42, 0.14, 18, 2, true);
  // Invert into an upward-cupped wavy dish
  const lPos = bionicLeafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    const y = lPos.getY(i);
    const z = lPos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const ripple = r > 0.1 ? Math.sin(ang * 7) * 0.045 * (r / 0.42) : 0;
    lPos.setXYZ(i, x, -y + ripple, z);
  }
  bionicLeafGeo.computeVertexNormals();

  // Frosted white glass lotus-bud teardrop geometry
  const budPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.085, 0.04),
    new THREE.Vector2(0.115, 0.11),
    new THREE.Vector2(0.095, 0.19),
    new THREE.Vector2(0.045, 0.25),
    new THREE.Vector2(0.0, 0.285),
  ];
  const budGeo = new THREE.LatheGeometry(budPts, 12);

  // 5 bionic sculpture clusters strictly inside Cangwan Lake (clear of pavilion/bridge!)
  const bionicCenters: [number, number, number][] = [
    [-301.0, 796.0, 9],
    [-285.0, 792.0, 10],
    [-275.0, 798.5, 9],
    [-273.5, 811.5, 8],
    [-302.5, 811.5, 7],
  ];

  for (const [wx, wz, count] of bionicCenters) {
    const [lx, lz] = toLocal(wx, wz);
    const cluster = new THREE.Group();
    cluster.position.set(lx, Y_LAKE_WATER, lz);

    for (let i = 0; i < count; i++) {
      const rad = 0.45 + rand() * 2.4;
      const ang = (i / count) * Math.PI * 2 + rand() * 0.45;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;
      const hAboveWater = 0.58 + rand() * 0.78;
      const leanX = (rand() - 0.5) * 0.16;
      const leanZ = (rand() - 0.5) * 0.16;

      // Slender dark-green metal stem rising from underwater
      addCylinderBetween(
        cluster,
        new THREE.Vector3(sx, -0.85, sz),
        new THREE.Vector3(sx + leanX, hAboveWater, sz + leanZ),
        0.016,
        0.022,
        stemMat,
        6,
        false,
      );

      if (i % 3 === 0) {
        // Warm glowing frosted-glass lotus bud
        const bud = new THREE.Mesh(budGeo, lotusBudMat);
        bud.position.set(sx + leanX, hAboveWater - 0.02, sz + leanZ);
        bud.scale.setScalar(0.9 + rand() * 0.35);
        cluster.add(bud);
      } else {
        // Sculpted ruffled green metal lotus leaf
        const leaf = new THREE.Mesh(bionicLeafGeo, metalLeafMat);
        leaf.position.set(sx + leanX, hAboveWater, sz + leanZ);
        leaf.rotation.set((rand() - 0.5) * 0.32, rand() * Math.PI * 2, (rand() - 0.5) * 0.32);
        leaf.scale.setScalar(0.85 + rand() * 0.55);
        cluster.add(leaf);
      }
    }

    // Soft glowing water reflection ring under each bionic cluster
    const wPool = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), waterGlowMat);
    wPool.rotation.x = -Math.PI * 0.5;
    wPool.position.y = 0.03;
    cluster.add(wPool);

    g.add(cluster);
    bionicClusters.push(cluster);
  }

  // --- Natural Floating Lotus-Pad Colonies with Pink Blossoms (ref IMG_20250701_181513.jpg) ---
  const padDarkMat = new THREE.MeshStandardMaterial({ color: 0x34622d, roughness: 0.72, side: THREE.DoubleSide });
  const padBrightMat = new THREE.MeshStandardMaterial({ color: 0x4b7f39, roughness: 0.68, side: THREE.DoubleSide });
  const pinkPetalMat = new THREE.MeshStandardMaterial({ color: 0xf4a5b8, roughness: 0.5, side: THREE.DoubleSide });
  const stamenMat = new THREE.MeshStandardMaterial({ color: 0xf5cc48, roughness: 0.55 });

  // Notched floating lotus leaf disc (thetaLength < 2*PI creates authentic lotus-leaf cleft!)
  const padGeo = new THREE.CircleGeometry(0.32, 12, 0, Math.PI * 1.88);
  padGeo.rotateX(-Math.PI * 0.5);
  const petalGeo = new THREE.ConeGeometry(0.065, 0.18, 5);

  const colonyCenters: [number, number, number][] = [
    [-279.0, 807.0, 34],
    [-289.0, 801.0, 26],
    [-296.0, 804.5, 22],
    [-295.0, 823.0, 26],
  ];

  for (const [wx, wz, padCount] of colonyCenters) {
    const [lx, lz] = toLocal(wx, wz);
    const colGroup = new THREE.Group();
    colGroup.position.set(lx, Y_LAKE_WATER + 0.025, lz);

    const darkPads: InstanceTransform[] = [];
    const brightPads: InstanceTransform[] = [];

    for (let i = 0; i < padCount; i++) {
      const r = Math.sqrt(rand()) * 2.85;
      const a = rand() * Math.PI * 2;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      const sc = 0.65 + rand() * 0.85;
      const emergent = rand() > 0.72;
      const t: InstanceTransform = {
        pos: [px, emergent ? 0.08 + rand() * 0.16 : rand() * 0.025, pz],
        rot: [emergent ? (rand() - 0.5) * 0.45 : 0, rand() * Math.PI * 2, emergent ? (rand() - 0.5) * 0.45 : 0],
        scale: [sc, 1, sc * (0.9 + rand() * 0.2)],
      };
      if (i % 2 === 0) darkPads.push(t);
      else brightPads.push(t);
    }

    colGroup.add(buildInstancedMesh(padGeo, padDarkMat, darkPads, false, true));
    colGroup.add(buildInstancedMesh(padGeo, padBrightMat, brightPads, false, true));

    // 4-6 delicate multi-petal pink lotus blossoms per colony
    const flowerCount = 4 + Math.floor(rand() * 3);
    for (let f = 0; f < flowerCount; f++) {
      const r = 0.3 + rand() * 1.9;
      const a = rand() * Math.PI * 2;
      const fl = new THREE.Group();
      fl.position.set(Math.cos(a) * r, 0.12 + rand() * 0.14, Math.sin(a) * r);
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), stamenMat);
      fl.add(center);
      for (let p = 0; p < 7; p++) {
        const pa = (p / 7) * Math.PI * 2;
        const pet = new THREE.Mesh(petalGeo, pinkPetalMat);
        pet.position.set(Math.cos(pa) * 0.09, 0.03, Math.sin(pa) * 0.09);
        pet.rotation.set(Math.sin(pa) * 0.55, 0, -Math.cos(pa) * 0.55);
        fl.add(pet);
      }
      colGroup.add(fl);
    }

    g.add(colGroup);
    naturalColonies.push(colGroup);
  }

  return { group: g, bionicClusters, naturalColonies };
}

// ============================================================================
// 9. True Multi-Branch Weeping Willows & Whitewashed Park Deciduous Trees
// ============================================================================

function buildTreesAndWillows(): {
  group: THREE.Group;
  willowFrondPivots: THREE.Group[];
} {
  const g = new THREE.Group();
  const willowFrondPivots: THREE.Group[] = [];
  const rand = makeRand(55901);

  const barkWashTex = createBarkWhitewashTexture();
  const trunkWashMat = new THREE.MeshStandardMaterial({ map: barkWashTex, roughness: 0.9 });
  const branchMat = new THREE.MeshStandardMaterial({ color: 0x4b4135, roughness: 0.92 });
  const pitCurbMat = new THREE.MeshStandardMaterial({ color: 0xb6b0a4, roughness: 0.86 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x433b30, roughness: 0.95 });

  // 3 luminous sunlit botanical foliage tones instanced across all park trees & willows
  const leafDeepMat = new THREE.MeshStandardMaterial({ color: 0x356e38, roughness: 0.82 });
  const leafMidMat = new THREE.MeshStandardMaterial({ color: 0x4f9444, roughness: 0.78 });
  const leafSunMat = new THREE.MeshStandardMaterial({ color: 0x76bc5a, roughness: 0.76 });

  const frondTex = createWillowFrondTexture();
  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex,
    color: 0xc8ebaa,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });

  // Smooth organic multi-lobe foliage puff geometry (crisp smooth shading matching Zhucheng 3D aesthetic!)
  const puffGeo = new THREE.SphereGeometry(1.0, 14, 10);
  const pAttr = puffGeo.attributes.position;
  for (let i = 0; i < pAttr.count; i++) {
    const vx = pAttr.getX(i);
    const vy = pAttr.getY(i);
    const vz = pAttr.getZ(i);
    const wobble = 0.92 + 0.11 * Math.sin(vx * 3.4 + vy * 2.7) * Math.cos(vz * 3.2);
    pAttr.setXYZ(i, vx * wobble, vy * wobble * 0.86, vz * wobble);
  }
  puffGeo.computeVertexNormals();

  // Crossed hanging ribbon geometry for drooping willow frond drapes (origin at TOP y=0 hanging down to y=-1)
  const frondPlaneA = new THREE.PlaneGeometry(0.95, 1.0);
  frondPlaneA.translate(0, -0.5, 0);
  const frondPlaneB = new THREE.PlaneGeometry(0.95, 1.0);
  frondPlaneB.rotateY(Math.PI * 0.5);
  frondPlaneB.translate(0, -0.5, 0);

  const deepPuffs: InstanceTransform[] = [];
  const midPuffs: InstanceTransform[] = [];
  const sunPuffs: InstanceTransform[] = [];

  const pushPuff = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tier: number) => {
    const t: InstanceTransform = {
      pos: [x, y, z],
      rot: [rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5],
      scale: [sx, sy, sz],
    };
    if (tier === 0) deepPuffs.push(t);
    else if (tier === 1) midPuffs.push(t);
    else sunPuffs.push(t);
  };

  // --- A. 5 HERO MULTI-BRANCH WEEPING WILLOWS OVERHANGING SHORELINES & AMPHITHEATERS ---
  const heroWillows: { wx: number; wz: number; leanX: number; leanZ: number; scale: number }[] = [
    // Hero #1: NE Curved Amphitheater Overhang (ref IMG_20260727_190034.jpg & 在亭子里往北看.jpg)
    { wx: -263.6, wz: 791.4, leanX: -1.15, leanZ: 0.95, scale: 1.18 },
    // Hero #2: East Shore Curved Amphitheater Overhang (ref IMG_20260727_190034.jpg right)
    { wx: -257.2, wz: 817.6, leanX: -1.25, leanZ: 0.15, scale: 1.15 },
    // Hero #3: SE Shore Overhang
    { wx: -257.8, wz: 839.2, leanX: -0.95, leanZ: -0.45, scale: 1.05 },
    // Hero #4: South Shore Framing Willow
    { wx: -288.0, wz: 856.2, leanX: 0.25, leanZ: -0.95, scale: 1.02 },
    // Hero #5: NE Woodland Backdrop Willow
    { wx: -248.5, wz: 801.5, leanX: -0.55, leanZ: 0.4, scale: 1.1 },
  ];

  for (const w of heroWillows) {
    const [lx, lz] = toLocal(w.wx, w.wz);
    const sc = w.scale;
    const crownH = 3.2 * sc;

    // Gnarled leaning main trunk with authentic lower lime-whitewash
    const basePt = new THREE.Vector3(lx, 0, lz);
    const forkPt = new THREE.Vector3(lx + w.leanX * 0.65, crownH, lz + w.leanZ * 0.65);
    addCylinderBetween(g, basePt, forkPt, 0.31 * sc, 0.46 * sc, trunkWashMat, 9, true);

    // Subtle root flares
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + rand() * 0.5;
      addCylinderBetween(
        g,
        new THREE.Vector3(lx + Math.cos(ra) * 0.58 * sc, -0.05, lz + Math.sin(ra) * 0.58 * sc),
        new THREE.Vector3(lx + Math.cos(ra) * 0.24 * sc, 0.65 * sc, lz + Math.sin(ra) * 0.24 * sc),
        0.11 * sc,
        0.18 * sc,
        trunkWashMat,
        6,
        false,
      );
    }

    // 5 curving articulated primary boughs + secondary arching limbs
    const boughCount = 5;
    const frondAnchorY = crownH + 4.0 * sc;
    const pivot = new THREE.Group();
    pivot.position.set(forkPt.x, frondAnchorY, forkPt.z);

    const frondATransforms: InstanceTransform[] = [];
    const frondBTransforms: InstanceTransform[] = [];

    for (let b = 0; b < boughCount; b++) {
      const ba = (b / boughCount) * Math.PI * 2 + rand() * 0.35;
      const reach = (2.6 + rand() * 1.2) * sc;
      const midPt = new THREE.Vector3(
        forkPt.x + Math.cos(ba) * reach * 0.55 + w.leanX * 0.25,
        forkPt.y + (2.3 + rand() * 0.7) * sc,
        forkPt.z + Math.sin(ba) * reach * 0.55 + w.leanZ * 0.25,
      );
      const tipPt = new THREE.Vector3(
        forkPt.x + Math.cos(ba) * reach + w.leanX * 0.5,
        forkPt.y + (3.8 + rand() * 1.1) * sc,
        forkPt.z + Math.sin(ba) * reach + w.leanZ * 0.5,
      );
      addCylinderBetween(g, forkPt, midPt, 0.17 * sc, 0.24 * sc, branchMat, 7, true);
      addCylinderBetween(g, midPt, tipPt, 0.08 * sc, 0.16 * sc, branchMat, 6, true);

      // Secondary fork limb
      const sAng = ba + (b % 2 === 0 ? 0.45 : -0.45);
      const secTip = new THREE.Vector3(
        midPt.x + Math.cos(sAng) * reach * 0.65,
        midPt.y + (2.2 + rand() * 0.8) * sc,
        midPt.z + Math.sin(sAng) * reach * 0.65,
      );
      addCylinderBetween(g, midPt, secTip, 0.06 * sc, 0.12 * sc, branchMat, 5, false);

      // Billowing layered crown canopy puffs along bough tips
      pushPuff(tipPt.x, tipPt.y + 0.6 * sc, tipPt.z, 2.2 * sc, 1.9 * sc, 2.1 * sc, 0);
      pushPuff(tipPt.x, tipPt.y + 1.5 * sc, tipPt.z, 1.9 * sc, 1.6 * sc, 1.8 * sc, 1);
      pushPuff(secTip.x, secTip.y + 0.9 * sc, secTip.z, 1.8 * sc, 1.5 * sc, 1.8 * sc, 2);
    }
    // Tall billowing central willow crown dome
    pushPuff(forkPt.x + w.leanX * 0.3, forkPt.y + 5.6 * sc, forkPt.z + w.leanZ * 0.3, 3.0 * sc, 2.6 * sc, 2.9 * sc, 1);
    pushPuff(forkPt.x + w.leanX * 0.2, forkPt.y + 6.9 * sc, forkPt.z + w.leanZ * 0.2, 2.4 * sc, 2.1 * sc, 2.3 * sc, 2);

    // 56 cascading willow-frond curtain drapes hanging around & beneath the crown (near water/steps!)
    const frondCount = 56;
    for (let f = 0; f < frondCount; f++) {
      const fa = (f / frondCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const ringR = (1.6 + rand() * 3.1) * sc;
      const fx = Math.cos(fa) * ringR + w.leanX * 0.35;
      const fz = Math.sin(fa) * ringR + w.leanZ * 0.35;
      const fy = (rand() - 0.25) * 2.1 * sc;
      const drapeLen = (4.6 + rand() * 2.5) * sc;
      const drapeWid = (0.85 + rand() * 0.5) * sc;
      const rotY = rand() * Math.PI;
      const tf: InstanceTransform = {
        pos: [fx, fy, fz],
        rot: [0, rotY, 0],
        scale: [drapeWid, drapeLen, drapeWid],
      };
      frondATransforms.push(tf);
      frondBTransforms.push(tf);
    }

    pivot.add(buildInstancedMesh(frondPlaneA, frondMat, frondATransforms, false, false));
    pivot.add(buildInstancedMesh(frondPlaneB, frondMat, frondBTransforms, false, false));
    g.add(pivot);
    willowFrondPivots.push(pivot);
  }

  // --- B. WHITEWASHED MULTI-BRANCH PARK DECIDUOUS TREES (国槐 / Poplar / Elm) ---
  const deciduousTrees: { wx: number; wz: number; scale: number; pavedPit: boolean }[] = [
    // Landmark North Shore Plaza Trees (ref IMG_20260727_190034.jpg & 在亭子里往北看.jpg)
    { wx: -251.5, wz: 779.5, scale: 1.32, pavedPit: true }, // Tall iconic tree between Bank & Theater
    { wx: -271.5, wz: 779.5, scale: 1.05, pavedPit: true }, // Mid-north shade tree before Dongying Bank
    { wx: -303.5, wz: 775.5, scale: 1.24, pavedPit: true }, // NW plaza tall shade tree
    { wx: -291.5, wz: 766.5, scale: 1.08, pavedPit: true }, // North west lawn edge
    // Hero Umbrella Tree directly over Taihu Scholar's Rockery (ref 亭子里往西南角看.jpg!)
    { wx: -296.8, wz: 861.0, scale: 1.38, pavedPit: false },
    // South Promenade & SW Garden Trees
    { wx: -311.5, wz: 862.5, scale: 1.12, pavedPit: false },
    { wx: -275.5, wz: 864.5, scale: 1.15, pavedPit: false },
    { wx: -261.0, wz: 868.0, scale: 1.22, pavedPit: false },
    // Lush East Park Woodland Grove framing Zhucheng Grand Theater & Cangwan Lake
    { wx: -242.5, wz: 790.5, scale: 1.24, pavedPit: false },
    { wx: -232.0, wz: 798.0, scale: 1.28, pavedPit: false },
    { wx: -219.5, wz: 796.5, scale: 1.18, pavedPit: false },
    { wx: -202.0, wz: 795.0, scale: 1.22, pavedPit: false },
    { wx: -186.0, wz: 796.0, scale: 1.16, pavedPit: false },
    { wx: -245.5, wz: 816.5, scale: 1.26, pavedPit: false },
    { wx: -231.0, wz: 824.0, scale: 1.2, pavedPit: false },
    { wx: -212.5, wz: 822.0, scale: 1.3, pavedPit: false },
    { wx: -190.5, wz: 824.0, scale: 1.18, pavedPit: false },
    { wx: -244.0, wz: 846.5, scale: 1.18, pavedPit: false },
    { wx: -224.0, wz: 852.0, scale: 1.24, pavedPit: false },
    { wx: -198.0, wz: 854.0, scale: 1.2, pavedPit: false },
    { wx: -182.0, wz: 868.0, scale: 1.12, pavedPit: false },
  ];

  const pitOuterGeo = new THREE.BoxGeometry(1.45, 0.14, 1.45);
  const pitSoilGeo = new THREE.BoxGeometry(1.18, 0.16, 1.18);

  for (const dt of deciduousTrees) {
    const [lx, lz] = toLocal(dt.wx, dt.wz);
    const sc = dt.scale;

    if (dt.pavedPit) {
      const curb = new THREE.Mesh(pitOuterGeo, pitCurbMat);
      curb.position.set(lx, 0.07, lz);
      curb.receiveShadow = true;
      g.add(curb);
      const soil = new THREE.Mesh(pitSoilGeo, soilMat);
      soil.position.set(lx, 0.08, lz);
      g.add(soil);
    }

    const trunkH = (3.4 + rand() * 0.9) * sc;
    const basePt = new THREE.Vector3(lx, 0, lz);
    const forkPt = new THREE.Vector3(lx + (rand() - 0.5) * 0.35, trunkH, lz + (rand() - 0.5) * 0.35);
    addCylinderBetween(g, basePt, forkPt, 0.24 * sc, 0.36 * sc, trunkWashMat, 8, true);

    const limbs = 4 + (rand() > 0.5 ? 1 : 0);
    for (let i = 0; i < limbs; i++) {
      const a = (i / limbs) * Math.PI * 2 + rand() * 0.5;
      const spread = (2.1 + rand() * 1.4) * sc;
      const lift = (2.2 + rand() * 1.4) * sc;
      const limbEnd = new THREE.Vector3(
        forkPt.x + Math.cos(a) * spread,
        forkPt.y + lift,
        forkPt.z + Math.sin(a) * spread,
      );
      addCylinderBetween(g, forkPt, limbEnd, 0.09 * sc, 0.19 * sc, branchMat, 6, true);

      // Secondary sub-branch
      const subA = a + (rand() - 0.5) * 1.1;
      const subEnd = new THREE.Vector3(
        limbEnd.x + Math.cos(subA) * 1.2 * sc,
        limbEnd.y + (1.0 + rand() * 0.9) * sc,
        limbEnd.z + Math.sin(subA) * 1.2 * sc,
      );
      addCylinderBetween(g, limbEnd, subEnd, 0.05 * sc, 0.09 * sc, branchMat, 5, false);

      pushPuff(limbEnd.x, limbEnd.y + 0.5 * sc, limbEnd.z, 2.0 * sc, 1.55 * sc, 2.0 * sc, 0);
      pushPuff(subEnd.x, subEnd.y + 0.5 * sc, subEnd.z, 1.75 * sc, 1.4 * sc, 1.75 * sc, i % 2 === 0 ? 1 : 2);
    }
    // Crown center puffs
    pushPuff(forkPt.x, forkPt.y + 3.4 * sc, forkPt.z, 2.5 * sc, 2.1 * sc, 2.5 * sc, 1);
    pushPuff(forkPt.x, forkPt.y + 4.4 * sc, forkPt.z, 2.0 * sc, 1.7 * sc, 2.0 * sc, 2);
  }

  g.add(buildInstancedMesh(puffGeo, leafDeepMat, deepPuffs, true, true));
  g.add(buildInstancedMesh(puffGeo, leafMidMat, midPuffs, true, true));
  g.add(buildInstancedMesh(puffGeo, leafSunMat, sunPuffs, true, true));

  return { group: g, willowFrondPivots };
}

// ============================================================================
// 10. Sleek Stylized Static Parked Sedans, Park Benches & Trimmed Hedges
// ============================================================================

function buildParkedSedans(): THREE.Group {
  const g = new THREE.Group();

  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1d2b38, roughness: 0.12, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8d0d8, roughness: 0.28, metalness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.2, metalness: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xb81e22, roughness: 0.25 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x1f5bb8, roughness: 0.45 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xeeede6, roughness: 0.8 });

  // Sculpted side profile of a modern sedan (extruded cleanly along width!)
  const carShape = new THREE.Shape();
  carShape.moveTo(-2.18, 0.28);
  carShape.lineTo(-2.15, 0.72);
  carShape.lineTo(-1.35, 0.86); // sloped hood
  carShape.lineTo(-0.72, 1.36); // raked windshield
  carShape.lineTo(0.68, 1.38);  // cabin roof
  carShape.lineTo(1.42, 0.92);  // fastback rear window
  carShape.lineTo(2.14, 0.84);  // trunk deck
  carShape.lineTo(2.18, 0.30);
  carShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(carShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.86);

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
  wheelGeo.rotateX(Math.PI * 0.5);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.24, 10);
  rimGeo.rotateX(Math.PI * 0.5);

  const cars: { wx: number; wz: number; rotY: number; color: number }[] = [
    { wx: -297.0, wz: 774.0, rotY: Math.PI * 0.5, color: 0xf0f1f2 },
    { wx: -292.2, wz: 774.0, rotY: Math.PI * 0.5, color: 0x26292e },
    { wx: -287.4, wz: 774.0, rotY: -Math.PI * 0.5, color: 0xc2c8ce },
    { wx: -282.6, wz: 774.0, rotY: Math.PI * 0.5, color: 0xf4f3ef },
    { wx: -277.8, wz: 774.0, rotY: Math.PI * 0.5, color: 0x3b4552 },
    { wx: -266.2, wz: 774.0, rotY: -Math.PI * 0.5, color: 0xeceee8 },
    { wx: -261.4, wz: 774.0, rotY: Math.PI * 0.5, color: 0x2b3e56 },
    { wx: -256.6, wz: 774.0, rotY: Math.PI * 0.5, color: 0x7c828a },
  ];

  // Crisp white painted parking stall divider lines along north plaza parking strip
  for (let i = 0; i <= 10; i++) {
    const sx = -299.4 + i * 4.8;
    const [lx, lz] = toLocal(sx, 774.0);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.2), stripeMat);
    line.rotation.x = -Math.PI * 0.5;
    line.position.set(lx, 0.018, lz);
    g.add(line);
  }

  for (const c of cars) {
    const car = new THREE.Group();
    const [lx, lz] = toLocal(c.wx, c.wz);
    car.position.set(lx, 0, lz);
    car.rotation.y = c.rotY;

    const paintMat = new THREE.MeshStandardMaterial({
      color: c.color,
      roughness: 0.24,
      metalness: 0.48,
    });
    const body = new THREE.Mesh(bodyGeo, paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    car.add(body);

    // Greenhouse tinted cabin glass band
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.46, 1.66), glassMat);
    cabinGlass.position.set(0.02, 1.12, 0);
    car.add(cabinGlass);

    // Headlights, taillight bar, blue Chinese license plates
    for (const side of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.32), headMat);
      hl.position.set(-2.22, 0.62, side);
      car.add(hl);
    }
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.54), tailMat);
    tl.position.set(2.22, 0.68, 0);
    car.add(tl);

    const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.44), plateMat);
    plateF.position.set(-2.23, 0.44, 0);
    const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.44), plateMat);
    plateR.position.set(2.23, 0.48, 0);
    car.add(plateF, plateR);

    // 4 wheels with alloy rims
    for (const wxOff of [-1.34, 1.32]) {
      for (const wzOff of [-0.82, 0.82]) {
        const wMesh = new THREE.Mesh(wheelGeo, tireMat);
        wMesh.position.set(wxOff, 0.32, wzOff);
        const rMesh = new THREE.Mesh(rimGeo, rimMat);
        rMesh.position.set(wxOff, 0.32, wzOff);
        car.add(wMesh, rMesh);
      }
    }

    g.add(car);
  }

  return g;
}

/** Granite park benches & trimmed rounded boxwood hedge planters */
function buildBenchesAndHedges(): THREE.Group {
  const g = new THREE.Group();
  const stoneBenchMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.78 });
  const woodSeatMat = new THREE.MeshStandardMaterial({ color: 0x7e4d2f, roughness: 0.72 });
  const hedgeDarkMat = new THREE.MeshStandardMaterial({ color: 0x376d30, roughness: 0.86 });
  const hedgeMidMat = new THREE.MeshStandardMaterial({ color: 0x4e8b3c, roughness: 0.84 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xa59f93, roughness: 0.85 });

  // Carved granite benches along North, East & South promenades
  const benches: [number, number, number][] = [
    [-296.0, 783.2, 0.08],
    [-280.0, 782.4, 0.06],
    [-255.0, 789.0, -Math.PI * 0.42],
    [-254.0, 809.5, -Math.PI * 0.5],
    [-253.5, 833.5, -Math.PI * 0.56],
    [-283.0, 855.5, Math.PI],
    [-293.0, 853.8, Math.PI * 0.92],
  ];

  const seatGeo = new THREE.BoxGeometry(1.85, 0.12, 0.54);
  const legGeo = new THREE.BoxGeometry(0.18, 0.42, 0.46);
  const backGeo = new THREE.BoxGeometry(1.82, 0.36, 0.08);

  for (const [wx, wz, rotY] of benches) {
    const [lx, lz] = toLocal(wx, wz);
    const b = new THREE.Group();
    b.position.set(lx, 0, lz);
    b.rotation.y = rotY;
    const seat = new THREE.Mesh(seatGeo, woodSeatMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    const back = new THREE.Mesh(backGeo, woodSeatMat);
    back.position.set(0, 0.76, -0.24);
    back.rotation.x = -0.18;
    const legL = new THREE.Mesh(legGeo, stoneBenchMat);
    legL.position.set(-0.68, 0.21, 0);
    const legR = new THREE.Mesh(legGeo, stoneBenchMat);
    legR.position.set(0.68, 0.21, 0);
    b.add(seat, back, legL, legR);
    g.add(b);
  }

  // Trimmed rounded boxwood hedges & spherical topiary shrubs along SW & East gardens (ref 亭子里往西南角看.jpg!)
  const rand = makeRand(22918);
  const hedgeRuns: { x0: number; z0: number; x1: number; z1: number; steps: number }[] = [
    // SW shoreline boxwood hedge behind the blue-chain bollards
    { x0: -302.5, z0: 851.5, x1: -291.0, z1: 854.5, steps: 9 },
    { x0: -286.5, z0: 855.2, x1: -274.5, z1: 852.0, steps: 9 },
    // East garden border hedges
    { x0: -252.0, z0: 799.0, x1: -252.0, z1: 814.0, steps: 10 },
    { x0: -251.5, z0: 829.0, x1: -251.5, z1: 842.0, steps: 9 },
    { x0: -244.0, z0: 786.0, x1: -222.0, z1: 786.0, steps: 12 },
  ];

  const shrubDark: InstanceTransform[] = [];
  const shrubMid: InstanceTransform[] = [];
  const shrubGeo = new THREE.SphereGeometry(0.65, 10, 8);

  for (const run of hedgeRuns) {
    // Low stone planter curb beneath each hedge strip
    const [lx0, lz0] = toLocal(run.x0, run.z0);
    const [lx1, lz1] = toLocal(run.x1, run.z1);
    const len = Math.hypot(lx1 - lx0, lz1 - lz0);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 0.2, 1.15), curbMat);
    curb.position.set((lx0 + lx1) * 0.5, 0.1, (lz0 + lz1) * 0.5);
    curb.rotation.y = -Math.atan2(lz1 - lz0, lx1 - lx0);
    curb.receiveShadow = true;
    g.add(curb);

    for (let i = 0; i <= run.steps; i++) {
      const t = i / run.steps;
      const sx = lx0 + (lx1 - lx0) * t + (rand() - 0.5) * 0.18;
      const sz = lz0 + (lz1 - lz0) * t + (rand() - 0.5) * 0.18;
      const sc = 0.82 + rand() * 0.45;
      const tf: InstanceTransform = {
        pos: [sx, 0.52 * sc, sz],
        rot: [0, rand() * Math.PI * 2, 0],
        scale: [sc * 1.15, sc * 0.82, sc * 1.05],
      };
      if (i % 2 === 0) shrubDark.push(tf);
      else shrubMid.push(tf);
    }
  }

  g.add(buildInstancedMesh(shrubGeo, hedgeDarkMat, shrubDark, true, true));
  g.add(buildInstancedMesh(shrubGeo, hedgeMidMat, shrubMid, true, true));

  return g;
}

// ============================================================================
// 11. Main Export: buildNorthShoreAndLandscape()
// ============================================================================

export function buildNorthShoreAndLandscape(): CangwanModuleBundle {
  const group = new THREE.Group();
  group.name = 'CangwanNorthShoreAndLandscape';

  const nightWindowMats: THREE.MeshStandardMaterial[] = [];
  const warmLightMats: THREE.MeshStandardMaterial[] = [];
  const signMats: THREE.MeshStandardMaterial[] = [];
  const glowPoolMats: THREE.MeshBasicMaterial[] = [];
  const glowTex = createWarmGlowTexture('rgba(255,224,148,0.88)');

  // --- Shared Stone & Landscape Materials ---
  const plazaStoneTex = createStoneGrainTexture('#cdc6b8', '#989182', 8, 8);
  plazaStoneTex.repeat.set(22, 22);
  const plazaMat = new THREE.MeshStandardMaterial({ map: plazaStoneTex, roughness: 0.84, metalness: 0.03 });

  const northPlazaTex = createStoneGrainTexture('#d1cabd', '#9e9788', 6, 6);
  northPlazaTex.repeat.set(16, 8);
  const northPlazaMat = new THREE.MeshStandardMaterial({ map: northPlazaTex, roughness: 0.82, metalness: 0.03 });

  const seawallTex = createStoneGrainTexture('#bdb7aa', '#7b766c', 8, 4);
  seawallTex.repeat.set(1, 1);
  const seawallMat = new THREE.MeshStandardMaterial({ map: seawallTex, roughness: 0.86 });
  const waterlineMat = new THREE.MeshStandardMaterial({ color: 0x676b59, roughness: 0.92 });
  const underwaterWallMat = new THREE.MeshStandardMaterial({ color: 0x3e453b, roughness: 0.95 });
  const copingMat = new THREE.MeshStandardMaterial({ color: 0xd2ccc0, roughness: 0.76 });
  const stepNosingMat = new THREE.MeshStandardMaterial({ color: 0x9c968a, roughness: 0.78 });

  const brickTex = createParkBrickTexture();
  brickTex.repeat.set(10, 14);
  const parkBrickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x539148, roughness: 0.92 });

  // ==========================================================================
  // A. SUNKEN CANGWAN LAKE BASIN, POND BED & REFLECTIVE JADE GLSL WATER (-0.95m / -2.40m)
  // ==========================================================================
  const lakeShape = new THREE.Shape();
  for (let i = 0; i < CANGWAN_LAKE_WORLD.length; i++) {
    const [lx, lz] = toLocal(CANGWAN_LAKE_WORLD[i][0], CANGWAN_LAKE_WORLD[i][1]);
    // Map XZ -> Shape XY via (lx, -lz) so rotateX(-PI/2) produces exact (lx, 0, +lz) with +Y normal!
    if (i === 0) lakeShape.moveTo(lx, -lz);
    else lakeShape.lineTo(lx, -lz);
  }
  lakeShape.closePath();

  // Pond floor extended slightly outward (scale 1.06 around centroid) so zero gap shows under seawall
  const lakeBedGeo = new THREE.ShapeGeometry(lakeShape);
  lakeBedGeo.rotateX(-Math.PI * 0.5);
  const lakeBedMat = new THREE.MeshStandardMaterial({ color: 0x3b4f39, roughness: 0.96 });
  const lakeBed = new THREE.Mesh(lakeBedGeo, lakeBedMat);
  lakeBed.position.y = Y_LAKE_BED;
  lakeBed.scale.set(1.06, 1, 1.06);
  lakeBed.receiveShadow = true;
  group.add(lakeBed);

  // Bespoke Reflective Emerald-Jade GLSL Mirror Water Shader (calibrated to Cangwan Park photos!)
  const lakeWaterUniforms = {
    uTime: { value: 0.0 },
    uWaterDeep: { value: new THREE.Color(0x3a643d) },
    uWaterShallow: { value: new THREE.Color(0x52854d) },
    uSkyHorizon: { value: new THREE.Color(0xbcdcf2) },
    uSkyZenith: { value: new THREE.Color(0x6ea4d4) },
    uFoliageReflect: { value: new THREE.Color(0x365b33) },
    uSunColor: { value: new THREE.Color(0xfff5dc) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
    uNightReflect: { value: 0.0 },
    uReflectStrength: { value: 0.72 },
  };
  const lakeWaterGeo = new THREE.ShapeGeometry(lakeShape);
  lakeWaterGeo.rotateX(-Math.PI * 0.5);
  const lakeWaterMat = new THREE.ShaderMaterial({
    uniforms: lakeWaterUniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      void main() {
        vLocalXZ = position.xz;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uWaterDeep;
      uniform vec3 uWaterShallow;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyZenith;
      uniform vec3 uFoliageReflect;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uNightReflect;
      uniform float uReflectStrength;

      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;

      void main() {
        // Gentle multi-octave breeze ripples across Cangwan Lake surface
        vec2 p = vWorldPos.xz;
        float t = uTime;
        float w1 = sin(p.x * 0.65 + p.y * 0.35 + t * 1.15);
        float w2 = cos(p.x * 0.42 - p.y * 0.78 - t * 0.88);
        float w3 = sin((p.x + p.y) * 1.45 - t * 1.65) * 0.45;
        float w4 = cos((p.x * 1.9 - p.y * 1.3) + t * 1.35) * 0.32;

        vec3 N = normalize(vec3(
          (w1 * 0.018 + w3 * 0.014 + w4 * 0.01),
          1.0,
          (w2 * 0.018 - w3 * 0.012 + w4 * 0.01)
        ));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 0.02);

        // Radial normalized distance from lake center (0 at center, ~1 at seawall)
        float rad = length(vec2(vLocalXZ.x / 26.0, vLocalXZ.y / 33.5));
        float shoreFactor = smoothstep(0.55, 1.05, rad);

        // Rich olive-jade Cangwan pond water body
        vec3 bodyCol = mix(uWaterDeep, uWaterShallow, clamp(0.32 + 0.28 * sin(p.x * 0.14 + p.y * 0.11) + shoreFactor * 0.25, 0.0, 1.0));

        // Reflected sky & surrounding park tree canopy mirror gradient (matching IMG_20260727_190029.jpg!)
        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 1.65, 0.0, 1.0);
        vec3 skyRef = mix(uSkyHorizon, uSkyZenith, skyGrad);
        // Subtle green tree-line mirror band near shoreline & pavilion shadow
        vec3 envRef = mix(skyRef, uFoliageReflect, shoreFactor * 0.56);

        // Soft reflected silhouette of Yangyue Pavilion (local +9.4, +8.9) in the jade water!
        float dPav = length(vLocalXZ - vec2(9.4, 8.9));
        float pavMirror = smoothstep(10.5, 4.0, dPav);
        envRef = mix(envRef, mix(vec3(0.45, 0.28, 0.22), vec3(0.75, 0.52, 0.25), uNightReflect), pavMirror * 0.34);

        // Schlick Fresnel reflection blend
        float fresnel = clamp(0.14 + 0.76 * pow(1.0 - NdotV, 2.8), 0.0, 0.92);
        vec3 col = mix(bodyCol, envRef, fresnel * uReflectStrength);

        // Crisp sunlit ripple sparkles (sunny / dusk)
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 88.0);
        col += uSunColor * spec * (0.48 * (1.0 - uNightReflect * 0.85));

        // Subtle organic night & dusk golden shimmer reflections (Pavilion, Theater, Bank, SINOER, 8 Lamps!)
        if (uNightReflect > 0.01) {
          float orgWave = sin(p.y * 2.1 + p.x * 0.9 + t * 1.9 + w1 * 1.6) * cos(p.x * 1.3 - p.y * 1.5 - t * 1.4);
          float rippleBand = 0.72 + 0.28 * orgWave;
          float gPav = exp(-dot(vLocalXZ - vec2(9.4, 9.5), vLocalXZ - vec2(9.4, 9.5)) / 52.0);
          float gNorth = exp(-pow((vLocalXZ.y + 27.5) / 10.0, 2.0)) * (0.45 + 0.55 * smoothstep(-18.0, 16.0, vLocalXZ.x));
          float gWest = exp(-pow((vLocalXZ.x + 21.5) / 8.5, 2.0)) * exp(-pow((vLocalXZ.y + 3.0) / 21.0, 2.0));
          vec3 warmRef = vec3(0.95, 0.70, 0.36) * (gPav * 0.46 + gNorth * 0.30 + gWest * 0.24) * rippleBand;
          vec3 crimsonRef = vec3(0.92, 0.28, 0.22) * exp(-dot(vLocalXZ - vec2(12.0, -26.0), vLocalXZ - vec2(12.0, -26.0)) / 85.0) * rippleBand;
          col += (warmRef + crimsonRef * 0.36) * uNightReflect;
        }

        // Subtle shoreline water-edge ambient occlusion under granite coping
        col *= mix(1.0, 0.84, smoothstep(0.86, 1.04, rad));

        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
  const lakeWater = new THREE.Mesh(lakeWaterGeo, lakeWaterMat);
  lakeWater.position.y = Y_LAKE_WATER;
  lakeWater.userData.nonCollidable = true;
  group.add(lakeWater);

  // ==========================================================================
  // B. CUTOUT PARK PLAZA GROUND & DISTINCT LANDSCAPE PAVING ZONES (ZERO LAKE INTRUSION!)
  // ==========================================================================
  // Outer park polygon strictly inside x = -318..-165, z = 729..884 (never touching 广场路 z<=728 or 和平街 x<=-322!)
  const outerParkWorld: [number, number][] = [
    [-316.0, 729.0],
    [-168.0, 729.0],
    [-168.0, 883.0],
    [-316.0, 883.0],
    [-316.0, 849.0],
    [-314.2, 835.0],
    [-314.2, 795.0],
    [-316.0, 790.0],
  ];
  const groundShape = new THREE.Shape();
  for (let i = 0; i < outerParkWorld.length; i++) {
    const [lx, lz] = toLocal(outerParkWorld[i][0], outerParkWorld[i][1]);
    if (i === 0) groundShape.moveTo(lx, -lz);
    else groundShape.lineTo(lx, -lz);
  }
  groundShape.closePath();

  // Punch exact Cangwan Lake hole so ZERO ground geometry ever covers water!
  const lakeHole = new THREE.Path();
  for (let i = 0; i < CANGWAN_LAKE_WORLD.length; i++) {
    const [lx, lz] = toLocal(CANGWAN_LAKE_WORLD[i][0], CANGWAN_LAKE_WORLD[i][1]);
    if (i === 0) lakeHole.moveTo(lx, -lz);
    else lakeHole.lineTo(lx, -lz);
  }
  lakeHole.closePath();
  groundShape.holes.push(lakeHole);

  const baseGroundGeo = new THREE.ShapeGeometry(groundShape);
  baseGroundGeo.rotateX(-Math.PI * 0.5);
  // Normalize UV repeat from world meters
  const gUv = baseGroundGeo.attributes.uv;
  for (let i = 0; i < gUv.count; i++) {
    gUv.setXY(i, gUv.getX(i) / 140, gUv.getY(i) / 140);
  }
  const baseGround = new THREE.Mesh(baseGroundGeo, plazaMat);
  // 8mm below Y_WALK so West Boardwalk at Y_WALK=0.00 sits cleanly above without Z-fighting
  baseGround.position.y = Y_WALK - 0.008;
  baseGround.receiveShadow = true;
  group.add(baseGround);

  // North Granite Plaza overlay (strictly north of lake min z=785.28 -> z=729.5..784.5)
  const addFlatPad = (
    w: number,
    d: number,
    wx: number,
    wz: number,
    y: number,
    mat: THREE.Material,
  ) => {
    const [lx, lz] = toLocal(wx, wz);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI * 0.5;
    m.position.set(lx, y, lz);
    m.receiveShadow = true;
    group.add(m);
  };

  addFlatPad(146.0, 55.0, -242.0, 757.0, Y_WALK + 0.002, northPlazaMat);

  // East Park Gardens, Lawns & Terracotta Brick Pathways (strictly east of lake max x=-260.01 -> x=-257..-170)
  addFlatPad(84.0, 92.0, -214.0, 834.0, Y_WALK + 0.004, lawnMat);
  // Winding East Park red-brick pedestrian walkways
  addFlatPad(5.2, 88.0, -252.5, 833.0, Y_WALK + 0.014, parkBrickMat);
  addFlatPad(78.0, 4.4, -212.0, 822.0, Y_WALK + 0.014, parkBrickMat);
  addFlatPad(78.0, 4.4, -212.0, 860.0, Y_WALK + 0.014, parkBrickMat);
  addFlatPad(4.4, 72.0, -222.0, 834.0, Y_WALK + 0.014, parkBrickMat);
  // Circular granite rest plaza in East Park garden
  const [erx, erz] = toLocal(-222.0, 822.0);
  const eastRestPlaza = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.8, 0.06, 24), northPlazaMat);
  eastRestPlaza.position.set(erx, Y_WALK + 0.01, erz);
  eastRestPlaza.receiveShadow = true;
  group.add(eastRestPlaza);

  // South Lakeside Promenade & SW Garden Lawn (strictly south of lake max z=852.6 -> z=854..882)
  addFlatPad(60.0, 26.0, -285.0, 869.0, Y_WALK + 0.004, lawnMat);
  addFlatPad(64.0, 5.2, -285.0, 856.2, Y_WALK + 0.012, parkBrickMat);
  addFlatPad(56.0, 4.2, -286.0, 876.0, Y_WALK + 0.012, parkBrickMat);

  // ==========================================================================
  // C. CURVED 4-STEP GRANITE AMPHITHEATER SHORELINE TERRACES (NE & EAST)
  // ==========================================================================
  const terraceDefs: { wx: number; wz: number; faceAngle: number; skipR: number }[] = [
    // NE Terrace centered on shoreline vertex (-266.85, 795.8), facing SW toward lake center (-286, 819)
    {
      wx: -265.8,
      wz: 796.2,
      faceAngle: Math.atan2(819 - 796.2, -286 - -265.8),
      skipR: 3.15,
    },
    // East Terrace centered on east shoreline edge (-261.8, 821.5), facing West toward lake center
    {
      wx: -261.8,
      wz: 821.5,
      faceAngle: Math.atan2(819 - 821.5, -286 - -261.8),
      skipR: 3.15,
    },
  ];

  for (const td of terraceDefs) {
    group.add(
      buildCurvedAmphitheaterTerrace(
        td.wx,
        td.wz,
        td.faceAngle,
        copingMat,
        stepNosingMat,
        underwaterWallMat,
      ),
    );
  }

  // Authentic red-framed park notice pavilion right behind NE amphitheater (ref IMG_20260727_190034.jpg!)
  {
    const noticeGroup = new THREE.Group();
    const [nlx, nlz] = toLocal(-261.0, 793.4);
    noticeGroup.position.set(nlx, 0, nlz);
    noticeGroup.rotation.y = -0.92;
    const redFrameMat = new THREE.MeshStandardMaterial({ color: 0xb62520, roughness: 0.45, metalness: 0.35 });
    const noticeTex = createParkNoticeTexture();
    const noticeFaceMat = new THREE.MeshStandardMaterial({ map: noticeTex, roughness: 0.42 });
    for (const px of [-1.55, 0, 1.55]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), redFrameMat);
      post.position.set(px, 1.175, 0);
      post.castShadow = true;
      noticeGroup.add(post);
    }
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 0.48), redFrameMat);
    topCap.position.set(0, 2.38, 0);
    noticeGroup.add(topCap);
    for (const bx of [-0.77, 0.77]) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(1.38, 0.96, 0.08),
        [redFrameMat, redFrameMat, redFrameMat, redFrameMat, noticeFaceMat, noticeFaceMat],
      );
      board.position.set(bx, 1.48, 0);
      noticeGroup.add(board);
    }
    group.add(noticeGroup);
  }

  // ==========================================================================
  // D. GRANITE RETAINING SEAWALL, BOLLARDS, CATENARY BLUE CHAINS, WARNING SIGN & LIFEBUOYS
  // ==========================================================================
  const isInsideTerrace = (wx: number, wz: number, extraPad = 0): boolean => {
    for (const td of terraceDefs) {
      if (Math.hypot(wx - td.wx, wz - td.wz) < td.skipR + extraPad) return true;
    }
    return false;
  };
  const isWestBoardwalk = (wx: number, wz: number): boolean => wx < -305.0 && wz > 793.5 && wz < 844.5;
  const isBridgeLanding = (wx: number, wz: number): boolean => wx > -272.0 && wz > 844.0;

  interface BollardNode {
    wx: number;
    wz: number;
    lx: number;
    lz: number;
    nx: number; // outward normal toward land
    nz: number;
  }
  const bollardRuns: BollardNode[][] = [];
  let currentRun: BollardNode[] = [];
  const flushRun = () => {
    if (currentRun.length > 0) {
      bollardRuns.push(currentRun);
      currentRun = [];
    }
  };

  const nVerts = CANGWAN_LAKE_WORLD.length;
  for (let i = 0; i < nVerts; i++) {
    const [ax, az] = CANGWAN_LAKE_WORLD[i];
    const [bx, bz] = CANGWAN_LAKE_WORLD[(i + 1) % nVerts];
    const dx = bx - ax;
    const dz = bz - az;
    const edgeLen = Math.hypot(dx, dz);
    if (edgeLen < 0.25) continue;

    // Outward normal pointing into LAND = normalize(-dz, dx)
    const outX = -dz / edgeLen;
    const outZ = dx / edgeLen;
    const yaw = -Math.atan2(dz, dx);

    // 1. Subdivide seawall masonry into ~1.6m segments for crisp clipping around curved terraces
    const wallSubs = Math.max(1, Math.ceil(edgeLen / 1.6));
    const subLen = edgeLen / wallSubs;
    for (let s = 0; s < wallSubs; s++) {
      const tMid = (s + 0.5) / wallSubs;
      const mx = ax + dx * tMid;
      const mz = az + dz * tMid;
      if (isInsideTerrace(mx, mz, -0.05)) continue;

      const [mlx, mlz] = toLocal(mx, mz);
      const westZone = isWestBoardwalk(mx, mz);
      const wallShift = westZone ? 0.38 : 0.16;

      if (westZone) {
        // Recessed stone retaining bank sitting cleanly under the west cantilevered boardwalk
        const bank = new THREE.Mesh(
          new THREE.BoxGeometry(subLen + 0.08, Math.abs(Y_LAKE_BED - -0.07), 0.44),
          underwaterWallMat,
        );
        bank.position.set(mlx + outX * wallShift, (Y_LAKE_BED + -0.07) * 0.5, mlz + outZ * wallShift);
        bank.rotation.y = yaw;
        group.add(bank);
      } else {
        // Submerged dark masonry footing (-2.40 .. -0.95)
        const subWall = new THREE.Mesh(
          new THREE.BoxGeometry(subLen + 0.08, Math.abs(Y_LAKE_BED - Y_LAKE_WATER), 0.46),
          underwaterWallMat,
        );
        subWall.position.set(mlx + outX * wallShift, (Y_LAKE_BED + Y_LAKE_WATER) * 0.5, mlz + outZ * wallShift);
        subWall.rotation.y = yaw;
        group.add(subWall);

        // Mossy/wet waterline masonry ledge (-0.98 .. -0.72) protruding slightly lakeward
        const wetLedge = new THREE.Mesh(new THREE.BoxGeometry(subLen + 0.08, 0.26, 0.54), waterlineMat);
        wetLedge.position.set(mlx + outX * (wallShift - 0.04), -0.85, mlz + outZ * (wallShift - 0.04));
        wetLedge.rotation.y = yaw;
        group.add(wetLedge);

        // Exposed crisp granite ashlar seawall (-0.72 .. -0.02)
        const upperWall = new THREE.Mesh(new THREE.BoxGeometry(subLen + 0.08, 0.72, 0.44), seawallMat);
        upperWall.position.set(mlx + outX * wallShift, -0.37, mlz + outZ * wallShift);
        upperWall.rotation.y = yaw;
        upperWall.receiveShadow = true;
        group.add(upperWall);

        // Overhanging beveled granite coping curb (-0.02 .. +0.08)
        const coping = new THREE.Mesh(new THREE.BoxGeometry(subLen + 0.1, 0.11, 0.48), copingMat);
        coping.position.set(mlx + outX * (wallShift - 0.05), 0.03, mlz + outZ * (wallShift - 0.05));
        coping.rotation.y = yaw;
        coping.castShadow = true;
        coping.receiveShadow = true;
        group.add(coping);
      }
    }

    // 2. Place two-tone concrete bollards spaced ~3.4m along North, East & South shoreline coping
    const steps = Math.max(1, Math.round(edgeLen / 3.4));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const wx = ax + dx * t + outX * 0.22;
      const wz = az + dz * t + outZ * 0.22;
      if (isWestBoardwalk(wx, wz) || isBridgeLanding(wx, wz) || isInsideTerrace(wx, wz, 0.45)) {
        flushRun();
        continue;
      }
      const [lx, lz] = toLocal(wx, wz);
      // Avoid double bollard too close to previous one across short vertex corners
      if (currentRun.length > 0) {
        const prev = currentRun[currentRun.length - 1];
        if (Math.hypot(lx - prev.lx, lz - prev.lz) < 1.2) continue;
      }
      currentRun.push({ wx, wz, lx, lz, nx: outX, nz: outZ });
    }
  }
  flushRun();

  // Build InstancedMesh layers for all bollards (base collar, lower dark shaft, upper white shaft, terracotta finial!)
  const bollardBaseMat = new THREE.MeshStandardMaterial({ color: 0xb7b2a6, roughness: 0.8 });
  const bollardDarkMat = new THREE.MeshStandardMaterial({ color: 0x62666b, roughness: 0.72 });
  const bollardWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.62 });
  const bollardFinialMat = new THREE.MeshStandardMaterial({ color: 0x7d3f36, roughness: 0.48, metalness: 0.12 });

  const bBases: InstanceTransform[] = [];
  const bDarks: InstanceTransform[] = [];
  const bWhites: InstanceTransform[] = [];
  const bFinials: InstanceTransform[] = [];

  for (const run of bollardRuns) {
    for (const p of run) {
      bBases.push({ pos: [p.lx, 0.12, p.lz] });
      bDarks.push({ pos: [p.lx, 0.30, p.lz] });
      bWhites.push({ pos: [p.lx, 0.68, p.lz] });
      bFinials.push({ pos: [p.lx, 0.96, p.lz] });
    }
  }

  group.add(buildInstancedMesh(new THREE.BoxGeometry(0.22, 0.08, 0.22), bollardBaseMat, bBases, true, true));
  group.add(buildInstancedMesh(new THREE.CylinderGeometry(0.072, 0.084, 0.36, 10), bollardDarkMat, bDarks, true, false));
  group.add(buildInstancedMesh(new THREE.CylinderGeometry(0.058, 0.072, 0.44, 10), bollardWhiteMat, bWhites, true, false));
  group.add(buildInstancedMesh(new THREE.SphereGeometry(0.068, 10, 8), bollardFinialMat, bFinials, true, false));

  // Locate the North Shore bay closest to world (-285, 786) for the framed stainless warning sign
  let warnRunIdx = -1;
  let warnSegIdx = -1;
  let bestWarnDist = Infinity;
  for (let r = 0; r < bollardRuns.length; r++) {
    const run = bollardRuns[r];
    for (let j = 0; j < run.length - 1; j++) {
      const mx = (run[j].wx + run[j + 1].wx) * 0.5;
      const mz = (run[j].wz + run[j + 1].wz) * 0.5;
      const d = Math.hypot(mx - -285.0, mz - 786.4);
      if (d < bestWarnDist) {
        bestWarnDist = d;
        warnRunIdx = r;
        warnSegIdx = j;
      }
    }
  }

  // Build TRUE 3D SAGGING CATENARY DARK-BLUE IRON CHAINS (2 rows: y=0.42m & y=0.78m, droop 0.28m!)
  const blueChainMat = new THREE.MeshStandardMaterial({
    color: 0x265c7a,
    roughness: 0.42,
    metalness: 0.62,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0e6,
    roughness: 0.22,
    metalness: 0.88,
  });

  for (let r = 0; r < bollardRuns.length; r++) {
    const run = bollardRuns[r];
    for (let j = 0; j < run.length - 1; j++) {
      const a = run[j];
      const b = run[j + 1];
      const span = Math.hypot(b.lx - a.lx, b.lz - a.lz);
      if (span > 4.8 || span < 0.6) continue;

      if (r === warnRunIdx && j === warnSegIdx) {
        // Framed Stainless-Steel Warning Sign "水深危险 请勿嬉水" mounted cleanly between two bollards!
        const signGroup = new THREE.Group();
        const mx = (a.lx + b.lx) * 0.5;
        const mz = (a.lz + b.lz) * 0.5;
        signGroup.position.set(mx, 0, mz);
        signGroup.rotation.y = -Math.atan2(b.lz - a.lz, b.lx - a.lx);

        // Twin horizontal stainless rail bars connecting the two bollards
        const railTop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, span, 8), stainlessMat);
        railTop.rotation.z = Math.PI * 0.5;
        railTop.position.y = 0.82;
        const railBot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, span, 8), stainlessMat);
        railBot.rotation.z = Math.PI * 0.5;
        railBot.position.y = 0.34;
        signGroup.add(railTop, railBot);

        // Vertical inner stainless sign frame struts
        for (const sx of [-0.62, 0.62]) {
          const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), stainlessMat);
          vBar.position.set(sx, 0.58, 0);
          signGroup.add(vBar);
        }

        // Double-sided dark-blue metal warning sign plaque
        const warnTex = createWarningSignTexture();
        const warnFaceMat = new THREE.MeshStandardMaterial({ map: warnTex, roughness: 0.4, metalness: 0.18 });
        const plaque = new THREE.Mesh(
          new THREE.BoxGeometry(1.18, 0.62, 0.036),
          [stainlessMat, stainlessMat, stainlessMat, stainlessMat, warnFaceMat, warnFaceMat],
        );
        plaque.position.y = 0.58;
        plaque.castShadow = true;
        signGroup.add(plaque);
        group.add(signGroup);
        continue;
      }

      // Two rows of true 3D catenary sagging dark-blue chains
      for (const yAttach of [0.44, 0.78]) {
        const droop = 0.28 * Math.min(1.0, span / 3.2);
        const pts: THREE.Vector3[] = [];
        const samples = 8;
        for (let s = 0; s <= samples; s++) {
          const u = s / samples;
          const sag = 4 * droop * u * (1 - u);
          pts.push(
            new THREE.Vector3(
              a.lx + (b.lx - a.lx) * u,
              yAttach - sag,
              a.lz + (b.lz - a.lz) * u,
            ),
          );
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const chainGeo = new THREE.TubeGeometry(curve, 12, 0.018, 5, false);
        const chainMesh = new THREE.Mesh(chainGeo, blueChainMat);
        chainMesh.castShadow = false;
        group.add(chainMesh);
      }
    }
  }

  // 2 Bright Orange Lifebuoy Rings mounted on the North Seawall (ref 在亭子里往北看.jpg & IMG_20260727_190034.jpg!)
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf4511e, roughness: 0.36, metalness: 0.05 });
  const reflectWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.14,
    roughness: 0.25,
  });
  const lifebuoyCoords: [number, number][] = [
    [-286.6, 786.62],
    [-277.6, 785.88],
  ];
  const buoyGeo = new THREE.TorusGeometry(0.34, 0.082, 10, 24);
  const cuffGeo = new THREE.TorusGeometry(0.087, 0.016, 6, 12);
  const ropeGeo = new THREE.TorusGeometry(0.41, 0.012, 6, 20);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.85 });

  for (const [bwx, bwz] of lifebuoyCoords) {
    const [blx, blz] = toLocal(bwx, bwz);
    const buoyGroup = new THREE.Group();
    // Hang cleanly against the lake-facing vertical face of the north seawall
    buoyGroup.position.set(blx, -0.34, blz + 0.12);
    buoyGroup.rotation.y = 0.085; // aligned flush with north shoreline angle

    const torus = new THREE.Mesh(buoyGeo, orangeMat);
    torus.castShadow = true;
    buoyGroup.add(torus);

    // 4 crisp white reflective bands tightly wrapped perpendicular to the torus tube at 0, 90, 180, 270 deg
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const cuff = new THREE.Mesh(cuffGeo, reflectWhiteMat);
      cuff.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0);
      const tangent = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).normalize();
      cuff.quaternion.setFromUnitVectors(zAxis, tangent);
      buoyGroup.add(cuff);
    }

    const grabRope = new THREE.Mesh(ropeGeo, ropeMat);
    buoyGroup.add(grabRope);

    // Stainless wall-mount hook from stone coping
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.12), stainlessMat);
    hook.position.set(0, 0.24, -0.06);
    buoyGroup.add(hook);

    group.add(buoyGroup);
  }

  // ==========================================================================
  // E. HERO ARCHITECTURE: ZHUCHENG GRAND THEATER, DONGYING BANK, SW LANDMARKS
  // ==========================================================================
  group.add(buildZhuchengGrandTheater(nightWindowMats, warmLightMats, signMats, glowPoolMats, glowTex));
  group.add(buildDongyingBank(nightWindowMats, warmLightMats, signMats, glowPoolMats, glowTex));
  group.add(buildCulturalBookKiosk(nightWindowMats, warmLightMats, signMats, glowPoolMats, glowTex));
  group.add(buildTaihuRockery(warmLightMats, glowPoolMats, glowTex));
  group.add(buildTelecomTower(nightWindowMats, warmLightMats, signMats));

  // ==========================================================================
  // F. ORNATE 4-TIER TUBULAR LAMPS, BIONIC LOTUS SCULPTURES, WILLOWS, CARS & FURNISHINGS
  // ==========================================================================
  const lampWorldCoords: [number, number][] = [
    [-304.0, 783.2],
    [-286.0, 782.0],
    [-269.0, 781.2],
    [-254.0, 790.0],
    [-254.0, 816.0],
    [-256.0, 842.0],
    [-279.0, 856.2],
    [-301.0, 853.2],
  ];
  group.add(buildOrnateTubularLamps(lampWorldCoords, warmLightMats, glowPoolMats, glowTex));

  const { group: lotusGroup, bionicClusters, naturalColonies } = buildLotusInstallations(
    warmLightMats,
    glowPoolMats,
    glowTex,
  );
  group.add(lotusGroup);

  const { group: treeGroup, willowFrondPivots } = buildTreesAndWillows();
  group.add(treeGroup);

  group.add(buildParkedSedans());
  group.add(buildBenchesAndHedges());

  // ==========================================================================
  // G. PER-FRAME LIVING LANDSCAPE ANIMATION HOOK
  // ==========================================================================
  const updateTime = (elapsedSeconds: number): void => {
    // 1. Bionic illuminated lotus sculpture clusters gentle breeze sway
    for (let i = 0; i < bionicClusters.length; i++) {
      const c = bionicClusters[i];
      c.rotation.z = Math.sin(elapsedSeconds * 1.15 + i * 1.4) * 0.028;
      c.rotation.x = Math.cos(elapsedSeconds * 0.92 + i * 1.9) * 0.022;
    }

    // 2. Natural floating lotus-pad colonies subtle water-ripple bobbing
    for (let i = 0; i < naturalColonies.length; i++) {
      const col = naturalColonies[i];
      col.position.y = Y_LAKE_WATER + 0.025 + Math.sin(elapsedSeconds * 1.4 + i * 1.6) * 0.018;
      col.rotation.y = Math.sin(elapsedSeconds * 0.35 + i * 1.1) * 0.03;
    }

    // 3. Weeping willow cascading frond curtain drapes swaying organically from their crown pivots
    for (let i = 0; i < willowFrondPivots.length; i++) {
      const p = willowFrondPivots[i];
      p.rotation.z = Math.sin(elapsedSeconds * 0.95 + i * 1.25) * 0.032;
      p.rotation.x = Math.cos(elapsedSeconds * 0.78 + i * 1.7) * 0.024;
    }

    // 4. Advance bespoke reflective Cangwan Lake shader ripples
    lakeWaterUniforms.uTime.value = elapsedSeconds;
  };

  const onLightingChange = (preset: LightingPreset): void => {
    if (preset === 'night') {
      lakeWaterUniforms.uWaterDeep.value.setHex(0x0c1b1d);
      lakeWaterUniforms.uWaterShallow.value.setHex(0x162d2b);
      lakeWaterUniforms.uSkyHorizon.value.setHex(0x1a2842);
      lakeWaterUniforms.uSkyZenith.value.setHex(0x0b1224);
      lakeWaterUniforms.uFoliageReflect.value.setHex(0x0f1e15);
      lakeWaterUniforms.uSunColor.value.setHex(0x9ab8e8);
      lakeWaterUniforms.uNightReflect.value = 1.0;
      lakeWaterUniforms.uReflectStrength.value = 0.78;
    } else if (preset === 'dusk') {
      lakeWaterUniforms.uWaterDeep.value.setHex(0x284738);
      lakeWaterUniforms.uWaterShallow.value.setHex(0x3d6346);
      lakeWaterUniforms.uSkyHorizon.value.setHex(0xf0ad72);
      lakeWaterUniforms.uSkyZenith.value.setHex(0x526b96);
      lakeWaterUniforms.uFoliageReflect.value.setHex(0x264129);
      lakeWaterUniforms.uSunColor.value.setHex(0xffc980);
      lakeWaterUniforms.uNightReflect.value = 0.45;
      lakeWaterUniforms.uReflectStrength.value = 0.76;
    } else {
      lakeWaterUniforms.uWaterDeep.value.setHex(0x3a643d);
      lakeWaterUniforms.uWaterShallow.value.setHex(0x54874f);
      lakeWaterUniforms.uSkyHorizon.value.setHex(0xc2e0f6);
      lakeWaterUniforms.uSkyZenith.value.setHex(0x6da4d6);
      lakeWaterUniforms.uFoliageReflect.value.setHex(0x3a6438);
      lakeWaterUniforms.uSunColor.value.setHex(0xfff6de);
      lakeWaterUniforms.uNightReflect.value = 0.0;
      lakeWaterUniforms.uReflectStrength.value = 0.74;
    }
  };

  return {
    group,
    nightWindowMats,
    warmLightMats,
    signMats,
    glowPoolMats,
    updateTime,
    onLightingChange,
  };
}
