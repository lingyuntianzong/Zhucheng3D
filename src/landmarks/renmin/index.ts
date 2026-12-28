import { buildNorth, northBoxes, northMasks } from './north';
import type { AnchorSpec, BuildingTuple } from '../../types/world';
import { buildEast, eastMasks, eastBoxes } from './east';
import { Kit } from './kit';
import { gate, fence, southFront } from './architecture';
import { landscape } from './trees';
import { parked } from './parking';
import { pave, furniture, fuqianStreet } from './street';

export const streetMasks = [
  ...eastMasks, ...northMasks,
  {x:-151,z:518,radius:31}, // suppress generic roadside furniture on the western approach
  {x:-201.9,z:562,radius:26}, // second south building replaces the OSM extrusion
  {x:-145,z:547,radius:30},
];

// Short sections avoid the vehicle controller's near-centre rejection of very long boxes.
export const vehicleBoxes: BuildingTuple[] = [
  ...eastBoxes, ...northBoxes,
  [-89.45,511.75,5.5,5.4,9.2,0,1], [-86,512,1.3,5.6,9.2,0,1], [-70,512,1.3,5.6,9.2,0,1],
  [-78,513.8,14,.16,1.3,0,1], [-96,514.15,7.7,.52,3.2,0,1],
];
for(let i=0;i<10;i++) vehicleBoxes.push([-102.9-6.2*i,514.1-.07*i,6.2,.55,2.8,-.0113,1]);
for(const [cx,z,w,d,h,yaw] of [[-125.3,558.7,60.92,18.75,14.2,-.04135],[-201.9,562,62.63,23.5,16.39,-.0086]]) {
  for(let i=0;i<5;i++) {
    const u=(i-2)*w/5;
    vehicleBoxes.push([cx+u*Math.cos(yaw),z-u*Math.sin(yaw),w/5,d,h,yaw,1]);
  }
}

export function buildRenmin(anchor: AnchorSpec) {
  const k = new Kit(anchor);
  pave(k); gate(k); fence(k);
  southFront(k,false); southFront(k,true);
  const festive=new Kit(anchor);
  furniture(k); landscape(k,festive); parked(k);
  fuqianStreet(k);
  const ornaments=festive.finish();
  ornaments.name='renmin_festival';
  ornaments.visible=false;
  k.root.add(ornaments, buildEast(anchor, k), buildNorth(anchor,k));
  return { group:k.finish(), ornaments, windows:k.windows, lamps:k.lamps };
}
