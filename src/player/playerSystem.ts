import * as THREE from 'three';
import { AnchorSpec, LightingPreset, WorldManifest } from '../types/world';
import { WorldManager } from '../world/worldManager';
import { WaterPhysicsMap } from '../world/waterPhysics';
import { terrainField } from '../world/terrain';
import { TrafficSystem } from '../world/traffic';
import { VehicleController, VehicleState } from '../vehicle/vehicleController';
import { CameraController } from '../camera/cameraController';
import { CharacterModel } from './characterModel';
import { PlayerEffects } from './playerEffects';
import { WorldCollisionEngine } from './worldCollision';
import { PlayerController } from './playerController';
import { EnterableBuildingsManager } from './enterableBuildings';
import { PlayerCamera } from './playerCamera';
import { VehicleSummonManager } from './vehicleSummon';
import { PlayerHud } from './playerHud';
import {
  BuildingDoorPortal,
  CapStyle,
  ControlMode,
  InteractPrompt,
  PerspectiveMode,
  PlayerInput,
  PlayerState,
} from './types';

export interface PlayerSystemDeps {
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  manifest: WorldManifest;
  world: WorldManager;
  traffic: TrafficSystem;
  waterPhysics: WaterPhysicsMap;
  vehicle: VehicleController;
  camCtrl: CameraController;
  showToast: (msg: string) => void;
  onCameraModeChange: (label: string) => void;
}

declare global {
  interface Window {
    __ZHUCHENG_PLAYER__?: {
      setControlMode: (mode: ControlMode) => void;
      setPerspective: (pov: PerspectiveMode) => void;
      setCapStyle: (style: CapStyle) => void;
      teleportFoot: (x: number, y: number, z: number, yaw?: number) => void;
      setLookAngles: (yaw: number, pitch: number) => void;
      summonVehicle: () => void;
      enterVehicle: () => boolean;
      exitVehicle: () => boolean;
      enterPortal: (portalId: string) => boolean;
      exitInterior: () => boolean;
      setSimulatedInput: (partial: Partial<PlayerInput> | null) => void;
      getState: () => PlayerState;
      getPortals: () => readonly BuildingDoorPortal[];
    };
  }
}

export class PlayerSystem {
  readonly character: CharacterModel;
  readonly effects: PlayerEffects;
  readonly buildings: EnterableBuildingsManager;
  readonly collision: WorldCollisionEngine;
  readonly controller: PlayerController;
  readonly playerCamera: PlayerCamera;
  readonly summonMgr: VehicleSummonManager;
  readonly playerHud: PlayerHud;

  private readonly deps: PlayerSystemDeps;
  private controlMode: ControlMode = 'foot';
  private perspective: PerspectiveMode = 'third';
  private lastVehicleState: VehicleState | null = null;
  private lastPlayerState: PlayerState;

