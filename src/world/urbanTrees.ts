import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { terrainField } from './terrain';

// One small die-cut spray shared by the entire city. The gaps are holes in the
// depth/shadow passes too, not blended layers or pictures of whole trees.
function leafPixels() {
  const pixels = new Uint8Array(64 * 64 * 4);
  let seed = 83104;
  const next = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  // Keep RGB in the gaps so filtered mip edges don't acquire black outlines.
  for (let i = 0; i < pixels.length; i += 4) pixels.fill(180, i, i + 3);
  for (let i = 0; i < 64; i++) {
    const a = next() * Math.PI * 2, r = Math.sqrt(next()) * 26;
    const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r;
    for (let j = 0; j < 9; j++) {
      const u = Math.floor(x + next() * 10 - 5), v = Math.floor(y + next() * 10 - 5);
      const value = 110 + Math.floor(next() * 4) * 37 + Math.floor(v / 16) * 10;
      // Blocky lobes and occasional lime-green new growth among darker leaves.
      for (let dy = -1; dy <= 2; dy++) {
        const inset = dy === -1 || dy === 2 ? 1 : 0;
        for (let dx = -2 + inset; dx <= 1 - inset; dx++) {
          if (u + dx < 0 || u + dx >= 64 || v + dy < 0 || v + dy >= 64) continue;
          const offset = ((v + dy) * 64 + u + dx) * 4;
          pixels[offset] = value > 220 ? 255 : value;
          pixels[offset + 1] = value;
          pixels[offset + 2] = value > 220 ? 144 : value;
          pixels[offset + 3] = 255;
        }
      }
    }
  }
  const map = new THREE.DataTexture(pixels, 64, 64);
  map.magFilter = THREE.NearestFilter;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

const wood = new THREE.MeshLambertMaterial({ vertexColors: true });
const foliage = new THREE.MeshLambertMaterial({
  vertexColors: true, map: leafPixels(), alphaTest: 0.4, side: THREE.DoubleSide,
});

// Bake a single asymmetric plane-tree skeleton in metres. Each instance only
// needs a transform, not a separate matrix for every twig and spray.
function makeTree() {
  const stem: THREE.BufferGeometry[] = [], twigs: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [], distant: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  function tint(g: THREE.BufferGeometry, hex: number) {
    const c = new THREE.Color(hex);
    const colors = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }
  function limb(batch: THREE.BufferGeometry[], from: THREE.Vector3, to: THREE.Vector3,
                base: number, tip: number, sides: number, color: number) {
    const axis = to.clone().sub(from);
    const center = from.clone().lerp(to, 0.5);
    const g = new THREE.CylinderGeometry(tip, base, axis.length() + 0.035, sides, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
    g.translate(center.x, center.y, center.z);
    batch.push(tint(g, color));
  }
  function spray(p: THREE.Vector3, yaw: number, pitch: number, w: number, h: number, color: number) {
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateX(pitch).rotateY(yaw).translate(p.x, p.y, p.z);
    return tint(g, color);
  }

  const wash = new THREE.Vector3(0, 1.28, 0), fork = new THREE.Vector3(0.09, 2.92, -0.06);
  limb(stem, new THREE.Vector3(0, -0.65, 0), wash, 0.245, 0.192, 8, 0xe1dfcf);
  limb(stem, wash, fork, 0.19, 0.156, 8, 0x796252);
  const lower = [0x507840, 0x54823d, 0x456e39, 0x668943, 0x588441];
  const upper = [0x80aa46, 0x699642, 0x96b952, 0x73a64a, 0x89ae49];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    const radial = (angle: number, r: number, y: number) =>
      new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
    const elbow = radial(a, 1.08 + 0.22 * Math.sin(i * 4), 3.75 + i * 0.13);
    limb(stem, fork, elbow, 0.122, 0.085, 4, i % 2 ? 0x6a5343 : 0x765f4f);
    // A broad, darker skirt and a higher, offset fan of sunlit branch tips.
    for (let j = 0; j < 2; j++) {
      const b = a + (j ? 0.53 : -0.18);
      const tip = radial(b, (j ? 1.26 : 2.1) + 0.24 * Math.cos(a), (j ? 6.41 : 5.02) + 0.39 * Math.sin(a));
      limb(twigs, elbow, tip, j ? 0.066 : 0.078, 0.026, 3, 0x594636);
      const color = j ? upper[i] : lower[i];
      const face = spray(tip, b, j ? -0.67 : -0.28, 3.32, 2.75, color);
      leaves.push(face, spray(tip, b + 1.32, -0.16, 2.63, 2.4, color));
      const shelf = spray(tip.clone().addScaledVector(up, 0.38), b - 0.71, -1.31, 3.05, 2.84, j ? upper[(i + 1) % 5] : lower[(i + 1) % 5]);
      leaves.push(shelf);
      distant.push(face);
      if (j) distant.push(shelf);
    }
  }
  const leader = new THREE.Vector3(-0.18, 6.98, 0.3);
  limb(twigs, fork, leader, 0.108, 0.032, 4, 0x624e40);
  for (let i = 0; i < 3; i++) {
    const top = spray(leader, i * 1.18, -0.25 - i * 0.49, 3.08, 2.8, upper[i]);
    leaves.push(top);
    if (i === 0) distant.push(top);
  }
  return {
    stem: mergeGeometries(stem), twigs: mergeGeometries(twigs),
    leaves: mergeGeometries(leaves), distant: mergeGeometries(distant),
  };
}
const tree = makeTree();

export function addUrbanTrees(group: THREE.Group, coords: [number, number, number][]): THREE.InstancedMesh[] {
  if (!coords.length) return [];
  const n = coords.length;
  const stems = new THREE.InstancedMesh(tree.stem, wood, n);
  const twigs = new THREE.InstancedMesh(tree.twigs, wood, n);
  const leaves = new THREE.InstancedMesh(tree.leaves, foliage, n);
  const distant = new THREE.InstancedMesh(tree.distant, foliage, n);
  const batches = [stems, twigs, leaves, distant];
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [x, z, scale] = coords[i];
    // Stable through chunk streaming and reordering, unlike an index-based seed.
    const phase = x * 13.731 + z * 5.437;
    const breadth = scale * (1 + 0.12 * Math.sin(phase));
    transform.position.set(x, terrainField.getLandHeight(x, z), z);
    transform.rotation.y = phase;
    transform.scale.set(breadth, scale * (1 + 0.075 * Math.sin(phase * 2.1)), scale);
    transform.updateMatrix();
    for (const mesh of batches) mesh.setMatrixAt(i, transform.matrix);
    tint.setRGB(0.84 + 0.16 * Math.cos(phase), 0.93 + 0.07 * Math.sin(phase), 0.89 - 0.11 * Math.cos(phase));
    leaves.setColorAt(i, tint);
    distant.setColorAt(i, tint);
  }

  // Keep solid lower trunks independent of camera LOD and player raycasts away
  // from leaf planes. Switch the whole grove together, including off-centre ways
  // that extend beyond a chunk boundary. Only the near leaf batch casts shade.
  const lod = new THREE.LOD(), close = new THREE.Group();
  lod.userData.nonCollidable = true;
  leaves.castShadow = true;
  close.add(twigs, leaves);
  leaves.computeBoundingSphere();
  const bounds = leaves.boundingSphere!;
  lod.position.copy(bounds.center);
  close.position.copy(bounds.center).negate();
  distant.position.copy(close.position);
  const switchAt = bounds.radius + 260;
  lod.addLevel(close, 0);
  lod.addLevel(distant, switchAt, 40 / switchAt);
  group.add(stems, lod);
  return batches;
}
