import * as THREE from 'three';
import {
  CANGWAN_ANCHOR_X,
  CANGWAN_ANCHOR_Z,
  Y_WALK,
  Y_BRIDGE_DECK,
  Y_PAVILION_FLOOR,
  Y_LAKE_WATER,
  Y_LAKE_BED,
  toLocal,
  createStoneGrainTexture,
  createWarmGlowTexture,
  addCylinderBetween,
  CangwanModuleBundle,
} from './shared';

/**
 * Museum-Grade True-3D Architectural Module for Cangwan Park Centerpiece:
 *   1. Yangyue Hexagonal Over-Water Pavilion (漾月亭) — 100% walkable exterior & interior
 *   2. Nine-Turn Carved White Marble Bridge (九曲汉白玉石桥) + 4 walkable granite steps
 *
 * Strictly calibrated to Cangwan Park high-resolution field photography:
 *   - IMG_20250701_181513.jpg (lake view, piers, sloped stair balustrade, curved tile roof)
 *   - IMG_20250701_181613.jpg (interior hex mosaic granite paving, square crimson columns, granite benches, double lotus-capital balusters)
 *   - IMG_20260727_190029.jpg (west-to-east vista across lake & zigzag bridge geometry)
 *   - IMG_20260727_190151.jpg (under-eave vertical plaque 漾月亭, slate-grey Dougong brackets, square rafters, linear LED uplights, 瓦当/滴水)
 */

// ---------------------------------------------------------------------------
// 1. Procedural High-Resolution Micro-Detail Canvas Textures (No Fake Boxes)
// ---------------------------------------------------------------------------

/** Weathered oxblood crimson timber/lacquer grain for square columns, beams & rafters */
function createCrimsonTimberTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#73241d';
  ctx.fillRect(0, 0, size, size);

  let seed = 732419;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Vertical timber grain & brush strokes
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const w = 1 + rand() * 3.5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(136, 46, 36, 0.14)' : 'rgba(56, 14, 10, 0.18)';
    ctx.fillRect(x, 0, w, size);
  }
  // Subtle heritage paint patina / mineral fleck
  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 5;
    ctx.fillStyle = rand() > 0.72 ? 'rgba(165, 132, 118, 0.08)' : 'rgba(42, 12, 9, 0.09)';
    ctx.fillRect(x, y, r, r * (1.2 + rand() * 2.2));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Glazed terracotta brick-red Chinese roof tile texture */
function createRoofTileTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#8b352a';
  ctx.fillRect(0, 0, size, size);

  let seed = 883521;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 4 + rand() * 18;
    const h = 3 + rand() * 12;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(162, 68, 52, 0.12)' : 'rgba(72, 22, 18, 0.14)';
    ctx.fillRect(x, y, w, h);
  }
  // Subtle pale kiln dust / ridge weathering lines
  for (let i = 0; i < 65; i++) {
    const y = rand() * size;
    ctx.fillStyle = 'rgba(218, 200, 185, 0.055)';
    ctx.fillRect(0, y, size, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Carved white marble lower relief panel (栏板) with embossed cloud/ruyi scroll relief shading */
function createMarbleReliefTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#ebe4d6';
  ctx.fillRect(0, 0, w, h);

  // Fine marble mineral speckles
  let seed = 451289;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(182, 168, 146, 0.09)' : 'rgba(255, 252, 245, 0.12)';
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillRect(x, y, 2 + rand() * 4, 1.5 + rand() * 3);
  }

  // Recessed carved border frame shadow
  ctx.strokeStyle = 'rgba(116, 102, 86, 0.34)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(255, 252, 246, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Symmetric traditional carved cloud-scroll & lotus medallion relief (bas-relief shadow + highlight)
  const drawScroll = (offsetY: number, stroke: string, lineWidth: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Central lotus/ruyi emblem
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5 + offsetY, 46, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5 + offsetY, 16, 0, Math.PI * 2);
    ctx.stroke();

    // Left & right symmetrical curling auspicious clouds
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + sign * 48, h * 0.5 + offsetY);
      ctx.bezierCurveTo(
        w * 0.5 + sign * 88,
        h * 0.22 + offsetY,
        w * 0.5 + sign * 135,
        h * 0.78 + offsetY,
        w * 0.5 + sign * 178,
        h * 0.44 + offsetY,
      );
      ctx.bezierCurveTo(
        w * 0.5 + sign * 205,
        h * 0.26 + offsetY,
        w * 0.5 + sign * 222,
        h * 0.62 + offsetY,
        w * 0.5 + sign * 198,
        h * 0.68 + offsetY,
      );
      ctx.stroke();

      // Secondary upper/lower spiral curls
      ctx.beginPath();
      ctx.arc(w * 0.5 + sign * 108, h * 0.36 + offsetY, 18, 0.2 * Math.PI, 1.55 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.5 + sign * 144, h * 0.66 + offsetY, 16, 1.1 * Math.PI, 2.4 * Math.PI);
      ctx.stroke();
    }
  };

  drawScroll(2.5, 'rgba(110, 96, 78, 0.30)', 7);
  drawScroll(-1.5, 'rgba(255, 253, 248, 0.62)', 4.5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Exposed weathered concrete pier texture with dark damp lake-waterline band */
function createConcretePierTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Upper dry concrete fading down to damp olive-charcoal waterline staining
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#969086');
  grad.addColorStop(0.32, '#8b857a');
  grad.addColorStop(0.45, '#595f50'); // waterline algae & damp band near y = -0.95m
  grad.addColorStop(0.62, '#41493c');
  grad.addColorStop(1.0, '#2e342b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220, 212, 198, 0.08)' : 'rgba(32, 34, 28, 0.14)';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 8, 1.5 + rand() * 5);
  }
  // Subtle horizontal concrete formwork seam lines
  ctx.fillStyle = 'rgba(42, 38, 34, 0.18)';
  for (let y = 40; y < h; y += 68) {
    ctx.fillRect(0, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Embossed circular eave end-tile (瓦当) terracotta relief medallion texture */
function createWadangTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#99473a';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Outer raised lip
  ctx.strokeStyle = '#c47d6d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#5e231a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.stroke();

  // Inner embossed floral/dragon relief rings
  ctx.strokeStyle = '#c07868';
  ctx.lineWidth = 7;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46, 22, a - 0.8, a + 0.8);
    ctx.stroke();
  }
  ctx.fillStyle = '#b46b5c';
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5e231a';
  ctx.lineWidth = 5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Authentic weathered celadon-stone/bronze vertical plaque "漾 月 亭" (ref IMG_20260727_190151.jpg) */
function createYangyuePlaqueTexture(): THREE.CanvasTexture {
  const w = 384;
  const h = 768;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Mottled weathered celadon-green / oxidized bronze-stone base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, '#7c8f83');
  bg.addColorStop(0.42, '#8fa194');
  bg.addColorStop(0.75, '#728478');
  bg.addColorStop(1.0, '#68796e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  let seed = 20260727;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 10 + rand() * 44;
    const ry = 12 + rand() * 56;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(176, 192, 178, 0.12)' : 'rgba(62, 74, 66, 0.13)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle carved inner perimeter groove
  ctx.strokeStyle = 'rgba(54, 44, 34, 0.42)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.strokeStyle = 'rgba(204, 214, 202, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Carved vertical traditional calligraphy: 漾 月 亭 (incised dark shadow + weathered rust-bronze fill)
  const chars = ['漾', '月', '亭'];
  const ys = [165, 392, 616];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 176px "KaiTi", "STKaiti", "FangSong", "SimSun", serif';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const py = ys[i];
    // Carved top-left light edge
    ctx.fillStyle = 'rgba(198, 210, 194, 0.45)';
    ctx.fillText(ch, w * 0.5 + 3, py + 3);
    // Deep incised shadow
    ctx.fillStyle = 'rgba(46, 26, 20, 0.65)';
    ctx.fillText(ch, w * 0.5 - 3, py - 3);
    // Weathered cinnabar-bronze carved lettering
    ctx.fillStyle = '#7e4837';
    ctx.fillText(ch, w * 0.5, py);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// 2. Sculpted Architectural True-3D Geometries (Lathe, Extrude, Sheared Panels)
// ---------------------------------------------------------------------------

/** Multi-tiered carved lotus-bud post finial (望柱莲花头) with 8-petal fluting */
function createLotusBudFinialGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.104, 0.0),
    new THREE.Vector2(0.106, 0.022),
    new THREE.Vector2(0.072, 0.036),
    // Flared lower carved lotus-petal cup
    new THREE.Vector2(0.098, 0.056),
    new THREE.Vector2(0.122, 0.088),
    new THREE.Vector2(0.108, 0.112),
    // Recessed neck band
    new THREE.Vector2(0.074, 0.128),
    new THREE.Vector2(0.078, 0.144),
    // Plump scalloped lotus bud dome
    new THREE.Vector2(0.106, 0.172),
    new THREE.Vector2(0.112, 0.205),
    new THREE.Vector2(0.094, 0.242),
    new THREE.Vector2(0.062, 0.272),
    new THREE.Vector2(0.028, 0.296),
    new THREE.Vector2(0.002, 0.318),
  ];

  const geo = new THREE.LatheGeometry(pts, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.015 && y > 0.042 && y < 0.285) {
      const a = Math.atan2(z, x);
      // 8 sculpted lotus petal ribs on lower cup and upper bud
      const lobeAmp = y < 0.12 ? 0.068 : 0.052;
      const scale = 1.0 + lobeAmp * Math.cos(8 * a);
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted waisted lotus-capital short baluster (莲花矮柱, exact profile from IMG_20250701_181613.jpg) */
function createWaistedLotusBalusterGeometry(): THREE.BufferGeometry {
  // Total height = 0.25m (fills openwork zone y_rel = 0.64m .. 0.89m cleanly)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.078, 0.0),
    new THREE.Vector2(0.078, 0.036),
    new THREE.Vector2(0.056, 0.054),
    // Narrow waisted stem flaring into carved lotus-petal capital bowl
    new THREE.Vector2(0.058, 0.088),
    new THREE.Vector2(0.084, 0.126),
    new THREE.Vector2(0.118, 0.168),
    new THREE.Vector2(0.128, 0.198),
    new THREE.Vector2(0.114, 0.214),
    // Top bearing abacus lip supporting handrail
    new THREE.Vector2(0.106, 0.224),
    new THREE.Vector2(0.118, 0.248),
    new THREE.Vector2(0.002, 0.25),
  ];

  const geo = new THREE.LatheGeometry(pts, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.02 && y > 0.095 && y < 0.215) {
      const a = Math.atan2(z, x);
      const scale = 1.0 + 0.072 * Math.cos(8 * a);
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Multi-tiered carved terracotta-ceramic pavilion roof finial (宝顶) */
function createRoofFinialGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.62, 0.0),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.46, 0.24),
    // Flared carved lotus-petal base ring
    new THREE.Vector2(0.52, 0.36),
    new THREE.Vector2(0.44, 0.46),
    new THREE.Vector2(0.26, 0.54),
    // Plump ceramic urn/gourd body
    new THREE.Vector2(0.36, 0.72),
    new THREE.Vector2(0.38, 0.88),
    new THREE.Vector2(0.28, 1.04),
    new THREE.Vector2(0.17, 1.14),
    // Upper collar + jewel orb (宝珠) + finial spire
    new THREE.Vector2(0.23, 1.24),
    new THREE.Vector2(0.21, 1.38),
    new THREE.Vector2(0.11, 1.50),
    new THREE.Vector2(0.055, 1.62),
    new THREE.Vector2(0.004, 1.78),
  ];

  const geo = new THREE.LatheGeometry(pts, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05 && y > 0.25 && y < 0.48) {
      const a = Math.atan2(z, x);
      const scale = 1.0 + 0.065 * Math.cos(12 * a);
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Curved Dougong bracket arm (拱/翘) with authentic rounded Chinese upturned ends */
function createDougongArmGeometry(span: number, height: number, thickness: number): THREE.BufferGeometry {
  const hw = span * 0.5;
  const r = Math.min(height * 0.82, hw * 0.42);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, 0);
  shape.lineTo(hw - r, 0);
  shape.quadraticCurveTo(hw, 0, hw, r);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.lineTo(-hw, r);
  shape.quadraticCurveTo(-hw, 0, -hw + r, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/** Scalloped triangular terracotta drip tile (滴水) hanging under eave trough */
function createDripTileGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.105, 0.03);
  shape.lineTo(0.105, 0.03);
  shape.lineTo(0.095, -0.02);
  shape.quadraticCurveTo(0.048, -0.055, 0.0, -0.108);
  shape.quadraticCurveTo(-0.048, -0.055, -0.095, -0.02);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.013);
  return geo;
}

