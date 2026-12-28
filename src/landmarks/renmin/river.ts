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

// West of Heping North St, the slab rows turn into shorter paired towers
// at Hongxing. Keep the mapped L-plan on the NW corner intact.
for(const [x,z,w,d,n] of [
  [-946,-3140,50,18,19],[-843,-3135,39,17,20],[-799,-3150,27,16,17],
  [-958,-3090,46,17,18],[-911,-3076,31,16,17],[-834,-3084,44,17,19],
  [-959,-3039,46,17,19],[-903,-3031,33,17,18],[-839,-3032,44,18,18],
  [-960,-2974,49,18,18],[-849,-2970,48,19,18],
  [-963,-2917,47,17,18],[-856,-2915,50,17,19],
  [-965,-2859,43,18,17],[-902,-2858,42,16,17],[-852,-2857,40,16,18],
  [-949,-3303,49,17,18],[-866,-3302,50,17,18],[-809,-3303,42,17,20],
  [-948,-3246,44,16,19],[-860,-3239,44,17,20],[-805,-3243,32,17,18],
  [-943,-3188,44,17,18],[-885,-3192,31,17,19],[-812,-3187,33,17,19],
  [-604,-3180,55,19,18],[-539,-3182,30,18,18],[-576,-3244,62,18,19],
  [-560,-3309,66,18,18],[-568,-3372,23,17,17],[-519,-3372,59,18,20]
])add('tower',x,z,w,d,n,0,0);
add('base',-529,-3483,61,14,4,1,0);
add('base',-541,-3448,17,47,4,2,0);
add('base',-516,-3417,63,15,3,1,0);

