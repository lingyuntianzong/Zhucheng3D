import * as THREE from 'three';
import {
  CangwanModuleBundle,
  createStoneGrainTexture,
  createWarmGlowTexture,
  toLocal,
  Y_LAKE_BED,
  Y_WALK,
} from './shared';
import { createSignboard } from '../signage';

// ============================================================================
// Reusable Instancing & Math Helpers (60+ FPS zero-bloat geometry batching)
// ============================================================================

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();

function pushBox(
  list: THREE.Matrix4[],
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  ry = 0,
  rx = 0,
  rz = 0,
): void {
  _pos.set(x, y, z);
  _euler.set(rx, ry, rz);
  _quat.setFromEuler(_euler);
  _scale.set(sx, sy, sz);
  const m = new THREE.Matrix4();
  m.compose(_pos, _quat, _scale);
  list.push(m);
}

function pushCylinder(
  list: THREE.Matrix4[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
): void {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 1e-4) return;
  _pos.addVectors(a, b).multiplyScalar(0.5);
  _quat.setFromUnitVectors(_up, _dir.normalize());
  _scale.set(radius, len, radius);
  const m = new THREE.Matrix4();
  m.compose(_pos, _quat, _scale);
  list.push(m);
}

function addInstanced(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrices: THREE.Matrix4[],
  castShadow = true,
  receiveShadow = true,
): THREE.InstancedMesh | null {
  if (matrices.length === 0) return null;
  const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
  for (let i = 0; i < matrices.length; i++) {
    inst.setMatrixAt(i, matrices[i]);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;
  parent.add(inst);
  return inst;
}

/** Deterministic PRNG for organic apartment night lighting & micro-variation */
function createSeededRand(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ============================================================================
// Procedural Architectural Signage & Micro-Detail Textures (Zero Fake Windows!)
// ============================================================================

/** Embossed metallic-gold S I N O E R classical parapet pediment plaque (ref 湖西对面街道高楼.jpg) */
function createSinoerPedimentTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Warm sandstone ashlar parapet stone backing
  ctx.fillStyle = '#c8b090';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(72,56,38,0.22)';
  ctx.lineWidth = 3;
  for (let gx = 128; gx < w; gx += 128) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  ctx.strokeStyle = '#9f8564';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(255,244,220,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Embossed classical serif "S I N O E R" with sculpted drop shadow & gold gradient
  const text = 'S I N O E R';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 124px "Georgia", "Times New Roman", serif';

  // Deep relief shadow
  ctx.fillStyle = 'rgba(42, 30, 18, 0.58)';
  ctx.fillText(text, w / 2 + 5, h / 2 + 7);

  // Brushed champagne-gold metallic face
  const grad = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.82);
  grad.addColorStop(0, '#fff7dc');
  grad.addColorStop(0.42, '#f0d38c');
  grad.addColorStop(0.7, '#c79c4c');
  grad.addColorStop(1, '#f4df9e');
  ctx.fillStyle = grad;
  ctx.fillText(text, w / 2, h / 2 + 2);
  ctx.strokeStyle = 'rgba(110, 82, 34, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeText(text, w / 2, h / 2 + 2);

  // Emissive map isolates the gold letters & subtle upper grazing wash
  const ec = document.createElement('canvas');
  ec.width = w;
  ec.height = h;
  const ectx = ec.getContext('2d')!;
  const wash = ectx.createLinearGradient(0, h, 0, 0);
  wash.addColorStop(0, '#2a2012');
  wash.addColorStop(0.6, '#140f08');
  wash.addColorStop(1, '#080604');
  ectx.fillStyle = wash;
  ectx.fillRect(0, 0, w, h);
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  ectx.font = '700 124px "Georgia", "Times New Roman", serif';
  ectx.fillStyle = '#ffdf96';
  ectx.fillText(text, w / 2, h / 2 + 2);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

/** Ground-floor classical SINOER entrance crest & gold plaque (ref 湖西对面街道高楼.jpg) */
function createSinoerEntryCrestTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#4c3c2e';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#c8a45c';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.strokeStyle = 'rgba(244,214,142,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  // Heraldic crest medallion above SINOER
  const cx = w * 0.5;
  const cy = 112;
  ctx.strokeStyle = '#e8c474';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d9b15e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 30);
  ctx.lineTo(cx + 24, cy - 10);
  ctx.lineTo(cx + 16, cy + 28);
  ctx.lineTo(cx, cy + 36);
  ctx.lineTo(cx - 16, cy + 28);
  ctx.lineTo(cx - 24, cy - 10);
  ctx.closePath();
  ctx.fill();

  // Gold SINOER serif title + subtle Chinese tagline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 102px "Georgia", "Times New Roman", serif';
  ctx.fillStyle = '#f8e0a2';
  ctx.fillText('SINOER', cx, 232);

  ctx.font = '600 34px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillStyle = '#dfbe78';
  ctx.fillText('希 努 尔 · 诸 城 旗 舰', cx, 320);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Authentic hand-drawn "小鸥吉他" chalkboard easel texture (ref 晚上_湖西边.jpg) */
function createChalkboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext('2d')!;

  // Matte dusty slate blackboard
  ctx.fillStyle = '#202624';
  ctx.fillRect(0, 0, 512, 768);
  const rand = createSeededRand(9021);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = `rgba(225,232,225,${0.015 + rand() * 0.035})`;
    ctx.fillRect(rand() * 512, rand() * 768, 8 + rand() * 24, 3 + rand() * 10);
  }

  // Hand-drawn chalk header box "小鸥"
  ctx.strokeStyle = '#ff98b6';
  ctx.lineWidth = 7;
  ctx.strokeRect(48, 42, 230, 108);
  ctx.font = '700 84px "Microsoft YaHei", "KaiTi", sans-serif';
  ctx.fillStyle = '#ffd5e2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('小 鸥', 162, 98);

  // Cute star & musical note doodles
  ctx.fillStyle = '#ffe57f';
  ctx.font = '700 58px sans-serif';
  ctx.fillText('♪ ♫', 382, 102);

  // Bold "吉他"
  ctx.font = '800 132px "Microsoft YaHei", "KaiTi", sans-serif';
  ctx.fillStyle = '#d4f78d';
  ctx.fillText('吉 他', 256, 260);

  // Wavy chalk divider
  ctx.strokeStyle = '#ff9e7c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = 44; x <= 468; x += 12) {
    const y = 356 + Math.sin(x * 0.06) * 8;
    if (x === 44) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Phone number & class info straight from photo
  ctx.font = '700 54px "Consolas", "Segoe UI", sans-serif';
  ctx.fillStyle = '#9ef3ff';
  ctx.fillText('15589662257', 256, 444);

  ctx.font = '600 44px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#f0f2ec';
  ctx.fillText('(微信同号)', 256, 522);

  ctx.font = '700 48px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffe596';
  ctx.fillText('暑假班 · 常年班', 256, 636);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Crimson Vstation 青年志愿服务站 top fascia texture (ref IMG_20240621_190233.jpg & IMG_20250701_181513.jpg) */
function createVstationFasciaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#b62422';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = '#f7f3ee';
  ctx.fillRect(0, 14, 1024, 6);
  ctx.fillRect(0, 172, 1024, 6);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 76px "Segoe UI", "Microsoft YaHei", sans-serif';
  ctx.fillText('Vstation  青年志愿服务站', 512, 98);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** White volunteer infographic poster panel on Vstation exterior (ref IMG_20240621_190233.jpg) */
function createVstationPosterTexture(variant: 0 | 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f5f4f0';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#c42d28';
  ctx.fillRect(0, 0, 512, 74);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(variant === 0 ? '青春志愿 · 文明诸城' : '沧湾公益便民服务点', 256, 38);

  if (variant === 0) {
    ctx.fillStyle = '#c42d28';
    ctx.font = '800 54px "Segoe UI", sans-serif';
    ctx.fillText('Vstation', 256, 152);
    // Clean stylized volunteer heart-dove emblem
    ctx.fillStyle = '#e04238';
    ctx.beginPath();
    ctx.arc(256, 290, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 64px "Microsoft YaHei", sans-serif';
    ctx.fillText('志', 256, 294);
    ctx.fillStyle = '#333b42';
    ctx.font = '600 28px "Microsoft YaHei", sans-serif';
    ctx.fillText('免费饮水 · 应急医药 · 旅游咨询', 256, 444);
    ctx.fillStyle = '#68717a';
    ctx.font = '500 24px "Microsoft YaHei", sans-serif';
    ctx.fillText('共青团诸城市委 · 青年志愿者协会', 256, 510);
  } else {
    ctx.fillStyle = '#25384a';
    ctx.font = '700 34px "Microsoft YaHei", sans-serif';
    ctx.fillText('志愿服务公示栏', 256, 146);
    ctx.fillStyle = '#e6e8eb';
    ctx.fillRect(42, 196, 428, 128);
    ctx.fillRect(42, 350, 428, 128);
    ctx.fillStyle = '#c42d28';
    ctx.fillRect(42, 196, 14, 128);
    ctx.fillStyle = '#1f64a8';
    ctx.fillRect(42, 350, 14, 128);
    ctx.fillStyle = '#2b333a';
    ctx.textAlign = 'left';
    ctx.font = '600 26px "Microsoft YaHei", sans-serif';
    ctx.fillText('开放时间: 08:30 - 20:30', 76, 244);
    ctx.fillText('便民雨伞 / 充电 / 失物招领', 76, 292);
    ctx.fillText('文明游园 · 爱护沧湾湖生态', 76, 398);
    ctx.fillText('水深危险 · 照顾好老人儿童', 76, 446);
  }

  ctx.strokeStyle = '#d4d0c8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 632);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Neon "漫时光 MM STUDIO" commercial sign texture */
function createMmStudioNeonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 1024, 320);

  // Glowing dual neon border
  ctx.strokeStyle = '#ff6ec7';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 988, 284);
  ctx.strokeStyle = '#68ebff';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, 960, 256);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff5ec2';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffe8f8';
  ctx.font = '800 94px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText('漫 时 光', 512, 124);

  ctx.shadowColor = '#4ce6ff';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#d8faff';
  ctx.font = '700 66px "Segoe UI", "Arial", sans-serif';
  ctx.fillText('M M   S T U D I O', 512, 228);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Dense organic trimmed boxwood foliage micro-texture */
function createBoxwoodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d572c';
  ctx.fillRect(0, 0, 256, 256);
  const rand = createSeededRand(4417);
  const tones = ['#1f4020', '#2b5629', '#3b6d35', '#4b8040', '#244a24'];
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + rand() * 4.5, 1.5 + rand() * 3.5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ============================================================================
// 1. SINOER (希努尔) Grand Neoclassical Arched & Domed Building
//    World center (-390, 794), facing +X toward Peace St & Cangwan Lake
//    Strict clearance: East facade @ x = -376, portico canopy @ -373.2 (clear of -357!)
// ============================================================================

