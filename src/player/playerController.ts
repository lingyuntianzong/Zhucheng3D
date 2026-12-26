import * as THREE from 'three';
import { WaterPhysicsMap, WaterSample } from '../world/waterPhysics';
import { terrainField } from '../world/terrain';
import { PlayerEffects } from './playerEffects';
import {
  IWorldCollision,
  LocomotionState,
  PerspectiveMode,
  PlayerInput,
  PlayerState,
} from './types';

export type PlayerControllerSnapshot = Omit<
  PlayerState,
  | 'controlMode'
  | 'perspective'
  | 'activeInteriorId'
  | 'activeInteriorName'
  | 'nearbyPrompt'
  | 'vehicleDistance'
  | 'pitch'
>;

export interface WorldBounds2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Body dimensions
const PLAYER_RADIUS = 0.3;
const PLAYER_HEIGHT = 1.72;

// Ground locomotion
const WALK_SPEED = 4.6;
const SPRINT_SPEED = 8.8;
const GROUND_ACCEL = 34.0;
const GROUND_DECEL = 36.0;
const AIR_ACCEL = 14.0;
const STEP_UP_HEIGHT = 0.58;
const STEP_DOWN_SNAP = 0.45;
const TURN_RATE_3P = 12.0;

// Jump & gravity
const JUMP_IMPULSE = 6.9;
const GRAVITY = -18.5;
const MAX_FALL_SPEED = -24.0;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.12;

// Stamina & oxygen
const STAMINA_SPRINT_DRAIN = 10.0;
const STAMINA_FAST_CLIMB_DRAIN = 8.0;
const STAMINA_RECHARGE = 24.0;
const OXYGEN_DRAIN = 6.5;
const OXYGEN_REFILL = 28.0;

// Swimming & diving (depth offsets relative to local waterSurfaceY so real DEM valleys & sunken lakes work seamlessly!)
const RIVERBED_DEPTH = 2.36;
const DIVE_MAX_DEPTH = 2.26;
const SWIM_ENTER_DEPTH = 0.55;
const SWIM_FLOAT_OFFSET = 1.24; // Keeps eyes & glasses cleanly above water surface while body & legs stay naturally immersed
const SWIM_SPEED = 3.4;
const SWIM_SPRINT_SPEED = 5.6;
const SWIM_ACCEL = 10.5;
const SWIM_FLOW_SCALE = 0.4;
const DIVE_DOWN_SPEED = 2.4;
const SWIM_UP_SPEED = 3.4;

// Climbing & mantling
const CLIMB_UP_SPEED = 3.2;
const CLIMB_FAST_UP_SPEED = 4.6;
const CLIMB_DOWN_SPEED = 3.4;
const CLIMB_STRAFE_SPEED = 2.6;
const CLIMB_WALL_OFFSET = 0.38;
const MANTLE_DURATION = 0.32;

const DRY_WATER_SAMPLE: WaterSample = {
  inWater: false,
  waterSurfaceY: -0.086,
  flowX: 0,
  flowZ: 0,
};

function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function shortestAngleLerp(from: number, to: number, alpha: number): number {
  return from + shortestAngleDelta(from, to) * THREE.MathUtils.clamp(alpha, 0, 1);
}

/**
 * Full-featured AAA human character locomotion & traversal physics controller for Zhucheng3D:
 * - Camera-relative WASD walking, sprinting, stair/slope auto-step & smooth downhill ground snapping
 * - Responsive jumping with coyote time, input buffering, mid-air steering, and landing dust puffs
 * - Full river/lake swimming, surface floating buoyancy, underwater diving with bubbles & oxygen,
 *   and seamless shore/dock vault-out mantling
 * - Free-form wall climbing on all 14 landmarks & 6,002+ city buildings, wall-jumping,
 *   and automatic cubic-eased ledge/parapet/rooftop mantling
 */
export class PlayerController {
  private readonly collision: IWorldCollision;
  private readonly waterMap: WaterPhysicsMap;
  private readonly bounds: WorldBounds2D;
  private readonly effects: PlayerEffects;

  private x = 0;
  private y = 0;
  private z = 0;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private yaw = 0;
  private speedMs = 0;

  private grounded = true;
  private inWater = false;
  private waterDepth = 0;
  private headUnderwater = false;
  private locomotion: LocomotionState = 'idle';

  private stamina = 100;
  private staminaExhausted = false;
  private oxygen = 100;

  // Climb state
  private climbNormalX = 0;
  private climbNormalZ = 0;
  private climbCooldown = 0;

  // Mantle interpolation state
  private readonly mantleStart = new THREE.Vector3();
  private readonly mantleEnd = new THREE.Vector3();
  private mantleTimer = 0;
  private mantleDuration = MANTLE_DURATION;
  private mantleCooldown = 0;

  // Jump feel & fall tracking
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private airPeakY = 0;

  // Effect emission timers
  private sprintDustTimer = 0;
  private swimRippleTimer = 0;
  private swimSplashTimer = 0;
  private diveBubbleTimer = 0;
  private swimBobPhase = 0;

  constructor(
    collision: IWorldCollision,
    waterMap: WaterPhysicsMap,
    bounds: WorldBounds2D,
    effects: PlayerEffects,
  ) {
    this.collision = collision;
    this.waterMap = waterMap;
    this.bounds = bounds;
    this.effects = effects;
  }

