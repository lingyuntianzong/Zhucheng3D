import * as T from 'three';
import type {BuildingTuple} from '../../types/world';
import {Kit,iron,ivory} from './kit';
import {block,car,lettering,type Wing} from './east';
import {avenue} from './trees';
import {hepingX} from '../../world/hepingRoad';

// Roof centres read against the Z18 grid. The street bends away from the
// cadastral grid north of the museum. Each row keeps its own bearing.
type Point=[number,number];
const wings:{plan:Wing,angle:number}[]=[];
export const riverBoxes:BuildingTuple[]=[];
function add(kind:Wing[0],x:number,z:number,w:number,d:number,n:number,front=0,angle=.126){
  wings.push({plan:[kind,x,z,w,d,n,front],angle});
  const a=Math.ceil(w/18),b=Math.ceil(d/18),c=Math.cos(angle),s=Math.sin(angle);
  for(let i=0;i<a;i++)for(let j=0;j<b;j++){
    const u=w*((i+.5)/a-.5),v=d*((j+.5)/b-.5);
    riverBoxes.push([x+c*u+s*v,z-s*u+c*v,w/a,d/b,n*(kind==='base'?3.9:3.08)+(front?1.25:0),angle,1]);
  }
}
// Four staggered ranks of pale slab blocks north of the workshops.
for(let i=0;i<4;i++)for(let j=0;j<5;j++){
  if(i===1&&j===3)continue;
  add(j===0&&i<3?'tower':'school',-662+j*65+i*4.7,-1682-j*8+i*37,
    j===0?43:55,15,j===0&&i<3?12:6);
}
for(const [x,z,w,d,n] of [[-409,-1550,83,17,7],[-426,-1510,35,18,10],[-376,-1516,35,18,10],
  [-415,-1438,39,17,10],[-363,-1445,35,17,10],[-359,-1482,13,44,3]])
  add('tower',x,z,w,d,n);
for(let i=0;i<5;i++)add('base',-668+2.3*i,-1498+18*i,81,12,1);
for(const [x,z,w,d] of [[-569,-1523,76,13],[-547,-1497,34,14],[-544,-1471,34,13],[-541,-1448,35,12],
  [-594,-1473,10,65],[-493,-1528,42,13],[-491,-1500,37,13],[-488,-1470,36,11]])
  add('base',x,z,w,d,2);
for(let i=0;i<4;i++)add('tile',-253+5*i,-1560+i*34,40,15,5);
for(let j=0;j<4;j++)for(let i=0;i<2;i++)
  add('tower',-278+66*j+i*6,-1686-8*j+i*53,47,17,12+3*((i+j)%2));
for(let i=0;i<4;i++)add('base',-315+5.5*i,-1841+37*i,12,32,3,-2);
for(const [x,z,w,d,n] of [[-296,-2078,54,19,16],[-233,-2085,53,19,16],[-168,-2092,54,19,16],
  [-315,-2004,34,17,18],[-260,-2014,43,17,16],[-201,-2020,45,17,16],
  [-292,-1920,35,17,18],[-268,-1850,41,19,17],[-254,-1796,44,19,17],
  [-182,-1764,47,17,16],[-125,-1770,45,17,16],[-70,-1776,48,17,16]])
  add('tower',x,z,w,d,n);
for(let i=0;i<2;i++)for(let j=0;j<2;j++)
  add('tile',-251+54*j+i*5,-1948-7*j+i*36,45,14,6);
for(let i=0;i<4;i++)add('tile',-139+2*i,-2026+34*i,32,13,6);
for(let i=0;i<3;i++)add('base',-311+i*69,-2131-8*i,62,23,4,1);
add('base',-145,-1886,25,39,4);
add('base',-68,-1932,84,52,2);
for(let i=0;i<4;i++){
  add('tower',-635-i*4,-3110+71*i,51,19,17+i%2,0,0);
  if(i<3)add('tower',-564-i*9,-3118+70*i,34,19,17,0,0);
}

export const riverMasks=[
  ...wings.map(({plan:[,x,z,w,d]})=>({x,z,radius:Math.min(w,d)*.65})),
  ...Array.from({length:32},(_,i)=>{const z=-1390-i*25;return {x:hepingX(z)-11,z,radius:29}}),
  {x:-486,z:-1885,radius:63}
];

