import * as T from 'three';
import { Kit, curb, green, iron, ivory, type XYZ } from './kit';
import { avenue } from './trees';

const red=0xbf372c, silver=0xcbcfc9, pi=Math.PI;

// Fuqian St from the government junction to the north side of Guangchang
// Rd. Centreline and 9.5 m width from chunk_-1_0. Z18 shows a continuous
// canopy on the east, gaps into the square on the west. Kerbs, tree spacing
// and drive cuts are estimates, not mapped entrances.
export function fuqianStreet(k:Kit) {
  const rate=5.89/174.16, yaw=-Math.atan(rate);
  for(const side of [-1,1]) {
    for(let z=546;z<=704;z+=2) {
      const center=-76.93-rate*(z-538.25);
      const x=center+side*4.79;
      const drive=side<0 ? Math.abs(z-600)<7 || Math.abs(z-632)<5
                         : Math.abs(z-602)<5 || Math.abs(z-660)<5;
      const level=drive?.049:.15;
      k.box(drive?0x888686:0xb7b2ab,x+side*2.8,level-.139,z,5.61,.278,2.023,'box',yaw);
      k.box(0xd1cfc8,x+side*.09,level-.075,z,.19,.18,2.012,'trim',yaw);
      if(!drive) {
        k.box(0x918d88,x+side*2.8,level+.003,z,5.59,.009,.023,'flat',yaw);
        for(let j=0;j<4;j++)k.box(0xcbbb94,x+side*(3.47+j*.085),level+.012,z,.045,.015,1.98,'flat',yaw);
      }
      const width=side<0 ? 6.2 : 8.3;
      const garden=!drive && z>550;
      k.box(garden?0x738259:0xa7a49e,x+side*(5.6+width/2),-.06,z,width+.03,.239,2.055,'trim',yaw);
      if(!garden)continue;
      if(z%10===4 && z<701) {
        const tx=x+side*1.16;
        k.box(0x504f41,tx,.162,z,1.39,.037,1.46,'flat',yaw);
        avenue(k,tx,z,.93+.09*Math.cos(z),true);
      }
      if(z%8===0 && (side>0 || z<580 || z>615))
        avenue(k,x+side*(7.95+Math.sin(z)),z,1.09+.18*Math.sin(z*.7),true);
      if(side>0 || z<580 || z>615) {
        k.put('stone',z%6?0x506d36:0x476438,[x+side*6.72,.45,z],[.87,.59+.18*Math.sin(z),1.2]);
        k.put('leaf',0x6a8b47,[x+side*6.44,.75,z],[2.25,1.17,1],yaw+pi/2);
      }
    }
    // Join the existing Renmin paving at the two corners.
    k.box(0xbdb7af,-77.18+side*9.3,.01,546.6,8.94,.263,4.26,'box',yaw);
  }
}
function lettering(g:CanvasRenderingContext2D,w:number,h:number,lines:string[],size:number,bg='#204987',fg='#fffefa') {
  g.fillStyle=bg;g.fillRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg;
  g.font=`bold ${size}px "Microsoft YaHei",sans-serif`;
  lines.forEach((l,i)=>g.fillText(l,w/2,h*(i+.5)/lines.length,w*.94));
}

