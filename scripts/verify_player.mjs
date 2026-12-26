/**
 * Single-process headless Chrome visual & functional QA suite for Zhucheng3D Player System.
 * Strictly uses ONE Chrome CDP instance on isolated ports (preview 4181, CDP 9335)
 * so it never collides with scripts/verify_views.mjs.
 */
import { walkThreshold } from './walk_thresholds.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'artifacts', 'verify_player');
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

const PREVIEW_PORT = 4181;
const CDP_PORT = 9335;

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

const SHOTS = [
  {
    name: '01_character_closeup_front',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const s = p.getState();
      // Frame a crisp front 3/4 portrait showing face, glasses, mustache, blue sweater, white collar, gold star & graduation cap!
      const fx = -Math.sin(s.yaw);
      const fz = -Math.cos(s.yaw);
      const rx = Math.cos(s.yaw);
      const rz = -Math.sin(s.yaw);
      window.__ZHUCHENG_CAMERA__.setPose(
        [s.x + fx * 1.45 + rx * 0.45, s.y + 1.48, s.z + fz * 1.45 + rz * 0.45],
        [s.x, s.y + 1.38, s.z],
        38
      );
    })()`,
    waitMs: 700,
  },
  {
    name: '02_character_fullbody_and_car',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      p.setCapStyle('floating');
      const s = p.getState();
      const fx = -Math.sin(s.yaw);
      const fz = -Math.cos(s.yaw);
      const rx = Math.cos(s.yaw);
      const rz = -Math.sin(s.yaw);
      window.__ZHUCHENG_CAMERA__.setPose(
        [s.x + fx * 2.9 - rx * 1.5, s.y + 1.35, s.z + fz * 2.9 - rz * 1.5],
        [s.x + rx * 0.4, s.y + 0.95, s.z + rz * 0.4],
        46
      );
    })()`,
    waitMs: 700,
  },
  {
    name: '03_third_person_walk_chaoran',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const baseY = t ? t.getHeight(-57.64, 172.26) : 0;
      // Stand on Chaoran Tai plaza facing the city wall & east granite stairs
      p.teleportFoot(-30, baseY, 204, 0.35);
      p.setLookAngles(0.35, -0.06);
      p.setSimulatedInput({ forward: true, sprint: true });
    })()`,
    waitMs: 650,
  },
  {
    name: '04_first_person_walk_hands',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_fp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const baseY = t ? t.getHeight(-57.64, 172.26) : 0;
      p.teleportFoot(-48, baseY, 206, 0.05);
      p.setLookAngles(0.05, -0.04);
      p.setSimulatedInput({ forward: true, sprint: true });
    })()`,
    waitMs: 650,
  },
  {
    name: '05_chaoran_stairs_walk_ascent',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const ax = -57.64, az = 172.26;
      const sx = -57.13, sz = 227.25;
      const rotY = Math.atan2(sx - ax, sz - az);
      const baseY = t ? t.getHeight(ax, az) : 0;
      // Local (41.7, 0.1, 19.6) = foot of Chaoran Tai south approach granite staircase!
      const c = Math.cos(rotY), s = Math.sin(rotY);
      const wx = ax + 41.7 * c + 19.6 * s;
      const wz = az - 41.7 * s + 19.6 * c;
      // Walk UP south approach stairs (local -Z -> world dir (-sin(rotY), -cos(rotY)) -> yaw = rotY)
      p.teleportFoot(wx, baseY + 0.05, wz, rotY);
      p.setLookAngles(rotY, -0.14);
      p.setSimulatedInput({ forward: true, sprint: false });
    })()`,
    waitMs: 1100,
  },
  {
    name: '06_chaoran_main_wall_stairs_midway',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=dusk`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const ax = -57.64, az = 172.26;
      const sx = -57.13, sz = 227.25;
      const rotY = Math.atan2(sx - ax, sz - az);
      const baseY = t ? t.getHeight(ax, az) : 0;
      // Local (33.5, 5.7, 12.15) = midway up the 38-step city wall granite staircase!
      const c = Math.cos(rotY), s = Math.sin(rotY);
      const wx = ax + 33.5 * c + 12.15 * s;
      const wz = az - 33.5 * s + 12.15 * c;
      // Local -X points WEST up the staircase: world dir (-cos, +sin) -> yaw = atan2(cos, -sin) = rotY + PI/2
      const upYaw = rotY + Math.PI * 0.5;
      p.teleportFoot(wx, baseY + 5.7, wz, upYaw);
      p.setLookAngles(upYaw - 0.35, -0.12);
      p.setSimulatedInput({ forward: true, sprint: false });
    })()`,
    waitMs: 1100,
  },
  {
    name: '07_chaoran_summit_hall_portal',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const portal = p.getPortals().find((x) => x.id === 'chaoran_hall');
      if (portal) {
        p.teleportFoot(portal.x, portal.y + 0.05, portal.z + 1.4, 0);
        p.setLookAngles(0, -0.08);
      }
    })()`,
    waitMs: 750,
  },
  {
    name: '08_interior_chaoran_hall',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=sunny`,
    evalJs: `(${walkThreshold.toString()})(window.__ZHUCHENG_PLAYER__.getPortals().find(d=>d.id==='chaoran_hall'), false)`,
    waitMs: 850,
  },
  {
    name: '09_interior_dinosaur_hall',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=dinosaur_park&view=walk_tp&lighting=sunny`,
    evalJs: `(${walkThreshold.toString()})(window.__ZHUCHENG_PLAYER__.getPortals().find(d=>d.id==='dinosaur_hall'), false)`,
    waitMs: 850,
  },
  {
    name: '10_interior_heping_cafe',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=walk_tp&lighting=dusk`,
    evalJs: `(${walkThreshold.toString()})(window.__ZHUCHENG_PLAYER__.getPortals().find(d=>d.id==='heping_cafe'), false)`,
    waitMs: 850,
  },
  {
    name: '11_swimming_cangwan_3p',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const wy = t ? t.getWaterSurfaceY(-294, 818) : -0.086;
      // Swim right in Cangwan Lake facing the Hexagonal Water Pavilion!
      p.teleportFoot(-294, wy - 1.15, 818, -1.9);
      p.setLookAngles(-1.9, -0.14);
      p.setSimulatedInput({ forward: true, sprint: true });
    })()`,
    waitMs: 950,
  },
  {
    name: '12_swimming_cangwan_1p',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=cangwan_park&view=walk_fp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const wy = t ? t.getWaterSurfaceY(-294, 818) : -0.086;
      p.teleportFoot(-294, wy - 1.15, 818, -1.9);
      p.setLookAngles(-1.9, -0.04);
      p.setSimulatedInput({ forward: true, sprint: true });
    })()`,
    waitMs: 950,
  },
  {
    name: '13_wall_climbing_chaoran_wall',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=chaoran_tai&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const ax = -57.64, az = 172.26;
      const sx = -57.13, sz = 227.25;
      const rotY = Math.atan2(sx - ax, sz - az);
      const baseY = t ? t.getHeight(ax, az) : 0;
      // Stand right against the south face of Chaoran Tai's central bastion (local x=8, z=20.9) and press climb (E) + W!
      const c = Math.cos(rotY), s = Math.sin(rotY);
      const wx = ax + 8.0 * c + 20.9 * s;
      const wz = az - 8.0 * s + 20.9 * c;
      p.teleportFoot(wx, baseY, wz, rotY);
      p.setLookAngles(rotY - 0.52, -0.08);
      p.setSimulatedInput({ climbPressed: true, forward: true, sprint: true });
    })()`,
    waitMs: 1200,
  },
  {
    name: '14_summon_supercar_and_prompt',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      const t = window.__ZHUCHENG_TERRAIN__;
      const baseY = t ? t.getHeight(-345, 535) : 0;
      p.teleportFoot(-345, baseY, 535, -1.5);
      p.setLookAngles(-1.5, -0.14);
      p.summonVehicle();
    })()`,
    waitMs: 850,
  },
  {
    name: '15_board_vehicle_1p_cockpit',
    url: `http://127.0.0.1:${PREVIEW_PORT}/?anchor=heping_street&view=walk_tp&lighting=sunny`,
    evalJs: `(() => {
      const p = window.__ZHUCHENG_PLAYER__;
      p.enterVehicle();
      p.setPerspective('first');
    })()`,
    waitMs: 700,
  },
];

