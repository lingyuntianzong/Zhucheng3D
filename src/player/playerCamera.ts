import * as THREE from 'three';
import { SPRINT_SPEED, STRIDE, RUN_STRIDE, WALK_SPEED } from './bodyScale';
import { terrainField } from '../world/terrain';
import { IWorldCollision, PerspectiveMode, PlayerState } from './types';

/**
 * Dedicated First-Person & Third-Person Human Exploration Camera.
 * - Supports BOTH smooth left-mouse-drag orbit AND optional Pointer Lock FPS/TPS look!
 * - Third-person mode features an over-the-shoulder / centered spring arm with automatic
 *   wall/ceiling collision pullback so the camera never clips inside buildings or interiors.
 * - First-person mode positions the camera at exact character eye level with subtle
 *   walking/running/swimming head-bob and underwater FOV/tint atmosphere.
 * - Mouse wheel smoothly zooms third-person distance (and can seamlessly zoom into 1P!).
 */
export class PlayerCamera {
  private yaw = 0;
  private pitch = -0.14;
  private distance = 5.05;
  private targetDistance = 5.05;
  private currentArmDist = 5.05;

  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private pointerLocked = false;
  private active = false;
  private perspective: PerspectiveMode = 'third';

  private bobPhase = 0;
  private eyeY = NaN;
  private smoothedTarget = new THREE.Vector3();
  private initializedTarget = false;