function buildSinoerBuilding(
  nightWindowMats: THREE.MeshStandardMaterial[],
  warmLightMats: THREE.MeshStandardMaterial[],
  signMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'sinoer_neoclassical_building';

  const W = 28.0; // Depth along X (-14 .. +14)
  const D = 50.0; // Width along Z (-25 .. +25)
  const H = 23.5; // Main wall height (6 stories)
  const halfX = W * 0.5; // 14.0
  const halfZ = D * 0.5; // 25.0

  // Materials
  const ashlarTex = createStoneGrainTexture('#d6bf9f', '#9c8364', 4, 4, 512);
  ashlarTex.repeat.set(3, 3);
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: ashlarTex,
    roughness: 0.74,
    metalness: 0.04,
    // Rich warm amber floodlight uplighting channel matching 湖西对面街道高楼.jpg night view!
    emissive: new THREE.Color(0x8c6334),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(sandstoneMat);

  const stoneTrimTex = createStoneGrainTexture('#c8ae8c', '#8e7556', 0, 0, 256);
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    map: stoneTrimTex,
    roughness: 0.7,
    metalness: 0.05,
    emissive: new THREE.Color(0x755228),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(stoneTrimMat);

  const darkGraniteTex = createStoneGrainTexture('#3d3834', '#23201e', 4, 2, 256);
  const darkGraniteMat = new THREE.MeshStandardMaterial({
    map: darkGraniteTex,
    roughness: 0.32,
    metalness: 0.22,
  });

  const forecourtTex = createStoneGrainTexture('#cfc5b6', '#9b9080', 8, 8, 512);
  forecourtTex.repeat.set(4, 9);
  const forecourtMat = new THREE.MeshStandardMaterial({
    map: forecourtTex,
    roughness: 0.84,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3b3026,
    roughness: 0.34,
    metalness: 0.72,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b562,
    roughness: 0.24,
    metalness: 0.86,
  });

  const mullionMat = new THREE.MeshStandardMaterial({
    color: 0x26313c,
    roughness: 0.38,
    metalness: 0.65,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x2b5070,
    roughness: 0.14,
    metalness: 0.16,
    emissive: new THREE.Color(0x132436),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(glassMat);

  const lobbyGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3b6688,
    roughness: 0.12,
    metalness: 0.14,
    transparent: true,
    opacity: 0.36,
  });

  const officeLitWarmMat = new THREE.MeshStandardMaterial({
    color: 0x2b5070,
    roughness: 0.14,
    metalness: 0.14,
    emissive: new THREE.Color(0xebb86b),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(officeLitWarmMat);

  const lobbyWarmWallMat = new THREE.MeshStandardMaterial({
    color: 0xe6d9c2,
    roughness: 0.58,
    emissive: new THREE.Color(0xffd796),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(lobbyWarmWallMat);

  const awningMat = new THREE.MeshStandardMaterial({
    color: 0x6b2226,
    roughness: 0.78,
  });

  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x3c526a,
    roughness: 0.24,
    metalness: 0.24,
    emissive: new THREE.Color(0x1a2838),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(domeMat);

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf0f6fc,
    roughness: 0.12,
    metalness: 0.34,
    emissive: new THREE.Color(0x52687e),
    emissiveIntensity: 0.15,
  });
  nightWindowMats.push(chromeMat);

  const uplightBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: new THREE.Color(0xffc86a),
    emissiveIntensity: 0.16,
    roughness: 0.25,
  });
  warmLightMats.push(uplightBulbMat);

  const warmGrazingMat = new THREE.MeshBasicMaterial({
    map: createWarmGlowTexture('rgba(255,204,118,0.72)'),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  glowPoolMats.push(warmGrazingMat);

  // ---- Foundation Skirt down to -3.0m & Walkable Neoclassical East Entry Apron ----
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 3.05, D + 1.2), darkGraniteMat);
  foundation.position.set(0, -1.525, 0);
  foundation.receiveShadow = true;
  g.add(foundation);

  // Clean sandstone entry forecourt extending from building east facade (+14) out to +28 (world x = -362, safely clear of Peace St -357!)
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.22, D + 4.0), forecourtMat);
  forecourt.position.set(halfX + 7.25, -0.1, 0);
  forecourt.receiveShadow = true;
  g.add(forecourt);

  // ---- Structural Rear/Interior Solid Core (recessed behind east curtain wall & side window recesses!) ----
  // Upper core (y = 5.2 .. 23.5) spans X = -13.1 .. +12.5, Z = -24.1 .. +24.1
  const upperCore = new THREE.Mesh(
    new THREE.BoxGeometry(W - 2.4, H - 5.2, D - 1.8),
    sandstoneMat,
  );
  upperCore.position.set(-0.3, 5.2 + (H - 5.2) * 0.5, 0);
  upperCore.castShadow = true;
  upperCore.receiveShadow = true;
  g.add(upperCore);

  // Ground-floor recessed structural block (leaving a real 2.6m deep walkable east colonnade & deeper central lobby!)
  // South & North ground wings: X = -13.6 .. +11.4, Z in [-24.6 .. -5.2] & [+5.2 .. +24.6]
  for (const side of [-1, 1]) {
    const gw = new THREE.Mesh(new THREE.BoxGeometry(25.0, 5.2, 19.4), stoneTrimMat);
    gw.position.set(-1.1, 2.6, side * 14.9);
    gw.castShadow = true;
    gw.receiveShadow = true;
    g.add(gw);
  }
  // Rear section behind the recessed central lobby (X = -13.6 .. +5.0, Z = -5.4 .. +5.4)
  const lobbyBackBlock = new THREE.Mesh(new THREE.BoxGeometry(18.6, 5.2, 10.8), stoneTrimMat);
  lobbyBackBlock.position.set(-4.3, 2.6, 0);
  lobbyBackBlock.castShadow = true;
  g.add(lobbyBackBlock);

  // Continuous colonnade soffit / belt-course ceiling at y = 5.05 .. 5.55
  const beltCourse = new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, 0.65, D + 0.9), stoneTrimMat);
  beltCourse.position.set(0.15, 5.28, 0);
  beltCourse.castShadow = true;
  beltCourse.receiveShadow = true;
  g.add(beltCourse);

  // ---- EXACT REAL-PHOTO EAST FACADE RHYTHM: 4 Arches + Wide Central 3-Bay + 4 Arches, 10 Fluted Pilasters ----
  const archBayW = 3.275;
  const archR = archBayW * 0.5; // 1.6375m
  const archSpringY = 19.65;
  const archTopY = 21.82;
  const archRecessDepth = 0.96; // 0.96m deep real architectural recess!
  const facadeFrontX = halfX; // +14.0
  const glassPlaneX = facadeFrontX - archRecessDepth; // +13.04

  // Build reusable TRUE-3D ExtrudeGeometry for Roman Arch Spandrel & Molded Archivolt
  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-archR, archSpringY);
  spandrelShape.lineTo(-archR, archTopY);
  spandrelShape.lineTo(archR, archTopY);
  spandrelShape.lineTo(archR, archSpringY);
  spandrelShape.absarc(0, archSpringY, archR, 0, Math.PI, false);
  spandrelShape.closePath();

  const spandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
    depth: archRecessDepth,
    bevelEnabled: false,
    curveSegments: 16,
  });

  const archivoltShape = new THREE.Shape();
  const outerR = archR + 0.17;
  archivoltShape.absarc(0, archSpringY, outerR, 0, Math.PI, false);
  archivoltShape.lineTo(-archR, archSpringY);
  archivoltShape.absarc(0, archSpringY, archR, Math.PI, 0, true);
  archivoltShape.closePath();

  const archivoltGeo = new THREE.ExtrudeGeometry(archivoltShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 16,
  });

  // Exact Z centers of the 8 Roman-arched bays (4 south + 4 north)
  const archBayCentersZ = [
    -21.5625, -17.1875, -12.8125, -8.4375,
    8.4375, 12.8125, 17.1875, 21.5625,
  ];

  // Exact Z centers & widths of the 10 classical pilasters
  const pilasterSpecs: { z: number; w: number }[] = [
    { z: -24.1, w: 1.8 },
    { z: -19.375, w: 1.1 },
    { z: -15.0, w: 1.1 },
    { z: -10.625, w: 1.1 },
    { z: -6.1, w: 1.4 },
    { z: 6.1, w: 1.4 },
    { z: 10.625, w: 1.1 },
    { z: 15.0, w: 1.1 },
    { z: 19.375, w: 1.1 },
    { z: 24.1, w: 1.8 },
  ];

  const keystoneMatrices: THREE.Matrix4[] = [];
  const fluteMatrices: THREE.Matrix4[] = [];
  const pilasterTrimMatrices: THREE.Matrix4[] = [];
  const mullionMatrices: THREE.Matrix4[] = [];
  const officeLitMatrices: THREE.Matrix4[] = [];
  const uplightMatrices: THREE.Matrix4[] = [];

  // Place all 8 real 3D recessed arch spandrels + archivolts + keystones
  for (const bz of archBayCentersZ) {
    const spandrel = new THREE.Mesh(spandrelGeo, sandstoneMat);
    spandrel.rotation.y = Math.PI * 0.5;
    spandrel.position.set(glassPlaneX, 0, bz);
    spandrel.castShadow = true;
    spandrel.receiveShadow = true;
    g.add(spandrel);

    const archivolt = new THREE.Mesh(archivoltGeo, stoneTrimMat);
    archivolt.rotation.y = Math.PI * 0.5;
    archivolt.position.set(facadeFrontX - 0.04, 0, bz);
    archivolt.castShadow = true;
    g.add(archivolt);

    // Classical trapezoidal keystone at arch apex
    pushBox(keystoneMatrices, facadeFrontX + 0.14, archSpringY + archR + 0.08, bz, 0.24, 0.42, 0.34);
  }

  // Grand central 3-bay recessed top header spandrel (between Pilaster 4 & 5, z in [-5.4 .. +5.4])
  const centerHeader = new THREE.Mesh(
    new THREE.BoxGeometry(archRecessDepth + 0.04, 0.72, 10.8),
    sandstoneMat,
  );
  centerHeader.position.set(glassPlaneX + archRecessDepth * 0.5, archTopY - 0.36, 0);
  centerHeader.castShadow = true;
  g.add(centerHeader);

  // Build all 10 tall fluted neoclassical sandstone pilasters + ground-floor colonnade piers
  const pilHeight = archTopY - 5.55; // 16.27m
  for (const p of pilasterSpecs) {
    // Deep pilaster pier bridging from glassPlaneX (-0.1) out to facadeFrontX + 0.24
    const pierDepth = archRecessDepth + 0.32;
    const pilMesh = new THREE.Mesh(new THREE.BoxGeometry(pierDepth, pilHeight, p.w), sandstoneMat);
    pilMesh.position.set(glassPlaneX + pierDepth * 0.5 - 0.08, 5.55 + pilHeight * 0.5, p.z);
    pilMesh.castShadow = true;
    pilMesh.receiveShadow = true;
    g.add(pilMesh);

    // Stepped classical plinth base (bottom) + molded capital (top)
    pushBox(pilasterTrimMatrices, facadeFrontX + 0.12, 5.82, p.z, 0.46, 0.54, p.w + 0.22);
    pushBox(pilasterTrimMatrices, facadeFrontX + 0.1, 6.24, p.z, 0.36, 0.28, p.w + 0.12);
    pushBox(pilasterTrimMatrices, facadeFrontX + 0.12, archTopY - 0.58, p.z, 0.38, 0.24, p.w + 0.14);
    pushBox(pilasterTrimMatrices, facadeFrontX + 0.18, archTopY - 0.26, p.z, 0.52, 0.44, p.w + 0.3);

    // Vertical raised flute ribs creating crisp 3D shadow channels up every pilaster face!
    const fluteCount = p.w > 1.3 ? 4 : 3;
    for (let f = 0; f < fluteCount; f++) {
      const fz = p.z - (p.w * 0.36) + (f / (fluteCount - 1)) * (p.w * 0.72);
      pushBox(fluteMatrices, facadeFrontX + 0.26, 6.45 + (pilHeight - 1.55) * 0.5, fz, 0.08, pilHeight - 1.6, 0.11);
    }

    // Ground-floor supporting classical pier + dark polished granite plinth
    const groundPier = new THREE.Mesh(new THREE.BoxGeometry(1.35, 4.95, p.w + 0.08), stoneTrimMat);
    groundPier.position.set(facadeFrontX - 0.48, 2.48, p.z);
    groundPier.castShadow = true;
    groundPier.receiveShadow = true;
    g.add(groundPier);

    const graniteBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.05, p.w + 0.2), darkGraniteMat);
    graniteBase.position.set(facadeFrontX - 0.48, 0.525, p.z);
    g.add(graniteBase);

    // Architectural warm LED uplight fixture sitting on the belt course grazing each pilaster upward!
    pushBox(uplightMatrices, facadeFrontX + 0.34, 5.66, p.z, 0.16, 0.1, 0.36);

    // Soft additive warm grazing light wash on the pilaster face at night
    const graze = new THREE.Mesh(new THREE.PlaneGeometry(p.w * 1.45, 9.5), warmGrazingMat);
    graze.rotation.y = Math.PI * 0.5;
    graze.position.set(facadeFrontX + 0.33, 10.6, p.z);
    g.add(graze);
  }

  // ---- REAL 3D Dark-Slate Structural Glass Curtain Wall + 3D Floor Spandrels & Mullions ----
  const curtainGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 16.0, D - 3.6), glassMat);
  curtainGlass.position.set(glassPlaneX - 0.1, 5.55 + 8.0, 0);
  g.add(curtainGlass);

  // Horizontal 3D floor-slab spandrels behind the arches & across the central 3-bay
  const upperFloorYs = [8.5, 11.45, 14.4, 17.35, 20.15];
  for (const fy of upperFloorYs) {
    pushBox(mullionMatrices, glassPlaneX + 0.08, fy, 0, 0.24, 0.42, D - 3.6);
  }
  // Intermediate horizontal transom bars
  for (const ty of [7.0, 9.95, 12.9, 15.85, 18.75]) {
    pushBox(mullionMatrices, glassPlaneX + 0.05, ty, 0, 0.14, 0.09, D - 3.6);
  }
  // Vertical 3D mullions inside each of the 8 arched bays (center & quarter mullions)
  for (const bz of archBayCentersZ) {
    pushBox(mullionMatrices, glassPlaneX + 0.06, 13.4, bz, 0.16, 15.6, 0.11);
    pushBox(mullionMatrices, glassPlaneX + 0.05, 13.0, bz - 0.84, 0.12, 14.6, 0.07);
    pushBox(mullionMatrices, glassPlaneX + 0.05, 13.0, bz + 0.84, 0.12, 14.6, 0.07);
  }
  // Central wide 3-bay structural glass curtain wall vertical mullions (2 primary + 4 secondary)
  for (const cz of [-1.8, 1.8]) {
    pushBox(mullionMatrices, glassPlaneX + 0.12, 13.4, cz, 0.28, 15.6, 0.2);
  }
  for (const cz of [-3.6, 0, 3.6]) {
    pushBox(mullionMatrices, glassPlaneX + 0.06, 13.4, cz, 0.14, 15.6, 0.1);
  }

  // Selective subtle warm glowing interior office bays cleanly in front of dark curtain backing & behind 3D mullions (24% lit)
  const sinoerRand = createSeededRand(1888);
  const allBayCols = [...archBayCentersZ, -3.6, 0.0, 3.6];
  for (const bz of allBayCols) {
    const wRoom = Math.abs(bz) < 4.0 ? 3.2 : 2.8;
    for (let fl = 0; fl < 4; fl++) {
      if (sinoerRand() < 0.24) {
        const ry = 6.95 + fl * 2.95;
        pushBox(officeLitMatrices, glassPlaneX + 0.02, ry, bz, 0.06, 2.25, wRoom);
      }
    }
  }

  // ---- Walkable Ground-Floor Grand Entrance Portico, Lobby Interior & Flanking Boutiques ----
  // 2 walkable low granite steps leading from Y_WALK (0.0) to lobby threshold (+0.24)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 11.4), darkGraniteMat);
  step1.position.set(facadeFrontX + 1.15, 0.06, 0);
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 10.6), forecourtMat);
  step2.position.set(facadeFrontX - 0.85, 0.12, 0);
  step2.receiveShadow = true;
  g.add(step1, step2);

  // Pair of grand classical round polished dark-granite portico columns flanking the entrance
  for (const cz of [-3.55, 3.55]) {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.92), darkGraniteMat);
    colBase.position.set(facadeFrontX + 0.25, 0.45, cz);
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.1, 14), darkGraniteMat);
    colShaft.position.set(facadeFrontX + 0.25, 2.68, cz);
    colShaft.castShadow = true;
    const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.92), stoneTrimMat);
    colCap.position.set(facadeFrontX + 0.25, 4.86, cz);
    g.add(colBase, colShaft, colCap);
  }

  // Dark bronze cantilevered entrance canopy projecting east to +16.3 (world x = -373.7)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 9.6), bronzeMat);
  canopy.position.set(facadeFrontX + 1.15, 3.58, 0);
  canopy.castShadow = true;
  g.add(canopy);
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.08, 9.68), brassMat);
  canopyTrim.position.set(facadeFrontX + 1.15, 3.74, 0);
  g.add(canopyTrim);

  // Recessed warm downlights in canopy soffit + entrance ground light pool
  for (const dz of [-3.2, -1.6, 0, 1.6, 3.2]) {
    pushBox(uplightMatrices, facadeFrontX + 1.3, 3.4, dz, 0.22, 0.04, 0.22);
  }
  const entryPool = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 11.5), warmGrazingMat);
  entryPool.rotation.x = -Math.PI * 0.5;
  entryPool.position.set(facadeFrontX + 2.2, 0.03, 0);
  g.add(entryPool);

  // Ground-floor heraldic crest & gold SINOER plaque directly above the canopy (ref 湖西对面街道高楼.jpg!)
  const entryCrestTex = createSinoerEntryCrestTexture();
  const entryPlaqueFrontMat = new THREE.MeshStandardMaterial({
    map: entryCrestTex,
    roughness: 0.38,
    metalness: 0.35,
    emissive: new THREE.Color(0xffe09a),
    emissiveMap: entryCrestTex,
    emissiveIntensity: 0.16,
  });
  signMats.push(entryPlaqueFrontMat);
  const entryPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 2.05, 5.8),
    [entryPlaqueFrontMat, stoneTrimMat, stoneTrimMat, stoneTrimMat, stoneTrimMat, stoneTrimMat],
  );
  entryPlaque.position.set(facadeFrontX + 0.12, 4.92, 0);
  g.add(entryPlaque);

  // Walkable Recessed Lobby Interior (X = +5.1 .. +10.2, visible through glass vestibule doors!)
  const lobbyFloor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.06, 10.2), forecourtMat);
  lobbyFloor.position.set(7.8, 0.25, 0);
  lobbyFloor.receiveShadow = true;
  const lobbyBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.6, 10.2), lobbyWarmWallMat);
  lobbyBackWall.position.set(5.15, 2.54, 0);
  const lobbyCeiling = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 10.2), lobbyWarmWallMat);
  lobbyCeiling.position.set(7.8, 4.86, 0);
  const receptionDesk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.08, 4.2), darkGraniteMat);
  receptionDesk.position.set(6.8, 0.78, 0);
  const receptionTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 4.3), brassMat);
  receptionTop.position.set(6.8, 1.35, 0);
  g.add(lobbyFloor, lobbyBackWall, lobbyCeiling, receptionDesk, receptionTop);

  // Lobby interior downlight discs
  for (const lx of [6.4, 8.6]) {
    for (const lz of [-2.8, 0, 2.8]) {
      pushBox(uplightMatrices, lx, 4.76, lz, 0.32, 0.04, 0.32);
    }
  }

  // Vestibule bronze-framed glass double doors (X = +10.15)
  const vestibuleGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.5, 9.6), lobbyGlassMat);
  vestibuleGlass.position.set(10.15, 2.5, 0);
  g.add(vestibuleGlass);
  // Door jambs, transom & gleaming brass pull handles
  for (const vz of [-4.8, -1.65, 0, 1.65, 4.8]) {
    pushBox(mullionMatrices, 10.2, 2.5, vz, 0.16, 4.55, 0.12);
  }
  pushBox(mullionMatrices, 10.2, 3.05, 0, 0.16, 0.12, 9.6);
  for (const hz of [-0.22, 0.22]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), brassMat);
    handle.position.set(10.34, 1.28, hz);
    g.add(handle);
  }

  // Flanking ground-floor recessed retail bays + burgundy awnings (ref IMG_20250701_181346.jpg!)
  for (const bz of archBayCentersZ) {
    pushBox(officeLitMatrices, 11.48, 2.35, bz, 0.12, 3.9, 3.15);
    pushBox(mullionMatrices, 11.56, 2.35, bz, 0.12, 3.9, 0.09);
    pushBox(mullionMatrices, 11.56, 3.5, bz, 0.12, 0.1, 3.15);

    // Classic sloped burgundy retail awning between ground piers
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 3.15), awningMat);
    awning.position.set(13.15, 3.82, bz);
    awning.rotation.z = -0.36;
    awning.castShadow = true;
    g.add(awning);
  }

  // ---- Stepped Classical Entablature, True 3D Dentil Cornice & Raised Gold SINOER Pediment ----
  const architrave = new THREE.Mesh(new THREE.BoxGeometry(W + 1.0, 0.72, D + 1.0), sandstoneMat);
  architrave.position.set(0.1, H - 1.34, 0);
  const frieze = new THREE.Mesh(new THREE.BoxGeometry(W + 1.15, 0.66, D + 1.15), stoneTrimMat);
  frieze.position.set(0.12, H - 0.65, 0);
  const corona = new THREE.Mesh(new THREE.BoxGeometry(W + 2.0, 0.56, D + 2.0), sandstoneMat);
  corona.position.set(0.28, H + 0.08, 0);
  corona.castShadow = true;
  g.add(architrave, frieze, corona);

  // True 3D Dentil Cornice Blocks (InstancedMesh along East, North, and South cornices!)
  const dentilMatrices: THREE.Matrix4[] = [];
  for (let dz = -halfZ - 0.3; dz <= halfZ + 0.3; dz += 0.62) {
    pushBox(dentilMatrices, halfX + 0.82, H - 0.32, dz, 0.34, 0.32, 0.26);
  }
  for (let dx = -halfX - 0.2; dx <= halfX + 0.6; dx += 0.62) {
    pushBox(dentilMatrices, dx, H - 0.32, -halfZ - 0.72, 0.26, 0.32, 0.34);
    pushBox(dentilMatrices, dx, H - 0.32, halfZ + 0.72, 0.26, 0.32, 0.34);
  }

  // Wing roof parapets (north & south of central pediment)
  for (const side of [-1, 1]) {
    const wingParapet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 17.5), sandstoneMat);
    wingParapet.position.set(halfX + 0.15, H + 1.02, side * 16.4);
    wingParapet.castShadow = true;
    g.add(wingParapet);
  }
  // North, south, west roof parapet walls
  const northParapet = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 1.25, 0.9), sandstoneMat);
  northParapet.position.set(0, H + 0.98, -halfZ - 0.1);
  const southParapet = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 1.25, 0.9), sandstoneMat);
  southParapet.position.set(0, H + 0.98, halfZ + 0.1);
  const westParapet = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.25, D + 0.6), sandstoneMat);
  westParapet.position.set(-halfX - 0.1, H + 0.98, 0);
  g.add(northParapet, southParapet, westParapet);

  // Raised Central Neoclassical Pediment with Sculpted Gold "S I N O E R" Plaque
  const pedBlock = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.65, 15.6), sandstoneMat);
  pedBlock.position.set(halfX + 0.18, H + 2.12, 0);
  pedBlock.castShadow = true;
  const pedCap = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 16.3), stoneTrimMat);
  pedCap.position.set(halfX + 0.24, H + 4.12, 0);
  pedCap.castShadow = true;
  g.add(pedBlock, pedCap);

  const pedTex = createSinoerPedimentTexture();
  const pedFrontMat = new THREE.MeshStandardMaterial({
    map: pedTex.map,
    roughness: 0.42,
    metalness: 0.45,
    emissive: new THREE.Color(0xffe19c),
    emissiveMap: pedTex.emissiveMap,
    emissiveIntensity: 0.18,
  });
  signMats.push(pedFrontMat);
  const pedSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 3.1, 14.4),
    [pedFrontMat, sandstoneMat, sandstoneMat, sandstoneMat, sandstoneMat, sandstoneMat],
  );
  pedSign.position.set(halfX + 1.24, H + 2.15, 0);
  g.add(pedSign);

  // Spotlight fixtures washing the SINOER pediment from below
  for (const sz of [-5.2, -2.6, 0, 2.6, 5.2]) {
    pushBox(uplightMatrices, halfX + 1.1, H + 0.45, sz, 0.24, 0.16, 0.26);
  }

  // ---- Iconic Ribbed 16-Segment Dark Metallic Hemispherical Dome + Chrome Orb & Spire ----
  const domeCenterX = 2.6;
  const domeGroup = new THREE.Group();
  domeGroup.position.set(domeCenterX, H + 0.35, 0);

  // Octagonal / 16-sided stepped stone drum with arched dormer trim accents
  const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(6.15, 6.45, 1.35, 8), stoneTrimMat);
  drumBase.position.y = 0.68;
  const drumUpper = new THREE.Mesh(new THREE.CylinderGeometry(5.68, 5.9, 2.05, 16), sandstoneMat);
  drumUpper.position.y = 2.35;
  const drumCornice = new THREE.Mesh(new THREE.CylinderGeometry(5.98, 5.72, 0.38, 16), stoneTrimMat);
  drumCornice.position.y = 3.52;
  domeGroup.add(drumBase, drumUpper, drumCornice);

  // 8 classical stone dormer frames around the drum
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const dFrame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 1.3), stoneTrimMat);
    dFrame.position.set(Math.cos(a) * 5.75, 2.38, Math.sin(a) * 5.75);
    dFrame.rotation.y = -a;
    domeGroup.add(dFrame);
    const dGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.82), glassMat);
    dGlass.position.set(Math.cos(a) * 5.92, 2.35, Math.sin(a) * 5.92);
    dGlass.rotation.y = -a;
    domeGroup.add(dGlass);
  }

  // 16-segment dark metallic hemispherical dome
  const domeR = 5.55;
  const domeBaseY = 3.62;
  const domeShell = new THREE.Mesh(
    new THREE.SphereGeometry(domeR, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    domeMat,
  );
  domeShell.position.y = domeBaseY;
  domeShell.castShadow = true;
  domeGroup.add(domeShell);

  // 16 real 3D standing-seam meridian ribs curving up the dome!
  const ribGeo = new THREE.TorusGeometry(domeR + 0.04, 0.085, 6, 18, Math.PI * 0.5);
  for (let i = 0; i < 16; i++) {
    const rib = new THREE.Mesh(ribGeo, bronzeMat);
    rib.position.y = domeBaseY;
    rib.rotation.y = (i / 16) * Math.PI * 2;
    domeGroup.add(rib);
  }

  // Molded lantern collar + gleaming chrome sphere + tall slender spire (ref 湖西对面街道高楼.jpg!)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.25, 0.72, 16), bronzeMat);
  collar.position.y = domeBaseY + domeR + 0.1;
  const chromeOrb = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 14), chromeMat);
  chromeOrb.position.y = domeBaseY + domeR + 1.05;
  const spireRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 14), chromeMat);
  spireRing.rotation.x = Math.PI * 0.5;
  spireRing.position.y = domeBaseY + domeR + 1.82;
  const spireShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.18, 4.4, 10), chromeMat);
  spireShaft.position.y = domeBaseY + domeR + 3.85;
  domeGroup.add(collar, chromeOrb, spireRing, spireShaft);
  g.add(domeGroup);

  // ---- REAL 3D Side (North/South) & West Rear Facade Recessed Windows (Zero Flat Boxes!) ----
  const sidePierMatrices: THREE.Matrix4[] = [];
  const sideSillMatrices: THREE.Matrix4[] = [];
  const sideGlassMatrices: THREE.Matrix4[] = [];

  // North (-Z) and South (+Z) walls: 5 recessed window bays × 5 upper floors + ground bays
  const sideColsX = [-9.6, -4.8, 0.0, 4.8, 9.6];
  for (const sideZ of [-1, 1]) {
    const wallZ = sideZ * (halfZ - 0.18);
    // Horizontal belt lines
    for (const fy of [5.3, 8.5, 11.45, 14.4, 17.35, 20.2]) {
      pushBox(sideSillMatrices, 0, fy, sideZ * (halfZ + 0.08), W - 1.2, 0.28, 0.36);
    }
    // Vertical stone pilasters separating the 5 bays
    for (const px of [-12.0, -7.2, -2.4, 2.4, 7.2, 12.0]) {
      pushBox(sidePierMatrices, px, H * 0.5, sideZ * (halfZ - 0.15), 1.35, H - 1.2, 1.05);
    }
    for (const cx of sideColsX) {
      for (let fl = 0; fl < 5; fl++) {
        const wy = 7.0 + fl * 2.95;
        if (sinoerRand() < 0.22) {
          pushBox(officeLitMatrices, cx, wy, wallZ - sideZ * 0.35, 3.15, 2.05, 0.14);
        } else {
          pushBox(sideGlassMatrices, cx, wy, wallZ - sideZ * 0.35, 3.15, 2.05, 0.14);
        }
        pushBox(mullionMatrices, cx, wy, wallZ - sideZ * 0.24, 0.1, 2.05, 0.12);
        pushBox(sideSillMatrices, cx, wy - 1.06, wallZ + sideZ * 0.04, 3.35, 0.16, 0.42);
      }
      // Ground-floor side window bay
      pushBox(officeLitMatrices, cx, 2.55, wallZ - sideZ * 0.35, 3.15, 2.8, 0.14);
      pushBox(mullionMatrices, cx, 2.55, wallZ - sideZ * 0.24, 0.1, 2.8, 0.12);
    }
  }

  // West rear wall (-X): clean 3D recessed window grid (8 columns × 5 upper floors)
  for (let wz = -19.2; wz <= 19.2; wz += 4.8) {
    for (let fl = 0; fl < 5; fl++) {
      const wy = 7.0 + fl * 2.95;
      pushBox(sideGlassMatrices, -halfX + 0.52, wy, wz, 0.14, 1.95, 2.85);
      pushBox(sideSillMatrices, -halfX + 0.14, wy - 1.02, wz, 0.38, 0.16, 3.05);
    }
  }

  // Commit all instanced architectural batches
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  addInstanced(g, unitBox, stoneTrimMat, keystoneMatrices, true, true);
  addInstanced(g, unitBox, sandstoneMat, fluteMatrices, true, false);
  addInstanced(g, unitBox, stoneTrimMat, pilasterTrimMatrices, true, true);
  addInstanced(g, unitBox, stoneTrimMat, dentilMatrices, true, false);
  addInstanced(g, unitBox, mullionMat, mullionMatrices, false, false);
  addInstanced(g, unitBox, officeLitWarmMat, officeLitMatrices, false, false);
  addInstanced(g, unitBox, uplightBulbMat, uplightMatrices, false, false);
  addInstanced(g, unitBox, sandstoneMat, sidePierMatrices, true, true);
  addInstanced(g, unitBox, stoneTrimMat, sideSillMatrices, true, true);
  addInstanced(g, unitBox, glassMat, sideGlassMatrices, false, false);

  return g;
}

