import * as T from 'three';
import { terrainField } from '../../world/terrain';
import type { BuildingTuple } from '../../types/world';
import { Face, type Letters } from './frontage';
import { Kit } from './kit';

// Esri World Imagery, z18. North-up roof extents rounded in the Renmin
// metre frame. Keep the passages between roof groups. Storeys, cladding,
// windows and roof pitches are estimates. No tenant inferred from a roof.
type Roof = [x:number,z:number,w:number,d:number,h:number,yaw:number,color:number,bays:number];
const blue=0x315792, pale=0x7398b1, zinc=0x747c79, red=0x944c36;
const roofs:Roof[]=[
  // Behind the market street frontage. Four wings around a clear central light well.
  [-801,409,44,12,10.8,0,zinc,0],
  [-816.5,431,13,32,10.8,0,zinc,0],
  [-785.5,431,13,32,10.8,0,zinc,0],
  [-801,453,44,12,10.8,0,zinc,0],
  // Separate spans and fire aisles between the river and Shichang Street.
  [-865,425,50,66,8.5,-.042,zinc,3],
  [-852,337,48,94,10,-.064,blue,3],
  [-807,345,29,68,8.3,-.07,pale,2],
  [-775,346,23,67,8.1,-.07,zinc,2],
  [-896,331,13,87,7.4,-.078,zinc,1],
  [-901,404,12,45,8.4,-.08,zinc,1],
  [-905,445,15,13,8.8,-.04,red,1],
  [-868,265,53,12,7.1,-.042,zinc,1],
  [-845,216,61,53,8.6,-.08,pale,4],
  [-841,152,59,49,8.1,-.08,pale,4],
  [-776,157,49,51,8.4,-.08,zinc,3],
  [-781,95,45,39,8.2,-.08,zinc,3],
  [-828,35,48,99,7.9,-.08,0x80594a,4],
  [-863,81,10,59,6.3,-.08,blue,1],
  // Heping north return (Z18). Leave the shared OSM apartment wall and
  // the forecourt east of Heping clear. The small east roofs are unlabelled.
  [-330.6,459.5,14,25,10.3,.09,0x495354,0],
  [-302,434,40,31,10.7,.025,0xa96d5f,0],
  [-287,462.5,10,20,7.4,.02,0x99443b,1],
  [-258,460,42,9,7.3,.02,blue,2],
  [-316.5,371,14,30,10.5,.075,0xbbaa9a,0],
  [-308,299,21,19,10.6,.04,zinc,0],
];
export const marketMasks=roofs.flatMap(([x,z,w,d,,yaw])=>{
  const nx=Math.ceil(w/18),nz=Math.ceil(d/18);
  return Array.from({length:nx*nz},(_,i)=>{
    const u=((i%nx+.5)/nx-.5)*w, v=((Math.floor(i/nx)+.5)/nz-.5)*d;
    return {x:x+u*Math.cos(yaw)+v*Math.sin(yaw),z:z-u*Math.sin(yaw)+v*Math.cos(yaw),radius:Math.hypot(w/nx,d/nz)*.52};
  });
});

