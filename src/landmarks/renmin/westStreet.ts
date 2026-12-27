import * as T from 'three';
import type { BuildingTuple } from '../../types/world';
import { edgeZ, medianZ } from '../../world/renminRoad';
import { fuqiNorthWallZ, fuqiSouthWallZ } from '../../world/fuqiPassage';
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
  const reserved=(north&&x>=-347&&x<=-333)||(north&&x>=-394&&x<=-381)||x<-900;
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
  f.box(0x9b473b,0,.72,0,1.84,1.04,.82,'box');f.box(ivory,0,1.26,0,1.92,.09,.88);
  for(let i=-2;i<=2;i++)f.box(i%2?0xd2873e:0xb85334,i*.36,1.44,0,.32,.26,.42);
  k.rod(iron,f.at(0,.2,-.42),f.at(0,2.85,-.42),.04);
  for(let i=0;i<12;i++) {
    const a=i*pi/6;
    k.put('trim',i%2?0xf3cd82:0xb7403c,f.at(Math.sin(a)*.72,2.56,-.42+Math.cos(a)*.72),[.78,.082,1.52],new T.Quaternion().setFromEuler(new T.Euler(.29,a,0,'YXZ')));
  }
}
function car(k:Kit,l:Letters,x:number,z:number,proxies:BuildingTuple[],yaw=-.38) {
  proxies.push([x,z,1.83,4.35,1.55,yaw,1]);
  const f=new Face(k,l,x,z,yaw);
  const paint=k.pick([0xeeece6,0xdad9d2,0x3c434f,0x242a32,0x8b929a,0xa93635,0x2c4b74]);
  // Lower body with tapered hood/trunk profile instead of a raw flat brick
  f.box(paint,0,.64,0,1.82,.56,4.28,'box');
  f.box(paint,0,.94,.95,1.76,.22,1.35);
  f.box(paint,0,.95,-1.52,1.74,.20,.92);
  // Sloped greenhouse cabin
  f.box(0x2d3d4b,0,1.24,-.22,1.58,.52,2.15,'box');
  f.box(paint,0,1.51,-.26,1.54,.08,1.78);
  const wf=new T.Quaternion().setFromEuler(new T.Euler(-.56,yaw,0,'YXZ'));
  const wr=new T.Quaternion().setFromEuler(new T.Euler(.52,yaw,0,'YXZ'));
  k.put('glass',0x334756,f.at(0,1.24,.92),[1.52,.66,.07],wf);
  k.put('glass',0x2c3e4d,f.at(0,1.25,-1.35),[1.50,.60,.07],wr);
  for(const s of [-1,1]) {
    f.box(paint,s*.78,1.24,-.24,.06,.50,.11);
    f.box(ivory,s*.61,.74,2.16,.40,.14,.06);
    f.box(0xaa3229,s*.62,.76,-2.16,.44,.15,.06);
    for(const v of [-1.34,1.34]) {
      k.rod(0x24272b,f.at(s*.72,.35,v),f.at(s*.95,.35,v),.33);
      k.rod(0xaab0b2,f.at(s*.94,.35,v),f.at(s*.965,.35,v),.19);
    }
    f.box(paint,s*.95,1.06,.62,.18,.09,.15);
  }
  for(const side of [-1,1]) {
    f.box(0x24519c,0,.62,side*2.15,.44,.14,.04);
    f.box(0x25282a,0,.44,side*2.155,1.42,.13,.048);
  }
}
function crossing(k:Kit,l:Letters,x:number,half:number,street:string) {
  const z=medianZ(x);
  for(const s of [-1,1]) {
    const px=x+s*(half+4.4), pz=edgeZ(px,s<0)+s*1.05;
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
    // Compact curb-edge street-name lightbox tucked beside the pole, clear of the footpath (0005-048/192/318).
    const lbX=px+s*2.35, lbZ=edgeZ(lbX,s<0)+s*.78;
    const sign=new Face(k,l,lbX,lbZ,s<0?0:pi);
    sign.box(0xc4c4be,0,1.25,0,1.02,1.92,.18,'box');
    sign.box(iron,0,.22,0,1.1,.2,.26);
    sign.text(0,2.42,.11,1.52,.42,street,0x1e558a);
    sign.text(0,1.28,.11,.90,1.62,'诸 城\n'+(x===-754?'人民西路':'人民东路'),0xdcd6bd,0x3d3d39);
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
    const elevatedRamp=x<=-762&&x>=-926;
    if(elevatedRamp) {
      // Solid viaduct embankment fill & north/south retaining walls below the rising Fuqi approach!
      const nz=fuqiNorthWallZ(x), sz=fuqiSouthWallZ(x), mz=(nz+sz)*.5;
      const deckY=terrainField.getHeight(x,mz);
      const landN=terrainField.getLandHeight(x,nz), landS=terrainField.getLandHeight(x,sz);
      const drop=deckY-Math.min(landN,landS);
      const dh=terrainField.getHeight(x+1,mz)-terrainField.getHeight(x-1,mz);
      const qDeck=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,Math.atan2(dh,2),'YXZ'));
      if(drop>.06) {
        // Keep fill top cleanly -0.12 m below the GIS asphalt so dark road lanes & markings remain crisp!
        k.put('box',0x8d8b84,[x,-drop*.5-.36,mz],[2.06,drop+.48,sz-nz+.04],qDeck);
        for(const [wz,landW] of [[nz+.14,landN],[sz-.14,landS]] as [number,number][]) {
          const hWall=Math.max(.36,terrainField.getHeight(x,wz)-landW+.42);
          k.put('box',0xb4b0a6,[x,-hWall*.5+.09,wz],[2.04,hWall,.40],qDeck);
          if(i%4===0) k.put('flat',0x8d8980,[x,-hWall*.5+.09,wz+(wz<mz?-.21:.21)],[.05,hWall-.12,.04],qDeck);
        }
      }
    }
    for(const north of [true,false]) {
      if((!north&&x>-235)||insideJunction(x,north,1))continue;
      const s=north?-1:1, curb=edgeZ(x,north);
      const block=blocks.find(b=>(!b.south)===north&&x>=b.west-1&&x<=b.east+1);
      const a=-Math.atan2(edgeZ(x+1,north)-edgeZ(x-1,north),2);

      if(elevatedRamp) {
        // Two-level split: (1) pitched upper elevated walkway inside the balustrade,
        // and (2) lower natural-ground market service street outside the retaining wall.
        const wallZ=north?fuqiNorthWallZ(x):fuqiSouthWallZ(x);
        const upDepth=Math.max(2.6,Math.abs(wallZ-curb));
        const upMidZ=curb+s*upDepth*.5;
        const dh=terrainField.getHeight(x+1,upMidZ)-terrainField.getHeight(x-1,upMidZ);
        const qRamp=new T.Quaternion().setFromEuler(new T.Euler(0,a,Math.atan2(dh,2),'YXZ'));
        const hedge=north&&x>-893&&x<-765;
        const blind=hedge?Math.min(upDepth-.9,3.85):1.62;
        k.put('box',0xbbb6ad,[x,.019,upMidZ],[2.05,.283,upDepth+.06],qRamp);
        k.put('flat',0xd9d6cb,[x,.086,curb+s*.09],[2.02,.171,.192],qRamp);
        for(let j=0;j<4;j++) {
          const u=x+(j-1.5)*.5;
          k.put('flat',0x97948f,[u,.165,edgeZ(u,north)+s*upDepth*.5],[.014,.009,upDepth],qRamp);
        }
        for(let j=.5;j<upDepth;j+=.5) k.put('flat',0xa7a49d,[x,.167,curb+s*j],[2.02,.009,.014],qRamp);
        for(let j=-2;j<=2;j++) k.put('flat',0xcdb48b,[x,.177,curb+s*blind+j*.082],[2.0,.027,.046],qRamp);
        if(hedge) {
          // Smoothly pitched grass verge & layered soft trimmed boxwood hedge (0005-366..426)
          k.put('box',0x54673c,[x,.24,curb-1.15],[2.04,.22,2.15],qRamp);
          k.put('trim',0x42612d,[x,.45,curb-1.15],[2.04,.30,1.88],qRamp);
          k.put('trim',0x4d7034,[x,.63,curb-1.15],[2.02,.18,1.52],qRamp);
        }
        // Lower-level paved market lane & shop apron down at natural ground height!
        if(block) {
          const lowStart=wallZ+s*.36;
          const lowDepth=Math.abs(block.front-lowStart);
          if(lowDepth>.8) {
            const lowZ=(lowStart+block.front)*.5;
            const lowDy=terrainField.getLandHeight(x,lowZ)-terrainField.getHeight(x,lowZ);
            k.box(0xaba79f,x,lowDy+.02,lowZ,2.04,.24,lowDepth+.1,'box',a);
          }
        }
        const tz=curb+s*1.12;
        if(clearVerge(x,tz,north)&&!insideJunction(x,north,9)) {
          if((i+960)%32===0) yLamp(k,x,tz);
          else if(north&&hedge&&i%24===0) {
            k.put('flat',0x514a3e,[x,.17,tz],[1.36,.032,1.34],qRamp);
            avenue(k,x,tz,.72+k.rand()*.24,true);
          }
        }
        continue;
      }

      const depth=block?Math.abs(block.front-curb):7;
      const shunbangApron=north&&x>=-576&&x<=-456;
      const walk=shunbangApron?3.8:Math.min(depth,5.58);
      if(shunbangApron) {
        // 0005-090..150: dark-asphalt Shunbang parking plaza + tiled curb walk strip
        k.box(0xbbb6ad,x,.019,curb-walk*.5,2.035,.283,walk+.04,'box',a);
        const apDepth=Math.max(1,depth-walk);
        k.box(0x4b5159,x,.015,curb-walk-apDepth*.5,2.04,.275,apDepth+.06,'box',a);
      } else {
        k.box(0xbbb6ad,x,.019,curb+s*depth/2,2.035,.283,depth+.025,'box',a);
      }
      k.box(0xd9d6cb,x,.086,curb+s*.09,1.98,.171,.192,'flat',a);
      for(let j=0;j<4;j++) {
        const u=x+(j-1.5)*.5;
        k.box(0x97948f,u,.165,edgeZ(u,north)+s*walk/2,.014,.009,walk,'flat',a);
      }
      for(let j=.5;j<walk;j+=.5)k.box(0xa7a49d,x,.167,curb+s*j,2,.009,.014,'flat',a);
      for(let j=-2;j<=2;j++)k.box(0xcdb48b,x,.177,curb+s*3.05+j*.082,1.987,.027,.046,'flat',a);
      const tz=curb+s*1.14;
      if(!clearVerge(x,tz,north)||insideJunction(x,north,9))continue;
      if((i+960)%32===0)yLamp(k,x,tz);
      else if((i+960)%8===0) {
        k.box(0x514a3e,x,.17,tz,1.44,.032,1.42,'flat');
        avenue(k,x,tz,.99+k.rand()*.26,true);
      }
    }
  }
  if(west===-926) {
    // Continuous north & south carved white stone balustrades along the elevated approach (0005-360..477).
    const northPath:[number,number][]=[[-926,509.7],[-896,509.9],[-886,507.55],[-768,508.25]];
    const southPath:[number,number][]=[[-926,fuqiSouthWallZ(-926)-.28],[-768,fuqiSouthWallZ(-768)-.28]];
    addFuqiRail(k,northPath,.164,true);
    addFuqiRail(k,southPath,.164,true);
    // Vehicle collision boxes along both elevated approach balustrades
    for(const path of [northPath,southPath]) {
      for(let n=1;n<path.length;n++) {
        const [x0,z0]=path[n-1],[x1,z1]=path[n], segs=Math.max(1,Math.ceil(Math.hypot(x1-x0,z1-z0)/16));
        for(let j=0;j<segs;j++) {
          const ax=x0+(x1-x0)*j/segs, az=z0+(z1-z0)*j/segs;
          const bx=x0+(x1-x0)*(j+1)/segs, bz=z0+(z1-z0)*(j+1)/segs;
          proxies.push([(ax+bx)/2,(az+bz)/2,Math.hypot(bx-ax,bz-az)+.05,.25,1.24,-Math.atan2(bz-az,bx-ax),1]);
        }
      }
    }
    const s=new Face(k,l,-883,508.4,pi/2);
    s.box(iron,0,1.62,0,.078,3.1,.078,'box');s.text(0,2.59,.09,1.26,1.09,'非机动车\n下车推行',0xeeeeea,0x245899);
    // East lower-level access apron connecting Market Street cleanly into the lower market aisle
    const entryDy=terrainField.getLandHeight(-763,503)-terrainField.getHeight(-763,503);
    k.box(0xb4b0a7,-763,entryDy+.02,503,6.4,.26,10.2,'box');
  }
  if(west===-582) {
    // 0005-087..090: yellow/red striped safety bollards at the east entrance to Shunbang's asphalt plaza
    for(let j=0;j<6;j++) {
      const bz=504.8+j*1.48;
      k.rod(0xd99b26,[-456.4,.14,bz],[-456.4,.96,bz],.13,'pole');
      k.rod(0xc9352b,[-456.4,.62,bz],[-456.4,.76,bz],.136);
      k.rod(0xeee8da,[-456.4,.76,bz],[-456.4,.84,bz],.136);
    }
    // Painted parking bay lines & round cast-iron manholes on Shunbang asphalt apron (0005-108..150)
    for(let x=-470;x>=-568;x-=3.2) {
      k.box(0xd8dfe4,x,.16,499.6,.07,.012,4.4,'flat',-.35);
      k.box(0xd8dfe4,x,.16,edgeZ(x)-5.8,.07,.012,4.4,'flat',-.35);
    }
    for(const mx of [-486,-518,-548,-562]) {
      k.rod(0x3f4346,[mx,.155,504.5],[mx,.17,504.5],.42);
      k.rod(0x55595d,[mx,.17,504.5],[mx,.174,504.5],.34);
    }
    // Two neatly angled parking rows leaving a wide open central aisle (0005-108..150)
    for(let i=0;i<30;i++) {
      const x=-472-i*3.2;
      if(i%6!==2)car(k,l,x,499.7,proxies,-.35);
      if(i%5!==1)car(k,l,x,edgeZ(x)-5.9,proxies,-.35);
    }
    // Curbside screen-protector / phone stalls tucked along the tree verge (0005-108), clear of exit lane
    for(const x of [-476,-514,-552])stall(k,l,x,edgeZ(x)-3.2);
    // Two parked cars in the deep Clothing World courtyard apron in front of Haoxianglai's east glass wall (0005-063/066)
    car(k,l,-415.5,501.2,proxies,1.25);
    car(k,l,-410.5,501.5,proxies,1.42);
  }
  for(const [cx,n] of [[-306,6],[-324,8],[-401,10],[-426,9],[-444,5],[-614,6],[-645,7],[-678,10],[-708,6],[-729,7]]) {
    if(cx<west||cx>=east)continue;
    for(let j=0;j<n;j++) {
      const x=cx-.96*j;
      scooter(k,l,x,edgeZ(x)-1.48-(j%3)*.15);
    }
  }
}
