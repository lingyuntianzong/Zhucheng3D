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
  return (x< -1000 ? 3.65 : 4.4)*(1-t*t*(3-2*t))*(1-edge);
}
