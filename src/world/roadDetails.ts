import * as THREE from 'three';
import { ChunkData, RoadFeature } from '../types/world';
import { ExclusionZone } from './chunkBuilder';
import { WorldMaterials } from './materials';
import { terrainField } from './terrain';

/** Geographic destination lookup for Zhucheng's major named avenues (for overhead blue gantry signs) */
const ZHUCHENG_DESTINATIONS: Record<string, { ahead: string; sub: string; route?: string }> = {
  北环路: { ahead: '潍河大桥 · 经济开发区', sub: 'BEIHUAN RD', route: 'G206' },
  南环路: { ahead: '枫香湖畔 · 南湖生态区', sub: 'NANHUAN RD', route: 'S220' },
  密州东路: { ahead: '东环路 · 恐龙国家地质公园', sub: 'MIZHOU E RD' },
  密州西路: { ahead: '恐龙公园 · 西外环路', sub: 'MIZHOU W RD' },
  和平街: { ahead: '超然台 · 人民东路商圈', sub: 'HEPING ST' },
  和平北街: { ahead: '潍坊市工程技师学院 · 诸冯', sub: 'HEPING N ST' },
  人民东路: { ahead: '和平街商圈 · 东关大街', sub: 'RENMIN E RD' },
  人民西路: { ahead: '扶淇河 · 西环北街', sub: 'RENMIN W RD' },
  兴华东路: { ahead: '密州街道 · 东郊街', sub: 'XINGHUA E RD' },
  兴华西路: { ahead: '张择端文化公园 · 城西', sub: 'XINGHUA W RD' },
  龙华街: { ahead: '繁华高中南湖校区 · 南湖', sub: 'LONGHUA ST', route: 'S220' },
  湖东一路: { ahead: '枫香湖畔 · 环湖东路', sub: 'HUDONG 1ST RD' },
  环湖东路: { ahead: '南湖生态公园 · 繁华路', sub: 'HUANHU E RD' },
  繁荣路: { ahead: '超然台公园 · 人民路', sub: 'FANRONG RD' },
  东环路: { ahead: '北环路 · 经济开发区东区', sub: 'DONGHUAN RD' },
  西外环路: { ahead: '恐龙公园 · 城西大道', sub: 'XIWAIHUAN RD' },
  东关大街: { ahead: '得利斯世纪城 · 超然台东', sub: 'DONGGUAN ST' },
  龙都街: { ahead: '龙都街道 · 兴华西路', sub: 'LONGDU ST' },
  舜王大道: { ahead: '舜王街道 · 城北新区', sub: 'SHUNWANG AVE' },
  舜德街: { ahead: '密州东路 · 东环路', sub: 'SHUNDE ST' },
  东坡北街: { ahead: '超然台 · 潍河公园', sub: 'DONGPO N ST' },
  东武北街: { ahead: '老城中心 · 北环路', sub: 'DONGWU N ST' },
  凤凰路: { ahead: '潍河公园 · 滨河景观带', sub: 'FENGHUANG RD' },
  历山路: { ahead: '诸冯历山 · 经济开发区北', sub: 'LISHAN RD' },
};

/** Cache canvas textures by road name so repeated gantry signs across chunks share one GPU texture */
const gantryTexCache = new Map<string, THREE.MeshStandardMaterial>();

