import {riverBoxes,riverMasks,riverDistrict} from './river';
import * as T from 'three';
import type {AnchorSpec,BuildingTuple} from '../../types/world';
import {terrainField} from '../../world/terrain';
import {hepingX} from '../../world/hepingRoad';
import {Kit,ivory,iron,type XYZ} from './kit';
import {avenue,leafSpray} from './trees';
import {block,car,lettering,panels,type Wing} from './east';

// Hand-read z18 roofs. Keep the curved NW footprint at Fanrong and the
// original retail buildings south of Beiguan in the ordinary building layer.
const rows:Wing[]=[];
// The 39.24 m parcel north of Mizhou contains four separate towers.
add('tower',[[-199,-1064,34,16,12],[-153,-1070,36,16,12],
  [-205,-1123,34,16,12],[-157,-1129,36,16,12],[-472,-1018,63,17,13],
  [-302,-1016,29,17,12],[-357,-984,70,19,10]]);
add('base',[[-298,-1057,42,14,4,1],[-342,-1036,37,15,5,1],[-387,-1044,50,16,5,1],
  [-277,-986,13,39,3,2],[-427,-980,15,32,2,2]]);
function add(kind:Wing[0],data:number[][]){
  for(const [x,z,w,d,n,front] of data)rows.push([kind,x,z,w,d,n,front]);
}
add('base',[
  [-300,193,12,32,2,-2],[-297,156,12,35,2,-2],[-293,107,12,40,2,-2],
  [-289,63,12,36,3,-2],[-285,15,13,33,2,-2],[-280,-32,13,38,2,-2],
  [-274,-89,15,60,3,-2],[-269,-142,13,37,3,-2],
  [-359,182,12,35,2,2],[-354,141,11,37,2,2],[-343,78,11,30,2,2],
  [-339,41,11,38,2,2],[-334,7,11,27,2,2],[-328,-59,11,46,2,2],
  [-324,-115,12,59,3,2],[-319,-160,12,25,3,2],
  [-316,-204,13,41,2,2],[-313,-248,13,38,2,2],
  [-237,-199,56,10,1],[-201,-383,48,11,2,1],[-440,-363,130,10,2,1],
  [-305,-488,12,47,3,2],[-326,-502,11,51,2],[-308,-538,31,17,2,2],
  [-211,-669,48,10,2,-2],[-187,-810,39,31,2],[-144,-813,36,22,3],
]);
add('tile',[
  [-423,199,52,15,6],[-424,169,53,16,6],[-395,95,43,14,5],
  [-412,64,57,15,6],[-379,34,60,14,5],[-438,33,51,14,5],
  [-440,-6,54,15,5],[-443,-49,58,16,6],[-447,-88,59,16,6],
  [-371,-92,62,15,6],[-372,-128,63,14,6],[-374,-166,61,13,4],
  [-372,-194,70,15,5],[-374,-231,69,16,5],[-352,-268,30,13,3],
  [-253,188,65,14,4],[-254,170,69,13,2],[-257,139,63,16,6],
  [-242,99,32,16,5],[-199,88,48,14,6],[-198,64,46,14,6],
  [-256,47,46,16,4],[-200,42,46,15,5],[-221,6,57,16,5],
  [-241,-55,47,15,4],[-214,-82,47,16,4],[-217,-120,46,16,4],
  [-207,-148,67,16,5],[-238,-183,46,15,5],[-182,-262,53,15,5],
  [-150,-449,50,15,5],[-152,-491,54,15,5],[-148,-535,55,14,5],
  [-148,-574,53,15,5],[-146,-614,54,16,5],[-144,-656,53,15,5],
  [-144,-693,52,16,5],[-144,-724,52,16,5],[-194,-693,41,16,5],
  [-194,-724,41,16,5],[-139,-851,44,14,5],
]);
add('tower',[
  [-383,168,27,16,9],[-384,-3,47,17,13],[-379,-47,45,18,13],
  [-243,-229,44,17,13],[-242,-278,43,19,16],[-187,-295,58,17,14],
  [-223,-414,59,21,15],[-151,-400,53,16,14],[-213,-480,58,18,17],
  [-208,-528,57,19,16],[-205,-575,53,17,17],[-201,-635,54,18,16],
  [-200,-758,45,15,12],
  [-413,-391,54,17,16],[-408,-445,54,17,16],[-401,-499,55,17,16],
  [-396,-554,55,17,16],[-393,-617,55,17,17],[-388,-674,56,18,17],
  [-474,-391,53,17,16],[-468,-445,53,17,16],[-461,-499,53,17,16],
  [-456,-554,53,17,16],[-452,-617,53,17,17],[-449,-674,53,17,17],
  [-318,-731,48,17,10],[-383,-719,64,19,13],
]);

