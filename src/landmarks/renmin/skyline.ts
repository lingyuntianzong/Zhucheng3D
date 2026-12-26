import * as T from 'three';
import { terrainField } from '../../world/terrain';
import { Kit, iron, ivory } from './kit';
import { Face, Letters, frame, sill } from './frontage';
import { clothingCorner, roundedGlass, shunbang } from './commercialFacades';

const pi=Math.PI;
// Upper volumes are inset into the solid podiums. Four elevations, rather than
// a single plane facing the reference camera, so the cross streets work too.
function tower(k:Kit,l:Letters,x:number,z:number,w:number,d:number,base:number,roof:number,floors:number,white:boolean) {
  const f=new Face(k,l,x,z);
  const wall=white?0xd8d8d1:0xbeb4a5, level=(roof-base)/floors;
  f.box(wall,0,(base+roof)/2,0,w,roof-base,d,'box');
  for(let side=0;side<4;side++) {
    const a=side*pi/2, span=side%2?d:w, setback=(side%2?w:d)/2;
    const g=new Face(k,l,x,z,a), n=Math.floor(span/3.42);
    for(let i=0;i<floors;i++) {
      const y=base+(i+.5)*level;
      if(white)g.box(0x435165,0,y,setback+.021,span-.25,level*.84,.12,'flat');
      for(let j=0;j<n;j++)g.window((j+.5-n*.5)*(span-1.5)/n,y,setback+.11,(span-1.5)/n*(white?.86:.63),level*.6, (i*13+j*7+side*3)%11<6);
      g.box(ivory,0,y+level*.45,setback+.24,span+.65,white?.49:.19,white?1.32:.5);
    }
    for(const s of [-1,1]) {
      g.box(wall,s*(span/2-.42),(roof+base)/2,setback+.35,1.02,roof-base+1,1.08);
      if(white)g.box(0xc6c1b6,s*(span/2-2.3),(roof+base)/2+1,setback+.93,.65,roof-base+3,.88);
    }
  }
  f.box(sill,0,roof+.11,0,w+.65,.42,d+.65);
  f.box(0x958e87,0,roof+1.35,0,w*.48,2.6,d*.5);
  for(let j=0;j<7;j++) {
    const u=(j-3)*w*.14;
    f.box(frame,u,roof+.63,d*.5,.05,1.2,.055);
    if(white)f.box(ivory,u,roof+1.7,-d*.47,.54,3.42,.67);
  }
  if(white)f.box(ivory,0,roof+3.5,-d*.47,w*.95,.42,.9);
}

