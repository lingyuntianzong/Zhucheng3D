import * as T from 'three';
import type { AnchorSpec, BuildingTuple } from '../../types/world';
import { terrainField } from '../../world/terrain';
import { edgeZ, medianZ } from '../../world/renminRoad';
import { Kit, ivory, iron } from './kit';
import { avenue, leafSpray } from './trees';

// Z18 roof rows in project metres. Heights beyond Dongguan are typological,
// not measurements. Keep a separate footprint for every occupied wing.
type Kind = 'court'|'tile'|'bank'|'school'|'mall'|'tower'|'base';
export type Wing = [Kind,number,number,number,number,number,number?,string[]?];
const wings:Wing[]=[];
function row(kind:Kind, data:number[][]) {
  for(const [x,z,w,d,n,front] of data) wings.push([kind,x,z,w,d,n,front]);
}
row('court',[
  [81,378,29,13,6],[132,377,56,14,6],[78,415,35,14,6],[135,415,55,14,6],
  [77,451,43,14,6],[136,450,55,14,6],[75,493,45,14,6],[148,487,37,14,6]
]);
row('tile',[[35,499,27,14,4],[70,585,49,15,5],[70,608,50,12,4],[179,590,60,14,5],
  [179,619,58,14,5],[179,651,59,14,6],[229,610,34,11,4],[230,638,32,14,5],
  [280,590,42,16,5],[326,588,33,18,7],[328,627,48,15,5],[365,607,14,32,6],
  [364,668,29,15,4],[782,605,47,17,6],[782,641,44,15,6]]);
wings.push(['base',73,511,46,16,2,1],['base',106,512,17,15,2,1],['base',146,512,34,15,2,1,['中国体育彩票']],
  ['base',74,566,48,14,2,-1],['tile',124,570,44,16,5,-1,['海王健康医药','京东电脑数码','美皓口腔']],
  ['base',181,570,63,13,2,-1],['tile',231,581,31,25,6,-1,['好黑鸭']],
  ['base',277,576,36,11,2,-1],['base',325,573,38,10,2,-1]);
// The quadrilateral in the source includes the ICBC yard. East shed and canopy
// are separate from the south office slab and north annex.
row('bank',[[199,491,46,18,6,1],[192,468,34,10,4],[235,472,9,25,3]]);
row('school',[[301,460,76,15,5],[269,489,12,43,5],[334,489,12,43,5],[360,502,25,21,4,1]]);
// Short return streets on both sides of the junction.
row('tile',[[365,376,36,16,5],[362,403,34,16,5],[361,432,35,14,5],
  [363,459,29,12,4],[457,376,44,22,3],[275,622,27,13,3],[275,646,27,13,3],
  [308,669,44,12,3],[312,689,43,12,3],[70,632,48,13,3],[70,653,48,14,3],
  [452,686,39,13,4],[500,686,47,14,4],[550,687,47,14,4]]);
row('mall',[[469,445,65,94,3,1]]);
row('tower',[
  [542,501,47,17,16,1],[610,504,47,17,15,1],[695,510,54,17,18,1],[789,514,100,17,14,1],
  [538,435,45,16,16],[596,437,35,16,14],[685,443,72,17,17],[813,466,46,18,12],
  [516,375,65,17,15],[588,387,54,17,17],[695,396,78,17,15],[761,403,38,16,17],
  [462,595,50,17,13,-1],[542,599,80,17,17,-1],[624,604,52,17,18,-1],
  [680,606,22,17,16,-1],[724,607,40,17,17,-1],[458,650,28,16,14],
  [509,653,44,16,16],[568,656,52,16,17],[628,658,39,16,16],[709,663,69,16,18]
]);
row('base',[[574,517,122,8,2,1],[687,523,74,8,2,1],[789,526,100,7,2,1],
  [465,579,57,13,2,-1],[545,582,92,13,2,-1],[627,586,62,13,2,-1],[702,589,84,13,2,-1]]);

