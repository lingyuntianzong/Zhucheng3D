import * as THREE from 'three';
import { CapStyle, LocomotionState, PlayerState } from './types';

interface JointPose {
  pelvisY: number;
  pelvisZ: number;
  pelvisRotX: number;
  pelvisRotY: number;
  pelvisRotZ: number;
  spineRotX: number;
  spineRotY: number;
  spineRotZ: number;
  chestRotX: number;
  chestRotY: number;
  chestRotZ: number;
  neckRotX: number;
  neckRotY: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  shoulderLX: number;
  shoulderLY: number;
  shoulderLZ: number;
  shoulderRX: number;
  shoulderRY: number;
  shoulderRZ: number;
  elbowLX: number;
  elbowLZ: number;
  elbowRX: number;
  elbowRZ: number;
  handLX: number;
  handLZ: number;
  handRX: number;
  handRZ: number;
  hipLX: number;
  hipLY: number;
  hipLZ: number;
  hipRX: number;
  hipRY: number;
  hipRZ: number;
  kneeLX: number;
  kneeRX: number;
  footLX: number;
  footRX: number;
}

function createNeutralPose(): JointPose {
  return {
    pelvisY: 0.92,
    pelvisZ: 0,
    pelvisRotX: 0,
    pelvisRotY: 0,
    pelvisRotZ: 0,
    spineRotX: 0,
    spineRotY: 0,
    spineRotZ: 0,
    chestRotX: 0,
    chestRotY: 0,
    chestRotZ: 0,
    neckRotX: 0,
    neckRotY: 0,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    shoulderLX: 0.04,
    shoulderLY: 0,
    shoulderLZ: -0.07,
    shoulderRX: 0.04,
    shoulderRY: 0,
    shoulderRZ: 0.07,
    elbowLX: 0.16,
    elbowLZ: 0,
    elbowRX: 0.16,
    elbowRZ: 0,
    handLX: 0,
    handLZ: 0.04,
    handRX: 0,
    handRZ: -0.04,
    hipLX: 0,
    hipLY: 0,
    hipLZ: -0.02,
    hipRX: 0,
    hipRY: 0,
    hipRZ: 0.02,
    kneeLX: -0.03,
    kneeRX: -0.03,
    footLX: 0.03,
    footRX: 0.03,
  };
}

/**
 * High-resolution 512x512 procedural face texture mapped cleanly onto a sculpted head sphere
 * whose phiStart = PI/2 places canvas center (u=0.5) directly facing local -Z without mirroring:
 * - u < 0.5 (left on canvas) = +X (character right, viewer left)
 * - u > 0.5 (right on canvas) = -X (character left, viewer right)
 * Faithfully matches oardefault.jpg: warm fair skin, dark almond eyes with catchlights,
 * neat dark eyebrows, subtle short mustache & faint chin stubble, calm gentle smile.
 */
function createFaceTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base warm fair skin tone with smooth vertical ambient shading
  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0.0, '#efd0b8');
  baseGrad.addColorStop(0.35, '#f5d9c2');
  baseGrad.addColorStop(0.68, '#f1d2ba');
  baseGrad.addColorStop(0.88, '#e3be9f');
  baseGrad.addColorStop(1.0, '#d8b091');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle side-of-head & jaw contour warmth
  const cheekL = ctx.createRadialGradient(212, 304, 4, 212, 304, 34);
  cheekL.addColorStop(0, 'rgba(229, 152, 134, 0.24)');
  cheekL.addColorStop(1, 'rgba(229, 152, 134, 0.0)');
  ctx.fillStyle = cheekL;
  ctx.fillRect(160, 260, 100, 90);

  const cheekR = ctx.createRadialGradient(300, 304, 4, 300, 304, 34);
  cheekR.addColorStop(0, 'rgba(229, 152, 134, 0.24)');
  cheekR.addColorStop(1, 'rgba(229, 152, 134, 0.0)');
  ctx.fillStyle = cheekR;
  ctx.fillRect(252, 260, 100, 90);

  // Soft warm shadow along temples & jawline
  const jawShade = ctx.createRadialGradient(256, 275, 58, 256, 290, 145);
  jawShade.addColorStop(0, 'rgba(195, 142, 110, 0.0)');
  jawShade.addColorStop(0.75, 'rgba(182, 132, 102, 0.14)');
  jawShade.addColorStop(1, 'rgba(165, 118, 92, 0.22)');
  ctx.fillStyle = jawShade;
  ctx.fillRect(90, 160, 332, 275);

  // Subtle forehead highlight & nose bridge glow
  const foreheadGlow = ctx.createRadialGradient(256, 218, 6, 256, 224, 52);
  foreheadGlow.addColorStop(0, 'rgba(255, 244, 234, 0.34)');
  foreheadGlow.addColorStop(1, 'rgba(255, 244, 234, 0.0)');
  ctx.fillStyle = foreheadGlow;
  ctx.fillRect(190, 170, 132, 110);

  // Close-cropped dark hair hairline painted seamlessly underneath the 3D hair cap
  ctx.fillStyle = '#202228';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, 330);
  // Wrap cleanly along back of neck & around ears up to rounded forehead hairline
  ctx.bezierCurveTo(445, 326, 405, 302, 378, 278);
  ctx.bezierCurveTo(360, 242, 344, 212, 322, 190);
  ctx.bezierCurveTo(298, 172, 278, 168, 256, 168);
  ctx.bezierCurveTo(234, 168, 214, 172, 190, 190);
  ctx.bezierCurveTo(168, 212, 152, 242, 134, 278);
  ctx.bezierCurveTo(107, 302, 67, 326, 0, 330);
  ctx.closePath();
  ctx.fill();

  // Soft feathered hairline micro-strokes so transition onto forehead feels organic
  ctx.strokeStyle = 'rgba(34, 36, 44, 0.55)';
  ctx.lineWidth = 1.4;
  for (let i = -32; i <= 32; i++) {
    const t = i / 32;
    const hx = 256 + t * 66;
    const hy = 169 + t * t * 23;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 5);
    ctx.lineTo(hx + t * 1.5, hy + 4 + ((Math.abs(i * 7) % 3) - 1));
    ctx.stroke();
  }

  // Soft eye-socket shading & nose bridge contour
  const drawEyeSocketShade = (cx: number, cy: number) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 24);
    g.addColorStop(0, 'rgba(165, 118, 95, 0.22)');
    g.addColorStop(1, 'rgba(165, 118, 95, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 26, cy - 26, 52, 52);
  };
  drawEyeSocketShade(223, 272);
  drawEyeSocketShade(289, 272);

  // Neatly shaped dark eyebrows matching oardefault.jpg (slightly straight with clean outer taper)
  const drawBrow = (side: -1 | 1) => {
    const innerX = 256 + side * 14;
    const peakX = 256 + side * 37;
    const outerX = 256 + side * 52;
    ctx.save();
    ctx.fillStyle = '#25262b';
    ctx.beginPath();
    ctx.moveTo(innerX, 250.5);
    ctx.quadraticCurveTo(peakX, 244.5, outerX, 251.5);
    ctx.quadraticCurveTo(peakX, 250.2, innerX, 255.2);
    ctx.closePath();
    ctx.fill();

    // Fine individual brow hair texture lines
    ctx.strokeStyle = 'rgba(32, 33, 38, 0.55)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 12; k++) {
      const f = k / 11;
      const bx = THREE.MathUtils.lerp(innerX, outerX, f);
      const by = 251.5 - Math.sin(f * Math.PI) * 3.8;
      ctx.beginPath();
      ctx.moveTo(bx, by + 2.5);
      ctx.lineTo(bx + side * 2.5, by - 2.2);
      ctx.stroke();
    }
    ctx.restore();
  };
  drawBrow(-1);
  drawBrow(1);

  // Expressive calm dark almond eyes with sclera, warm dark-brown iris, pupil & dual catchlights
  const drawEye = (cx: number, cy: number, side: -1 | 1) => {
    // Subtle upper eyelid crease
    ctx.strokeStyle = 'rgba(145, 98, 76, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 14 * side, cy - 4.5);
    ctx.quadraticCurveTo(cx, cy - 10.5, cx + 14.5 * side, cy - 3.5);
    ctx.stroke();

    // Almond sclera shape
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 14 * side, cy + 0.5);
    ctx.quadraticCurveTo(cx - 1 * side, cy - 7.5, cx + 14.5 * side, cy - 0.5);
    ctx.quadraticCurveTo(cx + 1 * side, cy + 5.8, cx - 14 * side, cy + 0.5);
    ctx.closePath();
    ctx.fillStyle = '#f8f6f4';
    ctx.fill();
    ctx.clip();

    // Subtle upper lid shadow cast onto sclera
    const lidGrad = ctx.createLinearGradient(0, cy - 8, 0, cy + 6);
    lidGrad.addColorStop(0, 'rgba(95, 76, 72, 0.35)');
    lidGrad.addColorStop(0.35, 'rgba(95, 76, 72, 0.04)');
    lidGrad.addColorStop(1, 'rgba(95, 76, 72, 0.0)');
    ctx.fillStyle = lidGrad;
    ctx.fillRect(cx - 16, cy - 9, 32, 16);

    // Warm dark-espresso iris
    const irisGrad = ctx.createRadialGradient(cx, cy - 0.5, 1.5, cx, cy - 0.5, 6.8);
    irisGrad.addColorStop(0, '#171516');
    irisGrad.addColorStop(0.45, '#2b201b');
    irisGrad.addColorStop(0.85, '#3b2b22');
    irisGrad.addColorStop(1, '#1a1514');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - 0.4, 6.6, 0, Math.PI * 2);
    ctx.fill();

    // Deep pupil
    ctx.fillStyle = '#0e0d0f';
    ctx.beginPath();
    ctx.arc(cx, cy - 0.4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp specular catchlights (brings character alive!)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(cx - 2.1, cy - 2.2, 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(cx + 2.2, cy + 1.4, 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp upper lash line
    ctx.strokeStyle = '#1b191c';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 14.2 * side, cy + 0.4);
    ctx.quadraticCurveTo(cx - 1 * side, cy - 7.8, cx + 15 * side, cy - 0.6);
    ctx.stroke();

    // Subtle soft lower lash contour
    ctx.strokeStyle = 'rgba(92, 68, 58, 0.42)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - 11.5 * side, cy + 1.8);
    ctx.quadraticCurveTo(cx + 1 * side, cy + 5.6, cx + 12.5 * side, cy + 1.0);
    ctx.stroke();
  };
  drawEye(223, 272, -1);
  drawEye(289, 272, 1);

  // Subtle painted nose shading beneath the 3D nose bridge & nostrils
  ctx.fillStyle = 'rgba(176, 126, 98, 0.20)';
  ctx.beginPath();
  ctx.ellipse(256, 307, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(128, 86, 68, 0.34)';
  ctx.beginPath();
  ctx.ellipse(247.5, 309, 3.3, 1.8, -0.25, 0, Math.PI * 2);
  ctx.ellipse(264.5, 309, 3.3, 1.8, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Signature faint short mustache (cleanly parted at philtrum, faithful to oardefault.jpg!)
  ctx.save();
  ctx.strokeStyle = 'rgba(38, 36, 40, 0.56)';
  ctx.lineCap = 'round';
  for (let side of [-1, 1] as const) {
    for (let i = 0; i < 18; i++) {
      const f = i / 17;
      const mx = 256 + side * (4.5 + f * 17.5);
      const my = 320.5 + f * f * 5.2 + ((i * 13) % 3 - 1) * 0.7;
      ctx.lineWidth = 0.85 + (1 - f) * 0.45;
      ctx.beginPath();
      ctx.moveTo(mx, my - 1.6);
      ctx.lineTo(mx + side * 2.2, my + 2.3);
      ctx.stroke();
    }
  }
  // Soft stippled mustache undertone
  ctx.fillStyle = 'rgba(55, 48, 48, 0.14)';
  ctx.beginPath();
  ctx.ellipse(243, 323, 11, 3.2, -0.18, 0, Math.PI * 2);
  ctx.ellipse(269, 323, 11, 3.2, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Calm, friendly warm closed smile (faithful to oardefault.jpg)
  // Soft natural upper & lower lip tint
  ctx.fillStyle = 'rgba(205, 132, 120, 0.34)';
  ctx.beginPath();
  ctx.moveTo(235, 333.5);
  ctx.quadraticCurveTo(246, 329.2, 256, 331.2);
  ctx.quadraticCurveTo(266, 329.2, 277, 333.5);
  ctx.quadraticCurveTo(256, 338.8, 235, 333.5);
  ctx.fill();

  ctx.fillStyle = 'rgba(210, 140, 128, 0.30)';
  ctx.beginPath();
  ctx.moveTo(239, 335.2);
  ctx.quadraticCurveTo(256, 344.2, 273, 335.2);
  ctx.quadraticCurveTo(256, 337.2, 239, 335.2);
  ctx.fill();

  // Clean gentle smile seam line
  ctx.strokeStyle = 'rgba(118, 72, 64, 0.78)';
  ctx.lineWidth = 1.85;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(234.5, 332.8);
  ctx.quadraticCurveTo(256, 339.2, 277.5, 332.8);
  ctx.stroke();

  // Subtle lower-lip crease shadow
  ctx.strokeStyle = 'rgba(155, 108, 90, 0.35)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(246, 344.2);
  ctx.quadraticCurveTo(256, 347.2, 266, 344.2);
  ctx.stroke();

  // Signature subtle chin stubble / light whisker dots matching oardefault.jpg
  ctx.fillStyle = 'rgba(42, 40, 46, 0.44)';
  for (let i = 0; i < 42; i++) {
    const angle = ((i * 73) % 100) / 100;
    const spread = ((i * 37) % 100) / 100;
    const sx = 256 + (angle - 0.5) * 44;
    const sy = 354 + spread * 18 + Math.abs(angle - 0.5) * 5;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.75 + (i % 2) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint jawline stubble accents near chin corners
  ctx.fillStyle = 'rgba(48, 46, 52, 0.25)';
  for (let i = 0; i < 20; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2) / 9;
    const jx = 256 + side * (22 + k * 24);
    const jy = 360 - k * 14 + ((i * 19) % 5);
    ctx.beginPath();
    ctx.arc(jx, jy, 0.75, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Procedural 256x256 fine rib-knit sky-blue/periwinkle sweater texture + bumpMap */
function createSweaterTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#a1c4f2';
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const waleW = 8;
  const stitchH = 8;

  for (let x = 0; x < size; x += waleW) {
    // Vertical soft knit rib shading
    const ribGrad = ctx.createLinearGradient(x, 0, x + waleW, 0);
    ribGrad.addColorStop(0.0, 'rgba(116, 152, 206, 0.30)');
    ribGrad.addColorStop(0.42, 'rgba(196, 222, 255, 0.26)');
    ribGrad.addColorStop(0.58, 'rgba(190, 218, 254, 0.22)');
    ribGrad.addColorStop(1.0, 'rgba(116, 152, 206, 0.30)');
    ctx.fillStyle = ribGrad;
    ctx.fillRect(x, 0, waleW, size);

    const bRib = bctx.createLinearGradient(x, 0, x + waleW, 0);
    bRib.addColorStop(0.0, '#5a5a5a');
    bRib.addColorStop(0.5, '#a8a8a8');
    bRib.addColorStop(1.0, '#5a5a5a');
    bctx.fillStyle = bRib;
    bctx.fillRect(x, 0, waleW, size);

    // Fine knit V-stitches down each wale
    ctx.strokeStyle = 'rgba(235, 245, 255, 0.24)';
    ctx.lineWidth = 1.1;
    bctx.strokeStyle = '#d4d4d4';
    bctx.lineWidth = 1.2;
    for (let y = 0; y < size; y += stitchH) {
      ctx.beginPath();
      ctx.moveTo(x + 1.5, y + 1.5);
      ctx.lineTo(x + waleW * 0.5, y + stitchH - 1.5);
      ctx.lineTo(x + waleW - 1.5, y + 1.5);
      ctx.stroke();

      bctx.beginPath();
      bctx.moveTo(x + 1.5, y + 1.5);
      bctx.lineTo(x + waleW * 0.5, y + stitchH - 1.5);
      bctx.lineTo(x + waleW - 1.5, y + 1.5);
      bctx.stroke();
    }
  }

  // Subtle organic heather yarn micro-speckle
  for (let i = 0; i < 420; i++) {
    const gx = (i * 67) % size;
    const gy = (i * 113) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(92,126,180,0.06)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 3.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 3.2);

  return { map, bumpMap };
}

/** Procedural 256x256 short close-cropped hair grain texture */
function createHairTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#1f2127';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 59 + ((i * 17) % 13)) % size;
    const y = (i * 97 + ((i * 29) % 19)) % size;
    const len = 5 + (i % 7);
    const tone = i % 5 === 0 ? '#31353f' : i % 3 === 0 ? '#272a32' : '#16181d';
    ctx.strokeStyle = tone;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 1.6, y + len);
    ctx.stroke();

    bctx.strokeStyle = i % 2 === 0 ? '#a8a8a8' : '#484848';
    bctx.lineWidth = 1.0;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + ((i % 3) - 1) * 1.4, y + len);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 2.5);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.5, 2.5);

  return { map, bumpMap };
}