// ============================================================================
// 2. 22-Story Articulated Cream-White Residential High-Rise Tower
//    World center (-392, 858), facing +X (ref 湖西对面街道高楼.jpg & IMG_20250701_181346.jpg)
// ============================================================================

function buildResidentialHighRise(
  nightWindowMats: THREE.MeshStandardMaterial[],
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'west_22f_residential_tower';

  const podiumH = 7.2; // 2-story commercial podium
  const numFloors = 20; // 20 residential floors -> 22 total stories!
  const floorH = 2.75; // 55.0m shaft -> roof @ y = 62.2m
  const roofY = podiumH + numFloors * floorH; // 62.2m

  // Materials (true architectural cream concrete, anodized frames, reflective glass, 3 organic night room tones)
  const stuccoTex = createStoneGrainTexture('#e5dfd3', '#c8c0b1', 0, 0, 256);
  stuccoTex.repeat.set(3, 6);
  const creamWallMat = new THREE.MeshStandardMaterial({
    map: stuccoTex,
    roughness: 0.82,
    metalness: 0.02,
  });

  const podiumTex = createStoneGrainTexture('#d6ccbc', '#a89c8a', 4, 2, 256);
  podiumTex.repeat.set(4, 2);
  const podiumStoneMat = new THREE.MeshStandardMaterial({
    map: podiumTex,
    roughness: 0.76,
  });

  const slabLedgeMat = new THREE.MeshStandardMaterial({
    color: 0xd8d1c4,
    roughness: 0.78,
  });

  const basePlinthMat = new THREE.MeshStandardMaterial({
    color: 0x5d5852,
    roughness: 0.85,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x56606b,
    roughness: 0.42,
    metalness: 0.48,
  });

  const acLouverMat = new THREE.MeshStandardMaterial({
    color: 0xb7b1a5,
    roughness: 0.65,
    metalness: 0.22,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x22384b,
    roughness: 0.14,
    metalness: 0.62,
  });

  const railMat = new THREE.MeshStandardMaterial({
    color: 0x8d959e,
    roughness: 0.35,
    metalness: 0.65,
  });

  // 3 distinct authentic apartment interior glow tones (dark reflective daytime glass -> organic warm/cool night rooms!)
  const roomWarmGoldMat = new THREE.MeshStandardMaterial({
    color: 0x22384b,
    roughness: 0.14,
    metalness: 0.62,
    emissive: new THREE.Color(0xffc96b),
    emissiveIntensity: 0.0,
  });
  const roomWarmIvoryMat = new THREE.MeshStandardMaterial({
    color: 0x22384b,
    roughness: 0.14,
    metalness: 0.62,
    emissive: new THREE.Color(0xffe7ba),
    emissiveIntensity: 0.0,
  });
  const roomCoolWhiteMat = new THREE.MeshStandardMaterial({
    color: 0x22384b,
    roughness: 0.14,
    metalness: 0.62,
    emissive: new THREE.Color(0xc8e4ff),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(roomWarmGoldMat, roomWarmIvoryMat, roomCoolWhiteMat);

  // ---- Foundation Skirt down to -3.0m & Street Forecourt ----
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(28.6, 3.05, 46.6), basePlinthMat);
  skirt.position.set(0, -1.525, 0);
  skirt.receiveShadow = true;
  g.add(skirt);

  // Clean street sidewalk apron out to +30 (world x = -362, safely clear of Peace St -357!)
  const apronTex = createStoneGrainTexture('#cbc5b9', '#9d968a', 8, 8, 256);
  apronTex.repeat.set(4, 8);
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(16.0, 0.2, 48.0),
    new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.88 }),
  );
  apron.position.set(22.0, -0.1, 0);
  apron.receiveShadow = true;
  g.add(apron);

  // ---- 2-Story Commercial Podium (y = 0 .. 7.2m) ----
  const podiumCore = new THREE.Mesh(new THREE.BoxGeometry(27.2, podiumH, 45.2), podiumStoneMat);
  podiumCore.position.set(0.2, podiumH * 0.5, 0);
  podiumCore.castShadow = true;
  podiumCore.receiveShadow = true;
  g.add(podiumCore);

  const podiumCornice = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.52, 46.4), slabLedgeMat);
  podiumCornice.position.set(0.3, podiumH + 0.1, 0);
  podiumCornice.castShadow = true;
  g.add(podiumCornice);

  // ---- Articulated Stepped Residential Tower Massing (y = 7.2 .. 62.2m) ----
  const shaftH = roofY - podiumH;
  const shaftMidY = podiumH + shaftH * 0.5;

  // Twin protruding North & South wings separated by a real 4.2m-deep recessed central lightwell!
  for (const side of [-1, 1]) {
    // Main wing mass: X in [-11.8 .. +12.6], Z in [2.6 .. 21.4] (width 18.8m)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(24.4, shaftH, 18.8), creamWallMat);
    wing.position.set(0.4, shaftMidY, side * 12.0);
    wing.castShadow = true;
    wing.receiveShadow = true;
    g.add(wing);

    // West rear stepped bay projection
    const westBay = new THREE.Mesh(new THREE.BoxGeometry(1.8, shaftH, 12.2), creamWallMat);
    westBay.position.set(-12.7, shaftMidY, side * 11.6);
    westBay.castShadow = true;
    g.add(westBay);
  }

  // Deeply recessed central elevator/stairwell spine connecting the twin wings (X = -11.8 .. +8.4, Z = -2.6 .. +2.6)
  const centerBridge = new THREE.Mesh(new THREE.BoxGeometry(20.2, shaftH, 5.4), creamWallMat);
  centerBridge.position.set(-1.7, shaftMidY, 0);
  centerBridge.castShadow = true;
  centerBridge.receiveShadow = true;
  g.add(centerBridge);

  // Vertical concrete cheek fins framing the 4 protruding east sun-balcony bays (Z centers: ±7.8, ±16.4)
  const balconyZCenters = [-16.4, -7.8, 7.8, 16.4];
  const balconyHalfW = 2.55; // each sun-balcony bay is 5.1m wide
  const finMatrices: THREE.Matrix4[] = [];
  for (const bz of balconyZCenters) {
    // Side concrete piers framing the 1.65m protruding sun-balcony bay (X = 12.6 .. 14.25)
    pushBox(finMatrices, 13.42, shaftMidY, bz - balconyHalfW, 1.68, shaftH, 0.34);
    pushBox(finMatrices, 13.42, shaftMidY, bz + balconyHalfW, 1.68, shaftH, 0.34);
  }

  // ---- Instanced 3D Slabs, Recessed Windows, Balcony Spandrels, Railings, AC Cages & Lit Rooms ----
  const slabMatrices: THREE.Matrix4[] = [];
  const frameMatrices: THREE.Matrix4[] = [];
  const glassMatrices: THREE.Matrix4[] = [];
  const railMatrices: THREE.Matrix4[] = [];
  const acMatrices: THREE.Matrix4[] = [];
  const litGoldMatrices: THREE.Matrix4[] = [];
  const litIvoryMatrices: THREE.Matrix4[] = [];
  const litCoolMatrices: THREE.Matrix4[] = [];

  const rand = createSeededRand(202507);
  /** Place a recessed 3D window pane (either dark unlit reflective glass or organic warm/cool night-lit room glass) */
  const pushWindowPane = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    litProb = 0.28,
  ) => {
    if (rand() > litProb) {
      pushBox(glassMatrices, x, y, z, sx, sy, sz);
      return;
    }
    const pick = rand();
    if (pick < 0.52) pushBox(litGoldMatrices, x, y, z, sx, sy, sz);
    else if (pick < 0.82) pushBox(litIvoryMatrices, x, y, z, sx, sy, sz);
    else pushBox(litCoolMatrices, x, y, z, sx, sy, sz);
  };

  // Ground & 2F podium recessed shopfront bays (East, North, South)
  for (let pz = -19.5; pz <= 19.5; pz += 4.875) {
    // 1F tall shopfront
    pushWindowPane(13.86, 2.15, pz, 0.14, 3.6, 3.7, 0.45);
    pushBox(frameMatrices, 13.95, 2.15, pz, 0.12, 3.6, 0.12);
    pushBox(frameMatrices, 13.95, 3.98, pz, 0.22, 0.16, 3.9);
    // 2F podium commercial window
    pushWindowPane(13.86, 5.55, pz, 0.14, 2.1, 3.7, 0.28);
    pushBox(frameMatrices, 13.95, 5.55, pz, 0.12, 2.1, 0.1);
  }
  for (const side of [-1, 1]) {
    for (let px = -9.6; px <= 9.6; px += 4.8) {
      pushWindowPane(px, 2.2, side * 22.64, 3.4, 3.3, 0.14, 0.35);
      pushBox(frameMatrices, px, 2.2, side * 22.72, 0.1, 3.3, 0.12);
      pushWindowPane(px, 5.55, side * 22.64, 3.4, 2.0, 0.14, 0.22);
    }
  }

  // Loop over all 20 residential stories (authentic real 3D balconies, ledges, recessed bays & AC cages!)
  for (let f = 0; f < numFloors; f++) {
    const fy = podiumH + f * floorH;
    const winY = fy + 1.52;

    // 1) East Face (+X): 4 protruding glazed sun-balcony bays
    for (const bz of balconyZCenters) {
      // Crisp cantilevered concrete floor slab ledge
      pushBox(slabMatrices, 13.52, fy + 0.12, bz, 1.92, 0.24, 5.45);
      // Lower solid balcony concrete spandrel parapet (1.02m tall)
      pushBox(slabMatrices, 14.16, fy + 0.68, bz, 0.22, 0.92, 4.92);
      // Upper recessed glazed sun-balcony window wall + 3 vertical mullions + guardrail
      pushWindowPane(13.98, fy + 1.88, bz, 0.14, 1.5, 4.78, 0.3);
      for (const mz of [-1.55, 0, 1.55]) {
        pushBox(frameMatrices, 14.08, fy + 1.88, bz + mz, 0.12, 1.52, 0.08);
      }
      pushBox(frameMatrices, 14.08, fy + 2.6, bz, 0.18, 0.1, 4.86);
      pushBox(railMatrices, 14.26, fy + 1.24, bz, 0.06, 0.06, 4.88);
    }

    // 2) East Face (+X): Recessed bedroom bays & AC louver cages between the protruding sun-balconies
    for (const nz of [-12.1, 12.1]) {
      pushBox(slabMatrices, 12.74, fy + 0.12, nz, 0.42, 0.2, 3.2);
      pushWindowPane(12.64, winY, nz, 0.14, 1.48, 2.35, 0.24);
      pushBox(frameMatrices, 12.73, winY, nz, 0.12, 1.52, 0.09);
      pushBox(frameMatrices, 12.73, winY - 0.76, nz, 0.22, 0.1, 2.5);
      // Stacked AC exterior louver cage tucked neatly beside each recessed niche!
      pushBox(acMatrices, 12.92, fy + 0.62, nz + (nz > 0 ? -1.15 : 1.15), 0.56, 0.72, 0.85);
    }

    // 3) East Face (+X): Outer corner compact windows + central lightwell stairwell windows
    for (const oz of [-20.1, 20.1]) {
      pushWindowPane(12.64, winY, oz, 0.14, 1.35, 1.35, 0.2);
      pushBox(frameMatrices, 12.73, winY - 0.7, oz, 0.2, 0.1, 1.5);
    }
    // Deep recessed central lightwell corridor windows
    pushBox(slabMatrices, 8.62, fy + 0.12, 0, 0.45, 0.2, 4.8);
    pushWindowPane(8.46, winY, 0, 0.14, 1.38, 2.8, 0.32);
    pushBox(frameMatrices, 8.55, winY, 0, 0.12, 1.42, 0.09);

    // 4) North (-Z) & South (+Z) Gable Facades (highly visible in 湖西对面街道高楼.jpg!)
    const gableColsX = [-8.2, -1.6, 5.2, 9.6];
    for (const side of [-1, 1]) {
      const gz = side * 21.46;
      // Crisp horizontal drip belt every 4 floors
      if (f % 4 === 0) {
        pushBox(slabMatrices, 0.4, fy + 0.1, side * 21.58, 24.6, 0.24, 0.34);
      }
      for (let ci = 0; ci < gableColsX.length; ci++) {
        const gx = gableColsX[ci];
        const ww = ci === 1 ? 1.55 : 1.18;
        pushWindowPane(gx, winY, gz, ww, 1.32, 0.14, 0.22);
        pushBox(frameMatrices, gx, winY - 0.7, gz + side * 0.08, ww + 0.18, 0.1, 0.22);
        pushBox(frameMatrices, gx, winY + 0.7, gz + side * 0.06, ww + 0.16, 0.1, 0.18);
        if (ci === 2 && f % 2 === 0) {
          pushBox(acMatrices, gx + 1.15, fy + 0.65, gz + side * 0.26, 0.72, 0.66, 0.46);
        }
      }
    }

    // 5) West Rear Facade (-X): clean 3D recessed window bays & slab ledges
    for (const wz of [-16.0, -9.2, 0.0, 9.2, 16.0]) {
      const wx = Math.abs(wz) > 4.0 ? -13.62 : -11.84;
      pushBox(slabMatrices, wx - 0.1, fy + 0.12, wz, 0.38, 0.2, 3.6);
      pushWindowPane(wx, winY, wz, 0.14, 1.38, 2.9, 0.22);
      pushBox(frameMatrices, wx - 0.09, winY, wz, 0.12, 1.42, 0.09);
    }
  }

  // ---- Stepped Rooftop Crown, Parapet & Twin Elevator Penthouses (y = 62.2 .. 68.4m) ----
  const parapetH = 1.45;
  for (const side of [-1, 1]) {
    const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(25.0, parapetH, 19.2), creamWallMat);
    roofParapet.position.set(0.4, roofY + parapetH * 0.5, side * 12.0);
    roofParapet.castShadow = true;
    g.add(roofParapet);

    // Elevator machine-room penthouse atop each twin residential unit core
    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(8.8, 4.4, 7.6), creamWallMat);
    penthouse.position.set(-1.5, roofY + parapetH + 2.2, side * 11.4);
    penthouse.castShadow = true;
    const pentCap = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.36, 8.2), slabLedgeMat);
    pentCap.position.set(-1.5, roofY + parapetH + 4.55, side * 11.4);
    g.add(penthouse, pentCap);

    // Slender rooftop lightning mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 3.6, 6), railMat);
    mast.position.set(-1.5, roofY + parapetH + 6.4, side * 11.4);
    g.add(mast);
  }
  // Raised decorative crown fins over the 4 protruding east sun-balcony bays (ref IMG_20250701_181346.jpg)
  for (const bz of balconyZCenters) {
    const crownCap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 5.55), slabLedgeMat);
    crownCap.position.set(13.45, roofY + 0.95, bz);
    crownCap.castShadow = true;
    g.add(crownCap);
  }

  // Commit all instanced batches
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  addInstanced(g, unitBox, creamWallMat, finMatrices, true, true);
  addInstanced(g, unitBox, slabLedgeMat, slabMatrices, true, true);
  addInstanced(g, unitBox, frameMat, frameMatrices, false, false);
  addInstanced(g, unitBox, glassMat, glassMatrices, false, false);
  addInstanced(g, unitBox, railMat, railMatrices, false, false);
  addInstanced(g, unitBox, acLouverMat, acMatrices, true, false);
  addInstanced(g, unitBox, roomWarmGoldMat, litGoldMatrices, false, false);
  addInstanced(g, unitBox, roomWarmIvoryMat, litIvoryMatrices, false, false);
  addInstanced(g, unitBox, roomCoolWhiteMat, litCoolMatrices, false, false);

  return g;
}

