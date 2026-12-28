import * as T from 'three';
import { terrainField } from './terrain';
import { edgeZ } from './renminRoad';
import { ROAD_Y_OFFSET } from './roadSurface';

// 0005 00:12–01:42, 03:30–04:36, 08:06–09:08 and 0010 looking east.
// Local movements are illustrative. Keep them out of the physical building index.
// Each foot route is inside one clear apron, never through a door, road or railing.
// [west, east, z at west, z at east, walkers, surface offset]
const walks = [
  [-161,-101,515.25,515.92,2,.17],
  [-261,-192,514.36,514.86,2,.16],
  [-330,-278,511.1,511.8,4,.16],
  [-448,-395,507.58,507.97,5,.16],
  [-564,-468,503.5,503.8,6,.153],
  [-644,-610,507.4,507.4,3,.16],
  [-703,-656,508.4,508.5,4,.16],
  [-739,-714,507.4,507.4,2,.16],
  [-881,-775,509,509.44,3,.16],
  [-1095,-933,505.74,510.78,3,.164],
  [-435,-390,560.2,559.7,3,.153],
  [-1168,-1107,501.5,505.72,2,.164],
] as const;

const tops=[0xe9e1d2,0x354058,0xbd5651,0x70989d,0x293133,0xeeeae1,0x996c62,0x727792,0xc09a55];
const trousers=[0x384457,0x272733,0x4b515a,0xb6aa94];
const paint=[0xb83d31,0x4b8f9e,0x353b44,0xe7dcb7,0x466391,0xdddfe1];
const tyre=0x20232a, skin=0xd39e75;
// Keep both wrap points outside the 185 m rider draw distance from the
// audited corridor (-1170..+58). Endpoints lie within both mapped ribbons.
const bikeWest=-1380, bikeEast=250, bikeLength=bikeEast-bikeWest;
const ridersPerSide=51, riderRange=185;
const halfPi=Math.PI/2;
const aroundX=new T.Vector3(1,0,0);

// All moving figures share three batches. The camera test happens before
// height sampling. Packed visible slots are rewritten whenever the camera moves.
export class RenminTraffic {
  private time=0;
  private readonly pose=new T.Object3D();
  private readonly part=new T.Object3D();
  private readonly color=new T.Color();
  private readonly cubes:T.InstancedMesh;
  private readonly rounds:T.InstancedMesh;
  private readonly wheels:T.InstancedMesh;
  private readonly batches:T.InstancedMesh[];

  constructor(group:T.Group) {
    const mat=new T.MeshLambertMaterial({flatShading:true});
    const batch=(geo:T.BufferGeometry,n:number,name:string)=>{
      const mesh=new T.InstancedMesh(geo,mat,n);
      mesh.name='renmin_'+name;
      mesh.userData.nonCollidable=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.count=0;
      group.add(mesh);
      return mesh;
    };
    this.cubes=batch(new T.BoxGeometry(),2400,'streetLife');
    this.rounds=batch(new T.IcosahedronGeometry(.5,1),700,'streetLifeRound');
    this.wheels=batch(new T.CylinderGeometry(.5,.5,1,12).rotateZ(halfPi),400,'streetLifeWheel');
    this.batches=[this.cubes,this.rounds,this.wheels];
  }

  private put(c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,m=this.cubes) {
    const p=this.part;
    p.position.set(x,y,z);
    p.scale.set(w,h,d);
    p.quaternion.setFromAxisAngle(aroundX,angle);
    p.updateMatrix();
    p.matrix.premultiply(this.pose.matrix);
    m.setMatrixAt(m.count,p.matrix);
    m.setColorAt(m.count++,this.color.setHex(c));
  }

  // Connect shoulder/elbow or hip/knee/ankle in the sagittal plane.
  private link(c:number,x:number,y:number,z:number,y2:number,z2:number,r:number) {
    this.put(c,x,(y+y2)/2,(z+z2)/2,r,Math.hypot(y2-y,z2-z)+.035,r,Math.atan2(z2-z,y2-y));
  }

  private person(id:number,riding:boolean,phase:number) {
    const shirt=tops[id%tops.length], pants=trousers[id%4];
    const swing=riding?0:Math.sin(phase);
    const hip=riding?.76:.89-.053*swing*swing;
    this.put(pants,0,hip,0,.335,.19,.24);
    this.put(shirt,0,hip+.297,.025,.398,.51,.248,.074);
    this.put(skin,0,hip+.57,.035,.125,.14,.13);
    this.put(skin,0,hip+.712,.057,.218,.275,.238,0,this.rounds);
    this.put(riding?paint[(id+2)%6]:0x352e2d,0,hip+.789,.027,.252,.196,.275,0,this.rounds);
    if(riding)this.put(0x343841,0,hip+.77,.157,.235,.038,.117);
    else if(id%3===1)this.put(0x403932,0,hip+.284,-.155,.31,.382,.18,.065);
    for(const s of [-1,1]) {
      const x=s*.097;
      const toe=riding?.24:s*swing*.307;
      const lift=riding?.265:.067+.115*Math.max(0,s*Math.cos(phase));
      const kneeZ=riding?.325:toe*.49+.115*Math.max(0,s*Math.cos(phase));
      const kneeY=riding?.643:(hip+lift)*.5;
      this.link(pants,x,hip,0,kneeY,kneeZ,.154);
      this.link(pants,x,kneeY,kneeZ,lift,toe,.126);
      this.put(id%2?0xe3ddd1:tyre,x,lift-.014,toe+.045,.143,.099,.245);
      const elbow=riding?.19:-toe*.52;
      this.link(shirt,s*.217,hip+.466,.02,hip+.222,elbow,.117);
      this.link(skin,s*.223,hip+.222,elbow,riding?1.068:hip+.008,riding?.411:.072-toe,.087);
      if(!riding&&s===1&&id%4===2)this.put(0xa74b39,.279,hip-.205,.072-toe,.13,.32,.314);
    }
  }