// Replace only the old source centroids and legacy filler along the frontage.
export const eastMasks = [
  ...wings.map(([,x,z])=>({x,z,radius:5})),
  {x:208,z:485,radius:6},{x:312,z:482,radius:5},{x:473,z:447,radius:6},
  ...Array.from({length:29},(_,i)=>({x:24+29*i,z:medianZ(24+29*i),radius:46}))
];
export const eastBoxes:BuildingTuple[]=[];
for(const [,x,z,w,d,n] of wings) {
  const a=Math.ceil(w/24), b=Math.ceil(d/24);
  for(let i=0;i<a;i++) for(let j=0;j<b;j++)
    eastBoxes.push([x+w*((i+.5)/a-.5),z+d*((j+.5)/b-.5),w/a,d/b,n*3.1,0,1]);
}

// One locally drawn repeating window bay per material. Balcony rails, casements,
// AC grilles and curtains share the same instanced plane across the district.
export function panels(k:Kit) {
  for(const [i,color] of ['#476071','#617b83','#364d60','#aa9270','#85a1a9','#334654'].entries()){
    const c=document.createElement('canvas'); c.width=128;c.height=96;
    const g=c.getContext('2d')!;
    g.fillStyle='#413e39';g.fillRect(0,0,128,96);
    g.fillStyle='#deded5';g.fillRect(3,4,123,92);
    for(let j=0;j<3;j++){
      const x=7+j*39;
      g.fillStyle=color;g.fillRect(x,8,36,80);
      g.fillStyle='#ffffff25';g.fillRect(x,9,36,22);
      if((j+i)%4===0) {
        g.fillStyle='#dfd2bca8';g.fillRect(x,10,23,76);
        g.fillStyle='#f5e6d750';g.fillRect(x+4,10,6,76);
      }
    }
    g.fillStyle='#d5d4cb';g.fillRect(5,30,118,3);
    if(i===1||i===4) {
      g.fillStyle='#bbc2bf';for(let u=6;u<128;u+=9) g.fillRect(u,37,2,54);
      g.fillRect(0,36,128,3);g.fillRect(0,73,128,3);
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    k.define('bay'+i,new T.PlaneGeometry(),new T.MeshStandardMaterial({map,roughness:.56}),false);
  }
}

export function block(k:Kit,[kind,x,z,w,d,n,front=0,names=[]]:Wing,angle=0) {
  const high=kind==='tower',court=kind==='court',bank=kind==='bank',mall=kind==='mall';
  const level=mall?4.46:bank?3.75:kind==='base'?3.9:3.08;
  const lobby=front&&!mall&&!bank?1.25:0,h=n*level+lobby;
  const base=terrainField.getHeight(x,z);
  const c=Math.cos(angle),sine=Math.sin(angle);
  const pos=(u:number,y:number,v:number):[number,number,number]=>{
      const px=x+c*u+sine*v,pz=z+c*v-sine*u;
      return [px,y+base-terrainField.getHeight(px,pz),pz];
    };
  const box=(color:number,u:number,y:number,v:number,a:number,b:number,c:number,key='trim')=>
    k.put(key,color,pos(u,y,v),[a,b,c],angle);
  const wall=court?0xd68d64:high?k.pick([0xdcc7ae,0xe6d9c3,0xc4b3a1]):mall?0xb9afa0:bank?0xf4f2e9:kind==='school'?0xe5b995:0xd9dbd6;
  box(wall,0,h/2-1,0,w,h+2,d,'box');
  box(iron,0,h+.08,0,w+.55,.19,d+.55);
  box(ivory,0,h-.19,0,w+.92,.34,d+.92);
  box(high?0x755b50:0x8f8880,0,.44,0,w+.2,1.05,d+.2);
  k.shade(x,z,.12,w+9,d+7,angle);
  for(const face of [1,-1,2,-2]){
    const side=Math.abs(face)===2,s=Math.sign(face),span=side?d:w;
    const yaw=angle+(side?s*Math.PI/2:s===1?0:Math.PI);
    const pt=(u:number,y:number,v:number)=>side?pos(s*(w/2+v),y,-u*s):pos(u*s,y,s*(d/2+v));
    const trim=(c:number,u:number,y:number,v:number,a:number,b:number,l:number,key='trim')=>
      k.put(key,c,pt(u,y,v),[a,b,l],yaw);
    const bays=Math.max(1,Math.floor(span/(side?5:3.55))), pitch=span/bays;
    if(!mall) for(let j=0;j<bays;j++) {
      const u=(j+.5)*pitch-span/2;
      const balcony=!side&&(court||high)&&j%4<2;
      const depth=balcony?.53:.03;
      const bottom=front?level+lobby:0;
      if(balcony)trim(court?0xf1e4cc:0x948578,u,(h+bottom)/2,.23,pitch-.06,h-bottom-.4,.56);
      if(j%4===0)trim(high?0x876957:ivory,u-pitch*.46,(h+bottom)/2,.14,high?.43:.12,h-bottom,.32);
      for(let f=front?1:0;f<n;f++){
        const y=lobby+(f+.54)*level;
        const pane=bank?2:Math.floor(k.rand()*6);
        k.put('bay'+pane,0xffffff,pt(u,y,depth),[pitch*(balcony?.93:side?.38:.69),level*(bank&&f>=4?.86:.61),1],yaw);
        if(!high&&!side){
          trim(ivory,u,y-level*.32,depth,pitch*.83,.14,.31);
          if(!bank&&k.rand()<.24){
            trim(0xb7b9b5,u+pitch*.36,y-.63,depth+.23,.79,.56,.4);
            trim(0x777f7d,u+pitch*.36,y-.63,depth+.444,.45,.39,.05);
          }
        }
      }
    }
    if(mall){
      for(let u=3-span/2;u<span/2;u+=6)trim(0xe1d4bd,u,7,.22,.47,12,.61);
      trim(0x90423a,0,10,.38,span,3,.48);
      trim(0x565b60,0,4.8,.24,span,.84,.78);
    }
    if(face!==front){
      if(front&&!mall){
        for(let i=0;i<bays;i++){
          const u=(i+.5)*pitch-span/2;
          trim(0x7b7971,u,3.16,.11,pitch,.24,.28);
          trim(iron,u,1.61,.06,pitch*.74,2.74,.19);
          trim(0x506364,u,1.79,.18,pitch*.69,2.26,.12);
          trim(ivory,u,1.8,.25,.07,2.26,.08);
          trim(ivory,u,2.32,.25,pitch*.69,.09,.08);
        }
      }
      continue;
    }
    const shops=Math.max(1,Math.round(span/(mall?5:8)));
    const a=span/shops;
    for(let i=0;i<shops;i++){
      const u=(i+.5)*a-span/2;
      trim(iron,u,1.68,.12,a-.19,3.17,.28);
      for(let j=-1;j<=1;j++) {
        trim(k.pick([0x43525b,0x52646a,0x39494b]),u+j*a*.314,1.71,.28,a*.294,2.84,.064,'glass');
        trim(0xb9c6c5,u+j*a*.314,2.63,.34,a*.3,.067,.08);
      }
      trim(ivory,u-a*.5,1.66,.34,.32,3.44,.65);
      if(!bank&&!mall) {
        const color=k.pick([0x254855,0x943936,0x56443a,0x3c655e,0x304a73,0xcab892]);
        trim(color,u,3.77,.39,a-.12,1.19,.8);
        trim(ivory,u,4.38,.53,a,.12,1.18);
        const label=names[i+names.length-shops];
        if(label) lettering(k,label,pt(u,3.77,.81),a-.18,1.12,yaw,color);
        else for(let t=-2;t<=2;t++)trim(0xd7c2a1,u+t*a*.175,3.75,.803,a*.152,.48,.025,'flat');
      }
    }
    if(mall||bank){
      const width=mall?29:22;
      trim(0x596365,0,3.75,1.65,width+4,.68,4.2);
      for(const t of [-1,1])trim(ivory,t*width*.5,1.8,3,.57,3.6,.57);
      if(bank) trim(ivory,0,4.97,.33,width,1.8,.65);
      lettering(k,mall?'百盛超市':'中国工商银行',pt(0,mall?10:4.97,.69),width,mall?2.95:1.78,yaw,mall?0x90423a:0xf1eee4);
    }
  }
  if(court||kind==='tile'&&d<20) {
    const slope=Math.atan(3.6/d);
    for(const s of [-1,1]) k.put('trim',court?0x89483b:0xa45240,pos(0,h+1,s*d/4),
      [w+.82,.32,(d/2+.5)/Math.cos(slope)],new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),s*slope)));
    box(0x874337,0,h+1.96,0,w+.8,.29,.45);
    for(let u=4-w/2;u<w/2-1;u+=5.3){
      box(0x355267,u,h+1.62,1.9,1.94,.31,1.69);
      k.rod(0xd6dad6,pos(u-1,h+2.02,1.26),pos(u+1,h+2.02,1.26),.26);
    }
    if(court)for(let u=6-w/2;u<w/2-2;u+=13){
      box(ivory,u,h+.35,d/2-.69,5.6,.95,1.9);
      for(const s of [-1,1]) k.put('trim',ivory,pos(u+s*1.47,h+1.48,d/2+.2),[3.32,.29,.5],
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-s*.46)));
    }
  } else if(high||mall){
    for(let u=8-w/2;u<w/2-2;u+=17) {
      box(wall,u,h+1.55,-2,6,3,6);
      box(iron,u,h+3.1,-2,6.6,.23,6.6);
    }
    if(mall)box(0x668488,0,h+.44,22,27,.8,19);
  }
}
export function lettering(k:Kit,text:string,p:[number,number,number],w:number,h:number,yaw:number,bg:number){
  k.sign(p,w,h,yaw,(g,a,b)=>{
    g.fillStyle='#'+bg.toString(16).padStart(6,'0');g.fillRect(0,0,a,b);
    g.fillStyle=bg===0xf1eee4?'#a2241c':'#fff9e9';
    g.textAlign='center';g.textBaseline='middle';g.font='bold '+b*.76+'px Microsoft YaHei';
    g.fillText(text,a/2,b*.53,a*.91);
  });
}

