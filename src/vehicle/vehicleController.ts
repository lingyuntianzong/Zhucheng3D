import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { BuildingTuple } from '../types/world';
import { WaterPhysicsMap, WaterSample } from '../world/waterPhysics';
import { terrainField } from '../world/terrain';
import { bankWalls } from '../world/fuqiWalls';
import {
  buildVoxelSupercar,
  buildVoxelWheel,
  BuiltSupercarVisual,
  SUPERCAR_SPECS,
  SupercarId,
  SupercarSpec,
} from './voxelSupercars';

export interface VehicleInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  boost: boolean;
}

export interface VehicleState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  speedKmh: number;
  gear: string;
  braking: boolean;
  boosting: boolean;
  inWater: boolean;
  submergeRatio: number;
  carId: SupercarId;
  forwardDir: THREE.Vector3;
}

const HULL_SAMPLE_POINTS: [number, number, number][] = [
  [-0.86, -0.34, -1.95], // Front-Left hull corner
  [0.86, -0.34, -1.95],  // Front-Right hull corner
  [-0.86, -0.34, 1.95],  // Rear-Left hull corner
  [0.86, -0.34, 1.95],   // Rear-Right hull corner
];

export class VehicleController {
  readonly mesh = new THREE.Group();
  readonly world: CANNON.World;
  readonly chassisBody: CANNON.Body;
  readonly vehicle: CANNON.RaycastVehicle;

  private readonly wheelSlots: THREE.Group[] = [];
  private readonly wheelVisuals: Record<SupercarId, THREE.Group[]> = {
    ferrari: [],
    koenigsegg: [],
  };
  private readonly supercarVisuals: Record<SupercarId, BuiltSupercarVisual>;
  private activeCarId: SupercarId = 'ferrari';
  private cockpitVisible = false;

  private readonly cockpitGroup = new THREE.Group();
  private readonly steeringWheel = new THREE.Group();
  private readonly clusterGlowMat: THREE.MeshStandardMaterial;
  private readonly brakeLightMat: THREE.MeshStandardMaterial;
  private readonly reverseLightMat: THREE.MeshStandardMaterial;
  private readonly headlightMat: THREE.MeshStandardMaterial;
  private readonly headSpotL: THREE.SpotLight;
  private readonly headSpotR: THREE.SpotLight;

  // Dynamic per-wheel & chassis ground support pads (conform to real Skadi DEM slopes & drop away over water!)
  private readonly wheelPads: CANNON.Body[] = [];
  private readonly chassisPad: CANNON.Body;
  private readonly riverbedBody: CANNON.Body;
  private readonly waterMap: WaterPhysicsMap;
  private readonly preStepWheelPos = new CANNON.Vec3();
  private readonly preStepNormalThree = new THREE.Vector3();
  private readonly preStepNormalCannon = new CANNON.Vec3();
  private readonly cannonUp = new CANNON.Vec3(0, 1, 0);
  private readonly cannonForward = new CANNON.Vec3(0, 0, -1);
  private readonly preStepForward = new CANNON.Vec3();
  private readonly preStepSlopeQuat = new CANNON.Quaternion();
  private readonly preStepYawQuat = new CANNON.Quaternion();
  private readonly waterHullWorldPos = new CANNON.Vec3();
  private readonly waterPointVel = new CANNON.Vec3();
  private readonly waterForceVec = new CANNON.Vec3();
  private readonly waterLocalOffset = new CANNON.Vec3();

  // Water submersion & safe-land recovery state
  private inWater = false;
  private wasInWater = false;
  private submergeRatio = 0;
  private waterSubmergeTime = 0;
  private splashTimeAcc = 0;
  private rippleTimeAcc = 0;
  private simTime = 0;
  private lastSafePose: { x: number; z: number; yaw: number; y: number } | null = null;
  private safePoseTimer = 0;

  // Lightweight pooled tire drift smoke particles (zero GC!)
  private readonly effectsGroup = new THREE.Group();
  private readonly smokeParticles: {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    age: number;
    life: number;
  }[] = [];
  private smokeCursor = 0;
  private smokeEmitAcc = 0;

  // Pooled voxel water splash spray particles (84 droplets, zero GC!)
  private readonly splashParticles: {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    age: number;
    life: number;
    baseScale: number;
  }[] = [];
  private splashCursor = 0;

  // Pooled expanding white-aqua foam ripple rings on the water surface (18 rings, zero GC!)
  private readonly waterRipples: {
    mesh: THREE.Mesh;
    age: number;
    life: number;
    maxScale: number;
  }[] = [];
  private rippleCursor = 0;

