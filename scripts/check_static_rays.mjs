// node --experimental-strip-types scripts/check_static_rays.mjs
import { intersectStatic } from '../src/player/staticRaycast.ts';
import * as T from 'three';
import assert from 'node:assert/strict';
const rays = new T.Raycaster();
let n=0, contacts=0;
for (const g of [new T.PlaneGeometry(75,62,48,49), new T.BoxGeometry(38,17,12,15,14,13)]) {
  const mesh = new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  mesh.position.set(-944.72,4.28,485.54);
  mesh.rotation.set(-1.51,.039,1.144);
  mesh.scale.set(1.053,1.06,.68);
  mesh.updateMatrixWorld();
  for(let i=0;i<1600;i++) {
    const origin = mesh.position.clone().add(new T.Vector3(35*Math.sin(i),12,30*Math.cos(i*3.2)));
    rays.set(origin, new T.Vector3(Math.sin(i*4)*.18,-1,Math.cos(i*.75)*.42).normalize());
    rays.far=i%3===0?5:40;
    const full=rays.intersectObject(mesh,false), fast=[];
    intersectStatic(rays,mesh,fast);
    const hits=a=>a.map(h=>[h.faceIndex,h.distance,h.face.normal.toArray()]);
    assert.deepEqual(hits(fast),hits(full));
    assert.deepEqual(g.drawRange,{start:0,count:Infinity});
    n++; contacts+=full.length;
  }
}
assert(contacts>500);
console.log({n,contacts});
