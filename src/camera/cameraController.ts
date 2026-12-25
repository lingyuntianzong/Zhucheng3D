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

declare global {
  interface Window {
    __ZHUCHENG_CAMERA__?: {
      setPose: (pos: [number, number, number], lookAt: [number, number, number], fov?: number) => void;
      flyToAnchorPreset: (anchorId: string) => void;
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

  constructor(canvas: HTMLCanvasElement, manifest: WorldManifest) {
    this.manifest = manifest;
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
      } else {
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

  setMode(mode: CameraMode, vehicle?: VehicleState): void {
    this.mode = mode;
    if (mode === 'free') {
      const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.freeYaw = euler.y;
      this.freePitch = THREE.MathUtils.clamp(euler.x, -1.45, 1.25);
    } else if (vehicle) {
      this.snapToVehicle(vehicle);
    }
  }

  toggleMode(vehicle: VehicleState): CameraMode {
    const next: CameraMode = this.mode === 'follow' ? 'free' : 'follow';
    this.setMode(next, vehicle);
    return next;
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

    if (this.mode === 'follow') {
      // Gently return manual orbit back behind the car when driving
      if (!this.isDragging && vehicle.speedKmh > 6) {
        this.orbitYawOffset = THREE.MathUtils.lerp(this.orbitYawOffset, 0, Math.min(1, clampedDt * 2.4));
        this.orbitPitchOffset = THREE.MathUtils.lerp(this.orbitPitchOffset, 0, Math.min(1, clampedDt * 2.4));
      }

      const dist = THREE.MathUtils.lerp(10.5, 13.5, THREE.MathUtils.clamp(vehicle.speedKmh / 100, 0, 1));
      const height = 4.6 + this.orbitPitchOffset * 7.5;
      const totalYaw = vehicle.yaw + this.orbitYawOffset;

      // Behind vector is opposite of forward (-sin(yaw), 0, -cos(yaw)) => (+sin, 0, +cos)
      const desiredPos = new THREE.Vector3(
        vehicle.x + Math.sin(totalYaw) * dist,
        Math.max(1.8, vehicle.y + height),
        vehicle.z + Math.cos(totalYaw) * dist,
      );
      const desiredLook = new THREE.Vector3(
        vehicle.x - Math.sin(vehicle.yaw) * 7.5,
        vehicle.y + 1.5,
        vehicle.z - Math.cos(vehicle.yaw) * 7.5,
      );

      const posAlpha = 1 - Math.exp(-7.5 * clampedDt);
      const lookAlpha = 1 - Math.exp(-11.0 * clampedDt);
      this.smoothedPos.lerp(desiredPos, posAlpha);
      this.smoothedLook.lerp(desiredLook, lookAlpha);

      this.camera.position.copy(this.smoothedPos);
      this.camera.lookAt(this.smoothedLook);

      // Subtle speed FOV punch
      const targetFov = THREE.MathUtils.lerp(56, 67, THREE.MathUtils.clamp(vehicle.speedKmh / 110, 0, 1));
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, clampedDt * 5));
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

  /**
   * Same-direction comparison snapshot utility (for Phase 2 comparison against refs/ photos).
   * Downloads a crisp PNG screenshot and returns/logs exact WGS-84 & camera pose metadata.
   */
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
