import * as THREE from 'three';
import { LightingPreset, WorldManifest } from '../types/world';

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
}

const CAR_COLORS = [
  0xd94f3d,
  0x2f6fb2,
  0xf2f4f7,
  0x2e3640,
  0xe0a52e,
  0x3c8a5c,
  0x7c8696,
  0x5a7394,
  0xc96b4b,
];
const LANE_OFFSET = 2.4;

/**
 * High-performance InstancedMesh AI traffic:
 * 150 stylized cars cruising along Zhucheng's arterial, secondary & major collector avenues
 * using only 4 draw calls total (body, cabin, headlights, glowing taillights).
 */
export class TrafficSystem {
  readonly group = new THREE.Group();
  private readonly cars: TrafficCar[] = [];
  private readonly bodyInst: THREE.InstancedMesh | null = null;
  private readonly cabinInst: THREE.InstancedMesh | null = null;
  private readonly headInst: THREE.InstancedMesh | null = null;
  private readonly tailInst: THREE.InstancedMesh | null = null;
  private readonly headMat: THREE.MeshStandardMaterial;
  private readonly tailMat: THREE.MeshStandardMaterial;

  private readonly dummy = new THREE.Object3D();

  constructor(manifest: WorldManifest, maxCars = 520) {
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: new THREE.Color(0xfff1c4),
      emissiveIntensity: 0.4,
      roughness: 0.25,
    });
    this.tailMat = new THREE.MeshStandardMaterial({
      color: 0xcc2222,
      emissive: new THREE.Color(0xff2c2c),
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });

    const paths: RoadPath[] = [];
    let totalRoadMeters = 0;
    for (const r of manifest.minimap.roads) {
      if (r.pts.length < 2) continue;
      const minLen = r.tier === 'collector' ? 360 : 220;
      const cum: number[] = [0];
      let total = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        total += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
        cum.push(total);
      }
      if (total >= minLen) {
        paths.push({ pts: r.pts, cum, total });
        totalRoadMeters += total;
      }
    }
    if (paths.length === 0) return;

    // Distribute cars proportionally to road length so every avenue (downtown, bridges, lakeside) has natural traffic
    const desiredSpacing = Math.max(320, totalRoadMeters / maxCars);
    let seed = 1;
    for (const path of paths) {
      const carsOnPath = Math.max(1, Math.min(8, Math.round(path.total / desiredSpacing)));
      const step = path.total / carsOnPath;
      for (let k = 0; k < carsOnPath && this.cars.length < maxCars; k++) {
        const dir: 1 | -1 = (k + seed) % 2 === 0 ? 1 : -1;
        const dist = (k * step + ((seed * 73) % Math.max(20, Math.floor(step)))) % path.total;
        const speed = 9.5 + ((seed * 5) % 8); // ~34 ~ 60 km/h
        this.cars.push({ path, dist, speed, dir, seg: 0 });
        seed++;
      }
      if (this.cars.length >= maxCars) break;
    }

    const count = this.cars.length;
    const bodyGeo = new THREE.BoxGeometry(1.86, 0.62, 4.3);
    const cabinGeo = new THREE.BoxGeometry(1.58, 0.5, 2.05);
    const lightBarGeo = new THREE.BoxGeometry(1.56, 0.16, 0.12);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.16 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x26394c, roughness: 0.2, metalness: 0.35 });

    const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    const cabinInst = new THREE.InstancedMesh(cabinGeo, cabinMat, count);
    const headInst = new THREE.InstancedMesh(lightBarGeo, this.headMat, count);
    const tailInst = new THREE.InstancedMesh(lightBarGeo, this.tailMat, count);
    bodyInst.castShadow = true;
    bodyInst.receiveShadow = true;
    bodyInst.frustumCulled = false;
    cabinInst.frustumCulled = false;
    headInst.frustumCulled = false;
    tailInst.frustumCulled = false;

    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      col.setHex(CAR_COLORS[i % CAR_COLORS.length]);
      bodyInst.setColorAt(i, col);
    }
    if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;

    this.bodyInst = bodyInst;
    this.cabinInst = cabinInst;
    this.headInst = headInst;
    this.tailInst = tailInst;
    this.group.add(bodyInst, cabinInst, headInst, tailInst);
    this.update(0.016);
  }

  setLighting(preset: LightingPreset): void {
    if (preset === 'night') {
      this.headMat.emissiveIntensity = 2.6;
      this.tailMat.emissiveIntensity = 2.4;
    } else if (preset === 'dusk') {
      this.headMat.emissiveIntensity = 1.4;
      this.tailMat.emissiveIntensity = 1.3;
    } else {
      this.headMat.emissiveIntensity = 0.3;
      this.tailMat.emissiveIntensity = 0.45;
    }
  }

  update(dt: number): void {
    if (!this.bodyInst || !this.cabinInst || !this.headInst || !this.tailInst) return;
    const clampedDt = Math.min(dt, 0.05);
    const d = this.dummy;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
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

      // Right-hand lane offset
      const rx = -fz;
      const rz = fx;
      const px = x1 + dx * t + rx * LANE_OFFSET;
      const pz = z1 + dz * t + rz * LANE_OFFSET;
      const yaw = Math.atan2(-fx, -fz);

      d.rotation.set(0, yaw, 0);
      d.scale.set(1, 1, 1);

      // Chassis body
      d.position.set(px, 0.52, pz);
      d.updateMatrix();
      this.bodyInst.setMatrixAt(i, d.matrix);

      // Cabin shifted slightly back along -forward
      d.position.set(px - fx * 0.18, 1.04, pz - fz * 0.18);
      d.updateMatrix();
      this.cabinInst.setMatrixAt(i, d.matrix);

      // Front headlights (+forward * 2.16)
      d.position.set(px + fx * 2.16, 0.58, pz + fz * 2.16);
      d.updateMatrix();
      this.headInst.setMatrixAt(i, d.matrix);

      // Rear taillights (-forward * 2.16)
      d.position.set(px - fx * 2.16, 0.6, pz - fz * 2.16);
      d.updateMatrix();
      this.tailInst.setMatrixAt(i, d.matrix);
    }

    this.bodyInst.instanceMatrix.needsUpdate = true;
    this.cabinInst.instanceMatrix.needsUpdate = true;
    this.headInst.instanceMatrix.needsUpdate = true;
    this.tailInst.instanceMatrix.needsUpdate = true;
  }
}
