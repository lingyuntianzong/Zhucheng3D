import {hepingX} from '../../world/hepingRoad';
import type { WorldManifest } from '../../types/world';
import { laneZ } from '../../world/renminRoad';

// Only in the optional street link. Keep the original landmarks and their
// normal spawns untouched. Foot views include the courtyards and south alley.
const northStops=[
  {id:'yards',x:-277,z:-1460,yaw:-1.36},
  {id:'estate',x:-312,z:-1699,yaw:1.26},
  {id:'museum',x:-482,z:-1855,yaw:.126},
  {id:'portico',x:-506,z:-2041,yaw:-3.02},
  {id:'arch',x:-466,z:-2248,yaw:.53},
  {id:'leftbank',x:-625,z:-2625,yaw:-.88},
  {id:'shore',x:-411,z:-2922,yaw:-1.44},
  {id:'sail',x:-373,z:-3052,yaw:-1.98},
  {id:'round',x:-301,z:-3180,yaw:.27},
  {id:'siping',x:-732,z:-2775,yaw:.55},
  {id:'hongxing',x:-671,z:-3303,yaw:.89},
  {id:'ring',x:-624,z:-3530,yaw:.48},
  {id:'fleet',x:-546,z:-3917,yaw:-1.12},
  {id:'shundu',x:-462,z:-4328,yaw:-.55},
  {id:'techwest',x:-353,z:-4801,yaw:-1.58},
  {id:'techgate',x:-173,z:-4814,yaw:-1.48},
  {id:'north',x:-345,z:501,yaw:-.096},
  {id:'beiguan',x:-311,z:216,yaw:-1.52},
  {id:'fanrong',x:-269,z:-308,yaw:.76},
  {id:'huayang',x:-276,z:-570,yaw:.42},
  {id:'liqun',x:-268,z:-784,yaw:.78},
  {id:'plaza',x:-363,z:-901,yaw:-2.93},
  {id:'grove',x:-215,z:-995,yaw:-1.57},
  {id:'hutong',x:-291,z:-1227,yaw:1.42},
  {id:'tiles',x:-265,z:-1370,yaw:3.0},
  {id:'mizhou',x:-251,z:-911,yaw:2.36},
].map(s=>({...s,anchor:'heping_street'}));
const stops = [
  ...northStops,
  {id:'east',anchor:'city_hall',x:-12,z:517,yaw:-1.53},
  {id:'fudong',anchor:'city_hall',x:122,z:525,yaw:0},
  {id:'court',anchor:'city_hall',x:112,z:465,yaw:-1.06},
  {id:'bank',anchor:'city_hall',x:182,z:523,yaw:-.75},
  {id:'alley',anchor:'city_hall',x:254,z:568,yaw:3.1},
  {id:'dongguan',anchor:'city_hall',x:376,z:532,yaw:-1.11},
  {id:'dahua',anchor:'fanhua_middle_school',x:427,z:529,yaw:-.82},
  {id:'dongcheng',anchor:'fanhua_middle_school',x:658,z:543,yaw:-1.39},
  {id:'heping',anchor:'heping_street',x:-348,z:514,yaw:1.25},
  {id:'haoxianglai',anchor:'heping_street',x:-408,z:507,yaw:1.31},
  {id:'shunbang',anchor:'heping_street',x:-480,z:504.7,yaw:1.42},
  {id:'xiguan',anchor:'heping_street',x:-565,z:504,yaw:1.71},
  {id:'shops',anchor:'heping_street',x:-716,z:508,yaw:1.19},
  {id:'market',anchor:'daguanyuan',x:-799,z:510,yaw:1.33},
  {id:'landing',anchor:'daguanyuan',x:-1103,z:505.9,yaw:1.50},
  // 0010 00:07: align the foreground drum, west-bank tower and vanishing
  // point together. This is a visual resection, not a surveyed camera pose.
  {id:'bridge',anchor:'daguanyuan',x:-971.34,z:509.29,yaw:.115},
];

/**
 * Selects the corresponding demonstration carriageway for the opt-in `?street=renmin` URL.
 * Model selection is decoupled: `cityHallLandmark` already mounts Renmin East Road by default.
 */
export function installRenmin(manifest: WorldManifest, stopId?:string|null) {
  const anchor = manifest.anchors.find(a => a.id === 'city_hall');
  if (!anchor) throw new Error('找不到 city_hall 锚点');
  anchor.spawn = { x: -61, z: 524.6, yaw: Math.PI / 2, roadName: '人民东路' };
  const stop=stops.find(s=>s.id===stopId);
  if(!stop)return;
  const parent=manifest.anchors.find(a=>a.id===stop.anchor);
  if(!parent)return;
  if(northStops.includes(stop)){
    const z=stop.z;
    return {foot:stop,anchor:{...parent,spawn:{
      x:hepingX(z),z,yaw:Math.atan(hepingX(z)-hepingX(z-1)),roadName:z<-2206?'和平北街':'和平街',
    }}};
  }
  const x=stop.x;
  const east=x> -20;
  return {foot:stop, anchor:{...parent,spawn:{
    x,z:laneZ(x,!east),yaw:east?Math.atan2(-1,laneZ(x,false)-laneZ(x+1,false)):Math.atan2(1,laneZ(x)-laneZ(x-1)),
    roadName:x< -365?'人民西路':'人民东路',
  }}};
}
