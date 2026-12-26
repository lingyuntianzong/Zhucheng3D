import * as THREE from 'three';

/**
 * Convert landmark-local (lx, lz) into world (wx, wz) matching Three.js Y-rotation convention:
 * Matrix4.makeRotationY(rotY) maps (lx, 0, lz) -> (lx * cos + lz * sin, 0, -lx * sin + lz * cos).
 */
export function localToWorld(
  rootX: number,
  rootZ: number,
  rotY: number,
  lx: number,
  lz: number,
): [number, number] {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [rootX + lx * c + lz * s, rootZ - lx * s + lz * c];
}

/**
 * Compute longitudinal pitch angle (rotation.z) along local +X so a small locally-aligned
 * object (zebra stripe, light pool, bridge haunch, bumper) tilts smoothly with the surface slope.
 */
export function evalPitchAlongX(
  lx: number,
  lz: number,
  toWorld: (lx: number, lz: number) => [number, number],
  evalY: (wx: number, wz: number) => number,
  eps = 2.0,
): number {
  const [wx0, wz0] = toWorld(lx - eps, lz);
  const [wx1, wz1] = toWorld(lx + eps, lz);
  return Math.atan2(evalY(wx1, wz1) - evalY(wx0, wz0), eps * 2);
}

export interface ConformingBoxStripOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  nonCollidable?: boolean;
}

/**
 * Build a smooth terrain/bridge-conforming box strip extending along local X from xStart to xEnd,
 * centered at localZ with lateral width and vertical thickness height.
 *
 * At every longitudinal node along X, both lateral edges (localZ ± width/2) evaluate
 * `evalY(wx, wz) + yOffset` as the vertical center of the strip (top at +height/2, bottom at -height/2).
 * Uses separate vertex rings per face so longitudinal arches shade smoothly while 90° box edges stay crisp,
 * with verified CCW outward normals.
 */
export function buildConformingBoxStrip(
  xStart: number,
  xEnd: number,
  segments: number,
  width: number,
  height: number,
  localZ: number,
  yOffset: number,
  toWorld: (lx: number, lz: number) => [number, number],
  evalY: (wx: number, wz: number) => number,
  mat: THREE.Material,
  options?: ConformingBoxStripOptions,
): THREE.Mesh {
  const xMin = Math.min(xStart, xEnd);
  const xMax = Math.max(xStart, xEnd);
  const segs = Math.max(1, Math.round(segments));
  const nodes = segs + 1;
  const z0 = localZ - width * 0.5;
  const z1 = localZ + width * 0.5;
  const halfH = height * 0.5;

  const xs = new Float32Array(nodes);
  const yTop0 = new Float32Array(nodes);
  const yTop1 = new Float32Array(nodes);
  const yBot0 = new Float32Array(nodes);
  const yBot1 = new Float32Array(nodes);

  for (let i = 0; i < nodes; i++) {
    const t = i / segs;
    const lx = xMin + (xMax - xMin) * t;
    xs[i] = lx;
    const [wx0, wz0] = toWorld(lx, z0);
    const [wx1, wz1] = toWorld(lx, z1);
    const c0 = evalY(wx0, wz0) + yOffset;
    const c1 = evalY(wx1, wz1) + yOffset;
    yTop0[i] = c0 + halfH;
    yBot0[i] = c0 - halfH;
    yTop1[i] = c1 + halfH;
    yBot1[i] = c1 - halfH;
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  // 1. Top face (+Y outward normal): quad (A_t0, A_t1, B_t1, B_t0)
  const topStart = vOff;
  for (let i = 0; i < nodes; i++) {
    const u = xs[i] - xMin;
    positions.push(xs[i], yTop0[i], z0, xs[i], yTop1[i], z1);
    uvs.push(u, 0, u, width);
    vOff += 2;
  }
  for (let i = 0; i < segs; i++) {
    const a = topStart + i * 2;
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }

  // 2. Bottom face (-Y outward normal): quad (A_b0, B_b0, B_b1, A_b1)
  const botStart = vOff;
  for (let i = 0; i < nodes; i++) {
    const u = xs[i] - xMin;
    positions.push(xs[i], yBot0[i], z0, xs[i], yBot1[i], z1);
    uvs.push(u, 0, u, width);
    vOff += 2;
  }
  for (let i = 0; i < segs; i++) {
    const a = botStart + i * 2;
    indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }

  // 3. +Z side face (+Z outward normal): quad (A_b1, B_b1, B_t1, A_t1)
  const posZStart = vOff;
  for (let i = 0; i < nodes; i++) {
    const u = xs[i] - xMin;
    positions.push(xs[i], yBot1[i], z1, xs[i], yTop1[i], z1);
    uvs.push(u, 0, u, height);
    vOff += 2;
  }
  for (let i = 0; i < segs; i++) {
    const a = posZStart + i * 2;
    indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }

  // 4. -Z side face (-Z outward normal): quad (B_b0, A_b0, A_t0, B_t0)
  const negZStart = vOff;
  for (let i = 0; i < nodes; i++) {
    const u = xs[i] - xMin;
    positions.push(xs[i], yBot0[i], z0, xs[i], yTop0[i], z0);
    uvs.push(u, 0, u, height);
    vOff += 2;
  }
  for (let i = 0; i < segs; i++) {
    const a = negZStart + i * 2;
    indices.push(a + 2, a, a + 1, a + 2, a + 1, a + 3);
  }

  // 5. Start endcap at xMin (-X outward normal): quad (A_b0, A_b1, A_t1, A_t0)
  const startCap = vOff;
  positions.push(
    xs[0], yBot0[0], z0,
    xs[0], yBot1[0], z1,
    xs[0], yTop1[0], z1,
    xs[0], yTop0[0], z0,
  );
  uvs.push(0, 0, width, 0, width, height, 0, height);
  indices.push(startCap, startCap + 1, startCap + 2, startCap, startCap + 2, startCap + 3);
  vOff += 4;

  // 6. End endcap at xMax (+X outward normal): quad (B_b1, B_b0, B_t0, B_t1)
  const endCap = vOff;
  const last = nodes - 1;
  positions.push(
    xs[last], yBot1[last], z1,
    xs[last], yBot0[last], z0,
    xs[last], yTop0[last], z0,
    xs[last], yTop1[last], z1,
  );
  uvs.push(0, 0, width, 0, width, height, 0, height);
  indices.push(endCap, endCap + 1, endCap + 2, endCap, endCap + 2, endCap + 3);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = options?.receiveShadow ?? true;
  mesh.castShadow = options?.castShadow ?? false;
  if (options?.nonCollidable !== undefined) {
    mesh.userData.nonCollidable = options.nonCollidable;
  }
  return mesh;
}

/**
 * Add a clean buried stone/concrete foundation skirt extending `depth` meters below `yTop`
 * so no building, monument, or plaza corner ever floats on terrain slopes or pad transitions.
 */
export function addFoundationSkirt(
  parent: THREE.Object3D,
  x: number,
  z: number,
  w: number,
  d: number,
  depth: number,
  mat: THREE.Material,
  yTop = 0.02,
): THREE.Mesh {
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(w, depth, d), mat);
  skirt.position.set(x, yTop - depth * 0.5, z);
  skirt.receiveShadow = true;
  parent.add(skirt);
  return skirt;
}
