import * as THREE from 'three';
import { AnchorSpec, CameraMode, LightingPreset, WorldManifest } from '../types/world';
import { VehicleState } from '../vehicle/vehicleController';

export interface CameraSnapshotMetadata {
  timestamp: string;
  mode: CameraMode;
  lighting: LightingPreset;
  nearestAnchor: string;
  wgs84: { lat: number; lon: number };
  cameraPos: [number, number, number];
  lookAt: [number, number, number];
  headingDeg: number;
  fov: number;
}

export interface CuratedRefView {
  label: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
}

/** Curated street-view & showcase comparison poses matched directly to refs/<landmark>/ */
export const CURATED_REF_VIEWS: Record<string, CuratedRefView[]> = {
  chaoran_tai: [
    { label: '北关路正视 · 汉白玉竖匾 (对标 02_street_front)', pos: [-57.0, 4.5, 229.0], lookAt: [-57.6, 10.5, 175.0], fov: 56 },
    { label: '北关路东北侧视 · 得利斯世纪城天际线 (对标 03_street_context)', pos: [-115.0, 6.0, 228.0], lookAt: [-45.0, 11.0, 174.0], fov: 56 },
    { label: '东南高空俯瞰 · 东角楼与城台全貌', pos: [-15.0, 26.0, 238.0], lookAt: [-57.6, 10.0, 172.0], fov: 56 },
  ],
  weifang_tech_college: [
    { label: '和平街西大门正视 · 白色飞拱与红顶主楼 (对标 02_street_front)', pos: [-168.0, 4.2, -4812.0], lookAt: [-120.0, 9.0, -4817.6], fov: 56 },
    { label: '和平街侧视 · 石狮与实训楼 (对标 03_street_context)', pos: [-175.0, 5.5, -4770.0], lookAt: [-130.0, 9.5, -4820.0], fov: 56 },
    { label: '校园航拍全景 · H形教学楼/球场/操场', pos: [-205.0, 62.0, -4745.0], lookAt: [-95.0, 8.0, -4820.0], fov: 56 },
  ],
  weihe_bridge: [
    { label: '桥面玉兰华灯长镜头 · 跨潍河主桥 (对标 参考图/417_13)', pos: [318.0, 5.0, -3526.0], lookAt: [560.0, 5.5, -3512.0], fov: 56 },
    { label: '南岸斜侧望桥 · 汉白玉栏杆与水面倒影 (对标 实拍全景)', pos: [364.0, 26.0, -3453.0], lookAt: [460.0, 4.0, -3520.0], fov: 56 },
  ],
  weihe_park: [
    { label: '凤凰半岛广场全景 · 动态音乐喷泉与潍河水域', pos: [-91.5, 22.0, -2816.7], lookAt: [-31.5, 6.0, -2896.7], fov: 56 },
    { label: '亲水木栈观光平台视角 · 远眺潍河大桥', pos: [-125.0, 10.5, -2785.0], lookAt: [-15.0, 5.0, -2890.0], fov: 56 },
  ],
  dinosaur_park: [
    { label: '恐龙博物馆正立面 · 三阶金字塔与钢构幕墙', pos: [-1375.0, 16.0, -1158.0], lookAt: [-1343.0, 13.0, -1098.0], fov: 56 },
    { label: '恐龙雕塑草坪与公园湖景全景', pos: [-1362.9, 26.0, -1208.0], lookAt: [-1422.9, 8.0, -1268.0], fov: 56 },
  ],
  heping_street: [
    { label: '人民东路武汉级沿街商铺 · 弧形阳台与悬挑侧招 (对标 415_13)', pos: [-332.0, 4.4, 534.0], lookAt: [-292.0, 5.5, 520.0], fov: 56 },
    { label: '和平街 × 人民东路十字路口俯瞰', pos: [-298.2, 22.0, 591.4], lookAt: [-360.2, 8.0, 533.4], fov: 56 },
  ],
  fengxiang_lakeside: [
    { label: '枫香湖畔滨水栈道与高层塔楼全景 (对标 413_13)', pos: [1030.0, 18.0, 2630.0], lookAt: [1180.0, 20.0, 2560.0], fov: 56 },
    { label: '入口水景广场与双檐六角亭视角', pos: [1117.3, 24.0, 2521.1], lookAt: [1182.3, 8.0, 2576.1], fov: 56 },
  ],
  fanhua_high_school: [
    { label: 'S220 龙华街东大门正视 · 中轴礼仪广场 (对标 02_street_front)', pos: [1945.0, 8.5, 5518.0], lookAt: [1860.0, 10.0, 5490.0], fov: 56 },
    { label: '南湖校区校园全景俯瞰 · 院落教学楼与操场', pos: [1995.0, 115.0, 5600.0], lookAt: [1820.0, 10.0, 5480.0], fov: 56 },
  ],
};