// ============================================================================
// 3. West-Shore Continuous Cantilevered Concrete Boardwalk, Exact-Picket
//    Stainless-Steel Railing & Authentic Night Busker Acoustic Stage
//    (ref IMG_20260727_190029.jpg, 晚上_湖西边.jpg, IMG_20240621_190233.jpg)
// ============================================================================

function buildWestBoardwalkAndBuskerStage(
  nightWindowMats: THREE.MeshStandardMaterial[],
  warmLightMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'west_cantilevered_boardwalk_and_busker';

  // Exact lakeside outer edge polyline in WORLD coordinates (z = 786 .. 852, x strictly east of -321)
  // Projects cleanly into Cangwan Lake at center (z = 805 .. 824) as a crisp polygonal viewing deck to x = -305.5!
  const lakesideEdgeWorld: [number, number][] = [
    [-311.8, 786.0],
    [-312.8, 794.0],
    [-313.2, 801.5],
    [-311.2, 805.5], // North shoulder of polygonal viewing terrace
    [-307.2, 809.5], // NE angled facet
    [-305.5, 814.5], // Central polygonal prow (frames ref camera @ -310, 3.8, 814.5!)
    [-307.0, 820.0], // SE angled facet
    [-310.8, 824.5], // South shoulder of polygonal viewing terrace
    [-311.4, 832.0],
    [-309.5, 840.5],
    [-306.8, 848.0],
    [-304.8, 852.0],
  ];

  const backEdgeWorldX = -319.8; // Safely east of Peace St curb (-321)!
  const edgeLocal = lakesideEdgeWorld.map(([wx, wz]) => toLocal(wx, wz));
  const [backLocalX] = toLocal(backEdgeWorldX, 819.0);

  // ---- Materials ----
  const paverTex = createStoneGrainTexture('#cbbca5', '#9a8a73', 8, 8, 512);
  // ExtrudeGeometry uses 1 UV unit = 1m -> repeat(1/4.8, 1/4.8) gives exact 0.60m × 0.60m square granite slabs!
  paverTex.repeat.set(1 / 4.8, 1 / 4.8);
  const paverMat = new THREE.MeshStandardMaterial({
    map: paverTex,
    roughness: 0.84,
    metalness: 0.04,
  });

  const concreteTex = createStoneGrainTexture('#c4bbb0', '#8d857b', 0, 0, 256);
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    roughness: 0.88,
  });

  const wetPierMat = new THREE.MeshStandardMaterial({
    color: 0x76746b,
    roughness: 0.74,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe8eff6,
    roughness: 0.2,
    metalness: 0.28,
  });

  // ---- Continuous Extruded Concrete Boardwalk Deck Slab (flush @ Y_WALK + 0.01m) ----
  // Shape coords: sx = lx, sy = -lz -> under rotation.x = -PI/2: (sx, sy, sz) -> (lx, sz, lz)!
  const deckShape = new THREE.Shape();
  deckShape.moveTo(backLocalX, -edgeLocal[0][1]);
  for (const [lx, lz] of edgeLocal) {
    deckShape.lineTo(lx, -lz);
  }
  deckShape.lineTo(backLocalX, -edgeLocal[edgeLocal.length - 1][1]);
  deckShape.closePath();

  const slabThick = 0.34;
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: slabThick,
    bevelEnabled: false,
  });
  const deckMesh = new THREE.Mesh(deckGeo, [paverMat, concreteMat]);
  deckMesh.rotation.x = -Math.PI * 0.5;
  deckMesh.position.y = Y_WALK + 0.01 - slabThick;
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  g.add(deckMesh);

  // Inner concrete retaining seawall beneath promenade (prevents hollow void when viewed from lake!)
  const [seawallX, seawallZ] = toLocal(-314.8, 819.0);
  const seawallH = Math.abs(Y_LAKE_BED - (Y_WALK - 0.32));
  const innerSeawall = new THREE.Mesh(new THREE.BoxGeometry(1.1, seawallH, 66.2), wetPierMat);
  innerSeawall.position.set(seawallX, Y_LAKE_BED + seawallH * 0.5, seawallZ);
  g.add(innerSeawall);

  // ---- Exposed Longitudinal Edge Fascia Beam, Square Concrete Piers to Y_LAKE_BED & Exact-Picket Stainless Railing ----
  const fasciaMatrices: THREE.Matrix4[] = [];
  const pierMatrices: THREE.Matrix4[] = [];
  const stanchionMatrices: THREE.Matrix4[] = [];
  const flangeMatrices: THREE.Matrix4[] = [];
  const railTubeMatrices: THREE.Matrix4[] = [];
  const picketMatrices: THREE.Matrix4[] = [];

  const deckTopY = Y_WALK + 0.01;
  const pierTopY = deckTopY - slabThick + 0.04;
  const pierH = pierTopY - Y_LAKE_BED; // descends cleanly into -0.95m water down to -2.40m lake bed!
  const pierMidY = Y_LAKE_BED + pierH * 0.5;

  const railInset = 0.14; // Railing sits 14cm inside the crisp granite edge (ref IMG_20260727_190029.jpg!)
  const upperRailY = deckTopY + 1.05;
  const subRailY = deckTopY + 0.9;
  const botRailY = deckTopY + 0.14;
  const stanchionH = 1.08;

  // Compute slightly inset railing vertices along the lakeside polyline
  const railPts: [number, number][] = edgeLocal.map(([lx, lz]) => [lx - railInset, lz]);

  // Track last stanchion to avoid duplicate posts at polyline vertices
  let addedFirstPost = false;

  for (let i = 0; i < edgeLocal.length - 1; i++) {
    const [ax, az] = edgeLocal[i];
    const [bx, bz] = edgeLocal[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const segLen = Math.hypot(dx, dz);
    const rotY = -Math.atan2(dz, dx);

    // 1) Exposed longitudinal concrete fascia beam along underside of lakeside edge (ref IMG_20240621_190233.jpg!)
    pushBox(fasciaMatrices, (ax + bx) * 0.5 - 0.12, deckTopY - 0.28, (az + bz) * 0.5, segLen + 0.25, 0.36, 0.32, rotY);

    // 2) Square exposed concrete piers descending into lake water down to Y_LAKE_BED
    const pierSteps = Math.max(1, Math.round(segLen / 4.2));
    for (let s = 0; s <= pierSteps; s++) {
      if (i > 0 && s === 0) continue;
      const t = s / pierSteps;
      const px = ax + dx * t - 0.48;
      const pz = az + dz * t;
      pushBox(pierMatrices, px, pierMidY, pz, 0.44, pierH, 0.44, rotY);
      // Extra inner support pier row underneath the deep cantilevered viewing terrace
      if (px > toLocal(-311.0, 814.5)[0]) {
        pushBox(pierMatrices, px - 2.9, pierMidY, pz, 0.42, pierH, 0.42, 0);
      }
    }

    // 3) TRUE 3D Stainless-Steel Railing: round stanchions + bolted base flanges + double top rail + bottom rail + EXACTLY 8 pickets/bay!
    const [rax, raz] = railPts[i];
    const [rbx, rbz] = railPts[i + 1];
    const rdx = rbx - rax;
    const rdz = rbz - raz;
    const rLen = Math.hypot(rdx, rdz);
    const numBays = Math.max(1, Math.round(rLen / 1.95));

    for (let b = 0; b < numBays; b++) {
      const t0 = b / numBays;
      const t1 = (b + 1) / numBays;
      const x0 = rax + rdx * t0;
      const z0 = raz + rdz * t0;
      const x1 = rax + rdx * t1;
      const z1 = raz + rdz * t1;

      // Start stanchion + bolted circular base flange
      if (!addedFirstPost || b > 0) {
        pushCylinder(
          stanchionMatrices,
          new THREE.Vector3(x0, deckTopY, z0),
          new THREE.Vector3(x0, deckTopY + stanchionH, z0),
          0.034,
        );
        pushCylinder(
          flangeMatrices,
          new THREE.Vector3(x0, deckTopY, z0),
          new THREE.Vector3(x0, deckTopY + 0.026, z0),
          0.072,
        );
        addedFirstPost = true;
      }

      // End stanchion at end of bay
      pushCylinder(
        stanchionMatrices,
        new THREE.Vector3(x1, deckTopY, z1),
        new THREE.Vector3(x1, deckTopY + stanchionH, z1),
        0.034,
      );
      pushCylinder(
        flangeMatrices,
        new THREE.Vector3(x1, deckTopY, z1),
        new THREE.Vector3(x1, deckTopY + 0.026, z1),
        0.072,
      );

      // Double horizontal top rails (y=1.05m & y=0.90m) + bottom rail (y=0.14m)
      pushCylinder(railTubeMatrices, new THREE.Vector3(x0, upperRailY, z0), new THREE.Vector3(x1, upperRailY, z1), 0.03);
      pushCylinder(railTubeMatrices, new THREE.Vector3(x0, subRailY, z0), new THREE.Vector3(x1, subRailY, z1), 0.021);
      pushCylinder(railTubeMatrices, new THREE.Vector3(x0, botRailY, z0), new THREE.Vector3(x1, botRailY, z1), 0.021);

      // EXACTLY 8 vertical stainless-steel picket bars per bay (ref IMG_20260727_190029.jpg!)
      const PICKETS_PER_BAY = 8;
      for (let pk = 1; pk <= PICKETS_PER_BAY; pk++) {
        const pt = pk / (PICKETS_PER_BAY + 1);
        const px = x0 + (x1 - x0) * pt;
        const pz = z0 + (z1 - z0) * pt;
        pushCylinder(
          picketMatrices,
          new THREE.Vector3(px, botRailY, pz),
          new THREE.Vector3(px, subRailY, pz),
          0.011,
        );
      }
    }
  }

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl8 = new THREE.CylinderGeometry(1, 1, 1, 8);
  const unitCyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
  addInstanced(g, unitBox, concreteMat, fasciaMatrices, true, true);
  addInstanced(g, unitBox, wetPierMat, pierMatrices, true, true);
  addInstanced(g, unitCyl8, steelMat, stanchionMatrices, true, false);
  addInstanced(g, unitCyl8, steelMat, flangeMatrices, false, true);
  addInstanced(g, unitCyl8, steelMat, railTubeMatrices, true, false);
  addInstanced(g, unitCyl6, steelMat, picketMatrices, false, false);

  // ---- Authentic Night Busker Acoustic Stage on Polygonal Viewing Terrace (ref 晚上_湖西边.jpg!) ----
  const stage = new THREE.Group();
  stage.name = 'busker_acoustic_stage';
  const [stX, stZ] = toLocal(-308.4, 814.5);
  stage.position.set(stX, deckTopY, stZ);

  const blackMetalMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.42, metalness: 0.68 });
  const speakerMat = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.58, metalness: 0.22 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.72, metalness: 0.45 });
  const sheetPaperMat = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 0.85 });
  const pineWoodMat = new THREE.MeshStandardMaterial({ color: 0xc59b6d, roughness: 0.76 });
  const guitarCaseMat = new THREE.MeshStandardMaterial({ color: 0x675d3f, roughness: 0.86 });

  const ledPanelMat = new THREE.MeshStandardMaterial({
    color: 0xf4faff,
    emissive: new THREE.Color(0xe4f5ff),
    emissiveIntensity: 0.35,
    roughness: 0.16,
    side: THREE.DoubleSide,
  });
  warmLightMats.push(ledPanelMat);

  const buskerPoolMat = new THREE.MeshBasicMaterial({
    map: createWarmGlowTexture('rgba(235,246,255,0.92)'),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(buskerPoolMat);

  // Helper: 3-leg black steel tripod stand
  const addTripod = (parent: THREE.Object3D, x: number, z: number, height: number, spread: number) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, height, 8), blackMetalMat);
    pole.position.set(x, height * 0.5 + 0.14, z);
    pole.castShadow = true;
    parent.add(pole);
    const legGeo = new THREE.CylinderGeometry(0.014, 0.014, Math.hypot(spread, 0.54), 6);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      const topPt = new THREE.Vector3(x, 0.54, z);
      const botPt = new THREE.Vector3(x + Math.cos(a) * spread, 0.01, z + Math.sin(a) * spread);
      const leg = new THREE.Mesh(legGeo, blackMetalMat);
      leg.position.copy(topPt).add(botPt).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(_up, new THREE.Vector3().subVectors(topPt, botPt).normalize());
      parent.add(leg);
    }
  };

  // Twin black PA loudspeakers on 3-leg tripods (north & south flanks, facing west toward promenade audience)
  const speakerCoords: [number, number, number][] = [
    [0.15, -3.1, -Math.PI * 0.58],
    [0.65, 3.05, -Math.PI * 0.42],
  ];
  for (const [sx, sz, sRotY] of speakerCoords) {
    addTripod(stage, sx, sz, 1.38, 0.52);
    const cab = new THREE.Group();
    cab.position.set(sx, 1.72, sz);
    cab.rotation.y = sRotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.34), speakerMat);
    body.castShadow = true;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.54, 0.03), grilleMat);
    grille.position.z = 0.165;
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.04), blackMetalMat);
    horn.position.set(0, 0.18, 0.168);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 8), steelMat);
    badge.rotation.x = Math.PI * 0.5;
    badge.position.set(0, -0.22, 0.182);
    cab.add(body, grille, horn, badge);
    stage.add(cab);
  }

  // Glowing Square LED Fill-Lights on tripods (front-right & front-left, matching 晚上_湖西边.jpg!)
  const ledCoords: [number, number, number][] = [
    [-1.15, 1.75, Math.PI * 0.25],
    [-2.15, -2.85, -Math.PI * 0.22],
  ];
  for (const [lx, lz, lRotY] of ledCoords) {
    addTripod(stage, lx, lz, 1.56, 0.42);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.23, 0.045), blackMetalMat);
    bezel.position.set(lx, 1.68, lz);
    bezel.rotation.y = lRotY;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.18), ledPanelMat);
    face.position.z = 0.025;
    bezel.add(face);
    stage.add(bezel);
  }

  // Stage cool-white illumination pool on granite viewing terrace pavers
  const stagePool = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 8.2), buskerPoolMat);
  stagePool.rotation.x = -Math.PI * 0.5;
  stagePool.position.set(-0.4, 0.022, 0);
  stage.add(stagePool);

  // Folding musician stool + small acoustic monitor cube
  const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.045, 12), speakerMat);
  stoolSeat.position.set(0.25, 0.48, 0.05);
  stage.add(stoolSeat);
  for (let l = 0; l < 4; l++) {
    const a = (l / 4) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 6), blackMetalMat);
    leg.position.set(0.25 + Math.cos(a) * 0.13, 0.24, 0.05 + Math.sin(a) * 0.13);
    stage.add(leg);
  }
  const ampCube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.28), speakerMat);
  ampCube.position.set(0.55, 0.16, -0.58);
  ampCube.rotation.y = -0.3;
  stage.add(ampCube);

  // Twin black sheet-music stands (with white lyric sheets) + boom microphone stand
  for (const [mx, mz, mRot] of [
    [-0.62, -0.52, -0.35],
    [-0.58, 0.42, 0.25],
  ] as [number, number, number][]) {
    addTripod(stage, mx, mz, 0.92, 0.24);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, 0.46), blackMetalMat);
    desk.position.set(mx, 1.05, mz);
    desk.rotation.set(0, mRot, -0.55);
    const page = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), sheetPaperMat);
    page.rotation.y = Math.PI * 0.5;
    page.position.x = 0.014;
    desk.add(page);
    stage.add(desk);
  }
  // Boom microphone stand
  addTripod(stage, -0.45, -0.05, 1.02, 0.26);
  const boomArm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.65, 6), blackMetalMat);
  boomArm.position.set(-0.22, 1.18, -0.02);
  boomArm.rotation.z = -1.15;
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), steelMat);
  micHead.position.set(0.04, 1.28, -0.02);
  stage.add(boomArm, micHead);

  // Sculpted 3D Acoustic Guitar Case leaning against the stainless-steel railing (ref 晚上_湖西边.jpg!)
  const gcShape = new THREE.Shape();
  gcShape.moveTo(-0.22, 0.0);
  gcShape.quadraticCurveTo(-0.25, 0.24, -0.15, 0.44);
  gcShape.quadraticCurveTo(-0.2, 0.6, -0.11, 0.74);
  gcShape.lineTo(-0.08, 1.08);
  gcShape.quadraticCurveTo(0, 1.14, 0.08, 1.08);
  gcShape.lineTo(0.11, 0.74);
  gcShape.quadraticCurveTo(0.2, 0.6, 0.15, 0.44);
  gcShape.quadraticCurveTo(0.25, 0.24, 0.22, 0.0);
  gcShape.closePath();
  const gcGeo = new THREE.ExtrudeGeometry(gcShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const guitarCase = new THREE.Mesh(gcGeo, guitarCaseMat);
  guitarCase.position.set(1.25, 0.02, 3.85);
  guitarCase.rotation.set(-0.22, -Math.PI * 0.44, 0);
  guitarCase.castShadow = true;
  stage.add(guitarCase);

  // Wooden A-Frame Chalkboard Easel ("小鸥吉他", ref 晚上_湖西边.jpg!)
  const easel = new THREE.Group();
  easel.position.set(-1.35, 0, -2.55);
  easel.rotation.y = -Math.PI * 0.42;
  const chalkTex = createChalkboardTexture();
  const chalkMat = new THREE.MeshStandardMaterial({
    map: chalkTex,
    emissiveMap: chalkTex,
    emissive: new THREE.Color(0xd0e6f8),
    emissiveIntensity: 0.0,
    roughness: 0.88,
  });
  nightWindowMats.push(chalkMat);
  const boardPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.74, 0.032),
    [pineWoodMat, pineWoodMat, pineWoodMat, pineWoodMat, chalkMat, pineWoodMat],
  );
  boardPanel.position.set(0, 0.56, 0.12);
  boardPanel.rotation.x = -0.22;
  boardPanel.castShadow = true;
  easel.add(boardPanel);
  // Pine frame side rails & rear A-frame support legs
  for (const sx of [-0.28, 0.28]) {
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.98, 0.036), pineWoodMat);
    frontLeg.position.set(sx, 0.47, 0.14);
    frontLeg.rotation.x = -0.22;
    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.96, 0.034), pineWoodMat);
    backLeg.position.set(sx, 0.47, -0.15);
    backLeg.rotation.x = 0.22;
    easel.add(frontLeg, backLeg);
  }
  stage.add(easel);

  g.add(stage);
  return g;
}