// A ground-following ribbon sampled in short segments to follow DEM slopes.
function path(k:Kit,points:Point[],width:number,color:number,level=.105){
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z;
    const length=Math.hypot(dx,dz),n=Math.ceil(length/2),yaw=Math.atan2(dx,dz);
    for(let j=0;j<n;j++){
      const t=(j+.5)/n;
      k.box(color,x+dx*t,level-.15,z+dz*t,width,.3,length/n+.04,'promenade',yaw);
    }
  }
}

function square(k:Kit){
  const a=.126,c=Math.cos(a),s=Math.sin(a);
  const at=(u:number,v:number):Point=>[-485+u*c+v*s,-1883-u*s+v*c];
  const stone=0xcfbea6;
  for(let u=-56;u<=56;u+=4)for(let v=-44;v<=44;v+=4){
    const [x,z]=at(u,v),r=Math.hypot(u,v);
    const grass=Math.abs(u)>38&&Math.abs(v)>27;
    const band=Math.abs(u)<10||Math.abs(v)<6||r<23;
    k.box(grass?0x708d47:band?0xb5a89b:v%12?stone:0xdeceb3,x,-.07,z,3.998,.35,3.998,'box',a);
    if(grass&&u%8===0&&v%8===0)avenue(k,x,z,.85,true);
  }
  for(const r of [4,6,20,22])for(let i=0;i<96;i++){
    const t=i*Math.PI/48,[x,z]=at(Math.cos(t)*r,Math.sin(t)*r);
    k.box(r===6?ivory:0x796956,x,.118,z,i%8===0?.69:.33,.035,r*.066,'flat',a-t);
  }
  path(k,[at(57,0),[-369,-1902]],10,stone);
  path(k,[at(0,-45),[-491,-1950]],20,stone);
  for(const side of [-1,1])for(let i=-3;i<=3;i++){
    if(!i)continue;
    const [x,z]=at(52*side,i*11);
    k.rod(iron,[x,0,z],[x,4,z],.086,'pole');
    k.put('bulb',ivory,[x,4.16,z],[.31,.31,.31]);
    k.box(iron,x,4.45,z,.7,.09,.7);
  }
  // The four fenced courts immediately south of the C-shaped hall.
  for(const x of [-610,-580])for(const z of [-1790,-1755]){
    for(let j=-14;j<=14;j+=2)
      k.box(0x427867,x,.004,z+j,26,.2,2.01,'box');
    for(const side of [-1,1]){
      k.box(ivory,x+side*5.5,.114,z,.09,.024,24,'flat');
      for(const l of [6,12])k.box(ivory,x,.114,z+side*l,11,.024,.09,'flat');
      k.rod(iron,[x+side*6,0,z],[x+side*6,1.2,z],.052);
    }
    for(let j=0;j<7;j++)k.box(iron,x,.22+j*.14,z,12,.032,.04);
  }
}

export function riverDistrict(k:Kit){
  for(const {plan,angle} of wings){
    block(k,plan,angle);
    const [kind,x,z,w,d,n]=plan;
    if(kind==='base'&&n<=2){
      k.box(x<-620?0x647767:0x477eaa,x,n*3.9+.24,z,w+.88,.18,d+.88,'trim',angle);
    }
  }
  k.define('promenade',new T.BoxGeometry(),new T.MeshStandardMaterial({
    roughness:.93,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  }),false,true);
  square(k);bridgeWalks(k);promenade(k);gardens(k);
  for(let z=-1415;z>-2170;z-=9){
    if(Math.abs(z+1743)<15||Math.abs(z+1902)<12||Math.abs(z+1576)<9)continue;
    const x=(hepingX(z)+hepingX(z,false))/2;
    k.box(0x708b4a,x,.1,z,6,.3,9.15,'trim',Math.atan((hepingX(z+1)-hepingX(z-1))/2));
    avenue(k,x,z,.88,true);
  }
  for(const [x,z] of [[-386,-1913],[-404,-1910]]){
    k.box(0x665747,x,.88,z,5.2,1.76,.6,'box',.126);
    lettering(k,'诸城博物馆',[x+.04,.96,z+.32],4.72,1.02,.126,0x665747);
  }
}


