import * as T from 'three';
import { LightingSystem } from '../../world/lighting';
import { terrainField } from '../../world/terrain';
import { createWorldMaterials } from '../../world/materials';
import { buildChunkMesh } from '../../world/chunkBuilder';
import type { WorldManifest, LightingPreset, ChunkData } from '../../types/world';
import { createCityHall } from '../cityHall';
import * as street from './index';
import { stops,sampleRoute } from './route';

const el=(id:string)=>document.getElementById(id)!;
const canvas=el('world') as HTMLCanvasElement, track=el('track') as HTMLInputElement;
const params=new URLSearchParams(location.search);
async function data<T>(path:string):Promise<T> {
  const response=await fetch('/data/'+path);
  if (!response.ok) throw new Error(`地图读取失败：${path}`);
  return response.json();
}
async function start() {
  const [manifest,chunk,east]=await Promise.all([data<WorldManifest>('manifest.json'),data<ChunkData>('chunks/chunk_-1_0.json'),data<ChunkData>('chunks/chunk_0_0.json'),terrainField.load()]);
  terrainField.initWorldData(manifest);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,1,.10,5200);
  const lighting=new LightingSystem(scene,renderer),world=createWorldMaterials();
  // Draw sky first, behind distant ground, rather than competing with it in the depth buffer.
  lighting.skyMesh.renderOrder=-10;
  const anchor=manifest.anchors.find(a=>a.id==='city_hall')!;
  const mod=createCityHall(street), model=mod.build(anchor);
  model.position.y=terrainField.getHeight(anchor.x,anchor.z);
  const exclusions=[{x:anchor.x,z:anchor.z,radius:mod.excludeRadius},...street.streetMasks];
  chunk.roads.push(...east.roads.filter(r=>r.name==='人民东路' && r.pts.some(([x])=>x<80)));
  const block=buildChunkMesh(chunk,world,exclusions,manifest.minimap.waterPolys,manifest.minimap.roads,manifest.chunkSize,-1,0);
  scene.add(
    model,
    block.group,
    ...(terrainField.isLoaded() ? [terrainField.buildChunkTerrainMesh(0,0,manifest.chunkSize,world.ground)] : []),
    terrainField.buildTerrainMesh(manifest.boundsLocal,world.ground),
  );
  const sun=lighting.sunLight;
  Object.assign(sun.shadow.camera,{left:-51,right:51,top:51,bottom:-51});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.027;sun.shadow.bias=-.000055;
  const presets:LightingPreset[]=['sunny','dusk','night'];
  let hour=0;
  function apply() {
    const preset=presets[hour],cfg=lighting.applyPreset(preset);
    world.updateLighting(cfg,preset,lighting.getSunDirection());mod.onLightingChange?.(model,preset);
    if(scene.fog instanceof T.Fog) {scene.fog.near=44;scene.fog.far=196;}
    if(!hour){sun.intensity=3.22;lighting.hemiLight.intensity=1.57;renderer.toneMappingExposure=1.08;}
    el('hour').textContent=['午后','黄昏','夜晚'][hour];
    (el('enter') as HTMLAnchorElement).href=`/?street=renmin&anchor=city_hall&view=walk_fp&lighting=${preset}`;
  }
  apply(); el('hour').onclick=()=>{hour=(hour+1)%3;apply()};
  const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};
  resize();addEventListener('resize',resize);
  let time=T.MathUtils.clamp(Number(params.get('t')??34)||0,0,59.7), playing=false, air=false;
  let turn=0, tilt=0, lastX=0,lastY=0;
  const toggle=(v:boolean)=>{playing=v;el('play').textContent=playing?'Ⅱ 暂停':'▶ 路游'};
  function overhead(v:boolean) {air=v;turn=tilt=0;el('air').setAttribute('aria-pressed',String(v));el('air').textContent=v?'街面':'俯瞰'}
  function seek(t:number){toggle(false);overhead(false);time=t;}
  function play(){if(!playing){if(time>=59.69)time=0;overhead(false)}toggle(!playing)}
  el('play').onclick=play;el('air').onclick=()=>{toggle(false);overhead(!air)};
  track.oninput=()=>seek(+track.value);
  const buttons=stops.map(([t,label])=>{
    const b=document.createElement('button');b.textContent=label;b.onclick=()=>seek(t);el('stops').append(b);return b;
  });
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);lastX=e.clientX;lastY=e.clientY;};
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    turn+=(e.clientX-lastX)*.005;tilt=T.MathUtils.clamp(tilt+(e.clientY-lastY)*.004,-1.16,1.16);
    lastX=e.clientX;lastY=e.clientY;
  };
  const keys=new Set<string>();
  addEventListener('keydown',e=>{
    if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)play()}
    if(e.code==='KeyH'&&!e.repeat)el('hud').hidden=!el('hud').hidden;
    if(e.code==='KeyW'||e.code==='KeyS'){keys.add(e.code);toggle(false)}
    if(e.code==='Escape')seek(time);
  });
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  let last=performance.now(),sample=last,frames=0;
  function render(now:number){
    const dt=Math.min(.1,(now-last)/1000);last=now;
    time=T.MathUtils.clamp(time+dt*((playing?1:0)+(Number(keys.has('KeyW'))-Number(keys.has('KeyS')))*2.7),0,59.7);
    if(time>=59.7&&playing)toggle(false);
    const p=sampleRoute(time),y=terrainField.getHeight(p.x,p.z);
    if(air){
      const pitch=T.MathUtils.clamp(.75+tilt,.16,1.52),a=.42+turn;
      camera.position.set(-113+83*Math.sin(a)*Math.cos(pitch),y+83*Math.sin(pitch),526+83*Math.cos(a)*Math.cos(pitch));
      camera.lookAt(-113,y,526);
    }else{
      camera.position.set(p.x,y+1.63+.17*T.MathUtils.smoothstep(1.3*(time-10),0,3),p.z);
      const a=p.yaw+turn;
      camera.lookAt(p.x-Math.cos(a),camera.position.y+Math.tan(p.pitch+tilt),p.z+Math.sin(a));
    }
    lighting.followTarget(air?-113:p.x,air?526:p.z);
    if(!hour)sun.position.copy(sun.target.position).add(new T.Vector3(-177,250,158));
    lighting.updateTime(now/1000);mod.updateTime?.(model,now/1000);world.updateTime(now/1000);
    const active=stops.reduce((best,[t],i)=>Math.abs(t-time)<Math.abs(stops[best][0]-time)?i:best,0);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!air&&i===active)));
    track.value=String(time);el('clock').textContent=`00:${time.toFixed(1).padStart(4,'0')} / 00:59.7`;
    el('place').textContent=air?'人民东路 × 府前街':`西行约 ${Math.round(-65-p.x)} 米`;
    renderer.render(scene,camera);
    frames++;
    if(now-sample>950){
      const info=renderer.info.render;
      el('stats').textContent=`${Math.round(frames*1000/(now-sample))} FPS · ${info.calls} calls · ${(info.triangles/1000).toFixed(0)}k △`;
      frames=0;sample=now;
    }
    requestAnimationFrame(render);
  }
  el('info').hidden=true;el('hud').hidden=params.has('clean');requestAnimationFrame(render);
}
start().catch(e=>{el('info').textContent=String(e);console.error(e)});
