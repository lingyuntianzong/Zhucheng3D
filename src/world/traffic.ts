import * as THREE from 'three';
import { WorldManifest } from '../types/world';

interface RoadPath {
  pts: [number, number][];
  cum: number[];
  total: number;
}

interface TrafficCar {
  path: RoadPath;
  dist: number;
  speed: number;
  dir: 1 | -1;
  seg: number;
  mesh: THREE.Group;
}

const CAR_COLORS = [0xd94f3d, 0x2f6fb2, 0xf0f2f4, 0x2c333b, 0xe0a52e, 0x3c8a5c, 0x8b93a0];
const LANE_OFFSET = 2.1;

/**
 * Lightweight ambient traffic: stylized cars cruising along arterial/secondary
 * roads from the manifest minimap network. Purely visual (no physics interaction).
 */
export class TrafficSystem {
  readonly group = new THREE.Group();
  private readonly cars: TrafficCar[] = [];

  constructor(manifest: WorldManifest, count = 26) {
    const paths: RoadPath[] = [];
    for (const r of manifest.minimap.roads) {
      if (r.tier !== 'arterial' && r.tier !== 'secondary') continue;
      if (r.pts.length < 2) continue;
      const cum: number[] = [0];
      let total = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        total += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
        cum.push(total);
      }
      if (total > 600) paths.push({ pts: r.pts, cum, total });
    }
    if (paths.length === 0) return;

    const bodyGeo = new THREE.BoxGeometry(1.82, 0.62, 4.25);
    const cabinGeo = new THREE.BoxGeometry(1.6, 0.5, 2.05);
    const wheelGeo = new THREE.BoxGeometry(0.26, 0.6, 0.7);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x25384a, roughness: 0.2, metalness: 0.35 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.85 });
    const paintMats = new Map<number, THREE.MeshStandardMaterial>();

    for (let i = 0; i < count; i++) {
      const path = paths[(i * 7 + 3) % paths.length];
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const dist = ((i * 977.13 + 131) % path.total + path.total) % path.total;
      // Keep a clear gap around the starting sector; speeds 9~14 m/s (~32~50 km/h)
      const speed = 9 + ((i * 7) % 6);

      const colorHex = CAR_COLORS[i % CAR_COLORS.length];
      let paint = paintMats.get(colorHex);
      if (!paint) {
        paint = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42, metalness: 0.18 });
        paintMats.set(colorHex, paint);
      }

      const mesh = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, paint);
      body.position.y = 0.62;
      body.castShadow = true;
      mesh.add(body);

      const cabin = new THREE.Mesh(cabinGeo, glassMat);
      cabin.position.set(0, 1.12, 0.18);
      mesh.add(cabin);

      for (const [wx, wz] of [
        [-0.86, -1.32],
        [0.86, -1.32],
        [-0.86, 1.3],
        [0.86, 1.3],
      ]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.3, wz);
        mesh.add(wheel);
      }

      this.group.add(mesh);
      this.cars.push({ path, dist, speed, dir, seg: 0, mesh });
    }
  }

  /** Advance all ambient cars; returns nothing, updates meshes in place. */
  update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    for (const car of this.cars) {
      const p = car.path;
      let dist = car.dist + car.speed * clampedDt * car.dir;
      if (dist >= p.total) {
        dist -= p.total;
        car.seg = 0;
      } else if (dist < 0) {
        dist += p.total;
        car.seg = p.cum.length - 2;
      }
      car.dist = dist;

      let seg = car.seg;
      if (seg < 0) seg = 0;
      if (seg > p.cum.length - 2) seg = p.cum.length - 2;
      while (seg < p.cum.length - 2 && p.cum[seg + 1] < dist) seg++;
      while (seg > 0 && p.cum[seg] > dist) seg--;
      car.seg = seg;

      const [x1, z1] = p.pts[seg];
      const [x2, z2] = p.pts[seg + 1];
      const segLen = p.cum[seg + 1] - p.cum[seg];
      const t = segLen > 0.01 ? (dist - p.cum[seg]) / segLen : 0;

      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz) || 1;
      const fx = (dx / len) * car.dir;
      const fz = (dz / len) * car.dir;

      // Right-hand traffic: offset laterally toward the right of the travel direction
      const rx = -fz;
      const rz = fx;
      const px = x1 + dx * t + rx * LANE_OFFSET;
      const pz = z1 + dz * t + rz * LANE_OFFSET;

      car.mesh.position.set(px, 0.02, pz);
      car.mesh.rotation.y = Math.atan2(-fx, -fz);
    }
  }
}