export function hepingEast(k:Kit,l:Letters) {
  const a=new Face(k,l,-306,506);
  // 0005-000 shows the green glass turn and red fascia; only the map
  // identifies the department store. No shop names inferred from the reflection.
  a.box(0x994036,0,4.91,.41,64,1.24,.78);
  a.box(ivory,0,4.29,.48,64,.13,1.12);
  for(let j=-2;j<=2;j++) {
    const x=j*14;
    for(const side of [-1,1])a.box(0xe7ded2,x+side*6.61,10.5,.66,.53,11.9,1.4);
    a.box(sill,x,16.34,.55,13.87,.59,1.34);
    a.box(0x754239,x,4.58,.53,13.61,.083,1.43);
  }
  roundedGlass(new Face(k,l,-339.5,504.5,-pi/2,a.base),3.4,.21,18.42,5);
  const west=new Face(k,l,-341,490,-pi/2,a.base);
  for(let i=-4;i<=4;i++) {
    const u=i*3.43;
    west.box(0x2f515a,u,2.29,.12,3.33,3.73,.31,'glass');
    west.box(frame,u+1.67,2.26,.31,.16,4,.33);
    for(let j=0;j<4;j++)west.window(u,6.29+j*3.32,.1,2.79,2.06);
  }
  west.box(0x993830,0,4.72,.55,31.96,1.25,1.16);
  // Street still: gold ribs pass *behind* the dark red lettering and the
  // roof letters sit on open steel brackets. The ground-floor uses display glass.
  const gold=new Face(k,l,-314,553,pi);
  const end=new Face(k,l,-342,576,-pi/2,gold.base);
  for(const p of [gold,end]) {
    const span=p===gold?56:46,n=Math.round(span/.39);
    p.box(0x695533,0,11,.13,span,12.79,.26);
    for(let i=0;i<n;i++)p.box(i%3?0xbb995f:0xd6b57c,(i+.5-n/2)*span/n,11,.42,.135,12.79,.46);
    for(const y of [4.56,17.43])p.box(0xbe9a5e,0,y,.45,span+.92,.24,.96);
    for(const s of [-1,1])p.box(0xc9a667,s*(span/2-.2),11,.38,.38,12.87,.72);
  }
  gold.signs.add(gold.at(6,10.6,.74),22,3.69,pi,'鑫 源 金 店',null,0x7c231e);
  gold.signs.add(gold.at(6,8.44,.74),21,.82,pi,'X I N  Y U A N    J I N  D I A N',null,0x342e2d);
  for(let j=0;j<4;j++) {
    const u=(j-1.5)*6;
    gold.signs.add(gold.at(u,19.67,.21),3.26,3.63,pi,'商业大厦'[j],null,0x6e2a24);
    for(const s of [-1,1]) {
      const x=u+s*.91;
      k.rod(iron,gold.at(x,17.75,-1.86),gold.at(x,20.24,.04),.051);
      gold.box(iron,x,18.91,.04,.083,2.85,.085);
    }
  }
  for(let i=-7;i<=7;i++) {
    const u=i*3;
    end.box(0x3d565d,u,2.09,.08,2.91,3.56,.19,'glass');
    end.box(frame,u+1.46,2.14,.22,.11,3.91,.27);
  }
  end.box(0x7f7063,0,.36,.24,46,.43,.6);
  end.box(0x929897,0,4.07,.38,46,.81,.78);
  // Glazed street access canopy at the north-east corner. The underground
  // passage beyond the visible landing is not surveyed; it is not a portal.
  const g=new Face(k,l,-340,511);
  for(const s of [-1,1]) {
    g.box(0xb7b1a7,0,.43,s*1.6,10.2,.56,.38,'box');
    g.box(0x77a8b8,0,1.56,s*1.59,10,1.94,.063,'pane');
  }
  for(let i=0;i<=6;i++) {
    const u=i*1.65-4.95;
    for(const s of [-1,1])g.box(iron,u,1.51,s*1.59,.105,2.07,.11,'box');
    for(let j=0;j<8;j++) {
      const a=(j-3.5)*.205;
      const p=g.at(u,2.53+.61*Math.cos(a),2.19*Math.sin(a));
      const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.atan(.29*Math.tan(a)));
      k.put('trim',iron,p,[.114,.11,.48],tilt);
      if(i<6) k.put('pane',0x86adb4,g.at(u+.825,2.53+.61*Math.cos(a),2.19*Math.sin(a)),[1.66,.066,.452],tilt);
    }
  }
  // 0005-012 / 048 / 054: the snack sign belongs to the low stair cover,
  // not to a neighbouring shop. Do not turn this unsurveyed stair into a portal.
  const head=new Face(k,l,-335,511,pi/2,g.base);
  head.text(0,2.43,.09,3.34,.48,'海派网红零食',0xab303a);
  for(const s of [-1,1]) {
    g.box(0xc7c2b6,0,1.02,s*1.69,10.22,.12,.22);
    for(let j=-3;j<=3;j++)g.box(0xd7d2c5,j*1.65,.74,s*1.69,.16,.98,.21);
  }
}

