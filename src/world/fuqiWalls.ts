import { bankRoads, bankX } from './fuqiPassage';
import { terrainField } from './terrain';

// One set of 2 m stations for the rendered wall, foot rays and vehicle bodies.
// Compute after DEM initialization, never while importing the landmark registry.
export function* bankWalls(cx=0, cz=0, radius=Infinity) {
  if (cx+radius < -1100 || cx-radius > -906 || cz+radius < 438 || cz-radius > 610) return;
  for (const road of bankRoads) for (const side of [-1,1]) {
    for (let z=439; z<610; z+=2) {
      if (Math.abs(z-cz)>radius) continue;
      const x=bankX(road,z)+side*5.14;
      if ((x-cx)**2+(z-cz)**2>radius**2) continue;
      const delta=bankX(road,z+1)-bankX(road,z-1);
      const land=terrainField.getLandHeight(x,z), floor=terrainField.getBankHeight(x-side*.5,z);
      if (land-floor<.04) continue;
      yield {side, x, z, yaw:Math.atan2(delta,2), len:Math.hypot(delta,2)+.06,
        width:.61, land, floor, bottom:floor-.315, top:land+.115};
    }
  }
}
