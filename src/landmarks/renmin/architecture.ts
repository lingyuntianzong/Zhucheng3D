import * as T from 'three';
import { Kit, curb, glass, iron, ivory } from './kit';
import { terrainField } from '../../world/terrain';

const stone = 0xdacfc1, edge = 0xeee5d6, reveal = 0x9c9087, seam = 0xaca194;

/** East and west gate piers, west two-storey guard bay and barrier. DJI 00:01–00:13. */
export function gate(k: Kit) {
  // Tight pale granite joints on the gate, distinct from the rough west wall.
  const slab=document.createElement('canvas');slab.width=256;slab.height=192;
  const ctx=slab.getContext('2d')!, pixels=ctx.createImageData(256,192);
  let seed=16;
  for(let i=0;i<pixels.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const v=219+(seed>>>27)-(seed%17===0?47:0);
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  ctx.strokeStyle='#918e89';ctx.lineWidth=3;ctx.strokeRect(0,0,256,192);
  const map=new T.CanvasTexture(slab);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  k.define('gate_stone',new T.BoxGeometry(),new T.MeshStandardMaterial({map,roughness:.84}));
  for (const x of [-86,-70]) {
    for (const z of [509.7,514.1]) {
      k.box(seam,x,4.58,z,1.26,9.16,1.23,'box');
      for (let j=0;j<10;j++) k.box(j%3?0xe2dcd4:0xe6dfd8,x,.46+j*.915,z,1.31,.898,1.28,'gate_stone');
      k.box(reveal,x,.21,z,1.42,.42,1.37);
    }
  }
  k.box(stone,-78,9.41,511.88,17.36,.88,6.08,'box');
  k.box(reveal,-78,9.89,511.88,17.8,.14,6.36);
  k.box(edge,-78,10.14,511.88,18.24,.39,6.77);
  k.box(stone,-78,10.66,511.88,17.89,.66,6.58);
  for (let i=0;i<6;i++) k.box(0xf8eedd,-83+i*2,8.96,512,.54,.04,.54,'glass');
  // Stone-clad side room, dark recessed glazing and the two rows of four square reveals.
  k.box(seam,-89.45,4.57,511.75,5.48,9.14,5.42,'box');
  for (const x of [-91.74,-87.2]) {
    for (let i=0;i<10;i++) k.box(stone,x,.46+i*.91,514.55,.91,.895,.36);
  }
  for (const y of [2.12,7.02]) {
    k.box(y>4?0x608388:0x445d64,-89.46,y,514.5,3.7,2.94,.14,'glass');
    for (let i=-2;i<=2;i++) k.box(iron,-89.46+i*.9,y,514.61,.07,2.93,.12);
    k.box(iron,-89.46,y+.44,514.62,3.65,.075,.12);
    k.box(edge,-89.46,y-1.47,514.62,3.8,.12,.21);
  }
  k.box(stone,-89.45,.31,514.58,3.75,.62,.31);
  k.box(stone,-89.45,8.85,514.58,3.75,.65,.31);
  k.box(reveal,-89.45,4.56,514.52,3.78,1.95,.18);
  for (const y of [3.75,4.59,5.42]) k.box(stone,-89.45,y,514.66,3.8,.38,.24);
  for (let i=0;i<=4;i++) k.box(stone,-91.3+i*.925,4.57,514.66,.45,1.68,.24);
  k.box(edge,-89.47,9.41,511.87,5.85,.62,6.25);
  k.box(reveal,-89.47,9.8,511.87,6.15,.18,6.6);
  k.box(edge,-89.47,10.05,511.87,6.45,.32,6.82);
  k.box(iron,-85, .79,513.8,.56,1.58,.48,'box');
  k.box(ivory,-78,1.22,513.8,14,.12,.115,'box');
  for(let i=0;i<14;i++) k.box(0xde4135,-84.7+i,1.22,513.8,.4,.123,.118);
  k.box(iron,-70.96,.64,513.8,.16,1.28,.16,'box');
  // 00:01: freestanding folding board on two feet beside the post.
  k.box(ivory,-70.9,.58,515.3,.82,.81,.067,'box');
  for(const x of [-71.28,-70.52]) {
    for(const z of [514.86,515.34])k.rod(iron,[x,.04,z],[x,.99,515.265],.025);
    k.rod(iron,[x,.31,514.97],[x,.31,515.31],.018);
  }
  k.shade(-70.9,515.09,.057,1.38,.92);
  k.sign([-70.9,.58,515.34],.75,.75,0,(g,w,h)=>{
    g.fillStyle='#aa2821';g.fillRect(0,0,w,h);g.fillStyle='#fff1a6';g.textAlign='center';g.font='bold 110px sans-serif';
    g.fillText('外来车辆',w/2,228);g.fillText('登记入内',w/2,393);
  });
  for(const [cx,width] of [[-96,7.7],[-43,52]]) {
    k.box(seam,cx,1.61,514.15,width,3.15,.48,'box');
    const n=Math.ceil(width/1.5);
    for(let i=0;i<n;i++) for(let j=0;j<4;j++) k.box(0xe1dad4,cx-width/2+(i+.5)*width/n,.54+j*.75,514.41,width/n-.024,.731,.082,'gate_stone');
    k.box(edge,cx,3.22,514.17,width+.04,.14,.65);
  }
}

/** Western wall: split-faced ashlar, capstones, chamfered piers, gold rails and silver uprights. */
export function fence(k:Kit) {
  // 0004 00:34 and 00:52: dressed grey split stone with granular relief.
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const g=canvas.getContext('2d')!, pixels=g.createImageData(256,128);
  let seed=342;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  for(let y=0;y<128;y++)for(let x=0;x<256;x++){
    const i=4*(256*y+x);
    const coarse=Math.sin(x*.13+Math.sin(y*.19)*2)*Math.cos(.28*y+x*.07);
    const v=211+coarse*21+48*(random()-.5)-(random()<.05?42:0);
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255;
  }
  g.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const split=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.009,roughness:.97});
  k.define('ashlar',new T.BoxGeometry(),split);
  k.define('ashlar_pier',new T.BoxGeometry(),split,true,true);
  const hues=[0xd2cbc7,0xc9c2bd,0xe4ded9,0xd5c9c2,0xdbd5d1];
  for (let i=0;i<10;i++) {
    const x=-99.8-i*6.2, z=curb(x)-5.4;
    k.box(0x877d76,x-3.1,.68,z-.04,6.21,1.16,.48,'box');
    for(let row=0;row<3;row++) for(let j=0;j<8;j++) {
      const bx=x-.3-j*.8-(row%2)*.27, by=.355+row*.358;
      k.box(k.pick(hues),bx,by,z,.784,.339,.51+k.rand()*.045,'ashlar');
      // Keep small clefts at the mortar edge instead of central pebbles.
      for(let n=0;n<3;n++) k.put('stone',k.pick(hues),[bx+(k.rand()-.5)*.65,by+(k.rand()-.5)*.27,z+.248],[.05+.06*k.rand(),.02+k.rand()*.03,.022],k.rand()*.27);
    }
    k.box(0xe2d5c3,x-3.1,1.29,z,6.2,.125,.68);
    for(let j=0;j<5;j++) {
      k.box(k.pick(hues),x,1.54+j*.39,z+.03,.72,.38,.59,j===2?'ashlar_pier':'ashlar');
      k.box(k.pick(hues),x,1.54+j*.39,z+.325,.65,.308,.062,'ashlar');
    }
    k.box(0xcebda9,x,3.34,z,.75,.17,.67);
    k.box(0xd6caba,x,3.47,z,.53,.1,.46);
    const gold=i<6?0x887e6b:0x937f62;
    for (const y of [1.44,1.98,2.82,3.14]) k.box(y===1.98?0x928976:gold,x-3.09,y,z,6.22,.056,.09);
    for(let j=0;j<26;j++) k.box(i<6?0xb4a480:gold,x-.44-j*.212,2.3,z+.048,.045,1.7,.055);
    for(let j=0;j<6;j++) k.box(gold,x-.83-j*.87,3,z+.07,.065,.36,.042,'trim',.32);
  }
  k.box(0xe5dfd1,-166,1.9,513,8.8,3.8,.46,'box');
  k.box(iron,-166,3.91,513,8.86,.23,.76);
  k.box(0x505660,-166,.32,513.18,8.82,.61,.2);
}

