// Offline only. No GIS writers, network, real canvas, WebGL, browser or Vite server.
// node scripts/audit_buildings.mjs [--walk] [--write]   (--write refreshes the embedded ledger data)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import * as T from 'three';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => fs.readFileSync(root + name, 'utf8');
const manifest = JSON.parse(read('public/data/manifest.json'));
const sources = JSON.parse(read('src/world/buildingSources.json'));
// Load the TS application modules in memory with the renderer dependencies external.
const bundle = await build({
  stdin: {resolveDir:root, contents:`
    export { PlayerController } from './src/player/playerController';
    export { WorldCollisionEngine } from './src/player/worldCollision';
    export { WaterPhysicsMap } from './src/world/waterPhysics';
    export { WorldManager } from './src/world/worldManager';
    export { LANDMARK_MODULES } from './src/landmarks';
    export { terrainField } from './src/world/terrain';
    export { buildOrdinaryBlock, buildChunkMesh, isMasked } from './src/world/chunkBuilder';
    export * from './src/world/ordinaryBuildings';`},
  platform:'node', format:'cjs', packages:'external', bundle:true, write:false,
});
const mod = {};
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url));
const { LANDMARK_MODULES, terrainField, buildOrdinaryBlock, isMasked, legacyBuildings, footprintSource, boundaryKey } = mod.exports;
assert(!legacyBuildings('') && !legacyBuildings('?buildings=true') && legacyBuildings('?buildings=legacy'));
globalThis.window = {};
globalThis.fetch = async url => {
  assert.equal(url, '/data/elevation.json');
  return new Response(read('public/data/elevation.json'));
};
await terrainField.load();
assert(terrainField.isLoaded(), 'DEM required');
terrainField.initWorldData(manifest);
const masks = LANDMARK_MODULES.flatMap(mod => {
  const a = manifest.anchors.find(a => a.id === mod.id);
  if (!a) return [];
  return [{x:a.x,z:a.z,radius:mod.excludeRadius}, ...mod.exclusions ?? []].map(zone => ({...zone, id:a.id}));
});
const plain = new T.MeshLambertMaterial();
const materials = new Proxy({}, {get: () => plain}); // no canvas, actual meshes and buffers
const round = (n, places=3) => Number(n.toFixed(places));
const profiles={ribbon:0,standard:0,civic:0};
let batchCount = 0, nearBays = 0, clearShellAxes = 0, trimPieces = 0, trimBatches = 0;
// Geometric check of the actual cut in the lobby shell, not full-world pathfinding.
function checkAxis(group, [x,y,z,yaw], id) {
  const shell = group.getObjectByName('street_ground_floors');
  const out = new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const origin = new T.Vector3(x,y+1.6,z).addScaledVector(out,.45);
  const ray = new T.Raycaster(origin, out.clone().negate(), 0, 3.6);
  assert(!ray.intersectObject(shell, false).length, `shell blocked at ${id}`);
  ray.ray.origin.addScaledVector(out,-2.45);
  ray.ray.direction.set(0,-1,0);
  assert(Math.abs(ray.intersectObject(shell, false)[0]?.point.y - y) < .002, `no slab at ${id}`);
  clearShellAxes++;
}
// Optional full controller pass, separate from the cheap axis checks. Only the
// matching streamed chunks, not global landmarks, traffic or the render loop.
// Sign drawing and particle effects are no-ops; physical meshes are built normally.
const { WorldCollisionEngine, WaterPhysicsMap, PlayerController, WorldManager }=mod.exports;
const walkMode=process.argv.includes('--walk');
const walked={passed:0,frames:0,maxRise:0,maxStep:0,failed:[]};
const chunks=new Map(manifest.chunks.map(e=>[`${e.gx}_${e.gz}`,e]));
const cache=new Map();
if(walkMode) globalThis.document={createElement:tag=>{
  assert.equal(tag,'canvas');
  return {getContext:()=>new Proxy({},{get:()=>()=>{}})};
}};
function checkWalking(block,gx,gz,doors) {
  const root=new T.Group(),loadedChunks=new Map();
  // Include the adjoining tile when the test corridor approaches a seam.
  const needed=new Set([`${gx}_${gz}`]);
  for(const [x,,z] of doors.values()) for(const dx of [-12,12]) for(const dz of [-12,12]) {
    needed.add(`${Math.floor((x+dx)/manifest.chunkSize)}_${Math.floor((z+dz)/manifest.chunkSize)}`);
  }
  for(const key of needed) {
    const e=chunks.get(key);
    if(!e)continue;
    if(!cache.has(key)) {
      const tiers=new Proxy({},{get:()=>plain});
      const mats=new Proxy({roads:tiers,intersections:tiers},{get:(o,k)=>o[k]??plain});
      const data=JSON.parse(read('public/data/'+e.file));
      cache.set(key,mod.exports.buildChunkMesh(data,mats,masks,manifest.minimap.waterPolys,
        manifest.minimap.roads,manifest.chunkSize,e.gx,e.gz));
    }
    const built=cache.get(key);
    root.add(built.group);
    loadedChunks.set(key,built);
  }
  for (const [key,old] of cache) if(!needed.has(key)) {old.dispose();cache.delete(key);}
  const world=Object.assign(Object.create(WorldManager.prototype),{manifest, root, loadedChunks,chunkRevision:1});
  const collision=new WorldCollisionEngine(world,new T.Group());
  const water=new WaterPhysicsMap(manifest,world.isPointOnLoadedRoad.bind(world));
  const effects=new Proxy({}, {get:()=>()=>{}});
  const person=new PlayerController(collision,water,manifest.boundsLocal,effects);
  for(const [i,b] of block.filteredPolys.entries()) {
    const d=doors.get(block.colliderBoxes[i]);
    if(!d)continue;
    const [x,y,z,yaw,stairs]=d, sin=Math.sin(yaw),cos=Math.cos(yaw);
    const start=Math.max(1.85,1.25+.34*(stairs-1));
    const depth=s=>(x-s.x)*sin+(z-s.z)*cos;
    collision.invalidateCache();
    person.teleport(x+start*sin,y+.04,z+start*cos,yaw);
    let s=person.getStateSnapshot();
    const step=(forward,angle)=>{
      const prev=s;
      s=person.step(1/30,{forward},angle,'first');
      walked.frames++;
      const rise=Math.abs(s.y-prev.y), move=Math.hypot(s.x-prev.x,s.z-prev.z);
      if(s.inWater || move>.42 || rise>.58) throw Error(`step ${move} rise ${rise} water ${s.inWater}`);
      if(forward){walked.maxRise=Math.max(walked.maxRise,rise);walked.maxStep=Math.max(walked.maxStep,move);}
    };
    try {
      for(let j=0;j<18;j++)step(false,yaw);
      assert(s.grounded && depth(s)<0,'bad start');
      for(const back of [false,true]) {
        const angle=yaw+(back?Math.PI:0);
        for(let j=0;j<160 && (back?depth(s)>-1.2:depth(s)<3.1);j++)step(true,angle);
        for(let j=0;j<8;j++)step(false,angle);
        assert(s.grounded && (back?depth(s)<=-1.2:depth(s)>=3.1 && Math.abs(s.y-y)<.05),back?'exit':'entry');
      }
      walked.passed++;
    } catch(e) { walked.failed.push({id:footprintSource(b).osm,reason:e.message,depth:round(depth(s)),y:round(s.y),d}); }
  }
}
let courtCount=0, courtBuildings=0;
function checkCourts(group,b,courts) {
  const walls=group.getObjectByName('osm_upper_walls'), roofs=group.getObjectByName('osm_flat_roofs');
  const area=ring=>T.ShapeUtils.area(ring.map(([x,z])=>new T.Vector2(x,z)));
  const [outer,...holes]=[b.pts,...courts].map(area);
  assert(outer<0 && holes.every(a=>a>0));
  const g=roofs.geometry, pos=g.attributes.position, index=g.index;
  const vertices=[b.pts,...courts].flat();
  const keys=new Set(vertices.map(([x,z])=>`${Math.fround(x)},${Math.fround(z)}`));
  const matches=new Set();
  for(let i=0;i<pos.count;i++) if(keys.has(`${pos.getX(i)},${pos.getZ(i)}`)) matches.add(i);
  let surface=0;
  for(let i=0;i<index.count;i+=3) {
    const tri=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    if(tri.every(n=>matches.has(n))) surface-=area(tri.map(n=>[pos.getX(n),pos.getZ(n)]));
  }
  assert(Math.abs(surface+outer+holes.reduce((a,b)=>a+b,0))<.15,`roof area mismatch ${surface} / ${outer} / ${holes}`);
  for(const loop of courts) {
    assert(loop.every(p=>p.length===2&&p.every(Number.isFinite)));
    const [x,z]=loop.reduce(([x,z],[u,v])=>[x+u/loop.length,z+v/loop.length],[0,0]);
    const ray=new T.Raycaster(new T.Vector3(x,terrainField.getHeight(x,z)+b.h+8,z),new T.Vector3(0,-1,0),0,b.h+12);
    assert.equal(ray.intersectObject(roofs,false).length,0,'roof over courtyard');
    ray.ray.origin.y=terrainField.getHeight(x,z)+1.6;
    ray.far=120;
    for (const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      ray.ray.direction.set(u,0,v);
      assert(ray.intersectObject(walls,false).length,'missing inward wall');
    }
    courtCount++;
  }
  courtBuildings++;
}
function checkShelter(group,b,block,owner) {
  assert.equal(b.pts.length,4);
  const mesh=group.getObjectByName('osm_bicycle_shelter');
  assert(mesh?.isInstancedMesh && !mesh.userData.nonCollidable);
  group.updateMatrixWorld(true);
  const columns=block.vehicleBoxes.filter(box=>!block.colliderBoxes.includes(box));
  assert(!block.vehicleBoxes.includes(owner) && columns.length===45);
  const ray=new T.Raycaster();
  // All car proxies must match real steel columns at eye level.
  for(const [x,z] of columns) {
    ray.set(new T.Vector3(x-1,terrainField.getHeight(x,z)+1.6,z),new T.Vector3(1,0,0));
    const hit=ray.intersectObject(mesh,false)[0];
    assert(hit && Math.abs(hit.distance-.91)<.01);
  }
  // Walkways between column lines: clear across both axes and roof above.
  for (const [u,v,dx,dz,len] of [[-17,3,1,0,34],[3,-30,0,1,60]]) {
    const origin=mesh.localToWorld(new T.Vector3(u,0,v));
    const direction=new T.Vector3(dx,0,dz).applyQuaternion(mesh.quaternion);
    origin.y=terrainField.getHeight(origin.x,origin.z)+1.7;
    ray.set(origin,direction);ray.far=len;
    assert.equal(ray.intersectObject(mesh,false).length,0);
    for(let i=3;i<len-2;i+=2) {
      const o=origin.clone().addScaledVector(direction,i);
      o.y=terrainField.getHeight(o.x,o.z);
      ray.set(o,new T.Vector3(0,1,0));
      const hit=ray.intersectObject(mesh,false)[0];
      assert(hit && hit.distance>2.3 && hit.distance<5,'shelter headroom');
    }
  }
}
function run(data, {gx,gz}, legacy) {
  const group = new T.Group(), owned = [], doors = new Map();
  const block = buildOrdinaryBlock(data, materials, masks, manifest.minimap.roads, manifest.chunkSize,
    gx, gz, group, owned, legacy, (b,d,y) => doors.set(b, [round(d.x), round(y), round(d.z), round(Math.atan2(-d.uz,d.ux),7), d.steps]));
  const {filteredPolys, filteredBuildings, colliderBoxes, footBuildings} = block;
  const retained = [...filteredPolys,...filteredBuildings];
  assert.equal(retained.length, colliderBoxes.length);
  const courts = new Set(legacy ? [] : colliderBoxes.filter((_,i)=>{
    const ref=footprintSource(retained[i]);
    return ref.courts?.length || ref.bikeShed;
  }));
  assert.deepEqual(footBuildings, colliderBoxes.filter(b => !doors.has(b) && !courts.has(b)));
  assert.equal(footBuildings.length + doors.size + courts.size, retained.length);
  const boxes = group.getObjectByName('legacy_building_boxes');
  assert.equal(boxes?.count ?? 0, filteredBuildings.length);
  if (!legacy) assert(!boxes && !filteredBuildings.length);
  if (!retained.length) assert.equal(group.children.length, 0, 'orphan mesh');
  const attrs = group.getObjectByName('osm_upper_walls')?.geometry.attributes;
  const uv = attrs?.uv;
  let vert = 0, expectedBays = 0, actualBays = 0;
  const result = new Map();
  for (const [i,b] of retained.entries()) {
    let bays = 0;
    if (!legacy) {
      const source=footprintSource(b);
      const sealed=!doors.has(colliderBoxes[i]);
      const ground=Math.max(...b.pts.map(([x,z])=>terrainField.getHeight(x,z)));
      if(source.courts) checkCourts(group,b,source.courts);
      if(source.bikeShed) checkShelter(group,b,block,colliderBoxes[i]);
      else for (const loop of [b.pts,...source.courts??[]]) for (const [j,[x,z]] of loop.entries()) {
        const [u,v] = loop[(j+1)%loop.length];
        if (Math.hypot(u-x,v-z) < .25) continue;
        const cols=Math.round(uv.getX(vert+2)*6), levels=Math.round(uv.getY(vert+2)*4);
        assert(Math.abs(attrs.position.getX(vert)-x)<.001 && Math.abs(attrs.position.getZ(vert)-z)<.001);
        if ((loop===b.pts && source.shared?.includes(j)) || (source.inner && !source.courts)) assert.equal(cols,0);
        if (cols && source.levels) assert.equal(levels,source.levels-1);
        bays += cols*levels;
        if (sealed && cols) {
          assert(Math.abs(attrs.position.getY(vert)-ground-3.31)<.001);
          assert.equal(attrs.position.getY(vert+6),attrs.position.getY(vert));
          for (let k=4;k<8;k++) assert(uv.getX(vert+k)===0 && uv.getY(vert+k)===0);
          vert+=4;
        }
        vert += 4;
      }
      expectedBays += bays;
    }
    const door = doors.get(colliderBoxes[i]) ?? null;
    if (!legacy && door) checkAxis(group, door, `${gx}_${gz}: ${footprintSource(b).osm}`);
    let original=b;
    if(!legacy && !data.buildingPolys.includes(b)) {
      // Retain the packed ID for the ledger, but validate rendered rings and
      // require the replacement to partition the original footprint exactly.
      const src=footprintSource(b);
      assert(['w834854607','w1526298738'].includes(src.osm));
      original=data.buildingPolys.find(x=>footprintSource(x).osm===src.osm);
      assert(original && original.h===b.h && !result.has(original));
      const wing=src.osm==='w1526298738';
      assert.deepEqual(src.shared,wing?[3]:[1]);
      assert.deepEqual(b.pts,wing?original.pts:original.pts.filter((_,i)=>i!==2&&i!==3));
      const other=filteredPolys.find(x=>footprintSource(x).osm===(wing?'w834854607':'w1526298738'));
      assert(other);
      if(!wing) {
        assert.deepEqual(original.pts.slice(1,5),other.pts);
        assert.deepEqual([b.pts[1],b.pts[2]],[other.pts[0],other.pts[3]]);
      }
    }
    result.set(original, {bays, door});
  }
  if(!legacy) assert.equal(vert,uv?.count??0);
  group.traverse(o => {
    if (o.name === 'osm_edge_trim') {
      assert(!legacy && o.parent.isLOD && o.parent.userData.nonCollidable && !o.castShadow && !o.material.map);
      assert(o.instanceMatrix.array.every(Number.isFinite));
      const m=new T.Matrix4();
      for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);assert(m.determinant()>0);}
      trimPieces+=o.count;trimBatches++;
    }
    if (o.name !== 'osm_recessed_bays') return;
    assert(!legacy && o.parent.isLOD && o.parent.userData.nonCollidable && !o.castShadow && !o.material.map);
    assert(o.instanceMatrix.array.every(Number.isFinite));
    assert(o.geometry.index.count > 36, 'expected real reveals');
    assert(Object.hasOwn(profiles,o.userData.profile));
    profiles[o.userData.profile]+=o.count;
    batchCount++; actualBays += o.count;
  });
  assert.equal(actualBays, expectedBays);
  nearBays += actualBays;
  if(walkMode && !legacy && doors.size) checkWalking(block,gx,gz,doors);
  block.disposeBuildings();
  for (const g of owned) g.dispose();
  return result;
}

