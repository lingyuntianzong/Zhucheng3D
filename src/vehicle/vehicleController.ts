import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { BuildingTuple } from '../types/world';

export interface VehicleInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
}

export interface VehicleState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedKmh: number;
  gear: 'D' | 'R' | 'N' | 'P';
  braking: boolean;
  forwardDir: THREE.Vector3;
}

export class VehicleController {
  readonly mesh = new THREE.Group();
  readonly world: CANNON.World;
  readonly chassisBody: CANNON.Body;
  readonly vehicle: CANNON.RaycastVehicle;

  private readonly wheelMeshes: THREE.Group[] = [];
  private readonly brakeLightMat: THREE.MeshStandardMaterial;
  private readonly headlightMat: THREE.MeshStandardMaterial;
  private readonly headSpotL: THREE.SpotLight;
  private readonly headSpotR: THREE.SpotLight;

  private currentSteer = 0;
  private readonly buildingBodies: CANNON.Body[] = [];
  private lastColliderX = Number.NaN;
  private lastColliderZ = Number.NaN;
  private readonly tempForward = new THREE.Vector3();
  private readonly tempEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(bounds: { minX: number; maxX: number; minZ: number; maxZ: number }) {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -11.5, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.defaultContactMaterial.friction = 0.05;
    this.world.defaultContactMaterial.restitution = 0.1;

    // Flat Phase-1 driving ground (giant static Box guarantees 100% reliable RaycastVehicle hits)
    const groundBody = new CANNON.Body({
      mass: 0,
      shape: new CANNON.Box(new CANNON.Vec3(14000, 1, 14000)),
      position: new CANNON.Vec3(0, -1, 0),
    });
    this.world.addBody(groundBody);

    // 4 perimeter boundary walls keeping vehicle cleanly inside Zhucheng Phase 1 bounds
    this.addBoundaryWalls(bounds);

    // Vehicle physics chassis (Local -Z is forward, +Y is up, +X is right)
    this.chassisBody = new CANNON.Body({
      mass: 1250,
      shape: new CANNON.Box(new CANNON.Vec3(0.96, 0.36, 2.15)),
      position: new CANNON.Vec3(0, 0.9, 0),
      linearDamping: 0.06,
      angularDamping: 0.25,
    });
    this.chassisBody.allowSleep = false;

    this.vehicle = new CANNON.RaycastVehicle({
      chassisBody: this.chassisBody,
      indexRightAxis: 0,
      indexUpAxis: 1,
      indexForwardAxis: 2,
    });

    const wheelOpts: CANNON.WheelInfoOptions = {
      radius: 0.38,
      directionLocal: new CANNON.Vec3(0, -1, 0),
      suspensionStiffness: 40,
      suspensionRestLength: 0.42,
      frictionSlip: 3.6,
      dampingRelaxation: 3.4,
      dampingCompression: 4.5,
      maxSuspensionForce: 100000,
      rollInfluence: 0.06,
      axleLocal: new CANNON.Vec3(-1, 0, 0),
      chassisConnectionPointLocal: new CANNON.Vec3(),
      maxSuspensionTravel: 0.32,
      customSlidingRotationalSpeed: -30,
      useCustomSlidingRotationalSpeed: true,
    };

    const wheelPositions: [number, number, number][] = [
      [-0.88, -0.02, -1.36], // 0: Front-Left
      [0.88, -0.02, -1.36],  // 1: Front-Right
      [-0.88, -0.02, 1.34],  // 2: Rear-Left
      [0.88, -0.02, 1.34],   // 3: Rear-Right
    ];
    for (const p of wheelPositions) {
      this.vehicle.addWheel({
        ...wheelOpts,
        chassisConnectionPointLocal: new CANNON.Vec3(p[0], p[1], p[2]),
      });
    }
    this.vehicle.addToWorld(this.world);

    // Build stylized low-poly car visual
    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0xcc2222,
      emissive: new THREE.Color(0xff2a2a),
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff5d6),
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });

    this.headSpotL = new THREE.SpotLight(0xfff3d4, 0, 65, Math.PI / 5, 0.55, 1.4);
    this.headSpotR = new THREE.SpotLight(0xfff3d4, 0, 65, Math.PI / 5, 0.55, 1.4);

    this.buildCarVisual();
  }

  private addBoundaryWalls(b: { minX: number; maxX: number; minZ: number; maxZ: number }): void {
    const bw = (b.maxX - b.minX) * 0.5 + 40;
    const bd = (b.maxZ - b.minZ) * 0.5 + 40;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;

    const walls: [number, number, number, number][] = [
      [cx, b.minZ - 10, bw, 10],
      [cx, b.maxZ + 10, bw, 10],
      [b.minX - 10, cz, 10, bd],
      [b.maxX + 10, cz, 10, bd],
    ];
    for (const [x, z, hx, hz] of walls) {
      const wall = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(hx, 8, hz)),
        position: new CANNON.Vec3(x, 4, z),
      });
      this.world.addBody(wall);
    }
  }

  private buildCarVisual(): void {
    const bodyPaint = new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.35, metalness: 0.15 });
    const accentPaint = new THREE.MeshStandardMaterial({ color: 0xe85d44, roughness: 0.4, metalness: 0.1 });
    const darkTrim = new THREE.MeshStandardMaterial({ color: 0x242c36, roughness: 0.72 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x2d4154, roughness: 0.18, metalness: 0.35 });

    // Lower body chassis
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.62, 4.35), bodyPaint);
    lowerBody.position.set(0, 0.08, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.mesh.add(lowerBody);

    // Sporty coral-red side stripe & front splitter
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.13, 4.28), accentPaint);
    stripe.position.set(0, -0.06, 0);
    this.mesh.add(stripe);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.24, 0.24), darkTrim);
    bumperF.position.set(0, -0.14, -2.14);
    this.mesh.add(bumperF);

    const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.24, 0.24), darkTrim);
    bumperR.position.set(0, -0.14, 2.14);
    this.mesh.add(bumperR);

    // Cabin / greenhouse
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 2.15), glassMat);
    cabin.position.set(0, 0.64, 0.18);
    cabin.castShadow = true;
    this.mesh.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 1.95), bodyPaint);
    roof.position.set(0, 0.94, 0.2);
    roof.castShadow = true;
    this.mesh.add(roof);

    // Rear spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 0.32), accentPaint);
    spoiler.position.set(0, 0.54, 1.95);
    this.mesh.add(spoiler);

    // Headlights (front = -Z)
    for (const sx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), this.headlightMat);
      hl.position.set(sx, 0.12, -2.18);
      this.mesh.add(hl);
    }

    // Taillights (rear = +Z)
    for (const sx of [-0.66, 0.66]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.08), this.brakeLightMat);
      tl.position.set(sx, 0.14, 2.18);
      this.mesh.add(tl);
    }

    // Night headlight spotlights
    const targetL = new THREE.Object3D();
    targetL.position.set(-0.65, -0.4, -22);
    const targetR = new THREE.Object3D();
    targetR.position.set(0.65, -0.4, -22);
    this.mesh.add(targetL, targetR);

    this.headSpotL.position.set(-0.65, 0.2, -2.15);
    this.headSpotL.target = targetL;
    this.headSpotR.position.set(0.65, 0.2, -2.15);
    this.headSpotR.target = targetR;
    this.mesh.add(this.headSpotL, this.headSpotR);

    // 4 independent wheel visuals (added directly to scene root later or synced in local space)
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.35, metalness: 0.6 });
    const tireGeom = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16);
    tireGeom.rotateZ(Math.PI / 2);
    const rimGeom = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 8);
    rimGeom.rotateZ(Math.PI / 2);

    for (let i = 0; i < 4; i++) {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(tireGeom, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeom, rimMat);
      wg.add(tire, rim);
      this.wheelMeshes.push(wg);
    }
  }

  attachToScene(scene: THREE.Scene): void {
    scene.add(this.mesh);
    for (const w of this.wheelMeshes) {
      scene.add(w);
    }
  }

  setHeadlightIntensity(intensity: number): void {
    this.headSpotL.intensity = intensity;
    this.headSpotR.intensity = intensity;
    this.headlightMat.emissiveIntensity = intensity > 0.5 ? 2.4 : 0.45;
  }

  teleport(x: number, z: number, yaw: number): void {
    this.chassisBody.position.set(x, 0.92, z);
    this.chassisBody.velocity.set(0, 0, 0);
    this.chassisBody.angularVelocity.set(0, 0, 0);
    this.chassisBody.quaternion.setFromEuler(0, yaw, 0, 'YXZ');
    this.currentSteer = 0;
    for (let i = 0; i < 4; i++) {
      this.vehicle.applyEngineForce(0, i);
      this.vehicle.setBrake(0, i);
      this.vehicle.setSteeringValue(0, i);
    }
    this.lastColliderX = Number.NaN;
    this.syncVisuals();
  }

  /** Refresh static cannon-es box colliders for buildings within ~85m of the car */
  updateLocalBuildingColliders(getNearby: (x: number, z: number, r: number) => BuildingTuple[]): void {
    const px = this.chassisBody.position.x;
    const pz = this.chassisBody.position.z;
    if (Math.hypot(px - this.lastColliderX, pz - this.lastColliderZ) < 26) {
      return;
    }
    this.lastColliderX = px;
    this.lastColliderZ = pz;

    for (const b of this.buildingBodies) {
      this.world.removeBody(b);
    }
    this.buildingBodies.length = 0;

    const nearby = getNearby(px, pz, 85);
    for (const [bx, bz, bw, bd, bh, rotY] of nearby) {
      // Skip if building overlaps current spawn position (safety guard)
      const dist = Math.hypot(bx - px, bz - pz);
      if (dist < Math.max(bw, bd) * 0.5 + 1.5) continue;

      const body = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(bw * 0.5, Math.min(bh, 12) * 0.5, bd * 0.5)),
        position: new CANNON.Vec3(bx, Math.min(bh, 12) * 0.5, bz),
      });
      body.quaternion.setFromEuler(0, rotY, 0);
      this.world.addBody(body);
      this.buildingBodies.push(body);
    }
  }

  step(dt: number, input: VehicleInput, activeDriving: boolean): VehicleState {
    const clampedDt = Math.min(dt, 0.05);

    // Compute signed forward speed along car's local -Z axis
    this.tempForward.set(0, 0, -1).applyQuaternion(this.mesh.quaternion);
    const vel = this.chassisBody.velocity;
    const forwardSpeed = vel.x * this.tempForward.x + vel.z * this.tempForward.z;
    const speedKmh = Math.hypot(vel.x, vel.z) * 3.6;

    // Speed-sensitive steering (responsive at low speed, stable at high speed)
    const maxSteer = THREE.MathUtils.lerp(0.46, 0.16, THREE.MathUtils.clamp(speedKmh / 100, 0, 1));
    let targetSteer = 0;
    if (activeDriving) {
      if (input.left) targetSteer += maxSteer;
      if (input.right) targetSteer -= maxSteer;
    }
    const steerLerp = Math.min(1, clampedDt * (targetSteer === 0 ? 10 : 7.5));
    this.currentSteer = THREE.MathUtils.lerp(this.currentSteer, targetSteer, steerLerp);
    this.vehicle.setSteeringValue(this.currentSteer, 0);
    this.vehicle.setSteeringValue(this.currentSteer, 1);

    // Engine & braking forces
    let engineForce = 0;
    let brakeFront = 0;
    let brakeRear = 0;
    let braking = false;

    const maxForwardKmh = 115;
    const maxReverseKmh = 38;

    if (activeDriving) {
      if (input.handbrake) {
        braking = true;
        brakeRear = 38;
        brakeFront = 10;
        // Lower rear traction for crisp handbrake drift!
        this.vehicle.wheelInfos[2].frictionSlip = 1.05;
        this.vehicle.wheelInfos[3].frictionSlip = 1.05;
      } else {
        this.vehicle.wheelInfos[2].frictionSlip = 3.5;
        this.vehicle.wheelInfos[3].frictionSlip = 3.5;

        if (input.forward) {
          if (forwardSpeed < -1.5) {
            braking = true;
            brakeFront = 32;
            brakeRear = 32;
          } else if (speedKmh < maxForwardKmh) {
            // AWD torque curve: punchy launch, smooth high-speed cruise
            const torqueFactor = THREE.MathUtils.lerp(1.0, 0.42, speedKmh / maxForwardKmh);
            engineForce = 3200 * torqueFactor;
          }
        } else if (input.backward) {
          if (forwardSpeed > 1.5) {
            braking = true;
            brakeFront = 36;
            brakeRear = 30;
          } else if (speedKmh < maxReverseKmh) {
            engineForce = -2200;
          }
        } else {
          // Gentle coasting engine brake
          brakeFront = 1.2;
          brakeRear = 1.2;
        }
      }
    } else {
      // Parked while user explores in Free Camera mode
      brakeFront = 22;
      brakeRear = 22;
      this.vehicle.wheelInfos[2].frictionSlip = 3.5;
      this.vehicle.wheelInfos[3].frictionSlip = 3.5;
    }

    // AWD drive (40% front, 60% rear) feels super planted on stylized roads
    this.vehicle.applyEngineForce(engineForce * 0.45, 0);
    this.vehicle.applyEngineForce(engineForce * 0.45, 1);
    this.vehicle.applyEngineForce(engineForce * 0.65, 2);
    this.vehicle.applyEngineForce(engineForce * 0.65, 3);

    this.vehicle.setBrake(brakeFront, 0);
    this.vehicle.setBrake(brakeFront, 1);
    this.vehicle.setBrake(brakeRear, 2);
    this.vehicle.setBrake(brakeRear, 3);

    // Step physics
    this.world.step(1 / 60, clampedDt, 3);

    // Anti-flip recovery safeguard (keep car upright if it ever clips a wall sharply)
    this.tempEuler.setFromQuaternion(
      new THREE.Quaternion(
        this.chassisBody.quaternion.x,
        this.chassisBody.quaternion.y,
        this.chassisBody.quaternion.z,
        this.chassisBody.quaternion.w,
      ),
      'YXZ',
    );
    if (Math.abs(this.tempEuler.z) > 0.75 || Math.abs(this.tempEuler.x) > 0.75) {
      this.chassisBody.quaternion.setFromEuler(0, this.tempEuler.y, 0, 'YXZ');
      this.chassisBody.angularVelocity.scale(0.2, this.chassisBody.angularVelocity);
    }

    this.brakeLightMat.emissiveIntensity = braking ? 2.6 : 0.35;
    this.syncVisuals();

    let gear: 'D' | 'R' | 'N' | 'P' = 'D';
    if (!activeDriving) gear = 'P';
    else if (forwardSpeed < -0.5) gear = 'R';
    else if (speedKmh < 1.0 && !input.forward && !input.backward) gear = 'N';

    return {
      x: this.chassisBody.position.x,
      y: this.chassisBody.position.y,
      z: this.chassisBody.position.z,
      yaw: this.tempEuler.y,
      speedKmh,
      gear,
      braking,
      forwardDir: this.tempForward.clone(),
    };
  }

  private syncVisuals(): void {
    this.mesh.position.set(
      this.chassisBody.position.x,
      this.chassisBody.position.y,
      this.chassisBody.position.z,
    );
    this.mesh.quaternion.set(
      this.chassisBody.quaternion.x,
      this.chassisBody.quaternion.y,
      this.chassisBody.quaternion.z,
      this.chassisBody.quaternion.w,
    );

    for (let i = 0; i < this.vehicle.wheelInfos.length; i++) {
      this.vehicle.updateWheelTransform(i);
      const t = this.vehicle.wheelInfos[i].worldTransform;
      this.wheelMeshes[i].position.set(t.position.x, t.position.y, t.position.z);
      this.wheelMeshes[i].quaternion.set(t.quaternion.x, t.quaternion.y, t.quaternion.z, t.quaternion.w);
    }
  }
}