function getOverheadSignMaterial(roadName: string): THREE.MeshStandardMaterial {
  let mat = gantryTexCache.get(roadName);
  if (mat) return mat;

  const info = ZHUCHENG_DESTINATIONS[roadName] ?? {
    ahead: '诸城主城 · 前方路口',
    sub: 'ZHUCHENG AVENUE',
  };

  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  // Standard Chinese reflective highway blue signboard
  ctx.fillStyle = '#0e57a5';
  ctx.fillRect(0, 0, 1024, 384);

  // Crisp double white reflective border
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(16, 16, 992, 352);

  // Optional yellow-gold national/provincial route shield on left
  let textCenterX = 512;
  if (info.route) {
    ctx.fillStyle = info.route.startsWith('G') ? '#d8382c' : '#e5b126';
    ctx.fillRect(46, 56, 162, 104);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(46, 56, 162, 104);
    ctx.fillStyle = info.route.startsWith('G') ? '#ffffff' : '#1c2430';
    ctx.font = '900 54px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(info.route, 127, 110);
    textCenterX = 588;
  }

  // Main road name (large bold Chinese)
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 96px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(roadName, textCenterX, 114);

  // Thin horizontal divider rule
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(info.route ? 236 : 80, 184, info.route ? 720 : 864, 4);

  // Ahead destination cue with crisp upward lane arrows
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '700 46px "Microsoft YaHei", sans-serif';
  ctx.fillText(`↑  ${info.ahead}  ↑`, textCenterX, 248);

  // Clean English road subtitle
  ctx.fillStyle = 'rgba(230,242,255,0.82)';
  ctx.font = '700 28px "Segoe UI", sans-serif';
  ctx.fillText(info.sub, textCenterX, 318);

  // Iconic Zhucheng yellow-black crossroad warning triangle (+) on bottom-right corner (ref IMG_20260905_102422.jpg!)
  ctx.save();
  ctx.translate(932, 312);
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(48, 34);
  ctx.lineTo(-48, 34);
  ctx.closePath();
  ctx.fillStyle = '#f2be26';
  ctx.fill();
  ctx.strokeStyle = '#181c22';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = '#181c22';
  ctx.fillRect(-5, -16, 10, 38);
  ctx.fillRect(-19, -2, 38, 10);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    metalness: 0.08,
    emissive: new THREE.Color('#2a78cf'),
    emissiveMap: tex,
    emissiveIntensity: 0.16,
  });
  gantryTexCache.set(roadName, mat);
  return mat;
}

/** Shared blue civil-traffic slogan board ("文明礼让每一步 安全出行每一天" from IMG_20260905_102422.jpg!) */
let sloganMatCache: THREE.MeshStandardMaterial | null = null;
function getSloganSignMaterial(): THREE.MeshStandardMaterial {
  if (sloganMatCache) return sloganMatCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1460b4';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 58px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText('文明礼让每一步', 256, 86);
  ctx.fillText('安全出行每一天', 256, 172);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  sloganMatCache = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.4,
    emissive: new THREE.Color('#2074cf'),
    emissiveMap: tex,
    emissiveIntensity: 0.16,
  });
  return sloganMatCache;
}

export function updateGantrySignLighting(emissiveIntensity: number): void {
  for (const mat of gantryTexCache.values()) {
    mat.emissiveIntensity = emissiveIntensity;
  }
  if (sloganMatCache) {
    sloganMatCache.emissiveIntensity = emissiveIntensity;
  }
}

interface RoadSeg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  ux: number;
  uz: number;
  len: number;
  width: number;
  name: string;
  tier: RoadFeature['tier'];
}

interface IntersectionCluster {
  x: number;
  z: number;
  ux1: number;
  uz1: number;
  ux2: number;
  uz2: number;
  w1: number;
  w2: number;
  count: number;
  pts: [number, number, number, number][]; // [ix, iz, wA, wB] of all merged crossing hits
}

/** 2D segment-segment intersection or near-crossing (< 4.5m tolerance) */
function segmentCrossing(a: RoadSeg, b: RoadSeg): [number, number] | null {
  const rX = a.bx - a.ax;
  const rZ = a.bz - a.az;
  const sX = b.bx - b.ax;
  const sZ = b.bz - b.az;
  const denom = rX * sZ - rZ * sX;
  if (Math.abs(denom) < 1e-4) return null;

  const qpx = b.ax - a.ax;
  const qpz = b.az - a.az;
  const t = (qpx * sZ - qpz * sX) / denom;
  const u = (qpx * rZ - qpz * rX) / denom;

  // Small extension tolerance so T-junctions & slightly gapped OSM road nodes still register cleanly
  const padA = 5.0 / Math.max(a.len, 1);
  const padB = 5.0 / Math.max(b.len, 1);
  if (t >= -padA && t <= 1 + padA && u >= -padB && u <= 1 + padB) {
    return [a.ax + t * rX, a.az + t * rZ];
  }
  return null;
}