// x,z,width,depth,height. Split L plans along their re-entrant corners.
const mall=[[-343,-812,90,78,21],[-402,-798,27,106,30.29]];
const hotel=[[-291,-594,15,60,16.01],[-319,-615,29,22,11],[-307,-580,16,28,8]];
const offices=[[-196,-839,35,14,44.25],[-142,-779,38,14,28]];
const solids=[...mall,...hotel,...offices,...rows.map(([,x,z,w,d,n])=>[x,z,w,d,n*3.1])];
export const northMasks=[
  ...riverMasks,
  ...[[-169.4,-1094],[-366.7,-788.4],[-307.1,-600.1],[-173.4,-814.4],[-446.6,-83.6]].map(([x,z])=>({x,z,radius:4})),
  ...Array.from({length:65},(_,i)=>{const z=239-25*i;return {x:hepingX(z)-6,z,radius:28}}),
  ...solids.map(([x,z])=>({x,z,radius:6}))
];
export const northBoxes:BuildingTuple[]=[...riverBoxes];
for(const [x,z,w,d,h] of solids){
  const a=Math.ceil(w/21),b=Math.ceil(d/21);
  for(let i=0;i<a;i++)for(let j=0;j<b;j++)
    northBoxes.push([x+w*((i+.5)/a-.5),z+d*((j+.5)/b-.5),w/a,d/b,h,0,1]);
}