// West bank, south to north. Set the rail inland of the minimap polygon,
// independent of the stylised central park island and its causeway.
const quay:Point[]=[[-581,-2592],[-500,-2635],[-445,-2696],[-411,-2757],
  [-397,-2804],[-392,-2860],[-398,-2931],[-399,-2977],[-391,-3014],[-376,-3047],[-360,-3080]];
function promenade(k:Kit){
  const brick=0xb57963,granite=0xada99d;
  const walk:Point[]=quay.map(([x,z])=>[x-5,z-2]);
  path(k,walk,9,0xd0bd9d);
  path(k,[[-669,-2601],[-628,-2628],[-612,-2642],[-590,-2678],[-579,-2704],
    [-579,-2775],[-568,-2830],[-543,-2892],[-514,-2946],[-490,-3014],[-478,-3052]],5,brick);
  path(k,[[-622,-2632],[-606,-2607],walk[0]],6,granite);
  path(k,[[-578,-2769],[-535,-2779],[-493,-2816],[-451,-2805],walk[4]],6,granite);
  path(k,[[-541,-2894],[-496,-2895],[-455,-2937],walk[6]],7,brick);
  path(k,[[-478,-3052],[-432,-3053],walk[9]],6,granite);
  path(k,[[-569,-2826],[-520,-2840],[-480,-2883],[-455,-2937],[-446,-2992],[-432,-3053]],5,0xd7c39e);
  for(let i=1;i<quay.length;i++){
    const [x,z]=quay[i-1],dx=quay[i][0]-x,dz=quay[i][1]-z;
    const length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),n=Math.ceil(length/3.3);
    for(let j=0;j<n;j++){
      const px=x+dx*j/n,pz=z+dz*j/n;
      k.box(granite,px,.5,pz,.32,1,.32,'box',yaw);
      k.box(ivory,px,.98,pz,.38,.12,.38,'trim',yaw);
      for(let b=0;b<4;b++){
        const y=(v:number)=>.84-.26*Math.sin(v*Math.PI/4);
        k.rod(iron,[px+dx*b/(4*n),y(b),pz+dz*b/(4*n)],
          [px+dx*(b+1)/(4*n),y(b+1),pz+dz*(b+1)/(4*n)],.025);
      }
      if(j%4===1){
        avenue(k,px-12,pz-5,.91+k.rand()*.29,true);
        k.box(0x526c36,px-11,.48,pz-4,1.4,.85,6.5,'trim',yaw);
        k.box(granite,px-11,.16,pz-4,1.65,.32,6.7,'trim',yaw);
      }
      if(j===2){
        k.box(0x215988,px-.19,1.35,pz,.12,.66,1.86);
        lettering(k,'水深危险',[px-.26,1.35,pz],1.84,.64,-Math.PI/2,0x215988);
        for(let r=0;r<20;r++){
          const t=Math.PI*r/10;
          k.box(r%5===0?ivory:0xef571a,px-.34,.68+.36*Math.cos(t),pz+.36*Math.sin(t),.13,.15,.15);
        }
      }
      if(j%8===4){
        const a=px-8.6,b=pz-3.7;
        k.rod(ivory,[a,0,b],[a,4.5,b],.075,'pole');
        k.put('bulb',ivory,[a,4.5,b],[.47,.13,.47]);
        k.box(0x345064,a,4.84,b,1.1,.1,.7);
        k.box(iron,a,.32,b+2,.55,.51,2.5,'box');
        for(let t=-2;t<=2;t++)k.box(0x925939,a+t*.14,.63,b+2,.12,.12,2.64);
      }
    }
  }
  // Oval patch of contrasting paving west of the riverside walk.
  for(let u=-20;u<=20;u+=2)for(let v=-30;v<=30;v+=2){
    const r=Math.hypot(u/21,v/31);
    if(r<=1)k.box(r>.89?0xd5c498:brick,-496+u+v*.28,-.06,-2896+v,2.01,.38,2.01,'promenade');
  }
  for(let i=0;i<3;i++)for(let j=0;j<11;j++){
    const x=-550+28*i+k.rand()*8,z=-2702-5*j;
    avenue(k,x,z,.8+k.rand()*.62,true);
  }
  lettering(k,'潍河公园',[-608.8,1.2,-2617.8],6.8,1.35,-1.99,0x645341);
  k.box(0x645341,-608.36,.9,-2618,7.6,2,.88,'box',-1.99);
}

