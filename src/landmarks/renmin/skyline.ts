import * as T from 'three';
import { terrainField } from '../../world/terrain';
import { Kit, iron, ivory } from './kit';
import { Face, Letters, frame, sill } from './frontage';
import { clothingCorner, haoxianglaiPavilion, roundedGlass, shunbang } from './commercialFacades';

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
  gold.signs.add(gold.at(6,14.35,.74),19.5,2.15,pi,'亚洲品牌500强',null,0xf2f0ea);
  gold.signs.add(gold.at(6,10.6,.74),22,3.69,pi,'鑫 源 金 店',null,0x7c231e);
  gold.signs.add(gold.at(6,8.44,.74),21,.82,pi,'X I N  Y U A N    J I N  D I A N',null,0x342e2d);
  // Central square gold emblem box between 商业 and 大厦 (ref 东北角拍的.jpg)
  gold.box(0xb89144,0,19.4,.18,2.6,2.6,.28);
  gold.box(0x7c231e,0,19.4,.33,1.9,1.9,.06);
  for(let j=0;j<4;j++) {
    const u=(j<2?j-1.9:j-1.1)*5.4;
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
  // Compact NE glazed underground entrance kiosk tucked near the corner curb (0005-012),
  // leaving the Renmin East north pavement wide open past the department store.
  const ne=new Face(k,l,-345.0,514.2);
  ne.box(0x3a4248,0,1.45,0,3.8,2.9,2.4,'box');
  ne.box(0x526b75,0,1.15,1.22,3.4,1.95,.08,'glass');
  ne.box(0x526b75,1.92,1.15,0,.08,1.95,2.05,'glass');
  ne.box(0x282e33,0,2.55,1.22,3.7,.56,.16);
  ne.box(0x282e33,1.92,2.55,0,.16,.56,2.3);
  ne.signs.add(ne.at(2.03,2.55,0),2.2,.44,pi/2,'海 派 零 食',null,0xf4ead2);
  // SE curved stair cover with carved stone balustrade & yellow-green hoarding (ref 东北角拍的.jpg).
  underpassCanopy(k,l,-344.5,546.5,pi);
}