  teleport(x: number, y: number, z: number, yaw?: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    if (yaw !== undefined) {
      this.yaw = yaw;
    }
    this.speedMs = 0;
    this.climbNormalX = 0;
    this.climbNormalZ = 0;
    this.climbCooldown = 0;
    this.mantleTimer = 0;
    this.mantleCooldown = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.airPeakY = y;
    this.stamina = 100;
    this.staminaExhausted = false;
    this.oxygen = 100;

    const interior = this.isInteriorMode();
    if (!interior) {
      const ws = this.waterMap.sample(x, z);
      const ground = this.collision.sampleGround(x, y, z, STEP_UP_HEIGHT, PLAYER_RADIUS);
      const hasSolidAboveWater = ground.hit && ground.walkable && ground.y >= ws.waterSurfaceY - 0.04;
      if (ws.inWater && !hasSolidAboveWater && y < ws.waterSurfaceY - SWIM_ENTER_DEPTH) {
        this.inWater = true;
        this.grounded = false;
        this.waterDepth = Math.max(0, ws.waterSurfaceY - y);
        this.headUnderwater = y + 1.24 < ws.waterSurfaceY - 0.04;
        this.locomotion = this.headUnderwater ? 'dive' : 'swim_idle';
        return;
      }
    }

    this.inWater = false;
    this.waterDepth = 0;
    this.headUnderwater = false;
    this.grounded = true;
    this.locomotion = 'idle';
  }

  getPosition(): THREE.Vector3 {
    return new THREE.Vector3(this.x, this.y, this.z);
  }

  getYaw(): number {
    return this.yaw;
  }

  getStateSnapshot(): PlayerControllerSnapshot {
    return {
      x: this.x,
      y: this.y,
      z: this.z,
      vx: this.vx,
      vy: this.vy,
      vz: this.vz,
      yaw: this.yaw,
      speedMs: this.speedMs,
      grounded: this.grounded,
      inWater: this.inWater,
      waterDepth: this.waterDepth,
      headUnderwater: this.headUnderwater,
      locomotion: this.locomotion,
      stamina: this.stamina,
      oxygen: this.oxygen,
      climbNormalX: this.climbNormalX,
      climbNormalZ: this.climbNormalZ,
    };
  }

  private isInteriorMode(): boolean {
    const ext = this.collision as IWorldCollision & { isInteriorOverrideActive?: () => boolean };
    return typeof ext.isInteriorOverrideActive === 'function' ? ext.isInteriorOverrideActive() : false;
  }

  private clampToBounds(): void {
    const margin = 2.0;
    this.x = THREE.MathUtils.clamp(this.x, this.bounds.minX + margin, this.bounds.maxX - margin);
    this.z = THREE.MathUtils.clamp(this.z, this.bounds.minZ + margin, this.bounds.maxZ - margin);
  }

  private updateStamina(dt: number, drainRate: number, allowRecharge: boolean): void {
    if (drainRate > 0) {
      this.stamina = Math.max(0, this.stamina - drainRate * dt);
      if (this.stamina <= 0.01) {
        this.stamina = 0;
        this.staminaExhausted = true;
      }
    } else if (allowRecharge) {
      this.stamina = Math.min(100, this.stamina + STAMINA_RECHARGE * dt);
      if (this.staminaExhausted && this.stamina >= 14) {
        this.staminaExhausted = false;
      }
    }
  }

  private startMantle(landingPos: THREE.Vector3, targetYaw?: number): void {
    this.mantleStart.set(this.x, this.y, this.z);
    this.mantleEnd.copy(landingPos);
    this.mantleTimer = 0;
    this.mantleDuration = MANTLE_DURATION;
    this.locomotion = 'mantle';
    this.grounded = false;
    this.inWater = false;
    this.waterDepth = 0;
    this.headUnderwater = false;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.climbNormalX = 0;
    this.climbNormalZ = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    if (targetYaw !== undefined) {
      this.yaw = targetYaw;
    } else {
      const dx = landingPos.x - this.x;
      const dz = landingPos.z - this.z;
      if (dx * dx + dz * dz > 1e-4) {
        this.yaw = Math.atan2(-dx, -dz);
      }
    }
    this.effects.emitDustPuff(this.x, this.y + 0.1, this.z, 4);
  }

  private enterClimb(wallPoint: THREE.Vector3, wallNormal: THREE.Vector3): void {
    const hLen = Math.hypot(wallNormal.x, wallNormal.z);
    const nx = hLen > 1e-4 ? wallNormal.x / hLen : 0;
    const nz = hLen > 1e-4 ? wallNormal.z / hLen : 1;

    this.climbNormalX = nx;
    this.climbNormalZ = nz;
    this.x = wallPoint.x + nx * CLIMB_WALL_OFFSET;
    this.z = wallPoint.z + nz * CLIMB_WALL_OFFSET;
    this.yaw = Math.atan2(nx, nz);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.speedMs = 0;
    this.grounded = false;
    this.inWater = false;
    this.waterDepth = 0;
    this.headUnderwater = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.airPeakY = this.y;
    this.locomotion = 'climb';
    this.effects.emitDustPuff(wallPoint.x, wallPoint.y, wallPoint.z, 4);
  }

  step(
    dt: number,
    input: PlayerInput,
    cameraYaw: number,
    perspective: PerspectiveMode,
  ): PlayerControllerSnapshot {
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.05);
    const interior = this.isInteriorMode();

    // Keep collision spatial cache centered around player
    this.collision.updateFocus(this.x, this.y, this.z);

    if (this.climbCooldown > 0) this.climbCooldown = Math.max(0, this.climbCooldown - clampedDt);
    if (this.mantleCooldown > 0) this.mantleCooldown = Math.max(0, this.mantleCooldown - clampedDt);

