import * as T from 'three';

// Keep the original mesh, normals, material sides and triangle IDs. Adjacent
// triangles of a GIS ribbon usually belong to just a few shoreline/road segments.
const batch = 24 * 3;
const bounds = new WeakMap<T.BufferGeometry,T.Box3[]>();
const inverse = new T.Matrix4(), local = new T.Box3(), end = new T.Vector3();

function triangleBounds(g:T.BufferGeometry) {
  const boxes:T.Box3[] = [];
  const p = g.attributes.position, index = g.index!;
  const vertex = new T.Vector3();
  for(let start=0; start<index.count; start+=batch) {
    const box = new T.Box3();
    for(let j=start; j<Math.min(start+batch,index.count); j++) {
      box.expandByPoint(vertex.fromBufferAttribute(p,index.getX(j)));
    }
    boxes.push(box);
  }
  bounds.set(g,boxes);
  return boxes;
}

/** Only static indexed city geometry. Never bypass custom raycasts, instance
 * transforms, animated geometry or a restricted draw range. */
export function intersectStatic(ray:T.Raycaster, mesh:T.Mesh, hits:T.Intersection[]) {
  const g=mesh.geometry;
  if(mesh.raycast !== T.Mesh.prototype.raycast || !g.index || g.index.count < 216 ||
      g.drawRange.start !== 0 || g.drawRange.count !== Infinity || !Number.isFinite(ray.far) ||
      g.morphAttributes.position || !(g.attributes.position instanceof T.BufferAttribute) ||
      g.attributes.position.usage !== T.StaticDrawUsage) {
    ray.intersectObject(mesh,false,hits);
    return;
  }
  const boxes=bounds.get(g) ?? triangleBounds(g);
  inverse.copy(mesh.matrixWorld).invert();
  local.makeEmpty();
  local.expandByPoint(end.copy(ray.ray.origin).applyMatrix4(inverse));
  local.expandByPoint(ray.ray.at(ray.far,end).applyMatrix4(inverse));
  local.expandByScalar(.0001);
  try {
    for(let i=0; i<boxes.length; i++) {
      if(!local.intersectsBox(boxes[i])) continue;
      g.setDrawRange(i*batch,batch);
      ray.intersectObject(mesh,false,hits);
    }
  } finally {
    g.setDrawRange(0,Infinity);
  }
}