function landmark(k:Kit,plan:number[],type:'mall'|'hotel'|'office'){
  const [x,z,w,d,h]=plan;
  const y0=terrainField.getHeight(x,z), red=0xa62b32, brass=0xc8a36a, blue=0x355466;
  const shop=type==='mall', inn=type==='hotel';
  const wall=shop?0xd3b99b:inn?0xe9dfca:0xcccac4;
  k.box(wall,x,h/2-1,z,w,h+2,d,'box');
  k.box(inn?0x24579f:iron,x,h+.1,z,w+.6,.32,d+.6);
  k.shade(x,z,.1,w+10,d+10);
  for(const side of [1,2,-1,-2]){
    const s=Math.sign(side), end=Math.abs(side)===1;
    const span=end?w:d, yaw=end?(s>0?0:Math.PI):s*Math.PI/2;
    function at(u:number,y:number,v:number):XYZ{
      const px=x+s*(end?u:w/2+v),pz=z+s*(end?d/2+v:-u);
      return [px,y+y0-terrainField.getHeight(px,pz),pz];
    }
    const panel=(c:number,u:number,y:number,v:number,a:number,b:number,l:number,key='trim')=>
      k.put(key,c,at(u,y,v),[a,b,l],yaw);
    const main=shop?plan===mall[0]&&(side===2||side===-1):inn&&plan===hotel[0]&&side===2;
    const count=Math.ceil(span/(shop?5.4:3.6)),pitch=span/count;
    const floors=shop?Math.round(h/5):Math.round(h/3.25),level=h/floors;
    for(let j=0;j<count;j++){
      const u=(j+.5)*pitch-span/2;
      panel(shop?0x927664:ivory,u-pitch/2,h/2,.09,.24,h,.29);
      for(let f=0;f<floors;f++){
        const y=(f+.52)*level;
        if(shop&&f>0&&j%5>1){
          panel(j%5===3?0xb77956:0xd6c7b1,u,y,.1,pitch-.3,level-.18,.28);
        }else{
          const a=f&&!shop?pitch*.67:pitch-.18;
          panel(iron,u,y,.08,a+.2,level*.77,.21);
          panel(blue,u,y,.21,a,level*.67,.08,'glass');
          panel(ivory,u,y,.28,.07,level*.68,.07);
          panel(ivory,u,y+level*.15,.28,a,.075,.08);
          if(!f)panel(brass,u+.14,1.35,.34,.055,.59,.08);
        }
      }
    }
    panel(iron,0,.34,.16,span,.45,.32);
    panel(shop?red:brass,0,h-.46,.28,span,.76,.62);
    panel(ivory,0,h,.34,span+.56,.23,.82);
    if(!main)continue;
    const width=shop?26:14;
    panel(blue,0,h*.5,.54,width,h-.95,.65,'glass');
    for(let j=-5;j<=5;j++)panel(inn?brass:ivory,j*width/10,h*.5,.93,.16,h-.84,.31);
    for(let i=1;i<floors;i++)panel(iron,0,i*level,.95,width,.25,.31);
    panel(shop?red:0x614335,0,h-3,1.15,width+5,3.96,.49);
    lettering(k,shop?'利群购物广场':'华洋大酒店',at(0,h-3,1.42),width+4,3.86,yaw,shop?red:0x614335);
    panel(iron,0,4.24,3,width+2,.56,6.3);
    panel(brass,0,4.24,6.2,width+2,.42,.14);
    for(let j=-4;j<=4;j++)panel(ivory,j*width/9,3.94,3.4,.13,.12,5.5,'glass');
    for(const t of [-1,1]){
      panel(inn?brass:iron,t*(width/2-.6),2,5.3,.59,4,.59,'box');
      panel(iron,t*(width/2-.6),.39,5.3,.86,.78,.86);
      if(shop){
        const u=t*23;
        panel(iron,u,11,.43,10,12,.55);
        panel(t>0?0x376c78:0xb04c33,u,11,.75,9.55,11.55,.1);
        lettering(k,t>0?'百 货':'超 市',at(u,11,.84),9.2,3.6,yaw,t>0?0x376c78:0xb04c33);
        for(let j=0;j<4;j++)panel(brass,u,6.2+j*.28,.86,8-j,.11,.08);
      }
    }
  }
  if(plan===mall[0]){
    k.box(blue,x,h+.55,z,31,1,23);
    for(let j=-7;j<=7;j++)k.box(ivory,x+2*j,h+1.08,z,.16,.2,23);
    for(const a of [-1,1])for(let j=-2;j<=2;j++){
      k.box(0xb5b0a9,x+32*a,h+.8,z+j*10,4,1.5,6);
      k.box(iron,x+32*a,h+1.58,z+j*10,3,.14,5);
    }
  }
}