// Iconic arched glass-and-stone pedestrian underpass stair cover seen at NW (0005-048..054) & SE corners.
function underpassCanopy(k:Kit,l:Letters,cx:number,cz:number,yaw=0) {
  const g=new Face(k,l,cx,cz,yaw);
  const len=8.6, halfW=1.45;
  // 0005-048 and the NE street photo show a longitudinal curve, a
  // closed advertising cheek and four carved panels across the low end.
  const stone=0xd1cfc3, silver=0xc1cbd1;
  function balustrade(f:Face,length:number,n:number) {
    const pitch=length/n;
    for(let i=0;i<=n;i++) {
      const u=i*pitch-length/2;
      f.box(stone,u,.66,0,.15,1.12,.21,'box');
      f.box(0xe3e1d5,u,1.24,0,.18,.086,.23);
      if(!i)continue;
      const mid=u-pitch/2;
      f.box(stone,mid,.49,0,pitch-.12,.65,.15,'box');
      f.box(stone,mid,1.03,0,pitch,.115,.19,'box');
      f.box(0x96968c,mid,.528,.083,pitch-.23,.389,.034,'flat');
      f.box(0xbab9b0,mid,.528,.11,pitch-.28,.323,.034,'flat');
      for(const sign of [-1,1]) {
        k.rod(stone,f.at(mid,.88,.02),f.at(mid+sign*.14,1.03,.02),.047);
        k.rod(stone,f.at(mid,.43,.14),f.at(mid+sign*(pitch-.31)*.42,.61,.14),.024);
      }
    }
  }
  for(const side of [-1,1])
    balustrade(new Face(k,l,cx+Math.sin(yaw)*side*halfW,cz+Math.cos(yaw)*side*halfW,yaw+(side<0?pi:0),g.base),len,8);
  balustrade(new Face(k,l,cx+Math.cos(yaw)*len/2,cz-Math.sin(yaw)*len/2,yaw+pi/2,g.base),2*halfW,4);
  const roof=(t:number)=>2.64-1.53*t*t;
  const bays=16, pitch=len/bays;
  for(let i=0;i<bays;i++) {
    const y0=roof(i/bays), y1=roof((i+1)/bays), y=(y0+y1)*.5;
    const u=(i+.5)*pitch-len/2, span=Math.hypot(pitch,y1-y0);
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,Math.atan2(y1-y0,pitch),'YXZ'));
    k.put('trim',silver,g.at(u,y,0),[span+.012,.092,2*halfW+.12],q);
    for(let j=-2;j<=2;j++)
      k.put('flat',0x839098,g.at(u,y+.061,j*halfW/2),[span+.012,.046,.045],q);
    for(const side of [-1,1])
      g.box(0x90b8ce,u,(y+.78)/2,side*(halfW-.09),pitch+.002,y-.78,.095,'trim');
  }
  // Single physical enclosure under the curved cover, no underground route.
  g.box(0x43494c,0,.53,0,len-.2,.85,halfW*2-.25,'box');
  g.box(0x536270,0,1.22,0,len-.2,.19,halfW*2-.25);
  g.box(0x8ab8d0,-1.4,1.48,halfW-.018,5.54,.81,.05);
  g.signs.add(g.at(-1.52,1.62,halfW+.032),4.83,.82,yaw,'零食折扣仓',null,0xe9bc35);
  for(const u of [-3.86,-.94]) {
    g.box(iron,u,2.79,halfW,.07,.51,.07);
    g.box(iron,u,3.02,halfW+.13,.23,.12,.38);
  }
  // Open portal frame & bright red curved header ("海派网红零食")
  g.box(0xc42e38,-len*.5+1.15,2.38,halfW+.07,3.3,.64,.15);
  g.signs.add(g.at(-len*.5+1.15,2.38,halfW+.16),3.1,.50,yaw,'海派网红零食',null,0xfff3e0);
  const head=new Face(k,l,cx-Math.cos(yaw)*len*.5,cz+Math.sin(yaw)*len*.5,yaw-pi/2,g.base);
  for(const s of [-1,1]) head.box(0x3a4046,s*halfW,1.35,0,.18,2.7,.22,'box');
  head.text(0,2.45,.11,halfW*2+.16,.58,'海派网红零食',0xc42e38);
}