export function marketBacks(k:Kit,l:Letters,vehicles:BuildingTuple[]) {
  for(const [index,[x,z,w,d,h,yaw,roof,bays]] of roofs.entries()) {
    // A level ridge. Bury the bottom below the lowest sampled ground, even on the bank.
    const f=new Face(k,l,x,z,yaw);
    let bottom=-.6;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const [px,,pz]=f.at(i*w/4,0,j*d/4);
      bottom=Math.min(bottom,terrainField.getLandHeight(px,pz)-f.base-.5);
    }
    const plaster=bays?index%2?0xb4b3a8:0xcbc6b8:0xd3c3a3;
    f.box(plaster,0,(bottom+h)/2,0,w,h-bottom,d,'box');
    const spans=Math.ceil(d/40);
    for(let i=0;i<spans;i++) {
      const [px,,pz]=f.at(0,0,((i+.5)/spans-.5)*d);
      vehicles.push([px,pz,w,d/spans,h,yaw,1]);
    }
    if(!bays) {
      f.box(roof,0,h+.16,0,w+.27,.33,d+.28);
      f.box(0xbab49f,0,h+.43,0,w-.78,.33,d-.78);
    } else if(roof===red) {
      // 0010 seen above the east bank. The small reddish roof is visible
      // on the aerial grid, its hip angle and eave overhang are estimates.
      const a=w/2+.69, b=d/2+.69, r=a-b+1, y=h+2.24;
      const hip=new T.BufferGeometry();
      hip.setAttribute('position',new T.Float32BufferAttribute([
        -a,h,b, a,h,b, a,h,-b, -a,h,-b, -r,y,0, r,y,0,
      ],3));
      hip.setIndex([0,1,5,0,5,4,1,2,5,2,3,4,2,4,5,3,0,4]);
      hip.computeVertexNormals();
      k.define('bank_hip',hip,new T.MeshStandardMaterial({flatShading:true,roughness:.84}));
      k.put('bank_hip',roof,f.at(0,0,0),[1,1,1],yaw);
      f.box(0x71524a,0,h-.12,0,2*a,.24,2*b);
      for(const i of [-1,1])for(const j of [-1,1])
        k.rod(0x683e31,f.at(i*a,h,j*b),f.at(i*r,y,0),.108);
      f.box(0x74402c,0,y,0,r*2,.21,.24);
    } else {
      const span=w/bays, rise=Math.min(1.67,span*.087);
      for(let j=0;j<bays;j++)for(const side of [-1,1]) {
        const u=(j+.5)*span-w/2+side*span/4;
        const q=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,-side*Math.atan2(2*rise,span),'YXZ'));
        k.put('trim',roof,f.at(u,h+rise/2,0),[Math.hypot(span/2,rise)+.32,.23,d+.73],q);
        if(side===1)f.box(0x9ca6a9,u-side*span/4,h+rise+.065,0,.29,.21,d+.73);
        if(index<10)for(let v=-d/2+6;v<d/2-1;v+=11)
          k.put('flat',roof===blue?0x7296be:0x9ca8aa,f.at(u,h+rise/2+.114,v),[span*.29,.055,1.06],q);
      }
      // Seal the exposed gables with stepped infill, inset under the eave.
      for(let j=0;j<bays;j++)for(let r=0;r<6;r++)
        f.box(plaster,(j+.5)*span-w/2,h+rise*(r+.45)/6,0,span*(1-r/6),rise/6+.02,d-.12);
    }
    for(let side=0;side<4;side++) {
      const a=yaw+side*Math.PI/2, width=side%2?d:w, v=(side%2?w:d)/2;
      const wall=new Face(k,l,x,z,a,f.base);
      const n=Math.max(2,Math.round(width/(bays?5.5:3.8))), bay=width/n;
      wall.box(0x777570,0,.32,v,width,.72,.21);
      wall.box(0xe1ddcd,0,h-.29,v,width,.34,.49);
      for(let i=0;i<n;i++){
        const u=(i+.5)*bay-width/2;
        wall.box(0xb1ae9e,u-bay/2+.12,h*.5,v,.26,h,.29);
        if(bays) {
          wall.box(0x536265,u,h-1.64,v,bay-.56,1.28,.14,'glass');
          wall.box(0xe0dbcc,u,h-1.64,v+.09,.092,1.32,.081);
          if(side%2===0||i%3===1) {
            wall.box(0x676e6c,u,1.97,v+.04,bay-.79,3.91,.16);
            wall.box(0x555757,u,3.91,v+.23,bay-.48,.28,.62);
          }
        } else {
          for(let j=0;j<2;j++)wall.window(u,5.35+j*3.21,v+.12,bay*.73,1.85);
          wall.box(0x354c53,u,1.96,v,bay-.25,3.55,.2,'glass');
          wall.box(0x97644c,u,3.88,v+.14,bay,.79,.54);
        }
      }
    }
  }
}
