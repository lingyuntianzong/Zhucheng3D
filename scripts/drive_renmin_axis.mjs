// Main city, view=follow. Start once; heading corrections are real key inputs.
// Speed governor matches drive_fuqi, and does not set positions or heading.
import { laneZ } from '../src/world/renminRoad.ts';

export async function driveRenmin(next=()=>new Promise(r=>requestAnimationFrame(r)),east=false, bounds=[-1175,-64]) {
  const car=window.__ZHUCHENG_VEHICLE__, t=window.__ZHUCHENG_TERRAIN__;
  const dir=east?1:-1, start=east?bounds[0]:bounds[1]+2, goal=east?bounds[1]:bounds[0];
  const line=x=>laneZ(x,!east);
  const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
  car.teleport(start,line(start),Math.atan2(-dir,line(start)-line(start+dir)));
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
    while((goal-s.x)*dir>0) {
      car.setCruiseSpeedKmh(39);
      const prev=s;
      await next();s=car.getState();
      const dx=s.x-prev.x, dz=s.z-prev.z;
      if(Math.abs(dx)>.02) {
        const look=13;
        aim=dir*(s.z+look*dz/Math.abs(dx)-line(s.x+dir*look));
        steer(Math.abs(aim)<.44?0:Math.sign(aim));
      }
      drift=Math.max(drift,Math.abs(s.z-line(s.x)));
      gap=Math.max(gap,Math.abs(s.y-t.getHeight(s.x,s.z)));
      rise=Math.max(rise,Math.abs(s.y-prev.y));
      progress+=dx*dir;
      if(++frames>20000||s.inWater||rise>.4||gap>1.28||drift>4.6||Math.hypot(dx,dz)>1.2||dx*dir<-.03)
        throw Error(JSON.stringify({east,frames,drift,gap,rise,progress,aim,turn,s}));
    }
    return {east,frames,progress,drift,rise,gap,x:s.x,z:s.z};
  } finally {steer(0);car.setCruiseSpeedKmh(0)}
}