export function pave(k:Kit) {
  const pavers=[0xd8d1c4,0xd1c9be,0xccc6bd,0xd6d0c7,0xd3cbc0];
  const slope = -Math.atan(1.12/98.81);
  for (let x=-88;x>-170;x-=2) {
    const z=curb(x);
    k.box(0x999188,x,.011,z-2.66,2.006,.27,5.4,'box',slope);
    k.box(0xece3d3,x,.092,z-.043,1.989,.18,.232,'flat',slope);
    for(let i=0;i<4;i++) {
      const px=x+.75-.5*i;
      for(let j=0;j<10;j++) {
        const pz=curb(px)-.41-.5*j;
        k.box(k.pick(pavers),px,.154,pz,.494,.031,.493,'flat',slope);
        if(j===7) for(let l=-2;l<=2;l++) k.box(0xb9ad99,px,.177,pz+l*.087,.423,.016,.044,'flat',slope);
      }
    }
  }
  // Drive apron, curb returns and the east verge. The asphalt itself belongs to the GIS layer.
  // 0004 00:01–10. Weathered bitumen continues under the barrier.
  // A local pattern avoids putting wear marks on unrelated GIS roads.
  const apron=document.createElement('canvas');apron.width=1024;apron.height=640;
  const g=apron.getContext('2d')!, bitmap=g.createImageData(1024,640);
  let seed=410;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  for(let i=0;i<bitmap.data.length;i+=4) {
    const x=i/4%1024,y=Math.floor(i/4096);
    const v=125+53*(rnd()-.5)+8*Math.sin(.025*x+.01*y)*Math.sin(.04*y)+5*Math.cos(.067*x);
    bitmap.data[i]=v;bitmap.data[i+1]=v-3;bitmap.data[i+2]=v-4;bitmap.data[i+3]=255;
  }
  g.putImageData(bitmap,0,0);
  for(let i=0;i<55;i++) {
    let x=rnd()*1024,y=rnd()*640;const a=rnd()*2*pi;
    g.beginPath();g.moveTo(x,y);
    for(let j=0;j<17;j++)g.lineTo(x+=6*Math.cos(a)+rnd()*7-3.5,y+=6*Math.sin(a)+rnd()*7-3.5);
    g.strokeStyle='rgba(40,38,36,.42)';g.lineWidth=.5+rnd()*.8;g.stroke();
  }
  const map=new T.CanvasTexture(apron);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  k.define('gate_drive',new T.BoxGeometry(),new T.MeshStandardMaterial({map,roughness:.94}),false);
  k.box(0xffffff,-78,.012,514.21,18.48,.053,11.54,'gate_drive');
  for(let i=0;i<3;i++) {
    const x=-86.25+i*.5;
    k.box(0xcac1b5,x,.059-i*.017,517.11,.5,.17-i*.034,5.06,'box');
  }
  for(let i=0;i<12;i++) {
    const x=-66.8+i*4;
    k.box(0xbfb7ad,x,.05,curb(x)-3.05,4.007,.22,6.07,'box',-.03067);
  }
  for(let i=0;i<38;i++) {
    const x=-85-i*4;
    k.box(0xc5bbac,x,.03,546.23+(x+100)*.012,4.007,.254,4.64,'box',-.012);
    k.box(0xefe4d3,x,.08,544+(x+100)*.012,3.99,.195,.25,'flat',-.012);
  }
  k.box(0xc5bbac,-42,.035,547.02,55,.24,3.51,'box',-.024);
  for(const x of [-94.1,-117.2,-135,-140.3,-152]) {
    const z=curb(x)-1.2;
    k.rod(0x464947,[x,.17,z],[x,.19,z],.346);
    k.rod(0x73736c,[x,.19,z],[x,.194,z],.302);
    for(let i=-3;i<=3;i++) k.box(0x4b504d,x+.062*i,.196,z,.029,.005,.39,'flat');
  }
  for(const x of [-94,-94.7]) {
    k.box(iron,x,.173,516.72,.68,.014,.78,'flat');
    k.box(0x868780,x,.182,516.72,.64,.01,.74,'flat');
  }
  for(const x of [-88,-65]) for(let i=0;i<21;i++) k.box(ivory,x,.044,520.7+1.13*i,3.76,.005,.526,'flat');
}

