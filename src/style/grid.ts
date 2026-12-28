/**
 * Phase 9 Quantitative Grid & Zhucheng Architectural Module Constants.
 * All procedural dimensions snap to GRID = 0.05m per 01_风格圣经.md §2 & §4.
 */
export const GRID = 0.05;

/** Quantize a length/coordinate in meters to the nearest 5cm grid step */
export function q(value: number): number {
  return Math.round(value / GRID) * GRID;
}

/** Compute single-segment chamfer bevel width clamped to [0.015m, 0.12m] */
export function bevelFor(w: number, h: number, d: number): number {
  return Math.min(0.12, Math.max(0.015, Math.min(w, h, d) * 0.06));
}

export const MODULE = {
  residentialFloorH: 2.95,
  retailFloorH: 4.5,
  bayBedroom: 3.3,
  bayLiving: 3.6,
  bayBath: 2.4,
  windowWidth: 1.5,
  windowHeight: 1.5,
  windowSillH: 0.9,
  windowRecess: 0.15,
  frameW: 0.06,
  frameD: 0.08,
  sillOverhang: 0.06,
  sillThickness: 0.05,
  beltHeight: 0.15,
  beltOverhang: 0.04,
  parapetHeight: 1.05,
  parapetCapOverhang: 0.05,
  balconyDepth: 1.35,
  balconyRailH: 1.1,
  acWidth: 0.8,
  acHeight: 0.55,
  acDepth: 0.3,
  signHeight: 1.2,
  signDepth: 0.15,
  curbHeight: 0.15,
  curbWidth: 0.15,
  curbBevel: 0.03,
  paverSize: 0.3,
  tactileWidth: 0.4,
  treeSpacingMin: 6.0,
  treeSpacingMax: 8.0,
  lampSpacingMin: 25.0,
  lampSpacingMax: 35.0,
} as const;

/** Vertex-color baked AO multipliers (01_风格圣经.md §5) */
export const AO = {
  wallBottom: 0.78,
  wallFadeHeight: 0.6,
  recessInner: 0.7,
  soffitUnderside: 0.75,
  topSkyLift: 1.04,
} as const;