// Shared unit geometries (allocated once globally)
const UNIT_STRIPE = new THREE.BoxGeometry(1, 0.016, 1);
const UNIT_ARROW_PLANE = new THREE.PlaneGeometry(1.45, 3.6);
UNIT_ARROW_PLANE.rotateX(-Math.PI * 0.5);
const UNIT_GANTRY_POLE = new THREE.CylinderGeometry(0.14, 0.19, 6.7, 8);
const UNIT_GANTRY_ARM = new THREE.CylinderGeometry(0.1, 0.12, 7.6, 8);
const UNIT_SIGNAL_BOX = new THREE.BoxGeometry(1.42, 0.48, 0.36);
const UNIT_EPOLICE_CAM = new THREE.BoxGeometry(0.32, 0.24, 0.42);
const UNIT_SIGNAL_LAMP = new THREE.SphereGeometry(0.13, 7, 7);
const UNIT_SIGN_POST = new THREE.CylinderGeometry(0.22, 0.28, 7.6, 8);
const UNIT_SIGN_TRUSS = new THREE.BoxGeometry(1, 0.42, 0.34);
const UNIT_SLOGAN_BOARD = new THREE.BoxGeometry(2.5, 1.25, 0.1);

/**
 * Phase 3C City-Wide Road Details Generator (per chunk, ultra-fast InstancedMesh batching):
 * 1. Automatic major intersection detection -> 4-way white pedestrian zebra crossings & stop bars
 * 2. White L-cantilever traffic signal gantries with glowing red/green signal clusters
 * 3. Iconic blue Chinese arterial overhead gantry directional signboards with authentic Zhucheng road names
 */