  private currentSteer = 0;
  private readonly buildingBodies: CANNON.Body[] = [];
  private lastColliderX = Number.NaN;
  private lastColliderZ = Number.NaN;
  private readonly tempForward = new THREE.Vector3();
  private readonly tempEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    waterMap: WaterPhysicsMap,
    initialCar: SupercarId = 'ferrari',
  ) {
    this.waterMap = waterMap;
    this.activeCarId = initialCar;

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -11.5, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.defaultContactMaterial.friction = 0.05;
    this.world.defaultContactMaterial.restitution = 0.14;

    // Dynamic underwater riverbed floor (repositioned beneath the car to track local river/lake DEM water surface - 2.6m!)
    this.riverbedBody = new CANNON.Body({
      mass: 0,
      shape: new CANNON.Box(new CANNON.Vec3(14000, 1, 14000)),
      position: new CANNON.Vec3(0, -3.6, 0),
    });
    this.world.addBody(this.riverbedBody);

    // 4 perimeter boundary walls keeping vehicle cleanly inside Zhucheng bounds
    this.addBoundaryWalls(bounds);

    // Hypercar physics chassis (Local -Z is forward, +Y is up, +X is right)
    this.chassisBody = new CANNON.Body({
      mass: 1280,
      shape: new CANNON.Box(new CANNON.Vec3(0.96, 0.36, 2.2)),
      position: new CANNON.Vec3(0, 0.9, 0),
      linearDamping: 0.008, // Explicit aero drag & liquid drag replace heavy constant linear damping for 1000 km/h!
      angularDamping: 0.28,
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
      suspensionStiffness: 48,
      suspensionRestLength: 0.42,
      frictionSlip: 4.2,
      dampingRelaxation: 3.8,
      dampingCompression: 5.0,
      maxSuspensionForce: 220000,
      rollInfluence: 0.045,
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

      // Individual dynamic ground pad beneath each wheel (moves to y=-100 whenever that wheel is over open water!)
      const pad = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(0.62, 1.0, 0.62)),
        position: new CANNON.Vec3(p[0], -1.0, p[2]),
      });
      this.world.addBody(pad);
      this.wheelPads.push(pad);
    }

    // Chassis safety land pad (active only when all 4 wheels are on dry land/bridge so nose can pitch freely off riverbanks!)
    this.chassisPad = new CANNON.Body({
      mass: 0,
      shape: new CANNON.Box(new CANNON.Vec3(0.92, 1.0, 1.9)),
      position: new CANNON.Vec3(0, -1.0, 0),
    });
    this.world.addBody(this.chassisPad);

    // Register preStep water-ground updater BEFORE vehicle.addToWorld so RaycastVehicle sees updated pads every substep!
    this.world.addEventListener('preStep', () => {
      this.updateDynamicGroundPads();
    });
    this.vehicle.addToWorld(this.world);

    // Shared live vehicle lighting materials
    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0xcc1818,
      emissive: new THREE.Color(0xff2218),
      emissiveIntensity: 0.42,
      roughness: 0.25,
    });
    this.reverseLightMat = new THREE.MeshStandardMaterial({
      color: 0xe6eef5,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.22,
    });
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff6dc),
      emissiveIntensity: 0.65,
      roughness: 0.16,
    });
    this.clusterGlowMat = new THREE.MeshStandardMaterial({
      color: 0x1c2b3a,
      emissive: new THREE.Color(0xff2c24),
      emissiveIntensity: 1.0,
      roughness: 0.28,
    });

    this.headSpotL = new THREE.SpotLight(0xfff3d4, 0, 85, Math.PI / 5, 0.52, 1.3);
    this.headSpotR = new THREE.SpotLight(0xfff3d4, 0, 85, Math.PI / 5, 0.52, 1.3);

    // Build both pixelated flagship supercars (Ferrari SF90 XX & Koenigsegg Jesko Absolut)
    this.supercarVisuals = {
      ferrari: buildVoxelSupercar('ferrari', this.headlightMat, this.brakeLightMat, this.reverseLightMat),
      koenigsegg: buildVoxelSupercar('koenigsegg', this.headlightMat, this.brakeLightMat, this.reverseLightMat),
    };

    this.buildSharedVehicleRig();
    this.setSupercar(this.activeCarId);
    this.initParticlePools();
  }

  /** Update per-wheel static ground pads before each physics substep to hug real Skadi DEM slopes & drop over water! */
  private updateDynamicGroundPads(): void {
    const cx = this.chassisBody.position.x;
    const cz = this.chassisBody.position.z;
    const bank = terrainField.onBankRoad(cx,cz,this.chassisBody.position.y);
    const localGroundY = bank ? terrainField.getBankHeight(cx,cz) : terrainField.getHeight(cx,cz);
    const localWaterY = terrainField.getWaterSurfaceY(cx, cz);
    const centerSample = this.waterMap.sample(cx, cz);
    const minSurfaceY = Math.min(localGroundY, localWaterY);
    let dryWheels = 0;

    // Keep riverbed floor strictly 2.6m below min(dry land, water surface) so it can NEVER poke above cut-in flatPads!
    this.riverbedBody.position.set(0, minSurfaceY - 3.6, 0);
    this.riverbedBody.aabbNeedsUpdate = true;
    this.riverbedBody.updateAABB();

    for (let i = 0; i < 4; i++) {
      this.chassisBody.pointToWorldFrame(
        this.vehicle.wheelInfos[i].chassisConnectionPointLocal,
        this.preStepWheelPos,
      );
      const wx = this.preStepWheelPos.x;
      const wz = this.preStepWheelPos.z;
      const pad = this.wheelPads[i];
      const wSample = this.waterMap.sample(wx, wz);

      // Only disable a wheel pad when that wheel is actually over open water (NEVER on dry land!)
      if (!wSample.inWater) {
        const wy = bank ? terrainField.getBankHeight(wx,wz) : terrainField.getHeight(wx,wz);
        terrainField.getNormal(wx, wz, this.preStepNormalThree, bank);
        this.preStepNormalCannon.set(this.preStepNormalThree.x, this.preStepNormalThree.y, this.preStepNormalThree.z);
        pad.quaternion.setFromVectors(this.cannonUp, this.preStepNormalCannon);
        // Offset center by -normal * 1.0 so the top face of the 2m-thick pad touches (wx, wy, wz) exactly on ANY slope!
        pad.position.set(
          wx - this.preStepNormalThree.x,
          wy - this.preStepNormalThree.y,
          wz - this.preStepNormalThree.z,
        );
        dryWheels++;
      } else {
        pad.position.set(wx, minSurfaceY - 120.0, wz);
      }
      pad.aabbNeedsUpdate = true;
      pad.updateAABB();
    }

    // Dry-land anti-tunneling safety recovery: prevent supercar from ever tunneling beneath dry hills or bridge seams
    if (!centerSample.inWater && dryWheels === 4 && this.chassisBody.position.y < localGroundY + 0.12) {
      this.chassisBody.position.y = localGroundY + 0.65;
      this.chassisBody.velocity.y = Math.max(0, this.chassisBody.velocity.y);
    }

    if (dryWheels === 4 && !centerSample.inWater) {
      terrainField.getNormal(cx, cz, this.preStepNormalThree, bank);
      this.preStepNormalCannon.set(this.preStepNormalThree.x, this.preStepNormalThree.y, this.preStepNormalThree.z);
      // Align longitudinal 1.84m x 3.80m pad with BOTH chassis yaw AND terrain slope normal!
      this.chassisBody.quaternion.vmult(this.cannonForward, this.preStepForward);
      const padYaw =
        Math.hypot(this.preStepForward.x, this.preStepForward.z) > 1e-4
          ? Math.atan2(-this.preStepForward.x, -this.preStepForward.z)
          : 0;
      this.preStepSlopeQuat.setFromVectors(this.cannonUp, this.preStepNormalCannon);
      this.preStepYawQuat.setFromAxisAngle(this.cannonUp, padYaw);
      this.preStepSlopeQuat.mult(this.preStepYawQuat, this.chassisPad.quaternion);
      this.chassisPad.position.set(
        cx - this.preStepNormalThree.x,
        localGroundY - this.preStepNormalThree.y,
        cz - this.preStepNormalThree.z,
      );
    } else {
      this.chassisPad.position.set(cx, minSurfaceY - 120.0, cz);
    }
    this.chassisPad.aabbNeedsUpdate = true;
    this.chassisPad.updateAABB();
  }

  private buildSharedVehicleRig(): void {
    this.mesh.add(this.supercarVisuals.ferrari.root);
    this.mesh.add(this.supercarVisuals.koenigsegg.root);

    // Night headlight spotlights mounted forward (-Z)
    const targetL = new THREE.Object3D();
    targetL.position.set(-0.68, -0.45, -34);
    const targetR = new THREE.Object3D();
    targetR.position.set(0.68, -0.45, -34);
    this.mesh.add(targetL, targetR);

    this.headSpotL.position.set(-0.68, -0.1, -2.25);
    this.headSpotL.target = targetL;
    this.headSpotR.position.set(0.68, -0.1, -2.25);
    this.headSpotR.target = targetR;
    this.mesh.add(this.headSpotL, this.headSpotR);

    // Sculpted pixel-carbon cockpit dashboard & flat-bottom supercar steering wheel (Cockpit View C)
    const dashMat = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.72, metalness: 0.2 });
    const dashTrimMat = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.35, metalness: 0.55 });
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.2, 0.46), dashMat);
    dash.position.set(0, 0.08, -0.78);
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.04), this.clusterGlowMat);
    cluster.position.set(-0.34, 0.19, -0.58);
    this.cockpitGroup.add(dash, cluster);

    this.steeringWheel.position.set(-0.34, 0.25, -0.34);
    this.steeringWheel.rotation.x = 0.22;
    const wheelTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.032), dashMat);
    wheelTop.position.y = 0.16;
    const wheelBot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.036, 0.032), dashMat);
    wheelBot.position.y = -0.15;
    const wheelL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.28, 0.032), dashMat);
    wheelL.position.x = -0.15;
    const wheelR = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.28, 0.032), dashMat);
    wheelR.position.x = 0.15;
    const wheelTopMarker = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.036), this.clusterGlowMat);
    wheelTopMarker.position.y = 0.16;
    const wheelHub = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.04), dashTrimMat);
    const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.034, 0.024), dashTrimMat);
    this.steeringWheel.add(wheelTop, wheelBot, wheelL, wheelR, wheelTopMarker, wheelHub, wheelSpoke);
    this.cockpitGroup.add(this.steeringWheel);
    this.cockpitGroup.visible = false;
    this.mesh.add(this.cockpitGroup);

    // 4 wheel slots containing swappable Ferrari & Koenigsegg voxel racing wheels
    for (let i = 0; i < 4; i++) {
      const slot = new THREE.Group();
      const isRear = i >= 2;
      const fWheel = buildVoxelWheel(SUPERCAR_SPECS.ferrari.rimHex, SUPERCAR_SPECS.ferrari.caliperHex, isRear);
      const kWheel = buildVoxelWheel(SUPERCAR_SPECS.koenigsegg.rimHex, SUPERCAR_SPECS.koenigsegg.caliperHex, isRear);
      slot.add(fWheel, kWheel);
      this.wheelVisuals.ferrari.push(fWheel);
      this.wheelVisuals.koenigsegg.push(kWheel);
      this.wheelSlots.push(slot);
    }
  }

  private initParticlePools(): void {
    // 1. Tire drift smoke puffs (44 spheres)
    const smokeGeo = new THREE.SphereGeometry(0.28, 7, 6);
    for (let i = 0; i < 44; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe8edf2,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      this.effectsGroup.add(mesh);
      this.smokeParticles.push({ mesh, vel: new THREE.Vector3(), age: 99, life: 0.75 });
    }

    // 2. Voxel water splash spray droplets (84 crisp pixel water cubes!)
    const dropGeo = new THREE.BoxGeometry(0.17, 0.17, 0.17);
    for (let i = 0; i < 84; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xf2fbff : i % 3 === 1 ? 0xb4e9ff : 0x70cef2,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(dropGeo, mat);
      mesh.visible = false;
      this.effectsGroup.add(mesh);
      this.splashParticles.push({
        mesh,
        vel: new THREE.Vector3(),
        age: 99,
        life: 0.9,
        baseScale: 1,
      });
    }

    // 3. Expanding water surface foam ripple rings (18 crisp slender concentric rings at y = -0.052)
    const ringGeo = new THREE.RingGeometry(0.9, 1.0, 32);
    ringGeo.rotateX(-Math.PI * 0.5);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe8f9ff,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.effectsGroup.add(mesh);
      this.waterRipples.push({ mesh, age: 99, life: 1.8, maxScale: 8.5 });
    }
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
        shape: new CANNON.Box(new CANNON.Vec3(hx, 70, hz)),
        position: new CANNON.Vec3(x, 10, z),
      });
      this.world.addBody(wall);
    }
  }

  getSupercarId(): SupercarId {
    return this.activeCarId;
  }

  getSupercarSpec(): SupercarSpec {
    return SUPERCAR_SPECS[this.activeCarId];
  }

  setSupercar(id: SupercarId): SupercarSpec {
    this.activeCarId = id;
    const isFerrari = id === 'ferrari';
    this.supercarVisuals.ferrari.root.visible = isFerrari;
    this.supercarVisuals.koenigsegg.root.visible = !isFerrari;

    for (let i = 0; i < 4; i++) {
      this.wheelVisuals.ferrari[i].visible = isFerrari;
      this.wheelVisuals.koenigsegg[i].visible = !isFerrari;
    }

    this.clusterGlowMat.emissive.setHex(this.supercarVisuals[id].cockpitDashAccent);
    this.setCockpitVisible(this.cockpitVisible);
    return SUPERCAR_SPECS[id];
  }

  toggleSupercar(): SupercarSpec {
    return this.setSupercar(this.activeCarId === 'ferrari' ? 'koenigsegg' : 'ferrari');
  }

  isInWater(): boolean {
    return this.inWater;
  }

  getLastSafePose(): { x: number; z: number; yaw: number; y: number } | null {
    return this.lastSafePose;
  }

  attachToScene(scene: THREE.Scene): void {
    scene.add(this.mesh);
    scene.add(this.effectsGroup);
    for (const w of this.wheelSlots) {
      scene.add(w);
    }
  }

  setCockpitVisible(visible: boolean): void {
    this.cockpitVisible = visible;
    this.cockpitGroup.visible = visible;
    this.supercarVisuals.ferrari.exteriorCanopy.visible = !visible;
    this.supercarVisuals.koenigsegg.exteriorCanopy.visible = !visible;
  }

  /** Toggle chassis, detached wheel slots, and tire/water effect meshes together (e.g. when entering building interiors) */
  setAllVisible(visible: boolean): void {
    this.mesh.visible = visible;
    for (let i = 0; i < this.wheelSlots.length; i++) {
      this.wheelSlots[i].visible = visible;
    }
    this.effectsGroup.visible = visible;
  }

  setHeadlightIntensity(intensity: number): void {
    this.headSpotL.intensity = intensity;
    this.headSpotR.intensity = intensity;
    this.headlightMat.emissiveIntensity = intensity > 0.5 ? 2.6 : 0.65;
  }

  teleport(x: number, z: number, yaw: number, fromY = Infinity): void {
    const groundY = terrainField.getSupportHeight(x, z, fromY);
    this.chassisBody.position.set(x, groundY + 0.88, z);
    this.chassisBody.velocity.set(0, 0, 0);
    this.chassisBody.angularVelocity.set(0, 0, 0);
    // Align chassis pitch/roll smoothly with local driveable road/bridge slope normal + heading yaw
    terrainField.getNormal(x, z, this.preStepNormalThree, terrainField.onBankRoad(x,z,fromY));
    this.preStepNormalCannon.set(this.preStepNormalThree.x, this.preStepNormalThree.y, this.preStepNormalThree.z);
    this.preStepSlopeQuat.setFromVectors(this.cannonUp, this.preStepNormalCannon);
    this.preStepYawQuat.setFromAxisAngle(this.cannonUp, yaw);
    this.preStepSlopeQuat.mult(this.preStepYawQuat, this.chassisBody.quaternion);
    this.currentSteer = 0;
    this.inWater = false;
    this.wasInWater = false;
    this.submergeRatio = 0;
    this.waterSubmergeTime = 0;
    for (let i = 0; i < 4; i++) {
      this.vehicle.applyEngineForce(0, i);
      this.vehicle.setBrake(0, i);
      this.vehicle.setSteeringValue(0, i);
    }
    this.lastColliderX = Number.NaN;
    this.updateDynamicGroundPads();
    if (!this.waterMap.sample(x, z).inWater) {
      this.lastSafePose = { x, z, yaw, y: groundY };
    }
    this.syncVisuals();
  }

  /** Set velocity directly along 3D heading (used for QA verification & instant launch testing) */
  setCruiseSpeedKmh(kmh: number): void {
    this.tempForward.set(0, 0, -1).applyQuaternion(this.mesh.quaternion);
    const ms = kmh / 3.6;
    this.chassisBody.velocity.set(this.tempForward.x * ms, this.tempForward.y * ms, this.tempForward.z * ms);
  }

  /** Refresh static cannon-es box colliders for buildings with speed-scaled lookahead (safe up to 1000 km/h!) */
  updateLocalBuildingColliders(getNearby: (x: number, z: number, r: number) => BuildingTuple[]): void {
    const px = this.chassisBody.position.x;
    const pz = this.chassisBody.position.z;
    const speedMs = Math.hypot(this.chassisBody.velocity.x, this.chassisBody.velocity.z);
    const refreshThreshold = speedMs > 80 ? 18 : 26;
    if (Math.hypot(px - this.lastColliderX, pz - this.lastColliderZ) < refreshThreshold) {
      return;
    }
    this.lastColliderX = px;
    this.lastColliderZ = pz;

    for (const b of this.buildingBodies) {
      this.world.removeBody(b);
    }
    this.buildingBodies.length = 0;

    // Keep the short retaining-wall segments out of the 55-building budget.
    // Compound bodies cover the next refresh plus a fast frame and the car nose.
    // Unlike building skirts their tops must stay entirely below the bridge.
    const walls = new Map<number, CANNON.Body>();
    for (const w of bankWalls(px, pz, 48)) {
      const top = terrainField.isOnBridge(w.x,w.z)
        ? Math.min(w.top, terrainField.getHeight(w.x,w.z) - .78) : w.top;
      if (top <= w.bottom) continue;
      const key = w.side * (w.x < -1000 ? 1 : 2);
      let body = walls.get(key);
      const y = (top + w.bottom) / 2;
      if (!body) {
        body = new CANNON.Body({ mass: 0, position: new CANNON.Vec3(w.x,y,w.z) });
        walls.set(key, body);
      }
      body.addShape(new CANNON.Box(new CANNON.Vec3(w.width/2, (top-w.bottom)/2, w.len/2)),
        new CANNON.Vec3(w.x-body.position.x, y-body.position.y, w.z-body.position.z),
        new CANNON.Quaternion().setFromEuler(0,w.yaw,0));
    }
    for (const wall of walls.values()) {
      this.world.addBody(wall);
      this.buildingBodies.push(wall);
    }

    // Look ahead further along velocity at hyper-speed so colliders are always ready before arrival
    const lookaheadDist = Math.min(95, speedMs * 0.35);
    const queryX = speedMs > 25 ? px + (this.chassisBody.velocity.x / speedMs) * lookaheadDist : px;
    const queryZ = speedMs > 25 ? pz + (this.chassisBody.velocity.z / speedMs) * lookaheadDist : pz;
    const queryRadius = Math.min(170, 88 + speedMs * 0.32);

    const nearby = getNearby(queryX, queryZ, queryRadius);
    // Keep closest ~55 buildings to stay well under 0.2ms physics broadphase cost
    if (nearby.length > 55) {
      nearby.sort((a, b) => Math.hypot(a[0] - px, a[1] - pz) - Math.hypot(b[0] - px, b[1] - pz));
    }
    const maxCount = Math.min(nearby.length, 55);
    for (let i = 0; i < maxCount; i++) {
      const [bx, bz, bw, bd, bh, rotY] = nearby[i];
      // Transform car position into building's local OBB frame (inverse of Three.js/Cannon rotationY(rotY))
      const dx = px - bx;
      const dz = pz - bz;
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < bw * 0.5 + 0.8 && Math.abs(lz) < bd * 0.5 + 0.8) continue;

      const bGroundY = terrainField.getHeight(bx, bz);
      const aboveH = Math.min(bh, 14);
      // Deck rail and lamp proxies must end at the soffit, not in traffic below.
      const skirt = bx >= -1106 && bx <= -926 && terrainField.isOnBridge(bx,bz) ? .72 : 4.2;
      const colH = aboveH + skirt;
      const body = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(bw * 0.5, colH * 0.5, bd * 0.5)),
        position: new CANNON.Vec3(bx, bGroundY + (aboveH - skirt) * 0.5, bz),
      });
      body.quaternion.setFromEuler(0, rotY, 0);
      this.world.addBody(body);
      this.buildingBodies.push(body);
    }
  }

  /** Apply realistic 4-point liquid buoyancy, flooding sink, hydroplaning skip, hydrodynamic drag & wave sway */
  private applyLiquidHydrodynamics(dt: number, speedMs: number): void {
    const mass = this.chassisBody.mass;
    const weight = mass * 11.5;

    let submergedCount = 0;
    let maxDepth = 0;
    let avgFlowX = 0;
    let avgFlowZ = 0;
    let firstSample: WaterSample | null = null;

    // Sample all 4 hull corners for realistic nose-dive & side-roll torque into rivers/lakes
    for (let i = 0; i < HULL_SAMPLE_POINTS.length; i++) {
      const [lx, ly, lz] = HULL_SAMPLE_POINTS[i];
      this.waterLocalOffset.set(lx, ly, lz);
      this.chassisBody.pointToWorldFrame(this.waterLocalOffset, this.waterHullWorldPos);

      const wx = this.waterHullWorldPos.x;
      const wy = this.waterHullWorldPos.y;
      const wz = this.waterHullWorldPos.z;
      const sample = this.waterMap.sample(wx, wz);

      if (!sample.inWater) continue;
      const depth = sample.waterSurfaceY - wy;
      if (depth <= 0) continue;

      submergedCount++;
      if (!firstSample) firstSample = sample;
      if (depth > maxDepth) maxDepth = depth;
      avgFlowX += sample.flowX;
      avgFlowZ += sample.flowZ;

      // Compute velocity of this hull corner in world space
      this.chassisBody.getVelocityAtWorldPoint(this.waterHullWorldPos, this.waterPointVel);

      // Gradual cabin flooding: brief splash buoyancy (0.78× weight) -> floods over 2.6s -> settles on riverbed (0.34× weight)
      const floodT = THREE.MathUtils.clamp((this.waterSubmergeTime - 0.55) / 2.4, 0, 1);
      const buoyancyRatio = THREE.MathUtils.lerp(0.78, 0.34, floodT);
      const cornerDepthFactor = Math.min(1.35, depth / 0.65);
      // Gentle surface wave oscillation so floating/sinking hull rocks realistically in the river
      const waveRipple = Math.sin(this.simTime * 2.8 + wx * 0.25 + wz * 0.2) * 0.08;
      let upForce = (weight * 0.25) * buoyancyRatio * (cornerDepthFactor + waveRipple);

      // High-speed hydroplaning skip impulse when hitting water fast (> 180 km/h) during initial entry!
      if (this.waterSubmergeTime < 0.45 && speedMs > 50 && depth < 0.65) {
        upForce += Math.min(mass * 6.5, speedMs * 28);
      }

      // Heavy liquid viscosity drag (linear + quadratic) relative to river current
      const relVx = this.waterPointVel.x - sample.flowX;
      const relVy = this.waterPointVel.y;
      const relVz = this.waterPointVel.z - sample.flowZ;
      const relSpeed = Math.hypot(relVx, relVy, relVz);

      const horizDrag = 460 + relSpeed * 42;
      const vertDrag = 920 + Math.abs(relVy) * 180;

      this.waterForceVec.set(
        -relVx * horizDrag,
        upForce - relVy * vertDrag,
        -relVz * horizDrag,
      );

      // Apply force at hull corner so plunging off a bank pitches the nose downward realistically!
      const relPoint = this.waterHullWorldPos.vsub(this.chassisBody.position);
      this.chassisBody.applyForce(this.waterForceVec, relPoint);
    }

    this.wasInWater = this.inWater;
    this.inWater = submergedCount > 0;

    if (this.inWater) {
      this.waterSubmergeTime += dt;
      this.submergeRatio = THREE.MathUtils.clamp((maxDepth + submergedCount * 0.14) / 1.45, 0.15, 1.0);

      // Heavy angular damping in liquid so car settles smoothly rather than spinning wildly
      const angDamp = Math.pow(0.24, dt);
      this.chassisBody.angularVelocity.scale(angDamp, this.chassisBody.angularVelocity);

      // Subtle downstream current drift
      avgFlowX /= submergedCount;
      avgFlowZ /= submergedCount;
      this.chassisBody.applyForce(
        new CANNON.Vec3(avgFlowX * 180, 0, avgFlowZ * 180),
        new CANNON.Vec3(0, 0, 0),
      );

      // Explosive initial water entry splash burst + ripple!
      const cx = this.chassisBody.position.x;
      const cz = this.chassisBody.position.z;
      if (!this.wasInWater) {
        const entryIntensity = THREE.MathUtils.clamp(0.75 + speedMs / 48, 0.75, 2.8);
        this.emitWaterSplashBurst(cx, cz, entryIntensity, 34);
        this.emitWaterRipple(cx, cz, 7.5 + Math.min(8, speedMs * 0.12));
        this.rippleTimeAcc = 0;
      }

      // Continuous wake spray while moving in water & bubbling foam while sinking!
      this.splashTimeAcc += dt;
      const sprayInterval = speedMs > 8 ? 0.025 : 0.095;
      if (this.splashTimeAcc >= sprayInterval) {
        this.splashTimeAcc = 0;
        const count = speedMs > 18 ? 6 : 3;
        this.emitWaterSplashBurst(cx, cz, Math.max(0.45, Math.min(2.0, speedMs / 42)), count);
      }

      this.rippleTimeAcc += dt;
      if (this.rippleTimeAcc >= (speedMs > 12 ? 0.16 : 0.36)) {
        this.rippleTimeAcc = 0;
        this.emitWaterRipple(cx, cz, 5.2 + Math.min(7.0, speedMs * 0.1));
      }
    } else {
      this.waterSubmergeTime = 0;
      this.submergeRatio = 0;
      this.splashTimeAcc = 0;
      this.rippleTimeAcc = 0;
    }
  }

  private emitWaterSplashBurst(cx: number, cz: number, intensity: number, count: number): void {
    const waterY = terrainField.getWaterSurfaceY(cx, cz) + 0.08;
    const vx = this.chassisBody.velocity.x * 0.22;
    const vz = this.chassisBody.velocity.z * 0.22;

    for (let i = 0; i < count; i++) {
      const p = this.splashParticles[this.splashCursor];
      this.splashCursor = (this.splashCursor + 1) % this.splashParticles.length;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.4 + Math.random() * 1.4;
      const outSpeed = (1.6 + Math.random() * 4.4) * intensity;

      p.age = 0;
      p.life = 0.55 + Math.random() * 0.55;
      p.baseScale = (0.7 + Math.random() * 0.95) * Math.min(1.75, 0.8 + intensity * 0.35);
      p.mesh.position.set(cx + Math.cos(ang) * rad, waterY, cz + Math.sin(ang) * rad);
      p.mesh.scale.setScalar(p.baseScale);
      p.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.mesh.visible = true;
      p.vel.set(
        vx + Math.cos(ang) * outSpeed,
        (3.2 + Math.random() * 5.8) * intensity,
        vz + Math.sin(ang) * outSpeed,
      );
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
    }
  }

  private emitWaterRipple(cx: number, cz: number, maxScale: number): void {
    const r = this.waterRipples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.waterRipples.length;
    r.age = 0;
    r.life = 1.45 + Math.random() * 0.55;
    r.maxScale = maxScale;
    r.mesh.position.set(cx + (Math.random() - 0.5) * 0.8, terrainField.getWaterSurfaceY(cx, cz) + 0.036, cz + (Math.random() - 0.5) * 0.8);
    r.mesh.scale.setScalar(1.1);
    r.mesh.visible = true;
    (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.65;
  }

  step(dt: number, input: VehicleInput, activeDriving: boolean): VehicleState {
    const clampedDt = Math.min(dt, 0.05);
    this.simTime += clampedDt;
    const spec = SUPERCAR_SPECS[this.activeCarId];

    // Compute signed forward speed along car's 3D local -Z axis
    this.tempForward.set(0, 0, -1).applyQuaternion(this.mesh.quaternion);
    const vel = this.chassisBody.velocity;
    const forwardSpeed = vel.x * this.tempForward.x + vel.y * this.tempForward.y + vel.z * this.tempForward.z;
    const horizSpeedMs = Math.hypot(vel.x, vel.z);
    const speedKmh = horizSpeedMs * 3.6;

    // Count grounded wheels for hyper-thrust & downforce
    let groundedWheels = 0;
    for (let i = 0; i < 4; i++) {
      if (this.vehicle.wheelInfos[i].isInContact) groundedWheels++;
    }

    // Hypercar speed-sensitive steering (agile in city turns, razor-stable straight-line tracking up to 1000 km/h!)
    let maxSteer: number;
    if (speedKmh < 120) {
      maxSteer = THREE.MathUtils.lerp(0.48, 0.19, speedKmh / 120);
    } else if (speedKmh < 400) {
      maxSteer = THREE.MathUtils.lerp(0.19, 0.072, (speedKmh - 120) / 280);
    } else {
      maxSteer = THREE.MathUtils.lerp(0.072, 0.03, THREE.MathUtils.clamp((speedKmh - 400) / 600, 0, 1));
    }

    let targetSteer = 0;
    if (activeDriving) {
      if (input.left) targetSteer += maxSteer;
      if (input.right) targetSteer -= maxSteer;
    }
    const steerLerp = Math.min(1, clampedDt * (targetSteer === 0 ? 11 : 8.0));
    this.currentSteer = THREE.MathUtils.lerp(this.currentSteer, targetSteer, steerLerp);
    this.vehicle.setSteeringValue(this.currentSteer, 0);
    this.vehicle.setSteeringValue(this.currentSteer, 1);

    // Dynamic grip increases with speed via active aerodynamic downforce!
    const downforceGrip = THREE.MathUtils.lerp(4.0, 8.2, THREE.MathUtils.clamp(speedKmh / 500, 0, 1)) * spec.gripBonus;
    this.vehicle.wheelInfos[0].frictionSlip = downforceGrip;
    this.vehicle.wheelInfos[1].frictionSlip = downforceGrip;

    let engineForce = 0;
    let brakeFront = 0;
    let brakeRear = 0;
    let braking = false;
    let boosting = false;

    const maxForwardKmh = spec.maxKmh; // 1000 km/h!
    const maxReverseKmh = 95;
    const flooded = this.inWater && this.submergeRatio > 0.35;

    if (activeDriving && !flooded) {
      if (input.handbrake) {
        braking = true;
        brakeRear = 42 + speedKmh * 0.12;
        brakeFront = 14 + speedKmh * 0.05;
        this.vehicle.wheelInfos[2].frictionSlip = 1.15;
        this.vehicle.wheelInfos[3].frictionSlip = 1.15;
      } else {
        this.vehicle.wheelInfos[2].frictionSlip = downforceGrip;
        this.vehicle.wheelInfos[3].frictionSlip = downforceGrip;

        if (input.forward) {
          if (forwardSpeed < -1.5) {
            braking = true;
            brakeFront = 48;
            brakeRear = 44;
          } else if (speedKmh < maxForwardKmh) {
            boosting = input.boost;
            // Low/mid-speed wheel torque gives crisp launch & steering feedback
            const lowSpeedFactor = THREE.MathUtils.lerp(1.0, 0.25, THREE.MathUtils.clamp(speedKmh / 240, 0, 1));
            engineForce = 5600 * lowSpeedFactor * spec.accelMultiplier * (boosting ? 1.35 : 1.0);

            // Smooth hypercar jet-like propulsion curve all the way to 1000 km/h (277.8 m/s) when tires grip asphalt!
            if (groundedWheels >= 2) {
              const speedFrac = THREE.MathUtils.clamp(speedKmh / maxForwardKmh, 0, 1);
              // Punchy hypercar pull from 0 -> 1000 km/h, smoothly tapering at 995..1000 km/h
              const taper = speedFrac > 0.94 ? Math.max(0, (1 - speedFrac) / 0.06) : 1.0;
              const baseAccelMs2 = THREE.MathUtils.lerp(12.5, 16.5, Math.min(1, speedFrac * 1.4));
              const boostMul = boosting ? 1.68 : 1.0;
              const thrustForce = this.chassisBody.mass * baseAccelMs2 * spec.accelMultiplier * boostMul * taper;
              this.chassisBody.applyForce(
                new CANNON.Vec3(
                  this.tempForward.x * thrustForce,
                  this.tempForward.y * thrustForce,
                  this.tempForward.z * thrustForce,
                ),
                new CANNON.Vec3(0, 0, 0),
              );
            }
          }
        } else if (input.backward) {
          if (forwardSpeed > 1.5) {
            braking = true;
            brakeFront = 52 + speedKmh * 0.14;
            brakeRear = 44 + speedKmh * 0.12;
            // Active hypercar airbrake & carbon-ceramic deceleration from 1000 km/h!
            if (groundedWheels >= 2 && horizSpeedMs > 5) {
              const brakeDecel = Math.min(54, 14 + speedKmh * 0.055) * this.chassisBody.mass;
              this.chassisBody.applyForce(
                new CANNON.Vec3((-vel.x / horizSpeedMs) * brakeDecel, 0, (-vel.z / horizSpeedMs) * brakeDecel),
                new CANNON.Vec3(0, 0, 0),
              );
            }
          } else if (speedKmh < maxReverseKmh) {
            engineForce = -3200;
          }
        } else {
          // Gentle coasting engine brake
          brakeFront = 1.4;
          brakeRear = 1.4;
        }
      }
    } else if (!activeDriving) {
      // Parked while user explores in Free Camera or Tour mode
      brakeFront = 26;
      brakeRear = 26;
      this.vehicle.wheelInfos[2].frictionSlip = 4.0;
      this.vehicle.wheelInfos[3].frictionSlip = 4.0;
    }

    // AWD supercar torque split (38% front, 62% rear)
    this.vehicle.applyEngineForce(engineForce * 0.38, 0);
    this.vehicle.applyEngineForce(engineForce * 0.38, 1);
    this.vehicle.applyEngineForce(engineForce * 0.62, 2);
    this.vehicle.applyEngineForce(engineForce * 0.62, 3);

    this.vehicle.setBrake(brakeFront, 0);
    this.vehicle.setBrake(brakeFront, 1);
    this.vehicle.setBrake(brakeRear, 2);
    this.vehicle.setBrake(brakeRear, 3);

    // Aerodynamic downforce + subtle quadratic air drag + high-speed lateral ESC stability (dry land only)
    if (!this.inWater && horizSpeedMs > 8) {
      const aeroDrag = 0.065 * horizSpeedMs * horizSpeedMs;
      const downforce = Math.min(18500, 0.24 * horizSpeedMs * horizSpeedMs * spec.downforceScale);
      this.chassisBody.applyForce(
        new CANNON.Vec3(
          (-vel.x / horizSpeedMs) * aeroDrag,
          groundedWheels >= 2 ? -downforce : 0,
          (-vel.z / horizSpeedMs) * aeroDrag,
        ),
        new CANNON.Vec3(0, 0, 0),
      );

      // Gentle Electronic Stability Control (ESC) above 160 km/h when not handbrake-drifting
      if (!input.handbrake && groundedWheels >= 3 && speedKmh > 160) {
        const rightX = -this.tempForward.z;
        const rightZ = this.tempForward.x;
        const latVel = vel.x * rightX + vel.z * rightZ;
        const escForce = -latVel * this.chassisBody.mass * 2.8;
        this.chassisBody.applyForce(new CANNON.Vec3(rightX * escForce, 0, rightZ * escForce), new CANNON.Vec3(0, 0, 0));
      }
    }

    // Apply real liquid hydrodynamics whenever hull contacts rivers or lakes!
    this.applyLiquidHydrodynamics(clampedDt, horizSpeedMs);

    // Clamp max horizontal velocity cleanly at 1005 km/h so hypercar stays right around 1000 km/h peak
    const maxSpeedMs = (maxForwardKmh + 5) / 3.6;
    if (horizSpeedMs > maxSpeedMs) {
      const scale = maxSpeedMs / horizSpeedMs;
      this.chassisBody.velocity.x *= scale;
      this.chassisBody.velocity.z *= scale;
    }

    // Adaptive physics substepping (120Hz at high speed keeps RaycastVehicle & collisions rock-solid at 1000 km/h!)
    const fixedStep = speedKmh > 180 ? 1 / 120 : 1 / 60;
    const maxSubSteps = speedKmh > 180 ? 8 : 4;
    this.world.step(fixedStep, clampedDt, maxSubSteps);

    // Anti-flip recovery safeguard on land (allow natural nose-dive & roll when plunging into water!)
    this.tempEuler.setFromQuaternion(
      new THREE.Quaternion(
        this.chassisBody.quaternion.x,
        this.chassisBody.quaternion.y,
        this.chassisBody.quaternion.z,
        this.chassisBody.quaternion.w,
      ),
      'YXZ',
    );
    if (!this.inWater && (Math.abs(this.tempEuler.z) > 0.78 || Math.abs(this.tempEuler.x) > 0.78)) {
      this.chassisBody.quaternion.setFromEuler(0, this.tempEuler.y, 0, 'YXZ');
      this.chassisBody.angularVelocity.scale(0.2, this.chassisBody.angularVelocity);
    }

    // Record last safe dry-land pose periodically so pressing R after falling in the river puts you right back on the shore/bridge!
    const safeGroundY = terrainField.getSupportHeight(this.chassisBody.position.x, this.chassisBody.position.z, this.chassisBody.position.y);
    if (!this.inWater && groundedWheels === 4 && this.chassisBody.position.y > safeGroundY + 0.35) {
      this.safePoseTimer += clampedDt;
      if (this.safePoseTimer >= 0.45) {
        this.safePoseTimer = 0;
        const px = this.chassisBody.position.x;
        const pz = this.chassisBody.position.z;
        // Keep safe pose slightly clear of immediate water edge
        if (
          !this.waterMap.sample(px + 2.5, pz).inWater &&
          !this.waterMap.sample(px - 2.5, pz).inWater &&
          !this.waterMap.sample(px, pz + 2.5).inWater &&
          !this.waterMap.sample(px, pz - 2.5).inWater
        ) {
          this.lastSafePose = { x: px, z: pz, yaw: this.tempEuler.y, y: safeGroundY };
        }
      }
    }

    // Update live lights, steering wheel & exhaust boost flames
    this.brakeLightMat.emissiveIntensity = braking ? 3.6 : 0.48;
    this.reverseLightMat.emissiveIntensity = activeDriving && forwardSpeed < -0.5 ? 2.5 : 0.0;
    this.steeringWheel.rotation.z = this.currentSteer * 3.4;

    const activeVisual = this.supercarVisuals[this.activeCarId];
    const showFlames = activeDriving && !flooded && input.forward && (boosting || speedKmh > 260);
    activeVisual.boostFlames.visible = showFlames;
    if (showFlames) {
      const flicker = 0.85 + Math.sin(this.simTime * 58) * 0.22 + (boosting ? 0.55 : 0);
      const speedScale = THREE.MathUtils.lerp(0.65, 1.55, THREE.MathUtils.clamp(speedKmh / 900, 0, 1));
      activeVisual.boostFlames.scale.set(1.0, 1.0, flicker * speedScale);
    }

    this.syncVisuals();

    // Update drift tire smoke + voxel water splash & ripple pools
    const rightX = -this.tempForward.z;
    const rightZ = this.tempForward.x;
    const lateralSpeed = Math.abs(vel.x * rightX + vel.z * rightZ);
    const isDrifting =
      !this.inWater &&
      activeDriving &&
      speedKmh > 18 &&
      (input.handbrake || (lateralSpeed > 5.0 && Math.abs(this.currentSteer) > 0.12));
    this.updateEffects(clampedDt, isDrifting);

    // 9-speed hypercar automatic gearbox readout (D1..D9 / R / N / P / H2O)
    const updatedSpeedKmh = Math.hypot(this.chassisBody.velocity.x, this.chassisBody.velocity.z) * 3.6;
    let gear = 'D1';
    if (this.inWater && this.submergeRatio > 0.35) {
      gear = 'H2O';
    } else if (!activeDriving) {
      gear = 'P';
    } else if (forwardSpeed < -0.5) {
      gear = 'R';
    } else if (updatedSpeedKmh < 1.0 && !input.forward && !input.backward) {
      gear = 'N';
    } else {
      const thresholds = [85, 165, 255, 360, 480, 610, 745, 880, 1050];
      let gNum = 1;
      for (let i = 0; i < thresholds.length; i++) {
        if (updatedSpeedKmh >= thresholds[i]) gNum = i + 2;
      }
      gear = `D${Math.min(9, gNum)}`;
    }

    return {
      x: this.chassisBody.position.x,
      y: this.chassisBody.position.y,
      z: this.chassisBody.position.z,
      yaw: this.tempEuler.y,
      vx: this.chassisBody.velocity.x,
      vz: this.chassisBody.velocity.z,
      speedKmh: updatedSpeedKmh,
      gear,
      braking,
      boosting,
      inWater: this.inWater,
      submergeRatio: this.submergeRatio,
      carId: this.activeCarId,
      forwardDir: this.tempForward.clone(),
    };
  }

  private updateEffects(dt: number, emittingSmoke: boolean): void {
    // 1. Drift tire smoke
    if (emittingSmoke) {
      this.smokeEmitAcc += dt;
      if (this.smokeEmitAcc >= 0.032) {
        this.smokeEmitAcc = 0;
        for (const wIdx of [2, 3]) {
          const wPos = this.wheelSlots[wIdx].position;
          const p = this.smokeParticles[this.smokeCursor];
          this.smokeCursor = (this.smokeCursor + 1) % this.smokeParticles.length;
          p.age = 0;
          p.life = 0.65 + (this.smokeCursor % 4) * 0.08;
          p.mesh.position.set(wPos.x, wPos.y - 0.16, wPos.z);
          p.mesh.scale.setScalar(0.75);
          p.mesh.visible = true;
          p.vel.set((Math.random() - 0.5) * 1.4, 1.15 + Math.random() * 0.7, (Math.random() - 0.5) * 1.4);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.42;
        }
      }
    }

    for (const p of this.smokeParticles) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.95);
      p.mesh.scale.setScalar(0.75 + t * 2.4);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * (1 - t) * 0.38;
    }

    // 2. Voxel water splash spray droplets (ballistic arc under gravity!)
    const waterY = terrainField.getWaterSurfaceY(this.chassisBody.position.x, this.chassisBody.position.z);
    for (const p of this.splashParticles) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      if (p.age >= p.life || p.mesh.position.y < waterY - 0.25) {
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.vel.y -= 14.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 4.2;
      p.mesh.rotation.y += dt * 3.1;
      p.mesh.scale.setScalar(p.baseScale * (1 - t * 0.45));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }

    // 3. Expanding concentric water surface foam ripples
    for (const r of this.waterRipples) {
      if (!r.mesh.visible) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.life;
      const easeOut = 1 - (1 - t) * (1 - t);
      r.mesh.scale.setScalar(1.1 + easeOut * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * (1 - t) * 0.62;
    }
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
      this.wheelSlots[i].position.set(t.position.x, t.position.y, t.position.z);
      this.wheelSlots[i].quaternion.set(t.quaternion.x, t.quaternion.y, t.quaternion.z, t.quaternion.w);
    }
  }
}
