import * as THREE from 'three';

export type ControlMode = 'foot' | 'vehicle';
export type PerspectiveMode = 'third' | 'first';
export type CapStyle = 'worn' | 'floating' | 'off';

export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'swim_idle'
  | 'swim_move'
  | 'dive'
  | 'climb'
  | 'mantle';

export interface PlayerInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  jumpPressed: boolean;
  dive: boolean;
  climbPressed: boolean;
}

export interface InteractPrompt {
  kind: 'vehicle' | 'enter_building' | 'exit_building' | 'climb';
  key: string;
  label: string;
  sublabel?: string;
  distance?: number;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Facing yaw in radians (0 = -Z North, +yaw rotates CCW around +Y, matching VehicleController) */
  yaw: number;
  /** Camera look pitch in radians */
  pitch: number;
  speedMs: number;
  grounded: boolean;
  inWater: boolean;
  waterDepth: number;
  headUnderwater: boolean;
  locomotion: LocomotionState;
  stamina: number; // 0..100
  oxygen: number; // 0..100
  climbNormalX: number;
  climbNormalZ: number;
  controlMode: ControlMode;
  perspective: PerspectiveMode;
  activeInteriorId: string | null;
  activeInteriorName: string | null;
  nearbyPrompt: InteractPrompt | null;
  vehicleDistance: number;
}

export interface GroundHit {
  hit: boolean;
  y: number;
  normalY: number;
  slopeRad: number;
  walkable: boolean;
  meshName: string;
}

export interface WallHit {
  hit: boolean;
  distance: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  climbable: boolean;
}

export interface LedgeHit {
  hit: boolean;
  /** World-space position where player feet should land after mantling */
  landingPos: THREE.Vector3;
  ledgeHeight: number;
}

export interface HorizontalResolveResult {
  x: number;
  z: number;
  collided: boolean;
  normalX: number;
  normalZ: number;
}

export interface InteriorExitReturn {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface BuildingDoorPortal {
  id: string;
  name: string;
  subtitle: string;
  theme: 'chaoran_hall' | 'heping_cafe' | 'museum_hall' | 'dinosaur_hall' | 'school_hall' | 'city_shop';
  /** World position of the doorway trigger */
  x: number;
  y: number;
  z: number;
  /** Outward facing yaw when exiting back outside */
  exitYaw: number;
  /** Trigger radius in meters */
  radius: number;
}

/** Shared minimal interface for the collision world consumed by PlayerController & PlayerCamera */
export interface IWorldCollision {
  /** Refresh spatial cache around player if needed */
  updateFocus(x: number, y: number, z: number, force?: boolean): void;
  /** Sample walkable/solid ground height beneath (x, y, z) */
  sampleGround(x: number, footY: number, z: number, maxStepUp?: number, radius?: number): GroundHit;
  /** Resolve horizontal cylinder collision against nearby walls & buildings */
  resolveHorizontal(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    footY: number,
    radius: number,
    height: number,
  ): HorizontalResolveResult;
  /** Probe for a climbable wall directly ahead of the player */
  probeClimbWall(
    x: number,
    footY: number,
    z: number,
    dirX: number,
    dirZ: number,
    maxDist?: number,
  ): WallHit;
  /** Probe for a mantleable ledge/parapet/rooftop above current position along facing direction */
  probeLedge(
    x: number,
    footY: number,
    z: number,
    dirX: number,
    dirZ: number,
    minHeight?: number,
    maxHeight?: number,
  ): LedgeHit;
  /** Raycast for third-person camera spring-arm collision pullback */
  raycastCamera(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number;
  /** Set an override collision root (e.g., when inside an enterable building interior) */
  setInteriorOverride(root: THREE.Object3D | null): void;
}