/**
 * Create a sheared box spanning horizontally from x = -len/2 to +len/2
 * while shearing vertically by dy (end y = +dy/2, start y = -dy/2),
 * keeping both end faces 100% VERTICAL so sloped stair balustrades meet vertical posts flush!
 */
function createShearedBeamGeometry(
  len: number,
  height: number,
  depth: number,
  dy: number,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(len, height, depth);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = x / Math.max(1e-5, len); // -0.5 to +0.5
    pos.setY(i, y + t * dy);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Build an extruded 2D quadrilateral prism from yBot to yTop with verified CCW outward normals */
function createQuadSlabGeometry(
  ptsXZ: [number, number][], // 4 points in XZ order: [L0, R0, R1, L1]
  yBot: number,
  yTop: number,
  uvScale = 1.2,
): THREE.BufferGeometry {
  // Ensure ptsXZ is counter-clockwise in XZ when viewed from +Y?
  // Let's compute signed area in (x, z): sum (x_i * z_{i+1} - x_{i+1} * z_i).
  // In Three.js (+X right, +Y up, +Z toward viewer), a polygon with vertices ordered
  // COUNTER-CLOCKWISE when viewed from +Y has NEGATIVE signed area in standard (x, z)
  // because (1,0,0) -> (0,0,-1) -> (-1,0,0) -> (0,0,1) has cross((0,0,-1)-(1,0,0), (-1,0,0)-(1,0,0)) = +Y!
  let area2 = 0;
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = ptsXZ[i];
    const [x1, z1] = ptsXZ[(i + 1) % 4];
    area2 += x0 * z1 - x1 * z0;
  }
  const poly = area2 > 0 ? [ptsXZ[0], ptsXZ[3], ptsXZ[2], ptsXZ[1]] : ptsXZ;

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let v = 0;

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
    ud: [number, number],
  ) => {
    pos.push(...a, ...b, ...c, ...d);
    uvs.push(...ua, ...ub, ...uc, ...ud);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  };

  // Compute local metric UVs along segment direction (poly[0]->poly[3] vs poly[0]->poly[1])
  const d01x = poly[1][0] - poly[0][0];
  const d01z = poly[1][1] - poly[0][1];
  const len01 = Math.max(0.01, Math.hypot(d01x, d01z));
  const ux = d01x / len01;
  const uz = d01z / len01;
  const vx = -uz;
  const vz = ux;
  const topUV = (p: [number, number]): [number, number] => [
    ((p[0] - poly[0][0]) * ux + (p[1] - poly[0][1]) * uz) / uvScale,
    ((p[0] - poly[0][0]) * vx + (p[1] - poly[0][1]) * vz) / uvScale,
  ];

  // Top face (+Y outward: poly[0], poly[1], poly[2], poly[3] is CCW from +Y!)
  pushQuad(
    [poly[0][0], yTop, poly[0][1]],
    [poly[1][0], yTop, poly[1][1]],
    [poly[2][0], yTop, poly[2][1]],
    [poly[3][0], yTop, poly[3][1]],
    topUV(poly[0]),
    topUV(poly[1]),
    topUV(poly[2]),
    topUV(poly[3]),
  );

  // Bottom face (-Y outward: reversed)
  pushQuad(
    [poly[0][0], yBot, poly[0][1]],
    [poly[3][0], yBot, poly[3][1]],
    [poly[2][0], yBot, poly[2][1]],
    [poly[1][0], yBot, poly[1][1]],
    topUV(poly[0]),
    topUV(poly[3]),
    topUV(poly[2]),
    topUV(poly[1]),
  );

  // 4 Side faces (outward CCW: edge i -> i+1 at bottom, then i+1 -> i at top?
  // Wait: check! Since poly is CCW from +Y, vector e = p_{i+1} - p_i goes CCW around +Y.
  // Cross(e, +Y) points OUTWARD! So (b_i, b_{i+1}, t_{i+1}, t_i) has (b_{i+1}-b_i) x (t_i-b_i) = e x (+Y) = OUTWARD!
  const h = yTop - yBot;
  for (let i = 0; i < 4; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % 4];
    const sideLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    pushQuad(
      [p0[0], yBot, p0[1]],
      [p1[0], yBot, p1[1]],
      [p1[0], yTop, p1[1]],
      [p0[0], yTop, p0[1]],
      [0, 0],
      [sideLen / uvScale, 0],
      [sideLen / uvScale, h / uvScale],
      [0, h / uvScale],
    );
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------
// 3. Instanced Balustrade Collector (Posts, Lotus Finials, Waisted Balusters)
// ---------------------------------------------------------------------------

interface BalustradeCollector {
  postMatrices: THREE.Matrix4[];
  balusterMatrices: THREE.Matrix4[];
  group: THREE.Group;
  marbleMat: THREE.MeshStandardMaterial;
  marbleTrimMat: THREE.MeshStandardMaterial;
  reliefPanelMat: THREE.MeshStandardMaterial;
}

const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);
const _upAxis = new THREE.Vector3(0, 1, 0);

function pushPostInstance(col: BalustradeCollector, x: number, yBase: number, z: number, rotY: number) {
  _tmpPos.set(x, yBase, z);
  _tmpQuat.setFromAxisAngle(_upAxis, rotY);
  _tmpScale.set(1, 1, 1);
  _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
  col.postMatrices.push(_tmpMat.clone());
}

function pushBalusterInstance(col: BalustradeCollector, x: number, yBase: number, z: number, rotY: number) {
  _tmpPos.set(x, yBase, z);
  _tmpQuat.setFromAxisAngle(_upAxis, rotY);
  _tmpScale.set(1, 1, 1);
  _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
  col.balusterMatrices.push(_tmpMat.clone());
}

/**
 * Build one true-3D carved white marble balustrade bay between (ax, yA, az) and (bx, yB, bz).
 * Supports BOTH horizontal bays (pavilion & bridge) AND sloped stair bays (4 steps),
 * with framed lower relief panels, molded sills, chamfered handrails, and waisted lotus balusters!
 */
function addBalustradeBay(
  col: BalustradeCollector,
  ax: number,
  yA: number,
  az: number,
  bx: number,
  yB: number,
  bz: number,
  balusterCount: 1 | 2 = 2,
) {
  const dx = bx - ax;
  const dz = bz - az;
  const dy = yB - yA;
  const horizLen = Math.hypot(dx, dz);
  if (horizLen < 0.35) return;

  // Clear span between adjacent 0.21m square post shafts
  const clearSpan = Math.max(0.22, horizLen - 0.19);
  const rotY = -Math.atan2(dz, dx);
  const mx = (ax + bx) * 0.5;
  const my = (yA + yB) * 0.5;
  const mz = (az + bz) * 0.5;
  const isSloped = Math.abs(dy) > 0.005;
  const spanDy = dy * (clearSpan / horizLen);

  const bay = new THREE.Group();
  bay.position.set(mx, my, mz);
  bay.rotation.y = rotY;

  const makeBar = (len: number, h: number, d: number) =>
    isSloped ? createShearedBeamGeometry(len, h, d, spanDy) : new THREE.BoxGeometry(len, h, d);

  // 1. Molded base sill (地栿, y_rel = 0.00 .. 0.13)
  const sill = new THREE.Mesh(makeBar(clearSpan + 0.04, 0.13, 0.22), col.marbleTrimMat);
  sill.position.y = 0.065;
  sill.castShadow = true;
  sill.receiveShadow = true;
  bay.add(sill);

  // 2. Lower framed carved stone relief panel (栏板, y_rel = 0.13 .. 0.64)
  // Recessed carved relief center slab
  const innerPanel = new THREE.Mesh(makeBar(clearSpan - 0.08, 0.43, 0.085), col.reliefPanelMat);
  innerPanel.position.y = 0.385;
  innerPanel.castShadow = true;
  innerPanel.receiveShadow = true;
  bay.add(innerPanel);

  // 3D beveled frame moldings surrounding the relief panel (bottom rail, top rail 下枋, left/right stiles)
  const panelBotRail = new THREE.Mesh(makeBar(clearSpan + 0.02, 0.065, 0.155), col.marbleMat);
  panelBotRail.position.y = 0.162;
  const panelTopRail = new THREE.Mesh(makeBar(clearSpan + 0.02, 0.075, 0.165), col.marbleMat);
  panelTopRail.position.y = 0.608;
  panelTopRail.castShadow = true;
  bay.add(panelBotRail, panelTopRail);

  for (const sign of [-1, 1]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.45, 0.15), col.marbleMat);
    stile.position.set(sign * (clearSpan * 0.5 - 0.032), 0.385 + sign * 0.5 * spanDy, 0);
    bay.add(stile);
  }

  // 3. Openwork upper frieze (y_rel = 0.645 .. 0.895) with EXACTLY TWO (or 1 on short wing)
  //    sculpted waisted lotus-capital short balusters (两个莲花矮柱)!
  const fracs = balusterCount === 2 ? [1 / 3, 2 / 3] : [0.5];
  for (const f of fracs) {
    const bxW = ax + dx * f;
    const byW = yA + dy * f + 0.642;
    const bzW = az + dz * f;
    pushBalusterInstance(col, bxW, byW, bzW, rotY);
  }

  // 4. Thick chamfered top stone handrail (寻杖, y_rel = 0.89 .. 1.03)
  const topLower = new THREE.Mesh(makeBar(clearSpan + 0.05, 0.095, 0.21), col.marbleMat);
  topLower.position.y = 0.938;
  topLower.castShadow = true;
  topLower.receiveShadow = true;
  const topCrown = new THREE.Mesh(makeBar(clearSpan + 0.04, 0.048, 0.155), col.marbleMat);
  topCrown.position.y = 1.006;
  topCrown.castShadow = true;
  bay.add(topLower, topCrown);

  col.group.add(bay);
}