// Southwest of Heping St. Cached Z18 (hepingSouth) places the roof fins
// west of the parking court. Footprint adjusted for roof parallax. The 51.17 m
// GBA value covers a whole retail polygon, not an independent tower survey.
function huifeng(k:Kit,l:Letters) {
  // Visible band count and the gap to the open crown in 0005-023.
  // Count includes an inferred lower bay behind foliage. Not a measured height.
  const cx=-462, cz=567, w=40, d=20, base=15.4, pitch=3.05, floors=14;
  const cap=base+pitch*floors, radius=7.1, x=cx+w/2, z=cz-d/2;
  const f=new Face(k,l,cx,cz);
  const stone=0xc7c3b8, dark=0x4c5963, blue=0x345777;
  // L-shaped backing stops at both tangencies. A full box would hide the arc.
  f.box(dark,-radius/2,(cap+base)/2,0,w-radius,cap-base,d,'box');
  f.box(dark,(w-radius)/2,(cap+base)/2,radius/2,radius,cap-base,d-radius,'box');
  const arcX=x-radius, arcZ=z+radius;
  const east=new Face(k,l,x,arcZ,pi/2,f.base);
  const north=new Face(k,l,arcX,z,pi,f.base);
  for(const [face,span,dir] of [[north,w-radius,1],[east,d-radius,-1]] as const) {
    const u=dir*span/2;
    face.box(blue,u,cap-1.5,.12,span,3.1,.35,'glass');
    if(face===east) {
      face.box(0x323e48,-3.29,cap-.16,.54,5.81,5.43,.26,'flat');
      face.box(stone,-3.29,cap+.24,.94,5.81,.47,1.16);
      face.box(stone,-10.2,(cap+base)/2,.56,6.31,cap-base-3.05,1.14);
      for(let i=0;i<floors-1;i++)face.box(0x364655,-9.53,base+(i+.5)*pitch,1.15,1.26,2.16,.09,'flat');
    }
    for(let j=0;j<floors-1;j++) {
      const y=base+pitch*j;
      face.box(0x293d4d,u,y+1.43,.04,span,2.89,.18,'flat');
      face.box(stone,u,y+.12,.54,span+.05,.59,1.22);
      face.box(0x6d7373,u,y+.48,.62,span,.12,.81);
      for(let m=1;m<span/2.6;m++)
        face.box(0x66727b,dir*m*2.6,y+1.69,.18,.085,2.61,.12,'flat');
    }
    face.box(stone,u,cap-pitch,.52,span,.44,1.1);
    if(face===north)face.box(stone,u,cap+.14,.2,span,.33,.53);
    face.box(stone,0,(cap+base)/2,.62,.66,cap-base,1.36);
  }
  // 0005 00:23/30: recessed east stair, open crown, horizontal bands turning
  // the corner under a blue-glass cap, and deep fins on the north return.
  for(const u of [-.28,-6.52])east.box(stone,u,(cap+base+4)/2,.89,.76,cap-base+4,2.34);
  east.box(stone,-3.4,cap+2.61,1.1,6.2,.64,1.25);
  for(let j=0;j<9;j++) {
    const u=11.4+2.62*j, h=cap-base+1.74-j*.19;
    north.box(stone,u,base+h/2,.86,.41,h,1.57);
    north.box(stone,u,cap+.23,-d/2,.47,.91,d+3.3);
  }
  for(let j=0;j<16;j++) {
    const angle=pi/2+(j+.5)*pi/32;
    const g=new Face(k,l,arcX+Math.sin(angle)*radius,arcZ+Math.cos(angle)*radius,angle,f.base);
    const width=2*radius*Math.tan(pi/64);
    g.box(blue,0,(cap+base)/2,-radius/2+.08,width+.02,cap-base,radius+.12,'glass');
    g.box(0x526977,width/2,(cap+base)/2,.17,.048,cap-base,.09);
    for(let r=0;r<floors;r++)g.box(stone,0,base+r*pitch+.12,.53,width*1.18,.56,1.22);
    g.box(stone,0,cap+.14,.04,width+.065,.33,.52);
  }
  for(let j=0;j<4;j++) {
    const a=pi/2+(j+.5)*pi/8;
    const g=new Face(k,l,arcX+Math.sin(a)*radius,arcZ+Math.cos(a)*radius,a,f.base);
    for(const u of [-.67,.67]) {
      g.box(iron,u,cap+1.13,-.28,.065,2.23,.065);
      k.rod(iron,g.at(u,cap,-2.14),g.at(u,cap+1.9,-.28),.046);
    }
    l.add(g.at(0,cap+1.44,-.18),2.38,2.28,a,'惠丰大厦'[j],null,0x932b28);
  }
  // Unfilmed rear and west: simple window rows within the same envelope.
  for(const g of [new Face(k,l,cx,cz+d/2,0,f.base),new Face(k,l,cx-w/2,cz,-pi/2,f.base)]) {
    const span=g.yaw===0?w:d;
    for(let r=0;r<floors;r++) {
      const y=base+(r+.5)*pitch;
      g.box(stone,0,y,.07,span,pitch,.28);
      for(let u=1.8;u<span-1;u+=3.31)g.box(dark,u-span/2,y,.24,2.1,1.83,.13,'flat');
    }
  }
  const podium=new Face(k,l,-439,570,pi/2);
  for(let j=-5;j<=5;j++) {
    const u=j*3.37;
    podium.box(0x475963,u,2.17,.11,3.28,3.86,.21,'glass');
    podium.box(0xbdb9ac,u+1.61,2.13,.24,.18,4.16,.41);
    for(let r=0;r<3;r++)podium.window(u,6.19+r*3.39,.1,2.86,2.15);
  }
  podium.box(stone,0,4.28,.38,37,1.04,.95);
}

