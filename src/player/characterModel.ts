import * as T from 'three';
import type { CapStyle, LocomotionState, PlayerState } from './types';
import { EYE_HEIGHT, PLAYER_HEIGHT, STRIDE, RUN_STRIDE, WALK_SPEED, SPRINT_SPEED } from './bodyScale';
import { Tailor, jacket, head, sleeve, forearm, leg, ink, denim } from './walkerGeometry';

const tau=2*Math.PI;
const mix=T.MathUtils.lerp;
const damp=T.MathUtils.damp;
const hipHeight=PLAYER_HEIGHT-.59-.245;
const thighLength=.415, shinLength=.403, ankleHeight=.08;

/** Local -Z is forward. The root is the collision controller's ground contact,
 * not a pelvis with a guessed height offset. Only joint transforms change per frame. */
export class CharacterModel {
  readonly root=new T.Group();
  private readonly suit=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,flatShading:true});
  private readonly tailor=new Tailor(this.suit);
  private readonly hips=new T.Group();
  private readonly trunk=jacket(this.tailor,this.hips);
  private readonly skull=head(this.tailor,this.trunk);
  private readonly legs=[leg(this.tailor,this.hips,-1),leg(this.tailor,this.hips,1)];
  private readonly arms=[-1,1].map(side=>{
    const upper=sleeve(this.tailor,this.trunk,side);
    const lower=forearm(this.tailor,upper,side);
    const fp=new T.Mesh(lower.geometry,this.suit);
    this.root.add(fp);
    return {upper,lower,side,fp};
  });
  private readonly cap:T.Mesh;
  private readonly tassel:T.Mesh;
  private capStyle:CapStyle='off';
  private first=false;
  private cycle=0;
  private clock=0;
  private effort=0;
  private fast=0;
  private waterPhase=0;
  private climbingPhase=0;
  private landing=0;
  private prevState:LocomotionState='idle';

  constructor() {
    this.root.name='ZhuchengPlayerCharacter';
    this.root.add(this.hips);
    this.hips.position.y=hipHeight;
    const t=this.tailor;
    t.shape(denim,[-.067,.146,.092],[.008,.165,.102],[.052,.154,.097]);
    t.finish(this.hips,'walker_waist');
    t.shape(ink,[-.034,.107,.125],[.016,.104,.12]);
    t.box(ink,0,.021,0,.301,.014,.301,0,0,Math.PI/4);
    t.box(0xdca444,0,.033,0,.023,.012,.023);
    this.cap=t.finish(this.skull,'graduation_cap',0,.24,0);
    t.box(0xe0a03b,0,-.064,0,.006,.128,.006);
    t.box(0xe8bb65,0,-.139,0,.017,.038,.017);
    this.tassel=t.finish(this.cap,'cap_tassel',.204,.017,0);
    this.setCapStyle('off');
    this.setFirstPerson(false);
    this.poseFeet(0);
  }

  setFirstPerson(first:boolean) {
    this.first=first;
    this.hips.visible=!first;
    for(const {fp} of this.arms)fp.visible=first;
  }
  setCapStyle(style:CapStyle) { this.capStyle=style;this.cap.visible=style!=='off'; }
  getCapStyle() { return this.capStyle; }
  setVisible(visible:boolean) { this.root.visible=visible; }
  getEyeHeight(mode:LocomotionState) {
    switch(mode) {
      case 'dive': return 1.10;
      case 'swim_move': case 'swim_idle': return 1.32;
      case 'climb': case 'mantle': return 1.46;
      case 'run': return EYE_HEIGHT-.05;
      default: return EYE_HEIGHT;
    }
  }

  // Stance moves the sole backward at road speed; swing eases the foot forward.
  // The knee is solved analytically so bending does not pull both feet off the ground.
  private poseFeet(drop:number) {
    const stride=mix(STRIDE,RUN_STRIDE,this.fast);
    const duty=mix(.53,.32,this.fast);
    const reach=stride*duty*.5*this.effort;
    const legY=hipHeight-ankleHeight-drop;
    const compression=Math.max(0,legY-Math.sqrt((thighLength+shinLength-.001)**2-reach**2));
    const settle=compression*Math.abs(Math.cos(this.cycle*tau))**2;
    this.hips.position.y=hipHeight-drop-settle;
    for(const {thigh,shin,shoe,side} of this.legs) {
      const u=(this.cycle+(side<0?.5:0))%1;
      const swing=Math.max(0,(u-duty)/(1-duty));
      const z=reach*(u<duty?2*u/duty-1:Math.cos(swing*Math.PI));
      const lift=Math.sin(swing*Math.PI)**2*this.effort*mix(.115,.335,this.fast);
      const down=Math.min(legY-settle-lift,Math.sqrt((thighLength+shinLength-.0001)**2-z*z));
      const dist=Math.hypot(down,z);
      const bend=Math.acos(T.MathUtils.clamp((dist*dist-thighLength**2-shinLength**2)/(2*thighLength*shinLength),-1,1));
      const angle=Math.atan2(-z,down)+Math.atan2(shinLength*Math.sin(bend),thighLength+shinLength*Math.cos(bend));
      thigh.rotation.x=angle;
      shin.rotation.x=-bend;
      shoe.rotation.x=bend-angle-lift*1.45;
    }
  }

  update(dt:number,s:PlayerState,pitch:number) {
    const mode=s.locomotion;
    this.clock+=dt;
    const walking=mode==='walk'||mode==='run';
    const swimming=mode==='swim_move'||mode==='swim_idle'||mode==='dive';
    const climbing=mode==='climb'||mode==='mantle';
    const air=mode==='jump'||mode==='fall';
    if(s.grounded&&(this.prevState==='fall'||this.prevState==='jump'))this.landing=.081;
    this.prevState=mode;
    this.landing=damp(this.landing,0,13,dt);
    this.effort=damp(this.effort,walking?Math.min(1,s.speedMs/WALK_SPEED):0,20,dt);
    this.fast=damp(this.fast,walking?T.MathUtils.smoothstep(s.speedMs,WALK_SPEED,SPRINT_SPEED):0,13,dt);
    if(walking)this.cycle=(this.cycle+dt*s.speedMs/mix(STRIDE,RUN_STRIDE,this.fast))%1;
    if(swimming)this.waterPhase+=dt*(mode==='swim_idle'?2.1:5.4);
    if(climbing)this.climbingPhase+=dt*Math.min(9,Math.hypot(s.vx,s.vy,s.vz)*3)*Math.sign(s.vy||1);
    const swing=Math.cos(tau*this.cycle)*this.effort;
    const sway=Math.sin(tau*this.cycle)*this.effort;
    const swim=Math.sin(this.waterPhase), climb=Math.sin(this.climbingPhase);
    if(this.first) {
      for(const {fp,side} of this.arms) {
        const motion=side*(swimming?swim:climbing?climb:swing);
        const raise=swimming||climbing?.15:air?.075:0;
        fp.position.set(side*.248,this.getEyeHeight(mode)-.43+raise+motion*.027,-.14-motion*.06);
        fp.rotation.set(1.68+motion*.2+raise+pitch*.25,side*.21,side*.05);
      }
      return;
    }
    const swimPitch=mode==='dive'?-1.46:mode==='swim_move'?-1.11:-.12;
    this.hips.rotation.x=damp(this.hips.rotation.x,swimming?swimPitch:0,14,dt);
    this.hips.position.x=.021*sway;
    this.trunk.rotation.x=damp(this.trunk.rotation.x,climbing?-.19:air?-.12:-.046*this.effort-.151*this.fast,16,dt);
    this.trunk.rotation.y=-swing*.118;
    this.trunk.rotation.z=sway*.021;
    this.trunk.position.z=.0025*Math.sin(this.clock*2.8);
    this.skull.rotation.y=swing*.091;
    this.skull.rotation.x=damp(this.skull.rotation.x,swimming?-.7*swimPitch:-this.trunk.rotation.x+T.MathUtils.clamp(pitch*.35,-.28,.21),13,dt);
    if(this.cap.visible) {
      this.cap.position.y=damp(this.cap.position.y,this.capStyle==='floating'?.309+.009*Math.sin(this.clock*3):.24,10,dt);
      this.tassel.rotation.x=swing*.29+.06*Math.sin(this.clock*4);
    }
    if(!air&&!climbing&&!swimming) {
      this.poseFeet(this.landing+.018*this.fast);
    } else {
      this.hips.position.y=damp(this.hips.position.y,swimming?(mode==='swim_idle'?.65:mode==='dive'?1:1.01):air?hipHeight+.04:hipHeight-.035,14,dt);
      for(const {thigh,shin,shoe,side} of this.legs) {
        const lift=swimming?.28*side*swim:climbing?.68+.47*climb*side:.41+side*.32;
        thigh.rotation.x=damp(thigh.rotation.x,lift,15,dt);
        shin.rotation.x=damp(shin.rotation.x,climbing?-lift*1.33:swimming?-.27:-.76,15,dt);
        shoe.rotation.x=damp(shoe.rotation.x,swimming?-.71:.12,15,dt);
      }
    }
    for(const {upper,lower,side} of this.arms) {
      const a=side*(swimming?swim:climbing?climb:swing);
      const reach=swimming?(mode==='swim_idle'?.23:1.32)+a*.89:climbing?2.31+.62*a:air?.54*side:-a*(.44+.28*this.fast)-.12*this.fast;
      upper.rotation.x=damp(upper.rotation.x,reach,26,dt);
      upper.rotation.z=damp(upper.rotation.z,side*(swimming?.83:air?.61:.113),16,dt);
      lower.rotation.x=damp(lower.rotation.x,climbing?.47:swimming?.79:.16+.25*this.effort+.77*this.fast,16,dt);
    }
  }

  dispose() {
    const geometry=new Set<T.BufferGeometry>();
    this.root.traverse(o=>{if(o instanceof T.Mesh)geometry.add(o.geometry);});
    for(const g of geometry)g.dispose();
    this.suit.dispose();
  }
}
