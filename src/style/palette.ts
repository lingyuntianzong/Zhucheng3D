import * as THREE from 'three';

/**
 * Phase 9 Micro-Realistic Voxel-Block Style Palette Tokens.
 * Calibrated from 01_风格圣经.md §3 and docs/research/21 (3 style refs × 25+ Zhucheng daylight photos).
 * Every color token is exposed as a readonly THREE.Color instance.
 * Never mutate these instances directly — use `jitter()` or `.clone()` when varying per instance.
 */
function c(hex: number): THREE.Color {
  return new THREE.Color(hex);
}

export const P = {
  wall: {
    cream: c(0xf2e6d0),
    ivory: c(0xf6f1e6),
    sand: c(0xe7d3b0),
    apricot: c(0xebc7a6),
    blush: c(0xe6d3cb),
    tile: c(0xeceeea),
    tileGrout: c(0xd6d9d3),
    brickRed: c(0xb9624a),
    concrete: c(0xd9d6ce),
    base: c(0xbdb3a2),
    trim: c(0xfaf6ec),
  },
  roof: {
    slate: c(0x55687f),
    slateLight: c(0x6d8199),
    terracotta: c(0xaa6652),
    terracottaDark: c(0x824d3e),
    teal: c(0x2f7d63),
    flat: c(0xcfc8ba),
    steelBlue: c(0x3d72b0),
  },
  wood: {
    warm: c(0xa8743f),
    dark: c(0x5e3b25),
  },
  metal: {
    green: c(0x2f5d4e),
    iron: c(0x3e4a4f),
    silver: c(0xb8bec2),
  },
  glass: {
    day: c(0x6e8ea2),
    sky: c(0xa9c4d6),
    interiorWarm: c(0xffd9a0),
  },
  curtain: [c(0xe9e2d3), c(0xc9d6da), c(0xe5cfc0)] as const,
  ground: {
    asphalt: c(0x646164),
    asphaltPatchDark: c(0x5a585b),
    asphaltPatchLight: c(0x6e696a),
    paver: c(0xe2cda5),
    paverAlt: c(0xd8c096),
    paverJoint: c(0xc2a97f),
    curb: c(0xd9d3c5),
    tactile: c(0xd9bc64),
    tactileStone: c(0xbeb7a8),
    marking: c(0xf4f2ea),
    markingYellow: c(0xf0c24b),
    grass: c(0x8db65a),
    soil: c(0x8a6a4a),
  },
  leaf: {
    top: c(0x9ec262),
    mid: c(0x6fa04a),
    shadow: c(0x3f6e35),
    ginkgoAutumn: c(0xe8c24a),
    blossomLight: c(0xf3c6d3),
    blossomDeep: c(0xe7a9bf),
    pineTop: c(0x5e845c),
    pineMid: c(0x42684b),
    pineShadow: c(0x2e4e3b),
  },
  trunk: {
    bark: c(0x6b4e3a),
    whitewash: c(0xe2dfd5),
  },
  hedge: c(0x5e9442),
  flower: [c(0xf2f0e8), c(0xf4b6c2), c(0xf2d04b), c(0xd9534f)] as const,
  accent: {
    red: c(0xd6413a),
    gold: c(0xf2cf6b),
    blue: c(0x2f6fb8),
    green: c(0x2e9a5e),
  },
  sky: {
    zenith: c(0x7a9fd0),
    horizon: c(0xf4e7d8),
  },
  haze: {
    far: c(0xc9c3da),
  },
  mountain: {
    near: c(0x7e9a8e),
    far: c(0xa9b6cf),
  },
  landmark: {
    chaoranBrick: c(0x7d8288),
    unicomGlass: c(0x3d7879),
    sinoerStone: c(0xd6bf9f),
    fanhuaMiddleSalmon: c(0xdc8966),
    museumBronze: c(0x6b5e4b),
    cityHallCream: c(0xeee4cf),
    cityHallRed: c(0xb8362a),
  },
} as const;

/** Deterministic unsigned 32-bit hash for reproducible per-instance color variation */
export function hashSeed(seed: number): number {
  let x = (seed | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Return a cloned color with deterministic ±amount lightness jitter (default ±4%) */
export function jitter(base: THREE.Color, seed: number, amount = 0.04, target?: THREE.Color): THREE.Color {
  const out = target ? target.copy(base) : base.clone();
  const unit = (hashSeed(seed) / 0xffffffff) * 2 - 1;
  const hsl = { h: 0, s: 0, l: 0 };
  out.getHSL(hsl);
  out.setHSL(hsl.h, hsl.s, Math.min(0.98, Math.max(0.05, hsl.l + unit * amount)));
  return out;
}

/** Deterministic pick from a readonly token array */
export function pick<T>(list: readonly T[], seed: number): T {
  return list[hashSeed(seed) % list.length];
}