export function hepingWest(k:Kit,l:Letters) {
  // 0005 00:24–00:87: Recessed Clothing World courtyard (z=495.5), projecting 1F
  // Haoxianglai + Yidunzhou pavilion (z=503.5), NW underpass stair canopy & hedge island,
  // and Atour Hotel rising behind Clothing World.
  const f=new Face(k,l,-413.5,495.5);
  const returnWall=new Face(k,l,-385,471.5,pi/2,f.base);
  clothingCorner(f,returnWall);
  haoxianglaiPavilion(k,l);
  // NW underpass stair cover ("海派网红零食 / 零食折扣仓") & sculpted corner hedge island (0005-048..054)
  underpassCanopy(k,l,-387.8,510.8,0);
  // The street photo shows the entire last stretch of stone railing.
  // Short clipped border beside the blue cheek only. Dimensions estimated.
  const island=new Face(k,l,-389,513.48);
  island.box(0x797672,0,.145,0,5.45,.29,2.12,'box');
  island.box(0x403e31,0,.3,0,5.29,.055,1.96);
  island.box(0x304625,0,.49,0,5.18,.39,1.85,'box');
  // West hedge planter strip separating Renmin East road from the wide Haoxianglai promenade (0005-048..066)
  const planter=new Face(k,l,-404.5,513.8,0,f.base);
  planter.box(0x6e6a63,0,.18,0,16.5,.36,1.95,'box');
  planter.box(0x3b592c,0,.58,0,16.0,.56,1.65,'box');
  tower(k,l,-418,468,46,32,20,37.19,5,false);
  for(let j=0;j<13;j++) {
    const t=(j-6)*.225;
    const q=new Face(k,l,-433+Math.sin(t)*5.2,482.5+Math.cos(t)*5.2,t);
    q.box(0x206966,0,28.7,0,1.22,15.9,.26,'glass');
    q.box(0xccc2ae,.605,28.7,.2,.12,15.9,.34);
    for(let i=0;i<5;i++)q.box(0xb9b2a1,0,21.2+i*3.36,.18,1.26,.37,.31);
  }
  for(let i=0;i<9;i++) {
    const u=-14+3.6*i;
    k.rod(sill,f.at(u,35,-11.24),f.at(u,35,-10.94),.91);
    k.rod(frame,f.at(u,35,-10.94),f.at(u,35,-10.83),.72);
  }
  f.signs.add(f.at(-4,39,-12.5),19,2.63,0,'亚 朵 客 房',null,0x302e30);
  for(let j=-4;j<=4;j++)f.box(iron,-4+j*2,38.26,-12.64,.099,2.51,.11);
  huifeng(k,l);
  // NE-corner street photo: red folding fan against the SW tree belt.
  // Text is too small to read, so leave its individual leaves unlettered.
  const fan=new Face(k,l,-385.6,548.1,pi*.73);
  fan.box(0x786a62,0,.32,0,4.96,.48,.86,'box');
  fan.box(0x90362d,0,.77,0,1.13,.68,.38);
  for(let i=-8;i<=8;i++) {
    const a=i*.124, dx=Math.sin(a), dy=Math.cos(a);
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,fan.yaw,-a,'YXZ'));
    k.put('trim',i%2?0xab2926:0xca4235,fan.at(2.13*dx,.63+2.13*dy,0),[.343,1.25,.12],q);
    k.rod(0xd19148,fan.at(.26*dx,.63+.26*dy,.086),fan.at(2.71*dx,.63+2.71*dy,.086),.021);
  }
  tower(k,l,-524,575,62,24,15.6,32,5,false);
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
  marketCorner(k,l);
  const mi=new Face(k,l,-609.875,503);
  mi.box(0xf4f1eb,0,5.42,.36,11.7,4.67,.23);
  mi.text(0,5.47,.57,3.47,3.47,'mi',0xf45e1c);
  // 0005-234: red subsidy banner slung beneath LianDe fascia on Renmin Rd
  const lian=new Face(k,l,-621.6,503,0,mi.base);
  lian.text(0,3.18,.42,11.4,.52,'最高补贴1500元',0x9c2026,0xffe8b5);
  // 0005-180 / 216: 4F Xiaomi corner ends at z=486.5 (depth 16.5 m);
  // north along Xiguan St steps cleanly down to a low 1F commercial strip (oppo / 奥盛电讯 / 永弘电讯 / 新华眼镜).
  const side=new Face(k,l,-604,494.75,pi/2);
  side.box(0xcccac4,0,.37,.17,16.5,.56,.4);
  for(let i=-2;i<=2;i++) {
    side.box(0x425967,i*3.22,1.94,.15,3.1,2.64,.18,'glass');
    side.box(ivory,i*3.22+1.56,2.12,.29,.17,3.6,.45);
  }
  for(let j=0;j<3;j++) {
    const y=8.26+j*3.06;
    side.box(0x374451,0,y,.08,16.2,1.72,.23,'glass');
    for(let i=-5;i<=5;i++)side.box(0xb5b1a9,i*1.55,y,.23,.057,1.76,.066);
    for(let i=0;i<5;i++)side.box(0xc3c0ba,0,y+1+i*.213,.071,16.5,.023,.17,'flat');
    side.box(ivory,0,y-.92,.24,16.6,.16,.47);
  }
  side.box(0xf4f1eb,0,5.3,.36,16.5,3.58,.28);
  side.text(-3.2,5.36,.62,2.72,2.72,'mi',0xe95522);
  // Low 1-storey commercial annex extending north along Xiguan St (z = 463..486.5, height 6.4 m)
  const annex=new Face(k,l,-604,474.75,pi/2,side.base);
  annex.box(0xdedbd3,0,3.2,-7.5,23.5,6.4,15.0,'box');
  annex.box(0x7c8288,0,6.5,-7.5,23.7,.22,15.2);
  for(let i=-3;i<=3;i++) {
    annex.box(0x3f5664,i*3.3,1.88,.12,3.12,2.85,.18,'glass');
    annex.box(ivory,i*3.3+1.58,2.0,.24,.16,3.45,.38);
  }
  annex.text(-8.2,4.82,.38,7.0,2.5,'oppo',0xdcdcd8,0x494d4c);
  annex.text(-2.7,4.82,.38,3.5,2.5,'奥盛\n电讯',0xdcdcd8,0x494d4c);
  annex.text(.7,4.82,.38,2.8,2.5,'永弘\n电讯',0x25282e,0xf0efe8);
  annex.text(6.8,4.82,.38,8.8,2.5,'新华眼镜',0xa52326);
  // Paved sidewalk apron wrapping cleanly around Xiaomi corner onto Xiguan St (no bare ground wedge)
  annex.box(0xbdb8af,-6.0,.02,3.1,42,.26,6.2,'box');
  annex.box(0xbdb8af,-32.5,.02,3.1,11.5,.26,6.2,'box');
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

