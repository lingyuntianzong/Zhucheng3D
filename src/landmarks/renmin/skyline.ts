import * as T from 'three';
import { Kit, iron, ivory } from './kit';
import { Face, Letters, brass, frame, sill, stone } from './frontage';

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
  a.box(0x994036,0,14,.42,66,4,.68);
  a.text(0,14,.88,23,3.73,'人 民 商 场',0x994036,0xffe9a9);
  for(let j=-4;j<=4;j++)a.box(0xe7ded2,j*7.5,9,.66,.62,9,1.4);
  const gold=new Face(k,l,-314,553,pi);
  gold.text(0,12.5,.8,28,4.1,'商 业 大 厦',0x903728,0xffdf87);
  const end=new Face(k,l,-342,576,-pi/2);
  for(let i=0;i<54;i++)end.box(i%2?brass:0xe3ba5a,(i-26.5)*.85,10.7,.34,.27,13.85,.7);
  end.text(-10,10,.92,21,3.2,'鑫 源 金 店',0x99222c,0xffd782);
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
  g.text(0,2.17,1.7,9.6,.65,'地下人行通道',0x225480);
}

export function hepingWest(k:Kit,l:Letters) {
  // 0005 00:24–00:54: blue-framed return, stepped advertising boxes and
  // the older rounded, green-glazed hotel rising behind the clothing store.
  const f=new Face(k,l,-418.5,501), blue=0x205eac;
  for(const face of [f,new Face(k,l,-385,474,pi/2)]) {
    const span=face===f?67:54;
    face.box(blue,0,20,.44,span+.5,1.5,.82);
    face.box(blue,0,5.6,.44,span+.5,1.24,.82);
    for(let j=0;j<=4;j++)face.box(blue,(j/4-.5)*span,12.8,.57,.91,15.38,1.14);
    for(let j=0;j<4;j++) {
      const x=(j-1.5)*span/4;
      face.box(stone,x,12.73,.38,span/4-1,12.94,.18);
      face.text(x,12.8,.68,span*.2,10.9,['服 装\n超 市','全 家 服 饰\n衣 世 界','时 尚\n新 品','衣 世 界\n服 装 超 市'][j],j%2?0xaf4334:0x245d99,0xffe1a0);
    }
    face.text(0,5.72,1.18,26,1.65,'衣世界服装超市',0x1d5088);
    face.text(0,20,1.18,21,1.65,'衣 世 界   服 装 超 市',blue);
  }
  const returnWall=new Face(k,l,-385,474,pi/2);
  for(let j=-8;j<=8;j++) {
    returnWall.box(0x476474,j*3.12,2.35,.06,2.98,3.31,.18,'glass');
    returnWall.box(iron,j*3.12+1.5,2.35,.16,.125,3.64,.24);
    returnWall.box(sill,j*3.12,.66,.21,3.12,.23,.43);
  }
  returnWall.text(0,4.4,.72,43,1.08,'联德手机连锁     ·     衣世界服装超市',blue);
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
  f.text(-3,39,-13,19,2.63,'亚 朵 客 房',0xe7e1d6,0x302e30);
  tower(k,l,-408,570,34,25,14.8,51.17,11,true);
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
  hui.text(0,4.03,.48,35,1.35,'佰 思 特 购 物 广 场',0x972526);
  const mall=new Face(k,l,-516.5,493);
  tower(k,l,-519,464,88,34,24.5,34.43,3,false);
  // Project the upper stone curtain over the portico, keeping the bays open.
  mall.box(0xc8b7a4,0,15.02,1.98,117,20.4,4.06,'box');
  for(let i=0;i<10;i++) {
    const u=-58.5+i*13;
    k.rod(0xb9aa9a,mall.at(u,.12,3),mall.at(u,4.88,3),.57,'pole');
    k.rod(0x908880,mall.at(u,.12,3),mall.at(u,.65,3),.64);
    mall.box(0xcebea9,u,14.99,4.25,.78,20.43,.8);
    for(let j=0;j<5;j++)k.rod(0x807367,mall.at(u,.88+j*.75,3),mall.at(u,.904+j*.75,3),.584);
    if(i>0 && i<9) mall.text(u,2.1,3.59,.73,2.43,i%2?'国\n补\n开\n始':'手\n机\n换\n新',i%2?0xc9362a:0x19568c);
    if(i<9) for(let j=0;j<4;j++)mall.box(0xfff6dd,u+1.6+3.22*j,4.79,2.51,.31,.05,.31,'lit');
  }
  for(let i=0;i<52;i++)mall.box(0x928579,(i-25.5)*2.24,14.8,4.02,.035,20.6,.04,'flat');
  for(let i=0;i<14;i++)mall.box(0xa79787,0,4.6+i*1.52,4.02,117,.038,.04,'flat');
  for(let j=0;j<7;j++) {
    mall.box(0x635f59,(j-3)*13,17,4.43,11,9.4,.86);
    mall.box(j%3===0?0xe1c379:0xe1d8c6,(j-3)*13,17,4.9,10.4,8.8,.17);
  }
  mall.text(-36,7.06,4.89,38,2.71,'舜 邦 · 时 代 广 场',0xbaac98,0xfff7e6);
  mall.text(49,6.3,4.95,18,2.67,'中国移动  5G',0x2767a1);
  mall.box(iron,0,25.36,1.6,118,.43,7.45);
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
  side.text(-7,5.36,.62,2.72,2.72,'mi',0xe95522);
  side.text(2.24,5.36,.61,12.8,2.22,'小 米 之 家',0xf4f1eb,0x625e59);
  mi.text(-11.75,4.88,.32,11.54,2.53,'oppo',0xdcdcd8,0x595b59);
  const post=new Face(k,l,-627.5,552,pi);
  post.text(0,6,.5,44.92,3.02,'中 国 邮 政    CHINA  POST',0x176542,0xffeb96);
  for(let i=0;i<6;i++)post.box(0xb0b4ac,(i-2.5)*7.4,13.1,.33,.51,11.8,.72);
  const corner=new Face(k,l,-726,503);
  corner.text(0,9.94,.57,31.88,5.8,'华 宇 家 居 广 场',0x732981);
  new Face(k,l,-742,491.5,-pi/2).text(0,9.94,.57,22.9,5.8,'华 宇 家 居',0x732981);
}

export function longcheng(k:Kit,l:Letters) {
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
  t.text(-4.4,6.38,-1.35,13.9,2.03,'家 纺 城',0x384781,0xf5dfab);
  t.text(-31,9.3,-1.4,36,3.3,'家 纺   ·   床 上 用 品',0x446f97);
  // Red pitched tile roof at the eastern abutment, seen in 0010 looking back.
  for(const s of [-1,1]) {
    const r=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),s*.315);
    k.put('trim',0xa45339,t.at(-73.7,9.35,-11.5+s*4),[38.1,.33,8.65],r);
    for(let j=0;j<75;j++)k.put('flat',0xbe6f52,t.at(-92.2+j*.5,9.55,-11.5+s*4),[.087,.12,8.7],r);
  }
  t.box(0x94432e,-73.7,10.85,-11.5,38.4,.38,.42);
  new Face(k,l,-880,552,pi).text(0,8.87,.77,53,3.9,'康 明 眼 镜 总 店',0xb22926);
}
