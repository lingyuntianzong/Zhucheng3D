import { legacyBuildings } from '../../world/ordinaryBuildings';
import * as T from 'three';
import type { BuildingTuple } from '../../types/world';
import { terrainField } from '../../world/terrain';
import { Kit, iron, ivory, type XYZ } from './kit';

export const stone=0xe2d5bf, sill=0xc0b4a4, frame=0x313b46, brass=0xc69852;
export const windowColors=[0x486978,0x597887,0x344f5f,0x446270,0x66828c];
export type Shop=[title:string, color:number, goods?:'food'|'phone'|'clothes'|'gold'|'post'|'books'|'cafe'|'optician'];
export interface Block {
  west:number; east:number; front:number; south?:boolean; shops:Shop[];
  height:number; depth:number; wall:number; style:'stone'|'band'|'grille'|'market'|'gold'|'arcade'|'pavilion';
  steps?:number;
  cornerFascia?:boolean; // The easternmost shop has a custom wrap-around sign.
  roof?:'lantern'|'slate'|'blue';
  roofAC?:boolean; // Keep equipment behind the roof edge on advertising facades.
}

// One local lettering atlas per block. No photos, contacts, or street-view tiles go into the renderer.
export class Letters {
  private readonly page=document.createElement('canvas');
  private readonly pen:CanvasRenderingContext2D;
  private readonly vertices:number[]=[];
  private readonly uv:number[]=[];
  private x=0; private y=0; private line=0;
  constructor(private k:Kit) {
    this.page.width=2048; this.page.height=2048;
    this.pen=this.page.getContext('2d')!;
  }
  add(pos:XYZ,w:number,h:number,yaw:number,text:string,bg:number|null,fg=0xfff8e8) {
    const lines=text.split('\n');
    const density=Math.min(36,560/w,248/h);
    // Preserve the aspect of shallow fascia lettering. The 52px minimum
    // previously squeezed a 0.5m sign's glyphs to one third of their height.
    const cw=Math.max(76,Math.round(w*density)), ch=Math.max(16,Math.round(h*density));
    if(this.x+cw+6>2048){this.x=0;this.y+=this.line+6;this.line=0;}
    if(this.y+ch+6>2048) throw new Error(`招牌图集溢出: ${text}`);
    const g=this.pen,u=this.x+3,v=this.y+3;
    const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0');
    // A null background leaves the cornice / vertical fins visible between letters.
    if(bg!==null){g.fillStyle=hex(bg);g.fillRect(u-2,v-2,cw+4,ch+4);}
    g.textAlign='center';g.textBaseline='middle';
    const lh=ch/lines.length;
    lines.forEach((s,i)=>{
      const size=Math.min(.78*lh,cw*.93/Math.max(.6,Array.from(s).reduce((sum,c)=>sum+(/[\x00-\x7F]/.test(c)?.56:1),0)));
      g.font=`900 ${size}px "Microsoft YaHei", "SimHei", sans-serif`;
      g.fillStyle='rgba(15,20,26,.45)';g.fillText(s,u+cw/2+1,v+(i+.54)*lh+1,cw*.94);
      g.fillStyle=hex(fg);g.fillText(s,u+cw/2,v+(i+.54)*lh,cw*.94);
    });
    const p=this.k.point(pos);
    for(const [a,b] of [[0,1],[1,1],[0,0],[1,1],[1,0],[0,0]]) {
      this.vertices.push(p.x+(a-.5)*w*Math.cos(yaw),p.y+(.5-b)*h,p.z-(a-.5)*w*Math.sin(yaw));
      this.uv.push((u+a*cw)/2048,1-(v+b*ch)/2048);
    }
    this.x+=cw+6;this.line=Math.max(ch,this.line);
  }
  finish() {
    const map=new T.CanvasTexture(this.page);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));geo.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({map,alphaTest:.38,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.25});
    const mesh=new T.Mesh(geo,mat);mesh.userData.nonCollidable=true;mesh.name='renmin_letters';this.k.root.add(mesh);
    return mat;
  }
}