export interface TourStatus {
  active: boolean;
  anchor: AnchorSpec;
  stopIndex: number;
  totalStops: number;
  phase: 'orbit' | 'glide';
}

declare global {
  interface Window {
    __ZHUCHENG_CAMERA__?: {
      setPose: (pos: [number, number, number], lookAt: [number, number, number], fov?: number) => void;
      flyToAnchorPreset: (anchorId: string) => void;
      setRefView: (anchorId: string, index?: number) => string | null;
      startTour: () => void;
      stopTour: () => void;
      getPose: () => { pos: [number, number, number]; lookAt: [number, number, number]; fov: number };
    };
  }
}

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 'follow';

  // Follow-camera spring state
  private readonly smoothedPos = new THREE.Vector3(0, 8, 16);
  private readonly smoothedLook = new THREE.Vector3(0, 1.5, 0);
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;

  // Free-camera state
  private freeYaw = 0;
  private freePitch = -0.32;
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private readonly keys = new Set<string>();
  private readonly lookDir = new THREE.Vector3();
  private readonly manifest: WorldManifest;

  // Curated same-direction reference cycling index per anchor
  private readonly refViewIndex = new Map<string, number>();

  // 8-Landmark Scenic Guided Tour state
  private tourIndex = 0;
  private tourPhase: 'orbit' | 'glide' = 'orbit';
  private tourTimer = 0;
  private readonly tourStartPos = new THREE.Vector3();
  private readonly tourStartLook = new THREE.Vector3();
  private readonly tourEndPos = new THREE.Vector3();
  private readonly tourEndLook = new THREE.Vector3();
  private readonly tourCurrentLook = new THREE.Vector3();
  private onTourChange?: (status: TourStatus | null) => void;

  private readonly TOUR_ORBIT_DURATION = 7.5;
  private readonly TOUR_GLIDE_DURATION = 3.4;

  constructor(canvas: HTMLCanvasElement, manifest: WorldManifest, onTourChange?: (status: TourStatus | null) => void) {
    this.manifest = manifest;
    this.onTourChange = onTourChange;
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.5, 5200);
    this.camera.position.set(0, 12, 24);

    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });
    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;

      if (this.mode === 'free') {
        this.freeYaw -= dx * 0.0042;
        this.freePitch = THREE.MathUtils.clamp(this.freePitch - dy * 0.0038, -1.45, 1.25);
      } else if (this.mode === 'follow') {
        this.orbitYawOffset = THREE.MathUtils.clamp(this.orbitYawOffset - dx * 0.005, -2.4, 2.4);
        this.orbitPitchOffset = THREE.MathUtils.clamp(this.orbitPitchOffset + dy * 0.004, -0.25, 0.65);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.mode !== 'free') return;
        e.preventDefault();
        this.camera.getWorldDirection(this.lookDir);
        this.camera.position.addScaledVector(this.lookDir, -e.deltaY * 0.08);
        this.camera.position.y = Math.max(2.0, this.camera.position.y);
      },
      { passive: false },
    );

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.exposeGlobalDebugHandle();
  }

  private exposeGlobalDebugHandle(): void {
    window.__ZHUCHENG_CAMERA__ = {
      setPose: (pos, lookAt, fov) => {
        this.stopTourSilent();
        this.mode = 'free';
        this.camera.position.set(pos[0], pos[1], pos[2]);
        if (fov) {
          this.camera.fov = fov;
          this.camera.updateProjectionMatrix();
        }
        this.camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
        const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
        this.freeYaw = euler.y;
        this.freePitch = euler.x;
      },
      flyToAnchorPreset: (anchorId: string) => {
        const anchor = this.manifest.anchors.find((a) => a.id === anchorId);
        if (anchor) this.flyToAnchorPreset(anchor);
      },
      setRefView: (anchorId: string, index = 0) => {
        const list = CURATED_REF_VIEWS[anchorId];
        if (!list || list.length === 0) return null;
        const view = list[index % list.length];
        window.__ZHUCHENG_CAMERA__!.setPose(view.pos, view.lookAt, view.fov ?? 56);
        return view.label;
      },
      startTour: () => this.startTour(),
      stopTour: () => this.stopTour(),
      getPose: () => {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        const target = this.camera.position.clone().addScaledVector(dir, 50);
        return {
          pos: [
            +this.camera.position.x.toFixed(2),
            +this.camera.position.y.toFixed(2),
            +this.camera.position.z.toFixed(2),
          ],
          lookAt: [+target.x.toFixed(2), +target.y.toFixed(2), +target.z.toFixed(2)],
          fov: this.camera.fov,
        };
      },
    };
  }

  getMode(): CameraMode {
    return this.mode;
  }

  private stopTourSilent(): void {
    if (this.mode === 'tour') {
      this.onTourChange?.(null);
    }
  }

  setMode(mode: CameraMode, vehicle?: VehicleState): void {
    if (this.mode === 'tour' && mode !== 'tour') {
      this.onTourChange?.(null);
    }
    this.mode = mode;
    if (mode === 'free') {
      const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.freeYaw = euler.y;
      this.freePitch = THREE.MathUtils.clamp(euler.x, -1.45, 1.25);
    } else if (mode === 'follow' && vehicle) {
      this.snapToVehicle(vehicle);
    }
  }

  toggleMode(vehicle: VehicleState): CameraMode {
    const next: CameraMode =
      this.mode === 'follow' ? 'cockpit' : this.mode === 'cockpit' ? 'free' : 'follow';
    this.setMode(next, vehicle);
    return next;
  }

  /** Jump directly to the next curated real-photo comparison view for the given anchor */
  cycleRefView(anchorId: string): { label: string; index: number; total: number } | null {
    const list = CURATED_REF_VIEWS[anchorId];
    if (!list || list.length === 0) return null;
    const idx = this.refViewIndex.get(anchorId) ?? 0;
    const view = list[idx % list.length];
    this.refViewIndex.set(anchorId, (idx + 1) % list.length);

    this.stopTourSilent();
    this.mode = 'free';
    this.camera.position.set(view.pos[0], view.pos[1], view.pos[2]);
    this.camera.fov = view.fov ?? 56;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(view.lookAt[0], view.lookAt[1], view.lookAt[2]);
    const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.freeYaw = euler.y;
    this.freePitch = euler.x;
    return { label: view.label, index: (idx % list.length) + 1, total: list.length };
  }

  private getTourStopPose(anchor: AnchorSpec, orbitT: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const [ox, oy, oz] = anchor.cameraPreset.offset;
    const [lx, ly, lz] = anchor.cameraPreset.lookAtOffset;
    const radius = Math.hypot(ox, oz);
    const baseAngle = Math.atan2(oz, ox);
    // Gentle 42-degree cinematic showcase sweep around the landmark
    const sweep = (orbitT - 0.5) * 0.72;
    const ang = baseAngle + sweep;
    const pos = new THREE.Vector3(
      anchor.x + Math.cos(ang) * radius,
      Math.max(14, oy + Math.sin(orbitT * Math.PI) * 6.5),
      anchor.z + Math.sin(ang) * radius,
    );
    const look = new THREE.Vector3(anchor.x + lx, ly, anchor.z + lz);
    return { pos, look };
  }

  startTour(startAnchorId?: string): AnchorSpec {
    const anchors = this.manifest.anchors;
    const found = startAnchorId ? anchors.findIndex((a) => a.id === startAnchorId) : 0;
    this.tourIndex = found >= 0 ? found : 0;
    this.tourPhase = 'orbit';
    this.tourTimer = 0;
    this.mode = 'tour';

    const anchor = anchors[this.tourIndex];
    const { pos, look } = this.getTourStopPose(anchor, 0);
    this.camera.position.copy(pos);
    this.tourCurrentLook.copy(look);
    this.camera.lookAt(look);
    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();

    this.onTourChange?.({
      active: true,
      anchor,
      stopIndex: this.tourIndex,
      totalStops: anchors.length,
      phase: 'orbit',
    });
    return anchor;
  }

  stopTour(vehicle?: VehicleState): void {
    if (this.mode !== 'tour') return;
    this.onTourChange?.(null);
    if (vehicle) this.setMode('follow', vehicle);
    else this.setMode('free');
  }

  nextTourStop(): AnchorSpec | null {
    if (this.mode !== 'tour') return null;
    const anchors = this.manifest.anchors;
    this.tourStartPos.copy(this.camera.position);
    this.tourStartLook.copy(this.tourCurrentLook);

    this.tourIndex = (this.tourIndex + 1) % anchors.length;
    const nextAnchor = anchors[this.tourIndex];
    const dest = this.getTourStopPose(nextAnchor, 0);
    this.tourEndPos.copy(dest.pos);
    this.tourEndLook.copy(dest.look);
    this.tourPhase = 'glide';
    this.tourTimer = 0;

    this.onTourChange?.({
      active: true,
      anchor: nextAnchor,
      stopIndex: this.tourIndex,
      totalStops: anchors.length,
      phase: 'glide',
    });
    return nextAnchor;
  }

  snapToVehicle(vehicle: VehicleState): void {
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    const back = vehicle.forwardDir.clone().multiplyScalar(-11.5);
    this.smoothedPos.set(vehicle.x + back.x, vehicle.y + 5.2, vehicle.z + back.z);
    this.smoothedLook.set(vehicle.x + vehicle.forwardDir.x * 6, vehicle.y + 1.5, vehicle.z + vehicle.forwardDir.z * 6);
    this.camera.position.copy(this.smoothedPos);
    this.camera.lookAt(this.smoothedLook);
  }

  /** Jump camera to an anchor's curated photo-comparison viewpoint */
  flyToAnchorPreset(anchor: AnchorSpec): void {
    this.stopTourSilent();
    this.mode = 'free';
    const [ox, oy, oz] = anchor.cameraPreset.offset;
    const [lx, ly, lz] = anchor.cameraPreset.lookAtOffset;
    this.camera.position.set(anchor.x + ox, oy, anchor.z + oz);
    this.camera.lookAt(anchor.x + lx, ly, anchor.z + lz);
    const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.freeYaw = euler.y;
    this.freePitch = euler.x;
  }

  update(dt: number, vehicle: VehicleState): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.mode === 'tour') {
      const anchors = this.manifest.anchors;
      const anchor = anchors[this.tourIndex];
      this.tourTimer += clampedDt;

      if (this.tourPhase === 'orbit') {
        const t = Math.min(1, this.tourTimer / this.TOUR_ORBIT_DURATION);
        const { pos, look } = this.getTourStopPose(anchor, t);
        this.camera.position.copy(pos);
        this.tourCurrentLook.copy(look);
        this.camera.lookAt(look);
        if (this.tourTimer >= this.TOUR_ORBIT_DURATION) {
          this.nextTourStop();
        }
      } else {
        const rawT = Math.min(1, this.tourTimer / this.TOUR_GLIDE_DURATION);
        // Smoothstep cubic ease-in-out + majestic high-arc skyline elevation during cross-city flight!
        const ease = rawT * rawT * (3 - 2 * rawT);
        const dist = this.tourStartPos.distanceTo(this.tourEndPos);
        const arcLift = Math.min(190, dist * 0.095) * Math.sin(rawT * Math.PI);

        this.camera.position.lerpVectors(this.tourStartPos, this.tourEndPos, ease);
        this.camera.position.y += arcLift;
        this.tourCurrentLook.lerpVectors(this.tourStartLook, this.tourEndLook, ease);
        this.camera.lookAt(this.tourCurrentLook);

        if (rawT >= 1) {
          this.tourPhase = 'orbit';
          this.tourTimer = 0;
          this.onTourChange?.({
            active: true,
            anchor,
            stopIndex: this.tourIndex,
            totalStops: anchors.length,
            phase: 'orbit',
          });
        }
      }
      return;
    }

    if (this.mode === 'cockpit') {
      // First-person supercar cockpit camera framed cleanly over flat-bottom wheel & sculpted voxel hood
      const fx = -Math.sin(vehicle.yaw);
      const fz = -Math.cos(vehicle.yaw);
      const rx = -fz;
      const rz = fx;
      const eyeY = Math.max(-0.02, vehicle.y + 0.44);
      this.camera.position.set(
        vehicle.x - rx * 0.34 - fx * 0.2,
        eyeY,
        vehicle.z - rz * 0.34 - fz * 0.2,
      );
      this.camera.lookAt(
        vehicle.x - rx * 0.3 + fx * 34,
        Math.max(-0.2, vehicle.y + 0.15),
        vehicle.z - rz * 0.3 + fz * 34,
      );
      const speedNorm = THREE.MathUtils.clamp(vehicle.speedKmh / 1000, 0, 1);
      const targetFov = THREE.MathUtils.lerp(64, 82, Math.pow(speedNorm, 0.72)) + (vehicle.boosting ? 3.5 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, clampedDt * 5.5));
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.mode === 'follow') {
      // Gently return manual orbit back behind the car when driving
      if (!this.isDragging && vehicle.speedKmh > 6) {
        this.orbitYawOffset = THREE.MathUtils.lerp(this.orbitYawOffset, 0, Math.min(1, clampedDt * 2.6));
        this.orbitPitchOffset = THREE.MathUtils.lerp(this.orbitPitchOffset, 0, Math.min(1, clampedDt * 2.6));
      }

      const speedNorm = THREE.MathUtils.clamp(vehicle.speedKmh / 1000, 0, 1);
      // Closer idle showcase distance (9.2m) to appreciate sculpted voxel supercars, pulling back smoothly to 15.6m at 1000 km/h!
      const dist = THREE.MathUtils.lerp(9.2, 15.6, Math.pow(speedNorm, 0.68)) + (vehicle.boosting ? 0.9 : 0);
      const height = THREE.MathUtils.lerp(4.0, 5.2, speedNorm) + this.orbitPitchOffset * 7.5;
      const totalYaw = vehicle.yaw + this.orbitYawOffset;

      const desiredPos = new THREE.Vector3(
        vehicle.x + Math.sin(totalYaw) * dist,
        Math.max(2.2, vehicle.y + height),
        vehicle.z + Math.cos(totalYaw) * dist,
      );
      const desiredLook = new THREE.Vector3(
        vehicle.x - Math.sin(vehicle.yaw) * 7.2,
        Math.max(-0.5, vehicle.y + 1.15),
        vehicle.z - Math.cos(vehicle.yaw) * 7.2,
      );

      // Faster spring stiffness at extreme velocity so camera never lags behind at 1000 km/h!
      const stiffness = THREE.MathUtils.lerp(8.5, 22.0, speedNorm);
      const posAlpha = 1 - Math.exp(-stiffness * clampedDt);
      const lookAlpha = 1 - Math.exp(-(stiffness + 5.0) * clampedDt);
      this.smoothedPos.lerp(desiredPos, posAlpha);
      this.smoothedLook.lerp(desiredLook, lookAlpha);

      this.camera.position.copy(this.smoothedPos);
      // Subtle high-velocity aerodynamic micro-shake above 420 km/h for visceral Mach-0.8 rush
      if (vehicle.speedKmh > 420 && !vehicle.inWater) {
        const shakeAmp = THREE.MathUtils.clamp((vehicle.speedKmh - 420) / 580, 0, 1) * 0.045;
        this.camera.position.x += (Math.random() - 0.5) * shakeAmp;
        this.camera.position.y += (Math.random() - 0.5) * shakeAmp;
      }
      this.camera.lookAt(this.smoothedLook);

      const targetFov = THREE.MathUtils.lerp(56, 86, Math.pow(speedNorm, 0.65)) + (vehicle.boosting ? 3.8 : 0);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, clampedDt * 5.5));
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Free explore mode
      const euler = new THREE.Euler(this.freePitch, this.freeYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);

      const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 160 : 58) * clampedDt;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.camera.position.addScaledVector(forward, speed);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.camera.position.addScaledVector(forward, -speed);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.camera.position.addScaledVector(right, -speed);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.camera.position.addScaledVector(right, speed);
      if (this.keys.has('KeyE')) this.camera.position.y += speed * 0.75;
      if (this.keys.has('KeyQ')) this.camera.position.y -= speed * 0.75;
      this.camera.position.y = Math.max(2.0, this.camera.position.y);
    }
  }

  captureComparisonSnapshot(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    lighting: LightingPreset,
    nearestAnchorName: string,
  ): CameraSnapshotMetadata {
    renderer.render(scene, this.camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const look = this.camera.position.clone().addScaledVector(dir, 50);

    const metersPerDegLat = 111132.92;
    const metersPerDegLon = 111319.49 * Math.cos((this.manifest.origin.lat * Math.PI) / 180);
    const lat = this.manifest.origin.lat - this.camera.position.z / metersPerDegLat;
    const lon = this.manifest.origin.lon + this.camera.position.x / metersPerDegLon;
    const headingDeg = ((Math.atan2(dir.x, -dir.z) * 180) / Math.PI + 360) % 360;

    const meta: CameraSnapshotMetadata = {
      timestamp: new Date().toISOString(),
      mode: this.mode,
      lighting,
      nearestAnchor: nearestAnchorName,
      wgs84: { lat: +lat.toFixed(6), lon: +lon.toFixed(6) },
      cameraPos: [
        +this.camera.position.x.toFixed(2),
        +this.camera.position.y.toFixed(2),
        +this.camera.position.z.toFixed(2),
      ],
      lookAt: [+look.x.toFixed(2), +look.y.toFixed(2), +look.z.toFixed(2)],
      headingDeg: +headingDeg.toFixed(1),
      fov: +this.camera.fov.toFixed(1),
    };

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `zhucheng_ref_${stamp}.png`;
    link.click();

    console.info('[Zhucheng3D 同向核对机位参数]', JSON.stringify(meta, null, 2));
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(JSON.stringify(meta, null, 2)).catch(() => {});
    }
    return meta;
  }

  onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