const rows = [];
for (const entry of manifest.chunks) {
  const data = JSON.parse(read('public/data/' + entry.file));
  const current = run(data, entry, false), old = run(data, entry, true);
  for (const field of ['buildingPolys','buildings']) for (const [i,b] of data[field].entries()) {
    const poly = field === 'buildingPolys';
    const ref = poly ? footprintSource(b) : sources.boxes[boundaryKey([...b.slice(0,4),b[5]])];
    if (poly) assert(ref, 'Unrecognized polygon, run building_sources.py against original cache');
    const x = poly ? b.cx : b[0], z = poly ? b.cz : b[1], h = poly ? b.h : b[4];
    if (ref?.levels) assert.equal(h, round(ref.levels*3.2+1.2,2));
    const mask = [...new Set(masks.filter(m => isMasked([m],x,z)).map(m=>m.id))].join('/');
    assert.equal(old.has(b), !mask);
    if (poly && !mask && !current.has(b)) assert(ref.construction || ref.osm.includes('/'));
    const state = mask ? '遮罩' : !poly ? '仅旧版' : ref.construction ? '工地' : !current.has(b) ? '重合' : ref.bikeShed ? '开放棚' : current.get(b).door ? '有首层' : '封闭';
    const key = `${entry.gx}_${entry.gz}/${poly?'P':'B'}${i}`;
    rows.push([key, x,z,h, poly?'外环':ref?'包围盒':'补全', ref?.osm ?? '', [ref?.type,ref?.use].filter(Boolean).join(' · '), ref?.levels ?? 0,
      ref?.inner ? 1 : 0, state, mask, current.get(b)?.door ?? null, current.get(b)?.bays ?? 0,
      !old.has(b)?0:old.get(b).door?2:1, poly ? b.pts : [b[2],b[3],b[5]], ...current.has(b) && ref?.courts ? [ref.courts] : []]);
  }
}
assert.equal(rows.length, manifest.stats.buildingsTotal);
assert.deepEqual(rows.filter(r=>r[9]==='开放棚').map(r=>r[5]),['w1559015236']);
assert.equal(rows.filter(r=>r[4]==='包围盒').length, Object.keys(sources.boxes).length);
const summary = {osmBase:sources.osmBase, origin:manifest.origin, gba:manifest.stats.buildingsGbaHeights,
  masks:masks.length, batchCount, nearBays, trimPieces, trimBatches, courtCount, courtBuildings, profiles};
