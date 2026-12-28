import { RenminTraffic } from './renminTraffic';
import * as THREE from 'three';
import { LightingPreset, TrafficDensity, WorldManifest } from '../types/world';
import { TrafficDetails, passengerShell, pairedLights } from './trafficDetails';
import { terrainField } from './terrain';
import { trafficRoads, underFuqi } from './renminRoad';

import { ROAD_Y_OFFSET } from './roadSurface';

interface RoadPath {
  surfaceOffset: number;
  pts: [number, number][];
  cum: number[];
  total: number;
  isMajor: boolean;
  oneWay: boolean;
  bank: boolean;
}

type VehicleKind = 'sedan' | 'suv' | 'bus' | 'truck';

interface TrafficVehicle {
  kind: VehicleKind;
  path: RoadPath;
  dist: number;
  speed: number;
  dir: 1 | -1;
  seg: number;
}

const SEDAN_COLORS = [
  0xd94f3d,
  0x2f6fb2,
  0xf2f4f7,
  0x2e3640,
  0xe87c1e, // Authentic Zhucheng bright orange-silver taxi livery (ref 街道/IMG_20260811_165018.jpg!)
  0x3c8a5c,
  0x7c8696,
  0x5a7394,
  0xe87c1e, // Higher city taxi share
];
const isTaxi = (index:number) => SEDAN_COLORS[index % SEDAN_COLORS.length] === 0xe87c1e;
const SUV_COLORS = [0x2c3440, 0xebeff3, 0x3b5978, 0x6c7580, 0x7c4a3a, 0x375f4d];
const BUS_COLORS = [0x1c8b78, 0x2272b8, 0x2e9a62]; // Iconic Zhucheng green & sky-blue urban buses
const TRUCK_CAB_COLORS = [0x1c58a6, 0xc22f28, 0xe8edf2]; // Iconic blue/red Chinese freight trucks (ref IMG_20260905_102416.jpg!)

const LANE_OFFSET = 2.4;

/**
 * High-performance InstancedMesh AI traffic (Phase 3D):
 * Up to 520 sedans (including taxis), SUVs, buses and trucks
 * with dynamic density scaling and dusk/night auto headlights + taillights.
 */
export class TrafficSystem {
  readonly group = new THREE.Group();
  private readonly streetLife = new RenminTraffic(this.group);
  private readonly sedans: TrafficVehicle[] = [];
  private readonly suvs: TrafficVehicle[] = [];
  private readonly buses: TrafficVehicle[] = [];
  private readonly trucks: TrafficVehicle[] = [];

  private readonly sedanBody: THREE.InstancedMesh | null = null;
  private readonly sedanCabin: THREE.InstancedMesh | null = null;
  private readonly suvBody: THREE.InstancedMesh | null = null;
  private readonly suvCabin: THREE.InstancedMesh | null = null;
  private readonly busBody: THREE.InstancedMesh | null = null;
  private readonly busWindowBand: THREE.InstancedMesh | null = null;
  private readonly truckCab: THREE.InstancedMesh | null = null;
  private readonly truckTrailer: THREE.InstancedMesh | null = null;
  private readonly headInst: THREE.InstancedMesh | null = null;
  private readonly tailInst: THREE.InstancedMesh | null = null;

  private readonly headMat: THREE.MeshStandardMaterial;
  private readonly tailMat: THREE.MeshStandardMaterial;
  private readonly busWindowMat: THREE.MeshStandardMaterial;

  private density: TrafficDensity = 'normal';
  private activeRatio = 0.78;
  private readonly details?: TrafficDetails;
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
    this.busWindowMat = new THREE.MeshStandardMaterial({
      color: 0x1e3142,
      emissive: new THREE.Color(0xffe1a6),
      emissiveIntensity: 0.06,
      roughness: 0.2,
      metalness: 0.35,
    });