    // Camera-relative horizontal basis vectors (0 yaw = -Z North)
    const camFwdX = -Math.sin(cameraYaw);
    const camFwdZ = -Math.cos(cameraYaw);
    const camRightX = Math.cos(cameraYaw);
    const camRightZ = -Math.sin(cameraYaw);

    const inFwd = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const inRight = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    let moveDirX = camFwdX * inFwd + camRightX * inRight;
    let moveDirZ = camFwdZ * inFwd + camRightZ * inRight;
    const moveMag = Math.hypot(moveDirX, moveDirZ);
    if (moveMag > 1e-4) {
      moveDirX /= moveMag;
      moveDirZ /= moveMag;
    }

    // Active forward probe direction (prefer live movement intent, else facing/camera forward)
    const charFwdX = -Math.sin(this.yaw);
    const charFwdZ = -Math.cos(this.yaw);
    const probeX = moveMag > 0.1 ? moveDirX : perspective === 'first' ? camFwdX : charFwdX;
    const probeZ = moveMag > 0.1 ? moveDirZ : perspective === 'first' ? camFwdZ : charFwdZ;

    // ------------------------------------------------------------------
    // 1. Active Ledge Mantle Interpolation
    // ------------------------------------------------------------------
    if (this.locomotion === 'mantle') {
      this.stepMantle(clampedDt, cameraYaw, perspective);
      return this.getStateSnapshot();
    }

    // ------------------------------------------------------------------
    // 2. Active Wall Climbing
    // ------------------------------------------------------------------
    if (this.locomotion === 'climb') {
      this.stepClimb(clampedDt, input, interior);
      return this.getStateSnapshot();
    }

    // Refill oxygen when not underwater
    if (!this.headUnderwater && !this.inWater) {
      this.oxygen = Math.min(100, this.oxygen + OXYGEN_REFILL * clampedDt);
    }

    // ------------------------------------------------------------------
    // 3. Swimming & Underwater Diving
    // ------------------------------------------------------------------
    if (this.inWater && !interior) {
      this.stepSwim(clampedDt, input, moveDirX, moveDirZ, moveMag, probeX, probeZ, cameraYaw, perspective);
      return this.getStateSnapshot();
    }

