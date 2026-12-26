import * as T from 'three';
import type { BuildingPolyFeature, BuildingTuple } from '../types/world';
import { terrainField } from './terrain';

const box = new T.BoxGeometry();
const metal = new T.MeshStandardMaterial({ roughness: .65, metalness: .22 });

// w1559015236: bicycle_parking=shed, covered=yes. Only the footprint and use
// are mapped. Two shallow spans, pier spacing and eave clearance are inferred.
export function bicycleShelter(b: BuildingPolyFeature) {
  const [a, c, d] = b.pts;
  const width = Math.hypot(c[0]-a[0], c[1]-a[1]);
  const depth = Math.hypot(d[0]-c[0], d[1]-c[1]);
  const yaw = Math.atan2(a[1]-c[1], c[0]-a[0]);
  const cx = (a[0]+d[0])/2, cz = (a[1]+d[1])/2;
  const eave = Math.max(...b.pts.map(([x,z]) => terrainField.getHeight(x,z))) + 2.9;
  const parts: [T.Matrix4, number][] = [];
  const columns: BuildingTuple[] = [];
  const part = (color:number, u:number, y:number, v:number, w:number, h:number, len:number, slope=0) => {
    const m = new T.Matrix4().makeRotationZ(slope).scale(new T.Vector3(w,h,len));
    m.setPosition(u,y,v);
    parts.push([m,color]);
  };
  const steel = 0x536470, edge = 0xb7c4c7;
  const run = width/4, rise = .67, pitch = Math.atan2(rise,run);
  const supportWidth = width-.94;
  for (let i=-2;i<=2;i++) {
    const u = supportWidth*i/4;
    part(steel,u,eave-.18,0,.16,.2,depth-.3);
    for (let j=-4;j<=4;j++) {
      const v = (depth-1.1)*j/8;
      const x = cx+u*Math.cos(yaw)+v*Math.sin(yaw), z = cz-u*Math.sin(yaw)+v*Math.cos(yaw);
      const ground = terrainField.getHeight(x,z), h = eave-ground;
      part(steel,u,ground+h/2,v,.18,h,.18);
      part(0x939592,u,ground+.06,v,.38,.54,.38);
      part(edge,u,ground+.37,v,.26,.08,.26);
      columns.push([x,z,.38,.38,h,yaw,b.s]);
    }
  }
  for (let j=-4;j<=4;j++) part(steel,0,eave-.08,(depth-1.1)*j/8,width-.35,.16,.14);
  for (let i=0;i<4;i++) {
    const sign=i%2 ? -1 : 1, u=(i-1.5)*run;
    const span=Math.hypot(run,rise);
    part(0x72919f,u,eave+rise/2+.06,0,span,.12,depth,sign*pitch);
    for (const end of [-1,1]) part(edge,u,eave+rise/2,end*depth/2,span,.24,.08,sign*pitch);
    for (let k=1;k<10;k++) {
      const f=k/10-.5;
      part(edge,u+run*f,eave+rise*(.5+sign*f)+.14,0,.044,.05,depth,sign*pitch);
    }
    for (let j=-4;j<=4;j++) part(steel,u,eave+rise/2-.07,(depth-1.1)*j/8,span,.14,.11,sign*pitch);
  }
  for (let i=-2;i<=2;i++) part(edge,i*run,eave+(i%2 ? rise+.13 : .04),0,.19,.14,depth+.1);
  const mesh = new T.InstancedMesh(box,metal,parts.length);
  mesh.name='osm_bicycle_shelter';
  mesh.position.set(cx,0,cz);
  mesh.rotation.y=yaw;
  mesh.castShadow=mesh.receiveShadow=true;
  parts.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(color));});
  return {mesh,columns};
}
