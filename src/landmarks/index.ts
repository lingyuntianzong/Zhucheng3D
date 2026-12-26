import { LandmarkModule } from './types';
import { weifangTechCollegeLandmark } from './weifangTechCollege';
import { weiheBridgeLandmark } from './weiheBridge';
import { weiheParkLandmark } from './weihePark';
import { zhuchengMuseumLandmark } from './zhuchengMuseum';
import { dinosaurParkLandmark } from './dinosaurPark';
import { chaoranTaiLandmark } from './chaoranTai';
import { hepingStreetShopsLandmark } from './hepingStreetShops';
import { cityHallLandmark } from './cityHall';
import { daguanyuanLandmark } from './daguanyuan';
import { cangwanParkLandmark } from './cangwanPark';
import { fanhuaMiddleSchoolLandmark } from './fanhuaMiddleSchool';
import { shiyanMiddleSchoolLandmark } from './shiyanMiddleSchool';
import { fengxiangLakesideLandmark } from './fengxiangLakeside';
import { fanhuaHighSchoolLandmark } from './fanhuaHighSchool';

/**
 * Central modular landmark registry (Phase 2 -> Phase 7 real-photo expansion).
 * Each module is keyed by an anchor id from public/data/manifest.json;
 * WorldManager automatically suppresses generic buildings inside `excludeRadius`.
 */
export const LANDMARK_MODULES: LandmarkModule[] = [
  weifangTechCollegeLandmark,
  weiheBridgeLandmark,
  weiheParkLandmark,
  zhuchengMuseumLandmark,
  dinosaurParkLandmark,
  chaoranTaiLandmark,
  hepingStreetShopsLandmark,
  cityHallLandmark,
  daguanyuanLandmark,
  cangwanParkLandmark,
  fanhuaMiddleSchoolLandmark,
  shiyanMiddleSchoolLandmark,
  fengxiangLakesideLandmark,
  fanhuaHighSchoolLandmark,
];
