import * as THREE from 'three';
import { AnchorSpec, BuildingTuple, LightingPreset } from '../types/world';

/**
 * Modular Landmark Interface (Phase 2 photo-matched refinement ready).
 * Register custom parametric/refined landmarks in src/landmarks/index.ts to
 * automatically suppress generic chunk buildings within `excludeRadius` and
 * render bespoke architecture, signage, and landscaping at exact Zhucheng coordinates.
 */
export interface LandmarkModule {
  id: string;
  name: string;
  /** Radius in meters around anchor (x, z) where generic procedural buildings are replaced */
  excludeRadius: number;
  /** Additional small GIS masks for linear sites, in world coordinates. */
  exclusions?: { x: number; z: number; radius: number }[];
  /** Optional vehicle-only proxies. Foot traversal already tests the actual landmark meshes. */
  vehicleBoxes?: BuildingTuple[];
  build(anchor: AnchorSpec): THREE.Group;
  onLightingChange?(group: THREE.Group, preset: LightingPreset): void;
  updateTime?(group: THREE.Group, elapsedSeconds: number): void;
}
