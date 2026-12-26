import { curb } from './kit';
// Time in video, approximate X, distance north of curb, angle from west towards south, pitch.
// Not a GPS track: interpolate motion between identifiable features, including both camera pans.
const keys = [
  [0,-65,-.38,-4,7], [4,-72,-.18,-25,9], [8,-81,.03,-9,8], [11,-86,1.54,-4,8],
  [16,-92,2.51,-5,1], [20,-96,2.65,0,2], [22,-98,2.65,19,4], [24,-99.5,2.66,98,6],
  [26,-101.5,2.67,36,4], [29,-103.55,2.78,5,3], [34,-112.5,2.87,9,2],
  [40,-124,2.7,0,3], [46,-133.6,2.79,13,1], [49,-139,2.69,3,3], [52,-144,2.7,3,2],
  [53,-145,2.7,0,2], [54.7,-146.6,2.71,-164,5], [56,-148,2.69,-183,3], [59.7,-152,2.68,-178,3],
];
export const stops: [number,string][] = [[1,'门岗'],[16,'府前街口'],[24,'对街'],[29,'路名牌'],[34,'树荫道'],[46,'推行牌'],[59,'回望']];
export function sampleRoute(time:number) {
  const j=keys.findIndex(a=>a[0]>=time);
  const b=keys[j<0?keys.length-1:j], a=keys[Math.max(0,j-1)];
  const u=a===b?0:(time-a[0])/(b[0]-a[0]);
  const mix=(i:number,t=u)=>a[i]+(b[i]-a[i])*t;
  const x=mix(1),z=curb(x)-mix(2);
  return {x,z,yaw:mix(3,u*u*(3-2*u))*Math.PI/180,pitch:mix(4)*Math.PI/180};
}