  private readonly tmpOrigin = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpDesiredPos = new THREE.Vector3();
  private readonly tmpLookAt = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  private readonly canvas: HTMLCanvasElement;
  private onPointerLockChange?: (locked: boolean) => void;
  private onAutoPerspectiveSwitch?: (next: PerspectiveMode) => void;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks?: {
      onPointerLockChange?: (locked: boolean) => void;
      onAutoPerspectiveSwitch?: (next: PerspectiveMode) => void;
    },
  ) {
    this.canvas = canvas;
    this.onPointerLockChange = callbacks?.onPointerLockChange;
    this.onAutoPerspectiveSwitch = callbacks?.onAutoPerspectiveSwitch;

    canvas.addEventListener('mousedown', (e) => {
      if (!this.active || this.pointerLocked) return;
      if (e.button === 0 || e.button === 2) {
        this.isDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      let dx = 0;
      let dy = 0;
      if (this.pointerLocked) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      } else if (this.isDragging) {
        dx = e.clientX - this.lastMouseX;
        dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      } else {
        return;
      }

      const sens = this.pointerLocked ? 0.0024 : 0.0045;
      this.yaw -= dx * sens;
      const minPitch = this.perspective === 'first' ? -1.32 : -1.18;
      const maxPitch = this.perspective === 'first' ? 1.32 : 0.78;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, minPitch, maxPitch);
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        e.preventDefault();
        const delta = e.deltaY * 0.0032;
        if (this.perspective === 'first') {
          if (delta > 0.08) {
            this.targetDistance = 2.6;
            this.onAutoPerspectiveSwitch?.('third');
          }
          return;
        }
        this.targetDistance = THREE.MathUtils.clamp(this.targetDistance + delta, 1.4, 7.6);
        if (this.targetDistance <= 1.55 && delta < 0) {
          this.onAutoPerspectiveSwitch?.('first');
          this.targetDistance = 3.2;
        }
      },
      { passive: false },
    );

    canvas.addEventListener('dblclick', () => {
      if (!this.active) return;
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      this.pointerLocked = locked;
      if (locked) this.isDragging = false;
      this.onPointerLockChange?.(locked);
    });
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.isDragging = false;
      if (this.pointerLocked && document.exitPointerLock) {
        document.exitPointerLock();
      }
    }
  }

  setPerspective(mode: PerspectiveMode): void {
    this.perspective = mode;
    this.eyeY = NaN;
    this.initializedTarget = false;
    if (mode === 'third') {
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.15, 0.72);
    }
  }

  requestPointerLock(): void {
    if (this.canvas.requestPointerLock) {
      try {
        const res = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore browser rejections when not triggered by user gesture
      }
    }
  }

  exitPointerLock(): void {
    if (this.pointerLocked && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  getYaw(): number {
    return this.yaw;
  }

  getPitch(): number {
    return this.pitch;
  }

  setAngles(yaw: number, pitch = -0.14): void {
    this.yaw = yaw;
    this.pitch = THREE.MathUtils.clamp(pitch, -1.25, 1.25);
  }

  snapToPlayer(x: number, y: number, z: number, yaw: number, pitch = -0.15): void {
    this.yaw = yaw;
    this.pitch = pitch;
    this.smoothedTarget.set(x, y + 1.40, z);
    this.eyeY = NaN;
    this.initializedTarget = true;
    this.currentArmDist = this.targetDistance;
  }

  update(
    dt: number,
    state: PlayerState,
    eyeHeight: number,
    camera: THREE.PerspectiveCamera,
    collision: IWorldCollision,
  ): void {
    const clampedDt = Math.min(dt, 0.05);
    const speedNorm = THREE.MathUtils.clamp(state.speedMs / SPRINT_SPEED, 0, 1);

    // Subtle realistic head-bob phase while walking, running, or swimming
    if (state.locomotion === 'walk' || state.locomotion === 'run') {
      const stride = THREE.MathUtils.lerp(STRIDE, RUN_STRIDE, THREE.MathUtils.smoothstep(state.speedMs, WALK_SPEED, SPRINT_SPEED));
      this.bobPhase += clampedDt * state.speedMs * Math.PI * 2 / stride;
    } else if (state.locomotion === 'swim_move' || state.locomotion === 'dive') {
      this.bobPhase += clampedDt * 5.2;
    } else if (state.locomotion === 'climb') {
      this.bobPhase += clampedDt * (state.speedMs > 0.2 ? 7.5 : 0);
    } else {
      this.bobPhase += clampedDt * 1.4;
    }

    if (this.perspective === 'first') {
      // First-Person Eye Camera (cleanly inside eye line, zero head clipping)
      const isMovingGround = state.locomotion === 'walk' || state.locomotion === 'run';
      const bobY = isMovingGround
        ? Math.sin(this.bobPhase * 2) * (state.locomotion === 'run' ? 0.018 : 0.009)
        : state.locomotion === 'swim_move'
          ? Math.sin(this.bobPhase) * 0.055
          : Math.sin(this.bobPhase) * 0.002;
      const bobX = isMovingGround
        ? Math.cos(this.bobPhase) * (state.locomotion === 'run' ? 0.01 : 0.005)
        : 0;

      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);

      // Slight forward offset (+0.11m) so camera sits cleanly in front of neck/collar
      const forwardBias = state.locomotion === 'swim_move' || state.locomotion === 'dive' ? 0.38 : 0.11;
      // Smooth only the vertical step, never delay input or move the collision capsule.
      const eye = state.y + eyeHeight;
      this.eyeY = state.grounded && Math.abs(eye - this.eyeY) < .6
        ? THREE.MathUtils.damp(this.eyeY, eye, 15, clampedDt) : eye;
      camera.position.set(
        state.x + fx * forwardBias + rx * bobX,
        this.eyeY + bobY,
        state.z + fz * forwardBias + rz * bobX,
      );

      this.tmpEuler.set(this.pitch, this.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(this.tmpEuler);

      // Dynamic FOV: wider when sprinting, tighter underwater
      const targetFov = state.headUnderwater
        ? 58
        : state.locomotion === 'run'
          ? 74
          : state.locomotion === 'swim_move'
            ? 70
            : 66;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, clampedDt * 7.0));
        camera.updateProjectionMatrix();
      }
      if (camera.near !== 0.08) {
        camera.near = 0.08;
        camera.updateProjectionMatrix();
      }
      return;
    }

    // Third-Person Spring-Arm Camera
    if (camera.near !== 0.18) {
      camera.near = 0.18;
      camera.updateProjectionMatrix();
    }

    const focusHeight =
      state.locomotion === 'swim_move' || state.locomotion === 'dive'
        ? 1.08
        : state.locomotion === 'swim_idle'
          ? 1.28
          : 1.40;

    const targetX = state.x;
    const targetY = state.y + focusHeight;
    const targetZ = state.z;

    if (!this.initializedTarget) {
      this.smoothedTarget.set(targetX, targetY, targetZ);
      this.initializedTarget = true;
    } else {
      const alpha = 1 - Math.exp(-16.0 * clampedDt);
      this.smoothedTarget.x = THREE.MathUtils.lerp(this.smoothedTarget.x, targetX, alpha);
      this.smoothedTarget.y = THREE.MathUtils.lerp(this.smoothedTarget.y, targetY, alpha);
      this.smoothedTarget.z = THREE.MathUtils.lerp(this.smoothedTarget.z, targetZ, alpha);
    }

    // Slightly tighter arm inside enterable interiors for cozy room framing
    const maxArm = state.activeInteriorId ? Math.min(this.targetDistance, 3.2) : this.targetDistance;
    this.distance = THREE.MathUtils.lerp(this.distance, maxArm, Math.min(1, clampedDt * 8.0));

    // Subtle right-shoulder offset (+0.26m) in outdoor third-person for cinematic framing
    const shoulderOffset = state.activeInteriorId ? 0.16 : 0.26;
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);

    this.tmpOrigin.set(
      this.smoothedTarget.x + rx * shoulderOffset,
      this.smoothedTarget.y,
      this.smoothedTarget.z + rz * shoulderOffset,
    );

    // Direction FROM target TO camera (opposite of camera look forward)
    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    this.tmpDir.set(Math.sin(this.yaw) * cosPitch, -sinPitch, Math.cos(this.yaw) * cosPitch).normalize();

    // Spring-arm wall/ceiling collision pullback
    const desiredDist = this.distance + (state.locomotion === 'run' ? 0.55 : 0);
    const hitDist = collision.raycastCamera(this.tmpOrigin, this.tmpDir, desiredDist + 0.35);
    const safeDist = Math.max(0.55, Math.min(desiredDist, hitDist - 0.32));

    // Fast pullback on obstacle, gentle smooth return when open
    this.currentArmDist = Math.min(safeDist, THREE.MathUtils.damp(this.currentArmDist, safeDist, 7.5, clampedDt));

    this.tmpDesiredPos.copy(this.tmpOrigin).addScaledVector(this.tmpDir, this.currentArmDist);

    // Never dip below ground or carved riverbed while exploring outside (supports real DEM valleys & hills!)
    if (state.activeInteriorId) {
      // In the river valley several real floors are below world Y=0.
      this.tmpDesiredPos.y = Math.max(this.tmpDesiredPos.y, state.y + 0.25);
    } else if (state.inWater) {
      const riverbedCamY = terrainField.getTerrainMeshHeight(this.tmpDesiredPos.x, this.tmpDesiredPos.z) + 0.3;
      const waterFloorY = terrainField.getWaterSurfaceY(this.tmpDesiredPos.x, this.tmpDesiredPos.z) - 2.15;
      const minCamY = Math.max(riverbedCamY, waterFloorY);
      if (this.tmpDesiredPos.y < minCamY) {
        this.tmpDesiredPos.y = minCamY;
      }
    } else {
      const localGroundY = terrainField.getSupportHeight(this.tmpDesiredPos.x, this.tmpDesiredPos.z, state.y);
      const minCamY = localGroundY + 0.45;
      if (this.tmpDesiredPos.y < minCamY) {
        this.tmpDesiredPos.y = minCamY;
      }
    }

    camera.position.copy(this.tmpDesiredPos);

    // Look slightly ahead of character shoulder along camera view direction
    this.tmpLookAt.set(
      this.tmpOrigin.x - this.tmpDir.x * 4.0,
      this.tmpOrigin.y - this.tmpDir.y * 4.0,
      this.tmpOrigin.z - this.tmpDir.z * 4.0,
    );
    camera.lookAt(this.tmpLookAt);

    const targetFov = state.headUnderwater
      ? 55
      : THREE.MathUtils.lerp(60, 66, speedNorm);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, clampedDt * 6.0));
      camera.updateProjectionMatrix();
    }
  }
}
