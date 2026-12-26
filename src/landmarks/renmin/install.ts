import type { WorldManifest } from '../../types/world';

/**
 * Applies only the westbound demo vehicle spawn for the opt-in `?street=renmin` URL.
 * Model selection is decoupled: `cityHallLandmark` already mounts Renmin East Road by default.
 */
export function installRenmin(manifest: WorldManifest) {
  const anchor = manifest.anchors.find(a => a.id === 'city_hall');
  if (!anchor) throw new Error('找不到 city_hall 锚点');
  anchor.spawn = { x: -61, z: 524.6, yaw: Math.PI / 2, roadName: '人民东路' };
}
