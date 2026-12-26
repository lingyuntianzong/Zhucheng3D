import * as T from 'three';
import { Kit, curb, type XYZ } from './kit';

// A small die-cut spray of leaves, not an image of a whole tree. Staggered planes
// at branch tips keep daylight between crowns and cast individual patches of shade.
export function leafSpray(k: Kit) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 53; i++) {
    const theta = k.rand()*6.28, r = Math.sqrt(k.rand())*51;
    const x = 64 + r*Math.cos(theta), y = 65 + r*Math.sin(theta)*.83;
    for (let j=0; j<9; j++) {
      const px = Math.floor((x+k.rand()*22-11)/2)*2, py = Math.floor((y+k.rand()*15-8)/2)*2;
      const v = Math.floor(147 + 65*k.rand() + (64-py)*.69);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(px,py,6,4); g.fillRect(px+2,py-2,4,8);
    }
  }
  const map = new T.CanvasTexture(c); map.magFilter = T.NearestFilter;
  const mat = new T.MeshLambertMaterial({map, alphaTest: .4, side: T.DoubleSide});
  mat.shadowSide = T.DoubleSide;
  k.define('leaf',new T.PlaneGeometry(),mat);
}

function spray(k: Kit, pos: XYZ, width: number, height: number, hues: number[], count: number) {
  const yaw = k.rand()*Math.PI;
  for (let i=0;i<count;i++) {
    const rot = new T.Quaternion().setFromEuler(new T.Euler(i===0 ? -1.38 : -.5+k.rand()*.9, yaw+i*1.2,k.rand()*.56-.28,'YXZ'));
    k.put('leaf',k.pick(hues),pos,[width,i===0 ? width*.9 : height,1],rot);
  }
}

const summer = [0x6d963d,0x86a948,0x548343,0x618e42,0x9ebd55];
const lower = [0x395f37,0x47773b,0x537e31,0x618c43];
const needles = [0x244d3c,0x345942,0x386544,0x456941];
const bark = 0x604c3f;
export function avenue(k:Kit,x:number,z:number,s:number, compact=false) {
  const lean = (k.rand()-.5)*.6;
  const joint: XYZ = [x+lean,3.75*s,z-.1];
  k.rod(0xe4e1cf,[x,.08,z],[x,1.36,z],.214*s,'pole');
  k.rod(bark,[x,1.34,z],joint,.199*s,'pole');
  for(let j=0;j<12;j++) {
    const a=j*2.4, r=.183*s;
    const h=(.4+k.rand()*.57)*(joint[1]-1.34);
    k.rod(k.pick([0x483d36,0x725842]),[x+r*Math.cos(a),1.35+.017*Math.sin(a),z+r*Math.sin(a)],
      [x+lean*h/(joint[1]-1.34)+r*Math.cos(a+.1),1.34+h,z+r*Math.sin(a+.1)-.05],.018,'limb');
  }
  for (let i=0;i<6;i++) {
    const a=i*2.4+x, d=(i===5?.6:1.46+k.rand()*1.25)*s;
    const tip: XYZ = [joint[0]+Math.cos(a)*d,(5.6+k.rand()*2.6)*s,z+Math.sin(a)*d];
    const elbow: XYZ = [joint[0]+Math.cos(a)*d*.65,joint[1]+1.15*s,z+Math.sin(a)*d*.62];
    k.rod(bark,joint,elbow,.13*s,'limb'); k.rod(bark,elbow,tip,.086*s,'limb');
    for(let j=0;j<(compact?3:5);j++) {
      const b=a+j*1.44, r=(.8+k.rand())*s;
      const q: XYZ = [tip[0]+Math.cos(b)*r,tip[1]+(k.rand()*1.8-.36)*s,tip[2]+Math.sin(b)*r];
      k.rod(0x514035,tip,q,.045*s,'limb');
      spray(k,q,(2.5+k.rand())*s,2.23*s,q[1]>6.8*s ? summer : lower,compact?3:4);
      if(!compact) spray(k,[q[0]+.45,q[1]+.72*s,q[2]-.3],1.82*s,1.38*s,summer,2);
    }
  }
}

export function landscape(k: Kit) {
  leafSpray(k);
  for(let i=0; i<13; i++) {
    const x = -91.6-6*i, z = curb(x)-.97;
    avenue(k,x,z,.99+k.rand()*.19);
    k.box(0x453e34,x,.184,z,1.46,.025,1.46,'flat');
    for(let j=-12;j<=12;j++) {
      if(Math.abs(j)>4) k.box(0x51635c,x+j*.058,.202,z,.033,.02,1.42,'flat');
      else for(const t of [-1,1]) k.box(0x51635c,x+j*.058,.202,z+t*.49,.033,.02,.44,'flat');
    }
    for(const t of [-1,1]) {
      k.box(0x43524a,x+t*.716,.2,z,.04,.026,1.47,'flat');
      k.box(0x43524a,x,.2,z+t*.716,1.47,.026,.04,'flat');
    }
  }
  for (let x=-95;x>-229;x-=8) avenue(k,x,547.02+(x+100)*.012,.93+k.rand()*.18);
  for (let x=-61;x<-14;x+=7) { avenue(k,x,curb(x)-1,.97); avenue(k,x,546,.93); }
  // Courtyard and tree-lined continuation beyond the surveyed end, seen when looking back.
  for(const x of [-67,-61,-52,-45,-37,-26,-19,-12,-96,-105,-112,-118,-124,-131,-137,-145]) avenue(k,x,502,1.25+k.rand()*.32);
  for(const x of [-184,-190,-198,-204,-212,-220,-228,-235]) avenue(k,x,517.3,1.08+k.rand()*.15);
  // Dense evergreen backdrop seen over and through the fence, with long layered boughs.
  for (let i=0;i<12;i++) {
    const x=-96-i*6.2, z=curb(x)-11-k.rand()*2, h=10+k.rand()*4;
    k.rod(bark,[x,0,z],[x,h,z],.29,'limb');
    for(let j=0;j<8;j++) {
      const y=h*(.25+.103*j), span=4.6-.43*j;
      for(let m=0;m<7;m++) {
        const a=m*.898+j*2.1, len=span*(.7+k.rand()*.32);
        const tip:XYZ=[x+Math.cos(a)*len,y-.2,z+Math.sin(a)*len];
        k.rod(bark,[x,y,z],tip,.063,'limb');
        spray(k,tip,span*.88+1,1.42,needles,3);
      }
    }
  }
  for(let x=-101; x>-162; x-=.64) {
    const z=curb(x)-6.46;
    spray(k,[x,1.66+k.rand()*.9,z],2.1,2.9,lower,3);
    spray(k,[x,2.7+k.rand()*.7,z-.22],1.9,1.85,summer,3);
  }
}
