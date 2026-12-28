import type { RoadFeature, MinimapData } from '../types/world';

// OSM polylines are separate one-way carriageways, not two parallel two-way roads.
// Keep one survey frame for the sidewalk, median, road paint and westbound route.
type Point = [number, number];
export const westbound: Point[] = [
  [1206.8,575.27],[407.63,543.18],[393.71,542.14],[253.62,536.66],[68.26,530.43],[-76.77,525.98],[-175.58,524.86],[-357.92,523.12],[-369.77,522.76],
  [-477.53,519.82],[-592.49,522.2],[-755.35,520.15],[-925.63,519.01],[-1105.96,513.38],[-1322.85,498.42],[-1393.74,495.25],
];
const eastbound: Point[] = [
  [1208.09,587.57],[407.17,557.63],[394.41,556.58],[71.06,541.86],[-76.93,538.25],[-250.88,536.09],[-359.48,535.35],[-371.38,535.41],
  [-480.73,532.72],[-591.93,534.87],[-752.67,535.64],[-935.09,535.27],[-1106.87,527.76],[-1326.49,511.38],[-1509.98,504.62],
];
export function laneZ(x:number, north=true) {
  const p=north?westbound:eastbound;
  let j=1;
  while(j<p.length-1 && x<p[j][0]) j++;
  const [x0,z0]=p[j-1], [x1,z1]=p[j];
  return z0+(z1-z0)*(x-x0)/(x1-x0);
}
export const medianZ=(x:number)=>(laneZ(x)+laneZ(x,false))*.5;
export const edgeZ=(x:number,north=true)=>laneZ(x,north)+(north?-1:1)*(x>-360?6.15:6);
export const onRenmin=(r:RoadFeature)=>r.name==='人民东路'||r.name==='人民西路';
export const underFuqi=(x:number,z:number)=>x>-1082&&x<-932&&Math.abs(z-medianZ(x))<19;

// Remove the gaps between the inner edges without laying a second surface on top of the asphalt.
export function medianBed() {
  const pts: Point[]=[];
  for(let x=-1170; x<=902; x+=2) pts.push([x,medianZ(x)]);
  return {pts,width:5.3};
}

// Stitch the east, central, bridge and west pieces in their original direction. Otherwise
// short bridge paths spawn no traffic and cars disappear at Heping St, then face oncoming cars.
export function trafficRoads(roads:MinimapData['roads']) {
  const rest=roads.slice();
  const lanes:Point[][]=[];
  for(const bridge of [[-925.63,519.01],[-1106.87,527.76]]) {
    const idx=rest.findIndex(r=>r.pts[0][0]===bridge[0]&&r.pts[0][1]===bridge[1]);
    if(idx<0) continue;
    const pts=rest.splice(idx,1)[0].pts.slice();
    const joins=(a:Point,b:Point)=>a[0]===b[0]&&a[1]===b[1];
    for(const prepend of [true,false]) {
      while(true) {
        const j=rest.findIndex(({pts:p,tier})=>tier==='secondary' && Math.abs(p[0][0]-p.at(-1)![0])>100 &&
          Math.abs(p[0][1]-p.at(-1)![1])<180 && (prepend?joins(p.at(-1)!,pts[0]):joins(pts.at(-1)!,p[0])));
        if(j<0) break;
        const next=rest.splice(j,1)[0].pts;
        if(prepend) pts.unshift(...next.slice(0,-1)); else pts.push(...next.slice(1));
      }
    }
    lanes.push(pts);
  }
  // Four paths meet at the two south stop lines. Follow the OSM direction on
  // each carriageway, not alternating directions on both sides of the street.
  for(const [x,z] of [[-371.38,535.41],[-359.48,535.35]]) {
    const along=({pts,tier}:typeof rest[number])=>tier==='secondary' && Math.abs(pts[0][1]-pts.at(-1)![1])>200;
    const inbound=rest.find(r=>along(r)&&r.pts.at(-1)![0]===x&&r.pts.at(-1)![1]===z);
    const outbound=rest.find(r=>along(r)&&r.pts[0][0]===x&&r.pts[0][1]===z);
    if(!inbound||!outbound) continue;
    lanes.push([...inbound.pts,...outbound.pts.slice(1)]);
    rest.splice(rest.indexOf(inbound),1);
    rest.splice(rest.indexOf(outbound),1);
  }
  return [...lanes.map(pts=>({tier:'secondary' as const,pts,oneWay:true})),...rest.map(r=>({...r,oneWay:false}))];
}