function median(k:Kit) {
  for(let i=0;i<21;i++) {
    const x=i<8?-151.2-i*2.85:-64+(i-8)*2.85;
    const z=x<-77?532.12+(x+77)*.0114:532.12+(x+77)*.026;
    k.box(iron,x,.14,z,.4,.2,.38,'box');
    k.box(ivory,x,.67,z,.107,1.03,.116);
    k.box(0x4486ab,x,1.19,z,.156,.11,.17);
    if(i===7||i===20) continue;
    const dx=i<8?-1:1;
      k.divider(x+dx*1.426,z,2.87);
    for(const y of [.29,1.05]) k.box(ivory,x+dx*1.426,y,z,2.87,.066,.064);
    for(let j=1;j<15;j++) k.box(ivory,x+dx*j*.19,.66,z,.031,.74,.036);
    for(let j=0;j<3;j++) k.box(0xbfc7bf,x+dx*(.47+j*.93),.68,z,.37,.34,.077,'trim',pi/4);
  }
  const z=531.27;
  for(let i=0;i<8;i++) k.rod(i%2?ivory:red,[-150.7,.03+i*.16,z],[-150.7,.191+i*.16,z],.215);
  k.rod(silver,[-150.7,1.2,z],[-150.7,2.22,z],.041);
  k.rod(0x2553a1,[-150.74,2.1,z],[-150.68,2.1,z],.395);
  k.sign([-150.667,2.1,z],.55,.53,pi/2,(g,w,h)=>lettering(g,w,h,['↘'],467,'#2553a1'));
  k.rod(silver,[-152,.04,z],[-152,6.06,z],.089,'pole');
  k.box(silver,-152,4.94,z,.24,2.15,3.52);
  k.sign([-151.87,4.94,z],3.44,2.06,pi/2,(g,w,h)=>lettering(g,w,h,['立党为公','　执政为民'],62));
}

function light(k:Kit,x:number,z:number) {
  k.rod(ivory,[x,0,z],[x,8.18,z],.117,'pole');
  k.rod(iron,[x,7.3,z],[x,8.38,z],.285);
  k.put('bulb',ivory,[x,8.55,z],[.22,.34,.22]);
  for(let i=0;i<10;i++) {
    const a=i*pi/5, r=i%2?1.14:.84;
    const point=(d:number,y:number):XYZ=>[x+Math.cos(a)*d,y,z+Math.sin(a)*d];
    const h=i%2?8.07:7.39;
    k.rod(iron,point(.2,7.91),point(.68,h-.45),.029);
    k.rod(iron,point(.68,h-.45),point(r,h-.31),.026);
    k.rod(iron,point(r,h-.31),point(r,h),.038);
    k.put('bulb',ivory,point(r,h+.09),[.165,.236,.165]);
  }
  for(const y of [3.8,4.57]) k.box(red,x,y,z+.19,.43,.66,.095,'trim',.3);
}

function gantry(k:Kit) {
  const x=-94.8,z=518.74;
  k.rod(green,[x,.17,z],[x,1.68,z],.165,'pole');
  for(const d of [-.1,.1]) k.rod(ivory,[x+d,1.2,z],[x+d,7.5,z],.06);
  k.rod(ivory,[x,6.08,z],[x,6.08,z+11],.084);
  k.rod(ivory,[x,7.3,z],[x,6.08,z+9.9],.041);
  k.box(0xbcc3c3,x+.17,3.5,z,.46,.77,.51);
  for (const dz of [5.8,9.54]) {
    k.box(0x252e35,x+.13,5.72,z+dz,.37,1.72,.57);
    for(let l=0;l<3;l++) {
      const y=6.25-l*.53;
      k.rod(l===0?0xff3929:0x3a4142,[x+.31,y,z+dz],[x+.365,y,z+dz],.19);
      k.box(0x202c30,x+.44,y+.21,z+dz,.29,.05,.47);
    }
  }
  k.rod(red,[x,6,z+3.15],[x+.11,6,z+3.15],.49);
  k.rod(0x235190,[x+.11,6,z+3.15],[x+.12,6,z+3.15],.405);
  for(const dy of [-1,1]) k.rod(red,[x+.14,6+.32*dy,z+2.83],[x+.14,6-.32*dy,z+3.47],.041);
  k.rod(ivory,[-98,.14,544.94],[-98,6.25,544.94],.15,'pole');
  k.rod(ivory,[-98,6.2,544.94],[-98,6.2,533.08],.124);
  for(const zz of [534,536.1,539,542]) {
    k.rod(silver,[-98,6.21,zz],[-98,6.51,zz],.046);
    k.box(ivory,-98,6.57,zz,.69,.25,.27); k.box(iron,-98.36,6.56,zz,.065,.21,.22);
  }
}

