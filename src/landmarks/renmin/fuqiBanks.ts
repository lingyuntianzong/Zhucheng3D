import * as T from 'three';
import type { BuildingTuple } from '../../types/world';
import { terrainField } from '../../world/terrain';
import type { Kit, XYZ } from './kit';

// 0005-534/540 and 0010-007: set-back riverside residential group. Existing
// infill centres anchor the front row, not surveyed heights or apartment plans.
export const bankTowers: BuildingTuple[] = [
  [-1088.73,475.37,20,17,52,-.068,1], [-1082.38,440.77,23,17,55,-.094,1],
  [-1084.72,411.16,21,17,49,-.094,1], [-1085.62,365.38,26,18,51,-.030,1],
];

function apartments(k: Kit, facades: T.MeshStandardMaterial[]) {
  const night = new T.MeshStandardMaterial({roughness:.31, emissive:0xffd79b, emissiveIntensity:0});
  facades.push(night);
  k.define('fuqi_lit_pane',new T.BoxGeometry(),night,false);
  k.define('fuqi_tower',new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.87}),true,true);
  for (const [block,[x,z,w,d,h,yaw]] of bankTowers.entries()) {
    const base=terrainField.getHeight(x,z);
    const box = (c:number,u:number,y:number,v:number,a:number,b:number,t:number,key='trim') => {
      const px=x+u*Math.cos(yaw)+v*Math.sin(yaw), pz=z-u*Math.sin(yaw)+v*Math.cos(yaw);
      k.box(c,px,y+base-terrainField.getHeight(px,pz),pz,a,b,t,key,yaw);
    };
    box(0xdad8d1,0,h/2,0,w,h,d,'fuqi_tower');
    box(0x82746e,0,.94,0,w+.83,5.7,d+.85,'box');
    box(0x69534e,0,h,0,w+.45,.63,d+.45);
    box(0xddd9d0,0,h+1.13,0,w*.56,2.2,d*.49);
    for (let j=0;j<5;j++) box(0x625553,w*(j-2)*.116,h+2.58,0,.21,1.24,d*.71);
    for (const v of [-d*.34,d*.34]) box(0x746159,0,h+3.28,v,w*.65,.23,.44);
    // South faces carry alternating white piers and projecting dark oriels.
    // The river-facing gable has a much narrower strip of glass. The view
    // from the bridge does not resolve rear windows or individual floor plans.
    const podium=3.79, pitch=(h-podium)/15;
    for(const side of [-1,1]) for(const gable of [false,true]) {
      const span=gable?d:w, edge=(gable?w:d)/2;
      const part=(color:number,u:number,y:number,out:number,width:number,height:number,depth:number,key='flat')=>{
        const v=side*(edge+out);
        if(gable) box(color,v,y,u,depth,height,width,key);
        else box(color,u,y,v,width,height,depth,key);
      };
      const columns=gable?3:6, bay=span/columns;
      for(let j=0;j<columns;j++) {
        const u=bay*(j+.5-columns/2);
        const oriel=gable ? j===1 : j===1 || j===4;
        const width=oriel?bay*.85:bay*(gable?.32:.63), projection=oriel?.53:.075;
        if(oriel) part(0x635854,u,(h+podium)/2,.5*projection,width+.25,h-podium,projection,'trim');
        for(let r=0;r<15;r++) {
          const y=podium+(r+.5)*pitch, wh=pitch*(oriel?.76:.59);
          const lit=(r*13+j*7+block*3+side+(gable?3:0))%11<4;
          part(oriel?0x364755:0x526471,u,y,projection,width,wh,.115,lit?'fuqi_lit_pane':'flat');
          part(0xe5e2d9,u,y-wh/2-.075,(projection+.21)/2,width+.31,.15,projection+.21);
          part(0x292f35,u,y,projection+.07,.05,wh,.052);
          if(oriel) {
            part(0xa8a29a,u,y+wh/2+.07,projection,width+.25,.14,.22);
            part(0x343b42,u,y+.19*wh,projection+.075,width,.045,.049);
          }
        }
      }
      for(const s of [-1,1]) {
        part(0x71625e,s*(span/2-.34),(h+podium)/2,.12,.53,h-podium,.28,'trim');
        part(0xedece5,s*bay*(gable?.51:1.98),(h+podium)/2,.16,.32,h-podium,.38,'trim');
      }
    }
  }
}