// Local +Z faces the pavement; horizontal courses stay level even across a sloping DEM cell.
export class Face {
  readonly base:number;
  constructor(readonly k:Kit,readonly signs:Letters,readonly cx:number,readonly cz:number,readonly yaw=0,datum?:number) {
    this.base=datum??terrainField.getHeight(cx,cz);
  }
  at(u:number,y:number,v:number):XYZ {
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),x=this.cx+c*u+s*v,z=this.cz-s*u+c*v;
    return [x,y+this.base-terrainField.getHeight(x,z),z];
  }
  box(c:number,u:number,y:number,v:number,w:number,h:number,d:number,key='trim') {
    this.k.box(c,...this.at(u,y,v),w,h,d,key,this.yaw);
  }
  text(u:number,y:number,v:number,w:number,h:number,text:string,bg:number,fg?:number) {
    this.box(bg,u,y,v,w,h,.155);
    this.signs.add(this.at(u,y,v+.081),w-.015,h-.015,this.yaw,text,bg,fg);
  }
  window(u:number,y:number,v:number,w:number,h:number,lit=true) {
    this.box(0x695e55,u,y,v,w+.2,h+.23,.16,'flat');
    this.box(this.k.pick(windowColors),u,y,v+.09,w,h,.08,lit?'glass':'flat');
    this.box(sill,u,y,v+.17,.085,h,.085,'flat');
    this.box(ivory,u,y-h/2-.07,v+.15,w+.36,.155,.38,'flat');
  }
}

