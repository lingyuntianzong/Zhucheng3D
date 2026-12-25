import { LandmarkModule } from './types';
import { weifangTechCollegeLandmark } from './weifangTechCollege';
import { fengxiangLakesideLandmark } from './fengxiangLakeside';
import { chaoranTaiLandmark } from './chaoranTai';

/**
 * Central modular landmark registry.
 * To add or refine a Zhucheng landmark in Phase 2 using photos in refs/:
 *   1. Create `src/landmarks/<landmarkName>.ts` implementing `LandmarkModule`
 *   2. Register it below keyed by anchor id (or any custom coordinate module).
 */
export const LANDMARK_MODULES: LandmarkModule[] = [
  weifangTechCollegeLandmark,
  fengxiangLakesideLandmark,
  chaoranTaiLandmark,
];