// 0005 05:00–05:18, approaching Market St on the north pavement.
// Leave the unreadable distance, phone number and scrolling prices off the boards.
function marketCorner(k:Kit,l:Letters) {
  const pole=new Face(k,l,-740.6,513.14,pi/2);
  pole.box(0x555754,0,1.8,0,.14,3.45,.14,'box');
  pole.box(0x393c41,0,3.71,0,2.36,1.25,.18);
  pole.text(0,3.99,.11,2.3,.64,'公共厕所  →\nPUBLIC TOILET',0x1b4b87);
  pole.text(0,3.39,.11,2.3,.53,'顾家 | 星选装饰',0x8e3635);
  for(let j=0;j<3;j++) {
    const x=-710-(j+.5)*32/3;
    const f=new Face(k,l,x,503);
    f.box(0xe5e0d4,0,4.92,1.06,10.66,.21,2.24);
    for(let i=-2;i<=2;i++) {
      k.put('bulb',0xfff5dd,f.at(i*2.14,4.807,1.65),[.086,.022,.086]);
    }
    for(let i=0;i<4;i++) {
      f.box(0xa6a49b,0,.606-i*.14,.312+i*.34,10.64,.013,.025,'flat');
      if(j===2)f.box(0x932c25,-3.91,.61-i*.14,.17+i*.34,2.51,.015,.337,'flat');
    }
    if(j===0) {
      for(let i=0;i<6;i++) for(let n=0;n<2;n++)
        f.box([0xa34733,0x437771,0xd09d43,0xe0d6bd][(i+n*2)%4],(i-2.5)*.42,.751,-.22-.42*n,.42,.017,.42,'flat');
      for(const u of [-3.45,3.45]) {
        f.box(0x473833,u,1.21,.61,.64,.12,.52);
        f.box(0x736054,u,1.56,.38,.66,.71,.09);
        for(const s of [-1,1])f.box(0x383332,u+s*.25,.89,.61,.055,.56,.47);
      }
    }
    // 308.7 and 311.1 s: the shop name is vertical on the left jamb.
    if(j===1) {
      f.text(0,4.05,.26,10.39,1.27,'配 制　近视 / 远视 / 散光 / 弱视 / 混合散光',0xb3d74c,0x891c29);
      f.text(-1.55,2.03,.19,.53,2.44,'亨\n得\n利\n眼\n镜',0xf0eee6,0xa4242f);
      f.text(1.55,2.03,.19,.53,2.44,'专\n业\n验\n光\n配\n镜',0xf0eee6,0xa4242f);
    }
    if(j===2) {
      f.box(0x231f23,0,3.87,.22,10.62,.67,.21);
      k.sign(f.at(0,3.87,.331),10.54,.58,0,(g,w,h)=>{
        g.fillStyle='#171419';g.fillRect(0,0,w,h);
        g.font='bold 23px Microsoft YaHei';g.textAlign='center';
        g.fillStyle='#ff3244';g.fillText('缴 纳 五 险',w*.5,h*.82);
        g.fillStyle='#171419';
        for(let i=0;i<w;i+=3) g.fillRect(i,0,1,h);
        for(let i=0;i<h;i+=3) g.fillRect(0,i,w,1);
      });
    }
  }
}