function streets(k:Kit){
  for(const north of [true,false]){
    const s=north?-1:1;
    for(let x=-19;x<900;x+=2){
      const edge=edgeZ(x,north), yaw=-Math.atan((edgeZ(x+1,north)-edgeZ(x-1,north))/2);
      const crossing=Math.abs(x-400)<13||Math.abs(x-254)<5;
      if(crossing)continue;
      const drive=[42,122,206,312,379,479,643,732,844].some(t=>Math.abs(t-x)<5);
      const level=drive?.067:.155;
      const depth=north&&x>415&&x<846?21:north&&x<170?6.6:9;
      k.box(0xb9b5ab,x,level-.15,edge+s*3,2.006,.30,6,'box',yaw);
      k.box(0xd6d1c6,x,level-.09,edge+s*.12,2.008,.211,.25,'trim',yaw);
      k.box(0xa9a59e,x,level-.184,edge+s*(depth+6)/2,2.01,.335,depth-5.96,'flat',yaw);
      k.box(0x878581,x,level+.005,edge+s*3, .02,.011,5.98,'flat',yaw);
      if(drive)continue;
      for(let j=0;j<4;j++)k.box(0x938872,x,level+.014,edge+s*(3.15+.093*j),2,.023,.054,'flat',yaw);
      if(x%10===1){
        k.box(0x68604b,x,.165,edge+s*1.25,1.63,.065,1.64,'flat');
        avenue(k,x,edge+s*1.25,.84+k.rand()*.32,true);
      }
      if(x>42&&x<248&&north){
        k.box(0x536d36,x,.46,edge-.92,2.01,.66,1.21);
        k.box(0x215849,x,.82,edge-1.56,2.01,.065,.065);
        k.box(0x215849,x,.5,edge-1.56,.07,.76,.07);
      }
      if(x%40===21){
        const z=edge+s*1.95;
        k.rod(0x929892,[x,0,z],[x,9.1,z],.095,'pole');
        k.rod(0x91999d,[x,8.6,z],[x,9.48,z-2*s],.072);
        k.box(ivory,x,9.48,z-2.3*s,.48,.15,1.22,'glass');
      }
    }
  }
  for(let x=-27;x<899;x+=3){
    if([125,254,400,477,681,852].some(t=>Math.abs(t-x)<(t===400?20:6)))continue;
    const z=medianZ(x),yaw=-Math.atan((medianZ(x+1)-medianZ(x-1))/2);
    k.divider(x,z,3,yaw);
    for(const y of [.3,1]) k.box(ivory,x,y,z,3.03,.06,.062,'trim',yaw);
    k.box(iron,x,.12,z,.35,.2,.35);
    k.box(ivory,x,.62,z,.112,1.04,.112);
    for(const u of [-1.2,-.6,.6,1.2])k.box(ivory,x+u,.65,z-u*yaw,.044,.7,.04);
  }
  for(const x of [381,420,250,681])for(let j=-10;j<=10;j++)
    k.box(ivory,x,.046,medianZ(x)+j*1.12,3.8,.009,.48,'flat',-.04);
}