// Retail rooms are actual voids between the load-bearing walls. Preserve a clear doorway and a
// central aisle even in the narrowest bays. Furniture is indicative, not a survey of shop interiors.
function fitout(f:Face,shop:Shop,width:number,depth:number,floor:number,skipFascia=false) {
  const [,bg,kind]=shop, half=width*.5;
  const legacy=legacyBuildings();
  const title=kind==='cafe' && legacy ? '老城书咖 · 示意店址' : shop[0];
  const neutral=!legacy && !title && kind!=='gold' && kind!=='post';
  const lightBg=bg===0xece9df||bg===0xedeff2||bg===0xe9bc54;
  const tint=kind==='food'?0xeecd9f:kind==='phone'?0xe1e7eb:0xdbc9ab;
  const counter=kind==='gold'?brass:kind==='post'?0x23654b:0x957052;
  const fascia=kind==='cafe'?5.9:4.12;
  if(skipFascia) {
    // Bespoke wrap-around fascia is drawn in commercialFacades.ts.
    f.box(bg,0,floor+fascia-.74,.05,width,.14,.18);
  } else if(title) f.text(0,floor+fascia-.74,.13,width-.13,1.4,title,bg,lightBg?0x253543:0xfff4de);
  else {
    // No evidence for a tenant: a divided transom, not a blank billboard.
    const transom=kind==='cafe'?5.16:3.38;
    f.box(frame,0,floor+transom,-.04,width-.15,1.4,.21);
    const lights=Math.ceil(width/2.6), pitch=(width-.32)/lights;
    for(let i=0;i<lights;i++) f.box(0x456675,(i+.5-lights/2)*pitch,floor+transom+.01,.093,pitch-.088,1.18,.075,'glass');
    f.box(bg,0,floor+transom+.61,.17,width-.14,.19,.37);
  }
  if(!skipFascia) {
    f.box(iron,0,floor+fascia+.01,.19,width,.11,.57);
    f.box(0xf8e9c5,0,floor+fascia-1.48,.22,width-.32,.07,.28,'lit');
  }
  const top=kind==='cafe'?4.35:2.65;
  const gap=kind==='cafe'?3.14:2.42;
  for(const side of [-1,1]) {
    const pane=(width-gap)*.5-.18;
    f.box(frame,side*gap*.5,floor+1.35,0,.115,2.74,.2,'box');
    f.box(iron,side*(half-.09),floor+2.1,-.05,.17,4.2,.22,'box');
    f.box(0xa1c6cf,side*(gap+pane)*.5,floor+top*.5,-.018,pane,top,.065,'pane');
    const center=side*(gap+pane)*.5;
    f.box(0xb39c74,center,floor+.87,.022,pane,.04,.04,'flat');
    if(kind==='cafe') {
      for(let i=1;i<=3;i++) f.box(frame,side*(gap/2+i*pane/4),floor+top/2,0,.109,top,.21);
      f.box(frame,center,floor+3.09,0,pane,.135,.19);
      // The open leaves are part of the mounted room, not a second pair here.
      continue;
    } else {
      // Split the 4–7 m shop windows at mullions; jambs and reveals stay outside the opening.
      f.box(frame,center,floor+.09,.05,pane,.18,.2);
      const n=Math.ceil(pane/2.1);
      for(let i=1;i<n;i++)f.box(frame,side*(gap/2+i*pane/n),floor+1.35,.033,.069,2.56,.17,'flat');
      f.box(0xa99d90,side*(half-.14),floor+2.06,.16,.28,4.09,.46);
      if(!neutral && kind==='phone') {
        const w=pane*.64;
        f.box(0xd5d7d9,center,floor+.44,-1.12,w,.88,.74,'box');
        f.box(ivory,center,floor+.92,-1.12,w+.17,.09,.9);
        for(const slot of [-1,0,1]) {
          const x=center+slot*w*.32;
          f.box(iron,x,floor+1.06,-1.13,.16,.22,.075,'flat');
          f.box(0x89b3ce,x,floor+1.09,-1.08,.134,.19,.026,'glass');
        }
      }
    }
    // Door leaves folded back inside each jamb, with brass pull handles.
    f.box(frame,side*(gap/2+.05),floor+1.29,-.65,.072,2.56,1.22);
    f.box(brass,side*(gap/2-.032),floor+1.06,-1.13,.06,.68,.069);
  }
  if(kind==='cafe')return;
  f.box(iron,0,floor+2.61,0,width,.12,.23);
  f.box(0x60838e,0,floor+2.75,-.02,width-.18,.18,.135,'glass');
  f.box(neutral ? 0xdcd8ce : tint,0,floor+1.98,-depth+.12,width,3.98,.26,'box');
  if(kind==='optician') {
    // Fixtures are illustrative. Leave the centre aisle open to the rear.
    for(const s of [-1,1]) {
      const u=s*(half-1.93);
      f.box(0xd2c5ae,u,floor+.37,-3.08,1.06,.74,4.48,'box');
      f.box(0x7e9c9d,u,floor+.91,-3.08,1.02,.35,4.42,'pane');
      f.box(ivory,u,floor+1.1,-3.08,1.12,.045,4.52);
      f.box(0xf8edd1,u,floor+3.83,-4.4,.32,.054,7.76,'lit');
      f.box(0x917d62,s*(half-.46),floor+1.53,-4.6,.48,3.06,7.6);
      for(let j=0;j<5;j++) {
        const y=floor+.92+j*.39;
        f.box(ivory,s*(half-.59),y,-4.6,.61,.056,7.51);
        for(let i=0;i<19;i++) {
          const v=-1.18-.38*i, x=s*(half-.8);
          f.box((i+j)%3?0x373539:0x975744,x,y+.089,v,.084,.11,.229,'flat');
          for(const t of [-1,1])f.box(0xb3c2c6,x-s*.045,y+.087,v+t*.056,.015,.069,.084,'flat');
        }
      }
      f.box(0x544b42,s*2.45,floor+.48,-7.4,1.28,.96,1.26,'box');
      f.box(0xd6c2a1,s*2.45,floor+.99,-7.4,1.39,.07,1.37);
    }
    f.text(0,floor+2.12,-depth+.27,1.16,1.74,'E\nƎ E\nE Ǝ E\nƎ E E Ǝ',0xfdf6df,0x2b3435);
    return;
  }
  if(neutral) {
    // Preserve the architectural bay without inventing merchandise or tenant fixtures.
    for(const side of [-1,1]) {
      f.box(iron,side*(half-.21),floor+.11,-depth/2,.10,.22,depth,'flat');
      f.box(0xfff4ce,side*width*.24,floor+3.93,-depth*.5,.2,.09,depth*.72,'lit');
      for(const v of [.34,.73]) {
        f.box(0xd1c6b4,side*(half-.32),floor+2,-depth*v,.36,4,.52,'box');
        f.box(0x8e877e,side*(half-.34),floor+.19,-depth*v,.42,.38,.57);
      }
    }
    for(const v of [.34,.73]) f.box(ivory,0,floor+3.82,-depth*v,width-.4,.36,.52);
    return;
  }
  for(const side of [-1,1]) {
    const u=side*(half-.52);
    f.box(0xeee5d2,u,floor+1.36,-depth*.55,.72,2.68,depth*.64,'box');
    for(let row=0;row<4;row++) {
      const y=floor+.55+row*.56;
      f.box(counter,u,y,-depth*.55,.94,.08,depth*.65,'flat');
      for(let i=0;i<6;i++) {
        const c=kind==='gold'?0xe9bb54:kind==='phone'?f.k.pick([0x374451,0x527795,0xd9b8a5]):f.k.pick([0xd55b42,0x769c85,0xe6bd58,0x5885a2,0xf7efdf]);
        f.box(c,u-side*.45,y+.24,-depth*(.3+.093*i),.19,.37,kind==='phone'?.24:.61,'flat');
      }
    }
    f.box(0xfff4ce,side*width*.24,floor+3.93,-depth*.5,.2,.09,depth*.72,'lit');
  }
  f.box(counter,0,floor+.48,-depth+.98,width*.55,.96,.75,'box');
  f.box(0xf4e7cb,0,floor+.992,-depth+.98,width*.56,.08,.83);
  f.box(frame,.48,floor+1.27,-depth+.94,.68,.48,.09);
  // Indicative window displays on the two jewellery bays, behind the panes.
  if(kind==='gold') for(const side of [-1,1]) {
    const u=side*(half+gap/2)/2, w=half-gap/2-.78;
    f.box(0x623d30,u,floor+.39,-.69,w,.78,.87,'box');
    f.box(brass,u,floor+.8,-.69,w+.05,.055,.91);
    f.box(0x80242c,u,floor+.85,-.69,w-.07,.055,.83);
    for(let j=-1;j<=1;j++) {
      const a=u+j*w*.31, y=floor+(j===0?1.22:1.09);
      f.box(ivory,a,(floor+.87+y)/2,-.71,.32,y-floor-.87,.22);
      f.box(ivory,a,y,-.71,.49,.24,.27);
      for(const s of [-1,1]) f.k.rod(0xfacb56,f.at(a+s*.19,y+.12,-.56),f.at(a,y-.09,-.56),.014);
      f.box(0xf5b93e,a,y-.12,-.55,.06,.085,.03);
    }
    f.box(0xffecc6,u,floor+2.51,-.61,w,.055,.14,'lit');
  }
  if(kind==='clothes') {
    f.box(iron,half*.48,floor+1.92,-2.3,2.6,.072,.075);
    for(let j=-3;j<=3;j++)f.box(f.k.pick([0xd56055,0xfff7ec,0x573c4a,0x346571]),half*.48+j*.32,floor+1.34,-2.3,.27,1,.46);
  }
  if(title.includes('5元'))for(let i=0;i<4;i++) {
    const x=-half+1+i*.69;
    f.box(0x43a439,x,floor+.21,.33,.65,.41,.57,'box');
    for(let j=0;j<3;j++)f.box(0x302d34,x+(j-1)*.19,floor+.46,.33,.155,.14,.42);
  }
}

