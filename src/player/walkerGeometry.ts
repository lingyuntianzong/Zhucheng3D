import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Y sections are [height, half-width, half-depth, fore/aft shift]. The cut corners
// give clothing, fingers and shoe panels a common silhouette without texture maps.
type Course = [number, number, number, number?];
type Point = [number, number, number];
const corners = [[-.66,-1],[.66,-1],[1,-.61],[1,.61],[.66,1],[-.66,1],[-1,.61],[-1,-.61]];
export const ink=0x192433, denim=0x30445a, crease=0x233344, cream=0xf4edda, skin=0xe9ae83;
const cuff=0x18394b, blue=0x286080, highlight=0x407f98, amber=0xe48938, hair=0x29242a;

/** One mesh per moving bone. Even the pockets, eyebrows and laces are real geometry. */
export class Tailor {
  private parts:T.BufferGeometry[]=[];
  constructor(private readonly material:T.Material) {}
  private add(g:T.BufferGeometry, color:number) {
    const c=new T.Color(color), data=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3)c.toArray(data,i);
    g.setAttribute('color',new T.BufferAttribute(data,3));
    g.deleteAttribute('uv');
    this.parts.push(g);
  }
  box(color:number, x:number,y:number,z:number, w:number,h:number,d:number, tilt=0, pitch=0, yaw=0) {
    const g=new T.BoxGeometry(w,h,d).toNonIndexed();
    this.add(g.rotateX(pitch).rotateZ(tilt).rotateY(yaw).translate(x,y,z),color);
  }
  band(color:number, a:Point,b:Point,w:number,d=w) {
    const delta=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.BoxGeometry(w,delta.length(),d).toNonIndexed();
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));
    this.add(g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2), color);
  }
  shape(color:number, ...rows:Course[]) {
    const vertices:number[]=[];
    const point=(row:Course,i:number)=>vertices.push(row[1]*corners[i][0],row[0],row[2]*corners[i][1]+(row[3]??0));
    for(let i=0;i<8;i++) {
      const j=(i+1)%8;
      for(let n=1;n<rows.length;n++) {
        const lo=rows[n-1],hi=rows[n];
        point(lo,i);point(hi,i);point(lo,j);point(lo,j);point(hi,i);point(hi,j);
      }
      if(i>0&&i<7) {
        point(rows[0],0);point(rows[0],i);point(rows[0],j);
        const top=rows[rows.length-1];point(top,0);point(top,j);point(top,i);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
    this.add(g,color);
  }
  finish(parent:T.Object3D,name:string,x=0,y=0,z=0) {
    const g=mergeGeometries(this.parts);
    this.parts.length=0;
    const mesh=new T.Mesh(g,this.material);
    mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;
    parent.add(mesh);return mesh;
  }
}

export function jacket(t:Tailor,parent:T.Object3D) {
  // Fitted windbreaker, rolled hood and a short canvas day pack.
  t.shape(blue,[-.026,.164,.106],[.046,.181,.114],[.19,.154,.101],[.363,.188,.12,-.004],[.443,.199,.108],[.502,.15,.089],[.525,.074,.072]);
  t.shape(cuff,[-.035,.164,.107],[.001,.172,.112]);
  t.shape(cream,[.424,.074,.117,-.005],[.514,.084,.087,-.009]);
  t.shape(skin,[.49,.054,.054],[.619,.055,.059]);
  t.shape(cuff,[.47,.127,.084,.054],[.54,.128,.101,.047],[.552,.103,.086,.032]);
  t.shape(highlight,[.426,.113,.062,.115],[.515,.159,.094,.093],[.541,.146,.077,.085]);
  for(const side of [-1,1]) {
    t.band(cuff,[side*.005,.391,-.125],[side*.081,.522,-.086],.027,.019);
    t.band(ink,[side*.109,.491,-.089],[side*.138,.277,-.118],.039,.024);
    t.band(ink,[side*.138,.277,-.118],[side*.164,.15,.062],.032,.028);
    t.band(ink,[side*.111,.492,-.09],[side*.1,.435,.16],.037,.039);
    t.box(amber,side*.134,.32,-.126,.04,.015,.018);
    t.band(cuff,[side*.064,.056,-.115],[side*.126,.158,-.094],.015,.013);
  }
  t.band(ink,[0,.002,-.114],[0,.4,-.128],.009,.01);
  t.box(0xb0c3bd,0,.372,-.138,.012,.033,.009);
  t.box(cream,-.08,.338,-.13,.047,.019,.007);
  t.shape(ink,[.051,.105,.063,.138],[.089,.144,.076,.145],[.364,.138,.072,.151],[.436,.097,.052,.151]);
  t.shape(0x98512b,[.071,.105,.039,.189],[.094,.13,.045,.19],[.336,.129,.044,.19],[.388,.105,.035,.188]);
  t.box(0xbb6736,0,.173,.238,.211,.135,.042);
  t.box(0x653b29,0,.228,.262,.212,.01,.009);
  t.box(0xe8bc7b,.075,.217,.268,.009,.028,.006);
  t.box(amber,0,.334,.226,.241,.093,.039);
  for(const s of [-1,1]) {
    t.box(0x57372c,s*.077,.307,.249,.026,.122,.012);
    t.box(0xc3b190,s*.077,.277,.256,.03,.023,.01);
  }
  t.box(cream,0,.342,.248,.042,.031,.006,Math.PI/4);
  return t.finish(parent,'walker_jacket');
}

export function head(t:Tailor,parent:T.Object3D) {
  // Chin to crown 24.5 cm; eye line is 13 cm above the head pivot.
  t.shape(skin,[.009,.041,.053,-.036],[.041,.076,.079,-.023],[.104,.091,.098,-.008],[.179,.093,.098],[.209,.074,.076]);
  t.shape(hair,[.161,.095,.109],[.203,.105,.112,-.004],[.231,.087,.099,-.005],[.245,.055,.065]);
  t.box(hair,0,.133,.068,.168,.122,.075);
  t.box(0x372d2c,0,.084,.07,.137,.034,.07);
  for(let i=-2;i<=2;i++)t.box(i%2?hair:0x362d2e,i*.033,.183+.008*i,-.101,.044,.045,.034,-.36,.18);
  for(const s of [-1,1]) {
    t.box(hair,s*.089,.145,.004,.025,.093,.117);
    t.box(skin,s*.094,.1,.002,.021,.047,.033);
    t.box(0xb57056,s*.105,.1,.001,.003,.024,.017);
    t.box(0x4b342d,s*.04,.151,-.106,.04,.008,.008,s*.09);
    t.box(cream,s*.039,.13,-.107,.029,.015,.006);
    t.box(0x362522,s*.038,.13,-.111,.013,.017,.006);
    t.box(cream,s*.036,.134,-.115,.004,.004,.002);
    // Fine dark frames, transparent centre.
    for(const dy of [-1,1]) t.box(ink,s*.04,.127+dy*.021,-.118,.061,.004,.005);
    for(const dx of [-1,1])t.box(ink,s*.04+dx*.029,.127,-.118,.004,.043,.005);
    t.band(ink,[s*.069,.141,-.117],[s*.099,.129,.01],.005,.005);
  }
  t.box(ink,0,.132,-.118,.02,.004,.005);
  t.box(0xda966f,0,.101,-.111,.016,.028,.02,0,.26);
  t.box(0x8d4c3e,0,.062,-.105,.033,.004,.004);
  return t.finish(parent,'walker_head',0,.59,-.009);
}

export function sleeve(t:Tailor,parent:T.Object3D,s:number) {
  t.shape(blue,[-.305,.053,.057],[-.243,.06,.067],[-.094,.069,.076],[.012,.064,.071],[.053,.045,.054],[.065,.02,.026]);
  t.shape(highlight,[-.169,.068,.074],[-.144,.069,.076]);
  t.box(amber,s*.066,-.112,0,.009,.028,.048);
  return t.finish(parent,'walker_sleeve',s*.196,.456,0);
}
export function forearm(t:Tailor,parent:T.Object3D,s:number) {
  t.shape(blue,[-.248,.039,.043],[-.208,.05,.054],[-.067,.056,.063],[.025,.052,.054]);
  t.shape(cuff,[-.264,.039,.044],[-.225,.045,.049]);
  t.shape(skin,[-.39,.019,.028,-.017],[-.345,.029,.046,-.012],[-.295,.031,.043],[-.253,.027,.033]);
  t.box(skin,-s*.021,-.326,-.038,.03,.061,.029,0,.37);
  for(let i=0;i<3;i++)t.box(0xba7556,s*.025,-.364,-.034+i*.022,.004,.038,.003);
  return t.finish(parent,'walker_forearm',0,-.289,0);
}
export function leg(t:Tailor,parent:T.Object3D,s:number) {
  t.shape(denim,[-.434,.06,.073],[-.352,.071,.078],[-.145,.083,.095],[.011,.085,.097],[.049,.075,.076]);
  t.box(crease,s*.078,-.185,.002,.019,.149,.122);
  t.box(0x415268,s*.088,-.141,.002,.014,.039,.133);
  const thigh=t.finish(parent,'walker_thigh',s*.086,0,0);
  t.shape(denim,[-.368,.048,.053],[-.321,.055,.057],[-.162,.063,.078,.012],[-.02,.061,.068],[.042,.054,.057]);
  t.shape(crease,[-.377,.051,.058],[-.337,.054,.06]);
  t.shape(cream,[-.411,.041,.045],[-.368,.047,.053]);
  const shin=t.finish(thigh,'walker_shin',0,-.415,0);
  t.shape(ink,[-.08,.056,.133,-.062],[-.064,.059,.137,-.062]);
  t.shape(cream,[-.064,.059,.137,-.062],[-.036,.058,.135,-.063]);
  t.shape(0x384353,[-.036,.056,.13,-.064],[-.003,.056,.113,-.048],[.039,.048,.06,.002]);
  t.box(amber,s*.055,-.014,-.041,.009,.02,.088,0,.19);
  for(let j=0;j<3;j++)t.box(cream,0,.018-j*.011,-.068-j*.023,.071,.008,.009);
  const shoe=t.finish(shin,'walker_shoe',0,-.403,0);
  return {thigh,shin,shoe,side:s};
}
