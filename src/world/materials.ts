import * as THREE from 'three';
import { LightingPreset, RoadTier } from '../types/world';

/** Fresh stylized color palette for Zhucheng buildings (6 architectural groups) */
export const BUILDING_PALETTE = [
  new THREE.Color(0xf4efe6), // 0: Warm ivory residential
  new THREE.Color(0xeddcc8), // 1: Soft sandstone urban mid-rise
  new THREE.Color(0xcfdce8), // 2: Cool slate-blue commercial / office
  new THREE.Color(0xe5edf2), // 3: Clean academic / civic light concrete
  new THREE.Color(0xc8d4d4), // 4: Industrial muted teal-grey
  new THREE.Color(0xead2c2), // 5: Warm terracotta-cream lakeside residential
];

function createRoadTexture(tier: RoadTier): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseColors: Record<RoadTier, string> = {
    arterial: '#3c4550',
    secondary: '#46505c',
    collector: '#535d69',
    local: '#646e7a',
  };

  // Asphalt base
  ctx.fillStyle = baseColors[tier];
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 140; i++) {
    const gx = (i * 53) % 256;
    const gy = (i * 97) % 256;
    ctx.fillRect(gx, gy, 3, 6);
  }

  // Pale stone sidewalks / curbs along both edges
  const curbW = tier === 'local' ? 14 : 18;
  ctx.fillStyle = '#dde3e8';
  ctx.fillRect(0, 0, curbW, 256);
  ctx.fillRect(256 - curbW, 0, curbW, 256);

  // Inner curb shadow line
  ctx.fillStyle = '#aeb7c0';
  ctx.fillRect(curbW - 3, 0, 3, 256);
  ctx.fillRect(256 - curbW, 0, 3, 256);

  // Road shoulder white edge lines
  if (tier !== 'local') {
    ctx.fillStyle = 'rgba(245, 248, 252, 0.85)';
    ctx.fillRect(curbW + 5, 0, 4, 256);
    ctx.fillRect(256 - curbW - 9, 0, 4, 256);
  }

  // Center & lane markings
  if (tier === 'arterial' || tier === 'secondary') {
    // Double yellow center line
    ctx.fillStyle = '#f3bf42';
    ctx.fillRect(123, 0, 3.5, 256);
    ctx.fillRect(129.5, 0, 3.5, 256);

    // Dashed white lane dividers
    ctx.fillStyle = 'rgba(245, 248, 252, 0.82)';
    const dashPositions = [72, 184];
    for (const dx of dashPositions) {
      for (let y = 16; y < 256; y += 64) {
        ctx.fillRect(dx - 2, y, 4, 34);
      }
    }
  } else if (tier === 'collector') {
    // Single dashed yellow center line
    ctx.fillStyle = '#f2c450';
    for (let y = 18; y < 256; y += 64) {
      ctx.fillRect(126, y, 4, 34);
    }
  } else {
    // Subtle center dashed white line for local streets
    ctx.fillStyle = 'rgba(240, 244, 248, 0.45)';
    for (let y = 24; y < 256; y += 80) {
      ctx.fillRect(126.5, y, 3, 32);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const albedo = document.createElement('canvas');
  albedo.width = 256;
  albedo.height = 256;
  const ctx = albedo.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = 256;
  em.height = 256;
  const ectx = em.getContext('2d')!;

  // Clean sunlit wall background (tinted by instance color)
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.85, '#f2f3f5');
  grad.addColorStop(1, '#dfe3e8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 256);

  // Subtle floor cornice bands + stylized soft windows
  const rows = 8;
  const cols = 6;
  const rowH = 256 / rows;
  const colW = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    // Soft horizontal architectural band
    ctx.fillStyle = 'rgba(130, 145, 165, 0.14)';
    ctx.fillRect(0, y + rowH - 3, 256, 3);

    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const wx = x + 7;
      const wy = y + 6;
      const ww = colW - 14;
      const wh = rowH - 13;

      // Daylight window tint (clean stylized blue-grey glass)
      ctx.fillStyle = '#8fa9bf';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(wx, wy, ww, Math.max(2, wh * 0.28));

      // Selective warm night window glow
      const hash = ((r * 31 + c * 17) ^ (r * c * 13)) & 15;
      if (hash < 7) {
        ectx.fillStyle = hash < 3 ? '#ffdf9e' : '#ffeec4';
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      } else if (hash === 8) {
        ectx.fillStyle = '#b9dcff';
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

function createGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

  // Very subtle urban block paper/grid texture for spatial depth
  ctx.strokeStyle = 'rgba(110, 125, 115, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface WorldMaterials {
  ground: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  park: THREE.MeshStandardMaterial;
  roads: Record<RoadTier, THREE.MeshStandardMaterial>;
  buildingSide: THREE.MeshStandardMaterial;
  buildingRoof: THREE.MeshStandardMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
  treeFoliage: THREE.MeshStandardMaterial;
  lampPole: THREE.MeshStandardMaterial;
  lampHead: THREE.MeshStandardMaterial;
  updateLighting: (
    waterColorHex: number,
    emissiveIntensity: number,
    groundColorHex: number,
    preset?: LightingPreset,
  ) => void;
}

export function createWorldMaterials(): WorldMaterials {
  const ground = new THREE.MeshStandardMaterial({
    color: 0xdbe5d4,
    map: createGroundTexture(),
    roughness: 0.96,
    metalness: 0.0,
  });

  const water = new THREE.MeshStandardMaterial({
    color: 0x3eb3d8,
    roughness: 0.22,
    metalness: 0.14,
  });

  const park = new THREE.MeshStandardMaterial({
    color: 0x7bc77a,
    roughness: 0.92,
    metalness: 0.0,
  });

  const roads: Record<RoadTier, THREE.MeshStandardMaterial> = {
    arterial: new THREE.MeshStandardMaterial({ map: createRoadTexture('arterial'), roughness: 0.86, metalness: 0.02 }),
    secondary: new THREE.MeshStandardMaterial({ map: createRoadTexture('secondary'), roughness: 0.88, metalness: 0.02 }),
    collector: new THREE.MeshStandardMaterial({ map: createRoadTexture('collector'), roughness: 0.9, metalness: 0.01 }),
    local: new THREE.MeshStandardMaterial({ map: createRoadTexture('local'), roughness: 0.92, metalness: 0.01 }),
  };

  const bTex = createBuildingTextures();
  const buildingSide = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bTex.map,
    emissive: new THREE.Color(0xffe1a6),
    emissiveMap: bTex.emissiveMap,
    emissiveIntensity: 0.0,
    roughness: 0.78,
    metalness: 0.06,
  });

  const buildingRoof = new THREE.MeshStandardMaterial({
    color: 0xebeef2,
    roughness: 0.85,
    metalness: 0.04,
  });

  const treeTrunk = new THREE.MeshStandardMaterial({
    color: 0x8a6449,
    roughness: 0.95,
  });

  const treeFoliage = new THREE.MeshStandardMaterial({
    color: 0x5fb568,
    roughness: 0.88,
    flatShading: true,
  });

  const lampPole = new THREE.MeshStandardMaterial({
    color: 0x4a525c,
    roughness: 0.6,
    metalness: 0.35,
  });

  const lampHead = new THREE.MeshStandardMaterial({
    color: 0xe8edf2,
    emissive: new THREE.Color(0xffd58a),
    emissiveIntensity: 0.0,
    roughness: 0.4,
  });

  return {
    ground,
    water,
    park,
    roads,
    buildingSide,
    buildingRoof,
    treeTrunk,
    treeFoliage,
    lampPole,
    lampHead,
    updateLighting(waterColorHex, emissiveIntensity, groundColorHex, preset) {
      water.color.setHex(waterColorHex);
      buildingSide.emissiveIntensity = emissiveIntensity;
      ground.color.setHex(groundColorHex);
      if (preset) {
        lampHead.emissiveIntensity = preset === 'night' ? 2.6 : preset === 'dusk' ? 0.9 : 0.0;
      }
    },
  };
}