function bridgeWalks(k:Kit){
  // Local longitudinal axis shared with the seven existing arch spans.
  const length=Math.hypot(205.6,354.7),c=205.6/length,s=354.7/length;
  const yaw=-Math.atan2(s,c);
  for(let j=-204;j<=204;j+=2){
    const x=-564.9+c*j,z=-2384.4+s*j;
    k.box(0x99968c,x,-.29,z,2.02,.51,13.8,'trim',yaw);
    for(const side of [-1,1]){
      const d=side*18.55;
      k.box(0xcac4b5,x-s*d,-.1,z+c*d,2.02,.34,2.85,'box',yaw);
      for(const band of [-1,1]){
        const offset=d+side*(.23*Math.sin(j*.42)+band*.14);
        k.box(band<0?0x4582a3:0xd38b49,x-s*offset,.085,z+c*offset,2.03,.025,.19,'flat',yaw);
      }
    }
  }
}

// Tree belts leave the east-west approach to the museum and the park
// entrances open. Break up the flat ground between the residential rows.
function gardens(k:Kit){
  for(let i=0;i<3;i++)for(let j=0;j<5;j++){
    const x=-659+j*65+i*4.7,z=-1663-j*8+i*37;
    path(k,[[x-29,z+4],[x+29,z-3.4]],5,0xa29e95);
    for(const side of [-1,1]){
      for(let u=-23;u<25;u+=6){
        const px=x+u,pz=z-u*.126+side*6;
        k.box(0x829957,px,-.03,pz,6,.24,5,'trim',.126);
        if((u+23)%18===0)avenue(k,px,pz,.66+k.rand()*.27,true);
        else if(side===1)k.box(0x597844,px,.4,pz,4,.8,1.6,'trim',.126);
      }
    }
  }
  for(let i=0;i<14;i++){
    const z=-1572+i*10,x=hepingX(z)+16;
    k.box(0xb3aca0,x,.005,z,7,.15,10.05,'box',.132);
    if(i%3!==1)avenue(k,x,z,.79,true);
    if(i%3===1)car(k,x+1.6,z);
  }
  for(let i=0;i<4;i++){
    const z=-1580+i*34;
    path(k,[[-275+5*i,z+4],[-218+5*i,z-4]],5,0xaaa397);
    for(let j=0;j<5;j++)avenue(k,-263+5*i+9*j,z+7-j,.74,true);
  }
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
    const x=-545+i*15+j*2,z=-2077-j*12-i*2;
    if(z< -2101-(x+545)*.74||x< -540&&j>1)continue;
    avenue(k,x+k.rand()*6,z,1+k.rand()*.6,true);
  }
  for(let i=0;i<12;i++){
    const z=-2045+i*10,x=-425+i*1.4;
    avenue(k,x,z,.94+k.rand()*.3,true);
    k.box(0x55763a,x,.41,z,2,.87,9.8,'trim',.126);
  }
  // West bank groves, clustered around the winding park walks.
  for(const [cx,cz,r,count] of [[-634,-2644,10,6],[-565,-2663,15,10],
    [-492,-2708,25,15],[-451,-2768,21,14],[-530,-2810,15,8],[-429,-2855,18,13],
    [-467,-2844,10,5],[-448,-2900,12,7],[-429,-2981,13,7],[-465,-3010,12,6],
    [-406,-3074,12,7],[-596,-2820,6,5],[-650,-2859,15,9]]){
    for(let i=0;i<count;i++){
      const t=i*2.4,rad=r*Math.sqrt((i+.5)/count);
      const x=cx+rad*Math.cos(t),z=cz+rad*Math.sin(t);
      avenue(k,x,z,.86+k.rand()*.67,true);
      for(let j=0;j<3;j++)k.put('stone',k.pick([0x51763e,0x729352,0x68843d]),
        [x+2*j-2,.42,z+2],[1.42,.82,1.24],t);
    }
  }
}
