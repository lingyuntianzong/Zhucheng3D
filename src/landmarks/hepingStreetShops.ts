import { marketBacks, marketMasks } from './renmin/marketBacks';
import * as T from 'three';
import type { BuildingTuple } from '../types/world';
import { medianZ } from '../world/renminRoad';
import type { LandmarkModule } from './types';
import { Kit } from './renmin/kit';
import { Letters, row } from './renmin/frontage';
import { east, square, westGate, market } from './renmin/blocks';
import { hepingEast, hepingWest, xiguan, longcheng } from './renmin/skyline';
import { westStreet } from './renmin/westStreet';

const sections=[
  ['heping_east',-376,-170,east,hepingEast],
  ['heping_west',-582,-376,square,hepingWest],
  ['xiguan',-762,-582,westGate,xiguan],
  ['market',-926,-762,market,longcheng],
] as const;
const exclusions=[
  ...marketMasks,
  {x:-418.9,z:468.2,radius:33}, {x:-520.5,z:470.2,radius:32},
  {x:-310,z:574.5,radius:25}, {x:-506.2,z:571.1,radius:27},
  {x:-727,z:486,radius:17}, {x:-915.3,z:473.4,radius:15},
  {x:-918,z:562,radius:22},
];
for(let x=-900;x<-180;x+=40)exclusions.push({x,z:medianZ(x),radius:42});
const vehicleBoxes:BuildingTuple[]=[];
interface Lights { windows:T.MeshStandardMaterial; lamps:T.MeshStandardMaterial; signs:T.MeshStandardMaterial }

export const hepingStreetShopsLandmark: LandmarkModule = {
  id:'heping_street', name:'和平街商圈',excludeRadius:46,exclusions,vehicleBoxes,
  build(anchor) {
    const root=new T.Group(); root.name='landmark_heping_street_shops';
    root.position.set(anchor.x,0,anchor.z);
    const lights:Lights[]=[];
    vehicleBoxes.length=0;
    for(const [name,west,eastLimit,blocks,details] of sections) {
      const k=new Kit(anchor), letters=new Letters(k);
      k.root.name=`renmin_${name}_dji05`;
      k.define('pane',new T.BoxGeometry(),new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:.22,opacity:.46}),false,true);
      k.define('lit',new T.BoxGeometry(),k.lamps,false);
      for(const b of blocks)row(k,letters,b,vehicleBoxes);
      details(k,letters);
      if(name==='market')marketBacks(k,letters,vehicleBoxes);
      westStreet(k,letters,blocks,west,eastLimit,vehicleBoxes);
      lights.push({lamps:k.lamps,windows:k.windows,signs:letters.finish()});
      root.add(k.finish());
    }
    root.userData.lights=lights;
    return root;
  },
  onLightingChange(group,preset) {
    const e=preset==='sunny'?0:preset==='dusk'?.45:1;
    for(const {windows,lamps,signs} of group.userData.lights as Lights[]) {
      windows.emissiveIntensity=.016+.38*e;
      lamps.emissiveIntensity=.13+1.56*e;
      signs.emissiveIntensity=.18+.91*e;
    }
  },
};