export function longcheng(k:Kit,l:Letters) {
  // Looking west in 0005-336..354: the purple frame is behind the crossing,
  // east of the jewellery screen, seated on lower ground below the rising ramp.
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
  // 0005-336..342: finished east corner facade of market 1 facing Market Street
  // (replaces the blank beige end wall in 12_market_318.png with bike-shop glazing & signage).
  const m1East=new Face(k,l,-766,488,pi/2,huayu.base);
  for(let i=-2;i<=2;i++) {
    const u=i*3.6;
    m1East.box(0x3a5460,u,1.95,.06,3.25,3.2,.16,'glass');
    m1East.box(0xc9bca8,u+1.72,4.65,.18,.28,9.2,.36);
    m1East.window(u,6.65,.08,2.95,2.25);
  }
  m1East.text(-1.2,4.05,.24,16.8,1.52,'初 车 业  ·  富士达自行车',0x9c2426,0xffe49c);
  m1East.box(0x475056,-1.2,5.35,.22,16.8,.92,.18);
  m1East.box(0xbdb8af,0,.02,2.6,26,.26,5.2,'box');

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
  // 0005-396: two-storey returns and advertising frames flank the open lane,
  // with the courtyard block on the far side of the service lane.
  for(const sign of [-1,1]) {
    const lane=new Face(k,l,sign>0?-822:-808,480,sign*pi/2,tower.base);
    for(let i=-4;i<=4;i++) {
      const u=i*3.46;
      lane.window(u,6.42,.06,2.85,2.46);
      lane.box(0x455c62,u,1.86,.06,3.11,3.25,.15,'glass');
      lane.box(0xc4ae85,u+1.62,4.37,.26,.21,8.48,.55);
      lane.box(i%2?0x9d3131:0x245490,u,4.06,.34,3.32,.97,.16);
    }
    lane.box(0x936538,0,8.42,.36,31.2,.39,.86);
    if(sign>0) lane.text(0,7.55,.42,24,1.28,'市 场 安 全 重 于 泰 山',0xd6be86,0xa82224);
  }
  // Satellite shows a courtyard behind this aisle. See marketBacks.ts.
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
  // Low ochre strip with small square openings, blue appliance board beside tower,
  // and pale-blue/white packaging billboard west of it (0005-390..426).
  t.box(0xc6a058,-3.14,6.15,-1.45,11.81,3.57,.18);
  for(let j=-2;j<=2;j++)t.box(0x403832,-3.14+j*2.1,5.93,-1.32,1.05,.98,.19,'glass');
  t.text(-3.14,9.65,-1.28,11.6,3.2,'浙派集成灶',0x1e4a8c,0xfff2cc);
  t.box(0x94a9b3,-31.12,10.74,-1.31,39.74,4.81,.28);
  t.text(-41.5,10.74,-1.08,18.2,4.4,'大 创 景 包 装',0x4679a8,0xf2f4f7);
  t.box(0xc8c6bb,-21.2,10.74,-1.13,19.4,4.71,.1);
  for(let j=0;j<11;j++) {
    const u=-50.28+j*3.82;
    t.box(iron,u,10.33,-1.56,.12,5.84,.27);
    k.rod(iron,t.at(u,12.98,-1.56),t.at(u,10.44,-4.15),.053);
    t.box(iron,u,8.27,-.97,.06,.07,1.14);
    t.box(iron,u,8.39,-.46,.44,.25,.15);
  }

  // 0005-342..426: Lower-level roadside kiosk trailers, corrugated stall roofs & white
  // market canopies seated on lower natural ground directly below the elevated stone rail
  // (at z=503.2..507.2, keeping a wide >=4.5 m pedestrian aisle clear in front of all shop doors!).
  for(const [tx,bg,txt] of [
    [-770.5,0x649456,'电子配匙'],
    [-776.2,0x7d659c,'卷 卷 侠'],
    [-781.6,0x3a6494,'便民摊位'],
  ] as [number,number,string][]) {
    const tr=new Face(k,l,tx,505.2);
    tr.box(bg,0,1.10,0,4.7,1.88,2.1,'box');
    tr.box(0x3a3d42,0,2.10,0,4.9,.16,2.25);
    tr.box(0x282b2e,-1.4,.26,1.08,.48,.48,.12,'flat');
    tr.box(0x282b2e,1.4,.26,1.08,.48,.48,.12,'flat');
    tr.text(0,1.54,1.09,3.6,.58,txt,0x2c3630,0xffe8a6);
  }
  // Low grey corrugated-roof market stalls beneath the stone rail (x=-824..-785, 0005-358..396)
  for(let sx=-788;sx>=-824;sx-=6) {
    const sh=new Face(k,l,sx,505.4);
    sh.box(0x7c7a74,0,1.15,0,5.8,2.3,3.2,'box');
    sh.box(0x9a9890,0,2.36,0,5.95,.14,3.55);
    for(let r=-2;r<=2;r++) sh.box(0x6c6b66,r*1.15,2.44,0,.08,.04,3.5,'flat');
  }
  // Open-frame weathered steel rooftop letter rail above the stall roofs facing Longcheng Market (0005-396)
  const roofFrame=new Face(k,l,-810,504.2);
  for(let i=-4;i<=4;i++) {
    roofFrame.box(iron,i*3.4,2.85,0,.06,1.05,.06);
    k.rod(iron,roofFrame.at(i*3.4,3.34,0),roofFrame.at(i*3.4,2.42,1.15),.035);
  }
  for(const ry of [2.62,3.24]) roofFrame.box(0x9c9ea0,0,ry,-.04,27.8,.07,.07);
  roofFrame.signs.add(roofFrame.at(0,2.93,-.09),26.4,.78,0,'干 果 炒 货   里 脊 肉 饼   龙 城 市 场   小 吃 街',null,0xeeece4);
  // White pitched canvas market canopies directly below the west approach stone rail (0005-408..426)
  for(let cx=-831;cx>=-888;cx-=5.6) {
    const cv=new Face(k,l,cx,504.8);
    for(const sx of [-2.4,2.4]) for(const sz of [-1.4,1.4]) cv.box(iron,sx,1.25,sz,.07,2.5,.07);
    const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.24);
    const tiltB=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.24);
    k.put('trim',0xe3e0d7,cv.at(0,2.78,.85),[5.45,.08,1.85],tilt);
    k.put('trim',0xd8d4ca,cv.at(0,2.78,-.85),[5.45,.08,1.85],tiltB);
    cv.box(0xdad6cc,0,2.38,1.68,5.45,.36,.07,'flat');
  }

  // Red pitched tile roof at the eastern abutment, seen in 0010 looking back.
  for(const s of [-1,1]) {
    const r=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),s*.315);
    k.put('trim',0xa45339,t.at(-73.7,9.35,-11.5+s*4),[38.1,.33,8.65],r);
    for(let j=0;j<75;j++)k.put('flat',0xbe6f52,t.at(-92.2+j*.5,9.55,-11.5+s*4),[.087,.12,8.7],r);
  }
  t.box(0x94432e,-73.7,10.85,-11.5,38.4,.38,.42);

  // South side lower building (market 4, x=-900..-842): finished west gable end +
  // Kangming Optician two-tier sign rising cleanly above the elevated south bridge rail (0005-462 / 0010-000).
  const optician=new Face(k,l,-868,552,pi);
  optician.box(0xdbdbd4,0,8.17,.47,30,4.59,.61);
  optician.signs.add(optician.at(0,8.29,.86),24.2,2.83,pi,'康 明 眼 镜 总 店',null,0x9b2228);
  optician.text(0,11.98,.69,30,2.82,'康明眼镜总店',0x213762);
  for(let j=-3;j<=3;j++) {
    const u=j*4.4;
    optician.box(iron,u,6.01,1.21,.09,.09,1.91);
    k.rod(iron,optician.at(u,5.81,.43),optician.at(u,6.97,2.05),.048);
    k.rod(iron,optician.at(u,13.34,.51),optician.at(u,11.92,-1.76),.058);
  }
  optician.box(iron,0,6.08,2.12,30,.14,.16);
  // Adjacent upper boards west of Kangming seen in 0005-462 ("旭升石材" / "吉心工艺")
  optician.text(22.5,11.98,.62,13.5,2.7,'旭 升 石 材',0x1d345c,0xf0eee8);
  optician.text(22.5,8.4,.58,13.5,3.2,'吉 心 工 艺',0x7d232b,0xffe4b8);
  // Finished west gable windows & horizontal bands on market 4 (eliminates blank grey wall in 0010-000!)
  const m4West=new Face(k,l,-900,562.5,-pi/2,optician.base);
  for(let r=0;r<3;r++) {
    const y=3.2+r*3.2;
    m4West.box(0xc8c2b6,0,y-1.3,.1,21,.24,.22);
    for(let i=-2;i<=2;i++) m4West.window(i*3.8,y,.08,2.7,1.85);
  }
}
