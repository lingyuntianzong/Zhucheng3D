import { edgeZ } from './renminRoad';

// OSM centre lines, ordered north to south. The DEM cannot resolve two levels
// at one (x,z); the ramp lengths and clearance are engineering estimates.
export const bankRoads = [
  [[-1048.85,341.06],[-1059.79,457.58],[-1062.45,496.89],[-1066.36,516.5],[-1067.28,547.53],[-1079.6,591.91],[-1083.7,617.95]],
  [[-919.56,417.4],[-944.69,479.63],[-945.16,512.9],[-940.81,880.45]],
] as const;
export type BankRoad = typeof bankRoads[number];
export function bankX(road: BankRoad,z:number) {
  let i=1;
  while (i<road.length-1 && z>road[i][1]) i++;
  const [x0,z0]=road[i-1], [x1,z1]=road[i];
  return x0+(x1-x0)*(z-z0)/(z1-z0);
}
export function bankOffset(x:number,z:number) {
  if(z<438 || z>610 || x< -1097 || x> -908) return Infinity;
  return Math.abs(x-bankX(x< -1000 ? bankRoads[0] : bankRoads[1],z));
}
// The carriageway stays level across its width. Beyond the retaining walls
// interpolate back into the existing bank without changing river level or DEM.
export function bankCut(x:number,z:number,mesh=false) {
  const offset=bankOffset(x,z);
  if(offset>=14) return 0;
  const d=Math.abs(z-(x< -1000 ? 522 : 526));
  const t=Math.min(1,Math.max(0,(d-23)/60));
  const edge=Math.max(0,Math.min(1,(offset-(mesh ? 10.8 : 5.1))/(mesh ? 3.2 : 3.4)));
  return (x< -1000 ? 2.2 : 1.9)*(1-t*t*(3-2*t))*(1-edge);
}

// Elevated Renmin West Rd bridge approach + arched Fuqi River Bridge (x in [-1170, -762]).
// Matches 0005-342..548 & 0010-000..007: steady climb from Market St above Longcheng Market
// and Kangming shops, peaking over Fuqi River (~9 m above water) and descending west.
export const FUQI_CORRIDOR_EAST = -762;
export const FUQI_CORRIDOR_WEST = -1170;

export function fuqiNorthWallZ(x: number): number {
  if (x <= -926) return edgeZ(x, true) - 3.35;
  if (x <= -896) return 509.7 + (509.9 - 509.7) * ((x + 926) / 30);
  if (x <= -886) return 509.9 + (507.55 - 509.9) * ((x + 896) / 10);
  return 507.55 + (508.25 - 507.55) * ((x + 886) / 124);
}

export function fuqiSouthWallZ(x: number): number {
  return edgeZ(x, false) + (x <= -926 ? 3.35 : 3.45);
}

function hermite(s: number, s0: number, y0: number, m0: number, s1: number, y1: number, m1: number): number {
  const L = s1 - s0;
  const t = (s - s0) / L;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * L * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * L * m1;
}

/** C1-continuous deck elevation along Renmin West Rd viaduct approach & Fuqi Bridge arch. */
export function fuqiDeckElevation(x: number, yEast: number, yWest: number): number {
  const s = -x;
  if (s <= 762) return yEast;
  if (s <= 818) return hermite(s, 762, yEast, 0.0, 818, -1.35, 0.026);
  if (s <= 926) return hermite(s, 818, -1.35, 0.026, 926, 1.05, 0.028);
  if (s <= 1016) return hermite(s, 926, 1.05, 0.028, 1016, 3.25, 0.0);
  if (s <= 1106) return hermite(s, 1016, 3.25, 0.0, 1106, 0.15, -0.026);
  if (s <= 1170) return hermite(s, 1106, 0.15, -0.026, 1170, yWest, 0.0);
  return yWest;
}
