import * as THREE from 'three';
import { BuildingTuple } from '../types/world';
import { WaterPhysicsMap } from '../world/waterPhysics';
import { terrainField } from '../world/terrain';
import { VehicleController, VehicleState } from '../vehicle/vehicleController';
import { PLAYER_HEIGHT, PLAYER_RADIUS } from './bodyScale';
import { IWorldCollision } from './types';

// A car directly above the player on the bridge is not within reach.
export function withinBoardingRange(distance: number, dy: number): boolean {
  return distance <= 5 && Math.abs(dy) <= 2.4;
}

export interface SummonOutcome {
  success: boolean;
  x: number;
  z: number;
  yaw: number;
  distance: number;
  message: string;
}

/**
 * Handles intelligent supercar summoning (`B` key), animated glowing holographic arrival beacon,
 * smooth drive-in glide, and collision-safe driver-side exit placement (`F` key).
 */
export class VehicleSummonManager {
  readonly fxGroup = new THREE.Group();

  private readonly outerRing: THREE.Mesh;
  private readonly innerRing: THREE.Mesh;
  private readonly beamCylinder: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly innerMat: THREE.MeshBasicMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;

  private beaconTimer = 0;
  private readonly beaconDuration = 2.6;

  // Smooth arrival glide state
  private gliding = false;
  get arriving(): boolean { return this.gliding; }
  private glideTime = 0;
  private readonly glideDuration = 0.65;
  private readonly glideStart = new THREE.Vector3();
  private readonly glideEnd = new THREE.Vector3();
  private glideYaw = 0;