  private readonly input: PlayerInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
    jumpPressed: false,
    dive: false,
    climbPressed: false,
  };
  private simulatedInput: Partial<PlayerInput> | null = null;

  private nearbyPortal: BuildingDoorPortal | null = null;
  private portalScanTimer = 0;
  private hudSyncTimer = 0;

  constructor(deps: PlayerSystemDeps) {
    this.deps = deps;

    this.character = new CharacterModel();
    this.effects = new PlayerEffects();
    this.buildings = new EnterableBuildingsManager(deps.manifest);
    this.collision = new WorldCollisionEngine(deps.world, this.buildings.exteriorAdditionsGroup);
    this.controller = new PlayerController(
      this.collision,
      deps.waterPhysics,
      deps.manifest.boundsLocal,
      this.effects,
    );
    this.summonMgr = new VehicleSummonManager();

    this.playerCamera = new PlayerCamera(deps.canvas, {
      onPointerLockChange: (locked) => {
        this.playerHud.setPointerLocked(locked);
        if (locked) {
          this.deps.showToast('🖱 已锁定鼠标自由环顾 · 按 Esc 释放光标');
        }
      },
      onAutoPerspectiveSwitch: (next) => {
        this.setPerspective(next, false);
      },
    });

    this.playerHud = new PlayerHud({
      onToggleControlMode: () => this.toggleControlModeQuick(),
      onTogglePerspective: () => this.togglePerspective(),
      onSummonVehicle: () => this.summonVehicle(),
      onToggleFreeCam: () => this.toggleFreeCam(),
      onCycleCapStyle: () => this.cycleCapStyle(),
      onInteractClick: () => this.triggerInteract(),
      onExitInterior: () => this.exitInterior(),
      onTogglePointerLock: () => {
        if (this.playerCamera.isPointerLocked()) {
          this.playerCamera.exitPointerLock();
        } else {
          this.playerCamera.requestPointerLock();
        }
      },
    });

    // Attach all player-domain groups cleanly to scene
    deps.scene.add(this.character.root);
    deps.scene.add(this.effects.group);
    deps.scene.add(this.buildings.exteriorAdditionsGroup);
    deps.scene.add(this.buildings.interiorGroup);
    deps.scene.add(this.summonMgr.fxGroup);

    const snap = this.controller.getStateSnapshot();
    this.lastPlayerState = {
      ...snap,
      pitch: this.playerCamera.getPitch(),
      controlMode: this.controlMode,
      perspective: this.perspective,
      activeInteriorId: null,
      activeInteriorName: null,
      nearbyPrompt: null,
      vehicleDistance: 0,
    };

    this.bindInputListeners();
    this.exposeDebugHandle();
  }

  private bindInputListeners(): void {
    const updateKey = (code: string, down: boolean) => {
      if (code === 'KeyW' || code === 'ArrowUp') this.input.forward = down;
      if (code === 'KeyS' || code === 'ArrowDown') this.input.backward = down;
      if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = down;
      if (code === 'KeyD' || code === 'ArrowRight') this.input.right = down;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.sprint = down;
      if (code === 'Space') {
        if (down && !this.input.jump) this.input.jumpPressed = true;
        this.input.jump = down;
      }
      if (code === 'ControlLeft' || code === 'ControlRight') this.input.dive = down;
    };

    window.addEventListener('keydown', (e) => {
      updateKey(e.code, true);
      if (e.repeat) return;

      if (e.code === 'KeyE' && this.isOnFootActive()) {
        this.input.climbPressed = true;
      } else if (e.code === 'KeyF') {
        this.triggerInteract();
      } else if (e.code === 'KeyB') {
        this.summonVehicle();
      } else if (e.code === 'KeyH' && this.controlMode === 'foot') {
        this.cycleCapStyle();
      } else if (e.code === 'KeyX') {
        this.toggleFreeCam();
      }
    });

    window.addEventListener('keyup', (e) => updateKey(e.code, false));

    window.addEventListener('blur', () => {
      this.input.forward = false;
      this.input.backward = false;
      this.input.left = false;
      this.input.right = false;
      this.input.sprint = false;
      this.input.jump = false;
      this.input.dive = false;
    });
  }

  private exposeDebugHandle(): void {
    window.__ZHUCHENG_PLAYER__ = {
      setControlMode: (mode: ControlMode) => {
        if (mode === 'vehicle') {
          this.enterVehicle(true);
        } else if (this.lastVehicleState) {
          this.exitVehicle(this.lastVehicleState);
        } else {
          this.setFootModeImmediate();
        }
      },
      setPerspective: (pov: PerspectiveMode) => this.setPerspective(pov, false),
      setCapStyle: (style: CapStyle) => {
        this.character.setCapStyle(style);
        this.playerHud.setCapStyle(style);
      },
      teleportFoot: (x: number, y: number, z: number, yaw?: number) => {
        if (this.controlMode !== 'foot') {
          this.setFootModeImmediate();
        }
        if (this.deps.camCtrl.getMode() === 'free' || this.deps.camCtrl.getMode() === 'tour') {
          this.deps.camCtrl.setMode('follow');
        }
        const targetYaw = yaw ?? this.playerCamera.getYaw();
        this.deps.world.updateStreaming(x, z, true);
        this.collision.updateFocus(x, y, z, true);
        this.controller.teleport(x, y, z, targetYaw);
        this.playerCamera.snapToPlayer(x, y, z, targetYaw, -0.14);
        this.playerCamera.setActive(true);
        this.syncCharacterImmediate();
      },
      setLookAngles: (yaw: number, pitch: number) => {
        this.playerCamera.setAngles(yaw, pitch);
      },
      summonVehicle: () => this.summonVehicle(),
      enterVehicle: () => this.enterVehicle(true),
      exitVehicle: () => (this.lastVehicleState ? this.exitVehicle(this.lastVehicleState) : false),
      enterPortal: (portalId: string) => {
        const portal = this.buildings.getPortals().find((p) => p.id === portalId);
        if (!portal) return false;
        this.enterBuilding(portal);
        return true;
      },
      exitInterior: () => this.exitInterior(),
      setSimulatedInput: (partial) => {
        this.simulatedInput = partial;
      },
      getState: () => ({ ...this.lastPlayerState }),
      getPortals: () => this.buildings.getPortals(),
    };
  }

  private setFootModeImmediate(): void {
    this.controlMode = 'foot';
    this.character.setVisible(true);
    this.character.setFirstPerson(this.perspective === 'first');
    this.deps.vehicle.setCockpitVisible(false);
    this.playerCamera.setPerspective(this.perspective);
    this.playerCamera.setActive(true);
  }

  private syncCharacterImmediate(): void {
    const snap = this.controller.getStateSnapshot();
    this.lastPlayerState = {
      ...this.lastPlayerState,
      ...snap,
      pitch: this.playerCamera.getPitch(),
      controlMode: this.controlMode,
      perspective: this.perspective,
    };
    this.character.root.position.set(snap.x, snap.y, snap.z);
    this.character.root.rotation.y = snap.yaw;
    this.character.update(0.016, this.lastPlayerState, this.playerCamera.getPitch());
  }

  /** Initialize mode from URL query params while preserving 100% compatibility with existing verify_views.mjs */
  applyInitialUrlParams(urlParams: URLSearchParams, anchor: AnchorSpec): void {
    const urlView = urlParams.get('view');
    const urlMode = urlParams.get('mode');
    const urlPov = urlParams.get('pov');

    // Explicit legacy vehicle/free/tour views keep exact original behavior for verify_views.mjs!
    if (urlView === 'follow' || urlView === 'cockpit' || urlView === 'fly' || urlView === 'tour') {
      this.controlMode = 'vehicle';
      this.perspective = urlView === 'cockpit' ? 'first' : 'third';
      this.character.setVisible(false);
      this.playerCamera.setActive(false);
      return;
    }

    // Walk deep-links OR default startup experience -> On-Foot Exploration right next to parked supercar!
    if (urlMode === 'vehicle') {
      this.controlMode = 'vehicle';
      this.perspective = urlPov === 'first' ? 'first' : 'third';
      this.character.setVisible(false);
      this.playerCamera.setActive(false);
      this.deps.camCtrl.setMode(this.perspective === 'first' ? 'cockpit' : 'follow');
      this.deps.vehicle.setCockpitVisible(this.perspective === 'first');
    } else {
      this.controlMode = 'foot';
      this.perspective = urlView === 'walk_fp' || urlPov === 'first' ? 'first' : 'third';
      this.spawnOnFootNearAnchor(anchor);
    }
  }

  /** Spawn player standing neatly beside the supercar facing the landmark */
  spawnOnFootNearAnchor(anchor: AnchorSpec): void {
    if (this.buildings.getActiveInterior()) {
      this.exitInterior(true);
    }

    const sx = anchor.spawn.x;
    const sz = anchor.spawn.z;
    const syaw = anchor.spawn.yaw;

    // Place character 3.1m to the side of the parked supercar (preferring the side facing the landmark)
    const rx = Math.cos(syaw);
    const rz = -Math.sin(syaw);
    const toLandmarkX = anchor.x - sx;
    const toLandmarkZ = anchor.z - sz;
    const sideSign = toLandmarkX * rx + toLandmarkZ * rz >= 0 ? 1 : -1;

    const px = sx + rx * sideSign * 3.1;
    const pz = sz + rz * sideSign * 3.1;
    // Face toward the landmark so player immediately sees Chaoran Tai / Museum / Pavilion ahead!
    const faceYaw = Math.atan2(-(anchor.x - px), -(anchor.z - pz));

    this.deps.world.updateStreaming(px, pz, true);
    const baseTerrainY = terrainField.getWalkableHeight(px, pz);
    this.collision.updateFocus(px, baseTerrainY, pz, true);
    const g = this.collision.sampleGround(px, baseTerrainY + 0.3, pz, 2.2, 0.3);
    const py = g.hit && g.walkable && g.y < baseTerrainY + 2.5 ? Math.max(g.y, baseTerrainY) : baseTerrainY;

    this.controlMode = 'foot';
    this.character.setVisible(true);
    this.character.setFirstPerson(this.perspective === 'first');
    this.deps.vehicle.setCockpitVisible(false);

    this.controller.teleport(px, py, pz, faceYaw);
    this.playerCamera.setPerspective(this.perspective);
    this.playerCamera.snapToPlayer(px, py, pz, faceYaw, -0.14);
    this.playerCamera.setActive(true);
    this.syncCharacterImmediate();

    // Ensure camCtrl isn't in 'free' so wheel zoom belongs to playerCamera
    if (this.deps.camCtrl.getMode() === 'free' || this.deps.camCtrl.getMode() === 'tour') {
      this.deps.camCtrl.setMode('follow');
    }
  }

  onAnchorTeleport(anchor: AnchorSpec): void {
    if (this.buildings.getActiveInterior()) {
      this.exitInterior(true);
    }
    if (this.controlMode === 'foot') {
      this.spawnOnFootNearAnchor(anchor);
    }
  }

  getControlMode(): ControlMode {
    return this.controlMode;
  }

  getPerspective(): PerspectiveMode {
    return this.perspective;
  }

  isInsideInterior(): boolean {
    return this.buildings.getActiveInterior() !== null;
  }

  isFreeOrTourCamera(): boolean {
    const m = this.deps.camCtrl.getMode();
    return m === 'free' || m === 'tour';
  }

  isOnFootActive(): boolean {
    return this.controlMode === 'foot' && !this.isFreeOrTourCamera();
  }

  isDrivingActive(): boolean {
    return this.controlMode === 'vehicle' && !this.isFreeOrTourCamera();
  }

  applyLighting(preset: LightingPreset): void {
    this.buildings.applyLighting(preset);
  }

  cycleCapStyle(): void {
    const cur = this.character.getCapStyle();
    const next: CapStyle = cur === 'worn' ? 'floating' : cur === 'floating' ? 'off' : 'worn';
    this.character.setCapStyle(next);
    this.playerHud.setCapStyle(next);
    this.deps.showToast(
      next === 'worn'
        ? '🎓 学士帽：佩戴模式'
        : next === 'floating'
          ? '🎓 学士帽：原画悬浮模式'
          : '🎓 学士帽：已收起',
    );
  }

  setPerspective(pov: PerspectiveMode, showToast = true): void {
    this.perspective = pov;

    // Exit free/tour camera cleanly when switching 1P/3P
    if (this.isFreeOrTourCamera()) {
      this.deps.camCtrl.setMode(pov === 'first' ? 'cockpit' : 'follow', this.lastVehicleState ?? undefined);
    }

    if (this.controlMode === 'foot') {
      this.playerCamera.setPerspective(pov);
      this.playerCamera.setActive(true);
      this.character.setVisible(true);
      this.character.setFirstPerson(pov === 'first');
      this.deps.vehicle.setCockpitVisible(false);
      this.deps.onCameraModeChange(pov === 'first' ? '第一人称步行' : '第三人称步行');
      if (showToast) {
        this.deps.showToast(
          pov === 'first'
            ? '👤 已切换至真人第一人称行走视角（WASD 行走 / 鼠标拖拽或双击锁视角）'
            : '🎥 已切换至真人第三人称行走视角（滚轮缩放视距）',
        );
      }
    } else {
      const targetCam = pov === 'first' ? 'cockpit' : 'follow';
      this.deps.camCtrl.setMode(targetCam, this.lastVehicleState ?? undefined);
      this.deps.vehicle.setCockpitVisible(pov === 'first');
      this.playerCamera.setActive(false);
      this.deps.onCameraModeChange(targetCam);
      if (showToast) {
        this.deps.showToast(
          pov === 'first'
            ? '🚘 已切换至超跑第一人称驾驶舱视角'
            : '🎥 已切换至超跑第三人称跟随驾驶视角',
        );
      }
    }
    this.lastPlayerState = { ...this.lastPlayerState, perspective: this.perspective };
    this.playerHud.update(this.lastPlayerState, this.isFreeOrTourCamera());
  }

  /** Universal `C` key handler: cleanly switches Third-Person <-> First-Person in both foot & vehicle modes */
  togglePerspective(): void {
    if (this.isFreeOrTourCamera()) {
      this.setPerspective(this.perspective, true);
      return;
    }
    this.setPerspective(this.perspective === 'third' ? 'first' : 'third', true);
  }

  toggleFreeCam(): void {
    if (this.isInsideInterior()) {
      this.deps.showToast('🏛 室内探索不支持高空自由航拍，请先按 F 离开建筑');
      return;
    }
    if (this.deps.camCtrl.getMode() === 'free') {
      this.setPerspective(this.perspective, true);
    } else {
      this.playerCamera.setActive(false);
      this.deps.vehicle.setCockpitVisible(false);
      this.deps.camCtrl.setMode('free');
      this.deps.showToast('🕊 已切换至自由航拍探索镜头（WASD/QE 飞行，按 C 或 X 返回角色）');
    }
  }

  summonVehicle(): void {
    if (this.isInsideInterior()) {
      this.deps.showToast('🏛 请先离开室内，再按 B 召唤超跑');
      return;
    }
    if (this.controlMode === 'vehicle') {
      this.deps.showToast('🏎 您已经在驾驶超跑中（按 F 下车，按 G 切换车型）');
      return;
    }
    const pos = this.controller.getPosition();
    const nearby = this.deps.world.getNearbyBuildings(pos.x, pos.z, 75, true);
    const outcome = this.summonMgr.summonNearPlayer(
      pos.x,
      pos.y,
      pos.z,
      this.playerCamera.getYaw(),
      this.deps.vehicle,
      this.deps.waterPhysics,
      this.collision,
      nearby,
    );
    this.deps.showToast(outcome.message);
  }

  enterVehicle(forceEvenIfFar = false): boolean {
    if (this.isInsideInterior()) {
      this.deps.showToast('🏛 请先离开室内再上车');
      return false;
    }
    const vState = this.lastVehicleState;
    if (!vState) return false;
    const pos = this.controller.getPosition();
    const dist = Math.hypot(vState.x - pos.x, vState.z - pos.z);
    if (!forceEvenIfFar && dist > 5.4) {
      this.deps.showToast(`🏎 超跑距离 ${Math.round(dist)}m · 按 B 一键召唤至身旁`);
      return false;
    }

    this.controlMode = 'vehicle';
    this.character.setVisible(false);
    this.playerCamera.setActive(false);

    const targetCam = this.perspective === 'first' ? 'cockpit' : 'follow';
    this.deps.camCtrl.setMode(targetCam, vState);
    if (targetCam === 'follow') {
      this.deps.camCtrl.snapToVehicle(vState);
    }
    this.deps.vehicle.setCockpitVisible(targetCam === 'cockpit');

    const spec = this.deps.vehicle.getSupercarSpec();
    this.deps.showToast(`🏎 已上车驾驶【${spec.name}】· 按 C 切换1P/3P，按 F 下车`);
    this.lastPlayerState = { ...this.lastPlayerState, controlMode: 'vehicle', perspective: this.perspective, nearbyPrompt: null };
    this.playerHud.update(this.lastPlayerState, this.isFreeOrTourCamera());
    return true;
  }

  exitVehicle(vState: VehicleState): boolean {
    if (this.controlMode !== 'vehicle') return false;

    const exitPose = this.summonMgr.computeSafeExitPose(vState, this.collision, this.deps.waterPhysics);
    this.controlMode = 'foot';
    this.deps.vehicle.setCockpitVisible(false);
    if (this.deps.camCtrl.getMode() === 'cockpit' || this.deps.camCtrl.getMode() === 'free') {
      this.deps.camCtrl.setMode('follow');
    }

    this.collision.updateFocus(exitPose.x, exitPose.y, exitPose.z, true);
    this.controller.teleport(exitPose.x, exitPose.y, exitPose.z, exitPose.yaw);
    this.character.setVisible(true);
    this.character.setFirstPerson(this.perspective === 'first');
    this.playerCamera.setPerspective(this.perspective);
    this.playerCamera.snapToPlayer(exitPose.x, exitPose.y, exitPose.z, exitPose.yaw, -0.14);
    this.playerCamera.setActive(true);
    this.syncCharacterImmediate();

    this.deps.showToast('🚶 已下车切换为徒步探索 · 按 B 随时召唤座驾，按 F 再次上车');
    this.playerHud.update(this.lastPlayerState, this.isFreeOrTourCamera());
    return true;
  }

  /** Clicking the top-center mode button smoothly boards/exits (auto-summoning if car is far away) */
  toggleControlModeQuick(): void {
    if (this.isFreeOrTourCamera()) {
      this.setPerspective(this.perspective, false);
    }
    if (this.controlMode === 'vehicle') {
      if (this.lastVehicleState) this.exitVehicle(this.lastVehicleState);
      return;
    }
    if (this.isInsideInterior()) {
      this.exitInterior();
      return;
    }
    const vState = this.lastVehicleState;
    const pos = this.controller.getPosition();
    if (vState && Math.hypot(vState.x - pos.x, vState.z - pos.z) > 12) {
      this.summonVehicle();
    }
    this.enterVehicle(true);
  }

  private enterBuilding(portal: BuildingDoorPortal): void {
    const pos = this.controller.getPosition();
    const returnPose = {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw: this.playerCamera.getYaw(),
    };

    this.playerHud.flashTransition(260);
    const spawn = this.buildings.enterBuilding(portal, returnPose);

    // Hide exterior city layers so interior lighting & shadow maps are 100% crisp and glitch-free
    this.deps.world.root.visible = false;
    this.deps.traffic.group.visible = false;
    this.deps.vehicle.setAllVisible(false);
    this.buildings.exteriorAdditionsGroup.visible = false;
    this.summonMgr.fxGroup.visible = false;
    this.buildings.interiorGroup.visible = true;

    this.collision.setInteriorOverride(this.buildings.interiorGroup);
    this.collision.updateFocus(spawn.spawnX, spawn.spawnY, spawn.spawnZ, true);
    this.controller.teleport(spawn.spawnX, spawn.spawnY, spawn.spawnZ, spawn.spawnYaw);
    this.playerCamera.snapToPlayer(spawn.spawnX, spawn.spawnY, spawn.spawnZ, spawn.spawnYaw, -0.1);
    this.syncCharacterImmediate();

    this.deps.showToast(`🏛 已进入【${portal.name}】· 可上下室内楼梯参观，回到门口按 F 离开`);
  }

  exitInterior(silent = false): boolean {
    const ret = this.buildings.exitBuilding();
    if (!ret) return false;

    if (!silent) this.playerHud.flashTransition(240);

    // Restore exterior city layers
    this.buildings.interiorGroup.visible = false;
    this.deps.world.root.visible = true;
    this.deps.traffic.group.visible = true;
    this.deps.vehicle.setAllVisible(true);
    this.buildings.exteriorAdditionsGroup.visible = true;

    this.collision.setInteriorOverride(null);
    this.deps.world.updateStreaming(ret.x, ret.z, true);
    this.collision.updateFocus(ret.x, ret.y, ret.z, true);
    this.controller.teleport(ret.x, ret.y, ret.z, ret.yaw);
    this.playerCamera.snapToPlayer(ret.x, ret.y, ret.z, ret.yaw, -0.14);
    this.syncCharacterImmediate();

    if (!silent) {
      this.deps.showToast('🚪 已走出建筑回到诸城街景');
    }
    return true;
  }

  /** Context-sensitive `F` key interaction: exit vehicle / enter or exit building / enter vehicle */
  triggerInteract(): void {
    if (this.isFreeOrTourCamera()) return;

    if (this.controlMode === 'vehicle') {
      if (this.lastVehicleState) {
        this.exitVehicle(this.lastVehicleState);
      }
      return;
    }

    // On foot inside an enterable building interior
    if (this.isInsideInterior()) {
      const pos = this.controller.getPosition();
      if (this.buildings.isNearActiveExit(pos.x, pos.y, pos.z)) {
        this.exitInterior();
      } else {
        this.deps.showToast('🚪 走到发光出口地垫处按 F，或点击顶部「离开建筑」按钮返回室外');
      }
      return;
    }

    // On foot outdoors: compare vehicle proximity vs nearby enterable door portal
    const pos = this.controller.getPosition();
    const vState = this.lastVehicleState;
    const vDist = vState ? Math.hypot(vState.x - pos.x, vState.z - pos.z) : Infinity;
    const vVertDiff = vState ? Math.abs(vState.y - pos.y) : Infinity;
    const canBoardCar = vDist <= 5.0 && vVertDiff <= 2.6;

    const portal = this.nearbyPortal;
    const portalDist = portal ? Math.hypot(portal.x - pos.x, portal.z - pos.z) : Infinity;

    if (canBoardCar && (!portal || vDist <= portalDist + 0.6)) {
      this.enterVehicle(false);
    } else if (portal) {
      this.enterBuilding(portal);
    } else if (vState) {
      this.deps.showToast(`🚗 超跑距离 ${Math.round(vDist)}m · 按 B 一键召唤至身旁，或走近建筑门口按 F 进入`);
    }
  }

  /** Main per-frame update called from src/main.ts animate() */
  update(dt: number, elapsedSec: number, vehicleState: VehicleState): PlayerState {
    this.lastVehicleState = vehicleState;

    // Update animated summon glide & beacons, building doorway rings, and player particle pools
    this.summonMgr.update(dt, this.deps.vehicle);
    this.buildings.updateTime(elapsedSec);
    const pPos = this.controller.getPosition();
    const localWaterY = this.isInsideInterior()
      ? -100
      : terrainField.getWaterSurfaceY(pPos.x, pPos.z);
    this.effects.update(dt, localWaterY);

    const freeOrTour = this.isFreeOrTourCamera();
    const onFootActive = this.controlMode === 'foot' && !freeOrTour;
    this.playerCamera.setActive(onFootActive);

    if (this.controlMode === 'foot') {
      const mergedInput: PlayerInput = this.simulatedInput
        ? { ...this.input, ...this.simulatedInput }
        : this.input;

      const activeInput: PlayerInput = onFootActive
        ? mergedInput
        : {
            forward: false,
            backward: false,
            left: false,
            right: false,
            sprint: false,
            jump: false,
            jumpPressed: false,
            dive: false,
            climbPressed: false,
          };

      const snap = this.controller.step(dt, activeInput, this.playerCamera.getYaw(), this.perspective);

      // Consume one-shot edge-triggered button presses (both real keyboard and simulated test inputs)
      this.input.jumpPressed = false;
      this.input.climbPressed = false;
      if (this.simulatedInput) {
        if (this.simulatedInput.jumpPressed) this.simulatedInput.jumpPressed = false;
        if (this.simulatedInput.climbPressed) this.simulatedInput.climbPressed = false;
      }

      // Scan nearby enterable doorways at ~10Hz
      this.portalScanTimer += dt;
      if (this.portalScanTimer >= 0.1) {
        this.portalScanTimer = 0;
        if (!this.isInsideInterior()) {
          const nearbyBldgs = this.deps.world.getNearbyBuildings(snap.x, snap.z, 32);
          this.nearbyPortal = this.buildings.findNearbyDoorPortal(snap.x, snap.y, snap.z, nearbyBldgs);
        } else {
          this.nearbyPortal = null;
        }
      }

      const vDist = Math.hypot(vehicleState.x - snap.x, vehicleState.z - snap.z);
      const vVertDiff = Math.abs(vehicleState.y - snap.y);
      const activeInterior = this.buildings.getActiveInterior();

      let prompt: InteractPrompt | null = null;
      if (activeInterior) {
        if (this.buildings.isNearActiveExit(snap.x, snap.y, snap.z)) {
          prompt = {
            kind: 'exit_building',
            key: 'F',
            label: `离开 ${activeInterior.name}`,
            sublabel: '返回诸城室外街景',
          };
        }
      } else {
        const canCar = vDist <= 5.0 && vVertDiff <= 2.6;
        const pDist = this.nearbyPortal
          ? Math.hypot(this.nearbyPortal.x - snap.x, this.nearbyPortal.z - snap.z)
          : Infinity;

        if (canCar && (!this.nearbyPortal || vDist <= pDist + 0.6)) {
          const spec = this.deps.vehicle.getSupercarSpec();
          prompt = {
            kind: 'vehicle',
            key: 'F',
            label: `上车驾驶 · ${spec.name}`,
            sublabel: '上车后按 C 切换第三/第一人称驾驶 · 按 G 换车',
            distance: vDist,
          };
        } else if (this.nearbyPortal) {
          prompt = {
            kind: 'enter_building',
            key: 'F',
            label: `进入 ${this.nearbyPortal.name}`,
            sublabel: this.nearbyPortal.subtitle,
            distance: pDist,
          };
        } else if (snap.locomotion !== 'climb' && snap.locomotion !== 'mantle' && !snap.inWater) {
          // Subtle climb hint when standing directly facing a climbable wall!
          const fx = -Math.sin(snap.yaw);
          const fz = -Math.cos(snap.yaw);
          const wall = this.collision.probeClimbWall(snap.x, snap.y, snap.z, fx, fz, 0.85);
          if (wall.hit && wall.climbable) {
            prompt = {
              kind: 'climb',
              key: 'E',
              label: '攀爬墙体 / 建筑外立面',
              sublabel: '按 E 抓住墙面攀爬 · 或按 Space 跳起攀爬/翻越',
            };
          }
        }
      }

      this.lastPlayerState = {
        ...snap,
        pitch: this.playerCamera.getPitch(),
        controlMode: this.controlMode,
        perspective: this.perspective,
        activeInteriorId: activeInterior?.id ?? null,
        activeInteriorName: activeInterior?.name ?? null,
        nearbyPrompt: prompt,
        vehicleDistance: vDist,
      };

      // Update 3D character transform & procedural animation
      this.character.root.position.set(snap.x, snap.y, snap.z);
      this.character.root.rotation.y = snap.yaw;
      this.character.update(dt, this.lastPlayerState, this.playerCamera.getPitch());

      // Drive camera directly when on foot and not in free/tour flyover
      if (onFootActive) {
        const eyeH = this.character.getEyeHeight(snap.locomotion);
        this.playerCamera.update(dt, this.lastPlayerState, eyeH, this.deps.camCtrl.camera, this.collision);
      }
    } else {
      // Driving mode: keep player telemetry synced to vehicle position
      this.input.jumpPressed = false;
      this.input.climbPressed = false;
      this.lastPlayerState = {
        ...this.lastPlayerState,
        x: vehicleState.x,
        y: vehicleState.y,
        z: vehicleState.z,
        vx: vehicleState.vx,
        vy: 0,
        vz: vehicleState.vz,
        yaw: vehicleState.yaw,
        speedMs: vehicleState.speedKmh / 3.6,
        grounded: !vehicleState.inWater,
        inWater: vehicleState.inWater,
        headUnderwater: false,
        controlMode: 'vehicle',
        perspective: this.perspective,
        activeInteriorId: null,
        activeInteriorName: null,
        nearbyPrompt: null,
        vehicleDistance: 0,
      };
    }

    // Update HUD smoothly at ~20Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.playerHud.update(this.lastPlayerState, freeOrTour);
    }

    return this.lastPlayerState;
  }

  getState(): PlayerState {
    return this.lastPlayerState;
  }

  /** World focus position for chunk streaming & directional shadow frustum tracking */
  getShadowAndStreamFocus(vehicleState: VehicleState): { x: number; z: number; yaw: number } {
    if (this.isInsideInterior()) {
      return { x: 0, z: 0, yaw: this.lastPlayerState.yaw };
    }
    if (this.isOnFootActive()) {
      return { x: this.lastPlayerState.x, z: this.lastPlayerState.z, yaw: this.lastPlayerState.yaw };
    }
    if (this.isDrivingActive()) {
      return {
        x: vehicleState.x + vehicleState.vx * 1.35,
        z: vehicleState.z + vehicleState.vz * 1.35,
        yaw: vehicleState.yaw,
      };
    }
    const camPos = this.deps.camCtrl.camera.position;
    return { x: camPos.x, z: camPos.z, yaw: vehicleState.yaw };
  }
}