// ============================================================================
// 4. West Promenade Street Furniture: 14 Public Bicycle Docks + 9 Parked Bikes,
//    Boxwood Hedge Strip & Vstation 青年志愿服务站 Glass Kiosk
//    (ref IMG_20240621_190233.jpg & IMG_20250701_181513.jpg)
// ============================================================================

function buildWestPromenadeFurniture(
  nightWindowMats: THREE.MeshStandardMaterial[],
  warmLightMats: THREE.MeshStandardMaterial[],
  signMats: THREE.MeshStandardMaterial[],
  glowPoolMats: THREE.MeshBasicMaterial[],
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'west_promenade_furniture_and_vstation';

  const baseY = Y_WALK + 0.01;

  // ---- A. Row of 14 Zhucheng Public Bicycle Docking Stations (x = -317.8, z = 804 .. 840) ----
  const whiteMetalMat = new THREE.MeshStandardMaterial({ color: 0xeef1f5, roughness: 0.36, metalness: 0.32 });
  const darkSlateMat = new THREE.MeshStandardMaterial({ color: 0x2b323a, roughness: 0.55, metalness: 0.45 });
  const dockLedMat = new THREE.MeshStandardMaterial({
    color: 0xb0ffd0,
    emissive: new THREE.Color(0x36e67a),
    emissiveIntensity: 0.2,
    roughness: 0.22,
  });
  warmLightMats.push(dockLedMat);

  const bikeRedMat = new THREE.MeshStandardMaterial({ color: 0xd4352e, roughness: 0.36, metalness: 0.45 });
  const bikeBlueMat = new THREE.MeshStandardMaterial({ color: 0x2375bf, roughness: 0.36, metalness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.88 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.22, metalness: 0.85 });

  // Continuous low plinth rail beneath the 14 docks
  const [dockCenterX, dockCenterZ] = toLocal(-317.8, 822.0);
  const dockRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 35.6), darkSlateMat);
  dockRail.position.set(dockCenterX, baseY + 0.04, dockCenterZ);
  dockRail.receiveShadow = true;
  g.add(dockRail);

  const uFrameMatrices: THREE.Matrix4[] = [];
  const readerMatrices: THREE.Matrix4[] = [];
  const ledMatrices: THREE.Matrix4[] = [];
  const wheelMatrices: THREE.Matrix4[] = [];
  const redBikeBarMatrices: THREE.Matrix4[] = [];
  const blueBikeBarMatrices: THREE.Matrix4[] = [];
  const bikeHandlebarMatrices: THREE.Matrix4[] = [];
  const bikeBasketMatrices: THREE.Matrix4[] = [];
  const saddleMatrices: THREE.Matrix4[] = [];

  // 9 occupied slots out of 14 (organic authentic rhythm from IMG_20240621_190233.jpg!)
  const occupiedSlots = new Set([0, 1, 3, 4, 6, 8, 9, 11, 13]);

  for (let i = 0; i < 14; i++) {
    const wz = 805.2 + i * 2.58; // spans z = 805.2 .. 838.74
    const [dx, dz] = toLocal(-317.8, wz);

    // White inverted-U docking stanchion (2 vertical legs + top crossbar)
    pushBox(uFrameMatrices, dx - 0.16, baseY + 0.46, dz, 0.08, 0.84, 0.09);
    pushBox(uFrameMatrices, dx + 0.16, baseY + 0.46, dz, 0.08, 0.84, 0.09);
    pushBox(uFrameMatrices, dx, baseY + 0.88, dz, 0.42, 0.09, 0.09);
    // Card-reader lock head + glowing status strip
    pushBox(readerMatrices, dx + 0.18, baseY + 0.64, dz, 0.14, 0.26, 0.14);
    pushBox(ledMatrices, dx + 0.26, baseY + 0.72, dz, 0.02, 0.06, 0.08);

    // Docked stylized public bicycle (alternating iconic Zhucheng coral-red & sky-blue!)
    if (occupiedSlots.has(i)) {
      const bx = dx + 0.92;
      const isRed = i % 2 === 0;
      const barList = isRed ? redBikeBarMatrices : blueBikeBarMatrices;

      // Front & rear wheels (torus lying in XY plane, oriented along X so bikes face perpendicular into dock!)
      pushBox(wheelMatrices, bx - 0.48, baseY + 0.32, dz, 1, 1, 1, 0, 0, 0);
      pushBox(wheelMatrices, bx + 0.48, baseY + 0.32, dz, 1, 1, 1, 0, 0, 0);

      // Step-through frame tubes (down tube, seat tube, fork, rear stay)
      pushCylinder(barList, new THREE.Vector3(bx - 0.48, baseY + 0.32, dz), new THREE.Vector3(bx - 0.32, baseY + 0.88, dz), 0.022);
      pushCylinder(barList, new THREE.Vector3(bx - 0.34, baseY + 0.76, dz), new THREE.Vector3(bx + 0.05, baseY + 0.36, dz), 0.024);
      pushCylinder(barList, new THREE.Vector3(bx + 0.05, baseY + 0.36, dz), new THREE.Vector3(bx + 0.24, baseY + 0.84, dz), 0.022);
      pushCylinder(barList, new THREE.Vector3(bx + 0.05, baseY + 0.36, dz), new THREE.Vector3(bx + 0.48, baseY + 0.32, dz), 0.018);
      pushCylinder(barList, new THREE.Vector3(bx + 0.18, baseY + 0.68, dz), new THREE.Vector3(bx + 0.48, baseY + 0.32, dz), 0.016);

      // Chrome handlebars + front wire basket
      pushCylinder(bikeHandlebarMatrices, new THREE.Vector3(bx - 0.32, baseY + 0.92, dz - 0.24), new THREE.Vector3(bx - 0.32, baseY + 0.92, dz + 0.24), 0.016);
      pushBox(bikeBasketMatrices, bx - 0.46, baseY + 0.8, dz, 0.24, 0.22, 0.3);
      // Black saddle
      pushBox(saddleMatrices, bx + 0.25, baseY + 0.88, dz, 0.24, 0.07, 0.15);
    }
  }

  // Self-service rental terminal kiosk at north end of bike row
  const [termX, termZ] = toLocal(-317.8, 803.3);
  const termBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.82, 0.72), whiteMetalMat);
  termBody.position.set(termX, baseY + 0.91, termZ);
  termBody.castShadow = true;
  const termScreen = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 0.52), dockLedMat);
  termScreen.position.set(termX + 0.21, baseY + 1.24, termZ);
  g.add(termBody, termScreen);

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6);
  const wheelGeo = new THREE.TorusGeometry(0.3, 0.036, 7, 16);
  addInstanced(g, unitBox, whiteMetalMat, uFrameMatrices, true, true);
  addInstanced(g, unitBox, darkSlateMat, readerMatrices, false, false);
  addInstanced(g, unitBox, dockLedMat, ledMatrices, false, false);
  addInstanced(g, wheelGeo, tireMat, wheelMatrices, true, false);
  addInstanced(g, unitCyl, bikeRedMat, redBikeBarMatrices, true, false);
  addInstanced(g, unitCyl, bikeBlueMat, blueBikeBarMatrices, true, false);
  addInstanced(g, unitCyl, chromeMat, bikeHandlebarMatrices, false, false);
  addInstanced(g, unitBox, chromeMat, bikeBasketMatrices, false, false);
  addInstanced(g, unitBox, darkSlateMat, saddleMatrices, false, false);

  // ---- B. Low Trimmed Boxwood Hedge Strip Behind the Bike Racks (x = -319.2) ----
  const boxwoodTex = createBoxwoodTexture();
  boxwoodTex.repeat.set(16, 1.2);
  const boxwoodMat = new THREE.MeshStandardMaterial({ map: boxwoodTex, roughness: 0.92 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b7, roughness: 0.86 });

  const [hedgeX, hedgeZ] = toLocal(-319.2, 824.2);
  const hedgeLen = 49.0; // spans z = 799.7 .. 848.7, cleanly leaving walkway around Vstation!
  const hedgeCurb = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, hedgeLen + 0.4), curbMat);
  hedgeCurb.position.set(hedgeX, baseY + 0.08, hedgeZ);
  hedgeCurb.receiveShadow = true;
  const hedgeBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.64, hedgeLen), boxwoodMat);
  hedgeBody.position.set(hedgeX, baseY + 0.46, hedgeZ);
  hedgeBody.castShadow = true;
  hedgeBody.receiveShadow = true;
  const hedgeCrown = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, hedgeLen - 0.2), boxwoodMat);
  hedgeCrown.position.set(hedgeX, baseY + 0.82, hedgeZ);
  g.add(hedgeCurb, hedgeBody, hedgeCrown);

  // ---- C. "Vstation 青年志愿服务站" Red-and-White 3D Glass Kiosk @ (-316.2, 792.5) ----
  const kiosk = new THREE.Group();
  kiosk.name = 'vstation_volunteer_kiosk';
  const [kx, kz] = toLocal(-316.2, 792.5);
  kiosk.position.set(kx, baseY, kz);

  const kW = 3.1; // along X (-1.55 .. +1.55)
  const kD = 5.4; // along Z (-2.70 .. +2.70)
  const kH = 2.82; // clear glass wall height

  const kioskFrameMat = new THREE.MeshStandardMaterial({ color: 0xe9ecf0, roughness: 0.34, metalness: 0.48 });
  const kioskCrimsonMat = new THREE.MeshStandardMaterial({ color: 0xb62422, roughness: 0.42, metalness: 0.15 });
  const kioskGlassMat = new THREE.MeshStandardMaterial({
    color: 0xaed0e6,
    roughness: 0.1,
    metalness: 0.35,
    transparent: true,
    opacity: 0.34,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0xf0ebe2,
    roughness: 0.72,
    emissive: new THREE.Color(0xffe1a8),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(interiorWallMat);

  const ceilingLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: new THREE.Color(0xffe8b8),
    emissiveIntensity: 0.18,
    roughness: 0.2,
  });
  warmLightMats.push(ceilingLedMat);

  // Raised plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(kW + 0.18, 0.14, kD + 0.18), darkSlateMat);
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  kiosk.add(plinth);

  // Structural metal corner posts & intermediate window mullions (real 3D pavilion frame!)
  const postXs = [-kW * 0.5, kW * 0.5];
  const postZs = [-kD * 0.5, -kD * 0.16, kD * 0.18, kD * 0.5];
  for (const px of postXs) {
    for (const pz of postZs) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, kH, 0.11), kioskFrameMat);
      post.position.set(px, 0.14 + kH * 0.5, pz);
      post.castShadow = true;
      kiosk.add(post);
    }
  }
  // Base sill & upper transom beams
  for (const ty of [0.22, 1.05, kH + 0.08]) {
    const beamE = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, kD), kioskFrameMat);
    beamE.position.set(kW * 0.5, ty, 0);
    const beamW = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, kD), kioskFrameMat);
    beamW.position.set(-kW * 0.5, ty, 0);
    const beamN = new THREE.Mesh(new THREE.BoxGeometry(kW, 0.08, 0.09), kioskFrameMat);
    beamN.position.set(0, ty, -kD * 0.5);
    const beamS = new THREE.Mesh(new THREE.BoxGeometry(kW, 0.08, 0.09), kioskFrameMat);
    beamS.position.set(0, ty, kD * 0.5);
    kiosk.add(beamE, beamW, beamN, beamS);
  }

  // Transparent glass windows on east, north, south & upper west walls
  const glassE = new THREE.Mesh(new THREE.BoxGeometry(0.04, kH - 0.16, kD - 0.16), kioskGlassMat);
  glassE.position.set(kW * 0.5 - 0.02, 0.14 + kH * 0.5, 0);
  const glassN = new THREE.Mesh(new THREE.BoxGeometry(kW - 0.16, kH - 0.16, 0.04), kioskGlassMat);
  glassN.position.set(0, 0.14 + kH * 0.5, -kD * 0.5 + 0.02);
  const glassS = new THREE.Mesh(new THREE.BoxGeometry(kW - 0.16, kH - 0.16, 0.04), kioskGlassMat);
  glassS.position.set(0, 0.14 + kH * 0.5, kD * 0.5 - 0.02);
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, kH - 0.08, kD - 0.16), interiorWallMat);
  westWall.position.set(-kW * 0.5 + 0.06, 0.14 + kH * 0.5, 0);
  kiosk.add(glassE, glassN, glassS, westWall);

  // Exterior white volunteer poster display panels on southern & middle east bays (exact match to IMG_20240621_190233.jpg!)
  const poster0Mat = new THREE.MeshStandardMaterial({ map: createVstationPosterTexture(0), roughness: 0.55 });
  const poster1Mat = new THREE.MeshStandardMaterial({ map: createVstationPosterTexture(1), roughness: 0.55 });
  const pBoard0 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.08, 1.62), [poster0Mat, interiorWallMat, kioskFrameMat, kioskFrameMat, kioskFrameMat, kioskFrameMat]);
  pBoard0.position.set(kW * 0.5 + 0.02, 1.32, 1.78);
  const pBoard1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.08, 1.68), [poster1Mat, interiorWallMat, kioskFrameMat, kioskFrameMat, kioskFrameMat, kioskFrameMat]);
  pBoard1.position.set(kW * 0.5 + 0.02, 1.32, 0.04);
  kiosk.add(pBoard0, pBoard1);

  // Visible 3D Interior: warm service counter desk, chair, computer monitor & glowing ceiling LED panel
  const serviceDesk = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 2.2), interiorWallMat);
  serviceDesk.position.set(0.32, 0.6, -1.42);
  const deskAccent = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 2.15), kioskCrimsonMat);
  deskAccent.position.set(0.71, 0.58, -1.42);
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.48), darkSlateMat);
  monitor.position.set(0.18, 1.24, -1.42);
  const ceilingLed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 3.8), ceilingLedMat);
  ceilingLed.position.set(0, kH + 0.04, 0);
  kiosk.add(serviceDesk, deskAccent, monitor, ceilingLed);

  // Crimson Wrapped Top Fascia Canopy ("Vstation 青年志愿服务站") on all 4 sides!
  const fasciaTex = createVstationFasciaTexture();
  const fasciaFrontMat = new THREE.MeshStandardMaterial({
    map: fasciaTex,
    roughness: 0.38,
    metalness: 0.12,
    emissive: new THREE.Color(0xff9a8a),
    emissiveMap: fasciaTex,
    emissiveIntensity: 0.16,
  });
  signMats.push(fasciaFrontMat);

  const roofBox = new THREE.Mesh(
    new THREE.BoxGeometry(kW + 0.44, 0.58, kD + 0.44),
    [fasciaFrontMat, fasciaFrontMat, kioskFrameMat, kioskCrimsonMat, fasciaFrontMat, fasciaFrontMat],
  );
  roofBox.position.y = kH + 0.42;
  roofBox.castShadow = true;
  kiosk.add(roofBox);

  // Tiny white split-AC condenser sitting on the south roof corner (straight from IMG_20240621_190233.jpg!)
  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.78), kioskFrameMat);
  acUnit.position.set(-0.55, kH + 0.98, 1.95);
  kiosk.add(acUnit);

  // Warm doorway spill light pool outside Vstation
  const kioskPoolMat = new THREE.MeshBasicMaterial({
    map: createWarmGlowTexture('rgba(255,222,150,0.72)'),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glowPoolMats.push(kioskPoolMat);
  const kioskPool = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 5.2), kioskPoolMat);
  kioskPool.rotation.x = -Math.PI * 0.5;
  kioskPool.position.set(kW * 0.5 + 1.1, 0.025, -1.35);
  kiosk.add(kioskPool);

  g.add(kiosk);
  return g;
}

