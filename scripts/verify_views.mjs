/**
 * Single-process headless Chrome visual verification utility for Zhucheng 3D.
 * Strictly launches ONE headless Chrome instance (never parallel WebGL browsers)
 * and captures high-resolution PNG screenshots of requested anchors / custom camera poses.
 *
 * Usage:
 *   node scripts/verify_views.mjs chaoran_tai weifang_tech_college
 *   node scripts/verify_views.mjs all
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'artifacts', 'verify');
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const BROWSER_EXE = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!BROWSER_EXE) {
  console.error('No Chrome/Edge executable found.');
  process.exit(1);
}

const PREVIEW_PORT = 4179;
const CDP_PORT = 9333;

/** Preset verification shots: default flyover + street-view matched poses */
const VIEW_PRESETS = {
  chaoran_tai: [
    { name: 'chaoran_tai_front', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=fly&lighting=sunny`, cam: { x: -57.0, y: 4.5, z: 229.0, lx: -57.6, ly: 10.5, lz: 175.0 } },
    { name: 'chaoran_tai_context', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=fly&lighting=sunny`, cam: { x: -115.0, y: 6.0, z: 228.0, lx: -45.0, ly: 11.0, lz: 174.0 } },
    { name: 'chaoran_tai_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=fly&lighting=dusk`, cam: { x: -15.0, y: 26.0, z: 238.0, lx: -57.6, ly: 10.0, lz: 172.0 } },
  ],
  weifang_tech_college: [
    { name: 'weifang_tech_front', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weifang_tech_college&view=fly&lighting=sunny`, cam: { x: -168.0, y: 4.2, z: -4812.0, lx: -120.0, ly: 9.0, lz: -4817.6 } },
    { name: 'weifang_tech_context', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weifang_tech_college&view=fly&lighting=sunny`, cam: { x: -175.0, y: 5.5, z: -4770.0, lx: -130.0, ly: 9.5, lz: -4820.0 } },
    { name: 'weifang_tech_aerial', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weifang_tech_college&view=fly&lighting=sunny`, cam: { x: -205.0, y: 62.0, z: -4745.0, lx: -95.0, ly: 8.0, lz: -4820.0 } },
  ],
  fanhua_high_school: [
    { name: 'fanhua_front', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_high_school&view=fly&lighting=sunny`, cam: { x: 1945.0, y: 8.5, z: 5518.0, lx: 1860.0, ly: 10.0, lz: 5490.0 } },
    { name: 'fanhua_aerial', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_high_school&view=fly&lighting=sunny`, cam: { x: 1995.0, y: 115.0, z: 5600.0, lx: 1820.0, ly: 10.0, lz: 5480.0 } },
    { name: 'fanhua_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_high_school&view=fly&lighting=dusk`, cam: { x: 1965.0, y: 36.0, z: 5565.0, lx: 1840.0, ly: 12.0, lz: 5485.0 } },
  ],
  heping_street: [
    { name: 'heping_street_close', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny`, cam: { x: -332.0, y: 4.4, z: 534.0, lx: -292.0, ly: 5.5, lz: 520.0 } },
    { name: 'heping_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny` },
    { name: 'heping_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=night`, cam: { x: -328.0, y: 5.8, z: 537.0, lx: -286.0, ly: 5.2, lz: 522.0 } },
  ],
  weihe_bridge: [
    { name: 'weihe_bridge_road_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=fly&lighting=dusk`, cam: { x: 318.0, y: 5.0, z: -3526.0, lx: 560.0, ly: 5.5, lz: -3512.0 } },
    { name: 'weihe_bridge_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=fly&lighting=dusk` },
  ],
  fengxiang_lakeside: [
    { name: 'fengxiang_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fengxiang_lakeside&view=fly&lighting=dusk` },
    { name: 'fengxiang_promenade', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fengxiang_lakeside&view=fly&lighting=sunny`, cam: { x: 1030.0, y: 18.0, z: 2630.0, lx: 1180.0, ly: 20.0, lz: 2560.0 } },
  ],
  dinosaur_park: [
    { name: 'dinosaur_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=dinosaur_park&view=fly&lighting=sunny` },
    { name: 'dinosaur_museum', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=dinosaur_park&view=fly&lighting=sunny`, cam: { x: -1375.0, y: 16.0, z: -1158.0, lx: -1343.0, ly: 13.0, lz: -1098.0 } },
  ],
  weihe_park: [
    { name: 'weihe_park_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_park&view=fly&lighting=sunny` },
  ],
  city_details: [
    { name: 'city_skyline_delisi', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=fly&lighting=sunny`, cam: { x: -130.0, y: 48.0, z: 265.0, lx: 190.0, ly: 18.0, lz: 110.0 } },
    { name: 'city_mizhou_arterial', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=fly&lighting=sunny`, cam: { x: -255.0, y: 12.0, z: -918.0, lx: 180.0, ly: 8.0, lz: -938.0 } },
    { name: 'city_renmin_heping_aerial', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny`, cam: { x: -245.0, y: 68.0, z: 680.0, lx: -380.0, ly: 8.0, lz: 420.0 } },
    { name: 'city_dusk_intersections', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=dusk`, cam: { x: -750.0, y: 14.0, z: 515.0, lx: -560.0, ly: 6.0, lz: 535.0 } },
  ],
  m9_showcase: [
    { name: 'm9_drive_weihe_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=follow&lighting=night` },
    { name: 'm9_cockpit_weihe_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=cockpit&lighting=dusk` },
    { name: 'm9_cockpit_heping_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=cockpit&lighting=sunny` },
    { name: 'm9_tour_chaoran_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=tour&lighting=dusk` },
    { name: 'm9_mizhou_night_glow', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=fly&lighting=night`, cam: { x: -255.0, y: 12.0, z: -918.0, lx: 180.0, ly: 8.0, lz: -938.0 } },
  ],
  // Phase 6 Polish QA: Intersection conflict fix + Voxel Ferrari & Koenigsegg + 1000 km/h + Liquid River plunge
  phase6_polish: [
    { name: 'p6_mizhou_intersection', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=fly&lighting=sunny`, cam: { x: -255.0, y: 12.0, z: -918.0, lx: 180.0, ly: 8.0, lz: -938.0 } },
    { name: 'p6_heping_intersection_aerial', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny`, cam: { x: -295.0, y: 42.0, z: 585.0, lx: -365.0, ly: 0.0, lz: 530.0 } },
    { name: 'p6_ferrari_rear', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=follow&lighting=sunny&car=ferrari` },
    {
      name: 'p6_ferrari_front_34',
      url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=follow&lighting=sunny&car=ferrari`,
      evalJs: `(() => {
        const v = window.__ZHUCHENG_VEHICLE__.getState();
        window.__ZHUCHENG_CAMERA__.setPose([v.x + 4.4, v.y + 1.45, v.z + 3.4], [v.x, v.y + 0.2, v.z], 42);
      })()`,
      waitAfterEvalMs: 600,
    },
    { name: 'p6_koenigsegg_rear', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=follow&lighting=dusk&car=koenigsegg` },
    {
      name: 'p6_koenigsegg_front_34',
      url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=follow&lighting=dusk&car=koenigsegg`,
      evalJs: `(() => {
        const v = window.__ZHUCHENG_VEHICLE__.getState();
        window.__ZHUCHENG_CAMERA__.setPose([v.x - 4.5, v.y + 1.5, v.z + 3.5], [v.x, v.y + 0.2, v.z], 42);
      })()`,
      waitAfterEvalMs: 600,
    },
    {
      name: 'p6_hyper_speed_1000',
      url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=follow&lighting=dusk&car=koenigsegg`,
      evalJs: `(() => {
        window.__ZHUCHENG_VEHICLE__.teleport(310, -3523, -1.52);
        window.__ZHUCHENG_VEHICLE__.setCruiseSpeedKmh(985);
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
      })()`,
      waitAfterEvalMs: 450,
    },
    {
      name: 'p6_river_plunge_splash',
      url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_bridge&view=follow&lighting=sunny&car=ferrari`,
      evalJs: `(() => {
        // Place car right over open Weihe River south of Weihe Bridge so it plunges & sinks with splash ripples!
        window.__ZHUCHENG_VEHICLE__.teleport(440, -3455, 0.3);
        window.__ZHUCHENG_VEHICLE__.setCruiseSpeedKmh(85);
      })()`,
      waitAfterEvalMs: 720,
    },
  ],
  // Phase 7 Real-Photo Expansion QA: 6 new landmarks + 4 refined landmarks + dusk/night lighting & road clearance check
  phase7_landmarks: [
    { name: 'p7_cangwan_pavilion_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -310.0, y: 3.8, z: 814.5, lx: -274.0, ly: 4.2, lz: 827.5 } },
    { name: 'p7_cangwan_sinoer_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=night`, cam: { x: -284.0, y: 4.8, z: 822.0, lx: -388.0, ly: 17.0, lz: 812.0 } },
    { name: 'p7_museum_bridge_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=zhucheng_museum&view=fly&lighting=sunny`, cam: { x: -492.0, y: 7.5, z: -2215.0, lx: -498.8, ly: 12.5, lz: -1988.1 } },
    { name: 'p7_museum_dam_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=zhucheng_museum&view=fly&lighting=night`, cam: { x: -445.0, y: 11.0, z: -2425.0, lx: -512.0, ly: 12.0, lz: -2035.0 } },
    { name: 'p7_city_hall_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=city_hall&view=fly&lighting=dusk`, cam: { x: -162.0, y: 5.2, z: 530.5, lx: -95.0, ly: 8.5, lz: 548.0 } },
    { name: 'p7_city_hall_aerial_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=city_hall&view=fly&lighting=sunny`, cam: { x: -140.0, y: 34.0, z: 590.0, lx: -78.0, ly: 9.0, lz: 470.0 } },
    { name: 'p7_daguanyuan_unicom_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=daguanyuan&view=fly&lighting=sunny`, cam: { x: -847.0, y: 5.6, z: 628.0, lx: -792.0, ly: 18.0, lz: 574.0 } },
    { name: 'p7_daguanyuan_bridge_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=daguanyuan&view=fly&lighting=dusk`, cam: { x: -868.0, y: 8.5, z: 524.0, lx: -1020.0, ly: 5.0, lz: 524.0 } },
    { name: 'p7_shiyan_middle_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=shiyan_middle_school&view=fly&lighting=sunny`, cam: { x: 350.0, y: 9.5, z: 1020.0, lx: 215.0, ly: 8.5, lz: 1025.0 } },
    { name: 'p7_fanhua_middle_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_middle_school&view=fly&lighting=sunny`, cam: { x: 904.0, y: 4.8, z: 566.0, lx: 894.0, ly: 8.5, lz: 512.0 } },
    { name: 'p7_fanhua_high_gate_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_high_school&view=fly&lighting=sunny`, cam: { x: 1956.0, y: 5.2, z: 5500.0, lx: 1910.0, ly: 8.5, lz: 5496.0 } },
    { name: 'p7_tech_grandstand_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weifang_tech_college&view=fly&lighting=sunny`, cam: { x: -62.0, y: 5.5, z: -4782.0, lx: -50.0, ly: 5.5, lz: -4732.0 } },
    { name: 'p7_tech_opposite_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weifang_tech_college&view=fly&lighting=sunny`, cam: { x: -156.0, y: 12.0, z: -4782.0, lx: -215.0, ly: 16.0, lz: -4806.0 } },
    { name: 'p7_weihe_sail_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_park&view=fly&lighting=night`, cam: { x: -92.0, y: 16.0, z: -2965.0, lx: 2.0, ly: 16.0, lz: -2852.0 } },
    { name: 'p7_heping_golden_mall_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny`, cam: { x: -355.0, y: 8.0, z: 533.0, lx: -316.0, ly: 16.0, lz: 575.0 } },
    { name: 'p7_fudong_residential_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=city_hall&view=fly&lighting=sunny`, cam: { x: 165.0, y: 24.0, z: 478.0, lx: 165.0, ly: 8.0, lz: 640.0 } },
  ],
  phase7_reverify: [
    { name: 'p7_cangwan_pavilion_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -310.0, y: 3.8, z: 814.5, lx: -274.0, ly: 4.2, lz: 827.5 } },
    { name: 'p7_cangwan_sinoer_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=night`, cam: { x: -284.0, y: 4.8, z: 822.0, lx: -388.0, ly: 17.0, lz: 812.0 } },
    { name: 'p7_museum_dam_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=zhucheng_museum&view=fly&lighting=night`, cam: { x: -445.0, y: 11.0, z: -2425.0, lx: -512.0, ly: 12.0, lz: -2035.0 } },
    { name: 'p7_daguanyuan_unicom_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=daguanyuan&view=fly&lighting=sunny`, cam: { x: -847.0, y: 5.6, z: 628.0, lx: -792.0, ly: 18.0, lz: 574.0 } },
    { name: 'p7_shiyan_middle_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=shiyan_middle_school&view=fly&lighting=sunny`, cam: { x: 350.0, y: 9.5, z: 1020.0, lx: 215.0, ly: 8.5, lz: 1025.0 } },
    { name: 'p7_fanhua_middle_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_middle_school&view=fly&lighting=sunny`, cam: { x: 904.0, y: 4.8, z: 566.0, lx: 894.0, ly: 8.5, lz: 512.0 } },
    { name: 'p7_fanhua_high_gate_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_high_school&view=fly&lighting=sunny`, cam: { x: 1956.0, y: 5.2, z: 5500.0, lx: 1910.0, ly: 8.5, lz: 5496.0 } },
    { name: 'p7_tech_grandstand_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weifang_tech_college&view=fly&lighting=sunny`, cam: { x: -62.0, y: 5.5, z: -4782.0, lx: -50.0, ly: 5.5, lz: -4732.0 } },
    { name: 'p7_weihe_sail_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=weihe_park&view=fly&lighting=night`, cam: { x: -92.0, y: 16.0, z: -2965.0, lx: 2.0, ly: 16.0, lz: -2852.0 } },
    { name: 'p7_heping_golden_mall_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny`, cam: { x: -355.0, y: 8.0, z: 533.0, lx: -316.0, ly: 16.0, lz: 575.0 } },
  ],
  // Phase 8 Pilot QA: Museum-Grade True-3D Cangwan Park (Exterior, Interior Eye-Height, Night, SINOER, Theater) + Real Skadi DEM Slopes
  phase8_cangwan_dem: [
    { name: 'p8_cangwan_west_terrace_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -308.5, y: 2.35, z: 814.5, lx: -276.0, ly: 3.4, lz: 827.5, fov: 56 } },
    { name: 'p8_cangwan_pavilion_closeup_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -285.5, y: 1.55, z: 840.2, lx: -274.2, ly: 2.8, lz: 829.8, fov: 54 } },
    { name: 'p8_cangwan_pavilion_interior_north', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -275.4, y: 2.12, z: 829.2, lx: -276.0, ly: 4.5, lz: 775.0, fov: 62 } },
    { name: 'p8_cangwan_pavilion_ceiling_dougong', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=dusk`, cam: { x: -272.2, y: 1.95, z: 830.6, lx: -277.0, ly: 5.45, lz: 827.5, fov: 64 } },
    { name: 'p8_cangwan_plaque_closeup', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -267.8, y: 1.95, z: 833.6, lx: -273.2, ly: 4.15, lz: 830.1, fov: 50 } },
    { name: 'p8_cangwan_north_shore_chains_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -281.0, y: 1.95, z: 782.0, lx: -292.0, ly: 2.6, lz: 826.0, fov: 56 } },
    { name: 'p8_cangwan_west_busker_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=night`, cam: { x: -312.6, y: 2.15, z: 818.8, lx: -250.0, ly: 6.2, lz: 772.0, fov: 60 } },
    { name: 'p8_cangwan_sinoer_highrise_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=night`, cam: { x: -288.0, y: 4.5, z: 820.0, lx: -390.0, ly: 17.5, lz: 812.0, fov: 58 } },
    { name: 'p8_cangwan_sinoer_portico_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -356.0, y: 5.2, z: 794.0, lx: -386.0, ly: 10.5, lz: 794.0, fov: 58 } },
    { name: 'p8_cangwan_theater_bank_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -272.0, y: 3.6, z: 816.0, lx: -232.0, ly: 10.5, lz: 756.0, fov: 58 } },
    { name: 'p8_cangwan_sw_bookkiosk_sunny', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -280.0, y: 2.2, z: 829.5, lx: -308.0, ly: 6.8, lz: 866.0, fov: 60 } },
    { name: 'p8_cangwan_aerial_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=dusk`, cam: { x: -340.0, y: 46.0, z: 734.0, lx: -284.0, ly: 3.5, lz: 820.0, fov: 56 } },
    { name: 'p8_dem_weihe_valley_slope', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=zhucheng_museum&view=fly&lighting=sunny`, cam: { x: -380.0, y: 38.0, z: -2450.0, lx: -420.0, ly: 2.0, lz: -1550.0, fov: 56, terrainRelative: true } },
    { name: 'p8_dem_fengxiang_hills_slope', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fengxiang_lakeside&view=fly&lighting=sunny`, cam: { x: 960.0, y: 42.0, z: 2200.0, lx: 1200.0, ly: 6.0, lz: 2800.0, fov: 56, terrainRelative: true } },
  ],
  phase8_plaque_check: [
    { name: 'p8_cangwan_plaque_closeup', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=sunny`, cam: { x: -267.8, y: 1.95, z: 833.6, lx: -273.2, ly: 4.15, lz: 830.1, fov: 50 } },
  ],
  phase8_night_check: [
    { name: 'p8_cangwan_west_busker_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=night`, cam: { x: -312.6, y: 2.15, z: 818.8, lx: -250.0, ly: 6.2, lz: 772.0, fov: 60 } },
    { name: 'p8_cangwan_sinoer_highrise_night', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=night`, cam: { x: -288.0, y: 4.5, z: 820.0, lx: -390.0, ly: 17.5, lz: 812.0, fov: 58 } },
    { name: 'p8_cangwan_aerial_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=fly&lighting=dusk`, cam: { x: -340.0, y: 46.0, z: 734.0, lx: -284.0, ly: 3.5, lz: 820.0, fov: 56 } },
  ],
  // Batch 1 verified P0/P1 precision fixes QA
  precision_batch1: [
    { name: 'b1_commercial_building', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny`, cam: { x: -332.0, y: 7.5, z: 518.0, lx: -310.0, ly: 12.0, lz: 553.0, fov: 56, terrainRelative: true } },
    { name: 'b1_xiguan_lightbox', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=fly&lighting=sunny`, cam: { x: -604.25, y: 1.9, z: 517.5, lx: -604.25, ly: 1.5, lz: 510.5, fov: 46, terrainRelative: true } },
    { name: 'b1_fuqi_towers_pontoons', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=daguanyuan&view=fly&lighting=sunny`, cam: { x: -987.0, y: 5.0, z: 516.0, lx: -1105.0, ly: 20.0, lz: 438.0, fov: 58, terrainRelative: true } },
    { name: 'b1_fanhua_middle_5f', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fanhua_middle_school&view=fly&lighting=sunny`, cam: { x: 904.0, y: 4.8, z: 566.0, lx: 894.0, ly: 8.5, lz: 512.0, fov: 56 } },
    { name: 'b1_dragon_tower_park', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=dinosaur_park&view=fly&lighting=sunny`, cam: { x: -1390.0, y: 24.0, z: -1140.0, lx: -1768.2, ly: 76.0, lz: -1055.2, fov: 56, terrainRelative: true } },
    { name: 'b1_city_hall_dusk', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=city_hall&view=fly&lighting=dusk`, cam: { x: -158.0, y: 6.5, z: 528.0, lx: -78.0, ly: 11.5, lz: 446.0, fov: 56, terrainRelative: true } },
    { name: 'b1_nanhu_reservoir', url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=fengxiang_lakeside&view=fly&lighting=sunny`, cam: { x: 1180.0, y: 85.0, z: 5140.0, lx: 1050.0, ly: 2.0, lz: 5300.0, fov: 56, terrainRelative: true } },
  ],
  // Phase 9 P00: 6 verified style-bench cameras x sunny/dusk (12 shots + metrics.json)
  style_bench: [
    { key: 'bench_aerial_cross',   anchor: 'heping_street',        cam: { x: -285.0, y: 58.0, z: 608.0,  lx: -368.0, ly: 4.0,  lz: 520.0,  fov: 50, terrainRelative: true } },
    { key: 'bench_street_eye',     anchor: 'heping_street',        cam: { x: -468.0, y: 2.4,  z: 523.5,  lx: -355.0, ly: 4.5,  lz: 514.0,  fov: 54, terrainRelative: true } },
    { key: 'bench_sidewalk_front', anchor: 'heping_street',        cam: { x: -648.0, y: 1.85, z: 530.5,  lx: -678.0, ly: 3.6,  lz: 504.5,  fov: 52, terrainRelative: true } },
    { key: 'bench_residential',    anchor: 'shiyan_middle_school', cam: { x: -222.0, y: 18.0, z: 1278.0, lx: -95.0,  ly: 10.5, lz: 1155.0, fov: 52, terrainRelative: true } },
    { key: 'bench_oldtown_roof',   anchor: 'chaoran_tai',          cam: { x: -145.0, y: 38.0, z: 395.0,  lx: -55.0,  ly: 4.0,  lz: 285.0,  fov: 52, terrainRelative: true } },
    { key: 'bench_skyline',        anchor: 'cangwan_park',         cam: { x: -220.0, y: 72.0, z: 740.0,  lx: 120.0,  ly: 18.0, lz: 2650.0, fov: 50, terrainRelative: true } },
  ].flatMap(({ key, anchor, cam }) =>
    ['sunny', 'dusk'].map((lighting) => ({
      name: `${key}_${lighting}`,
      url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=${anchor}&view=fly&lighting=${lighting}`,
      cam,
      styleBench: true,
    })),
  ),
  // Phase 5 Full 8 Anchors x 3 Lighting Presets QA Matrix (24 shots in one sequential Chrome run)
  qa_matrix: [
    'weifang_tech_college',
    'weihe_bridge',
    'weihe_park',
    'dinosaur_park',
    'chaoran_tai',
    'heping_street',
    'fengxiang_lakeside',
    'fanhua_high_school',
  ].flatMap((anchorId) =>
    ['sunny', 'dusk', 'night'].map((lighting) => ({
      name: `qa_${anchorId}_${lighting}`,
      url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=${anchorId}&view=fly&lighting=${lighting}`,
    })),
  ),
};

async function waitForUrl(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch {}
    await sleep(250);
  }
  return false;
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.seq = 1;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.seq++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

async function main() {
  const rawArgs = process.argv.slice(2);
  const tagArg = rawArgs.find((a) => a.startsWith('--tag='));
  const benchTag = tagArg ? tagArg.slice('--tag='.length) : 'latest';
  const requested = rawArgs.filter((a) => !a.startsWith('--'));
  const targets =
    requested.length === 0 || requested.includes('all')
      ? Object.keys(VIEW_PRESETS)
      : requested.filter((k) => VIEW_PRESETS[k]);

  if (targets.length === 0) {
    console.error('Unknown target(s). Available:', Object.keys(VIEW_PRESETS).join(', '));
    process.exit(1);
  }

  const benchDir = path.join(ROOT, 'artifacts', 'style_bench', benchTag);
  const refCopyDir = path.join(ROOT, 'artifacts', 'style_bench', '_reference');
  if (targets.includes('style_bench')) {
    fs.mkdirSync(benchDir, { recursive: true });
    fs.mkdirSync(refCopyDir, { recursive: true });
    const refSrcDir = path.join(ROOT, '建模参考');
    if (fs.existsSync(refSrcDir)) {
      for (const f of fs.readdirSync(refSrcDir)) {
        if (f.endsWith('.png')) {
          const dst = path.join(refCopyDir, f);
          if (!fs.existsSync(dst)) fs.copyFileSync(path.join(refSrcDir, f), dst);
        }
      }
    }
  }
  const benchMetrics = { tag: benchTag, capturedAt: new Date().toISOString(), shots: {} };

  // Start Vite preview server on built dist/
  const previewProc = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: ROOT, stdio: 'ignore', shell: process.platform === 'win32' },
  );

  let chromeProc = null;
  const userDataDir = path.join(ROOT, 'artifacts', 'chrome-profile-tmp');
  fs.rmSync(userDataDir, { recursive: true, force: true });

  try {
    const ready = await waitForUrl(`http://127.0.0.1:${PREVIEW_PORT}/`);
    if (!ready) throw new Error('Vite preview failed to start');

    // Launch ONE single headless Chrome instance
    chromeProc = spawn(
      BROWSER_EXE,
      [
        '--headless=new',
        '--disable-gpu-sandbox',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${userDataDir}`,
        '--window-size=1280,720',
        '--no-first-run',
        '--no-default-browser-check',
        'about:blank',
      ],
      { stdio: 'ignore' },
    );

    const cdpReady = await waitForUrl(`http://127.0.0.1:${CDP_PORT}/json/version`, 15000);
    if (!cdpReady) throw new Error('Chrome CDP failed to start');

    const pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const pageTarget = pages.find((p) => p.type === 'page');
    if (!pageTarget) throw new Error('No page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', rej, { once: true });
    });

    const cdp = new CDPClient(ws);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });

    for (const key of targets) {
      for (const shot of VIEW_PRESETS[key]) {
        console.log(`Capturing ${shot.name} ...`);
        await cdp.send('Page.navigate', { url: shot.url });
        await sleep(3200);

        if (shot.evalJs) {
          await cdp.send('Runtime.evaluate', { expression: shot.evalJs });
          await sleep(shot.waitAfterEvalMs ?? 700);
          const stateRes = await cdp.send('Runtime.evaluate', {
            expression: `JSON.stringify(window.__ZHUCHENG_VEHICLE__ ? window.__ZHUCHENG_VEHICLE__.getState() : null)`,
            returnByValue: true,
          });
          if (stateRes?.result?.value) {
            console.log(`  vehicle state -> ${stateRes.result.value}`);
          }
        }

        if (shot.cam) {
          const { x, y, z, lx, ly, lz, fov = 56, terrainRelative = false } = shot.cam;
          await cdp.send('Runtime.evaluate', {
            expression: `(() => {
              const api = window.__ZHUCHENG_CAMERA__;
              const t = window.__ZHUCHENG_TERRAIN__;
              const cy = ${terrainRelative} && t ? t.getHeight(${x}, ${z}) + ${y} : ${y};
              const cly = ${terrainRelative} && t ? t.getHeight(${lx}, ${lz}) + ${ly} : ${ly};
              if (api && typeof api.setPose === 'function') {
                api.setPose([${x}, cy, ${z}], [${lx}, cly, ${lz}], ${fov});
              }
            })()`,
          });
          await sleep(700);
        }

        let shotStats = null;
        if (shot.styleBench) {
          const statRes = await cdp.send('Runtime.evaluate', {
            expression: `new Promise((resolve) => {
              let frames = 0;
              const t0 = performance.now();
              function tick() {
                frames++;
                if (performance.now() - t0 >= 1500) {
                  const elapsed = (performance.now() - t0) / 1000;
                  const info = window.__ZHUCHENG_WORLD__?.getRenderInfo?.() ?? null;
                  resolve({ fps: Number((frames / elapsed).toFixed(1)), frames, elapsedSec: Number(elapsed.toFixed(2)), info });
                } else {
                  requestAnimationFrame(tick);
                }
              }
              requestAnimationFrame(tick);
            })`,
            awaitPromise: true,
            returnByValue: true,
          });
          shotStats = statRes?.result?.value ?? null;
          if (shotStats) benchMetrics.shots[shot.name] = shotStats;
        }

        const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const outPath = shot.styleBench
          ? path.join(benchDir, `${shot.name}.png`)
          : path.join(OUT_DIR, `${shot.name}.png`);
        fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
        console.log(`  -> ${outPath}${shotStats ? ` (fps=${shotStats.fps}, calls=${shotStats.info?.calls}, tris=${shotStats.info?.triangles})` : ''}`);
      }
    }

    if (targets.includes('style_bench')) {
      const mPath = path.join(benchDir, 'metrics.json');
      fs.writeFileSync(mPath, JSON.stringify(benchMetrics, null, 2));
      console.log(`  -> ${mPath}`);
    }

    cdp.close();
  } finally {
    try {
      chromeProc?.kill();
    } catch {}
    try {
      previewProc?.kill();
    } catch {}
    await sleep(400);
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
