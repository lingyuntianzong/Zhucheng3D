import type { LightingPreset } from '../types/world';

/**
 * Phase 9 Lighting, Atmosphere, Bloom & Emissive Tier Tokens.
 * Calibrated against 01_风格圣经.md §6, docs/research/12 (36°N solar azimuth), and docs/research/33.
 */
export interface StyleLightingToken {
  sunColor: number;
  sunDir: readonly [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiRatio: number;
  shadowTint: number;
  shadowTintStrength: number;
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
  fogNear: number;
  fogFar: number;
  fogHorizonColor: number;
  fogFarHazeColor: number;
  litWindowRatio: number;
}

export const EMISSIVE_TIERS = {
  off: 0.0,
  signDay: 0.08,
  windowWarm: 0.62,
  signNight: 1.05,
  beacon: 1.55,
} as const;

export const LIGHTING_TOKENS: Record<LightingPreset, StyleLightingToken> = {
  sunny: {
    sunColor: 0xffe4bc,
    sunDir: [210, 185, 165], // ~35 deg elevation SE sun
    hemiSky: 0xcfe0ff,
    hemiGround: 0xd9c3a0,
    hemiRatio: 0.45,
    shadowTint: 0x5a6a9a,
    shadowTintStrength: 0.1,
    bloomThreshold: 1.28,
    bloomStrength: 0.28,
    bloomRadius: 0.38,
    fogNear: 620,
    fogFar: 2600,
    fogHorizonColor: 0xf4e7d8,
    fogFarHazeColor: 0xc9c3da,
    litWindowRatio: 0.0,
  },
  dusk: {
    sunColor: 0xffd291,
    sunDir: [-320, 72, 45], // True west-southwest sunset
    hemiSky: 0xffdfb8,
    hemiGround: 0x766c6d,
    hemiRatio: 0.48,
    shadowTint: 0x5c5b8c,
    shadowTintStrength: 0.12,
    bloomThreshold: 0.92,
    bloomStrength: 0.35,
    bloomRadius: 0.4,
    fogNear: 540,
    fogFar: 2450,
    fogHorizonColor: 0xf7cfa0,
    fogFarHazeColor: 0xb9b2c8,
    litWindowRatio: 0.4,
  },
  night: {
    sunColor: 0x9ab8e8,
    sunDir: [-180, 210, -140],
    hemiSky: 0x2c4870,
    hemiGround: 0x242632,
    hemiRatio: 0.55,
    shadowTint: 0x1b2440,
    shadowTintStrength: 0.14,
    bloomThreshold: 0.82,
    bloomStrength: 0.42,
    bloomRadius: 0.44,
    fogNear: 420,
    fogFar: 2100,
    fogHorizonColor: 0x183054,
    fogFarHazeColor: 0x14223d,
    litWindowRatio: 0.65,
  },
};