    const paths: RoadPath[] = [];
    let totalRoadMeters = 0;
    for (const r of trafficRoads(manifest.minimap.roads)) {
      if (r.pts.length < 2) continue;
      const isMajor = r.tier === 'arterial' || r.tier === 'secondary';
      const minLen = isMajor ? 210 : 350;
      const cum: number[] = [0];
      let total = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        total += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
        cum.push(total);
      }
      if (total >= minLen) {
        paths.push({ surfaceOffset:ROAD_Y_OFFSET[r.tier], pts: r.pts, cum, total, isMajor, oneWay:r.oneWay,
          bank: r.tier === 'collector' && r.pts.some(([x,z]) => underFuqi(x,z)) });
        totalRoadMeters += total;
      }
    }
    if (paths.length === 0) return;

    const desiredSpacing = Math.max(300, totalRoadMeters / maxCars);
    let seed = 1;
    let totalSpawned = 0;
    for (const path of paths) {
      const carsOnPath = Math.max(1, Math.min(path.oneWay ? 32 : 8, Math.round(path.total / (path.oneWay ? 165 : desiredSpacing))));
      const step = path.total / carsOnPath;
      for (let k = 0; k < carsOnPath && totalSpawned < maxCars; k++) {
        // Both k and seed advance every spawn. Their sum never changes parity.
        const dir: 1 | -1 = path.oneWay || seed % 2 === 0 ? 1 : -1;
        // Maintain generous spacing along each lane to avoid bunched spawns
        const jitter = ((seed * 67) % Math.max(24, Math.floor(step * 0.45)));
        const dist = (k * step + jitter) % path.total;

        let kind: VehicleKind = 'sedan';
        if (path.isMajor && seed % 11 === 0) {
          kind = 'truck';
        } else if (path.isMajor && seed % 9 === 0) {
          kind = 'bus';
        } else if (seed % 4 === 1) {
          kind = 'suv';
        }

        const speed =
          kind === 'truck'
            ? 8.2 + ((seed * 3) % 4)
            : kind === 'bus'
              ? 8.0 + ((seed * 3) % 4) // ~29 ~ 43 km/h city bus pace
              : kind === 'suv'
                ? 9.5 + ((seed * 5) % 6)
                : 10.2 + ((seed * 7) % 8); // ~36 ~ 64 km/h

        const v: TrafficVehicle = { kind, path, dist, speed, dir, seg: 0 };
        if (kind === 'truck') this.trucks.push(v);
        else if (kind === 'bus') this.buses.push(v);
        else if (kind === 'suv') this.suvs.push(v);
        else this.sedans.push(v);

        totalSpawned++;
        seed++;
      }
      if (totalSpawned >= maxCars) break;
    }

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.16 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x26394c, roughness: 0.2, metalness: 0.35 });
    const lightBarGeo = pairedLights();
    const taxi=this.sedans.filter((_,i)=>isTaxi(i)).length;
    this.details=new TrafficDetails(this.group, { taxi, sedan:this.sedans.length-taxi,
      suv:this.suvs.length, bus:this.buses.length, truck:this.trucks.length });
    const col = new THREE.Color();

    if (this.sedans.length > 0) {
      const shell = passengerShell(false);
      const sb = new THREE.InstancedMesh(shell.paint, bodyMat, this.sedans.length);
      const sc = new THREE.InstancedMesh(shell.glass, cabinMat, this.sedans.length);
      sb.castShadow = true;
      sb.receiveShadow = true;
      sb.frustumCulled = false;
      sc.frustumCulled = false;
      this.sedans.forEach((_, i) => {
        col.setHex(SEDAN_COLORS[i % SEDAN_COLORS.length]);
        sb.setColorAt(i, col);
      });
      if (sb.instanceColor) sb.instanceColor.needsUpdate = true;
      this.sedanBody = sb;
      this.sedanCabin = sc;
      this.group.add(sb, sc);
    }

    if (this.suvs.length > 0) {
      const shell = passengerShell(true);
      const ub = new THREE.InstancedMesh(shell.paint, bodyMat, this.suvs.length);
      const uc = new THREE.InstancedMesh(shell.glass, cabinMat, this.suvs.length);
      ub.castShadow = true;
      ub.receiveShadow = true;
      ub.frustumCulled = false;
      uc.frustumCulled = false;
      this.suvs.forEach((_, i) => {
        col.setHex(SUV_COLORS[i % SUV_COLORS.length]);
        ub.setColorAt(i, col);
      });
      if (ub.instanceColor) ub.instanceColor.needsUpdate = true;
      this.suvBody = ub;
      this.suvCabin = uc;
      this.group.add(ub, uc);
    }

    if (this.buses.length > 0) {
      const bb = new THREE.InstancedMesh(new THREE.BoxGeometry(2.42, 2.32, 9.4), bodyMat, this.buses.length);
      const bw = new THREE.InstancedMesh(new THREE.BoxGeometry(2.48, 0.96, 8.6), this.busWindowMat, this.buses.length);
      bb.castShadow = true;
      bb.receiveShadow = true;
      bb.frustumCulled = false;
      bw.frustumCulled = false;
      this.buses.forEach((_, i) => {
        col.setHex(BUS_COLORS[i % BUS_COLORS.length]);
        bb.setColorAt(i, col);
      });
      if (bb.instanceColor) bb.instanceColor.needsUpdate = true;
      this.busBody = bb;
      this.busWindowBand = bw;
      this.group.add(bb, bw);
    }

    if (this.trucks.length > 0) {
      const trailerMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.55, metalness: 0.2 });
      const tc = new THREE.InstancedMesh(new THREE.BoxGeometry(2.38, 2.2, 2.35), bodyMat, this.trucks.length);
      const tt = new THREE.InstancedMesh(new THREE.BoxGeometry(2.45, 2.55, 6.8), trailerMat, this.trucks.length);
      tc.castShadow = true;
      tt.castShadow = true;
      tt.receiveShadow = true;
      tc.frustumCulled = false;
      tt.frustumCulled = false;
      this.trucks.forEach((_, i) => {
        col.setHex(TRUCK_CAB_COLORS[i % TRUCK_CAB_COLORS.length]);
        tc.setColorAt(i, col);
      });
      if (tc.instanceColor) tc.instanceColor.needsUpdate = true;
      this.truckCab = tc;
      this.truckTrailer = tt;
      this.group.add(tc, tt);
    }

    const headInst = new THREE.InstancedMesh(lightBarGeo, this.headMat, totalSpawned);
    const tailInst = new THREE.InstancedMesh(lightBarGeo, this.tailMat, totalSpawned);
    headInst.frustumCulled = false;
    tailInst.frustumCulled = false;
    this.headInst = headInst;
    this.tailInst = tailInst;
    this.group.add(headInst, tailInst);

    this.setDensity('normal');
    this.update(0.016);
  }

  /** Snapshot of rendered near-field batches for matching street-level QA views. */
  getNearbyTraffic() {
    return this.details?.snapshot() ?? [];
  }

  getDensity(): TrafficDensity {
    return this.density;
  }

  setDensity(density: TrafficDensity): void {
    this.density = density;
    this.activeRatio = density === 'low' ? 0.35 : density === 'normal' ? 0.72 : 1.0;

    const sCount = Math.round(this.sedans.length * this.activeRatio);
    const uCount = Math.round(this.suvs.length * this.activeRatio);
    const bCount = Math.round(this.buses.length * this.activeRatio);
    const tCount = Math.round(this.trucks.length * this.activeRatio);

    if (this.sedanBody) this.sedanBody.count = sCount;
    if (this.sedanCabin) this.sedanCabin.count = sCount;
    if (this.suvBody) this.suvBody.count = uCount;
    if (this.suvCabin) this.suvCabin.count = uCount;
    if (this.busBody) this.busBody.count = bCount;
    if (this.busWindowBand) this.busWindowBand.count = bCount;
    if (this.truckCab) this.truckCab.count = tCount;
    if (this.truckTrailer) this.truckTrailer.count = tCount;
    if (this.headInst) this.headInst.count = sCount + uCount + bCount + tCount;
    if (this.tailInst) this.tailInst.count = sCount + uCount + bCount + tCount;
  }

  cycleDensity(): TrafficDensity {
    const next: TrafficDensity =
      this.density === 'normal' ? 'dense' : this.density === 'dense' ? 'low' : 'normal';
    this.setDensity(next);
    return next;
  }

  setLighting(preset: LightingPreset): void {
    if (preset === 'night') {
      this.headMat.emissiveIntensity = 2.6;
      this.tailMat.emissiveIntensity = 2.4;
      this.busWindowMat.emissiveIntensity = 0.85;
    } else if (preset === 'dusk') {
      this.headMat.emissiveIntensity = 1.4;
      this.tailMat.emissiveIntensity = 1.3;
      this.busWindowMat.emissiveIntensity = 0.35;
    } else {
      this.headMat.emissiveIntensity = 0.3;
      this.tailMat.emissiveIntensity = 0.45;
      this.busWindowMat.emissiveIntensity = 0.05;
    }
  }

  private advanceVehicle(v: TrafficVehicle, dt: number) {
    const p = v.path;
    let dist = v.dist + v.speed * dt * v.dir;
    if (dist >= p.total) {
      dist -= p.total;
      v.seg = 0;
    } else if (dist < 0) {
      dist += p.total;
      v.seg = p.cum.length - 2;
    }
    v.dist = dist;

    let seg = v.seg;
    if (seg < 0) seg = 0;
    if (seg > p.cum.length - 2) seg = p.cum.length - 2;
    while (seg < p.cum.length - 2 && p.cum[seg + 1] < dist) seg++;
    while (seg > 0 && p.cum[seg] > dist) seg--;
    v.seg = seg;

    const [x1, z1] = p.pts[seg];
    const [x2, z2] = p.pts[seg + 1];
    const segLen = p.cum[seg + 1] - p.cum[seg];
    const t = segLen > 0.01 ? (dist - p.cum[seg]) / segLen : 0;

    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1;
    const fx = (dx / len) * v.dir;
    const fz = (dz / len) * v.dir;

    const rx = -fz;
    const rz = fx;
    const lane = p.oneWay ? (v.kind === 'sedan' ? -3.6 : .35) : LANE_OFFSET;
    const px = x1 + dx * t + rx * lane;
    const pz = z1 + dz * t + rz * lane;
    const surface = p.bank ? terrainField.getBankHeight : terrainField.getHeight;
    const py = surface.call(terrainField,px,pz);
    const pyAhead = surface.call(terrainField,px + fx * 3.0, pz + fz * 3.0);
    const pyRight = surface.call(terrainField,px + rx * 1.6, pz + rz * 1.6);
    const pyLeft = surface.call(terrainField,px - rx * 1.6, pz - rz * 1.6);
    const pitch = Math.atan2(pyAhead - py, 3.0);
    const roll = Math.atan2(pyRight - pyLeft, 3.2);
    const yaw = Math.atan2(-fx, -fz);
    return { px, py:py+p.surfaceOffset, pz, fx, fz, yaw, pitch, roll };
  }

  update(dt: number, camera?: THREE.Vector3): void {
    this.streetLife.update(dt,camera,this.activeRatio);
    if (!this.headInst || !this.tailInst) return;
    const clampedDt = Math.min(dt, 0.05);
    const d = this.dummy;
    this.details?.begin();
    let lightIdx = 0;

    // 1. Sedans
    const sCount = this.sedanBody ? this.sedanBody.count : 0;
    for (let i = 0; i < sCount; i++) {
      const { px, py, pz, fx, fz, yaw, pitch, roll } = this.advanceVehicle(this.sedans[i], clampedDt);
      d.rotation.order = 'YXZ';
      d.rotation.set(pitch, yaw, roll);
      this.details?.place(isTaxi(i) ? 'taxi' : 'sedan',d,px,py,pz,camera);
      d.scale.set(1, 1, 1);

      d.position.set(px, py + 0.52, pz);
      d.updateMatrix();
      this.sedanBody!.setMatrixAt(i, d.matrix);

      d.position.set(px - fx * 0.18, py + 1.02 - Math.sin(pitch) * 0.18, pz - fz * 0.18);
      d.updateMatrix();
      this.sedanCabin!.setMatrixAt(i, d.matrix);

      d.position.set(px + fx * 2.15, py + 0.58 + Math.sin(pitch) * 2.15, pz + fz * 2.15);
      d.updateMatrix();
      this.headInst.setMatrixAt(lightIdx, d.matrix);

      d.position.set(px - fx * 2.15, py + 0.6 - Math.sin(pitch) * 2.15, pz - fz * 2.15);
      d.updateMatrix();
      this.tailInst.setMatrixAt(lightIdx, d.matrix);
      lightIdx++;
    }

    // 2. SUVs / Crossovers
    const uCount = this.suvBody ? this.suvBody.count : 0;
    for (let i = 0; i < uCount; i++) {
      const { px, py, pz, fx, fz, yaw, pitch, roll } = this.advanceVehicle(this.suvs[i], clampedDt);
      d.rotation.order = 'YXZ';
      d.rotation.set(pitch, yaw, roll);
      this.details?.place('suv',d,px,py,pz,camera);
      d.scale.set(1, 1, 1);

      d.position.set(px, py + 0.65, pz);
      d.updateMatrix();
      this.suvBody!.setMatrixAt(i, d.matrix);

      d.position.set(px - fx * 0.28, py + 1.32 - Math.sin(pitch) * 0.28, pz - fz * 0.28);
      d.updateMatrix();
      this.suvCabin!.setMatrixAt(i, d.matrix);

      d.scale.set(1.08, 1.1, 1);
      d.position.set(px + fx * 2.34, py + 0.72 + Math.sin(pitch) * 2.34, pz + fz * 2.34);
      d.updateMatrix();
      this.headInst.setMatrixAt(lightIdx, d.matrix);

      d.position.set(px - fx * 2.34, py + 0.76 - Math.sin(pitch) * 2.34, pz - fz * 2.34);
      d.updateMatrix();
      this.tailInst.setMatrixAt(lightIdx, d.matrix);
      lightIdx++;
    }

    // 3. Zhucheng City Buses (诸城公交)
    const bCount = this.busBody ? this.busBody.count : 0;
    for (let i = 0; i < bCount; i++) {
      const { px, py, pz, fx, fz, yaw, pitch, roll } = this.advanceVehicle(this.buses[i], clampedDt);
      d.rotation.order = 'YXZ';
      d.rotation.set(pitch, yaw, roll);
      this.details?.place('bus',d,px,py,pz,camera);
      d.scale.set(1, 1, 1);

      d.position.set(px, py + 1.48, pz);
      d.updateMatrix();
      this.busBody!.setMatrixAt(i, d.matrix);

      d.position.set(px + fx * 0.12, py + 1.78 + Math.sin(pitch) * 0.12, pz + fz * 0.12);
      d.updateMatrix();
      this.busWindowBand!.setMatrixAt(i, d.matrix);

      d.scale.set(1.32, 1.25, 1);
      d.position.set(px + fx * 4.72, py + 0.78 + Math.sin(pitch) * 4.72, pz + fz * 4.72);
      d.updateMatrix();
      this.headInst.setMatrixAt(lightIdx, d.matrix);

      d.position.set(px - fx * 4.72, py + 0.85 - Math.sin(pitch) * 4.72, pz - fz * 4.72);
      d.updateMatrix();
      this.tailInst.setMatrixAt(lightIdx, d.matrix);
      lightIdx++;
    }

    // 4. Heavy Cargo Trucks (蓝色/红色重卡货车 — ref IMG_20260905_102416.jpg!)
    const tCount = this.truckCab ? this.truckCab.count : 0;
    for (let i = 0; i < tCount; i++) {
      const { px, py, pz, fx, fz, yaw, pitch, roll } = this.advanceVehicle(this.trucks[i], clampedDt);
      d.rotation.order = 'YXZ';
      d.rotation.set(pitch, yaw, roll);
      this.details?.place('truck',d,px,py,pz,camera);
      d.scale.set(1, 1, 1);

      d.position.set(px + fx * 3.45, py + 1.45 + Math.sin(pitch) * 3.45, pz + fz * 3.45);
      d.updateMatrix();
      this.truckCab!.setMatrixAt(i, d.matrix);

      d.position.set(px - fx * 1.25, py + 1.65 - Math.sin(pitch) * 1.25, pz - fz * 1.25);
      d.updateMatrix();
      this.truckTrailer!.setMatrixAt(i, d.matrix);

      d.scale.set(1.3, 1.2, 1);
      d.position.set(px + fx * 4.65, py + 0.78 + Math.sin(pitch) * 4.65, pz + fz * 4.65);
      d.updateMatrix();
      this.headInst.setMatrixAt(lightIdx, d.matrix);

      d.position.set(px - fx * 4.68, py + 0.85 - Math.sin(pitch) * 4.68, pz - fz * 4.68);
      d.updateMatrix();
      this.tailInst.setMatrixAt(lightIdx, d.matrix);
      lightIdx++;
    }

    this.details?.finish();
    if (this.sedanBody) this.sedanBody.instanceMatrix.needsUpdate = true;
    if (this.sedanCabin) this.sedanCabin.instanceMatrix.needsUpdate = true;
    if (this.suvBody) this.suvBody.instanceMatrix.needsUpdate = true;
    if (this.suvCabin) this.suvCabin.instanceMatrix.needsUpdate = true;
    if (this.busBody) this.busBody.instanceMatrix.needsUpdate = true;
    if (this.busWindowBand) this.busWindowBand.instanceMatrix.needsUpdate = true;
    if (this.truckCab) this.truckCab.instanceMatrix.needsUpdate = true;
    if (this.truckTrailer) this.truckTrailer.instanceMatrix.needsUpdate = true;
    this.headInst.instanceMatrix.needsUpdate = true;
    this.tailInst.instanceMatrix.needsUpdate = true;
  }
}
