import * as T from 'three';
import { terrainField } from '../../world/terrain';
import { Face, frame, sill } from './frontage';
import { iron } from './kit';

// Raked view at 0005-000 and 0005-030. Use the wall's datum throughout the turn.
export function roundedGlass(f:Face, radius:number, bottom:number, top:number, levels:number) {
  const n=10, angle=Math.PI/(2*n), w=2*radius*Math.tan(angle/2), h=top-bottom;
  for(let i=0;i<n;i++) {
    const a=f.yaw+(i+.5)*angle;
    const p=new Face(f.k,f.signs,f.cx+radius*Math.sin(a),f.cz+radius*Math.cos(a),a,f.base);
    // Radial backing returns into the original walls; no open ends or floating skin.
    p.box(0x2a4851,0,bottom+h/2,-radius*.5,w+.02,h,radius,'flat');
    p.box(i%3===0?0x376473:0x265565,0,bottom+h/2,0,w+.03,h,.16,'glass');
    p.box(frame,w/2,bottom+h/2,.1,.082,h,.18);
    for(let j=0;j<=levels;j++)p.box(iron,0,bottom+j*h/levels,.09,w+.07,.17,.23);
  }
}

// A tiled stone return with real depth, only the joints are non-shadowing strips.
function stonePanel(f:Face,u:number,w:number,base:number,top:number,depth:number) {
  const h=top-base, y=(base+top)/2, nx=Math.ceil(w/1.55), ny=Math.ceil(h/1.02);
  f.box(0xcbbcac,u,y,depth/2-.02,w,h,depth+.04);
  for(let i=1;i<nx;i++) f.box(0x9b9185,u+w*(i/nx-.5),y,depth+.008,.024,h,.025,'flat');
  for(let i=1;i<ny;i++) f.box(0xa29183,u,base+h*i/ny,depth+.014,w,.024,.025,'flat');
  f.box(0x847d75,u,base+.06,depth-.08,w,.12,.24);
}

// Edge angles stand away from the wall. An empty advertising frame should reveal
// the tile joints behind it rather than show an opaque placeholder rectangle.
function frameRails(f:Face,u:number,y:number,v:number,w:number,h:number) {
  for(const s of [-1,1]) {
    f.box(frame,u+s*w/2,y,v,.14,h,.31);
    f.box(frame,u,y+s*h/2,v,w+.15,.15,.31);
    f.box(sill,u+s*w/2,y,v+.16,.085,h,.038,'flat');
    f.box(sill,u,y+s*h/2,v+.16,w,.085,.038,'flat');
  }
}

// 0005-024..066: the diagonal screen, narrow blue posters on buff cladding,
// and the ribbed blue band are three different planes, not a repeating marquee.
export function clothingCorner(f:Face,side:Face) {
  const blue=0x2465a1;
  for(const p of [f,side]) {
    const front=p===f, span=front?67:54, dir=front?1:-1;
    const u=dir*(span/2-8.2);
    stonePanel(p,0,span,4.72,20.55,.36);
    stonePanel(p,u,10.8,4.72,20.55,2.8);
    p.box(blue,0,20.55,.48,span,.66,1.04);
    p.box(blue,u,20.55,1.6,10.8,.66,2.71);
    for(let j=0;j<4;j++) {
      const x=dir*(span/2-8.2-j*(front?14.4:12.3)), v=j===0?2.8:.36;
      frameRails(p,x,13.3,v+.16,6.5,9.45);
      p.text(x,13.3,v+.13,6.36,9.29,['全国\n退换','好品质\n好价格','百店\n同采','奉献 友爱\n互助 进步'][j],j===3?0xe3decf:blue,j===3?0x7a3e35:0xe4e2d6);
    }
    const mid=dir*(span/2-26);
    p.box(0x174b85,mid,5.9,.73,24.8,2.19,.98);
    for(let i=-21;i<=21;i++)p.box(0x669bc6,mid+i*.57,5.9,1.27,.06,2.11,.15,'flat');
    p.signs.add(p.at(mid,5.92,1.38),21,2.05,p.yaw,'衣世界服装超市',null);
    for(const s of [-1,1]) p.box(0x82add4,mid,5.9+s*1.1,1.27,24.94,.115,.19);
    if(!front)p.text(-20.3,3.72,.47,13,1.69,'oppo',0xece9df,0x4c5956);
  }
  const corner=new Face(f.k,f.signs,-385,501,Math.PI/4,f.base);
  corner.box(blue,0,12.74,.12,8.13,16.4,.46);
  frameRails(corner,0,10.86,.51,7.54,11.94);
  corner.text(0,19.03,.44,7.79,3.61,'衣 世 界\n服 装 超 市',blue);
  // Poster colours only; omit changing prices, campaign copy and contacts.
  corner.box(0x992d2b,0,10.86,.41,7.4,11.81,.15,'flat');
  for(let i=0;i<6;i++) {
    const h=1.35+(i*7%5)*.55;
    corner.box(i%2?0xd47741:0xedb76a,(i-2.5)*1.18,5.13+h/2,.52,1.07,h,.08,'flat');
  }
  corner.text(0,13.11,.53,6.95,4.73,'亲 子\n乐 园',0x992d2b,0xf2dc92);
  f.signs.add(f.at(-22,6.57,.48),13,1.91,0,'坤域台球',null,0xa82627);
}

