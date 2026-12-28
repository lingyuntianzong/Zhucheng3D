/** Run in the loaded main city. Only the starting point of each route is positioned. */
const next = () => new Promise(resolve => requestAnimationFrame(resolve));
const routes = {
  east: [[-944.9,483],[-945.16,513],[-944.4,569]],
  west: [[-1061.6,484],[-1062.45,497],[-1066.36,516.5],[-1067.28,547.5],[-1073,568]],
  riverEast: [[-954.75,484],[-956.13,498],[-960.69,545],[-961.95,558]],
  riverWest: [[-1047.13,484],[-1049.6,492.56],[-1056.57,545],[-1058.31,558]],
  upper: [[-914,511.42],[-926,511.38],[-1104,505.82]],
  westWalk: [[-1102,505.96],[-1144,503.18],[-1169,501.45]],
  southWalk: [[-1102,535.53],[-1144,532.64],[-1169,530.79]],
  rail: [[-978,509.68],[-978,505]],
  median: [[-705,526],[-705,531]],
};
export async function walkRoute(id, route=routes[id]) {
  const p = window.__ZHUCHENG_PLAYER__, t = window.__ZHUCHENG_TERRAIN__;
  const [[x,z],...points] = route;
  const lower = id === 'west' || id === 'east';
  const barrier = id === 'rail' || id === 'median';
  const base = lower ? t.getBankHeight : id.startsWith('river') ? t.getLandHeight : t.getHeight;
  const angle = (x,z,[a,b]) => Math.atan2(x-a,z-b);
  p.setSimulatedInput(null);
  p.teleportFoot(x,base(x,z)+(lower || id==='median' ? .04 : .18),z,angle(x,z,points[0]));
  p.setPerspective('first');
  for(let i=0;i<12;i++) await next();
  let s=p.getState(), frames=0, rise=0, error=0, stuck=0, distance=0;
  const stats = () => ({id,frames,rise,error,distance,x:s.x,y:s.y,z:s.z,grounded:s.grounded});
  try {
    p.setSimulatedInput({forward:true});
    for(const target of points) {
      while(Math.hypot(s.x-target[0],s.z-target[1])>.35) {
        p.setLookAngles(angle(s.x,s.z,target),-.04);
        await next();
        const prev=s; s=p.getState();
        const step=Math.hypot(s.x-prev.x,s.z-prev.z);
        distance+=step;
        rise=Math.max(rise,Math.abs(s.y-prev.y));
        error=Math.max(error,Math.abs(s.y-base(s.x,s.z)));
        if(++frames>24000 || s.inWater || step>.42 || rise>.58 || error>.48) throw Error(JSON.stringify(stats()));
        stuck=step<.005 ? stuck+1 : 0;
        if(stuck>24) {
          if(barrier && s.grounded && distance>.5 && distance<2.4) return stats();
          throw Error(`blocked ${JSON.stringify(stats())}`);
        }
      }
    }
    if(barrier || !s.grounded) throw Error(`missed barrier or ground ${JSON.stringify(stats())}`);
    return stats();
  } finally { p.setSimulatedInput(null); }
}

// Aim between the posts, from each carriageway. A thin crossbar alone
// missed the lower body probe while the asphalt chunk was streaming in.
export async function checkDividers() {
  const {medianZ}=await import('../src/world/renminRoad.ts');
  const results=[];
  for(const x of [-52.6,-158.3,-281,-433,-525,-705,-833,-1002.5,-1083.5,-1122.5,-1152.5]) {
    const z=x>-170 ? 532.12+(x+77)*(x<-77?.0114:.026) : medianZ(x);
    for(const side of [-1,1]) {
      const route=[[x,z+side*2.08],[x,z-side*2.08]];
      try {results.push({...await walkRoute('median',route),side});}
      catch(e) {results.push({x,z,side,failed:String(e)});}
    }
  }
  return results;
}
export async function checkFuqi(results=[]) {
  for(const id of Object.keys(routes)) {
    try { results.push(await walkRoute(id)); }
    catch(e) { results.push({id,failed:String(e)}); }
  }
  return results;
}