async function main() {
  const previewProc = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: ROOT, stdio: 'ignore', shell: process.platform === 'win32' },
  );

  let chromeProc = null;
  const userDataDir = path.join(ROOT, 'artifacts', 'chrome-player-tmp');
  fs.rmSync(userDataDir, { recursive: true, force: true });

  try {
    const ready = await waitForUrl(`http://127.0.0.1:${PREVIEW_PORT}/`);
    if (!ready) throw new Error('Vite preview failed to start');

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

    const consoleErrors = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
      }
    });

    for (const shot of SHOTS) {
      console.log(`Capturing ${shot.name} ...`);
      await cdp.send('Page.navigate', { url: shot.url });
      await sleep(2400);

      if (shot.evalJs) {
        const check = await cdp.send('Runtime.evaluate', { expression: shot.evalJs, awaitPromise: true });
        if (check.exceptionDetails) throw new Error(`${shot.name}: ${check.exceptionDetails.exception?.description ?? check.exceptionDetails.text}`);
        await sleep(shot.waitMs ?? 700);
      }

      const stateRes = await cdp.send('Runtime.evaluate', {
        expression: `JSON.stringify(window.__ZHUCHENG_PLAYER__ ? (() => {
          const s = window.__ZHUCHENG_PLAYER__.getState();
          return {
            x: +s.x.toFixed(2),
            y: +s.y.toFixed(2),
            z: +s.z.toFixed(2),
            speed: +s.speedMs.toFixed(2),
            loco: s.locomotion,
            grounded: s.grounded,
            inWater: s.inWater,
            mode: s.controlMode,
            pov: s.perspective,
            interior: s.activeInteriorId,
            prompt: s.nearbyPrompt ? s.nearbyPrompt.label : null
          };
        })() : null)`,
        returnByValue: true,
      });
      console.log(`  state -> ${stateRes?.result?.value}`);

      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const outPath = path.join(OUT_DIR, `${shot.name}.png`);
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
    }

    if (consoleErrors.length > 0) {
      console.error('Console runtime exceptions detected:', consoleErrors);
    } else {
      console.log('ALL 15 SHOTS CAPTURED WITH ZERO RUNTIME EXCEPTIONS!');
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
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