// ============================================================================
// 5. NW Commercial Corner Accent ("海情眼镜 / 漫时光 MM STUDIO")
//    World center (-374, 738), footprint 22m X × 18m Z -> X in [-385..-363], Z in [729..747]
//    Strictly clear of Peace St (-357..-321) AND Guangchang Rd (712..727)!
// ============================================================================

function buildNwCommercialCorner(
  nightWindowMats: THREE.MeshStandardMaterial[],
  signMats: THREE.MeshStandardMaterial[],
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'nw_commercial_corner_haiqing_mmstudio';

  const W = 22.0; // X: -11 .. +11 (world -385 .. -363)
  const D = 18.0; // Z: -9 .. +9 (world 729 .. 747)
  const H = 15.6; // 4-story commercial corner block

  const wallTex = createStoneGrainTexture('#d7d2c8', '#a69f93', 4, 3, 256);
  wallTex.repeat.set(3, 2);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a9, roughness: 0.76 });
  const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.65 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.36, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x192b3b, roughness: 0.12, metalness: 0.68 });
  const interiorWarmMat = new THREE.MeshStandardMaterial({
    color: 0x192b3b,
    roughness: 0.12,
    metalness: 0.68,
    emissive: new THREE.Color(0xffd690),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(interiorWarmMat);

  // Foundation skirt down to -3.0m
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 3.05, D + 0.8), darkBaseMat);
  skirt.position.set(0, -1.525, 0);
  g.add(skirt);

  // Main 4-story mass + crisp parapet & horizontal stone floor bands
  const core = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, H, D - 0.6), wallMat);
  core.position.set(0, H * 0.5, 0);
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 1.1, D + 0.4), trimMat);
  parapet.position.set(0, H + 0.55, 0);
  parapet.castShadow = true;
  g.add(parapet);

  const slabMatrices: THREE.Matrix4[] = [];
  const glassMatrices: THREE.Matrix4[] = [];
  const mullionMatrices: THREE.Matrix4[] = [];
  const litMatrices: THREE.Matrix4[] = [];

  for (const fy of [4.4, 8.1, 11.8, 15.4]) {
    pushBox(slabMatrices, 0, fy, 0, W + 0.25, 0.34, D + 0.25);
  }
  // Vertical stone facade piers framing deeply recessed commercial bays on East & North faces
  for (const pz of [-8.4, -4.15, 0.0, 4.15, 8.4]) {
    pushBox(slabMatrices, W * 0.5 - 0.12, H * 0.5, pz, 0.42, H, 0.72);
  }
  for (const px of [-10.3, -5.1, 0.0, 5.1, 10.3]) {
    pushBox(slabMatrices, px, H * 0.5, -D * 0.5 + 0.12, 0.72, H, 0.42);
  }

  // East (+X) & North (-Z) street-facing recessed 3D commercial windows (ground + 3 upper floors)
  const eastColsZ = [-6.2, -2.1, 2.1, 6.2];
  for (const cz of eastColsZ) {
    // Ground-floor recessed retail showcase (warm lit behind dark 3D mullions!)
    pushBox(litMatrices, W * 0.5 - 0.28, 2.1, cz, 0.14, 3.6, 3.3);
    pushBox(mullionMatrices, W * 0.5 - 0.19, 2.1, cz, 0.12, 3.6, 0.1);
    // Upper 3 floors recessed dark glass shop/studio windows
    for (let fl = 0; fl < 3; fl++) {
      const wy = 6.2 + fl * 3.7;
      if ((fl + Math.round(cz)) % 2 === 0) {
        pushBox(litMatrices, W * 0.5 - 0.28, wy, cz, 0.14, 2.35, 3.3);
      } else {
        pushBox(glassMatrices, W * 0.5 - 0.28, wy, cz, 0.14, 2.35, 3.3);
      }
      pushBox(mullionMatrices, W * 0.5 - 0.19, wy, cz, 0.12, 2.35, 0.09);
      pushBox(mullionMatrices, W * 0.5 - 0.19, wy - 1.2, cz, 0.26, 0.12, 3.46);
    }
  }

  const northColsX = [-7.6, -2.6, 2.6, 7.6];
  for (const cx of northColsX) {
    pushBox(litMatrices, cx, 2.1, -D * 0.5 + 0.28, 3.8, 3.6, 0.14);
    pushBox(mullionMatrices, cx, 2.1, -D * 0.5 + 0.19, 0.1, 3.6, 0.12);
    for (let fl = 0; fl < 3; fl++) {
      const wy = 6.2 + fl * 3.7;
      if (fl === 0 || cx > 0) {
        pushBox(litMatrices, cx, wy, -D * 0.5 + 0.28, 3.8, 2.35, 0.14);
      } else {
        pushBox(glassMatrices, cx, wy, -D * 0.5 + 0.28, 3.8, 2.35, 0.14);
      }
      pushBox(mullionMatrices, cx, wy, -D * 0.5 + 0.19, 0.09, 2.35, 0.12);
    }
  }

  // South (+Z) clean 3D recessed windows facing SINOER side lane
  for (const cx of [-6.0, 0, 6.0]) {
    for (let fl = 0; fl < 3; fl++) {
      pushBox(glassMatrices, cx, 6.2 + fl * 3.7, D * 0.5 - 0.28, 3.2, 2.2, 0.14);
    }
  }

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  addInstanced(g, unitBox, trimMat, slabMatrices, true, true);
  addInstanced(g, unitBox, glassMat, glassMatrices, false, false);
  addInstanced(g, unitBox, frameMat, mullionMatrices, false, false);
  addInstanced(g, unitBox, interiorWarmMat, litMatrices, false, false);

  // Red "海情眼镜" ground-floor commercial fascia (facing East toward Peace St)
  const haiqingSign = createSignboard('海情眼镜', '专业医学验光 · 诸城老字号', 9.2, 1.65, '#ba1f24', '#ffffff', '#ffdf7e');
  haiqingSign.rotation.y = Math.PI * 0.5;
  haiqingSign.position.set(W * 0.5 + 0.28, 4.45, 3.8);
  g.add(haiqingSign);
  signMats.push(haiqingSign.userData.signFrontMat);

  // Glowing Neon "漫时光 MM STUDIO" signboards (East facade upper corner + North facade return!)
  const mmTex = createMmStudioNeonTexture();
  const mmFrontMat = new THREE.MeshStandardMaterial({
    map: mmTex,
    roughness: 0.26,
    metalness: 0.15,
    emissive: new THREE.Color(0xffc6f0),
    emissiveMap: mmTex,
    emissiveIntensity: 0.24,
  });
  signMats.push(mmFrontMat);

  const mmEastSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 2.35, 7.6),
    [mmFrontMat, darkBaseMat, darkBaseMat, darkBaseMat, darkBaseMat, darkBaseMat],
  );
  mmEastSign.position.set(W * 0.5 + 0.28, 10.05, -4.2);
  g.add(mmEastSign);

  const mmNorthSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 2.35, 0.32),
    [darkBaseMat, darkBaseMat, darkBaseMat, darkBaseMat, darkBaseMat, mmFrontMat],
  );
  mmNorthSign.position.set(5.6, 10.05, -D * 0.5 - 0.28);
  g.add(mmNorthSign);

  return g;
}