// Paving in short strips follows the DEM under both forecourts.
function court(k:Kit,x:number,z:number,w:number,d:number){
  for(let i=2;i<w;i+=4)for(let j=2;j<d;j+=4)
    k.box(k.pick([0xaaa79e,0xaba8a1,0xb0aca4]),x+i,.005,z+j,3.99,.15,3.99,'box');
}
function parking(k:Kit,x:number,z:number,n:number){
  for(let i=0;i<n;i++){
    const p=x+i*2.8;
    k.box(ivory,p-1.39,.092,z,.09,.02,5.5,'flat');
    k.box(ivory,p,.092,z-2.7,2.8,.02,.09,'flat');
    if(k.rand()<.65){
      car(k,p,z);
      for(const side of [-1,1]){
        for(const dz of [-1.46,1.46]){
          k.rod(0x24262b,[p+side*.71,.36,z+dz],[p+side*.98,.36,z+dz],.35);
          k.rod(0x9ca3a7,[p+side*.98,.36,z+dz],[p+side*.99,.36,z+dz],.19);
        }
        k.box(iron,p+side*.89,1.33,z,.05,.6,.15);
      }
    }
  }
}
function frontage(k:Kit){
  court(k,-434,-906,156,56);court(k,-298,-850,36,96);
  court(k,-283,-626,8,68);court(k,-330,-604,20,36);
  for(const z of [-888,-874,-862])for(const x of [-421,-374,-327])parking(k,x,z,x===-374?10:13);
  // Pedestrian aisle through all three parking rows, in line with the doors.
  for(let z=-898;z<-855;z+=2){
    k.box(0xb78c68,-343,.085,z,4,.028,2,'flat');
    for(const s of [-1,1])k.box(ivory,-343+s*2,.105,z,.12,.025,2,'flat');
    if(z%12===0)for(let i=0;i<4;i++)k.box(ivory,-343,.107,z+i*.8,3.6,.014,.36,'flat');
  }
  for(const x of [-382,-356,-331,-305]){
    for(const z of [-900,-854]){
      k.box(0x8f8477,x,.38,z,4,.62,2);
      k.box(0x55713f,x,.86,z,3.93,.67,1.97);
      avenue(k,x,z,.76,true);
    }
  }
  for(const x of [-353,-350,-347,-339,-336,-333]){
    k.rod(iron,[x,.1,-858],[x,.86,-858],.14,'pole');
    k.rod(ivory,[x,.68,-858],[x,.78,-858],.15);
  }
  for(const z of [-836,-824,-791,-777])parking(k,-277,z,5);
  parking(k,-326,-596,3);
  for(const z of [-845,-827,-788,-768]){
    k.box(0x766e5e,-263,.33,z,2,.52,12);
    k.box(0x506536,-263,.81,z,2.1,.66,12.1);
    avenue(k,-263,z,1,true);
  }
  // North-facing freestanding directory at the parking entrance.
  for(const x of [-298,-293])k.box(iron,x,4,-894,.33,8,.39,'box');
  k.box(0xa62b32,-295.5,6.8,-894,7,3,.64);
  lettering(k,'利群',[-295.5,6.8,-894.35],6.8,2.9,Math.PI,0xa62b32);
}

