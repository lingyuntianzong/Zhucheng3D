// Offline only. No GIS writers, network, canvas, WebGL, browser or Vite server.
// node scripts/audit_buildings.mjs [--write]   (--write refreshes the embedded ledger data)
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
    export { LANDMARK_MODULES } from './src/landmarks';
    export { terrainField } from './src/world/terrain';
    export { buildOrdinaryBlock, isMasked } from './src/world/chunkBuilder';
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
let batchCount = 0, nearBays = 0, clearShellAxes = 0;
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
function run(data, {gx,gz}, legacy) {
  const group = new T.Group(), owned = [], doors = new Map();
  const block = buildOrdinaryBlock(data, materials, masks, manifest.minimap.roads, manifest.chunkSize,
    gx, gz, group, owned, legacy, (b,d,y) => doors.set(b, [round(d.x), round(y), round(d.z), round(Math.atan2(-d.uz,d.ux),7), d.steps]));
  const {filteredPolys, filteredBuildings, colliderBoxes, footBuildings} = block;
  const retained = [...filteredPolys,...filteredBuildings];
  assert.equal(retained.length, colliderBoxes.length);
  assert.deepEqual(footBuildings, colliderBoxes.filter(b => !doors.has(b)));
  assert.equal(footBuildings.length + doors.size, retained.length);
  const boxes = group.getObjectByName('legacy_building_boxes');
  assert.equal(boxes?.count ?? 0, filteredBuildings.length);
  if (!legacy) assert(!boxes && !filteredBuildings.length);
  if (!retained.length) assert.equal(group.children.length, 0, 'orphan mesh');
  const uv = group.getObjectByName('osm_upper_walls')?.geometry.attributes.uv;
  let vert = 0, expectedBays = 0, actualBays = 0;
  const result = new Map();
  for (const [i,b] of retained.entries()) {
    let bays = 0;
    if (!legacy) {
      for (const [j,[x,z]] of b.pts.entries()) {
        const [u,v] = b.pts[(j+1)%b.pts.length];
        if (Math.hypot(u-x,v-z) < .25) continue;
        bays += Math.round(uv.getX(vert+2)*6) * Math.round(uv.getY(vert+2)*4);
        vert += 4;
      }
      expectedBays += bays;
    }
    const door = doors.get(colliderBoxes[i]) ?? null;
    if (!legacy && door) checkAxis(group, door, `${gx}_${gz}: ${footprintSource(b).osm}`);
    result.set(b, {bays, door});
  }
  group.traverse(o => {
    if (o.name !== 'osm_recessed_bays') return;
    assert(!legacy && o.parent.isLOD && o.parent.userData.nonCollidable && !o.castShadow && !o.material.map);
    assert(o.instanceMatrix.array.every(Number.isFinite));
    assert(o.geometry.index.count > 36, 'expected real reveals');
    batchCount++; actualBays += o.count;
  });
  assert.equal(actualBays, expectedBays);
  nearBays += actualBays;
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
    const state = mask ? '遮罩' : !poly ? '仅旧版' : ref.construction ? '工地' : !current.has(b) ? '重合' : current.get(b).door ? '有首层' : '封闭';
    const key = `${entry.gx}_${entry.gz}/${poly?'P':'B'}${i}`;
    rows.push([key, x,z,h, poly?'外环':ref?'包围盒':'补全', ref?.osm ?? '', ref?.type ?? '', ref?.levels ?? 0,
      ref?.inner ? 1 : 0, state, mask, current.get(b)?.door ?? null, current.get(b)?.bays ?? 0,
      !old.has(b)?0:old.get(b).door?2:1, poly ? b.pts : [b[2],b[3],b[5]]]);
  }
}
assert.equal(rows.length, manifest.stats.buildingsTotal);
assert.equal(rows.filter(r=>r[4]==='包围盒').length, Object.keys(sources.boxes).length);
const summary = {osmBase:sources.osmBase, origin:manifest.origin, gba:manifest.stats.buildingsGbaHeights,
  masks:masks.length, batchCount, nearBays};
console.log({...summary,clearShellAxes});
for (const kind of ['外环','包围盒','补全']) {
  const a = rows.filter(r => r[4]===kind);
  console.log(kind, {source:a.length, masked:a.filter(r=>r[10]).length, current:a.filter(r=>r[11]||r[9]==='封闭').length,
    open:a.filter(r=>r[11]).length, facade:a.filter(r=>r[12]).length, legacy:a.filter(r=>r[13]).length,
    legacyOpen:a.filter(r=>r[13]===2).length, levels:a.filter(r=>r[7]).length,
    retainedLevels:a.filter(r=>r[7]&&(r[11]||r[9]==='封闭')).length});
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
