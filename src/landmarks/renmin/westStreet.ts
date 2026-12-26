import * as T from 'three';
import type { BuildingTuple } from '../../types/world';
import { edgeZ, medianZ } from '../../world/renminRoad';
import { terrainField } from '../../world/terrain';
import { Kit, iron, ivory } from './kit';
import { avenue, leafSpray } from './trees';
import { Face, Letters, type Block } from './frontage';
import { addFuqiRail } from './fuqiRail';

const pi=Math.PI;
const crossings=[[-365,12.6,'和平街'],[-592.2,5.3,'西关大街'],[-754,6.4,'市场街']] as const;
// All GIS side roads touching the bespoke strip, including the unnamed north spur.
function insideJunction(x:number,north:boolean,margin:number) {
  return (north&&Math.abs(x+175.58)<4.8+margin)||crossings.some(([mid,half])=>Math.abs(x-mid)<half+margin);
}
function clearVerge(x:number,z:number,north:boolean) {
  const isInsideAnyRoad=insideJunction(x,north,2.4)||(north?z>edgeZ(x)-.68:z<edgeZ(x,false)+.68);
  const isInsideAnyWater=terrainField.isInWaterBasin(x,z);
  const reserved=(north&&x>=-347&&x<=-333)||x<-900;
  return !isInsideAnyRoad&&!isInsideAnyWater&&!reserved;
}

function yLamp(k:Kit,x:number,z:number) {
  k.rod(ivory,[x,.1,z],[x,8.4,z],.091,'pole');
  k.rod(0x306951,[x,.11,z],[x,1.47,z],.155);
  for(const s of [-1,1]) {
    k.rod(ivory,[x,7.79,z],[x+s*.72,9.15,z],.068);
    k.rod(ivory,[x+s*.72,9.15,z],[x+s*2,9.65,z],.061);
    k.box(iron,x+s*2.16,9.64,z,1.02,.15,.39);
    k.box(ivory,x+s*2.16,9.55,z,.94,.071,.32,'lit');
  }
}
function scooter(k:Kit,l:Letters,x:number,z:number) {
  const f=new Face(k,l,x,z,-.3+k.rand()*.47);
  const color=k.pick([0xba4d3d,0xe9bc58,0xd5d0b9,0x394349,0x6da7a6,0x364b72]);
  for(const v of [-.55,.55]) {
    k.rod(0x313237,f.at(-.082,.39,v),f.at(.082,.39,v),.224);
    k.rod(0xa0a59d,f.at(-.094,.39,v),f.at(.094,.39,v),.116);
  }
  f.box(color,0,.61,-.31,.48,.43,.68,'box');f.box(0x313138,0,.87,-.29,.51,.156,.77);
  f.box(iron,0,.46,.24,.41,.088,.6); f.box(color,0,.77,.53,.46,.41,.195);
  k.rod(iron,f.at(0,.59,.56),f.at(0,1.26,.4),.063);
  f.box(iron,0,1.25,.4,.73,.067,.093); f.box(ivory,0,1.12,.52,.22,.145,.12);
  for(const s of [-1,1])k.rod(iron,f.at(s*.25,1.25,.42),f.at(s*.34,1.45,.48),.018);
  if(k.rand()>.42)f.box(color,0,1.05,-.69,.55,.41,.46);
}
function stall(k:Kit,l:Letters,x:number,z:number) {
  const f=new Face(k,l,x,z);
  f.box(0x9b473b,0,.72,0,1.94,1.08,.85,'box');f.box(ivory,0,1.29,0,2,.1,.93);
  for(let i=-2;i<=2;i++)f.box(i%2?0xd2873e:0xb85334,i*.38,1.48,0,.34,.29,.45);
  k.rod(iron,f.at(0,.2,-.45),f.at(0,2.9,-.45),.043);
  for(let i=0;i<12;i++) {
    const a=i*pi/6;
    k.put('trim',i%2?0xf3cd82:0xb7403c,f.at(Math.sin(a)*.75,2.61,-.45+Math.cos(a)*.75),[.81,.088,1.58],new T.Quaternion().setFromEuler(new T.Euler(.29,a,0,'YXZ')));
  }
}
function car(k:Kit,l:Letters,x:number,z:number,proxies:BuildingTuple[]) {
  proxies.push([x,z,1.83,4.4,1.7,-.24,1]);
  const f=new Face(k,l,x,z,-.24), paint=k.pick([ivory,0xe2e0d6,0x454959,0x232b32,0x9f9e98,0xae3937]);
  f.box(paint,0,.81,0,1.83,.69,4.4,'box'); f.box(0x364655,0,1.35,-.17,1.69,.6,2.63,'box');
  f.box(paint,0,1.66,-.19,1.72,.094,2.44);
  for(const s of [-1,1]) {
    f.box(paint,s*.832,1.3,-.21,.063,.63,.12);
    f.box(ivory,s*.62,.86,2.22,.42,.155,.06);f.box(0xaa3229,s*.63,.87,-2.22,.46,.16,.06);
    for(const v of [-1.37,1.37]) {
      k.rod(0x292d31,f.at(s*.67,.49,v),f.at(s*.977,.49,v),.33);
      k.rod(0xa2a8aa,f.at(s*.97,.49,v),f.at(s*.99,.49,v),.19);
    }
  }
  for(const side of [-1,1]) {
    f.box(0x24519c,0,.75,side*2.21,.46,.16,.04);
    f.box(0x25282a,0,.557,side*2.215,1.42,.147,.048);
    f.box(paint,side*.955,1.21,.84,.21,.103,.18);
    f.box(paint,side*.857,1.035,-.14,.049,.086,2.59);
    for(const z of [-1.43,1.1])f.box(paint,side*.846,1.35,z,.073,.62,.109);
    for(const z of [-.94,.23])f.box(0xc4c3ba,side*.922,.987,z,.029,.052,.19);
  }
}
function crossing(k:Kit,l:Letters,x:number,half:number,street:string) {
  const z=medianZ(x);
  for(const s of [-1,1]) {
    const px=x+s*(half+4.4), pz=edgeZ(px,s<0)+s*1.29;
    // The crossing sits beyond the small GIS intersection patches. Carry the
    // asphalt under all stripes so neither the cycle line nor a curb cuts them.
    k.box(0x3f4955,px,.039,medianZ(px),5.3,.007,24.25,'flat');
    k.box(0x3f4955,x,.039,z+s*16,2*half+.6,.007,5.2,'flat');
    for(let i=0;i<22;i++)k.box(ivory,px,.048,medianZ(px)+(i-10.5)*1.12,4.7,.006,.52,'flat');
    for(let i=-Math.floor(half)+1;i<half;i++) k.box(ivory,x+i,.048,z+s*16,.49,.006,4.55,'flat');
    k.box(ivory,px+s*3.68,.048,z-s*6,.39,.006,11.97,'flat');
    k.rod(0xa7abad,[px,.1,pz],[px,7,pz],.15,'pole');
    k.rod(0xbabfbd,[px,6.85,pz],[px,6.85,z+s*7.8],.12);
    const f=new Face(k,l,px,z+s*6.58,-s*pi/2);
    f.box(0x252b2e,0,6.4,0,2.36,.82,.32);
    for(let i=-1;i<=1;i++)k.rod(i===1?0x39bc6c:0x343839,f.at(i*.72,6.4,.16),f.at(i*.72,6.4,.226),.26,i===1?'signal':'rod');
    const sign=new Face(k,l,px,pz,-s*pi/2);
    sign.text(0,3.23,.22,3.33,.81,street,0x1e558a);
    sign.box(iron,0,1.6,0,1.37,2.39,.25,'box');sign.text(0,1.6,.17,1.23,2.16,'诸 城\n'+(x===-754?'人民西路':'人民东路'),0xdcd6bd,0x43433e);
  }
}

