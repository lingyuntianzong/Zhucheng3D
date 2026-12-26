import { Kit, iron, ivory } from './kit';

/** Recessed parking strip outside the south arcade; keep the through lanes clear. */
export function parked(k:Kit) {
  const colors=[0xeae9df,0xeeeae6,0x9b372f,0xc3cbcb,0x424851,0xe5e8e7,0x44565c];
  const tyre=0x292b31;
  for(const [i,x] of [-91,-100,-106,-112,-126,-136,-146].entries()) {
    const z=545.37+(x+100)*.012, c=colors[i],h=i%3===0?.77:.59;
    k.box(tyre,x,.58,z,4.16,.31,1.77);
    k.box(c,x,.82,z,4.59,.46,1.89,'box');
    k.box(c,x,1.088,z,4.35,.174,1.86);
    k.box(0x364958,x-.18,1.11+h*.5,z,2.68,h,1.72,'box');
    k.box(0x495e65,x-.11,1.15+h*.27,z,3.11,h*.49,1.68);
    k.box(c,x-.22,1.14+h,z,2.51,.117,1.75);
    for (const s of [-1,1]) {
      k.box(iron,x-.11,1.09+h*.5,z+s*.862,.095,h,.03);
      k.box(c,x-1.48,1.11+h*.5,z+s*.857,.117,h,.065);
      k.box(c,x+1.075,1.19,z+s*1.016,.24,.115,.197);
      k.box(0xc53627,x-2.27,.983,z+s*.68,.09,.18,.45);
      k.box(ivory,x+2.274,.98,z+s*.68,.09,.187,.45);
      for (const dx of [-1.46,1.45]) {
        k.rod(tyre,[x+dx,.521,z+s*.74],[x+dx,.521,z+s*.978],.354);
        k.rod(0xbec5c5,[x+dx,.521,z+s*.98],[x+dx,.521,z+s*.999],.215);
        k.rod(iron,[x+dx,.521,z+s],[x+dx,.521,z+s*1.01],.082);
      }
    }
    k.box(iron,x+2.308,.782,z,.086,.266,.88);
    k.box(0x31588c,x-2.31,.788,z,.067,.129,.438);
  }
}