export function buildChunkRoadDetails(
  data: ChunkData,
  materials: WorldMaterials,
  exclusions: ExclusionZone[],
  isInsideAnyRoad: (px: number, pz: number, extraMargin: number) => boolean,
): THREE.Group | null {
  // Collect major non-bridge road segments (arterial + secondary, plus wide collector)
  const majorSegs: RoadSeg[] = [];
  for (const r of data.roads) {
    if (r.bridge) continue;
    if (r.tier !== 'arterial' && r.tier !== 'secondary') continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 12) continue;
      majorSegs.push({
        ax,
        az,
        bx,
        bz,
        ux: (bx - ax) / len,
        uz: (bz - az) / len,
        len,
        width: r.width,
        name: r.name,
        tier: r.tier,
      });
    }
  }
  if (majorSegs.length === 0) return null;

  const isNearLandmarkCenter = (x: number, z: number): boolean => {
    for (const ex of exclusions) {
      // Only suppress inside the bespoke landmark core where custom signals/crossings already exist
      const r = Math.min(ex.radius * 0.82, 82);
      if ((x - ex.x) ** 2 + (z - ex.z) ** 2 < r * r) return true;
    }
    return false;
  };

  // ---------------- 1. Detect & Cluster Major Road Intersections ----------------
  const clusters: IntersectionCluster[] = [];
  const CLUSTER_RADIUS_SQ = 46 * 46; // Merges dual-carriageway 4-corner intersections into 1 crisp hub!

  for (let i = 0; i < majorSegs.length; i++) {
    const a = majorSegs[i];
    for (let j = i + 1; j < majorSegs.length; j++) {
      const b = majorSegs[j];
      if (a.name && b.name && a.name === b.name) continue;
      const dot = Math.abs(a.ux * b.ux + a.uz * b.uz);
      if (dot > 0.72) continue; // Must cross at >= ~44 degrees

      const hit = segmentCrossing(a, b);
      if (!hit) continue;
      const [ix, iz] = hit;
      if (isNearLandmarkCenter(ix, iz)) continue;

      let merged = false;
      for (const c of clusters) {
        const dx = c.x - ix;
        const dz = c.z - iz;
        if (dx * dx + dz * dz < CLUSTER_RADIUS_SQ) {
          c.x = (c.x * c.count + ix) / (c.count + 1);
          c.z = (c.z * c.count + iz) / (c.count + 1);
          c.w1 = Math.max(c.w1, a.width);
          c.w2 = Math.max(c.w2, b.width);
          c.pts.push([ix, iz, a.width, b.width]);
          c.count++;
          merged = true;
          break;
        }
      }
      if (!merged && clusters.length < 12) {
        clusters.push({
          x: ix,
          z: iz,
          ux1: a.ux,
          uz1: a.uz,
          ux2: b.ux,
          uz2: b.uz,
          w1: a.width,
          w2: b.width,
          count: 1,
          pts: [[ix, iz, a.width, b.width]],
        });
      }
    }
  }

  const group = new THREE.Group();
  const dummy = new THREE.Object3D();

  // ---------------- 2. Zebra Crossings, Stop Bars, Painted Lane Arrows & White L-Cantilever Signal Gantries ----------------
  const stripes: { x: number; z: number; sx: number; sz: number; rotY: number }[] = [];
  const laneArrows: { x: number; z: number; rotY: number }[] = [];
  const gantries: { x: number; z: number; rotY: number; greenFirst: boolean }[] = [];

  /** Check if a point sits on any major road running roughly perpendicular to (ux, uz) */
  const isInsidePerpendicularRoad = (px: number, pz: number, ux: number, uz: number, margin: number): boolean => {
    for (const s of majorSegs) {
      // Only check segments crossing at a significant angle to the approach road
      if (Math.abs(s.ux * ux + s.uz * uz) > 0.65) continue;
      const vx = s.bx - s.ax;
      const vz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (pz - s.az) * vz) / (s.len * s.len)));
      const qx = s.ax + vx * t;
      const qz = s.az + vz * t;
      const lim = s.width * 0.5 + margin;
      if ((px - qx) * (px - qx) + (pz - qz) * (pz - qz) < lim * lim) return true;
    }
    return false;
  };

  for (let ci = 0; ci < clusters.length; ci++) {
    const c = clusters[ci];
    // Compute exact bounding extent of all merged crossing hits along both axes (handles wide dual-carriageways!)
    let ext1 = c.w2 * 0.5;
    let ext2 = c.w1 * 0.5;
    for (const [hx, hz, wa, wb] of c.pts) {
      const p1 = Math.abs((hx - c.x) * c.ux1 + (hz - c.z) * c.uz1) + Math.max(wa, wb) * 0.5;
      const p2 = Math.abs((hx - c.x) * c.ux2 + (hz - c.z) * c.uz2) + Math.max(wa, wb) * 0.5;
      if (p1 > ext1) ext1 = p1;
      if (p2 > ext2) ext2 = p2;
    }
    const span1 = Math.max(ext1 + 3.4, c.count >= 2 ? 15.5 : c.w2 * 0.5 + 4.8);
    const span2 = Math.max(ext2 + 3.4, c.count >= 2 ? 15.5 : c.w1 * 0.5 + 4.8);

    const axes: { ux: number; uz: number; offset: number; roadW: number }[] = [
      { ux: c.ux1, uz: c.uz1, offset: span1, roadW: c.w1 },
      { ux: c.ux2, uz: c.uz2, offset: span2, roadW: c.w2 },
    ];

    for (const ax of axes) {
      const yaw = Math.atan2(-ax.ux, -ax.uz);
      const nx = -ax.uz;
      const nz = ax.ux;
      const zebraW = Math.min(Math.max(ax.roadW * 0.8, 6.8), 13.2);
      const stripeCount = Math.max(5, Math.min(10, Math.floor(zebraW / 1.18)));

      for (const dir of [-1, 1]) {
        // Push zebra crossing cleanly outside any perpendicular crossing carriageway
        let off = ax.offset;
        let cx = c.x + ax.ux * dir * off;
        let cz = c.z + ax.uz * dir * off;
        for (let step = 0; step < 3; step++) {
          if (!isInsidePerpendicularRoad(cx, cz, ax.ux, ax.uz, 2.2)) break;
          off += 4.5;
          cx = c.x + ax.ux * dir * off;
          cz = c.z + ax.uz * dir * off;
        }
        // Verify this approach actually sits on a road and NOT on top of the crossing road!
        if (!isInsideAnyRoad(cx, cz, 1.5)) continue;
        if (isInsidePerpendicularRoad(cx, cz, ax.ux, ax.uz, 1.8)) continue;

        for (let k = 0; k < stripeCount; k++) {
          const lat = -zebraW * 0.44 + (k / (stripeCount - 1)) * (zebraW * 0.88);
          const sxPos = cx + nx * lat;
          const szPos = cz + nz * lat;
          if (!isInsideAnyRoad(sxPos, szPos, 0.2)) continue;
          stripes.push({
            x: sxPos,
            z: szPos,
            sx: 0.52,
            sz: 3.1,
            rotY: yaw,
          });
        }
        // Crisp white stop line 2.65m behind the zebra crossing
        stripes.push({
          x: cx + ax.ux * dir * 2.65,
          z: cz + ax.uz * dir * 2.65,
          sx: zebraW * 0.88,
          sz: 0.48,
          rotY: yaw,
        });

        // Painted white forward lane arrows 9.5m behind the zebra crossing (ref IMG_20260905_102422.jpg!)
        const arrowRotY = Math.atan2(ax.ux * dir, ax.uz * dir); // Points inward toward the intersection!
        const laneOffs = zebraW >= 10.0 ? [-2.6, 2.6] : [0];
        for (const lOff of laneOffs) {
          const axPos = cx + ax.ux * dir * 9.5 + nx * lOff;
          const azPos = cz + ax.uz * dir * 9.5 + nz * lOff;
          if (isInsideAnyRoad(axPos, azPos, 0.5) && !isInsidePerpendicularRoad(axPos, azPos, ax.ux, ax.uz, 1.5)) {
            laneArrows.push({ x: axPos, z: azPos, rotY: arrowRotY });
          }
        }
      }
    }

    // Place 2 diagonally opposite white L-cantilever traffic signal gantries outside road lanes
    const corner1 = span1 * 0.9 + 2.4;
    const corner2 = span2 * 0.9 + 2.4;
    for (const s of [-1, 1]) {
      const gx = c.x + c.ux1 * s * corner1 + c.ux2 * s * corner2;
      const gz = c.z + c.uz1 * s * corner1 + c.uz2 * s * corner2;
      if (!isInsideAnyRoad(gx, gz, 0.35)) {
        // Point horizontal cantilever arm inward over axis-1 carriageway
        const armDirX = -c.ux2 * s;
        const armDirZ = -c.uz2 * s;
        const rotY = Math.atan2(-armDirZ, armDirX);
        gantries.push({ x: gx, z: gz, rotY, greenFirst: (ci + (s > 0 ? 1 : 0)) % 2 === 0 });
      }
    }
  }

  const upVec = new THREE.Vector3(0, 1, 0);
  const surfNorm = new THREE.Vector3();
  const qTilt = new THREE.Quaternion();
  const qYaw = new THREE.Quaternion();

  if (stripes.length > 0) {
    const inst = new THREE.InstancedMesh(UNIT_STRIPE, materials.roadMarking, stripes.length);
    inst.userData.nonCollidable = true;
    for (let i = 0; i < stripes.length; i++) {
      const st = stripes[i];
      // Align zebra stripes & wide stop bars to the 3D terrain slope normal so they never bury or float on hills!
      terrainField.getNormal(st.x, st.z, surfNorm);
      qTilt.setFromUnitVectors(upVec, surfNorm);
      qYaw.setFromAxisAngle(upVec, st.rotY);
      dummy.position.set(st.x, terrainField.getHeight(st.x, st.z) + 0.048, st.z);
      dummy.quaternion.copy(qTilt).multiply(qYaw);
      dummy.scale.set(st.sx, 1, st.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  if (laneArrows.length > 0) {
    const arrowInst = new THREE.InstancedMesh(UNIT_ARROW_PLANE, materials.laneArrow, laneArrows.length);
    arrowInst.userData.nonCollidable = true;
    for (let i = 0; i < laneArrows.length; i++) {
      const ar = laneArrows[i];
      terrainField.getNormal(ar.x, ar.z, surfNorm);
      qTilt.setFromUnitVectors(upVec, surfNorm);
      qYaw.setFromAxisAngle(upVec, ar.rotY);
      dummy.position.set(ar.x, terrainField.getHeight(ar.x, ar.z) + 0.052, ar.z);
      dummy.quaternion.copy(qTilt).multiply(qYaw);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      arrowInst.setMatrixAt(i, dummy.matrix);
    }
    arrowInst.instanceMatrix.needsUpdate = true;
    group.add(arrowInst);
  }

  if (gantries.length > 0) {
    const n = gantries.length;
    const poles = new THREE.InstancedMesh(UNIT_GANTRY_POLE, materials.trafficPole, n);
    const arms = new THREE.InstancedMesh(UNIT_GANTRY_ARM, materials.trafficPole, n);
    const boxes = new THREE.InstancedMesh(UNIT_SIGNAL_BOX, materials.trafficHousing, n * 2);
    const cams = new THREE.InstancedMesh(UNIT_EPOLICE_CAM, materials.trafficPole, n * 2);
    const reds = new THREE.InstancedMesh(UNIT_SIGNAL_LAMP, materials.trafficRed, n * 4);
    const greens = new THREE.InstancedMesh(UNIT_SIGNAL_LAMP, materials.trafficGreen, n * 4);
    poles.castShadow = true;

    for (let i = 0; i < n; i++) {
      const g = gantries[i];
      const gy = terrainField.getLandHeight(g.x, g.z);
      const cos = Math.cos(g.rotY);
      const sin = Math.sin(g.rotY);
      // Local +X arm vector in world space: (cos, 0, -sin); local +Z front face: (sin, 0, cos)
      const ax = cos;
      const az = -sin;
      const fx = sin;
      const fz = cos;

      // Embed signal gantry pole 0.55m into ground so it never floats on sloped curbs
      dummy.position.set(g.x, gy + 3.07, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.set(1, 1.09, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      // Horizontal arm extending +3.8m along local +X
      dummy.position.set(g.x + ax * 3.8, gy + 6.45, g.z + az * 3.8);
      dummy.rotation.set(0, g.rotY, Math.PI * 0.5);
      dummy.updateMatrix();
      arms.setMatrixAt(i, dummy.matrix);

      // Two signal boxes + E-police camera units mounted on top of arm (ref IMG_20260905_102422.jpg!)
      const offsets = [2.8, 5.8];
      for (let b = 0; b < 2; b++) {
        const idx = i * 2 + b;
        const dist = offsets[b];
        const bx = g.x + ax * dist;
        const bz = g.z + az * dist;

        dummy.position.set(bx, gy + 6.14, bz);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        boxes.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(g.x + ax * (dist - 0.8), gy + 6.72, g.z + az * (dist - 0.8));
        dummy.updateMatrix();
        cams.setMatrixAt(idx, dummy.matrix);

        const redOff = g.greenFirst ? -0.42 : 0.42;
        const greenOff = -redOff;
        for (let side = 0; side < 2; side++) {
          const sgn = side === 0 ? 1 : -1;
          const lIdx = idx * 2 + side;
          dummy.position.set(bx + ax * redOff + fx * 0.19 * sgn, gy + 6.14, bz + az * redOff + fz * 0.19 * sgn);
          dummy.updateMatrix();
          reds.setMatrixAt(lIdx, dummy.matrix);

          dummy.position.set(bx + ax * greenOff + fx * 0.19 * sgn, gy + 6.14, bz + az * greenOff + fz * 0.19 * sgn);
          dummy.updateMatrix();
          greens.setMatrixAt(lIdx, dummy.matrix);
        }
      }

      // Mount Zhucheng blue civil-traffic slogan board on every 2nd intersection pole!
      if (i % 2 === 0) {
        const sloganMat = getSloganSignMaterial();
        const edgeMat = materials.trafficPole;
        const sb = new THREE.Mesh(UNIT_SLOGAN_BOARD, [edgeMat, edgeMat, edgeMat, edgeMat, sloganMat, sloganMat]);
        sb.position.set(g.x + ax * 1.4, gy + 4.45, g.z + az * 1.4);
        sb.rotation.y = g.rotY;
        group.add(sb);
      }
    }
    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    boxes.instanceMatrix.needsUpdate = true;
    cams.instanceMatrix.needsUpdate = true;
    reds.instanceMatrix.needsUpdate = true;
    greens.instanceMatrix.needsUpdate = true;
    group.add(poles, arms, boxes, cams, reds, greens);
  }

  // ---------------- 3. Blue Overhead Arterial Gantry Directional Signboards ----------------
  // Place up to 3 crisp overhead highway gantry portals per chunk on named arterial/secondary avenues
  // (Supports both full twin-leg portals AND single-side F-cantilever portals for divided dual carriageways!)
  const placedPortals: [number, number][] = [];
  const usedNamesInChunk = new Set<string>();

  // Prioritize iconic named Zhucheng avenues with longest clean straight spans
  const portalCandidates = majorSegs
    .filter((s) => s.name && s.len >= 72)
    .sort((a, b) => {
      const aPri = (a.tier === 'arterial' ? 1000 : 0) + (ZHUCHENG_DESTINATIONS[a.name] ? 500 : 0) + a.len;
      const bPri = (b.tier === 'arterial' ? 1000 : 0) + (ZHUCHENG_DESTINATIONS[b.name] ? 500 : 0) + b.len;
      return bPri - aPri;
    });

  for (const seg of portalCandidates) {
    if (placedPortals.length >= 3) break;
    if (usedNamesInChunk.has(seg.name)) continue;

    // Sample midpoint of the straight segment
    const mx = (seg.ax + seg.bx) * 0.5;
    const mz = (seg.az + seg.bz) * 0.5;
    if (isNearLandmarkCenter(mx, mz)) continue;

    // Keep clear of intersections (at least 46m away) and other portals (at least 200m away)
    if (clusters.some((c) => Math.hypot(c.x - mx, c.z - mz) < 46)) continue;
    if (placedPortals.some(([px, pz]) => Math.hypot(px - mx, pz - mz) < 200)) continue;

    // Check left/right gantry leg positions sit cleanly off the roadway
    const nx = -seg.uz;
    const nz = seg.ux;
    const halfSpan = seg.width * 0.5 + 1.55;
    const lx = mx - nx * halfSpan;
    const lz = mz - nz * halfSpan;
    const rx = mx + nx * halfSpan;
    const rz = mz + nz * halfSpan;
    const leftClear = !isInsideAnyRoad(lx, lz, 0.25);
    const rightClear = !isInsideAnyRoad(rx, rz, 0.25);
    if (!leftClear && !rightClear) continue;

    const portal = new THREE.Group();
    const centerY = terrainField.getHeight(mx, mz);
    portal.position.set(mx, centerY, mz);
    // Align portal so local +X spans across the road (left -> right) and local ±Z faces oncoming traffic!
    portal.rotation.y = Math.atan2(-seg.ux, -seg.uz);

    const span = halfSpan * 2;
    const topLegY = 7.6;
    if (leftClear) {
      // Individually ground left gantry leg down -1.4m below its local terrain height so downhill legs never float!
      const legBotLocal = terrainField.getLandHeight(lx, lz) - centerY - 1.4;
      const legH = Math.max(4.0, topLegY - legBotLocal);
      const legL = new THREE.Mesh(UNIT_SIGN_POST, materials.trafficPole);
      legL.scale.set(1, legH / 7.6, 1);
      legL.position.set(-halfSpan, legBotLocal + legH * 0.5, 0);
      legL.castShadow = true;
      portal.add(legL);
    }
    if (rightClear) {
      const legBotLocal = terrainField.getLandHeight(rx, rz) - centerY - 1.4;
      const legH = Math.max(4.0, topLegY - legBotLocal);
      const legR = new THREE.Mesh(UNIT_SIGN_POST, materials.trafficPole);
      legR.scale.set(1, legH / 7.6, 1);
      legR.position.set(halfSpan, legBotLocal + legH * 0.5, 0);
      legR.castShadow = true;
      portal.add(legR);
    }

    const trussLen = leftClear && rightClear ? span + 0.6 : halfSpan + seg.width * 0.45;
    const trussCenterX = leftClear && rightClear ? 0 : leftClear ? -halfSpan + trussLen * 0.5 : halfSpan - trussLen * 0.5;
    const trussTop = new THREE.Mesh(UNIT_SIGN_TRUSS, materials.trafficPole);
    trussTop.scale.set(trussLen, 1, 1);
    trussTop.position.set(trussCenterX, 7.25, 0);
    const trussBot = new THREE.Mesh(UNIT_SIGN_TRUSS, materials.trafficPole);
    trussBot.scale.set(trussLen, 0.72, 0.85);
    trussBot.position.set(trussCenterX, 5.75, 0);

    const signW = Math.min(Math.max(seg.width * 0.82, 6.8), 10.6);
    const signH = signW * 0.34;
    const frontMat = getOverheadSignMaterial(seg.name);
    const edgeMat = materials.trafficPole;
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(signW, signH, 0.24),
      [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, frontMat],
    );
    signBoard.position.set(0, 6.52, 0);
    signBoard.castShadow = true;

    portal.add(trussTop, trussBot, signBoard);
    group.add(portal);

    placedPortals.push([mx, mz]);
    usedNamesInChunk.add(seg.name);
  }

  return group.children.length > 0 ? group : null;
}