/** Finalize all instanced carved white marble posts (望柱 + 莲花头) and short lotus balusters (莲花矮柱) */
function finalizeBalustradeInstances(col: BalustradeCollector) {
  const nPosts = col.postMatrices.length;
  if (nPosts > 0) {
    // 5-part architectural carved post built with clean InstancedMesh batches
    const plinthGeo = new THREE.BoxGeometry(0.28, 0.13, 0.28);
    plinthGeo.translate(0, 0.065, 0);

    const shaftGeo = new THREE.BoxGeometry(0.21, 0.87, 0.21);
    shaftGeo.translate(0, 0.13 + 0.435, 0);

    // Raised corner framing strips creating crisp recessed vertical side panels on every post shaft
    const panelRibGeo = new THREE.BoxGeometry(0.228, 0.72, 0.125);
    panelRibGeo.translate(0, 0.56, 0);
    const panelRibZGeo = new THREE.BoxGeometry(0.125, 0.72, 0.228);
    panelRibZGeo.translate(0, 0.56, 0);

    // Chamfered pyramid shoulder collar (柱颈)
    const collarGeo = new THREE.CylinderGeometry(0.105, 0.152, 0.085, 4);
    collarGeo.rotateY(Math.PI * 0.25);
    collarGeo.translate(0, 1.0 + 0.0425, 0);

    // Sculpted 8-petal LatheGeometry lotus-bud finial (莲花头)
    const finialGeo = createLotusBudFinialGeometry();
    finialGeo.translate(0, 1.08, 0);

    const plinthInst = new THREE.InstancedMesh(plinthGeo, col.marbleTrimMat, nPosts);
    const shaftInst = new THREE.InstancedMesh(shaftGeo, col.marbleMat, nPosts);
    const ribXInst = new THREE.InstancedMesh(panelRibGeo, col.marbleTrimMat, nPosts);
    const ribZInst = new THREE.InstancedMesh(panelRibZGeo, col.marbleTrimMat, nPosts);
    const collarInst = new THREE.InstancedMesh(collarGeo, col.marbleTrimMat, nPosts);
    const finialInst = new THREE.InstancedMesh(finialGeo, col.marbleMat, nPosts);

    for (let i = 0; i < nPosts; i++) {
      const m = col.postMatrices[i];
      plinthInst.setMatrixAt(i, m);
      shaftInst.setMatrixAt(i, m);
      ribXInst.setMatrixAt(i, m);
      ribZInst.setMatrixAt(i, m);
      collarInst.setMatrixAt(i, m);
      finialInst.setMatrixAt(i, m);
    }
    for (const inst of [plinthInst, shaftInst, ribXInst, ribZInst, collarInst, finialInst]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.castShadow = true;
      inst.receiveShadow = true;
      col.group.add(inst);
    }
  }

  const nBals = col.balusterMatrices.length;
  if (nBals > 0) {
    const lotusGeo = createWaistedLotusBalusterGeometry();
    const plinthGeo = new THREE.BoxGeometry(0.155, 0.042, 0.155);
    plinthGeo.translate(0, 0.021, 0);
    const abacusGeo = new THREE.BoxGeometry(0.22, 0.04, 0.165);
    abacusGeo.translate(0, 0.232, 0);

    const lotusInst = new THREE.InstancedMesh(lotusGeo, col.marbleMat, nBals);
    const plinthInst = new THREE.InstancedMesh(plinthGeo, col.marbleTrimMat, nBals);
    const abacusInst = new THREE.InstancedMesh(abacusGeo, col.marbleTrimMat, nBals);

    for (let i = 0; i < nBals; i++) {
      const m = col.balusterMatrices[i];
      lotusInst.setMatrixAt(i, m);
      plinthInst.setMatrixAt(i, m);
      abacusInst.setMatrixAt(i, m);
    }
    for (const inst of [lotusInst, plinthInst, abacusInst]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.castShadow = true;
      inst.receiveShadow = true;
      col.group.add(inst);
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Main Builder: Yangyue Pavilion (漾月亭) + Nine-Turn Marble Bridge
// ---------------------------------------------------------------------------

export function buildPavilionAndBridge(): CangwanModuleBundle {
  const group = new THREE.Group();
  group.name = 'cangwan_pavilion_and_bridge';
  group.userData.anchorWorld = { x: CANGWAN_ANCHOR_X, z: CANGWAN_ANCHOR_Z };

  const nightWindowMats: THREE.MeshStandardMaterial[] = [];
  const warmLightMats: THREE.MeshStandardMaterial[] = [];
  const signMats: THREE.MeshStandardMaterial[] = [];
  const glowPoolMats: THREE.MeshBasicMaterial[] = [];

  // ---------------- Shared Realistic PBR Materials ----------------
  const marbleTex = createStoneGrainTexture('#eee7da', '#cfc5b2', 0, 0, 512);
  const marbleTrimTex = createStoneGrainTexture('#dfd7c7', '#bdb29d', 0, 0, 512);
  const reliefTex = createMarbleReliefTexture();
  const graniteLightTex = createStoneGrainTexture('#dad5cb', '#b8b1a4', 0, 0, 512);
  const graniteRoseTex = createStoneGrainTexture('#ada198', '#877a71', 0, 0, 512);
  const graniteBridgeTex = createStoneGrainTexture('#cfc9be', '#aba396', 4, 4, 512);
  const graniteBenchTex = createStoneGrainTexture('#bcb7ae', '#8d877e', 0, 0, 512);
  const concretePierTex = createConcretePierTexture();
  const concreteFasciaTex = createStoneGrainTexture('#a9a296', '#7d776c', 0, 0, 512);
  const crimsonTex = createCrimsonTimberTexture();
  const roofTileTex = createRoofTileTexture();
  const wadangTex = createWadangTexture();
  const plaqueTex = createYangyuePlaqueTexture();
  const warmGlowTex = createWarmGlowTexture('rgba(255, 224, 152, 0.86)');

  const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.68, metalness: 0.02 });
  const marbleTrimMat = new THREE.MeshStandardMaterial({ map: marbleTrimTex, roughness: 0.74, metalness: 0.02 });
  const reliefPanelMat = new THREE.MeshStandardMaterial({ map: reliefTex, roughness: 0.72, metalness: 0.02 });
  const graniteLightMat = new THREE.MeshStandardMaterial({ map: graniteLightTex, roughness: 0.82 });
  const graniteRoseMat = new THREE.MeshStandardMaterial({ map: graniteRoseTex, roughness: 0.84 });
  const graniteMedallionMat = new THREE.MeshStandardMaterial({
    map: createStoneGrainTexture('#e3ded4', '#c7c1b5', 0, 0, 512),
    roughness: 0.8,
  });
  const graniteBridgeMat = new THREE.MeshStandardMaterial({ map: graniteBridgeTex, roughness: 0.84 });
  const graniteBenchMat = new THREE.MeshStandardMaterial({ map: graniteBenchTex, roughness: 0.62, metalness: 0.04 });
  const mortarBedMat = new THREE.MeshStandardMaterial({ color: 0x56524b, roughness: 0.94 });
  const concretePierMat = new THREE.MeshStandardMaterial({ map: concretePierTex, roughness: 0.92 });
  const concreteFasciaMat = new THREE.MeshStandardMaterial({ map: concreteFasciaTex, roughness: 0.88 });
  const granitePlinthMat = new THREE.MeshStandardMaterial({
    map: createStoneGrainTexture('#9f9a92', '#757068', 0, 0, 256),
    roughness: 0.84,
  });

  const crimsonMat = new THREE.MeshStandardMaterial({
    map: crimsonTex,
    roughness: 0.56,
    metalness: 0.04,
    emissive: new THREE.Color(0x472312),
    emissiveIntensity: 0.0,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x5c2c20,
    roughness: 0.82,
    emissive: new THREE.Color(0x3a1c10),
    emissiveIntensity: 0.0,
  });
  const friezeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xd9dedb,
    roughness: 0.76,
    emissive: new THREE.Color(0x4a3b26),
    emissiveIntensity: 0.0,
  });
  const dougongMat = new THREE.MeshStandardMaterial({
    color: 0x5d6764,
    roughness: 0.72,
    emissive: new THREE.Color(0x4d3a23),
    emissiveIntensity: 0.0,
  });
  const dougongLightMat = new THREE.MeshStandardMaterial({
    color: 0x8d9793,
    roughness: 0.7,
    emissive: new THREE.Color(0x5a442a),
    emissiveIntensity: 0.0,
  });
  nightWindowMats.push(crimsonMat, darkTimberMat, friezeWhiteMat, dougongMat, dougongLightMat);
  const ledHousingMat = new THREE.MeshStandardMaterial({ color: 0xcfc4ac, roughness: 0.52, metalness: 0.25 });
  const plaqueFrameMat = new THREE.MeshStandardMaterial({ color: 0x584434, roughness: 0.74 });
  const plaqueFrontMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.68,
    metalness: 0.08,
    emissive: new THREE.Color(0xc8a472),
    emissiveIntensity: 0.0,
  });
  signMats.push(plaqueFrontMat);

  const roofShellMat = new THREE.MeshStandardMaterial({ map: roofTileTex, roughness: 0.54, metalness: 0.06 });
  const barrelTileMat = new THREE.MeshStandardMaterial({
    map: roofTileTex,
    color: 0xf4e8e4,
    roughness: 0.44,
    metalness: 0.09,
  });
  const wadangMat = new THREE.MeshStandardMaterial({ map: wadangTex, roughness: 0.52, metalness: 0.06 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x7e372c, roughness: 0.52, metalness: 0.08 });
  const ridgeTrimMat = new THREE.MeshStandardMaterial({ color: 0xba9f8e, roughness: 0.68 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3f3328, roughness: 0.42, metalness: 0.68 });

  const ledUplightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: new THREE.Color(0xffc96b),
    emissiveIntensity: 0.25,
    roughness: 0.24,
  });
  const lanternSilkMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b0,
    emissive: new THREE.Color(0xffb84c),
    emissiveIntensity: 0.35,
    roughness: 0.36,
  });
  warmLightMats.push(ledUplightMat, lanternSilkMat);

  const floorGlowMat = new THREE.MeshBasicMaterial({
    map: warmGlowTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lanternHaloMat = new THREE.MeshBasicMaterial({
    map: warmGlowTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  glowPoolMats.push(floorGlowMat, lanternHaloMat);

  // Shared balustrade instance collector for BOTH Pavilion and Nine-Turn Bridge
  const balustradeCol: BalustradeCollector = {
    postMatrices: [],
    balusterMatrices: [],
    group,
    marbleMat,
    marbleTrimMat,
    reliefPanelMat,
  };

  // ---------------- Exact World -> Local Alignment ----------------
  // Real OSM Pavilion center: (-276.6, 827.9) -> local (+9.4, +8.9)
  const [pavX, pavZ] = toLocal(-276.6, 827.9);
  // Real Nine-Turn Bridge waypoints: (-272, 830) -> (-264, 836) -> (-267, 845) -> (-261.5, 853.5)
  const [wp1X, wp1Z] = toLocal(-264.0, 836.0); // (+22.0, +17.0)
  const [wp2X, wp2Z] = toLocal(-267.0, 845.0); // (+19.0, +26.0)
  const [wp3X, wp3Z] = toLocal(-261.5, 853.5); // (+24.5, +34.5)

  // Orient Pavilion Side 0 outward normal EXACTLY along Pavilion -> Turn 1 (P1)
  // so the 4 granite steps & bridge Segment 0 project 100% perpendicularly out of Side 0!
  const entryDirAngle = Math.atan2(wp1Z - pavZ, wp1X - pavX); // ~32.735 deg (+0.5713 rad)
  const uEntryX = Math.cos(entryDirAngle);
  const uEntryZ = Math.sin(entryDirAngle);
  const hexBaseAngle = entryDirAngle - Math.PI / 6; // Side 0 spans [hexBaseAngle, hexBaseAngle + PI/3]

  const hexAngle = (i: number) => hexBaseAngle + (i / 6) * Math.PI * 2;
  const hexPt = (r: number, i: number): [number, number] => [
    Math.cos(hexAngle(i)) * r,
    Math.sin(hexAngle(i)) * r,
  ];

  // Key Pavilion radii
  const R_MED = 1.28; // Central hexagonal pale stone medallion
  const R_COL = 4.25; // 6 square crimson columns (per architectural spec)
  const R_RAIL = 5.25; // Carved white marble balustrade centerline (apothem = 4.547m)
  const R_DECK = 5.48; // Cantilevered hexagonal outer granite deck (apothem = 4.746m)
  const R_EAVE = 6.38; // Swooping upturned hexagonal pagoda roof eave radius

  // =========================================================================
  // PART I: YANGYUE HEXAGONAL OVER-WATER PAVILION (漾月亭)
  // =========================================================================
  const pav = new THREE.Group();
  pav.name = 'yangyue_pavilion';
  pav.position.set(pavX, 0, pavZ);
  group.add(pav);

  // ---- 1.1 Submerged Foundation Piers (Y_PAVILION_FLOOR down to Y_LAKE_BED) ----
  const pierTopY = Y_PAVILION_FLOOR - 0.42; // +0.04m (tucked cleanly into structural concrete soffit)
  const pierH = pierTopY - Y_LAKE_BED; // 2.44m tall (clearly exposed ~0.99m above -0.95m water!)
  const pierCenterY = (pierTopY + Y_LAKE_BED) * 0.5;
  const outerPierGeo = new THREE.BoxGeometry(0.56, pierH, 0.56);
  const corePierGeo = new THREE.BoxGeometry(0.52, pierH, 0.52);

  for (let i = 0; i < 6; i++) {
    const a = hexAngle(i);
    const [px, pz] = hexPt(4.35, i);
    const pier = new THREE.Mesh(outerPierGeo, concretePierMat);
    pier.position.set(px, pierCenterY, pz);
    pier.rotation.y = -a;
    pier.castShadow = true;
    pier.receiveShadow = true;
    pav.add(pier);

    // Concrete radial & perimeter structural tie beams under the cantilevered deck
    const [nx, nz] = hexPt(4.35, (i + 1) % 6);
    const beamLen = Math.hypot(nx - px, nz - pz);
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen, 0.24, 0.36), concreteFasciaMat);
    tieBeam.position.set((px + nx) * 0.5, Y_PAVILION_FLOOR - 0.54, (pz + nz) * 0.5);
    tieBeam.rotation.y = -Math.atan2(nz - pz, nx - px);
    pav.add(tieBeam);
  }
  // 3 central core submerged concrete piers
  for (let i = 0; i < 3; i++) {
    const a = hexBaseAngle + (i / 3) * Math.PI * 2 + Math.PI / 6;
    const cp = new THREE.Mesh(corePierGeo, concretePierMat);
    cp.position.set(Math.cos(a) * 1.65, pierCenterY, Math.sin(a) * 1.65);
    cp.rotation.y = -a;
    cp.castShadow = true;
    pav.add(cp);
  }
  // Central concrete pier cap hub
  const coreCap = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.0, 0.26, 6), concreteFasciaMat);
  coreCap.position.y = Y_PAVILION_FLOOR - 0.52;
  coreCap.rotation.y = -hexBaseAngle + Math.PI / 6;
  pav.add(coreCap);

  // ---- 1.2 Layered Cantilevered Hexagonal Deck & Drip Cornice ----
  // CylinderGeometry with 6 radial segments places vertices at angles sin(theta), cos(theta),
  // i.e., vertex 0 is at (0, +R) = angle +PI/2 in (x, z). To align vertex 0 with hexBaseAngle:
  const cylHexRotY = Math.PI * 0.5 - hexBaseAngle;

  // Recessed lower concrete slab skirt (y = -0.06 .. +0.20)
  const deckSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(R_DECK - 0.24, R_DECK - 0.28, 0.26, 6),
    concreteFasciaMat,
  );
  deckSkirt.position.y = Y_PAVILION_FLOOR - 0.39;
  deckSkirt.rotation.y = cylHexRotY;
  deckSkirt.castShadow = true;
  deckSkirt.receiveShadow = true;
  pav.add(deckSkirt);

  // Middle stepped concrete drip cornice band (y = +0.20 .. +0.34)
  const deckCornice = new THREE.Mesh(
    new THREE.CylinderGeometry(R_DECK - 0.04, R_DECK - 0.08, 0.14, 6),
    concreteFasciaMat,
  );
  deckCornice.position.y = Y_PAVILION_FLOOR - 0.19;
  deckCornice.rotation.y = cylHexRotY;
  deckCornice.castShadow = true;
  deckCornice.receiveShadow = true;
  pav.add(deckCornice);

  // Granite edge coping fascia ring (y = +0.34 .. +0.448) + recessed dark mortar sub-bed (+0.451)
  const deckCoping = new THREE.Mesh(
    new THREE.CylinderGeometry(R_DECK + 0.04, R_DECK + 0.02, 0.11, 6),
    graniteLightMat,
  );
  deckCoping.position.y = Y_PAVILION_FLOOR - 0.067;
  deckCoping.rotation.y = cylHexRotY;
  deckCoping.castShadow = true;
  deckCoping.receiveShadow = true;
  pav.add(deckCoping);

  const mortarBed = new THREE.Mesh(
    new THREE.CylinderGeometry(R_DECK, R_DECK, 0.02, 6),
    mortarBedMat,
  );
  mortarBed.position.y = Y_PAVILION_FLOOR - 0.018;
  mortarBed.rotation.y = cylHexRotY;
  mortarBed.receiveShadow = true;
  pav.add(mortarBed);

  // ---- 1.3 Authentic Hexagonal Radiating Granite Paving Floor (IMG_20250701_181613.jpg) ----
  // Top surface sits cleanly at Y_PAVILION_FLOOR (+0.46m), slabs 0.018m thick above dark mortar bed
  const slabYBot = Y_PAVILION_FLOOR - 0.018;
  const slabYTop = Y_PAVILION_FLOOR;

  // Central pale hexagonal stone medallion (R_MED = 1.28m)
  const medallion = new THREE.Mesh(
    new THREE.CylinderGeometry(R_MED - 0.014, R_MED - 0.014, 0.018, 6),
    graniteMedallionMat,
  );
  medallion.position.y = Y_PAVILION_FLOOR - 0.009;
  medallion.rotation.y = cylHexRotY;
  medallion.receiveShadow = true;
  pav.add(medallion);

  // 6 alternating pale-cream and warm-rose-grey trapezoidal radial sectors with physical slab joints!
  // Plus light-granite outer gallery walkway ring from R_COL to R_DECK
  const ringRadii = [R_MED, 2.26, 3.26, R_COL, R_DECK - 0.03];
  const jointGap = 0.012; // crisp physical 12mm stone slab joint revealing mortar bed

  for (let i = 0; i < 6; i++) {
    const a0 = hexAngle(i);
    const a1 = hexAngle(i + 1);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    for (let ring = 0; ring < ringRadii.length - 1; ring++) {
      const rIn = ringRadii[ring] + jointGap * 0.6;
      const rOut = ringRadii[ring + 1] - jointGap * 0.6;
      // Outer perimeter gallery ring (ring 3) is uniform pale granite; inner 3 rings alternate light/rose sectors
      const mat =
        ring === 3
          ? graniteLightMat
          : i % 2 === 0
            ? graniteLightMat
            : graniteRoseMat;

      // Subdivide each trapezoidal course tangentially into individual real paving slabs
      const segs = ring === 0 ? 2 : ring === 1 ? 3 : ring === 2 ? 4 : 5;
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const inset0 = jointGap * 0.5 / Math.max(1.2, rIn);
        const inset1 = jointGap * 0.5 / Math.max(1.2, rOut);

        const lerpPt = (r: number, t: number): [number, number] => [
          r * (c0 * (1 - t) + c1 * t),
          r * (s0 * (1 - t) + s1 * t),
        ];

        const p00 = lerpPt(rIn, Math.min(1, t0 + inset0));
        const p01 = lerpPt(rIn, Math.max(0, t1 - inset0));
        const p11 = lerpPt(rOut, Math.max(0, t1 - inset1));
        const p10 = lerpPt(rOut, Math.min(1, t0 + inset1));

        const slabMesh = new THREE.Mesh(
          createQuadSlabGeometry([p00, p01, p11, p10], slabYBot, slabYTop, 1.4),
          mat,
        );
        slabMesh.receiveShadow = true;
        pav.add(slabMesh);
      }
    }
  }

  // ---- 1.4 Six Authentic SQUARE Crimson Columns (0.42m x 0.42m @ R = 4.25m) ----
  const COL_W = 0.42;
  const COL_BOT_Y = Y_PAVILION_FLOOR + 0.08;
  const COL_TOP_Y = Y_PAVILION_FLOOR + 3.68; // y = 4.14m (clear headroom 3.24m under tie beams)
  const colShaftH = COL_TOP_Y - COL_BOT_Y;

  const colShaftGeo = new THREE.BoxGeometry(COL_W, colShaftH, COL_W);
  const plinthBotGeo = new THREE.BoxGeometry(COL_W + 0.09, 0.055, COL_W + 0.09);
  const plinthTopGeo = new THREE.BoxGeometry(COL_W + 0.045, 0.035, COL_W + 0.045);

  for (let i = 0; i < 6; i++) {
    const a = hexAngle(i);
    const [cx, cz] = hexPt(R_COL, i);

    const colGroup = new THREE.Group();
    colGroup.position.set(cx, 0, cz);
    colGroup.rotation.y = -a;

    // Chamfered two-step grey granite plinth collar
    const pBot = new THREE.Mesh(plinthBotGeo, granitePlinthMat);
    pBot.position.y = Y_PAVILION_FLOOR + 0.0275;
    pBot.castShadow = true;
    pBot.receiveShadow = true;
    const pTop = new THREE.Mesh(plinthTopGeo, granitePlinthMat);
    pTop.position.y = Y_PAVILION_FLOOR + 0.072;
    pTop.castShadow = true;

    // Square crimson column shaft
    const shaft = new THREE.Mesh(colShaftGeo, crimsonMat);
    shaft.position.y = (COL_BOT_Y + COL_TOP_Y) * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    colGroup.add(pBot, pTop, shaft);
    pav.add(colGroup);
  }

  // ---- 1.5 True 3D Carved White Marble Balustrades (5 Closed Sides + Side 0 Entry Wings) ----
  // Bridge rail-to-rail width = 3.10m -> half-width = 1.55m
  const BRIDGE_RAIL_HALF = 1.55;
  const BRIDGE_DECK_HALF = 1.74;

  // Store the exact local-world coordinates of the two pavilion stair-entry posts (for sloped stair rails)
  let entryPostLeftX = 0;
  let entryPostLeftZ = 0;
  let entryPostRightX = 0;
  let entryPostRightZ = 0;

  for (let i = 0; i < 6; i++) {
    const [lx0, lz0] = hexPt(R_RAIL, i);
    const [lx1, lz1] = hexPt(R_RAIL, (i + 1) % 6);
    const ax = pavX + lx0;
    const az = pavZ + lz0;
    const bx = pavX + lx1;
    const bz = pavZ + lz1;
    const sideRotY = -Math.atan2(bz - az, bx - ax);

    // Corner lotus-bud post at vertex i
    pushPostInstance(balustradeCol, ax, Y_PAVILION_FLOOR, az, -hexAngle(i));

    if (i === 0) {
      // Side 0: Open walkable entry portal (3.10m wide) centered on Side 0,
      // flanked by two short carved marble wing bays connecting cleanly to corner posts!
      const edgeLen = Math.hypot(bx - ax, bz - az); // 5.25m
      const wingFrac = (edgeLen - BRIDGE_RAIL_HALF * 2) / (2 * edgeLen); // ~0.205 (~1.075m each)

      const w0x = ax + (bx - ax) * wingFrac;
      const w0z = az + (bz - az) * wingFrac;
      const w1x = ax + (bx - ax) * (1 - wingFrac);
      const w1z = az + (bz - az) * (1 - wingFrac);

      // Note: going from vertex 0 -> vertex 1 across Side 0 moves clockwise from above (toward +right of entry)
      // Specifically: side vector (bx - ax, bz - az) points right-of-outward (facing out along uEntry)!
      // Wait: check cross(uEntry, sideDir):
      // At entryDir = 32.7 deg, vertex 0 is at 2.7 deg, vertex 1 is at 62.7 deg.
      // So vertex 0 is on the LEFT (north-east side) looking out from pavilion, vertex 1 is on the RIGHT (south side)!
      entryPostLeftX = w0x;
      entryPostLeftZ = w0z;
      entryPostRightX = w1x;
      entryPostRightZ = w1z;

      // Entry stair-top lotus posts
      pushPostInstance(balustradeCol, w0x, Y_PAVILION_FLOOR, w0z, sideRotY);
      pushPostInstance(balustradeCol, w1x, Y_PAVILION_FLOOR, w1z, sideRotY);

      // Short marble wing balustrades closing the sides neatly (zero gap to fall off!)
      addBalustradeBay(balustradeCol, ax, Y_PAVILION_FLOOR, az, w0x, Y_PAVILION_FLOOR, w0z, 1);
      addBalustradeBay(balustradeCol, w1x, Y_PAVILION_FLOOR, w1z, bx, Y_PAVILION_FLOOR, bz, 1);
    } else {
      // Closed hexagonal sides (Sides 1..5): 1 middle lotus post + 2 equal bays (each with 2 lotus balusters!)
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      pushPostInstance(balustradeCol, mx, Y_PAVILION_FLOOR, mz, sideRotY);
      addBalustradeBay(balustradeCol, ax, Y_PAVILION_FLOOR, az, mx, Y_PAVILION_FLOOR, mz, 2);
      addBalustradeBay(balustradeCol, mx, Y_PAVILION_FLOOR, mz, bx, Y_PAVILION_FLOOR, bz, 2);
    }
  }

  // ---- 1.6 Real 3D Interior Cantilevered Granite Stone Benches (5 Closed Sides) ----
  const BENCH_TOP_Y = Y_PAVILION_FLOOR + 0.48; // +0.94m exact seat height
  const BENCH_THICK = 0.095;
  const BENCH_DEPTH = 0.46;

  for (let i = 1; i < 6; i++) {
    const [cx0, cz0] = hexPt(R_COL, i);
    const [cx1, cz1] = hexPt(R_COL, (i + 1) % 6);
    const colSpan = Math.hypot(cx1 - cx0, cz1 - cz0); // 4.25m
    const benchLen = colSpan - COL_W - 0.04; // snugly spans between the square crimson columns
    const rotY = -Math.atan2(cz1 - cz0, cx1 - cx0);
    const midX = (cx0 + cx1) * 0.5;
    const midZ = (cz0 + cz1) * 0.5;

    const benchGroup = new THREE.Group();
    benchGroup.position.set(midX, 0, midZ);
    benchGroup.rotation.y = rotY;

    // Thick polished granite seat slab with slight chamfered front/back lip
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(benchLen, BENCH_THICK, BENCH_DEPTH),
      graniteBenchMat,
    );
    seat.position.y = BENCH_TOP_Y - BENCH_THICK * 0.5;
    seat.castShadow = true;
    seat.receiveShadow = true;
    benchGroup.add(seat);

    // Subtle dark brushed fascia trim band along underside edge
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(benchLen - 0.16, 0.045, BENCH_DEPTH - 0.08),
      granitePlinthMat,
    );
    apron.position.y = BENCH_TOP_Y - BENCH_THICK - 0.022;
    benchGroup.add(apron);

    // Two solid vertical granite leg blocks seated flush against the crimson columns
    const legH = BENCH_TOP_Y - BENCH_THICK - Y_PAVILION_FLOOR;
    const legGeo = new THREE.BoxGeometry(0.14, legH, BENCH_DEPTH - 0.06);
    for (const sign of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, granitePlinthMat);
      leg.position.set(sign * (benchLen * 0.5 - 0.075), Y_PAVILION_FLOOR + legH * 0.5, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      benchGroup.add(leg);
    }

    pav.add(benchGroup);
  }

  // ---- 1.7 Exposed 3D Timber Beam Ring, 24 Multi-Stepped Dougong Brackets, LED Bars & Plaque 漾月亭 ----
  const TIE_BEAM_Y = 3.92; // spans 3.70m .. 4.14m
  const FRIEZE_Y = 4.66; // pale upper frieze beam (平板枋) under overhanging eave rafters
  const EAVE_PURLIN_Y = 5.05; // top at 5.14m meeting underside of overhanging rafters cleanly

  // Shared Dougong geometries (4 per hexagonal face = 24 multi-stepped bracket sets!)
  const dougongLowerArmGeo = createDougongArmGeometry(0.46, 0.14, 0.13);
  const dougongUpperArmGeo = createDougongArmGeometry(0.68, 0.15, 0.14);
  const dougongCrossArmGeo = createDougongArmGeometry(0.58, 0.14, 0.13);
  const dougongUpperCrossGeo = createDougongArmGeometry(0.82, 0.16, 0.14);
  const dougongCapBlockGeo = new THREE.BoxGeometry(0.24, 0.14, 0.22);
  const dougongSmallBlockGeo = new THREE.BoxGeometry(0.13, 0.10, 0.14);

  const createDougongBracketSet = (): THREE.Group => {
    const dg = new THREE.Group();
    // Base cap block (坐斗) resting solidly on crimson tie beam (y = 0.00 .. 0.14)
    const cap = new THREE.Mesh(dougongCapBlockGeo, dougongMat);
    cap.position.y = 0.07;
    cap.castShadow = true;
    dg.add(cap);

    // Transverse lower arm (泥道拱, parallel to beam along local X)
    const lowerX = new THREE.Mesh(dougongLowerArmGeo, dougongMat);
    lowerX.position.y = 0.14;
    dg.add(lowerX);

    // Cantilevered lower bracket arm (华拱, projecting outward/inward along local Z)
    const lowerZ = new THREE.Mesh(dougongCrossArmGeo, dougongMat);
    lowerZ.rotation.y = Math.PI * 0.5;
    lowerZ.position.set(0, 0.22, 0.06);
    lowerZ.castShadow = true;
    dg.add(lowerZ);

    // Intermediate bearing blocks (散斗)
    for (const dx of [-0.18, 0, 0.18]) {
      const sb = new THREE.Mesh(dougongSmallBlockGeo, dougongLightMat);
      sb.position.set(dx, 0.33, 0);
      dg.add(sb);
    }
    for (const dz of [-0.21, 0.29]) {
      const sb = new THREE.Mesh(dougongSmallBlockGeo, dougongLightMat);
      sb.position.set(0, 0.39, dz);
      dg.add(sb);
    }

    // Upper wide cantilevered bracket arm (慢拱) & outer projecting eave nose (昂嘴)
    const upperX = new THREE.Mesh(dougongUpperArmGeo, dougongMat);
    upperX.position.set(0, 0.41, 0.06);
    upperX.castShadow = true;
    dg.add(upperX);

    const upperZ = new THREE.Mesh(dougongUpperCrossGeo, dougongMat);
    upperZ.rotation.y = Math.PI * 0.5;
    upperZ.position.set(0, 0.52, 0.16);
    upperZ.castShadow = true;
    dg.add(upperZ);

    // Top bearing blocks supporting eave purlin (y = 0.72 .. 0.82 -> world y = 4.96m!)
    for (const dz of [-0.22, 0.12, 0.48]) {
      const tb = new THREE.Mesh(dougongSmallBlockGeo, dougongLightMat);
      tb.position.set(0, 0.77, dz);
      dg.add(tb);
    }
    return dg;
  };

  for (let i = 0; i < 6; i++) {
    const [cx0, cz0] = hexPt(R_COL, i);
    const [cx1, cz1] = hexPt(R_COL, (i + 1) % 6);
    const beamLen = Math.hypot(cx1 - cx0, cz1 - cz0);
    const midX = (cx0 + cx1) * 0.5;
    const midZ = (cz0 + cz1) * 0.5;
    const faceNormalAngle = hexAngle(i) + Math.PI / 6;
    // Align local +Z of sideGroup straight OUTWARD along faceNormalAngle, local +X along beam
    const sideGroup = new THREE.Group();
    sideGroup.position.set(midX, 0, midZ);
    sideGroup.rotation.y = Math.PI * 0.5 - faceNormalAngle;

    // 1. Main crimson horizontal tie beam (大额枋, y = 3.70 .. 4.14)
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen + 0.24, 0.44, 0.36), crimsonMat);
    tieBeam.position.y = TIE_BEAM_Y;
    tieBeam.castShadow = true;
    tieBeam.receiveShadow = true;
    sideGroup.add(tieBeam);

    // Subtle molded underside crimson soffit strip (小额枋)
    const subBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen - 0.18, 0.11, 0.24), crimsonMat);
    subBeam.position.y = TIE_BEAM_Y - 0.26;
    sideGroup.add(subBeam);

    // 2. Pale painted upper frieze beams (平板枋 / white bands matching IMG_20260727_190151.jpg!)
    const whiteBandOuter = new THREE.Mesh(
      new THREE.BoxGeometry(beamLen + 0.36, 0.15, 0.16),
      friezeWhiteMat,
    );
    whiteBandOuter.position.set(0, FRIEZE_Y + 0.20, 0.20);
    const whiteBandInner = new THREE.Mesh(
      new THREE.BoxGeometry(beamLen + 0.22, 0.14, 0.18),
      friezeWhiteMat,
    );
    whiteBandInner.position.set(0, FRIEZE_Y - 0.12, -0.04);
    // Dark recessed shadow board behind Dougong zone
    const friezeBack = new THREE.Mesh(
      new THREE.BoxGeometry(beamLen + 0.2, 0.78, 0.12),
      darkTimberMat,
    );
    friezeBack.position.set(0, FRIEZE_Y - 0.04, -0.09);
    sideGroup.add(whiteBandOuter, whiteBandInner, friezeBack);

    // 3. Outer cantilevered crimson eave purlin (撩檐枋) sitting solidly atop the Dougong brackets
    const eavePurlin = new THREE.Mesh(
      new THREE.BoxGeometry(beamLen + 0.96, 0.18, 0.24),
      crimsonMat,
    );
    eavePurlin.position.set(0, EAVE_PURLIN_Y, 0.56);
    eavePurlin.castShadow = true;
    sideGroup.add(eavePurlin);

    // 4. Four multi-stepped 3D Dougong bracket sets per face (6 x 4 = 24 Dougong sets total!)
    //    Inner two at ±0.78m cleanly frame the 0.54m-wide vertical 漾月亭 plaque (IMG_20260727_190151.jpg!)
    const bracketXs = [-1.72, -0.78, 0.78, 1.72];
    for (const bx of bracketXs) {
      const dg = createDougongBracketSet();
      dg.position.set(bx, 4.14, 0.0);
      sideGroup.add(dg);
    }

    // 5. Linear LED uplight bars seated along outer lip of tie beam (IMG_20260727_190151.jpg!)
    for (const sign of [-1, 1]) {
      const barX = sign * 0.80;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.052, 0.068), ledHousingMat);
      housing.position.set(barX, 4.166, 0.155);
      const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.022, 0.042), ledUplightMat);
      emitter.position.set(barX, 4.198, 0.155);
      sideGroup.add(housing, emitter);
    }

    // 6. Vertical Carved Plaque "漾 月 亭" on the ENTRANCE side (Side 0, facing the approaching Nine-Turn Bridge!)
    if (i === 0) {
      const plaqueGroup = new THREE.Group();
      plaqueGroup.position.set(0, 4.62, 0.26);

      // Solid dark-wood outer frame (0.50m wide x 0.94m tall x 0.06m thick)
      const boardBack = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.94, 0.055), plaqueFrameMat);
      boardBack.castShadow = true;
      plaqueGroup.add(boardBack);

      // 4 crisp raised wooden molding frame rails
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.08), plaqueFrameMat);
      topRail.position.y = 0.455;
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.08), plaqueFrameMat);
      botRail.position.y = -0.455;
      const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.94, 0.08), plaqueFrameMat);
      leftRail.position.x = -0.245;
      const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.94, 0.08), plaqueFrameMat);
      rightRail.position.x = 0.245;
      plaqueGroup.add(topRail, botRail, leftRail, rightRail);

      // Carved celadon-stone/bronze inscribed face ("漾 月 亭") facing outward (+Z)
      const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.86), plaqueFrontMat);
      facePlane.position.z = 0.032;
      plaqueGroup.add(facePlane);

      sideGroup.add(plaqueGroup);
    }

    pav.add(sideGroup);
  }

  // ---- 1.8 True Concave Swooping Hexagonal Pagoda Roof Shell (Verified CCW Outward Normals) ----
  const Y_EAVE_MID = 5.04;
  const Y_APEX = 8.98;

  /**
   * Exact analytical 3D point on the swooping concave hexagonal pagoda roof:
   *  - faceIdx: 0..5
   *  - s in [0..1]: 0 = apex, 1 = eave edge
   *  - u in [-1..+1]: -1 = left hip ridge (vertex i), +1 = right hip ridge (vertex i+1)
   */
  const roofPoint = (faceIdx: number, s: number, u: number, out = new THREE.Vector3()): THREE.Vector3 => {
    const a0 = hexAngle(faceIdx);
    const a1 = hexAngle(faceIdx + 1);
    const vx0 = Math.cos(a0);
    const vz0 = Math.sin(a0);
    const vx1 = Math.cos(a1);
    const vz1 = Math.sin(a1);

    const w0 = (1 - u) * 0.5;
    const w1 = (1 + u) * 0.5;
    const px = vx0 * w0 + vx1 * w1;
    const pz = vz0 * w0 + vz1 * w1;

    // Subtle outward corner wing flare near the flying eaves (s -> 1, |u| -> 1)
    const absU = Math.abs(u);
    const flare =
      s > 0.55 ? 0.26 * Math.pow((s - 0.55) / 0.45, 2.1) * Math.pow(absU, 2.5) : 0;
    const rad = s * R_EAVE + flare;

    // Authentic Chinese concave sag (举折) + flying corner upturn (飞檐起翘)
    const ySag = Y_EAVE_MID + (Y_APEX - Y_EAVE_MID) * Math.pow(Math.max(0, 1 - s), 1.62);
    const yUpturn = 0.48 * Math.pow(Math.max(0, s), 2.8) * Math.pow(absU, 2.35);

    out.set(px * rad, ySag + yUpturn, pz * rad);
    return out;
  };

  // Build both upper terracotta roof shell (+Y outward) and underside dark timber boarding (-Y inward)
  const S_STEPS = 14;
  const U_STEPS = 10;

  const buildRoofShell = (yOffset: number, flipWinding: boolean): THREE.BufferGeometry => {
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    let v = 0;

    const p00 = new THREE.Vector3();
    const p01 = new THREE.Vector3();
    const p10 = new THREE.Vector3();
    const p11 = new THREE.Vector3();

    const pushTri = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      c: THREE.Vector3,
      ua: [number, number],
      ub: [number, number],
      uc: [number, number],
    ) => {
      pos.push(a.x, a.y + yOffset, a.z, b.x, b.y + yOffset, b.z, c.x, c.y + yOffset, c.z);
      uvs.push(...ua, ...ub, ...uc);
      if (flipWinding) {
        idx.push(v, v + 2, v + 1);
      } else {
        idx.push(v, v + 1, v + 2);
      }
      v += 3;
    };

    for (let f = 0; f < 6; f++) {
      for (let si = 0; si < S_STEPS; si++) {
        const s0 = si / S_STEPS;
        const s1 = (si + 1) / S_STEPS;
        for (let ui = 0; ui < U_STEPS; ui++) {
          const u0 = -1 + (2 * ui) / U_STEPS;
          const u1 = -1 + (2 * (ui + 1)) / U_STEPS;
          roofPoint(f, s0, u0, p00);
          roofPoint(f, s0, u1, p01);
          roofPoint(f, s1, u0, p10);
          roofPoint(f, s1, u1, p11);

          const uv00: [number, number] = [(u0 + 1) * 2.5, s0 * 5.0];
          const uv01: [number, number] = [(u1 + 1) * 2.5, s0 * 5.0];
          const uv10: [number, number] = [(u0 + 1) * 2.5, s1 * 5.0];
          const uv11: [number, number] = [(u1 + 1) * 2.5, s1 * 5.0];

          if (si === 0) {
            // Apex fan triangle: verified outward CCW (p00, p11, p10)
            pushTri(p00, p11, p10, uv00, uv11, uv10);
          } else {
            // Verified outward CCW quads: (p00, p01, p10) and (p01, p11, p10)
            pushTri(p00, p01, p10, uv00, uv01, uv10);
            pushTri(p01, p11, p10, uv01, uv11, uv10);
          }
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  const upperRoofMesh = new THREE.Mesh(buildRoofShell(0, false), roofShellMat);
  upperRoofMesh.castShadow = true;
  upperRoofMesh.receiveShadow = true;
  pav.add(upperRoofMesh);

  const lowerRoofBoarding = new THREE.Mesh(buildRoofShell(-0.14, true), darkTimberMat);
  lowerRoofBoarding.receiveShadow = true;
  pav.add(lowerRoofBoarding);

  // Solid wooden eave fascia board (连檐) stitching outer roof edge cleanly to underside boarding
  for (let f = 0; f < 6; f++) {
    const segs = 10;
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    for (let k = 0; k < segs; k++) {
      const u0 = -1 + (2 * k) / segs;
      const u1 = -1 + (2 * (k + 1)) / segs;
      roofPoint(f, 0.995, u0, pA);
      roofPoint(f, 0.995, u1, pB);
      const segVec = new THREE.Vector3().subVectors(pB, pA);
      const len = segVec.length();
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.15, 0.09), crimsonMat);
      fascia.position.copy(pA).add(pB).multiplyScalar(0.5);
      fascia.position.y -= 0.075;
      fascia.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), segVec.clone().normalize());
      pav.add(fascia);
    }
  }

  // ---- 1.9 InstancedMesh 3D Terracotta Barrel Roof Tiles (筒瓦), 瓦当 & 滴水 ----
  const tileMatrices: THREE.Matrix4[] = [];
  const wadangMatrices: THREE.Matrix4[] = [];
  const dripMatrices: THREE.Matrix4[] = [];

  const TILE_COURSES = 19; // 19 barrel-tile courses per hexagonal slope (matches IMG_20250701_181513.jpg!)
  const pCur = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const pLeft = new THREE.Vector3();
  const pRight = new THREE.Vector3();
  const slopeDir = new THREE.Vector3();
  const sideDir = new THREE.Vector3();
  const surfNorm = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();

  for (let f = 0; f < 6; f++) {
    for (let c = 0; c < TILE_COURSES; c++) {
      const u = -0.92 + (1.84 * c) / (TILE_COURSES - 1);
      const absU = Math.abs(u);
      // Taper course start toward apex so tiles don't bunch up at the finial collar
      const sStart = absU < 0.34 ? 0.10 : absU < 0.66 ? 0.28 : 0.48;
      const tileSegs = absU < 0.34 ? 7 : absU < 0.66 ? 6 : 4;

      for (let k = 0; k < tileSegs; k++) {
        const s0 = sStart + ((1.005 - sStart) * k) / tileSegs;
        const s1 = sStart + ((1.005 - sStart) * (k + 1)) / tileSegs;
        roofPoint(f, s0, u, pCur);
        roofPoint(f, s1, u, pNext);

        slopeDir.subVectors(pNext, pCur);
        const segLen = slopeDir.length();
        slopeDir.normalize();

        // Compute outward surface normal at midpoint
        const sMid = (s0 + s1) * 0.5;
        roofPoint(f, sMid, Math.max(-1, u - 0.04), pLeft);
        roofPoint(f, sMid, Math.min(1, u + 0.04), pRight);
        sideDir.subVectors(pRight, pLeft).normalize();
        surfNorm.crossVectors(sideDir, slopeDir).normalize();
        if (surfNorm.y < 0) surfNorm.negate();

        // Place half-round barrel tile centered slightly proud of roof shell
        _tmpPos.copy(pCur).add(pNext).multiplyScalar(0.5).addScaledVector(surfNorm, 0.025);
        _tmpQuat.setFromUnitVectors(_upAxis, slopeDir);
        _tmpScale.set(1, segLen * 1.06, 1);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        tileMatrices.push(_tmpMat.clone());
      }

      // Circular lotus eave end-tile (瓦当) at eave tip (s = 1.012)
      roofPoint(f, 0.94, u, pCur);
      roofPoint(f, 1.012, u, pNext);
      slopeDir.subVectors(pNext, pCur).normalize();
      roofPoint(f, 1.0, Math.max(-1, u - 0.05), pLeft);
      roofPoint(f, 1.0, Math.min(1, u + 0.05), pRight);
      sideDir.subVectors(pRight, pLeft).normalize();
      surfNorm.crossVectors(sideDir, slopeDir).normalize();
      if (surfNorm.y < 0) surfNorm.negate();

      // Cylinder axis (+Y) points along outward slopeDir so the textured circular cap faces directly outward!
      _tmpPos.copy(pNext).addScaledVector(surfNorm, 0.036);
      _tmpQuat.setFromUnitVectors(_upAxis, slopeDir);
      _tmpScale.set(1, 1, 1);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      wadangMatrices.push(_tmpMat.clone());

      // Scalloped triangular drip tile (滴水) hanging cleanly between adjacent 瓦当
      if (c < TILE_COURSES - 1) {
        const uMid = -0.92 + (1.84 * (c + 0.5)) / (TILE_COURSES - 1);
        roofPoint(f, 0.95, uMid, pCur);
        roofPoint(f, 1.016, uMid, pNext);
        slopeDir.subVectors(pNext, pCur).normalize();
        roofPoint(f, 1.0, Math.max(-1, uMid - 0.05), pLeft);
        roofPoint(f, 1.0, Math.min(1, uMid + 0.05), pRight);
        sideDir.subVectors(pRight, pLeft).normalize();

        // Build orthonormal basis: +X along eave edge, +Z outward along slopeDir, +Y upright
        const dripZ = new THREE.Vector3(slopeDir.x, 0, slopeDir.z).normalize();
        const dripX = new THREE.Vector3().crossVectors(_upAxis, dripZ).normalize();
        const dripY = new THREE.Vector3().crossVectors(dripZ, dripX).normalize();
        basisMat.makeBasis(dripX, dripY, dripZ);
        _tmpQuat.setFromRotationMatrix(basisMat);
        _tmpPos.copy(pNext);
        _tmpPos.y -= 0.025;
        _tmpScale.set(1, 1, 1);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        dripMatrices.push(_tmpMat.clone());
      }
    }
  }

  // Barrel tiles InstancedMesh (7-sided terracotta cylinders half-embedded along slopes)
  const barrelTileGeo = new THREE.CylinderGeometry(0.068, 0.072, 1.0, 7);
  const barrelInst = new THREE.InstancedMesh(barrelTileGeo, barrelTileMat, tileMatrices.length);
  for (let i = 0; i < tileMatrices.length; i++) barrelInst.setMatrixAt(i, tileMatrices[i]);
  barrelInst.instanceMatrix.needsUpdate = true;
  barrelInst.computeBoundingSphere();
  barrelInst.castShadow = true;
  barrelInst.receiveShadow = true;
  pav.add(barrelInst);

  // Circular 瓦当 InstancedMesh
  const wadangGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.048, 12);
  const wadangInst = new THREE.InstancedMesh(wadangGeo, wadangMat, wadangMatrices.length);
  for (let i = 0; i < wadangMatrices.length; i++) wadangInst.setMatrixAt(i, wadangMatrices[i]);
  wadangInst.instanceMatrix.needsUpdate = true;
  wadangInst.computeBoundingSphere();
  wadangInst.castShadow = true;
  pav.add(wadangInst);

  // Scalloped triangular 滴水 InstancedMesh
  const dripGeo = createDripTileGeometry();
  const dripInst = new THREE.InstancedMesh(dripGeo, wadangMat, dripMatrices.length);
  for (let i = 0; i < dripMatrices.length; i++) dripInst.setMatrixAt(i, dripMatrices[i]);
  dripInst.instanceMatrix.needsUpdate = true;
  dripInst.computeBoundingSphere();
  pav.add(dripInst);

  // ---- 1.10 Six Curved Raised Hip Ridges (垂脊), Curled Corner Ornaments & Ceramic Finial (宝顶) ----
  for (let f = 0; f < 6; f++) {
    const ridgePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 14; k++) {
      const s = 0.03 + (1.015 * k) / 14;
      const pt = roofPoint(f, s, -1);
      pt.y += 0.11;
      ridgePts.push(pt);
    }
    const ridgeCurve = new THREE.CatmullRomCurve3(ridgePts);

    // Lower pale mortar/stone ridge bedding
    const bedTube = new THREE.Mesh(
      new THREE.TubeGeometry(ridgeCurve, 18, 0.095, 6, false),
      ridgeTrimMat,
    );
    bedTube.position.y = -0.04;
    pav.add(bedTube);

    // Upper raised terracotta hip ridge cap
    const capTube = new THREE.Mesh(
      new THREE.TubeGeometry(ridgeCurve, 18, 0.088, 6, false),
      ridgeMat,
    );
    capTube.position.y = 0.05;
    capTube.castShadow = true;
    pav.add(capTube);

    // Upturned flying corner ridge scroll ornament (翘角吻饰)
    const tip = roofPoint(f, 1.03, -1);
    const aCorner = hexAngle(f);
    const scrollGroup = new THREE.Group();
    scrollGroup.position.set(tip.x, tip.y + 0.14, tip.z);
    scrollGroup.rotation.y = -aCorner;

    const curlBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.16), ridgeMat);
    curlBase.rotation.z = 0.42;
    const curlTip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.10, 0.34, 7), ridgeMat);
    curlTip.position.set(0.14, 0.19, 0);
    curlTip.rotation.z = -0.35;
    const curlBead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), ridgeTrimMat);
    curlBead.position.set(0.20, 0.36, 0);
    scrollGroup.add(curlBase, curlTip, curlBead);
    pav.add(scrollGroup);
  }

  // Multi-tiered carved ceramic lotus roof finial (宝顶) atop apex
  const roofFinial = new THREE.Mesh(createRoofFinialGeometry(), ridgeMat);
  roofFinial.position.y = Y_APEX - 0.16;
  roofFinial.castShadow = true;
  pav.add(roofFinial);

  // ---- 1.11 Exposed Interior Timber Roof Structure (Rafters InstancedMesh, Coffer 藻井 & Palace Lantern) ----
  const rafterMatrices: THREE.Matrix4[] = [];
  const pRaf0 = new THREE.Vector3();
  const pRaf1 = new THREE.Vector3();
  const rafSide = new THREE.Vector3();
  const rafNorm = new THREE.Vector3();
  const rafBasis = new THREE.Matrix4();

  const pushUprightRafter = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    width: number,
    height: number,
  ) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    dir.normalize();
    // Explicit right-handed orthonormal basis: +X horizontal tangent, +Y along rafter, +Z perpendicular height!
    rafSide.crossVectors(_upAxis, dir);
    if (rafSide.lengthSq() < 1e-5) rafSide.set(1, 0, 0);
    rafSide.normalize();
    rafNorm.crossVectors(rafSide, dir).normalize();
    rafBasis.makeBasis(rafSide, dir, rafNorm);
    _tmpQuat.setFromRotationMatrix(rafBasis);
    _tmpPos.copy(a).add(b).multiplyScalar(0.5);
    _tmpScale.set(width, len, height);
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    rafterMatrices.push(_tmpMat.clone());
  };

  for (let f = 0; f < 6; f++) {
    // 1. Projecting square crimson eave rafters (飞椽, 13 per side, visible under eaves in IMG_20260727_190151.jpg!)
    const OUTER_RAFTERS = 13;
    for (let r = 0; r < OUTER_RAFTERS; r++) {
      const u = -0.88 + (1.76 * r) / (OUTER_RAFTERS - 1);
      roofPoint(f, 0.66, u, pRaf0);
      roofPoint(f, 0.985, u, pRaf1);
      pRaf0.y -= 0.22;
      pRaf1.y -= 0.21;
      pushUprightRafter(pRaf0, pRaf1, 0.105, 0.135);
    }

    // 2. Interior radiating square crimson rafters (椽子, visible looking UP inside the pavilion!)
    const INNER_RAFTERS = 9;
    for (let r = 0; r < INNER_RAFTERS; r++) {
      const u = -0.82 + (1.64 * r) / (INNER_RAFTERS - 1);
      const sTop = Math.abs(u) < 0.45 ? 0.16 : 0.30;
      roofPoint(f, sTop, u, pRaf0);
      roofPoint(f, 0.68, u, pRaf1);
      pRaf0.y -= 0.21;
      pRaf1.y -= 0.21;
      pushUprightRafter(pRaf0, pRaf1, 0.085, 0.115);
    }

    // 3. Heavy crimson diagonal interior hip rafters (老角梁) converging into ceiling coffer
    const hipBot = new THREE.Vector3(Math.cos(hexAngle(f)) * R_COL, 4.95, Math.sin(hexAngle(f)) * R_COL);
    const hipTop = new THREE.Vector3(Math.cos(hexAngle(f)) * 0.42, 7.62, Math.sin(hexAngle(f)) * 0.42);
    const hipVec = new THREE.Vector3().subVectors(hipTop, hipBot);
    const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, hipVec.length(), 0.20), crimsonMat);
    hipMesh.position.copy(hipBot).add(hipTop).multiplyScalar(0.5);
    hipMesh.quaternion.setFromUnitVectors(_upAxis, hipVec.clone().normalize());
    pav.add(hipMesh);
  }

  const rafterInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    crimsonMat,
    rafterMatrices.length,
  );
  for (let i = 0; i < rafterMatrices.length; i++) rafterInst.setMatrixAt(i, rafterMatrices[i]);
  rafterInst.instanceMatrix.needsUpdate = true;
  rafterInst.computeBoundingSphere();
  rafterInst.castShadow = true;
  pav.add(rafterInst);

  // Stepped hexagonal vaulted timber ceiling coffer (藻井)
  const cofferTiers: { r: number; y: number; h: number; mat: THREE.Material }[] = [
    { r: 2.85, y: 5.58, h: 0.22, mat: crimsonMat },
    { r: 2.75, y: 5.76, h: 0.12, mat: friezeWhiteMat },
    { r: 1.62, y: 6.52, h: 0.20, mat: crimsonMat },
    { r: 1.52, y: 6.68, h: 0.10, mat: friezeWhiteMat },
  ];
  for (const tier of cofferTiers) {
    for (let i = 0; i < 6; i++) {
      const [x0, z0] = hexPt(tier.r, i);
      const [x1, z1] = hexPt(tier.r, (i + 1) % 6);
      const len = Math.hypot(x1 - x0, z1 - z0);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.12, tier.h, 0.16), tier.mat);
      seg.position.set((x0 + x1) * 0.5, tier.y, (z0 + z1) * 0.5);
      seg.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      pav.add(seg);
    }
  }
  // Central vaulted octagonal/hexagonal ceiling lotus boss (雷公柱顶心)
  const ceilingBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.64, 0.22, 6), crimsonMat);
  ceilingBoss.position.y = 7.64;
  ceilingBoss.rotation.y = cylHexRotY;
  const ceilingTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.14, 6), friezeWhiteMat);
  ceilingTrim.position.y = 7.49;
  ceilingTrim.rotation.y = cylHexRotY;
  pav.add(ceilingBoss, ceilingTrim);

  // Hanging Traditional Hexagonal Palace Ceiling Lantern (宫灯) + Warm Glow Pool
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0, 7.42, 0);
  pav.add(lanternPivot);

  // Bronze suspension rod/chain from ceiling boss down to lantern crown
  addCylinderBetween(
    lanternPivot,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -1.68, 0),
    0.018,
    0.018,
    bronzeMat,
    6,
    false,
  );

  const lanternBody = new THREE.Group();
  lanternBody.position.y = -2.02; // lantern center sits at y = 5.40m (high & regal above interior!)
  lanternPivot.add(lanternBody);

  // Upper & lower hexagonal wooden lantern crowns
  const lTopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.40, 0.18, 6), crimsonMat);
  lTopCap.position.y = 0.38;
  const lBotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.20, 0.14, 6), crimsonMat);
  lBotCap.position.y = -0.34;
  lanternBody.add(lTopCap, lBotCap);

  // Glowing silk translucent hexagonal core
  const lSilk = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.28, 0.58, 6), lanternSilkMat);
  lanternBody.add(lSilk);

  // 6 vertical wood corner ribs + upturned palace lantern ears
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.62, 0.032), crimsonMat);
    rib.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
    rib.rotation.y = -a;
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.032), crimsonMat);
    ear.position.set(Math.cos(a) * 0.40, 0.33, Math.sin(a) * 0.40);
    ear.rotation.set(0, -a, 0.45);
    lanternBody.add(rib, ear);
  }
  // Crimson lower tassel drop
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.055, 0.34, 6), crimsonMat);
  tassel.position.y = -0.56;
  lanternBody.add(tassel);

  // Soft warm glow halo around the hanging palace lantern
  const lanternHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), lanternHaloMat);
  lanternHalo.position.set(0, 0, 0);
  const lanternHaloCross = lanternHalo.clone();
  lanternHaloCross.rotation.y = Math.PI * 0.5;
  lanternBody.add(lanternHalo, lanternHaloCross);

  // Warm interior floor light pool decal projected gently onto the hexagonal granite medallion
  const pavFloorGlow = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), floorGlowMat);
  pavFloorGlow.rotation.x = -Math.PI * 0.5;
  pavFloorGlow.position.y = Y_PAVILION_FLOOR + 0.012;
  pav.add(pavFloorGlow);

  // =========================================================================
  // PART II: 4 WALKABLE GRANITE STEPS & SLOPED MARBLE BALUSTRADE (Pavilion -> Bridge)
  // =========================================================================
  // Pavilion Side 0 outer deck apothem = R_DECK * cos(30°) = 4.7458m
  const pavEdgeApothem = R_DECK * Math.cos(Math.PI / 6);
  const STEP_COUNT = 4;
  const STEP_TREAD = 0.34;
  const STEP_RISE = (Y_PAVILION_FLOOR - Y_BRIDGE_DECK) / STEP_COUNT; // exactly 0.14m per step!
  const TOTAL_STAIR_RUN = STEP_COUNT * STEP_TREAD; // 1.36m

  // Perpendicular right vector looking outward from pavilion along uEntry:
  // In XZ, turning +90 deg clockwise from (uEntryX, uEntryZ) gives (-uEntryZ, uEntryX).
  // Check: at entryDir = 32.7 deg, uEntry = (0.841, 0.541), right = (-0.541, 0.841) [more +Z = south-right!],
  // left = (+0.541, -0.841) [more -Z = north-left!].
  const leftEntryX = uEntryZ;
  const leftEntryZ = -uEntryX;

  const stairGroup = new THREE.Group();
  stairGroup.name = 'pavilion_entry_steps';
  group.add(stairGroup);

  // Place 4 solid walkable granite steps climbing smoothly from Y_BRIDGE_DECK (-0.10m) to Y_PAVILION_FLOOR (+0.46m):
  // Step 4 (sIdx = 0): flush threshold tread at +0.46m extending out from pavEdgeApothem
  // Step 3 (sIdx = 1): top at +0.32m
  // Step 2 (sIdx = 2): top at +0.18m
  // Step 1 (sIdx = 3): top at +0.04m
  // Bridge flat deck meets bottom riser cleanly at t = pavEdgeApothem + TOTAL_STAIR_RUN = 6.1058m (y = -0.10m)!
  const stairBridgeStartDist = pavEdgeApothem + TOTAL_STAIR_RUN;

  for (let sIdx = 0; sIdx < STEP_COUNT; sIdx++) {
    const tNear = pavEdgeApothem + sIdx * STEP_TREAD;
    const tFar = tNear + STEP_TREAD + 0.015; // tiny overlap underneath for zero vertical hairline cracks
    const stepTopY = Y_PAVILION_FLOOR - sIdx * STEP_RISE;
    const stepBotY = Y_BRIDGE_DECK - 0.36; // solid concrete stair carriage underneath!

    const cNearX = pavX + uEntryX * tNear;
    const cNearZ = pavZ + uEntryZ * tNear;
    const cFarX = pavX + uEntryX * tFar;
    const cFarZ = pavZ + uEntryZ * tFar;

    const stepHalfW = BRIDGE_DECK_HALF;
    const stepPts: [number, number][] = [
      [cNearX + leftEntryX * stepHalfW, cNearZ + leftEntryZ * stepHalfW],
      [cNearX - leftEntryX * stepHalfW, cNearZ - leftEntryZ * stepHalfW],
      [cFarX - leftEntryX * stepHalfW, cFarZ - leftEntryZ * stepHalfW],
      [cFarX + leftEntryX * stepHalfW, cFarZ + leftEntryZ * stepHalfW],
    ];

    // Structural concrete carriage base
    const baseMesh = new THREE.Mesh(
      createQuadSlabGeometry(stepPts, stepBotY, stepTopY - 0.06, 1.5),
      concreteFasciaMat,
    );
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    stairGroup.add(baseMesh);

    // Crisp thick walkable granite step tread nosing (0.06m thick)
    const treadMesh = new THREE.Mesh(
      createQuadSlabGeometry(stepPts, stepTopY - 0.06, stepTopY, 1.2),
      graniteLightMat,
    );
    treadMesh.castShadow = true;
    treadMesh.receiveShadow = true;
    stairGroup.add(treadMesh);
  }

  // Pair of bridge-foot lotus posts positioned cleanly at bottom of the 4 steps (t = stairBridgeStartDist + 0.06)
  const bridgeStartDist = stairBridgeStartDist;
  const b0X = pavX + uEntryX * bridgeStartDist;
  const b0Z = pavZ + uEntryZ * bridgeStartDist;

  // =========================================================================
  // PART III: NINE-TURN CARVED WHITE MARBLE BRIDGE (九曲汉白玉石桥)
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'nine_turn_marble_bridge';
  group.add(bridgeGroup);

  // Centerline waypoints in anchor-local coordinates:
  // B0 (stair foot) -> B1 (-264, 836) -> B2 (-267, 845) -> B3 (-261.5, 853.5)
  const bridgeCenterline: [number, number][] = [
    [b0X, b0Z],
    [wp1X, wp1Z],
    [wp2X, wp2Z],
    [wp3X, wp3Z],
  ];

  /** Compute exact mitered left & right offset polylines for any half-width (zero overlap / zero gaps!) */
  const computeOffsetPolylines = (
    pts: [number, number][],
    halfW: number,
  ): { left: [number, number][]; right: [number, number][] } => {
    const n = pts.length;
    const tangents: [number, number][] = [];
    const leftNormals: [number, number][] = [];

    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dz = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dz);
      const tx = dx / len;
      const tz = dz / len;
      tangents.push([tx, tz]);
      // Left normal matching leftEntry = (tz, -tx)
      leftNormals.push([tz, -tx]);
    }

    const left: [number, number][] = [];
    const right: [number, number][] = [];

    for (let i = 0; i < n; i++) {
      if (i === 0) {
        const [nx, nz] = leftNormals[0];
        left.push([pts[0][0] + nx * halfW, pts[0][1] + nz * halfW]);
        right.push([pts[0][0] - nx * halfW, pts[0][1] - nz * halfW]);
      } else if (i === n - 1) {
        const [nx, nz] = leftNormals[n - 2];
        left.push([pts[i][0] + nx * halfW, pts[i][1] + nz * halfW]);
        right.push([pts[i][0] - nx * halfW, pts[i][1] - nz * halfW]);
      } else {
        const [n0x, n0z] = leftNormals[i - 1];
        const [n1x, n1z] = leftNormals[i];
        let mx = n0x + n1x;
        let mz = n0z + n1z;
        const mLen = Math.hypot(mx, mz);
        mx /= mLen;
        mz /= mLen;
        const miterScale = 1.0 / Math.max(0.45, mx * n1x + mz * n1z);
        const offset = halfW * miterScale;
        left.push([pts[i][0] + mx * offset, pts[i][1] + mz * offset]);
        right.push([pts[i][0] - mx * offset, pts[i][1] - mz * offset]);
      }
    }
    return { left, right };
  };

  const deckEdges = computeOffsetPolylines(bridgeCenterline, BRIDGE_DECK_HALF);
  const fasciaEdges = computeOffsetPolylines(bridgeCenterline, BRIDGE_DECK_HALF - 0.14);
  const railEdges = computeOffsetPolylines(bridgeCenterline, BRIDGE_RAIL_HALF);
  const pierEdges = computeOffsetPolylines(bridgeCenterline, BRIDGE_DECK_HALF - 0.42);

  // ---- 3.1 Sloped Stair Balustrades connecting Pavilion Entry Posts -> Bridge Foot Posts ----
  const [footLeftX, footLeftZ] = railEdges.left[0];
  const [footRightX, footRightZ] = railEdges.right[0];
  const seg0RotY = -entryDirAngle;

  // Foot-of-stair lotus posts seated cleanly on bridge deck at Y_BRIDGE_DECK
  pushPostInstance(balustradeCol, footLeftX, Y_BRIDGE_DECK, footLeftZ, seg0RotY);
  pushPostInstance(balustradeCol, footRightX, Y_BRIDGE_DECK, footRightZ, seg0RotY);

  // Solid sloped marble/granite stair cheek curbs (梯帮) under both sloped stair balustrades
  // so there is zero triangular gap between stepped treads and sloped balustrade sills!
  for (const [ax, az, bx, bz] of [
    [entryPostLeftX, entryPostLeftZ, footLeftX, footLeftZ],
    [entryPostRightX, entryPostRightZ, footRightX, footRightZ],
  ] as [number, number, number, number][]) {
    const runLen = Math.hypot(bx - ax, bz - az);
    const cheekGeo = createShearedBeamGeometry(
      runLen + 0.12,
      0.34,
      0.28,
      Y_BRIDGE_DECK - Y_PAVILION_FLOOR,
    );
    const cheek = new THREE.Mesh(cheekGeo, marbleTrimMat);
    cheek.position.set(
      (ax + bx) * 0.5,
      (Y_PAVILION_FLOOR + Y_BRIDGE_DECK) * 0.5 - 0.16,
      (az + bz) * 0.5,
    );
    cheek.rotation.y = -Math.atan2(bz - az, bx - ax);
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    stairGroup.add(cheek);
  }

  // Continuous sloped carved white marble balustrades along both sides of the 4 steps!
  addBalustradeBay(
    balustradeCol,
    entryPostLeftX,
    Y_PAVILION_FLOOR,
    entryPostLeftZ,
    footLeftX,
    Y_BRIDGE_DECK,
    footLeftZ,
    2,
  );
  addBalustradeBay(
    balustradeCol,
    entryPostRightX,
    Y_PAVILION_FLOOR,
    entryPostRightZ,
    footRightX,
    Y_BRIDGE_DECK,
    footRightZ,
    2,
  );

  // ---- 3.2 Continuous Layered Mitered Bridge Deck Slabs (Zero Overlap / Zero Z-Fighting) ----
  for (let seg = 0; seg < bridgeCenterline.length - 1; seg++) {
    const topQuad: [number, number][] = [
      deckEdges.left[seg],
      deckEdges.right[seg],
      deckEdges.right[seg + 1],
      deckEdges.left[seg + 1],
    ];
    const soffitQuad: [number, number][] = [
      fasciaEdges.left[seg],
      fasciaEdges.right[seg],
      fasciaEdges.right[seg + 1],
      fasciaEdges.left[seg + 1],
    ];

    // 1. Walkable granite paver top surface (y = -0.17 .. -0.10 = Y_BRIDGE_DECK)
    const paverDeck = new THREE.Mesh(
      createQuadSlabGeometry(topQuad, Y_BRIDGE_DECK - 0.07, Y_BRIDGE_DECK, 2.2),
      graniteBridgeMat,
    );
    paverDeck.castShadow = true;
    paverDeck.receiveShadow = true;
    bridgeGroup.add(paverDeck);

    // 2. Stepped cantilevered concrete drip lip cornice (y = -0.27 .. -0.17)
    const dripLip = new THREE.Mesh(
      createQuadSlabGeometry(topQuad, Y_BRIDGE_DECK - 0.17, Y_BRIDGE_DECK - 0.07, 2.0),
      concreteFasciaMat,
    );
    dripLip.castShadow = true;
    dripLip.receiveShadow = true;
    bridgeGroup.add(dripLip);

    // 3. Recessed lower concrete beam fascia (y = -0.46 .. -0.27)
    const lowerFascia = new THREE.Mesh(
      createQuadSlabGeometry(soffitQuad, Y_BRIDGE_DECK - 0.36, Y_BRIDGE_DECK - 0.17, 2.0),
      concreteFasciaMat,
    );
    lowerFascia.castShadow = true;
    lowerFascia.receiveShadow = true;
    bridgeGroup.add(lowerFascia);
  }

  // ---- 3.3 Smooth Shore Landing Threshold Ramp at East/SE Bank (B3: Y_BRIDGE_DECK -> Y_WALK) ----
  {
    const n = bridgeCenterline.length;
    const dx = bridgeCenterline[n - 1][0] - bridgeCenterline[n - 2][0];
    const dz = bridgeCenterline[n - 1][1] - bridgeCenterline[n - 2][1];
    const len = Math.hypot(dx, dz);
    const tx = dx / len;
    const tz = dz / len;
    const endLX = deckEdges.left[n - 1][0];
    const endLZ = deckEdges.left[n - 1][1];
    const endRX = deckEdges.right[n - 1][0];
    const endRZ = deckEdges.right[n - 1][1];
    const rampLen = 0.85;

    // Wedge ramp rising gently from Y_BRIDGE_DECK (-0.10m) to Y_WALK (0.00m) onto shore promenade
    const rampMidX = (endLX + endRX) * 0.5 + tx * (rampLen * 0.5);
    const rampMidZ = (endLZ + endRZ) * 0.5 + tz * (rampLen * 0.5);
    const rampGeo = createShearedBeamGeometry(
      rampLen,
      0.24,
      BRIDGE_DECK_HALF * 2,
      Y_WALK - Y_BRIDGE_DECK,
    );
    const rampMesh = new THREE.Mesh(rampGeo, graniteLightMat);
    rampMesh.position.set(rampMidX, (Y_BRIDGE_DECK + Y_WALK) * 0.5 - 0.12, rampMidZ);
    rampMesh.rotation.y = -Math.atan2(tz, tx);
    rampMesh.receiveShadow = true;
    bridgeGroup.add(rampMesh);
  }

  // ---- 3.4 Exposed Square Weathered Concrete Bridge Piers & Cap Crossbeams (Down to Y_LAKE_BED) ----
  const bridgePierTopY = Y_BRIDGE_DECK - 0.34; // -0.44m (embedded into concrete soffit)
  const bridgePierH = bridgePierTopY - Y_LAKE_BED; // 1.96m tall (~0.51m exposed above -0.95m water!)
  const bridgePierMidY = (bridgePierTopY + Y_LAKE_BED) * 0.5;
  const bridgePierGeo = new THREE.BoxGeometry(0.42, bridgePierH, 0.42);

  const addBridgePierPair = (
    lx: number,
    lz: number,
    rx: number,
    rz: number,
    rotY: number,
  ) => {
    const pL = new THREE.Mesh(bridgePierGeo, concretePierMat);
    pL.position.set(lx, bridgePierMidY, lz);
    pL.rotation.y = rotY;
    pL.castShadow = true;
    pL.receiveShadow = true;

    const pR = new THREE.Mesh(bridgePierGeo, concretePierMat);
    pR.position.set(rx, bridgePierMidY, rz);
    pR.rotation.y = rotY;
    pR.castShadow = true;
    pR.receiveShadow = true;

    // Transverse concrete pier cap beam (盖梁) tying the pair together right under the deck slab
    const span = Math.hypot(rx - lx, rz - lz) + 0.48;
    const capBeam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.22, 0.46), concreteFasciaMat);
    capBeam.position.set((lx + rx) * 0.5, Y_BRIDGE_DECK - 0.44, (lz + rz) * 0.5);
    capBeam.rotation.y = -Math.atan2(rz - lz, rx - lx);
    capBeam.castShadow = true;

    bridgeGroup.add(pL, pR, capBeam);
  };

  for (let seg = 0; seg < bridgeCenterline.length - 1; seg++) {
    const [ax, az] = bridgeCenterline[seg];
    const [bx, bz] = bridgeCenterline[seg + 1];
    const segLen = Math.hypot(bx - ax, bz - az);
    const segRot = -Math.atan2(bz - az, bx - ax);

    // Place pier pairs at the start of seg 0, at every interior turn corner, and mid-span (~every 4.5m)
    const numSub = Math.max(2, Math.round(segLen / 4.4));
    const startIdx = seg === 0 ? 0 : 1;
    for (let s = startIdx; s <= numSub; s++) {
      const f = s / numSub;
      const lx = pierEdges.left[seg][0] + (pierEdges.left[seg + 1][0] - pierEdges.left[seg][0]) * f;
      const lz = pierEdges.left[seg][1] + (pierEdges.left[seg + 1][1] - pierEdges.left[seg][1]) * f;
      const rx = pierEdges.right[seg][0] + (pierEdges.right[seg + 1][0] - pierEdges.right[seg][0]) * f;
      const rz = pierEdges.right[seg][1] + (pierEdges.right[seg + 1][1] - pierEdges.right[seg][1]) * f;
      addBridgePierPair(lx, lz, rx, rz, segRot);
    }
  }

  // ---- 3.5 Full Carved White Marble Balustrades Along BOTH Sides of Every Bridge Segment ----
  const buildBridgeRailingSide = (edgePts: [number, number][]) => {
    for (let seg = 0; seg < edgePts.length - 1; seg++) {
      const [ax, az] = edgePts[seg];
      const [bx, bz] = edgePts[seg + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const rotY = -Math.atan2(bz - az, bx - ax);
      const bays = Math.max(2, Math.round(len / 2.45));

      for (let b = 0; b < bays; b++) {
        const t0 = b / bays;
        const t1 = (b + 1) / bays;
        const p0x = ax + (bx - ax) * t0;
        const p0z = az + (bz - az) * t0;
        const p1x = ax + (bx - ax) * t1;
        const p1z = az + (bz - az) * t1;

        // Place post at bay end (start post of seg=0, b=0 was already placed as stair-foot post!)
        pushPostInstance(balustradeCol, p1x, Y_BRIDGE_DECK, p1z, rotY);

        // Full carved balustrade bay with 2 waisted lotus-capital short balusters per bay
        addBalustradeBay(
          balustradeCol,
          p0x,
          Y_BRIDGE_DECK,
          p0z,
          p1x,
          Y_BRIDGE_DECK,
          p1z,
          2,
        );
      }
    }
  };

  buildBridgeRailingSide(railEdges.left);
  buildBridgeRailingSide(railEdges.right);

  // Finalize ALL instanced carved white marble posts, 8-petal lotus finials & waisted balusters!
  finalizeBalustradeInstances(balustradeCol);

  // Subtle warm nocturnal water-reflection shimmer decals beneath Pavilion & Nine-Turn Bridge turns
  const waterGlowPositions: [number, number, number][] = [
    [pavX, pavZ, 11.5],
    [wp1X, wp1Z, 6.2],
    [wp2X, wp2Z, 6.2],
  ];
  for (const [gx, gz, gSize] of waterGlowPositions) {
    const wGlow = new THREE.Mesh(new THREE.PlaneGeometry(gSize, gSize), floorGlowMat);
    wGlow.rotation.x = -Math.PI * 0.5;
    wGlow.position.set(gx, Y_LAKE_WATER + 0.015, gz);
    group.add(wGlow);
  }

  // Expose exact architectural waypoint metadata for walkable collision / navigation consumers
  group.userData.pavilionCenterLocal = [pavX, pavZ];
  group.userData.pavilionFloorY = Y_PAVILION_FLOOR;
  group.userData.bridgeDeckY = Y_BRIDGE_DECK;
  group.userData.bridgeCenterlineLocal = bridgeCenterline;
  group.userData.stepsRange = {
    startLocal: [pavX + uEntryX * pavEdgeApothem, pavZ + uEntryZ * pavEdgeApothem],
    endLocal: [b0X, b0Z],
    stepCount: STEP_COUNT,
    stepRise: STEP_RISE,
    stepTread: STEP_TREAD,
  };

  // Gentle organic breeze motion on the hanging palace ceiling lantern
  const updateTime = (elapsedSeconds: number) => {
    lanternPivot.rotation.z = Math.sin(elapsedSeconds * 1.15) * 0.022;
    lanternPivot.rotation.x = Math.cos(elapsedSeconds * 0.87) * 0.016;
  };

  return {
    group,
    nightWindowMats,
    warmLightMats,
    signMats,
    glowPoolMats,
    updateTime,
  };
}
