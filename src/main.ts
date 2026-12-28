import './style.css';
import * as THREE from 'three';
import { AnchorSpec, LightingPreset, WorldManifest } from './types/world';
import { LightingSystem, renminAfternoon } from './world/lighting';
import { WorldManager } from './world/worldManager';
import { WaterPhysicsMap } from './world/waterPhysics';
import { terrainField } from './world/terrain';
import { TrafficSystem } from './world/traffic';
import { VehicleController, VehicleInput } from './vehicle/vehicleController';
import { SupercarId } from './vehicle/voxelSupercars';
import { CameraController } from './camera/cameraController';
import { Minimap } from './ui/minimap';
import { HudController } from './ui/hud';
import { PlayerSystem } from './player/playerSystem';

declare global {
  interface Window {
    __ZHUCHENG_VEHICLE__?: {
      setCar: (id: SupercarId) => void;
      teleport: (x: number, z: number, yaw: number) => void;
      setCruiseSpeedKmh: (kmh: number) => void;
      getState: () => {
        x: number;
        y: number;
        z: number;
        speedKmh: number;
        inWater: boolean;
        submergeRatio: number;
        carId: SupercarId;
      };
    };
    __ZHUCHENG_WORLD__?: {
      countByName: (name: string) => number;
      nearbyTraffic: () => ReturnType<TrafficSystem['getNearbyTraffic']>;
      getRenderInfo: () => { calls: number; triangles: number; geometries: number; textures: number };
    };
  }
}

