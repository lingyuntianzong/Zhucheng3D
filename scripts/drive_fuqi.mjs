/** Browser regression, in the main city with ?view=follow. One initial pose per run.
 * Through runs maintain cruise speed; impact tests launch once and coast into the wall.
 * Do not run simultaneously with walk input tests. */
const next = () => new Promise(resolve => requestAnimationFrame(resolve));
const routes = {
  east: [-945.1,489,-Math.PI+.009,44,s=>s.z>=557],
  west: [-1064,495,Math.PI-.064,44,s=>s.z>=556],
  deck: [-914,519.4,Math.PI/2-.031,63,s=>s.x<=-1110],
};

export async function driveThrough(id) {
  const car=window.__ZHUCHENG_VEHICLE__, terrain=window.__ZHUCHENG_TERRAIN__;
  const [x,z,yaw,kmh,reached]=routes[id];
  const surface=id==='deck'?terrain.getHeight:terrain.getBankHeight;
  car.teleport(x,z,yaw);
  for(let i=0;i<25;i++) await next();
  let s=car.getState(), frames=0, rise=0, gap=0;
  const stats=()=>({id,frames,rise,gap,x:s.x,z:s.z,y:s.y,speed:s.speedKmh,inWater:s.inWater});
  try {
    while(!reached(s)) {
      car.setCruiseSpeedKmh(kmh);
      await next();
      const prev=s; s=car.getState();
      rise=Math.max(rise,Math.abs(prev.y-s.y));
      gap=Math.max(gap,Math.abs(s.y-surface(s.x,s.z)));
      if(++frames>5000 || rise>.35 || gap>1.25 || s.inWater || Math.hypot(s.x-prev.x,s.z-prev.z)>1.2)
        throw Error(`lost road ${JSON.stringify(stats())}`);
    }
    return stats();
  } finally { car.setCruiseSpeedKmh(0); }
}

// On the recessed northern approaches, before the bridge can obscure the test.
// The wall inner edge is 4.835 m from centre, and the chassis nose is 2.2 m long.
export async function testBankWall(bank,side) {
  const car=window.__ZHUCHENG_VEHICLE__, terrain=window.__ZHUCHENG_TERRAIN__;
  const [x,z]=bank==='east'?[-944.94,497]:[-1062.32,495];
  car.teleport(x,z,-side*Math.PI/2);
  for(let i=0;i<32;i++) await next();
  let s=car.getState(), travel=0, frames=0;
  const stats=()=>({bank,side,travel,frames,x:s.x,y:s.y,z:s.z,speed:s.speedKmh});
  if(Math.abs(s.y-terrain.getBankHeight(x,z))>1.15) throw Error(`wrong level ${JSON.stringify(stats())}`);
  car.setCruiseSpeedKmh(27);
  try {
    while(++frames<=240) {
      await next(); s=car.getState();
      travel=Math.max(travel,side*(s.x-x));
      if(travel>3.2 || s.inWater || Math.abs(s.y-terrain.getBankHeight(s.x,s.z))>1.4) break;
      if(travel>2.2 && Math.abs(s.speedKmh)<3) return stats();
    }
    throw Error(`missed bank wall ${JSON.stringify(stats())}`);
  } finally { car.setCruiseSpeedKmh(0); }
}

export async function checkDrive(results=[]) {
  for(const bank of ['east','west']) for(const side of [-1,1]) {
    try { results.push(await testBankWall(bank,side)); }
    catch(e) { results.push({bank,side,failed:String(e)}); }
  }
  for(const id of Object.keys(routes)) {
    try { results.push(await driveThrough(id)); }
    catch(e) { results.push({id,failed:String(e)}); }
  }
  return results;
}