// Alpha-cut leafy twigs on crossed branch planes. Willow sprays are elongated,
// cedars have flat tiered boughs. No spherical crowns or photographic billboards.
function leafMaterial(k: Kit) {
  const c=document.createElement('canvas'); c.width=c.height=128;
  const g=c.getContext('2d')!;
  for(let j=0;j<19;j++) {
    const a=j*2.4, r=29+k.rand()*26, x=64+Math.cos(a)*r, y=64+Math.sin(a)*r;
    g.strokeStyle='#766d54'; g.lineWidth=1.4;
    g.beginPath(); g.moveTo(64,66); g.lineTo(x,y); g.stroke();
    for(let i=0;i<39;i++) {
      const f=Math.sqrt(k.rand()), u=64+(x-64)*f+k.rand()*24-12, v=64+(y-64)*f+k.rand()*24-12;
      const tone=Math.floor(168+k.rand()*57+(64-v)*.38);
      g.fillStyle=`rgb(${tone},${tone},${tone})`; g.beginPath();
      g.ellipse(u,v,2.4,5.3,a+k.rand()*1.3,0,Math.PI*2); g.fill();
    }
  }
  const mat=new T.MeshLambertMaterial({map:new T.CanvasTexture(c),alphaTest:.41,side:T.DoubleSide});
  mat.shadowSide=T.DoubleSide;
  k.define('fuqi_twig',new T.PlaneGeometry(),mat);
}

function spray(k: Kit, pos: XYZ, w: number, h: number, color: number, tilt=0) {
  const yaw=k.rand()*Math.PI;
  for (let i=0;i<2;i++) {
    const q=new T.Quaternion().setFromEuler(new T.Euler(tilt+k.rand()*.25-.125,yaw+1.52*i,k.rand()*.32-.16,'YXZ'));
    k.put('fuqi_twig',color,pos,[w,h,1],q);
  }
}

function tree(k: Kit, x: number, z: number, i: number) {
  const cedar=i%4===1, willow=i%4===0 || i%4===3;
  const h=(cedar ? 10.7 : willow ? 7.3 : 9.3) + k.rand()*2;
  const bark=0x584739, greens=cedar ? [0x365842,0x234837,0x2f5142] : [0x456b36,0x578139,0x305b34,0x6b903c];
  const trunk=cedar ? .97 : .57;
  k.rod(bark,[x,-.44,z],[x,h*trunk,z],.224,'pole');
  const count=cedar ? 23 : 12;
  for (let j=0; j<count; j++) {
    const a=j*2.4+i, t=j/count, r=(cedar ? 3.5-2.7*t : 1.5+k.rand()*2.1);
    const u=Math.cos(a), v=Math.sin(a), origin=h*(cedar ? .32+.66*t : .33+.214*t);
    const y=cedar ? origin+.13 : h*(.72+.23*k.rand());
    const tip:XYZ=[x+r*u,y,z+r*v];
    k.rod(bark,[x,origin,z],tip,.078,'limb');
    const color=k.pick(greens);
    spray(k,tip,cedar ? r+1.65 : 4.32,cedar ? 1.52 : 3.63,color,cedar ? -.55 : -.23);
    if (willow) {
      for (let m=-1;m<=1;m++) {
        const len=2.2+3.25*k.rand();
        spray(k,[tip[0]+.61*u+m*.67*v,y-len*.4,tip[2]+.61*v-m*.67*u],1.29,len,color);
      }
    } else if(!cedar) spray(k,[x+r*u*.52,y+1.02,z+r*v*.52],3.47,3.62,k.pick(greens));
  }
}