    // ------------------------------------------------------------------
    // 4. Ground & Airborne Locomotion
    // ------------------------------------------------------------------
    // Jump input buffer & coyote time
    if (input.jumpPressed) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - clampedDt);
    }

    if (this.grounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - clampedDt);
    }

    // 4A. Explicit Climb Trigger (`E` key when facing a climbable wall within 0.95m)
    if (input.climbPressed && this.climbCooldown <= 0) {
      const wall = this.collision.probeClimbWall(this.x, this.y, this.z, probeX, probeZ, 0.95);
      if (wall.hit && wall.climbable) {
        this.enterClimb(wall.point, wall.normal);
        return this.getStateSnapshot();
      }
    }

    // 4B. Auto Ledge Mantle on `Space` when facing a waist/chest-high ledge (0.45m..2.35m)
    if (input.jumpPressed && this.mantleCooldown <= 0) {
      const ledge = this.collision.probeLedge(this.x, this.y, this.z, probeX, probeZ, 0.45, 2.35);
      if (ledge.hit) {
        const wallAhead = this.collision.probeClimbWall(this.x, this.y, this.z, probeX, probeZ, 0.95);
        // Trigger mantle when facing an actual vertical face, high step (>= 0.68m), or while airborne
        if (!this.grounded || wallAhead.hit || ledge.ledgeHeight >= 0.68) {
          this.startMantle(ledge.landingPos);
          return this.getStateSnapshot();
        }
      }

      // 4C. Airborne `Space` against a climbable wall -> latch into free climbing!
      if (!this.grounded && this.coyoteTimer <= 0 && this.climbCooldown <= 0) {
        const wall = this.collision.probeClimbWall(this.x, this.y, this.z, probeX, probeZ, 0.95);
        if (wall.hit && wall.climbable) {
          this.enterClimb(wall.point, wall.normal);
          return this.getStateSnapshot();
        }
      }
    }

    // 4D. Normal Jump (with coyote time + input buffer)
    let jumpedThisFrame = false;
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = JUMP_IMPULSE;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.airPeakY = this.y;
      jumpedThisFrame = true;
      this.effects.emitDustPuff(this.x, this.y + 0.04, this.z, 3);
    }

    // 4E. Horizontal Velocity & Sprint Stamina
    const wantsSprint = input.sprint && moveMag > 0.1 && this.grounded && !this.staminaExhausted && this.stamina > 0;
    const targetSpeed = moveMag > 0.1 ? (wantsSprint ? SPRINT_SPEED : WALK_SPEED) : 0;
    const targetVx = moveDirX * targetSpeed;
    const targetVz = moveDirZ * targetSpeed;

    this.updateStamina(clampedDt, wantsSprint ? STAMINA_SPRINT_DRAIN : 0, true);

    const accel = this.grounded ? (moveMag > 0.1 ? GROUND_ACCEL : GROUND_DECEL) : AIR_ACCEL;
    const maxDelta = accel * clampedDt;
    const dvx = targetVx - this.vx;
    const dvz = targetVz - this.vz;
    const dvLen = Math.hypot(dvx, dvz);
    if (dvLen <= maxDelta || dvLen < 1e-6) {
      this.vx = targetVx;
      this.vz = targetVz;
    } else {
      const s = maxDelta / dvLen;
      this.vx += dvx * s;
      this.vz += dvz * s;
    }

    // Integrate & resolve horizontal movement (substep if high-speed frame > 0.24m for hitch-free stairs)
    const prevX = this.x;
    const prevZ = this.z;
    const stepDisp = Math.hypot(this.vx * clampedDt, this.vz * clampedDt);
    const substeps = stepDisp > 0.24 ? Math.min(3, Math.ceil(stepDisp / 0.22)) : 1;
    const subDt = clampedDt / substeps;

    for (let s = 0; s < substeps; s++) {
      const subFromX = this.x;
      const subFromZ = this.z;
      let nextX = this.x + this.vx * subDt;
      let nextZ = this.z + this.vz * subDt;

      if (!interior) {
        nextX = THREE.MathUtils.clamp(nextX, this.bounds.minX + 2, this.bounds.maxX - 2);
        nextZ = THREE.MathUtils.clamp(nextZ, this.bounds.minZ + 2, this.bounds.maxZ - 2);
      }

      const horiz = this.collision.resolveHorizontal(
        subFromX,
        subFromZ,
        nextX,
        nextZ,
        this.y,
        PLAYER_RADIUS,
        PLAYER_HEIGHT,
      );
      this.x = horiz.x;
      this.z = horiz.z;

      // Slide velocity cleanly along collided walls
      if (horiz.collided) {
        const vn = this.vx * horiz.normalX + this.vz * horiz.normalZ;
        if (vn < 0) {
          this.vx -= horiz.normalX * vn;
          this.vz -= horiz.normalZ * vn;
        }
      }

      // Intermediate stair step-up sync between substeps so sprinting up steep stairs never snags risers
      if (substeps > 1 && s < substeps - 1 && this.grounded && !jumpedThisFrame) {
        const midGround = this.collision.sampleGround(this.x, this.y, this.z, STEP_UP_HEIGHT, PLAYER_RADIUS);
        if (
          midGround.hit &&
          midGround.walkable &&
          midGround.y >= this.y - STEP_DOWN_SNAP &&
          midGround.y <= this.y + STEP_UP_HEIGHT
        ) {
          this.y = midGround.y;
        }
      }
    }

    // 4F. Vertical Integration, Ground Snapping & Water Entry
    if (!this.grounded) {
      this.vy = Math.max(MAX_FALL_SPEED, this.vy + GRAVITY * clampedDt);
      if (this.y > this.airPeakY) {
        this.airPeakY = this.y;
      }
    }

    const nextY = this.y + this.vy * clampedDt;
    const queryY = this.grounded ? this.y : Math.min(this.y, nextY);
    const ground = this.collision.sampleGround(this.x, queryY, this.z, STEP_UP_HEIGHT, PLAYER_RADIUS);
    const waterSample = interior ? DRY_WATER_SAMPLE : this.waterMap.sample(this.x, this.z);

    // Determine effective solid floor beneath player
    let hasFloor = false;
    let floorY = 0;

    if (interior) {
      hasFloor = ground.hit && ground.walkable;
      floorY = ground.y;
    } else {
      const terrainFloorY = terrainField.getWalkableHeight(this.x, this.z);
      const localRiverbedY = Math.max(
        waterSample.waterSurfaceY - RIVERBED_DEPTH,
        terrainField.getTerrainMeshHeight(this.x, this.z),
      );
      const hasSolidAboveWater = ground.hit && ground.walkable && ground.y >= waterSample.waterSurfaceY - 0.04;
      if (hasSolidAboveWater) {
        hasFloor = true;
        floorY = Math.max(ground.y, waterSample.inWater ? ground.y : terrainFloorY);
      } else if (!waterSample.inWater) {
        hasFloor = true;
        floorY = ground.hit && ground.walkable && ground.y >= terrainFloorY - 0.35 ? ground.y : terrainFloorY;
      } else {
        // Open water with no bridge/deck above water -> riverbed floor (or sloped underwater steps)
        hasFloor = true;
        floorY = ground.hit && ground.walkable && ground.y > localRiverbedY ? ground.y : localRiverbedY;
      }
    }

    if (this.grounded && !jumpedThisFrame) {
      if (hasFloor && floorY >= this.y - STEP_DOWN_SNAP && floorY <= this.y + STEP_UP_HEIGHT) {
        this.y = floorY;
        this.vy = 0;
        this.grounded = true;
      } else {
        // Stepped off a ledge, staircase edge, bridge, or riverbank
        this.grounded = false;
        this.airPeakY = this.y;
        this.y = nextY;
      }
    } else {
      // Airborne (jumping or falling)
      if (this.vy <= 0 && hasFloor && nextY <= floorY + 0.04 && this.y >= floorY - STEP_UP_HEIGHT) {
        const dropHeight = this.airPeakY - floorY;
        this.y = floorY;
        this.vy = 0;
        this.grounded = true;
        this.airPeakY = floorY;
        if (dropHeight > 1.0 && !waterSample.inWater) {
          this.effects.emitDustPuff(this.x, this.y + 0.04, this.z, dropHeight > 3.5 ? 8 : 5);
        }
      } else {
        this.y = nextY;
        if (interior && this.y < -40) {
          this.y = -40;
          this.vy = 0;
        }
      }
    }

    // Check water entry transition (when over open water without solid deck above water)
    if (!interior && waterSample.inWater) {
      const solidBridge = ground.hit && ground.walkable && ground.y >= waterSample.waterSurfaceY - 0.04;
      if (!solidBridge) {
        const depth = Math.max(0, waterSample.waterSurfaceY - this.y);
        this.waterDepth = depth;
        if (depth > SWIM_ENTER_DEPTH) {
          this.enterWater(waterSample);
          return this.getStateSnapshot();
        }
      } else {
        this.waterDepth = 0;
      }
    } else {
      this.waterDepth = 0;
    }

    // 4G. Character Yaw Alignment
    const actualHorizSpeed = Math.hypot(this.x - prevX, this.z - prevZ) / clampedDt;
    this.speedMs = Math.min(actualHorizSpeed, Math.hypot(this.vx, this.vz) + 0.25);

    if (perspective === 'first') {
      this.yaw = cameraYaw;
    } else if (moveMag > 0.1) {
      const targetYaw = Math.atan2(-moveDirX, -moveDirZ);
      this.yaw = shortestAngleLerp(this.yaw, targetYaw, 1 - Math.exp(-TURN_RATE_3P * clampedDt));
    }

    // 4H. Locomotion State & Sprint Dust Effects
    if (!this.grounded) {
      this.locomotion = this.vy > 0.35 ? 'jump' : 'fall';
      this.sprintDustTimer = 0;
    } else if (this.speedMs > 5.8 && wantsSprint) {
      this.locomotion = 'run';
      this.sprintDustTimer += clampedDt;
      if (this.sprintDustTimer >= 0.16) {
        this.sprintDustTimer = 0;
        this.effects.emitDustPuff(this.x, this.y + 0.03, this.z, 2);
      }
    } else if (this.speedMs > 0.35) {
      this.locomotion = 'walk';
      this.sprintDustTimer = 0;
    } else {
      this.locomotion = 'idle';
      this.sprintDustTimer = 0;
    }

    this.headUnderwater = false;
    return this.getStateSnapshot();
  }

  private enterWater(waterSample: WaterSample): void {
    this.inWater = true;
    this.grounded = false;
    const impactSpeed = Math.abs(this.vy);
    const intensity = THREE.MathUtils.clamp(0.7 + impactSpeed / 9.5, 0.7, 2.3);
    const dropletCount = Math.round(THREE.MathUtils.clamp(14 + impactSpeed * 2.4, 14, 34));

    this.effects.emitSplashBurst(this.x, waterSample.waterSurfaceY, this.z, intensity, dropletCount);
    this.effects.emitWaterRipple(this.x, waterSample.waterSurfaceY, this.z, 1.8 + Math.min(1.6, impactSpeed * 0.14));

    // Soften plunge momentum so diving off high bridges submerges dramatically then floats back up
    this.vy = THREE.MathUtils.clamp(this.vy * 0.28, -5.5, 1.5);
    this.vx *= 0.55;
    this.vz *= 0.55;
    this.swimRippleTimer = 0;
    this.swimSplashTimer = 0;
    this.diveBubbleTimer = 0;
    this.headUnderwater = this.y + 1.24 < waterSample.waterSurfaceY - 0.04;
    this.locomotion = this.headUnderwater ? 'dive' : 'swim_idle';
  }

  private stepSwim(
    dt: number,
    input: PlayerInput,
    moveDirX: number,
    moveDirZ: number,
    moveMag: number,
    probeX: number,
    probeZ: number,
    cameraYaw: number,
    perspective: PerspectiveMode,
  ): void {
    const waterSample = this.waterMap.sample(this.x, this.z);
    const surfaceY = waterSample.waterSurfaceY;
    const targetSwimY = surfaceY - SWIM_FLOAT_OFFSET;

    // 1. Check Space shore/dock/riverbank vault-out before normal swimming
    if (input.jumpPressed || (input.jump && moveMag > 0.1)) {
      // 1A. Mesh/embankment/step ledge ahead within 1.6m above water
      const ledge = this.collision.probeLedge(this.x, this.y, this.z, probeX, probeZ, 0.35, 2.65);
      if (
        ledge.hit &&
        ledge.landingPos.y >= surfaceY - 0.06 &&
        ledge.landingPos.y <= surfaceY + 1.65
      ) {
        this.effects.emitSplashBurst(this.x, surfaceY, this.z, 0.9, 12);
        this.effects.emitWaterRipple(this.x, surfaceY, this.z, 1.85);
        this.startMantle(ledge.landingPos);
        return;
      }

      // 1B. Water edge transitions directly to dry shore ahead
      const aheadX = this.x + probeX * 1.15;
      const aheadZ = this.z + probeZ * 1.15;
      if (!this.waterMap.sample(aheadX, aheadZ).inWater) {
        const aheadTerrainY = terrainField.getWalkableHeight(aheadX, aheadZ);
        const shoreGround = this.collision.sampleGround(aheadX, aheadTerrainY + 0.45, aheadZ, 0.85, PLAYER_RADIUS);
        const shoreY = shoreGround.hit && shoreGround.walkable ? Math.max(shoreGround.y, aheadTerrainY) : aheadTerrainY;
        if (shoreY <= surfaceY + 1.65) {
          const check = this.collision.resolveHorizontal(
            this.x,
            this.z,
            aheadX,
            aheadZ,
            shoreY,
            PLAYER_RADIUS,
            PLAYER_HEIGHT,
          );
          if (Math.hypot(check.x - aheadX, check.z - aheadZ) < 0.35) {
            this.effects.emitSplashBurst(this.x, surfaceY, this.z, 0.85, 10);
            this.effects.emitWaterRipple(this.x, surfaceY, this.z, 1.75);
            this.startMantle(new THREE.Vector3(check.x, shoreY, check.z));
            return;
          }
        }
      }
    }

    // 2. Freestyle Sprint & Stamina
    const wantsSwimSprint = input.sprint && moveMag > 0.1 && !this.staminaExhausted && this.stamina > 0;
    const swimSpeed = moveMag > 0.1 ? (wantsSwimSprint ? SWIM_SPRINT_SPEED : SWIM_SPEED) : 0;
    this.updateStamina(dt, wantsSwimSprint ? STAMINA_SPRINT_DRAIN * 0.85 : 0, true);

    const desiredVx = moveDirX * swimSpeed + waterSample.flowX * SWIM_FLOW_SCALE;
    const desiredVz = moveDirZ * swimSpeed + waterSample.flowZ * SWIM_FLOW_SCALE;
    const blend = 1 - Math.exp(-SWIM_ACCEL * dt);
    this.vx = THREE.MathUtils.lerp(this.vx, desiredVx, blend);
    this.vz = THREE.MathUtils.lerp(this.vz, desiredVz, blend);

    // 3. Vertical Buoyancy, Diving (`Ctrl`), and Surfacing (`Space`)
    this.swimBobPhase += dt * 2.4;
    const wantDive = input.dive && this.oxygen > 2.5;
    let targetVy: number;

    if (wantDive) {
      targetVy = -DIVE_DOWN_SPEED;
    } else if (input.jump || this.oxygen <= 1.0) {
      // Swim briskly upward toward surface
      targetVy = this.y < targetSwimY ? SWIM_UP_SPEED : Math.max(0, (targetSwimY + 0.15 - this.y) * 3.5);
    } else {
      // Smooth buoyant float right at targetSwimY with gentle wave bobbing
      const bob = moveMag < 0.1 ? Math.sin(this.swimBobPhase) * 0.035 : 0;
      const diff = targetSwimY + bob - this.y;
      targetVy = THREE.MathUtils.clamp(diff * 4.2, -2.2, 3.0);
    }

    this.vy = THREE.MathUtils.lerp(this.vy, targetVy, 1 - Math.exp(-6.5 * dt));

    // Integrate & resolve horizontal obstacles (bridge piers, walls, embankments)
    const prevX = this.x;
    const prevZ = this.z;
    const nextX = THREE.MathUtils.clamp(this.x + this.vx * dt, this.bounds.minX + 2, this.bounds.maxX - 2);
    const nextZ = THREE.MathUtils.clamp(this.z + this.vz * dt, this.bounds.minZ + 2, this.bounds.maxZ - 2);

    const horiz = this.collision.resolveHorizontal(
      prevX,
      prevZ,
      nextX,
      nextZ,
      Math.max(this.y, surfaceY - 0.85),
      PLAYER_RADIUS,
      PLAYER_HEIGHT,
    );
    this.x = horiz.x;
    this.z = horiz.z;

    if (horiz.collided) {
      const vn = this.vx * horiz.normalX + this.vz * horiz.normalZ;
      if (vn < 0) {
        this.vx -= horiz.normalX * vn;
        this.vz -= horiz.normalZ * vn;
      }
    }

    // Clamp vertical position between carved riverbed dive limit and surface float ceiling
    const diveFloorY = Math.max(
      surfaceY - DIVE_MAX_DEPTH,
      terrainField.getTerrainMeshHeight(this.x, this.z) + 0.28,
    );
    this.y = Math.max(diveFloorY, Math.min(surfaceY - 0.35, this.y + this.vy * dt));

    // Check if player swam cleanly onto dry land or shallow sloped shore
    const postWater = this.waterMap.sample(this.x, this.z);
    if (!postWater.inWater) {
      const dryTerrainY = terrainField.getWalkableHeight(this.x, this.z);
      const shoreGround = this.collision.sampleGround(this.x, dryTerrainY + 0.45, this.z, 0.85, PLAYER_RADIUS);
      const shoreY = shoreGround.hit && shoreGround.walkable ? Math.max(shoreGround.y, dryTerrainY) : dryTerrainY;
      if (shoreY - this.y <= 1.55) {
        if (shoreY - this.y > 0.45) {
          this.effects.emitSplashBurst(this.x, surfaceY, this.z, 0.75, 10);
          this.startMantle(new THREE.Vector3(this.x, shoreY, this.z));
          return;
        }
        this.inWater = false;
        this.waterDepth = 0;
        this.headUnderwater = false;
        this.y = shoreY;
        this.vy = 0;
        this.grounded = true;
        this.locomotion = moveMag > 0.1 ? 'walk' : 'idle';
        return;
      }
    }

    // Update water depth, head submersion, oxygen, and locomotion state
    this.waterDepth = Math.max(0, surfaceY - this.y);
    const isDiving = wantDive || this.y < targetSwimY - 0.22;
    const headCheckOffset = isDiving ? 1.18 : 1.24;
    this.headUnderwater = this.y + headCheckOffset < surfaceY - 0.04;

    if (this.headUnderwater) {
      this.oxygen = Math.max(0, this.oxygen - OXYGEN_DRAIN * dt);
      this.diveBubbleTimer += dt;
      if (this.diveBubbleTimer >= 0.18) {
        this.diveBubbleTimer = 0;
        this.effects.emitBubble(this.x, this.y + 1.15, this.z);
      }
    } else {
      this.oxygen = Math.min(100, this.oxygen + OXYGEN_REFILL * dt);
      this.diveBubbleTimer = 0;
    }

    // Character yaw alignment while swimming
    const actualHorizSpeed = Math.hypot(this.x - prevX, this.z - prevZ) / dt;
    this.speedMs = actualHorizSpeed;

    if (perspective === 'first') {
      this.yaw = cameraYaw;
    } else if (moveMag > 0.1) {
      const targetYaw = Math.atan2(-moveDirX, -moveDirZ);
      this.yaw = shortestAngleLerp(this.yaw, targetYaw, 1 - Math.exp(-9.5 * dt));
    }

    if (isDiving) {
      this.locomotion = 'dive';
    } else if (moveMag > 0.1) {
      this.locomotion = 'swim_move';
    } else {
      this.locomotion = 'swim_idle';
    }

    // Periodic surface ripples & swimming splash droplets
    if (!this.headUnderwater) {
      this.swimRippleTimer += dt;
      const rippleInterval = this.locomotion === 'swim_move' ? (wantsSwimSprint ? 0.22 : 0.34) : 0.78;
      if (this.swimRippleTimer >= rippleInterval) {
        this.swimRippleTimer = 0;
        const maxScale = this.locomotion === 'swim_move' ? (wantsSwimSprint ? 2.1 : 1.65) : 1.25;
        this.effects.emitWaterRipple(this.x, surfaceY, this.z, maxScale);
      }

      if (this.locomotion === 'swim_move') {
        this.swimSplashTimer += dt;
        const splashInterval = wantsSwimSprint ? 0.12 : 0.22;
        if (this.swimSplashTimer >= splashInterval) {
          this.swimSplashTimer = 0;
          this.effects.emitSplashBurst(
            this.x,
            surfaceY,
            this.z,
            wantsSwimSprint ? 0.85 : 0.55,
            wantsSwimSprint ? 6 : 3,
          );
        }
      } else {
        this.swimSplashTimer = 0;
      }
    }
  }

  private stepClimb(dt: number, input: PlayerInput, interior: boolean): void {
    const intoWallX = -this.climbNormalX;
    const intoWallZ = -this.climbNormalZ;

    // 1. Release wall cleanly on `E`
    if (input.climbPressed) {
      this.x += this.climbNormalX * 0.14;
      this.z += this.climbNormalZ * 0.14;
      this.vx = this.climbNormalX * 1.1;
      this.vz = this.climbNormalZ * 1.1;
      this.vy = 0;
      this.climbNormalX = 0;
      this.climbNormalZ = 0;
      this.climbCooldown = 0.25;
      this.airPeakY = this.y;
      this.locomotion = 'fall';
      return;
    }

    // 2. `Space` while climbing: wall-jump away (with S), mantle top (with W), or pop upward-away
    if (input.jumpPressed) {
      if (input.forward && !input.backward) {
        const ledge = this.collision.probeLedge(this.x, this.y, this.z, intoWallX, intoWallZ, 0.15, 2.45);
        if (ledge.hit) {
          this.startMantle(ledge.landingPos, Math.atan2(this.climbNormalX, this.climbNormalZ));
          return;
        }
      }

      if (input.backward) {
        // Athletic wall-jump kick-off backward!
        this.vx = this.climbNormalX * 5.2;
        this.vz = this.climbNormalZ * 5.2;
        this.vy = 6.2;
        this.yaw = Math.atan2(-this.climbNormalX, -this.climbNormalZ);
      } else {
        // Pop upward and slightly away from wall
        this.vx = this.climbNormalX * 2.9;
        this.vz = this.climbNormalZ * 2.9;
        this.vy = 5.6;
      }
      this.effects.emitDustPuff(this.x, this.y + 0.6, this.z, 4);
      this.climbNormalX = 0;
      this.climbNormalZ = 0;
      this.climbCooldown = 0.24;
      this.grounded = false;
      this.airPeakY = this.y;
      this.locomotion = 'jump';
      return;
    }

    // 3. Climbing vertical & lateral tangent motion along wall
    const climbVert = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const climbStrafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    const fastClimb = input.sprint && climbVert > 0 && !this.staminaExhausted && this.stamina > 0;
    // Pause stamina regen while climbing; gently drain only during fast sprint-climbing
    this.updateStamina(dt, fastClimb ? STAMINA_FAST_CLIMB_DRAIN : 0, false);

    const verticalSpeed =
      climbVert > 0 ? (fastClimb ? CLIMB_FAST_UP_SPEED : CLIMB_UP_SPEED) : climbVert < 0 ? -CLIMB_DOWN_SPEED : 0;

    // Right tangent when facing into wall = (climbNormalZ, -climbNormalX)
    const tangentX = this.climbNormalZ;
    const tangentZ = -this.climbNormalX;
    const strafeVx = tangentX * climbStrafe * CLIMB_STRAFE_SPEED;
    const strafeVz = tangentZ * climbStrafe * CLIMB_STRAFE_SPEED;

    let nextX = this.x + strafeVx * dt;
    let nextZ = this.z + strafeVz * dt;
    const nextY = this.y + verticalSpeed * dt;

    // Prevent strafing into perpendicular side walls/pillars
    if (Math.abs(climbStrafe) > 0.01) {
      const sideRes = this.collision.resolveHorizontal(
        this.x,
        this.z,
        nextX,
        nextZ,
        this.y,
        PLAYER_RADIUS * 0.92,
        PLAYER_HEIGHT,
      );
      nextX = sideRes.x;
      nextZ = sideRes.z;
    }

    // 4. Auto-mantle when reaching the top of a wall / parapet / rooftop while climbing upward!
    if (climbVert > 0) {
      const upperWall = this.collision.probeClimbWall(
        nextX,
        nextY + 0.48,
        nextZ,
        intoWallX,
        intoWallZ,
        1.05,
      );
      if (!upperWall.hit) {
        const ledge = this.collision.probeLedge(nextX, nextY, nextZ, intoWallX, intoWallZ, 0.15, 2.45);
        if (ledge.hit) {
          this.startMantle(ledge.landingPos, Math.atan2(this.climbNormalX, this.climbNormalZ));
          return;
        }
        // If no landing headroom (e.g. under a roof eave), halt upward climb cleanly
        this.vy = 0;
        this.vx = strafeVx;
        this.vz = strafeVz;
        this.speedMs = Math.hypot(this.vx, this.vz);
        return;
      }
    }

    // 5. Re-probe wall to stay cleanly latched (follows battered walls like Chaoran Tai & curved faces!)
    const wall = this.collision.probeClimbWall(nextX, nextY, nextZ, intoWallX, intoWallZ, 1.1);
    if (wall.hit && wall.climbable) {
      const alpha = 1 - Math.exp(-14.0 * dt);
      const nx = THREE.MathUtils.lerp(this.climbNormalX, wall.normal.x, alpha);
      const nz = THREE.MathUtils.lerp(this.climbNormalZ, wall.normal.z, alpha);
      const nLen = Math.hypot(nx, nz);
      if (nLen > 1e-4) {
        this.climbNormalX = nx / nLen;
        this.climbNormalZ = nz / nLen;
      }

      this.x = wall.point.x + wall.normal.x * CLIMB_WALL_OFFSET;
      this.z = wall.point.z + wall.normal.z * CLIMB_WALL_OFFSET;
      this.y = nextY;
      if (!interior) this.clampToBounds();

      // Always face directly into the wall: forward = -normal => yaw = atan2(nx, nz)
      const wallFaceYaw = Math.atan2(this.climbNormalX, this.climbNormalZ);
      this.yaw = shortestAngleLerp(this.yaw, wallFaceYaw, 1 - Math.exp(-16.0 * dt));

      this.vx = strafeVx;
      this.vy = verticalSpeed;
      this.vz = strafeVz;
      this.speedMs = Math.hypot(strafeVx, verticalSpeed, strafeVz);
      this.locomotion = 'climb';
    } else {
      // Lost wall contact: try a final ledge crest if climbing up, otherwise cleanly release
      if (climbVert > 0) {
        const ledge = this.collision.probeLedge(nextX, nextY, nextZ, intoWallX, intoWallZ, 0.05, 2.45);
        if (ledge.hit) {
          this.startMantle(ledge.landingPos, Math.atan2(this.climbNormalX, this.climbNormalZ));
          return;
        }
      }
      this.climbNormalX = 0;
      this.climbNormalZ = 0;
      this.climbCooldown = 0.2;
      this.vy = 0;
      this.airPeakY = this.y;
      this.locomotion = 'fall';
      return;
    }

    // 6. Smoothly exit climbing back to grounded walk if climbing down onto ground
    if (climbVert < 0) {
      const ground = this.collision.sampleGround(this.x, this.y, this.z, 0.2, PLAYER_RADIUS);
      const ws = interior ? DRY_WATER_SAMPLE : this.waterMap.sample(this.x, this.z);
      const hasSolid = ground.hit && ground.walkable && (!ws.inWater || ground.y >= ws.waterSurfaceY - 0.04);

      if (!interior && ws.inWater && !hasSolid && this.y < ws.waterSurfaceY - SWIM_ENTER_DEPTH) {
        this.climbNormalX = 0;
        this.climbNormalZ = 0;
        this.enterWater(ws);
        return;
      }

      const dryBaseY = interior ? -Infinity : terrainField.getWalkableHeight(this.x, this.z);
      const floorY = hasSolid ? ground.y : !interior && !ws.inWater ? dryBaseY : -Infinity;
      if (this.y <= floorY + 0.12) {
        this.y = floorY;
        this.vy = 0;
        this.vx = 0;
        this.vz = 0;
        this.speedMs = 0;
        this.grounded = true;
        this.climbNormalX = 0;
        this.climbNormalZ = 0;
        this.climbCooldown = 0.18;
        this.locomotion = 'idle';
      }
    }
  }

  private stepMantle(dt: number, cameraYaw: number, perspective: PerspectiveMode): void {
    this.mantleTimer += dt;
    const t = Math.min(1, this.mantleTimer / this.mantleDuration);

    // Cubic-eased vertical pull-up leads horizontal step-over so character cleanly clears parapets & corners
    const yPhase = Math.min(1, t * 1.22);
    const yEase = 1 - Math.pow(1 - yPhase, 3);
    const xzEase = t * t * (3 - 2 * t);

    const prevX = this.x;
    const prevY = this.y;
    const prevZ = this.z;

    this.x = THREE.MathUtils.lerp(this.mantleStart.x, this.mantleEnd.x, xzEase);
    this.y = THREE.MathUtils.lerp(this.mantleStart.y, this.mantleEnd.y, yEase);
    this.z = THREE.MathUtils.lerp(this.mantleStart.z, this.mantleEnd.z, xzEase);

    this.vx = (this.x - prevX) / dt;
    this.vy = (this.y - prevY) / dt;
    this.vz = (this.z - prevZ) / dt;
    this.speedMs = Math.hypot(this.vx, this.vy, this.vz);

    if (perspective === 'first') {
      this.yaw = cameraYaw;
    }

    if (t >= 1) {
      this.x = this.mantleEnd.x;
      this.y = this.mantleEnd.y;
      this.z = this.mantleEnd.z;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.speedMs = 0;
      this.grounded = true;
      this.inWater = false;
      this.waterDepth = 0;
      this.headUnderwater = false;
      this.airPeakY = this.y;
      this.mantleCooldown = 0.16;
      this.locomotion = 'idle';
      this.effects.emitDustPuff(this.x, this.y + 0.04, this.z, 3);
    }
  }
}