console.log({...summary,clearShellAxes});
for (const kind of ['外环','包围盒','补全']) {
  const a = rows.filter(r => r[4]===kind);
  console.log(kind, {source:a.length, masked:a.filter(r=>r[10]).length, current:a.filter(r=>r[11]||r[9]==='封闭'||r[9]==='开放棚').length,
    open:a.filter(r=>r[11]).length, facade:a.filter(r=>r[12]).length, legacy:a.filter(r=>r[13]).length,
    legacyOpen:a.filter(r=>r[13]===2).length, levels:a.filter(r=>r[7]).length,
    retainedLevels:a.filter(r=>r[7]&&(r[11]||r[9]==='封闭'||r[9]==='开放棚')).length});
}
console.log('Sealed with geometric upper windows:',rows.filter(r=>r[9]==='封闭'&&r[12]).length);
console.log('Additional use tags:',rows.filter(r=>r[6].includes('=')&&(r[11]||r[9]==='封闭'||r[9]==='开放棚')).length);
if(walkMode){
  for(const built of cache.values()) built.dispose();
  console.log(JSON.stringify(walked));
  assert.equal(walked.passed,clearShellAxes);
}
const file = 'docs/ordinary-buildings.html';
const html = read(file).replaceAll('\r\n','\n');
const start = '<script type="application/json" id="ledger">';
const before = html.indexOf(start), after = html.indexOf('</script>', before);
assert(before >= 0 && after > before);
const payload = `[${JSON.stringify(summary)},[\n${rows.map(row=>JSON.stringify(row)).join(',\n')}\n]]`;
const fresh = html.slice(0,before+start.length) + payload.replaceAll('<','\\u003c') + html.slice(after);
if (process.argv.includes('--write')) fs.writeFileSync(root + file, fresh);
else assert(html===fresh, 'Ledger out of date; review inputs and run with --write');
console.log('OK:', rows.length, 'rows;', manifest.chunks.length, 'chunks in both modes');
