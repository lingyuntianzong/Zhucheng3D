import * as T from 'three';
import { terrainField } from '../../world/terrain';
import { Face, Letters, frame, sill } from './frontage';
import { Kit, iron } from './kit';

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

// 0005-024..087: Chamfered SE corner of Clothing World (recessed at z=495.5),
// distinct east-facing posters on Heping St, upper west wing rising behind
// the projecting 1F Haoxianglai + Yidunzhou pavilion (z=503.5), plus the
// fluted grey corner drum at the SW edge of the main massing.
export function clothingCorner(f:Face,side:Face) {
  const blue=0x2465a1, deepBlue=0x174b85;
  // South recessed wall (x = -442..-385 -> width 57 m, centered on f at -413.5, 495.5).
  // East wall faces Heping St (z = 447.5..495.5 -> span 48 m, centered on side at -385, 471.5).
  // Upper volume behind Haoxianglai (x = -442..-421) rests above the 1F pavilion roof (y=5.65..20.8).
  f.box(0xcabba7,-18,13.2,-24,21,15.2,48,'box');
  f.box(0xb9ab99,-18,20.9,-24,21,.24,48.4);
  stonePanel(f,-3.25,50.5,4.9,20.55,.36);
  f.box(blue,-3.25,20.55,.52,50.5,.72,1.12);
  // Blue ribbed "衣世界服装超市" fascia above 商场入口 / 云朵影巢 (x = -421..-397 -> local u = -7.5..16.5)
  f.box(deepBlue,4.5,5.9,.68,24.2,2.16,.92);
  for(let i=-20;i<=20;i++)f.box(0x669bc6,4.5+i*.57,5.9,1.19,.06,2.08,.14,'flat');
  f.signs.add(f.at(4.5,5.92,1.29),20.5,2.0,0,'衣世界服装超市',null);
  for(const s of [-1,1]) f.box(0x82add4,4.5,5.9+s*1.08,1.19,24.3,.115,.18);

  // South-face vertical posters matching 0005-036..066 (east to west: 终身退换, 好品质更低价, 百店同采, 奉献友爱互助进步)
  const southPosters:[number,string,number,number][]=[
    [13.5,'终身\n退换',blue,0xe8e6dc],
    [2.5,'好品质\n更低价',blue,0xe8e6dc],
    [-11.5,'百店\n同采',blue,0xe8e6dc],
    [-22.5,'奉献 友爱\n互助 进步',0xe3decf,0x6e3a32],
  ];
  for(const [u,txt,bg,fg] of southPosters) {
    frameRails(f,u,13.8,.52,6.2,9.1);
    f.text(u,13.8,.49,6.04,8.94,txt,bg,fg);
  }
  // Bold red "坤域台球" directly above Haoxianglai's 1F roof, beneath 百店同采 (0005-050..066)
  f.signs.add(f.at(-11.5,7.35,.52),10.4,1.95,0,'坤域台球',null,0xa82627);

  // Curved fluted grey corner column on SW edge of the main Clothing World tower, flush with roof (0005-066..078)
  for(let i=0;i<11;i++) {
    const a=Math.PI+(i+.5)*(Math.PI*.5)/11;
    const drum=new Face(f.k,f.signs,-440.5+Math.sin(a)*2.0,496.2+Math.cos(a)*2.0,a,f.base);
    drum.box(i%2?0xa7aeb4:0x959ca3,0,13.15,0,.35,14.9,.28);
    for(let r=0;r<12;r++) drum.box(0x7c838a,0,6.1+r*1.20,.15,.36,.038,.05,'flat');
  }
  f.k.rod(0x889098,f.at(-27,5.7,.7),f.at(-27,20.6,.7),1.95);

  // East facade facing Heping Street (0005-024): distinct posters & blue ribbed band
  stonePanel(side,3.25,41.5,4.9,20.55,.36);
  side.box(blue,3.25,20.55,.52,41.5,.72,1.12);
  const eastPosters:[number,string,number,number][]=[
    [-8.5,'夏天\n这样穿',0x3d3a42,0xf0d6a4],
    [3.0,'省心\n省时\n省钱',blue,0xeae8de],
    [14.5,'挑战全网\n最低价',blue,0xeae8de],
  ];
  for(const [u,txt,bg,fg] of eastPosters) {
    frameRails(side,u,13.8,.52,6.2,9.1);
    side.text(u,13.8,.49,6.04,8.94,txt,bg,fg);
  }
  side.box(deepBlue,3.5,5.9,.68,26,2.16,.92);
  for(let i=-22;i<=22;i++)side.box(0x669bc6,3.5+i*.57,5.9,1.19,.06,2.08,.14,'flat');
  side.signs.add(side.at(3.5,5.92,1.29),21,2.0,side.yaw,'衣世界服装超市',null);
  for(const s of [-1,1]) side.box(0x82add4,3.5,5.9+s*1.08,1.19,26.1,.115,.18);
  // 0005 00:36–48: light fascia, vertical glazing and low red displays.
  // The northern continuation and showcase spacing are inferred. These are
  // shallow display windows on the existing solid wall, not additional doors.
  for(let j=-7;j<=7;j++) {
    const u=j*3.12;
    side.box(0x343d43,u,1.78,.13,3.12,2.86,.26);
    side.box(sill,u,.31,.21,3.12,.31,.48);
    for(const n of [-1,1]) {
      const v=u+n*.76;
      side.box(j%3?0x496170:0x5d727b,v,1.75,.27,1.46,2.61,.06,'glass');
      side.box(0x8a999c,v,2.51,.32,1.51,.063,.07);
      side.box(0xbcc5c5,v,1.13,.33,1.51,.055,.06);
      if((j+7)%4!==1) {
        side.box(0xd6d2c5,v,.71,.34,1.32,.55,.14);
        side.box(j<0?0xa63f3c:0x425263,v,.76,.42,1.26,.31,.025,'flat');
        for(let i=-1;i<=1;i++)
          side.box(i===0?0xc0bfb9:0x313f4d,v+.35*i,1.14,.38,.18,.29,.04,'flat');
      }
    }
    side.box(0xc4c4b9,u+1.49,1.76,.31,.14,2.72,.21);
    side.box(0x717675,u,4.64,.39,3.12,.19,.92);
    side.box(0xe8e3d7,u,3.77,.25,3.12,1.57,.38);
    side.box(0x414951,u,2.97,.43,3.12,.082,.43);
  }
  side.text(-16.5,3.77,.53,11.5,1.55,'oppo',0xece9df,0x4c5956);
  side.text(-4.5,3.77,.53,11.0,1.55,'HONOR',0xece9df,0x353b42);
  for(let j=1;j<=7;j++) {
    for(let r=0;r<6;r++)side.box(0xaaa9a1,j*3.12,3.14+r*.24,.46,2.96,.037,.045,'flat');
  }

  // Prominent 45-degree chamfered SE corner housing the signature Clothing World billboard,
  // bridging cleanly outside the (-385, 495.5) corner above LianDe & OPPO (0005-024..048).
  const corner=new Face(f.k,f.signs,-384.6,495.9,Math.PI/4,f.base);
  corner.box(0xcabba7,0,12.8,-2.1,10.2,15.8,4.2,'box');
  // Carry the yellow fascia under the LED, seen obliquely at 00:36.
  // Return to the orthogonal shop walls above the walkable approaches.
  corner.box(0x53585b,0,4.76,-2.32,10.2,.28,5.08);
  f.box(0xe2b64a,24,3.84,.18,9,1.58,.46);
  f.box(0x53585b,24,4.76,.19,9,.28,.63);
  f.box(0x423f3a,24,3.05,.18,9,.095,.61);
  corner.box(0xe2b64a,0,3.84,-2.25,10.15,1.58,4.93);
  corner.text(.52,3.84,.25,8.62,1.53,'联 德 手 机 连 锁',0xe4b848,0x293b77);
  corner.box(0x913459,-4.42,3.84,.27,.69,.97,.14);
  corner.box(0xf1e4c7,-4.53,3.87,.35,.085,.73,.036);
  corner.box(0xf1e4c7,-4.36,3.53,.35,.41,.067,.036);
  corner.box(0x423f3a,0,3.05,-2.24,10.2,.095,5);
  for(let i=-4;i<=4;i++)corner.box(0xe5dfc9,i,2.99,-.31,.61,.045,.17,'lit');
  corner.box(blue,0,12.85,.12,9.8,15.8,.46);
  corner.box(blue,0,20.55,.35,10.1,.72,.92);
  frameRails(corner,0,11.0,.52,8.8,11.6);
  corner.text(0,18.95,.45,9.2,3.4,'衣 世 界\n服 装 超 市',blue);
  corner.box(0xb52b29,0,11.0,.42,8.64,11.46,.15,'flat');
  for(let i=0;i<6;i++) {
    const h=1.4+(i*7%5)*.55;
    corner.box(i%2?0xd97a3e:0xf0be6c,(i-2.5)*1.38,5.3+h/2,.53,1.25,h,.08,'flat');
  }
  corner.text(0,13.4,.54,8.1,4.7,'火 龙 龙\n亲 子 乐 园',0xb52b29,0xf8e296);
}

