import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { terrainField } from '../../world/terrain';
import type { Kit } from './kit';

const stone = 0xe4e2da;
const defined = new WeakSet<Kit>();

// 0010-003: three rows of returning cloud scrolls around the pecked stone drum.
// The same locally drawn relief drives the groove shadow and the bump under changing light.
function cloudDrum() {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 320;
  const g = c.getContext('2d')!;
  const grain = g.createImageData(c.width, c.height);
  let seed = 136;
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    grain.data[i] = grain.data[i+1] = grain.data[i+2] = 219 + (seed >>> 27);
    grain.data[i+3] = 255;
  }
  g.putImageData(grain, 0, 0);
  g.lineCap = 'round';
  for (const y of [52, 160, 268]) {
    for (let x = 0; x <= 768; x += 96) {
      const scroll = new Path2D();
      scroll.moveTo(x - 49, y);
      scroll.bezierCurveTo(x - 22, y - 38, x + 44, y - 37, x + 47, y);
      scroll.bezierCurveTo(x + 43, y + 36, x - 28, y + 38, x - 29, y + 3);
      scroll.bezierCurveTo(x - 29, y - 19, x + 21, y - 17, x + 20, y);
      scroll.bezierCurveTo(x + 19, y + 10, x + 4, y + 11, x, y + 5);
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(scroll);
      g.strokeStyle = '#a19d96'; g.lineWidth = 3.6; g.stroke(scroll);
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const profile = [[.101, 0], [.105, .032], [.121, .044], [.125, .058], [.125, .344], [.119, .355], [.108, .36], [0, .36]];
  const geo = new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), 20);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, Math.max(0, (profile[i % profile.length][1] - .036) / .324));
  return { geo, mat: new T.MeshStandardMaterial({map, bumpMap: map, bumpScale: .006, roughness: .87}) };
}

// A single repeated stone panel. The two slots under the sill, the three stepped
// apertures, and the spaces under the handrail are actual holes, not dark decals.
function piercedPanel() {
  const slab = new T.Shape();
  slab.moveTo(-1, .008); slab.lineTo(1, .008); slab.lineTo(1, .57); slab.lineTo(-1, .57); slab.closePath();
  const outline = (p: T.Path, x: number, y: number, w: number, h: number, cut: number) => {
    p.moveTo(x-w+cut, y-h); p.lineTo(x-w, y-h+cut); p.lineTo(x-w, y+h-cut);
    p.lineTo(x-w+cut, y+h); p.lineTo(x+w-cut, y+h); p.lineTo(x+w, y+h-cut);
    p.lineTo(x+w, y-h+cut); p.lineTo(x+w-cut, y-h); p.closePath();
  };
  const pieces: T.BufferGeometry[] = [];
  const carve = (x: number, y: number, w: number, h: number, border: boolean) => {
    const cut = border ? .033 : .018;
    const hole = new T.Path(); outline(hole, x,y,w,h,cut);
    slab.holes.push(hole);
    if (!border) return;
    const rim = new T.Shape(); outline(rim, x,y,w+.029,h+.029,cut+.009);
    const inside = new T.Path(); outline(inside,x,y,w+.006,h+.006,cut);
    rim.holes.push(inside);
    pieces.push(new T.ExtrudeGeometry(rim, {depth: .172, bevelEnabled: false}).translate(0,0,-.086));
  };
  for (const x of [-.49,.49]) carve(x,.116,.422,.049,false);
  for (const x of [-.665,0,.665]) carve(x,.386,.245,.103,true);
  pieces.push(new T.ExtrudeGeometry(slab, {depth:.15, bevelEnabled:false}).translate(0,0,-.075));
  // 0005-516: paired volutes resting on stepped feet, not plain vertical pickets.
  const block = (x:number,y:number,w:number,h:number,d:number) =>
    pieces.push(new T.BoxGeometry(w,h,d).toNonIndexed().translate(x,y,0));
  block(0,.213,2,.037,.179);
  block(0,.677,2,.026,.194);
  for (const x of [-.52,.52]) {
    block(x,.708,.216,.042,.165);
    block(x,.738,.188,.026,.152);
    for (const sign of [-1,1]) {
      const u = x + sign*.066;
      pieces.push(new T.CylinderGeometry(.074,.074,.157,12).toNonIndexed().rotateX(Math.PI/2).translate(u,.809,0));
      pieces.push(new T.CylinderGeometry(.037,.037,.172,10).toNonIndexed().rotateX(Math.PI/2).translate(u,.809,0));
    }
  }
  return mergeGeometries(pieces);
}

/** World (x,z) stations from west to east. Share the same stonework on the market approach. */
export function addFuqiRail(k: Kit, path: [number,number][], walkY = .164, skipFirstPost = false) {
  if (!defined.has(k)) {
    const cap = cloudDrum();
    k.define('fuqi_cloud', cap.geo, cap.mat, true, true);
    k.define('fuqi_pierced', piercedPanel(), new T.MeshStandardMaterial({roughness: .84}));
    defined.add(k);
  }
  for (let n = 1; n < path.length; n++) {
    const [x0,z0] = path[n-1], [x1,z1] = path[n];
    const len = Math.hypot(x1-x0,z1-z0);
    if (len < .4) continue;
    const yaw = -Math.atan2(z1-z0, x1-x0);
    const count = Math.max(1, Math.round(len / 2.25));
    const dx = (x1-x0)/count, dz = (z1-z0)/count, span = len/count;
    for (let i=0; i<=count; i++) {
      const x=x0+dx*i, z=z0+dz*i;
      if (i > 0 || (n === 1 && !skipFirstPost)) {
        k.box(stone,x,walkY+.531,z,.26,1.07,.263,'box',yaw);
        k.box(0xd2cec5,x,walkY+.102,z,.292,.204,.295,'trim',yaw);
        k.box(0xc6c3b9,x,walkY+.614,z,.167,.737,.268,'trim',yaw);
        k.put('fuqi_cloud',0xfffefb,[x,walkY+1.065,z],[1,1,1],yaw);
      }
      if (i === count) continue;
      const dh = terrainField.getHeight(x+dx,z+dz) - terrainField.getHeight(x,z);
      const q = new T.Quaternion().setFromEuler(new T.Euler(0,yaw,Math.atan2(dh,span),'YXZ'));
      const width = Math.hypot(span,dh)-.238;
      const cx = x+dx/2, cz = z+dz/2;
      k.put('fuqi_pierced',stone,[cx,walkY,cz],[width/2,1,1],q);
      // The solid header crosses the pedestrian controller's +0.62 m wall probe.
      k.put('box',stone,[cx,walkY+.614,cz],[width,.105,.176],q);
      k.put('box',stone,[cx,walkY+.936,cz],[width,.132,.188],q);
      k.put('trim',0xf0ede5,[cx,walkY+1.011,cz],[width,.026,.161],q);
    }
  }
}