function streets(k:Kit){
  for(const s of [-1,1]){
    const edge=(z:number)=>hepingX(z,s>0)+s*6.18;
    for(let z=261;z>=-2166;z-=2){
      const x=edge(z), angle=Math.atan((edge(z+1)-edge(z-1))/2);
      if(Math.abs(z+1399)<8||Math.abs(z+1743)<10||Math.abs(z+1902)<9||Math.abs(z-224)<8||Math.abs(z+336)<79||Math.abs(z+171)<6||Math.abs(z+935)<40)continue;
      const ramp=[-1230,120,15,-27,-78,-181,-465,-549,-594,-648,-709,-805,-875].some(a=>Math.abs(z-a)<5);
      const level=ramp?.065:.15;
      k.box(0xbab6ab,x+s*3.2,level-.15,z,6.4,.30,2.04,'box',angle);
      k.box(ivory,x+s*.12,level-.085,z,.23,.21,2.02,'trim',angle);
      k.box(0x827c73,x+s*3.2,level+.006,z,6.4,.012,.023,'flat',angle);
      if(ramp)continue;
      for(let j=0;j<3;j++)k.box(0x9a8a64,x+s*(3.25+j*.11),.166,z,.068,.02,2.02,'flat',angle);
      if((z-1)%12===0){
        k.box(0x645846,x+s*1.3,.165,z,1.6,.06,1.62);
        avenue(k,x+s*1.3,z,.82+k.rand()*.27,true);
      }
      if((z-7)%36===0){
        const p=x+s*1.4;
        k.rod(iron,[p,.1,z],[p,8.7,z],.104,'pole');
        k.rod(iron,[p,8,z],[p-s*2.8,9.1,z],.076);
        k.box(ivory,p-s*3,9.08,z,1.33,.14,.46,'glass');
        k.box(iron,x-s*.3,.045,z,.43,.026,.82,'flat');
      }
    }
  }
  for(const [z,label] of [[224,'北关街'],[-336,'繁荣路'],[-935,'密州东路']] as const){
    const c=(hepingX(z)+hepingX(z,false))/2;
    for(const s of [-1,1]){
      const p=z+s*(z===224?11:24);
      const cx=(hepingX(p)+hepingX(p,false))/2;
      for(let i=-11;i<=11;i++)k.box(ivory,cx+i,.056,p,.48,.016,4.1,'flat',-.088);
      const x=c+s*(z===224?16:24);
      k.rod(iron,[x,.1,p],[x,7.2,p],.13,'pole');
      k.rod(iron,[x,7,p],[cx,7,p],.1);
      k.box(iron,cx+s*5,6.51,p,2.45,.83,.44);
      for(let j=-1;j<=1;j++)k.rod(j===1?0x39ae78:0x25292c,[cx+s*5+j*.72,6.5,p-.26],[cx+s*5+j*.72,6.5,p+.26],.27);
      k.box(0x245995,x,3.75,p,4.5,1,.19);
      for(const t of [-1,1])lettering(k,label,[x,3.75,p+t*.11],4.46,.98,t>0?0:Math.PI,0x245995);
    }
  }
  // Tree belts between the Mizhou carriageway and parking, broken at entries.
  for(let x=-480;x<-265;x+=4){
    if([-434,-357,-343,-286].some(p=>Math.abs(p-x)<5))continue;
    const z=-905+(x+280)*.024;
    k.box(0x787970,x,.22,z,4,.4,3.8);
    k.box(0x52683d,x,.59,z,4,.59,3.6);
    if(x%12===0)avenue(k,x,z,.94,true);
  }
  // Small traffic islands inside the four slip roads. Keep the diagonal
  // links and both through lanes clear.
  for(const [x,z] of [[-307,-359],[-259,-359],[-308,-312],[-261,-314]]){
    for(let i=-2;i<=2;i++){
      const width=11-3*Math.abs(i);
      k.box(0xb8b09e,x,.16,z+2*i,width,.29,2);
      k.box(0x577043,x,.41,z+2*i,width-.3,.31,2);
    }
    for(const t of [-1,1])k.put('stone',0x658042,[x+t*2,.84,z],[1.7,.91,1.65]);
  }
  for(const [x,z] of [[-350,-351],[-367,-351],[-384,-351],[-404,-351],[-424,-351],[-444,-351],
    [-345,-317],[-363,-317],[-211,-353],[-196,-353],[-178,-353],[-258,-402],[-253,-389],
    [-258,-267],[-236,-313],[-222,-314],[-205,-315],[-315,-287],[-303,-396]]){
    avenue(k,x,z,.92,true);
  }
  // Beiguan east return towards Chaoran Terrace. Keep the existing road.
  for(let x=-312;x<-132;x+=2){
    const z=224.26+(x+328.45)*.027;
    for(const s of [-1,1]){
      k.box(0xb8b5ad,x,.015,z+s*7.6,2.024,.27,5.5,'box',-.027);
      if(x%32===0)continue;
      k.box(0x465f35,x,.42,z+s*5.6,2.01,.58,1.1);
    }
    if(x%14===0)avenue(k,x,z+5.9,.83,true);
    if(x%28===0){
      const p=z-6;
      k.rod(iron,[x,0,p],[x,6.8,p],.12,'pole');
      for(const t of [-1,1]){
        k.rod(iron,[x,6,p],[x+t*1.24,6.37,p],.07);
        k.rod(iron,[x+t*1.24,6.37,p],[x+t*1.41,5.99,p],.068);
        k.box(ivory,x+t*1.41,5.92,p,.64,.14,.47,'glass');
      }
    }
  }
  for(let i=0;i<17;i++){
    const x=-217+i*1.07,z=219.9+(x+217)*.027;
    k.box(ivory,x,.66,z,.24,1.07,.38,'box');
    k.box(0x247060,x,1.13,z,.25,.16,.39);
  }
}

export function buildNorth(anchor:AnchorSpec,parent:Kit){
  const k=new Kit(anchor);
  k.root.name='heping_beiguan_mizhou';
  k.define('glass',new T.BoxGeometry(),parent.windows,false);
  panels(k);leafSpray(k);
  rows.forEach(r=>block(k,r));
  mall.forEach(r=>landmark(k,r,'mall'));
  hotel.forEach(r=>landmark(k,r,'hotel'));
  offices.forEach(r=>landmark(k,r,'office'));
  streets(k);frontage(k);courtyards(k);grove(k);riverDistrict(k);
  return k.finish();
}

