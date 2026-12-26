import * as THREE from 'three';
import { LightingPreset } from '../../types/world';

/**
 * Shared architectural coordinates, elevation datum, and realistic PBR micro-material helpers
 * for the Museum-Grade True-3D Cangwan Park (沧湾公园) reconstruction.
 *
 * Vertical Datum (local to Cangwan Park anchor @ (-286.0, 819.0), where real Skadi DEM = 64.5m ASL -> y = 0.0):
 *  - Y_WALK           =  0.00 m : Surrounding granite promenade, Peace St sidewalk & West cantilevered boardwalk
 *  - Y_BRIDGE_DECK    = -0.10 m : Nine-Turn Carved White Marble Bridge walking surface (~0.85m above water)
 *  - Y_PAVILION_FLOOR = +0.46 m : Elevated Hexagonal Yangyue Pavilion (漾月亭) terrace (4 stone steps above bridge)
 *  - Y_LAKE_WATER     = -0.95 m : Sunken Cangwan Lake mirror surface (exposes real seawall & bridge piers!)
 *  - Y_LAKE_BED       = -2.40 m : Dark stone-lined pond bed
 */
export const CANGWAN_ANCHOR_X = -286.0;
export const CANGWAN_ANCHOR_Z = 819.0;

export const Y_WALK = 0.0;
export const Y_BRIDGE_DECK = -0.1;
export const Y_PAVILION_FLOOR = 0.46;
export const Y_LAKE_WATER = -0.95;
export const Y_LAKE_BED = -2.4;

/** Real OSM shoreline polygon of Cangwan Lake (waterPoly #7 in manifest.json) */
export const CANGWAN_LAKE_WORLD: [number, number][] = [
  [-271.77, 785.28],
  [-298.12, 787.52],
  [-311.82, 795.86],
  [-312.76, 816.73],
  [-308.03, 834.69],
  [-299.61, 848.79],
  [-283.94, 852.6],
  [-266.61, 845.35],
  [-260.01, 829.38],
  [-264.75, 813.05],
  [-266.85, 795.8],
  [-270.83, 785.28],
];

/** Convert world coordinates (wx, wz) to Cangwan landmark-local (lx, lz) */
export function toLocal(wx: number, wz: number): [number, number] {
  return [wx - CANGWAN_ANCHOR_X, wz - CANGWAN_ANCHOR_Z];
}

export interface CangwanWalkableRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}

export interface CangwanModuleBundle {
  group: THREE.Group;
  /** Emissive architectural glass/interior rooms that glow warm at dusk/night */
  nightWindowMats: THREE.MeshStandardMaterial[];
  /** Architectural exterior warm uplight / sconce / lamp bulb materials */
  warmLightMats: THREE.MeshStandardMaterial[];
  /** Signage / neon / LED board front materials */
  signMats: THREE.MeshStandardMaterial[];
  /** Additive ground/water glow pool decals */
  glowPoolMats: THREE.MeshBasicMaterial[];
  /** Optional per-frame animation hook (lotus sway, water lantern shimmer, etc.) */
  updateTime?: (elapsedSeconds: number) => void;
  /** Optional custom lighting hook (e.g. bespoke reflective water shader preset transitions) */
  onLightingChange?: (preset: LightingPreset) => void;
}

/** Generate subtle organic stone/granite/marble surface grain texture (micro-detail ONLY, never fake windows!) */
export function createStoneGrainTexture(
  baseHex: string,
  veinHex: string,
  gridCols = 0,
  gridRows = 0,
  size = 512,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral speckles
  let seed = baseHex.charCodeAt(1) * 97 + veinHex.charCodeAt(2) * 31;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = veinHex;
  for (let i = 0; i < 950; i++) {
    ctx.globalAlpha = 0.04 + rand() * 0.1;
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 4.5;
    ctx.fillRect(x, y, r, r * (0.6 + rand() * 0.8));
  }
  ctx.globalAlpha = 1.0;

  // Optional crisp architectural ashlar / paver slab joints
  if (gridCols > 0 && gridRows > 0) {
    const cw = size / gridCols;
    const ch = size / gridRows;
    ctx.strokeStyle = 'rgba(48, 44, 38, 0.24)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= gridCols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cw, 0);
      ctx.lineTo(x * cw, size);
      ctx.stroke();
    }
    for (let y = 0; y <= gridRows; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * ch);
      ctx.lineTo(size, y * ch);
      ctx.stroke();
    }
    // Slight individual stone slab tonal variation
    for (let gx = 0; gx < gridCols; gx++) {
      for (let gy = 0; gy < gridRows; gy++) {
        const delta = (rand() - 0.5) * 0.08;
        ctx.fillStyle = delta > 0 ? `rgba(255,252,245,${delta})` : `rgba(40,35,30,${-delta})`;
        ctx.fillRect(gx * cw + 1, gy * ch + 1, cw - 2, ch - 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Generate soft radial warm light-pool decal texture */
export function createWarmGlowTexture(innerRgba = 'rgba(255,222,148,0.88)'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, 'rgba(255,196,104,0.34)');
  grad.addColorStop(1, 'rgba(255,170,70,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Place a 3D strut/beam/cylinder cleanly between two exact 3D points */
export function addCylinderBetween(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  rTop: number,
  rBot: number,
  mat: THREE.Material,
  radialSegs = 8,
  castShadow = true,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, Math.max(0.01, len), radialSegs), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  if (len > 1e-4) {
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }
  mesh.castShadow = castShadow;
  parent.add(mesh);
  return mesh;
}
