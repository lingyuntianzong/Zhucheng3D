import * as T from 'three';
import type { BuildingTuple } from '../../types/world';
import { terrainField } from '../../world/terrain';
import { laneZ } from '../../world/renminRoad';
import type { Kit } from './kit';

// World Imagery z18, south of the west landing. Independent outlines at the
// breaks between tiled roofs. The first row steps back around the two entrances.
// [x,z,length,depth,eave,roof colour]. Heights and details are illustrative.
const red=0xa64d35, clay=0xb36646, grey=0x555957;
const rows=[
  [-1291,562,37,14,16,grey],[-1225,570,59,13,14,red],[-1141,584,78,14,15,clay],
  [-1285,601,49,14,14,0x99705a],[-1225,606,58,14,15,red],[-1142,619,79,14,15,clay],
  [-1281,639,52,14,15,clay],[-1224,640,55,14,15,clay],[-1141,654,80,14,15,clay],
  [-1281,679,53,14,15,red],[-1225,681,54,14,15,clay],[-1144,687,79,14,15,red],
];
const yaw=-.032;
const sheds=[[-1219,557,56],[-1142,568,76]];
export const westHousing:BuildingTuple[]=[...rows,...sheds.map(([x,z,w])=>[x,z-w*yaw/2,w,8,3.22])].flatMap(([x,z,w,d,h])=>{
  const n=Math.ceil(w/36);
  return Array.from({length:n},(_,i):BuildingTuple=>{
    const u=(i+.5)*w/n-w/2;
    return [x+u*Math.cos(yaw),z-u*Math.sin(yaw),w/n,d,h,yaw,1];
  });
});

export function westLanding(k:Kit) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(const [i,[x,z,w,d,h,color]] of rows.entries()) {
    // One common datum per ridge. Extend the plinth below the DEM on both ends.
    const base=terrainField.getLandHeight(x,z);
    function part(tint:number,u:number,y:number,v:number,a:number,b:number,e:number,key='flat',tilt=0) {
      const px=x+c*u+s*v,pz=z-s*u+c*v;
      const q=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,0,'YXZ'));
      k.put(key,tint,[px,base+y-terrainField.getHeight(px,pz),pz],[a,b,e],q);
    }
    const plaster=[0xd5c3a9,0xd6d2bd,0xc9bca9][i%3];
    part(plaster,0,(h-3)/2,0,w,h+3,d,'box');
    part(0x8b8177,0,-.52,0,w+.17,3.4,d+.24);
    const rise=2.02;
    for(const side of [-1,1]) {
      const run=d/2+.55;
      part(color,0,h+rise/2,side*run/2,w+.75,.24,Math.hypot(run,rise)+.14,'trim',side*Math.atan2(rise,run));
      part(0xe8dec9,0,h-.11,side*(d/2+.18),w+.59,.22,.61);
      const bays=Math.round(w/3.66), pitch=w/bays;
      for(let j=0;j<bays;j++) {
        const u=(j+.5)*pitch-w/2, stair=side<0&&j%4===2;
        if(stair) {
          part(0xada89c,u,h/2,-d/2-.26,2.22,h,.68,'trim');
          part(0x484844,u,1.21,-d/2-.65,1.63,2.49,.17);
        }
        for(let r=0;r<5;r++){
          const y=(r+.55)*h/5;
          if(stair&&r===0)continue;
          part(0x485965,u,y,side*(d/2+(stair?.63:.06)),stair?.88:2.23,1.57,.16,(r+j+i)%6?'flat':'fuqi_lit_pane');
          if(side>0)part(0xeae1d0,u,y-.83,d/2+.11,2.44,.14,.39);
        }
        if(side<0 && j%3===1)part(0x85837b,u,h+1.79,-1.48,.55,1.48,.66);
      }
    }
    part(0x794436,0,h+rise,0,w+.87,.31,.31);
    for(let j=0;j<6;j++)part(plaster,0,h+rise*(j+.5)/6,0,w,rise/6+.02,d*(1-j/6));
  }

  // Low flat roofs on the north side of the red tile rows. Split at the alley.
  for(const [x,z,w] of sheds) {
    for(let u=0;u<w;u+=4) {
      const px=x-w/2+u+2, pz=z-u*yaw;
      k.box(0xb4a898,px,1.22,pz,4.02,3.7,8,'box',yaw);
      k.box(0x676860,px,3.13,pz,4.02,.17,8.34,'trim',yaw);
      k.box(0x74766e,px+.13,1.31,pz-4.04,3.48,2.66,.11,'flat',yaw);
    }

  }
  // Roadside belts, broken at the access lanes. Stay clear of the bridge
  // retaining walls and the two carriageways at the bottom of the ramp.
  for(const north of [true,false])for(let x=-1311;x< -1085;x+=6) {
    if(Math.abs(x+1168)<8||Math.abs(x+1190)<4)continue;
    if(north && x> -1240)continue;
    const z=laneZ(x,north)+(north?-13:13)+1.1*Math.sin(x);
    const h=6.2+k.rand()*4;
    k.shade(x,z,.03,7,4);
    k.rod(0x5a4d3d,[x,-.44,z],[x,.79*h,z],.18,'pole');
    k.put('fuqi_bush',0x526f38,[x,.23,z],[3.34,1.13,2.22],yaw);
    for(let j=0;j<6;j++) {
      const a=j*2.4;
      k.put('fuqi_twig',k.pick([0x44632d,0x587639,0x395d33]),[x+2*Math.cos(a),h*.78+k.rand()*1.33,z+2*Math.sin(a)],[6.9,6.6,1],a);
    }
  }
}