// ============================================================================
// Public Export: Complete West Side of Cangwan Park Module Bundle
// ============================================================================

export function buildSinoerAndWestBank(): CangwanModuleBundle {
  const group = new THREE.Group();
  group.name = 'cangwan_sinoer_and_west_bank';

  const nightWindowMats: THREE.MeshStandardMaterial[] = [];
  const warmLightMats: THREE.MeshStandardMaterial[] = [];
  const signMats: THREE.MeshStandardMaterial[] = [];
  const glowPoolMats: THREE.MeshBasicMaterial[] = [];

  // 1. SINOER (希努尔) Grand Neoclassical Building @ world (-390, 794)
  const sinoer = buildSinoerBuilding(nightWindowMats, warmLightMats, signMats, glowPoolMats);
  const [snX, snZ] = toLocal(-390.0, 794.0);
  sinoer.position.set(snX, Y_WALK, snZ);
  group.add(sinoer);

  // 2. 22-Story Articulated Cream-White Residential High-Rise @ world (-392, 858)
  const residential = buildResidentialHighRise(nightWindowMats);
  const [resX, resZ] = toLocal(-392.0, 858.0);
  residential.position.set(resX, Y_WALK, resZ);
  group.add(residential);

  // 3. West-Shore Continuous Cantilevered Concrete Boardwalk, Exact-Picket Stainless Railing & Busker Stage
  const boardwalk = buildWestBoardwalkAndBuskerStage(nightWindowMats, warmLightMats, glowPoolMats);
  group.add(boardwalk);

  // 4. West Promenade Furniture (14 Public Bike Docks + 9 Bikes, Boxwood Hedge, Vstation Glass Kiosk)
  const furniture = buildWestPromenadeFurniture(nightWindowMats, warmLightMats, signMats, glowPoolMats);
  group.add(furniture);

  // 5. NW Commercial Corner ("海情眼镜 / 漫时光 MM STUDIO") @ world (-374, 738)
  const nwCorner = buildNwCommercialCorner(nightWindowMats, signMats);
  const [nwX, nwZ] = toLocal(-374.0, 738.0);
  nwCorner.position.set(nwX, Y_WALK, nwZ);
  group.add(nwCorner);

  return {
    group,
    nightWindowMats,
    warmLightMats,
    signMats,
    glowPoolMats,
  };
}