export function westStreet(k:Kit,l:Letters,blocks:Block[],west:number,east:number,proxies:BuildingTuple[]) {
  leafSpray(k);
  k.define('signal',new T.CylinderGeometry(1,1,1,10),new T.MeshBasicMaterial(),false);
  for(const [x,h,title] of crossings) if(x>=west&&x<east)crossing(k,l,x,h,title);
  // Merge consecutive 2 m bays, never bridging a pedestrian crossing.
  const fenceAt=(x:number)=>x< -171&&!insideJunction(x,true,9);
  for(let i=west;i<east;) {
    if(!fenceAt(i+1)) { i+=2; continue; }
    const a=i;
    while(i<east && i-a<12 && fenceAt(i+1)) i+=2;
    const dz=medianZ(i)-medianZ(a);
    proxies.push([(a+i)/2,(medianZ(a)+medianZ(i))/2,Math.hypot(i-a,dz)+.04,.17,1.08,-Math.atan2(dz,i-a),1]);
  }
  for(let i=west;i<east;i+=2) {
    const x=i+1, z=medianZ(x), yaw=-Math.atan2(medianZ(x+1)-medianZ(x-1),2);
    if(fenceAt(x)) {
      const f=new Face(k,l,x,z,yaw);
      f.box(0x787f7d,-1,.128,0,.33,.21,.37,'box');
      f.box(ivory,-1,.67,0,.104,1.06,.117,'box');
      f.box(ivory,0,.646,0,2.02,.046,.056,'box');
      f.box(0x3877a4,-1,1.2,0,.14,.09,.145);
      for(const y of [.27,1.05])f.box(ivory,0,y,0,2.02,.067,.069);
      for(let j=0;j<9;j++)f.box(ivory,(j-4)*.2,.67,0,.038,.73,.039,'flat');
    }
    for(const north of [true,false]) {
      if((!north&&x>-235)||insideJunction(x,north,1))continue;
      const s=north?-1:1, curb=edgeZ(x,north);
      const block=blocks.find(b=>(!b.south)===north&&x>=b.west-1&&x<=b.east+1);
      const depth=block?Math.abs(block.front-curb):north&&x<-760?15:7;
      const a=-Math.atan2(edgeZ(x+1,north)-edgeZ(x-1,north),2);
      const approach=north&&x<-763, hedge=approach&&x>-893;
      const blind=hedge?4.15:approach?1.62:3.05;
      k.box(0xbbb6ad,x,.019,curb+s*depth/2,2.035,.283,depth+.025,'box',a);
      k.box(0xd9d6cb,x,.086,curb+s*.09,1.98,.171,.192,'flat',a);
      // Large paving slabs between the rail and the market entrance.
      if(hedge&&depth>6) {
        k.box(0x928a80,x,.165,curb-(depth+6)/2,.025,.012,depth-6,'flat',a);
        for(let j=7;j<depth;j++)k.box(0x9c9489,x,.165,curb-j,2.01,.012,.022,'flat',a);
      }
      const walk=Math.min(depth,hedge?6:approach?3.14:5.58);
      for(let j=0;j<4;j++) {
        const u=x+(j-1.5)*.5;
        k.box(0x97948f,u,.165,edgeZ(u,north)+s*walk/2,.014,.009,walk,'flat',a);
      }
      for(let j=.5;j<walk;j+=.5)k.box(0xa7a49d,x,.167,curb+s*j,2,.009,.014,'flat',a);
      for(let j=-2;j<=2;j++)k.box(0xcdb48b,x,.177,curb+s*blind+j*.082,1.987,.027,.046,'flat',a);
      if(hedge&&!(x<-804&&x>-816)) {
        k.box(0x545a3e,x,.33,curb-1.26,2.01,.39,2.32,'box',a);
        k.box(0x506937,x,.65,curb-1.26,2.01,.59,2.24,'box',a);
        for(let j=0;j<8;j++)k.box(k.pick([0x6e8a47,0x748742,0x60773b]),x+(j%4-1.5)*.5,.93+k.rand()*.07,curb-1.25+(j<4?-.56:.56),.52,.115,1.13,'flat',a);
      }
      const tz=curb+s*1.14;
      if(!clearVerge(x,tz,north)||insideJunction(x,north,9))continue;
      if((i+960)%32===0)yLamp(k,x,tz);
      else if((i+960)%8===0&&(!hedge||i%24===0)) {
        k.box(0x514a3e,x,.17,tz,1.44,.032,1.42,'flat');
        avenue(k,x,tz,(hedge?.64:.99)+k.rand()*.26,true);
      }
    }
  }
  if(west===-926) {
    addFuqiRail(k,[[-926,509.9],[-896,510.07],[-886,507.55],[-819,507.98]],.164,true);
    addFuqiRail(k,[[-804,508.08],[-768,508.3]]);
    const s=new Face(k,l,-883,508.4,pi/2);
    s.box(iron,0,1.62,0,.078,3.1,.078,'box');s.text(0,2.59,.09,1.26,1.09,'非机动车\n下车推行',0xeeeeea,0x245899);
  }
  // Leave a continuous tactile strip and a 2.6 m front aisle at Xiaomi.
  // Angled parking in the apron is offset from the four door axes.
  if(west===-762) {
    for(const split of [-615.75,-627.5,-639.25]) {
      for(const dx of [-1.52,1.52])car(k,l,split+dx,508.38,proxies);
      if(clearVerge(split,505.8,true))avenue(k,split,505.8,.91,true);
    }
    for(let i=0;i<3;i++) {
      const px=-615.75-i*11.75;
      for(const s of [-1,1])k.box(0xe5e1ce,px+s*3.1,.174,508.36,.082,.015,4.98,'flat',-.24);
    }
  }
  if(west===-582) {
    for(let i=0;i<33;i++) {
      const x=-468-i*3.04;
      if(i%7!==3)car(k,l,x,500,proxies);
      if(i%5!==2)car(k,l,x,edgeZ(x)-5.82,proxies);
    }
    for(const x of [-460,-511,-570])stall(k,l,x,504.6);
  }
  for(const [cx,n] of [[-306,6],[-324,8],[-393,9],[-421,12],[-441,6],[-614,7],[-645,7],[-678,10],[-708,6],[-729,7]]) {
    if(cx<west||cx>=east)continue;
    for(let j=0;j<n;j++) {
      const x=cx-.96*j;
      scooter(k,l,x,edgeZ(x)-1.48-(j%3)*.15);
    }
  }
}