// Two separate GIS carriageways. Leave all four corners clear.
function dongguan(k:Kit){
  for(let z=356;z<696;z+=4){
    if(z>520&&z<576)continue;
    const north=z<540;
    for(const s of [-1,1]) {
      const lane=s<0?(north?393.71+(542.14-z)*2.77/319.09:394.41-(z-556.58)*10.82/337.93)
        :(north?407.63-(543.18-z)*4.81/320.18:407.17-(z-557.63)*16.77/304.52);
      const x=lane+4.35*s;
      const yaw=north?(s<0?-.009:.015):(s<0?-.032:-.055);
      k.box(0xbcb9b0,x+3*s,0,z,6,.27,4.01,'box',yaw);
      k.box(ivory,x+.12*s,.09,z,.23,.16,4.01,'trim',yaw);
      k.box(0x999183,x+3.5*s,.14,z,.32,.018,4.01,'flat',yaw);
      k.box(0x90927b,x+9*s,-.1,z,6,.27,4.01,'flat',yaw);
      if(z%12===0){
        avenue(k,x+1.45*s,z,.92,true);
        k.box(0x526c3e,x+1.45*s,.39,z,1.48,.66,7);
      }
    }
  }
  for(const z of [532,568])for(let j=-9;j<=9;j++)
    k.box(ivory,400+j*1.12,.046,z,.51,.009,3.4,'flat');
  for(const [x,z] of [[384,524],[416,575]]){
    k.rod(iron,[x,0,z],[x,4.1,z],.078,'pole');
    lettering(k,'东关大街',[x,3.73,z+.09],3.8,.82,0,0x215794);
    lettering(k,'东关大街',[x,3.73,z-.09],3.8,.82,Math.PI,0x215794);
  }
}

