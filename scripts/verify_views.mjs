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
  const requested = process.argv.slice(2);
  const targets =
    requested.length === 0 || requested.includes('all')
      ? Object.keys(VIEW_PRESETS)
      : requested.filter((k) => VIEW_PRESETS[k]);

  if (targets.length === 0) {
    console.error('Unknown target(s). Available:', Object.keys(VIEW_PRESETS).join(', '));
    process.exit(1);
  }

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
          const { x, y, z, lx, ly, lz, fov = 56 } = shot.cam;
          await cdp.send('Runtime.evaluate', {
            expression: `(() => {
              const api = window.__ZHUCHENG_CAMERA__;
              if (api && typeof api.setPose === 'function') {
                api.setPose([${x}, ${y}, ${z}], [${lx}, ${ly}, ${lz}], ${fov});
              }
            })()`,
          });
          await sleep(700);
        }

        const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const outPath = path.join(OUT_DIR, `${shot.name}.png`);
        fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
        console.log(`  -> ${outPath}`);
      }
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
