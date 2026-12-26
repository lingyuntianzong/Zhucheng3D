// Headless geometry checks, no renderer or DOM. Run from the repository root.
import { build } from 'vite';
import assert from 'node:assert/strict';
import { Vector3, Box3 } from 'three';
const result = await build({configFile:false, logLevel:'error',build:{
  write:false, lib:{entry:'src/player/characterModel.ts',formats:['es']}, minify:false,
}});
const {CharacterModel} = await import('data:text/javascript;base64,'+Buffer.from(result[0].output[0].code).toString('base64'));
const model = new CharacterModel();
const state = {grounded:true, locomotion:'idle', speedMs:0, vx:0, vy:0, vz:0};
const vertex = new Vector3();
function measure() {
  const bounds = new Box3();
  let feet=Infinity, meshes=0, triangles=0;
  model.root.updateMatrixWorld(true);
  model.root.traverseVisible(m=>{
    if(!m.isMesh)return;
    // expandByObject would include hidden descendants such as the mortarboard.
    const pos=m.geometry.attributes.position;
    meshes++;
    triangles+=(m.geometry.index?.count ?? pos.count)/3;
    for(let i=0;i<pos.count;i++) {
      vertex.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
      bounds.expandByPoint(vertex);
      if(m.name==='walker_shoe')feet=Math.min(feet,vertex.y);
    }
  });
  const height=bounds.max.y-bounds.min.y;
  assert(Number.isFinite(height));
  return {height,feet,meshes,triangles};
}
for(const style of ['off','worn','floating']) {
  model.setCapStyle(style);
  for(let i=0;i<90;i++)model.update(1/60,state,0);
  const m=measure();
  console.log(style,m);
  assert(Math.abs(m.feet)<.001);
  assert(Math.abs(m.height-({off:1.70,worn:1.734,floating:1.803})[style])<(style==='floating'?.01:.001));
}
model.setCapStyle('off');
for(const locomotion of ['walk','run','jump','fall','climb','mantle','swim_idle','swim_move','dive','idle']) {
  const speedMs=locomotion==='walk'?2.15:locomotion==='run'?5.8:0;
  let min=Infinity,max=-Infinity;
  for(let i=0;i<180;i++) {
    model.update(1/60,{...state,speedMs,vz:-speedMs,locomotion,grounded:['walk','run','idle'].includes(locomotion)},0);
    const {feet}=measure();
    if(i>60){min=Math.min(min,feet);max=Math.max(max,feet);}
  }
  console.log(locomotion,min.toFixed(4),max.toFixed(4));
  if(['idle','walk','run'].includes(locomotion)) {
    assert(Math.abs(min)<.001);
    assert(max<(locomotion==='run'?.12:.001));
  }
}
model.setFirstPerson(true);
assert.equal(measure().meshes,2);
model.dispose();