function courtyard(k:Kit){
  // Follow the DEM in small panels. Keep through paths clear between rows.
  function yard(x:number,z:number,w:number,d:number,c=0xb1aca1) {
    const a=Math.ceil(w/5),b=Math.ceil(d/5);
    for(let i=0;i<a;i++)for(let j=0;j<b;j++)
      k.box(c,x+w*((i+.5)/a-.5),-.075,z+d*((j+.5)/b-.5),w/a+.012,.274,d/b+.012,'flat');
  }
  yard(111,445,117,129);yard(208,482,69,66,0x999490);
  yard(207,512,75,15);yard(312,470,99,105);
  yard(469,508,89,34);yard(254,612,10,97,0x888784);
  yard(377,571,16,25,0x85827a);
  for(const x of [175,183,191,199,217,225,233]){
    k.box(ivory,x,.09,510,.09,.027,5,'flat');
    if(x!==199)car(k,x+1.6,510);
  }
  for(let i=0;i<12;i++){
    const z=589+6*i;
    if(i%3===0)avenue(k,249,z,.73,true);
    if(i%4===1)car(k,258,z);
  }
  for(const x of [270,281,292,325,337,348]){
    k.box(0x775749,x,1.01,518,.42,2.1,.42,'box');
    k.box(ivory,x,2.12,518,.66,.18,.66);
    if(x===292||x===348)continue;
    for(let i=1;i<=24;i++)k.box(iron,x+i*.44,1,518,.048,1.86,.055);
    k.box(iron,x+5.5,1.79,518,11,.095,.095);
    k.box(0x53763f,x+5.5,.54,517,10.82,.97,1.19,'box');
    avenue(k,x+5.5,515,.75,true);
  }
  for(const [x,z,w] of [[114,469,103],[112,432,96],[112,397,96],[468,510,77],[555,533,80],
    [694,535,71],[790,540,81],[555,624,180],[686,630,110],[562,468,183],[711,475,101]]){
    for(let dx=-w/2;dx<w/2;dx+=9) {
      if(x<170&&(Math.abs(x+dx-122)<6||Math.abs(x+dx-104)<5))continue;
      avenue(k,x+dx,z+4,.68+k.rand()*.23,true);
      k.box(0x55733d,x+dx,.57,z+4,6.7,1,1.65);
      if(z>450&&z<550&&k.rand()<.74)car(k,x+dx,z===469?462:z);
    }
  }
  for(let x=180;x<231;x+=3){
    k.box(ivory,x,.087,480,.1,.021,4.7,'flat');
    if(x%9===0&&x<210)car(k,x,480);
  }
  k.box(0x4774a4,232,2.95,498,7,.22,23);
  for(let z=488;z<=508;z+=5)for(const x of [229,235])k.rod(iron,[x,0,z],[x,3,z],.074);
  // North and south sports courts read from open rectangles inside the compound.
  for(const [z,d] of [[433,31],[495,38]]){
    yard(302,z,50,d,0x438876);
    for(const side of [-1,1]){
      k.box(ivory,302+side*23,.093,z,.13,.023,d-4,'flat');
      k.box(ivory,302,.093,z+side*(d/2-2),46,.023,.13,'flat');
      const x=302+side*21;
      k.rod(ivory,[x,0,z],[x,3.5,z],.09,'pole');
      k.box(ivory,x,3.47,z,.12,1.1,1.78);
    }
    k.box(ivory,302,.091,z,.15,.02,d-4,'flat');
  }
  for(const x of [116,128]){
    k.box(0x9a7961,x,2.48,512,1.48,5.1,1.8,'box');
    k.box(ivory,x,5,512,2.1,.42,2.3);
  }
  k.box(0x734939,122,5.36,512,14.6,1.36,1.85);
  lettering(k,'府东名邸',[122,5.36,512.95],8,1.3,0,0x734939);
  // South alley, observed vertical sign and folding table.
  k.box(ivory,258.65,3.48,579,1.7,2.58,.23);
  lettering(k,'美',[258.6,4.04,578.87],1.12,1.01,Math.PI,0x215849);
  lettering(k,'发',[258.6,2.93,578.87],1.12,1.01,Math.PI,0x215849);
  k.box(0xc4bcaa,258,.84,584,1.3,.08,.81);
  for(const x of [257.5,258.5])for(const z of [583.7,584.3])k.box(iron,x,.43,z,.06,.8,.06);
  for(const z of [583,585])k.box(0xc3362b,258,.26,z,.38,.45,.38);
}