// South facade registration uses the north edges of the two OSM footprints.
// A recessed arcade, paired pilasters and stepped fascia, not a repeated window map.
export function southFront(k:Kit, west:boolean) {
  const count=west?14:13, width=west?62.63:60.92, pitch=width/count;
  const cx=west?-201.78:-124.93, z=west?550.18:549.31, depth=west?23.5:18.75;
  const yaw=west?-.0086:-.04135, h=west?16.39:14.2;
  const cos=Math.cos(yaw), sin=Math.sin(yaw);
  const toWorld=(u:number,d:number):[number,number]=>[cx+u*cos+d*sin, z-u*sin+d*cos];
  // Lock the entire building to ONE rigid level architectural datum (prevents facade elevation shear on slopes)
  // and measure the lowest footprint ground elevation for a deep buried masonry plinth.
  let maxGroundY=-Infinity, minGroundY=Infinity;
  for (const su of [-.5,-.25,0,.25,.5]) {
    for (const sd of [0,.5,1]) {
      const [gx,gz]=toWorld(su*width,sd*depth);
      const gy=terrainField.getLandHeight(gx,gz);
      if (gy>maxGroundY) maxGroundY=gy;
      if (gy<minGroundY) minGroundY=gy;
    }
  }
  const refGroundY=maxGroundY;
  const face = (color:number,u:number,y:number,d:number,w:number,dy:number,dz:number,key='trim') => {
    const [px,pz]=toWorld(u,d);
    k.box(color,px,y+refGroundY-terrainField.getHeight(px,pz),pz,w,dy,dz,key,yaw);
  };
  // Solid buried plinth skirt extending >= 1.5m below the lowest ground corner so downhill ends never float.
  const plinthTop=0.01, plinthBottom=minGroundY-refGroundY-1.5;
  const plinthH=plinthTop-plinthBottom;
  face(reveal,0,plinthTop-plinthH*.5,(depth-.56)*.5,width+.88,plinthH,depth+.88,'box');
  face(stone,0,h*.5,depth*.5+.74,width,h+1,depth-1.48,'box');
  const wall=west?0xdfccba:0xe1dacf;
  face(wall,0,(h+4)/2,.9,width,h-4,1.29,'box');
  for(let i=0;i<=count;i++) {
    const u=-width/2+i*pitch;
    face(wall,u,1.94,.53,.64,4.66,1.88,'box');
    face(edge,u,.32,.39,.86,.59,2.23);
    face(edge,u,3.72,.36,.9,.28,2.24);
    face(wall,u,(h+4)/2,0,west?1.34:.71,h-4,.79);
    if (!west) for(const side of [-1,1]) face(edge,u+.236*side,(h+4)/2,-.43,.114,h-4,.17);
    if (i===count) continue;
    const mid=u+pitch/2;
    face(0x3b484b,mid,1.9,1.44,pitch-.58,3.87,.13,'glass');
    for(const dx of [-1.43,-.68,0,.68,1.43]) face(0x918577,mid+dx,1.85,1.32,.084,3.61,.14);
    face(0xae9881,mid,2.92,1.34,pitch-.65,.11,.15);
    face(0xc9bca7,mid,.1,.92,pitch-.61,.24,1.45);
    const bay=west?pitch*.56:pitch*.71;
    const height=(h-4.3)/3;
    for(let row=0;row<3;row++) {
      const y=4.2+(row+.5)*height;
      const c=k.pick([glass,0x354e5a,0x476775,0x536f77]);
      face(reveal,mid,y,.17,bay+.24,height*.67+.22,.18);
      face(c,mid,y,.048,bay,height*.67,.102,'glass');
      face(iron,mid,y,-.04,.071,height*.67,.091);
      face(iron,mid,y+.51,-.056,bay,.06,.06);
      face(edge,mid,y-height*.34,-.087,bay+.26,.136,.43);
      for (const s of [-1,1]) face(edge,mid+s*(bay/2+.137),y,-.034,.21,height*.67+.24,.55);
    }
  }
  for(const y of [4,h-.15,h+.32]) {
    face(wall,0,y,.18,width+.91,.48,1.66);
    face(edge,0,y+.21,-.16,width+1,.15,1.25);
  }
  face(reveal,0,h+.53,depth/2,width+1.4,.13,depth+1.78);
  face(edge,0,h+.76,depth/2,width+1.82,.33,depth+2.25);
  face(wall,0,h+1.23,depth/2,width-.14,.75,depth-.26);
  face(edge,0,h+1.66,depth/2,width+.26,.14,depth+.26);
  // Parapet, two stair heads and louvred condensers break up the roof silhouette.
  face(0xa39c8d,0,h+1.735,depth/2,width-1.06,.055,depth-1.1);
  for(const side of [-1,1]) {
    face(wall,side*width*.28,h+2.72,depth*.62,5.4,2.08,4.3);
    face(edge,side*width*.28,h+3.81,depth*.62,5.83,.21,4.68);
    for(let j=0;j<4;j++) {
      const u=side*(4+j*1.8);
      face(ivory,u,h+2.07,depth*.36,1.4,.75,1.14);
      for(let n=0;n<4;n++) face(iron,u,h+1.9+n*.12,depth*.36-.59,1.23,.048,.05);
    }
  }
  for(let j=0;j<4;j++) {
    face(wall,0,2+j*(h/4),depth/2,width+.015,.42,depth-3);
    for(const s of [-1,1]) for(let p=3;p<depth-1;p+=3.65) {
      face(glass,s*(width/2+.016),1.9+j*h/4,p,.12,2.23,2.22,'glass');
      face(iron,s*(width/2+.08),1.9+j*h/4,p,.12,2.24,.055);
    }
  }
  if(west) {
    for(const du of [0,4.2,8.4]) {
      face(0x304b5a,21-du,6.76,-.64,3.86,12.7,.25,'glass');
      for(let row=1;row<=8;row++) face(iron,21-du,row*1.57,-.81,3.91,.069,.1);
      face(iron,21-du,6.76,-.82,.083,12.7,.11);
    }
    face(wall,16.8,3.52,-1.29,13.4,.61,2.8);
  }
}