// 0005-050..087: Projecting 1F Haoxianglai (x=-441..-421) + Yidunzhou (x=-454..-441)
// wing jutting 8 m south in front of Clothing World's recessed courtyard (z=495.5 -> 503.5).
export function haoxianglaiPavilion(k:Kit,signs:Letters) {
  const red=0xaf2932, darkRed=0x89212c;
  // 0005 01:06: three large glyphs, two smaller lines and a row of floodlights.
  // Reuse the existing atlas for text and model the shallow relief separately.
  function brand(f:Face,u:number,w:number) {
    f.signs.add(f.at(u-w*.13,4.56,.36),w*.73,2.01,f.yaw,'好想来',null,0xfff6ea);
    f.signs.add(f.at(u+w*.37,4.56,.36),w*.26,1.87,f.yaw,'品牌\n零食',null,0xfff6ea);
  }
  function plaque(f:Face,u:number) {
    const ivory=0xfff6e9, ink=0x312936;
    const spot=(x:number,y:number,w:number,h:number,c:number,v:number)=>
      k.put('stone',c,f.at(u+x,y,v),[w,h,.027],f.yaw);
    for(const side of [-1,1]) {
      const x=side*.26;
      k.rod(ivory,f.at(u+x*1.39,4.52,.36),f.at(u+x*.71,5.31,.36),.132);
      k.rod(ink,f.at(u+x*1.28,4.69,.485),f.at(u+x*.71,5.3,.485),.036);
    }
    spot(0,4.27,.73,.61,ivory,.494);
    for(const side of [-1,1]) {
      spot(side*.255,4.36,.156,.195,ink,.53);
      spot(side*.255-.039,4.406,.059,.073,ivory,.565);
      spot(side*.47,4.14,.073,.041,red,.53);
    }
    spot(0,4.042,.117,.118,ink,.53);
    spot(0,4.008,.081,.066,red,.562);
  }
  function lights(f:Face,n:number,pitch:number) {
    for(let i=0;i<n;i++) {
      const u=(i-(n-1)/2)*pitch;
      f.box(frame,u,5.69,.39,.06,.18,.32);
      f.box(iron,u,5.78,.59,.27,.16,.12);
      f.box(0xeee1ca,u,5.76,.522,.21,.09,.023,'lit');
    }
  }
  // South continuous fascia for Haoxianglai (20 m) + rabbit-ear brand plaques on both ends
  const sFace=new Face(k,signs,-431,503.5,0);
  sFace.box(red,0,4.55,.16,20.2,2.15,.32);
  sFace.box(darkRed,0,3.34,.22,20.2,.36,.36);
  brand(sFace,0,9.8);
  lights(sFace,18,1.11);
  for(const rx of [-8.55,8.55])plaque(sFace,rx);
  for(const u of [-7.5,-2.5,2.5,7.5])
    signs.add(sFace.at(u,3.34,.43),4.36,.32,0,'来来来 好想来  又便宜 又好吃',null,0xfbe5c8);
  // Frosted returns, red waist decals and safety markings stop short of both doors.
  for(const side of [-1,1]) {
    for(const u of [1.87,8.13]) {
      sFace.box(0x942331,side*u,1.42,.124,3.31,.17,.024,'flat');
      signs.add(sFace.at(side*u,1.42,.14),2.91,.154,0,'好想来   品牌零食',null);
    }
    for(let i=0;i<3;i++) {
      const u=side*(6.91+1.17*i);
      sFace.box(i===1?0x95b4b6:0xb4cecc,u,2.08,.081,1.14,2.19,.033,'flat');
      sFace.box(frame,u+side*.57,2.08,.11,.058,2.21,.061);
    }
    for(let i=0;i<4;i++) {
      const v=.34+i*.34;
      sFace.box(0x8f2527,side*8.25,.525-i*.14,v,3.28,.094,.017,'flat');
      sFace.box(0xe7ded2,side*8.25,.588-i*.14,v,3.28,.018,.021,'flat');
    }
  }
  sFace.box(red,10.08,4.55,.237,.48,2.15,.18);
  sFace.box(darkRed,10.08,3.34,.26,.48,.36,.29);
  // Visual 5th low granite curb step along the full 33 m podium (keeps walk_thresholds clearance)
  sFace.box(0x5d5752,-6.5,.07,1.62,33.2,.14,.32,'flat');

  // Protruding EAST-FACING glass wall & red fascia of Haoxianglai (x=-421, z=495.5..503.5, 8 m deep!)
  // Directly visible from Heping crosswalk & courtyard in 0005-048, 050, 054, 060, 063, 066!
  const eFace=new Face(k,signs,-421,499.5,Math.PI/2,sFace.base);
  eFace.box(0x524c47,0,.44,.04,8.0,.88,.22,'box');
  eFace.box(frame,-3.91,2.02,.14,.22,2.41,.31);
  eFace.box(0x3a5865,0,2.14,-.04,7.8,2.6,.12,'glass');
  for(let i=-2;i<=2;i++) eFace.box(frame,i*1.92,2.14,.05,.12,2.7,.18);
  eFace.box(red,0,4.55,.16,8.2,2.15,.32);
  eFace.box(darkRed,0,3.34,.22,8.2,.36,.36);
  brand(eFace,.89,5.91);
  plaque(eFace,-2.93);
  lights(eFace,8,1.02);
  for(const u of [-1.95,1.95])
    signs.add(eFace.at(u,3.34,.42),3.68,.3,Math.PI/2,'来来来 好想来  又便宜 又好吃',null,0xfbe5c8);
  for(let j=0;j<4;j++){
    const u=(j-1.5)*1.92;
    eFace.box(j===0?0x91b3b3:0x435455,u,2.01,.134,1.79,2.21,.054,'flat');
    eFace.box(darkRed,u,1.49,.176,1.8,.18,.021,'flat');
    eFace.box(frame,u,2.03,.18,.037,2.25,.047);
    for(let i=0;i<3;i++)eFace.box(0x9caba8,u,1.14+i*.7,.18,1.75,.04,.035,'flat');
  }
  // Narrow 3-step east apron steps at the protruding glass wall
  for(let i=0;i<3;i++) eFace.box(i%2?0x4c4844:0x59534e,0,.58-i*.18,.22+i*.32,8.0,.22,.34,'box');

  // Yidunzhou (壹顿粥, x=-454..-441, z=503.5): dark-brown angled mountain-ridge fascia (0005-078..087)
  const yFace=new Face(k,signs,-447.5,503.5,0,sFace.base);
  yFace.box(0x4a3d37,0,4.55,.16,13.1,2.15,.32);
  yFace.box(0x6d2c30,0,5.60,.28,13.1,.16,.44);
  yFace.box(0x6d2c30,0,3.42,.28,13.1,.16,.44);
  // Iconic diagonal red-brown mountain peak ridges across the fascia
  for(const [x0,y0,x1,y1] of [[-6.2,3.5,-3.6,5.5],[-3.6,5.5,-1.4,3.5],[-1.4,3.5,1.8,5.5],[1.8,5.5,4.2,3.5],[4.2,3.5,6.3,5.2]]) {
    k.rod(0x6e2b2f,yFace.at(x0,y0,.36),yFace.at(x1,y1,.36),.14);
  }
  yFace.signs.add(yFace.at(-1.2,4.58,.42),8.8,1.52,0,'壹 顿 粥',null,0xf7e7ca);
  // West closing wall of Yidunzhou at x=-454 revealing the deep setback to Shunbang (0005-087..090)
  const wFace=new Face(k,signs,-454,498.5,-Math.PI/2,sFace.base);
  wFace.box(0xbeb2a0,0,2.85,0,10.2,5.7,.35,'box');
  wFace.box(0x3b3f44,0,5.68,.06,10.4,.28,.45);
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
  // East corner return visible approaching Shunbang from Yidunzhou (0005-087..096)
  const eastSide=new Face(k,f.signs,-458,495,Math.PI/2,f.base);
  eastSide.text(0,6.28,.16,4.2,2.72,'消费99\n移动送手机',0x18437a);
  stonePanel(eastSide,-2.5,9,4.84,20.92,.32);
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