export function hepingWest(k:Kit,l:Letters) {
  // 0005 00:24–00:54: blue-framed return, stepped advertising boxes and
  // the older rounded, green-glazed hotel rising behind the clothing store.
  const f=new Face(k,l,-418.5,501);
  const returnWall=new Face(k,l,-385,474,pi/2,f.base);
  clothingCorner(f,returnWall);
  for(let j=-8;j<=8;j++) {
    returnWall.box(0x476474,j*3.12,2.35,.06,2.98,3.31,.18,'glass');
    returnWall.box(iron,j*3.12+1.5,2.35,.16,.125,3.64,.24);
    returnWall.box(sill,j*3.12,.66,.21,3.12,.23,.43);
  }
  returnWall.text(0,4.4,.72,19,1.08,'衣世界服装超市',0x23548a);
  tower(k,l,-421,471,48,34,20,37.19,5,false);
  for(let j=0;j<13;j++) {
    const t=(j-6)*.225;
    const q=new Face(k,l,-436+Math.sin(t)*5.4,487+Math.cos(t)*5.4,t);
    q.box(0x206966,0,28.7,0,1.26,15.9,.26,'glass');
    q.box(0xccc2ae,.605,28.7,.2,.12,15.9,.34);
    for(let i=0;i<5;i++)q.box(0xb9b2a1,0,21.2+i*3.36,.18,1.3,.37,.31);
  }
  for(let i=0;i<9;i++) {
    const u=-14+3.8*i;
    k.rod(sill,f.at(u,35,-11.24),f.at(u,35,-10.94),.91);
    k.rod(frame,f.at(u,35,-10.94),f.at(u,35,-10.83),.72);
  }
  f.signs.add(f.at(-3,39,-13),19,2.63,0,'亚 朵 客 房',null,0x302e30);
  for(let j=-4;j<=4;j++)f.box(iron,-3+j*2,38.26,-13.14,.099,2.51,.11);
  tower(k,l,-408,570,34,25,14.8,51.17,11,true);
  // Southwest tower: vertical piers on the east, rounded blue glazing on top.
  const south=new Face(k,l,-408,570);
  roundedGlass(new Face(k,l,-397,563.5,pi/2,south.base),8.5,47.84,52.19,2);
  for(let j=0;j<6;j++) south.box(0xb4ac9f,18.28,33.89,-2+j*2.64,.94,38.51,.62);
  tower(k,l,-502,574,64,25,15.6,35,6,false);
  // Hui Feng's return faces Heping Street; the side bays away from the
  // filmed corner are extrapolated from the horizontal street facade.
  const hui=new Face(k,l,-385,571.5,pi/2);
  for(let i=0;i<11;i++) {
    const u=(i-5)*3.28;
    hui.box(0x47616a,u,2.03,.09,3.11,3.14,.18,'glass');
    hui.box(0xc5bcac,u+1.56,2.17,.23,.19,4.08,.41);
    for(let j=0;j<3;j++)hui.window(u,6.17+j*3.36,.11,2.91,2.04);
  }
  hui.box(0xbdb6a8,0,4.11,.47,37,1.18,1.04);
  // 0005-090..102: opposite Shunbang, NOT on the return facing Heping.
  const plaza=new Face(k,l,-520,551,pi);
  plaza.box(0x533e37,0,10.1,.38,45,10.96,.63);
  for(let i=-3;i<=3;i++) {
    const u=i*6.29;
    plaza.box(0xb59882,u,10.38,.79,5.84,9.21,.21);
    plaza.box([0x587589,0x765250,0xa27958][(i+3)%3],u,10.4,.96,5.24,8.67,.18,'flat');
    for(const s of [-1,1])plaza.box(0x997662,u+s*3,10.18,.91,.17,10.37,.86);
  }
  plaza.text(0,6.12,1.18,25,2.11,'佰思特购物广场',0x553a2f);
  tower(k,l,-519,464,88,34,24.5,34.43,3,false);
  // DEM rises ~1 m toward the east; set the soffit above the highest fascia.
  shunbang(new Face(k,l,-516.5,493,0,terrainField.getHeight(-458,493)));
}

