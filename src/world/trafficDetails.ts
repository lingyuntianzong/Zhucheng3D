import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type TrafficShape='sedan'|'taxi'|'suv'|'bus'|'truck';

// Cabin narrows towards the roof. Front faces local -Z; the rear glass is
// steeper on a hatch. Roof panels share the body instance's paint colour.
export function passengerShell(suv:boolean) {
  const w=suv?1.76:1.56, h=suv?.62:.48, d=suv?2.75:2.02;
  const glass=new T.BoxGeometry(w,h,d), p=glass.attributes.position;
  const nose=suv?.45:.49, tail=suv?.11:.34;
  for(let i=0;i<p.count;i++) {
    if(p.getY(i)>0) {
      p.setX(i,p.getX(i)*.86);
      p.setZ(i,p.getZ(i)+(p.getZ(i)<0?nose:-tail));
    } else p.setZ(i,p.getZ(i)*1.19);
  }
  glass.computeVertexNormals();
  const body=suv?new T.BoxGeometry(2,.78,4.65):new T.BoxGeometry(1.86,.6,4.28);
  const roof=new T.BoxGeometry(w*.87,.075,d-nose-tail+.07);
  roof.translate(0,(suv?.98:.74)+.025,(suv?.28:.18)+(nose-tail)/2);
  return {paint:mergeGeometries([body,roof]),glass};
}

export function pairedLights() {
  return mergeGeometries([-1,1].map(side=>new T.BoxGeometry(.43,.16,.12).translate(side*.635,0,0)));
}

// All near-field trim is baked once per vehicle class. Axles, hubs, lights
// and window frames follow the same slope transform as the moving body.
function trimGeometry(kind:TrafficShape) {
  const parts:T.BufferGeometry[]=[];
  function part(g:T.BufferGeometry,hex:number,x:number,y:number,z:number) {
    const c=new T.Color(hex), rgb=new Float32Array(3*g.attributes.position.count);
    for(let i=0;i<rgb.length;i+=3) { rgb[i]=c.r; rgb[i+1]=c.g; rgb[i+2]=c.b; }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(g.translate(x,y,z));
  }
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>part(new T.BoxGeometry(w,h,d),c,x,y,z);
  const heavy=kind==='bus'||kind==='truck', suv=kind==='suv';
  const half=heavy?1.21:suv?1:.93, end=heavy?4.7:suv?2.325:2.14;
  const r=heavy?.49:suv?.39:.34, steel=0xb4b9bc, black=0x202329, window=0x263c4e;
  const axles=kind==='bus'?[-2.94,2.86]:kind==='truck'?[-3.4,2.57,3.68]:suv?[-1.45,1.47]:[-1.32,1.35];
  for(const side of [-1,1]) {
    for(const z of axles) {
      // A small tyre contact patch anchors the low-poly wheel under diffuse light.
      box(0x202126,(half-.08)*side,.004,z,.245,.018,r*.96);
      part(new T.CylinderGeometry(r,r,.23,12).rotateZ(Math.PI/2),black,(half-.08)*side,r,z);
      part(new T.CylinderGeometry(r*.56,r*.56,.043,10).rotateZ(Math.PI/2),steel,(half+.046)*side,r,z);
      part(new T.CylinderGeometry(r*.25,r*.25,.045,8).rotateZ(Math.PI/2),0x646c72,(half+.074)*side,r,z);
    }
    const plateColor = kind === 'truck' ? 0xe2b530 : kind === 'bus' ? 0x9cd264 : kind === 'taxi' ? 0x8ed29b : 0x245797;
    box(plateColor,0,heavy?.7:.503,side*(end+.022),kind==='bus'||kind==='truck'?.52:.46,.143,.04);
    box(black,0,heavy?.46:.317,side*(end+.019),half*1.62,.083,.05);
    if(!heavy) {
      const belt=suv?1.04:.82;
      box(black,side*(half+.04),belt+.093,-.76,.21,.125,.17);
      box(black,side*(half-.158),belt+.21,.18,.127,suv?.58:.46,.085);
      for(const z of [-.13,.92]) box(steel,side*(half+.012),belt-.1,z,.033,.046,.215);
      if(kind==='taxi') {
        // Orange upper body, silver sill & bumper corners, amber roof light:
        // street photo IMG_20260811_165018. No identifying plate or phone.
        box(steel,side*.94,.381,.02,.037,.31,1.93);
        box(steel,0,.401,side*1.926,1.894,.344,.451);
      }
    } else if(kind==='bus') {
      for(let i=-4;i<=4;i++)box(black,1.25*side,1.78,i*1.01,.046,1.02,.079);
      box(0xedead9,1.22*side,1.16,0,.05,.18,9.27);
      box(window,0,1.85,side*4.71,2.18,1.19,.059);
      if(side===1) for(const z of [-3.94,.44]) {
        box(black,1.254,1.32,z,.058,1.94,.904);
        for(const s of [-1,1])box(window,1.29,1.47,z+s*.213,.027,1.43,.36);
      }
    } else {
      box(window,side*1.2,2.033,-3.48,.079,.81,1.83);
      for(let i=-3;i<=3;i++)box(steel,side*1.231,1.65,1.25+i*1.05,.04,2.53,.049);
    }
  }
  if(kind==='bus') {
    // Roof battery/HVAC pack & front amber LED route display matching Zhucheng electric city buses
    box(0xe6e8e4,0,2.78,-.35,1.88,.34,4.2);
    box(0x2d343d,0,2.80,1.82,1.62,.24,.28);
    box(0xffb84d,0,2.42,-4.72,1.52,.22,.05);
  }
  if(kind==='truck')box(window,0,2.033,-4.646,2.22,.82,.068);
  if(kind==='taxi') {
    box(black,0,1.335,.26,.47,.052,.195);
    box(0xffba42,0,1.438,.26,.41,.16,.164);
  }
  return mergeGeometries(parts);
}

export class TrafficDetails {
  private readonly batches=new Map<TrafficShape,T.InstancedMesh>();
  private readonly transform=new T.Matrix4();
  constructor(group:T.Group, counts:Record<TrafficShape,number>) {
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.59});
    for(const kind of Object.keys(counts) as TrafficShape[]) {
      if(!counts[kind]) continue;
      const batch=new T.InstancedMesh(trimGeometry(kind),material,counts[kind]);
      batch.name=`traffic_trim_${kind}`;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.castShadow=true;
      batch.frustumCulled=false;
      this.batches.set(kind,batch);
      group.add(batch);
    }
  }
  begin() { for(const batch of this.batches.values())batch.count=0; }
  place(kind:TrafficShape, body:T.Object3D, x:number,y:number,z:number, camera?:T.Vector3) {
    if(!camera || (x-camera.x)**2+(z-camera.z)**2>175**2) return;
    const batch=this.batches.get(kind)!;
    this.transform.makeRotationFromQuaternion(body.quaternion).setPosition(x,y,z);
    batch.setMatrixAt(batch.count++,this.transform);
  }
  snapshot() {
    const poses:{kind:TrafficShape,x:number,y:number,z:number,yaw:number}[]=[];
    for(const [kind,batch] of this.batches) for(let i=0;i<batch.count;i++) {
      batch.getMatrixAt(i,this.transform);
      const m=this.transform.elements;
      poses.push({kind,x:m[12],y:m[13],z:m[14],yaw:Math.atan2(m[8],m[10])});
    }
    return poses;
  }
  finish() {
    for(const batch of this.batches.values()) if(batch.count) batch.instanceMatrix.needsUpdate=true;
  }
}