function solar(k: Kit, x: number, z: number) {
  const white=0xe9e6d9;
  k.rod(white,[x,-.08,z],[x,4.51,z],.056,'pole');
  for(const s of [-1,1]) {
    k.rod(white,[x,3.81,z],[x+s*.72,4.05,z],.043);
    k.box(white,x+s*.63,4.09,z,.76,.084,.28);
    k.put('bulb',white,[x+s*.63,4.023,z],[.29,.056,.104]);
  }
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.87);
  k.put('trim',white,[x,4.67,z],[1.05,.081,.748],q);
  k.put('trim',0x1e3454,[x,4.719,z+.056],[.966,.044,.664],q);
  for(let i=-2;i<=2;i++) k.put('flat',0x667c94,[x+i*.157,4.736,z+.076],[.012,.015,.666],q);
}

export function addFuqiBanks(k: Kit, facades: T.MeshStandardMaterial[]) {
  apartments(k,facades); leafMaterial(k);
  // Blue floating modules visible to the left in 0010-007. Decorative, not
  // a walkable platform. Seat them on the river, independent of the arch.
  for(const [x,z,yaw] of [[-1004,484,-.31],[-993,480,-.19]]) {
    const y=terrainField.getWaterSurfaceY(x,z)-terrainField.getHeight(x,z);
    k.box(0x223555,x,y+.04,z,1.22,.34,4.36,'trim',yaw);
    for(let i=-2;i<=2;i++) {
      const v=i*.854;
      k.box(0x2449ae,x+v*Math.sin(yaw),y+.23,z+v*Math.cos(yaw),1.16,.11,.829,'trim',yaw);
    }
  }
  // 0005-444..492: single-storey riverside "公共卫生间 PUBLIC TOILET" sitting on the lower
  // east embankment terrace beside the rising north bridge rail, roof peeking near rail height.
  const tx = -933.5, tz = 500.5;
  const toiletFloor = -2.2 - terrainField.getHeight(tx, tz);
  k.box(0x88847d, tx, toiletFloor - 1.5, tz, 11.4, 3.0, 6.4, 'box');
  k.box(0xb5afa3, tx, toiletFloor + 1.85, tz, 11.0, 3.7, 6.0, 'box');
  k.box(0x8f8a80, tx, toiletFloor + 3.78, tz, 11.35, .28, 6.35, 'box');
  k.box(0x524e48, tx, toiletFloor + 3.02, tz + 3.05, 10.6, .68, .12, 'trim');
  k.box(0x282d31, tx, toiletFloor + 1.25, tz + 3.02, 2.2, 2.5, .14, 'box');
  for (const dx of [-3.4, 3.4]) k.box(0x2c3c44, tx + dx, toiletFloor + 2.05, tz + 3.03, 2.4, .72, .12, 'glass');
  k.sign([tx, toiletFloor + 3.02, tz + 3.13], 7.4, .56, 0, (g, w, h) => {
    g.fillStyle = '#4e4b45'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#dcd7cc'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 28px "Microsoft YaHei", sans-serif';
    g.fillText('公共卫生间  PUBLIC TOILET', w / 2, h / 2);
  });

  // 0005-504..522 & 0010-003/007: dense cedar, willow & rounded shrub slope hugging the east bridgehead
  // (plus SE bridgehead willows between abutment and Kangming Optician seen in 0010-000).
  for (const [bx, bz, idx] of [
    [-953.5, 502.2, 1], [-950.5, 496.5, 0], [-956.2, 491.0, 1], [-952.0, 485.0, 3],
    [-939.5, 500.5, 1], [-935.5, 491.5, 0], [-954.0, 499.0, 2], [-924.0, 502.5, 1],
    [-924.0, 551.5, 0], [-915.0, 553.0, 3], [-907.5, 554.0, 1], [-933.0, 555.0, 0],
  ] as [number, number, number][]) {
    if (!terrainField.isInWaterBasin(bx, bz)) tree(k, bx, bz, idx);
  }
  for (let i = 0; i < 16; i++) {
    const sx = -958.5 + (i % 5) * 2.2 + k.rand() * .6;
    const sz = 493.5 + Math.floor(i / 5) * 3.4 + k.rand() * .8;
    const sy = terrainField.getLandHeight(sx, sz) - terrainField.getHeight(sx, sz) + .68;
    spray(k, [sx, sy, sz], 2.75, 1.72, k.pick([0x385c2d, 0x466b32, 0x2f4f28]));
  }
  // Sculptural landscaping boulder on the east embankment slope (0010-003 / 0010-007)
  const rx = -953.0, rz = 491.2;
  const ry = terrainField.getLandHeight(rx, rz) - terrainField.getHeight(rx, rz) + .62;
  k.put('stone', 0xbab7ae, [rx, ry, rz], [1.65, 1.05, 1.15], .4);

  // Follow the bends of waterPolys[0], stopping short of the bridge. Keep the
  // new landscaping in the strip between the water and both riverside roads.
  const roads = [
    [[-1066.36,516.5],[-1062.45,496.89],[-1059.79,457.58],[-1048.85,341.06],[-1045.29,303.23],[-1029.11,156.12]],
    [[-945.16,512.9],[-944.69,479.63],[-919.56,417.4],[-914.73,394.26],[-854.83,-287.26]],
  ];
  const banks = [
    [[-1047.2,502.3],[-1045.9,492.56],[-1019.63,402.42],[-1007.7,276.69]],
    [[-960.35,503.7],[-958.3,482.47],[-942.8,434.04],[-947.52,388.29],[-952.91,370.13],[-934.72,249.72]],
  ];
  for (const [index,points] of banks.entries()) {
    const side=index===0 ? -1 : 1;
    const road = roads[index];
    const clear = (x:number,z:number) => {
      if (terrainField.isInWaterBasin(x,z) || terrainField.isOnBridge(x,z)) return false;
      for(let i=1;i<road.length;i++) {
        const [ax,az]=road[i-1], dx=road[i][0]-ax, dz=road[i][1]-az;
        const t=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
        if (Math.hypot(x-ax-t*dx,z-az-t*dz)<6.2) return false;
      }
      return true;
    };
    let serial=0;
    for (let n=1;n<points.length;n++) {
      const [x0,z0]=points[n-1], [x1,z1]=points[n];
      const len=Math.hypot(x1-x0,z1-z0), count=Math.ceil(len/4), yaw=Math.atan2(x1-x0,z1-z0);
      for(let j=0;j<count;j++,serial++) {
        const t=(j+.5)/count, x=x0+(x1-x0)*t, z=z0+(z1-z0)*t;
        const width=len/count;
        const strip=(c:number,off:number,top:number,depth:number,w:number) => {
          const px=x+side*off;
          const uy=Math.cos(yaw), ux=Math.sin(yaw);
          const y0=terrainField.getLandHeight(px-ux*width/2,z-uy*width/2);
          const y1=terrainField.getLandHeight(px+ux*width/2,z+uy*width/2);
          const pitch=-Math.atan2(y1-y0,width);
          const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
          k.put('flat',c,[px,top-depth/2+(y0+y1)/2-terrainField.getHeight(px,z),z],[w,depth,width+.12],q);
        };
        strip(0x958879,.10,-.08,1.56,.52);
        strip(0xc3b39e,.08,.093,.18,.62);
        strip(0x567341,2.28,.037,.365,4.25);
        strip(0x886c5d,3.7,.081,.14,1.87);
        if (serial%2===0) {
          const tx=x+side*(7.07+k.rand()*1.3);
          if (clear(tx,z)) tree(k,tx,z,serial/2+index);
        }
        for (let m=0;m<2;m++) {
          const p:XYZ=[x+side*(1.41+k.rand()*.61),.55+k.rand()*.32,z+m*1.62];
          spray(k,p,2.35,1.48,k.pick([0x416634,0x547130,0x3a552d]));
        }
        if (side===1 && serial%5===3 && clear(x+4.95,z)) solar(k,x+4.95,z);
      }
    }
  }
}