// Local streets rotate with the red tile rows. u increases east along the
// eaves, v south along the alleys. The screen grid is not a parcel survey.
const tilt=.132, cs=Math.cos(tilt), sn=Math.sin(tilt);
const grid=(u:number,v:number):[number,number]=>[-268+u*cs+v*sn,-1230-u*sn+v*cs];
type RowHouse={u:number,v:number,w:number,d:number,h:number,shop:boolean};
const houses:RowHouse[]=[];
function house(u:number,v:number,w:number,d:number,h:number,shop=false){
  houses.push({u,v,w,d,h,shop});
  const n=Math.ceil(w/18);
  for(let j=0;j<n;j++)northBoxes.push([...grid(u+w*((j+.5)/n-.5),v),w/n,d,h,tilt,1]);
}
for(const s of [-1,1]){
  for(let i=-8;i<(s===1?4:7);i++){
    const v=i*18+9;
    for(let j=0;j<(s===1?2:3);j++)house(s*(61+57*j),v,48,8,3.35+.25*((j+i+9)%3));
    house(s*29,v,10,14,i%3===0?9.4:6.5,true);
  }
}

// Dense red-tile strip east of the workshops.
for(let i=0;i<8;i++)for(let j=0;j<4;j++)
  house(112+j*57,-317+16*i,48,8,3.4+(i%3)*.18);

