// Main city, view=follow. Start once; heading corrections are real key inputs.
// Speed governor matches drive_fuqi, and does not set positions or heading.
import {hepingX} from '../src/world/hepingRoad.ts';
import {walkRenmin} from './walk_renmin_axis.mjs';

export async function checkNorth(next,task){
  const routes={
    axis:[501,465,360,263,224,130,0,-169,-260,-331,-341,-415,-550,-630,-761,-885,-927,-942,-997,-1100,-1200,-1300,-1382,-1400,-1432,-1578,-1745,-1821,-1902,-2025,-2140,-2182].map(z=>[hepingX(z)+10.4,z])
      .concat([[-446,-2215],[-653,-2569],[-666,-2597],[-626,-2624],[-611,-2639],[-592,-2673],[-581,-2703],[-579,-2776],[-567,-2831],[-542,-2892],[-514,-2946],[-490,-3014],[-478,-3052]]),
    quay:[[-666,-2597],[-622,-2632],[-606,-2607],[-586,-2594],[-505,-2637],[-450,-2698],[-416,-2759],[-402,-2806],[-397,-2862],[-403,-2933],[-404,-2979],[-396,-3016],[-381,-3049],[-365,-3082]],
    museum:[[-337,-1902],[-369,-1902],[-416,-1894],[-498,-1883],[-490,-1947]],
    steps:[[-415,-1894],[-436,-2041],[-505,-2031],[-503,-2025]],
    hutong:[[-291,-1227],[-356.72,-1218.22],[-344.88,-1129.01]],
    grove:[[-215,-995],[-167,-995],[-167,-1027]],
    hotel:[[-274,-553],[-274,-594],[-282,-594]],
    plaza:[[-256,-806],[-286,-806],[-286,-897],[-343,-897],[-343,-853]],
    beiguan:[[-311,216],[-240,218],[-145,220.7]]
  };
  // Include the museum forecourt on the way to the actual stone-post walk.
  if(task==='river'){
    const axis=routes.axis.slice(0,routes.axis.findIndex(([x])=>x===-666)+1);
    const turn=axis.findIndex(([,z])=>z===-1902);
    axis.splice(turn+1,0,...routes.museum.slice(1),...routes.museum.slice().reverse().slice(1));
    return walkRenmin(next,axis.concat(routes.quay.slice(1)));
  }
  if(routes[task])return walkRenmin(next,routes[task]);
  const north=task==='north';
  const car=window.__ZHUCHENG_VEHICLE__, t=window.__ZHUCHENG_TERRAIN__;
  const dir=north?-1:1, start=north?501:-2660, goal=north?-2660:501;
  const line=z=>hepingX(z,north);
  const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
  car.teleport(line(start),start,Math.atan2(line(start)-line(start+dir),-dir));
  for(let i=0;i<20;i++)await next();
  let s=car.getState(),frames=0,drift=0,rise=0,gap=0,progress=0,turn=0,aim=0;
  function steer(sign) {
    if(turn!==sign) {
      if(turn)key(turn>0?'KeyA':'KeyD',false);
      if(sign)key(sign>0?'KeyA':'KeyD',true);
      turn=sign;
    }
  }
  try {
    while((goal-s.z)*dir>0) {
      car.setCruiseSpeedKmh(39);
      const prev=s;
      await next();s=car.getState();
      const dx=s.x-prev.x, dz=s.z-prev.z;
      if(Math.abs(dz)>.02) {
        const look=13;
        aim=-dir*(s.x+look*dx/Math.abs(dz)-line(s.z+dir*look));
        steer(Math.abs(aim)<.44?0:Math.sign(aim));
      }
      drift=Math.max(drift,Math.abs(s.x-line(s.z)));
      gap=Math.max(gap,Math.abs(s.y-t.getHeight(s.x,s.z)));
      rise=Math.max(rise,Math.abs(s.y-prev.y));
      progress+=dz*dir;
      if(++frames>24000||s.inWater||rise>.4||gap>1.28||drift>4.6||Math.hypot(dx,dz)>1.2||dz*dir<-.03)
        throw Error(JSON.stringify({north,frames,drift,gap,rise,progress,aim,turn,s}));
    }
    return {north,frames,progress,drift,rise,gap,x:s.x,z:s.z};
  } finally {steer(0);car.setCruiseSpeedKmh(0)}
}