export function xiguan(k:Kit,l:Letters) {
  const mi=new Face(k,l,-609.875,503);
  mi.box(0xf4f1eb,0,5.42,.36,11.7,4.67,.23);
  mi.text(0,5.47,.57,3.47,3.47,'mi',0xf45e1c);
  // 0005-174/180: the white tile courses and dark ribbon lights wrap the
  // corner; side bay count estimated. Keep the shop doors in the south wall.
  const side=new Face(k,l,-604,491,pi/2);
  side.box(0xcccac4,0,.37,.17,24,.56,.4);
  for(let i=-3;i<=3;i++) {
    side.box(0x425967,i*3.38,1.94,.15,3.27,2.64,.18,'glass');
    side.box(ivory,i*3.38+1.64,2.12,.29,.17,3.6,.45);
  }
  for(let j=0;j<3;j++) {
    const y=8.26+j*3.06;
    side.box(0x374451,0,y,.08,23.68,1.72,.23,'glass');
    for(let i=-7;i<=7;i++)side.box(0xb5b1a9,i*1.6,y,.23,.057,1.76,.066);
    for(let i=0;i<5;i++)side.box(0xc3c0ba,0,y+1+i*.213,.071,24,.023,.17,'flat');
    side.box(ivory,0,y-.92,.24,24.1,.16,.47);
  }
  side.box(0xf4f1eb,0,5.3,.36,24,3.58,.28);
  // 0005-216 faces the *side* shops on Xiguan. 234 instead shows LianDe on Renmin.
  side.text(-8,5.36,.62,2.72,2.72,'mi',0xe95522);
  side.text(-1.94,5.36,.61,5.6,2.22,'oppo',0xdcdcd8,0x595b59);
  side.text(2.39,5.36,.61,2.99,2.82,'奥盛\n电讯',0xdcdcd8,0x595b59);
  side.text(7.91,5.36,.61,7.73,2.82,'新华眼镜',0xa52326);
  const post=new Face(k,l,-627.5,552,pi);
  post.text(0,6,.5,44.92,3.02,'中 国 邮 政    CHINA  POST',0x176542,0xffeb96);
  for(let i=0;i<6;i++)post.box(0xb0b4ac,(i-2.5)*7.4,13.1,.33,.51,11.8,.72);
  // The raised corner stair core with the vertical green lettering (0005-192).
  const core=new Face(k,l,-610,552,pi);
  core.box(0xd4d2ca,0,15.56,.41,8.25,16.02,1.22);
  core.box(0x38616a,-3.04,16.54,1.11,1.14,13.11,.22,'glass');
  for(let i=1;i<8;i++)core.box(0x999d97,0,7.54+2*i,1.04,8.21,.04,.049,'flat');
  core.signs.add(core.at(.36,16.18,1.13),2.17,11.93,pi,'中\n国\n邮\n政',null,0x116140);
  const sidePost=new Face(k,l,-605,566.5,pi/2,core.base);
  for(let j=-3;j<=3;j++)for(let i=0;i<4;i++)sidePost.window(j*3.98,5.94+3.54*i,.03,3.07,2);
}

