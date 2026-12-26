export type RoadTier = 'arterial' | 'secondary' | 'collector' | 'local';
export type LightingPreset = 'sunny' | 'dusk' | 'night';
export type CameraMode = 'follow' | 'cockpit' | 'free' | 'tour';
export type TrafficDensity = 'low' | 'normal' | 'dense';

export interface AnchorSpawn {
  x: number;
  z: number;
  yaw: number;
  roadName: string;
}

export interface AnchorSpec {
  id: string;
  name: string;
  subtitle: string;
  primary: boolean;
  lat: number;
  lon: number;
  x: number;
  z: number;
  spawn: AnchorSpawn;
  cameraPreset: {
    offset: [number, number, number];
    lookAtOffset: [number, number, number];
  };
}

export interface ChunkIndexEntry {
  gx: number;
  gz: number;
  file: string;
  roads: number;
  buildings: number;
}

export interface MinimapData {
  roads: { tier: RoadTier; pts: [number, number][] }[];
  waterPolys: [number, number][][];
  rivers: { width: number; pts: [number, number][] }[];
}

export interface WorldManifest {
  city: string;
  phase: string;
  origin: { lat: number; lon: number };
  bbox: { lat_min: number; lat_max: number; lon_min: number; lon_max: number };
  boundsLocal: { minX: number; maxX: number; minZ: number; maxZ: number };
  chunkSize: number;
  elevationMode: string;
  stats: {
    chunks: number;
    roads: number;
    waterPolys: number;
    waterways: number;
    parks: number;
    buildingsTotal: number;
    buildingsOsm: number;
    buildingsGlobal: number;
    buildingsGbaHeights?: number;
    buildingsProcedural: number;
  };
  anchors: AnchorSpec[];
  chunks: ChunkIndexEntry[];
  minimap: MinimapData;
}

export interface RoadFeature {
  tier: RoadTier;
  width: number;
  lanes: number;
  name: string;
  bridge: boolean;
  pts: [number, number][];
}

export interface WaterPolyFeature {
  name: string;
  pts: [number, number][];
}

export interface WaterwayFeature {
  name: string;
  width: number;
  pts: [number, number][];
}

export interface ParkFeature {
  name: string;
  pts: [number, number][];
}

/** Compact building tuple: [cx, cz, width, depth, height, rotY, styleIndex] */
export type BuildingTuple = [number, number, number, number, number, number, number];

/** Real multi-vertex OSM building polygon with matched GBA height */
export interface BuildingPolyFeature {
  pts: [number, number][];
  h: number;
  s: number;
  cx: number;
  cz: number;
}

export interface ChunkData {
  roads: RoadFeature[];
  waterPolys: WaterPolyFeature[];
  waterways: WaterwayFeature[];
  parks: ParkFeature[];
  buildings: BuildingTuple[];
  buildingPolys?: BuildingPolyFeature[];
}
