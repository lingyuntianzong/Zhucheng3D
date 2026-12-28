import * as T from 'three';
import type { BuildingTuple } from '../../types/world';
import { edgeZ, medianZ } from '../../world/renminRoad';
import { fuqiNorthWallZ, fuqiSouthWallZ } from '../../world/fuqiPassage';
import { terrainField } from '../../world/terrain';
import { Kit, iron, ivory, paving } from './kit';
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
// Horizontal rings, with a short bevel at each corner. Units are metres
// in the vehicle frame. One shared mesh per profile for the entire block.
function vehicleProfiles(k:Kit) {
  type Ring=[height:number,halfWidth:number,rear:number,nose:number,bevel:number];
  function shell(key:string,rings:Ring[],solid=false,glass=false) {
    const vertices:number[]=[], faces:number[]=[];
    for(const [y,w,b,f,c] of rings) {
      const offset=vertices.length/3;
      for(const [x,z] of [[-w+c,f],[w-c,f],[w,f-c],[w,b+c],[w-c,b],[-w+c,b],[-w,b+c],[-w,f-c]])
        vertices.push(x,y,z);
      if(offset)for(let i=0;i<8;i++) {
        const a=offset+i,b=offset+(i+1)%8;
        faces.push(a-8,b-8,a,a,b-8,b);
      }
    }
    const end=vertices.length/3-8;
    for(let i=1;i<7;i++)faces.push(0,i+1,i,end,end+i,end+i+1);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    k.define(key,geo,new T.MeshStandardMaterial({roughness:glass?.22:.49,metalness:glass?.08:.14}),true,solid);
  }
  shell('case',[[0,.42,-.44,.44,.1],[.22,.5,-.5,.5,.1],[.83,.48,-.49,.49,.12],[1,.41,-.43,.43,.12]]);
  shell('body',[[.355,.79,-2.06,2.04,.16],[.48,.894,-2.16,2.16,.2],
    [.78,.915,-2.137,2.13,.2],[.9,.885,-2.06,1.88,.18],[1.016,.808,-1.94,1.26,.13]],true);
  for(const wagon of [false,true]) {
    const rear=wagon?-1.76:-1.04, y=wagon?1.72:1.55;
    shell(wagon?'wagon':'saloon',[[.99,.824,-1.87,1.28,.15],[1.10,.812,wagon?-1.85:-1.72,1.13,.14],
      [y-.06,.696,rear,.53,.14],[y,.647,rear+.06,.45,.12]],true,true);
  }
}
function scooter(k:Kit,l:Letters,x:number,z:number) {
  const f=new Face(k,l,x,z,-.3+k.rand()*.47);
  k.shade(x,z,.178,1.15,2.25,f.yaw);
  const color=k.pick([0xba4d3d,0xe9bc58,0xd5d0b9,0x394349,0x6da7a6,0x364b72]);
  for(const v of [-.55,.55]) {
    k.rod(0x313237,f.at(-.082,.39,v),f.at(.082,.39,v),.224);
    k.rod(0xa0a59d,f.at(-.094,.39,v),f.at(.094,.39,v),.116);
  }
  k.put('case',color,f.at(0,.404,-.31),[.48,.43,.68],f.yaw);
  f.box(0x222328,0,.64,-.31,.36,.34,.56,'box');
  k.put('case',0x313138,f.at(0,.804,-.29),[.51,.156,.77],f.yaw);
  f.box(iron,0,.46,.24,.41,.088,.6); f.box(color,0,.77,.53,.46,.41,.195);
  k.rod(iron,f.at(0,.59,.56),f.at(0,1.26,.4),.063);
  f.box(iron,0,1.25,.4,.73,.067,.093); f.box(ivory,0,1.12,.52,.22,.145,.12);
  for(const s of [-1,1])k.rod(iron,f.at(s*.25,1.25,.42),f.at(s*.34,1.45,.48),.018);
  if(k.rand()>.42) {
    k.put('case',color,f.at(0,.91,-.69),[.55,.41,.46],f.yaw);
    f.box(0x272831,0,1.17,-.913,.45,.027,.02);
    f.box(0xc83628,0,1.11,-.919,.27,.065,.02);
  }
}
function stall(k:Kit,l:Letters,x:number,z:number,blue=false) {
  const f=new Face(k,l,x,z);
  k.shade(x,z,.164,3.6,2.4);
  f.box(0x9b473b,0,.72,0,1.84,1.04,.82,'box');f.box(ivory,0,1.26,0,1.92,.09,.88);
  for(let i=-2;i<=2;i++)f.box(i%2?0xd2873e:0xb85334,i*.36,1.44,0,.32,.26,.42);
  const sign=new Face(k,l,x,z-.49,pi);
  if(!blue)sign.text(0,.8,.02,1.76,.75,'手机贴膜',0xab3426,0xffefaf);
  for(const side of [-1,1]) {
    k.rod(0x242528,f.at(side*.7,.39,-.52),f.at(side*.7,.39,-.39),.23);
    f.box(0x382d28,side*.69,1.7,-.31,.044,1.0,.04);
  }
  for(let i=-3;i<=3;i++)f.box(i%2?0xb8d4cb:0xdcc391,i*.185,1.68,-.32,.168,.33,.05);
  k.rod(iron,f.at(0,.2,-.42),f.at(0,2.85,-.42),.04);
  for(let i=0;i<12;i++) {
    const a=i*pi/6;
    k.put('trim',blue?(i%2?0x304d88:0x354e7e):[0xecc65c,0x478757,0x3c7693,0xb7403c][Math.floor(i/3)],f.at(Math.sin(a)*.72,2.56,-.42+Math.cos(a)*.72),[.78,.082,1.52],new T.Quaternion().setFromEuler(new T.Euler(.29,a,0,'YXZ')));
  }
}
function car(k:Kit,l:Letters,x:number,z:number,proxies:BuildingTuple[],yaw=-.38,estate=false,bodyColor?:number) {
  proxies.push([x,z,1.83,4.35,estate?1.84:1.66,yaw,1]);
  const f=new Face(k,l,x,z,yaw);
  const paletteColor=k.pick([0xeeece6,0xdad9d2,0x3c434f,0x242a32,0x8b929a,0xa93635,0x2c4b74]);
  const paint=bodyColor??paletteColor;
  k.shade(x,z,.17,3.5,6.1,yaw);
  f.box(0x222328,0,.434,0,1.73,.18,3.74);
  k.put('body',paint,f.at(0,0,0),[1,1,1],yaw);
  k.put(estate?'wagon':'saloon',0x2f4453,f.at(0,0,0),[1,1,1],yaw);
  const top=estate?1.72:1.55,rear=estate?-1.76:-1.04;
  k.put('case',paint,f.at(0,top-.055,(rear+.49)/2),[1.43,.102,.54-rear],yaw);
  for(const s of [-1,1]) {
    if(estate)f.box(iron,s*.56,top+.06,-.57,.057,.063,1.96);
    for(const [a,b,w] of [[1.19,.46,.063],[-.26,-.29,.069],[-1.78,rear+.09,.092]]) {
      k.rod(paint,f.at(s*.78,1.02,a),f.at(s*.637,top,b),w);
    }
    f.box(iron,s*.89,.94,-.18,.05,.055,2.56);
    for(const dz of [-.99,.04])f.box(0xc8c9c9,s*.92,.875,dz,.03,.052,.21);
    f.box(0x1e2021,s*.9,.46,0,.035,.135,2.11);
    f.box(ivory,s*.54,.74,2.134,.36,.125,.055);
    f.box(0xaa3229,s*.54,.76,-2.137,.36,.145,.06);
    for(const v of [-1.34,1.34]) {
      k.rod(0x24272b,f.at(s*.72,.49,v),f.at(s*.95,.49,v),.33);
      k.rod(0xaab0b2,f.at(s*.94,.49,v),f.at(s*.965,.49,v),.21);
      k.rod(0x474850,f.at(s*.96,.49,v),f.at(s*.97,.49,v),.162);
      for(let j=0;j<3;j++) {
        const h=.164*Math.sin(j*pi/3),u=.164*Math.cos(j*pi/3);
        k.rod(0xc5c9c7,f.at(s*.976,.49-h,v-u),f.at(s*.976,.49+h,v+u),.023);
      }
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
  // 0005 00:24–00:30, keep the yellow box inside the four crossings.
  if(street==='和平街') {
    const a=10.8, yellow=0xe0a53c;
    for(const side of [-1,1]) {
      k.box(yellow,x+side*a,.045,z,.22,.004,2*a+.2,'paint');
      k.box(yellow,x,.045,z+side*a,2*a,.004,.22,'paint');
      for(let j=-5;j<=5;j++) {
        const mid=j*a/6;
        k.box(yellow,x+mid,.045,z+side*mid,2*Math.SQRT2*(a-Math.abs(mid)),.004,.125,'paint',side*pi/4);
      }
    }
  }
  for(const s of [-1,1]) {
    const px=x+s*(half+4.4), pz=edgeZ(px,s<0)+s*1.05;
    // The crossing sits beyond the small GIS intersection patches. Carry the
    // asphalt under all stripes so neither the cycle line nor a curb cuts them.
    k.box(0x3f4955,px,.039,medianZ(px),5.3,.007,24.25,'flat');
    k.box(0x3f4955,x,.039,z+s*16,2*half+.6,.007,5.2,'flat');
    for(let i=0;i<22;i++)k.box(ivory,px,.048,medianZ(px)+(i-10.5)*1.12,4.7,.006,.52,'paint');
    for(let i=-Math.floor(half)+1;i<half;i++) k.box(ivory,x+i,.048,z+s*16,.49,.006,4.55,'paint');
    k.box(ivory,px+s*3.68,.048,z-s*6,.39,.006,11.97,'paint');
    k.rod(0xa7abad,[px,.1,pz],[px,7,pz],.15,'pole');
    k.rod(0xbabfbd,[px,6.85,pz],[px,6.85,z+s*7.8],.12);
    const f=new Face(k,l,px,z+s*6.58,-s*pi/2);
    f.box(0x252b2e,0,6.4,0,2.36,.82,.32);
    for(let i=-1;i<=1;i++)k.rod(i===1?0x39bc6c:0x343839,f.at(i*.72,6.4,.16),f.at(i*.72,6.4,.226),.26,i===1?'signal':'rod');
    // Compact curb-edge street-name lightbox tucked beside the pole, clear of the footpath (0005-048/192/318).
    // 0005 00:48: the lightbox stands among the western trees, not
    // at the low end of the stair cover.
    const nw=street==='和平街'&&s<0;
    const lbX=nw?-401:px+s*2.35, lbZ=nw?515.03:edgeZ(lbX,s<0)+s*.78;
    const sign=new Face(k,l,lbX,lbZ,s<0?0:pi);
    sign.box(0xc4c4be,0,1.25,0,1.02,1.92,.18,'box');
    sign.box(iron,0,.22,0,1.1,.2,.26);
    sign.text(0,2.42,.11,1.52,.42,street,0x1e558a);
    sign.text(0,1.28,.11,.90,1.62,'诸 城\n'+(x<-365||(x===-365&&s<0)?'人民西路':'人民东路'),0xdcd6bd,0x3d3d39);
  }
}

// Low, spreading crowns above parked scooters. Leave the pedestrian path clear.
function plazaCanopy(k:Kit,x:number,z:number) {
  k.shade(x,z,.175,7.5,6.2);
  for(let i=0;i<7;i++) {
    const a=i*2.4+x, dx=2.55*Math.cos(a), dz=2.81*Math.sin(a)-.62;
    const h=5.34+.63*Math.cos(3*a);
    k.rod(0x514437,[x,3.43,z],[x+dx,h,z+dz],.072,'limb');
    for(let j=0;j<5;j++){
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.3+j*.23,a+1.19*j,.3*Math.sin(i+j),'YXZ'));
      k.put('leaf',[0x385835,0x507036,0x47622e][(i+j)%3],
        [x+dx+.59*Math.cos(j),h+.35*Math.sin(j*3.4),z+dz+.64*Math.sin(j)],[4.02,3.45,1],q);
    }
  }
}

