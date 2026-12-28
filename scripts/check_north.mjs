// Main city, view=follow. Start once; heading corrections are real key inputs.
// Speed governor matches drive_fuqi, and does not set positions or heading.
import {hepingX} from '../src/world/hepingRoad.ts';
import {walkRenmin} from './walk_renmin_axis.mjs';

export async function checkNorth(next,task){
  const routes={
    axis:[501,465,360,263,224,130,0,-169,-260,-331,-341,-415,-550,-630,-761,-885,-927,-942,-997,-1100,-1200,-1300,-1382,-1400,-1432,-1578,-1745,-1821,-1902,-2025,-2140,-2182].map(z=>[hepingX(z)+10.4,z])
      .concat([[-446,-2215],[-653,-2569],[-666,-2597],[-626,-2624],[-611,-2639],[-592,-2673],[-581,-2703],[-579,-2776],[-567,-2831],[-542,-2892],[-514,-2946],[-490,-3014],[-478,-3052]]),
    quay:[[-666,-2597],[-622,-2632],[-606,-2607],[-586,-2594],[-505,-2637],[-450,-2698],[-416,-2759],[-402,-2806],[-397,-2862],[-403,-2933],[-404,-2979],[-396,-3016],[-381,-3049],[-365,-3082]],
    ring:[[-666,-2597],...[-2604,-2677,-2783,-2814,-2858,-2918,-3004,-3200,-3327,-3338,-3572,-3586,-3604].map(z=>[hepingX(z)+8,z])],
    tech:[...[-3604,-3850,-4080,-4358,-4372,-4560,-4790,-4802].map(z=>[hepingX(z)+8,z]),[-320,-4801],[-315,-4798],[-304,-4783],[-291,-4783]],
    bend:[[-365,-3082],[-341,-3118],[-319,-3154],[-319,-3231],[-334,-3290],[-333,-3384],[-330,-3430],[-330,-3526]],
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
    return walkRenmin(next,axis.concat(routes.quay.slice(1),routes.bend.slice(1)));
  }
  if(task==='campus'){
    const turn=routes.axis.findIndex(([x])=>x===-666);
    return walkRenmin(next,routes.axis.slice(0,turn).concat(routes.ring,routes.tech.slice(1)));
  }
  if(routes[task])return walkRenmin(next,routes[task]);
  const park=task==='parkDrive';
  if(!park&&task!=='north'&&task!=='south')throw Error('Unknown route '+task);
  const north=task!=='south';
  const car=window.__ZHUCHENG_VEHICLE__, t=window.__ZHUCHENG_TERRAIN__;
  const dir=north?-1:1, start=north?501:-4814, goal=park?-3332:north?-4814:501;
  // Take the right turn off the bridge at the actual Weihe Left Road node.
  // Sample the same carriageway the renderer loads, not the pedestrian path.
  const bank=[];
  if(park)for(const n of [-3,-4]){
    const {roads}=await (await fetch('/data/chunks/chunk_-1_'+n+'.json')).json();
    for(const road of roads)if(road.name==='潍河左路')
      bank.push(...road.pts.filter(([x,z])=>z<=-2603.5&&z>=-3354&&x<-400));
  }
  bank.sort((a,b)=>b[1]-a[1]);
  function line(z){
    if(!park||z>=-2603.5)return hepingX(z,north);
    const i=bank.findIndex(p=>p[1]<=z);
    if(i<1)throw Error('Missing bank road at '+z);
    const [a,b]=bank[i-1],[c,d]=bank[i];
    return a+(c-a)*(z-b)/(d-b);
  }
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
      const corner=park&&Math.abs(s.z+2603.5)<22;
      car.setCruiseSpeedKmh(corner?16:39);
      const prev=s;
      await next();s=car.getState();
      const dx=s.x-prev.x, dz=s.z-prev.z;
      if(Math.abs(dz)>.02) {
        const look=corner?5.7:13;
        aim=-dir*(s.x+look*dx/Math.abs(dz)-line(s.z+dir*look));
        steer(Math.abs(aim)<(corner?.18:.44)?0:Math.sign(aim));
      }
      drift=Math.max(drift,Math.abs(s.x-line(s.z)));
      gap=Math.max(gap,Math.abs(s.y-t.getHeight(s.x,s.z)));
      rise=Math.max(rise,Math.abs(s.y-prev.y));
      progress+=dz*dir;
      if(++frames>30000||s.inWater||rise>.4||gap>1.28||drift>4.6||Math.hypot(dx,dz)>1.2||dz*dir<-.03)
        throw Error(JSON.stringify({north,frames,drift,gap,rise,progress,aim,turn,s}));
    }
    return {park,north,frames,progress,drift,rise,gap,x:s.x,z:s.z};
  } finally {steer(0);car.setCruiseSpeedKmh(0)}
}