/** Subtle dark navy-charcoal trouser twill texture */
function createTrouserTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#273244';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
  ctx.lineWidth = 1.2;
  for (let i = -size; i < size * 2; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(10, 14, 24, 0.08)';
  for (let i = -size; i < size * 2; i += 12) {
    ctx.beginPath();
    ctx.moveTo(i + 3, 0);
    ctx.lineTo(i + 3 + size, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Subtle slate-charcoal woven wool texture for the mortarboard cap */
function createCapFabricTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4b4e57';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
    ctx.fillRect(x, 0, 1, size);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a refined, smooth sculpted human head geometry (centered at origin) with phiStart = PI/2
 * so u = 0.5 faces local -Z cleanly. Includes realistic oval cranium, gentle cheekbones,
 * subtly recessed eye sockets, and tapered jawline/chin matching oardefault.jpg.
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 44, 34, Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    let x = ux * 0.079;
    let y = uy * 0.116;
    let z = uz * 0.092;

    // Gentle cranial fullness at upper back skull
    if (uy > 0.1 && uz > 0.0) {
      const occiput = Math.sin(Math.min(1, uy) * Math.PI) * uz;
      z += occiput * 0.009;
      x *= 1 + occiput * 0.03;
    }

    // Refined jaw & chin tapering below eye line (matching oardefault.jpg's graceful oval jaw)
    if (uy < -0.05) {
      const t = Math.min(1, (-uy - 0.05) / 0.95);
      const frontMask = THREE.MathUtils.clamp((-uz + 0.35) / 1.1, 0, 1);
      // Taper width smoothly toward rounded chin
      const widthTaper = 1 - t * t * (0.24 + 0.14 * frontMask);
      x *= widthTaper;
      // Subtle lower jaw contour & gentle forward chin prominence
      const chinBump = Math.exp(-Math.pow((uy + 0.80) / 0.22, 2)) * Math.exp(-Math.pow(ux / 0.36, 2)) * frontMask;
      z -= chinBump * 0.0085;
      // Clean under-chin recess toward neck
      if (uy < -0.58 && uz > -0.15) {
        y += (-uy - 0.58) * 0.012;
      }
    }

    // Subtle cheekbones & very gentle eye-socket relief for glasses depth
    if (uz < -0.35) {
      const frontWeight = (-uz - 0.35) / 0.65;
      const eyeSocketL = Math.exp(-Math.pow((ux - 0.39) / 0.22, 2) - Math.pow((uy + 0.04) / 0.16, 2));
      const eyeSocketR = Math.exp(-Math.pow((ux + 0.39) / 0.22, 2) - Math.pow((uy + 0.04) / 0.16, 2));
      z += (eyeSocketL + eyeSocketR) * 0.0038 * frontWeight;

      const cheekL = Math.exp(-Math.pow((ux - 0.52) / 0.26, 2) - Math.pow((uy + 0.24) / 0.20, 2));
      const cheekR = Math.exp(-Math.pow((ux + 0.52) / 0.26, 2) - Math.pow((uy + 0.24) / 0.20, 2));
      z -= (cheekL + cheekR) * 0.0032 * frontWeight;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a fitted short close-cropped black hair cap that follows the exact rounded forehead hairline,
 * crisp sideburns, and tapered back nape seen in oardefault.jpg.
 */
function createHairCapGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 38, 28, Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const idx = geo.index!;

  // Deform vertices identically to head + subtle hair thickness
  const isHairVertex: boolean[] = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    // Hairline boundary as a function of azimuth:
    // Front (-Z): high neat rounded hairline at uy >= 0.44
    // Sides (|ux| high): dips cleanly down to temples/sideburns (uy >= -0.02)
    // Back (+Z): extends smoothly down to tapered nape (uy >= -0.40)
    const frontFactor = Math.max(0, -uz);
    const backFactor = Math.max(0, uz);
    const sideFactor = Math.abs(ux);

    const sideburnDip = Math.exp(-Math.pow((sideFactor - 0.94) / 0.16, 2)) * Math.exp(-Math.pow((uz + 0.18) / 0.24, 2));
    const hairlineY =
      0.08 +
      frontFactor * frontFactor * 0.39 -
      backFactor * 0.48 -
      sideburnDip * 0.24;

    const overHairline = uy >= hairlineY;
    isHairVertex[i] = overHairline;

    // Smooth feathering of thickness right near the hairline so cap never floats abruptly
    const margin = THREE.MathUtils.clamp((uy - hairlineY) / 0.18, 0, 1);
    const thick = 0.0022 + margin * 0.0046;

    let x = ux * (0.079 + thick);
    let y = uy * (0.116 + thick * 1.15);
    let z = uz * (0.092 + thick);

    if (uy > 0.1 && uz > 0.0) {
      const occiput = Math.sin(Math.min(1, uy) * Math.PI) * uz;
      z += occiput * 0.0095;
      x *= 1 + occiput * 0.032;
    }

    if (uy < -0.05) {
      const t = Math.min(1, (-uy - 0.05) / 0.95);
      x *= 1 - t * t * 0.22;
    }

    pos.setXYZ(i, x, y, z);
  }

  // Filter triangles to keep only those on the sculpted hair cap
  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    const b = idx.getX(i + 1);
    const c = idx.getX(i + 2);
    if (isHairVertex[a] || isHairVertex[b] || isHairVertex[c]) {
      // Drop triangles that dip way below hairline to keep edge crisp
      const ya = pos.getY(a);
      const yb = pos.getY(b);
      const yc = pos.getY(c);
      if (Math.min(ya, yb, yc) > -0.058) {
        kept.push(a, b, c);
      }
    }
  }

  geo.setIndex(kept);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a smooth anatomical sculpted torso section (oval cross-section with gentle chest/shoulder contour) */
function createSculptedTorsoGeometry(
  height: number,
  rings: { t: number; rx: number; rz: number; zShift?: number }[],
  radialSegs = 28,
): THREE.BufferGeometry {
  const ringCount = rings.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < ringCount; r++) {
    const { t, rx, rz, zShift = 0 } = rings[r];
    const y = t * height;
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Slightly squared-oval natural human ribcage cross-section
      const superFactor = 1 + 0.045 * Math.cos(4 * theta);
      const x = cosT * rx * superFactor;
      const z = sinT * rz * superFactor + zShift;

      positions.push(x, y, z);
      uvs.push(u * 2.0, t * 1.4);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Cap top & bottom cleanly so torso never shows hollow interior
  const bottomCenterIdx = positions.length / 3;
  positions.push(0, rings[0].t * height, rings[0].zShift ?? 0);
  uvs.push(0.5, 0);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(bottomCenterIdx, s, s + 1);
  }

  const topCenterIdx = positions.length / 3;
  const topRingStart = (ringCount - 1) * stride;
  positions.push(0, rings[ringCount - 1].t * height, rings[ringCount - 1].zShift ?? 0);
  uvs.push(0.5, 1);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(topCenterIdx, topRingStart + s + 1, topRingStart + s);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a smooth tapered anatomical limb segment extending downward from y = 0 to y = -length */
function createLimbGeometry(
  length: number,
  topRx: number,
  topRz: number,
  midRx: number,
  midRz: number,
  botRx: number,
  botRz: number,
  midT = 0.45,
  midZShift = 0,
  radialSegs = 20,
): THREE.BufferGeometry {
  const rings = [
    { t: 0.0, rx: topRx, rz: topRz, zShift: 0 },
    { t: midT * 0.5, rx: THREE.MathUtils.lerp(topRx, midRx, 0.55), rz: THREE.MathUtils.lerp(topRz, midRz, 0.55), zShift: midZShift * 0.5 },
    { t: midT, rx: midRx, rz: midRz, zShift: midZShift },
    { t: THREE.MathUtils.lerp(midT, 1.0, 0.55), rx: THREE.MathUtils.lerp(midRx, botRx, 0.55), rz: THREE.MathUtils.lerp(midRz, botRz, 0.55), zShift: midZShift * 0.45 },
    { t: 1.0, rx: botRx, rz: botRz, zShift: 0 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const { t, rx, rz, zShift } = rings[r];
    const y = -t * length;
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      positions.push(Math.cos(theta) * rx, y, Math.sin(theta) * rz + zShift);
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a smooth closed glasses lens rim curve matching oardefault.jpg's rectangular-tapered frame */
function createGlassesRimPoints(side: -1 | 1): THREE.Vector3[] {
  // Coordinates relative to single lens center (lens width ~0.056m, height ~0.040m)
  // side = +1 is character right (+X), side = -1 is character left (-X)
  const w = 0.0285;
  const h = 0.0205;
  const raw: [number, number][] = [
    [-w * 0.92, h * 0.96],  // inner-top
    [0, h * 1.0],           // top-mid
    [w * 0.95, h * 0.94],   // outer-top
    [w * 1.0, h * 0.25],    // outer-upper
    [w * 0.88, -h * 0.72],  // outer-bottom
    [w * 0.25, -h * 1.0],   // bottom-outer
    [-w * 0.42, -h * 0.94], // bottom-inner (gentle taper)
    [-w * 0.92, -h * 0.45], // inner-lower
    [-w * 0.98, h * 0.35],  // inner-upper
  ];

  // Mirror horizontally for left vs right eye, and curve very slightly along face wrap
  return raw.map(([px, py]) => {
    const x = px * side;
    const wrapZ = Math.abs(px) * Math.abs(px) * 4.5;
    return new THREE.Vector3(x, py, wrapZ);
  });
}

/** Creates a 5-pointed metallic gold star geometry for the chest lapel pin */
function createStarPinGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0005,
    bevelSize: 0.0004,
    bevelSegments: 2,
  });
}

/**
 * Refined 1.76m Stylized-Realistic 3D Human Character for Zhucheng3D.
 * Faithfully modeled from oardefault.jpg with:
 * - Sculpted ovoid head, 512x512 portrait face map, animated blinking eyelids, 3D ears & nose
 * - Short close-cropped black hair, 3D black-framed glasses with specular lenses
 * - Iconic graduation mortarboard cap (worn / floating / off) with dynamic physics tassel
 * - Light sky-blue rib-knit sweater, crisp white dress shirt collar & cuffs, gold star lapel pin
 * - Tailored dark navy-charcoal trousers, belt, and detailed casual urban sneakers
 * - Full 10-state smooth procedural skeletal animation + dedicated First-Person arms rig
 */
export class CharacterModel {
  readonly root = new THREE.Group();

  private readonly thirdPersonGroup = new THREE.Group();
  private readonly fpArmsGroup = new THREE.Group();

  // Skeletal hierarchy pivots
  private readonly pelvis = new THREE.Group();
  private readonly spine = new THREE.Group();
  private readonly chest = new THREE.Group();
  private readonly neck = new THREE.Group();
  private readonly head = new THREE.Group();

  private readonly shoulderL = new THREE.Group();
  private readonly elbowL = new THREE.Group();
  private readonly handL = new THREE.Group();

  private readonly shoulderR = new THREE.Group();
  private readonly elbowR = new THREE.Group();
  private readonly handR = new THREE.Group();

  private readonly hipL = new THREE.Group();
  private readonly kneeL = new THREE.Group();
  private readonly footL = new THREE.Group();

  private readonly hipR = new THREE.Group();
  private readonly kneeR = new THREE.Group();
  private readonly footR = new THREE.Group();

  // Facial & cap animated sub-pivots
  private readonly eyelidL: THREE.Mesh;
  private readonly eyelidR: THREE.Mesh;
  private readonly capPivot = new THREE.Group();
  private readonly tasselPivot = new THREE.Group();
  private readonly tasselSeg2 = new THREE.Group();

  // First-person dedicated sleeves & hands pivots
  private readonly fpArmL = new THREE.Group();
  private readonly fpArmR = new THREE.Group();

  // Resource tracking for clean dispose()
  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Mode & state tracking
  private isFirstPerson = false;
  private capStyle: CapStyle = 'worn';
  private capFloatBlend = 0;

  // Animation accumulators & smoothers
  private readonly currentPose: JointPose = createNeutralPose();
  private readonly targetPose: JointPose = createNeutralPose();
  private elapsed = 0;
  private walkPhase = 0;
  private swimPhase = 0;
  private climbPhase = 0;
  private mantleTimer = 0;
  private airTime = 0;
  private landBounce = 0;
  private prevLocomotion: LocomotionState = 'idle';
  private wasGrounded = true;

  // Blink state
  private blinkCooldown = 2.6;
  private blinkProgress = 0;
  private isBlinking = false;

  // Tassel dynamic spring-pendulum state
  private tasselAngleX = 0;
  private tasselAngleZ = 0;
  private tasselVelX = 0;
  private tasselVelZ = 0;
  private prevYaw = 0;
  private prevVx = 0;
  private prevVy = 0;
  private prevVz = 0;
  private hasPrevMotion = false;

  constructor() {
    this.root.name = 'ZhuchengPlayerCharacter';
    this.root.add(this.thirdPersonGroup);
    this.root.add(this.fpArmsGroup);
    this.fpArmsGroup.visible = false;

    // ------------------------------------------------------------------
    // 1. Procedural Textures & Shared Materials
    // ------------------------------------------------------------------
    const faceTex = this.track(createFaceTexture());
    const sweaterTex = createSweaterTextures();
    this.track(sweaterTex.map);
    this.track(sweaterTex.bumpMap);
    const hairTex = createHairTexture();
    this.track(hairTex.map);
    this.track(hairTex.bumpMap);
    const trouserTex = this.track(createTrouserTexture());
    const capTex = this.track(createCapFabricTexture());

    const skinMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf2d4bc,
        roughness: 0.62,
        metalness: 0.0,
      }),
    );

    const headMat = this.track(
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.58,
        metalness: 0.0,
      }),
    );

    const hairMat = this.track(
      new THREE.MeshStandardMaterial({
        map: hairTex.map,
        bumpMap: hairTex.bumpMap,
        bumpScale: 0.0028,
        roughness: 0.84,
        metalness: 0.04,
      }),
    );

    const glassesFrameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x191c22,
        roughness: 0.30,
        metalness: 0.16,
      }),
    );

    const glassesHingeMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xbcc4d0,
        roughness: 0.25,
        metalness: 0.85,
      }),
    );

    const glassesLensMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdff2ff,
        transparent: true,
        opacity: 0.22,
        roughness: 0.06,
        metalness: 0.05,
        reflectivity: 0.92,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    const capMat = this.track(
      new THREE.MeshStandardMaterial({
        map: capTex,
        roughness: 0.82,
        metalness: 0.03,
      }),
    );

    const capTrimMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x393c45,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );

    const tasselCordMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x2a2d35,
        roughness: 0.72,
        metalness: 0.05,
      }),
    );

    const goldMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xebc044,
        roughness: 0.24,
        metalness: 0.86,
      }),
    );

    const sweaterMat = this.track(
      new THREE.MeshStandardMaterial({
        map: sweaterTex.map,
        bumpMap: sweaterTex.bumpMap,
        bumpScale: 0.0038,
        roughness: 0.84,
        metalness: 0.0,
      }),
    );

    const sweaterRibMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x95b8eb,
        map: sweaterTex.map,
        bumpMap: sweaterTex.bumpMap,
        bumpScale: 0.0052,
        roughness: 0.86,
        metalness: 0.0,
      }),
    );

    const shirtWhiteMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf7f9fc,
        roughness: 0.56,
        metalness: 0.0,
      }),
    );

    const trouserMat = this.track(
      new THREE.MeshStandardMaterial({
        map: trouserTex,
        roughness: 0.82,
        metalness: 0.03,
      }),
    );

    const beltMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1e2129,
        roughness: 0.48,
        metalness: 0.14,
      }),
    );

    const buckleMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xbac3cf,
        roughness: 0.24,
        metalness: 0.88,
      }),
    );

    const sockMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xeaf0f7,
        roughness: 0.85,
        metalness: 0.0,
      }),
    );

    const shoeSoleMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf3f5f8,
        roughness: 0.65,
        metalness: 0.02,
      }),
    );

    const shoeNavyMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x2b3952,
        roughness: 0.72,
        metalness: 0.04,
      }),
    );

    const shoeAccentMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x92baf0,
        roughness: 0.62,
        metalness: 0.04,
      }),
    );

    const ribbonRedMat = this.track(new THREE.MeshStandardMaterial({ color: 0xc8393b, roughness: 0.62 }));
    const ribbonBlueMat = this.track(new THREE.MeshStandardMaterial({ color: 0x2d51a6, roughness: 0.62 }));
    const eyelidMat = this.track(new THREE.MeshStandardMaterial({ color: 0xebcbb2, roughness: 0.60 }));
    const lashRimMat = this.track(new THREE.MeshStandardMaterial({ color: 0x1d1b1e, roughness: 0.7 }));

    // ------------------------------------------------------------------
    // 2. Skeletal Hierarchy Setup (feet cleanly at y = 0, eyes at y = 1.62)
    // ------------------------------------------------------------------
    this.pelvis.position.set(0, 0.92, 0);
    this.thirdPersonGroup.add(this.pelvis);

    this.spine.position.set(0, 0.05, 0); // world y = 0.97
    this.pelvis.add(this.spine);

    this.chest.position.set(0, 0.21, 0); // world y = 1.18
    this.spine.add(this.chest);

    this.neck.position.set(0, 0.264, -0.004); // world y = 1.444
    this.chest.add(this.neck);

    this.head.position.set(0, 0.068, -0.004); // world y = 1.512
    this.neck.add(this.head);

    // Character LEFT = -X, Character RIGHT = +X (facing local -Z)
    this.shoulderL.position.set(-0.196, 0.214, 0.0); // world y = 1.394
    this.chest.add(this.shoulderL);
    this.elbowL.position.set(0, -0.280, 0);
    this.shoulderL.add(this.elbowL);
    this.handL.position.set(0, -0.260, 0);
    this.elbowL.add(this.handL);

    this.shoulderR.position.set(0.196, 0.214, 0.0);
    this.chest.add(this.shoulderR);
    this.elbowR.position.set(0, -0.280, 0);
    this.shoulderR.add(this.elbowR);
    this.handR.position.set(0, -0.260, 0);
    this.elbowR.add(this.handR);

    this.hipL.position.set(-0.098, -0.025, 0); // world y = 0.895
    this.pelvis.add(this.hipL);
    this.kneeL.position.set(0, -0.410, 0); // world y = 0.485
    this.hipL.add(this.kneeL);
    this.footL.position.set(0, -0.390, 0); // world y = 0.095
    this.kneeL.add(this.footL);

    this.hipR.position.set(0.098, -0.025, 0);
    this.pelvis.add(this.hipR);
    this.kneeR.position.set(0, -0.410, 0);
    this.hipR.add(this.kneeR);
    this.footR.position.set(0, -0.390, 0);
    this.kneeR.add(this.footR);

    // ------------------------------------------------------------------
    // 3. Pelvis & Belt
    // ------------------------------------------------------------------
    const pelvisGeo = this.track(
      createSculptedTorsoGeometry(0.19, [
        { t: 0.0, rx: 0.145, rz: 0.098 },
        { t: 0.35, rx: 0.166, rz: 0.108, zShift: 0.005 },
        { t: 0.72, rx: 0.162, rz: 0.105, zShift: 0.002 },
        { t: 1.0, rx: 0.150, rz: 0.098 },
      ]),
    );
    const pelvisMesh = this.makeMesh(pelvisGeo, trouserMat);
    pelvisMesh.position.set(0, -0.088, 0);
    this.pelvis.add(pelvisMesh);

    // Tailored dark leather belt + brushed metallic buckle
    const beltGeo = this.track(
      createSculptedTorsoGeometry(0.036, [
        { t: 0.0, rx: 0.155, rz: 0.103 },
        { t: 1.0, rx: 0.154, rz: 0.102 },
      ]),
    );
    const beltMesh = this.makeMesh(beltGeo, beltMat);
    beltMesh.position.set(0, 0.038, 0);
    this.pelvis.add(beltMesh);

    const buckleGeo = this.track(new THREE.BoxGeometry(0.044, 0.038, 0.014));
    const buckleMesh = this.makeMesh(buckleGeo, buckleMat);
    buckleMesh.position.set(0, 0.056, -0.104);
    this.pelvis.add(buckleMesh);

    const buckleInnerGeo = this.track(new THREE.BoxGeometry(0.026, 0.022, 0.015));
    const buckleInner = this.makeMesh(buckleInnerGeo, beltMat);
    buckleInner.position.set(0, 0.056, -0.1045);
    this.pelvis.add(buckleInner);

    // ------------------------------------------------------------------
    // 4. Sculpted Light Sky-Blue Knit Sweater (Spine + Chest + Ribbed Hem)
    // ------------------------------------------------------------------
    const hemGeo = this.track(
      createSculptedTorsoGeometry(0.058, [
        { t: 0.0, rx: 0.158, rz: 0.106 },
        { t: 0.5, rx: 0.162, rz: 0.109 },
        { t: 1.0, rx: 0.157, rz: 0.105 },
      ]),
    );
    const hemMesh = this.makeMesh(hemGeo, sweaterRibMat);
    hemMesh.position.set(0, 0.016, 0);
    this.spine.add(hemMesh);

    const lowerTorsoGeo = this.track(
      createSculptedTorsoGeometry(0.225, [
        { t: 0.0, rx: 0.155, rz: 0.104 },
        { t: 0.35, rx: 0.158, rz: 0.107, zShift: -0.002 },
        { t: 0.75, rx: 0.172, rz: 0.114, zShift: -0.004 },
        { t: 1.0, rx: 0.180, rz: 0.116, zShift: -0.004 },
      ]),
    );
    const lowerTorsoMesh = this.makeMesh(lowerTorsoGeo, sweaterMat);
    lowerTorsoMesh.position.set(0, 0.055, 0);
    this.spine.add(lowerTorsoMesh);

    const upperChestGeo = this.track(
      createSculptedTorsoGeometry(0.278, [
        { t: 0.0, rx: 0.172, rz: 0.112, zShift: -0.003 },
        { t: 0.38, rx: 0.192, rz: 0.116, zShift: -0.005 },
        { t: 0.76, rx: 0.198, rz: 0.106, zShift: -0.002 },
        { t: 0.90, rx: 0.158, rz: 0.088, zShift: 0.0 },
        { t: 1.0, rx: 0.084, rz: 0.072, zShift: -0.002 },
      ]),
    );
    const upperChestMesh = this.makeMesh(upperChestGeo, sweaterMat);
    upperChestMesh.position.set(0, -0.01, 0);
    this.chest.add(upperChestMesh);

    // Sleek natural tapered shoulder blend (no bulky pads!) connecting chest smoothly into sleeves
    const yokeGeo = this.track(new THREE.SphereGeometry(0.058, 18, 14));
    for (const side of [-1, 1] as const) {
      const yoke = this.makeMesh(yokeGeo, sweaterMat);
      yoke.scale.set(1.16, 0.72, 0.94);
      yoke.position.set(side * 0.168, 0.210, 0.0);
      this.chest.add(yoke);
    }

    // Ribbed V-neck sweater trim framing the white shirt collar (smooth continuous V-curve)
    const vTrimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.068, 0.270, -0.082),
      new THREE.Vector3(-0.040, 0.228, -0.105),
      new THREE.Vector3(0.0, 0.186, -0.123),
      new THREE.Vector3(0.040, 0.228, -0.105),
      new THREE.Vector3(0.068, 0.270, -0.082),
    ]);
    const vTrimGeo = this.track(new THREE.TubeGeometry(vTrimCurve, 24, 0.0085, 8, false));
    const vTrimMesh = this.makeMesh(vTrimGeo, sweaterRibMat);
    this.chest.add(vTrimMesh);

    // ------------------------------------------------------------------
    // 5. Crisp White Collared Dress Shirt (peeking from sweater neckline!)
    // ------------------------------------------------------------------
    // Inner white shirt placket V-fill aligned with upper chest slope
    const placketShape = new THREE.Shape();
    placketShape.moveTo(0, -0.086);
    placketShape.lineTo(-0.066, 0.024);
    placketShape.lineTo(0.066, 0.024);
    placketShape.closePath();
    const placketGeo = this.track(
      new THREE.ExtrudeGeometry(placketShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.002,
        bevelSegments: 2,
      }),
    );
    const placketMesh = this.makeMesh(placketGeo, shirtWhiteMat);
    placketMesh.position.set(0, 0.268, -0.088);
    placketMesh.rotation.x = 0.44;
    this.chest.add(placketMesh);

    // Subtle white shirt neckband wrapping around base of neck
    const collarBandGeo = this.track(new THREE.CylinderGeometry(0.064, 0.072, 0.046, 22));
    const collarBand = this.makeMesh(collarBandGeo, shirtWhiteMat);
    collarBand.position.set(0, 0.278, -0.004);
    this.chest.add(collarBand);

    // Crisp folded 3D left & right pointed white dress shirt collar flaps (prominently visible like oardefault.jpg!)
    const makeCollarFlapGeo = (side: -1 | 1): THREE.ExtrudeGeometry => {
      const flap = new THREE.Shape();
      if (side === 1) {
        flap.moveTo(0.0, 0.0);
        flap.lineTo(0.082, -0.012);
        flap.lineTo(0.072, -0.096);
        flap.lineTo(0.014, -0.058);
      } else {
        flap.moveTo(0.0, 0.0);
        flap.lineTo(-0.014, -0.058);
        flap.lineTo(-0.072, -0.096);
        flap.lineTo(-0.082, -0.012);
      }
      flap.closePath();
      return this.track(
        new THREE.ExtrudeGeometry(flap, {
          depth: 0.007,
          bevelEnabled: true,
          bevelThickness: 0.002,
          bevelSize: 0.0018,
          bevelSegments: 2,
        }),
      );
    };

    const collarFlapR = this.makeMesh(makeCollarFlapGeo(1), shirtWhiteMat);
    collarFlapR.position.set(0.012, 0.284, -0.072);
    collarFlapR.rotation.set(0.36, -0.28, -0.08);
    this.chest.add(collarFlapR);

    const collarFlapL = this.makeMesh(makeCollarFlapGeo(-1), shirtWhiteMat);
    collarFlapL.position.set(-0.012, 0.284, -0.072);
    collarFlapL.rotation.set(0.36, 0.28, 0.08);
    this.chest.add(collarFlapL);

    // Small pearl shirt button centered in V-opening
    const shirtBtnGeo = this.track(new THREE.CylinderGeometry(0.0052, 0.0052, 0.003, 12));
    shirtBtnGeo.rotateX(Math.PI / 2);
    const shirtBtn = this.makeMesh(shirtBtnGeo, shirtWhiteMat);
    shirtBtn.position.set(0, 0.232, -0.106);
    shirtBtn.rotation.x = 0.44;
    this.chest.add(shirtBtn);

    // ------------------------------------------------------------------
    // 6. Subtle Gold Star Medal Lapel Pin (Left Chest, homage to oardefault.jpg!)
    // ------------------------------------------------------------------
    const lapelPin = new THREE.Group();
    lapelPin.position.set(-0.094, 0.148, -0.108);
    lapelPin.rotation.set(0.10, 0.30, 0);
    this.chest.add(lapelPin);

    // Refined miniature red-white-blue vertical ribbon tab
    const stripeGeo = this.track(new THREE.BoxGeometry(0.0052, 0.022, 0.003));
    const sRed = this.makeMesh(stripeGeo, ribbonRedMat);
    sRed.position.set(-0.0054, 0.012, 0);
    const sWhite = this.makeMesh(stripeGeo, shirtWhiteMat);
    sWhite.position.set(0, 0.012, 0);
    const sBlue = this.makeMesh(stripeGeo, ribbonBlueMat);
    sBlue.position.set(0.0054, 0.012, 0);
    lapelPin.add(sRed, sWhite, sBlue);

    // Miniature metallic gold medallion + raised 5-pointed star
    const medalDiscGeo = this.track(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0032, 20));
    medalDiscGeo.rotateX(Math.PI / 2);
    const medalDisc = this.makeMesh(medalDiscGeo, goldMat);
    medalDisc.position.set(0, -0.006, -0.001);
    lapelPin.add(medalDisc);

    const medalRimGeo = this.track(new THREE.TorusGeometry(0.0132, 0.0016, 8, 20));
    const medalRim = this.makeMesh(medalRimGeo, goldMat);
    medalRim.position.set(0, -0.006, -0.0024);
    lapelPin.add(medalRim);

    const starGeo = this.track(createStarPinGeometry(0.0085, 0.0038, 0.0018));
    const starMesh = this.makeMesh(starGeo, goldMat);
    starMesh.position.set(0, -0.006, -0.0038);
    lapelPin.add(starMesh);

    // ------------------------------------------------------------------
    // 7. Neck, Sculpted Head, 3D Nose, Ears, Blinking Eyelids, Hair, Glasses & Cap
    // ------------------------------------------------------------------
    const neckGeo = this.track(new THREE.CylinderGeometry(0.053, 0.060, 0.095, 20));
    const neckMesh = this.makeMesh(neckGeo, skinMat);
    neckMesh.position.set(0, 0.036, 0);
    this.neck.add(neckMesh);

    // Head center sits cleanly atop fuller natural neck -> world y ≈ 1.602, eye line y ≈ 1.59!
    const headCenter = new THREE.Group();
    headCenter.position.set(0, 0.088, -0.006);
    this.head.add(headCenter);

    const headGeo = this.track(createSculptedHeadGeometry());
    const headMesh = this.makeMesh(headGeo, headMat);
    headCenter.add(headMesh);

    // Subtle sculpted 3D nose bridge & rounded tip matching oardefault.jpg
    const noseGroup = new THREE.Group();
    noseGroup.position.set(0, -0.022, -0.089);
    headCenter.add(noseGroup);

    const noseBridgeGeo = this.track(new THREE.CapsuleGeometry(0.0072, 0.022, 6, 12));
    const noseBridge = this.makeMesh(noseBridgeGeo, skinMat);
    noseBridge.scale.set(0.95, 1.0, 0.85);
    noseBridge.position.set(0, 0.008, -0.001);
    noseBridge.rotation.x = 0.28;
    noseGroup.add(noseBridge);

    const noseTipGeo = this.track(new THREE.SphereGeometry(0.0105, 14, 12));
    const noseTip = this.makeMesh(noseTipGeo, skinMat);
    noseTip.scale.set(1.12, 0.86, 0.88);
    noseTip.position.set(0, -0.006, -0.0055);
    noseGroup.add(noseTip);

    const nostrilGeo = this.track(new THREE.SphereGeometry(0.0068, 10, 8));
    for (const side of [-1, 1] as const) {
      const wing = this.makeMesh(nostrilGeo, skinMat);
      wing.scale.set(1.0, 0.78, 0.85);
      wing.position.set(side * 0.0085, -0.0085, -0.0012);
      noseGroup.add(wing);
    }

    // 3D Sculpted Ears (with subtle outer pinna & concha contour)
    const earOuterGeo = this.track(new THREE.SphereGeometry(0.020, 14, 12));
    const earInnerGeo = this.track(new THREE.SphereGeometry(0.012, 10, 8));
    for (const side of [-1, 1] as const) {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.079, -0.014, 0.004);
      earGroup.rotation.set(0.06, -side * 0.26, -side * 0.12);
      headCenter.add(earGroup);

      const outer = this.makeMesh(earOuterGeo, skinMat);
      outer.scale.set(0.38, 1.32, 0.72);
      earGroup.add(outer);

      const inner = this.makeMesh(earInnerGeo, eyelidMat);
      inner.scale.set(0.28, 1.0, 0.55);
      inner.position.set(side * 0.0025, -0.001, -0.002);
      earGroup.add(inner);
    }

    // Animated Blinking Eyelid Shells (tucked neatly at upper eye crease until blink)
    const eyelidGeo = this.track(new THREE.SphereGeometry(0.0145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52));
    const makeEyelid = (side: -1 | 1): THREE.Mesh => {
      const lid = new THREE.Mesh(eyelidGeo, eyelidMat);
      lid.scale.set(1.18, 0.72, 0.42);
      lid.position.set(side * 0.032, -0.0055, -0.0805);
      lid.rotation.y = -side * 0.34;
      lid.visible = false;
      const lash = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.014, 0.0011, 6, 12, Math.PI)), lashRimMat);
      lash.rotation.x = Math.PI / 2;
      lid.add(lash);
      headCenter.add(lid);
      return lid;
    };
    this.eyelidL = makeEyelid(-1);
    this.eyelidR = makeEyelid(1);

    // Short Close-Cropped Black Hair Cap
    const hairGeo = this.track(createHairCapGeometry());
    const hairMesh = this.makeMesh(hairGeo, hairMat);
    headCenter.add(hairMesh);

    // ------------------------------------------------------------------
    // 8. Signature 3D Black-Framed Glasses (matching oardefault.jpg!)
    // ------------------------------------------------------------------
    const glassesGroup = new THREE.Group();
    glassesGroup.position.set(0, -0.012, -0.0985);
    headCenter.add(glassesGroup);

    const lensOffsetX = 0.0365;
    for (const side of [-1, 1] as const) {
      const rimPts = createGlassesRimPoints(side);
      const rimCurve = new THREE.CatmullRomCurve3(rimPts, true, 'centripetal', 0.25);
      const rimGeo = this.track(new THREE.TubeGeometry(rimCurve, 32, 0.0029, 8, true));
      const rimMesh = this.makeMesh(rimGeo, glassesFrameMat);
      rimMesh.position.set(side * lensOffsetX, 0, 0);
      glassesGroup.add(rimMesh);

      // Slightly thicker stylized brow-bar accent along top rim (matches oardefault.jpg!)
      const browBarGeo = this.track(new THREE.BoxGeometry(0.056, 0.0046, 0.0048));
      const browBar = this.makeMesh(browBarGeo, glassesFrameMat);
      browBar.position.set(side * lensOffsetX, 0.0205, 0.0012);
      browBar.rotation.y = -side * 0.06;
      glassesGroup.add(browBar);

      // Glossy semi-transparent glass lens (no shadow casting!)
      const lensShape = new THREE.Shape(rimPts.map((p) => new THREE.Vector2(p.x, p.y)));
      const lensGeo = this.track(new THREE.ShapeGeometry(lensShape, 16));
      const lensMesh = new THREE.Mesh(lensGeo, glassesLensMat);
      lensMesh.position.set(side * lensOffsetX, 0, 0.0012);
      lensMesh.castShadow = false;
      lensMesh.receiveShadow = false;
      glassesGroup.add(lensMesh);

      // Subtle brushed silver metallic hinge dot on outer upper temple corner
      const hingeGeo = this.track(new THREE.BoxGeometry(0.0055, 0.0038, 0.0058));
      const hingeMesh = this.makeMesh(hingeGeo, glassesHingeMat);
      hingeMesh.position.set(side * (lensOffsetX + 0.0305), 0.0175, 0.005);
      glassesGroup.add(hingeMesh);

      // Thin black temple arm seamlessly bridging outer rim lug back smoothly over the 3D ear
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (lensOffsetX + 0.0268), 0.0185, 0.0034),
        new THREE.Vector3(side * (lensOffsetX + 0.0315), 0.0175, 0.0055),
        new THREE.Vector3(side * 0.0795, 0.0165, 0.048),
        new THREE.Vector3(side * 0.0835, 0.0145, 0.098),
        new THREE.Vector3(side * 0.0815, 0.006, 0.114),
        new THREE.Vector3(side * 0.0785, -0.016, 0.120),
      ]);
      const armGeo = this.track(new THREE.TubeGeometry(armCurve, 18, 0.0022, 6, false));
      const armMesh = this.makeMesh(armGeo, glassesFrameMat);
      glassesGroup.add(armMesh);
    }

    // Arched nose bridge between the two rims
    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.012, 0.014, 0.0015),
      new THREE.Vector3(0, 0.0175, -0.0012),
      new THREE.Vector3(0.012, 0.014, 0.0015),
    ]);
    const bridgeGeo = this.track(new THREE.TubeGeometry(bridgeCurve, 10, 0.0027, 7, false));
    const bridgeMesh = this.makeMesh(bridgeGeo, glassesFrameMat);
    glassesGroup.add(bridgeMesh);

    // ------------------------------------------------------------------
    // 9. Iconic Graduation Mortarboard Cap (学士帽) + Articulated Dynamic Tassel
    // ------------------------------------------------------------------
    this.capPivot.position.set(0, 0.088, 0.004);
    headCenter.add(this.capPivot);

    // Fitted skullcap dome sitting cleanly on crown
    const skullPts: THREE.Vector2[] = [
      new THREE.Vector2(0.083, 0.0),
      new THREE.Vector2(0.084, 0.022),
      new THREE.Vector2(0.078, 0.048),
      new THREE.Vector2(0.056, 0.066),
      new THREE.Vector2(0.001, 0.074),
    ];
    const skullGeo = this.track(new THREE.LatheGeometry(skullPts, 28));
    const skullMesh = this.makeMesh(skullGeo, capMat);
    skullMesh.scale.set(1.0, 1.0, 1.13);
    this.capPivot.add(skullMesh);

    // Subtle lower headband piping on skullcap
    const capBandGeo = this.track(new THREE.TorusGeometry(0.0835, 0.0038, 8, 28));
    capBandGeo.rotateX(Math.PI / 2);
    const capBand = this.makeMesh(capBandGeo, capTrimMat);
    capBand.scale.set(1.0, 1.0, 1.13);
    capBand.position.set(0, 0.004, 0);
    this.capPivot.add(capBand);

    // Flat diamond-oriented square mortarboard (0.35m x 0.35m, corner pointing forward -Z!)
    const boardHalf = 0.175;
    const boardShape = new THREE.Shape();
    boardShape.moveTo(-boardHalf, -boardHalf);
    boardShape.lineTo(boardHalf, -boardHalf);
    boardShape.lineTo(boardHalf, boardHalf);
    boardShape.lineTo(-boardHalf, boardHalf);
    boardShape.closePath();

    const boardGeo = this.track(
      new THREE.ExtrudeGeometry(boardShape, {
        depth: 0.009,
        bevelEnabled: true,
        bevelThickness: 0.0022,
        bevelSize: 0.0022,
        bevelSegments: 2,
      }),
    );
    boardGeo.rotateX(-Math.PI / 2);
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0, 0.071, 0.002);
    boardGroup.rotation.x = -0.055; // Slight refined scholarly back-tilt
    this.capPivot.add(boardGroup);

    const boardMesh = this.makeMesh(boardGeo, capMat);
    boardMesh.rotation.y = Math.PI / 4; // Classic mortarboard diamond orientation (front point toward -Z)
    boardGroup.add(boardMesh);

    // Top center fabric button
    const topBtnGeo = this.track(new THREE.CylinderGeometry(0.0095, 0.011, 0.007, 14));
    const topBtn = this.makeMesh(topBtnGeo, capTrimMat);
    topBtn.position.set(0, 0.013, 0);
    boardGroup.add(topBtn);

    // Top tassel cord running smoothly from center button across to right side edge (+X)
    const topCordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0145, 0),
      new THREE.Vector3(0.088, 0.0135, -0.010),
      new THREE.Vector3(0.168, 0.012, -0.020),
      new THREE.Vector3(0.184, 0.006, -0.022),
    ]);
    const topCordGeo = this.track(new THREE.TubeGeometry(topCordCurve, 14, 0.0026, 6, false));
    const topCordMesh = this.makeMesh(topCordGeo, tasselCordMat);
    boardGroup.add(topCordMesh);

    // Articulated multi-segment swinging tassel hanging off the right side (+X)
    this.tasselPivot.position.set(0.184, 0.006, -0.022);
    boardGroup.add(this.tasselPivot);

    const dropCord1Geo = this.track(new THREE.CylinderGeometry(0.0025, 0.0025, 0.076, 8));
    const dropCord1 = this.makeMesh(dropCord1Geo, tasselCordMat);
    dropCord1.position.set(0, -0.038, 0);
    this.tasselPivot.add(dropCord1);

    this.tasselSeg2.position.set(0, -0.076, 0);
    this.tasselPivot.add(this.tasselSeg2);

    // Decorative gold-brass clasp band + tassel gather knot
    const claspGeo = this.track(new THREE.CylinderGeometry(0.0058, 0.0062, 0.011, 12));
    const claspMesh = this.makeMesh(claspGeo, goldMat);
    claspMesh.position.set(0, -0.005, 0);
    this.tasselSeg2.add(claspMesh);

    const fringeCoreGeo = this.track(new THREE.CylinderGeometry(0.0064, 0.0135, 0.056, 12));
    const fringeCore = this.makeMesh(fringeCoreGeo, tasselCordMat);
    fringeCore.position.set(0, -0.038, 0);
    this.tasselSeg2.add(fringeCore);

    // Individual outer fringe strands for crisp silhouette detail
    const strandGeo = this.track(new THREE.CylinderGeometry(0.0014, 0.0018, 0.054, 5));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const strand = this.makeMesh(strandGeo, i % 2 === 0 ? tasselCordMat : capTrimMat);
      strand.position.set(Math.cos(a) * 0.0082, -0.039, Math.sin(a) * 0.0082);
      strand.rotation.z = -Math.cos(a) * 0.11;
      strand.rotation.x = Math.sin(a) * 0.11;
      this.tasselSeg2.add(strand);
    }

    // ------------------------------------------------------------------
    // 10. Sculpted Arms, Sweater Cuffs, Peeking White Shirt Cuffs & 3D Hands
    // ------------------------------------------------------------------
    const shoulderJointGeo = this.track(new THREE.SphereGeometry(0.051, 16, 14));
    const upperArmGeo = this.track(createLimbGeometry(0.280, 0.050, 0.052, 0.046, 0.048, 0.042, 0.044, 0.45, 0.003));
    const elbowJointGeo = this.track(new THREE.SphereGeometry(0.045, 14, 12));
    const forearmGeo = this.track(createLimbGeometry(0.232, 0.044, 0.046, 0.041, 0.043, 0.035, 0.036, 0.35, 0.002));
    const ribCuffGeo = this.track(new THREE.CylinderGeometry(0.0355, 0.0335, 0.032, 18));
    const shirtCuffGeo = this.track(new THREE.CylinderGeometry(0.0315, 0.0305, 0.020, 18));

    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, hand: THREE.Group, side: -1 | 1) => {
      const sCap = this.makeMesh(shoulderJointGeo, sweaterMat);
      shoulder.add(sCap);

      const uArm = this.makeMesh(upperArmGeo, sweaterMat);
      shoulder.add(uArm);

      const eCap = this.makeMesh(elbowJointGeo, sweaterMat);
      elbow.add(eCap);

      const fArm = this.makeMesh(forearmGeo, sweaterMat);
      elbow.add(fArm);

      // Ribbed sky-blue sweater wrist cuff
      const cuff = this.makeMesh(ribCuffGeo, sweaterRibMat);
      cuff.position.set(0, -0.240, 0);
      elbow.add(cuff);

      // Crisp white dress shirt cuff peeking cleanly below sweater cuff!
      const whiteCuff = this.makeMesh(shirtCuffGeo, shirtWhiteMat);
      whiteCuff.position.set(0, -0.258, 0);
      elbow.add(whiteCuff);

      // Sculpted 3D Hand (palms facing inward toward thighs, thumbs forward -Z)
      this.buildHandGeometryInto(hand, side, skinMat);
    };

    buildArm(this.shoulderL, this.elbowL, this.handL, -1);
    buildArm(this.shoulderR, this.elbowR, this.handR, 1);

    // ------------------------------------------------------------------
    // 11. Tailored Slim Navy-Charcoal Trousers & Detailed Casual Urban Sneakers
    // ------------------------------------------------------------------
    const hipJointGeo = this.track(new THREE.SphereGeometry(0.082, 16, 14));
    const thighGeo = this.track(createLimbGeometry(0.410, 0.083, 0.088, 0.072, 0.077, 0.056, 0.060, 0.42, -0.004));
    const kneeJointGeo = this.track(new THREE.SphereGeometry(0.057, 16, 14));
    const calfGeo = this.track(createLimbGeometry(0.360, 0.056, 0.060, 0.057, 0.064, 0.042, 0.045, 0.32, 0.008));
    const trouserHemGeo = this.track(new THREE.CylinderGeometry(0.044, 0.043, 0.022, 18));
    const sockGeo = this.track(new THREE.CylinderGeometry(0.036, 0.035, 0.048, 16));

    const buildLeg = (hip: THREE.Group, knee: THREE.Group, foot: THREE.Group, side: -1 | 1) => {
      const hCap = this.makeMesh(hipJointGeo, trouserMat);
      hip.add(hCap);

      const thigh = this.makeMesh(thighGeo, trouserMat);
      hip.add(thigh);

      const kCap = this.makeMesh(kneeJointGeo, trouserMat);
      knee.add(kCap);

      const calf = this.makeMesh(calfGeo, trouserMat);
      knee.add(calf);

      const tHem = this.makeMesh(trouserHemGeo, trouserMat);
      tHem.position.set(0, -0.355, 0);
      knee.add(tHem);

      const sock = this.makeMesh(sockGeo, sockMat);
      sock.position.set(0, -0.378, 0);
      knee.add(sock);

      this.buildSneakerInto(foot, side, shoeSoleMat, shoeNavyMat, shoeAccentMat, shirtWhiteMat);
    };

    buildLeg(this.hipL, this.kneeL, this.footL, -1);
    buildLeg(this.hipR, this.kneeR, this.footR, 1);

    // ------------------------------------------------------------------
    // 12. Dedicated First-Person Sleeves & Hands Rig (fpArmsGroup)
    // ------------------------------------------------------------------
    this.buildFirstPersonArms(sweaterMat, sweaterRibMat, shirtWhiteMat, skinMat);
  }

  private track<T extends { dispose: () => void }>(res: T): T {
    this.disposables.push(res);
    return res;
  }

  private makeMesh(geo: THREE.BufferGeometry, mat: THREE.Material, castShadow = true): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Builds a refined 3D hand with sculpted palm, slightly curled fingers block, and forward thumb */
  private buildHandGeometryInto(parent: THREE.Group, side: -1 | 1, skinMat: THREE.Material, castShadow = true): void {
    // Wrist oval bridge
    const wristGeo = this.track(new THREE.SphereGeometry(0.025, 12, 10));
    const wrist = this.makeMesh(wristGeo, skinMat, castShadow);
    wrist.scale.set(0.75, 0.9, 1.08);
    wrist.position.set(0, -0.012, 0);
    parent.add(wrist);

    // Sculpted palm (thinner along X, wider front-to-back along Z so palm faces inward!)
    const palmGeo = this.track(new THREE.CapsuleGeometry(0.024, 0.044, 6, 12));
    const palm = this.makeMesh(palmGeo, skinMat, castShadow);
    palm.scale.set(0.56, 1.0, 1.32);
    palm.position.set(0, -0.056, -0.002);
    parent.add(palm);

    // Four slightly curved fingers grouped smoothly with natural stepped lengths
    const fingerSpecs = [
      { z: -0.025, len: 0.050, r: 0.0076 }, // index
      { z: -0.009, len: 0.056, r: 0.0078 }, // middle
      { z: 0.008, len: 0.051, r: 0.0074 },  // ring
      { z: 0.023, len: 0.040, r: 0.0066 },  // pinky
    ];
    for (const f of fingerSpecs) {
      const fGeo = this.track(new THREE.CapsuleGeometry(f.r, f.len, 5, 8));
      const fMesh = this.makeMesh(fGeo, skinMat, castShadow);
      fMesh.position.set(-side * 0.005, -0.104 - f.len * 0.28, f.z);
      // Gentle natural inward finger curl
      fMesh.rotation.z = -side * 0.16;
      parent.add(fMesh);
    }

    // Distinct 3D angled thumb on the forward-medial edge (-Z, slightly inward)
    const thumbGeo = this.track(new THREE.CapsuleGeometry(0.0088, 0.036, 5, 8));
    const thumb = this.makeMesh(thumbGeo, skinMat, castShadow);
    thumb.position.set(-side * 0.012, -0.072, -0.036);
    thumb.rotation.set(0.42, 0, -side * 0.28);
    parent.add(thumb);
  }

  /** Builds a detailed casual urban sneaker resting cleanly with sole bottom at local y = -0.095 */
  private buildSneakerInto(
    foot: THREE.Group,
    side: -1 | 1,
    soleMat: THREE.Material,
    navyMat: THREE.Material,
    accentMat: THREE.Material,
    laceMat: THREE.Material,
  ): void {
    // Crisp off-white rubber outsole & sculpted midsole (bottom strictly at y = -0.095)
    const soleShape = new THREE.Shape();
    soleShape.moveTo(-0.040, 0.068);
    soleShape.quadraticCurveTo(0, 0.078, 0.040, 0.068);
    soleShape.quadraticCurveTo(0.049, 0.0, 0.047, -0.115);
    soleShape.quadraticCurveTo(0.045, -0.184, 0, -0.188);
    soleShape.quadraticCurveTo(-0.045, -0.184, -0.047, -0.115);
    soleShape.quadraticCurveTo(-0.049, 0.0, -0.040, 0.068);
    soleShape.closePath();

    const soleGeo = this.track(
      new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.0025,
        bevelSegments: 2,
      }),
    );
    soleGeo.rotateX(Math.PI / 2);
    const soleMesh = this.makeMesh(soleGeo, soleMat);
    // ExtrudeGeometry rotated +PI/2 puts local z=0..0.022 along -y (so y goes from 0 down to -0.022, bevel -0.025)
    soleMesh.position.set(0, -0.070, 0);
    foot.add(soleMesh);

    // Main navy sneaker upper body (heel + quarter)
    const upperGeo = this.track(new THREE.CapsuleGeometry(0.043, 0.115, 8, 16));
    upperGeo.rotateX(Math.PI / 2);
    const upperMesh = this.makeMesh(upperGeo, navyMat);
    upperMesh.scale.set(1.04, 0.84, 1.15);
    upperMesh.position.set(0, -0.044, -0.036);
    foot.add(upperMesh);

    // Padded ankle collar rim
    const collarGeo = this.track(new THREE.TorusGeometry(0.041, 0.011, 8, 18));
    collarGeo.rotateX(Math.PI / 2);
    const collarMesh = this.makeMesh(collarGeo, navyMat);
    collarMesh.scale.set(0.95, 1.0, 1.16);
    collarMesh.position.set(0, -0.016, 0.008);
    foot.add(collarMesh);

    // Crisp off-white rounded rubber toe cap
    const toeCapGeo = this.track(new THREE.SphereGeometry(0.044, 16, 12));
    const toeCap = this.makeMesh(toeCapGeo, soleMat);
    toeCap.scale.set(1.02, 0.62, 1.24);
    toeCap.position.set(0, -0.058, -0.132);
    foot.add(toeCap);

    // Sky-blue stylized side accent stripes (echoing the sweater!)
    const stripeGeo = this.track(new THREE.BoxGeometry(0.006, 0.014, 0.088));
    for (const s of [-1, 1] as const) {
      const stripe = this.makeMesh(stripeGeo, accentMat);
      stripe.position.set(s * 0.044, -0.052, -0.038);
      stripe.rotation.x = 0.08;
      stripe.rotation.y = s * side * 0.02;
      foot.add(stripe);
    }

    // Sneaker tongue
    const tongueGeo = this.track(new THREE.BoxGeometry(0.046, 0.042, 0.016));
    const tongue = this.makeMesh(tongueGeo, navyMat);
    tongue.position.set(0, -0.022, -0.055);
    tongue.rotation.x = -0.58;
    foot.add(tongue);

    // 4 crisp white lace cross-bars over the instep
    const laceGeo = this.track(new THREE.CapsuleGeometry(0.0026, 0.036, 4, 8));
    laceGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const lace = this.makeMesh(laceGeo, laceMat);
      lace.position.set(0, -0.022 - i * 0.009, -0.062 - i * 0.016);
      foot.add(lace);
    }
  }

  /** Builds the dedicated First-Person sleeves + white shirt cuffs + 3D hands rig */
  private buildFirstPersonArms(
    sweaterMat: THREE.Material,
    sweaterRibMat: THREE.Material,
    shirtWhiteMat: THREE.Material,
    skinMat: THREE.Material,
  ): void {
    const fpSleeveGeo = this.track(createLimbGeometry(0.30, 0.048, 0.050, 0.042, 0.044, 0.034, 0.036, 0.4, 0));
    const fpRibGeo = this.track(new THREE.CylinderGeometry(0.035, 0.033, 0.032, 18));
    const fpShirtCuffGeo = this.track(new THREE.CylinderGeometry(0.031, 0.030, 0.020, 18));

    const buildFpArm = (armGroup: THREE.Group, side: -1 | 1) => {
      // Orient sleeve to extend forward along -Z from shoulder/elbow toward wrist & hand
      const armInner = new THREE.Group();
      armInner.rotation.x = Math.PI / 2; // Maps limb -Y axis directly onto -Z forward!
      armGroup.add(armInner);

      const sleeve = this.makeMesh(fpSleeveGeo, sweaterMat, false);
      armInner.add(sleeve);

      const ribCuff = this.makeMesh(fpRibGeo, sweaterRibMat, false);
      ribCuff.position.set(0, -0.302, 0);
      armInner.add(ribCuff);

      const whiteCuff = this.makeMesh(fpShirtCuffGeo, shirtWhiteMat, false);
      whiteCuff.position.set(0, -0.320, 0);
      armInner.add(whiteCuff);

      const fpHand = new THREE.Group();
      fpHand.position.set(0, -0.328, 0);
      // Natural slightly inward-angled hand view in first person
      fpHand.rotation.y = side * 0.18;
      this.buildHandGeometryInto(fpHand, side, skinMat, false);
      armInner.add(fpHand);
    };

    buildFpArm(this.fpArmL, -1);
    buildFpArm(this.fpArmR, 1);

    this.fpArmsGroup.add(this.fpArmL, this.fpArmR);
  }

  setFirstPerson(isFirstPerson: boolean): void {
    this.isFirstPerson = isFirstPerson;
    this.thirdPersonGroup.visible = !isFirstPerson;
    this.fpArmsGroup.visible = isFirstPerson;
    this.hasPrevMotion = false;
  }

  setCapStyle(style: CapStyle): void {
    this.capStyle = style;
    this.capPivot.visible = style !== 'off';
  }

  getCapStyle(): CapStyle {
    return this.capStyle;
  }

  setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  getEyeHeight(locomotion: LocomotionState): number {
    switch (locomotion) {
      case 'run':
        return 1.54;
      case 'jump':
        return 1.58;
      case 'fall':
        return 1.56;
      case 'swim_idle':
        return 1.30;
      case 'swim_move':
        return 1.18;
      case 'dive':
        return 1.10;
      case 'climb':
      case 'mantle':
        return 1.48;
      case 'idle':
      case 'walk':
      default:
        return 1.62;
    }
  }

  update(dt: number, state: PlayerState, lookPitch: number): void {
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.05);
    this.elapsed += clampedDt;

    // Detect locomotion transitions (landing absorption & mantle start)
    if (state.locomotion === 'mantle' && this.prevLocomotion !== 'mantle') {
      this.mantleTimer = 0;
    }
    if (state.grounded && !this.wasGrounded && (this.prevLocomotion === 'fall' || this.prevLocomotion === 'jump')) {
      this.landBounce = Math.min(1, 0.45 + this.airTime * 0.9);
    }
    if (state.locomotion === 'jump' || state.locomotion === 'fall') {
      this.airTime += clampedDt;
    } else {
      this.airTime = 0;
    }
    if (this.landBounce > 0) {
      this.landBounce = Math.max(0, this.landBounce - clampedDt * 4.4);
    }
    this.prevLocomotion = state.locomotion;
    this.wasGrounded = state.grounded;

    // Advance continuous animation cycles
    const horizSpeed = Math.hypot(state.vx, state.vz);
    if (state.locomotion === 'walk') {
      this.walkPhase += clampedDt * THREE.MathUtils.clamp(horizSpeed * 2.55, 4.2, 8.6);
    } else if (state.locomotion === 'run') {
      this.walkPhase += clampedDt * THREE.MathUtils.clamp(horizSpeed * 1.92, 8.8, 14.2);
    } else if (state.locomotion === 'swim_move' || state.locomotion === 'dive') {
      const swimRate = state.locomotion === 'dive' ? 4.6 : THREE.MathUtils.clamp(2.8 + horizSpeed * 0.95, 3.6, 7.6);
      this.swimPhase += clampedDt * swimRate;
    } else if (state.locomotion === 'swim_idle') {
      this.swimPhase += clampedDt * 2.4;
    } else if (state.locomotion === 'climb') {
      const climbSpeed = Math.hypot(state.vy, horizSpeed);
      if (climbSpeed > 0.08) {
        const dir = state.vy < -0.15 ? -1 : 1;
        this.climbPhase += clampedDt * THREE.MathUtils.clamp(climbSpeed * 3.1, 2.2, 8.2) * dir;
      }
    } else if (state.locomotion === 'mantle') {
      this.mantleTimer = Math.min(1, this.mantleTimer + clampedDt * 2.15);
    }

    // Update third-person full-body procedural animation & secondary motion
    if (!this.isFirstPerson) {
      this.computeTargetPose(state, lookPitch, horizSpeed);
      const blendRate =
        state.locomotion === 'mantle' || state.locomotion === 'jump'
          ? 16.0
          : state.locomotion === 'run' || state.locomotion === 'climb'
            ? 14.0
            : 10.5;
      const alpha = 1 - Math.exp(-blendRate * clampedDt);
      this.blendPose(this.currentPose, this.targetPose, alpha);
      this.applyPoseToRig(this.currentPose);
      this.updateBlink(clampedDt);
      this.updateCapAndTassel(clampedDt, state);
    } else {
      this.updateFirstPersonArms(clampedDt, state, lookPitch, horizSpeed);
    }
  }

  private computeTargetPose(state: PlayerState, lookPitch: number, horizSpeed: number): void {
    const p = this.targetPose;
    const t = this.elapsed;
    const breath = Math.sin(t * 2.1);

    // Reset to clean neutral standing baseline
    p.pelvisY = 0.92;
    p.pelvisZ = 0;
    p.pelvisRotX = 0;
    p.pelvisRotY = 0;
    p.pelvisRotZ = 0;
    p.spineRotX = 0;
    p.spineRotY = 0;
    p.spineRotZ = 0;
    p.chestRotX = breath * 0.015;
    p.chestRotY = 0;
    p.chestRotZ = 0;
    p.neckRotX = THREE.MathUtils.clamp(lookPitch * 0.24, -0.28, 0.30);
    p.neckRotY = 0;
    p.headRotX = THREE.MathUtils.clamp(lookPitch * 0.36, -0.36, 0.38);
    p.headRotY = 0;
    p.headRotZ = 0;
    p.shoulderLX = 0.04;
    p.shoulderLY = 0;
    p.shoulderLZ = -0.075;
    p.shoulderRX = 0.04;
    p.shoulderRY = 0;
    p.shoulderRZ = 0.075;
    p.elbowLX = 0.16;
    p.elbowLZ = 0;
    p.elbowRX = 0.16;
    p.elbowRZ = 0;
    p.handLX = 0;
    p.handLZ = 0.04;
    p.handRX = 0;
    p.handRZ = -0.04;
    p.hipLX = 0;
    p.hipLY = 0;
    p.hipLZ = -0.02;
    p.hipRX = 0;
    p.hipRY = 0;
    p.hipRZ = 0.02;
    p.kneeLX = -0.03;
    p.kneeRX = -0.03;
    p.footLX = 0.03;
    p.footRX = 0.03;

    switch (state.locomotion) {
      case 'idle': {
        const sway = Math.sin(t * 1.15);
        p.pelvisY = 0.92 + breath * 0.004;
        p.pelvisRotZ = sway * 0.014;
        p.spineRotZ = -sway * 0.012;
        p.chestRotX = breath * 0.022;
        p.shoulderLZ = -0.075 - breath * 0.014;
        p.shoulderRZ = 0.075 + breath * 0.014;
        p.shoulderLX = 0.04 + Math.sin(t * 1.05 + 0.4) * 0.028;
        p.shoulderRX = 0.04 - Math.sin(t * 1.05 + 0.4) * 0.028;
        p.elbowLX = 0.17 + breath * 0.025;
        p.elbowRX = 0.17 + breath * 0.025;
        p.headRotY = Math.sin(t * 0.55) * 0.06;
        p.headRotZ = Math.sin(t * 0.8) * 0.02;
        break;
      }

      case 'walk': {
        const w = this.walkPhase;
        const s = Math.sin(w);
        const c = Math.cos(w);
        const amp = THREE.MathUtils.clamp(horizSpeed / 3.4, 0.55, 1.15);

        p.pelvisY = 0.916 + Math.abs(c) * 0.026 * amp;
        p.pelvisRotX = -0.045 * amp;
        p.pelvisRotY = s * 0.085 * amp;
        p.pelvisRotZ = c * 0.026 * amp;
        p.spineRotX = -0.025 * amp;
        p.chestRotY = -s * 0.11 * amp;
        p.chestRotZ = -c * 0.022 * amp;

        // Bipedal leg cycle
        p.hipLX = s * 0.50 * amp;
        p.hipRX = -s * 0.50 * amp;

        const swingL = Math.max(0, Math.sin(w + 0.55));
        const swingR = Math.max(0, Math.sin(w + Math.PI + 0.55));
        p.kneeLX = -0.08 - swingL * 0.72 * amp;
        p.kneeRX = -0.08 - swingR * 0.72 * amp;

        p.footLX = Math.sin(w - 0.85) * 0.24 * amp;
        p.footRX = Math.sin(w + Math.PI - 0.85) * 0.24 * amp;

        // Natural counter-swinging arms
        p.shoulderLX = -s * 0.40 * amp;
        p.shoulderRX = s * 0.40 * amp;
        p.shoulderLZ = -0.085;
        p.shoulderRZ = 0.085;
        p.elbowLX = 0.24 + Math.max(0, -s) * 0.36 * amp;
        p.elbowRX = 0.24 + Math.max(0, s) * 0.36 * amp;
        break;
      }

      case 'run': {
        const w = this.walkPhase;
        const s = Math.sin(w);
        const c = Math.cos(w);
        const amp = THREE.MathUtils.clamp(horizSpeed / 6.8, 0.72, 1.18);

        // Dynamic ~14° forward athletic lean with level head
        p.pelvisY = 0.865 + Math.abs(c) * 0.056 * amp;
        p.pelvisRotX = -0.135;
        p.spineRotX = -0.11;
        p.pelvisRotY = s * 0.14 * amp;
        p.pelvisRotZ = c * 0.042 * amp;
        p.chestRotY = -s * 0.20 * amp;
        p.chestRotZ = -c * 0.032 * amp;
        p.neckRotX += 0.12;
        p.headRotX += 0.10;

        // Energetic high-knee stride
        p.hipLX = s * 0.88 * amp + 0.12;
        p.hipRX = -s * 0.88 * amp + 0.12;

        const tuckL = Math.max(0, Math.sin(w + 0.65));
        const tuckR = Math.max(0, Math.sin(w + Math.PI + 0.65));
        p.kneeLX = -0.18 - tuckL * 1.32 * amp;
        p.kneeRX = -0.18 - tuckR * 1.32 * amp;

        p.footLX = Math.sin(w - 0.9) * 0.38 * amp - 0.08;
        p.footRX = Math.sin(w + Math.PI - 0.9) * 0.38 * amp - 0.08;

        // Pumping bent elbows (~95°)
        p.shoulderLX = -s * 0.86 * amp + 0.06;
        p.shoulderRX = s * 0.86 * amp + 0.06;
        p.shoulderLZ = -0.14;
        p.shoulderRZ = 0.14;
        p.elbowLX = 1.48 + Math.max(0, -s) * 0.34;
        p.elbowRX = 1.48 + Math.max(0, s) * 0.34;
        break;
      }

      case 'jump': {
        const rise = THREE.MathUtils.clamp(state.vy / 6.5, -0.4, 1.0);
        p.pelvisY = 0.95 + rise * 0.04;
        p.pelvisRotX = -0.12;
        p.spineRotX = -0.06;
        p.chestRotX = 0.05;
        // Athletic staggered launch tuck
        p.hipLX = 0.62;
        p.kneeLX = -0.96;
        p.footLX = -0.28;
        p.hipRX = -0.24;
        p.kneeRX = -0.48;
        p.footRX = -0.35;
        // Balanced airborne arms
        p.shoulderLX = 0.68;
        p.shoulderLZ = -0.34;
        p.elbowLX = 0.92;
        p.shoulderRX = -0.18;
        p.shoulderRZ = 0.36;
        p.elbowRX = 0.82;
        break;
      }

      case 'fall': {
        const flutter = Math.sin(t * 7.5);
        p.pelvisY = 0.91;
        p.pelvisRotX = -0.08;
        p.spineRotX = -0.05;
        // Ready-to-land staggered bent knees
        p.hipLX = 0.34;
        p.kneeLX = -0.58;
        p.footLX = -0.20;
        p.hipRX = 0.12;
        p.kneeRX = -0.72;
        p.footRX = -0.26;
        // Arms spread slightly outward for air balance
        p.shoulderLX = 0.42 + flutter * 0.08;
        p.shoulderLZ = -0.54 - flutter * 0.06;
        p.elbowLX = 0.62;
        p.shoulderRX = 0.34 - flutter * 0.08;
        p.shoulderRZ = 0.54 + flutter * 0.06;
        p.elbowRX = 0.62;
        break;
      }

      case 'swim_idle': {
        const s = this.swimPhase;
        const scull = Math.sin(s);
        const scullC = Math.cos(s);

        // Upright water treading (water surface at chest height, eyes ~1.30m)
        p.pelvisY = 0.62 + Math.sin(s * 0.85) * 0.036;
        p.pelvisRotX = -0.14;
        p.spineRotX = -0.05;
        p.neckRotX += 0.12;
        p.headRotX += 0.08;

        // Gentle horizontal sculling arms
        p.shoulderLX = 0.42 + scullC * 0.18;
        p.shoulderLZ = -0.68 - scull * 0.28;
        p.elbowLX = 0.68 + scull * 0.18;
        p.shoulderRX = 0.42 + scullC * 0.18;
        p.shoulderRZ = 0.68 + scull * 0.28;
        p.elbowRX = 0.68 + scull * 0.18;

        // Steady gentle treading kicks
        const kick = Math.sin(s * 1.9);
        p.hipLX = 0.28 + kick * 0.26;
        p.hipRX = 0.28 - kick * 0.26;
        p.kneeLX = -0.45 - Math.max(0, -kick) * 0.42;
        p.kneeRX = -0.45 - Math.max(0, kick) * 0.42;
        p.footLX = -0.48;
        p.footRX = -0.48;
        break;
      }

      case 'swim_move': {
        const s = this.swimPhase;
        const fastBlend = THREE.MathUtils.clamp((horizSpeed - 2.2) / 2.2, 0, 1);

        // Natural ~66° forward swimming posture keeps head/glasses cleanly above water & legs kicking inside water
        p.pelvisY = 0.86 + Math.sin(s) * 0.025;
        p.pelvisZ = 0.12;
        p.pelvisRotX = -1.14;
        p.spineRotX = -0.06;

        // Lift head comfortably above water to look ahead
        const breatheTurn = fastBlend * Math.max(0, Math.sin(s * 0.5)) * 0.38;
        p.neckRotX = 0.58 + THREE.MathUtils.clamp(lookPitch * 0.2, -0.2, 0.25);
        p.headRotX = 0.54 + THREE.MathUtils.clamp(lookPitch * 0.25, -0.2, 0.25);
        p.headRotY = breatheTurn;

        // Breaststroke (moderate) blended smoothly with Freestyle Crawl (fast)
        const bsReach = Math.sin(s);
        const bsSweep = Math.cos(s);
        const bsShLX = 1.95 + bsReach * 0.95;
        const bsShLZ = -0.22 - Math.max(0, -bsSweep) * 1.05;
        const bsElLX = 0.35 + Math.max(0, -bsReach) * 1.05;

        const fsL = s;
        const fsR = s + Math.PI;
        // Full alternating crawl sweep
        const fsShLX = 1.45 + Math.sin(fsL) * 1.55;
        const fsShLZ = -0.25 - Math.max(0, Math.cos(fsL)) * 0.55;
        const fsElLX = 0.28 + Math.max(0, Math.cos(fsL)) * 1.15;

        const fsShRX = 1.45 + Math.sin(fsR) * 1.55;
        const fsShRZ = 0.25 + Math.max(0, Math.cos(fsR)) * 0.55;
        const fsElRX = 0.28 + Math.max(0, Math.cos(fsR)) * 1.15;

        p.shoulderLX = THREE.MathUtils.lerp(bsShLX, fsShLX, fastBlend);
        p.shoulderLZ = THREE.MathUtils.lerp(bsShLZ, fsShLZ, fastBlend);
        p.elbowLX = THREE.MathUtils.lerp(bsElLX, fsElLX, fastBlend);

        p.shoulderRX = THREE.MathUtils.lerp(bsShLX, fsShRX, fastBlend);
        p.shoulderRZ = THREE.MathUtils.lerp(-bsShLZ, fsShRZ, fastBlend);
        p.elbowRX = THREE.MathUtils.lerp(bsElLX, fsElRX, fastBlend);

        p.pelvisRotZ = Math.sin(s) * 0.22 * fastBlend;
        p.chestRotZ = Math.sin(s) * 0.14 * fastBlend;

        // Steady rhythmic flutter kick with pointed toes
        const kick = Math.sin(s * 2.5);
        p.hipLX = kick * 0.28;
        p.hipRX = -kick * 0.28;
        p.kneeLX = -0.16 - Math.max(0, -kick) * 0.36;
        p.kneeRX = -0.16 - Math.max(0, kick) * 0.36;
        p.footLX = -0.58;
        p.footRX = -0.58;
        break;
      }

      case 'dive': {
        const s = this.swimPhase;
        const divePitchMod = THREE.MathUtils.clamp(lookPitch * 0.42, -0.45, 0.45);

        // Streamlined underwater horizontal breaststroke / dolphin kick
        p.pelvisY = 0.86;
        p.pelvisZ = 0.16;
        p.pelvisRotX = -1.48 + divePitchMod;
        p.spineRotX = Math.sin(s * 1.5) * 0.10;
        p.chestRotX = Math.sin(s * 1.5 - 0.5) * 0.08;
        p.neckRotX = 0.55;
        p.headRotX = 0.52;

        // Smooth streamlined underwater breaststroke pull
        const pull = Math.sin(s);
        const wide = Math.max(0, -Math.cos(s));
        p.shoulderLX = 2.05 + pull * 0.92;
        p.shoulderLZ = -0.18 - wide * 1.08;
        p.elbowLX = 0.26 + Math.max(0, -pull) * 0.95;

        p.shoulderRX = 2.05 + pull * 0.92;
        p.shoulderRZ = 0.18 + wide * 1.08;
        p.elbowRX = 0.26 + Math.max(0, -pull) * 0.95;

        // Synchronized undulating dolphin / frog kick
        const wave = Math.sin(s * 1.5 - 1.1);
        p.hipLX = wave * 0.34;
        p.hipRX = wave * 0.34;
        p.kneeLX = -0.22 - Math.max(0, -wave) * 0.54;
        p.kneeRX = -0.22 - Math.max(0, -wave) * 0.54;
        p.footLX = -0.64;
        p.footRX = -0.64;
        break;
      }

      case 'climb': {
        const c = this.climbPhase;
        const reach = Math.sin(c);
        const cosC = Math.cos(c);

        // Body close to wall with upright agile climbing form
        p.pelvisY = 0.84 + Math.abs(cosC) * 0.04;
        p.pelvisZ = -0.10;
        p.pelvisRotX = -0.06;
        p.pelvisRotY = reach * 0.14;
        p.pelvisRotZ = -reach * 0.08;
        p.spineRotX = -0.04;
        p.chestRotY = -reach * 0.16;
        p.neckRotX = 0.22 + THREE.MathUtils.clamp(lookPitch * 0.25, -0.2, 0.35);
        p.headRotX = 0.18;

        // Alternating reaching hands gripping handholds above & pulling down
        const leftUp = 0.5 + 0.5 * reach;
        const rightUp = 0.5 - 0.5 * reach;

        p.shoulderLX = THREE.MathUtils.lerp(1.12, 2.38, leftUp);
        p.shoulderLZ = -0.24 - leftUp * 0.12;
        p.elbowLX = THREE.MathUtils.lerp(1.52, 0.54, leftUp);

        p.shoulderRX = THREE.MathUtils.lerp(1.12, 2.38, rightUp);
        p.shoulderRZ = 0.24 + rightUp * 0.12;
        p.elbowRX = THREE.MathUtils.lerp(1.52, 0.54, rightUp);

        // Contralateral driving knees (right knee drives high when left hand reaches high!)
        p.hipLX = THREE.MathUtils.lerp(0.28, 1.08, rightUp);
        p.hipLZ = -0.12 - rightUp * 0.14;
        p.kneeLX = THREE.MathUtils.lerp(-0.42, -1.42, rightUp);
        p.footLX = 0.18;

        p.hipRX = THREE.MathUtils.lerp(0.28, 1.08, leftUp);
        p.hipRZ = 0.12 + leftUp * 0.14;
        p.kneeRX = THREE.MathUtils.lerp(-0.42, -1.42, leftUp);
        p.footRX = 0.18;
        break;
      }

      case 'mantle': {
        const m = this.mantleTimer;
        if (m < 0.48) {
          // Phase 1: Pull-up onto ledge
          const k = m / 0.48;
          p.pelvisY = THREE.MathUtils.lerp(0.76, 0.88, k);
          p.pelvisZ = -0.10;
          p.pelvisRotX = -0.34;
          p.spineRotX = -0.18;
          p.shoulderLX = THREE.MathUtils.lerp(2.05, 0.85, k);
          p.shoulderRX = THREE.MathUtils.lerp(2.05, 0.85, k);
          p.shoulderLZ = -0.28;
          p.shoulderRZ = 0.28;
          p.elbowLX = THREE.MathUtils.lerp(0.75, 1.45, k);
          p.elbowRX = THREE.MathUtils.lerp(0.75, 1.45, k);
          p.hipLX = THREE.MathUtils.lerp(0.55, 1.25, k);
          p.kneeLX = THREE.MathUtils.lerp(-0.95, -1.48, k);
          p.hipRX = THREE.MathUtils.lerp(0.20, 0.72, k);
          p.kneeRX = THREE.MathUtils.lerp(-0.52, -1.05, k);
        } else {
          // Phase 2: Crisp push-off & leg-swing vault onto rooftop/ledge
          const k = (m - 0.48) / 0.52;
          p.pelvisY = THREE.MathUtils.lerp(0.88, 0.92, k);
          p.pelvisZ = THREE.MathUtils.lerp(-0.10, 0, k);
          p.pelvisRotX = THREE.MathUtils.lerp(-0.34, -0.06, k);
          p.spineRotX = THREE.MathUtils.lerp(-0.18, -0.02, k);
          p.shoulderLX = THREE.MathUtils.lerp(0.85, 0.12, k);
          p.shoulderRX = THREE.MathUtils.lerp(0.85, 0.12, k);
          p.shoulderLZ = THREE.MathUtils.lerp(-0.28, -0.10, k);
          p.shoulderRZ = THREE.MathUtils.lerp(0.28, 0.10, k);
          p.elbowLX = THREE.MathUtils.lerp(1.45, 0.22, k);
          p.elbowRX = THREE.MathUtils.lerp(1.45, 0.22, k);
          p.hipLX = THREE.MathUtils.lerp(1.25, 0.08, k);
          p.kneeLX = THREE.MathUtils.lerp(-1.48, -0.10, k);
          p.hipRX = THREE.MathUtils.lerp(0.72, -0.04, k);
          p.kneeRX = THREE.MathUtils.lerp(-1.05, -0.08, k);
        }
        break;
      }
    }

    // Soft landing impact compression absorption
    if (this.landBounce > 0.001 && state.grounded) {
      const dip = Math.sin(this.landBounce * Math.PI);
      p.pelvisY -= dip * 0.095;
      p.pelvisRotX -= dip * 0.12;
      p.hipLX += dip * 0.30;
      p.hipRX += dip * 0.30;
      p.kneeLX -= dip * 0.56;
      p.kneeRX -= dip * 0.56;
      p.footLX += dip * 0.24;
      p.footRX += dip * 0.24;
    }
  }

  private blendPose(cur: JointPose, tgt: JointPose, a: number): void {
    cur.pelvisY = THREE.MathUtils.lerp(cur.pelvisY, tgt.pelvisY, a);
    cur.pelvisZ = THREE.MathUtils.lerp(cur.pelvisZ, tgt.pelvisZ, a);
    cur.pelvisRotX = THREE.MathUtils.lerp(cur.pelvisRotX, tgt.pelvisRotX, a);
    cur.pelvisRotY = THREE.MathUtils.lerp(cur.pelvisRotY, tgt.pelvisRotY, a);
    cur.pelvisRotZ = THREE.MathUtils.lerp(cur.pelvisRotZ, tgt.pelvisRotZ, a);
    cur.spineRotX = THREE.MathUtils.lerp(cur.spineRotX, tgt.spineRotX, a);
    cur.spineRotY = THREE.MathUtils.lerp(cur.spineRotY, tgt.spineRotY, a);
    cur.spineRotZ = THREE.MathUtils.lerp(cur.spineRotZ, tgt.spineRotZ, a);
    cur.chestRotX = THREE.MathUtils.lerp(cur.chestRotX, tgt.chestRotX, a);
    cur.chestRotY = THREE.MathUtils.lerp(cur.chestRotY, tgt.chestRotY, a);
    cur.chestRotZ = THREE.MathUtils.lerp(cur.chestRotZ, tgt.chestRotZ, a);
    cur.neckRotX = THREE.MathUtils.lerp(cur.neckRotX, tgt.neckRotX, a);
    cur.neckRotY = THREE.MathUtils.lerp(cur.neckRotY, tgt.neckRotY, a);
    cur.headRotX = THREE.MathUtils.lerp(cur.headRotX, tgt.headRotX, a);
    cur.headRotY = THREE.MathUtils.lerp(cur.headRotY, tgt.headRotY, a);
    cur.headRotZ = THREE.MathUtils.lerp(cur.headRotZ, tgt.headRotZ, a);
    cur.shoulderLX = THREE.MathUtils.lerp(cur.shoulderLX, tgt.shoulderLX, a);
    cur.shoulderLY = THREE.MathUtils.lerp(cur.shoulderLY, tgt.shoulderLY, a);
    cur.shoulderLZ = THREE.MathUtils.lerp(cur.shoulderLZ, tgt.shoulderLZ, a);
    cur.shoulderRX = THREE.MathUtils.lerp(cur.shoulderRX, tgt.shoulderRX, a);
    cur.shoulderRY = THREE.MathUtils.lerp(cur.shoulderRY, tgt.shoulderRY, a);
    cur.shoulderRZ = THREE.MathUtils.lerp(cur.shoulderRZ, tgt.shoulderRZ, a);
    cur.elbowLX = THREE.MathUtils.lerp(cur.elbowLX, tgt.elbowLX, a);
    cur.elbowLZ = THREE.MathUtils.lerp(cur.elbowLZ, tgt.elbowLZ, a);
    cur.elbowRX = THREE.MathUtils.lerp(cur.elbowRX, tgt.elbowRX, a);
    cur.elbowRZ = THREE.MathUtils.lerp(cur.elbowRZ, tgt.elbowRZ, a);
    cur.handLX = THREE.MathUtils.lerp(cur.handLX, tgt.handLX, a);
    cur.handLZ = THREE.MathUtils.lerp(cur.handLZ, tgt.handLZ, a);
    cur.handRX = THREE.MathUtils.lerp(cur.handRX, tgt.handRX, a);
    cur.handRZ = THREE.MathUtils.lerp(cur.handRZ, tgt.handRZ, a);
    cur.hipLX = THREE.MathUtils.lerp(cur.hipLX, tgt.hipLX, a);
    cur.hipLY = THREE.MathUtils.lerp(cur.hipLY, tgt.hipLY, a);
    cur.hipLZ = THREE.MathUtils.lerp(cur.hipLZ, tgt.hipLZ, a);
    cur.hipRX = THREE.MathUtils.lerp(cur.hipRX, tgt.hipRX, a);
    cur.hipRY = THREE.MathUtils.lerp(cur.hipRY, tgt.hipRY, a);
    cur.hipRZ = THREE.MathUtils.lerp(cur.hipRZ, tgt.hipRZ, a);
    cur.kneeLX = THREE.MathUtils.lerp(cur.kneeLX, tgt.kneeLX, a);
    cur.kneeRX = THREE.MathUtils.lerp(cur.kneeRX, tgt.kneeRX, a);
    cur.footLX = THREE.MathUtils.lerp(cur.footLX, tgt.footLX, a);
    cur.footRX = THREE.MathUtils.lerp(cur.footRX, tgt.footRX, a);
  }

  private applyPoseToRig(p: JointPose): void {
    this.pelvis.position.set(0, p.pelvisY, p.pelvisZ);
    this.pelvis.rotation.set(p.pelvisRotX, p.pelvisRotY, p.pelvisRotZ);
    this.spine.rotation.set(p.spineRotX, p.spineRotY, p.spineRotZ);
    this.chest.rotation.set(p.chestRotX, p.chestRotY, p.chestRotZ);
    this.neck.rotation.set(p.neckRotX, p.neckRotY, 0);
    this.head.rotation.set(p.headRotX, p.headRotY, p.headRotZ);

    this.shoulderL.rotation.set(p.shoulderLX, p.shoulderLY, p.shoulderLZ);
    this.elbowL.rotation.set(p.elbowLX, 0, p.elbowLZ);
    this.handL.rotation.set(p.handLX, 0, p.handLZ);

    this.shoulderR.rotation.set(p.shoulderRX, p.shoulderRY, p.shoulderRZ);
    this.elbowR.rotation.set(p.elbowRX, 0, p.elbowRZ);
    this.handR.rotation.set(p.handRX, 0, p.handRZ);

    this.hipL.rotation.set(p.hipLX, p.hipLY, p.hipLZ);
    this.kneeL.rotation.set(p.kneeLX, 0, 0);
    this.footL.rotation.set(p.footLX, 0, 0);

    this.hipR.rotation.set(p.hipRX, p.hipRY, p.hipRZ);
    this.kneeR.rotation.set(p.kneeRX, 0, 0);
    this.footR.rotation.set(p.footRX, 0, 0);
  }

  private updateBlink(dt: number): void {
    if (!this.isBlinking) {
      this.blinkCooldown -= dt;
      if (this.blinkCooldown <= 0) {
        this.isBlinking = true;
        this.blinkProgress = 0;
        this.blinkCooldown = 2.8 + ((Math.sin(this.elapsed * 13.7) * 0.5 + 0.5) * 2.6);
      }
      this.eyelidL.visible = false;
      this.eyelidR.visible = false;
      return;
    }

    this.blinkProgress += dt / 0.145;
    if (this.blinkProgress >= 1) {
      this.isBlinking = false;
      this.eyelidL.visible = false;
      this.eyelidR.visible = false;
      return;
    }

    const closeAmt = Math.sin(this.blinkProgress * Math.PI);
    const show = closeAmt > 0.12;
    this.eyelidL.visible = show;
    this.eyelidR.visible = show;
    if (show) {
      const sy = 0.25 + closeAmt * 0.62;
      const py = -0.0045 - closeAmt * 0.0055;
      this.eyelidL.scale.y = sy;
      this.eyelidR.scale.y = sy;
      this.eyelidL.position.y = py;
      this.eyelidR.position.y = py;
    }
  }

  private updateCapAndTassel(dt: number, state: PlayerState): void {
    if (this.capStyle === 'off') return;

    // Smooth worn <-> floating cap height transition
    const targetFloat = this.capStyle === 'floating' ? 1 : 0;
    this.capFloatBlend = THREE.MathUtils.lerp(this.capFloatBlend, targetFloat, 1 - Math.exp(-8.0 * dt));

    const hoverBob = Math.sin(this.elapsed * 2.6) * 0.013 * this.capFloatBlend;
    const hoverRoll = Math.sin(this.elapsed * 1.7) * 0.045 * this.capFloatBlend;
    const hoverPitch = Math.cos(this.elapsed * 2.1) * 0.03 * this.capFloatBlend;

    this.capPivot.position.set(0, 0.088 + this.capFloatBlend * 0.055 + hoverBob, 0.004);
    this.capPivot.rotation.set(hoverPitch, 0, hoverRoll);

    // Transform world horizontal velocity into character local frame (facing -Z, right +X)
    const cosY = Math.cos(state.yaw);
    const sinY = Math.sin(state.yaw);
    const localForwardSpeed = -state.vx * sinY - state.vz * cosY;
    const localRightSpeed = state.vx * cosY - state.vz * sinY;

    let accelFwd = 0;
    let accelRight = 0;
    let accelUp = 0;
    let yawRate = 0;
    if (this.hasPrevMotion) {
      const dvx = (state.vx - this.prevVx) / dt;
      const dvy = (state.vy - this.prevVy) / dt;
      const dvz = (state.vz - this.prevVz) / dt;
      accelFwd = THREE.MathUtils.clamp(-dvx * sinY - dvz * cosY, -18, 18);
      accelRight = THREE.MathUtils.clamp(dvx * cosY - dvz * sinY, -18, 18);
      accelUp = THREE.MathUtils.clamp(dvy, -18, 18);
      let dYaw = state.yaw - this.prevYaw;
      if (dYaw > Math.PI) dYaw -= Math.PI * 2;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      yawRate = THREE.MathUtils.clamp(dYaw / dt, -8, 8);
    }
    this.prevVx = state.vx;
    this.prevVy = state.vy;
    this.prevVz = state.vz;
    this.prevYaw = state.yaw;
    this.hasPrevMotion = true;

    // Spring-pendulum target driven by running wind drag, inertia, turn swing & gentle breeze
    const breezeX = Math.sin(this.elapsed * 1.9) * 0.055 + Math.sin(this.elapsed * 4.3) * 0.025;
    const breezeZ = Math.cos(this.elapsed * 1.5) * 0.045;

    // Remember: -rotX trails cord backward (+Z), +rotZ swings cord outward (+X)
    const targetX = THREE.MathUtils.clamp(
      -localForwardSpeed * 0.095 - accelFwd * 0.028 + breezeX,
      -1.15,
      0.85,
    );
    const targetZ = THREE.MathUtils.clamp(
      -localRightSpeed * 0.075 - accelRight * 0.022 + yawRate * 0.08 + Math.max(0, -accelUp) * 0.025 + breezeZ,
      -0.65,
      1.15,
    );

    const stiffness = 34.0;
    const damping = 5.6;
    this.tasselVelX += ((targetX - this.tasselAngleX) * stiffness - this.tasselVelX * damping) * dt;
    this.tasselVelZ += ((targetZ - this.tasselAngleZ) * stiffness - this.tasselVelZ * damping) * dt;
    this.tasselAngleX = THREE.MathUtils.clamp(this.tasselAngleX + this.tasselVelX * dt, -1.25, 0.95);
    this.tasselAngleZ = THREE.MathUtils.clamp(this.tasselAngleZ + this.tasselVelZ * dt, -0.75, 1.25);

    this.tasselPivot.rotation.set(this.tasselAngleX, 0, this.tasselAngleZ);
    // Secondary trailing bend in lower tassel segment
    this.tasselSeg2.rotation.set(
      THREE.MathUtils.clamp(this.tasselAngleX * 0.42 - this.tasselVelX * 0.04, -0.65, 0.65),
      0,
      THREE.MathUtils.clamp(this.tasselAngleZ * 0.42 - this.tasselVelZ * 0.04, -0.65, 0.65),
    );
  }

  /**
   * Cleanly framed First-Person sleeves & hands animation (anchored directly to eye height
   * and forward bias matching PlayerCamera so sleeves never clip camera near plane!).
   */
  private updateFirstPersonArms(dt: number, state: PlayerState, lookPitch: number, horizSpeed: number): void {
    const eyeH = this.getEyeHeight(state.locomotion);
    const forwardBias = state.locomotion === 'swim_move' || state.locomotion === 'dive' ? 0.38 : 0.11;
    this.fpArmsGroup.position.set(0, eyeH, -forwardBias);
    this.fpArmsGroup.rotation.set(THREE.MathUtils.clamp(lookPitch * 0.86, -1.12, 1.12), 0, 0);

    const t = this.elapsed;
    const breath = Math.sin(t * 2.1);

    // Base resting framing: tucked cleanly out of center screen at lower viewport edges
    let lx = -0.34;
    let ly = -0.46 + breath * 0.008;
    let lz = 0.06;
    let lrx = 0.05;
    let lry = -0.22;
    let lrz = 0.18;

    let rx = 0.34;
    let ry = -0.46 + breath * 0.008;
    let rz = 0.06;
    let rrx = 0.05;
    let rry = 0.22;
    let rrz = -0.18;

    switch (state.locomotion) {
      case 'walk': {
        const w = this.walkPhase;
        const s = Math.sin(w);
        const bob = Math.abs(Math.cos(w));
        const amp = THREE.MathUtils.clamp(horizSpeed / 3.4, 0.5, 1.0);
        lx = -0.33;
        ly = -0.44 + bob * 0.018 * amp - s * 0.03 * amp;
        lz = 0.04 - s * 0.06 * amp;
        lrx = 0.10 + s * 0.14 * amp;

        rx = 0.33;
        ry = -0.44 + bob * 0.018 * amp + s * 0.03 * amp;
        rz = 0.04 + s * 0.06 * amp;
        rrx = 0.10 - s * 0.14 * amp;
        break;
      }

      case 'run': {
        const w = this.walkPhase;
        const s = Math.sin(w);
        const bob = Math.abs(Math.cos(w));
        // Natural alternating bent-arm jog swing at lower viewport corners (unobstructed center view!)
        lx = -0.30;
        ly = -0.37 + bob * 0.028 - s * 0.065;
        lz = 0.01 - s * 0.11;
        lrx = 0.18 + s * 0.28;
        lry = -0.36;
        lrz = 0.26;

        rx = 0.30;
        ry = -0.37 + bob * 0.028 + s * 0.065;
        rz = 0.01 + s * 0.11;
        rrx = 0.18 - s * 0.28;
        rry = 0.36;
        rrz = -0.26;
        break;
      }

      case 'jump':
      case 'fall': {
        const airLift = state.locomotion === 'jump' ? 0.05 : 0.03;
        lx = -0.28;
        ly = -0.28 + airLift;
        lz = -0.08;
        lrx = 0.42;
        lry = -0.10;
        rx = 0.28;
        ry = -0.28 + airLift;
        rz = -0.08;
        rrx = 0.42;
        rry = 0.10;
        break;
      }

      case 'swim_idle': {
        const s = this.swimPhase;
        const scull = Math.sin(s);
        const sweep = Math.cos(s);
        lx = -0.24 - scull * 0.07;
        ly = -0.25 + sweep * 0.035;
        lz = -0.12 - sweep * 0.05;
        lrx = 0.22;
        lry = -0.28 - scull * 0.22;
        lrz = 0.25;

        rx = 0.24 + scull * 0.07;
        ry = -0.25 + sweep * 0.035;
        rz = -0.12 - sweep * 0.05;
        rrx = 0.22;
        rry = 0.28 + scull * 0.22;
        rrz = -0.25;
        break;
      }

      case 'swim_move':
      case 'dive': {
        const s = this.swimPhase;
        // Alternating visible freestyle / breaststroke arms sweeping in front of face!
        const isFastCrawl = state.locomotion === 'swim_move' && horizSpeed > 3.0;
        if (isFastCrawl) {
          const sl = Math.sin(s);
          const cl = Math.cos(s);
          const sr = Math.sin(s + Math.PI);
          const cr = Math.cos(s + Math.PI);

          lx = -0.22 - Math.max(0, -cl) * 0.10;
          ly = -0.24 + cl * 0.13;
          lz = -0.16 - sl * 0.22;
          lrx = 0.20 + cl * 0.34;
          lry = -0.22 - sl * 0.18;

          rx = 0.22 + Math.max(0, -cr) * 0.10;
          ry = -0.24 + cr * 0.13;
          rz = -0.16 - sr * 0.22;
          rrx = 0.20 + cr * 0.34;
          rry = 0.22 + sr * 0.18;
        } else {
          // Symmetric breaststroke pull directly in view
          const reach = Math.sin(s);
          const spread = Math.max(0, -Math.cos(s));
          lx = -0.15 - spread * 0.22;
          ly = -0.22 + reach * 0.06;
          lz = -0.18 - reach * 0.16;
          lrx = 0.24;
          lry = -0.14 - spread * 0.45;
          lrz = 0.18;

          rx = 0.15 + spread * 0.22;
          ry = -0.22 + reach * 0.06;
          rz = -0.18 - reach * 0.16;
          rrx = 0.24;
          rry = 0.14 + spread * 0.45;
          rrz = -0.18;
        }
        break;
      }

      case 'climb': {
        const reach = Math.sin(this.climbPhase);
        const leftUp = 0.5 + 0.5 * reach;
        const rightUp = 0.5 - 0.5 * reach;

        // Alternating gripping hands reaching upward in front of your eyes!
        lx = -0.21;
        ly = THREE.MathUtils.lerp(-0.28, -0.05, leftUp);
        lz = -0.15 - leftUp * 0.04;
        lrx = THREE.MathUtils.lerp(0.32, 0.88, leftUp);
        lry = -0.14;

        rx = 0.21;
        ry = THREE.MathUtils.lerp(-0.28, -0.05, rightUp);
        rz = -0.15 - rightUp * 0.04;
        rrx = THREE.MathUtils.lerp(0.32, 0.88, rightUp);
        rry = 0.14;
        break;
      }

      case 'mantle': {
        const m = this.mantleTimer;
        const pushDown = Math.sin(m * Math.PI);
        lx = -0.22;
        ly = -0.14 - pushDown * 0.22;
        lz = -0.18 + m * 0.08;
        lrx = 0.65 - pushDown * 0.55;
        lry = -0.18;

        rx = 0.22;
        ry = -0.14 - pushDown * 0.22;
        rz = -0.18 + m * 0.08;
        rrx = 0.65 - pushDown * 0.55;
        rry = 0.18;
        break;
      }

      case 'idle':
      default:
        break;
    }

    // Landing dip feedback in first-person
    if (this.landBounce > 0.001 && state.grounded) {
      const dip = Math.sin(this.landBounce * Math.PI) * 0.045;
      ly -= dip;
      ry -= dip;
    }

    const alpha = 1 - Math.exp(-15.0 * dt);
    this.fpArmL.position.x = THREE.MathUtils.lerp(this.fpArmL.position.x, lx, alpha);
    this.fpArmL.position.y = THREE.MathUtils.lerp(this.fpArmL.position.y, ly, alpha);
    this.fpArmL.position.z = THREE.MathUtils.lerp(this.fpArmL.position.z, lz, alpha);
    this.fpArmL.rotation.x = THREE.MathUtils.lerp(this.fpArmL.rotation.x, lrx, alpha);
    this.fpArmL.rotation.y = THREE.MathUtils.lerp(this.fpArmL.rotation.y, lry, alpha);
    this.fpArmL.rotation.z = THREE.MathUtils.lerp(this.fpArmL.rotation.z, lrz, alpha);

    this.fpArmR.position.x = THREE.MathUtils.lerp(this.fpArmR.position.x, rx, alpha);
    this.fpArmR.position.y = THREE.MathUtils.lerp(this.fpArmR.position.y, ry, alpha);
    this.fpArmR.position.z = THREE.MathUtils.lerp(this.fpArmR.position.z, rz, alpha);
    this.fpArmR.rotation.x = THREE.MathUtils.lerp(this.fpArmR.rotation.x, rrx, alpha);
    this.fpArmR.rotation.y = THREE.MathUtils.lerp(this.fpArmR.rotation.y, rry, alpha);
    this.fpArmR.rotation.z = THREE.MathUtils.lerp(this.fpArmR.rotation.z, rrz, alpha);
  }

  dispose(): void {
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}