// North of the ring, long vehicle storage rows flank the warehouses.
// Retain the large mapped parcel west of the Shundu junction.
for(const [x,z,w,d,n] of [
  [-502,-3634,48,18,15],[-444,-3631,47,17,14],[-381,-3626,49,17,15],[-314,-3622,60,17,14],
  [-528,-3700,44,19,16],[-470,-3697,41,18,14],[-409,-3692,45,17,13],[-349,-3687,58,17,14],
  [-423,-3752,44,18,16],[-356,-3748,58,17,15],[-306,-3805,42,17,15],
  [-607,-4673,52,17,14],[-547,-4676,54,17,16],[-645,-4728,43,16,13],[-595,-4730,43,16,13],
  [-587,-4784,51,18,16],[-535,-4786,43,17,16],[-496,-4712,46,17,14]
])add('tower',x,z,w,d,n,0,-.05);
for(const [x,z,w,d,n] of [
  [-543,-3790,29,38,3],[-465,-3807,52,18,4],[-395,-3812,55,17,4],
  [-471,-3883,109,18,1],[-345,-3876,106,19,1],[-697,-3847,90,22,2],
  [-664,-4030,24,129,2],[-602,-4232,38,122,2],[-604,-4320,77,18,2],
  [-321,-4147,66,26,2],[-342,-4262,118,111,2],[-260,-4163,22,40,2],
  [-300,-4450,123,28,3],[-296,-4515,105,29,2],[-324,-4597,67,24,2],
  [-559,-4650,71,6,2],[-513,-4854,44,15,6],[-458,-4857,46,15,6]
])add('base',x,z,w,d,n,0,-.05);
export const riverMasks=[
  ...Array.from({length:49},(_,i)=>{const z=-3610-i*25;return {x:hepingX(z)-8,z,radius:26}}),
  ...Array.from({length:38},(_,i)=>{const z=-2620-i*25;return {x:hepingX(z)-10,z,radius:25}}),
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
  square(k);bridgeWalks(k);promenade(k);gardens(k);ringRoad(k);roundPlaza(k);vehicleYards(k);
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

function ringRoad(k:Kit){
  for(let z=-2615;z>-4835;z-=2){
    if(Math.abs(z+3578)<23||Math.abs(z+4365)<21||Math.abs(z+4802)<20||Math.abs(z+2801)<21||Math.abs(z+3335)<18)continue;
    const mid=(hepingX(z)+hepingX(z,false))/2;
    const yaw=Math.atan((hepingX(z+1)-hepingX(z-1))/2);
    const w=(hepingX(z)-hepingX(z,false))*Math.cos(yaw)-9.4;
    k.box(0x748e49,mid,.006,z,w,.24,2.04/Math.cos(yaw),'trim',yaw);
    if((z+2615)%14===0)avenue(k,mid,z,.84,true);
    for(const s of [-1,1]){
      const x=hepingX(z,s>0),a=Math.atan((hepingX(z+1,s>0)-hepingX(z-1,s>0))/2);
      const u=x+s*7.75/Math.cos(a);
      k.box(0xbab5aa,u,-.026,z,6.65,.29,2.04/Math.cos(a),'box',a);
      k.box(0xe0d9cc,x+s*4.55/Math.cos(a),.091,z,.29,.14,2.04/Math.cos(a),'trim',a);
      if((z+2615)%12===0){
        const tree=x+s*5.8/Math.cos(a);
        k.box(0x645746,tree,.13,z,1.5,.06,1.5,'trim',a);
        avenue(k,tree,z,.83+k.rand()*.17,true);
      }
      if((z+2621)%36===0){
        const pole=x+s*5.45/Math.cos(a);
        k.rod(iron,[pole,0,z],[pole,9,z],.105,'pole');
        k.rod(iron,[pole,8.7,z],[pole-s*3.6,9.65,z],.075);
        k.box(ivory,pole-s*3.8,9.65,z,1.25,.14,.42);
      }
    }
  }
  for(const [z,label] of [[-2801,'四平路'],[-3335,'红星路'],[-3578,'北环路'],[-4365,'舜都路']] as const){
    for(const side of [-1,1]){
      const p=z+side*24,x=hepingX(p,side>0),u=x+side*10.7;
      for(let j=-5;j<=5;j++)k.box(ivory,x+j*.77,.053,p,.4,.02,3.6,'flat');
      k.rod(iron,[u,0,p],[u,7.5,p],.12,'pole');
      k.rod(iron,[u,7.25,p],[x,7.25,p],.11);
      k.box(iron,x,6.8,p,2.25,.81,.46);
      for(let j=-1;j<=1;j++)k.rod(j===1?0x46c698:0x292d2d,[x+j*.71,6.8,p-.25],[x+j*.71,6.8,p+.25],.26);
      k.box(0x225994,u,4,p,4.7,1.1,.18);
      lettering(k,label,[u,4,p+side*.11],4.65,1.09,side>0?0:Math.PI,0x225994);
    }
  }
  for(let i=0;i<6;i++){
    const z=-2887-i*57;
    path(k,[[-972,z],[-796,z]],5,0xa7a59b);
    for(let x=-960;x<-790;x+=19)avenue(k,x,z+4,.85,true);
  }
  for(let i=0;i<18;i++){
    const x=-736+3*i,z=-2855-i*25;
    avenue(k,x+20,z,1.09,true);
    avenue(k,x+28,z-5,.79,true);
  }
}

// Large west-bank circular paving visible inside the bend of Weihe Left
// Road. Do not assign a scenic-area name or duplicate the island monument.
function roundPlaza(k:Kit){
  path(k,[[-365,-3082],[-341,-3118],[-319,-3154],[-319,-3180]],8,0xd4bfa0);
  path(k,[[-334,-3345],[-333,-3384],[-330,-3430],[-330,-3526]],8,0xd4bfa0);
  path(k,[[-473,-3052],[-473,-3197],[-455,-3278],[-431,-3318],[-393,-3353],[-338,-3385]],5,0xb77962);
  path(k,[[-472,-3197],[-416,-3197],[-374,-3230]],7,0xd4bfa0);
  for(const side of [-1,1]){
    path(k,[[-330+side*47,-3523],[-332-side*46,-3410]],5,0xcdbca4);
    path(k,[[-330+side*49,-3523],[-332+side*49,-3410]],5,0xcdbca4);
    for(let i=0;i<11;i++)avenue(k,-331+side*58,-3520+i*11,.93,true);
  }
  for(let u=-106;u<=106;u+=4)for(let v=-106;v<=106;v+=4){
    const r=Math.hypot(u,v),x=-319+u,z=-3248+v;
    if(r>108||r>91&&r<101)continue;
    const ray=Math.atan2(u,v);
    const bed=r>43&&r<83&&((ray>.18&&ray<.66)||(ray>1.03&&ray<1.42)||(ray<-.16&&ray>-.74));
    const color=bed?0x568252:r>101?0x9a8270:Math.floor(r/8)%2?0xd3c3a6:0xdccdb6;
    k.box(color,x,-.043,z,4.01,.31,4.01,'promenade');
    if(bed&&u%12===2&&v%12===2)k.box(0x657843,x,.47,z,3.24,.81,3.24);
  }
  for(const r of [5,9,14,22,25,29])for(let j=0;j<100;j++){
    const t=j*Math.PI/50;
    const rad=r===29?r+2*Math.cos(t*12):r;
    k.box(r===9||r===22?0xb5855c:0x64564c,-334+rad*Math.cos(t),.137,-3290+rad*Math.sin(t),.93,.05,rad*.066,'flat',-t);
  }
  for(let j=0;j<64;j++){
    if(j%16<2||j%16>13)continue;
    const a=j*Math.PI/32,x=-319+96*Math.sin(a),z=-3248+96*Math.cos(a);
    avenue(k,x,z,.88+k.rand()*.41,true);
    k.box(0x5d7b3c,x,.45,z,7,.9,2,'trim',a);
    if(j%4===0){
      k.rod(iron,[x,0,z],[x,5,z],.076,'pole');
      k.put('bulb',ivory,[x,5.16,z],[.38,.38,.38]);
    }
  }
}

function vehicleYards(k:Kit){
  // Light roofs in the satellite view are long aligned vehicle rows with
  // access aisles. Keep a clear aisle between them and the main street.
  for(const side of [-1,1]){
    const start=side<0?-4286:-4095, end=-3910;
    for(let z=start;z<end;z+=16){
      const edge=hepingX(z,side>0)+side*22;
      const extent=side<0?-578:-302;
      const slots=Math.min(55,Math.floor(side*(extent-edge)/3.1));
      for(let j=0;j<slots;j++){
        const x=edge+side*j*3.1;
        k.box(0xaaa8a1,x,-.08,z,3.11,.28,15.99,'trim');
        k.box(ivory,x+1.49,.07,z,.09,.018,7,'flat');
        if(j%11===5||k.rand()<.19)continue;
        const paint=k.pick([0xd8d9d3,0xe1dfd9,0xf2efe7,0x989d9b,0x555d66]);
        k.box(0x404344,x,.43,z,2.06,.76,5.8,'box');
        k.box(paint,x,1.25,z+.6,2.22,1.94,4.71);
        k.box(0x42505b,x,1.34,z-2.25,2.16,1.38,1.26);
        k.box(paint,x,1.99,z-2.25,2.23,.16,1.33);
        k.box(paint,x,.79,z-2.72,2.19,.64,.45);
      }
    }
  }
  for(let z=-4570;z<-4385;z+=10){
    const x=hepingX(z)+18;
    avenue(k,x,z,1.05,true);
    k.box(0x57703b,x,.48,z,2,.89,10.2,'trim',-.21);
  }
  // Lawn inside the mapped oval outside the campus. The separate college
  // landmark retains its historic local origin and its own entry collision.
  for(let u=-14;u<=14;u+=2)for(let v=-14;v<=14;v+=2){
    const d=Math.hypot(u,v);
    if(d>14)continue;
    k.box(d>12?0xbab6aa:d>9?0x567038:0x859451,-293+u,.035,-4804+v,2,.28,2,'box');
  }
  for(const s of [-1,1])for(let i=0;i<8;i++){
    const x=-352+i*4,z=-4802+s*18;
    k.box(0x53713c,x,.41,z,4,.84,1.66);
    if(i%3===1)avenue(k,x,z,1.07,true);
  }
}
