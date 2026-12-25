import { LandmarkModule } from './types';
import { weifangTechCollegeLandmark } from './weifangTechCollege';
import { weiheBridgeLandmark } from './weiheBridge';
import { weiheParkLandmark } from './weihePark';
import { dinosaurParkLandmark } from './dinosaurPark';
import { chaoranTaiLandmark } from './chaoranTai';
import { hepingStreetShopsLandmark } from './hepingStreetShops';
import { fengxiangLakesideLandmark } from './fengxiangLakeside';
import { fanhuaHighSchoolLandmark } from './fanhuaHighSchool';

/**
 * Central modular landmark registry (Phase 2).
 * Each module is keyed by an anchor id from scripts/config.py (manifest.anchors);
 * WorldManager automatically suppresses generic buildings inside `excludeRadius`.
 */
export const LANDMARK_MODULES: LandmarkModule[] = [
  weifangTechCollegeLandmark,
  weiheBridgeLandmark,
  weiheParkLandmark,
  dinosaurParkLandmark,
  chaoranTaiLandmark,
  hepingStreetShopsLandmark,
  fengxiangLakesideLandmark,
  fanhuaHighSchoolLandmark,
];