export function furniture(k:Kit) {
  median(k); gantry(k);
  light(k,-88.4,518.45); light(k,-157,517.98); light(k,-57,546.1);
  // 00:29 road name lightbox, set parallel to the footpath.
  const x=-106.63, z=curb(x)-1.14;
  k.box(0xcdccc8,x,1.48,z,1.6,2.62,.22,'box');
  k.box(0xb4b4ac,x,3.03,z,1.77,.49,.26);
  k.box(iron,x,.27,z,1.77,.24,.39);
  for(const side of [-1,1]) {
    k.sign([x,3.03,z+side*.14],1.64,.405,side>0?0:pi,(g,w,h)=>lettering(g,w,h,['人 民 东 路','←  REN MIN DONG LU  →'],41));
    k.sign([x,1.58,z+side*.12],1.4,2.17,side>0?0:pi,(g,w,h)=>{
      // Poster small print isn't legible. Use a stylised ink landscape rather than invented copy.
      g.fillStyle='#d8ccac';g.fillRect(0,0,w,h);
      g.fillStyle='#4d483c';g.font='bold 97px KaiTi,serif';g.fillText('诸城',73,175);
      g.fillStyle='#974731';g.fillRect(296,117,32,56);
      for(let r=0;r<5;r++) {
        g.fillStyle=['#b2b6a3','#9ca08f','#808b80','#667471','#4b6060'][r];
        for(let j=0;j<w;j+=3)g.fillRect(j,420+r*77+Math.sin(j*.014+r)*55+Math.cos(j*.043+r)*16,3,h);
      }
    });
  }
  // 00:34 fire hydrant with protective rails.
  const hx=-118.65,hz=curb(hx)-.8;
  k.rod(red,[hx,.16,hz],[hx,.98,hz],.142);
  k.rod(red,[hx,.71,hz-.23],[hx,.71,hz+.23],.104);
  k.rod(red,[hx,.98,hz],[hx,1.05,hz],.19);
  for(const s of [-1,1]) {
    const xx=hx+s*.47;
    for(const d of [-1,1]) k.rod(silver,[xx,.16,hz+d*.52],[xx,1.12,hz+d*.52],.052);
    k.rod(silver,[xx,1.12,hz-.52],[xx,1.12,hz+.52],.056);
    k.rod(silver,[xx,.66,hz-.52],[xx,.66,hz+.52],.042);
  }
  const bx=-136.75,bz=curb(bx)-1.13;
  k.rod(green,[bx,.16,bz],[bx,1.74,bz],.154,'pole');
  for(const d of [-.1,.1])k.rod(ivory,[bx,1.66,bz+d],[bx,7,bz+d],.054);
  k.box(0xcccfc8,bx+.07,2.89,bz,.08,1.04,.83,'box');
  k.sign([bx+.115,2.89,bz],.81,1.02,pi/2,(g,w,h)=>{
    g.fillStyle='#f7f6f0';g.fillRect(0,0,w,h);g.fillStyle='#20529c';g.beginPath();g.arc(256,192,171,0,2*pi);g.fill();
    g.strokeStyle='#fff';g.lineWidth=12;g.beginPath();g.arc(175,249,48,0,2*pi);g.moveTo(394,249);g.arc(346,249,48,0,2*pi);g.stroke();
    g.beginPath();g.moveTo(175,249);g.lineTo(234,159);g.lineTo(262,249);g.lineTo(175,249);g.moveTo(262,249);g.lineTo(307,149);g.lineTo(346,249);g.moveTo(236,166);g.lineTo(310,166);g.moveTo(214,150);g.lineTo(253,150);g.moveTo(307,149);g.lineTo(300,122);g.lineTo(331,122);g.stroke();
    g.fillStyle='#252831';g.font='bold 88px Microsoft YaHei,sans-serif';g.textAlign='center';
    g.fillText('非 机 动 车',256,477,441);g.fillText('下 车 推 行',256,604,441);
  });
}