  constructor() {
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x38c8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.innerMat = new THREE.MeshBasicMaterial({
      color: 0xffd066,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0x5ad8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const outerGeo = new THREE.RingGeometry(2.3, 2.75, 40);
    outerGeo.rotateX(-Math.PI * 0.5);
    this.outerRing = new THREE.Mesh(outerGeo, this.ringMat);
    this.outerRing.userData.nonCollidable = true;

    const innerGeo = new THREE.RingGeometry(1.4, 1.65, 32);
    innerGeo.rotateX(-Math.PI * 0.5);
    this.innerRing = new THREE.Mesh(innerGeo, this.innerMat);
    this.innerRing.userData.nonCollidable = true;

    const beamGeo = new THREE.CylinderGeometry(2.35, 2.55, 6.5, 28, 1, true);
    this.beamCylinder = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamCylinder.position.y = 3.25;
    this.beamCylinder.userData.nonCollidable = true;

    this.fxGroup.add(this.outerRing, this.innerRing, this.beamCylinder);
    this.fxGroup.visible = false;
  }

  /** Check whether candidate (x, z) is dry, flat, and clear of city buildings (car footprint ~2.4m x 4.8m) */
  private isSpotClearForCar(
    x: number,
    z: number,
    fromY: number,
    waterMap: WaterPhysicsMap,
    nearbyBuildings: BuildingTuple[],
    collision: IWorldCollision,
  ): boolean {
    // Reject water (check center + 4 surrounding points)
    if (
      waterMap.sample(x, z).inWater ||
      waterMap.sample(x + 2.2, z).inWater ||
      waterMap.sample(x - 2.2, z).inWater ||
      waterMap.sample(x, z + 2.2).inWater ||
      waterMap.sample(x, z - 2.2).inWater
    ) {
      return false;
    }

    // Reject building OBB overlaps
    for (let i = 0; i < nearbyBuildings.length; i++) {
      const [bx, bz, bw, bd, , rotY] = nearbyBuildings[i];
      const dx = x - bx;
      const dz = z - bz;
      const maxR = Math.hypot(bw, bd) * 0.5 + 3.2;
      if (dx * dx + dz * dz > maxR * maxR) continue;
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < bw * 0.5 + 2.6 && Math.abs(lz) < bd * 0.5 + 2.6) {
        return false;
      }
    }

    // Reject elevated landmark structures (like Chaoran Tai bastion interior) where ground isn't street level
    const baseTerrainY = terrainField.getSupportHeight(x, z, fromY);
    const g = collision.sampleGround(x, baseTerrainY + 0.25, z, 0.5, 0.5);
    if (g.hit && g.y > baseTerrainY + 0.65) {
      return false;
    }

    return true;
  }

  /** Find best dry open summon position near the player and smoothly glide the active supercar in */
  summonNearPlayer(
    playerX: number,
    playerY: number,
    playerZ: number,
    playerYaw: number,
    vehicle: VehicleController,
    waterMap: WaterPhysicsMap,
    collision: IWorldCollision,
    nearbyBuildings: BuildingTuple[],
  ): SummonOutcome {
    const fx = -Math.sin(playerYaw);
    const fz = -Math.cos(playerYaw);
    const rx = Math.cos(playerYaw);
    const rz = -Math.sin(playerYaw);

    // Prefer an unobstructed driver side within reach. Wider fallbacks still require walking.
    const candidateOffsets: [number, number][] = [
      [fx * 4.1, fz * 4.1],
      [fx * 4.1 + rx * 1.9, fz * 4.1 + rz * 1.9],
      [fx * 4.1 - rx * 1.9, fz * 4.1 - rz * 1.9],
      [fx * 5.8 + rx * 2.6, fz * 5.8 + rz * 2.6],
      [fx * 6.4 - rx * 2.6, fz * 6.4 - rz * 2.6],
      [fx * 7.2, fz * 7.2],
      [rx * 6.0, rz * 6.0],
      [-rx * 6.0, -rz * 6.0],
      [-fx * 6.5, -fz * 6.5],
    ];

    // Add wider radial search rings (10m, 16m, 24m, 34m) in case player is on Chaoran Tai wall or in river!
    for (const radius of [10, 16, 24, 34, 48]) {
      for (let k = 0; k < 12; k++) {
        const ang = playerYaw + (k / 12) * Math.PI * 2;
        candidateOffsets.push([-Math.sin(ang) * radius, -Math.cos(ang) * radius]);
      }
    }

    let bestX = playerX + fx * 6.0;
    let bestZ = playerZ + fz * 6.0;
    let found = false;
    let fromY = playerY;

    const origin = new THREE.Vector3(playerX,playerY+1,playerZ);
    const direction = new THREE.Vector3();
    for (const [ox, oz] of candidateOffsets) {
      const cx = playerX + ox;
      const cz = playerZ + oz;
      const dist = Math.hypot(ox,oz);
      if (dist <= 5) {
        const y = terrainField.getSupportHeight(cx,cz,playerY);
        if (!withinBoardingRange(dist,y+.88-playerY)) continue;
        direction.set(ox, y-playerY, oz);
        const span = direction.length();
        if (collision.raycastCamera(origin,direction.normalize(),span) < span) continue;
      }
      if (this.isSpotClearForCar(cx, cz, fromY, waterMap, nearbyBuildings, collision)) {
        bestX = cx;
        bestZ = cz;
        found = true;
        break;
      }
    }

    if (!found) {
      const safe = vehicle.getLastSafePose();
      if (safe) {
        fromY = safe.y;
        bestX = safe.x;
        bestZ = safe.z;
        found = true;
      }
    }

    if (!found) return {success:false,x:playerX,z:playerZ,yaw:playerYaw,distance:0,
      message:'附近没有合适的停车位置，请到开阔路面再召车'};

    // Orient car sideways/parallel to player so the driver door faces the player invitingly
    const targetYaw = playerYaw + Math.PI * 0.5;
    const carDirX = -Math.sin(targetYaw);
    const carDirZ = -Math.cos(targetYaw);

    // Start short cinematic glide 8m behind target spot (if clear) so the car smoothly sweeps to a halt!
    const startX = bestX - carDirX * 7.5;
    const startZ = bestZ - carDirZ * 7.5;
    // Check the swept path, not just its endpoints. Do not glide through the player.
    const canGlideFromBehind = [1.5,3,4.5,6,7.5].every(d => {
      const x = bestX - carDirX*d, z = bestZ - carDirZ*d;
      return Math.hypot(x-playerX,z-playerZ)>2.9 &&
        this.isSpotClearForCar(x,z,fromY,waterMap,nearbyBuildings,collision);
    });

    if (canGlideFromBehind) {
      this.glideStart.set(startX, fromY, startZ);
      this.glideEnd.set(bestX, 0.88, bestZ);
      this.glideYaw = targetYaw;
      this.gliding = true;
      this.glideTime = 0;
      vehicle.teleport(startX, startZ, targetYaw, fromY);
    } else {
      this.gliding = false;
      vehicle.teleport(bestX, bestZ, targetYaw, fromY);
    }

    // Activate glowing summon landing pad beacon
    const beaconY = terrainField.getSupportHeight(bestX, bestZ, fromY) + 0.08;
    this.fxGroup.position.set(bestX, beaconY, bestZ);
    this.fxGroup.visible = true;
    this.beaconTimer = this.beaconDuration;

    const dist = Math.hypot(bestX - playerX, bestZ - playerZ);
    const spec = vehicle.getSupercarSpec();
    const near = withinBoardingRange(dist,beaconY+.8-playerY);
    const message = `🏎 ${spec.name} · ${Math.round(dist)} m · ` +
      (near ? (this.gliding ? '停稳后按 F 上车' : '按 F 上车') : '走到车旁再按 F 上车');

    return { success: found, x: bestX, z: bestZ, yaw: targetYaw, distance: dist, message };
  }

  /** Compute a safe standing exit pose next to the driver's door when exiting the vehicle */
  computeSafeExitPose(
    vehicleState: VehicleState,
    collision: IWorldCollision,
    waterMap: WaterPhysicsMap,
  ): { x: number; y: number; z: number; yaw: number } {
    const fx = -Math.sin(vehicleState.yaw);
    const fz = -Math.cos(vehicleState.yaw);
    // Right vector = (+cos(yaw), -sin(yaw)), so Driver Left side = (-cos(yaw), +sin(yaw))
    const rx = Math.cos(vehicleState.yaw);
    const rz = -Math.sin(vehicleState.yaw);

    const offsets: [number, number][] = [
      [-rx * 2.15 - fx * 0.15, -rz * 2.15 - fz * 0.15], // Driver left side (preferred)
      [rx * 2.15 - fx * 0.15, rz * 2.15 - fz * 0.15],   // Passenger right side
      [-fx * 3.1, -fz * 3.1],                            // Rear of car
      [fx * 3.1, fz * 3.1],                              // Front of car
    ];

    for (const [ox, oz] of offsets) {
      const ex = vehicleState.x + ox;
      const ez = vehicleState.z + oz;
      const res = collision.resolveHorizontal(vehicleState.x, vehicleState.z, ex, ez, vehicleState.y - 0.5, PLAYER_RADIUS + .02, PLAYER_HEIGHT + .02);
      const movedDist = Math.hypot(res.x - vehicleState.x, res.z - vehicleState.z);
      if (movedDist >= 1.55) {
        const ws = waterMap.sample(res.x, res.z);
        const dryY = terrainField.getWalkableHeight(res.x, res.z, vehicleState.y);
        const g = collision.sampleGround(res.x, Math.max(dryY + 0.2, vehicleState.y), res.z, 0.6, 0.3);
        const exitY = g.hit && g.walkable ? g.y : ws.inWater ? ws.waterSurfaceY - 1.15 : dryY;
        return { x: res.x, y: exitY, z: res.z, yaw: vehicleState.yaw };
      }
    }

    // Fallback: stand right beside driver side
    const fbX = vehicleState.x - rx * 2.1;
    const fbZ = vehicleState.z - rz * 2.1;
    return {
      x: fbX,
      y: Math.max(terrainField.getWalkableHeight(fbX, fbZ, vehicleState.y), vehicleState.y - 0.5),
      z: fbZ,
      yaw: vehicleState.yaw,
    };
  }

  update(dt: number, vehicle: VehicleController): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.gliding) {
      this.glideTime += clampedDt;
      const rawT = Math.min(1, this.glideTime / this.glideDuration);
      // Cubic ease-out smooth braking halt!
      const ease = 1 - Math.pow(1 - rawT, 3);
      const curX = THREE.MathUtils.lerp(this.glideStart.x, this.glideEnd.x, ease);
      const curZ = THREE.MathUtils.lerp(this.glideStart.z, this.glideEnd.z, ease);
      vehicle.teleport(curX, curZ, this.glideYaw, this.glideStart.y);
      if (rawT >= 1) {
        this.gliding = false;
      }
    }

    if (this.beaconTimer > 0) {
      this.beaconTimer = Math.max(0, this.beaconTimer - clampedDt);
      const t = 1 - this.beaconTimer / this.beaconDuration;
      const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const pulse = 1 + Math.sin(t * Math.PI * 6) * 0.08;

      this.outerRing.scale.setScalar(pulse + t * 0.35);
      this.innerRing.rotation.y += clampedDt * 2.4;
      this.ringMat.opacity = Math.max(0, fade * 0.72);
      this.innerMat.opacity = Math.max(0, fade * 0.62);
      this.beamMat.opacity = Math.max(0, fade * fade * 0.18);

      if (this.beaconTimer <= 0) {
        this.fxGroup.visible = false;
      }
    }
  }
}