  private bike(id:number) {
    const c=paint[id%paint.length], trike=id%9===0;
    for(const v of [-.52,.58]) {
      const n=trike&&v<0?.42:0;
      for(const u of n?[-n,n]:[0]) {
        this.put(tyre,u,.222,v,.132,.444,.444,0,this.wheels);
        this.put(0xb3b7b5,u,.222,v,.148,.258,.258,0,this.wheels);
      }
    }
    this.put(c,0,.467,-.31,.48,.416,.713);
    this.put(tyre,0,.677,-.215,.483,.116,.656);
    this.put(tyre,0,.21,.21,.395,.092,.54);
    this.put(c,0,.58,.51,.44,.496,.17,-.16);
    this.put(0x555558,0,.824,.457,.077,.46,.075,-.2);
    this.put(c,0,1.044,.452,.604,.139,.162);
    this.put(0xfff3c9,0,1.057,.545,.187,.103,.05);
    this.put(0xb61e25,0,.564,-.68,.24,.093,.044);
    if(trike) {
      this.put(c,0,.544,-.85,1.01,.23,1.02);
      for(const s of [-1,1])this.put(c,s*.473,.764,-.85,.06,.29,1.02);
      this.put(c,0,.753,-1.332,.99,.28,.066);
      this.put(0xad8659,0,.851,-.963,.58,.4,.535);
    } else if(id%3!==1)this.put(c,0,.868,-.587,.48,.34,.373);
  }

  update(dt:number,camera:T.Vector3|undefined,ratio:number) {
    this.time+=dt;
    for(const b of this.batches)b.count=0;
    if(!camera||camera.x<bikeWest-riderRange||camera.x>bikeEast+riderRange||Math.abs(camera.z-523)>240)return;
    const time=this.time;
    for(let i=0;i<2*ridersPerSide;i++) {
      // Distribute each density tier across both directions and the entire route.
      if(((Math.floor(i/2)*13+(i%2)*7)%ridersPerSide)/ridersPerSide>=ratio)continue;
      const north=i%2===0, dir=north?-1:1;
      // Same speed within a path prevents overtaking through another rider.
      const dist=(Math.floor(i/2)*bikeLength/ridersPerSide+Math.sin(i*4.1)*9+time*(north?5.1:4.7))%bikeLength;
      const x=north?bikeEast-dist:bikeWest+dist;
      if(Math.abs(camera.x-x)>riderRange)continue;
      const z=edgeZ(x,north)-dir*(1.34+.42*Math.sin(i*2.6));
      if(Math.hypot(x-camera.x,z-camera.z)>riderRange)continue;
      const y=terrainField.getHeight(x,z);
      const dz=edgeZ(x+dir,north)-edgeZ(x,north);
      this.pose.position.set(x,y+ROAD_Y_OFFSET.secondary,z);
      this.pose.rotation.set(-Math.atan(terrainField.getHeight(x+dir,z+dz)-y),Math.atan2(dir,dz),0,'YXZ');
      this.pose.scale.setScalar(1);
      this.pose.updateMatrix();
      this.bike(i);
      this.person(i,true,0);
    }
    for(const [j,[a,b,z0,z1,n,h]] of walks.entries()) {
      if(camera.x<a-105||camera.x>b+105)continue;
      const len=b-a;
      for(let i=0;i<n;i++) {
        const id=j*11+i;
        if((id*17%41)/41>ratio+.16)continue;
        const travel=(time*(1.18+j%3*.088)+2*len*(i+.19)/n)%(2*len);
        const dir=travel<len?1:-1, u=dir>0?travel:2*len-travel;
        const x=a+u,z=z0+(z1-z0)*u/len+dir*.37;
        if(Math.hypot(x-camera.x,z-camera.z)>106)continue;
        this.pose.position.set(x,terrainField.getHeight(x,z)+h,z);
        this.pose.rotation.set(0,dir*halfPi,0);
        this.pose.scale.setScalar(.91+id%5*.026);
        this.pose.updateMatrix();
        this.person(id,false,travel*4.3);
      }
    }
    for(const m of this.batches) {
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }
}