export function longcheng(k:Kit,l:Letters) {
  // Looking west in 0005-336..354: the purple frame is behind the crossing,
  // east of the jewellery screen. Keep the foreground stalls off the shop doors.
  const huayu=new Face(k,l,-778,498);
  huayu.box(frame,0,10.43,.33,23.88,5.06,.36);
  huayu.text(0,10.43,.56,23.6,4.81,'华宇家居体验馆\n华宇家居广场',0x643273,0xffdb7c);
  for(let i=-3;i<=3;i++) {
    const u=i*3.8;
    huayu.box(iron,u,11,.21,.12,4,.17);
    k.rod(iron,huayu.at(u,12.91,.25),huayu.at(u,9.66,-3.22),.058);
    huayu.box(iron,u,13.01,.84,.084,.076,1.29);
    huayu.box(ivory,u,12.96,1.44,.33,.095,.23,'lit');
  }
  // Keep the base entirely in the market gap, clear of the easternmost shop.
  const tower=new Face(k,l,-818.8,498);
  tower.box(0x594440,0,8.55,-2.65,6.1,17.8,5.3,'box');
  for(let i=0;i<17;i++)tower.box(0x3a302e,0,i+1,.02,6.1,.038,.05,'flat');
  tower.text(1.2,10.64,.19,2.25,11.8,'龍\n城\n市\n場',0x594440,0xffd176);
  for(let i=0;i<24;i++) {
    const a=i*pi/12,b=(i+1)*pi/12;
    k.rod(0xe1a94d,tower.at(-2.3+1.62*Math.cos(a),14+1.62*Math.sin(a),.43),tower.at(-2.3+1.62*Math.cos(b),14+1.62*Math.sin(b),.43),.119);
  }
  tower.text(-2.35,14,.52,1.92,1.95,'龍',0x594440,0xf1c065);
  // 0005-396: two-storey returns and advertising frames flank the open lane.
  for(const sign of [-1,1]) {
    const lane=new Face(k,l,sign>0?-822:-808,485,sign*pi/2);
    for(let i=-2;i<=2;i++) {
      const u=i*3.46;
      lane.window(u,6.42,.06,2.85,2.46);
      lane.box(0x455c62,u,1.86,.06,3.11,3.25,.15,'glass');
      lane.box(0xc4ae85,u+1.62,4.37,.26,.21,8.48,.55);
      lane.box(i%2?0x9d3131:0x245490,u,4.06,.34,3.32,.97,.16);
    }
    lane.box(0x936538,0,8.42,.36,17.6,.39,.86);
  }
  for(let j=0;j<13;j++)tower.box(0x4b3d38,-2.95+j*.49,8.67,.012,.018,17.49,.043,'flat');
  for(let j=0;j<4;j++)tower.box(0x51423c,-2.55,14.92-j*.64,.16,3.36,.34,.38);
  const t=new Face(k,l,-824.8,498);
  t.box(0x433c39,28,10.68,-.61,11.8,7.73,.87);
  t.box(0x1c2226,28,10.68,.09,11.45,7.44,.93);
  for(const u of [23,33])t.box(iron,u,7.2,.05,.21,8.21,.31);
  // Above the ground-floor fascias: continuous red cladding and the steel
  // screen frame, not another copy of the ground-floor shop names.
  t.box(0x872f33,27.3,5.57,.36,20.9,1.94,.21);
  for(let i=0;i<7;i++)t.box(0x56262a,17.2+3.38*i,5.57,.48,.072,1.94,.08);
  // Low ochre strip with small square openings, steel billboard legs and
  // paired floods. No invented textile mall sign (0005-390..414).
  t.box(0xc6a058,-3.14,6.15,-1.45,11.81,3.57,.18);
  for(let j=-2;j<=2;j++)t.box(0x403832,-3.14+j*2.1,5.93,-1.32,1.05,.98,.19,'glass');
  t.box(0x94a9b3,-31.12,10.74,-1.31,39.74,4.81,.28);
  t.box(0xc8c6bb,-22,10.74,-1.13,21.12,4.71,.1);
  for(let j=0;j<11;j++) {
    const u=-50.28+j*3.82;
    t.box(iron,u,10.33,-1.56,.12,5.84,.27);
    k.rod(iron,t.at(u,12.98,-1.56),t.at(u,10.44,-4.15),.053);
    t.box(iron,u,8.27,-.97,.06,.07,1.14);
    t.box(iron,u,8.39,-.46,.44,.25,.15);
  }
  // Red pitched tile roof at the eastern abutment, seen in 0010 looking back.
  for(const s of [-1,1]) {
    const r=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),s*.315);
    k.put('trim',0xa45339,t.at(-73.7,9.35,-11.5+s*4),[38.1,.33,8.65],r);
    for(let j=0;j<75;j++)k.put('flat',0xbe6f52,t.at(-92.2+j*.5,9.55,-11.5+s*4),[.087,.12,8.7],r);
  }
  t.box(0x94432e,-73.7,10.85,-11.5,38.4,.38,.42);
  const optician=new Face(k,l,-880,552,pi);
  optician.box(0xdbdbd4,0,8.17,.47,34,4.59,.61);
  optician.signs.add(optician.at(0,8.29,.86),27.2,2.83,pi,'康 明 眼 镜 总 店',null,0x9b2228);
  optician.text(0,11.98,.69,34,2.82,'康明眼镜总店',0x213762);
  for(let j=-4;j<=4;j++) {
    const u=j*4;
    optician.box(iron,u,6.01,1.21,.09,.09,1.91);
    k.rod(iron,optician.at(u,5.81,.43),optician.at(u,6.97,2.05),.048);
    k.rod(iron,optician.at(u,13.34,.51),optician.at(u,11.92,-1.76),.058);
  }
  optician.box(iron,0,6.08,2.12,34,.14,.16);
}