async function bootstrap() {
  const app = document.getElementById('app')!;
  const menu = document.getElementById('hud-toggle')!;
  const params = new URLSearchParams(location.search);
  function showPanel(expanded: boolean) {
    app.classList.toggle('street-view', !expanded);
    menu.setAttribute('aria-expanded', String(expanded));
    menu.textContent = expanded ? '收起面板' : '展开面板';
  }
  showPanel(params.has('panel'));
  app.classList.toggle('clean-view', params.has('clean'));
  menu.addEventListener('click', () => {
    showPanel(app.classList.contains('street-view'));
    menu.blur();
  });
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true, // Ensures crisp PNG export for 同向核对截图
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();

  // Load chunk manifest + real Skadi 30m DEM elevation field
  const [manifestResp] = await Promise.all([fetch('/data/manifest.json'), terrainField.load()]);
  if (!manifestResp.ok) {
    throw new Error(`Failed to load /data/manifest.json (${manifestResp.status})`);
  }
  const manifest = (await manifestResp.json()) as WorldManifest;

  const streetPreview = params.get('street') === 'renmin';
  const streetStart = streetPreview
    ? (await import('./landmarks/renmin/install')).installRenmin(manifest, params.get('stop'))
    : undefined;
  const lighting = new LightingSystem(scene, renderer, streetPreview ? renminAfternoon : undefined);
  let hud: HudController | null = null;

  const world = new WorldManager(manifest, (count) => {
    hud?.setChunkCount(count, manifest.stats.chunks);
  });
  scene.add(world.root);
  window.__ZHUCHENG_WORLD__ = {
    nearbyTraffic: () => traffic.getNearbyTraffic(),
    countByName: (name: string) => {
      let count = 0;
      world.root.traverse((obj) => {
        if (obj.name === name) count++;
      });
      return count;
    },
    getRenderInfo: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
  };

  const traffic = new TrafficSystem(manifest);
  scene.add(traffic.group);

  const waterPhysics = new WaterPhysicsMap(manifest, (x, z, margin) => world.isPointOnLoadedRoad(x, z, margin));
  const urlCar = params.get('car');
  const initialCar: SupercarId = urlCar === 'koenigsegg' ? 'koenigsegg' : 'ferrari';

  const vehicle = new VehicleController(manifest.boundsLocal, waterPhysics, initialCar);
  vehicle.attachToScene(scene);

  const camCtrl = new CameraController(canvas, manifest, (status) => {
    hud?.setTourStatus(status);
    hud?.setCameraModeLabel(camCtrl.getMode());
    if (status?.anchor) {
      world.updateStreaming(status.anchor.x, status.anchor.z, true);
    }
  });
  const minimap = new Minimap(document.getElementById('minimap-canvas') as HTMLCanvasElement, manifest);

  let playerSystem: PlayerSystem | null = null;
  let currentAnchor: AnchorSpec = manifest.anchors[0];

  const applyLighting = (preset: LightingPreset) => {
    const cfg = lighting.applyPreset(preset);
    world.applyLighting(preset, cfg, lighting.getSunDirection());
    traffic.setLighting(preset);
    vehicle.setHeadlightIntensity(cfg.headlightIntensity);
    playerSystem?.applyLighting(preset);
    hud?.setActiveLightingButton(preset);
  };

  const teleportToAnchor = (anchor: AnchorSpec) => {
    currentAnchor = anchor;
    if (camCtrl.getMode() === 'tour') {
      camCtrl.stopTour();
    }
    vehicle.teleport(anchor.spawn.x, anchor.spawn.z, anchor.spawn.yaw);
    world.updateStreaming(anchor.spawn.x, anchor.spawn.z, true);
    const dummyState = {
      x: anchor.spawn.x,
      y: terrainField.getHeight(anchor.spawn.x, anchor.spawn.z) + 0.88,
      z: anchor.spawn.z,
      yaw: anchor.spawn.yaw,
      vx: 0,
      vz: 0,
      speedKmh: 0,
      gear: 'D1',
      braking: false,
      boosting: false,
      inWater: false,
      submergeRatio: 0,
      carId: vehicle.getSupercarId(),
      forwardDir: new THREE.Vector3(-Math.sin(anchor.spawn.yaw), 0, -Math.cos(anchor.spawn.yaw)),
    };
    const mode = camCtrl.getMode();
    if (playerSystem && playerSystem.getControlMode() === 'foot' && mode !== 'free') {
      playerSystem.onAnchorTeleport(anchor);
    } else if (mode === 'follow') {
      camCtrl.snapToVehicle(dummyState);
    } else if (mode === 'cockpit') {
      vehicle.setCockpitVisible(true);
      camCtrl.update(0.016, dummyState);
    } else {
      camCtrl.flyToAnchorPreset(anchor);
    }
    hud?.setActiveAnchor(anchor.id);
    hud?.setCameraModeLabel(camCtrl.getMode());
    hud?.showToast(`抵达${anchor.name} · M 面板 · U 净屏 · V 实景机位`);
  };

  const toggleTourMode = () => {
    if (camCtrl.getMode() === 'tour') {
      camCtrl.stopTour(lastVehicleState);
      hud?.setCameraModeLabel(camCtrl.getMode());
      hud?.showToast('已退出 14 地标巡游，恢复自由探索');
    } else {
      const start = camCtrl.startTour(currentAnchor.id);
      hud?.setCameraModeLabel('tour');
      hud?.showToast(`开始诸城全城地标巡游 · 首站【${start.name}】（按 N 下一站 / T 退出）`);
    }
  };

  const cycleCuratedRefView = () => {
    const focus = playerSystem?.getShadowAndStreamFocus(lastVehicleState);
    const nearest = world.findNearestAnchor(
      focus ? focus.x : camCtrl.camera.position.x,
      focus ? focus.z : camCtrl.camera.position.z,
    );
    const targetAnchor = nearest.distance < 350 ? nearest.anchor : currentAnchor;
    const res = camCtrl.cycleRefView(targetAnchor.id);
    if (res) {
      currentAnchor = targetAnchor;
      world.updateStreaming(targetAnchor.x, targetAnchor.z, true);
      hud?.setActiveAnchor(targetAnchor.id);
      hud?.setCameraModeLabel(camCtrl.getMode());
      hud?.showToast(`实景核对机位 [${res.index}/${res.total}] · ${res.label}`);
    }
  };

  const switchSupercar = (carId: SupercarId) => {
    const spec = vehicle.setSupercar(carId);
    hud?.setActiveCar(carId);
    hud?.showToast(`已切换座驾：【${spec.name}】· ${spec.subtitle}（极速 ${spec.maxKmh} KM/H）`);
  };

  hud = new HudController(manifest, {
    onTeleport: teleportToAnchor,
    onLightingChange: applyLighting,
    onSupercarChange: switchSupercar,
    onToggleCamera: () => {
      if (playerSystem) {
        playerSystem.togglePerspective();
        hud?.setCameraModeLabel(camCtrl.getMode());
        return;
      }
      const next = camCtrl.toggleMode(lastVehicleState);
      vehicle.setCockpitVisible(next === 'cockpit');
      hud?.setCameraModeLabel(next);
    },
    onToggleTour: toggleTourMode,
    onNextTourStop: () => {
      const next = camCtrl.nextTourStop();
      if (next) hud?.showToast(`巡游下一站：【${next.name}】`);
    },
    onCycleRefView: cycleCuratedRefView,
    onCycleTraffic: () => {
      const next = traffic.cycleDensity();
      const label = next === 'low' ? '畅通 (35%)' : next === 'normal' ? '适中 (72%)' : '繁忙 (100%)';
      hud?.showToast(`AI 车流密度已切换为：${label}`);
      return next;
    },
    onCaptureSnapshot: () => {
      const nearest = world.findNearestAnchor(camCtrl.camera.position.x, camCtrl.camera.position.z);
      const meta = camCtrl.captureComparisonSnapshot(renderer, scene, lighting.getPreset(), nearest.anchor.name);
      hud?.showToast(`已导出核对截图 · 朝向 ${meta.headingDeg}°（机位 JSON 已复制到剪贴板）`);
    },
    onToggleMinimapZoom: () => minimap.toggleZoom(),
  });

  // Mount Human Exploration, Climbing, Swimming, Enterable Buildings & Vehicle Summon System
  playerSystem = new PlayerSystem({
    scene,
    canvas,
    manifest,
    world,
    waterPhysics,
    vehicle,
    camCtrl,
    showToast: (msg) => hud?.showToast(msg),
    onCameraModeChange: () => hud?.setCameraModeLabel(camCtrl.getMode()),
  });

  // Initialize default lighting & spawn; URL params allow deep links for review:
  //   ?anchor=<id>&view=fly|follow|cockpit|tour|walk_tp|walk_fp&lighting=sunny|dusk|night
  const urlParams = params;
  const urlAnchorId = urlParams.get('anchor');
  const urlAnchor = urlAnchorId ? manifest.anchors.find((a) => a.id === urlAnchorId) : undefined;
  const urlLighting = urlParams.get('lighting');
  const initialPreset: LightingPreset =
    urlLighting === 'dusk' || urlLighting === 'night' || urlLighting === 'sunny' ? urlLighting : 'sunny';

  applyLighting(initialPreset);
  hud.setActiveCar(initialCar);
  const urlView = urlParams.get('view');
  if (urlView === 'fly') {
    camCtrl.setMode('free');
  } else if (urlView === 'cockpit') {
    camCtrl.setMode('cockpit');
    vehicle.setCockpitVisible(true);
  }
  const initialAnchor = urlAnchor ?? streetStart?.anchor ?? manifest.anchors.find(a => a.id === (streetPreview ? 'city_hall' : 'heping_street')) ?? currentAnchor;
  teleportToAnchor(initialAnchor);
  playerSystem.applyInitialUrlParams(urlParams, initialAnchor);
  // Ensure vehicle follow camera snaps cleanly behind the car AFTER applyInitialUrlParams sets controlMode='vehicle'
  // (prevents smoothedPos from lerping across the city from (0,14,18) through trees on ?view=follow deep links!)
  if (playerSystem.isDrivingActive() && camCtrl.getMode() === 'follow') {
    const sp = initialAnchor.spawn;
    camCtrl.snapToVehicle({
      x: sp.x,
      y: terrainField.getHeight(sp.x, sp.z) + 0.88,
      z: sp.z,
      yaw: sp.yaw,
      vx: 0,
      vz: 0,
      speedKmh: 0,
      gear: 'D1',
      braking: false,
      boosting: false,
      inWater: false,
      submergeRatio: 0,
      carId: vehicle.getSupercarId(),
      forwardDir: new THREE.Vector3(-Math.sin(sp.yaw), 0, -Math.cos(sp.yaw)),
    });
  }
  if (streetStart && !urlAnchor && playerSystem.isOnFootActive()) {
    const {x,z,yaw}=streetStart.foot;
    window.__ZHUCHENG_PLAYER__?.teleportFoot(x,terrainField.getHeight(x,z)+.18,z,yaw);
    window.__ZHUCHENG_PLAYER__?.setLookAngles(yaw,streetStart.foot.id==='bridge' ? -.05 :
      ['huayang','liqun','plaza'].includes(streetStart.foot.id) ? .22 : .035);
  } else if (initialAnchor.id === 'heping_street' && playerSystem.isOnFootActive()) {
    // North-east pavement, just beyond the glass canopy. Look west across the junction.
    window.__ZHUCHENG_PLAYER__?.teleportFoot(-348, terrainField.getHeight(-348, 514) + .18, 514, 1.65);
    window.__ZHUCHENG_PLAYER__?.setLookAngles(1.65, -.065);
  }
  if (streetPreview && (!streetStart || urlAnchor) && initialAnchor.id === 'city_hall' && playerSystem.isOnFootActive()) {
    window.__ZHUCHENG_PLAYER__?.teleportFoot(-66, terrainField.getHeight(-66, 517.25) + .18, 517.25, Math.PI / 2);
  }
  if (urlView === 'tour') {
    camCtrl.startTour(initialAnchor.id);
  }

  // Driving keyboard state
  const input: VehicleInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    handbrake: false,
    boost: false,
  };

  const setKey = (code: string, down: boolean) => {
    if (code === 'KeyW' || code === 'ArrowUp') input.forward = down;
    if (code === 'KeyS' || code === 'ArrowDown') input.backward = down;
    if (code === 'KeyA' || code === 'ArrowLeft') input.left = down;
    if (code === 'KeyD' || code === 'ArrowRight') input.right = down;
    if (code === 'Space') input.handbrake = down;
    if (code === 'ShiftLeft' || code === 'ShiftRight') input.boost = down;
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    setKey(e.code, true);

    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyU') {
      app.classList.toggle('clean-view');
      return;
    }
    if (e.code === 'KeyM') {
      app.classList.remove('clean-view');
      showPanel(app.classList.contains('street-view'));
      return;
    }
    if (e.code === 'KeyC') {
      playerSystem?.togglePerspective();
      hud?.setCameraModeLabel(camCtrl.getMode());
    } else if (e.code === 'KeyT') {
      vehicle.setCockpitVisible(false);
      toggleTourMode();
    } else if (e.code === 'KeyN' && camCtrl.getMode() === 'tour') {
      const next = camCtrl.nextTourStop();
      if (next) hud?.showToast(`巡游下一站：【${next.name}】`);
    } else if (e.code === 'KeyG') {
      const next = vehicle.getSupercarId() === 'ferrari' ? 'koenigsegg' : 'ferrari';
      switchSupercar(next);
    } else if (e.code === 'KeyV') {
      vehicle.setCockpitVisible(false);
      cycleCuratedRefView();
    } else if (e.code === 'KeyR') {
      if (playerSystem?.isInsideInterior()) {
        hud?.showToast('从门厅走回街道，不需要按复位键');
        return;
      }
      const safe = vehicle.getLastSafePose();
      if (playerSystem?.getControlMode() === 'vehicle' && vehicle.isInWater() && safe) {
        vehicle.teleport(safe.x, safe.z, safe.yaw, safe.y);
        hud?.showToast('🛟 已将超跑从河中打捞至最近安全道路！');
      } else {
        teleportToAnchor(currentAnchor);
      }
    } else if (e.code === 'Digit1') {
      applyLighting('sunny');
    } else if (e.code === 'Digit2') {
      applyLighting('dusk');
    } else if (e.code === 'Digit3') {
      applyLighting('night');
    } else if (e.code === 'KeyP') {
      const nearest = world.findNearestAnchor(camCtrl.camera.position.x, camCtrl.camera.position.z);
      const meta = camCtrl.captureComparisonSnapshot(renderer, scene, lighting.getPreset(), nearest.anchor.name);
      hud?.showToast(`已导出核对截图 · 朝向 ${meta.headingDeg}°`);
    }
  });

  window.addEventListener('keyup', (e) => setKey(e.code, false));
  window.addEventListener('blur', () => {
    input.forward = input.backward = input.left = input.right = input.handbrake = input.boost = false;
  });
  window.addEventListener('resize', () => {
    camCtrl.onResize();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Main render + physics loop
  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsTime = 0;
  let fpsValue = 60;
  let hudTick = 0;

  let lastVehicleState = vehicle.step(1 / 60, input, true);
  let wasWaterToastShown = false;

  window.__ZHUCHENG_VEHICLE__ = {
    setCar: (id: SupercarId) => switchSupercar(id),
    teleport: (x: number, z: number, yaw: number) => {
      vehicle.teleport(x, z, yaw);
      world.updateStreaming(x, z, true);
    },
    setCruiseSpeedKmh: (kmh: number) => vehicle.setCruiseSpeedKmh(kmh),
    getState: () => ({
      x: lastVehicleState.x,
      y: lastVehicleState.y,
      z: lastVehicleState.z,
      speedKmh: lastVehicleState.speedKmh,
      inWater: lastVehicleState.inWater,
      submergeRatio: lastVehicleState.submergeRatio,
      carId: lastVehicleState.carId,
    }),
  };

  function animate(now: number) {
    requestAnimationFrame(animate);
    // A queued frame can predate performance.now() during a heavy first
    // render. Negative dt extrapolates the follow spring away from the car.
    const frameSeconds = Math.max(0, now - lastTime) / 1000;
    const dt = Math.min(frameSeconds, 0.05);
    lastTime = Math.max(lastTime, now);

    fpsFrames++;
    fpsTime += frameSeconds;
    if (fpsTime >= 0.5) {
      fpsValue = Math.round(fpsFrames / fpsTime);
      fpsFrames = 0;
      fpsTime = 0;
    }

    const drivingActive = playerSystem ? playerSystem.isDrivingActive() : true;
    const onFootActive = playerSystem ? playerSystem.isOnFootActive() : false;

    vehicle.setCockpitVisible(drivingActive && camCtrl.getMode() === 'cockpit');
    lastVehicleState = vehicle.step(dt, input, drivingActive);

    if (drivingActive && lastVehicleState.inWater && !wasWaterToastShown) {
      wasWaterToastShown = true;
      hud?.showToast('🌊 扑通！超跑落水正在下沉 · 按 R 打捞回岸边道路');
    } else if (!lastVehicleState.inWater) {
      wasWaterToastShown = false;
    }

    const elapsedSec = now * 0.001;
    const playerState = playerSystem!.update(dt, elapsedSec, lastVehicleState);
    const focus = playerSystem!.getShadowAndStreamFocus(lastVehicleState);

    const inInterior = onFootActive && !!playerState.activeInteriorId;
    if (app.classList.contains('driving') !== drivingActive) app.classList.toggle('driving', drivingActive);
    world.updateStreaming(focus.x, focus.z);
    traffic.update(dt, camCtrl.camera.position);
    vehicle.updateLocalBuildingColliders((x, z, r) => world.getNearbyBuildings(x, z, r, true));
    world.updateTime(elapsedSec);
    lighting.updateTime(elapsedSec);

    if (!onFootActive) {
      camCtrl.update(dt, lastVehicleState);
    }
    lighting.followTarget(focus.x, focus.z);

    renderer.render(scene, camCtrl.camera);

    // Refresh HUD & 2D minimap at ~20Hz for ultra-low UI overhead
    hudTick += dt;
    if (hudTick >= 0.05) {
      hudTick = 0;
      const telemetryX = onFootActive
        ? playerState.x
        : drivingActive
          ? lastVehicleState.x
          : camCtrl.camera.position.x;
      const telemetryZ = onFootActive
        ? playerState.z
        : drivingActive
          ? lastVehicleState.z
          : camCtrl.camera.position.z;
      const nearest = world.findNearestAnchor(telemetryX, telemetryZ);
      const roadInfo = world.findNearestRoadInfo(telemetryX, telemetryZ);
      const displaySpeedKmh = onFootActive ? playerState.speedMs * 3.6 : lastVehicleState.speedKmh;
      const displayGear = onFootActive
        ? playerState.locomotion === 'run'
          ? 'RUN'
          : playerState.locomotion === 'swim_move' || playerState.locomotion === 'swim_idle' || playerState.locomotion === 'dive'
            ? 'SWIM'
            : playerState.locomotion === 'climb' || playerState.locomotion === 'mantle'
              ? 'CLIMB'
              : 'FOOT'
        : lastVehicleState.gear;
      hud?.updateTelemetry(
        displaySpeedKmh,
        displayGear,
        telemetryX,
        telemetryZ,
        inInterior ? (playerState.activeInteriorName ?? '建筑室内') : roadInfo.roadName,
        inInterior ? '室内 · 步行探索' : roadInfo.district,
        nearest.anchor.name,
        nearest.distance,
        fpsValue,
        drivingActive && lastVehicleState.inWater,
      );
      if (!app.classList.contains('street-view') && !app.classList.contains('clean-view')) minimap.render(
        onFootActive ? playerState.x : lastVehicleState.x,
        onFootActive ? playerState.z : lastVehicleState.z,
        onFootActive ? playerState.yaw : lastVehicleState.yaw,
        lighting.getPreset(),
        onFootActive ? { x: lastVehicleState.x, z: lastVehicleState.z } : null,
      );
    }
  }

  requestAnimationFrame(animate);
}

bootstrap().catch((err) => {
  console.error('[Zhucheng3D] Fatal bootstrap error:', err);
  const el = document.getElementById('location-label');
  if (el) el.textContent = `加载失败: ${err.message}`;
});
