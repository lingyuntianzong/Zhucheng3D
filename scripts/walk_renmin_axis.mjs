// Run in the main city in walk_fp. One start, no teleports between checkpoints.
const route = [
  [-66,517.25],[-94,516.65],[-160,515.55],[-191,514.95],[-267,514],[-330,513.3],
  [-341,512],[-351,512],[-379,512.5],[-383,507],[-402,507],[-450,508.5],
  [-456.4,507.02],[-466,505],[-566,505],[-580,510.6],[-602,511.1],[-660,510.9],
  [-706,510.4],[-745,510],[-765,510.1],[-850,509.65],[-884,509.7],[-898,511.75],
  [-925,511.4],[-1016,508.55],[-1103,505.9],[-1106,505.8],[-1144,503.18],[-1169,501.45],
];
export async function walkRenmin(next = () => new Promise(resolve=>requestAnimationFrame(resolve)), routePoints=route) {
  const p=window.__ZHUCHENG_PLAYER__, t=window.__ZHUCHENG_TERRAIN__;
  const [x,z]=routePoints[0];
  p.setSimulatedInput(null);
  p.teleportFoot(x,t.getHeight(x,z)+.18,z,Math.PI/2);
  p.setPerspective('first');
  const checkpoints=[];
  let distance=0, rise=0, stuck=0, frames=0, offGround=0;
  try {
    for(let i=0;i<15;i++) await next();
    let s=p.getState();
    p.setSimulatedInput({forward:true,sprint:true});
    for(const [tx,tz] of routePoints.slice(1)) {
      while(Math.hypot(s.x-tx,s.z-tz)>.36) {
        p.setLookAngles(Math.atan2(s.x-tx,s.z-tz),-.035);
        await next();
        const prev=s; s=p.getState();
        const step=Math.hypot(s.x-prev.x,s.z-prev.z);
        stuck=step<.004?stuck+1:0;
        offGround=s.grounded?0:offGround+1;
        distance+=step;
        rise=Math.max(rise,Math.abs(s.y-prev.y));
        if(++frames>40000||stuck>30||step>.45||rise>.59||offGround>36||s.inWater||s.activeInteriorId)
          throw Error(JSON.stringify({tx,tz,x:s.x,y:s.y,z:s.z,step,frames,distance,rise,stuck,offGround}));
      }
      checkpoints.push([s.x,s.y,s.z].map(v=>+v.toFixed(2)));
    }
    return {distance,rise,frames,checkpoints,grounded:s.grounded};
  } finally { p.setSimulatedInput(null); }
}
