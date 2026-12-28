// Offline separating-axis check of the actual vehicle footprints used in game.
// Faces split into short adjoining proxies may touch but never interpenetrate.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const bundle=await build({
  entryPoints:['src/landmarks/renmin/north.ts'],platform:'node',format:'cjs',
  packages:'external',bundle:true,write:false
});
const mod={};
new Function('module','require',bundle.outputFiles[0].text)(mod,require);
const {northBoxes,northMasks}=mod.exports;
function overlap([x,z,w,d,,t],[p,q,l,h,,r]){
  if(Math.abs(x-p)+Math.abs(z-q)>w+d+l+h)return false;
  const span=(w,d,t)=>Math.abs(w*Math.cos(t))+Math.abs(d*Math.sin(t));
  return [t,r,t+Math.PI/2,r+Math.PI/2].every(u=>
    2*Math.abs((x-p)*Math.cos(u)-(z-q)*Math.sin(u))<span(w,d,t-u)+span(l,h,r-u)-.001);
}
const conflicts=[];
for(const [i,box] of northBoxes.entries()){
  for(const other of northBoxes.slice(i+1))if(overlap(box,other))conflicts.push({box,other});
}
for(const n of [-6,-5,-4,-3,-2,-1,0]){
  const chunk=require('../public/data/chunks/chunk_-1_'+n+'.json');
  for(const {cx,cz,pts} of chunk.buildingPolys){
    if(northMasks.some(({x,z,radius})=>Math.hypot(x-cx,z-cz)<radius))continue;
    const [[x,X],[z,Z]]=[0,1].map(j=>[Math.min(...pts.map(a=>a[j])),Math.max(...pts.map(a=>a[j]))]);
    for(const box of northBoxes)if(overlap(box,[(X+x)/2,(Z+z)/2,X-x,Z-z,0,0]))conflicts.push({box,cx,cz});
  }
  if(n>-2)continue;
  for(const {pts,name,width} of chunk.roads){
    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],[p,q]=pts[i];
      const road=[(x+p)/2,(z+q)/2,Math.hypot(p-x,q-z),width,0,Math.atan2(z-q,p-x)];
      for(const box of northBoxes)if(box[1]<-1400&&overlap(box,road))conflicts.push({box,name,road});
    }
  }
}
assert(northBoxes.length>0);
assert.deepEqual(conflicts,[]);
console.log('OK',northBoxes.length,'Heping building proxies, unmasked GIS bounds and northern road ribbons');
