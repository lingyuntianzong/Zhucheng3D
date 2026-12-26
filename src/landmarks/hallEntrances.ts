import * as THREE from 'three';
import { localToWorld } from './terrainHelpers';

/** Threshold in the anchor's world axes, before adding anchor.x, terrain height and anchor.z.
 * The room occupies local [-width/2, width/2] × [0, height] × [-depth, 0]. */
export interface HallEntrance {
  id: string;
  anchorId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  depth: number;
  width: number;
  height: number;
}

// Construction coordinates: x/z and yaw are LOCAL to the rotated landmark (or the
// dinosaur museum inside its park). Gate bearings use spawn − anchor in the map.
const mx = 79.7;
const mz = 169.7;
export const HALL_LAYOUTS = {
  chaoran: {
    id: 'chaoran_hall', anchorId: 'chaoran_tai',
    originX: 0, originZ: 0, rotation: Math.atan2(0.51, 54.99),
    x: 0, y: 11.32, z: 11.05, yaw: 0, width: 19, depth: 15, height: 8.04,
  },
  museum: {
    id: 'museum_hall', anchorId: 'zhucheng_museum',
    originX: 0, originZ: 0, rotation: 0.126,
    x: 0, y: 1.52, z: -28, yaw: Math.PI, width: 23, depth: 19, height: 9.04,
  },
  dinosaur: {
    id: 'dinosaur_hall', anchorId: 'dinosaur_park',
    originX: mx, originZ: mz, rotation: Math.atan2(-mx, -mz),
    x: 0, y: 1, z: 21, yaw: 0, width: 25, depth: 19, height: 11.04,
  },
  fanhua: {
    id: 'school_hall_fanhua', anchorId: 'fanhua_high_school',
    originX: 0, originZ: 0, rotation: Math.atan2(7.52, 1.28),
    x: 27.25, y: 0.16, z: -55.25, yaw: -Math.PI / 2, width: 19, depth: 15, height: 5.84,
  },
  tech: {
    id: 'school_hall_tech', anchorId: 'weifang_tech_college',
    originX: 0, originZ: 0, rotation: Math.atan2(-42.7, 4.85),
    x: 0, y: 0.16, z: -19, yaw: 0, width: 19, depth: 15, height: 5.84,
  },
};

export const HALL_ENTRANCES: HallEntrance[] = Object.values(HALL_LAYOUTS).map(
  ({ originX, originZ, rotation, x, z, yaw, ...hall }) => {
    const [dx, dz] = localToWorld(originX, originZ, rotation, x, z);
    return { ...hall, x: dx, z: dz, yaw: rotation + yaw };
  },
);

export const DOOR_WIDTH = 3.6;
export const DOOR_HEIGHT = 3.6;

/** Box shell in the same face/material order as Three.BoxGeometry. Split only the
 * +Z skin around the opening, retaining continuous facade UVs and one draw per
 * material. A wrap (glazing/window band) has no horizontal slabs across the room. */
export function hallShell(
  width: number, height: number, depth: number,
  openingWidth: number, openingHeight: number,
  mode: 'building' | 'band' | 'front' = 'building',
): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const position: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  const x = width / 2, y = height / 2, z = depth / 2;
  type Point = [number, number, number];
  const quad = (a: Point, b: Point, c: Point, d: Point, u0 = 0, u1 = 1, v0 = 0) => {
    const i = position.length / 3;
    position.push(...a, ...b, ...c, ...d);
    uv.push(u0, v0, u1, v0, u1, 1, u0, 1);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  let start = 0;
  const finishFace = (material: number) => {
    g.addGroup(start, indices.length - start, material);
    start = indices.length;
  };
  quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]);
  finishFace(0);
  quad([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]);
  finishFace(1);
  if (mode === 'building') {
    quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]);
    finishFace(2);
    quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
    finishFace(3);
  }
  const front = (left: number, right: number, rise: number) => {
    const bottom = rise - y;
    quad([left, bottom, z], [right, bottom, z], [right, y, z], [left, y, z],
      left / width + 0.5, right / width + 0.5, rise / height);
  };
  if (openingWidth > 0) {
    const half = openingWidth / 2;
    front(-x, -half, 0);
    front(half, x, 0);
    if (openingHeight < height) front(-half, half, openingHeight);
  } else {
    front(-x, x, 0);
  }
  finishFace(4);
  if (mode !== 'front') {
    quad([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]);
    finishFace(5);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** A single open U-shaped reveal bridges the facade, window band and inner wall. */
export function addHallFrame(parent: THREE.Group, entry: HallEntrance, material: THREE.Material): void {
  const x = DOOR_WIDTH / 2, y = DOOR_HEIGHT, t = 0.28;
  const outline = new THREE.Shape();
  outline.moveTo(-x - t, 0);
  outline.lineTo(-x - t, y + t);
  outline.lineTo(x + t, y + t);
  outline.lineTo(x + t, 0);
  outline.lineTo(x, 0);
  outline.lineTo(x, y);
  outline.lineTo(-x, y);
  outline.lineTo(-x, 0);
  outline.closePath();
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.52, bevelEnabled: false }), material);
  frame.position.set(entry.x, entry.y - 0.02, entry.z);
  frame.rotation.y = entry.yaw;
  frame.translateZ(-0.005);
  frame.castShadow = frame.receiveShadow = true;
  parent.add(frame);
}

/** Solid flared stairs; positive local Z descends toward the plaza. */
export function addHallSteps(
  parent: THREE.Group, material: THREE.Material,
  top: number, startZ: number, width: number, count: number, tread: number, flare: number,
): void {
  const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, count);
  const transform = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const h = top * (count - i) / count;
    transform.makeScale(width + i * flare, h + 0.12, tread + 0.02);
    transform.setPosition(0, (h - 0.12) / 2, startZ + (i + 0.5) * tread);
    steps.setMatrixAt(i, transform);
  }
  steps.receiveShadow = true;
  parent.add(steps);
}