export function row(k:Kit,signs:Letters,b:Block,proxies:BuildingTuple[]) {
  const {west,east,shops,front,depth,height,style,wall}=b;
  const width=(east-west)/shops.length, dir=b.south?-1:1, yaw=b.south?Math.PI:0;
  const steps=b.steps??0, floor=.18+.14*steps;
  for(let j=0;j<shops.length;j++) {
    const x=east-width*(j+.5), s=shops[j], f=new Face(k,signs,x,front,yaw);
    const h0=s[2]==='cafe'?6.17:floor+4.08;
    const roomDepth=s[2]==='cafe'?13.04:Math.min(depth,10.6);
    proxies.push([x,front-dir*depth*.5,width,depth,height,0,1]);
    f.box(wall,0,(h0+height)*.5,-depth*.5,width,height-h0,depth,'box');
    f.box(0xc1b49f,0,floor-1.35-(s[2]==='cafe'?.018:0),-depth*.5,width,2.7,depth,'box');
    if(depth>roomDepth)f.box(wall,0,floor+2,-(depth+roomDepth)*.5,width,h0,depth-roomDepth,'box');
    for(const side of [-1,1]) f.box(wall,side*(width/2-.083),(floor+h0)/2,-roomDepth/2,.165,h0-floor,roomDepth,'box');
    const stepDark=steps>=4;
    for(let i=0;i<steps;i++) f.box(stepDark?(i%2?0x4c4844:0x58534e):(i%2?0xafa49b:0xac9a8c),0,floor-.27-i*.14,.17+.34*i,width,.26,.343,'box');
    fitout(f,s,width,roomDepth,floor,style==='pavilion'||(j===0&&!!b.cornerFascia));
    // Recessed concrete cornice, drip rail and separate roof membrane.
    f.box(style==='pavilion'?0x464a4f:0xb9ab99,0,height+.11,-depth*.5,width,.24,depth+.43);
    f.box(style==='grille'?0x205799:style==='pavilion'?0x3b3f44:ivory,0,height-.19,.065,width,.48,.43);
    if(!b.roof && style!=='pavilion') f.box(sill,0,height+.4,-depth+.2,width,.56,.4);
    if (b.roof) {
      const blue=b.roof==='blue', slate=blue?0x426786:0x434e54;
      // A shared roof datum over separate entrances, not a stair head per bay.
      const roof=height+terrainField.getHeight((west+east)/2,front)-f.base+1.16;
      f.box(wall,0,(height+.21+roof)/2,-depth*.5,width,roof-height-.21,depth);
      f.box(slate,0,roof+.09,-depth*.5,width,.18,depth+.41,'box');
      for (const v of [0,-depth]) f.box(iron,0,roof+.29,v,width,.28,.23);
      for (let i=0;i<15;i++) f.box(blue?0x688ea5:0x596368,(i+.5-7.5)*width/15,roof+.2,-depth/2,.039,.046,depth,'flat');
      if(b.roof==='lantern') {
        f.box(0x305aaa,0,roof+.35,-depth+2.03,width,.31,3.92);
        if(j===1) {
          k.rod(sill,f.at(0,roof+.17,-8),f.at(0,roof+1.06,-8),3.24);
          k.rod(0xd6bd8c,f.at(0,roof+1,-8),f.at(0,roof+1.35,-8),2.99);
          for(let n=0;n<8;n++) {
            const a=n*Math.PI/4;
            k.rod(frame,f.at(0,roof+1.4,-8),f.at(Math.cos(a)*3,roof+1.4,-8+Math.sin(a)*3),.047);
          }
        }
      }
    } else if(style!=='pavilion' && j%2===0) {
      f.box(0x9b9e9a,0,height+.78,-depth*.64,width*.51,1.15,2.7);
      for(let i=0;i<4;i++) f.box(iron,0,height+.51+i*.2,-depth*.64+1.38,width*.45,.09,.055,'flat');
    }
    if(height-h0>1.8) {
      const rows=Math.max(1,Math.round((height-h0)/3.45)), level=(height-h0)/rows;
      const cols=Math.ceil(width/4.6);
      for(let r=0;r<rows;r++) {
        const y=h0+level*(r+.5);
        // Continuous stone screens and the metal corner wrap are built in skyline.ts.
        if(style!=='stone'&&style!=='grille'&&style!=='gold'&&style!=='pavilion') {
          f.box(style==='market'?0x817f76:0xcfcaca,0,y-level*.49,.066,width,.26,.36);
          for(let i=0;i<cols;i++) f.window((i+.5-cols/2)*width/cols,y,0,width/cols*.81,level*.59);
        }
        for(let i=0;i<cols;i++) f.box(k.pick(windowColors),(i+.5-cols/2)*width/cols,y,-depth-.05,width/cols*.62,level*.53,.13,'flat');
      }
    }
    if(style==='market') {
      const acY=b.roofAC?height+.59:h0+1.02, acZ=b.roofAC?-2.1:.41;
      f.box(0xe0dfcf,width*.35,acY,acZ,1.12,.72,.62);
      for(let i=0;i<4;i++)f.box(iron,width*.35,acY-.22+i*.15,acZ+.322,1,.053,.05,'flat');
      f.box(k.pick([0x9b3034,0x355886,0xbb8044]),0,floor+2.62,.55,width*.9,.095,1.08);
    }
  }
}