export function car(k:Kit,x:number,z:number){
  const c=k.pick([0xeeeeeb,0xbec3c1,0x374250,0x923e37,0xebe8e2]);
  k.box(0x292a29,x,.39,z,1.83,.51,3.71);
  k.box(c,x,.81,z,1.92,.65,4.52,'box');
  k.box(0x364655,x,1.29,z,1.78,.63,2.91);
  k.box(c,x,1.63,z,1.76,.12,2.42);
  for(const s of [-1,1]){
    k.box(c,x+s*.89,1.32,z,.08,.66,.17);
    k.box(0xbd3426,x+s*.66,.92,z+2.26,.48,.21,.06);
    k.box(ivory,x+s*.65,.88,z-2.26,.55,.19,.06);
  }
  k.box(0x345792,x,.72,z+2.28,.46,.15,.03);
}

export function buildEast(anchor:AnchorSpec,parent:Kit){
  const k=new Kit(anchor);
  k.root.name='renmin_fudong_dongguan';
  // Share the established lighting transitions without altering the old RNG stream.
  k.define('glass',new T.BoxGeometry(),parent.windows,false);
  panels(k);leafSpray(k);
  wings.forEach(w=>block(k,w));
  streets(k);dongguan(k);courtyard(k);
  return k.finish();
}