export function westStreet(k:Kit,l:Letters,blocks:Block[],west:number,east:number,proxies:BuildingTuple[]) {
  leafSpray(k);
  vehicleProfiles(k);
  // 0005 01:06–01:24. Large grey flags go right up to the pavilion steps.
  // Scale top UVs in metres on the existing solid, keeping the same collision hull.
  if(west===-582) {
    let seed=69;
    const mat=paving(()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    mat.roughness=.68;
    for(const depth of [4,6,8,10,12,20]) {
      const geo=new T.BoxGeometry(), uv=geo.attributes.uv;
      for(let j=0;j<uv.count;j++) {
        if(geo.attributes.normal.getY(j)>.9)uv.setXY(j,2*uv.getX(j),depth*uv.getY(j));
      }
      k.define('plaza'+depth,geo,mat,false,true);
    }
    // Close the wedge between the straight shop wall and the angled
    // Heping pavement. The 7.1 m outer walk is built by the next block.
    for(let z=441;z<510;z+=2) {
      const inner=-369.77+(522.76-z)*28.56/298.85-6.19-7.1;
      const width=inner+385+.23;
      k.box(0xf9f7f4,-385+width/2,.008,z,2.013,.274,width,'plaza'+(2*Math.round(width/2)),pi/2);
    }
  }
  // Match the GIS intersection's depth bias. Otherwise asphalt covers even a
  // raised paint strip at oblique angles and breaks a continuous crossing.
  k.define('paint',new T.PlaneGeometry().rotateX(-pi/2),new T.MeshStandardMaterial({
    polygonOffset:true,polygonOffsetFactor:-1.12,polygonOffsetUnits:-2,roughness:.88
  }),false);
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
  const posts:number[]=[];
  const occupied:number[]=[];
  const park=(x:number,z:number)=>{
    if(posts.some(p=>Math.abs(p-x)<1.07)||occupied.some(p=>Math.abs(p-x)<.87))return false;
    occupied.push(x);
    scooter(k,l,x,z);
    return true;
  };
  for(let i=west;i<east;i+=2) {
    const x=i+1, z=medianZ(x), yaw=-Math.atan2(medianZ(x+1)-medianZ(x-1),2);
    if(fenceAt(x)) {
      const f=new Face(k,l,x,z,yaw);
      f.box(0x787f7d,-1,.128,0,.33,.21,.37,'box');
      f.box(ivory,-1,.67,0,.104,1.06,.117,'box');
      f.box(ivory,0,.646,0,2.02,.046,.056);
      k.divider(x,z,2.02,yaw);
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
          for(let b=-1;b<=1;b++){
            const u=x+b*.65;
            k.put('leaf',k.pick([0x59823e,0x689344,0x79964a]),[u,.71,curb-1.16],[1.12,1.7,1],new T.Quaternion().setFromEuler(new T.Euler(-1.45,.11*b,0)));
          }
          if(i%14===0)k.put('stone',0x38592c,[x,.77,curb-1.17],[1.85,.82,.95]);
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

      // The parking court continues behind the southern walk, with a service
      // passage between the blue roof and the tower podium. Keep the road edge.
      const court=!north && west===-582 && x>-439 && x<=-385;
      const depth=court?577-curb:block?Math.abs(block.front-curb):7;
      const shunbangApron=north&&x>=-576&&x<=-456;
      const plaza=west===-582 && north && x>=-453 && x<=-385;
      const walk=shunbangApron?3.8:Math.min(depth,5.58);
      if(shunbangApron||court) {
        // 0005-090..150: dark-asphalt Shunbang parking plaza + tiled curb walk strip
        k.box(0xbbb6ad,x,.019,curb+s*walk*.5,2.035,.283,walk+.04,'box',a);
        const apDepth=Math.max(1,depth-walk);
        k.box(0x4b5159,x,.015,curb+s*(walk+apDepth*.5),2.04,.275,apDepth+.06,'box',a);
      } else if(plaza) {
        k.box(i%4===0?0xf6f3ef:0xfffcf7,x,.019,curb-depth/2,2.035,.283,depth+.025,depth>16?'plaza20':'plaza12',a);
      } else {
        k.box(0xbbb6ad,x,.019,curb+s*depth/2,2.035,.283,depth+.025,'box',a);
      }
      k.box(0xd9d6cb,x,.086,curb+s*.09,1.98,.171,.192,'flat',a);
      if(!plaza) {
        for(let j=0;j<4;j++) {
          const u=x+(j-1.5)*.5;
          k.box(0x97948f,u,.165,edgeZ(u,north)+s*walk/2,.014,.009,walk,'flat',a);
        }
        for(let j=.5;j<walk;j+=.5)k.box(0xa7a49d,x,.167,curb+s*j,2,.009,.014,'flat',a);
      }
      // 0005 00:54: tactile paving in the open promenade. Estimate the
      // turns behind both planters, keeping the shop approaches free.
      if(!(north&&x>-416&&x< -382))
        for(let j=-2;j<=2;j++)k.box(0xcdb48b,x,.177,curb+s*3.05+j*.082,1.987,.027,.046,'flat',a);
      const tz=curb+s*1.14;
      if(!clearVerge(x,tz,north)||insideJunction(x,north,9))continue;
      if(north&&x>-237&&x< -180)continue;
      if(north&&x>=-411&&x<=-395)continue; // landscaped islands below
      if(north&&i%8===0)posts.push(x);
      if((i+960)%32===0)yLamp(k,x,tz);
      else if((i+960)%8===0) {
        k.box(0x514a3e,x,.17,tz,1.44,.032,1.42,'flat');
        avenue(k,x,tz,.99+k.rand()*.26,true);
        if(plaza)plazaCanopy(k,x,tz);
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
    // 0005 02:42–03:06: the parking surface turns north beside the west wall.
    // Short panels follow the terrain and stop short of the Xiguan road edge.
    for(let x=-585;x<=-575;x+=2) {
      const end=x===-575?493:edgeZ(x)-(x< -582?0:7);
      for(let z=440;z<end;z+=3) {
        const d=Math.min(end-z,3);
        k.box(0x4b5159,x,.012,z+d/2,2.015,.273,d+.01,'box');
      }
    }
    for(const z of [452,463,476,489,501])avenue(k,-585,z,1.14,true);
    for(const z of [455,458,469,472,481,485,493,496,505])
      car(k,l,-581.4,z,proxies,pi/2+.13*Math.sin(z),z%2===1);
    for(const [x,z] of [[-571,509.1],[-576,504]]) {
      stall(k,l,x,z,true);
      proxies.push([x,z,1.9,.88,1.3,0,1]);
      scooter(k,l,x+1.31,z+.17);
    }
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
    // Stall pitches open into the central aisle. Keep breaks for crossing to the arcade.
    const pitches=[-473.6,-512,-553.6];
    for(let i=0;i<31;i++) {
      const x=-472-i*3.2;
      if(![0,1,5,9,10,14,17,18,22,26,27,30].includes(i))
        car(k,l,x,499.5+Math.sin(i*3.7)*.34,proxies,-.34+.095*Math.cos(i*1.8)+(i%4===0?pi:0),i%3===0);
      if(![3,9,17,18,21,29].includes(i)&&pitches.every(p=>Math.abs(p-x)>3.35))
        car(k,l,x,edgeZ(x)-6.12,proxies,-.35+.09*Math.sin(i)+(i%3?pi:0),i%4===0);
    }
    for(const x of pitches) {
      const z=edgeZ(x)-6.45;
      stall(k,l,x,z);
      proxies.push([x,z,1.9,.88,1.3,0,1]);
    }
    // Parking visible from the crossing in Z18. Two banks divided by an aisle.
    for(const z of [551.4,568.9])for(let i=0;i<16;i++) {
      const x=-434.5+i*2.85;
      if(i===6||i===7||i===14)continue;
      k.box(0xc1bfb4,x-1.41,.16,z,.08,.012,4.76,'flat');
      if((i+(z>560?2:0))%5!==1)
        car(k,l,x,z,proxies,(i%3?pi:0)+.056*Math.sin(i),i%4===0);
    }
    proxies.push([-385.6,548.1,4.96,.86,3.34,pi*.73,1]);
    for(const x of [-433,-424,-414,-406,-396,-388.5]) {
      k.box(0x73705e,x,.19,546,2.8,.2,2.5);
      avenue(k,x,546,1.13,true);
      plazaCanopy(k,x,546);
    }
    // Two parked cars in the deep Clothing World courtyard apron in front of Haoxianglai's east glass wall (0005-063/066)
    car(k,l,-416,501.1,proxies,1.25,false,0xe3e1da);
    car(k,l,-410.5,501.5,proxies,1.42,false,0xd7d7d4);
  }
  if(west===-762) {
    // 0005 04:06: foil tree wrap, quilted handlebar covers and a vertical sale banner.
    const bx=-655, bz=edgeZ(bx)-1.14;
    for(let j=0;j<8;j++)k.rod(j%3?0xd5a532:0xf2c44d,[bx,.67+j*.11,bz],[bx,.786+j*.11,bz],.27);
    const banner=new Face(k,l,-654,506.61,pi/2);
    banner.text(0,1.95,0,.94,2.65,'全场\n5元\n3件',0xb82032);
    for(const x of [-627,-634,-638,-659,-665,-674,-694,-715,-727]) {
      const z=edgeZ(x)-1.5;
      if(!park(x,z))continue;
      k.put('stone',k.pick([0xc3989b,0x9698ab,0xd8c9b5]),[x,1.07,z+.36],[.5,.43,.38]);
    }
    for(const z of [479,491,503])avenue(k,-601,z,1.17,true);
    // Parking on the return, behind the zebra (0005-174..210).
    for(const z of [482,488,494,500])car(k,l,-600.5,z,proxies,pi/2+.06*Math.sin(z),z===488);
  }
  // Heping north: interpolate the two surveyed 12.3 m carriageways.
  // Follow their separate bends; the retail parking lies on the west side.
  if(west===-376) {
    for(const side of [-1,1]) {
      const x0=side<0?-369.77:-357.92, z0=side<0?522.76:523.12;
      const rate=side<0?28.56/298.85:29.47/298.86;
      const curbX=(z:number)=>x0+(z0-z)*rate+side*6.19;
      const angle=-Math.atan(rate);
      for(let z=263;z<513;z+=2) {
        const x=curbX(z), w=side<0?7.1:5.65;
        k.box(0xb4b1a8,x+side*w/2,.017,z,w,.276,2.044,'box',angle);
        k.box(0xd4d2c6,x+side*.11,.089,z,.22,.17,2.014,'trim',angle);
        k.box(0x888986,x+side*w/2,.159,z,w,.011,.024,'flat',angle);
        if(z%10===3 && z<504 && Math.abs(z-414)>6) {
          const tx=x+side*1.24;
          k.box(0x58503e,tx,.155,z,1.42,.03,1.51,'flat',angle);
          avenue(k,tx,z,.93+.09*Math.cos(z),true);
        }
        if(side<0 && z<441) {
          const back=-388+(410-z)*.075;
          const width=x-w-back;
          if(width>0)k.box(0x57595b,back+width/2,.02,z,width+.04,.242,2.057,'box',angle);
          if(width>5.45 && z%4===1 && Math.abs(z-414)>7 && z%20!==1)
            car(k,l,x-w-2.92,z,proxies,pi/2+angle,false,0xc3c3bd);
        }
      }
    }
    const bin=new Face(k,l,-340.9,515.53,-pi/2);
    bin.box(0x484c49,0,.68,0,1.17,1.02,.49,'box');
    bin.box(0xbabab0,0,1.32,0,1.29,.13,.61);
    for(const side of [-1,1]) {
      bin.box(0x292f31,side*.29,1.085,.254,.43,.18,.04);
      bin.box(side>0?0x315d75:0x43755c,side*.29,.7,.26,.42,.37,.03);
    }
    // Oblique parking and the breaks between roofs on the satellite view.
    for(const [x,z] of [[-221,511.55],[-218,511.45],[-231,511.4],[-248,511.45],[-245,511.4],[-252,511.5],[-266,511.5]]) {
      car(k,l,x,z,proxies,.12*Math.sin(x),x===-231||x===-245);
    }
  }
  if(west===-582) {
    // 0005-024: the west pavement of Heping is lined with trees to the south.
    for(let z=552;z<603;z+=3) {
      k.box(0xb9b4ac,-381.7,.005,z,6.47,.28,3.02,'box');
      if(z%9===3)avenue(k,-379.9,z,1.15,true);
    }
    for(const x of [-416,-382]) {
      const end=edgeZ(x)-3.05;
      for(let j=-2;j<=2;j++)
        k.box(0xcdb48b,x+j*.082,.177,(507+end)/2,.046,.027,end-507-.48,'flat');
      for(const z of [507,end]) {
        k.box(0xaf9368,x,.18,z,.48,.024,.48,'flat');
        for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
          k.box(0xe4c58a,x+i*.09,.201,z+j*.09,.049,.023,.049,'flat');
      }
    }
    for(let j=-2;j<=2;j++)k.box(0xcdb48b,-399,.177,507+j*.082,33.52,.027,.046,'flat');
    // 0005-048: trees in the two planted islands frame the view from the zebra.
    for(const x of [-394.4,-399,-407.2]) {
      const z=x>-390?514.2:513.84;
      avenue(k,x,z,1.08,true);
      plazaCanopy(k,x,z);
    }
    // Rounded topiary behind the low border. Fixed offsets keep the
    // street's seeded sequence unchanged when the planting is retuned.
    for(const [x,z,r] of [[-390.8,513.3,.66],[-389.7,513.6,.47],[-388.7,513.2,.61],[-387.4,513.37,.81]]) {
      k.put('stone',0x355134,[x,.68,z],[r,.68*r,r]);
      for(let i=0;i<14;i++) {
        const a=i*2.4, t=(i+.5)/14, d=r*Math.sqrt(1-t*t);
        k.put('leaf',i%2?0x638451:0x567854,[x+d*Math.cos(a),.68+.7*r*t,z+d*Math.sin(a)],[r,.67*r,1],Math.PI/2-a);
      }
    }
    for(let i=0;i<21;i++)
      k.put('leaf',i%2?0x597b39:0x668d48,[-391.45+.245*i,.61,514.41],[.49,.37,.4],.32*Math.sin(i));
    for(const x of [-397.5,-402,-405,-410.6]) {
      const z=513.92;
      k.put('stone',0x426330,[x,.98,z],[1.46,.68,.89]);
      k.put('leaf',0x608338,[x,1.21,z+.18],[3,1.8,1],.25);
    }
    // Parked scooters gathered in the setback, behind the through walk (0005-054).
    for(const [start,n] of [[-393,6],[-403,5],[-409,4],[-419.45,1]])
      for(let j=0;j<n;j++)scooter(k,l,start-j*.94,503.9+Math.sin(j*4)*.35);
  }
  // 0005-069..080: parked against the risers, gaps at the two entrances.
  if(west===-582) {
    car(k,l,-416.2,504.21,proxies,1.48,false,0xb52432);
    for(const x of [-421.65,-422.61,-423.55,-429.3,-430.23,-431.24,-432.19,-438.6,-439.55,-440.51])
      scooter(k,l,x,505.93+.08*Math.sin(x));
  }
  for(const [cx,n] of [[-306,6],[-324,8],[-426,9],[-444,5],[-614,6],[-645,7],[-678,10],[-708,6],[-729,7]]) {
    if(cx<west||cx>=east)continue;
    for(let j=0;j<n;j++) {
      const x=cx-.96*j;
      park(x,edgeZ(x)-1.48-(j%3)*.15);
    }
  }
}