// 0005-090..150. Local +U points east. The 9 ground-floor openings are
// independent of the upper stone wings, slot windows and inset clerestory.
export function shunbang(f:Face) {
  const k=f.k;
  // A continuous recessed glass ribbon and deep soffit behind the top edge.
  f.box(0x334853,0,22.69,.27,116.96,4.92,.52,'glass');
  for(let i=-22;i<=22;i++)f.box(iron,i*2.53,22.9,.64,.1,4.4,.27);
  f.box(0x82796d,0,24.84,2.08,117,.39,4.28);
  f.box(0xdcd0bb,0,25.21,2.14,117.7,.53,4.71);
  f.box(iron,0,25.54,1.65,118,.16,6.42);
  stonePanel(f,-46.5,24,4.84,25.29,4.26);
  stonePanel(f,5,73,4.84,20.92,4);
  stonePanel(f,51.5,14,4.84,20.92,4);
  for(const u of [-33,43]) {
    f.box(0x38505c,u,12.95,1.76,3.1,16.15,.38,'glass');
    f.box(frame,u,12.95,2,.102,16.15,.19);
    for(let j=0;j<=5;j++) f.box(iron,u,4.92+3.18*j,2,3.06,.127,.31);
    for(const s of [-1,1])f.box(0x8c8277,u+s*1.47,12.92,2.94,.115,16.12,2.1);
    // Two top-hung sashes projecting from the shadow line.
    for(const y of [8.78,15.14]) {
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.46);
      k.put('glass',0x20353f,f.at(u,y,2.38),[2.78,1.53,.11],q);
      f.box(iron,u,y-.67,2.73,2.8,.11,.12);
    }
  }
  for(let i=0;i<10;i++) {
    const u=-58.5+i*13;
    const foot=terrainField.getHeight(f.cx+u,f.cz+3)-f.base;
    k.rod(0xb9aa9a,f.at(u,foot-.05,3),f.at(u,4.88,3),.57,'pole');
    k.rod(0x908880,f.at(u,foot-.05,3),f.at(u,foot+.65,3),.64);
    for(let j=0;j<5;j++)k.rod(0x807367,f.at(u,foot+.88+j*.75,3),f.at(u,foot+.904+j*.75,3),.584);
    if(i>0 && i<9) f.text(u,foot+2.1,3.59,.73,2.43,i%2?'国\n补\n开\n始':'手\n机\n换\n新',i%2?0xc9362a:0x19568c);
    if(i===9)break;
    f.box(0xc2b8aa,u+6.5,4.79,1.98,13,.14,3.97);
    for(let j=0;j<4;j++) {
      f.box(0x968a7c,u+j*3.25,4.71,2,.042,.038,4,'flat');
      f.box(0xfff6dd,u+1.6+3.22*j,4.705,2.51,.31,.05,.31,'lit');
    }
  }
  for(const u of [-46.5,-24,-9.5,5,19.5,34,51.5]) {
    const v=u< -33?4.26:4;
    frameRails(f,u,15.48,v+.31,10.88,9.78);
    for(const s of [-1,1])for(const t of [-1,1])f.box(iron,u+5.4*s,15.48+4.13*t,v+.12,.12,.12,.36);
    if(u===34||u===-9.5)f.box(0xe6e0d4,u,15.48,v+.24,10.69,9.61,.09,'flat');
    if(u===51.5) {
      // Exposed mesh backing with remnants of yellow cladding, 0005-102.
      f.box(0x857d72,u,15.48,v+.07,10.71,9.6,.1,'flat');
      for(let i=-3;i<=3;i++) {
        f.box(sill,u+i*1.31,15.48,v+.18,.062,9.67,.18,'flat');
        f.box(sill,u,15.48+i*1.2,v+.19,10.71,.063,.16,'flat');
      }
      for(const s of [-1,1])f.box(0xe4cf9a,u+s*4.68,15.48,v+.28,1.23,9.61,.08,'flat');
    }
  }
  f.signs.add(f.at(-46.5,23,4.38),21,2.39,0,'舜邦 · 时代广场',null,0x473d36);
  f.signs.add(f.at(-46.5,6.77,4.38),21,2.04,0,'驿家主题客房',null);
  f.text(51.5,6.28,4.14,13.96,2.72,'中国移动  5G',0x2767a1);
  // West return at Xiguan: follow the glazed slots and stone courses, not new shops.
  const side=new Face(k,f.signs,-575,466.5,-Math.PI/2,f.base);
  for(let i=-2;i<=2;i++) {
    const u=i*10.6;
    side.box(0x40616a,u,2.5,.04,10.27,3.61,.21,'glass');
    for(let j=0;j<5;j++)side.box(iron,u+2.02*(j-2),2.5,.18,.109,3.65,.19);
    stonePanel(side,u,9.21,4.69,24.64,.53);
    side.box(0x3b5361,u+4.96,14.66,.08,.69,19.96,.25,'glass');
  }
}
