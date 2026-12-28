import {walkRenmin} from './walk_renmin_axis.mjs';
import {driveRenmin} from './drive_renmin_axis.mjs';
import {edgeZ} from '../src/world/renminRoad.ts';

export async function checkEast(next,task){
  if(task==='east'||task==='west')return driveRenmin(next,task==='east',[-60,902]);
  const routes={
    axis:[-66,-24,68,170,254,380,420,550,681,840,900].map(x=>[x,edgeZ(x)-4.35]),
    court:[[122,522],[122,470],[104,470],[104,395],[155,395]],
    north:[[415,525],[415,460],[414,367]],
    south:[[386,574],[383,664]],
    alley:[[254,561],[254,653]],
  };
  return walkRenmin(next,routes[task]);
}