function courtyards(k:Kit){
  const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),tilt);
  const pitch=new T.Vector3(1,0,0);
  for(const {u,v,w,d,h,shop} of houses){
    const [x,z]=grid(u,v),base=terrainField.getHeight(x,z);
    const at=(a:number,y:number,b:number):XYZ=>{
      const [px,pz]=grid(u+a,v+b);
      return [px,y+base-terrainField.getHeight(px,pz),pz];
    };
    const box=(color:number,a:number,y:number,b:number,l:number,height:number,depth:number,key='trim')=>
      k.put(key,color,at(a,y,b),[l,height,depth],tilt);
    const wall=k.pick([0xc9b6a0,0xd3c7b9,0xb5a798,0xe0d3bf]);
    box(wall,0,h/2-.7,0,w,h+1.4,d,'box');
    box(iron,0,.37,0,w+.1,.65,d+.1);
    if(shop){
      const s=-Math.sign(u);
      box(k.pick([0x52595e,0x426797,0x64665d]),0,h+.14,0,w+.5,.28,d+.22);
      for(const t of [-1,1]){
        box(iron,0,3.6,t*7.05,10.2,.16,.26);
        box(0xc6bfb0,s*4.42,1.7,t*7.15,.23,3.4,.27);
        box(0x756c62,-s*3.5,1.4,t*7.09,2,2.8,.2);
        box(0x675d50,-s*3.5,2.91,t*7.31,2.42,.13,.76);
        k.put('bay3',0xffffff,at(0,4.98,t*7.06),[3,1.71,1],tilt+(t>0?0:Math.PI));
        box(0xaba398,s*3.33,h/2,t*7.13,.13,h,.17);
      }
      for(const j of [-1,1]){
        box(iron,s*5.13,1.63,j*3.5,.34,3,6.7);
        box(0x45616b,s*5.33,1.62,j*3.5,.12,2.74,6.4,'glass');
        box(ivory,s*5.42,1.62,j*3.5,.09,2.8,.09);
        box(k.pick([0x205770,0x944338,0x467177,0x5a483b]),s*5.3,3.55,j*3.5,.65,1.08,6.95);
        for(let f=5;f<h;f+=3)
          k.put('bay2',0xffffff,at(s*5.04,f,j*3.5),[4.7,1.68,1],tilt+s*Math.PI/2);
      }
      continue;
    }
    const tile=k.pick([0xa4523a,0x994d37,0xbb6546,0x904536,0xa74a30]);
    for(const s of [-1,1]){
      k.put('trim',tile,at(0,h+.66,s*2),[w+.6,.24,4.7],
        rot.clone().multiply(new T.Quaternion().setFromAxisAngle(pitch,s*.31)));
      box(0x6d4032,0,h,s*4.16,w+.5,.16,.34);
    }
    // Close both gables under the two sloping eaves, with a high vent
    // and recessed side windows looking into the lanes.
    for(const t of [-1,1]){
      for(let j=0;j<8;j++)box(wall,t*23.91,h+j*.16+.08,0,.2,.18,7.78-j*.96);
      box(iron,t*24.04,h+.33,0,.1,.42,.78);
      for(let j=-1;j<=1;j++)box(0xd5c8b9,t*24.1,h+.33,j*.2,.06,.44,.06);
      box(0x837b6c,t*24.06,h*.5,-3.58,.15,h,.15);
      box(iron,t*24.03,1.96,.7,.14,1.48,1.94);
      k.put('bay2',0xffffff,at(t*24.12,1.96,.7),[1.81,1.35,1],tilt+t*Math.PI/2);
      box(0xaba49a,t*24.12,1.18,.7,.34,.16,2.2);
      box(0x83574a,t*24.24,2.84,.7,.7,.12,2.25);
    }
    box(0x834334,0,h+1.38,0,w+.7,.23,.42);
    for(let j=-20;j<24;j+=8){
      box(0xa7937e,j-4,h/2,4.08,.22,h,.24);
      box(0x654839,j-2,1.29,4.08,1.65,2.58,.16);
      box(0xc9b171,j-1.5,1.24,4.19,.087,.35,.08);
      box(iron,j+1.6,1.82,4.1,3.44,1.86,.21);
      k.put('bay'+Math.floor(k.rand()*5),0xffffff,at(j+1.6,1.82,4.22),[3.24,1.64,1],tilt);
      box(0x997f6e,j-4,h+.24,0,.16,.54,5.2);
      if(k.rand()<.44){
        box(0x475e6c,j,h+1.4,1.86,2.1,.24,1.6);
        k.rod(ivory,at(j-1,h+1.78,1.18),at(j+1,h+1.78,1.18),.24);
      }
      if(k.rand()<.32)box(0x536f85,j,2.81,5.07,5,.17,2.15);
    }
  }
  for(const u of [-146.5,-89.5,89.5]){
    for(let v=-147;v<(u<0?129:72);v+=3){
      const [x,z]=grid(u,v);
      k.box(0xa79e91,x,-.04,z,8.5,.2,3.06,'box',tilt);
      if((v+147)%36===0)avenue(k,x-3.4,z,.57,true);
    }
  }
  for(let u=-201;u<=144;u+=3){
    const [x,z]=grid(u,0);
    if(Math.abs(u)>21)k.box(0xababa5,x,-.03,z,3.06,.23,7,'box',tilt);
  }
}

function grove(k:Kit){
  // Green square on the NE corner. Leave the axial walks open.
  for(let x=-211;x<=-123;x+=4)for(let z=-1027;z<=-963;z+=4){
    const r=Math.hypot(x+167,z+995);
    const path=r<12||Math.abs(x+167)<4||Math.abs(z+995)<4;
    k.box(path?0xc8b99d:k.pick([0x7c944c,0x788f49,0x799346]),x,-.05,z,4,.26,4,'box');
    if(!path&&r>16&&k.rand()<.18)avenue(k,x,z,.88+k.rand()*.48,true);
  }
  for(const x of [-179,-155])for(const z of [-1003,-987]){
    k.box(iron,x,.3,z,.48,.52,3,'box');
    for(let j=-2;j<=2;j++)k.box(0x895d40,x+j*.14,.59,z,.12,.1,3.18);
  }
  for(let x=-488;x<-265;x+=12)avenue(k,x,-954+.024*(x+260),.94,true);
  court(k,-422,-1004,56,44);
  for(const z of [-972,-988])parking(k,-416,z,15);
  court(k,-222,-1048,96,16);
  parking(k,-206,-1042,23);
  for(const z of [-1081,-1141])for(const x of [-213,-191,-162,-139])avenue(k,x,z,.9,true);
}
